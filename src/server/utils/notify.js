// In-app notifications, plus the same message by email.
import nodemailer from 'nodemailer';
import { query, queryOne } from '../config/db.js';

let transport;

async function sendMail(to, subject, body) {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM } = process.env;
  if (!SMTP_HOST) {
    if (process.env.NODE_ENV !== 'test') console.log(`[email] to ${to}: ${subject} - ${body}`);
    return;
  }
  transport ||= nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT) || 587,
    secure: Number(SMTP_PORT) === 465,
    auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASS } : undefined,
  });
  await transport.sendMail({ from: SMTP_FROM || SMTP_USER, to, subject, text: body });
}

export async function notify(userId, title, message, link = '') {
  const clean = message.slice(0, 600);
  await query('INSERT INTO notifications (user_id, title, message, link) VALUES (?, ?, ?, ?)', [userId, title, clean, link]);
  const user = await queryOne('SELECT email FROM users WHERE id = ?', [userId]);
  if (!user) return;
  const footer = link ? `\n\n${process.env.APP_URL || ''}${link}` : '';
  // Do not make the visitor wait for the mail server
  sendMail(user.email, title, clean + footer).catch((err) => console.warn('Email failed:', err.message));
}

export async function notifyAdmins(title, message, link) {
  const admins = await query("SELECT id FROM users WHERE role IN ('admin','superadmin') AND status = 'active'");
  for (const admin of admins) await notify(admin.id, title, message, link);
}
