const prisma = require("../config/prisma");
const bcrypt = require("bcryptjs");
const EmailService = require("./emailService");

// Create Student Assistant
const createStudentAssistant = async (name, email, cellphone, createdByUserId, location_id, campus) => {
  // Validate email and campus
  if (!email.endsWith("@tut4life.ac.za")) throw new Error("Email must end with @tut4life.ac.za");
  const validCampuses = ["Emalahleni", "Polokwane"];
  if (!validCampuses.includes(campus)) throw new Error(`Invalid campus. Must be one of: ${validCampuses.join(", ")}`);

  const admin = await prisma.administrator.findUnique({ where: { user_id: createdByUserId }, select: { campus: true } });
  if (!admin) throw new Error("Admin not found");

  // Generate password
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let tempPassword = "";
  for (let i = 0; i < 8; i++) tempPassword += chars.charAt(Math.floor(Math.random() * chars.length));
  const hashedPassword = await bcrypt.hash(tempPassword, 12);

  // Create user
  const user = await prisma.user.create({ data: { email, password: hashedPassword, role: "STUDENT_ASSISTANT" } });

  // Create student assistant
  const studentAssistant = await prisma.studentAssistant.create({
    data: { user_id: user.user_id, createdBy: createdByUserId, location_id: location_id || 1, name, phone: cellphone, campus },
    include: { user: { select: { email: true } }, location: true },
  });

  // Send email
  let emailSent = false, emailError = null;
  try {
    const result = await EmailService.sendCredentials(email, tempPassword, name);
    emailSent = result.sent;
    if (!result.sent) emailError = result.error || "Unknown error";
  } catch (err) { emailError = err.message; }

  studentAssistant.emailSent = emailSent;
  studentAssistant.tempPassword = tempPassword;
  if (emailError) studentAssistant.emailError = emailError;

  return studentAssistant;
};

// Get all student assistants for admin campus
const getAllStudentAssistants = async (adminUserId) => {
  const admin = await prisma.administrator.findUnique({ where: { user_id: adminUserId }, select: { campus: true } });
  if (!admin) throw new Error("Admin not found");

  const assistants = await prisma.studentAssistant.findMany({ where: { campus: admin.campus }, include: { user: true, location: true }, orderBy: { created_Date: "desc" } });

  return assistants.map(a => ({
    id: a.stud_Assistance_id,
    name: a.name,
    email: a.user?.email,
    phone: a.phone,
    campus: a.campus,
    location: a.location?.name,
    status: a.status,
  }));
};

// Remove (soft delete)
const removeStudentAssistantByEmail = async (email) => {
  const user = await prisma.user.findUnique({ where: { email }, include: { studentAssistant: true } });
  if (!user || !user.studentAssistant) throw new Error("Student assistant not found");

  return await prisma.studentAssistant.update({ where: { stud_Assistance_id: user.studentAssistant.stud_Assistance_id }, data: { status: "DEACTIVATED" } });
};

module.exports = { createStudentAssistant, getAllStudentAssistants, removeStudentAssistantByEmail };
