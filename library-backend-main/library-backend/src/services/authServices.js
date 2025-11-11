const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { PrismaClient } = require('@prisma/client');
const { jwtSecret, jwtExpiresIn } = require('../config');

const prisma = new PrismaClient();

 
const tokenBlacklist = new Set();


async function findUserByEmail(email) {
	const user = await prisma.user.findUnique({ 
		where: { email },
		include: {
			administrator: true,
			studentAssistant: true,
		}
	});
	
	if (!user) return null;

	// Determine role and get the appropriate ID
	let id, role;
	
	if (user.role === 'ADMIN') {
		if (!user.administrator) return null;
		id = user.administrator.admin_id;
		role = 'admin';
	} else if (user.role === 'STUDENT_ASSISTANT') {
		if (!user.studentAssistant) return null;
		id = user.studentAssistant.stud_Assistance_id;
		role = 'assistant';
	} else {
		return null;
	}

	return {
		id,
		email: user.email,
		passwordHash: user.password,
		role
	};
}

/**
 * Authenticate user and issue JWT
 */
async function login({ email, password }) {
	const user = await findUserByEmail(email);
	if (!user) return null;

	const match = await bcrypt.compare(password, user.passwordHash);
	if (!match) return null;

	const payload = { sub: user.id, email: user.email, role: user.role };
	const token = jwt.sign(payload, jwtSecret, { expiresIn: jwtExpiresIn });
	
	// user.id from findUserByEmail is already the role-specific ID (admin_id or stud_Assistance_id)
	return { 
		token, 
		user: { id: user.id, email: user.email, role: user.role } 
	};
}


function logout(token) {
	if (!token) return false;
	tokenBlacklist.add(token);
	return true;
}


function isBlacklisted(token) {
	return tokenBlacklist.has(token);
}


function verifyToken(token) {
	if (!token) throw new Error('No token provided');
	if (isBlacklisted(token)) {
		const err = new Error('Token is revoked');
		err.status = 401;
		throw err;
	}

	try {
		const decoded = jwt.verify(token, jwtSecret);
		return decoded;
	} catch (e) {
		e.status = 401;
		throw e;
	}
}

/**
 * Update user password
 * userId is the role-specific ID (admin_id or stud_Assistance_id)
 * role is 'admin' or 'assistant'
 */
async function updatePassword(userId, role, currentPassword, newPassword) {
	let user;
	
	if (role === 'admin') {
		const admin = await prisma.administrator.findUnique({
			where: { admin_id: userId },
			include: { user: true },
		});
		if (!admin || !admin.user) {
			throw new Error('User not found');
		}
		user = admin.user;
	} else if (role === 'assistant') {
		const assistant = await prisma.studentAssistant.findUnique({
			where: { stud_Assistance_id: userId },
			include: { user: true },
		});
		if (!assistant || !assistant.user) {
			throw new Error('User not found');
		}
		user = assistant.user;
	} else {
		throw new Error('Invalid role');
	}

	// Verify current password
	const match = await bcrypt.compare(currentPassword, user.password);
	if (!match) {
		throw new Error('Current password is incorrect');
	}

	// Hash new password
	const hashedPassword = await bcrypt.hash(newPassword, 12);

	// Update password
	await prisma.user.update({
		where: { user_id: user.user_id },
		data: { password: hashedPassword },
	});

	return { success: true, message: 'Password updated successfully' };
}

module.exports = {
	login,
	logout,
	verifyToken,
	updatePassword,
	tokenBlacklist
};
