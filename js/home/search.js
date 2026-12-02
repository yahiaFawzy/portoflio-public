/* =============================================
   Home page: search palette  (Ctrl+K, / or the nav button)
   Searches sections, projects, experience, skills and testimonials
   in the current language (plus the English text, so both work).
   ============================================= */

/* lower-case, strip accents and Arabic diacritics, unify alef/yaa/taa marbuta forms */
function normSearch(s) {
  return String(s ?? '').toLowerCase().normalize('NFKD')
    .replace(/[̀-ًͯ-ٰٟـ]/g, '')
    .replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
    .replace(/\s+/g, ' ').trim();
}

/* 0 = no match; higher = better (title start > title > other text) */
function searchScore(item, q) {
  if (!q) return 1;
  const title = normSearch(item.title), text = normSearch(item.text);
  const words = q.split(' ').filter(Boolean);
  if (!words.every(w => title.includes(w) || text.includes(w))) return 0;
  return (title.startsWith(q) ? 30 : 0) + (title.includes(q) ? 20 : 0) + words.filter(w => title.includes(w)).length * 5 + 1;
}

/* wrap the typed words in <mark> (plain case-insensitive match on the shown text) */
function highlight(text, q) {
  let html = esc(text);
  const words = String(q || '').trim().split(/\s+/).filter(w => w.length > 1)
    .map(w => esc(w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (!words.length) return html;
  return html.replace(new RegExp(`(${words.join('|')})`, 'gi'), '<mark>$1</mark>');
}

const SEARCH_ICON = { section: '&#10140;', project: '&#127918;', experience: '&#128188;', skill: '&#9889;', testimonial: '&#128172;' };
const SEARCH_GROUPS = ['project', 'experience', 'skill', 'testimonial', 'section'];

function buildSearchIndex(data) {
  const items = [];
  const shown = id => { const el = document.getElementById(id); return el && !el.hidden && el.style.display !== 'none'; };
  [['about', 'nav.about'], ['experience', 'nav.experience'], ['projects', 'nav.projects'], ['skills', 'nav.skills'],
   ['testimonials', 'nav.testimonials'], ['contact', 'nav.contact']].forEach(([id, key]) => {
    // the menu label as shown (it may have been renamed in the admin)
    const label = document.querySelector(`.nav-links a[href="#${id}"]`)?.textContent || t(key);
    if (shown(id)) items.push({ kind: 'section', title: label, text: t(key), go: () => scrollToEl(document.getElementById(id)) });
  });
  orderedProjects(data.projects || []).forEach(({ p, i }) => items.push({
    kind: 'project', title: tr(p, 'title') || p.title || '', thumb: safeUrl(p.image), frame: p.imageFrame,
    sub: [tr(p, 'genre'), p.year].filter(Boolean).join(' · '),
    text: [p.title, tr(p, 'description'), p.description, tr(p, 'genre'), tr(p, 'category'), (p.tags || []).join(' ')].join(' '),
    go: () => { scrollToEl(document.getElementById('projects')); setTimeout(() => openModal(i), 350); }
  }));
  (data.experience || []).forEach((x, i) => items.push({
    kind: 'experience', title: tr(x, 'role') || x.role || '', sub: [tr(x, 'company'), tr(x, 'period')].filter(Boolean).join(' · '),
    text: [x.role, x.company, tr(x, 'company'), tr(x, 'description'), (x.tags || []).join(' ')].join(' '),
    go: () => flash(document.getElementById(`exp-item-${i}`))
  }));
  (data.skills || []).forEach(cat => (cat.items || []).filter(s => s && s.name).forEach(s => items.push({
    kind: 'skill', title: tr(s, 'name') || s.name, sub: tr(cat, 'category'), text: [s.name, cat.category].join(' '),
    go: () => flash([...document.querySelectorAll('.skill-name')].find(el => el.textContent === (tr(s, 'name') || s.name))?.closest('.skill-item'))
  })));
  (data.testimonials || []).filter(x => x && x.name && tr(x, 'quote')).forEach((x, i) => items.push({
    kind: 'testimonial', title: tr(x, 'name') || x.name, sub: tr(x, 'role'), text: tr(x, 'quote'),
    go: () => flash(document.getElementById(`tm-${i}`))
  }));
  return items;
}

function scrollToEl(el) { if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
function flash(el) {
  if (!el) return;
  el.classList.add('visible');   // make sure scroll-reveal content is shown
  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  el.classList.remove('search-flash'); void el.offsetWidth; el.classList.add('search-flash');
}

function setupSearch(data) {
  const overlay = document.getElementById('search-overlay');
  const input = document.getElementById('search-input');
  const list = document.getElementById('search-results');
  const btn = document.getElementById('search-btn');
  if (!overlay || !input || !list || !data) return;
  let index = [], results = [], sel = 0, lastFocus = null, query = '';

  function open() {
    index = buildSearchIndex(data);       // rebuilt each time: reflects language / hidden sections
    lastFocus = document.activeElement;
    overlay.hidden = false;
    document.body.classList.add('search-open');
    input.value = ''; update();
    input.focus();   // right away: keys typed straight after Ctrl+K must land in the box
  }
  function close() {
    if (overlay.hidden) return;
    overlay.hidden = true;
    document.body.classList.remove('search-open');
    lastFocus?.focus?.();
  }
  function update() {
    query = input.value;
    const q = normSearch(query);
    let found = index.map(it => ({ it, s: searchScore(it, q) })).filter(r => r.s > 0);
    if (q) found.sort((a, b) => b.s - a.s);
    // group by kind; groups ordered by their best match (fixed order when nothing is typed)
    const groups = {};
    found.forEach(r => (groups[r.it.kind] = groups[r.it.kind] || []).push(r));
    const order = q ? Object.keys(groups).sort((a, b) => groups[b][0].s - groups[a][0].s)
                    : SEARCH_GROUPS.filter(k => groups[k]);
    const limit = q ? 6 : 4;
    results = []; const shape = [];
    order.forEach(k => { const g = groups[k].slice(0, limit).map(r => r.it); shape.push({ kind: k, items: g, from: results.length }); results.push(...g); });
    sel = 0; paint(shape);
  }
  function itemHTML(r, i) {
    const icon = r.thumb
      ? `<span class="sr-icon sr-thumb"><img src="${esc(r.thumb)}" alt="" style="${frameVars(r.frame)}" loading="lazy" /></span>`
      : `<span class="sr-icon sr-${r.kind}" aria-hidden="true">${SEARCH_ICON[r.kind]}</span>`;
    return `<li class="search-item${i === sel ? ' active' : ''}" role="option" aria-selected="${i === sel}" data-i="${i}">
        ${icon}
        <span class="sr-text">
          <span class="search-title">${highlight(r.title, query)}</span>
          ${r.sub ? `<span class="search-sub">${highlight(r.sub, query)}</span>` : ''}
        </span>
        <span class="sr-enter" aria-hidden="true">&#8629;</span>
      </li>`;
  }
  let lastShape = [];
  function paint(shape) {
    if (shape) lastShape = shape;
    if (!results.length) {
      list.innerHTML = `<li class="search-empty"><span class="sr-empty-icon">&#128269;</span>${esc(t('search.empty'))}<small>${esc(t('search.try'))}</small></li>`;
      return;
    }
    list.innerHTML = lastShape.map(g => `
      <li class="search-group" role="presentation">${esc(t('search.g.' + g.kind))}</li>
      ${g.items.map((r, j) => itemHTML(r, g.from + j)).join('')}`).join('');
    list.querySelector('.active')?.scrollIntoView({ block: 'nearest' });
  }
  function move(d) {
    if (!results.length) return;
    sel = (sel + d + results.length) % results.length;
    list.querySelectorAll('.search-item').forEach(li => { const on = +li.dataset.i === sel; li.classList.toggle('active', on); li.setAttribute('aria-selected', on); });
    list.querySelector('.search-item.active')?.scrollIntoView({ block: 'nearest' });
  }
  function choose(i) { const r = results[i]; if (!r) return; close(); r.go(); }

  btn?.addEventListener('click', open);
  input.addEventListener('input', update);
  input.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); move(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
    else if (e.key === 'Enter') { e.preventDefault(); choose(sel); }
    else if (e.key === 'Escape') { e.preventDefault(); close(); }
  });
  list.addEventListener('mousemove', e => {
    const li = e.target.closest('.search-item');
    if (li && +li.dataset.i !== sel) { sel = +li.dataset.i; move(0); }
  });
  list.addEventListener('click', e => { const li = e.target.closest('.search-item'); if (li) choose(+li.dataset.i); });
  overlay.addEventListener('click', e => { if (e.target === overlay || e.target.closest('.search-esc')) close(); });
  window.addEventListener('keydown', e => {
    const typing = e.target.closest && e.target.closest('input, textarea, [contenteditable]');
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); overlay.hidden ? open() : close(); }
    else if (e.key === '/' && !typing && overlay.hidden) { e.preventDefault(); open(); }
  });
}
