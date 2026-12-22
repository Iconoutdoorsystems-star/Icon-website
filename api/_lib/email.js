// Shared helper: confirmation emails through Resend's REST API (plain
// fetch, no SDK). Same pattern as the Kiwi Pools site, with Icon's own key,
// sender and branding.
//
// Fails soft: if RESEND_API_KEY isn't set yet, sendEmail does nothing, and
// callers catch errors so an email hiccup never undoes a saved booking.
//
// EMAIL_FROM should be an address on a domain verified in Icon's Resend
// account, e.g. "Icon Irrigation & Lighting <bookings@iconoutdoorsystems.com>".
// Until then Resend's shared test sender is used, which only delivers to
// the Resend account owner's own inbox.
const DEFAULT_FROM = 'Icon Irrigation & Lighting <onboarding@resend.dev>';
const PHONE = '480-228-9163';

function escapeHtml(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

async function sendEmail({ to, subject, html, replyTo }) {
  if (!process.env.RESEND_API_KEY || !to) return null;

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM || DEFAULT_FROM,
      to,
      subject,
      html,
      ...(replyTo ? { reply_to: replyTo } : process.env.BUSINESS_EMAIL ? { reply_to: process.env.BUSINESS_EMAIL } : {}),
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error('Resend send failed: ' + JSON.stringify(data));
  return data;
}

// rows: [[label, value], ...] — values are escaped here.
function detailsTable(rows) {
  return `<table style="width:100%;border-collapse:collapse;margin:20px 0;">${rows
    .filter(([, v]) => v)
    .map(([k, v]) => `<tr><td style="padding:8px 0;color:#8a857c;border-bottom:1px solid #23272c;">${escapeHtml(k)}</td><td style="padding:8px 0;text-align:right;border-bottom:1px solid #23272c;">${escapeHtml(v)}</td></tr>`)
    .join('')}</table>`;
}

function wrapEmail(bodyHtml, accent = '#f28c28') {
  return `
  <div style="background:#07090c;padding:32px 16px;">
    <div style="font-family:Montserrat,Arial,sans-serif;max-width:540px;margin:0 auto;color:#ede6da;background:#121519;border:1px solid #23272c;border-radius:12px;padding:32px;">
      <p style="margin:0 0 4px;font-size:22px;letter-spacing:4px;color:#ede6da;">ICON</p>
      <p style="margin:0 0 24px;font-size:11px;letter-spacing:5px;color:#a29d94;">IRRIGATION &amp; LIGHTING</p>
      <div style="height:2px;background:${accent};margin-bottom:24px;"></div>
      ${bodyHtml}
      <p style="margin-top:32px;font-size:13px;color:#a29d94;line-height:1.6;">
        Questions? Reply to this email or call ${PHONE}.<br>
        <em>Illuminate. Irrigate. Protect.</em>
      </p>
    </div>
  </div>`;
}

module.exports = { sendEmail, wrapEmail, detailsTable, escapeHtml };
