// Karang Biru — spot the difference across three reef dives.
// Panels are pre-rendered once per level; markers, particles, the hint ring and
// the keyboard crosshair are drawn on top every animation frame.
import { LEVELS, W, H, diffsOf, drawScene } from './scenes.js';
import { sfx } from './audio.js';

const $ = (id) => document.getElementById(id);
const cvA = $('cvA'), cvB = $('cvB');
const stage = $('stage'), lens = $('lens'), toast = $('toast'), overlay = $('overlay');

const state = {
  level: 0, score: 0, combo: 1, lives: 5,
  found: new Set(), playing: false, paused: false, over: false,
  startedAt: 0, elapsedBefore: 0, hintAt: -1e9, hintTarget: null,
  lensOn: false, cross: { x: W / 2, y: H / 2, show: false },
  particles: [], ripples: [], shakeUntil: 0, lastFindAt: 0,
  totalFound: 0, mistakes: 0, hintsUsed: 0,
};

let baseA = null, baseB = null; // offscreen pre-renders of the current level
let toastTimer = 0;

function prerender() {
  baseA = document.createElement('canvas'); baseA.width = W; baseA.height = H;
  baseB = document.createElement('canvas'); baseB.width = W; baseB.height = H;
  drawScene(baseA, LEVELS[state.level], 'A');
  drawScene(baseB, LEVELS[state.level], 'B');
}

function diffs() { return diffsOf(LEVELS[state.level]); }
function remaining() { return diffs().filter((d) => !state.found.has(d)); }

function fmt(sec) {
  const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}
function elapsed() {
  return state.elapsedBefore +
    (state.playing && !state.paused ? (performance.now() - state.startedAt) / 1000 : 0);
}

function showToast(msg, kind = '') {
  toast.textContent = msg;
  toast.className = 'show ' + kind;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.className = ''; }, 2100);
}

function syncHud() {
  const left = remaining().length, total = diffs().length;
  $('remain').textContent = left;
  $('dots').innerHTML = diffs().map((d) =>
    `<i class="${state.found.has(d) ? 'off' : ''}"></i>`).join('');
  $('score').textContent = state.score.toLocaleString('id-ID');
  $('combo').textContent = `combo ×${state.combo}`;
  $('lives').textContent = '♥'.repeat(Math.max(0, state.lives)) +
    '♡'.repeat(Math.max(0, 5 - state.lives));
  $('levelName').textContent = LEVELS[state.level].name;
  $('par').textContent = `target ${fmt(LEVELS[state.level].par)}`;
  $('progress').textContent = `Level ${state.level + 1} dari ${LEVELS.length}`;
  $('foundLabel').textContent = `Ketemu ${total - left} dari ${total}`;
  const doneLevels = state.level + (total - left) / total;
  $('barFill').style.width = `${(doneLevels / LEVELS.length) * 100}%`;
  const cd = Math.max(0, 8 - (performance.now() - state.hintAt) / 1000);
  $('btnHint').disabled = !state.playing || state.paused || cd > 0;
  $('btnHint').innerHTML = cd > 0 && state.playing
    ? `💡 Petunjuk (${Math.ceil(cd)}d)` : '💡 Petunjuk <kbd>H</kbd>';
  $('btnLens').classList.toggle('on', state.lensOn);
  $('btnPause').innerHTML = state.paused ? '▶ Lanjut <kbd>P</kbd>' : '⏸ Jeda <kbd>P</kbd>';
}

// ---------- drawing overlays ----------
function ring(c, x, y, r, color, width, dash) {
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2);
  c.lineWidth = width; c.strokeStyle = color;
  c.setLineDash(dash || []); c.stroke(); c.setLineDash([]);
}

function drawPanel(canvas, base, now) {
  const c = canvas.getContext('2d');
  c.save();
  if (now < state.shakeUntil) {
    const k = (state.shakeUntil - now) / 320;
    c.translate((Math.random() - 0.5) * 9 * k, (Math.random() - 0.5) * 7 * k);
  }
  c.drawImage(base, 0, 0);
  c.restore();

  // found markers: gold ring + check badge on BOTH panels
  for (const d of state.found) {
    ring(c, d.x, d.y, d.r * 0.82, 'rgba(10,60,30,.55)', 7);
    ring(c, d.x, d.y, d.r * 0.82, '#3ee06f', 4);
    c.beginPath(); c.arc(d.x + d.r * 0.58, d.y - d.r * 0.58, 11, 0, Math.PI * 2);
    c.fillStyle = '#3ee06f'; c.fill();
    c.lineWidth = 2.5; c.strokeStyle = '#ffffff'; c.stroke();
    c.beginPath();
    c.moveTo(d.x + d.r * 0.58 - 5, d.y - d.r * 0.58);
    c.lineTo(d.x + d.r * 0.58 - 1.5, d.y - d.r * 0.58 + 4);
    c.lineTo(d.x + d.r * 0.58 + 5.5, d.y - d.r * 0.58 - 4.5);
    c.lineWidth = 3; c.strokeStyle = '#ffffff'; c.lineCap = 'round'; c.stroke();
  }

  // hint: pulsing dashed ring for 2.4s
  if (state.hintTarget && now - state.hintAt < 2400) {
    const d = state.hintTarget;
    const pulse = 1 + Math.sin(now / 130) * 0.13;
    ring(c, d.x, d.y, d.r * 0.95 * pulse, '#ffd94d', 4, [9, 7]);
    ring(c, d.x, d.y, d.r * 0.95 * pulse, 'rgba(255,217,77,.35)', 10, [9, 7]);
  }

  // wrong-click ripples
  state.ripples = state.ripples.filter((r) => now - r.at < 550);
  for (const r of state.ripples) {
    const t = (now - r.at) / 550;
    ring(c, r.x, r.y, 8 + t * 30, `rgba(255,93,122,${1 - t})`, 3.5);
    c.beginPath();
    const s = 7;
    c.moveTo(r.x - s, r.y - s); c.lineTo(r.x + s, r.y + s);
    c.moveTo(r.x + s, r.y - s); c.lineTo(r.x - s, r.y + s);
    c.lineWidth = 3.5; c.strokeStyle = `rgba(255,93,122,${1 - t})`; c.stroke();
  }

  // bubble particles bursting from a find
  for (const p of state.particles) {
    c.beginPath(); c.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    c.fillStyle = `rgba(220,245,255,${p.life * 0.5})`; c.fill();
    c.lineWidth = 1.4; c.strokeStyle = `rgba(255,255,255,${p.life})`; c.stroke();
  }

  // keyboard crosshair
  if (state.cross.show && state.playing && !state.paused) {
    const { x, y } = state.cross;
    ring(c, x, y, 20, '#ffd94d', 3);
    c.beginPath();
    c.moveTo(x - 28, y); c.lineTo(x - 12, y);
    c.moveTo(x + 12, y); c.lineTo(x + 28, y);
    c.moveTo(x, y - 28); c.lineTo(x, y - 12);
    c.moveTo(x, y + 12); c.lineTo(x, y + 28);
    c.lineWidth = 3; c.strokeStyle = '#ffd94d'; c.stroke();
    c.beginPath(); c.arc(x, y, 2.6, 0, Math.PI * 2);
    c.fillStyle = '#ffd94d'; c.fill();
  }

  if (state.paused) {
    c.fillStyle = 'rgba(3,30,50,.62)'; c.fillRect(0, 0, W, H);
    c.fillStyle = '#eaf7ff'; c.font = '800 34px "Segoe UI", system-ui, sans-serif';
    c.textAlign = 'center'; c.fillText('⏸ Jeda', W / 2, H / 2);
  }
}

function frame(now) {
  // particles float up and fade
  state.particles = state.particles.filter((p) => p.life > 0.02);
  for (const p of state.particles) {
    p.x += p.vx; p.y += p.vy; p.vy -= 0.045; p.life *= 0.955;
  }
  if (baseA) { drawPanel(cvA, baseA, now); drawPanel(cvB, baseB, now); }
  $('clock').textContent = fmt(elapsed());
  if (state.playing && (now | 0) % 4 === 0) syncHud();
  requestAnimationFrame(frame);
}

// ---------- gameplay ----------
function burst(x, y) {
  for (let i = 0; i < 22; i++) {
    const a = Math.random() * Math.PI * 2, sp = 0.5 + Math.random() * 2.1;
    state.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 0.8,
      r: 2.5 + Math.random() * 5.5, life: 1,
    });
  }
}

function guess(x, y) {
  if (!state.playing || state.paused || state.over) return;
  const hit = remaining().find((d) => Math.hypot(d.x - x, d.y - y) <= d.r);
  if (hit) {
    state.found.add(hit);
    state.totalFound++;
    const now = performance.now();
    state.combo = now - state.lastFindAt < 9000 ? Math.min(8, state.combo + 1) : 1;
    state.lastFindAt = now;
    const pts = 100 * state.combo;
    state.score += pts;
    burst(hit.x, hit.y);
    sfx.found(state.combo);
    const left = remaining().length;
    showToast(left ? `🎉 ${hit.label}! +${pts} · sisa ${left}` : `🎉 ${hit.label}! +${pts}`, 'good');
    if (!left) levelClear();
  } else if ([...state.found].some((d) => Math.hypot(d.x - x, d.y - y) <= d.r)) {
    showToast('Itu sudah ketemu — cari yang lain! 🐠');
    sfx.click();
  } else {
    state.mistakes++;
    state.lives--;
    state.combo = 1;
    state.score = Math.max(0, state.score - 25);
    state.ripples.push({ x, y, at: performance.now() });
    state.shakeUntil = performance.now() + 320;
    sfx.wrong();
    showToast(state.lives > 0 ? `💦 Bukan itu! −25 · nyawa sisa ${state.lives}` : '💦 Bukan itu!', 'bad');
    if (state.lives <= 0) gameOver(false);
  }
  syncHud();
}

function levelClear() {
  const secs = elapsed();
  const par = LEVELS[state.level].par;
  const bonus = Math.max(0, Math.round((par - secs) * 2)) + state.lives * 40;
  state.score += bonus;
  state.playing = false;
  sfx.levelClear();
  syncHud();
  if (state.level >= LEVELS.length - 1) { gameOver(true, bonus); return; }
  showCard({
    title: `🏆 ${LEVELS[state.level].short} bersih!`,
    text: `Semua ${diffs().length} beda ketemu dalam ${fmt(secs)}. Bonus kecepatan + nyawa: +${bonus} poin.`,
    button: `🤿 Lanjut ke ${LEVELS[state.level + 1].short}`,
    meta: `Skor sementara ${state.score.toLocaleString('id-ID')} · nyawa ${state.lives}`,
    onStart: () => startLevel(state.level + 1),
  });
}

function gameOver(won, bonus = 0) {
  state.over = true; state.playing = false;
  if (won) sfx.win(); else sfx.lose();
  const total = LEVELS.reduce((n, l) => n + diffsOf(l).length, 0);
  showCard({
    title: won ? '👑 Raja Terumbu!' : '🌊 Kehabisan nyawa…',
    text: won
      ? `Ketiga terumbu bersih! ${total} beda ketemu semua. Bonus terakhir +${bonus} poin.`
      : `Nyawa habis di ${LEVELS[state.level].short}. Masih ada ${remaining().length} beda yang belum ketemu — coba lagi, penyelam!`,
    button: '↺ Menyelam lagi dari awal',
    meta: '',
    results: [
      ['Skor akhir', state.score.toLocaleString('id-ID')],
      ['Beda ketemu', `${state.totalFound}/${total}`],
      ['Salah klik', state.mistakes],
      ['Petunjuk', state.hintsUsed],
    ],
    onStart: () => startGame(),
  });
  syncHud();
}

let cardAction = null;
function showCard({ title, text, button, meta, results, onStart }) {
  $('ovTitle').textContent = title;
  $('ovText').textContent = text;
  $('btnStart').textContent = button;
  $('ovMeta').textContent = meta || '';
  document.querySelector('.how').style.display = results ? 'none' : '';
  let grid = document.querySelector('.resultGrid');
  if (results) {
    if (!grid) {
      grid = document.createElement('div');
      grid.className = 'resultGrid';
      $('btnStart').before(grid);
    }
    grid.innerHTML = results.map(([k, v]) =>
      `<div><label>${k}</label><strong>${v}</strong></div>`).join('');
    grid.style.display = '';
  } else if (grid) grid.style.display = 'none';
  cardAction = onStart;
  overlay.hidden = false;
}

function startLevel(i) {
  state.level = i;
  state.found = new Set();
  state.hintTarget = null; state.hintAt = -1e9;
  state.elapsedBefore = 0; state.startedAt = performance.now();
  state.playing = true; state.paused = false;
  prerender();
  overlay.hidden = true;
  showToast(`🤿 ${LEVELS[i].name} — temukan ${diffs().length} beda!`);
  syncHud();
}

function startGame() {
  state.score = 0; state.combo = 1; state.lives = 5;
  state.totalFound = 0; state.mistakes = 0; state.hintsUsed = 0;
  state.over = false; state.lastFindAt = 0;
  startLevel(0);
}

function useHint() {
  if (!state.playing || state.paused) return;
  if (performance.now() - state.hintAt < 8000) return;
  const left = remaining();
  if (!left.length) return;
  state.hintTarget = left[Math.floor(Math.random() * left.length)];
  state.hintAt = performance.now();
  state.hintsUsed++;
  state.score = Math.max(0, state.score - 50);
  sfx.hint();
  showToast('💡 Sonar berbunyi… lihat cincin kuning! −50');
  syncHud();
}

function togglePause() {
  if (!state.playing) return;
  if (state.paused) {
    state.startedAt = performance.now();
    state.paused = false;
  } else {
    state.elapsedBefore = elapsed();
    state.paused = true;
  }
  sfx.click(); syncHud();
}

// ---------- input ----------
function panelPos(canvas, ev) {
  const r = canvas.getBoundingClientRect();
  return {
    x: (ev.clientX - r.left) / r.width * W,
    y: (ev.clientY - r.top) / r.height * H,
  };
}
for (const cv of [cvA, cvB]) {
  cv.addEventListener('pointerdown', (ev) => {
    sfx.unlock();
    const p = panelPos(cv, ev);
    state.cross = { ...p, show: false };
    guess(p.x, p.y);
  });
  cv.addEventListener('pointermove', (ev) => {
    if (!state.lensOn) return;
    const p = panelPos(cv, ev);
    const r = cv.getBoundingClientRect();
    const sr = stage.getBoundingClientRect();
    const zoom = 2.1, size = 170;
    lens.hidden = false;
    lens.style.left = `${ev.clientX - sr.left - size / 2}px`;
    lens.style.top = `${ev.clientY - sr.top - size / 2}px`;
    lens.style.backgroundImage = `url(${cv.toDataURL()})`;
    lens.style.backgroundSize = `${r.width * zoom}px ${r.height * zoom}px`;
    lens.style.backgroundPosition =
      `${-(p.x / W * r.width * zoom - size / 2)}px ${-(p.y / H * r.height * zoom - size / 2)}px`;
  });
  cv.addEventListener('pointerleave', () => { lens.hidden = true; });
}

$('btnStart').addEventListener('click', () => { sfx.unlock(); sfx.click(); cardAction?.(); });
$('btnHint').addEventListener('click', useHint);
$('btnLens').addEventListener('click', () => {
  state.lensOn = !state.lensOn;
  if (!state.lensOn) lens.hidden = true;
  showToast(state.lensOn ? '🔍 Kaca pembesar nyala — arahkan ke panel' : '🔍 Kaca pembesar mati');
  sfx.click(); syncHud();
});
$('btnPause').addEventListener('click', togglePause);
$('btnRestart').addEventListener('click', () => { sfx.click(); startGame(); });

window.addEventListener('keydown', (ev) => {
  const k = ev.key.toLowerCase();
  if (k === 'h') useHint();
  else if (k === 'm') $('btnLens').click();
  else if (k === 'p') togglePause();
  else if (k === 'r') startGame();
  else if (k.startsWith('arrow')) {
    ev.preventDefault();
    state.cross.show = true;
    const step = ev.shiftKey ? 42 : 16;
    if (k === 'arrowleft') state.cross.x = Math.max(10, state.cross.x - step);
    if (k === 'arrowright') state.cross.x = Math.min(W - 10, state.cross.x + step);
    if (k === 'arrowup') state.cross.y = Math.max(10, state.cross.y - step);
    if (k === 'arrowdown') state.cross.y = Math.min(H - 10, state.cross.y + step);
  } else if (k === 'enter' && state.cross.show) {
    sfx.unlock();
    guess(state.cross.x, state.cross.y);
  }
});

// ---------- screenshot staging (?shot=…) ----------
// Real game state, staged: some differences already found so markers, the
// remaining counter and unfound differences all show in one frame.
function stageShot(name) {
  const plan = {
    cover:   { level: 0, found: 3, score: 650,  combo: 3, lives: 5, secs: 47 },
    kelp:    { level: 1, found: 3, score: 1850, combo: 4, lives: 4, secs: 83 },
    night:   { level: 2, found: 4, score: 3400, combo: 5, lives: 4, secs: 112, hint: true },
    results: { level: 2, found: 9, score: 4950, combo: 6, lives: 3, secs: 151 },
  }[name];
  if (!plan) return false;
  state.level = plan.level;
  state.score = plan.score; state.combo = plan.combo; state.lives = plan.lives;
  state.totalFound = [7, 15, 24][plan.level] - (diffs().length - plan.found);
  state.mistakes = 5 - plan.lives; state.hintsUsed = plan.hint ? 2 : 1;
  state.found = new Set(diffs().slice(0, plan.found));
  state.elapsedBefore = plan.secs;
  prerender();
  if (name === 'results') {
    state.over = true;
    gameOver(true, 320);
    state.score = plan.score; // keep the staged score on the card + HUD
    showCard({
      title: '👑 Raja Terumbu!',
      text: 'Ketiga terumbu bersih! 24 beda ketemu semua. Bonus terakhir +320 poin.',
      button: '↺ Menyelam lagi dari awal', meta: '',
      results: [['Skor akhir', '4.950'], ['Beda ketemu', '24/24'],
                ['Salah klik', '2'], ['Petunjuk', '1']],
      onStart: () => startGame(),
    });
  } else {
    state.playing = true; state.startedAt = performance.now();
    overlay.hidden = true;
    if (plan.hint) {
      state.hintTarget = remaining()[0];
      state.hintAt = performance.now();
      setInterval(() => { state.hintAt = performance.now(); }, 1500);
    }
    showToast(`🤿 ${LEVELS[plan.level].name} — sisa ${remaining().length} beda!`);
  }
  $('barFill').style.transition = 'none';
  syncHud();
  return true;
}

// ---------- boot ----------
prerender();
syncHud();
cardAction = () => startGame();
const shot = new URLSearchParams(location.search).get('shot');
if (!shot || !stageShot(shot)) {
  // attract mode behind the welcome card: level 1 with two finds already ringed
  state.found = new Set(diffs().slice(0, 2));
  state.score = 300; state.combo = 2;
  syncHud();
}
requestAnimationFrame(frame);
