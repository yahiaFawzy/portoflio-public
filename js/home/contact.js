/* =============================================
   Home page: contact links (copy email, WhatsApp) + contact form
   ============================================= */

/* digits only, for wa.me links: "+20 100 123 4567" -> "201001234567" */
function waNumber(v) { return String(v ?? '').replace(/\D/g, ''); }

/* short text for a link card: "https://www.linkedin.com/in/yahia/" -> "yahia" (the label already says LinkedIn) */
function shortLink(key, v) {
  let s = String(v ?? '').trim().replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/+$/, '');
  if (key === 'github' || key === 'linkedin') {
    const parts = s.split(/[/?#]/).filter(Boolean);
    if (parts.length > 1) s = parts[parts.length - 1];
  }
  return s;
}

function renderContact(contact) {
  const el = document.getElementById('contact-links');
  if (!el || !contact) return;
  window._formEmail = contact.email || '';
  window._formKey = String(contact.formKey || '').trim();
  const wa = waNumber(contact.whatsapp);
  const items = [
    { icon: '&#9993;',   key: 'email',    val: contact.email,    href: contact.email    ? `mailto:${contact.email}` : null, copy: contact.email },
    { icon: '&#128172;', key: 'whatsapp', val: contact.whatsapp, href: wa.length >= 8   ? `https://wa.me/${wa}` : null },
    { icon: '&#128222;', key: 'phone',    val: contact.phone,    href: contact.phone    ? `tel:${String(contact.phone).replace(/[^\d+]/g, '')}` : null },
    { icon: '&#127760;', key: 'website',  val: contact.website,  href: contact.website  ? withHttp(contact.website) : null },
    { icon: '&#128187;', key: 'github',   val: contact.github,   href: contact.github   ? withHttp(contact.github) : null },
    { icon: '&#128279;', key: 'linkedin', val: contact.linkedin, href: contact.linkedin ? withHttp(contact.linkedin) : null },
    { icon: '&#127918;', key: 'itch',     val: contact.itch,     href: contact.itch     ? withHttp(contact.itch) : null },
    { icon: '&#128205;', key: 'location', val: tr(contact, 'location'), href: null },
  ].filter(i => i.val);
  el.innerHTML = items.map(i => {
    const inner = `<span class="contact-icon">${i.icon}</span>
      <div>
        <span class="contact-link-label">${esc(t('contact.' + i.key))}</span>
        <span class="contact-link-val" dir="${i.key === 'location' ? 'auto' : 'ltr'}" title="${esc(i.val)}">${esc(['website', 'github', 'linkedin', 'itch'].includes(i.key) ? shortLink(i.key, i.val) : i.val)}</span>
      </div>`;
    const href = safeUrl(i.href);
    const link = href
      ? `<a href="${esc(href)}" class="contact-link" target="_blank" rel="noopener">${inner}</a>`
      : `<div class="contact-link">${inner}</div>`;
    if (!i.copy) return link;
    return `<div class="contact-copy-wrap">${link}<button type="button" class="copy-btn" data-copy="${esc(i.copy)}">${esc(t('contact.copy'))}</button></div>`;
  }).join('');
}

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; }
  catch (_) {
    // fallback for older browsers / non-secure contexts
    const ta = Object.assign(document.createElement('textarea'), { value: text });
    ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch (_) {}
    ta.remove(); return ok;
  }
}

function setupCopyButtons() {
  document.getElementById('contact-links')?.addEventListener('click', async e => {
    const b = e.target.closest('.copy-btn');
    if (!b) return;
    if (await copyText(b.dataset.copy)) {
      b.textContent = t('contact.copied'); b.classList.add('done');
      setTimeout(() => { b.textContent = t('contact.copy'); b.classList.remove('done'); }, 1800);
    }
  });
}

function setupContactForm() {
  const form = document.getElementById('contact-form');
  const status = document.getElementById('form-status');
  if (!form) return;

  // FormSubmit (the fallback, used when there is no Web3Forms key) can take 5-10 s to answer when
  // "cold" and ~0.5 s once warm, so wake it up as soon as the visitor starts filling the form.
  let warmed = false;
  form.addEventListener('focusin', () => {
    if (warmed || window._formKey) return; warmed = true;
    fetch('https://formsubmit.co/', { method: 'HEAD', mode: 'no-cors', cache: 'no-store' }).catch(() => {});
  });

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(form));
    if (!d.name || !d.email || !d.message) {
      status.textContent = t('form.fill'); status.style.color = '#f87171'; return;
    }
    const toEmail = window._formEmail;
    if (!toEmail) {
      status.textContent = t('form.notConfigured'); status.style.color = '#f87171'; return;
    }

    const btn = form.querySelector('button[type="submit"]');
    const orig = btn ? btn.innerHTML : '';
    if (btn) { btn.disabled = true; btn.textContent = t('form.sending'); btn.classList.add('sending'); }
    status.style.color = 'var(--accent-2)';
    status.textContent = t('form.uplink');

    const subject = `🎮 Portfolio message from ${d.name}`;
    const post = async (url, body, ms) => {
      // never leave the visitor waiting forever
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), ms);
      try {
        const res = await fetch(url, {
          method: 'POST', signal: ctrl.signal,
          headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
          body: JSON.stringify(body)
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || json.success === 'false' || json.success === false) throw new Error(json.message || `HTTP ${res.status}`);
      } finally { clearTimeout(timer); }
    };
    const viaFormSubmit = () => post(`https://formsubmit.co/ajax/${encodeURIComponent(toEmail)}`,
      { name: d.name, email: d.email, message: d.message, _subject: subject, _template: 'table' }, 20000);
    try {
      if (window._formKey) {
        // Web3Forms answers in well under a second; if it fails, try FormSubmit once
        try {
          await post('https://api.web3forms.com/submit',
            { access_key: window._formKey, name: d.name, email: d.email, message: d.message, subject, from_name: 'Portfolio' }, 12000);
        } catch (err) {
          console.warn('Contact form: Web3Forms failed (' + (err && err.message) + '), trying FormSubmit');
          await viaFormSubmit();
        }
      } else {
        await viaFormSubmit();
      }

      status.textContent = t('form.sent');
      status.style.color = 'var(--accent-2)';
      form.reset();
      unlock('first-contact', '📡', t('achv.contact'));
    } catch (err) {
      // FormSubmit answers "This form needs Activation" until the owner clicks the link it emailed them
      const inactive = /activat/i.test(err && err.message || '');
      if (inactive) console.warn('Contact form: FormSubmit says the form is not activated yet - look for its email (also in Spam) and click Activate Form.');
      status.innerHTML = `${esc(t(inactive ? 'form.inactive' : 'form.failed'))} <a href="mailto:${esc(toEmail)}" style="color:var(--accent-2)" dir="ltr">${esc(toEmail)}</a>`;
      status.style.color = '#f87171';
    } finally {
      if (btn) { btn.disabled = false; btn.innerHTML = orig; btn.classList.remove('sending'); }
    }
    setTimeout(() => { status.textContent = ''; }, 8000);
  });
}
