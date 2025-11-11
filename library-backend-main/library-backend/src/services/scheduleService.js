const prisma = require("../config/prisma");
const { isSouthAfricanHoliday } = require("../utils/southAfricanHolidays");
const AttendanceService = require("./attendanceService");

class ScheduleService {
  /**
   * Check if a shift overlaps with existing shifts for the same student
   * @param {Date} startTime - Proposed shift start time
   * @param {Date} endTime - Proposed shift end time
   * @param {Date} shiftDate - Date of the shift
   * @param {number} studAssi_id - Student assistant ID
   * @returns {boolean} - True if there's a conflict
   */
  static async hasShiftConflict(startTime, endTime, shiftDate, studAssi_id) {
    const normalizedDate = new Date(shiftDate);
    normalizedDate.setHours(0, 0, 0, 0);
    const dayEnd = new Date(normalizedDate);
    dayEnd.setHours(23, 59, 59, 999);

    const conflictingShift = await prisma.shift.findFirst({
      where: {
        studAssi_id,
        shift_date: {
          gte: normalizedDate,
          lte: dayEnd,
        },
        shift_Status: 'ACTIVE',
        OR: [
          // New shift starts during existing shift
          {
            start_time: { lte: startTime },
            end_time: { gt: startTime },
          },
          // New shift ends during existing shift
          {
            start_time: { lt: endTime },
            end_time: { gte: endTime },
          },
          // New shift completely contains existing shift
          {
            start_time: { gte: startTime },
            end_time: { lte: endTime },
          },
          // New shift completely contained by existing shift
          {
            start_time: { lte: startTime },
            end_time: { gte: endTime },
          },
        ],
      },
    });

    return !!conflictingShift;
  }

  /**
   * Count how many student assistants are assigned to a shift at the same time
   * @param {Date} startTime - Shift start time
   * @param {Date} endTime - Shift end time
   * @param {Date} shiftDate - Date of the shift
   * @param {number} location_id - Location ID
   * @returns {number} - Count of assigned SAs
   */
  static async countAssignedSAs(startTime, endTime, shiftDate, location_id) {
    const normalizedDate = new Date(shiftDate);
    normalizedDate.setHours(0, 0, 0, 0);

    // Get all shifts that overlap with the proposed shift time at this location
    const assignedShifts = await prisma.shift.findMany({
      where: {
        schedule: {
          loc_id: location_id,
        },
        shift_date: normalizedDate,
        shift_Status: 'ACTIVE',
        studAssi_id: { not: null }, // Only count shifts with assigned students
        OR: [
          // Overlaps at start
          {
            start_time: { lte: startTime },
            end_time: { gt: startTime },
          },
          // Overlaps at end
          {
            start_time: { lt: endTime },
            end_time: { gte: endTime },
          },
          // Completely contains
          {
            start_time: { gte: startTime },
            end_time: { lte: endTime },
          },
          // Completely contained by
          {
            start_time: { lte: startTime },
            end_time: { gte: endTime },
          },
        ],
      },
      select: {
        studAssi_id: true,
      },
    });

    // Count unique student assistants
    const uniqueSAs = new Set(assignedShifts.map(s => s.studAssi_id).filter(id => id !== null));
    return uniqueSAs.size;
  }

  /**
   * Check if student has approved leave on a date
   * @param {number} studAssi_id - Student assistant ID
   * @param {Date} date - Date to check
   * @returns {boolean} - True if student has approved leave
   */
  static async hasApprovedLeave(studAssi_id, date) {
    const normalizedDate = new Date(date);
    normalizedDate.setHours(0, 0, 0, 0);

    const leaveRequest = await prisma.leaveRequest.findFirst({
      where: {
        studAssi_id,
        isGranted: 'APPROVED',
        start_Date: { lte: normalizedDate },
        end_date: { gte: normalizedDate },
      },
    });

    return !!leaveRequest;
  }

  /**
   * Generate shift configurations for WEEKDAY (4 hours)
   * Returns 1 or 2 shifts totaling 4 hours
   */
  static generateWeekday4HourShifts(dayOfMonth) {
    const pattern = dayOfMonth % 2; // Alternates between 0 and 1
    
    if (pattern === 0) {
      // Pattern 1: One 4-hour shift
      return [{ start: 8, end: 12 }]; // 8 AM - 12 PM
    } else {
      // Pattern 2: Two 2-hour shifts
      return [
        { start: 8, end: 10 },  // 8 AM - 10 AM
        { start: 10, end: 12 }  // 10 AM - 12 PM
      ];
    }
  }

  /**
   * Generate shift configurations for WEEKDAY_6_HOURS (6 hours)
   * Returns 1, 2, or 3 shifts totaling 6 hours
   */
  static generateWeekday6HourShifts(dayOfMonth) {
    const pattern = (dayOfMonth % 3) + 1; // Cycles through 1, 2, 3
    
    if (pattern === 1) {
      // Pattern 1: One 6-hour shift
      return [{ start: 8, end: 14 }]; // 8 AM - 2 PM
    } else if (pattern === 2) {
      // Pattern 2: Two 3-hour shifts
      return [
        { start: 8, end: 11 },  // 8 AM - 11 AM
        { start: 11, end: 14 }  // 11 AM - 2 PM
      ];
    } else {
      // Pattern 3: Three shifts (2 + 2 + 2 hours)
      return [
        { start: 8, end: 10 },  // 8 AM - 10 AM (2 hours)
        { start: 10, end: 12 }, // 10 AM - 12 PM (2 hours)
        { start: 12, end: 14 }  // 12 PM - 2 PM (2 hours)
      ];
    }
  }

  /**
   * Generate shift configurations for TWO_DAYS_SATURDAY weekday shifts (6 hours)
   * Returns 1, 2, or 3 shifts totaling 6 hours
   */
  static generateTwoDaysSaturdayWeekdayShifts(dayOfMonth) {
    return this.generateWeekday6HourShifts(dayOfMonth);
  }

  /**
   * Select 2 weekdays for TWO_DAYS_SATURDAY schedule type
   * Returns array of day numbers (1=Monday, 5=Friday)
   */
  static selectWeekdaysForTwoDaysSaturday(weekNumber, studAssi_id) {
    // Use student ID and week number to deterministically select 2 weekdays
    // This ensures consistency across schedule regenerations
    const seed = (studAssi_id * 7 + weekNumber) % 10;
    
    // Generate 2 unique weekdays (1-5)
    const day1 = (seed % 5) + 1;
    let day2 = ((seed + 3) % 5) + 1;
    
    // Ensure they're different
    if (day2 === day1) {
      day2 = ((day1 + 2) % 5) + 1;
      if (day2 === 0) day2 = 5;
    }
    
    return [day1, day2].sort();
  }

  /**
   * Select 2 Saturdays for TWO_DAYS_SATURDAY schedule type
   * Returns array of dates (Saturdays in the month)
   */
  static selectSaturdaysForTwoDaysSaturday(monthStart, monthEnd, studAssi_id) {
    const saturdays = [];
    const currentDate = new Date(monthStart);
    
    // Find all Saturdays in the month
    while (currentDate <= monthEnd) {
      if (currentDate.getDay() === 6) { // Saturday
        saturdays.push(new Date(currentDate));
      }
      currentDate.setDate(currentDate.getDate() + 1);
    }
    
    // Select 2 Saturdays deterministically based on student ID
    if (saturdays.length === 0) return [];
    if (saturdays.length <= 2) return saturdays;
    
    // Use student ID to select which 2 Saturdays
    const seed = studAssi_id % saturdays.length;
    const selected = [
      saturdays[seed],
      saturdays[(seed + Math.floor(saturdays.length / 2)) % saturdays.length]
    ];
    
    return selected.sort((a, b) => a - b);
  }

  /**
   * Generate monthly schedule for a student assistant
   */
  static async generateMonthlySchedule(studAssi_id, month, year, location_id, reviewed_by) {
    const student = await prisma.studentAssistant.findUnique({
      where: { stud_Assistance_id: studAssi_id },
      include: { location: true },
    });

    if (!student) {
      throw new Error("Student assistant not found");
    }

    // Calculate month start and end
    const monthStart = new Date(year, month - 1, 1);
    const monthEnd = new Date(year, month, 0);

    // Get library closures for this month and location
    const closures = await prisma.libraryClosure.findMany({
      where: {
        loc_id: location_id,
        closure_date: {
          gte: monthStart,
          lte: monthEnd,
        },
      },
    });

    const closureDates = closures.map(c => {
      const d = new Date(c.closure_date);
      d.setHours(0, 0, 0, 0);
      return d.getTime();
    });

    // Get existing schedule if any
    let schedule = await prisma.schedule.findFirst({
      where: {
        studAssi_id,
        loc_id: location_id,
        month_start: monthStart,
        month_end: monthEnd,
      },
    });

    if (schedule) {
      // Schedule already exists, fetch shifts and return it
      console.log(`Schedule already exists for student ${studAssi_id}, month ${month}/${year}`);
      const existingShifts = await prisma.shift.findMany({
        where: {
          sched_id: schedule.schedule_id,
        },
      });
      return {
        ...schedule,
        shifts: existingShifts,
      };
    }

    // Create schedule
    schedule = await prisma.schedule.create({
      data: {
        studAssi_id,
        loc_id: location_id,
        reviewed_by,
        month_start: monthStart,
        month_end: monthEnd,
        is_generated: true,
      },
    });

    // Generate shifts based on student's schedule type
    const shifts = [];
    const scheduleType = student.schedule_type || 'WEEKDAY';
    const workingHoursStart = 8; // 08:00
    const workingHoursEnd = 18; // 18:00
    const maxSAsPerShift = 2; // Maximum 2 SAs per shift

    if (scheduleType === 'WEEKDAY') {
      // WEEKDAY: 4 hours per day, Monday-Friday, split into 1 or 2 shifts
      const currentDate = new Date(monthStart);
      
      while (currentDate <= monthEnd) {
        const dayOfWeek = currentDate.getDay();
        const dateKey = new Date(currentDate);
        dateKey.setHours(0, 0, 0, 0);
        const dateKeyTime = dateKey.getTime();

        // Check if it's a holiday, closure, or leave
        const isHoliday = isSouthAfricanHoliday(currentDate);
        const isClosure = closureDates.includes(dateKeyTime);
        const hasLeave = await this.hasApprovedLeave(studAssi_id, currentDate);

        // Skip if holiday, closure, or leave
        if (isHoliday || isClosure || hasLeave) {
          currentDate.setDate(currentDate.getDate() + 1);
          continue;
        }

        // Generate shifts for Monday-Friday
        if (dayOfWeek >= 1 && dayOfWeek <= 5) {
          const dayOfMonth = currentDate.getDate();
          const shiftConfigs = this.generateWeekday4HourShifts(dayOfMonth);

          for (const config of shiftConfigs) {
            const startTime = new Date(currentDate);
            startTime.setHours(config.start, 0, 0, 0);
            const endTime = new Date(currentDate);
            endTime.setHours(config.end, 0, 0, 0);

            // Check for conflicts
            const hasConflict = await this.hasShiftConflict(
              startTime,
              endTime,
              new Date(currentDate),
              studAssi_id
            );

            if (!hasConflict) {
              const normalizedShiftDate = new Date(
                currentDate.getFullYear(),
                currentDate.getMonth(),
                currentDate.getDate(),
                0, 0, 0, 0
              );

              const shift = await prisma.shift.create({
                data: {
                  sched_id: schedule.schedule_id,
                  studAssi_id,
                  shift_date: normalizedShiftDate,
                  start_time: startTime,
                  end_time: endTime,
                  is_holiday: false,
                  is_library_closure: false,
                  shift_Status: 'ACTIVE',
                },
              });

              shifts.push(shift);
            }
          }
        }

        currentDate.setDate(currentDate.getDate() + 1);
      }
    } else if (scheduleType === 'WEEKDAY_6_HOURS') {
      // WEEKDAY_6_HOURS: 6 hours per day, Monday-Friday, split into 1, 2, or 3 shifts
      const currentDate = new Date(monthStart);
      
      while (currentDate <= monthEnd) {
        const dayOfWeek = currentDate.getDay();
        const dateKey = new Date(currentDate);
        dateKey.setHours(0, 0, 0, 0);
        const dateKeyTime = dateKey.getTime();

        // Check if it's a holiday, closure, or leave
        const isHoliday = isSouthAfricanHoliday(currentDate);
        const isClosure = closureDates.includes(dateKeyTime);
        const hasLeave = await this.hasApprovedLeave(studAssi_id, currentDate);

        // Skip if holiday, closure, or leave
        if (isHoliday || isClosure || hasLeave) {
          currentDate.setDate(currentDate.getDate() + 1);
          continue;
        }

        // Generate shifts for Monday-Friday
        if (dayOfWeek >= 1 && dayOfWeek <= 5) {
          const dayOfMonth = currentDate.getDate();
          const shiftConfigs = this.generateWeekday6HourShifts(dayOfMonth);

          for (const config of shiftConfigs) {
            const startTime = new Date(currentDate);
            startTime.setHours(config.start, 0, 0, 0);
            const endTime = new Date(currentDate);
            endTime.setHours(config.end, 0, 0, 0);

            // Check for conflicts
            const hasConflict = await this.hasShiftConflict(
              startTime,
              endTime,
              new Date(currentDate),
              studAssi_id
            );

            if (!hasConflict) {
              const normalizedShiftDate = new Date(
                currentDate.getFullYear(),
                currentDate.getMonth(),
                currentDate.getDate(),
                0, 0, 0, 0
              );

              const shift = await prisma.shift.create({
                data: {
                  sched_id: schedule.schedule_id,
                  studAssi_id,
                  shift_date: normalizedShiftDate,
                  start_time: startTime,
                  end_time: endTime,
                  is_holiday: false,
                  is_library_closure: false,
                  shift_Status: 'ACTIVE',
                },
              });

              shifts.push(shift);
            }
          }
        }

        currentDate.setDate(currentDate.getDate() + 1);
      }
    } else if (scheduleType === 'TWO_DAYS_SATURDAY') {
      // TWO_DAYS_SATURDAY: 2 weekdays per week (6 hours each) + 2 Saturdays per month (8 hours each)
      const currentDate = new Date(monthStart);
      const selectedSaturdays = this.selectSaturdaysForTwoDaysSaturday(monthStart, monthEnd, studAssi_id);
      const selectedSaturdaysTime = selectedSaturdays.map(d => {
        const d2 = new Date(d);
        d2.setHours(0, 0, 0, 0);
        return d2.getTime();
      });

      // Group dates by week
      const weeks = [];
      let weekStart = new Date(monthStart);
      while (weekStart <= monthEnd) {
        const weekEnd = new Date(weekStart);
        weekEnd.setDate(weekEnd.getDate() + 6);
        if (weekEnd > monthEnd) weekEnd = new Date(monthEnd);
        
        const weekNumber = Math.floor((weekStart - monthStart) / (7 * 24 * 60 * 60 * 1000));
        weeks.push({
          start: new Date(weekStart),
          end: weekEnd,
          number: weekNumber,
        });
        
        weekStart.setDate(weekStart.getDate() + 7);
      }

      // Process each week
      for (const week of weeks) {
        const weekDays = this.selectWeekdaysForTwoDaysSaturday(week.number, studAssi_id);
        
        // Generate shifts for selected weekdays
        for (const targetDayOfWeek of weekDays) {
          const dayDate = new Date(week.start);
          // Find the target weekday in this week
          const currentDayOfWeek = dayDate.getDay();
          const daysToAdd = targetDayOfWeek - currentDayOfWeek;
          dayDate.setDate(dayDate.getDate() + daysToAdd);
          
          // Skip if outside month
          if (dayDate < monthStart || dayDate > monthEnd) continue;

          const dateKey = new Date(dayDate);
          dateKey.setHours(0, 0, 0, 0);
          const dateKeyTime = dateKey.getTime();

          // Check if it's a holiday, closure, or leave
          const isHoliday = isSouthAfricanHoliday(dayDate);
          const isClosure = closureDates.includes(dateKeyTime);
          const hasLeave = await this.hasApprovedLeave(studAssi_id, dayDate);

          // Skip if holiday, closure, or leave
          if (isHoliday || isClosure || hasLeave) continue;

          const dayOfMonth = dayDate.getDate();
          const shiftConfigs = this.generateTwoDaysSaturdayWeekdayShifts(dayOfMonth);

          for (const config of shiftConfigs) {
            const startTime = new Date(dayDate);
            startTime.setHours(config.start, 0, 0, 0);
            const endTime = new Date(dayDate);
            endTime.setHours(config.end, 0, 0, 0);

            // Check for conflicts
            const hasConflict = await this.hasShiftConflict(
              startTime,
              endTime,
              new Date(dayDate),
              studAssi_id
            );

            // Check max SAs per shift
            const assignedCount = await this.countAssignedSAs(
              startTime,
              endTime,
              dayDate,
              location_id
            );

            if (!hasConflict && assignedCount < maxSAsPerShift) {
              const normalizedShiftDate = new Date(
                dayDate.getFullYear(),
                dayDate.getMonth(),
                dayDate.getDate(),
                0, 0, 0, 0
              );

              const shift = await prisma.shift.create({
                data: {
                  sched_id: schedule.schedule_id,
                  studAssi_id,
                  shift_date: normalizedShiftDate,
                  start_time: startTime,
                  end_time: endTime,
                  is_holiday: false,
                  is_library_closure: false,
                  shift_Status: 'ACTIVE',
                },
              });

              shifts.push(shift);
            }
          }
        }
      }

      // Generate shifts for selected Saturdays (2 per month, 8 hours each, 1 shift per Saturday)
      for (const saturdayDate of selectedSaturdays) {
        const dateKey = new Date(saturdayDate);
        dateKey.setHours(0, 0, 0, 0);
        const dateKeyTime = dateKey.getTime();

        // Check if it's a holiday, closure, or leave
        const isHoliday = isSouthAfricanHoliday(saturdayDate);
        const isClosure = closureDates.includes(dateKeyTime);
        const hasLeave = await this.hasApprovedLeave(studAssi_id, saturdayDate);

        // Skip if holiday, closure, or leave
        if (isHoliday || isClosure || hasLeave) continue;

        // One 8-hour shift: 9 AM - 5 PM
        const startTime = new Date(saturdayDate);
        startTime.setHours(9, 0, 0, 0);
        const endTime = new Date(saturdayDate);
        endTime.setHours(17, 0, 0, 0);

        // Check for conflicts
        const hasConflict = await this.hasShiftConflict(
          startTime,
          endTime,
          new Date(saturdayDate),
          studAssi_id
        );

        // Check max SAs per shift
        const assignedCount = await this.countAssignedSAs(
          startTime,
          endTime,
          saturdayDate,
          location_id
        );

        if (!hasConflict && assignedCount < maxSAsPerShift) {
          const normalizedShiftDate = new Date(
            saturdayDate.getFullYear(),
            saturdayDate.getMonth(),
            saturdayDate.getDate(),
            0, 0, 0, 0
          );

          const shift = await prisma.shift.create({
            data: {
              sched_id: schedule.schedule_id,
              studAssi_id,
              shift_date: normalizedShiftDate,
              start_time: startTime,
              end_time: endTime,
              is_holiday: false,
              is_library_closure: false,
              shift_Status: 'ACTIVE',
            },
          });

          shifts.push(shift);
        }
      }
    }

    return {
      ...schedule,
      shifts,
    };
  }

  /**
   * Get schedule for a student assistant (calendar view)
   */
  static async getStudentSchedule(studAssi_id, month, year) {
    const monthStart = new Date(year, month - 1, 1);
    const monthEnd = new Date(year, month, 0);

    const schedule = await prisma.schedule.findFirst({
      where: {
        studAssi_id,
        month_start: {
          lte: monthEnd,
        },
        month_end: {
          gte: monthStart,
        },
      },
      include: {
        shifts: {
          include: {
            attendance: true,
            shiftExchanges: {
              where: {
                shift_Exchange_status: 'ACCEPTED', // Only show accepted exchanges
              },
              include: {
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
                return_shift: {
                  select: {
                    shift_id: true,
                    shift_date: true,
                    start_time: true,
                    end_time: true,
                  },
                },
              },
            },
            returnExchanges: {
              where: {
                shift_Exchange_status: 'ACCEPTED', // Only show accepted exchanges
              },
              include: {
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
                shifts: {
                  select: {
                    shift_id: true,
                    shift_date: true,
                    start_time: true,
                    end_time: true,
                  },
                },
              },
            },
          },
        },
        location: true,
      },
    });

    if (!schedule) {
      return null;
    }

    // Get accepted shift exchanges where this student is requester or accepter
    // This helps us show exchange info for shifts that were exchanged
    const acceptedExchanges = await prisma.shiftExchange.findMany({
      where: {
        shift_Exchange_status: 'ACCEPTED',
        OR: [
          { requester_id: studAssi_id },
          { accepter_id: studAssi_id },
        ],
      },
      include: {
        shifts: {
          select: {
            shift_id: true,
            shift_date: true,
            start_time: true,
            end_time: true,
          },
        },
        return_shift: {
          select: {
            shift_id: true,
            shift_date: true,
            start_time: true,
            end_time: true,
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
      },
    });

    // Get leave requests for this student that overlap with the schedule month
    const leaveRequests = await prisma.leaveRequest.findMany({
      where: {
        studAssi_id,
        OR: [
          {
            start_Date: {
              lte: monthEnd,
            },
            end_date: {
              gte: monthStart,
            },
          },
        ],
        isGranted: {
          in: ['APPROVED', 'PENDING'], // Show approved and pending leaves
        },
      },
      select: {
        leave_id: true,
        leave_type: true,
        start_Date: true,
        end_date: true,
        isGranted: true,
        reason: true,
      },
    });

    // Enrich each shift with clock status for frontend display
    const shiftsWithClockStatus = await Promise.all(
      schedule.shifts.map(async (shift) => {
        try {
          // Get clock status for this shift
          const clockStatus = await AttendanceService.getShiftClockStatus(
            studAssi_id,
            shift.shift_id
          );
          
          return {
            ...shift,
            clock_status: clockStatus,
          };
        } catch (error) {
          // If shift doesn't belong to student (e.g., exchanged), return without clock status
          return {
            ...shift,
            clock_status: {
              shift_id: shift.shift_id,
              can_clock_in: false,
              can_clock_out: false,
              is_clocked_in: false,
              is_completed: false,
              reason: error.message || "Unable to determine clock status",
            },
          };
        }
      })
    );

    return {
      ...schedule,
      shifts: shiftsWithClockStatus,
      leaveRequests, // Include leave requests with the schedule
      acceptedExchanges, // Include accepted shift exchanges
    };
  }

  /**
   * Get all schedules (Admin view)
   */
  static async getAllSchedules(location_id = null) {
    const where = location_id ? { loc_id: location_id } : {};

    return await prisma.schedule.findMany({
      where,
      include: {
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
        location: true,
        administrator: {
          select: {
            admin_id: true,
            name: true,
          },
        },
        shifts: {
          include: {
            attendance: true,
          },
        },
      },
      orderBy: {
        month_start: 'desc',
      },
    });
  }

  /**
   * Update schedule shifts to reflect shift exchanges
   */
  static async updateShiftAfterExchange(shift_id, new_studAssi_id) {
    return await prisma.shift.update({
      where: { shift_id },
      data: {
        exchanged_studAssi_id: new_studAssi_id,
        studAssi_id: new_studAssi_id,
      },
      include: {
        schedule: true,
        studentAssistant: true,
      },
    });
  }

  /**
   * Mark library closure days in schedule
   */
  static async markLibraryClosuresInSchedule(schedule_id, closure_dates) {
    const schedule = await prisma.schedule.findFirst({
      where: { schedule_id },
      include: { shifts: true },
    });

    if (!schedule) {
      throw new Error("Schedule not found");
    }

    // Update shifts that fall on closure dates
    for (const closureDate of closure_dates) {
      await prisma.shift.updateMany({
        where: {
          sched_id: schedule_id,
          shift_date: {
            gte: new Date(closureDate.setHours(0, 0, 0, 0)),
            lt: new Date(closureDate.setHours(23, 59, 59, 999)),
          },
        },
        data: {
          is_library_closure: true,
          shift_Status: 'DEACTIVATED',
        },
      });
    }

    return schedule;
  }

  /**
   * Generate schedules for all active student assistants for a given month
   */
  static async generateSchedulesForAllStudents(month, year, admin_id) {
    try {
      // Get all active student assistants
      const activeStudents = await prisma.studentAssistant.findMany({
        where: {
          status: 'ACTIVE',
        },
        include: {
          location: true,
        },
      });

      if (activeStudents.length === 0) {
        console.log('No active student assistants found');
        return { success: true, message: 'No active students found', schedules: [] };
      }

      const results = {
        success: true,
        total: activeStudents.length,
        created: 0,
        skipped: 0,
        errors: [],
        schedules: [],
      };

      // Generate schedule for each student
      for (const student of activeStudents) {
        try {
          const schedule = await this.generateMonthlySchedule(
            student.stud_Assistance_id,
            month,
            year,
            student.location_id,
            admin_id || student.createdBy
          );

          const shiftsCount = schedule.shifts ? schedule.shifts.length : 0;
          
          if (shiftsCount > 0) {
            results.created++;
            results.schedules.push({
              student_id: student.stud_Assistance_id,
              student_name: student.name,
              schedule_id: schedule.schedule_id,
              shifts_count: shiftsCount,
            });
          } else {
            results.skipped++;
          }
        } catch (error) {
          console.error(`Error generating schedule for student ${student.stud_Assistance_id}:`, error);
          results.errors.push({
            student_id: student.stud_Assistance_id,
            student_name: student.name,
            error: error.message,
          });
        }
      }

      return results;
    } catch (error) {
      console.error('Error generating schedules for all students:', error);
      throw error;
    }
  }

  /**
   * Generate schedules for upcoming months (current month and next month)
   * This is called automatically by the cron job on the 1st of each month
   * Also called on server startup to ensure schedules exist
   */
  static async generateUpcomingSchedules(admin_id) {
    const now = new Date();
    const currentMonth = now.getMonth() + 1;
    const currentYear = now.getFullYear();

    const results = {
      currentMonth: {
        created: 0,
        skipped: 0,
        errors: [],
      },
      nextMonth: {
        created: 0,
        skipped: 0,
        errors: [],
      },
    };

    // Generate for current month
    try {
      console.log(`📅 Generating schedules for current month: ${currentMonth}/${currentYear}`);
      const currentMonthResult = await this.generateSchedulesForAllStudents(
        currentMonth,
        currentYear,
        admin_id
      );
      results.currentMonth = {
        created: currentMonthResult.created || 0,
        skipped: currentMonthResult.skipped || 0,
        errors: currentMonthResult.errors || [],
      };
      console.log(`✅ Current month: ${results.currentMonth.created} created, ${results.currentMonth.skipped} skipped`);
    } catch (error) {
      console.error(`❌ Error generating schedules for current month:`, error);
      results.currentMonth.errors.push({
        error: error.message || 'Unknown error',
        month: currentMonth,
        year: currentYear,
      });
    }

    // Generate for next month
    try {
      const nextMonth = currentMonth === 12 ? 1 : currentMonth + 1;
      const nextYear = currentMonth === 12 ? currentYear + 1 : currentYear;
      console.log(`📅 Generating schedules for next month: ${nextMonth}/${nextYear}`);
      const nextMonthResult = await this.generateSchedulesForAllStudents(
        nextMonth,
        nextYear,
        admin_id
      );
      results.nextMonth = {
        created: nextMonthResult.created || 0,
        skipped: nextMonthResult.skipped || 0,
        errors: nextMonthResult.errors || [],
      };
      console.log(`✅ Next month: ${results.nextMonth.created} created, ${results.nextMonth.skipped} skipped`);
    } catch (error) {
      console.error(`❌ Error generating schedules for next month:`, error);
      const nextMonth = currentMonth === 12 ? 1 : currentMonth + 1;
      const nextYear = currentMonth === 12 ? currentYear + 1 : currentYear;
      results.nextMonth.errors.push({
        error: error.message || 'Unknown error',
        month: nextMonth,
        year: nextYear,
      });
    }

    return results;
  }
}

module.exports = ScheduleService;
