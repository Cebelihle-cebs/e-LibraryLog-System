const ScheduleService = require("../../../services/scheduleService");

/**
 * Generate monthly schedule for a student assistant
 */
exports.generateSchedule = async (req, res, next) => {
  try {
    const { studAssi_id, month, year, location_id } = req.body;
    const reviewed_by = req.user.id; // Admin ID from token

    if (!studAssi_id || !month || !year || !location_id) {
      return res.status(400).json({
        success: false,
        message: "Missing required fields: studAssi_id, month, year, location_id",
      });
    }

    const schedule = await ScheduleService.generateMonthlySchedule(
      parseInt(studAssi_id),
      parseInt(month),
      parseInt(year),
      parseInt(location_id),
      reviewed_by
    );

    res.status(201).json({
      success: true,
      message: "Schedule generated successfully",
      data: schedule,
    });
  } catch (error) {
    console.error("Error generating schedule:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Error generating schedule",
    });
  }
};

/**
 * Get schedule for a student assistant (calendar view)
 */
exports.getMySchedule = async (req, res, next) => {
  try {
    const studAssi_id = req.user.id;
    const { month, year } = req.query;

    if (!month || !year) {
      return res.status(400).json({
        success: false,
        message: "Missing required query parameters: month, year",
      });
    }

    const schedule = await ScheduleService.getStudentSchedule(
      parseInt(studAssi_id),
      parseInt(month),
      parseInt(year)
    );

    if (!schedule) {
      return res.status(404).json({
        success: false,
        message: "Schedule not found for this month",
      });
    }

    res.json({
      success: true,
      data: schedule,
    });
  } catch (error) {
    console.error("Error fetching schedule:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Error fetching schedule",
    });
  }
};

/**
 * Get all schedules (Admin view)
 */
exports.getAllSchedules = async (req, res, next) => {
  try {
    const { location_id } = req.query;
    
    const schedules = await ScheduleService.getAllSchedules(
      location_id ? parseInt(location_id) : null
    );

    res.json({
      success: true,
      data: schedules,
      count: schedules.length,
    });
  } catch (error) {
    console.error("Error fetching schedules:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Error fetching schedules",
    });
  }
};

/**
 * Get schedule for a specific student (Admin view)
 */
exports.getStudentSchedule = async (req, res, next) => {
  try {
    const { studAssi_id } = req.params;
    const { month, year } = req.query;

    if (!month || !year) {
      return res.status(400).json({
        success: false,
        message: "Missing required query parameters: month, year",
      });
    }

    const schedule = await ScheduleService.getStudentSchedule(
      parseInt(studAssi_id),
      parseInt(month),
      parseInt(year)
    );

    if (!schedule) {
      return res.status(404).json({
        success: false,
        message: "Schedule not found",
      });
    }

    res.json({
      success: true,
      data: schedule,
    });
  } catch (error) {
    console.error("Error fetching schedule:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Error fetching schedule",
    });
  }
};

/**
 * Generate schedules for all active student assistants for a specific month (Admin only)
 */
exports.generateSchedulesForAll = async (req, res, next) => {
  try {
    const { month, year } = req.body;
    const reviewed_by = req.user.id; // Admin ID from token

    if (!month || !year) {
      return res.status(400).json({
        success: false,
        message: "Missing required fields: month, year",
      });
    }

    const results = await ScheduleService.generateSchedulesForAllStudents(
      parseInt(month),
      parseInt(year),
      reviewed_by
    );

    res.status(201).json({
      success: true,
      message: `Schedule generation completed for ${month}/${year}`,
      data: results,
    });
  } catch (error) {
    console.error("Error generating schedules for all students:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Error generating schedules",
    });
  }
};

/**
 * Generate schedules for upcoming months (current and next) (Admin only)
 */
exports.generateUpcomingSchedules = async (req, res, next) => {
  try {
    const reviewed_by = req.user.id; // Admin ID from token

    const results = await ScheduleService.generateUpcomingSchedules(reviewed_by);

    res.status(201).json({
      success: true,
      message: "Upcoming schedules generated successfully",
      data: results,
    });
  } catch (error) {
    console.error("Error generating upcoming schedules:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Error generating upcoming schedules",
    });
  }
};


