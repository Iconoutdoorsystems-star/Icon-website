// Shared helper: Google Calendar + Google Sheets for Icon, signed in with a
// Google service account using only Node's built-in crypto module (no npm
// packages, so there's nothing for Vercel's build step to install).
// Adapted from the Kiwi Pools site, but it reads Icon's own env vars.
const crypto = require('crypto');

function base64url(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

async function getGoogleAccessToken(scope) {
  const serviceAccount = JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_JSON);
  const now = Math.floor(Date.now() / 1000);

  const header = { alg: 'RS256', typ: 'JWT' };
  const claim = {
    iss: serviceAccount.client_email,
    scope,
    aud: 'https://oauth2.googleapis.com/token',
    exp: now + 3600,
    iat: now,
  };

  const unsigned = base64url(JSON.stringify(header)) + '.' + base64url(JSON.stringify(claim));
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(unsigned);
  signer.end();
  const signatureB64url = signer
    .sign(serviceAccount.private_key)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

  const jwt = unsigned + '.' + signatureB64url;

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt,
    }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error('Google auth failed: ' + JSON.stringify(data));
  }
  return data.access_token;
}

async function createCalendarEvent({ summary, description, date, notifyNow = false, startDateTime, endDateTime }) {
  const accessToken = await getGoogleAccessToken('https://www.googleapis.com/auth/calendar.events');
  const calendarId = encodeURIComponent(process.env.GOOGLE_CALENDAR_ID);

  // notifyNow creates a short timed event starting immediately with a
  // 0-minute reminder, which makes a phone push notification fire right
  // away (used for new estimate requests). startDateTime/endDateTime (full
  // ISO strings with an explicit -07:00 offset) create a booking's real
  // arrival-window event. A bare date creates an all-day event.
  let body;
  if (notifyNow) {
    const start = new Date();
    const end = new Date(start.getTime() + 15 * 60000);
    body = {
      summary,
      description,
      start: { dateTime: start.toISOString() },
      end: { dateTime: end.toISOString() },
      reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: 0 }] },
    };
  } else if (startDateTime && endDateTime) {
    body = {
      summary,
      description,
      start: { dateTime: startDateTime },
      end: { dateTime: endDateTime },
    };
  } else {
    body = { summary, description, start: { date }, end: { date } };
  }

  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    }
  );

  const data = await res.json();
  if (!res.ok) {
    throw new Error('Calendar event creation failed: ' + JSON.stringify(data));
  }
  return data;
}

async function listCalendarEvents(timeMin, timeMax) {
  const accessToken = await getGoogleAccessToken('https://www.googleapis.com/auth/calendar.readonly');
  const calendarId = encodeURIComponent(process.env.GOOGLE_CALENDAR_ID);

  const url = `https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events` +
    `?timeMin=${encodeURIComponent(timeMin)}&timeMax=${encodeURIComponent(timeMax)}&singleEvents=true&maxResults=2500`;

  const res = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
  const data = await res.json();
  if (!res.ok) {
    throw new Error('Calendar read failed: ' + JSON.stringify(data));
  }
  return data.items || [];
}

async function appendSheetRow(sheetId, row, range = 'Sheet1') {
  const accessToken = await getGoogleAccessToken('https://www.googleapis.com/auth/spreadsheets');

  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values/${range}:append?valueInputOption=RAW`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ values: [row] }),
    }
  );

  const data = await res.json();
  if (!res.ok) {
    throw new Error('Sheet append failed: ' + JSON.stringify(data));
  }
  return data;
}

async function getSheetValues(sheetId, range = 'Sheet1') {
  const accessToken = await getGoogleAccessToken('https://www.googleapis.com/auth/spreadsheets.readonly');

  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values/${range}`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );

  const data = await res.json();
  if (!res.ok) {
    throw new Error('Sheet read failed: ' + JSON.stringify(data));
  }
  return data.values || [];
}

// Overwrites a specific range (e.g. a single row: 'Sheet1!A5:M5') with new
// values — used to update a subscription's billing progress in place
// rather than appending a new row each time.
async function updateSheetValues(sheetId, range, row) {
  const accessToken = await getGoogleAccessToken('https://www.googleapis.com/auth/spreadsheets');

  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values/${range}?valueInputOption=RAW`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ values: [row] }),
    }
  );

  const data = await res.json();
  if (!res.ok) {
    throw new Error('Sheet update failed: ' + JSON.stringify(data));
  }
  return data;
}

// Removes a booking from the calendar (used when a booking is marked
// Cancelled in admin.html, so the arrival window opens back up).
async function deleteCalendarEvent(eventId) {
  const accessToken = await getGoogleAccessToken('https://www.googleapis.com/auth/calendar.events');
  const calendarId = encodeURIComponent(process.env.GOOGLE_CALENDAR_ID);
  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events/${encodeURIComponent(eventId)}`,
    { method: 'DELETE', headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (!res.ok && res.status !== 404 && res.status !== 410) {
    const data = await res.json().catch(() => ({}));
    throw new Error('Calendar event delete failed: ' + JSON.stringify(data));
  }
}

// Makes sure a tab with this name exists in the spreadsheet, creating it
// (with the given header row) the first time. Remembered per warm instance.
const knownTabs = new Set();
async function ensureSheetTab(sheetId, title, header) {
  const key = sheetId + '|' + title;
  if (knownTabs.has(key)) return;
  const accessToken = await getGoogleAccessToken('https://www.googleapis.com/auth/spreadsheets');
  const meta = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${sheetId}?fields=sheets.properties.title`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  }).then((r) => r.json());
  const exists = (meta.sheets || []).some((sh) => sh.properties && sh.properties.title === title);
  if (!exists) {
    const res = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${sheetId}:batchUpdate`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ requests: [{ addSheet: { properties: { title } } }] }),
    });
    if (!res.ok) throw new Error('Could not add sheet tab: ' + res.status);
    if (header) await appendSheetRow(sheetId, header, encodeURIComponent(`'${title}'!A1`));
  }
  knownTabs.add(key);
}

module.exports = { getGoogleAccessToken, createCalendarEvent, listCalendarEvents, deleteCalendarEvent, appendSheetRow, getSheetValues, updateSheetValues, ensureSheetTab };
