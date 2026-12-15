import {JSDOM} from 'jsdom';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {createDragon} from '../white-dragon-coo/figure.js';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const projectDir = path.dirname(scriptDir);
const figureDir = path.join(projectDir, 'white-dragon-coo');
const appArg = process.argv[2];

if (!appArg) {
  const rel = path.relative(process.cwd(), fileURLToPath(import.meta.url)).replaceAll('\\', '/');
  console.error(`Usage: node ${rel} <Coopanion app directory>`);
  process.exit(2);
}

const appDir = path.resolve(appArg);
const kitFile = path.join(appDir, 'node_modules', 'cortico-world-desktop-pet', 'web', 'kit', 'body.js');
assert.ok(fs.existsSync(kitFile), `Coopanion kit not found: ${kitFile}`);
const kit = await import(pathToFileURL(kitFile).href);

const FRAME = 1 / 60;
const STAGE = {W: 1170, H: 945, floorY: 925, S: 0.72};
const START_X = 160;
const TARGET_X = 1030;

// Stable sampling: ignore launch acceleration, the final braking zone, and any turn overlap.
const STABLE_START_SECONDS = 0.55;
const END_MARGIN = {walk: 90, run: 150};
const MIN_STABLE_SAMPLES = 40;
const MAX_MOVE_FRAMES = 1100;
const SETTLE_FIRST_SECONDS = 0.5;
const STILL_FADE_SECONDS = 0.35;
const STILL_WINDOW_SECONDS = 0.5;
const WIND_CLEAR_MAX = 0.01;
const STILL_DRIFT_MAX = 1.5;

const LIMITS = {
  angles: {
    walk: {
      torsoMaxAbs: 0.35,
      torsoPeakToPeakMin: 0.25,
      torsoPeakToPeakMax: 0.7,
      headMaxAbs: 1.6,
      headPeakToPeakMin: 0.4,
      headPeakToPeakMax: 1.3,
      profileTiltMaxAbs: 0.8,
      profileTiltPeakToPeakMin: 0.2,
      profileTiltPeakToPeakMax: 0.65,
      upperMaxAbs: 0.22,
      upperPeakToPeakMin: 0.15,
      upperPeakToPeakMax: 0.42,
    },
    run: {
      torsoMaxAbs: 0.4,
      torsoPeakToPeakMin: 0.25,
      torsoPeakToPeakMax: 0.75,
      headMaxAbs: 1.85,
      headPeakToPeakMin: 0.4,
      headPeakToPeakMax: 1.15,
      profileTiltMaxAbs: 2.7,
      profileTiltPeakToPeakMin: 0.2,
      profileTiltPeakToPeakMax: 0.65,
      upperMaxAbs: 0.22,
      upperPeakToPeakMin: 0.15,
      upperPeakToPeakMax: 0.42,
    },
  },
  aura: {
    bloomOpacitySpanMin: 0.04,
    ringADegSpanMin: 18,
    ringBDegSpanMin: 14,
    ringOpacitySpanMin: 0.06,
    ringMinUniqueTransforms: 20,
    floatingUniqueTransformsMin: 20,
    floatingOpacitySpanMin: 0.08,
    floatingOpacityMaxMin: 0.15,
    groundOpacityMin: {walk: 0.25, run: 0.5},
    groundUniqueTransformsMin: 12,
    windOpacityMinRun: 0.2,
    windUniqueTransformsMin: 20,
  },
};

let totalSteps = 0;
let finiteScans = 0;
let sessionRoot = null;
const nodeCache = new Map();
const r2 = v => Number(v.toFixed(2));
const r3 = v => Number(v.toFixed(3));
const BAD_TOKEN = /(?:NaN|Infinity|undefined)/;

function fail(tag, message) {
  assert.fail(`[${tag}] ${message}`);
}

function node(root, id, tag) {
  if (sessionRoot !== root) {
    sessionRoot = root;
    nodeCache.clear();
  }
  let el = nodeCache.get(id);
  if (!el) {
    el = root.querySelector(`[data-j="${id}"]`);
    if (!el) fail(tag, `missing [data-j="${id}"] in rendered SVG`);
    nodeCache.set(id, el);
  }
  return el;
}

function assertFiniteTransform(text, tag, label) {
  if (typeof text !== 'string' || !text.trim()) fail(tag, `${label} is empty`);
  if (BAD_TOKEN.test(text)) fail(tag, `${label} contains an invalid token: ${text}`);
  const nums = text.match(/[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) || [];
  if (nums.length === 0) fail(tag, `${label} has no numeric components: ${text}`);
  for (const n of nums) {
    if (!Number.isFinite(Number(n))) fail(tag, `${label} has non-finite component ${n}: ${text}`);
  }
}

// Check every figure-driven attribute and every transform in the live SVG for NaN/Infinity.
function checkSvgFinite(root, tag) {
  finiteScans++;
  for (const el of root.querySelectorAll('[data-j]')) {
    const id = el.getAttribute('data-j') || '?';
    for (const attr of ['transform', 'opacity', 'd', 'width', 'height', 'display', 'data-flight']) {
      const value = el.getAttribute(attr);
      if (value === null) continue;
      if (BAD_TOKEN.test(value)) fail(tag, `[data-j="${id}"] ${attr} contains invalid token: ${value}`);
      if (attr === 'transform') assertFiniteTransform(value, tag, `[data-j="${id}"].transform`);
      if (attr === 'opacity') {
        const n = Number(value);
        if (!Number.isFinite(n) || n < -1e-6 || n > 1 + 1e-6) {
          fail(tag, `[data-j="${id}"] opacity is not a finite 0..1 value: ${value}`);
        }
      }
    }
  }
  for (const el of root.querySelectorAll('[transform]')) {
    const tf = el.getAttribute('transform') || '';
    if (!tf.trim()) continue; // empty transform is a valid no-op
    assertFiniteTransform(tf, tag, `[transform] on <${el.tagName}>`);
  }
}

function checkNoBadTokensInMarkup(root, tag) {
  const html = root.innerHTML;
  if (/(?:NaN|Infinity)/.test(html)) {
    const idx = html.search(/(?:NaN|Infinity)/);
    fail(tag, `rendered SVG contains NaN/Infinity near: ${html.slice(Math.max(0, idx - 80), idx + 80)}`);
  }
}

function readOpacity(root, id, tag) {
  const el = node(root, id, tag);
  const raw = el.getAttribute('opacity');
  if (raw === null || raw.trim() === '') fail(tag, `[data-j="${id}"] has no opacity attribute`);
  if (BAD_TOKEN.test(raw)) fail(tag, `[data-j="${id}"] opacity contains invalid token: ${raw}`);
  const value = Number(raw);
  if (!Number.isFinite(value) || value < -1e-6 || value > 1 + 1e-6) {
    fail(tag, `[data-j="${id}"] opacity is not a finite 0..1 value: ${raw}`);
  }
  return value;
}

function readTransform(root, id, tag, required = true) {
  const el = node(root, id, tag);
  const tf = el.getAttribute('transform');
  if (tf === null || tf.trim() === '') {
    if (required) fail(tag, `[data-j="${id}"] has no transform`);
    return null;
  }
  assertFiniteTransform(tf, tag, `[data-j="${id}"].transform`);
  return tf;
}

function readRotation(root, id, tag) {
  const tf = readTransform(root, id, tag, true);
  const m = /rotate\(\s*([-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)/i.exec(tf);
  if (!m) fail(tag, `[data-j="${id}"] has no rotate(...) in transform: ${tf}`);
  const deg = Number(m[1]);
  if (!Number.isFinite(deg)) fail(tag, `[data-j="${id}"] rotation is not finite: ${tf}`);
  return deg;
}

function readAura(root, tag) {
  const floating = (prefix, count) => Array.from({length: count}, (_, i) => {
    const id = `${prefix}${i}`;
    return {
      id,
      transform: readTransform(root, id, tag, true),
      opacity: readOpacity(root, id, tag),
    };
  });
  return {
    bloomOpacity: readOpacity(root, 'auraBloom', tag),
    ringA: {
      deg: readRotation(root, 'auraRingA', tag),
      opacity: readOpacity(root, 'auraRingA', tag),
      transform: readTransform(root, 'auraRingA', tag, true),
    },
    ringB: {
      deg: readRotation(root, 'auraRingB', tag),
      opacity: readOpacity(root, 'auraRingB', tag),
      transform: readTransform(root, 'auraRingB', tag, true),
    },
    ground: {
      opacity: readOpacity(root, 'auraGround', tag),
      transform: readTransform(root, 'auraGround', tag, false),
    },
    wind: {
      opacity: readOpacity(root, 'auraWind', tag),
      transform0: readTransform(root, 'auraWind0', tag, false),
      transform1: readTransform(root, 'auraWind1', tag, false),
    },
    stars: floating('aStar', 8),
    petals: floating('aPetal', 6),
    orbs: floating('aOrb', 6),
  };
}

function numericStats(values, tag) {
  assert.ok(values.length > 0, `[${tag}] no values`);
  let min = Infinity;
  let max = -Infinity;
  for (const v of values) {
    if (!Number.isFinite(v)) fail(tag, `non-finite measurement: ${v}`);
    min = Math.min(min, v);
    max = Math.max(max, v);
  }
  return {
    min: r3(min),
    max: r3(max),
    peakToPeak: r3(max - min),
    maxAbs: r3(Math.max(Math.abs(min), Math.abs(max))),
    distinct: new Set(values.map(v => v.toFixed(4))).size,
  };
}

function transformStats(values, tag) {
  assert.ok(values.length > 0, `[${tag}] no transform samples`);
  const unique = new Set();
  for (const v of values) {
    if (typeof v !== 'string' || !v) fail(tag, `missing transform sample: ${String(v)}`);
    assertFiniteTransform(v, tag, 'sampled transform');
    unique.add(v);
  }
  return {distinct: unique.size, samples: values.length};
}

function stepFrame(body, root, tag) {
  body.step(FRAME);
  totalSteps++;
  const layout = body.layout();
  assert.ok(layout && typeof layout === 'object', `[${tag}] layout() returned ${layout}`);
  assert.ok(Number.isFinite(layout.x), `[${tag}] layout.x is not finite: ${layout.x}`);
  assert.ok(Number.isFinite(layout.y), `[${tag}] layout.y is not finite: ${layout.y}`);
  checkSvgFinite(root, tag);
  return layout;
}

function advance(body, root, seconds, tag) {
  const frames = Math.max(1, Math.ceil(seconds / FRAME));
  let last = null;
  for (let i = 0; i < frames; i++) last = stepFrame(body, root, `${tag}:${i}`);
  return last;
}

async function makeBody() {
  const dom = new JSDOM('<!doctype html><html><head></head><body><div></div></body></html>');
  const {window} = dom;
  const root = window.document.querySelector('div');
  const events = [];
  const host = {
    root,
    bounds: () => ({...STAGE}),
    start: {x: START_X, y: STAGE.floorY, facing: 1},
    emit: (kind, detail) => events.push([kind, detail]),
    sound() {},
  };
  const body = await createDragon(null, {
    kit,
    host,
    scheme: 'roam',
    asset: name => name,
    loadImage: async name => {
      const file = path.join(figureDir, name);
      assert.ok(fs.existsSync(file), `missing image asset: ${file}`);
    },
  });
  body.set({roam: 'off'});
  return {body, root, window, events};
}

function setupAt(body, root, x, facing, tag) {
  assert.equal(body.layout().mode, 'idle', `[${tag}] expected idle before place()`);
  body.place(x, facing, STAGE.floorY);
  advance(body, root, SETTLE_FIRST_SECONDS, `${tag}:place-settle`);
  const placed = stepFrame(body, root, `${tag}:placed`);
  assert.equal(placed.mode, 'idle', `[${tag}] expected idle after place(), got ${placed.mode}`);
  assert.ok(Math.abs(placed.x - x) <= 0.5, `[${tag}] place drifted x from ${x} to ${placed.x}`);
  assert.ok(Math.abs(placed.y - STAGE.floorY) <= 0.01, `[${tag}] place drifted y from ${STAGE.floorY} to ${placed.y}`);
  const profileDisplay = node(root, 'profile', tag).getAttribute('display');
  assert.equal(profileDisplay, 'none', `[${tag}] profile should be hidden at rest, display=${profileDisplay}`);
  return placed;
}

function checkWindClear(body, root, tag) {
  advance(body, root, STILL_FADE_SECONDS, `${tag}:fade`);
  const base = stepFrame(body, root, `${tag}:base`);
  assert.equal(base.mode, 'idle', `[${tag}] expected idle while checking residual wind, got ${base.mode}`);
  let maxWind = 0;
  let maxDrift = 0;
  const frames = Math.ceil(STILL_WINDOW_SECONDS / FRAME);
  for (let i = 0; i < frames; i++) {
    const at = `${tag}:still:${i}`;
    const cur = stepFrame(body, root, at);
    assert.equal(cur.mode, 'idle', `[${at}] left idle during still window: ${cur.mode}`);
    maxDrift = Math.max(maxDrift, Math.hypot(cur.x - base.x, cur.y - base.y));
    maxWind = Math.max(maxWind, readOpacity(root, 'auraWind', at));
  }
  assert.ok(maxDrift <= STILL_DRIFT_MAX, `[${tag}] drifted ${maxDrift.toFixed(2)}px in still window (limit ${STILL_DRIFT_MAX}px)`);
  assert.ok(
    maxWind <= WIND_CLEAR_MAX,
    `[${tag}] residual auraWind opacity ${maxWind.toFixed(3)} exceeds ${WIND_CLEAR_MAX} during still window`,
  );
  checkNoBadTokensInMarkup(root, tag);
  return {
    fadeSeconds: STILL_FADE_SECONDS,
    windowSeconds: STILL_WINDOW_SECONDS,
    maxWindOpacity: r3(maxWind),
    maxWindThreshold: WIND_CLEAR_MAX,
    maxDriftPx: r2(maxDrift),
    maxDriftThresholdPx: STILL_DRIFT_MAX,
  };
}

function assertAngleLimits(tag, name, stats, limits) {
  assert.ok(stats.maxAbs <= limits[`${name}MaxAbs`], `[${tag}] ${name} max |angle| ${stats.maxAbs}deg > ${limits[`${name}MaxAbs`]}deg`);
  assert.ok(
    stats.peakToPeak >= limits[`${name}PeakToPeakMin`],
    `[${tag}] ${name} peak-to-peak ${stats.peakToPeak}deg < ${limits[`${name}PeakToPeakMin`]}deg (motion is frozen)`,
  );
  assert.ok(
    stats.peakToPeak <= limits[`${name}PeakToPeakMax`],
    `[${tag}] ${name} peak-to-peak ${stats.peakToPeak}deg > ${limits[`${name}PeakToPeakMax`]}deg`,
  );
}

function assertAuraChanges(tag, samples, mode, limits) {
  const pick = getter => samples.map(getter);
  const bloom = numericStats(pick(s => s.aura.bloomOpacity), `${tag}:bloom`);
  const ringADeg = numericStats(pick(s => s.aura.ringA.deg), `${tag}:ringA-deg`);
  const ringBDeg = numericStats(pick(s => s.aura.ringB.deg), `${tag}:ringB-deg`);
  const ringAOpacity = numericStats(pick(s => s.aura.ringA.opacity), `${tag}:ringA-opacity`);
  const ringBOpacity = numericStats(pick(s => s.aura.ringB.opacity), `${tag}:ringB-opacity`);
  const ringATransforms = transformStats(pick(s => s.aura.ringA.transform), `${tag}:ringA-transform`);
  const ringBTransforms = transformStats(pick(s => s.aura.ringB.transform), `${tag}:ringB-transform`);
  const groundOpacity = numericStats(pick(s => s.aura.ground.opacity), `${tag}:ground-opacity`);
  const groundTransforms = transformStats(pick(s => s.aura.ground.transform), `${tag}:ground-transform`);
  const windOpacity = numericStats(pick(s => s.aura.wind.opacity), `${tag}:wind-opacity`);

  assert.ok(bloom.peakToPeak >= limits.bloomOpacitySpanMin, `[${tag}] auraBloom opacity span ${bloom.peakToPeak} < ${limits.bloomOpacitySpanMin}`);
  assert.ok(ringADeg.peakToPeak >= limits.ringADegSpanMin, `[${tag}] auraRingA rotation span ${ringADeg.peakToPeak}deg < ${limits.ringADegSpanMin}deg`);
  assert.ok(ringBDeg.peakToPeak >= limits.ringBDegSpanMin, `[${tag}] auraRingB rotation span ${ringBDeg.peakToPeak}deg < ${limits.ringBDegSpanMin}deg`);
  assert.ok(ringAOpacity.peakToPeak >= limits.ringOpacitySpanMin, `[${tag}] auraRingA opacity span ${ringAOpacity.peakToPeak} < ${limits.ringOpacitySpanMin}`);
  assert.ok(ringBOpacity.peakToPeak >= limits.ringOpacitySpanMin, `[${tag}] auraRingB opacity span ${ringBOpacity.peakToPeak} < ${limits.ringOpacitySpanMin}`);
  assert.ok(ringATransforms.distinct >= limits.ringMinUniqueTransforms, `[${tag}] auraRingA distinct transforms ${ringATransforms.distinct} < ${limits.ringMinUniqueTransforms}`);
  assert.ok(ringBTransforms.distinct >= limits.ringMinUniqueTransforms, `[${tag}] auraRingB distinct transforms ${ringBTransforms.distinct} < ${limits.ringMinUniqueTransforms}`);

  const groundMin = limits.groundOpacityMin[mode];
  assert.ok(groundOpacity.min >= groundMin, `[${tag}] auraGround opacity min ${groundOpacity.min} < ${groundMin}`);
  assert.ok(groundTransforms.distinct >= limits.groundUniqueTransformsMin, `[${tag}] auraGround distinct transforms ${groundTransforms.distinct} < ${limits.groundUniqueTransformsMin}`);

  const floating = {};
  for (const family of ['stars', 'petals', 'orbs']) {
    floating[family] = [];
    for (const [i, id] of samples[0].aura[family].map((item, idx) => [idx, item.id])) {
      const tf = transformStats(pick(s => s.aura[family][i].transform), `${tag}:${id}-transform`);
      const op = numericStats(pick(s => s.aura[family][i].opacity), `${tag}:${id}-opacity`);
      assert.ok(tf.distinct >= limits.floatingUniqueTransformsMin, `[${tag}] ${id} distinct transforms ${tf.distinct} < ${limits.floatingUniqueTransformsMin}`);
      assert.ok(op.peakToPeak >= limits.floatingOpacitySpanMin, `[${tag}] ${id} opacity span ${op.peakToPeak} < ${limits.floatingOpacitySpanMin}`);
      assert.ok(op.max >= limits.floatingOpacityMaxMin, `[${tag}] ${id} opacity max ${op.max} < ${limits.floatingOpacityMaxMin}`);
      floating[family].push({id, transforms: tf.distinct, opacity: op});
    }
  }

  let windCheck;
  if (mode === 'run') {
    assert.ok(windOpacity.min >= limits.windOpacityMinRun, `[${tag}] auraWind opacity min ${windOpacity.min} < ${limits.windOpacityMinRun}`);
    const w0 = transformStats(pick(s => s.aura.wind.transform0), `${tag}:wind0-transform`);
    const w1 = transformStats(pick(s => s.aura.wind.transform1), `${tag}:wind1-transform`);
    assert.ok(w0.distinct >= limits.windUniqueTransformsMin, `[${tag}] auraWind0 distinct transforms ${w0.distinct} < ${limits.windUniqueTransformsMin}`);
    assert.ok(w1.distinct >= limits.windUniqueTransformsMin, `[${tag}] auraWind1 distinct transforms ${w1.distinct} < ${limits.windUniqueTransformsMin}`);
    windCheck = {opacity: windOpacity, wind0: w0, wind1: w1};
  } else {
    windCheck = {opacity: windOpacity};
  }

  return {
    bloomOpacity: bloom,
    ringA: {deg: ringADeg, opacity: ringAOpacity, transforms: ringATransforms},
    ringB: {deg: ringBDeg, opacity: ringBOpacity, transforms: ringBTransforms},
    ground: {opacity: groundOpacity, transforms: groundTransforms},
    wind: windCheck,
    floating,
  };
}

function runSteadyScenario(body, root, cfg) {
  const {tag, run} = cfg;
  const expectedMode = run ? 'run' : 'walk';
  const endMargin = END_MARGIN[expectedMode];
  const setupAtLayout = setupAt(body, root, START_X, 1, tag);
  const id = `balance-${tag}`;
  const accepted = body.walk(TARGET_X, run, id);
  assert.equal(accepted, true, `[${tag}] body.walk(${TARGET_X}, ${run}, ${id}) returned ${accepted}`);

  const samples = [];
  let arrived = false;
  let firstStableX = null;
  let lastStableX = null;
  let stableStartSec = null;
  let stableEndSec = null;
  let minProfileOpacity = Infinity;
  let maxFlight = 0;
  let maxAbsDy = 0;
  let lastLayout = setupAtLayout;

  for (let i = 0; i < MAX_MOVE_FRAMES; i++) {
    const at = `${tag}:frame:${i}`;
    const cur = stepFrame(body, root, at);
    lastLayout = cur;
    if (cur.mode === 'idle') {
      arrived = true;
      break;
    }
    assert.equal(cur.mode, expectedMode, `[${at}] unexpected mode ${cur.mode}`);
    const elapsed = (i + 1) * FRAME;
    const target = body.travelTarget();
    assert.ok(Number.isFinite(target.x) && Number.isFinite(target.y), `[${at}] travelTarget is not finite`);
    const remaining = target.x - cur.x;
    const profileEl = node(root, 'profile', at);
    const profileDisplay = profileEl.getAttribute('display');
    const profileOpacity = readOpacity(root, 'profile', at);
    const profileDir = profileEl.getAttribute('data-profile');
    const quarterOpacity = readOpacity(root, 'quarter', at);
    const flight = Number(node(root, 'body', at).getAttribute('data-flight'));

    assert.ok(Number.isFinite(profileOpacity), `[${at}] profile opacity is not finite`);
    if (profileDisplay === 'inline') {
      assert.equal(profileDir, 'right', `[${at}] horizontal rightward travel chose profile direction ${profileDir}`);
    }

    const stable = elapsed >= STABLE_START_SECONDS
      && cur.mode === expectedMode
      && profileDisplay === 'inline'
      && profileOpacity >= 0.95
      && profileDir === 'right'
      && quarterOpacity <= 0.01
      && remaining >= endMargin
      && Math.abs(cur.y - STAGE.floorY) <= 0.01
      && Math.abs(flight) <= 0.01;

    if (!stable) continue;

    const sample = {
      frame: i,
      elapsed: r3(elapsed),
      x: cur.x,
      remaining: r2(remaining),
      torsoDeg: readRotation(root, 'torso', at),
      headDeg: readRotation(root, 'head', at),
      profileTiltDeg: readRotation(root, 'profile', at),
      upperDeg: readRotation(root, 'p-upper', at),
      aura: readAura(root, at),
    };
    assert.ok(Number.isFinite(sample.torsoDeg), `[${at}] torso angle is not finite`);
    assert.ok(Number.isFinite(sample.headDeg), `[${at}] head angle is not finite`);
    assert.ok(Number.isFinite(sample.profileTiltDeg), `[${at}] profile tilt is not finite`);
    assert.ok(Number.isFinite(sample.upperDeg), `[${at}] p-upper angle is not finite`);
    checkNoBadTokensInMarkup(root, at);
    samples.push(sample);

    if (firstStableX === null) {
      firstStableX = cur.x;
      stableStartSec = elapsed;
    }
    lastStableX = cur.x;
    stableEndSec = elapsed;
    minProfileOpacity = Math.min(minProfileOpacity, profileOpacity);
    maxFlight = Math.max(maxFlight, Math.abs(flight));
    maxAbsDy = Math.max(maxAbsDy, Math.abs(cur.y - STAGE.floorY));
  }

  assert.ok(arrived, `[${tag}] did not settle to idle within ${(MAX_MOVE_FRAMES * FRAME).toFixed(1)}s`);
  assert.ok(
    samples.length >= MIN_STABLE_SAMPLES,
    `[${tag}] only ${samples.length} stable samples (need >= ${MIN_STABLE_SAMPLES})`,
  );
  const stableDistance = lastStableX - firstStableX;
  assert.ok(stableDistance > 80, `[${tag}] stable interval advanced only ${stableDistance.toFixed(2)}px`);
  assert.ok(Math.abs(lastLayout.x - TARGET_X) <= 3, `[${tag}] arrived at ${lastLayout.x.toFixed(2)} instead of ${TARGET_X}`);

  const angleStats = {
    torsoDeg: numericStats(samples.map(s => s.torsoDeg), `${tag}:torso`),
    headDeg: numericStats(samples.map(s => s.headDeg), `${tag}:head`),
    profileTiltDeg: numericStats(samples.map(s => s.profileTiltDeg), `${tag}:profile-tilt`),
    upperDeg: numericStats(samples.map(s => s.upperDeg), `${tag}:upper`),
  };
  const angleLimits = LIMITS.angles[expectedMode];
  assertAngleLimits(tag, 'torso', angleStats.torsoDeg, angleLimits);
  assertAngleLimits(tag, 'head', angleStats.headDeg, angleLimits);
  assertAngleLimits(tag, 'profileTilt', angleStats.profileTiltDeg, angleLimits);
  assertAngleLimits(tag, 'upper', angleStats.upperDeg, angleLimits);

  const auraStats = assertAuraChanges(tag, samples, expectedMode, LIMITS.aura);
  const stop = checkWindClear(body, root, `${tag}:natural-stop`);

  return {
    tag,
    mode: expectedMode,
    samples: samples.length,
    stableInterval: {
      startSeconds: r3(stableStartSec),
      endSeconds: r3(stableEndSec),
      startX: r2(firstStableX),
      endX: r2(lastStableX),
      displacementPx: r2(stableDistance),
      minProfileOpacity: r3(minProfileOpacity),
      maxFlight: r3(maxFlight),
      maxAbsDyPx: r3(maxAbsDy),
      criteria: {
        warmupSeconds: STABLE_START_SECONDS,
        endMarginPx: endMargin,
        profileOpacityMin: 0.95,
        horizontalDyMaxPx: 0.01,
        flightMax: 0.01,
      },
    },
    anglesDeg: angleStats,
    angleThresholds: angleLimits,
    aura: auraStats,
    auraThresholds: LIMITS.aura,
    stop,
  };
}

function runManualStopScenario(body, root) {
  const tag = 'manual-stop-run';
  setupAt(body, root, START_X, 1, tag);
  const id = 'balance-manual-stop';
  assert.equal(body.walk(TARGET_X, true, id), true, `[${tag}] run start was rejected`);
  advance(body, root, 1.1, `${tag}:cruise`);
  const cruising = stepFrame(body, root, `${tag}:cruise-check`);
  assert.equal(cruising.mode, 'run', `[${tag}] expected run before stop, got ${cruising.mode}`);
  const beforeStop = readAura(root, `${tag}:cruise-check`);
  assert.ok(beforeStop.wind.opacity >= LIMITS.aura.windOpacityMinRun, `[${tag}] wind was not active before stop: ${beforeStop.wind.opacity}`);

  body.stopWalk(id);
  const stopped = stepFrame(body, root, `${tag}:stopped`);
  assert.equal(stopped.mode, 'idle', `[${tag}] stopWalk left mode=${stopped.mode}`);
  const clear = checkWindClear(body, root, `${tag}:after-stop`);
  return {
    beforeStopWindOpacity: r3(beforeStop.wind.opacity),
    stopX: r2(stopped.x),
    clear,
  };
}

function runDragDropScenario(body, root, events) {
  const tag = 'drag-drop';
  setupAt(body, root, START_X, 1, tag);
  const id = 'balance-drag-drop';
  assert.equal(body.walk(TARGET_X, true, id), true, `[${tag}] run start was rejected`);
  advance(body, root, 1.1, `${tag}:cruise`);
  const cruising = stepFrame(body, root, `${tag}:cruise-check`);
  assert.equal(cruising.mode, 'run', `[${tag}] expected run before drag, got ${cruising.mode}`);
  const beforeDrag = readAura(root, `${tag}:cruise-check`);
  assert.ok(beforeDrag.wind.opacity >= LIMITS.aura.windOpacityMinRun, `[${tag}] wind was not active before drag: ${beforeDrag.wind.opacity}`);

  const hits = cruising.hit;
  assert.ok(Array.isArray(hits) && hits.length > 0, `[${tag}] layout().hit is empty`);
  const grab = hits[0];
  assert.ok(Number.isFinite(grab.x) && Number.isFinite(grab.y), `[${tag}] grab point is not finite`);

  let t = 10000;
  body.pointer('down', {x: grab.x, y: grab.y, t});
  checkSvgFinite(root, `${tag}:pointer-down`);
  body.pointer('move', {x: grab.x + 24, y: grab.y - 18, t: t + 60});
  let p = stepFrame(body, root, `${tag}:grabbed`);
  assert.equal(p.mode, 'drag', `[${tag}] pointer drag did not enter drag mode (mode=${p.mode})`);

  const startX = grab.x + 24;
  const startY = grab.y - 18;
  const destX = Math.min(STAGE.W - 220, startX + 150);
  const destY = Math.max(200, startY - 110);
  t += 60;
  for (let i = 1; i <= 12; i++) {
    t += 20;
    const f = i / 12;
    body.pointer('move', {x: startX + (destX - startX) * f, y: startY + (destY - startY) * f, t});
    p = stepFrame(body, root, `${tag}:carry:${i}`);
    assert.equal(p.mode, 'drag', `[${tag}] left drag mode during carry: ${p.mode}`);
  }
  advance(body, root, 0.65, `${tag}:drag-hold`);
  p = stepFrame(body, root, `${tag}:drag-settled`);
  assert.equal(p.mode, 'drag', `[${tag}] expected drag while held, got ${p.mode}`);
  const heldWind = readAura(root, `${tag}:drag-settled`).wind.opacity;
  assert.ok(heldWind <= WIND_CLEAR_MAX, `[${tag}] wind stayed visible during held drag: opacity ${heldWind.toFixed(3)} > ${WIND_CLEAR_MAX}`);

  body.drop({x: destX, y: destY});
  let dropped = false;
  for (let i = 0; i < 240; i++) {
    p = stepFrame(body, root, `${tag}:drop:${i}`);
    if (p.mode === 'air' || p.mode === 'land') dropped = true;
    if (p.mode === 'idle') break;
  }
  assert.ok(dropped, `[${tag}] drop never entered air/landing mode`);
  assert.equal(p.mode, 'idle', `[${tag}] did not settle to idle after drop (mode=${p.mode})`);
  assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y), `[${tag}] post-drop layout is not finite`);

  const touchKinds = events.filter(([kind]) => kind === 'touch').map(([, detail]) => detail?.kind);
  assert.ok(touchKinds.includes('grab'), `[${tag}] missing grab touch event: ${JSON.stringify(touchKinds)}`);
  assert.ok(touchKinds.includes('drop'), `[${tag}] missing drop touch event: ${JSON.stringify(touchKinds)}`);

  const clear = checkWindClear(body, root, `${tag}:after-drop`);
  return {
    beforeDragWindOpacity: r3(beforeDrag.wind.opacity),
    heldDragWindOpacity: r3(heldWind),
    touchKinds: [...new Set(touchKinds)],
    dropPoint: {x: r2(destX), y: r2(destY)},
    landedX: r2(p.x),
    landedY: r2(p.y),
    clear,
  };
}

async function main() {
  const {body, root, window, events} = await makeBody();
  try {
    body.place(START_X, 1, STAGE.floorY);
    advance(body, root, SETTLE_FIRST_SECONDS, 'idle:place-settle');
    const idleLayout = stepFrame(body, root, 'idle:placed');
    assert.equal(idleLayout.mode, 'idle', `[idle] expected idle, got ${idleLayout.mode}`);
    const stationary = checkWindClear(body, root, 'idle');

    const walk = runSteadyScenario(body, root, {tag: 'walk-right', run: false});
    const run = runSteadyScenario(body, root, {tag: 'run-right', run: true});
    const manualStop = runManualStopScenario(body, root);
    const dragDrop = runDragDropScenario(body, root, events);

    checkNoBadTokensInMarkup(root, 'final');
    console.log('PASS dragon-balance-test');
    console.log(JSON.stringify({
      pass: true,
      frameSeconds: r3(FRAME),
      stage: STAGE,
      path: {startX: START_X, targetX: TARGET_X},
      sampling: {
        stableStartSeconds: STABLE_START_SECONDS,
        endMarginPx: END_MARGIN,
        minStableSamples: MIN_STABLE_SAMPLES,
        settleFirstSeconds: SETTLE_FIRST_SECONDS,
        stillFadeSeconds: STILL_FADE_SECONDS,
        stillWindowSeconds: STILL_WINDOW_SECONDS,
        windClearMaxOpacity: WIND_CLEAR_MAX,
        stillDriftMaxPx: STILL_DRIFT_MAX,
      },
      checks: {totalSteps, svgFiniteScans: finiteScans, badTokenCount: 0},
      results: {walk, run, manualStop, dragDrop, stationary},
    }, null, 2));
  } finally {
    body.dispose();
    assert.equal(root.firstChild, null, '[dispose] root not emptied after body.dispose()');
    window.close();
  }
}

try {
  await main();
} catch (err) {
  console.error(`FAIL dragon-balance-test: ${err?.stack || err}`);
  process.exit(1);
}
