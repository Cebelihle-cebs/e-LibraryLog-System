const authService = require("../../../services/authServices");

exports.updatePassword = async (req, res, next) => {
  try {
    const userId = req.user.id; // Get role-specific ID from token
    const role = req.user.role; // Get role from token
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: "Current password and new password are required",
      });
    }

    if (newPassword.length < 8 || newPassword.length > 12) {
      return res.status(400).json({
        success: false,
        message: "New password must be between 8 and 12 characters",
      });
    }

    await authService.updatePassword(userId, role, currentPassword, newPassword);

    res.json({
      success: true,
      message: "Password updated successfully",
    });
  } catch (error) {
    console.error("Error updating password:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Error updating password",
    });
  }
};

