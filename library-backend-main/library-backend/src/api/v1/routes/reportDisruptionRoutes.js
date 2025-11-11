const express = require("express");
const authenticate = require("../middlewares/authenticate");
const reportDisruptionController = require("../controllers/reportDisruptionController");

const router = express.Router();

// Report disruption (Student Assistant can report, Admin can create)
router.post(
  "/report",
  authenticate("assistant", "admin"),
  reportDisruptionController.createDisruption
);

// Get all disruptions (Both admin and student assistant)
router.get(
  "/",
  authenticate("admin", "assistant"),
  reportDisruptionController.getAllDisruptions
);

// Get disruptions by location
router.get(
  "/location/:location_id",
  authenticate("admin", "assistant"),
  reportDisruptionController.getDisruptionsByLocation
);

// Get student-reported closures (Admin only - for review)
router.get(
  "/student-reported",
  authenticate("admin"),
  reportDisruptionController.getStudentReportedClosures
);

// Get admin-logged closures (Admin only)
router.get(
  "/admin-logged",
  authenticate("admin"),
  reportDisruptionController.getAdminLoggedClosures
);

module.exports = router;


