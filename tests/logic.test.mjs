// Gemfall logic tests (plain Node: node --test).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ITEMS, TIME_ATTACK_SECONDS, BONUS_SECONDS, scoreVariant, modeSettings, difficultyAt, pickKind,
  circleRectOverlap, isCaught, isRockHit, isMissed,
  comboMultiplier, comboPitch, catchPoints, newRun, applyCatch, applyMiss, applyRockHit, tickBonus,
  createTimer, tickTimer, displaySeconds, formatClock,
  clampBasketX, approach, tiltToVelocity, rng
} from '../logic.js';

const basket = { x: 200, y: 560, w: 120, h: 34 };
const item = (x, y, kind = 'star') => ({ x, y, r: ITEMS[kind].r, kind });

// ---------------------------------------------------------------- catch + collision

test('circleRectOverlap: inside, touching edge, corner and outside', () => {
  assert.ok(circleRectOverlap(50, 50, 5, 0, 0, 100, 100), 'centre inside');
  assert.ok(circleRectOverlap(105, 50, 5, 0, 0, 100, 100), 'touching right edge');
  assert.ok(circleRectOverlap(103, 103, 5, 0, 0, 100, 100), 'near corner');
  assert.ok(!circleRectOverlap(105, 105, 5, 0, 0, 100, 100), 'diagonal corner gap');
  assert.ok(!circleRectOverlap(50, -10, 5, 0, 0, 100, 100), 'above');
});

test('isCaught: an item over the opening that reaches the rim is caught', () => {
  const r = ITEMS.star.r;
  assert.ok(isCaught(item(200, basket.y - r + 1), basket), 'just touching the rim, centred');
  assert.ok(isCaught(item(200 - 60 + 2, basket.y - r + 2), basket), 'near the left edge of the opening');
  assert.ok(!isCaught(item(200, basket.y - r - 5), basket), 'still above the rim');
  assert.ok(!isCaught(item(200 + 60 + 20, basket.y), basket), 'beside the basket');
  assert.ok(!isCaught(item(200, basket.y + basket.h + r + 4), basket), 'already fell under the basket');
});

test('isCaught: fast items that skip past the rim in one step still count', () => {
  const r = ITEMS.gem.r;
  const prevY = basket.y - r - 6; // above the rim last frame
  const y = basket.y + basket.h - 2; // centre inside the basket this frame
  assert.ok(isCaught(item(210, y, 'gem'), basket, prevY));
  assert.ok(!isCaught(item(210, basket.y + basket.h + r * 3, 'gem'), basket, basket.y + basket.h + r * 2), 'already below last frame too');
});

test('isRockHit uses a forgiving radius, isMissed detects items off the bottom', () => {
  const r = ITEMS.rock.r;
  assert.ok(isRockHit(item(200, basket.y + 5, 'rock'), basket), 'right on top');
  // Edge graze: full circle would overlap, shrunk circle does not.
  const graze = item(basket.x + basket.w / 2 + r * 0.9, basket.y + 10, 'rock');
  assert.ok(circleRectOverlap(graze.x, graze.y, r, basket.x - basket.w / 2, basket.y, basket.w, basket.h));
  assert.ok(!isRockHit(graze, basket), 'a graze is forgiven');
  assert.ok(isRockHit(graze, basket, 1), 'not forgiven at forgiveness 1');
  assert.ok(!isMissed(item(100, 600), 640));
  assert.ok(isMissed(item(100, 640 + 16), 640));
});

// ---------------------------------------------------------------- combos + scoring

test('comboMultiplier steps every 5 catches, capped at x5', () => {
  assert.deepEqual([0, 1, 4, 5, 9, 10, 14, 15, 20, 99].map(comboMultiplier), [1, 1, 1, 2, 2, 3, 3, 4, 5, 5]);
});

test('comboPitch rises one semitone per catch and caps', () => {
  assert.equal(comboPitch(1), 1);
  assert.ok(Math.abs(comboPitch(13) - 2) < 1e-9, 'an octave after 12 more catches');
  for (let c = 1; c < 16; c++) assert.ok(comboPitch(c + 1) > comboPitch(c), `rises at ${c}`);
  assert.equal(comboPitch(40), comboPitch(16), 'capped');
});

test('catchPoints = base x combo multiplier x bonus multiplier', () => {
  assert.equal(catchPoints('star', 1), 10);
  assert.equal(catchPoints('gem', 1), 25);
  assert.equal(catchPoints('star', 5), 20, 'combo 5 doubles');
  assert.equal(catchPoints('gem', 10, 3), 25 * 3 * 3);
  assert.equal(catchPoints('rock', 3), 0);
});

test('applyCatch builds a streak, levels up the combo and never mutates', () => {
  let run = newRun('kid', 'endless');
  const frozen = Object.freeze({ ...run });
  const first = applyCatch(frozen, 'star');
  assert.equal(frozen.combo, 0, 'input unchanged');
  assert.equal(first.points, 10);
  run = first.run;
  const events = [];
  for (let i = 0; i < 4; i++) {
    const r = applyCatch(run, 'star');
    events.push(r.event);
    run = r.run;
  }
  assert.deepEqual(events, ['catch', 'catch', 'catch', 'level'], 'the 5th in a row levels up');
  assert.equal(run.combo, 5);
  assert.equal(run.score, 10 * 4 + 20);
  assert.equal(run.bestCombo, 5);
  run = applyCatch(run, 'gem').run;
  assert.equal(run.gems, 1);
  assert.equal(run.score, 60 + 50);
});

test('misses break the combo; rocks are not "missed"', () => {
  let run = newRun('pro', 'endless');
  for (let i = 0; i < 7; i++) run = applyCatch(run, 'star').run;
  assert.equal(applyMiss(run, 'star').combo, 0);
  assert.equal(applyMiss(run, 'rock').combo, 7, 'letting a rock fall is good');
  assert.equal(applyMiss(run, 'star').bestCombo, 7, 'best combo kept');
});

test('bonus multipliers apply to points, refresh, keep the higher value, and expire', () => {
  let run = newRun('kid', 'time');
  const b = applyCatch(run, 'x2');
  assert.equal(b.event, 'bonus');
  assert.equal(b.points, 0);
  run = b.run;
  assert.equal(run.bonusMult, 2);
  assert.equal(run.bonusLeft, BONUS_SECONDS);
  const s = applyCatch(run, 'star');
  assert.equal(s.points, 10 * 1 * 2, 'combo is 2 (bonus counted), still x1 combo, x2 bonus');
  run = applyCatch(s.run, 'x3').run;
  assert.equal(run.bonusMult, 3);
  run = applyCatch(run, 'x2').run;
  assert.equal(run.bonusMult, 3, 'a smaller bonus does not downgrade an active bigger one');
  run = tickBonus(run, BONUS_SECONDS - 0.5);
  assert.equal(run.bonusMult, 3);
  run = tickBonus(run, 1);
  assert.equal(run.bonusMult, 1);
  assert.equal(run.bonusLeft, 0);
  assert.equal(applyCatch(run, 'x2').run.bonusMult, 2, 'after expiry a new bonus starts fresh');
});

test('rock hits: Endless loses lives until game over; Time Attack loses combo + bonus + 20 points', () => {
  let run = newRun('kid', 'endless');
  assert.equal(run.lives, modeSettings('kid').lives);
  for (let i = 0; i < 6; i++) run = applyCatch(run, 'star').run;
  run = applyCatch(run, 'x2').run;
  run = applyRockHit(run);
  assert.equal(run.combo, 0);
  assert.equal(run.bonusMult, 1);
  assert.equal(run.lives, modeSettings('kid').lives - 1);
  while (!run.over) run = applyRockHit(run);
  assert.equal(run.lives, 0);
  assert.equal(newRun('pro', 'endless').lives, 3);

  let ta = newRun('pro', 'time');
  assert.equal(ta.lives, Infinity);
  ta = applyCatch(ta, 'gem').run;
  ta = applyRockHit(ta);
  assert.equal(ta.score, 5);
  ta = applyRockHit(ta);
  assert.equal(ta.score, 0, 'never below zero');
  assert.equal(ta.over, false, 'Time Attack only ends on the clock');
});

// ---------------------------------------------------------------- Time Attack timer

test('Time Attack timer counts down 60 seconds at a fixed 60 Hz step', () => {
  let t = createTimer();
  assert.equal(t.left, TIME_ATTACK_SECONDS);
  assert.equal(displaySeconds(t), 60);
  let steps = 0;
  while (!t.done) {
    t = tickTimer(t, 1 / 60);
    steps++;
    assert.ok(steps < 60 * 61, 'terminates');
  }
  assert.ok(Math.abs(steps - 3600) <= 1, `about 3600 steps (${steps})`);
  assert.equal(t.left, 0);
  assert.equal(tickTimer(t, 5), t, 'stays done');
});

test('timer display rounds up and formats as m:ss; negative dt is ignored', () => {
  let t = createTimer(60);
  t = tickTimer(t, 0.2);
  assert.equal(displaySeconds(t), 60);
  t = tickTimer(t, 0.8);
  assert.equal(displaySeconds(t), 59);
  assert.equal(tickTimer(t, -3).left, t.left);
  assert.equal(formatClock(60), '1:00');
  assert.equal(formatClock(59.01), '1:00');
  assert.equal(formatClock(9), '0:09');
  assert.equal(formatClock(0.4), '0:01');
  assert.equal(formatClock(-2), '0:00');
  const big = tickTimer(createTimer(10), 99);
  assert.ok(big.done && big.left === 0);
});

test('scores are stored per variant (Endless best:<mode>, Time Attack best:time:<mode>)', () => {
  assert.equal(scoreVariant('endless'), undefined);
  assert.equal(scoreVariant('time'), 'time');
});

// ---------------------------------------------------------------- difficulty, spawning, movement

test('difficulty ramps up over time, Pro is harder than Kid, and it is capped', () => {
  for (const variant of ['endless', 'time']) {
    const k0 = difficultyAt('kid', variant, 0);
    const k1 = difficultyAt('kid', variant, 59);
    const p0 = difficultyAt('pro', variant, 0);
    assert.ok(k1.speed > k0.speed && k1.spawnEvery < k0.spawnEvery && k1.rockChance >= k0.rockChance, `${variant} ramps`);
    assert.ok(p0.speed > k0.speed && p0.spawnEvery < k0.spawnEvery && p0.rockChance > k0.rockChance, `${variant} pro harder`);
    assert.deepEqual(difficultyAt('pro', variant, 1e6), difficultyAt('pro', variant, 1e7), 'capped');
  }
  assert.ok(difficultyAt('kid', 'time', 30).speed > difficultyAt('kid', 'endless', 30).speed, 'Time Attack ramps faster');
});

test('pickKind follows the configured chances', () => {
  const diff = difficultyAt('kid', 'endless', 0);
  const r = rng(99);
  const counts = { star: 0, gem: 0, rock: 0, x2: 0, x3: 0 };
  const N = 20000;
  for (let i = 0; i < N; i++) counts[pickKind(r(), diff)]++;
  assert.ok(Math.abs(counts.rock / N - diff.rockChance) < 0.02, 'rocks');
  assert.ok(Math.abs(counts.gem / N - diff.gemChance) < 0.02, 'gems');
  assert.ok(Math.abs((counts.x2 + counts.x3) / N - diff.bonusChance) < 0.01, 'bonuses');
  assert.ok(counts.x2 > counts.x3, 'x2 is more common than x3');
  assert.equal(pickKind(0, diff), 'rock');
  assert.equal(pickKind(0.9999, diff), 'star');
});

test('basket movement helpers', () => {
  assert.equal(clampBasketX(-50, 120, 400), 60);
  assert.equal(clampBasketX(999, 120, 400), 340);
  assert.equal(clampBasketX(200, 120, 400), 200);
  assert.equal(approach(0, 100, 30), 30);
  assert.equal(approach(90, 100, 30), 100);
  assert.equal(approach(100, 0, 30), 70);
});

test('tiltToVelocity has a dead zone, is symmetric and saturates', () => {
  assert.equal(tiltToVelocity(0), 0);
  assert.equal(tiltToVelocity(2.5), 0);
  assert.equal(tiltToVelocity(NaN), 0);
  assert.equal(tiltToVelocity(null), 0);
  assert.equal(tiltToVelocity(25), 1);
  assert.equal(tiltToVelocity(-80), -1);
  assert.ok(tiltToVelocity(10) > 0 && tiltToVelocity(10) < 1);
  assert.equal(tiltToVelocity(-10), -tiltToVelocity(10));
});

// ---------------------------------------------------------------- specimens + collection drawer

test('pickSpecimen: cabochons for stars, cut gems for gems, diamonds are the rare find', async () => {
  const { SPECIMENS, pickSpecimen } = await import('../logic.js');
  const counts = {};
  for (let i = 0; i < 1000; i++) {
    const id = pickSpecimen('gem', i / 1000);
    assert.equal(SPECIMENS[id].kind, 'gem');
    counts[id] = (counts[id] || 0) + 1;
  }
  assert.deepEqual(Object.keys(counts).sort(), ['diamond', 'emerald', 'ruby', 'sapphire']);
  assert.ok(counts.diamond < counts.emerald / 2, 'diamonds are rarer');
  for (const r of [0, 0.49, 0.5, 0.99, 1]) assert.equal(SPECIMENS[pickSpecimen('star', r)].kind, 'star');
  assert.equal(pickSpecimen('rock', 0.5), null, 'rocks are not specimens');
});

test('cabinet: saved collections load safely, add up and never mutate', async () => {
  const { SPECIMEN_IDS, emptyCabinet, parseCabinet, addSpecimen, cabinetTotal } = await import('../logic.js');
  assert.deepEqual(Object.keys(emptyCabinet()), SPECIMEN_IDS);
  assert.deepEqual(parseCabinet('not json'), emptyCabinet(), 'garbage loads as empty');
  assert.deepEqual(parseCabinet(null), emptyCabinet());
  const loaded = parseCabinet(JSON.stringify({ ruby: 3, opal: '2', emerald: -4, diamond: 1.7, unicorn: 9 }));
  assert.equal(loaded.ruby, 3);
  assert.equal(loaded.opal, 2);
  assert.equal(loaded.emerald, 0, 'negative counts are dropped');
  assert.equal(loaded.diamond, 1, 'fractions are floored');
  assert.equal('unicorn' in loaded, false, 'unknown specimens are ignored');
  const next = addSpecimen(loaded, 'ruby');
  assert.equal(next.ruby, 4);
  assert.equal(loaded.ruby, 3, 'input untouched');
  assert.equal(addSpecimen(loaded, 'unicorn').ruby, 3);
  assert.equal(cabinetTotal(next), 4 + 2 + 1);
  assert.equal(cabinetTotal(JSON.parse(JSON.stringify(next))), 7, 'round-trips through JSON');
});

test('specimen artwork: every specimen and the rocks have drawable SVG paths', async () => {
  const { SPECIMEN_IDS } = await import('../logic.js');
  const { ART, rockFacets, specimenSvg, rockSvg, loupeSvg } = await import('../specimens.js');
  const pathOk = (d) => /^M[\d. LAZ-]+$/.test(d) && d.endsWith('Z');
  for (const id of SPECIMEN_IDS) {
    const a = ART[id];
    assert.ok(a, `art for ${id}`);
    if (a.shape === 'facets') {
      assert.ok(a.facets.length >= 17, `${id} is faceted`);
      assert.equal(a.tones.length, 5);
      for (const f of a.facets) {
        assert.ok(pathOk(f.d), `${id} path`);
        assert.ok(f.t >= 0 && f.t <= 4);
      }
    } else assert.ok(pathOk(a.outline), `${id} outline`);
    const svg = specimenSvg(id);
    assert.match(svg, /^<svg[^>]+aria-hidden="true"/);
    assert.doesNotMatch(svg, /style=/, 'no inline styles (the CSP blocks them)');
  }
  const r1 = rockFacets(0.3);
  assert.deepEqual(r1, rockFacets(0.3), 'rocks are deterministic per seed');
  assert.notDeepEqual(r1.outline, rockFacets(0.6).outline);
  assert.ok(r1.faces.every((f) => pathOk(f.d)));
  for (const svg of [rockSvg(), loupeSvg()]) assert.doesNotMatch(svg, /style=/);
});
