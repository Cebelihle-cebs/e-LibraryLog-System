const express = require("express");
const authenticate = require("../middlewares/authenticate");
const locationController = require("../controllers/locationController");

const router = express.Router();

router.post(
  "/",
  authenticate("admin"),
  locationController.createLocation
);

router.get(
  "/",
  authenticate("admin", "assistant"),
  locationController.getAllLocations
);

router.get(
  "/:location_id",
  authenticate("admin", "assistant"),
  locationController.getLocationById
);

module.exports = router;


