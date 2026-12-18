# Icon Irrigation & Lighting website

Static site + small serverless backend, built to run on Vercel. No build step and no npm packages.

## What's here

| Page | What it does |
| --- | --- |
| `index.html` | Home: logo intro, "What are you here for?" with Lighting / Irrigation / Drainage cards |
| `lighting.html`, `irrigation.html`, `drainage.html` | Service hero, "What do you need?" cards, package tabs (New installation / Repair / Maintenance) |
| `schedule.html` | Booking funnel: Package / Date & time / Your details, using live calendar availability |
| `estimate.html` | "Request estimate" lead form |
| `credentials.html` | Meet the person behind ICON, licensed / bonded / insured |
| `admin.html` | Password-protected list of every booking and estimate request, with status + notes |
| `privacy.html`, `terms.html` | Policies (review the wording before launch) |

**The funnel:** service page → Select package → "Before you continue" pricing-terms popup (must tick to continue) → pick a date and arrival window → contact details + terms checkbox → booked. The booking is held on the Google Calendar, logged to the Leads sheet, synced to HubSpot, and confirmation emails go to the customer and to Icon.

## Editing content

- **Prices, package names, what's included, work days, arrival windows:** `data/packages.json` (one file, the site and backend both read it).
- **Phone number and menu links:** top of `js/site.js`.
- **Block a day off:** add an all-day event to the Icon booking calendar. Any timed event you add yourself also blocks the windows it overlaps.
- **Intro video on Credentials:** add `assets/video/intro.mp4`, or put a YouTube video ID in `data-youtube` in `credentials.html`.

## Backend (`api/`)

| Endpoint | Purpose |
| --- | --- |
| `GET /api/availability?month=YYYY-MM` | Open arrival windows from Google Calendar |
| `POST /api/create-booking` | Re-checks the slot, charges the card for fixed-price packages (Square), creates the calendar event, then sheet / HubSpot / emails / webhook |
| `GET /api/square-config` | Public Square IDs for the card form (`{enabled:false}` until the `SQUARE_*` settings exist) |
| `POST /api/request-estimate` | Estimate lead: instant calendar push notification, sheet, HubSpot, emails, webhook |
| `GET/POST /api/admin/leads` | Admin list + status updates (needs `ADMIN_SECRET`) |

Adapted from the Kiwi Pools backend but fully separate: every key is read from Icon's own Vercel environment variables (names listed in `.env.example`). Never put key values in this repo.

Anything not configured yet simply switches off (no email key = no emails, etc.), so the site works while accounts are being set up. Until the calendar is connected, the booking page shows typical availability and booking asks visitors to call or request an estimate.

`LEAD_WEBHOOK_URL` (optional) sends every lead as JSON to another tool such as estimating software, Zapier or Make.

Square card payments (the $99 repair call-out and the inspection add-on) switch on when `SQUARE_APP_ID`, `SQUARE_LOCATION_ID` and `SQUARE_ACCESS_TOKEN` are set. `SQUARE_ENV` is `sandbox` for testing and `production` for real cards. Until then, repair bookings go through without online payment.
