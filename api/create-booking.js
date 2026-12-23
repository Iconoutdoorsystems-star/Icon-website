// POST /api/create-booking
// Body: { service, type, packageId, date, windowId, name, phone, email,
//         address, notes, marketingConsent, addons (list of add-on ids),
//         sourceId + verificationToken (Square card token), company (spam trap) }
//
// Fixed-price packages (the $99 repair call-out + optional inspection) are
// charged by card through Square when the Square settings are present: the
// card is charged after the slot check and before the calendar event, and
// refunded automatically if the event can't be created.
//
// Icon's version of the Kiwi Pools booking backend. Kiwi charged a card
// first; Icon books the visit without payment (the package price is a
// starting price that gets confirmed on site). Steps:
//   1. look up the package + window from data/packages.json (never trust
//      the browser's names or prices)
//   2. re-check the Google Calendar so nobody double-books a window
//   3. create the calendar event (this is what actually holds the slot)
//   4. best-effort: Leads sheet row, HubSpot contact + deal, confirmation
//      email to the customer, and a heads-up email to Icon
// Steps in 4 can fail without undoing the booking.
const { findPackage, findWindow } = require('./_lib/catalog');
const { ipOf, allow } = require('./_lib/ratelimit');
const { isWindowOpen, windowTimes } = require('./_lib/availability');
const { createCalendarEvent } = require('./_lib/google');
const { saveLead, readContact, isBot } = require('./_lib/leads');
const { upsertContact, createDeal } = require('./_lib/hubspot');
const { sendEmail, wrapEmail, detailsTable, escapeHtml } = require('./_lib/email');
const { findPromo } = require('./_lib/promo');
const { sendLeadWebhook } = require('./_lib/webhook');
const { squareConfig, chargeCard, refundPayment } = require('./_lib/square');

const ACCENTS = { lighting: '#f28c28', irrigation: '#1aa7ec', drainage: '#19c3b4' };

module.exports = async (req, res) => {
  if (req.method !== 'POST') { res.status(405).json({ error: 'Method not allowed' }); return; }
  // 5 sends per 10 minutes from one visitor is plenty for a real customer.
  if (!allow('form:' + ipOf(req), 5, 10 * 60 * 1000)) { res.setHeader('Retry-After', '600'); res.status(429).json({ error: 'Too many requests. Please wait a few minutes or call us.' }); return; }
  const body = req.body || {};

  if (isBot(body)) { res.status(200).json({ success: true }); return; }

  const { contact, error } = readContact(body);
  if (error) { res.status(400).json({ error }); return; }
  if (body.termsAccepted !== true) {
    res.status(400).json({ error: 'Please agree to the pricing terms and terms of service to book.' });
    return;
  }

  const found = findPackage(body.service, body.type, body.packageId);
  const win = findWindow(body.windowId);
  if (!found || !win || !/^\d{4}-\d{2}-\d{2}$/.test(body.date || '')) {
    res.status(400).json({ error: 'Please pick a package, a date and an arrival window.' });
    return;
  }
  if (!process.env.GOOGLE_SERVICE_ACCOUNT_JSON || !process.env.GOOGLE_CALENDAR_ID) {
    res.status(503).json({ error: 'Online booking isn\'t switched on yet. Please call 480-228-9163 or request an estimate.' });
    return;
  }

  const { serviceName, typeName, pkg } = found;
  // Repair call-outs have a fixed price and can carry an inspection add-on.
  const wanted = Array.isArray(body.addons) ? body.addons.map(String) : [];
  const picked = found.addons.filter((a) => wanted.includes(a.id));
  const addonSum = picked.reduce((n, a) => n + a.price, 0);
  // Paid online: a fixed price (repair call-out) or a deposit (maintenance).
  const isDeposit = typeof pkg.deposit === 'number';
  const base = isDeposit ? pkg.deposit : typeof pkg.price === 'number' ? pkg.price : null;
  const fixed = base !== null;
  const money = (n) => '$' + (Number.isInteger(n) ? n : n.toFixed(2));
  const r2 = (x) => Math.round(x * 100) / 100;
  // Promo code (e.g. LUCKYICON from the pop-up): a fixed price is charged
  // with the discount; a deposit stays the same and the discount comes off
  // the final bill. Checked here so a changed price in the browser can't stick.
  const promo = findPromo(body.promoCode);
  const listTotal = fixed ? base + addonSum : pkg.startingAt;
  const promoSavings = promo && fixed && !isDeposit ? r2(listTotal * promo.percent / 100) : 0;
  const total = fixed ? r2(listTotal - promoSavings) : listTotal;
  const promoText = promo
    ? `${promo.code}: ${promo.percent}% off first service${promoSavings ? ` (saved ${money(promoSavings)}, already taken off)` : ' (take it off the final bill)'}`
    : '';
  const priceLabel = isDeposit && pkg.depositLabel
    ? `${pkg.depositLabel[0].toUpperCase()}${pkg.depositLabel.slice(1)} (paid now)`
    : isDeposit
    ? `Deposit${typeof pkg.price === 'number' ? ` (package ${money(pkg.price)}, ${money(pkg.price - pkg.deposit)} due when the job is done)` : ' (rest due when the job is done)'}`
    : fixed ? 'Price' : 'Starting price';
  const priceText = fixed ? money(base) : typeof pkg.startingAt === 'number' ? money(pkg.startingAt) : 'custom quote';
  const build = found.pkg && body.packageId === 'build' && typeof body.build === 'string'
    ? body.build.replace(/[^\S\n]+/g, ' ').replace(/[<>]/g, '').slice(0, 2000).trim() : '';
  const addonText = picked.length ? picked.map((a) => `${a.name} (${money(a.price)})`).join(', ') : 'None';
  const addonNames = picked.map((a) => a.name).join(' + ');
  const totalText = fixed ? money(total) : priceText;
  const date = body.date;
  const dateLabel = new Date(date + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' });
  const jobLine = `${serviceName} · ${typeName} · ${pkg.name}`;
  const takePayment = fixed && squareConfig().enabled;
  if (takePayment && !body.sourceId) {
    res.status(400).json({ error: 'Please enter your card details to pay for the visit.' });
    return;
  }
  let payment = null;

  try {
    if (!(await isWindowOpen(date, win.id))) {
      res.status(409).json({ code: 'slot_taken', error: 'That arrival window was just taken. Please pick another time.' });
      return;
    }

    if (takePayment) {
      try {
        payment = await chargeCard({
          sourceId: String(body.sourceId), verificationToken: body.verificationToken ? String(body.verificationToken) : null,
          amountDollars: total, email: contact.email, referenceId: `${body.service}-${date}`,
          note: `${jobLine}${addonNames ? ' + ' + addonNames : ''} — ${contact.name}, ${date} ${win.label}`,
        });
      } catch (err) {
        console.error('[create-booking payment]', err.code, err.message);
        res.status(402).json({ code: 'card_failed', error: err.customerMessage || 'We couldn\'t charge that card.' });
        return;
      }
    }
    const paidText = payment ? `Paid ${totalText} by card (Square payment ${payment.id})` : fixed ? `Not paid online. Collect ${totalText} on site.` : '';

    const { start, end } = windowTimes(date, win);
    let event;
    try {
      event = await createCalendarEvent({
      summary: `[ICON] ${jobLine} — ${contact.name}`,
      description:
        `Name: ${contact.name}\nPhone: ${contact.phone}\nEmail: ${contact.email}\nAddress: ${contact.address}\n` +
        `Job: ${jobLine}\nArrival window: ${win.label}\n` +
        `${priceLabel}: ${priceText}\n` +
        (found.addons.length ? `Add-ons: ${addonText}\n` : '') +
        (fixed ? `Total: ${totalText}\nPayment: ${paidText}\n` : '') +
        (build ? `Lighting build (estimate):\n${build}\n` : '') +
        (promoText ? `Promo code: ${promoText}\n` : '') +
        `Notes: ${contact.notes || 'none'}\nMarketing texts/emails OK: ${contact.marketingConsent ? 'Yes' : 'No'}\n` +
        `Agreed to pricing terms + terms of service: Yes (${new Date().toISOString()})`,
      startDateTime: start,
      endDateTime: end,
      });
    } catch (err) {
      if (payment) {
        await refundPayment(payment.id, payment.cents, 'Booking could not be saved').catch((e) => console.error('[create-booking refund FAILED]', payment.id, e.message));
      }
      throw err;
    }

    const followUps = [
      sendLeadWebhook({
        type: 'booking', build: build || null, service: body.service, serviceName, jobType: body.type, jobTypeName: typeName,
        packageId: pkg.id, packageName: pkg.name, startingAt: pkg.startingAt, price: fixed ? base : null, deposit: isDeposit,
        addons: picked.map((a) => ({ name: a.name, price: a.price })), total: fixed ? total : null,
        paid: !!payment, squarePaymentId: payment ? payment.id : null,
        date, arrivalWindow: win.label, start, end, calendarEventId: event.id,
        termsAccepted: true, ...contact,
      }),
      saveLead({
        Type: 'Booking', Status: 'Scheduled', Name: contact.name, Phone: contact.phone, Email: contact.email,
        Address: contact.address, Service: serviceName, 'Job type': typeName, Package: pkg.name + (addonNames ? ` + ${addonNames}` : '') + (fixed ? ` (total ${totalText}${payment ? ', paid online' : ', not paid'})` : ''),
        Date: date, 'Arrival window': win.label, 'Customer notes': (promoText ? `Promo code: ${promoText}\n\n` : '') + (build ? `Lighting build:\n${build}\n\n` : '') + (contact.notes || ''),
        'Marketing OK': contact.marketingConsent ? 'Yes' : 'No', 'Calendar event ID': event.id,
      }),
      (async () => {
        const c = await upsertContact({ ...contact, lifecycleStage: 'opportunity' });
        await createDeal({ contactId: c && c.id, name: `${jobLine} — ${contact.name}`, amountDollars: total });
      })(),
      sendEmail({
        to: contact.email,
        subject: `You're booked, ${contact.name.split(' ')[0]} — ${dateLabel}`,
        html: wrapEmail(`
          <p style="margin:0 0 8px;font-size:18px;">Hi ${escapeHtml(contact.name.split(' ')[0])}, your visit is booked.</p>
          ${detailsTable([
            ['Service', jobLine],
            ['Date', dateLabel],
            ['Arrival window', `${win.label} (Arizona time)`],
            ['Address', contact.address],
            ...(fixed
              ? [[priceLabel, priceText], ...(picked.length ? [['Add-ons', addonText]] : []), [payment ? 'Paid' : 'Total due', totalText]]
              : [['Starting price', typeof pkg.startingAt === 'number' ? priceText : 'Quoted on site']]),
            ...(promoText ? [['Promo code', promoSavings ? `${promo.code}: you saved ${money(promoSavings)}` : `${promo.code}: ${promo.percent}% off comes off your final bill`]] : []),
          ])}
          ${build ? `<p style="margin:16px 0 4px;font-weight:600;">Lighting build (estimate)</p><p style="margin:0 0 12px;font-size:14px;line-height:1.6;">${escapeHtml(build).replace(/\n/g, '<br>')}</p>` : ''}
          ${payment && payment.receiptUrl ? `<p style="font-size:14px;"><a href="${escapeHtml(payment.receiptUrl)}" style="color:${ACCENTS[body.service]};">View your receipt</a></p>` : ''}
          ${pkg.fine ? `<p style="color:#a29d94;font-size:14px;">${escapeHtml(pkg.fine)}</p>` : ''}
          <p style="color:#a29d94;font-size:14px;">We'll call to confirm before we head out. Final pricing depends on what we find on site, and we'll always check with you before doing extra work.</p>
        `, ACCENTS[body.service]),
      }),
      sendEmail({
        to: process.env.BUSINESS_EMAIL,
        replyTo: contact.email,
        subject: `New booking: ${serviceName} ${typeName.toLowerCase()} — ${dateLabel}, ${win.label}`,
        html: wrapEmail(`
          <p style="margin:0 0 8px;font-size:18px;">New online booking</p>
          ${detailsTable([
            ['Name', contact.name], ['Phone', contact.phone], ['Email', contact.email], ['Address', contact.address],
            ['Job', jobLine], ...(found.addons.length ? [['Add-ons', addonText]] : []), ...(fixed ? [['Total', totalText], ['Payment', paidText]] : []),
            ...(promoText ? [['Promo code', promoText]] : []),
            ['Date', dateLabel], ['Window', win.label], ['Notes', contact.notes],
            ['Marketing OK', contact.marketingConsent ? 'Yes' : 'No'],
          ])}
          ${build ? `<p style="margin:16px 0 4px;font-weight:600;">Lighting build (estimate)</p><p style="margin:0 0 12px;font-size:14px;line-height:1.6;">${escapeHtml(build).replace(/\n/g, '<br>')}</p>` : ''}
        `, ACCENTS[body.service]),
      }),
    ];
    const results = await Promise.allSettled(followUps);
    results.forEach((r) => { if (r.status === 'rejected') console.error('[create-booking follow-up]', r.reason && r.reason.message); });

    res.status(200).json({ success: true, eventId: event.id, date, window: win.label, paid: !!payment });
  } catch (err) {
    console.error('[create-booking]', err.message);
    res.status(500).json({ error: `We couldn't save your booking${payment ? ', and your card payment has been refunded' : ''}. Please try again or call 480-228-9163.` });
  }
};
