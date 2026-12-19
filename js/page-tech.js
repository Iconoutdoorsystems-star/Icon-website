  (function () {
    // Alex's contact details, shown once the form goes through.
    const TECH = { phoneDisplay: '480-263-1930', phoneTel: '4802631930', email: 'iconoutdoorsystems@gmail.com' };

    const sel = document.getElementById('eService');
    const setAccent = () => document.body.setAttribute('data-service', ['irrigation', 'drainage'].includes(sel.value) ? sel.value : 'lighting');
    sel.addEventListener('change', setAccent); setAccent();

    const unlock = () => {
      const card = document.getElementById('techCard');
      const ph = document.getElementById('techPhone'), em = document.getElementById('techEmail');
      ph.href = 'tel:' + TECH.phoneTel; ph.querySelector('span').textContent = TECH.phoneDisplay; ph.removeAttribute('tabindex');
      em.href = 'mailto:' + TECH.email; em.querySelector('span').textContent = TECH.email; em.removeAttribute('tabindex');
      card.classList.remove('locked');
    };

    const form = document.getElementById('techForm');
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
        body.via = 'tech';
        const r = await fetch('/api/request-estimate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        const out = await r.json().catch(() => ({}));
        if (!r.ok || out.error) throw new Error(out.error || 'Your request didn\'t go through. Please try again.');
        form.hidden = true;
        document.getElementById('techDone').hidden = false;
        unlock();
        document.getElementById('techCard').scrollIntoView({ behavior: 'smooth', block: 'center' });
      } catch (ex) {
        err.textContent = ex.message; err.hidden = false;
      } finally {
        btn.disabled = false; btn.textContent = 'Send Alex your info';
      }
    });
  })();

// Fill in the pop-up's promo code for visitors who already got it.
try { if (JSON.parse(localStorage.getItem('iconPromo') || '{}').claimed) { const el = document.getElementById('ePromo'); if (el && !el.value) el.value = 'LUCKYICON'; } } catch (e) {}
