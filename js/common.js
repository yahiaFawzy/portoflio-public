/* =============================================
   Shared by index.html (main.js) and project.html (project.js).
   Load order: themes.js, i18n.js, common.js, then the page script.
   ============================================= */

/* ===== PRE-RENDER MODE =====
   scripts/deploy.ps1 opens each page in a headless browser with ?prerender=1 and saves the
   rendered HTML, so crawlers and link previews see the real content without running JS.
   In this mode pages render content only and then flag themselves as done. */
const PRERENDER = new URLSearchParams(location.search).has('prerender');
function markPrerendered() { document.documentElement.setAttribute('data-prerendered', '1'); }

/* ===== LANGUAGE ===== */
const LANG_KEY = 'portfolio_lang';
let LANG = 'en';

/* Languages this site has turned on (meta.locales), limited to ones we have UI text for */
function siteLocales(data) {
  const supported = window.PF_LOCALES || ['en'];
  const list = ((data && data.meta && data.meta.locales) || ['en']).filter(l => supported.includes(l));
  return list.length ? list : ['en'];
}

/* ?lang= in the URL wins (shareable links), then the visitor's last choice, then the site default */
function pickLang(data) {
  const locales = siteLocales(data);
  const fromUrl = new URLSearchParams(location.search).get('lang');
  let saved = null;
  try { saved = localStorage.getItem(LANG_KEY); } catch (_) {}
  const def = data && data.meta && data.meta.defaultLang;
  const lang = [fromUrl, saved, def, locales[0]].find(l => l && locales.includes(l));
  if (fromUrl && lang === fromUrl) { try { localStorage.setItem(LANG_KEY, lang); } catch (_) {} }
  return lang;
}

function applyLang(lang) {
  LANG = lang;
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  translateStatic();
}

/* UI label */
function t(key) {
  const d = window.PF_I18N || {};
  return (d[LANG] && d[LANG][key]) ?? (d.en && d.en[key]) ?? key;
}

/* Footer line. admin: General > Footer - own text (empty = built-in), hide the small joke, hide the line */
function renderFooter(meta) {
  meta = meta || {};
  setText('footer-name', tr(meta, 'name') || '');
  setText('footer-year', new Date().getFullYear());
  const own = (id, field) => {
    const el = document.getElementById(id);
    const v = String(tr(meta, field) || '').trim();
    if (el && v) { el.removeAttribute('data-i18n'); el.textContent = v; }
    return el;
  };
  own('footer-built', 'footerText');
  const hint = own('footer-hint', 'footerHint');
  if (hint) {
    hint.hidden = !!meta.hideFooterHint;
    const dot = document.getElementById('footer-hint-dot');
    if (dot) dot.hidden = hint.hidden;
  }
  const line = document.getElementById('footer-line');
  if (line) line.hidden = !!meta.hideFooter;
}

/* Content field in the current language, falling back to English: tr(project, 'title') */
function tr(obj, field) {
  if (!obj) return '';
  if (LANG !== 'en' && obj[LANG]) {
    const v = obj[LANG][field];
    if (Array.isArray(v) ? v.some(x => String(x).trim()) : (v != null && String(v).trim() !== '')) return v;
  }
  return obj[field];
}

function translateStatic(root = document) {
  root.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll('[data-i18n-html]').forEach(el => { el.innerHTML = t(el.dataset.i18nHtml); });
  root.querySelectorAll('[data-i18n-ph]').forEach(el => { el.placeholder = t(el.dataset.i18nPh); });
  root.querySelectorAll('[data-i18n-label]').forEach(el => { el.setAttribute('aria-label', t(el.dataset.i18nLabel)); el.title = t(el.dataset.i18nLabel); });
}

/* EN / ع button - only shown when the site has more than one language */
/* onSwitch(lang): re-render the page in place (no reload, the scroll position stays and
   nothing moves under the mouse). Without it the page reloads in the new language. */
function setupLangToggle(data, onSwitch) {
  const btn = document.getElementById('lang-btn');
  if (!btn) return;
  const locales = siteLocales(data);
  if (locales.length < 2) { btn.hidden = true; return; }
  btn.hidden = false;
  const label = () => {
    btn.textContent = t('lang.switch');
    btn.title = t('lang.switchTitle');
    btn.setAttribute('aria-label', t('lang.switchTitle'));
  };
  label();
  btn.onclick = () => {
    const next = locales[(locales.indexOf(LANG) + 1) % locales.length];
    try { localStorage.setItem(LANG_KEY, next); } catch (_) {}
    const url = new URL(location.href);
    url.searchParams.set('lang', next);
    if (!onSwitch) { location.href = url.toString(); return; }
    history.replaceState(null, '', url.toString());   // shareable URL, no reload
    applyLang(next);
    onSwitch(next);
    label();
  };
}

/* ===== DATA ===== */
/* ===== EFFECTS LEVEL (admin: General > Effects level) =====
   off: clean page · low: calm · medium: balanced (default) · full: everything */
const FX_LEVELS = ['off', 'low', 'medium', 'full'];
function fxLevelOf(d) {
  const v = d && d.meta && d.meta.effects && d.meta.effects.level;
  return FX_LEVELS.includes(v) ? v : 'medium';
}
function applyFxLevel(d) { document.documentElement.dataset.fx = fxLevelOf(d); }
function fxAtLeast(level) { return FX_LEVELS.indexOf(document.documentElement.dataset.fx || 'medium') >= FX_LEVELS.indexOf(level); }

function readEmbeddedData() {
  try {
    const el = document.getElementById('portfolio-data');
    if (el && el.textContent.trim()) return JSON.parse(el.textContent);
  } catch (_) {}
  return null;
}
async function loadPortfolioData(fallback) {
  try {
    const res = await fetch('./data.json', { cache: 'no-cache' });
    if (res.ok) return await res.json();
  } catch (_) {}
  return fallback || readEmbeddedData();
}

/* ===== SAFETY HELPERS ===== */
function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
/* Only http(s), mailto, tel and relative paths - never javascript:, data:, ... */
function safeUrl(u) {
  const s = String(u ?? '').trim();
  if (!s) return '';
  if (/^(https?:|mailto:|tel:)/i.test(s)) return s;
  if (/^[a-z][a-z0-9+.-]*:/i.test(s) || s.startsWith('//')) return '';
  return s;
}
const DEFAULT_GRADIENT = 'linear-gradient(135deg,#1a0a2e,#6c63ff)';
/* Gradients/colours only - no url(), expression(), or breaking out of the style attribute */
function safeBg(g) {
  const s = String(g ?? '').trim();
  if (!s || !/^[#a-z0-9(),.%\s+-]+$/i.test(s) || /url\s*\(|expression/i.test(s)) return DEFAULT_GRADIENT;
  return s;
}
/* Image framing chosen in the admin ({x, y} = focus point in %, z = zoom) -> CSS variables
   used by .portrait-img, .project-cover and .tm-photo, so the site crops exactly like the preview */
function frameVars(f) {
  if (!f || typeof f !== 'object') return '';
  const n = (v, lo, hi, d) => { v = Number(v); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
  return `--fx:${n(f.x, 0, 100, 50)}%;--fy:${n(f.y, 0, 100, 50)}%;--fz:${n(f.z, 1, 4, 1)}`;
}
function withHttp(v) { return /^https?:\/\//i.test(v) ? v : `https://${v}`; }
function setText(id, val) { const el = document.getElementById(id); if (el) el.textContent = val ?? ''; }

/* ===== CASE STUDY LINKS ===== */
/* Same rule as scripts/lib.ps1 (Get-PfSlug) - keep them in sync */
function slugId(id) { return String(id ?? '').toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, ''); }
/* "Play" link: a Google Play page says Google Play; the App Store link is its own button */
function playLabel(url, short) {
  if (/(^|\.)play\.google\.com\//i.test(String(url).replace(/^https?:\/\//i, ''))) return t('proj.googlePlay');
  return t(short ? 'proj.play' : 'proj.playNow');
}
function hasCaseStudy(p) { return !!(p && p.caseStudy && p.caseStudy.enabled && slugId(p.id)); }
/* Live site: deploy generates case-<id>.html (own link preview). Locally: one template page. */
function caseUrl(p) {
  const staticPages = !!document.querySelector('meta[name="pf-static-cases"]');
  const base = staticPages ? `case-${slugId(p.id)}.html` : `project.html?id=${encodeURIComponent(p.id)}`;
  if (LANG === 'en') return base;
  return base + (base.includes('?') ? '&' : '?') + 'lang=' + LANG;
}

/* ===== VIDEO ===== */
/* YouTube / Vimeo links -> privacy-friendly embeds; .mp4/.webm -> <video> */
function videoEmbed(url) {
  const u = safeUrl(url);
  if (!u) return null;
  let m = u.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/i);
  if (m) return { type: 'iframe', src: `https://www.youtube-nocookie.com/embed/${m[1]}?rel=0` };
  m = u.match(/vimeo\.com\/(?:video\/)?(\d+)/i);
  if (m) return { type: 'iframe', src: `https://player.vimeo.com/video/${m[1]}` };
  if (/\.(mp4|webm)($|[?#])/i.test(u)) return { type: 'video', src: u };
  return { type: 'link', src: u };
}
function mediaHTML(item) {
  if (!item) return '';
  if (item.type === 'webgl') return `
    <div class="webgl-player" data-src="${esc(item.src)}">
      <div class="webgl-loader">
        <button type="button" class="btn btn-primary webgl-start">${esc(t('play.load'))}</button>
        <small>${esc(t('play.note'))}</small>
      </div>
    </div>`;
  if (item.type === 'image') return `<img src="${esc(item.src)}" alt="" />`;
  if (item.type === 'video') return `<video src="${esc(item.src)}" controls playsinline preload="metadata"></video>`;
  if (item.type === 'iframe') return `<iframe src="${esc(item.src)}" title="Video" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen loading="lazy"></iframe>`;
  return '';
}
/* Unity WebGL build (or itch.io embed): the game only loads when the visitor asks for it,
   so a 30 MB build never slows the page down. */
document.addEventListener('click', e => {
  const start = e.target.closest('.webgl-start');
  if (start) {
    const player = start.closest('.webgl-player');
    player.innerHTML = `<iframe class="webgl-frame" src="${esc(player.dataset.src)}" title="Game"
        allow="fullscreen; autoplay; gamepad; xr-spatial-tracking" allowfullscreen></iframe>
      <button type="button" class="webgl-fs">${esc(t('play.fullscreen'))}</button>`;
    player.querySelector('iframe').focus();
    return;
  }
  const fs = e.target.closest('.webgl-fs');
  if (fs) {
    const player = fs.closest('.webgl-player');
    (player.requestFullscreen || player.webkitRequestFullscreen || (() => {})).call(player);
  }
});

/* playable game first, then video, cover, gallery (no duplicates) */
function projectMedia(p) {
  const items = [];
  const game = safeUrl(p.webglUrl);
  if (game) items.push({ type: 'webgl', src: game });
  const vid = videoEmbed(p.videoUrl);
  if (vid && vid.type !== 'link') items.push(vid);
  [p.image, ...(p.gallery || [])].map(safeUrl).filter(Boolean)
    .filter((v, i, a) => a.indexOf(v) === i)
    .forEach(src => items.push({ type: 'image', src }));
  return { items, videoLink: vid && vid.type === 'link' ? vid.src : '' };
}

/* ===== THEME ===== */
let THEMES = (window.PORTFOLIO_THEMES || [{ id: 'dark', label: 'Dark', title: 'Dark', accent: '#6c63ff' }]);
let THEME_IDS = THEMES.map(x => x.id);
const THEME_KEY = 'portfolio_theme';

/* allowed = the themes picked in the admin (missing/empty = all). The default is always kept. */
function initTheme(defaultTheme, allowed) {
  if (Array.isArray(allowed) && allowed.length) {
    // order = the order chosen in admin (meta.themes); the default, if missing, goes last
    const rank = id => { const i = allowed.indexOf(id); return i < 0 ? allowed.length : i; };
    const keep = THEMES.filter(x => allowed.includes(x.id) || x.id === defaultTheme).sort((a, b) => rank(a.id) - rank(b.id));
    if (keep.length) { THEMES = keep; THEME_IDS = keep.map(x => x.id); }
  }
  let saved = null;
  try { saved = localStorage.getItem(THEME_KEY); } catch (_) {}
  // a theme the visitor saved earlier but that is no longer offered falls back to the default
  applyTheme(THEME_IDS.includes(saved) ? saved : (THEME_IDS.includes(defaultTheme) ? defaultTheme : THEME_IDS[0]), false);
}
function applyTheme(name, save = true) {
  if (!THEME_IDS.includes(name)) name = THEME_IDS[0];
  document.documentElement.setAttribute('data-theme', name);
  if (save) { try { localStorage.setItem(THEME_KEY, name); } catch (_) {} }
  document.querySelectorAll('.t-dot').forEach(d => d.classList.toggle('active', d.dataset.themeId === name));
  paintThemeBtn(name);
  if (window._canvasBg) window._canvasBg.refreshColor();
}
/* ===== LIGHT / DARK quick switch: jumps between the last dark and the last light theme used ===== */
const MODE_KEY = 'portfolio_mode_last';
function isLightTheme(x) {
  const h = String((x && x.bg) || '').replace('#', '');
  if (!/^[0-9a-f]{6}$/i.test(h)) return false;
  const [r, g, b] = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
  return (0.299 * r + 0.587 * g + 0.114 * b) > 150;
}
function setupModeButton() {
  const btn = document.getElementById('mode-btn');
  if (!btn) return;
  const light = THEMES.filter(isLightTheme), dark = THEMES.filter(x => !isLightTheme(x));
  if (!light.length || !dark.length) { btn.hidden = true; return; }   // nothing to switch between
  btn.hidden = false;
  let last = {};
  try { last = JSON.parse(localStorage.getItem(MODE_KEY) || '{}') || {}; } catch (_) {}
  const cur = () => THEMES.find(x => x.id === document.documentElement.getAttribute('data-theme'));
  const sync = () => {
    const c = cur(), isL = isLightTheme(c);
    if (c) { last[isL ? 'light' : 'dark'] = c.id; try { localStorage.setItem(MODE_KEY, JSON.stringify(last)); } catch (_) {} }
    const label = t(isL ? 'mode.dark' : 'mode.light');
    btn.querySelector('.mode-ico').textContent = isL ? '\u263E' : '\u2600';
    btn.querySelector('.mode-label').textContent = label;
    btn.title = label; btn.setAttribute('aria-label', label);
  };
  btn.addEventListener('click', () => {
    const want = isLightTheme(cur()) ? 'dark' : 'light';
    const pool = want === 'light' ? light : dark;
    applyTheme(pool.some(x => x.id === last[want]) ? last[want] : pool[0].id);
  });
  new MutationObserver(sync).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'lang'] });
  sync();
}
/* the navbar palette button shows the colours of the theme in use */
function paintThemeBtn(name) {
  const dots = document.getElementById('theme-btn-dots');
  const x = THEMES.find(t => t.id === name);
  if (!dots || !x) return;
  const cols = (x.swatch && x.swatch.length ? x.swatch : [x.accent]).slice(0, 3);
  while (cols.length < 3) cols.push(cols[cols.length - 1]);
  dots.innerHTML = [x.bg, ...cols].map(c => `<span style="background:${safeBg(c)}"></span>`).join('');
}
function buildThemeSwitcher(onPick) {
  setupModeButton();
  const row = document.getElementById('theme-dots-row');
  const dots = document.getElementById('theme-btn-dots');
  const btn = document.getElementById('theme-btn');
  const panel = document.getElementById('theme-panel');
  const current = document.documentElement.getAttribute('data-theme');
  paintThemeBtn(current);
  if (row) row.innerHTML = THEMES.map(x => `
    <button class="t-dot${x.id === current ? ' active' : ''}" data-theme-id="${esc(x.id)}" title="${esc(x.title)}">
      <span class="t-dot-circle" style="background:${safeBg(x.swatch ? `linear-gradient(135deg, ${x.swatch.join(', ')})` : x.accent)}"></span>
      <span class="t-dot-label">${esc(x.label)}</span>
    </button>`).join('');
  if (!btn || !panel) return;
  // only one theme offered: nothing to switch, hide the button
  if (THEMES.length < 2) { (btn.closest('.theme-switcher') || btn).hidden = true; return; }
  btn.addEventListener('click', e => { e.stopPropagation(); panel.classList.toggle('open'); });
  document.addEventListener('click', () => panel.classList.remove('open'));
  panel.addEventListener('click', e => {
    e.stopPropagation();
    const dot = e.target.closest('.t-dot');
    if (!dot) return;
    applyTheme(dot.dataset.themeId);
    panel.classList.remove('open');
    if (onPick) onPick(dot.dataset.themeId);
  });
}
