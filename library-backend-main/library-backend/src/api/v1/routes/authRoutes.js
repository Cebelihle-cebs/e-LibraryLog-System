//authRoutes
const express = require('express');
const router = express.Router();
const authController = require('../controllers/auth');
const passwordController = require('../controllers/passwordController');
const authenticate = require('../middlewares/authenticate');

router.post('/login', express.json(), authController.login);
// Logout doesn't require auth - allow even if token is invalid
router.post('/logout', (req, res, next) => {
  // Try to authenticate, but don't fail if it doesn't work
  const header = req.headers.authorization || '';
  const token = header.replace(/^Bearer\s+/i, '') || null;
  if (token) {
    // Try to validate token, but continue even if invalid
    try {
      const authService = require('../../../services/authServices');
      const decoded = authService.verifyToken(token);
      req.user = { id: decoded.sub, email: decoded.email, role: decoded.role };
    } catch (err) {
      // Token invalid, but continue anyway
      console.log('Logout: Invalid token, but allowing logout');
    }
  }
  authController.logout(req, res, next);
});
router.get('/verify', authenticate, authController.verify);
router.put('/update-password', authenticate, passwordController.updatePassword);

module.exports = router;
