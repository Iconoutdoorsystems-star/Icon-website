// Square card payments (Payments API). Card details never touch this server:
// the Web Payments SDK in the browser turns the card into a one-time token,
// and this file charges that token.
//
// Settings (Vercel → Settings → Environment Variables):
//   SQUARE_ENV           sandbox | production   (default: sandbox)
//   SQUARE_APP_ID        Application ID  (public, sent to the browser)
//   SQUARE_LOCATION_ID   Location ID     (public, sent to the browser)
//   SQUARE_ACCESS_TOKEN  Access token    (secret, server only)
const crypto = require('crypto');

function squareConfig() {
  const env = process.env.SQUARE_ENV === 'production' ? 'production' : 'sandbox';
  const appId = process.env.SQUARE_APP_ID;
  const locationId = process.env.SQUARE_LOCATION_ID;
  const enabled = !!(appId && locationId && process.env.SQUARE_ACCESS_TOKEN);
  return { enabled, env, appId, locationId };
}

const apiBase = () => (squareConfig().env === 'production' ? 'https://connect.squareup.com' : 'https://connect.squareupsandbox.com');

async function squareFetch(path, body) {
  const r = await fetch(apiBase() + path, {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.SQUARE_ACCESS_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const out = await r.json().catch(() => ({}));
  if (!r.ok || out.errors) {
    const e = (out.errors && out.errors[0]) || {};
    const err = new Error(e.detail || `Square error ${r.status}`);
    err.code = e.code;
    throw err;
  }
  return out;
}

// Friendly messages for the card errors customers actually hit.
const CARD_MESSAGES = {
  CARD_DECLINED: 'Your card was declined. Please try another card.',
  GENERIC_DECLINE: 'Your card was declined. Please try another card.',
  INSUFFICIENT_FUNDS: 'Your card was declined for insufficient funds. Please try another card.',
  CVV_FAILURE: 'The security code (CVV) didn\'t match. Please check it and try again.',
  ADDRESS_VERIFICATION_FAILURE: 'The ZIP code didn\'t match your card. Please check it and try again.',
  INVALID_EXPIRATION: 'The expiration date is invalid. Please check it and try again.',
  EXPIRATION_FAILURE: 'Your card has expired. Please try another card.',
  CARD_EXPIRED: 'Your card has expired. Please try another card.',
};

// amountDollars like 99 or 148.5. Returns { id, receiptUrl, cents }.
async function chargeCard({ sourceId, verificationToken, amountDollars, note, email, referenceId }) {
  const cents = Math.round(amountDollars * 100);
  try {
    const out = await squareFetch('/v2/payments', {
      source_id: sourceId,
      ...(verificationToken ? { verification_token: verificationToken } : {}),
      idempotency_key: crypto.randomUUID(),
      amount_money: { amount: cents, currency: 'USD' },
      location_id: squareConfig().locationId,
      autocomplete: true,
      note: String(note || '').slice(0, 500),
      ...(email ? { buyer_email_address: email } : {}),
      ...(referenceId ? { reference_id: String(referenceId).slice(0, 40) } : {}),
    });
    return { id: out.payment.id, receiptUrl: out.payment.receipt_url, cents };
  } catch (err) {
    err.customerMessage = CARD_MESSAGES[err.code] || 'We couldn\'t charge that card. Please check the details or try another card.';
    throw err;
  }
}

async function refundPayment(paymentId, cents, reason) {
  return squareFetch('/v2/refunds', {
    idempotency_key: crypto.randomUUID(),
    payment_id: paymentId,
    amount_money: { amount: cents, currency: 'USD' },
    reason: String(reason || '').slice(0, 192),
  });
}

module.exports = { squareConfig, chargeCard, refundPayment };
