const express = require("express");
const authenticate = require("../middlewares/authenticate");
const scheduleController = require("../controllers/scheduleController");

const router = express.Router();

// Generate monthly schedule (Admin only)
router.post(
  "/generate",
  authenticate("admin"),
  scheduleController.generateSchedule
);

// Get my schedule (Student Assistant - calendar view)
router.get(
  "/my-schedule",
  authenticate("assistant"),
  scheduleController.getMySchedule
);

// Get all schedules (Admin view)
router.get(
  "/",
  authenticate("admin"),
  scheduleController.getAllSchedules
);

// Get schedule for a specific student (Admin view)
router.get(
  "/student/:studAssi_id",
  authenticate("admin"),
  scheduleController.getStudentSchedule
);

// Generate schedules for all active student assistants for a specific month (Admin only)
router.post(
  "/generate-all",
  authenticate("admin"),
  scheduleController.generateSchedulesForAll
);

// Generate schedules for upcoming months (current and next) (Admin only)
router.post(
  "/generate-upcoming",
  authenticate("admin"),
  scheduleController.generateUpcomingSchedules
);

module.exports = router;


