const MonthlyReportService = require("../../../services/monthlyReportService");

/**
 * Generate monthly report
 */
exports.generateMonthlyReport = async (req, res, next) => {
  try {
    const { location_id, month, year } = req.query;

    if (!location_id || !month || !year) {
      return res.status(400).json({
        success: false,
        message: "Missing required query parameters: location_id, month, year",
      });
    }

    const report = await MonthlyReportService.generateMonthlyReport(
      parseInt(location_id),
      parseInt(month),
      parseInt(year)
    );

    res.json({
      success: true,
      message: "Monthly report generated successfully",
      data: report,
    });
  } catch (error) {
    console.error("Error generating monthly report:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Error generating monthly report",
    });
  }
};

/**
 * Get monthly report for a specific student
 */
exports.getStudentMonthlyReport = async (req, res, next) => {
  try {
    const { studAssi_id } = req.params;
    const { month, year } = req.query;

    if (!month || !year) {
      return res.status(400).json({
        success: false,
        message: "Missing required query parameters: month, year",
      });
    }

    const monthStart = new Date(parseInt(year), parseInt(month) - 1, 1);
    const monthEnd = new Date(parseInt(year), parseInt(month), 0);

    const report = await MonthlyReportService.getStudentMonthlyReport(
      parseInt(studAssi_id),
      monthStart,
      monthEnd
    );

    res.json({
      success: true,
      data: report,
    });
  } catch (error) {
    console.error("Error generating student report:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Error generating student report",
    });
  }
};

