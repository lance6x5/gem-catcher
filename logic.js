// Gemfall: pure game rules (no DOM, no canvas), unit-tested in tests/logic.test.mjs.
// game.js owns rendering, input and the kit wiring; everything that decides "did it count?" lives here.

export const VARIANTS = ['endless', 'time'];
export const TIME_ATTACK_SECONDS = 60;
export const BONUS_SECONDS = 8; // how long a caught multiplier lasts
export const COMBO_STEP = 5; // every 5 catches in a row raises the combo multiplier
export const COMBO_MAX_MULT = 5;

/** Item kinds that can fall. `points` is the base value before multipliers. */
export const ITEMS = {
  star: { points: 10, r: 15, good: true },
  gem: { points: 25, r: 16, good: true },
  x2: { points: 0, r: 17, good: true, bonus: 2 },
  x3: { points: 0, r: 17, good: true, bonus: 3 },
  rock: { points: 0, r: 22, good: false }
};

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

/** Score storage variant for the kit: Endless uses the plain best:<mode>, Time Attack best:time:<mode>. */
export function scoreVariant(variant) {
  return variant === 'time' ? 'time' : undefined;
}

// ---------------------------------------------------------------- difficulty

/** Per-mode basket + life settings. */
export function modeSettings(mode) {
  return mode === 'pro'
    ? { basketW: 92, basketSpeed: 640, lives: 3, invuln: 0.8, stun: 1.2 }
    : { basketW: 128, basketSpeed: 560, lives: 5, invuln: 1.6, stun: 0.7 };
}

/**
 * Spawn settings at `elapsed` seconds into a run. Endless ramps slowly forever (capped);
 * Time Attack ramps over its 60 seconds. Pure, so the curve is testable.
 * @returns {{ spawnEvery: number, speed: number, rockChance: number, gemChance: number, bonusChance: number }}
 */
export function difficultyAt(mode, variant, elapsed) {
  const pro = mode === 'pro';
  const t = Math.max(0, elapsed);
  const ramp = variant === 'time' ? clamp(t / TIME_ATTACK_SECONDS, 0, 1) : clamp(t / 150, 0, 1);
  const base = pro
    ? { every: 0.62, minEvery: 0.34, speed: 210, maxSpeed: 430, rock: 0.26, maxRock: 0.4 }
    : { every: 0.85, minEvery: 0.52, speed: 140, maxSpeed: 270, rock: 0.14, maxRock: 0.26 };
  return {
    spawnEvery: base.every + (base.minEvery - base.every) * ramp,
    speed: base.speed + (base.maxSpeed - base.speed) * ramp,
    rockChance: base.rock + (base.maxRock - base.rock) * ramp,
    gemChance: pro ? 0.24 : 0.28,
    bonusChance: variant === 'time' ? 0.06 : 0.045
  };
}

/** Pick the kind of the next falling item from one random number in [0, 1). */
export function pickKind(r, diff) {
  let x = r;
  if (x < diff.rockChance) return 'rock';
  x -= diff.rockChance;
  if (x < diff.bonusChance) return x < diff.bonusChance * 0.7 ? 'x2' : 'x3';
  x -= diff.bonusChance;
  if (x < diff.gemChance) return 'gem';
  return 'star';
}

// ---------------------------------------------------------------- collision

/** Circle vs axis-aligned rectangle overlap. */
export function circleRectOverlap(cx, cy, r, rx, ry, rw, rh) {
  const nx = clamp(cx, rx, rx + rw);
  const ny = clamp(cy, ry, ry + rh);
  const dx = cx - nx;
  const dy = cy - ny;
  return dx * dx + dy * dy <= r * r;
}

/**
 * The basket is described by its centre x, the y of its rim (top edge), width and depth.
 * A good item is CAUGHT when its centre is over the opening (inside the rim, with a small
 * friendly margin) and it has dropped to the rim, but not yet past the bottom of the basket.
 * `prevY` (last frame's centre) makes fast items count even if they skip past the rim in one step.
 */
export function isCaught(item, basket, prevY = item.y) {
  const half = basket.w / 2;
  const margin = Math.min(item.r * 0.6, 10);
  const overOpening = item.x >= basket.x - half - margin && item.x <= basket.x + half + margin;
  if (!overOpening) return false;
  const bottom = item.y + item.r;
  const prevBottom = prevY + item.r;
  const rim = basket.y;
  const floor = basket.y + basket.h;
  // Crossed (or reached) the rim this step, and the centre is not already under the floor.
  return bottom >= rim && prevBottom <= floor && item.y - item.r <= floor;
}

/** A rock HITS the basket when its (slightly shrunk, to feel fair) circle overlaps the basket body. */
export function isRockHit(rock, basket, forgiveness = 0.75) {
  return circleRectOverlap(rock.x, rock.y, rock.r * forgiveness, basket.x - basket.w / 2, basket.y, basket.w, basket.h);
}

/** Has an item fallen out of the play area (missed)? */
export function isMissed(item, viewHeight) {
  return item.y - item.r > viewHeight;
}

// ---------------------------------------------------------------- scoring + combos

/** Combo multiplier: x1 for 0-4 in a row, x2 from 5, x3 from 10 ... up to x5. */
export function comboMultiplier(combo) {
  return clamp(1 + Math.floor(Math.max(0, combo) / COMBO_STEP), 1, COMBO_MAX_MULT);
}

/** Sound pitch for the n-th catch in a row: one semitone higher per catch, capped at an octave+. */
export function comboPitch(combo) {
  return Math.pow(2, clamp(combo - 1, 0, 15) / 12);
}

/** Points for one catch. combo = streak length INCLUDING this catch. */
export function catchPoints(kind, combo, bonusMult = 1) {
  const base = ITEMS[kind]?.points ?? 0;
  return base * comboMultiplier(combo) * Math.max(1, bonusMult);
}

/** Fresh scoring state for a run. */
export function newRun(mode, variant) {
  const s = modeSettings(mode);
  return {
    mode,
    variant: variant === 'time' ? 'time' : 'endless',
    score: 0,
    combo: 0,
    bestCombo: 0,
    caught: 0,
    gems: 0,
    lives: variant === 'time' ? Infinity : s.lives,
    bonusMult: 1,
    bonusLeft: 0,
    rocksHit: 0,
    over: false
  };
}

/**
 * Apply a catch. Returns { run, points, event } where event is 'catch' | 'bonus' | 'level'
 * ('level' when the combo multiplier just went up). Never mutates the input.
 */
export function applyCatch(run, kind) {
  const r = { ...run };
  const def = ITEMS[kind];
  if (!def || !def.good) return { run: r, points: 0, event: 'none' };
  r.combo += 1;
  r.bestCombo = Math.max(r.bestCombo, r.combo);
  r.caught += 1;
  if (def.bonus) {
    r.bonusMult = Math.max(r.bonusLeft > 0 ? r.bonusMult : 1, def.bonus);
    r.bonusLeft = BONUS_SECONDS;
    return { run: r, points: 0, event: 'bonus' };
  }
  if (kind === 'gem') r.gems += 1;
  const points = catchPoints(kind, r.combo, r.bonusMult);
  r.score += points;
  const leveled = comboMultiplier(r.combo) > comboMultiplier(r.combo - 1);
  return { run: r, points, event: leveled ? 'level' : 'catch' };
}

/** A good item fell past the basket: the combo breaks (no other penalty). */
export function applyMiss(run, kind) {
  if (!ITEMS[kind]?.good) return { ...run };
  return { ...run, combo: 0 };
}

/**
 * A rock hit the basket. Endless: lose a life (game over at 0). Time Attack: lose the combo,
 * the active multiplier and a small score penalty (never below 0); the run continues.
 */
export function applyRockHit(run) {
  const r = { ...run, combo: 0, rocksHit: run.rocksHit + 1, bonusMult: 1, bonusLeft: 0 };
  if (r.variant === 'time') {
    r.score = Math.max(0, r.score - 20);
  } else {
    r.lives = Math.max(0, r.lives - 1);
    if (r.lives === 0) r.over = true;
  }
  return r;
}

/** Count down the bonus multiplier. */
export function tickBonus(run, dt) {
  if (run.bonusLeft <= 0) return run;
  const left = Math.max(0, run.bonusLeft - dt);
  return { ...run, bonusLeft: left, bonusMult: left > 0 ? run.bonusMult : 1 };
}

// ---------------------------------------------------------------- Time Attack timer

/** A countdown timer (seconds). */
export function createTimer(duration = TIME_ATTACK_SECONDS) {
  return { duration, left: duration, done: false };
}

/** Advance the timer by dt seconds. Returns a new timer; `done` turns true exactly when it reaches 0. */
export function tickTimer(timer, dt) {
  if (timer.done) return timer;
  const left = Math.max(0, timer.left - Math.max(0, dt));
  return { ...timer, left, done: left <= 0 };
}

/** Whole seconds to show on the clock (rounds up so "1" shows until the very end). */
export function displaySeconds(timer) {
  return Math.ceil(timer.left - 1e-9);
}

/** "0:59" style label. */
export function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds - 1e-9));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// ---------------------------------------------------------------- movement

/** Keep the basket inside the play area. */
export function clampBasketX(x, basketW, viewW) {
  return clamp(x, basketW / 2, viewW - basketW / 2);
}

/** Move `x` toward `target` by at most maxStep. */
export function approach(x, target, maxStep) {
  const d = target - x;
  return Math.abs(d) <= maxStep ? target : x + Math.sign(d) * maxStep;
}

/**
 * Device tilt (left/right, DeviceOrientationEvent gamma in degrees, -90..90) to a velocity factor in
 * -1..1, with a small dead zone so a resting device holds still, full speed at `full` degrees.
 */
export function tiltToVelocity(gamma, deadzone = 3, full = 25) {
  if (!Number.isFinite(gamma)) return 0;
  const a = Math.abs(gamma);
  if (a <= deadzone) return 0;
  return Math.sign(gamma) * clamp((a - deadzone) / (full - deadzone), 0, 1);
}

// ---------------------------------------------------------------- specimens + collection

/**
 * What a caught item turns out to be. Cabochons are the 10-point 'star' items, faceted stones
 * the 25-point 'gem' items; `weight` sets how often each one turns up within its kind
 * (a diamond is the rare find). Purely cosmetic: points come from ITEMS.
 */
export const SPECIMENS = {
  amber: { kind: 'star', name: 'Amber', cut: 'Cabochon', weight: 1 },
  opal: { kind: 'star', name: 'Opal', cut: 'Cabochon', weight: 1 },
  emerald: { kind: 'gem', name: 'Emerald', cut: 'Step cut', weight: 3 },
  ruby: { kind: 'gem', name: 'Ruby', cut: 'Oval brilliant', weight: 3 },
  sapphire: { kind: 'gem', name: 'Sapphire', cut: 'Round brilliant', weight: 3 },
  diamond: { kind: 'gem', name: 'Diamond', cut: 'Round brilliant', weight: 1 }
};
export const SPECIMEN_IDS = Object.keys(SPECIMENS);

/** Pick the specimen for a falling 'star' or 'gem' from one random number in [0, 1). */
export function pickSpecimen(kind, r) {
  const ids = SPECIMEN_IDS.filter((id) => SPECIMENS[id].kind === kind);
  if (!ids.length) return null;
  const total = ids.reduce((s, id) => s + SPECIMENS[id].weight, 0);
  let x = clamp(r, 0, 0.999999) * total;
  for (const id of ids) {
    x -= SPECIMENS[id].weight;
    if (x < 0) return id;
  }
  return ids[ids.length - 1];
}

/** A collection with every specimen at 0. */
export function emptyCabinet() {
  return Object.fromEntries(SPECIMEN_IDS.map((id) => [id, 0]));
}

/** Read a saved collection (JSON text). Anything unreadable or unknown counts as 0, never throws. */
export function parseCabinet(raw) {
  const cab = emptyCabinet();
  let data = null;
  try {
    data = typeof raw === 'string' ? JSON.parse(raw) : raw;
  } catch {
    return cab;
  }
  if (!data || typeof data !== 'object') return cab;
  for (const id of SPECIMEN_IDS) {
    const n = Number(data[id]);
    if (Number.isFinite(n) && n > 0) cab[id] = Math.min(Math.floor(n), 1e9);
  }
  return cab;
}

/** Add `n` of one specimen. Returns a new collection; unknown ids are ignored. */
export function addSpecimen(cab, id, n = 1) {
  const next = { ...emptyCabinet(), ...cab };
  if (SPECIMENS[id]) next[id] = Math.min((next[id] || 0) + n, 1e9);
  return next;
}

/** How many specimens a collection holds in total. */
export function cabinetTotal(cab) {
  return SPECIMEN_IDS.reduce((s, id) => s + (cab?.[id] || 0), 0);
}

/** Seeded PRNG (mulberry32) so tests and replays are deterministic. */
export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
