// Shared helper: create-or-update a HubSpot contact and open a deal for each
// booking / estimate request. Plain fetch calls, same pattern as the Kiwi
// Pools site, pointed at Icon's own HubSpot account (HUBSPOT_ACCESS_TOKEN).
//
// Only HubSpot's built-in properties are used, so a brand-new HubSpot
// account works without creating custom fields first.
//
// Fails soft: if the token isn't set, these do nothing, and callers catch
// errors so a CRM hiccup never blocks a booking.
const HUBSPOT_BASE = 'https://api.hubapi.com';

async function hubspotFetch(path, options = {}) {
  const res = await fetch(`${HUBSPOT_BASE}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${process.env.HUBSPOT_ACCESS_TOKEN}`,
      'Content-Type': 'application/json',
    },
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

function splitName(name) {
  const parts = (name || '').trim().split(/\s+/);
  return { firstName: parts[0] || '', lastName: parts.slice(1).join(' ') || '' };
}

// Creates a contact, or updates the existing one when that email is already
// in HubSpot (409 response carries the existing id). Lifecycle stage is only
// set on create, because HubSpot refuses to move an existing contact
// backwards (e.g. from customer to lead).
async function upsertContact({ name, email, phone, address, lifecycleStage = 'lead' }) {
  if (!process.env.HUBSPOT_ACCESS_TOKEN) return null;

  const { firstName, lastName } = splitName(name);
  const base = { email, firstname: firstName, lastname: lastName, phone, ...(address ? { address } : {}) };

  const created = await hubspotFetch('/crm/v3/objects/contacts', {
    method: 'POST',
    body: JSON.stringify({ properties: { ...base, lifecyclestage: lifecycleStage } }),
  });
  if (created.ok) return created.data;

  if (created.status === 409) {
    const match = /Existing ID:\s*(\d+)/i.exec(created.data?.message || '');
    if (match) {
      const updated = await hubspotFetch(`/crm/v3/objects/contacts/${match[1]}`, {
        method: 'PATCH',
        body: JSON.stringify({ properties: base }),
      });
      if (updated.ok) return updated.data;
      throw new Error('HubSpot contact update failed: ' + JSON.stringify(updated.data));
    }
  }
  throw new Error('HubSpot contact create failed: ' + JSON.stringify(created.data));
}

// Opens a deal in the default pipeline's first stage. Unlike Kiwi (where
// the card was already charged, so deals were closed-won), Icon's deals are
// still open work: you move them along in HubSpot as the job progresses.
async function createDeal({ contactId, name, amountDollars }) {
  if (!process.env.HUBSPOT_ACCESS_TOKEN) return null;

  const result = await hubspotFetch('/crm/v3/objects/deals', {
    method: 'POST',
    body: JSON.stringify({
      properties: {
        dealname: name,
        pipeline: 'default',
        dealstage: 'appointmentscheduled',
        ...(typeof amountDollars === 'number' ? { amount: amountDollars.toFixed(2) } : {}),
      },
      associations: contactId
        ? [{ to: { id: contactId }, types: [{ associationCategory: 'HUBSPOT_DEFINED', associationTypeId: 3 }] }]
        : [],
    }),
  });
  if (!result.ok) throw new Error('HubSpot deal create failed: ' + JSON.stringify(result.data));
  return result.data;
}

module.exports = { upsertContact, createDeal };
