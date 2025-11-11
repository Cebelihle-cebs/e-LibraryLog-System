const prisma = require("../config/prisma");

class AttendanceService {
  /**
   * Get today's shifts for a student
   * FIXED: Robust date comparison that handles MySQL DateTime and timezone issues
   * Uses date component comparison (year, month, day) for maximum reliability
   */
  static async getTodayShifts(studAssi_id) {
    const today = new Date();
    const todayYear = today.getFullYear();
    const todayMonth = today.getMonth();
    const todayDay = today.getDate();

    // Build date range for MySQL query (more reliable than filtering)
    const todayStart = new Date(todayYear, todayMonth, todayDay, 0, 0, 0, 0);
    const todayEnd = new Date(todayYear, todayMonth, todayDay, 23, 59, 59, 999);

    // Get shifts for this student (includes exchanged shifts)
    // First try with date range query
    let shifts = await prisma.shift.findMany({
      where: {
        OR: [
          { studAssi_id: studAssi_id },
          { exchanged_studAssi_id: studAssi_id },
        ],
        shift_Status: 'ACTIVE',
        shift_date: {
          gte: todayStart,
          lte: todayEnd,
        },
      },
      include: {
        attendance: true,
        schedule: {
          include: {
            location: true,
          },
        },
      },
      orderBy: {
        start_time: 'asc',
      },
    });

    // If no shifts found with date range, get all and filter (fallback)
    if (shifts.length === 0) {
      const allShifts = await prisma.shift.findMany({
        where: {
          OR: [
            { studAssi_id: studAssi_id },
            { exchanged_studAssi_id: studAssi_id },
          ],
          shift_Status: 'ACTIVE',
        },
        include: {
          attendance: true,
          schedule: {
            include: {
              location: true,
            },
          },
        },
        orderBy: {
          start_time: 'asc',
        },
      });

      // Filter by date components (most reliable)
      shifts = allShifts.filter(shift => {
        const shiftDate = new Date(shift.shift_date);
        return shiftDate.getFullYear() === todayYear && 
               shiftDate.getMonth() === todayMonth && 
               shiftDate.getDate() === todayDay;
      });
    }

    return shifts;
  }

  /**
   * Clock in for a specific shift
   * REQUIRES shift_id - clock in/out buttons are now shift-specific
   */
  static async clockIn(studAssi_id, location_id, shift_id) {
    if (!shift_id) {
      throw new Error("shift_id is required. Please clock in from your schedule.");
    }

    const student = await prisma.studentAssistant.findUnique({
      where: { stud_Assistance_id: studAssi_id },
      include: { location: true },
    });

    if (!student) {
      throw new Error("Student assistant not found");
    }

    // Get the specific shift
    const shift = await prisma.shift.findUnique({
      where: { shift_id: parseInt(shift_id) },
      include: {
        schedule: {
          include: {
            studentAssistant: true,
          },
        },
      },
    });

    if (!shift) {
      throw new Error("Shift not found");
    }

    // Verify this shift belongs to the student (or was exchanged to them)
    const isOriginalShift = shift.studAssi_id === parseInt(studAssi_id);
    const isExchangedShift = shift.exchanged_studAssi_id === parseInt(studAssi_id);
    
    if (!isOriginalShift && !isExchangedShift) {
      throw new Error("This shift does not belong to you");
    }

    // Check if shift is active
    if (shift.shift_Status !== 'ACTIVE') {
      throw new Error("This shift is not active and cannot be clocked in");
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    // Verify shift is for today
    const shiftDate = new Date(shift.shift_date);
    const todayYear = today.getFullYear();
    const todayMonth = today.getMonth();
    const todayDay = today.getDate();
    
    if (shiftDate.getFullYear() !== todayYear || 
        shiftDate.getMonth() !== todayMonth || 
        shiftDate.getDate() !== todayDay) {
      throw new Error("You can only clock in for shifts scheduled for today");
    }

    const selectedShift = shift;

    // Check if there's an active clock-in for this specific shift
    const existingAttendance = await prisma.attendance.findFirst({
      where: {
        studAssi_id,
        shiftFK_id: selectedShift.shift_id,
        work_date: {
          gte: today,
          lt: tomorrow,
        },
        check_out_time: null,
      },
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
        shift: {
          include: {
            schedule: true,
          },
        },
      },
    });

    if (existingAttendance) {
      const error = new Error(`You are already clocked in for this shift. Please clock out first.`);
      error.existingAttendance = existingAttendance;
      error.shift_id = selectedShift.shift_id;
      throw error;
    }

    // Create attendance record for this shift
    const attendance = await prisma.attendance.create({
      data: {
        studAssi_id,
        location_id: location_id || student.location_id,
        shiftFK_id: selectedShift.shift_id,
        work_date: new Date(),
        check_in_time: new Date(),
      },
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
        shift: {
          include: {
            schedule: true,
          },
        },
      },
    });

    return attendance;
  }

  /**
   * Clock out from a specific shift
   * REQUIRES shift_id - clock in/out buttons are now shift-specific
   */
  static async clockOut(studAssi_id, shift_id) {
    if (!shift_id) {
      throw new Error("shift_id is required. Please clock out from your schedule.");
    }

    // Get the specific shift
    const shift = await prisma.shift.findUnique({
      where: { shift_id: parseInt(shift_id) },
    });

    if (!shift) {
      throw new Error("Shift not found");
    }

    // Verify this shift belongs to the student (or was exchanged to them)
    const isOriginalShift = shift.studAssi_id === parseInt(studAssi_id);
    const isExchangedShift = shift.exchanged_studAssi_id === parseInt(studAssi_id);
    
    if (!isOriginalShift && !isExchangedShift) {
      throw new Error("This shift does not belong to you");
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    // Find active attendance for this specific shift
    const attendance = await prisma.attendance.findFirst({
      where: {
        studAssi_id,
        shiftFK_id: parseInt(shift_id),
        work_date: {
          gte: today,
          lt: tomorrow,
        },
        check_out_time: null,
      },
      include: {
        shift: true,
      },
      orderBy: {
        check_in_time: 'desc', // Most recent first
      },
    });

    if (!attendance) {
      throw new Error("No active clock-in found for this shift. Please clock in first.");
    }

    const checkOutTime = new Date();
    const checkInTime = new Date(attendance.check_in_time);
    
    // Calculate hours worked
    const hoursWorked = (checkOutTime - checkInTime) / (1000 * 60 * 60); // Convert to hours

    // Update attendance
    const updatedAttendance = await prisma.attendance.update({
      where: { attendance_id: attendance.attendance_id },
      data: {
        check_out_time: checkOutTime,
        hours_worked: parseFloat(hoursWorked.toFixed(2)),
      },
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
        shift: {
          include: {
            schedule: true,
          },
        },
      },
    });

    return updatedAttendance;
  }

  /**
   * Get attendance records for a student assistant
   */
  static async getStudentAttendance(studAssi_id, startDate = null, endDate = null) {
    const where = { studAssi_id };

    if (startDate && endDate) {
      where.work_date = {
        gte: new Date(startDate),
        lte: new Date(endDate),
      };
    }

    const attendances = await prisma.attendance.findMany({
      where,
      include: {
        location: true,
        shift: {
          include: {
            schedule: true,
          },
        },
      },
      orderBy: {
        work_date: 'desc',
      },
    });

    // Calculate total hours worked
    const totalHours = attendances.reduce((sum, att) => {
      return sum + (parseFloat(att.hours_worked) || 0);
    }, 0);

    return {
      attendances,
      total_hours_worked: parseFloat(totalHours.toFixed(2)),
      total_records: attendances.length,
    };
  }

  /**
   * Get all attendance records (Admin view)
   */
  static async getAllAttendance(location_id = null, startDate = null, endDate = null) {
    const where = {};

    if (location_id) {
      where.location_id = location_id;
    }

    if (startDate && endDate) {
      where.work_date = {
        gte: new Date(startDate),
        lte: new Date(endDate),
      };
    }

    return await prisma.attendance.findMany({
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
        shift: {
          include: {
            schedule: true,
          },
        },
      },
      orderBy: {
        work_date: 'desc',
      },
    });
  }

  /**
   * Calculate monthly hours for a student (excluding holidays, leave days, and library closures)
   */
  static async calculateMonthlyHours(studAssi_id, month, year) {
    const monthStart = new Date(year, month - 1, 1);
    const monthEnd = new Date(year, month, 0);

    // Get student's location
    const student = await prisma.studentAssistant.findUnique({
      where: { stud_Assistance_id: studAssi_id },
      select: { location_id: true },
    });

    if (!student) {
      throw new Error("Student assistant not found");
    }

    // Get approved leave requests for this month
    const leaveRequests = await prisma.leaveRequest.findMany({
      where: {
        studAssi_id,
        isGranted: 'APPROVED',
        start_Date: {
          lte: monthEnd,
        },
        end_date: {
          gte: monthStart,
        },
      },
    });

    // Get library closures for student's location in this month
    const libraryClosures = await prisma.libraryClosure.findMany({
      where: {
        loc_id: student.location_id,
        closure_date: {
          gte: monthStart,
          lte: monthEnd,
        },
      },
    });

    // Get attendance records
    const attendances = await prisma.attendance.findMany({
      where: {
        studAssi_id,
        work_date: {
          gte: monthStart,
          lte: monthEnd,
        },
      },
      include: {
        shift: {
          select: {
            is_library_closure: true,
            shift_date: true,
          },
        },
      },
    });

    // Calculate total hours (excluding leave days and library closures)
    let totalHours = 0;
    const leaveDates = new Set();
    const closureDates = new Set();

    // Add all leave dates to set
    leaveRequests.forEach(leave => {
      const start = new Date(leave.start_Date);
      const end = new Date(leave.end_date);
      const current = new Date(start);
      
      while (current <= end) {
        const dateKey = current.toISOString().split('T')[0];
        leaveDates.add(dateKey);
        current.setDate(current.getDate() + 1);
      }
    });

    // Add all library closure dates to set
    libraryClosures.forEach(closure => {
      const closureDate = new Date(closure.closure_date);
      const dateKey = closureDate.toISOString().split('T')[0];
      closureDates.add(dateKey);
    });

    // Calculate hours from attendance (excluding leave days and library closures)
    attendances.forEach(att => {
      const dateKey = new Date(att.work_date).toISOString().split('T')[0];
      // Exclude if it's a leave day OR library closure OR shift marked as closure
      const isLeaveDay = leaveDates.has(dateKey);
      const isClosureDay = closureDates.has(dateKey);
      const isShiftClosure = att.shift?.is_library_closure || false;
      
      if (!isLeaveDay && !isClosureDay && !isShiftClosure) {
        totalHours += parseFloat(att.hours_worked || 0);
      }
    });

    return {
      total_hours: parseFloat(totalHours.toFixed(2)),
      leave_days: leaveDates.size,
      closure_days: closureDates.size,
      attendance_records: attendances.length,
    };
  }

  /**
   * Get today's clock status for a student (for frontend display)
   */
  static async getTodayClockStatus(studAssi_id) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    // Get today's shifts
    const todayShifts = await this.getTodayShifts(studAssi_id);

    // Get all attendance records for today
    const todayAttendances = await prisma.attendance.findMany({
      where: {
        studAssi_id,
        work_date: {
          gte: today,
          lt: tomorrow,
        },
      },
      include: {
        shift: {
          select: {
            shift_id: true,
            start_time: true,
            end_time: true,
          },
        },
      },
      orderBy: {
        check_in_time: 'desc',
      },
    });

    // Find active clock-in (not clocked out)
    const activeAttendance = todayAttendances.find(att => att.check_out_time === null);

    // Find available shifts (not clocked in or already clocked out)
    const availableShifts = todayShifts.filter(shift => {
      const attendance = todayAttendances.find(att => att.shiftFK_id === shift.shift_id);
      return !attendance || attendance.check_out_time !== null;
    });

    return {
      has_shifts_today: todayShifts.length > 0,
      shifts_count: todayShifts.length,
      available_shifts_count: availableShifts.length,
      is_clocked_in: !!activeAttendance,
      active_attendance: activeAttendance ? {
        attendance_id: activeAttendance.attendance_id,
        shift_id: activeAttendance.shiftFK_id,
        check_in_time: activeAttendance.check_in_time,
        work_date: activeAttendance.work_date,
      } : null,
      today_shifts: todayShifts.map(shift => ({
        shift_id: shift.shift_id,
        start_time: shift.start_time,
        end_time: shift.end_time,
        shift_date: shift.shift_date,
        is_clocked_in: !!todayAttendances.find(att => att.shiftFK_id === shift.shift_id && att.check_out_time === null),
        is_completed: !!todayAttendances.find(att => att.shiftFK_id === shift.shift_id && att.check_out_time !== null),
      })),
      can_clock_in: availableShifts.length > 0 && !activeAttendance,
      can_clock_out: !!activeAttendance,
    };
  }

  /**
   * Get clock status for a specific shift
   * Returns whether student can clock in/out for this specific shift
   */
  static async getShiftClockStatus(studAssi_id, shift_id) {
    // Get the shift
    const shift = await prisma.shift.findUnique({
      where: { shift_id: parseInt(shift_id) },
      include: {
        attendance: true,
        schedule: {
          include: {
            studentAssistant: true,
          },
        },
      },
    });

    if (!shift) {
      throw new Error("Shift not found");
    }

    // Verify this shift belongs to the student (or was exchanged to them)
    const isOriginalShift = shift.studAssi_id === parseInt(studAssi_id);
    const isExchangedShift = shift.exchanged_studAssi_id === parseInt(studAssi_id);
    
    if (!isOriginalShift && !isExchangedShift) {
      throw new Error("This shift does not belong to you");
    }

    // Check if shift is active
    if (shift.shift_Status !== 'ACTIVE') {
      return {
        shift_id: shift.shift_id,
        can_clock_in: false,
        can_clock_out: false,
        is_clocked_in: false,
        is_completed: false,
        reason: "Shift is not active",
        shift_status: shift.shift_Status,
      };
    }

    // Get attendance record for this shift
    const attendance = shift.attendance;

    if (!attendance) {
      // No attendance record - can clock in
      return {
        shift_id: shift.shift_id,
        can_clock_in: true,
        can_clock_out: false,
        is_clocked_in: false,
        is_completed: false,
        attendance_id: null,
      };
    }

    if (attendance.check_out_time === null) {
      // Clocked in but not clocked out - can clock out
      return {
        shift_id: shift.shift_id,
        can_clock_in: false,
        can_clock_out: true,
        is_clocked_in: true,
        is_completed: false,
        attendance_id: attendance.attendance_id,
        check_in_time: attendance.check_in_time,
      };
    }

    // Already clocked out - completed
    return {
      shift_id: shift.shift_id,
      can_clock_in: false,
      can_clock_out: false,
      is_clocked_in: false,
      is_completed: true,
      attendance_id: attendance.attendance_id,
      check_in_time: attendance.check_in_time,
      check_out_time: attendance.check_out_time,
    };
  }

  /**
   * Get attendance rating (poor, good, great)
   */
  static getAttendanceRating(attendances, totalShifts) {
    if (totalShifts === 0) return 'N/A';
    
    const attendanceRate = (attendances.length / totalShifts) * 100;
    
    if (attendanceRate >= 90) return 'GREAT';
    if (attendanceRate >= 70) return 'GOOD';
    return 'POOR';
  }
}

module.exports = AttendanceService;
