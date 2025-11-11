const nodemailer = require("nodemailer");

const sendCredentials = async (toEmail, tempPassword, name) => {
  try {
    const transporter = nodemailer.createTransport({
      host: "smtp.example.com",
      port: 587,
      secure: false,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });

    const info = await transporter.sendMail({
      from: '"Admin" <no-reply@example.com>',
      to: toEmail,
      subject: "Your Student Assistant Credentials",
      html: `<p>Hi ${name},</p>
             <p>Your account has been created.</p>
             <p>Email: ${toEmail}<br>Password: ${tempPassword}</p>`,
    });

    return { sent: true, info };
  } catch (err) {
    return { sent: false, error: err.message };
  }
};

module.exports = { sendCredentials };
