const nodemailer = require("nodemailer");

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

async function sendDownAlert(toEmail, monitor) {
  try {
    await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to: toEmail,
      subject: `ALERT: ${monitor.name} is DOWN`,
      text: `Your website "${monitor.name}" (${monitor.url}) is not responding.\n\nTime: ${new Date().toLocaleString()}`,
    });
    console.log("Alert email sent to", toEmail);
  } catch (err) {
    console.log("Email error:", err.message);
  }
}

async function sendOtpEmail(toEmail, otp) {
  // printed in the terminal too, so you can test even if Gmail is not set up
  console.log(`Password reset code for ${toEmail}: ${otp}`);
  try {
    await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to: toEmail,
      subject: "Your password reset code",
      text: `Your code is ${otp}. It is valid for 10 minutes.\n\nIf you did not ask for this, ignore this email.`,
    });
    console.log("OTP email sent to", toEmail);
  } catch (err) {
    console.log("Email error:", err.message);
  }
}

module.exports = { sendDownAlert, sendOtpEmail };