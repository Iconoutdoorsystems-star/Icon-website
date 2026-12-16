(function () {
  const KEY = 'icon_admin_secret';
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let leads = [], statuses = [], filter = 'Open';
  const OPEN = ['New', 'Contacted', 'Scheduled', 'Quoted'];

  const getSecret = () => { try { return sessionStorage.getItem(KEY); } catch (e) { return null; } };
  const setSecret = (v) => { try { v ? sessionStorage.setItem(KEY, v) : sessionStorage.removeItem(KEY); } catch (e) {} };

  async function load() {
    const secret = getSecret();
    if (!secret) return;
    const r = await fetch('/api/admin/leads', { headers: { 'X-Admin-Secret': secret } });
    if (r.status === 429) { setSecret(null); $('lockErr').textContent = 'Too many wrong tries. Wait 15 minutes, then try again.'; $('lockErr').hidden = false; $('lock').hidden = false; $('app').hidden = true; return; }
    if (r.status === 401) { $('lockErr').textContent = "That password didn't work."; setSecret(null); $('lockErr').hidden = false; $('lock').hidden = false; $('app').hidden = true; return; }
    const data = await r.json();
    $('lock').hidden = true; $('app').hidden = false;
    leads = data.leads || []; statuses = data.statuses || [];
    $('notice').hidden = !data.notConfigured && !data.error;
    $('notice').textContent = data.error ? 'Error: ' + data.error : 'The Leads sheet isn\'t connected yet (GOOGLE_LEADS_SHEET_ID). New requests still arrive by email.';
    render();
  }

  function render() {
    const tabs = ['Open', 'All', ...statuses];
    $('filters').innerHTML = tabs.map((t) => `<button class="chip" data-f="${t}" aria-pressed="${t === filter}">${t}</button>`).join('');
    const shown = leads.filter((l) => filter === 'All' || (filter === 'Open' ? OPEN.includes(l.Status) : l.Status === filter));
    $('count').textContent = `${shown.length} shown · ${leads.filter((l) => l.Status === 'New').length} new`;
    $('list').innerHTML = shown.length ? shown.map((l) => `
      <article class="lead">
        <div>
          <span class="tag ${l.Type === 'Booking' ? 'booking' : 'estimate'}">${esc(l.Type)}</span>
          <h3>${esc(l.Name)}</h3>
          <p class="meta"><a href="tel:${esc(l.Phone)}">${esc(l.Phone)}</a><br><a href="mailto:${esc(l.Email)}">${esc(l.Email)}</a><br>${esc(l.Address)}</p>
        </div>
        <div class="meta">
          <strong style="color:var(--text);font-weight:500;">${esc([l.Service, l['Job type'], l.Package].filter(Boolean).join(' · '))}</strong><br>
          ${l.Date ? `${esc(l.Date)}, ${esc(l['Arrival window'])}<br>` : ''}
          ${l['Customer notes'] ? `“${esc(l['Customer notes'])}”<br>` : ''}
          Received ${esc(new Date(l.Created).toLocaleString('en-US', { timeZone: 'America/Phoenix', dateStyle: 'medium', timeStyle: 'short' }))}
          · Marketing OK: ${esc(l['Marketing OK'] || 'No')}
        </div>
        <div>
          <select data-row="${l.row}" aria-label="Status for ${esc(l.Name)}">${statuses.map((s) => `<option${s === l.Status ? ' selected' : ''}>${s}</option>`).join('')}</select>
          <textarea data-notes="${l.row}" placeholder="Your notes" aria-label="Notes for ${esc(l.Name)}">${esc(l['Admin notes'])}</textarea>
          <button class="btn btn-quiet save" data-save="${l.row}" type="button">Save</button><span class="saved" id="ok-${l.row}"></span>
        </div>
      </article>`).join('') : '<p class="muted">Nothing here yet. New bookings and estimate requests show up automatically.</p>';
  }

  $('filters').addEventListener('click', (e) => { const b = e.target.closest('[data-f]'); if (b) { filter = b.dataset.f; render(); } });
  $('list').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-save]');
    if (!b) return;
    const row = b.dataset.save;
    const status = document.querySelector(`[data-row="${row}"]`).value;
    const adminNotes = document.querySelector(`[data-notes="${row}"]`).value;
    const lead = leads.find((l) => String(l.row) === row);
    if (status === 'Cancelled' && lead && lead['Calendar event ID'] && lead.Status !== 'Cancelled' &&
        !confirm('Cancel this booking? Its calendar event will be removed and the time slot opens back up.')) return;
    b.disabled = true; b.textContent = 'Saving…';
    const r = await fetch('/api/admin/leads', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Admin-Secret': getSecret() },
      body: JSON.stringify({ row: Number(row), status, adminNotes }),
    });
    b.disabled = false; b.textContent = 'Save';
    if (r.ok) { if (lead) { lead.Status = status; lead['Admin notes'] = adminNotes; } $('ok-' + row).textContent = 'Saved'; setTimeout(() => { const el = $('ok-' + row); if (el) el.textContent = ''; }, 2000); }
    else { const out = await r.json().catch(() => ({})); alert(out.error || 'Saving failed. Please try again.'); }
  });

  $('lockForm').addEventListener('submit', (e) => { e.preventDefault(); const v = $('secret').value.trim(); if (!v) return; $('lockErr').hidden = true; setSecret(v); load(); });
  $('refresh').addEventListener('click', load);
  $('logout').addEventListener('click', () => { setSecret(null); location.reload(); });
  load();
})();
