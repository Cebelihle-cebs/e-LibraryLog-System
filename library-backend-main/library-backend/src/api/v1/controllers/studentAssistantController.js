const {
  createStudentAssistant,
  getAllStudentAssistants,
  removeStudentAssistantByEmail,
} = require("../../../services/studentAssistantService");

// Add Student Assistant
exports.addStudentAssistant = async (req, res) => {
  try {
    const { name, email, cellphone, location_id, campus } = req.body;
    const createdBy = req.user.id;

    const studentAssistant = await createStudentAssistant(
      name,
      email,
      cellphone,
      createdBy,
      location_id,
      campus
    );

    res.json({
      success: true,
      message: studentAssistant.emailSent
        ? "Student assistant added and credentials sent via email!"
        : `Student assistant added. Email not sent: ${studentAssistant.emailError || "unknown error"}`,
      data: studentAssistant,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// Display all student assistants
exports.displayAllStudentAssistants = async (req, res) => {
  try {
    const studentAssistants = await getAllStudentAssistants(req.user.id);
    res.json({ success: true, count: studentAssistants.length, data: studentAssistants });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// Remove (soft delete) student assistant
exports.removeStudentAssistantByEmail = async (req, res) => {
  try {
    const email = req.query.email || req.body.email;
    const studentAssistant = await removeStudentAssistantByEmail(email);
    res.json({
      success: true,
      message: `Student assistant ${email} has been deactivated`,
      data: studentAssistant,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
