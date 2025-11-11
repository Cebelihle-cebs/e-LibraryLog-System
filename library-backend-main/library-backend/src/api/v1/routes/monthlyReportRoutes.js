const express = require("express");
const authenticate = require("../middlewares/authenticate");
const monthlyReportController = require("../controllers/monthlyReportController");

const router = express.Router();

// Generate monthly report (Admin only)
router.get(
  "/generate",
  authenticate("admin"),
  monthlyReportController.generateMonthlyReport
);

// Get student monthly report (Admin or Student)
router.get(
  "/student/:studAssi_id",
  authenticate("admin", "assistant"),
  monthlyReportController.getStudentMonthlyReport
);

module.exports = router;

