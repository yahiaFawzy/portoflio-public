/* =============================================
   Home page: boot screen, animations, easter eggs, sound
   (all purely visual - nothing here is needed to read the content)
   ============================================= */
const SEEN_KEY = 'portfolio_seen';

function effectsOf(d) {
  const e = (d && d.meta && d.meta.effects) || {};
  return {
    boot: ['always', 'first-visit', 'off'].includes(e.boot) ? e.boot : 'first-visit',
    cursor: e.cursor !== false,
    miniGame: e.miniGame !== false,
    gameLevel: ['easy', 'normal', 'hard'].includes(e.gameLevel) ? e.gameLevel : 'easy',
    // how high the game world sits on wide screens (game pixels above the default ground line)
    gameRaise: Math.max(-20, Math.min(40, Number.isFinite(+e.gameRaise) && e.gameRaise !== '' && e.gameRaise != null ? +e.gameRaise : 12))
  };
}

/* ===== BOOT / LOADING SCREEN ===== */
function runBoot(mode) {
  const screen = document.getElementById('boot-screen');
  let returning = false;
  try { returning = localStorage.getItem(SEEN_KEY) === '1'; localStorage.setItem(SEEN_KEY, '1'); } catch (_) {}
  const skip = window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
               mode === 'off' || (mode === 'first-visit' && returning);
  if (!screen) return { end() {}, returning };
  if (skip) { screen.classList.add('done', 'instant'); return { end() {}, returning }; }

  const log = document.getElementById('boot-log');
  const fill = document.getElementById('boot-bar-fill');
  const pctEl = document.getElementById('boot-pct');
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
    window.removeEventListener('keydown', end);
    screen.removeEventListener('click', end);
  }
  window.addEventListener('keydown', end);
  screen.addEventListener('click', end);
  setTimeout(end, 4000); // hard safety: never trap the user
  return { end, returning };
}

/* ===== NAV ===== */
function setupNav() {
  window.addEventListener('scroll', () => {
    document.getElementById('navbar').classList.toggle('scrolled', window.scrollY > 40);
  }, { passive: true });
}

function setupMobileNav() {
  const hamburger = document.querySelector('.hamburger');
  const navLinks = document.querySelector('.nav-links');
  hamburger.addEventListener('click', () => navLinks.classList.toggle('open'));
  navLinks.querySelectorAll('a').forEach(a => a.addEventListener('click', () => navLinks.classList.remove('open')));
}

function setupActiveNav() {
  const sections = document.querySelectorAll('section[id]');
  const anchors = document.querySelectorAll('.nav-links a');
  const obs = new IntersectionObserver(entries => {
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

/* ===== TYPEWRITER ===== */
function startTypewriter() {
  const el = document.getElementById('typed-title');
  if (!el || !(window._titles || []).filter(Boolean).length) return;
  const longest = Math.max(...window._titles.filter(Boolean).map(x => [...String(x)].length));
  el.style.minWidth = longest + 'ch'; el.style.display = 'inline-block'; el.style.textAlign = 'start';
  let ti = 0, ci = 0, deleting = false;
  function tick() {
    // titles are re-read every step: switching language swaps them without a reload
    const titles = (window._titles || ['']).filter(Boolean);
    if (window._typewriterReset || ti >= titles.length) { window._typewriterReset = false; ti = 0; ci = 0; deleting = false; }
    if (!titles.length) { setTimeout(tick, 500); return; }
    const cur = [...titles[ti]];   // by code point, so Arabic/emoji don't split
    if (ci > cur.length) ci = cur.length;
    if (deleting) {
      el.textContent = cur.slice(0, --ci).join('');
      if (ci === 0) { deleting = false; ti = (ti + 1) % titles.length; }
      setTimeout(tick, 60);
    } else {
      el.textContent = cur.slice(0, ++ci).join('');
      if (ci === cur.length) { deleting = true; setTimeout(tick, 1800); }
      else setTimeout(tick, 100);
    }
  }
  tick();
}

/* ===== SCROLL REVEALS ===== */
function setupReveal() {
  const targets = document.querySelectorAll(
    'section > .container > *:not(.timeline):not(.project-filters), .project-card, .skill-category, .contact-link, .about-grid > *'
  );
  targets.forEach(el => el.classList.add('reveal'));
  const obs = new IntersectionObserver(entries => {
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
  const obs = new IntersectionObserver(entries => {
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
  const obs = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.querySelectorAll('.skill-ring').forEach((ring, i) => setTimeout(() => ring.classList.add('on'), i * 90));
        entry.target.querySelectorAll('.skill-pips').forEach(row => {
          [...row.querySelectorAll('.skill-pip')].forEach((pip, i) => {
            if (pip.dataset.on === '1') setTimeout(() => pip.classList.add('on'), i * 70);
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
  const obs = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.querySelectorAll('.stat-num').forEach(num => {
          const target = +num.dataset.target; let cur = 0;
          const step = Math.max(1, Math.ceil(target / 40));
          const timer = setInterval(() => {
            cur = Math.min(cur + step, target);
            num.textContent = cur + '+';
            if (cur >= target) clearInterval(timer);
          }, 40);
        });
        obs.unobserve(entry.target);
      }
    });
  }, { threshold: 0.5 });
  obs.observe(el);
}

/* ===== INTERACTIVE CANVAS BACKGROUND (constellation) ===== */
function setupCanvasBg() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!fxAtLeast('medium')) return;   // no floating particles on "off" / "low"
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
    const count = Math.round(Math.min(90, Math.floor(w * h / 16000)) * (fxAtLeast('full') ? 1 : 0.5));
    particles = Array.from({ length: count }, () => ({
      x: Math.random() * w, y: Math.random() * h,
      vx: (Math.random() - 0.5) * 0.4, vy: (Math.random() - 0.5) * 0.4,
      r: Math.random() * 1.8 + 0.6
    }));
  }
  function hexToRgb(hex) {
    const m = hex.replace('#', '');
    const v = m.length === 3 ? m.split('').map(c => c + c).join('') : m;
    const n = parseInt(v, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function draw() {
    if (document.hidden) { requestAnimationFrame(draw); return; }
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
  window.addEventListener('mousemove', e => { mouse.x = e.clientX; mouse.y = e.clientY; }, { passive: true });
  window.addEventListener('mouseout', () => { mouse.x = -9999; mouse.y = -9999; });
  readColor(); resize(); draw();
  window._canvasBg = { refreshColor: readColor };
}

/* ===== CUSTOM CROSSHAIR CURSOR (can be turned off in the admin) ===== */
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
    if (!document.body.classList.contains('cursor-moved')) { rx = mx; ry = my; document.body.classList.add('cursor-moved'); }
  }, { passive: true });
  document.documentElement.addEventListener('mouseleave', () => document.body.classList.remove('cursor-moved'));
  function follow() {
    rx += (mx - rx) * 0.18; ry += (my - ry) * 0.18;
    ring.style.transform = `translate(${rx}px, ${ry}px) translate(-50%, -50%)`;
    requestAnimationFrame(follow);
  }
  follow();
  const hoverables = 'a, button, .project-card, input, textarea, .t-dot, .pf-chip';
  document.addEventListener('mouseover', e => { if (e.target.closest(hoverables)) ring.classList.add('hover'); });
  document.addEventListener('mouseout', e => { if (e.target.closest(hoverables)) ring.classList.remove('hover'); });
}

/* ===== KONAMI CODE + SPACE TO START ===== */
function setupKonami() {
  const seq = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
  let pos = 0;
  window.addEventListener('keydown', e => {
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    pos = (key === seq[pos]) ? pos + 1 : (key === seq[0] ? 1 : 0);
    if (pos === seq.length) {
      pos = 0;
      document.body.classList.toggle('party');
      unlock('konami', '🌈', t('achv.konami'));
    }
  });
  window.addEventListener('keydown', e => {
    // with the mini game on, Space on the title screen starts the game instead (minigame.js)
    if (e.defaultPrevented || window._heroGameStart) return;
    if (e.code === 'Space' && window.scrollY < 100 &&
        !(e.target.closest && e.target.closest('input, textarea, button, a, [contenteditable]')) &&
        !document.getElementById('modal-overlay')?.classList.contains('open') &&
        document.getElementById('search-overlay')?.hidden !== false) {
      e.preventDefault();
      document.getElementById('projects')?.scrollIntoView({ behavior: 'smooth' });
    }
  });
}

/* ===== ACHIEVEMENT TOASTS ===== */
const _unlocked = new Set();
function unlock(id, icon, title) {
  if (_unlocked.has(id) || PRERENDER) return;
  _unlocked.add(id);
  const wrap = document.getElementById('achievements');
  if (!wrap) return;
  const el = document.createElement('div');
  el.className = 'achv';
  el.innerHTML = `<span class="achv-icon">${icon}</span>
    <span class="achv-text"><small>${esc(t('achv.unlocked'))}</small><strong>${esc(title)}</strong></span>`;
  wrap.appendChild(el);
  requestAnimationFrame(() => el.classList.add('show'));
  setTimeout(() => { el.classList.remove('show'); setTimeout(() => el.remove(), 500); }, 4000);
}

function setupAchievements() {
  const contact = document.getElementById('contact');
  if (contact) {
    const obs = new IntersectionObserver(entries => {
      entries.forEach(en => {
        if (en.isIntersecting) { unlock('explorer', '🏆', t('achv.explorer')); obs.disconnect(); }
      });
    }, { threshold: 0.4 });
    obs.observe(contact);
  }
  setTimeout(() => unlock('boot', '🕹️', t('achv.boot')), 1400);
}

/* ===== RETRO SOUND FX (Web Audio, opt-in) ===== */
const SOUND_KEY = 'portfolio_sound';
let _audioCtx = null, _soundOn = false;

function setupSound() {
  const btn = document.getElementById('sound-btn');
  const ico = document.getElementById('sound-ico');
  if (!btn) return;
  try { _soundOn = localStorage.getItem(SOUND_KEY) === '1'; } catch (_) {}
  paint();
  btn.addEventListener('click', () => {
    _soundOn = !_soundOn;
    try { localStorage.setItem(SOUND_KEY, _soundOn ? '1' : '0'); } catch (_) {}
    paint();
    if (_soundOn) { ensureCtx(); blip(660, 0.06); setTimeout(() => blip(880, 0.06), 80); }
  });
  function paint() {
    btn.classList.toggle('on', _soundOn);
    if (ico) ico.innerHTML = _soundOn ? '&#128266;' : '&#128263;';
  }
  document.addEventListener('mouseover', e => { if (e.target.closest('a, button, .project-card, .t-dot')) blip(520, 0.025, 'square'); });
  document.addEventListener('click', e => { if (e.target.closest('a, button, .project-card, .t-dot')) blip(740, 0.05, 'square'); });
}

function ensureCtx() {
  if (!_audioCtx) { try { _audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch (_) {} }
  if (_audioCtx && _audioCtx.state === 'suspended') _audioCtx.resume();
}

function blip(freq = 600, vol = 0.04, type = 'square') {
  if (!_soundOn) return;
  ensureCtx();
  if (!_audioCtx) return;
  const now = _audioCtx.currentTime;
  const osc = _audioCtx.createOscillator();
  const gain = _audioCtx.createGain();
  osc.type = type; osc.frequency.value = freq;
  gain.gain.setValueAtTime(vol, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
  osc.connect(gain); gain.connect(_audioCtx.destination);
  osc.start(now); osc.stop(now + 0.13);
}

/* ===== 3D TILT ON CARTRIDGES ===== */
function setupTilt() {
  if (!window.matchMedia('(pointer: fine)').matches) return;
  if (!fxAtLeast('low')) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const grid = document.getElementById('projects-grid');
  if (!grid) return;
  grid.addEventListener('mousemove', e => {
    const card = e.target.closest('.project-card');
    if (!card) return;
    const r = card.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    card.style.transform = `translateY(-8px) rotateX(${(-py * 9).toFixed(2)}deg) rotateY(${(px * 11).toFixed(2)}deg)`;
  });
  grid.addEventListener('mouseleave', () => grid.querySelectorAll('.project-card').forEach(c => (c.style.transform = '')));
  grid.addEventListener('mouseout', e => {
    const card = e.target.closest('.project-card');
    if (card && !card.contains(e.relatedTarget)) card.style.transform = '';
  });
}
