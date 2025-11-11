const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const EmailService = require('./emailService');

class ShiftExchangeService {
  /**
   * Create a new shift exchange request
   * @param {Object} data
   * @param {number} data.shiftFK_id
   * @param {number} data.requester_id
   * @param {number} data.accepter_id (optional - if not provided, sends to all in location)
   * @param {string} data.reason (optional)
   * @param {number} data.specific_assistant_id (optional - if request is sent to specific person)
   */
  static async requestExchange(data) {
    const { shiftFK_id, requester_id, accepter_id, reason, specific_assistant_id } = data;

    // Validate that shift exists and belongs to requester
    const shift = await prisma.shift.findUnique({ 
      where: { shift_id: shiftFK_id },
      include: { studentAssistant: true, schedule: true }
    });
    if (!shift) throw new Error('Shift not found');
    if (shift.studAssi_id !== requester_id) {
      throw new Error('Shift does not belong to requester');
    }

    // Validate requester exists
    const requester = await prisma.studentAssistant.findUnique({ 
      where: { stud_Assistance_id: requester_id },
      include: { location: true }
    });
    if (!requester) throw new Error('Requester not found');

    // If specific assistant is provided, validate they exist and are in same location, campus, AND schedule_type
    if (specific_assistant_id) {
      const specificAssistant = await prisma.studentAssistant.findUnique({
        where: { stud_Assistance_id: specific_assistant_id },
      });
      if (!specificAssistant) throw new Error('Specific assistant not found');
      if (specificAssistant.location_id !== requester.location_id) {
        throw new Error('Specific assistant must be in the same location');
      }
      if (specificAssistant.campus !== requester.campus) {
        throw new Error('Specific assistant must be in the same campus');
      }
      if (specificAssistant.schedule_type !== requester.schedule_type) {
        throw new Error('Specific assistant must have the same schedule type');
      }
      if (requester_id === specific_assistant_id) {
        throw new Error('Requester and accepter cannot be the same');
      }
    }

    // If accepter_id is provided (for backward compatibility)
    if (accepter_id && requester_id === accepter_id) {
      throw new Error('Requester and accepter cannot be the same');
    }

    // Create new exchange
    // For broadcast: accepter_id and specific_assistant_id are both null
    // For specific: specific_assistant_id is set, accepter_id is null (will be set when accepted)
    const newExchange = await prisma.shiftExchange.create({
      data: {
        shiftFK_id,
        requester_id,
        accepter_id: null, // Always null initially, set when someone accepts
        specific_assistant_id: specific_assistant_id || null,
        reason: reason || null,
        shift_Exchange_status: 'PENDING',
        notification_sent: false, // Will be set to true after email is sent
      },
      include: {
        shifts: {
          include: {
            studentAssistant: true,
            schedule: true,
          },
        },
        requester: {
          include: {
            user: {
              select: { email: true },
            },
          },
        },
        accepter: {
          include: {
            user: {
              select: { email: true },
            },
          },
        },
      },
    });

    // Send notifications
    if (specific_assistant_id) {
      // Send to specific student
      const accepter = await prisma.studentAssistant.findUnique({
        where: { stud_Assistance_id: specific_assistant_id },
        include: { user: { select: { email: true } } },
      });
      if (accepter && accepter.user) {
        EmailService.sendShiftExchangeNotification(
          accepter.user.email,
          requester.name,
          shift.shift_date,
          reason
        ).then(() => {
          // Update notification_sent flag
          prisma.shiftExchange.update({
            where: { exchange_id: newExchange.exchange_id },
            data: { notification_sent: true },
          }).catch(console.error);
        });
      }
    } else {
      // Broadcast to all students in same location, campus, AND schedule_type
      const students = await this.getStudentsInLocationAndCampus(
        requester.location_id,
        requester.campus,
        requester.schedule_type,
        requester_id
      );
      const emailPromises = students.map(student => {
        if (student.user && student.user.email) {
          return EmailService.sendShiftExchangeNotification(
            student.user.email,
            requester.name,
            shift.shift_date,
            reason
          );
        }
        return Promise.resolve();
      });
      
      Promise.all(emailPromises).then(() => {
        prisma.shiftExchange.update({
          where: { exchange_id: newExchange.exchange_id },
          data: { notification_sent: true },
        }).catch(console.error);
      });
    }

    return newExchange;
  }

  /**
   * Get all students in a location, campus, AND schedule_type for broadcast
   */
  static async getStudentsInLocationAndCampus(location_id, campus, schedule_type, exclude_studAssi_id) {
    return await prisma.studentAssistant.findMany({
      where: {
        location_id,
        campus,
        schedule_type,
        stud_Assistance_id: { not: exclude_studAssi_id },
        status: 'ACTIVE',
      },
      include: {
        user: {
          select: { email: true },
        },
      },
    });
  }

  /**
   * List all shift exchanges with related data
   */
  static async listAll() {
    return await prisma.shiftExchange.findMany({
      include: {
        shifts: {
          include: {
            schedule: true,
            studentAssistant: {
              select: {
                stud_Assistance_id: true,
                name: true,
                user: {
                  select: {
                    email: true,
                  },
                },
              },
            },
          },
        },
        return_shift: {
          include: {
            schedule: true,
            studentAssistant: {
              select: {
                stud_Assistance_id: true,
                name: true,
                user: {
                  select: {
                    email: true,
                  },
                },
              },
            },
          },
        },
        requester: {
          select: {
            stud_Assistance_id: true,
            name: true,
            user: {
              select: {
                email: true,
              },
            },
          },
        },
        accepter: {
          select: {
            stud_Assistance_id: true,
            name: true,
            user: {
              select: {
                email: true,
              },
            },
          },
        },
        administrator: {
          select: {
            admin_id: true,
            name: true,
          },
        },
      },
      orderBy: { created_Date: 'desc' },
    });
  }

  /**
   * Respond to a shift exchange request (by student assistant)
   * @param {number} exchange_id
   * @param {string} status - ACCEPTED or REJECTED
   * @param {number} studAssi_id - Student assistant responding
   * @param {number} return_shift_id - Shift ID that accepter gives back to requester (required if ACCEPTED)
   */
  static async respondToExchange(exchange_id, status, studAssi_id, return_shift_id = null) {
    const validStatuses = ['ACCEPTED', 'REJECTED'];
    if (!validStatuses.includes(status)) throw new Error('Invalid status');

    // If accepted, return_shift_id is required
    if (status === 'ACCEPTED' && !return_shift_id) {
      throw new Error('When accepting an exchange, you must provide a shift to give back to the requester');
    }

    // Ensure exchange exists and is pending
    const exchange = await prisma.shiftExchange.findUnique({ 
      where: { exchange_id },
      include: {
        shifts: {
          include: { schedule: true },
        },
        requester: true,
      },
    });
    
    if (!exchange || exchange.shift_Exchange_status !== 'PENDING') {
      throw new Error('Exchange not found or already processed');
    }

    // Validate that the student is the accepter or is in the same location AND campus (for broadcast requests)
    if (exchange.accepter_id) {
      if (exchange.accepter_id !== studAssi_id) {
        throw new Error('You are not authorized to respond to this exchange');
      }
    } else {
      // Broadcast request - validate student is in same location, campus, AND schedule_type as requester
      const student = await prisma.studentAssistant.findUnique({
        where: { stud_Assistance_id: studAssi_id },
      });
      if (!student) {
        throw new Error('Student assistant not found');
      }
      if (student.location_id !== exchange.requester.location_id) {
        throw new Error('You must be in the same location to accept this exchange');
      }
      if (student.campus !== exchange.requester.campus) {
        throw new Error('You must be in the same campus to accept this exchange');
      }
      if (student.schedule_type !== exchange.requester.schedule_type) {
        throw new Error('You must have the same schedule type to accept this exchange');
      }
    }

    // If accepted, validate return shift and update shifts
    if (status === 'ACCEPTED') {
      // Validate return shift belongs to accepter
      const returnShift = await prisma.shift.findUnique({
        where: { shift_id: return_shift_id },
      });

      if (!returnShift) {
        throw new Error('Return shift not found');
      }

      if (returnShift.studAssi_id !== studAssi_id) {
        throw new Error('Return shift must belong to you');
      }

      // Validate shifts are not the same
      if (exchange.shiftFK_id === return_shift_id) {
        throw new Error('Cannot exchange a shift with itself');
      }

      // Transfer requester's shift to accepter
      await prisma.shift.update({
        where: { shift_id: exchange.shiftFK_id },
        data: {
          exchanged_studAssi_id: studAssi_id,
          studAssi_id: studAssi_id, // Transfer shift to accepter
        },
      });

      // Transfer accepter's shift to requester
      await prisma.shift.update({
        where: { shift_id: return_shift_id },
        data: {
          exchanged_studAssi_id: exchange.requester_id,
          studAssi_id: exchange.requester_id, // Transfer shift to requester
        },
      });
    }

    // Get accepter details for email notification
    const accepter = await prisma.studentAssistant.findUnique({
      where: { stud_Assistance_id: studAssi_id },
      include: { user: { select: { email: true } } },
    });

    // Update exchange
    const updatedExchange = await prisma.shiftExchange.update({
      where: { exchange_id },
      data: {
        shift_Exchange_status: status,
        accepter_id: studAssi_id,
        return_shift_id: status === 'ACCEPTED' ? return_shift_id : null,
      },
      include: {
        shifts: {
          include: {
            schedule: true,
            studentAssistant: true,
          },
        },
        return_shift: {
          include: {
            schedule: true,
            studentAssistant: true,
          },
        },
        requester: {
          include: {
            user: {
              select: { email: true },
            },
          },
        },
        accepter: {
          include: {
            user: {
              select: { email: true },
            },
          },
        },
      },
    });

    // Send acceptance notification to requester if accepted
    if (status === 'ACCEPTED' && updatedExchange.requester.user && accepter) {
      EmailService.sendShiftExchangeAccepted(
        updatedExchange.requester.user.email,
        accepter.name
      ).catch(console.error);
    }

    return updatedExchange;
  }

  /**
   * Get shift exchanges for a specific student assistant
   */
  static async getMyExchanges(studAssi_id) {
    try {
      console.log('🔍 getMyExchanges service - Searching for exchanges with studAssi_id:', studAssi_id);
      console.log('🔍 studAssi_id type:', typeof studAssi_id);
      console.log('🔍 studAssi_id parsed:', parseInt(studAssi_id));
      
      const parsedId = parseInt(studAssi_id);
      if (isNaN(parsedId)) {
        throw new Error(`Invalid student assistant ID: ${studAssi_id}`);
      }
      
      // Query with all necessary relations
      // Note: return_shift is optional (can be null) - Prisma handles this automatically
      const exchanges = await prisma.shiftExchange.findMany({
        where: {
          OR: [
            { requester_id: parsedId },
            { accepter_id: parsedId },
          ],
        },
        include: {
          shifts: {
            include: {
              schedule: {
                include: {
                  location: {
                    select: {
                      location_id: true,
                      name: true,
                    },
                  },
                },
              },
              studentAssistant: {
                select: {
                  stud_Assistance_id: true,
                  name: true,
                  user: {
                    select: {
                      email: true,
                    },
                  },
                },
              },
            },
          },
          return_shift: {
            include: {
              schedule: {
                include: {
                  location: {
                    select: {
                      location_id: true,
                      name: true,
                    },
                  },
                },
              },
              studentAssistant: {
                select: {
                  stud_Assistance_id: true,
                  name: true,
                  user: {
                    select: {
                      email: true,
                    },
                  },
                },
              },
            },
          },
          requester: {
            select: {
              stud_Assistance_id: true,
              name: true,
              user: {
                select: { email: true },
              },
            },
          },
          accepter: {
            select: {
              stud_Assistance_id: true,
              name: true,
              user: {
                select: { email: true },
              },
            },
          },
        },
        orderBy: {
          created_Date: 'desc',
        },
      });
      
      console.log('🔍 getMyExchanges service - Found', exchanges.length, 'exchanges');
      console.log('🔍 Exchange details:', exchanges.map(e => ({
        id: e.exchange_id,
        requester_id: e.requester_id,
        accepter_id: e.accepter_id,
        status: e.shift_Exchange_status
      })));
      
      return exchanges;
    } catch (error) {
      console.error('❌ Error in getMyExchanges service:', error);
      console.error('❌ Error stack:', error.stack);
      throw error;
    }
  }

  /**
   * Get pending shift exchange requests for a student (requests they can accept)
   */
  static async getPendingRequestsForStudent(studAssi_id) {
    const student = await prisma.studentAssistant.findUnique({
      where: { stud_Assistance_id: studAssi_id },
      include: { location: true },
    });

    if (!student) throw new Error('Student assistant not found');

    // Get requests where:
    // 1. Student is specifically mentioned in specific_assistant_id
    // 2. Or broadcast requests in same location, campus, AND schedule_type (specific_assistant_id is null AND accepter_id is null)
    return await prisma.shiftExchange.findMany({
      where: {
        shift_Exchange_status: 'PENDING',
        OR: [
          { specific_assistant_id: studAssi_id },
          {
            AND: [
              { specific_assistant_id: null },
              { accepter_id: null },
              {
                requester: {
                  location_id: student.location_id,
                  campus: student.campus,
                  schedule_type: student.schedule_type,
                },
              },
            ],
          },
        ],
        NOT: {
          requester_id: studAssi_id, // Don't show requests the student made themselves
        },
      },
      include: {
        shifts: {
          include: {
            schedule: true,
            studentAssistant: true,
          },
        },
        requester: {
          include: {
            user: {
              select: { email: true },
            },
            location: true,
          },
        },
      },
      orderBy: {
        created_Date: 'desc',
      },
    });
  }
}

module.exports = ShiftExchangeService;
