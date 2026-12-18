  (function () {
    const p = new URLSearchParams(location.search);
    const svc = p.get('service');
    const sel = document.getElementById('eService');
    if (svc && sel.querySelector(`option[value="${CSS.escape(svc)}"]`)) sel.value = svc;
    const setAccent = () => document.body.setAttribute('data-service', ['irrigation', 'drainage'].includes(sel.value) ? sel.value : 'lighting');
    sel.addEventListener('change', setAccent); setAccent();

    const form = document.getElementById('estimateForm');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const err = document.getElementById('estErr');
      err.hidden = true;
      for (const id of ['eName', 'ePhone', 'eEmail', 'eAddress']) {
        const el = document.getElementById(id);
        if (!el.checkValidity()) { el.reportValidity(); return; }
      }
      const btn = document.getElementById('estBtn');
      btn.disabled = true; btn.textContent = 'Sending…';
      try {
        const body = Object.fromEntries(new FormData(form).entries());
        body.marketingConsent = document.getElementById('eConsent').checked;
        const r = await fetch('/api/request-estimate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        const out = await r.json().catch(() => ({}));
        if (!r.ok || out.error) throw new Error(out.error || 'Your request didn\'t go through. Please try again, or call ' + window.ICON.PHONE_DISPLAY + '.');
        form.hidden = true;
        document.getElementById('estDone').hidden = false;
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } catch (ex) {
        err.textContent = ex.message; err.hidden = false;
      } finally {
        btn.disabled = false; btn.textContent = 'Request estimate';
      }
    });
  })();
