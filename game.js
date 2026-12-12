// Gemfall: catch falling gems in a jeweller's velvet tray, dodge the rocks. Built on the Family Arcade kit.
// Rendering, input and kit wiring live here; the rules (catching, scoring, timer, specimens) are in ./logic.js
// and the specimen artwork (SVG path data) in ./specimens.js.
import config from './arcade.config.js';
import { bootArcade } from './shared/arcade.js';
import {
  ITEMS, TIME_ATTACK_SECONDS, BONUS_SECONDS, scoreVariant, modeSettings, difficultyAt, pickKind,
  isCaught, isRockHit, isMissed, comboMultiplier, comboPitch, newRun, applyCatch, applyMiss, applyRockHit,
  tickBonus, createTimer, tickTimer, displaySeconds, formatClock, clampBasketX, approach, tiltToVelocity,
  SPECIMENS, SPECIMEN_IDS, pickSpecimen, parseCabinet, addSpecimen, cabinetTotal, emptyCabinet
} from './logic.js';
import { ART, ROCK_TONES, rockFacets, specimenSvg, rockSvg, loupeSvg } from './specimens.js';

const kit = bootArcade(config);
const { ui, audio, fx, scores, store } = kit;
const $ = (s) => document.querySelector(s);
const canvas = $('#game');
const stage = $('#stage');
const caseEl = $('#case');
const panel = $('#start-panel');
const tiltBtn = $('#btn-tilt');
const pauseBtn = $('#btn-pause');
const announcer = $('#announcer');

const H = 640;
const BASKET_H = 34;
const TRAY_SLOTS = 5;
const ART_SCALE = 1.3; // stones are drawn a little larger than their (forgiving) catch radius
const VARIANT_LABEL = { endless: 'Endless', time: 'Time Attack' };
const FONT_UI = '"Red Hat Display", "Segoe UI", system-ui, sans-serif';
const FONT_LABEL = 'Marcellus, "Iowan Old Style", Georgia, serif';
const fmt = (n) => Number(n).toLocaleString('en-US');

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
let hitFlash = 0;
let scorePulse = 0;
let heartPop = -1; // index of the heart that was just lost
let heartPopT = 0;
let labels = [];
let ground = null; // cached velvet / linen ground for the current width and theme
let trayGems = []; // the last few catches, resting in the tray: { id, t }
let runCounts = emptyCabinet();
let cabinet = parseCabinet(store.get('cabinet', '{}'));
const basket = { x: 0, y: H - 78, w: settings.basketW, h: BASKET_H, vx: 0, tilt: 0 };
let pointerTarget = null;
let VIEW = { width: 400, height: H };

// Tilt (optional): DeviceOrientationEvent gamma, enabled by the "Enable tilt" button.
const tilt = { enabled: false, gamma: null, lastEvent: 0 };

// ---------------------------------------------------------------- theme tokens (from style.css)
const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');
let T = readTokens();
function readTokens() {
  const cs = getComputedStyle(document.documentElement);
  const g = (n) => cs.getPropertyValue(n).trim();
  return {
    dark: darkQuery.matches,
    case: g('--case'),
    case2: g('--case-2'),
    nap: g('--case-nap'),
    glass: g('--case-glass'),
    ink: g('--case-ink'),
    muted: g('--case-muted'),
    plate: g('--case-plate'),
    brass: g('--brass'),
    brassDeep: g('--brass-deep'),
    brassInk: g('--brass-ink'),
    danger: g('--danger'),
    trayVelvet: g('--tray-velvet'),
    trayVelvet2: g('--tray-velvet-2'),
    trayRim: g('--tray-rim'),
    trayRim2: g('--tray-rim-2'),
    edge: g('--gem-edge'),
    shadow: g('--shadow-ink'),
    loupeGlass: g('--loupe-glass'),
    loupeInk: g('--loupe-ink')
  };
}
darkQuery.addEventListener?.('change', () => {
  T = readTokens();
  ground = null;
});

// ---------------------------------------------------------------- specimen artwork as Path2D
const ART2D = Object.fromEntries(
  SPECIMEN_IDS.map((id) => {
    const a = ART[id];
    return [id, a.shape === 'dome' ? { outline: new Path2D(a.outline) } : { facets: a.facets.map((f) => ({ p: new Path2D(f.d), t: f.t })), outline: new Path2D(a.facets[0].d) }];
  })
);
function rockArt(seed) {
  const r = rockFacets(seed);
  return { outline: new Path2D(r.outline), faces: r.faces.map((f) => ({ p: new Path2D(f.d), t: f.t })) };
}

const engine = kit.createEngine({
  canvas,
  container: caseEl,
  height: H,
  minAspect: 9 / 16,
  maxAspect: 1.6,
  update,
  render,
  onResize: (view) => {
    VIEW = view;
    ground = null;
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

// ---------------------------------------------------------------- page chrome: start panel, drawer, announcer
const variantBtns = [...document.querySelectorAll('.variant')];
const modeNote = $('#mode-note');
const drawerTitle = $('#drawer-title');
const drawerNote = $('#drawer-note');
const slotEls = {};

for (const el of document.querySelectorAll('.legend-art')) {
  const k = el.dataset.art;
  el.innerHTML = k === 'rock' ? rockSvg({ size: 34 }) : k === 'loupe' ? loupeSvg({ size: 34 }) : specimenSvg(k, { size: 34 });
}
for (const id of SPECIMEN_IDS) {
  const li = document.createElement('li');
  li.className = 'slot';
  li.innerHTML = `${specimenSvg(id, { size: 28 })}<span class="slot-name">${SPECIMENS[id].name}</span><span class="slot-pts">${ITEMS[SPECIMENS[id].kind].points} pt each</span><span class="slot-count">0</span>`;
  $('#drawer-slots').append(li);
  slotEls[id] = { li, count: li.querySelector('.slot-count') };
}

function renderDrawer() {
  const showRun = state !== 'ready';
  const counts = showRun ? runCounts : cabinet;
  const total = cabinetTotal(counts);
  drawerTitle.textContent = showRun ? 'This run' : 'Your cabinet';
  if (showRun) drawerNote.textContent = total ? `${fmt(total)} caught` : 'Catch a gem to start the drawer.';
  else drawerNote.textContent = total ? `${fmt(total)} ${total === 1 ? 'specimen' : 'specimens'} collected` : 'Every gem you catch is kept here.';
  for (const id of SPECIMEN_IDS) {
    const n = counts[id] || 0;
    slotEls[id].count.textContent = fmt(n);
    slotEls[id].li.classList.toggle('is-empty', n === 0);
  }
}

function pulseSlot(id) {
  const li = slotEls[id]?.li;
  if (!li) return;
  li.classList.remove('is-new');
  void li.offsetWidth; // restart the transition
  li.classList.add('is-new');
  clearTimeout(li._pulse);
  li._pulse = setTimeout(() => li.classList.remove('is-new'), 260);
}

function updatePanel() {
  const best = (v) => scores.getBest(ui.mode, scoreVariant(v));
  for (const b of document.querySelectorAll('[data-best]')) {
    const v = best(b.dataset.best);
    b.textContent = v === null || v === undefined ? '—' : fmt(v);
  }
  for (const b of variantBtns) b.setAttribute('aria-pressed', String(b.dataset.variant === variant));
  modeNote.textContent = ui.mode === 'pro' ? 'Pro Mode: a narrow tray, faster falls, more rocks and 3 hearts.' : 'Kid Mode: a wide tray, slower falls and 5 hearts.';
}

function syncChrome() {
  panel.hidden = state !== 'ready';
  if (pauseBtn) pauseBtn.disabled = state !== 'playing';
  updateTiltButton();
  renderDrawer();
  if (state === 'ready') updatePanel();
}

/** Keep the start panel over the canvas and the drawer as wide as the case. */
function placeChrome() {
  const cr = canvas.getBoundingClientRect();
  const sr = stage.getBoundingClientRect();
  panel.style.left = `${cr.left - sr.left}px`;
  panel.style.top = `${cr.top - sr.top}px`;
  panel.style.width = `${cr.width}px`;
  panel.style.height = `${cr.height}px`;
  document.documentElement.style.setProperty('--case-w', `${Math.round(cr.width + 16)}px`);
}
if (typeof ResizeObserver !== 'undefined') new ResizeObserver(placeChrome).observe(canvas);
window.addEventListener('resize', placeChrome);
placeChrome();

let lastSaid = '';
let lastSaidAt = 0;
function announce(text) {
  const now = performance.now();
  if (text === lastSaid && now - lastSaidAt < 1500) return;
  lastSaid = text;
  lastSaidAt = now;
  announcer.textContent = '';
  setTimeout(() => (announcer.textContent = text), 30);
}

function buzz(ms) {
  if (audio.isMuted?.()) return;
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* not supported */
  }
}

// ---------------------------------------------------------------- run lifecycle
function selectVariant(v, { sound = true } = {}) {
  if (v === variant) return;
  variant = v;
  store.set('variant', v);
  if (sound) audio.sfx.click();
  updatePanel();
}

function start(v = variant) {
  selectVariant(v, { sound: false });
  settings = modeSettings(ui.mode);
  run = newRun(ui.mode, variant);
  timer = createTimer(TIME_ATTACK_SECONDS);
  items = [];
  labels = [];
  trayGems = [];
  runCounts = emptyCabinet();
  elapsed = 0;
  spawnIn = 0.5;
  invuln = 0;
  stun = 0;
  hitFlash = 0;
  heartPop = -1;
  lastTick = TIME_ATTACK_SECONDS;
  comboFlash = 0;
  basket.w = settings.basketW;
  basket.x = clampBasketX(VIEW.width / 2, basket.w, VIEW.width);
  basket.vx = 0;
  pointerTarget = null;
  fx.clear();
  if (engine.paused) engine.resume();
  state = 'playing';
  syncChrome();
  audio.sfx.start();
  ui.focusGame();
  announce(`${VARIANT_LABEL[variant]} started, ${ui.mode === 'pro' ? 'Pro' : 'Kid'} Mode.${variant === 'endless' ? ` ${settings.lives} hearts.` : ' 60 seconds.'}`);
}

function reset() {
  state = 'ready';
  settings = modeSettings(ui.mode);
  run = newRun(ui.mode, variant);
  basket.w = settings.basketW;
  basket.x = clampBasketX(VIEW.width / 2, basket.w, VIEW.width);
  items = [];
  labels = [];
  trayGems = [];
  pointerTarget = null;
  fx.clear();
  if (engine.paused) engine.resume();
  syncChrome();
  ui.focusGame();
}

/** A secondary "Back to start" action, added to a kit dialog's action row. */
function addBackButton(dialogSel, onBack) {
  const row = document.querySelector(`${dialogSel} .dialog-actions`);
  if (!row || row.querySelector('.btn-back-start')) return;
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'btn btn-back-start';
  b.textContent = 'Back to start';
  b.addEventListener('click', onBack);
  row.append(b);
}

function finish() {
  if (state !== 'playing') return;
  state = 'over';
  pointerTarget = null;
  const result = scores.submit(run.score, ui.mode, scoreVariant(variant)); // best:<mode> or best:time:<mode>
  if (result.isNew) audio.sfx.highScore();
  else audio.sfx.gameOver();
  syncChrome();
  const kept = cabinetTotal(runCounts);
  announce(`${variant === 'time' ? "Time's up" : 'Game over'}. Score ${fmt(run.score)}.${result.isNew ? ' New high score!' : ''}`);
  setTimeout(() => {
    ui.showGameOver({
      score: fmt(run.score),
      best: result.best === null || result.best === undefined ? null : fmt(result.best),
      isNew: result.isNew,
      title: variant === 'time' ? "Time's up!" : 'Game over',
      details: [
        ['Game', VARIANT_LABEL[variant]],
        ['Added to your cabinet', kept === 1 ? '1 specimen' : `${fmt(kept)} specimens`],
        ['Cut gems', run.gems],
        ['Best combo', run.bestCombo]
      ],
      onPlayAgain: () => start(variant)
    });
    // The kit passes a null child when there is no new high score, which prints "null": drop it.
    for (const n of [...(document.querySelector('#gameover-dialog .dialog-body')?.childNodes || [])]) {
      if (n.nodeType === 3 && n.textContent.trim() === 'null') n.remove();
    }
    addBackButton('#gameover-dialog', () => {
      ui.hideGameOver();
      reset();
    });
  }, variant === 'time' ? 300 : 650);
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
// The tray also follows a hovering mouse (no button needed), like a paddle.
canvas.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse' || state !== 'playing' || ui.paused || ui.isBlocking()) return;
  pointerTarget = engine.toLogical(e.clientX, e.clientY).x;
});

for (const b of variantBtns) b.addEventListener('click', () => start(b.dataset.variant));
// Arrow keys move between the two game buttons when one has focus (the kit ignores keys on buttons).
$('.variants').addEventListener('keydown', (e) => {
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
  e.preventDefault();
  const v = e.key === 'ArrowLeft' ? 'endless' : 'time';
  selectVariant(v);
  variantBtns.find((b) => b.dataset.variant === v)?.focus();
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
  tiltBtn.textContent = tilt.enabled ? 'Tilt steering: on' : 'Enable tilt';
  tiltBtn.setAttribute('aria-pressed', String(tilt.enabled));
}
tiltBtn?.addEventListener('click', () => {
  if (tilt.enabled) disableTilt();
  else enableTilt();
});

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
addBackButton('#pause-dialog', () => {
  ui.resume(true);
  reset();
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
    mode: ui.mode,
    caught: cabinetTotal(runCounts),
    cabinet: cabinetTotal(cabinet)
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
  const seed = Math.random();
  items.push({
    kind,
    x,
    y: -r - 4,
    prevY: -r - 4,
    r,
    vy: diff.speed * (0.85 + Math.random() * 0.3) * (kind === 'rock' ? 1.05 : 1),
    vx: kind === 'rock' && ui.mode === 'pro' ? (Math.random() - 0.5) * 50 : 0,
    rot: Math.random() * Math.PI * 2,
    spin: (Math.random() - 0.5) * (kind === 'rock' ? 2.4 : 1.5),
    spec: kind === 'star' || kind === 'gem' ? pickSpecimen(kind, Math.random()) : null,
    art: kind === 'rock' ? rockArt(seed) : null,
    seed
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
    basket.x = approach(basket.x, pointerTarget, speed * 2.8 * dt);
    vx = Math.sign(basket.x - before);
  } else if (tilt.enabled && tilt.gamma !== null) {
    vx = tiltToVelocity(tilt.gamma);
    basket.x += vx * speed * 1.15 * dt;
  }
  basket.x = clampBasketX(basket.x, basket.w, VIEW.width);
  basket.tilt += (vx * 0.08 - basket.tilt) * Math.min(1, dt * 10);
}

function addLabel(x, y, title, value, { color = T.brassInk, life = 0.95, big = false } = {}) {
  labels.push({ x: Math.min(Math.max(x, 70), VIEW.width - 70), y, title, value, color, life, max: life, big });
  if (labels.length > 8) labels.shift();
}

function onCatch(it) {
  const res = applyCatch(run, it.kind);
  run = res.run;
  const pitch = comboPitch(run.combo);
  if (res.event === 'bonus') {
    audio.sfx.levelUp();
    fx.burst(it.x, basket.y, { count: 22, colors: [T.brass, T.brassInk, '#ffffff'], speed: 240 });
    addLabel(it.x, basket.y - 34, 'Loupe', `×${run.bonusMult} for ${BONUS_SECONDS} s`, { big: true });
    announce(`Loupe: times ${run.bonusMult} points for ${BONUS_SECONDS} seconds.`);
    return;
  }
  const id = it.spec || pickSpecimen(it.kind, 0.5);
  runCounts = addSpecimen(runCounts, id);
  cabinet = addSpecimen(cabinet, id);
  store.set('cabinet', JSON.stringify(cabinet));
  trayGems.push({ id, t: 0 });
  if (trayGems.length > TRAY_SLOTS) trayGems.shift();
  renderDrawer();
  pulseSlot(id);
  scorePulse = 1;
  if (it.kind === 'gem') audio.sfx.match(pitch);
  else audio.sfx.coin(pitch);
  const art = ART[id];
  const sparkle = art.shape === 'dome' ? [art.light, art.body, '#ffffff'] : [art.tones[3], art.tones[4], '#ffffff'];
  fx.burst(it.x, basket.y - 4, { count: it.kind === 'gem' ? 16 : 10, colors: sparkle, speed: 170, gravity: 240, size: 3.5, life: 0.55, angle: -Math.PI / 2, spread: Math.PI * 1.1 });
  addLabel(it.x, basket.y - 30, SPECIMENS[id].name, `+${res.points} pt`);
  if (res.event === 'level') {
    comboFlash = 1;
    audio.tone({ freq: 660 * pitch, to: 1320 * pitch, dur: 0.18, type: 'triangle', vol: 0.3, delay: 0.1 });
    announce(`Combo times ${comboMultiplier(run.combo)}.`);
  }
}

function onRockHit(it) {
  run = applyRockHit(run);
  invuln = settings.invuln;
  hitFlash = 1;
  if (variant === 'time') {
    stun = settings.stun;
    addLabel(basket.x, basket.y - 34, 'Rock', '−20 pt', { color: T.danger });
    announce('Rock! Minus 20 points.');
  } else {
    heartPop = run.lives;
    heartPopT = 1;
    announce(run.lives ? `Rock! ${run.lives} ${run.lives === 1 ? 'heart' : 'hearts'} left.` : 'Rock! No hearts left.');
  }
  audio.sfx.hit();
  buzz(70);
  fx.shake(9, 0.35);
  fx.burst(it.x, it.y, { count: 20, colors: ROCK_TONES.slice(1), speed: 240, shape: 'square' });
  if (run.over) finish();
}

function onMiss(it) {
  const had = run.combo;
  run = applyMiss(run, it.kind);
  if (ITEMS[it.kind].good && had >= 3) {
    audio.tone({ freq: 330, to: 180, dur: 0.18, type: 'triangle', vol: 0.25 });
    addLabel(it.x, H - 40, 'Combo lost', `${had} in a row`, { color: T.muted, life: 1.1 });
  }
}

function update(dt) {
  clock += dt;
  fx.update(dt);
  comboFlash = Math.max(0, comboFlash - dt * 1.5);
  hitFlash = Math.max(0, hitFlash - dt * 2.2);
  scorePulse = Math.max(0, scorePulse - dt * 4);
  heartPopT = Math.max(0, heartPopT - dt * 2.5);
  for (const g of trayGems) g.t = Math.min(1, g.t + dt * 5);
  for (let i = labels.length - 1; i >= 0; i--) {
    const l = labels[i];
    l.life -= dt;
    if (!fx.reducedMotion) l.y -= 38 * dt;
    if (l.life <= 0) labels.splice(i, 1);
  }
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
      if (s === 10) announce('10 seconds left.');
    }
    if (timer.done) finish();
  }
}

// ---------------------------------------------------------------- drawing: the case
function buildGround(W) {
  const c = document.createElement('canvas');
  const k = Math.min(2, window.devicePixelRatio || 1);
  c.width = Math.round(W * k);
  c.height = Math.round(H * k);
  const g = c.getContext('2d');
  g.scale(k, k);
  const rg = g.createRadialGradient(W / 2, H * 0.36, 10, W / 2, H * 0.45, Math.max(W, H) * 0.75);
  rg.addColorStop(0, T.case2);
  rg.addColorStop(1, T.case);
  g.fillStyle = rg;
  g.fillRect(0, 0, W, H);
  // The pile of the velvet (dark) or the weave of the linen lining (light).
  let s = 7;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  g.fillStyle = T.nap;
  if (T.dark) {
    for (let i = 0, n = Math.round((W * H) / 70); i < n; i++) g.fillRect(rnd() * W, rnd() * H, 1 + rnd(), 1 + rnd() * 1.5);
  } else {
    for (let y = 0; y < H; y += 3) g.fillRect(0, y, W, 1);
    for (let x = 0; x < W; x += 3) g.fillRect(x, 0, 1, H);
    // The glass front of the case catches the gallery light.
    const gl = g.createLinearGradient(0, 0, W * 0.5, H * 0.6);
    gl.addColorStop(0, T.glass);
    gl.addColorStop(0.55, 'rgba(255,255,255,0)');
    g.fillStyle = gl;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(W * 0.55, 0);
    g.lineTo(0, H * 0.7);
    g.closePath();
    g.fill();
  }
  // Depth: the lining falls into shadow at the edges of the case.
  for (const [x0, y0, x1, y1] of [[0, 0, 0, 26], [0, H, 0, H - 18], [0, 0, 22, 0], [W, 0, W - 22, 0]]) {
    const e = g.createLinearGradient(x0, y0, x1, y1);
    e.addColorStop(0, T.shadow);
    e.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = e;
    g.fillRect(0, 0, W, H);
  }
  return { canvas: c, W, dark: T.dark };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** The single travelling highlight on a stone: -1..1 across its face (still under reduced motion). */
const glintOf = (seed) => (fx.reducedMotion ? -0.35 : Math.sin(clock * 1.6 + seed * 6.283));

function drawSpecimen(ctx, id, x, y, r, rot = 0, glint = -0.35) {
  const art = ART[id];
  const a2 = ART2D[id];
  if (!art) return;
  const s = (r * 2.15) / 100;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(s, s);
  ctx.translate(-50, -50);
  if (art.shape === 'dome') {
    const g = ctx.createRadialGradient(37, 31, 2, 50, 50, 50);
    g.addColorStop(0, art.light);
    g.addColorStop(0.45, art.body);
    g.addColorStop(1, art.rim);
    ctx.fillStyle = g;
    ctx.fill(a2.outline);
    ctx.globalAlpha = 0.55;
    for (const [fx0, fy0, rx, ry, c] of art.flecks) {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.ellipse(fx0, fy0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 0.8;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(44 + glint * 12, 32 + Math.abs(glint) * 4, 10, 6, -0.4, 0, Math.PI * 2);
    ctx.fill();
  } else {
    for (const f of a2.facets) {
      ctx.fillStyle = art.tones[f.t];
      ctx.fill(f.p);
    }
    // One crisp four-point glint sliding across the table.
    const gx = 50 + glint * 17;
    const gy = 44 - Math.abs(glint) * 5;
    ctx.globalAlpha = 0.95;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(gx, gy - 15);
    ctx.lineTo(gx + 3, gy - 3);
    ctx.lineTo(gx + 15, gy);
    ctx.lineTo(gx + 3, gy + 3);
    ctx.lineTo(gx, gy + 15);
    ctx.lineTo(gx - 3, gy + 3);
    ctx.lineTo(gx - 15, gy);
    ctx.lineTo(gx - 3, gy - 3);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 0.6;
  ctx.strokeStyle = T.edge;
  ctx.lineWidth = 2.6;
  ctx.lineJoin = 'round';
  ctx.stroke(a2.outline);
  ctx.restore();
}

function drawRock(ctx, it) {
  const s = (it.r * 2.5) / 100;
  ctx.save();
  ctx.translate(it.x, it.y);
  ctx.rotate(it.rot);
  ctx.scale(s, s);
  ctx.translate(-50, -50);
  for (const f of it.art.faces) {
    ctx.fillStyle = ROCK_TONES[f.t];
    ctx.fill(f.p);
  }
  ctx.strokeStyle = T.edge;
  ctx.globalAlpha = T.dark ? 0.45 : 0.75;
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.stroke(it.art.outline);
  ctx.restore();
}

/** Where a rock will land: a danger-tinted shadow on the velvet that darkens as it falls. */
function drawRockShadow(ctx, it) {
  if (it.y > basket.y) return;
  const floor = basket.y + basket.h + 4;
  const k = Math.max(0, Math.min(1, it.y / floor));
  ctx.save();
  ctx.globalAlpha = 0.18 + 0.5 * k;
  ctx.fillStyle = T.danger;
  ctx.beginPath();
  ctx.ellipse(it.x, floor, it.r * (0.7 + 0.7 * k), 3 + 3 * k, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawLoupe(ctx, x, y, r, label) {
  const glow = fx.reducedMotion ? 0.6 : 0.5 + Math.sin(clock * 5) * 0.25;
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = T.brassDeep;
  ctx.lineWidth = r * 0.26;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(r * 0.62, r * 0.62);
  ctx.lineTo(r * 1.05, r * 1.05);
  ctx.stroke();
  ctx.shadowColor = T.brass;
  ctx.shadowBlur = 14 * glow;
  ctx.fillStyle = T.loupeGlass;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = T.brass;
  ctx.lineWidth = r * 0.22;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = r * 0.1;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.55, Math.PI * 1.1, Math.PI * 1.45);
  ctx.stroke();
  ctx.fillStyle = T.loupeInk;
  ctx.font = `400 ${Math.round(r * 0.8)}px ${FONT_LABEL}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 0, 1);
  ctx.restore();
}

function drawItem(ctx, it) {
  if (it.kind === 'rock') drawRock(ctx, it);
  else if (it.kind === 'x2' || it.kind === 'x3') drawLoupe(ctx, it.x, it.y, it.r * 1.2, it.kind === 'x2' ? '×2' : '×3');
  else drawSpecimen(ctx, it.spec, it.x, it.y, it.r * ART_SCALE, Math.sin(it.rot) * 0.22, glintOf(it.seed));
}

/** The jeweller's tray: a velvet-lined top seen from above, a wooden front with a brass edge. */
function drawTray(ctx) {
  const { x, y, w, h } = basket;
  const blink = invuln > 0 && !fx.reducedMotion && Math.floor(clock * 14) % 2 === 0;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(basket.tilt);
  ctx.globalAlpha = blink ? 0.4 : invuln > 0 ? 0.75 : 1;
  // Shadow on the velvet.
  ctx.fillStyle = T.shadow;
  ctx.beginPath();
  ctx.ellipse(0, h + 5, w * 0.56, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Wooden front.
  if (run.bonusMult > 1) {
    ctx.shadowColor = T.brass;
    ctx.shadowBlur = fx.reducedMotion ? 14 : 14 + Math.sin(clock * 6) * 5;
  }
  const front = ctx.createLinearGradient(0, 6, 0, h);
  front.addColorStop(0, stun > 0 ? T.muted : T.trayRim);
  front.addColorStop(1, T.trayRim2);
  ctx.fillStyle = front;
  roundRect(ctx, -w / 2, 4, w, h - 4, 4);
  ctx.fill();
  ctx.shadowBlur = 0;
  // Velvet lining, seen from above.
  const lining = ctx.createLinearGradient(0, -8, 0, 6);
  lining.addColorStop(0, T.trayVelvet2);
  lining.addColorStop(1, T.trayVelvet);
  ctx.fillStyle = lining;
  ctx.beginPath();
  ctx.moveTo(-w / 2 + 2, 5);
  ctx.lineTo(w / 2 - 2, 5);
  ctx.lineTo(w / 2 - 9, -8);
  ctx.lineTo(-w / 2 + 9, -8);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = T.trayVelvet2;
  ctx.lineWidth = 1.5;
  for (let i = 1; i < TRAY_SLOTS; i++) {
    const sx = -w / 2 + (i * w) / TRAY_SLOTS;
    ctx.beginPath();
    ctx.moveTo(sx * 0.86, -7);
    ctx.lineTo(sx, 4);
    ctx.stroke();
  }
  ctx.strokeStyle = T.brassDeep;
  ctx.beginPath();
  ctx.moveTo(-w / 2 + 9, -8);
  ctx.lineTo(w / 2 - 9, -8);
  ctx.stroke();
  // The last few catches rest in the slots.
  trayGems.forEach((g, i) => {
    const sx = -w / 2 + ((i + 0.5) * w) / TRAY_SLOTS;
    const drop = fx.reducedMotion ? 0 : (1 - g.t) * (1 - g.t) * 16;
    drawSpecimen(ctx, g.id, sx * 0.94, -3 - drop, 8, 0, -0.3);
  });
  // Brass edge and name plate.
  ctx.fillStyle = T.brass;
  ctx.fillRect(-w / 2, 4, w, 2.5);
  roundRect(ctx, -12, 14, 24, 9, 2);
  ctx.fill();
  ctx.fillStyle = T.brassDeep;
  ctx.fillRect(-8, 18, 16, 1.2);
  ctx.restore();
}

function drawHeart(ctx, x, y, s, filled, pop = 0) {
  ctx.save();
  ctx.translate(x, y);
  const k = (s / 20) * (1 + pop * 0.5);
  ctx.scale(k, k);
  ctx.beginPath();
  ctx.moveTo(0, 7);
  ctx.bezierCurveTo(-11, -1, -9, -12, 0, -5.5);
  ctx.bezierCurveTo(9, -12, 11, -1, 0, 7);
  ctx.closePath();
  if (filled) {
    ctx.fillStyle = T.danger;
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.ellipse(-4, -4, 2.6, 1.6, -0.6, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.globalAlpha = 0.85 - pop * 0.3;
    ctx.strokeStyle = pop > 0 ? T.danger : T.muted;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  ctx.restore();
}

function text(ctx, str, x, y, { font = FONT_UI, size = 16, weight = 500, color = T.ink, align = 'left', base = 'top', spacing = 0 } = {}) {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = base;
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${spacing}px`;
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
}

/** A small museum label: name in capitals over the value, on a mount with a brass hairline. */
function drawPlate(ctx, x, y, title, value, { color = T.brassInk, alpha = 1, big = false } = {}) {
  const tSize = big ? 14 : 11;
  const vSize = big ? 26 : 17;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `400 ${tSize}px ${FONT_LABEL}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = '1.6px';
  const tw = ctx.measureText(title.toUpperCase()).width;
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  ctx.font = `700 ${vSize}px ${FONT_UI}`;
  const vw = ctx.measureText(value).width;
  const w = Math.max(tw, vw) + (big ? 30 : 20);
  const h = tSize + vSize + (big ? 22 : 14);
  ctx.fillStyle = T.plate;
  roundRect(ctx, x - w / 2, y - h / 2, w, h, 3);
  ctx.fill();
  ctx.strokeStyle = T.brassDeep;
  ctx.lineWidth = 1;
  ctx.stroke();
  text(ctx, title.toUpperCase(), x, y - h / 2 + (big ? 9 : 6), { font: FONT_LABEL, size: tSize, weight: 400, color: T.muted, align: 'center', spacing: 1.6 });
  text(ctx, value, x, y + h / 2 - (big ? 9 : 6), { size: vSize, weight: 700, color, align: 'center', base: 'bottom' });
  ctx.restore();
}

function drawHud(ctx, W) {
  const pulse = fx.reducedMotion ? 0 : scorePulse * 3;
  text(ctx, fmt(run.score), 18, 14, { font: FONT_LABEL, size: 34 + pulse, weight: 400, color: T.ink });
  const mult = comboMultiplier(run.combo);
  if (run.combo >= 2) {
    const c = `Combo ${run.combo}${mult > 1 ? `  ·  ×${mult}` : ''}`;
    text(ctx, c, 19, 56, { size: 16 + comboFlash * 4, weight: 700, color: mult > 1 ? T.brassInk : T.muted });
  }
  if (variant === 'time') {
    const low = timer.left <= 10;
    text(ctx, formatClock(timer.left), W - 18, 14, { font: FONT_LABEL, size: 34, weight: 400, color: low ? T.danger : T.ink, align: 'right' });
  } else {
    const max = settings.lives;
    for (let i = 0; i < max; i++) drawHeart(ctx, W - 28 - i * 28, 32, 24, i < run.lives, i === heartPop ? heartPopT : 0);
  }
  if (run.bonusMult > 1) {
    const bw = 116;
    const bx = W - 18 - bw;
    const by = 60;
    drawLoupe(ctx, bx - 14, by + 9, 11, '');
    text(ctx, `×${run.bonusMult} loupe`, W - 18, by, { size: 15, weight: 700, color: T.brassInk, align: 'right' });
    ctx.fillStyle = T.plate;
    roundRect(ctx, bx, by + 22, bw, 6, 3);
    ctx.fill();
    ctx.fillStyle = T.brass;
    roundRect(ctx, bx, by + 22, Math.max(6, bw * (run.bonusLeft / BONUS_SECONDS)), 6, 3);
    ctx.fill();
  }
}

function render(ctx, view) {
  VIEW = view;
  const W = view.width;
  if (!ground || ground.W !== W || ground.dark !== T.dark) ground = buildGround(W);
  ctx.drawImage(ground.canvas, 0, 0, W, H);

  const o = fx.shakeOffset();
  ctx.save();
  ctx.translate(o.x, o.y);
  if (state !== 'ready') {
    for (const it of items) if (it.kind === 'rock') drawRockShadow(ctx, it);
    drawTray(ctx);
    for (const it of items) drawItem(ctx, it);
  }
  fx.draw(ctx);
  for (const l of labels) {
    const a = Math.min(1, l.life / (l.max * 0.35));
    drawPlate(ctx, l.x, l.y, l.title, l.value, { color: l.color, alpha: a, big: l.big });
  }
  if (comboFlash > 0) {
    drawPlate(ctx, W / 2, H * 0.4, 'Combo', `×${comboMultiplier(run.combo)}`, { big: true, alpha: Math.min(1, comboFlash * 2) });
  }
  ctx.restore();

  if (state !== 'ready') drawHud(ctx, W);
  if (state === 'playing' && elapsed < 2.2) {
    const a = Math.min(1, (2.2 - elapsed) * 1.5);
    drawPlate(ctx, W / 2, H * 0.34, VARIANT_LABEL[variant], variant === 'time' ? 'Catch all you can in 60 s' : 'Drag, tilt or use ← →', { big: true, alpha: a, color: T.ink });
  }
  if (hitFlash > 0) {
    const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.25, W / 2, H / 2, H * 0.8);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, T.danger);
    ctx.save();
    ctx.globalAlpha = hitFlash * 0.55;
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
}

syncChrome();
engine.start();
// Redraw once the faces have loaded, so the first frames never keep a fallback font.
document.fonts?.ready.then(() => engine.resize());
