const locationService = require("../../../services/locationService");

exports.createLocation = async (req, res, next) => {
  try {
    const { name } = req.body;

    if (!name) {
      return res.status(400).json({
        success: false,
        message: "Location name is required",
      });
    }

    const location = await locationService.createLocation(name);
    res.status(201).json({
      success: true,
      message: "Location added successfully",
      data: location,
    });
  } catch (error) {
    console.error("Error creating location:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Error creating location",
    });
  }
};

exports.getAllLocations = async (req, res, next) => {
  try {
    const locations = await locationService.getAllLocations();
    res.json({
      success: true,
      data: locations,
      count: locations.length,
    });
  } catch (error) {
    console.error("Error fetching locations:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Error fetching locations",
    });
  }
};

exports.getLocationById = async (req, res, next) => {
  try {
    const { location_id } = req.params;
    const location = await locationService.getLocationById(parseInt(location_id));

    if (!location) {
      return res.status(404).json({
        success: false,
        message: "Location not found",
      });
    }

    res.json({
      success: true,
      data: location,
    });
  } catch (error) {
    console.error("Error fetching location:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Error fetching location",
    });
  }
};


