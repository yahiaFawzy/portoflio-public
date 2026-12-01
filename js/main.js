/* ===== INIT ===== */
const DRAFT_KEY = 'portfolio_draft';

/* Boot/loading sequence — runs immediately, independent of data fetch */
runBoot();

(async function () {
  const data = await loadPortfolioData();
  initTheme(data?.meta?.theme);
  if (data) render(data);
  setup(data);
  if (data?._isDraft) showDraftBanner();
})();

function runBoot() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const screen = document.getElementById('boot-screen');
  const log = document.getElementById('boot-log');
  const fill = document.getElementById('boot-bar-fill');
  const pctEl = document.getElementById('boot-pct');
  if (!screen) return;

  const lines = [
    'booting portfolio.exe ...',
    'loading render engine ....... <span class="ok">OK</span>',
    'mounting data.json ......... <span class="ok">OK</span>',
    'spawning player entity ..... <span class="ok">OK</span>',
    'calibrating shaders ........ <span class="ok">OK</span>',
    'ready. press start.'
  ];

  let li = 0, pct = 0, finished = false;
  const lineTimer = setInterval(() => {
    if (li < lines.length) { log.innerHTML += lines[li++] + '\n'; }
    else clearInterval(lineTimer);
  }, 230);

  const pctTimer = setInterval(() => {
    pct = Math.min(100, pct + Math.random() * 9 + 4);
    fill.style.width = pct + '%';
    pctEl.textContent = Math.floor(pct);
    if (pct >= 100) { clearInterval(pctTimer); setTimeout(end, 450); }
  }, 130);

  function end() {
    if (finished) return;
    finished = true;
    clearInterval(lineTimer); clearInterval(pctTimer);
    screen.classList.add('done');
    window.removeEventListener('keydown', skip);
    screen.removeEventListener('click', skip);
  }
  function skip() { end(); }
  window.addEventListener('keydown', skip, { once: false });
  screen.addEventListener('click', skip);
  // hard safety: never trap the user
  setTimeout(end, 4000);
}

/* Drafts come from the local admin, so only honour them on a local preview
   (or with ?draft in the URL). On the live site visitors always get data.json,
   even if this browser still holds an old draft. */
function draftAllowed() {
  const h = location.hostname;
  return location.protocol === 'file:' || h === 'localhost' || h === '127.0.0.1' || h === '[::1]' ||
         new URLSearchParams(location.search).has('draft');
}

async function loadPortfolioData() {
  // 1. localStorage draft (set by admin — gives instant preview without deploy)
  try {
    const raw = draftAllowed() ? localStorage.getItem(DRAFT_KEY) : null;
    if (raw) {
      const d = JSON.parse(raw);
      d._isDraft = true;
      return d;
    }
  } catch(_) {}

  // 2. data.json from same origin (local server or GitHub Pages)
  try {
    const res = await fetch('./data.json');
    if (res.ok) return await res.json();
  } catch(_) {}

  // 3. embedded fallback — works when opened directly via file:// (fetch is blocked there)
  try {
    const el = document.getElementById('portfolio-data');
    if (el && el.textContent.trim()) return JSON.parse(el.textContent);
  } catch(_) {}

  return null;
}

/* ===== THEME ===== */
const THEME_KEY = 'portfolio_theme';
const THEMES = ['dark', 'cyber', 'retro', 'blood', 'ocean', 'synthwave', 'matrix', 'toxic', 'gold', 'mono'];

function initTheme(defaultTheme) {
  const saved = localStorage.getItem(THEME_KEY) || defaultTheme || 'dark';
  applyTheme(saved, false);
}

function applyTheme(name, save = true) {
  if (!THEMES.includes(name)) name = 'dark';
  document.documentElement.setAttribute('data-theme', name);
  if (save) localStorage.setItem(THEME_KEY, name);
  document.querySelectorAll('.t-dot').forEach(d => {
    d.classList.toggle('active', d.dataset.theme === name);
  });
  if (window._canvasBg) window._canvasBg.refreshColor();
}

/* ===== RENDER FROM DATA ===== */
function render(d) {
  renderMeta(d.meta);
  renderAbout(d.about);
  renderExperience(d.experience);
  renderProjects(d.projects);
  renderSkills(d.skills);
  renderContact(d.contact);
}

function renderMeta(meta) {
  if (!meta) return;
  document.title = `${meta.name} — Game Developer`;
  setText('hero-name', meta.name);
  const heroName = document.getElementById('hero-name');
  if (heroName) heroName.setAttribute('data-text', meta.name || '');
  setText('hero-sub', meta.subtitle);
  setText('footer-name', meta.name);
  if (meta.name) {
    const logo = document.getElementById('nav-logo');
    if (logo) logo.innerHTML = `${meta.name.slice(0,2).toUpperCase()}<span class="accent">.</span>`;
  }
  window._titles = (meta.titles && meta.titles.length) ? meta.titles : ['Game Developer'];
}

function renderAbout(about) {
  if (!about) return;
  const bio = document.getElementById('about-bio');
  if (bio && about.bio) {
    let html = about.bio.map(p => `<p>${p}</p>`).join('');
    const meta = [];
    if (about.education && (about.education.school || about.education.degree)) {
      const e = about.education;
      meta.push(`<div class="bio-meta-row">
        <span class="bio-meta-label">&#127891; Education</span>
        <span class="bio-meta-val">${esc(e.degree)}${e.degree && e.school ? ' — ' : ''}${esc(e.school)}${e.period ? ` <em>(${esc(e.period)})</em>` : ''}</span>
      </div>`);
    }
    if (about.languages && about.languages.length) {
      const langs = about.languages.map(l =>
        `<span class="lang-chip">${esc(l.name)}${l.level ? ` <small>${esc(l.level)}</small>` : ''}</span>`).join('');
      meta.push(`<div class="bio-meta-row">
        <span class="bio-meta-label">&#127760; Languages</span>
        <span class="bio-meta-val lang-row">${langs}</span>
      </div>`);
    }
    if (meta.length) html += `<div class="bio-meta">${meta.join('')}</div>`;
    bio.innerHTML = html;
  }

  const stats = document.getElementById('about-stats');
  if (stats && about.stats) {
    stats.innerHTML = about.stats.map(s => `
      <div class="stat">
        <span class="stat-num" data-target="${s.value}">0</span>
        <span class="stat-label">${esc(s.label)}</span>
      </div>`).join('');
  }
  const resumeBtn = document.getElementById('resume-btn');
  if (resumeBtn) {
    if (about.resumeUrl) { resumeBtn.href = about.resumeUrl; resumeBtn.style.display = ''; }
    else resumeBtn.style.display = 'none';
  }
}

function renderExperience(experience) {
  const section = document.getElementById('experience');
  const timeline = document.getElementById('timeline');
  if (!timeline) return;

  if (!experience || experience.length === 0) {
    if (section) section.style.display = 'none';
    return;
  }
  if (section) section.style.display = '';

  timeline.innerHTML = experience.map(exp => `
    <div class="tl-item">
      <div class="tl-marker">
        <div class="tl-dot"></div>
        <div class="tl-line"></div>
      </div>
      <div class="tl-content">
        <div class="tl-period">
          ${esc(exp.period)}
          ${exp.current ? '<span class="tl-current">Active</span>' : ''}
        </div>
        <h3 class="tl-role">${esc(exp.role)}</h3>
        <div class="tl-company">${esc(exp.company)}</div>
        <p class="tl-desc">${esc(exp.description)}</p>
        <div class="tl-tags">
          ${(exp.tags || []).map(t => `<span class="tag">${esc(t)}</span>`).join('')}
        </div>
      </div>
    </div>`).join('');
}

function renderProjects(projects) {
  const grid = document.getElementById('projects-grid');
  if (!grid || !projects) return;
  window._projects = projects;
  grid.innerHTML = projects.map((p, i) => `
    <article class="project-card" tabindex="0" data-idx="${i}">
      <div class="project-thumb" style="background:${p.gradient || 'linear-gradient(135deg,#1a0a2e,#6c63ff)'}">
        <div class="project-play">&#9654;</div>
        <div class="project-genre">${esc(p.genre)}</div>
      </div>
      <div class="project-body">
        <h3 class="project-title">${esc(p.title)}</h3>
        <p class="project-desc">${esc(p.description)}</p>
        <div class="project-tags">${(p.tags||[]).map(t=>`<span class="tag">${esc(t)}</span>`).join('')}</div>
        <div class="project-links">
          ${p.playUrl ? `<a href="${p.playUrl}" class="btn-icon" target="_blank" rel="noopener">&#9654; Play</a>` : ''}
          ${p.codeUrl ? `<a href="${p.codeUrl}" class="btn-icon" target="_blank" rel="noopener">&#60;/&#62; Code</a>` : ''}
        </div>
      </div>
    </article>`).join('');
}

function renderSkills(skills) {
  const grid = document.getElementById('skills-grid');
  if (!grid || !skills) return;
  const PIPS = 10;
  grid.innerHTML = skills.map(cat => `
    <div class="skill-category">
      <h3 class="skill-cat-title">&#9670; ${esc(cat.category)}</h3>
      <ul class="skill-list">
        ${(cat.items||[]).map(item => {
          const filled = Math.round((item.level || 0) / 100 * PIPS);
          const pips = Array.from({length: PIPS}, (_, i) => {
            const on = i < filled;
            const max = on && filled === PIPS;
            return `<span class="skill-pip${max ? ' max' : ''}" data-on="${on?1:0}"></span>`;
          }).join('');
          return `
          <li class="skill-item">
            <div class="skill-head">
              <span class="skill-name">${esc(item.name)}</span>
              <span class="skill-lvl">LVL ${Math.round((item.level||0)/10)}</span>
            </div>
            <div class="skill-pips" data-filled="${filled}">${pips}</div>
          </li>`;
        }).join('')}
      </ul>
    </div>`).join('');
}

function withHttp(v) { return /^https?:\/\//i.test(v) ? v : `https://${v}`; }

function renderContact(contact) {
  const el = document.getElementById('contact-links');
  if (!el || !contact) return;
  window._formEmail = contact.email || '';
  const items = [
    { icon:'&#9993;',   label:'Email',    val: contact.email,    href: contact.email    ? `mailto:${contact.email}` : null },
    { icon:'&#128222;', label:'Phone',    val: contact.phone,    href: contact.phone    ? `tel:${String(contact.phone).replace(/\s+/g,'')}` : null },
    { icon:'&#127760;', label:'Website',  val: contact.website,  href: contact.website  ? withHttp(contact.website) : null },
    { icon:'&#128187;', label:'GitHub',   val: contact.github,   href: contact.github   ? withHttp(contact.github) : null },
    { icon:'&#128279;', label:'LinkedIn', val: contact.linkedin, href: contact.linkedin ? withHttp(contact.linkedin) : null },
    { icon:'&#127918;', label:'itch.io',  val: contact.itch,     href: contact.itch     ? withHttp(contact.itch) : null },
    { icon:'&#128205;', label:'Location', val: contact.location, href: null },
  ].filter(i => i.val);
  el.innerHTML = items.map(i => {
    const inner = `<span class="contact-icon">${i.icon}</span>
      <div>
        <span class="contact-link-label">${i.label}</span>
        <span class="contact-link-val">${esc(i.val)}</span>
      </div>`;
    return i.href
      ? `<a href="${i.href}" class="contact-link" target="_blank" rel="noopener">${inner}</a>`
      : `<div class="contact-link">${inner}</div>`;
  }).join('');
}

function showDraftBanner() {
  const bar = document.createElement('div');
  bar.style.cssText = 'position:fixed;bottom:0;left:0;right:0;background:#f59e0b;color:#000;text-align:center;padding:8px;font-size:0.8rem;font-weight:600;letter-spacing:1px;z-index:9999;';
  bar.textContent = '⚡ DRAFT PREVIEW — changes not yet deployed to GitHub';
  document.body.appendChild(bar);
}

function esc(str) {
  return String(str ?? '')
    .replace(/&/g,'&amp;').replace(/</g,'&lt;')
    .replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
function setText(id, val) { const el=document.getElementById(id); if(el) el.textContent=val??''; }

/* ===== SETUP ===== */
function setup() {
  setupNav();
  setupMobileNav();
  setupThemeSwitcher();
  startTypewriter();
  setupReveal();
  setupTimelineReveal();
  setupSkillBars();
  setupCounters();
  setupContactForm();
  setupActiveNav();
  setupCanvasBg();
  setupCursor();
  setupKonami();
  setupAchievements();
  setupSound();
  setupTilt();
  setupModal();
}

function setupNav() {
  window.addEventListener('scroll', () => {
    document.getElementById('navbar').classList.toggle('scrolled', window.scrollY > 40);
  });
}

function setupMobileNav() {
  const hamburger = document.querySelector('.hamburger');
  const navLinks  = document.querySelector('.nav-links');
  hamburger.addEventListener('click', () => navLinks.classList.toggle('open'));
  navLinks.querySelectorAll('a').forEach(a => a.addEventListener('click', () => navLinks.classList.remove('open')));
}

function setupThemeSwitcher() {
  const btn   = document.getElementById('theme-btn');
  const panel = document.getElementById('theme-panel');

  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    panel.classList.toggle('open');
  });

  document.addEventListener('click', () => panel.classList.remove('open'));
  panel.addEventListener('click', e => e.stopPropagation());

  document.querySelectorAll('.t-dot').forEach(dot => {
    dot.addEventListener('click', () => {
      applyTheme(dot.dataset.theme);
      panel.classList.remove('open');
      unlock('palette-swap', '🎨', 'Reskinned!');
    });
  });
}

function startTypewriter() {
  const titles = window._titles || ['Game Developer'];
  const el = document.getElementById('typed-title');
  if (!el) return;
  let ti = 0, ci = 0, deleting = false;

  function tick() {
    const cur = titles[ti];
    if (deleting) {
      el.textContent = cur.slice(0, --ci);
      if (ci === 0) { deleting = false; ti = (ti+1) % titles.length; }
      setTimeout(tick, 60);
    } else {
      el.textContent = cur.slice(0, ++ci);
      if (ci === cur.length) { deleting = true; setTimeout(tick, 1800); }
      else setTimeout(tick, 100);
    }
  }
  tick();
}

function setupReveal() {
  const targets = document.querySelectorAll(
    'section > .container > *:not(.timeline), .project-card, .skill-category, .contact-link, .about-grid > *'
  );
  targets.forEach(el => el.classList.add('reveal'));
  const obs = new IntersectionObserver((entries) => {
    entries.forEach((entry, i) => {
      if (entry.isIntersecting) {
        setTimeout(() => entry.target.classList.add('visible'), i * 80);
        obs.unobserve(entry.target);
      }
    });
  }, { threshold: 0.1 });
  targets.forEach(el => obs.observe(el));
}

function setupTimelineReveal() {
  const obs = new IntersectionObserver((entries) => {
    entries.forEach((entry, i) => {
      if (entry.isIntersecting) {
        setTimeout(() => entry.target.classList.add('visible'), i * 150);
        obs.unobserve(entry.target);
      }
    });
  }, { threshold: 0.15 });

  document.querySelectorAll('.tl-item').forEach(el => obs.observe(el));
}

function setupSkillBars() {
  const obs = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.querySelectorAll('.skill-pips').forEach(row => {
          const pips = [...row.querySelectorAll('.skill-pip')];
          pips.forEach((pip, i) => {
            if (pip.dataset.on === '1') {
              setTimeout(() => pip.classList.add('on'), i * 70);
            }
          });
        });
        obs.unobserve(entry.target);
      }
    });
  }, { threshold: 0.3 });
  document.querySelectorAll('.skill-category').forEach(cat => obs.observe(cat));
}

function setupCounters() {
  const el = document.querySelector('.about-stats');
  if (!el) return;
  const obs = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.querySelectorAll('.stat-num').forEach(num => {
          const target = +num.dataset.target; let cur = 0;
          const step = Math.max(1, Math.ceil(target / 40));
          const t = setInterval(() => {
            cur = Math.min(cur + step, target);
            num.textContent = cur + '+';
            if (cur >= target) clearInterval(t);
          }, 40);
        });
        obs.unobserve(entry.target);
      }
    });
  }, { threshold: 0.5 });
  obs.observe(el);
}

function setupContactForm() {
  const form   = document.getElementById('contact-form');
  const status = document.getElementById('form-status');
  if (!form) return;

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(form));
    if (!d.name || !d.email || !d.message) {
      status.textContent = '⚠ Please fill in all fields.'; status.style.color = '#f87171'; return;
    }

    const toEmail = window._formEmail || 'yahiafawzy000@gmail.com';
    const btn = form.querySelector('button[type="submit"]');
    const orig = btn ? btn.innerHTML : '';
    if (btn) { btn.disabled = true; btn.innerHTML = '&#9203; Transmitting...'; }
    status.style.color = 'var(--accent-2)';
    status.textContent = '> establishing uplink...';

    try {
      const res = await fetch(`https://formsubmit.co/ajax/${encodeURIComponent(toEmail)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({
          name: d.name,
          email: d.email,
          message: d.message,
          _subject: `🎮 Portfolio message from ${d.name}`,
          _template: 'table'
        })
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json.success === 'false') throw new Error(json.message || `HTTP ${res.status}`);

      status.textContent = "✓ Transmission sent! I'll respawn in your inbox soon.";
      status.style.color = 'var(--accent-2)';
      form.reset();
      unlock('first-contact', '📡', 'First Contact');
    } catch (err) {
      status.innerHTML = `✗ Uplink failed — reach me directly at <a href="mailto:${toEmail}" style="color:var(--accent-2)">${toEmail}</a>`;
      status.style.color = '#f87171';
    } finally {
      if (btn) { btn.disabled = false; btn.innerHTML = orig; }
    }
    setTimeout(() => { status.textContent = ''; status.innerHTML = ''; }, 8000);
  });
}

function setupActiveNav() {
  const sections = document.querySelectorAll('section[id]');
  const anchors  = document.querySelectorAll('.nav-links a');
  const obs = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        anchors.forEach(a => a.classList.remove('active'));
        const active = document.querySelector(`.nav-links a[href="#${entry.target.id}"]`);
        if (active) active.classList.add('active');
      }
    });
  }, { rootMargin: '-40% 0px -55% 0px' });
  sections.forEach(s => obs.observe(s));
}

/* ===== INTERACTIVE CANVAS BACKGROUND (constellation) ===== */
function setupCanvasBg() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const canvas = document.getElementById('bg-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  let w, h, particles = [], color = '#6c63ff';
  const mouse = { x: -9999, y: -9999 };

  function readColor() {
    const c = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
    if (c) color = c;
  }

  function resize() {
    w = canvas.width = window.innerWidth;
    h = canvas.height = window.innerHeight;
    const count = Math.min(90, Math.floor(w * h / 16000));
    particles = Array.from({ length: count }, () => ({
      x: Math.random() * w, y: Math.random() * h,
      vx: (Math.random() - 0.5) * 0.4, vy: (Math.random() - 0.5) * 0.4,
      r: Math.random() * 1.8 + 0.6
    }));
  }

  function hexToRgb(hex) {
    const m = hex.replace('#','');
    const v = m.length === 3 ? m.split('').map(c=>c+c).join('') : m;
    const n = parseInt(v, 16);
    return [(n>>16)&255, (n>>8)&255, n&255];
  }

  function draw() {
    ctx.clearRect(0, 0, w, h);
    const [r, g, b] = hexToRgb(color);

    for (const p of particles) {
      p.x += p.vx; p.y += p.vy;
      if (p.x < 0 || p.x > w) p.vx *= -1;
      if (p.y < 0 || p.y > h) p.vy *= -1;

      const dx = p.x - mouse.x, dy = p.y - mouse.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 140 && dist > 0) {
        const force = (140 - dist) / 140;
        p.x += (dx / dist) * force * 2;
        p.y += (dy / dist) * force * 2;
      }

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${r},${g},${b},0.8)`;
      ctx.fill();
    }

    for (let i = 0; i < particles.length; i++) {
      for (let j = i + 1; j < particles.length; j++) {
        const a = particles[i], c = particles[j];
        const d = Math.hypot(a.x - c.x, a.y - c.y);
        if (d < 120) {
          ctx.beginPath();
          ctx.moveTo(a.x, a.y); ctx.lineTo(c.x, c.y);
          ctx.strokeStyle = `rgba(${r},${g},${b},${0.18 * (1 - d / 120)})`;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }
    }
    requestAnimationFrame(draw);
  }

  window.addEventListener('resize', resize);
  window.addEventListener('mousemove', e => { mouse.x = e.clientX; mouse.y = e.clientY; });
  window.addEventListener('mouseout', () => { mouse.x = -9999; mouse.y = -9999; });

  readColor(); resize(); draw();
  window._canvasBg = { refreshColor: readColor };
}

/* ===== CUSTOM CROSSHAIR CURSOR ===== */
function setupCursor() {
  if (!window.matchMedia('(pointer: fine)').matches) return;
  const dot = document.getElementById('cursor-dot');
  const ring = document.getElementById('cursor-ring');
  if (!dot || !ring) return;
  document.body.classList.add('cursor-on');

  let rx = 0, ry = 0, mx = 0, my = 0;
  window.addEventListener('mousemove', e => {
    mx = e.clientX; my = e.clientY;
    dot.style.transform = `translate(${mx}px, ${my}px) translate(-50%, -50%)`;
  });

  function follow() {
    rx += (mx - rx) * 0.18; ry += (my - ry) * 0.18;
    ring.style.transform = `translate(${rx}px, ${ry}px) translate(-50%, -50%)`;
    requestAnimationFrame(follow);
  }
  follow();

  const hoverables = 'a, button, .project-card, input, textarea, .t-dot';
  document.addEventListener('mouseover', e => {
    if (e.target.closest(hoverables)) ring.classList.add('hover');
  });
  document.addEventListener('mouseout', e => {
    if (e.target.closest(hoverables)) ring.classList.remove('hover');
  });
}

/* ===== KONAMI CODE EASTER EGG ===== */
function setupKonami() {
  const seq = ['ArrowUp','ArrowUp','ArrowDown','ArrowDown','ArrowLeft','ArrowRight','ArrowLeft','ArrowRight','b','a'];
  let pos = 0;
  window.addEventListener('keydown', e => {
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    pos = (key === seq[pos]) ? pos + 1 : (key === seq[0] ? 1 : 0);
    if (pos === seq.length) {
      pos = 0;
      document.body.classList.toggle('party');
      unlock('konami', '🌈', 'Cheat Code Activated');
    }
  });

  // SPACE on title screen scrolls to "start game"
  window.addEventListener('keydown', e => {
    if (e.code === 'Space' && window.scrollY < 100 &&
        !/input|textarea/i.test(document.activeElement.tagName)) {
      e.preventDefault();
      document.getElementById('projects')?.scrollIntoView({ behavior: 'smooth' });
    }
  });
}

/* ===== ACHIEVEMENT TOASTS ===== */
const _unlocked = new Set();
function unlock(id, icon, title) {
  if (_unlocked.has(id)) return;
  _unlocked.add(id);
  const wrap = document.getElementById('achievements');
  if (!wrap) return;
  const el = document.createElement('div');
  el.className = 'achv';
  el.innerHTML = `<span class="achv-icon">${icon}</span>
    <span class="achv-text"><small>Achievement Unlocked</small><strong>${esc(title)}</strong></span>`;
  wrap.appendChild(el);
  requestAnimationFrame(() => el.classList.add('show'));
  setTimeout(() => {
    el.classList.remove('show');
    setTimeout(() => el.remove(), 500);
  }, 4000);
}

function setupAchievements() {
  const contact = document.getElementById('contact');
  if (contact) {
    const obs = new IntersectionObserver(entries => {
      entries.forEach(en => {
        if (en.isIntersecting) {
          unlock('explorer', '🏆', 'Reached the End — Explorer');
          obs.disconnect();
        }
      });
    }, { threshold: 0.4 });
    obs.observe(contact);
  }
  setTimeout(() => unlock('boot', '🕹️', 'Game Loaded — Welcome!'), 1400);
}

/* ===== RETRO SOUND FX (Web Audio, opt-in) ===== */
const SOUND_KEY = 'portfolio_sound';
let _audioCtx = null, _soundOn = false;

function setupSound() {
  const btn = document.getElementById('sound-btn');
  const ico = document.getElementById('sound-ico');
  if (!btn) return;
  _soundOn = localStorage.getItem(SOUND_KEY) === '1';
  paint();

  btn.addEventListener('click', () => {
    _soundOn = !_soundOn;
    localStorage.setItem(SOUND_KEY, _soundOn ? '1' : '0');
    paint();
    if (_soundOn) { ensureCtx(); blip(660, 0.06); setTimeout(() => blip(880, 0.06), 80); }
  });

  function paint() {
    btn.classList.toggle('on', _soundOn);
    if (ico) ico.innerHTML = _soundOn ? '&#128266;' : '&#128263;';
  }

  // Wire UI blips
  document.addEventListener('mouseover', e => {
    if (e.target.closest('a, button, .project-card, .t-dot')) blip(520, 0.025, 'square');
  });
  document.addEventListener('click', e => {
    if (e.target.closest('a, button, .project-card, .t-dot')) blip(740, 0.05, 'square');
  });
}

function ensureCtx() {
  if (!_audioCtx) {
    try { _audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch(_) {}
  }
  if (_audioCtx && _audioCtx.state === 'suspended') _audioCtx.resume();
}

function blip(freq = 600, vol = 0.04, type = 'square') {
  if (!_soundOn) return;
  ensureCtx();
  if (!_audioCtx) return;
  const t = _audioCtx.currentTime;
  const osc = _audioCtx.createOscillator();
  const gain = _audioCtx.createGain();
  osc.type = type; osc.frequency.value = freq;
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
  osc.connect(gain); gain.connect(_audioCtx.destination);
  osc.start(t); osc.stop(t + 0.13);
}

/* ===== 3D TILT ON CARTRIDGES ===== */
function setupTilt() {
  if (!window.matchMedia('(pointer: fine)').matches) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const grid = document.getElementById('projects-grid');
  if (!grid) return;

  grid.addEventListener('mousemove', e => {
    const card = e.target.closest('.project-card');
    if (!card) return;
    const r = card.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    card.style.transform =
      `translateY(-8px) rotateX(${(-py * 9).toFixed(2)}deg) rotateY(${(px * 11).toFixed(2)}deg)`;
  });
  grid.addEventListener('mouseleave', resetAll);
  grid.addEventListener('mouseout', e => {
    const card = e.target.closest('.project-card');
    if (card && !card.contains(e.relatedTarget)) card.style.transform = '';
  });
  function resetAll() {
    grid.querySelectorAll('.project-card').forEach(c => (c.style.transform = ''));
  }
}

/* ===== PROJECT BRIEFING MODAL ===== */
function setupModal() {
  const grid = document.getElementById('projects-grid');
  const overlay = document.getElementById('modal-overlay');
  const closeBtn = document.getElementById('modal-close');
  if (!grid || !overlay) return;

  grid.addEventListener('click', e => {
    // Let real Play/Code links work without opening the modal
    if (e.target.closest('.project-links a')) return;
    const card = e.target.closest('.project-card');
    if (!card) return;
    openModal(+card.dataset.idx);
  });
  grid.addEventListener('keydown', e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const card = e.target.closest('.project-card');
    if (!card) return;
    e.preventDefault();
    openModal(+card.dataset.idx);
  });

  closeBtn?.addEventListener('click', closeModal);
  overlay.addEventListener('click', e => { if (e.target === overlay) closeModal(); });
  window.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });
}

function openModal(idx) {
  const p = (window._projects || [])[idx];
  const overlay = document.getElementById('modal-overlay');
  if (!p || !overlay) return;

  const thumb = document.getElementById('modal-thumb');
  thumb.style.background = p.gradient || 'linear-gradient(135deg,#1a0a2e,#6c63ff)';
  document.getElementById('modal-genre').textContent = p.genre || '';
  document.getElementById('modal-title').textContent = p.title || '';
  document.getElementById('modal-desc').textContent = p.description || '';
  document.getElementById('modal-tags').innerHTML =
    (p.tags || []).map(t => `<span class="tag">${esc(t)}</span>`).join('');

  const links = [];
  if (p.playUrl) links.push(`<a href="${p.playUrl}" class="btn btn-primary" target="_blank" rel="noopener">&#9654; Play Now</a>`);
  if (p.codeUrl) links.push(`<a href="${p.codeUrl}" class="btn btn-ghost" target="_blank" rel="noopener">&#60;/&#62; View Code</a>`);
  document.getElementById('modal-links').innerHTML =
    links.length ? links.join('') : '<span class="modal-empty">Links coming soon…</span>';

  overlay.classList.add('open');
  overlay.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
  blip(880, 0.05);
}

function closeModal() {
  const overlay = document.getElementById('modal-overlay');
  if (!overlay || !overlay.classList.contains('open')) return;
  overlay.classList.remove('open');
  overlay.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
}
