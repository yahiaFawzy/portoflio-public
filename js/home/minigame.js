/* =============================================
   Home page: "Bug Runner 3D" — the title screen is the game's world.
   While idle, a synthwave scene (stars, striped sun, skyline, grid floor) drifts behind
   the hero. Press SPACE (or tap the SPACE hint): the camera tilts down onto a 3-lane
   road running towards the sun (pseudo-3D, drawn on a canvas — no library).
     ← → / A D / swipe = change lane · SPACE / ↑ / W / tap = jump · Esc = quit
   Collect coins, jump over (or dodge) the bugs. Best score and coin total in
   localStorage. Colours follow the theme; animates only while the hero is visible.
   Turned off in the admin with meta.effects.miniGame = false.
   ============================================= */
const GAME_HI_KEY = 'portfolio_game_hi3d';
const GAME_COINS_KEY = 'portfolio_game_coins';
window._gameOpen = false;   // true while the game has the keyboard

function lsNum(k) { try { return +localStorage.getItem(k) || 0; } catch (_) { return 0; } }
function lsSet(k, v) { try { localStorage.setItem(k, String(v)); } catch (_) {} }

/* "#rrggbb" helpers: mix two colours, tell light from dark */
function hexRgb(h) { const m = /^#?([\da-f]{6})/i.exec(String(h).trim()); const n = m ? parseInt(m[1], 16) : 0; return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
function mixHex(a, b, t) { const x = hexRgb(a), y = hexRgb(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); }
function isLightHex(h) { const [r, g, b] = hexRgb(h); return (0.299 * r + 0.587 * g + 0.114 * b) > 150; }

function readGameColors() {
  const cs = getComputedStyle(document.documentElement);
  const v = n => cs.getPropertyValue(n).trim();
  const bg = v('--bg') || '#07070f', accent = v('--accent') || '#6c63ff';
  const light = isLightHex(bg);
  return { accent, accent2: v('--accent-2') || '#a78bfa', accent3: v('--accent-3') || v('--accent-2') || '#a78bfa',
           muted: v('--text-muted') || '#888', text: v('--text') || '#eee', bg, bug: '#ff4d4d', light,
           window: light ? mixHex('#f2b544', accent, 0.25) : '#ffd27a',
           building: light ? mixHex(bg, accent, 0.16) : mixHex(bg, '#000000', 0.45),
           floor: light ? mixHex(bg, accent, 0.07) : mixHex(bg, '#000000', 0.55),
           road: light ? mixHex(bg, accent, 0.13) : mixHex(bg, '#000000', 0.75) };
}

/* opts: { width, height, scale, ground } — sizes in game pixels (each drawn `scale` screen px wide) */
/* difficulty (admin: General > Game difficulty). easy = what the game was tuned to */
const GAME_LEVELS = {
  easy:   { speed: 0.12, max: 0.30, accel: 0.00002, gap: [8, 5],   pair: 0.2,  pairAfter: 200, bugBox: 0.22 },
  normal: { speed: 0.15, max: 0.38, accel: 0.00004, gap: [6.5, 4], pair: 0.3,  pairAfter: 100, bugBox: 0.26 },
  hard:   { speed: 0.18, max: 0.46, accel: 0.00007, gap: [5, 3.5], pair: 0.45, pairAfter: 40,  bugBox: 0.3 }
};
function makeRunner3D(canvas, opts) {
  const L = GAME_LEVELS[opts.level] || GAME_LEVELS.easy;
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const S = opts.scale || 1;
  let IDLE_DEPTH = opts.ground || 46;
  const PZ = 1.7, ZFAR = 26, ZNEAR = 0.75;            // player depth, spawn depth, cull depth
  let W = opts.width, H = opts.height, LANE = 100;
  let hi = lsNum(GAME_HI_KEY), coinsTotal = lsNum(GAME_COINS_KEY);
  let state = 'ready';            // ready | playing | over
  let raf = 0, last = 0, running = false;
  let cam = 0;                    // 0 = idle view (low horizon), 1 = play view (camera tilted down)
  let player, objs, dust, pops, speed, dist, coins, spawnIn, gridShift = 0, farShift = 0, newBest, tipFrames, frame = 0, coinPulse = 0;
  let stars = [], skyline = [], skylineW = 1;
  let colors = readGameColors();

  /* ---- scenery ---- */
  function buildScenery() {
    stars = Array.from({ length: Math.round(W * H / 900) }, () => ({ x: Math.random() * W, y: Math.random() * H * 0.8, a: 0.2 + Math.random() * 0.6 }));
    skyline = []; let x = 0;
    while (x < W * 1.4) {
      const w = 16 + Math.round(Math.random() * 26), h = 14 + Math.round(Math.random() * Math.min(48, H * 0.12));
      const wins = [];
      if (Math.random() < 0.85) {   // windows: 2x2 px on a 5x5 grid, fixed per building
        const cols = Math.floor((w - 4) / 5), rows = Math.floor((h - 6) / 5), lit = 0.2 + Math.random() * 0.35;
        const x0 = Math.floor((w - (cols * 5 - 3)) / 2);
        for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) if (Math.random() < lit) wins.push([x0 + k * 5, 4 + r * 5, Math.random() < 0.8]);
      }
      skyline.push({ x, w, h, wins }); x += w + 2 + Math.round(Math.random() * 8);
    }
    skylineW = x;
  }
  function size(w, h) {
    if (w) W = Math.max(160, Math.round(w));
    if (h) H = Math.max(160, Math.round(h));
    LANE = W < 420 ? W * 0.3 : Math.min(W * 0.2, 170);
    // wide screens: the world sits higher so it is seen on the first screen (the Play button follows in CSS)
    // raising applies on wide screens only; lowering (negative) applies everywhere
    const r = opts.raise || 0;
    IDLE_DEPTH = (opts.ground || 46) + (r < 0 || W * S >= 1100 ? r : 0);
    canvas.width = Math.round(W * S * dpr); canvas.height = Math.round(H * S * dpr);
    ctx.setTransform(S * dpr, 0, 0, S * dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
    buildScenery();
  }
  function reset() {
    player = { lane: 0, lx: 0, h: 0, vy: 0 };
    objs = []; dust = []; pops = []; coinPulse = 0; speed = L.speed; dist = 0; coins = 0; spawnIn = 8; newBest = false; tipFrames = 240;
  }
  const score = () => Math.floor(dist * 2);
  const ease = t => t * t * (3 - 2 * t);
  const horizon = () => { const e = ease(cam); return (H - IDLE_DEPTH) * (1 - e) + H * 0.5 * e; };
  // world (lane units, depth) -> screen; at z = 1 the floor meets the bottom edge
  function proj(lx, z, hz) { const s = 1 / z; return { x: W / 2 + lx * LANE * s, y: hz + (H - hz) * s, s }; }

  /* ---- controls ---- */
  function jump() {
    if (state !== 'playing') { reset(); state = 'playing'; return; }
    if (player.h <= 0.001) {
      player.vy = 0.11;
      if (typeof blip === 'function') blip(620, 0.03);
    }
  }
  // down arrow / swipe down: cancel the jump and drop straight back to the road
  function drop() {
    if (state !== 'playing' || player.h <= 0.001) return;
    player.vy = Math.min(player.vy, -0.14);
    if (typeof blip === 'function') blip(300, 0.025);
  }
  function steer(d) {
    if (state !== 'playing') return;
    const n = Math.max(-1, Math.min(1, player.lane + d));
    if (n !== player.lane) { player.lane = n; if (typeof blip === 'function') blip(440, 0.02); }
  }

  /* ---- simulation (fixed 60 Hz steps) ---- */
  function spawnRow() {
    const lanes = [-1, 0, 1].sort(() => Math.random() - 0.5);
    const nBugs = (score() > L.pairAfter && Math.random() < L.pair) ? 2 : 1;   // two bugs in a row: later and rarer on easy
    for (let i = 0; i < nBugs; i++) objs.push({ type: 'bug', lane: lanes[i], z: ZFAR, leg: Math.random() * 6 });
    if (Math.random() < 0.65) {   // a trail of coins in a free lane
      const lane = lanes[nBugs], n = 3 + Math.floor(Math.random() * 3);
      for (let i = 0; i < n; i++) objs.push({ type: 'coin', lane, z: ZFAR + 1.6 + i * 1.1, spin: i * 0.6 });
    }
  }
  function step() {
    frame++;
    if (tipFrames > 0) tipFrames--;
    speed = Math.min(L.max, speed + L.accel);
    dist += speed; gridShift = (gridShift + speed) % 1.5; farShift += speed * 6;
    player.lx += (player.lane - player.lx) * 0.25;
    if (player.h > 0 || player.vy > 0) {
      player.h += player.vy; player.vy -= 0.0056;
      if (player.h <= 0) {
        player.h = 0; player.vy = 0;
        for (let i = 0; i < 6; i++) dust.push({ lx: player.lx + (Math.random() - 0.5) * 0.4, z: PZ, hy: 0, vx: (Math.random() - 0.5) * 0.02, vy: Math.random() * 0.03, life: 18 });
      }
    }
    if ((spawnIn -= speed) <= 0) { spawnRow(); spawnIn = L.gap[0] + Math.random() * L.gap[1]; }
    const near = Math.round(player.lx);
    for (const o of objs) {
      o.z -= speed;
      if (o.type === 'coin') o.spin += 0.12; else o.leg += 0.3;
      const hitBox = o.type === 'coin' ? 0.4 : L.bugBox;   // generous with coins, forgiving with bugs
      if (o.done || Math.abs(o.z - PZ) > hitBox || o.lane !== near) continue;
      if (o.type === 'coin' && player.h < 1.1) {
        o.done = true; coins++; coinPulse = 14;
        // pickup: a gold ring, sparks and a rising "+1" where the coin was
        pops.push({ lx: o.lane, z: PZ, h: Math.max(player.h, 0.22) + 0.15, life: 32,
          sparks: Array.from({ length: 8 }, (_, i) => ({ a: i / 8 * Math.PI * 2 + Math.random() * 0.3, v: 0.9 + Math.random() * 0.6 })) });
        if (typeof blip === 'function') { blip(980, 0.03); setTimeout(() => blip(1480, 0.03), 60); }
        if (coins === 20 && typeof unlock === 'function') unlock('coin-collector', '🪙', t('game.achvCoins'));
      } else if (o.type === 'bug' && player.h < 0.3) { gameOver(); return; }
    }
    objs = objs.filter(o => o.z > ZNEAR && !(o.done && o.type === 'coin'));
    dust.forEach(d => { d.lx += d.vx; d.hy += d.vy; d.vy -= 0.003; d.z -= speed * 0.4; d.life--; });
    dust = dust.filter(d => d.life > 0);
    pops.forEach(p => p.life--); pops = pops.filter(p => p.life > 0);
    if (coinPulse > 0) coinPulse--;
  }
  function gameOver() {
    state = 'over';
    const s = score();
    hi = Math.max(hi, lsNum(GAME_HI_KEY));
    if (s > hi) { hi = s; newBest = true; lsSet(GAME_HI_KEY, hi); }
    coinsTotal = lsNum(GAME_COINS_KEY) + coins; lsSet(GAME_COINS_KEY, coinsTotal);
    if (s >= 100 && typeof unlock === 'function') unlock('bug-hunter', '🐛', t('game.achv'));
    if (typeof blip === 'function') { blip(220, 0.05, 'sawtooth'); setTimeout(() => blip(160, 0.05, 'sawtooth'), 90); }
  }

  /* ---- drawing ---- */
  function drawSky(c, hz) {
    ctx.fillStyle = c.text;
    stars.forEach(s => {
      if (s.y > hz - 4) return;
      ctx.globalAlpha = s.a; ctx.fillRect(Math.floor((((s.x - farShift * 0.04) % W) + W) % W), Math.floor(s.y), 1, 1);
    });
    ctx.globalAlpha = 1;
    // striped sun: off to the side while idle, straight ahead (at the end of the road) while playing
    const e = ease(cam);
    const r = Math.round(Math.min(W * 0.11, H * 0.16)), sx = Math.round(W * (0.78 * (1 - e) + 0.5 * e)), sy = hz - 4;
    ctx.save();
    ctx.beginPath(); ctx.arc(sx, sy, r, Math.PI, 0); ctx.closePath(); ctx.clip();
    const sg = ctx.createLinearGradient(0, sy - r, 0, sy);
    sg.addColorStop(0, c.accent2); sg.addColorStop(1, c.accent);
    ctx.globalAlpha = 0.85; ctx.fillStyle = sg; ctx.fillRect(sx - r, sy - r, r * 2, r);
    ctx.globalCompositeOperation = 'destination-out'; ctx.globalAlpha = 1;
    for (let i = 0; i < 7; i++) ctx.fillRect(sx - r, sy - 3 - i * Math.max(4, r / 7), r * 2, 1 + (6 - i) * 0.45);
    ctx.restore();
    // skyline on the horizon (slow parallax)
    const off = (farShift * 0.25) % skylineW;
    skyline.forEach(b => {
      let x = Math.floor(b.x - off); if (x + b.w < 0) x += skylineW;
      if (x > W) return;
      const top = Math.round(hz) - b.h;
      ctx.globalAlpha = 1; ctx.fillStyle = c.building; ctx.fillRect(x, top, b.w, b.h);
      ctx.globalAlpha = 0.6; ctx.fillStyle = c.accent; ctx.fillRect(x, top, b.w, 1);
      b.wins.forEach(([dx, dy, warm]) => {
        ctx.globalAlpha = c.light ? 0.55 : 0.75;
        ctx.fillStyle = warm ? c.window : c.accent3;
        ctx.fillRect(x + dx, top + dy, 2, 2);
      });
    });
    ctx.globalAlpha = 1;
  }
  function drawFloor(c, hz) {
    ctx.fillStyle = c.floor; ctx.fillRect(0, hz, W, H - hz);
    const e = ease(cam);
    // the road (3 lanes) fades in as the camera tilts down
    if (e > 0.01) {
      const a = proj(-1.5, 0.6, hz), b = proj(1.5, 0.6, hz);
      ctx.globalAlpha = e; ctx.fillStyle = c.road;
      ctx.beginPath(); ctx.moveTo(W / 2, hz); ctx.lineTo(b.x, b.y); ctx.lineTo(a.x, a.y); ctx.closePath(); ctx.fill();
    }
    // a soft glow on the floor just under the horizon
    const [ar, ag, ab] = hexRgb(c.accent);
    const rgba = a => `rgba(${ar},${ag},${ab},${a})`;
    const glow = ctx.createLinearGradient(0, hz, 0, hz + (H - hz) * 0.35);
    glow.addColorStop(0, rgba(c.light ? 0.16 : 0.22)); glow.addColorStop(1, rgba(0));
    ctx.globalAlpha = 1; ctx.fillStyle = glow; ctx.fillRect(0, hz, W, (H - hz) * 0.35);
    // grid, drawn on whole device pixels so it stays sharp; faint far away, bright and thicker up close
    const base = c.light ? 0.55 : 0.8;
    const crisp = v => (Math.round(v * S) + 0.5) / S;
    const fade = ctx.createLinearGradient(0, hz, 0, H);
    fade.addColorStop(0, rgba(0)); fade.addColorStop(0.18, rgba(base * 0.35)); fade.addColorStop(1, rgba(base));
    ctx.strokeStyle = fade; ctx.lineWidth = 1 / S;
    ctx.beginPath();
    for (let i = -12; i <= 12; i++) {
      const lx = i * 1.5;
      if (e > 0.5 && Math.abs(lx) < 1.6) continue;   // on the road only the lane lines are drawn
      const p = proj(lx, 0.5, hz);
      ctx.moveTo(W / 2, hz); ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
    ctx.strokeStyle = c.accent;
    for (let z = 1.5 - gridShift + 0.5; z < ZFAR; z += 1.5) {
      const py = proj(0, z, hz).y, k = (py - hz) / (H - hz);   // 0 at the horizon, 1 at the bottom
      if (k < 0.015) continue;
      ctx.globalAlpha = base * (0.15 + 0.85 * k);
      ctx.lineWidth = (k > 0.45 ? 2 : 1) / S;
      const y = k > 0.45 ? Math.round(py * S) / S : crisp(py);
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    if (e > 0.01) {   // lane lines
      ctx.strokeStyle = c.accent2; ctx.globalAlpha = 0.8 * e; ctx.lineWidth = 1.5 / S;
      ctx.beginPath();
      [-1.5, -0.5, 0.5, 1.5].forEach(lx => { const p = proj(lx, 0.6, hz); ctx.moveTo(W / 2, hz); ctx.lineTo(p.x, p.y); });
      ctx.stroke();
    }
    ctx.globalAlpha = 1; ctx.fillStyle = c.accent2; ctx.shadowColor = c.accent2; ctx.shadowBlur = 8;
    ctx.fillRect(0, Math.round(hz), W, 1); ctx.shadowBlur = 0;
  }

  // a pixel box seen from behind, standing on the floor at (lx, z), lifted by h lane units
  function box(lx, z, h, wU, hU, hz) {
    const p = proj(lx, z, hz), w = wU * LANE * p.s, ht = hU * LANE * p.s;
    return { x: p.x - w / 2, y: p.y - h * LANE * p.s - ht, w, h: ht, s: p.s, gx: p.x, gy: p.y };
  }
  function shadow(b, a) {
    ctx.globalAlpha = a; ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.ellipse(b.gx, b.gy, b.w * 0.55, Math.max(1, b.w * 0.14), 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }
  function drawBug(c, o, hz) {
    const b = box(o.lane, o.z, 0, 0.52, 0.4, hz);
    if (b.w < 1.5) return;
    shadow(b, 0.35);
    const u = b.w / 13;   // one "pixel" of the sprite
    ctx.fillStyle = c.bug; ctx.fillRect(b.x, b.y + u * 2, b.w, b.h - u * 3);
    ctx.fillStyle = '#7f1d1d'; ctx.fillRect(b.x + b.w / 2 - u / 2, b.y + u * 2, u, b.h - u * 3);
    ctx.fillStyle = '#fff'; ctx.fillRect(b.x + u * 2, b.y + u * 4, u * 2.5, u * 2.5); ctx.fillRect(b.x + b.w - u * 4.5, b.y + u * 4, u * 2.5, u * 2.5);
    ctx.fillStyle = '#000'; ctx.fillRect(b.x + u * 3, b.y + u * 5, u * 1.3, u * 1.3); ctx.fillRect(b.x + b.w - u * 3.5, b.y + u * 5, u * 1.3, u * 1.3);
    ctx.fillStyle = c.bug;   // antennae + legs
    ctx.fillRect(b.x + u * 3, b.y, u, u * 2); ctx.fillRect(b.x + b.w - u * 4, b.y, u, u * 2);
    const k = Math.sin(o.leg) > 0 ? u : 0;
    for (let i = 0; i < 3; i++) ctx.fillRect(b.x + u * (1 + i * 4.5), b.y + b.h - u + (i % 2 ? k : u - k), u * 1.5, u);
  }
  function drawCoin(c, o, hz) {
    const bob = Math.sin(o.spin * 0.7) * 0.05;
    const b = box(o.lane, o.z, 0.22 + bob, 0.3, 0.3, hz);
    if (b.w < 1.5) return;
    shadow(b, 0.2);
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2, r = b.w / 2, rx = Math.max(r * 0.15, Math.abs(Math.cos(o.spin)) * r);
    ctx.fillStyle = '#b8860b'; ctx.beginPath(); ctx.ellipse(cx, cy, rx + Math.max(0.5, r * 0.12), r, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.ellipse(cx, cy, rx, r * 0.88, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff6c2'; ctx.fillRect(cx - rx * 0.35, cy - r * 0.55, Math.max(0.6, rx * 0.25), r * 0.9);
  }
  function drawPlayer3D(c, hz) {
    const b = box(player.lx, PZ, player.h, 0.42, 0.42, hz);
    shadow({ ...b, w: b.w * Math.max(0.5, 1 - player.h * 0.4) }, 0.4);
    const u = b.w / 12;
    ctx.shadowColor = c.accent; ctx.shadowBlur = 10;
    ctx.fillStyle = c.accent; ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.shadowBlur = 0;
    ctx.fillStyle = c.accent2; ctx.fillRect(b.x, b.y, b.w, u * 3);          // headband
    ctx.fillStyle = mixHex(c.accent, '#000000', 0.25); ctx.fillRect(b.x + u * 3, b.y + u * 5, b.w - u * 6, u * 4);  // backpack
    if (player.h <= 0.001 && state === 'playing') {   // running legs
      const f = Math.floor(frame / 6) % 2;
      ctx.fillStyle = c.accent;
      ctx.fillRect(b.x + u * (2 + f), b.y + b.h, u * 3, u * (2 - f)); ctx.fillRect(b.x + b.w - u * (5 - f), b.y + b.h, u * 3, u * (1 + f));
    }
  }
  // idle: the little side-view cube waiting on the horizon (the SPACE bubble points at it)
  function drawIdlePlayer(c, hz) {
    const x = Math.max(30, Math.round(W * 0.08)), y = Math.round(hz) - 18;
    ctx.shadowColor = c.accent; ctx.shadowBlur = 10;
    ctx.fillStyle = c.accent; ctx.fillRect(x, y, 18, 18);
    ctx.shadowBlur = 0;
    ctx.fillStyle = c.accent2; ctx.fillRect(x, y, 18, 4);
    ctx.fillStyle = '#fff'; ctx.fillRect(x + 11, y + 6, 4, 4);
    ctx.fillStyle = '#000'; ctx.fillRect(x + 13, y + 7, 2, 2);
    const f = Math.floor(performance.now() / 500) % 2;
    ctx.fillStyle = c.accent; ctx.fillRect(x + 3 + f * 2, y + 18, 3, 2); ctx.fillRect(x + 12 - f * 2, y + 18, 3, 2);
  }

  const font = (px, ar) => (LANG === 'ar' && ar) ? `bold ${Math.round(px * 1.35)}px Cairo, sans-serif` : `${px}px "Press Start 2P", monospace`;
  function text(str, x, y, px, color, ar = true) {
    ctx.font = font(px, ar); ctx.fillStyle = '#000'; ctx.fillText(str, x + 1, y + 1);
    ctx.fillStyle = color; ctx.fillText(str, x, y);
  }
  function drawPops(hz) {
    for (const p of pops) {
      const t = 1 - p.life / 32, q = proj(p.lx, p.z, hz);
      const cx = q.x, cy = q.y - p.h * LANE * q.s;
      ctx.globalAlpha = 1 - t;
      ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 1.5 / S;
      ctx.beginPath(); ctx.arc(cx, cy, 4 + t * 22, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#fff3b0';
      for (const s of p.sparks) {
        const d = (6 + t * 26) * s.v;
        ctx.fillRect(Math.round(cx + Math.cos(s.a) * d) - 1, Math.round(cy + Math.sin(s.a) * d) - 1, 2, 2);
      }
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      text('+1', cx, cy - 10 - t * 26, 9, '#ffd23f', false);
    }
    ctx.globalAlpha = 1; ctx.textAlign = 'left';
  }
  function coinIcon(x, y, r) {
    ctx.fillStyle = '#b8860b'; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(x, y, r * 0.8, 0, Math.PI * 2); ctx.fill();
  }

  function draw() {
    const c = colors, hz = horizon();
    ctx.clearRect(0, 0, W, H);
    drawSky(c, hz);
    drawFloor(c, hz);
    if (state === 'ready' && cam < 0.5) { drawIdlePlayer(c, hz); return; }
    // far to near; the player is drawn in depth order
    const list = objs.slice().sort((a, b) => b.z - a.z);
    let drawn = false;
    for (const o of list) {
      if (!drawn && o.z < PZ) { drawPlayer3D(c, hz); drawn = true; }
      o.type === 'coin' ? drawCoin(c, o, hz) : drawBug(c, o, hz);
    }
    if (!drawn) drawPlayer3D(c, hz);
    dust.forEach(d => { const p = proj(d.lx, d.z, hz); ctx.globalAlpha = d.life / 18; ctx.fillStyle = c.text; ctx.fillRect(p.x, p.y - d.hy * LANE * p.s, 1.5, 1.5); });
    drawPops(hz);
    ctx.globalAlpha = 1;
    // HUD: under the navbar, left side (the Quit button is on the right)
    ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    const hy = 52;
    text(`${String(score()).padStart(5, '0')}  HI ${String(hi).padStart(5, '0')}`, 14, hy, 8, c.text, false);
    const pulse = coinPulse / 14;
    coinIcon(20, hy + 18, 5 + pulse * 2.5);
    text(`× ${coins}`, 30 + pulse * 2, hy + 18, 8 + pulse * 3, pulse > 0 ? '#fff3b0' : '#ffd23f', false);
    ctx.textAlign = 'center';
    if (state === 'playing' && tipFrames > 0) {   // controls hint, under the score; touch screens get the swipe version
      const touch = window.matchMedia && matchMedia('(pointer: coarse)').matches;
      text(t(touch ? 'game.tipTouch' : 'game.tip'), W / 2, hy + 44, W < 300 ? 5 : 7, c.accent3);
    }
    if (state === 'over') {
      const y = Math.round(H * 0.3);
      text(newBest ? `${t('game.best')} ${score()}` : t('game.over'), W / 2, y, 16, c.accent2);
      text(`${t('game.score')} ${score()}   ·   ${t('game.coins')} ${coins}`, W / 2, y + 26, 8, c.text);
      text(t('game.retry'), W / 2, y + 44, 8, c.accent3);
    }
    ctx.textAlign = 'left';
  }

  const still = (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) ||
    (typeof fxAtLeast === 'function' && !fxAtLeast('low'));   // 'off': the scene stands still until you play
  function loop(ts) {
    raf = requestAnimationFrame(loop);
    if (document.hidden) { last = ts; return; }
    let n = Math.min(4, Math.round((ts - (last || ts)) / 16.67) || 1); last = ts;
    const target = state === 'ready' ? 0 : 1;
    for (let i = 0; i < n; i++) cam += (target - cam) * 0.06;
    if (state === 'playing') while (n-- > 0 && state === 'playing') step();
    else if (!still) { farShift += 0.5 * n; gridShift = (gridShift + 0.012 * n) % 1.5; }
    draw();
  }
  function run() { if (running) return; running = true; last = 0; colors = readGameColors(); raf = requestAnimationFrame(loop); }
  function pause() { running = false; cancelAnimationFrame(raf); }

  new MutationObserver(() => { colors = readGameColors(); if (!running) draw(); })
    .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  size(); reset();
  return {
    jump, drop, steer, run, pause, size, draw,
    get state() { return state; },
    start() { reset(); state = 'playing'; run(); },
    quit() { state = 'ready'; reset(); draw(); }
  };
}

function setupMiniGame(level, raise) {
  if (PRERENDER) return;
  const heroSec = document.getElementById('hero');
  const canvas = document.getElementById('hero-runner');
  if (!heroSec || !canvas) return;
  const SCALE = 2;
  heroSec.classList.add('hero-world');
  const playBtn = document.getElementById('hero-play');
  if (playBtn) playBtn.hidden = false;
  const game = makeRunner3D(canvas, { width: heroSec.clientWidth / SCALE, height: heroSec.clientHeight / SCALE, scale: SCALE, ground: 46, level, raise });
  // the Play button follows the player: --game-raise on wide screens, --game-drop everywhere
  heroSec.style.setProperty('--game-raise', Math.max(0, raise || 0) * SCALE + 'px');
  heroSec.style.setProperty('--game-drop', Math.min(0, raise || 0) * SCALE + 'px');
  let playing = false;

  // while playing the page is locked on the title screen; Esc or the X button gives it back
  const noScroll = e => { if (playing) e.preventDefault(); };
  const start = () => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    playing = true; window._gameOpen = true;
    document.documentElement.classList.add('game-lock');
    window.addEventListener('wheel', noScroll, { passive: false });
    window.addEventListener('touchmove', noScroll, { passive: false });
    heroSec.classList.add('hero-playing');
    game.start();
    canvas.focus && canvas.focus({ preventScroll: true });
  };
  const quit = () => {
    playing = false; window._gameOpen = false;
    document.documentElement.classList.remove('game-lock');
    window.removeEventListener('wheel', noScroll);
    window.removeEventListener('touchmove', noScroll);
    heroSec.classList.remove('hero-playing');
    game.quit();
    playBtn?.focus({ preventScroll: true });
  };
  // a menu link clicked mid-game ends the game first
  document.addEventListener('click', e => { if (playing && e.target.closest && e.target.closest('a[href^="#"]')) quit(); }, true);
  window._heroGameStart = start;

  playBtn?.addEventListener('click', start);
  document.getElementById('hero-quit')?.addEventListener('click', quit);
  // touch / mouse: swipe left-right to change lane, tap to jump
  let down = null;
  canvas.addEventListener('pointerdown', e => { if (playing) { e.preventDefault(); down = { x: e.clientX, y: e.clientY }; } });
  canvas.addEventListener('pointerup', e => {
    if (!playing || !down) return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y; down = null;
    if (Math.abs(dx) > 30 && Math.abs(dx) > Math.abs(dy)) game.steer(dx > 0 ? 1 : -1);
    else if (dy > 30 && dy > Math.abs(dx)) game.drop();   // swipe down: drop
    else game.jump();
  });
  let rs = 0, lastW = 0, lastH = 0;
  // follow the hero's real size (window resize, fonts loading, language switch)
  new ResizeObserver(() => {
    const w = heroSec.clientWidth, h = heroSec.clientHeight;
    if (w === lastW && h === lastH) return;
    lastW = w; lastH = h;
    clearTimeout(rs); rs = setTimeout(() => game.size(w / SCALE, h / SCALE), 120);
  }).observe(heroSec);
  // the world only animates while the hero is on screen; scrolling away ends a run
  new IntersectionObserver(([en]) => {
    if (en.isIntersecting) game.run(); else game.pause();
  }, { threshold: [0] }).observe(heroSec);

  const isJump = e => e.code === 'Space' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W';
  const busy = e => (e.target.closest && e.target.closest('input, textarea, select, [contenteditable]')) ||
    document.getElementById('modal-overlay')?.classList.contains('open') ||
    document.getElementById('search-overlay')?.hidden === false;
  // capture: the game gets the keys before the page would scroll
  window.addEventListener('keydown', e => {
    if (busy(e)) return;
    if (playing) {
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (isJump(e)) game.jump();
      else if (k === 'ArrowLeft' || k === 'a') game.steer(-1);
      else if (k === 'ArrowRight' || k === 'd') game.steer(1);
      else if (k === 'ArrowDown' || k === 's') game.drop();
      else if (k === 'Escape') quit();
      else if (!['PageDown', 'PageUp', 'Home', 'End', 'ArrowDown', ' '].includes(k)) return;   // scroll keys do nothing
      e.preventDefault(); e.stopImmediatePropagation();
      return;
    }
    if (e.code === 'Space' && window.scrollY < 100 && !(e.target.closest && e.target.closest('button, a'))) {
      e.preventDefault(); e.stopImmediatePropagation(); start();
    }
  }, true);
}
