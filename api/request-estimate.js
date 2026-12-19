// POST /api/request-estimate
// Body: { name, phone, email, address, service, type, notes,
//         marketingConsent, company (spam trap) }
//
// The "Request estimate" lead form. Saves the lead and gets it in front of
// Icon right away:
//   - a 15-minute calendar event starting now, with a 0-minute reminder, so
//     a phone push notification fires immediately (same trick Kiwi uses)
//   - a Leads sheet row (shows up in admin.html)
//   - HubSpot contact + deal
//   - confirmation email to the customer + heads-up email to Icon
// The request counts as received as long as at least one of those worked.
const { createCalendarEvent } = require('./_lib/google');
const { saveLead, readContact, isBot } = require('./_lib/leads');
const { upsertContact, createDeal } = require('./_lib/hubspot');
const { sendEmail, wrapEmail, detailsTable, escapeHtml } = require('./_lib/email');
const { SERVICE_NAMES, TYPE_NAMES } = require('./_lib/catalog');
const { sendLeadWebhook } = require('./_lib/webhook');
const { findPromo } = require('./_lib/promo');
const { ipOf, allow } = require('./_lib/ratelimit');

module.exports = async (req, res) => {
  if (req.method !== 'POST') { res.status(405).json({ error: 'Method not allowed' }); return; }
  // 5 sends per 10 minutes from one visitor is plenty for a real customer.
  if (!allow('form:' + ipOf(req), 5, 10 * 60 * 1000)) { res.setHeader('Retry-After', '600'); res.status(429).json({ error: 'Too many requests. Please wait a few minutes or call us.' }); return; }
  const body = req.body || {};
  if (isBot(body)) { res.status(200).json({ success: true }); return; }

  const { contact, error } = readContact(body);
  if (error) { res.status(400).json({ error }); return; }

  const serviceName = SERVICE_NAMES[body.service] || 'Not specified';
  const typeName = TYPE_NAMES[body.type] || 'Not specified';
  const jobLine = `${serviceName} · ${typeName}`;
  // The "Talk to our tech on call" page sends the same form with via: 'tech'.
  const viaTech = body.via === 'tech';
  const kind = viaTech ? 'Tech on call request' : 'Estimate request';
  const promo = findPromo(body.promoCode);
  const promoText = promo ? `${promo.code}: ${promo.percent}% off first service` : '';
  if (promoText) contact.notes = `Promo code ${promoText}${contact.notes ? '\n' + contact.notes : ''}`;
  const hasCalendar = process.env.GOOGLE_SERVICE_ACCOUNT_JSON && process.env.GOOGLE_CALENDAR_ID;

  const tasks = {
    calendar: hasCalendar ? createCalendarEvent({
      summary: `[ICON ${kind}] ${contact.name} — ${jobLine}`,
      description:
        `Call back: ${contact.phone}\nEmail: ${contact.email}\nAddress: ${contact.address}\n` +
        `Job: ${jobLine}\nDetails: ${contact.notes || 'none'}\nMarketing texts/emails OK: ${contact.marketingConsent ? 'Yes' : 'No'}`,
      notifyNow: true,
    }) : Promise.resolve(null),
    sheet: saveLead({
      Type: kind, Status: 'New', Name: contact.name, Phone: contact.phone, Email: contact.email,
      Address: contact.address, Service: serviceName, 'Job type': typeName, 'Customer notes': contact.notes,
      'Marketing OK': contact.marketingConsent ? 'Yes' : 'No',
    }),
    crm: (async () => {
      const c = await upsertContact({ ...contact, lifecycleStage: 'lead' });
      if (c) await createDeal({ contactId: c.id, name: `Estimate — ${jobLine} — ${contact.name}` });
      return c;
    })(),
    webhook: sendLeadWebhook({
      type: 'estimate_request', service: body.service, serviceName, jobType: body.type, jobTypeName: typeName, ...contact,
      notes: viaTech ? `Came in through "Talk to our tech on call" (they now have Alex's number).${contact.notes ? '\n' + contact.notes : ''}` : contact.notes,
    }),
    notify: sendEmail({
      to: process.env.BUSINESS_EMAIL,
      replyTo: contact.email,
      subject: `New ${kind.toLowerCase()}: ${contact.name} — ${jobLine}`,
      html: wrapEmail(`
        <p style="margin:0 0 8px;font-size:18px;">New ${kind.toLowerCase()}</p>
        ${detailsTable([
          ['Name', contact.name], ['Phone', contact.phone], ['Email', contact.email], ['Address', contact.address],
          ['Service', serviceName], ['Need', typeName], ['Details', contact.notes],
          ['Marketing OK', contact.marketingConsent ? 'Yes' : 'No'],
        ])}
      `),
    }),
  };

  const names = Object.keys(tasks);
  const results = await Promise.allSettled(Object.values(tasks));
  const saved = results.some((r, i) => r.status === 'fulfilled' && r.value && names[i] !== 'notify') ||
    (results[names.indexOf('notify')].status === 'fulfilled' && results[names.indexOf('notify')].value);
  results.forEach((r, i) => { if (r.status === 'rejected') console.error(`[request-estimate ${names[i]}]`, r.reason && r.reason.message); });

  if (!saved) {
    res.status(503).json({ error: 'Your request didn\'t go through. Please call 480-263-1930 and we\'ll take it over the phone.' });
    return;
  }

  try {
    await sendEmail({
      to: contact.email,
      subject: 'We got your estimate request — Icon Irrigation & Lighting',
      html: wrapEmail(`
        <p style="margin:0 0 8px;font-size:18px;">Thanks, ${escapeHtml(contact.name.split(' ')[0])}. We got your request.</p>
        <p style="color:#a29d94;font-size:14px;">We'll call you within one business day to talk through your project.</p>
        ${detailsTable([['Service', serviceName], ['Need', typeName], ['Address', contact.address], ['Your notes', contact.notes]])}
      `),
    });
  } catch (e) {
    console.error('[request-estimate customer email]', e.message);
  }

  res.status(200).json({ success: true });
};
