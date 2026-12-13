const nodemailer = require('nodemailer');

let transporter;

function getTransporter() {
  if (transporter) return transporter;
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_SECURE } = process.env;
  if (!SMTP_HOST || !SMTP_USER) {
    return null;
  }
  transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT) || 587,
    secure: SMTP_SECURE === 'true',
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });
  return transporter;
}

async function sendMail({ to, subject, html, text }) {
  const tx = getTransporter();
  const from = process.env.EMAIL_FROM || 'Ultimate Fit Zone';
  if (!tx) {
    console.warn('[email] SMTP not configured; skipping send to', to);
    return { skipped: true };
  }
  await tx.sendMail({ from, to, subject, html, text });
  return { sent: true };
}

module.exports = { sendMail };
