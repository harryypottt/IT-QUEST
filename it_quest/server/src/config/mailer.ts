import nodemailer from 'nodemailer';

// Gamitin ang App Password ng Gmail account na magse-send ng email
export const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER, // e.g., 'itquest.ptc@gmail.com'
    pass: process.env.EMAIL_PASS, // Gmail App Password (16 characters)
  },
});