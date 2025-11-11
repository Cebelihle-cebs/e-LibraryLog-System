//attendanceRoutes.js
const express = require("express");
const authenticate = require("../middlewares/authenticate");
const attendanceController = require("../controllers/attendanceController");

const router = express.Router();

// Clock in (Student Assistant only)
router.post(
  "/clock-in",
  authenticate("assistant"),
  attendanceController.clockIn
);

// Clock out (Student Assistant only)
router.post(
  "/clock-out",
  authenticate("assistant"),
  attendanceController.clockOut
);

// Get today's clock status (Student Assistant - shows if can clock in/out)
// USE THIS ENDPOINT TO SHOW/HIDE CLOCK IN/OUT BUTTONS
router.get(
  "/clock-status",
  authenticate("assistant"),
  attendanceController.getTodayClockStatus
);

// Get clock status for a specific shift (Student Assistant - for shift-specific buttons)
router.get(
  "/shift/:shift_id/clock-status",
  authenticate("assistant"),
  attendanceController.getShiftClockStatus
);

// Get today's shifts (Student Assistant - for display purposes)
router.get(
  "/today-shifts",
  authenticate("assistant"),
  attendanceController.getTodayShifts
);

// Get my attendance records (Student Assistant)
router.get(
  "/my-attendance",
  authenticate("assistant"),
  attendanceController.getMyAttendance
);

// Get all attendance records (Admin view)
router.get(
  "/",
  authenticate("admin"),
  attendanceController.getAllAttendance
);

// Get attendance for a specific student (Admin view)
router.get(
  "/student/:studAssi_id",
  authenticate("admin"),
  attendanceController.getStudentAttendance
);

// Calculate monthly hours (Admin or Student Assistant)
router.get(
  "/calculate-hours",
  authenticate("admin", "assistant"),
  attendanceController.calculateMonthlyHours
);

module.exports = router;


