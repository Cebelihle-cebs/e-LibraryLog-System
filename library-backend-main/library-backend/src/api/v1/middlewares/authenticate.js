const jwt = require("jsonwebtoken");

module.exports = (role) => (req, res, next) => {
  const token = req.headers.authorization?.split(" ")[1];
  if (!token) return res.status(401).json({ message: "Unauthorized" });

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (!decoded.user_id || !decoded.role) {
      return res.status(401).json({ message: "Invalid token payload" });
    }

    if (role && decoded.role.toUpperCase() !== role.toUpperCase()) {
      return res.status(403).json({ message: "Forbidden" });
    }

    req.user = { id: decoded.user_id, role: decoded.role, campus: decoded.campus || null };
    next();
  } catch (err) {
    console.error("JWT Verification Error:", err.message);
    return res.status(401).json({ message: "Invalid token" });
  }
};
