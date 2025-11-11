const AttendanceService = require("../../../services/attendanceService");
const { validateLocation, LIBRARY_COORDINATES } = require("../../../utils/geolocation");
const prisma = require("../../../config/prisma");

/**
 * Clock in
 */
exports.clockIn = async (req, res, next) => {
  try {
    const studAssi_id = req.user.id;
    const { location_id, shift_id, latitude, longitude } = req.body;

    console.log(`[CLOCK-IN] Request - Student ID: ${studAssi_id} (type: ${typeof studAssi_id}), location_id: ${location_id}`);

    // Verify student exists
    const student = await prisma.studentAssistant.findUnique({
      where: { stud_Assistance_id: parseInt(studAssi_id) },
      select: { stud_Assistance_id: true, name: true, location_id: true },
    });

    if (!student) {
      console.error(`[CLOCK-IN] Student not found: ${studAssi_id}`);
      return res.status(404).json({
        success: false,
        message: "Student assistant not found. Please contact administrator.",
      });
    }

    console.log(`[CLOCK-IN] Verified student: ${student.name} (ID: ${student.stud_Assistance_id})`);

    if (!location_id) {
      return res.status(400).json({
        success: false,
        message: "Location ID is required",
      });
    }

    if (!shift_id) {
      return res.status(400).json({
        success: false,
        message: "shift_id is required. Please clock in from your schedule view.",
      });
    }

    // Validate geolocation if provided
    let locationValidationResult = null;
    
    if (latitude !== undefined && longitude !== undefined) {
      locationValidationResult = validateLocation(
        parseFloat(latitude),
        parseFloat(longitude),
        LIBRARY_COORDINATES.latitude,
        LIBRARY_COORDINATES.longitude,
        LIBRARY_COORDINATES.maxRadiusMeters
      );

      if (!locationValidationResult.isValid) {
        console.log(`[CLOCK-IN] Location validation failed: ${locationValidationResult.error}`);
        return res.status(403).json({
          success: false,
          message: locationValidationResult.error || "You are not at the required location to clock in.",
          distance: locationValidationResult.distance,
          required_radius: LIBRARY_COORDINATES.maxRadiusMeters,
        });
      }
    } else {
      // If geolocation is not provided, reject the request
      return res.status(400).json({
        success: false,
        message: "Geolocation is required. Please enable location services and try again.",
      });
    }
    
    try {
      const attendance = await AttendanceService.clockIn(
        parseInt(studAssi_id),
        parseInt(location_id),
        parseInt(shift_id)
      );

      console.log(`[CLOCK-IN] Success for student ${studAssi_id}, attendance_id: ${attendance.attendance_id}`);

      res.status(201).json({
        success: true,
        message: "Clocked in successfully",
        data: attendance,
        location_verified: true,
        distance_from_location: locationValidationResult ? locationValidationResult.distance : null,
      });
    } catch (serviceError) {
      console.error(`[CLOCK-IN] Service error for student ${studAssi_id}:`, serviceError.message);
      console.error(`[CLOCK-IN] Error stack:`, serviceError.stack);
      
      // If there's an existing attendance record, return it with 409 status
      if (serviceError.existingAttendance) {
        return res.status(409).json({
          success: false,
          message: serviceError.message || "You have already clocked in for this shift. Please clock out first.",
          data: serviceError.existingAttendance,
          already_clocked_in: true,
          shift_id: serviceError.shift_id,
        });
      }
      // If all shifts are completed
      if (serviceError.allShiftsCompleted) {
        return res.status(400).json({
          success: false,
          message: serviceError.message || "All your shifts for today have been completed.",
          all_shifts_completed: true,
        });
      }
      // If shift not available, show available shifts
      if (serviceError.availableShifts) {
        return res.status(400).json({
          success: false,
          message: serviceError.message || "This shift is not available.",
          available_shifts: serviceError.availableShifts,
        });
      }
      
      // Generic error - return the message
      return res.status(400).json({
        success: false,
        message: serviceError.message || "Error clocking in. Please check your schedule.",
      });
    }
  } catch (error) {
    console.error("[CLOCK-IN] Fatal error:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Error clocking in",
    });
  }
};

/**
 * Clock out
 */
exports.clockOut = async (req, res, next) => {
  try {
    const studAssi_id = req.user.id;
    const { shift_id, latitude, longitude } = req.body;

    if (!shift_id) {
      return res.status(400).json({
        success: false,
        message: "shift_id is required. Please clock out from your schedule view.",
      });
    }

    // Validate geolocation if provided
    let locationValidationResult = null;
    
    if (latitude !== undefined && longitude !== undefined) {
      locationValidationResult = validateLocation(
        parseFloat(latitude),
        parseFloat(longitude),
        LIBRARY_COORDINATES.latitude,
        LIBRARY_COORDINATES.longitude,
        LIBRARY_COORDINATES.maxRadiusMeters
      );

      if (!locationValidationResult.isValid) {
        return res.status(403).json({
          success: false,
          message: locationValidationResult.error || "You are not at the required location to clock out.",
          distance: locationValidationResult.distance,
          required_radius: LIBRARY_COORDINATES.maxRadiusMeters,
        });
      }
    } else {
      // If geolocation is not provided, reject the request
      return res.status(400).json({
        success: false,
        message: "Geolocation is required. Please enable location services and try again.",
      });
    }
    
    try {
      const attendance = await AttendanceService.clockOut(
        parseInt(studAssi_id),
        parseInt(shift_id)
      );

      res.json({
        success: true,
        message: "Clocked out successfully",
        data: attendance,
        location_verified: true,
        distance_from_location: locationValidationResult ? locationValidationResult.distance : null,
      });
    } catch (serviceError) {
      console.error(`[CLOCK-OUT] Service error for student ${studAssi_id}:`, serviceError.message);
      return res.status(400).json({
        success: false,
        message: serviceError.message || "Error clocking out. Please check your schedule.",
      });
    }
  } catch (error) {
    console.error("Error clocking out:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Error clocking out",
    });
  }
};

/**
 * Get my attendance records
 */
exports.getMyAttendance = async (req, res, next) => {
  try {
    const studAssi_id = req.user.id;
    const { start_date, end_date } = req.query;

    const result = await AttendanceService.getStudentAttendance(
      parseInt(studAssi_id),
      start_date || null,
      end_date || null
    );

    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error("Error fetching attendance:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Error fetching attendance",
    });
  }
};

/**
 * Get all attendance records (Admin view)
 */
exports.getAllAttendance = async (req, res, next) => {
  try {
    const { location_id, start_date, end_date } = req.query;

    const attendances = await AttendanceService.getAllAttendance(
      location_id ? parseInt(location_id) : null,
      start_date || null,
      end_date || null
    );

    res.json({
      success: true,
      data: attendances,
      count: attendances.length,
    });
  } catch (error) {
    console.error("Error fetching attendance:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Error fetching attendance",
    });
  }
};

/**
 * Get attendance for a specific student (Admin view)
 */
exports.getStudentAttendance = async (req, res, next) => {
  try {
    const { studAssi_id } = req.params;
    const { start_date, end_date } = req.query;

    const result = await AttendanceService.getStudentAttendance(
      parseInt(studAssi_id),
      start_date || null,
      end_date || null
    );

    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error("Error fetching attendance:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Error fetching attendance",
    });
  }
};

/**
 * Get today's clock status (for frontend to show/hide buttons)
 * This is the main endpoint the frontend should use to determine if buttons should be shown
 */
exports.getTodayClockStatus = async (req, res, next) => {
  try {
    const studAssi_id = req.user.id;

    console.log(`[CLOCK-STATUS] Request - Student ID: ${studAssi_id} (type: ${typeof studAssi_id})`);

    // Verify student exists
    const student = await prisma.studentAssistant.findUnique({
      where: { stud_Assistance_id: parseInt(studAssi_id) },
      select: { stud_Assistance_id: true, name: true, location_id: true },
    });

    if (!student) {
      console.error(`[CLOCK-STATUS] Student not found: ${studAssi_id}`);
      return res.status(404).json({
        success: false,
        message: "Student assistant not found",
        student_id_provided: studAssi_id,
      });
    }

    console.log(`[CLOCK-STATUS] Verified student: ${student.name} (ID: ${student.stud_Assistance_id})`);

    const status = await AttendanceService.getTodayClockStatus(parseInt(studAssi_id));

    console.log(`[CLOCK-STATUS] Result - can_clock_in: ${status.can_clock_in}, can_clock_out: ${status.can_clock_out}, has_shifts: ${status.has_shifts_today}, shifts_count: ${status.shifts_count}`);

    // Return comprehensive response
    res.json({
      success: true,
      message: status.has_shifts_today 
        ? `Found ${status.shifts_count} shift(s) for today` 
        : "No shifts scheduled for today",
      data: {
        ...status,
        student_id: student.stud_Assistance_id,
        student_name: student.name,
        location_id: student.location_id,
      },
    });
  } catch (error) {
    console.error("[CLOCK-STATUS] Error:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Error fetching clock status",
    });
  }
};

/**
 * Get clock status for a specific shift
 * Use this to determine if clock in/out buttons should be shown for a specific shift
 */
exports.getShiftClockStatus = async (req, res, next) => {
  try {
    const studAssi_id = req.user.id;
    const { shift_id } = req.params;

    if (!shift_id) {
      return res.status(400).json({
        success: false,
        message: "shift_id is required",
      });
    }

    const status = await AttendanceService.getShiftClockStatus(
      parseInt(studAssi_id),
      parseInt(shift_id)
    );

    res.json({
      success: true,
      message: "Clock status retrieved successfully",
      data: status,
    });
  } catch (error) {
    console.error("[SHIFT-CLOCK-STATUS] Error:", error);
    res.status(400).json({
      success: false,
      message: error.message || "Error fetching shift clock status",
    });
  }
};

/**
 * Get today's shifts for a student (simpler endpoint for frontend)
 */
exports.getTodayShifts = async (req, res, next) => {
  try {
    const studAssi_id = req.user.id;

    const shifts = await AttendanceService.getTodayShifts(parseInt(studAssi_id));

    res.json({
      success: true,
      data: {
        shifts: shifts.map(shift => ({
          shift_id: shift.shift_id,
          start_time: shift.start_time,
          end_time: shift.end_time,
          shift_date: shift.shift_date,
          location: shift.schedule?.location?.name || 'Unknown',
        })),
        count: shifts.length,
      },
    });
  } catch (error) {
    console.error("Error fetching today's shifts:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Error fetching today's shifts",
    });
  }
};

/**
 * Calculate monthly hours
 */
exports.calculateMonthlyHours = async (req, res, next) => {
  try {
    const studAssi_id = req.params.studAssi_id || req.user.id;
    const { month, year } = req.query;

    if (!studAssi_id || !month || !year) {
      return res.status(400).json({
        success: false,
        message: "Missing required fields: studAssi_id, month, year",
      });
    }

    const result = await AttendanceService.calculateMonthlyHours(
      parseInt(studAssi_id),
      parseInt(month),
      parseInt(year)
    );

    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error("Error calculating hours:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Error calculating hours",
    });
  }
};

