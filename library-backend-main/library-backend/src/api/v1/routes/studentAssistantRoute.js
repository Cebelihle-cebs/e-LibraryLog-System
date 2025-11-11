const express = require("express");
const router = express.Router();
const studentAssistantController = require("../controllers/studentAssistantController");
const authenticate = require("../middlewares/authenticate");

router.post("/addStudentAssistant", authenticate("ADMIN"), studentAssistantController.addStudentAssistant);
router.get("/displayAllStudentAssistants", authenticate("ADMIN"), studentAssistantController.displayAllStudentAssistants);
router.delete("/removeStudentAssistantByEmail", authenticate("ADMIN"), studentAssistantController.removeStudentAssistantByEmail);

module.exports = router;
