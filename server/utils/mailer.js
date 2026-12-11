const nodemailer = require('nodemailer');
const { getMailProvider, isMailConfigured } = require('../config/env');

let cachedTransporter = null;

const getSmtpTransporter = () => {
  if (cachedTransporter) return cachedTransporter;
  const port = Number(process.env.SMTP_PORT || 587);
  cachedTransporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
  return cachedTransporter;
};

const escapeHtml = (value) =>
  String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const wrapHtmlTemplate = ({ heading, bodyHtml }) => `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px;background:#F2F6FA;font-family:'Noto Sans',Arial,sans-serif;color:#1A2433;">
    <table width="100%" cellpadding="0" cellspacing="0" style="max-width:580px;margin:0 auto;background:#FFFFFF;border:1px solid #CBD5E1;border-radius:4px;">
      <tr>
        <td style="height:4px;background:#0B3C6F;"></td>
      </tr>
      <tr>
        <td style="padding:20px 24px;border-bottom:1px solid #CBD5E1;">
          <div style="font-size:18px;font-weight:700;color:#0B3C6F;">NammaFix</div>
          <div style="font-size:12px;color:#4A5668;">Citizen Grievance Redressal Portal, Bengaluru</div>
        </td>
      </tr>
      <tr>
        <td style="padding:24px;">
          <h1 style="margin:0 0 12px;font-size:18px;color:#0B3C6F;">${escapeHtml(heading)}</h1>
          ${bodyHtml}
        </td>
      </tr>
      <tr>
        <td style="padding:14px 24px;background:#F2F6FA;border-top:1px solid #CBD5E1;font-size:11px;color:#4A5668;">
          NammaFix is an academic project and is not an official service of any government body.
        </td>
      </tr>
    </table>
  </body>
</html>`;

/**
 * Single provider-agnostic mail transport entrypoint supporting SMTP, Resend HTTPS API, and Brevo HTTPS API.
 * In development without configured credentials, prints a clear console fallback (never in production).
 */
const sendMail = async ({ to, subject, text, html, devOtpNotice = null }) => {
  const provider = getMailProvider();
  const from = process.env.MAIL_FROM || 'NammaFix <no-reply@nammafix.example>';

  if (!isMailConfigured()) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error(`Mail provider "${provider}" is not configured in production.`);
    }
    if (process.env.NODE_ENV !== 'test') {
      console.warn('------------------------------------------------------------');
      console.warn(`[DEV MAIL FALLBACK - NOT FOR PRODUCTION] To: ${to}`);
      console.warn(`Subject: ${subject}`);
      if (devOtpNotice) {
        console.warn(`OTP Code (${devOtpNotice.purpose}): ${devOtpNotice.code} (expires in 10 min)`);
      } else {
        console.warn(text);
      }
      console.warn('------------------------------------------------------------');
    }
    return { delivered: false, fallback: 'console', provider };
  }

  if (provider === 'resend') {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ from, to: [to], subject, text, html }),
    });
    if (!response.ok) {
      const errBody = await response.text();
      throw new Error(`Resend API error (${response.status}): ${errBody}`);
    }
    return { delivered: true, provider: 'resend' };
  }

  if (provider === 'brevo') {
    const match = from.match(/^(.*)<([^>]+)>$/);
    const sender = match
      ? { name: match[1].trim(), email: match[2].trim() }
      : { name: 'NammaFix', email: from.trim() };

    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': process.env.BREVO_API_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        sender,
        to: [{ email: to }],
        subject,
        textContent: text,
        htmlContent: html,
      }),
    });
    if (!response.ok) {
      const errBody = await response.text();
      throw new Error(`Brevo API error (${response.status}): ${errBody}`);
    }
    return { delivered: true, provider: 'brevo' };
  }

  const transporter = getSmtpTransporter();
  await transporter.sendMail({ from, to, subject, text, html });
  return { delivered: true, provider: 'smtp' };
};

const sendOtpEmail = async ({ to, name, otp, purpose }) => {
  const isReset = purpose === 'reset_password';
  const subject = isReset
    ? 'NammaFix Password Reset Verification Code'
    : 'NammaFix Email Verification Code';
  const actionLabel = isReset ? 'reset your password' : 'verify your NammaFix citizen account';

  const text = [
    `Hello ${name || 'Resident'},`,
    '',
    `Your 6-digit NammaFix verification code to ${actionLabel} is: ${otp}`,
    'This code expires in 10 minutes and can be tried up to 5 times.',
    '',
    'If you did not request this code, please ignore this email.',
  ].join('\n');

  const html = wrapHtmlTemplate({
    heading: isReset ? 'Reset your password' : 'Verify your email address',
    bodyHtml: `
      <p style="margin:0 0 12px;line-height:1.6;">Hello ${escapeHtml(name || 'Resident')},</p>
      <p style="margin:0 0 16px;line-height:1.6;">Use this 6-digit code to ${escapeHtml(actionLabel)}:</p>
      <div style="margin:0 0 16px;padding:14px 18px;background:#F2F6FA;border:1px solid #0B3C6F;border-radius:4px;font-family:'Roboto Mono',monospace;font-size:26px;font-weight:700;letter-spacing:0.28em;color:#0B3C6F;text-align:center;">
        ${escapeHtml(otp)}
      </div>
      <p style="margin:0;font-size:13px;color:#4A5668;line-height:1.6;">
        This code expires in 10 minutes. Never share this code with anyone.
      </p>
    `,
  });

  return sendMail({
    to,
    subject,
    text,
    html,
    devOtpNotice: { purpose, code: otp },
  });
};

const sendWelcomeEmail = async ({ to, name }) => {
  const subject = 'Welcome to NammaFix Bengaluru';
  const text = [
    `Hello ${name || 'Resident'},`,
    '',
    'Your email address has been verified and your NammaFix citizen account is active.',
    'You can now report civic grievances in your Bengaluru ward and track their progress.',
  ].join('\n');

  const html = wrapHtmlTemplate({
    heading: 'Email verified — Welcome to NammaFix',
    bodyHtml: `
      <p style="margin:0 0 12px;line-height:1.6;">Hello ${escapeHtml(name || 'Resident')},</p>
      <p style="margin:0 0 12px;line-height:1.6;">Your email is verified and your NammaFix citizen account is now ready.</p>
      <p style="margin:0;line-height:1.6;">Sign in anytime to report civic issues across Bengaluru wards and follow status updates.</p>
    `,
  });

  return sendMail({ to, subject, text, html });
};

const sendPasswordResetSuccessEmail = async ({ to, name }) => {
  const subject = 'Your NammaFix password was updated';
  const text = `Hello ${name || 'Resident'},\n\nYour NammaFix password has been changed. Earlier sessions have been signed out automatically.`;
  const html = wrapHtmlTemplate({
    heading: 'Password updated',
    bodyHtml: `
      <p style="margin:0 0 12px;line-height:1.6;">Hello ${escapeHtml(name || 'Resident')},</p>
      <p style="margin:0;line-height:1.6;">Your password was updated successfully. All older login tokens have been invalidated.</p>
    `,
  });
  return sendMail({ to, subject, text, html });
};

const sendStatusUpdateEmail = async ({ to, name, complaintId, title, ward, status, remark }) => {
  const shortRef = `NF-${String(complaintId).slice(-6).toUpperCase()}`;
  const subject = `[${shortRef}] Complaint status updated to ${status}`;
  const text = [
    `Hello ${name || 'Resident'},`,
    '',
    `Your complaint "${title}" (${shortRef}, ${ward}) has been updated to: ${status}.`,
    remark ? `Official remark: ${remark}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const html = wrapHtmlTemplate({
    heading: `Complaint ${shortRef} is now ${status}`,
    bodyHtml: `
      <p style="margin:0 0 12px;line-height:1.6;">Hello ${escapeHtml(name || 'Resident')},</p>
      <p style="margin:0 0 10px;line-height:1.6;">
        <strong>${escapeHtml(title)}</strong> (${escapeHtml(ward)}) was updated to <strong>${escapeHtml(status)}</strong>.
      </p>
      ${remark ? `<p style="margin:0;padding:10px 12px;background:#F2F6FA;border-left:3px solid #0B3C6F;">${escapeHtml(remark)}</p>` : ''}
    `,
  });

  return sendMail({ to, subject, text, html });
};

const sendAssignmentEmail = async ({ to, officialName, complaintId, title, ward, priority, address }) => {
  const shortRef = `NF-${String(complaintId).slice(-6).toUpperCase()}`;
  const subject = `[${shortRef}] New ${ward} complaint assigned (${priority})`;
  const text = [
    `Hello ${officialName || 'Ward Official'},`,
    '',
    `A ${priority}-priority complaint in ${ward} has been assigned to you: "${title}" (${shortRef}).`,
    `Location: ${address}`,
  ].join('\n');

  const html = wrapHtmlTemplate({
    heading: `New assignment: ${shortRef}`,
    bodyHtml: `
      <p style="margin:0 0 12px;line-height:1.6;">Hello ${escapeHtml(officialName || 'Ward Official')},</p>
      <p style="margin:0 0 10px;line-height:1.6;">You have been assigned complaint <strong>${escapeHtml(title)}</strong> (${escapeHtml(shortRef)}).</p>
      <p style="margin:0 0 6px;"><strong>Ward:</strong> ${escapeHtml(ward)}</p>
      <p style="margin:0 0 6px;"><strong>Priority:</strong> ${escapeHtml(priority)}</p>
      <p style="margin:0;"><strong>Address:</strong> ${escapeHtml(address)}</p>
    `,
  });

  return sendMail({ to, subject, text, html });
};

module.exports = {
  sendMail,
  sendOtpEmail,
  sendWelcomeEmail,
  sendPasswordResetSuccessEmail,
  sendStatusUpdateEmail,
  sendAssignmentEmail,
};
