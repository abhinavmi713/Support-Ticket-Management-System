import nodemailer from 'nodemailer';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

let transporter;
let suppressed = false;

export async function withEmailsSuppressed(fn) {
  suppressed = true;
  try {
    return await fn();
  } finally {
    suppressed = false;
  }
}

function getTransporter() {
  if (transporter) return transporter;
  if (env.mail.host) {
    transporter = nodemailer.createTransport({
      host: env.mail.host,
      port: env.mail.port,
      secure: env.mail.secure,
      auth: env.mail.user ? { user: env.mail.user, pass: env.mail.pass } : undefined,
    });
  } else {
    // No SMTP configured: render the message but do not deliver it.
    transporter = nodemailer.createTransport({ jsonTransport: true });
  }
  return transporter;
}

const escapeHtml = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char],
  );

export function renderEmail({ heading, body, ticket }) {
  const link = ticket ? `${env.appUrl}/tickets/${ticket._id}` : env.appUrl;
  const html = `
  <div style="font-family:Segoe UI,Arial,sans-serif;background:#f4f6fb;padding:24px">
    <div style="max-width:560px;margin:auto;background:#fff;border-radius:12px;overflow:hidden;border:1px solid #e5e7eb">
      <div style="background:#4f46e5;color:#fff;padding:16px 24px;font-size:18px;font-weight:600">HelpDesk</div>
      <div style="padding:24px;color:#111827">
        <h2 style="margin:0 0 12px;font-size:18px">${escapeHtml(heading)}</h2>
        ${ticket ? `<p style="margin:0 0 12px;color:#6b7280">${escapeHtml(ticket.ticketNumber)} &middot; ${escapeHtml(ticket.title)}</p>` : ''}
        <p style="margin:0 0 20px;line-height:1.6">${escapeHtml(body)}</p>
        <a href="${link}" style="display:inline-block;background:#4f46e5;color:#fff;text-decoration:none;padding:10px 18px;border-radius:8px">View ticket</a>
      </div>
    </div>
  </div>`;
  const text = `${heading}\n\n${ticket ? `${ticket.ticketNumber} - ${ticket.title}\n\n` : ''}${body}\n\n${link}`;
  return { html, text };
}

export async function sendEmail({ to, subject, heading, body, ticket }) {
  if (!env.mail.enabled || env.isTest || suppressed || !to) return null;
  const { html, text } = renderEmail({ heading, body, ticket });
  const info = await getTransporter().sendMail({ from: env.mail.from, to, subject, html, text });
  logger.info(`Email "${subject}" ${env.mail.host ? 'sent' : 'rendered (no SMTP configured)'} to ${to}`);
  return info;
}
