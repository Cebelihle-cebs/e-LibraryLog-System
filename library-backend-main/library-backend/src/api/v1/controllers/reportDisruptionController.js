const {
  createDisruption,
  getAllDisruptions,
  getDisruptionsByLocation,
  getStudentReportedClosures,
  getAdminLoggedClosures,
} = require("../../../services/reportDisruptionService");

exports.createDisruption = async (req, res, next) => {
  try {
    const { reason, closure_date, loc_id, closure_type, locations } = req.body;
    const reviewed_by = req.user.role === 'admin' ? req.user.id : null;
    const reported_by_student_id = req.user.role === 'assistant' ? req.user.id : null;

    if (!reason || !closure_date) {
      return res.status(400).json({
        success: false,
        message: "Missing required fields: reason, closure_date",
      });
    }

    // For students: They only notify admin, no location needed (admin will determine location when logging)
    // For admin: Location is required
    if (req.user.role === 'assistant') {
      // Student is just notifying - create notification without location
      // Location will be null, which means it's pending admin review/logging
      const notification = await require("../../../config/prisma").libraryClosure.create({
        data: {
          reason,
          closure_date: new Date(closure_date),
          closure_type: closure_type || 'OTHER',
          reviewed_by: null, // Not yet reviewed
          reported_by_student_id: reported_by_student_id,
          loc_id: 1, // Temporary placeholder - admin will update when logging
          // Note: We need a loc_id for foreign key constraint, so use a default
          // Admin will create the actual closure records when they log it
        },
        include: {
          location: true,
          reported_by_student: {
            select: {
              stud_Assistance_id: true,
              name: true,
              user: {
                select: { email: true },
              },
            },
          },
        },
      });

      return res.status(201).json({
        success: true,
        message: "Disruption notification sent to admin. Admin will review and log it for the appropriate location(s).",
        data: notification,
        is_notification: true,
      });
    }

    // For admin: Location is required
    let locationIds = [];
    
    if (locations && Array.isArray(locations) && locations.length > 0) {
      // Multiple locations provided as array
      locationIds = locations;
    } else if (locations === 'both' || loc_id === 'both') {
      // Special "both" value - get all locations (typically 2: iCenter and Circular 2)
      const allLocations = await require("../../../config/prisma").location.findMany({
        select: { location_id: true },
      });
      locationIds = allLocations.map(loc => loc.location_id);
    } else if (loc_id) {
      // Single location
      locationIds = [parseInt(loc_id)];
    } else {
      return res.status(400).json({
        success: false,
        message: "Missing required field: loc_id or locations (required for admin)",
      });
    }

    const disruption = await createDisruption({
      reason,
      closure_date,
      loc_id: locationIds.length === 1 ? locationIds[0] : locationIds,
      locations: locationIds,
      closure_type: closure_type || 'OTHER',
      reviewed_by,
      reported_by_student_id: null, // Admin is logging directly, not from student report
    });

    res.status(201).json({
      success: true,
      message: `Disruption/closure recorded successfully for ${locationIds.length} location(s)`,
      data: disruption,
      locations_affected: locationIds.length,
    });
  } catch (error) {
    console.error("Error creating disruption:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Error creating disruption",
    });
  }
};

exports.getAllDisruptions = async (req, res, next) => {
  try {
    const disruptions = await getAllDisruptions();
    res.json({
      success: true,
      data: disruptions,
      count: disruptions.length,
    });
  } catch (error) {
    console.error("Error fetching disruptions:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Error fetching disruptions",
    });
  }
};

exports.getDisruptionsByLocation = async (req, res, next) => {
  try {
    const { location_id } = req.params;
    const disruptions = await getDisruptionsByLocation(parseInt(location_id));
    res.json({
      success: true,
      data: disruptions,
      count: disruptions.length,
    });
  } catch (error) {
    console.error("Error fetching disruptions:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Error fetching disruptions",
    });
  }
};

// Get closures reported by students (for admin review)
exports.getStudentReportedClosures = async (req, res, next) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: "Only administrators can view student-reported closures",
      });
    }

    const closures = await getStudentReportedClosures();
    res.json({
      success: true,
      message: "Student-reported closures retrieved successfully",
      data: closures,
      count: closures.length,
    });
  } catch (error) {
    console.error("Error fetching student-reported closures:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Error fetching student-reported closures",
    });
  }
};

// Get closures logged directly by admin
exports.getAdminLoggedClosures = async (req, res, next) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: "Only administrators can view admin-logged closures",
      });
    }

    const closures = await getAdminLoggedClosures();
    res.json({
      success: true,
      message: "Admin-logged closures retrieved successfully",
      data: closures,
      count: closures.length,
    });
  } catch (error) {
    console.error("Error fetching admin-logged closures:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Error fetching admin-logged closures",
    });
  }
};


