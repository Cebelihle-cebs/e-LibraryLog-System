const prisma = require("../config/prisma");
const AttendanceService = require("./attendanceService");

class MonthlyReportService {
  /**
   * Generate monthly report for admin
   */
  static async generateMonthlyReport(location_id, month, year) {
    const monthStart = new Date(year, month - 1, 1);
    const monthEnd = new Date(year, month, 0);

    // Get all active student assistants in location
    const students = await prisma.studentAssistant.findMany({
      where: {
        location_id,
        status: 'ACTIVE',
      },
      include: {
        user: {
          select: { email: true },
        },
        location: true,
      },
    });

    const reportData = {
      location_id,
      month,
      year,
      month_start: monthStart,
      month_end: monthEnd,
      generated_at: new Date(),
      students: [],
      summary: {
        total_students: students.length,
        students_checked_in: 0,
        students_with_absences: 0,
        total_hours_worked: 0,
        total_shifts_scheduled: 0,
        total_shifts_attended: 0,
        total_shifts_absent: 0,
        total_leave_requests: 0,
        total_shift_exchanges: 0,
        library_closures: 0,
      },
    };

    // Process each student
    for (const student of students) {
      const studentReport = await this.getStudentMonthlyReport(
        student.stud_Assistance_id,
        monthStart,
        monthEnd
      );

      reportData.students.push({
        stud_Assistance_id: student.stud_Assistance_id,
        name: student.name,
        email: student.user?.email,
        ...studentReport,
      });

      // Update summary
      if (studentReport.attendance_records > 0) {
        reportData.summary.students_checked_in++;
      }
      if (studentReport.absences > 0) {
        reportData.summary.students_with_absences++;
      }
      reportData.summary.total_hours_worked += parseFloat(studentReport.total_hours || 0);
      reportData.summary.total_shifts_scheduled += studentReport.total_shifts || 0;
      reportData.summary.total_shifts_attended += studentReport.attendance_records || 0;
      reportData.summary.total_shifts_absent += studentReport.absences || 0;
    }

    // Get library closures for the month
    const closures = await prisma.libraryClosure.findMany({
      where: {
        loc_id: location_id,
        closure_date: {
          gte: monthStart,
          lte: monthEnd,
        },
      },
    });
    reportData.summary.library_closures = closures.length;
    reportData.library_closures = closures;

    // Get all leave requests for the month
    const leaveRequests = await prisma.leaveRequest.findMany({
      where: {
        studentAssistant: {
          location_id: location_id,
        },
        start_Date: {
          lte: monthEnd,
        },
        end_date: {
          gte: monthStart,
        },
      },
      include: {
        studentAssistant: {
          select: {
            stud_Assistance_id: true,
            name: true,
          },
        },
      },
    });
    reportData.summary.total_leave_requests = leaveRequests.length;
    reportData.leave_requests = leaveRequests;

    // Get shift exchanges for the month
    const shiftExchanges = await prisma.shiftExchange.findMany({
      where: {
        shifts: {
          schedule: {
            loc_id: location_id,
            month_start: { lte: monthEnd },
            month_end: { gte: monthStart },
          },
        },
        created_Date: {
          gte: monthStart,
          lte: new Date(monthEnd.getTime() + 24 * 60 * 60 * 1000), // Include full last day
        },
      },
      include: {
        requester: {
          select: {
            stud_Assistance_id: true,
            name: true,
          },
        },
        accepter: {
          select: {
            stud_Assistance_id: true,
            name: true,
          },
        },
        shifts: {
          include: {
            schedule: true,
          },
        },
      },
    });
    reportData.summary.total_shift_exchanges = shiftExchanges.length;
    reportData.shift_exchanges = shiftExchanges;

    // Check for student assistant shortages
    reportData.shortages = this.checkShortages(reportData, students.length);

    return reportData;
  }

  /**
   * Get monthly report for a specific student
   */
  static async getStudentMonthlyReport(studAssi_id, monthStart, monthEnd) {
    // Get all shifts scheduled for this student in the month
    const shifts = await prisma.shift.findMany({
      where: {
        studAssi_id,
        shift_date: {
          gte: monthStart,
          lte: monthEnd,
        },
        shift_Status: 'ACTIVE',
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
    });

    // Get approved leave requests
    const leaveRequests = await prisma.leaveRequest.findMany({
      where: {
        studAssi_id,
        isGranted: 'APPROVED',
        start_Date: { lte: monthEnd },
        end_date: { gte: monthStart },
      },
    });

    // Calculate metrics
    const totalShifts = shifts.length;
    const attendanceCount = attendances.length;
    const totalHours = attendances.reduce((sum, att) => {
      return sum + (parseFloat(att.hours_worked) || 0);
    }, 0);

    // Count absences (shifts without attendance, excluding holidays, closures, and leave days)
    const leaveDates = new Set();
    leaveRequests.forEach(leave => {
      const start = new Date(leave.start_Date);
      const end = new Date(leave.end_date);
      const current = new Date(start);
      while (current <= end) {
        leaveDates.add(current.toISOString().split('T')[0]);
        current.setDate(current.getDate() + 1);
      }
    });

    const attendanceDates = new Set(
      attendances.map(att => new Date(att.work_date).toISOString().split('T')[0])
    );

    let absences = 0;
    shifts.forEach(shift => {
      const shiftDate = new Date(shift.shift_date).toISOString().split('T')[0];
      if (
        !shift.is_holiday &&
        !shift.is_library_closure &&
        !leaveDates.has(shiftDate) &&
        !attendanceDates.has(shiftDate)
      ) {
        absences++;
      }
    });

    // Get attendance rating
    const attendanceRating = AttendanceService.getAttendanceRating(attendances, totalShifts);

    return {
      total_shifts: totalShifts,
      attendance_records: attendanceCount,
      absences: absences,
      total_hours: parseFloat(totalHours.toFixed(2)),
      attendance_rating: attendanceRating,
      leave_days: leaveDates.size,
      leave_requests_count: leaveRequests.length,
    };
  }

  /**
   * Check for student assistant shortages
   */
  static checkShortages(reportData, totalStudents) {
    const shortages = [];

    // Check overall attendance rate
    const attendanceRate = reportData.summary.total_shifts_scheduled > 0
      ? (reportData.summary.total_shifts_attended / reportData.summary.total_shifts_scheduled) * 100
      : 0;

    if (attendanceRate < 70) {
      shortages.push({
        type: 'LOW_ATTENDANCE',
        message: `Low overall attendance rate: ${attendanceRate.toFixed(1)}%`,
        severity: 'HIGH',
      });
    }

    // Check number of students with poor attendance
    const poorAttendanceCount = reportData.students.filter(
      s => s.attendance_rating === 'POOR'
    ).length;

    if (poorAttendanceCount > totalStudents * 0.3) {
      shortages.push({
        type: 'MULTIPLE_POOR_ATTENDANCE',
        message: `${poorAttendanceCount} students have poor attendance ratings`,
        severity: 'MEDIUM',
      });
    }

    // Check for days with many absences
    // This would require additional logic to check daily coverage

    if (shortages.length === 0) {
      shortages.push({
        type: 'NO_SHORTAGES',
        message: 'No significant shortages detected',
        severity: 'INFO',
      });
    }

    return shortages;
  }
}

module.exports = MonthlyReportService;

