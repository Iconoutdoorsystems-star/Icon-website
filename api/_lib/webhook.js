// Optional hand-off to any other tool (estimating software, a different CRM,
// Zapier, Make, etc.). If LEAD_WEBHOOK_URL is set, every booking and
// estimate request is also POSTed there as JSON. Leave it unset to skip.
// LEAD_WEBHOOK_SECRET (optional) is sent as the X-Icon-Signature header,
// an HMAC-SHA256 of the body, so the receiving tool can check it's really us.
const crypto = require('crypto');

async function sendLeadWebhook(payload) {
  const url = process.env.LEAD_WEBHOOK_URL;
  if (!url) return null;
  const body = JSON.stringify({ source: 'icon-website', sentAt: new Date().toISOString(), ...payload });
  const headers = { 'Content-Type': 'application/json' };
  if (process.env.LEAD_WEBHOOK_SECRET) {
    headers['X-Icon-Signature'] = crypto.createHmac('sha256', process.env.LEAD_WEBHOOK_SECRET).update(body).digest('hex');
  }
  const res = await fetch(url, { method: 'POST', headers, body });
  if (!res.ok) throw new Error(`Lead webhook returned ${res.status}`);
  return true;
}

module.exports = { sendLeadWebhook };
