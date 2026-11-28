// Gemfall: catch falling stars and gems, dodge space rocks. Built on the Family Arcade kit.
// Rendering, input and kit wiring live here; the rules (catching, scoring, timer) are in ./logic.js.
import config from './arcade.config.js';
import { bootArcade } from './shared/arcade.js';
import {
  ITEMS, TIME_ATTACK_SECONDS, BONUS_SECONDS, scoreVariant, modeSettings, difficultyAt, pickKind,
  isCaught, isRockHit, isMissed, comboMultiplier, comboPitch, newRun, applyCatch, applyMiss, applyRockHit,
  tickBonus, createTimer, tickTimer, displaySeconds, formatClock, clampBasketX, approach, tiltToVelocity
} from './logic.js';

const kit = bootArcade(config);
const { ui, audio, fx, scores, store } = kit;
const C = config.theme;
const canvas = document.getElementById('game');
const stage = document.getElementById('stage');
const tiltBtn = document.getElementById('btn-tilt');

const H = 640;
const BASKET_H = 34;
const GEM_COLORS = ['#2de2c0', '#ff5fa2', '#4fb3ff', '#b57bff', '#ff9f43'];
const VARIANT_LABEL = { endless: 'Endless', time: 'Time Attack' };
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

let state = 'ready'; // ready | playing | over
let variant = store.get('variant', 'endless') === 'time' ? 'time' : 'endless';
let run = newRun(ui.mode, variant);
let timer = createTimer(TIME_ATTACK_SECONDS);
let settings = modeSettings(ui.mode);
let items = [];
let elapsed = 0;
let spawnIn = 0.6;
let invuln = 0;
let stun = 0;
let clock = 0; // always-running animation clock
let lastTick = 0; // last whole second announced in the Time Attack countdown
let comboFlash = 0;
const basket = { x: 0, y: H - 74, w: settings.basketW, h: BASKET_H, vx: 0, tilt: 0 };
let pointerTarget = null;
let VIEW = { width: 400, height: H };

// Tilt (optional): DeviceOrientationEvent gamma, enabled by the "Enable tilt" button.
const tilt = { enabled: false, gamma: null, lastEvent: 0 };

// Background stars (parallax), positions in 0..1 so they fit any width.
const sky = Array.from({ length: 80 }, (_, i) => ({
  x: Math.random(),
  y: Math.random(),
  s: 0.6 + Math.random() * 1.8,
  v: 0.01 + Math.random() * 0.035,
  p: i * 1.7
}));

const engine = kit.createEngine({
  canvas,
  container: stage,
  height: H,
  minAspect: 9 / 16,
  maxAspect: 1.6,
  update,
  render,
  onResize: (view) => {
    VIEW = view;
    basket.x = clampBasketX(basket.x || view.width / 2, basket.w, view.width);
  }
});
VIEW = engine.view;
basket.x = VIEW.width / 2;

const input = kit.createInput({
  element: canvas,
  keys: { left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], start: ['Space', 'Enter'] },
  toLogical: engine.toLogical,
  isBlocked: () => ui.isBlocking() || ui.paused
});

// ---------------------------------------------------------------- run lifecycle
function selectVariant(v) {
  if (v === variant) return;
  variant = v;
  store.set('variant', v);
  audio.sfx.click();
}

function start(v = variant) {
  selectVariant(v);
  settings = modeSettings(ui.mode);
  run = newRun(ui.mode, variant);
  timer = createTimer(TIME_ATTACK_SECONDS);
  items = [];
  elapsed = 0;
  spawnIn = 0.5;
  invuln = 0;
  stun = 0;
  lastTick = TIME_ATTACK_SECONDS;
  comboFlash = 0;
  basket.w = settings.basketW;
  basket.x = clampBasketX(VIEW.width / 2, basket.w, VIEW.width);
  basket.vx = 0;
  pointerTarget = null;
  fx.clear();
  if (engine.paused) engine.resume();
  state = 'playing';
  updateTiltButton();
  audio.sfx.start();
  ui.focusGame();
}

function reset() {
  state = 'ready';
  settings = modeSettings(ui.mode);
  run = newRun(ui.mode, variant);
  basket.w = settings.basketW;
  basket.x = clampBasketX(VIEW.width / 2, basket.w, VIEW.width);
  items = [];
  pointerTarget = null;
  fx.clear();
  if (engine.paused) engine.resume();
  updateTiltButton();
}

function finish() {
  if (state !== 'playing') return;
  state = 'over';
  pointerTarget = null;
  const result = scores.submit(run.score, ui.mode, scoreVariant(variant)); // best:<mode> or best:time:<mode>
  if (result.isNew) audio.sfx.highScore();
  else audio.sfx.gameOver();
  updateTiltButton();
  setTimeout(
    () =>
      ui.showGameOver({
        score: run.score,
        best: result.best,
        isNew: result.isNew,
        title: variant === 'time' ? "Time's up!" : 'Game over',
        details: [
          ['Mode', VARIANT_LABEL[variant]],
          ['Caught', run.caught],
          ['Gems', run.gems],
          ['Best combo', run.bestCombo]
        ],
        onPlayAgain: () => start(variant)
      }),
    variant === 'time' ? 300 : 650
  );
}

// ---------------------------------------------------------------- input
input.on('start', () => {
  if (state !== 'playing') start(variant);
});
input.on('left', () => {
  if (state === 'ready') selectVariant('endless');
});
input.on('right', () => {
  if (state === 'ready') selectVariant('time');
});
input.on('pointerdown', ({ x }) => {
  if (state === 'playing') pointerTarget = x;
});
input.on('drag', ({ x }) => {
  if (state === 'playing') pointerTarget = x;
});
input.on('tap', ({ x, y }) => {
  if (state !== 'ready') return;
  const hit = cardRects().find((c) => x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h);
  start(hit ? hit.variant : variant);
});
// The scoop also follows a hovering mouse (no button needed), like a paddle.
canvas.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse' || state !== 'playing' || ui.paused || ui.isBlocking()) return;
  pointerTarget = engine.toLogical(e.clientX, e.clientY).x;
});

// ---------------------------------------------------------------- tilt
function tiltSupported() {
  if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) return false;
  const coarse = window.matchMedia?.('(pointer: coarse)').matches;
  return !!coarse || (navigator.maxTouchPoints || 0) > 0;
}
let tiltAvailable = tiltSupported();

function onOrientation(e) {
  if (e.gamma === null || e.gamma === undefined) return;
  // Use the axis that is "left/right" for the current screen orientation.
  const angle = (screen.orientation && screen.orientation.angle) ?? window.orientation ?? 0;
  let g = e.gamma;
  if (angle === 90) g = e.beta;
  else if (angle === -90 || angle === 270) g = -e.beta;
  else if (angle === 180) g = -e.gamma;
  tilt.gamma = g;
  tilt.lastEvent = performance.now();
}

function disableTilt(hide = false) {
  tilt.enabled = false;
  tilt.gamma = null;
  window.removeEventListener('deviceorientation', onOrientation);
  if (hide) tiltAvailable = false;
  updateTiltButton();
}

async function enableTilt() {
  try {
    const DOE = window.DeviceOrientationEvent;
    if (DOE && typeof DOE.requestPermission === 'function') {
      const answer = await DOE.requestPermission(); // iOS: must be called from the tap itself
      if (answer !== 'granted') return disableTilt(true);
    }
    window.addEventListener('deviceorientation', onOrientation);
    tilt.enabled = true;
    tilt.lastEvent = 0;
    updateTiltButton();
    audio.sfx.click();
    // No sensor events within 1.5 s: quietly fall back to drag.
    setTimeout(() => {
      if (tilt.enabled && !tilt.lastEvent) disableTilt(true);
    }, 1500);
  } catch {
    disableTilt(true);
  }
}

function updateTiltButton() {
  if (!tiltBtn) return;
  tiltBtn.hidden = !tiltAvailable || state === 'playing';
  tiltBtn.textContent = tilt.enabled ? 'Tilt: on' : 'Enable tilt';
  tiltBtn.setAttribute('aria-pressed', String(tilt.enabled));
}
tiltBtn?.addEventListener('click', () => {
  if (tilt.enabled) disableTilt();
  else enableTilt();
  setTimeout(() => ui.focusGame(), 0);
});
updateTiltButton();

// ---------------------------------------------------------------- kit hooks
ui.bind({
  canPause: () => state === 'playing',
  onPause: () => {
    engine.pause();
    input.clear();
  },
  onResume: () => engine.resume(),
  onRestart: () => start(variant),
  onModeChange: reset
});

kit.expose({
  getState: () => ({
    state,
    variant,
    score: run.score,
    combo: run.combo,
    bonus: run.bonusMult,
    lives: Number.isFinite(run.lives) ? run.lives : null,
    timeLeft: variant === 'time' ? timer.left : null,
    items: items.length,
    basketX: Math.round(basket.x),
    tilt: tilt.enabled,
    mode: ui.mode
  }),
  /** Falling items (positions in logical px), for automated play-testing. */
  getItems: () => items.map((it) => ({ kind: it.kind, x: Math.round(it.x), y: Math.round(it.y) })),
  forceGameOver: () => {
    if (state !== 'playing') start(variant);
    finish();
    return true;
  }
});

// ---------------------------------------------------------------- simulation
function spawn() {
  const diff = difficultyAt(ui.mode, variant, elapsed);
  const kind = pickKind(Math.random(), diff);
  const r = ITEMS[kind].r;
  const x = r + 8 + Math.random() * (VIEW.width - 2 * (r + 8));
  items.push({
    kind,
    x,
    y: -r - 4,
    prevY: -r - 4,
    r,
    vy: diff.speed * (0.85 + Math.random() * 0.3) * (kind === 'rock' ? 1.05 : 1),
    vx: kind === 'rock' && ui.mode === 'pro' ? (Math.random() - 0.5) * 50 : 0,
    rot: Math.random() * Math.PI * 2,
    spin: (Math.random() - 0.5) * (kind === 'rock' ? 3 : 1.5),
    color: GEM_COLORS[(Math.random() * GEM_COLORS.length) | 0],
    seed: Math.random()
  });
  spawnIn = diff.spawnEvery * (0.75 + Math.random() * 0.5);
}

function moveBasket(dt) {
  const speed = settings.basketSpeed * (stun > 0 ? 0.45 : 1);
  const left = input.isDown('left');
  const right = input.isDown('right');
  let vx = 0;
  if (left || right) {
    pointerTarget = null;
    vx = (right ? 1 : 0) - (left ? 1 : 0);
    basket.x += vx * speed * dt;
  } else if (pointerTarget !== null) {
    const before = basket.x;
    basket.x = approach(basket.x, pointerTarget, speed * 2.4 * dt);
    vx = Math.sign(basket.x - before);
  } else if (tilt.enabled && tilt.gamma !== null) {
    vx = tiltToVelocity(tilt.gamma);
    basket.x += vx * speed * 1.15 * dt;
  }
  basket.x = clampBasketX(basket.x, basket.w, VIEW.width);
  basket.tilt += (vx * 0.12 - basket.tilt) * Math.min(1, dt * 10);
}

function onCatch(it) {
  const res = applyCatch(run, it.kind);
  run = res.run;
  const pitch = comboPitch(run.combo);
  if (res.event === 'bonus') {
    audio.sfx.levelUp();
    fx.burst(it.x, basket.y, { count: 26, colors: [C.accent3, '#ffffff', C.accent], speed: 260 });
    fx.floatText(it.x, basket.y - 30, `x${run.bonusMult} for ${BONUS_SECONDS}s!`, { color: C.accent3, size: 26 });
    return;
  }
  if (it.kind === 'gem') audio.sfx.match(pitch);
  else audio.sfx.coin(pitch);
  fx.burst(it.x, basket.y, { count: it.kind === 'gem' ? 20 : 12, colors: it.kind === 'gem' ? [it.color, '#ffffff'] : [C.accent3, '#fff6c8'], speed: 200, gravity: 260 });
  fx.floatText(it.x, basket.y - 26, `+${res.points}`, { color: it.kind === 'gem' ? it.color : C.accent3, size: 22 });
  if (res.event === 'level') {
    comboFlash = 1;
    audio.tone({ freq: 660 * pitch, to: 1320 * pitch, dur: 0.18, type: 'triangle', vol: 0.3, delay: 0.1 });
    fx.floatText(VIEW.width / 2, H * 0.42, `Combo x${comboMultiplier(run.combo)}!`, { color: C.accent2, size: 34, life: 1.1, vy: -30 });
  }
}

function onRockHit(it) {
  run = applyRockHit(run);
  invuln = settings.invuln;
  if (variant === 'time') {
    stun = settings.stun;
    fx.floatText(basket.x, basket.y - 30, '-20', { color: C.danger, size: 24 });
  }
  audio.sfx.hit();
  fx.shake(9, 0.35);
  fx.burst(it.x, it.y, { count: 22, colors: ['#9a8f86', '#c9bfb4', '#6d625a'], speed: 240, shape: 'square' });
  if (run.over) finish();
}

function onMiss(it) {
  const had = run.combo;
  run = applyMiss(run, it.kind);
  if (ITEMS[it.kind].good && had >= 3) {
    audio.tone({ freq: 330, to: 180, dur: 0.18, type: 'triangle', vol: 0.25 });
    fx.floatText(Math.min(Math.max(it.x, 60), VIEW.width - 60), H - 24, 'Combo lost', { color: C.muted, size: 18 });
  }
}

function update(dt) {
  clock += dt;
  fx.update(dt);
  comboFlash = Math.max(0, comboFlash - dt * 1.5);
  for (const s of sky) s.y = (s.y + s.v * dt * (state === 'playing' ? 1.6 : 1)) % 1;
  if (tilt.enabled && tilt.lastEvent && performance.now() - tilt.lastEvent > 4000) tilt.gamma = null;
  if (state !== 'playing') return;

  elapsed += dt;
  invuln = Math.max(0, invuln - dt);
  stun = Math.max(0, stun - dt);
  run = tickBonus(run, dt);
  moveBasket(dt);

  spawnIn -= dt;
  if (spawnIn <= 0) spawn();

  const b = { x: basket.x, y: basket.y, w: basket.w, h: basket.h };
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i];
    it.prevY = it.y;
    it.y += it.vy * dt;
    it.x += it.vx * dt;
    if (it.x < it.r || it.x > VIEW.width - it.r) it.vx = -it.vx;
    it.rot += it.spin * dt;
    if (ITEMS[it.kind].good) {
      if (isCaught(it, b, it.prevY)) {
        items.splice(i, 1);
        onCatch(it);
        continue;
      }
    } else if (invuln <= 0 && isRockHit(it, b)) {
      items.splice(i, 1);
      onRockHit(it);
      if (state !== 'playing') return;
      continue;
    }
    if (isMissed(it, H)) {
      items.splice(i, 1);
      onMiss(it);
    }
  }

  if (variant === 'time') {
    timer = tickTimer(timer, dt);
    const s = displaySeconds(timer);
    if (s < lastTick) {
      lastTick = s;
      if (s <= 10 && s > 0) audio.tone({ freq: s <= 3 ? 990 : 740, dur: 0.06, type: 'square', vol: 0.18 });
    }
    if (timer.done) finish();
  }
}

// ---------------------------------------------------------------- start screen layout
function cardRects() {
  const W = VIEW.width;
  const gap = 16;
  const cw = Math.min(250, (W - 3 * gap) / 2);
  const ch = 236;
  const y = 190;
  const x0 = (W - (2 * cw + gap)) / 2;
  return [
    { variant: 'endless', x: x0, y, w: cw, h: ch },
    { variant: 'time', x: x0 + cw + gap, y, w: cw, h: ch }
  ];
}

// ---------------------------------------------------------------- drawing helpers
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function starPath(ctx, x, y, R, r, points = 5, rot = -Math.PI / 2) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const rad = i % 2 ? r : R;
    const a = rot + (i * Math.PI) / points;
    const px = x + Math.cos(a) * rad;
    const py = y + Math.sin(a) * rad;
    if (i) ctx.lineTo(px, py);
    else ctx.moveTo(px, py);
  }
  ctx.closePath();
}

function drawStar(ctx, x, y, r, rot = 0) {
  const pulse = fx.reducedMotion ? 1 : 1 + Math.sin(clock * 6 + x) * 0.06;
  ctx.save();
  ctx.shadowColor = C.accent3;
  ctx.shadowBlur = 14;
  ctx.fillStyle = C.accent3;
  starPath(ctx, x, y, r * 1.15 * pulse, r * 0.5 * pulse, 5, -Math.PI / 2 + rot * 0.3);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#fff6c8';
  starPath(ctx, x - r * 0.12, y - r * 0.12, r * 0.45, r * 0.2, 5, -Math.PI / 2 + rot * 0.3);
  ctx.fill();
  ctx.restore();
}

function drawGem(ctx, x, y, r, color, rot = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(rot) * 0.25);
  ctx.shadowColor = color;
  ctx.shadowBlur = 12;
  // Cut-gem silhouette: flat table on top, pointed culet below.
  const w = r * 1.1;
  const top = -r * 0.75;
  const mid = -r * 0.2;
  ctx.beginPath();
  ctx.moveTo(-w * 0.55, top);
  ctx.lineTo(w * 0.55, top);
  ctx.lineTo(w, mid);
  ctx.lineTo(0, r);
  ctx.lineTo(-w, mid);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.beginPath();
  ctx.moveTo(-w * 0.55, top);
  ctx.lineTo(0, top);
  ctx.lineTo(-w * 0.25, mid);
  ctx.lineTo(-w, mid);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.moveTo(w, mid);
  ctx.lineTo(0, r);
  ctx.lineTo(w * 0.25, mid);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-w, mid);
  ctx.lineTo(w, mid);
  ctx.stroke();
  ctx.restore();
}

function drawBonus(ctx, x, y, r, label) {
  const glow = fx.reducedMotion ? 0.8 : 0.65 + Math.sin(clock * 8) * 0.25;
  ctx.save();
  ctx.shadowColor = C.accent;
  ctx.shadowBlur = 18 * glow;
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 2, x, y, r);
  g.addColorStop(0, '#d9c9ff');
  g.addColorStop(1, C.accent);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = C.accent3;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${Math.round(r * 0.95)}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, y + 1);
  ctx.restore();
}

function drawRock(ctx, it) {
  const { x, y, r, rot, seed } = it;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const k = 0.78 + 0.22 * Math.abs(Math.sin(seed * 40 + i * 2.3));
    const px = Math.cos(a) * r * k;
    const py = Math.sin(a) * r * k;
    if (i) ctx.lineTo(px, py);
    else ctx.moveTo(px, py);
  }
  ctx.closePath();
  const g = ctx.createLinearGradient(-r, -r, r, r);
  g.addColorStop(0, '#a99d93');
  g.addColorStop(1, '#5c524c');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = '#3d3532';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = 'rgba(40,32,30,0.45)';
  for (const [cx, cy, cr] of [[-0.3, -0.2, 0.22], [0.32, 0.18, 0.16], [-0.05, 0.4, 0.12]]) {
    ctx.beginPath();
    ctx.arc(cx * r, cy * r, cr * r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawItem(ctx, it) {
  if (it.kind === 'star') drawStar(ctx, it.x, it.y, it.r, it.rot);
  else if (it.kind === 'gem') drawGem(ctx, it.x, it.y, it.r, it.color, it.rot);
  else if (it.kind === 'x2' || it.kind === 'x3') drawBonus(ctx, it.x, it.y, it.r, it.kind);
  else drawRock(ctx, it);
}

function drawBasket(ctx) {
  const { x, y, w, h } = basket;
  const blink = invuln > 0 && !fx.reducedMotion && Math.floor(clock * 14) % 2 === 0;
  ctx.save();
  ctx.translate(x, y + h / 2);
  ctx.rotate(basket.tilt);
  ctx.globalAlpha = blink ? 0.45 : 1;
  // Glow beam under the scoop.
  const beam = ctx.createLinearGradient(0, h / 2, 0, h / 2 + 50);
  beam.addColorStop(0, 'rgba(45,226,192,0.35)');
  beam.addColorStop(1, 'rgba(45,226,192,0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(-w * 0.32, h / 2);
  ctx.lineTo(w * 0.32, h / 2);
  ctx.lineTo(w * 0.45, h / 2 + 50);
  ctx.lineTo(-w * 0.45, h / 2 + 50);
  ctx.closePath();
  ctx.fill();
  // Bowl.
  ctx.shadowColor = run.bonusMult > 1 ? C.accent3 : C.accent2;
  ctx.shadowBlur = run.bonusMult > 1 ? 22 : 14;
  const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  g.addColorStop(0, stun > 0 ? '#8fa3b8' : C.accent2);
  g.addColorStop(1, stun > 0 ? '#4b5a6a' : '#139a85');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-w / 2, -h / 2);
  ctx.lineTo(w / 2, -h / 2);
  ctx.quadraticCurveTo(w / 2 - 4, h / 2, w * 0.28, h / 2);
  ctx.lineTo(-w * 0.28, h / 2);
  ctx.quadraticCurveTo(-w / 2 + 4, h / 2, -w / 2, -h / 2);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  // Rim.
  ctx.fillStyle = '#e9fffa';
  roundRect(ctx, -w / 2 - 5, -h / 2 - 5, w + 10, 9, 4.5);
  ctx.fill();
  // Little star emblem.
  ctx.fillStyle = run.bonusMult > 1 ? C.accent3 : '#0a5f53';
  starPath(ctx, 0, 3, 8, 3.6);
  ctx.fill();
  ctx.restore();
}

function hudText(ctx, text, x, y, { align = 'left', size = 22, color = C.text, weight = 800 } = {}) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'top';
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(5,8,25,0.7)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function drawHeart(ctx, x, y, s, filled) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s / 20, s / 20);
  ctx.beginPath();
  ctx.moveTo(0, 6);
  ctx.bezierCurveTo(-10, -2, -8, -12, 0, -6);
  ctx.bezierCurveTo(8, -12, 10, -2, 0, 6);
  ctx.closePath();
  ctx.fillStyle = filled ? C.danger : 'rgba(255,255,255,0.18)';
  ctx.fill();
  ctx.restore();
}

function drawHud(ctx, W) {
  hudText(ctx, `${run.score}`, 14, 12, { size: 30 });
  const mult = comboMultiplier(run.combo);
  const comboText = run.combo >= 2 ? `Combo ${run.combo}${mult > 1 ? `  x${mult}` : ''}` : '';
  if (comboText) hudText(ctx, comboText, 14, 48, { size: 18 + comboFlash * 6, color: mult > 1 ? C.accent2 : C.muted });
  if (variant === 'time') {
    const low = timer.left <= 10;
    hudText(ctx, formatClock(timer.left), W - 14, 12, { align: 'right', size: 30, color: low ? C.danger : C.text });
  } else {
    const max = settings.lives;
    for (let i = 0; i < max; i++) drawHeart(ctx, W - 22 - i * 26, 30, 24, i < run.lives);
  }
  if (run.bonusMult > 1) {
    const bw = 120;
    const bx = W - 14 - bw;
    const by = 56;
    hudText(ctx, `x${run.bonusMult} bonus`, W - 14, by, { align: 'right', size: 16, color: C.accent3 });
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    roundRect(ctx, bx, by + 22, bw, 7, 3.5);
    ctx.fill();
    ctx.fillStyle = C.accent3;
    roundRect(ctx, bx, by + 22, bw * (run.bonusLeft / BONUS_SECONDS), 7, 3.5);
    ctx.fill();
  }
}

function wrapLines(ctx, text, maxW) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const t = line ? `${line} ${w}` : w;
    if (ctx.measureText(t).width > maxW && line) {
      lines.push(line);
      line = w;
    } else line = t;
  }
  if (line) lines.push(line);
  return lines;
}

function drawStartScreen(ctx, W) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = C.text;
  ctx.font = `900 ${W < 420 ? 34 : 42}px ${FONT}`;
  ctx.fillText('Gemfall', W / 2, 110);
  ctx.fillStyle = C.muted;
  ctx.font = `700 ${W < 420 ? 15 : 18}px ${FONT}`;
  ctx.fillText(ui.mode === 'pro' ? 'Pro Mode: faster, more rocks' : 'Kid Mode: slower, wider scoop', W / 2, 142);
  ctx.fillText('Choose a mode', W / 2, 172);

  for (const c of cardRects()) {
    const sel = c.variant === variant;
    ctx.save();
    if (sel) {
      ctx.shadowColor = c.variant === 'time' ? C.accent3 : C.accent2;
      ctx.shadowBlur = 20;
    }
    ctx.fillStyle = sel ? C.surface : 'rgba(32,42,107,0.6)';
    roundRect(ctx, c.x, c.y, c.w, c.h, 18);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = sel ? 3 : 2;
    ctx.strokeStyle = sel ? (c.variant === 'time' ? C.accent3 : C.accent2) : 'rgba(185,193,234,0.35)';
    ctx.stroke();
    ctx.restore();
    const cx = c.x + c.w / 2;
    if (c.variant === 'endless') {
      drawGem(ctx, cx - 18, c.y + 46, 16, '#ff5fa2', 0);
      drawStar(ctx, cx + 18, c.y + 44, 15, 0);
    } else {
      // Little stopwatch.
      ctx.strokeStyle = C.accent3;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, c.y + 48, 20, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = C.accent3;
      ctx.fillRect(cx - 5, c.y + 20, 10, 6);
      ctx.beginPath();
      ctx.moveTo(cx, c.y + 48);
      ctx.lineTo(cx, c.y + 34);
      ctx.stroke();
    }
    ctx.fillStyle = C.text;
    ctx.textAlign = 'center';
    ctx.font = `900 ${c.w < 170 ? 19 : 22}px ${FONT}`;
    ctx.fillText(VARIANT_LABEL[c.variant], cx, c.y + 102);
    ctx.fillStyle = C.muted;
    ctx.font = `600 ${c.w < 170 ? 13 : 15}px ${FONT}`;
    const desc = c.variant === 'endless' ? 'Play until your hearts run out.' : '60 seconds. How many can you catch?';
    wrapLines(ctx, desc, c.w - 20).forEach((l, i) => ctx.fillText(l, cx, c.y + 128 + i * 19));
    const best = scores.getBest(ui.mode, scoreVariant(c.variant));
    ctx.fillStyle = C.accent3;
    ctx.font = `800 ${c.w < 170 ? 15 : 17}px ${FONT}`;
    ctx.fillText(`Best: ${best ?? '—'}`, cx, c.y + 186);
    ctx.fillStyle = sel ? C.text : C.muted;
    ctx.font = `800 ${c.w < 170 ? 14 : 15}px ${FONT}`;
    ctx.fillText(sel ? '▶ Tap to play' : 'Tap to play', cx, c.y + 214);
  }

  ctx.fillStyle = C.muted;
  ctx.font = `600 ${W < 420 ? 14 : 16}px ${FONT}`;
  ctx.textAlign = 'center';
  const hint = 'Keyboard: ← → to choose, Space to start';
  ctx.fillText(hint, W / 2, 456);
  ctx.fillText('Catch ★ and gems. Dodge the rocks!', W / 2, 479);
  // Item legend.
  const ly = 516;
  const span = Math.min(W - 40, 360);
  const lx = W / 2 - span / 2;
  const legend = [
    ['star', '10'],
    ['gem', '25'],
    ['x2', 'bonus'],
    ['rock', 'avoid']
  ];
  legend.forEach(([k, label], i) => {
    const x = lx + (span / 4) * (i + 0.5);
    const it = { kind: k, x, y: ly, r: ITEMS[k].r * 0.85, rot: 0.6, seed: 0.3, color: '#4fb3ff' };
    drawItem(ctx, it);
    ctx.fillStyle = C.muted;
    ctx.font = `700 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(label, x, ly + 32);
  });
}

function render(ctx, view) {
  VIEW = view;
  const W = view.width;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, C.bg);
  g.addColorStop(1, C.bg2);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Nebula glow.
  const neb = ctx.createRadialGradient(W * 0.8, H * 0.2, 10, W * 0.8, H * 0.2, H * 0.6);
  neb.addColorStop(0, 'rgba(124,77,255,0.22)');
  neb.addColorStop(1, 'rgba(124,77,255,0)');
  ctx.fillStyle = neb;
  ctx.fillRect(0, 0, W, H);

  for (const s of sky) {
    const tw = fx.reducedMotion ? 0.7 : 0.45 + 0.4 * Math.abs(Math.sin(clock * 1.5 + s.p));
    ctx.globalAlpha = tw;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(s.x * W, s.y * H, s.s, s.s);
  }
  ctx.globalAlpha = 1;

  const o = fx.shakeOffset();
  ctx.save();
  ctx.translate(o.x, o.y);

  if (state === 'ready') {
    drawStartScreen(ctx, W);
  } else {
    // Ground line.
    ctx.fillStyle = 'rgba(45,226,192,0.08)';
    ctx.fillRect(0, H - 22, W, 22);
    for (const it of items) drawItem(ctx, it);
    drawBasket(ctx);
  }
  fx.draw(ctx);
  ctx.restore();

  if (state !== 'ready') drawHud(ctx, W);
  if (state === 'playing' && elapsed < 2.2) {
    ctx.globalAlpha = Math.min(1, (2.2 - elapsed) * 1.5);
    hudText(ctx, VARIANT_LABEL[variant], W / 2, H * 0.3, { align: 'center', size: 34, color: variant === 'time' ? C.accent3 : C.accent2 });
    hudText(ctx, variant === 'time' ? 'Catch all you can in 60 seconds!' : 'Drag, tilt or use ← →', W / 2, H * 0.3 + 44, { align: 'center', size: 18, color: C.text, weight: 700 });
    ctx.globalAlpha = 1;
  }
}

engine.start();
