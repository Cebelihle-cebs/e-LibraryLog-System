const authService = require('../../../services/authServices');

async function login(req, res, next) {
	try {
		const { email, password } = req.body || {};
		if (!email || !password) return res.status(400).json({ success: false, message: 'Email and password required' });
		const data = await authService.login({ email, password });
		if (!data) return res.status(401).json({ success: false, message: 'Invalid credentials' });
		res.json({ success: true, token: data.token, user: data.user });
	} catch (err) {
		next(err);
	}
}

function logout(req, res) {
	try {
		// Token is already validated by authenticate middleware
		// Just return success - token revocation can be handled client-side
		// In a production app, you might want to blacklist the token
		res.json({ success: true, message: 'Logged out successfully' });
	} catch (err) {
		// Even if there's an error, we can still log out client-side
		res.json({ success: true, message: 'Logged out' });
	}
}

function verify(req, res) {
	  
	res.json({ success: true, user: req.user });
}

module.exports = { login, logout, verify };
