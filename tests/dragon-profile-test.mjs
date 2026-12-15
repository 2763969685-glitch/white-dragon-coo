import {JSDOM} from 'jsdom';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {createDragon} from '../white-dragon-coo/figure.js';

const projectDir = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const figureDir = path.join(projectDir, 'white-dragon-coo');
const appArg = process.argv[2];

if (!appArg) {
  console.error('Usage: node tests/dragon-profile-test.mjs <app目录>');
  process.exit(2);
}

const appUrl = pathToFileURL(path.resolve(appArg) + path.sep);
const kitUrl = new URL('node_modules/cortico-world-desktop-pet/web/kit/body.js', appUrl);
const kit = await import(kitUrl.href);

const FRAME = 1 / 32;
const STAGE = {W: 1000, H: 700, floorY: 620, S: 0.75};
const STABLE_DELAY = 0.5; // seconds after starting a walk before the facing must match motion
const TRANSITION_ALLOW = 0.35; // 350 ms allowed for a mid-walk reversal
const REVERSE_CHECK_AFTER = 0.4; // 350 ms transition + one frame of render latency
const STOP_SETTLE = 0.45; // >= 350 ms allowed for hiding after stopping, plus render latency
const STILL_WINDOW = 0.5;
const STILL_TOLERANCE = 1.5;
const ACTIVE_MIN = 0.75;
const INACTIVE_MAX = 0.05;
const HIDDEN_MAX = 0.05;
const MIN_STABLE_FRAMES = 18; // >= 0.56 s of sampled stable motion
const MIN_REVERSE_FRAMES = 12; // >= 0.375 s of stable motion after the 350 ms transition
const RUN_MIN_DISTANCE = 350;
const WALK_MIN_DISTANCE = 150;
const REVERSE_MIN_DISTANCE = 60;

let totalSteps = 0;
let totalFrames = 0;

const round2 = v => Number(v.toFixed(2));

function fail(tag, message) {
  throw new Error(`[${tag}] ${message}`);
}

function checkLayout(layout, tag) {
  totalFrames++;
  if (!layout || typeof layout !== 'object') fail(tag, 'layout() did not return an object');
  for (const key of ['x', 'y']) {
    if (!Number.isFinite(layout[key])) fail(tag, `layout.${key} is not finite: ${layout[key]}`);
  }
  return layout;
}

function stepFrame(body, tag) {
  body.step(FRAME);
  totalSteps++;
  return checkLayout(body.layout(), tag);
}

function advance(body, seconds, tag) {
  const frames = Math.max(1, Math.ceil(seconds / FRAME));
  let last = null;
  for (let i = 0; i < frames; i++) last = stepFrame(body, `${tag}:${i}`);
  return last;
}

function nodeOpacity(node) {
  const style = node.getAttribute('style');
  if (style) {
    const m = /(?:^|;)\s*opacity\s*:\s*([^;!]+)/i.exec(style);
    if (m) {
      const v = parseFloat(m[1]);
      return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0;
    }
  }
  if (node.hasAttribute('opacity')) {
    const v = parseFloat(node.getAttribute('opacity'));
    return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0;
  }
  return 1;
}

function isNonRenderedContainer(tagName) {
  return ['defs', 'clippath', 'mask', 'lineargradient', 'radialgradient', 'symbol', 'pattern', 'filter'].includes(tagName);
}

function readProfiles(root, tag) {
  const all = [...root.querySelectorAll('[data-profile]')].filter(el => {
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
      if (isNonRenderedContainer(n.tagName.toLowerCase())) return false;
    }
    return true;
  });
  if (all.length === 0) {
    fail(tag, 'no rendered [data-profile] elements found in the figure SVG');
  }
  const profiles = {right: 0, left: 0};
  for (const el of all) {
    const dir = el.getAttribute('data-profile');
    if (dir !== 'right' && dir !== 'left') {
      fail(tag, `[data-profile] has invalid value "${dir}" (expected "right" or "left")`);
    }
    let opacity = 1;
    let hidden = false;
    for (let n = el; n && n !== root && n.nodeType === 1; n = n.parentElement) {
      const tagName = n.tagName.toLowerCase();
      if (isNonRenderedContainer(tagName)) hidden = true;
      if (n.getAttribute('display') === 'none') hidden = true;
      if (n.getAttribute('visibility') === 'hidden' || n.getAttribute('visibility') === 'collapse') hidden = true;
      const style = n.getAttribute('style') || '';
      if (/display\s*:\s*none/i.test(style) || /visibility\s*:\s*hidden/i.test(style)) hidden = true;
      const own = nodeOpacity(n);
      if (own < 1) opacity *= own;
    }
    if (hidden) opacity = 0;
    if (opacity > profiles[dir]) profiles[dir] = opacity;
  }
  return profiles;
}

function fmtProfiles(p) {
  return `right=${p.right.toFixed(3)} left=${p.left.toFixed(3)}`;
}

function assertVisibleProfile(profiles, expected, tag, context) {
  const other = expected === 'right' ? 'left' : 'right';
  if (!(profiles[expected] >= ACTIVE_MIN)) {
    fail(tag, `${context}: expected profile "${expected}" visible (opacity >= ${ACTIVE_MIN}), got ${fmtProfiles(profiles)}`);
  }
  if (!(profiles[other] <= INACTIVE_MAX)) {
    fail(tag, `${context}: opposite profile "${other}" should be inactive (opacity <= ${INACTIVE_MAX}), got ${fmtProfiles(profiles)}`);
  }
}

function assertHiddenProfiles(profiles, tag, context) {
  if (profiles.right > HIDDEN_MAX || profiles.left > HIDDEN_MAX) {
    fail(tag, `${context}: expected both profiles hidden (opacity <= ${HIDDEN_MAX}), got ${fmtProfiles(profiles)}`);
  }
}

async function makeBody(stage, tag) {
  const {window} = new JSDOM('<!doctype html><html><head></head><body><div></div></body></html>');
  const root = window.document.querySelector('div');
  const events = [];
  const host = {
    root,
    bounds: () => ({W: stage.W, H: stage.H, floorY: stage.floorY, S: stage.S}),
    start: {x: stage.W / 2},
    emit: (kind, detail) => events.push([kind, detail]),
    sound() {},
  };
  const opts = {
    kit,
    host,
    scheme: 'roam',
    asset: name => name,
    loadImage: async name => {
      const file = path.join(figureDir, name);
      if (!fs.existsSync(file)) fail(tag, `missing image asset: ${file}`);
    },
  };
  const body = await createDragon(null, opts);
  return {body, events, root, window};
}

function setupAt(body, root, x, facing, tag) {
  if (typeof body.place !== 'function') fail(tag, 'body.place is not a function');
  body.place(x, facing, STAGE.floorY);
  advance(body, STOP_SETTLE, `${tag}:place-settle`);
  const layout = checkLayout(body.layout(), `${tag}:placed`);
  if (layout.mode !== 'idle') fail(tag, `expected idle after place(), got mode=${layout.mode}`);
  assertHiddenProfiles(readProfiles(root, `${tag}:placed`), tag, 'at rest before walk');
  return layout;
}

function checkStoppedAndHidden(body, root, tag, afterStopX) {
  advance(body, STOP_SETTLE, `${tag}:settle`);
  const base = stepFrame(body, `${tag}:base`);
  if (base.mode !== 'idle') fail(tag, `expected idle after stopping, got mode=${base.mode}`);
  const profiles = readProfiles(root, `${tag}:profile`);
  assertHiddenProfiles(profiles, tag, `after ${STOP_SETTLE}s of stopping`);

  let maxDrift = 0;
  let maxOpacity = 0;
  const frames = Math.ceil(STILL_WINDOW / FRAME);
  for (let i = 0; i < frames; i++) {
    const frameTag = `${tag}:still:${i}`;
    const cur = stepFrame(body, frameTag);
    if (cur.mode !== 'idle') fail(tag, `expected idle during still window, got mode=${cur.mode} at frame ${i}`);
    const drift = Math.hypot(cur.x - base.x, cur.y - base.y);
    if (drift > maxDrift) maxDrift = drift;
    const p = readProfiles(root, frameTag);
    maxOpacity = Math.max(maxOpacity, p.right, p.left);
  }
  if (!(maxDrift <= STILL_TOLERANCE)) {
    fail(tag, `drifted ${maxDrift.toFixed(2)}px during ${STILL_WINDOW}s after stop (limit ${STILL_TOLERANCE}px)`);
  }
  if (!(maxOpacity <= HIDDEN_MAX)) {
    fail(tag, `profiles reappeared or stayed visible during still window (max opacity ${maxOpacity.toFixed(3)})`);
  }
  if (Math.abs(base.x - afterStopX) > 3) {
    fail(tag, `body moved from stop point ${afterStopX.toFixed(2)} to ${base.x.toFixed(2)}`);
  }
  return {
    drift: round2(maxDrift),
    opacity: {right: round2(profiles.right), left: round2(profiles.left)},
  };
}

function runMoveScenario(body, root, cfg) {
  const {tag, fromX, toX, facing, run, minDistance} = cfg;
  const start = setupAt(body, root, fromX, facing, tag);
  const id = `profile-${tag}`;
  const accepted = body.walk(toX, run, id);
  if (accepted !== true) fail(tag, `body.walk(${toX}, ${run}, ${id}) returned ${accepted}`);

  const dir = Math.sign(toX - start.x);
  if (!dir) fail(tag, 'target equals start position');
  const expected = dir > 0 ? 'right' : 'left';
  const expectedMode = run ? 'run' : 'walk';

  let prev = start;
  let stableFrames = 0;
  let stableMoved = 0;
  let arrived = false;
  const timeoutSeconds = run ? 12 : 24;
  const frames = Math.ceil(timeoutSeconds / FRAME);
  for (let i = 0; i < frames; i++) {
    const frameTag = `${tag}:step:${i}`;
    const cur = stepFrame(body, frameTag);
    if (cur.mode === 'idle') {
      arrived = true;
      prev = cur;
      break;
    }
    if (cur.mode !== expectedMode) {
      fail(tag, `unexpected mode "${cur.mode}" at frame ${i} (expected "${expectedMode}" or "idle")`);
    }
    const dx = cur.x - prev.x;
    const t = (i + 1) * FRAME;
    if (t > STABLE_DELAY) {
      if (!(dx * dir > 0.05)) {
        fail(tag, `stable frame ${i}: screen displacement dx=${dx.toFixed(3)}px does not match profile direction "${expected}"`);
      }
      const profiles = readProfiles(root, frameTag);
      assertVisibleProfile(profiles, expected, tag, `stable frame ${i}, dx=${dx.toFixed(3)}`);
      stableFrames++;
      stableMoved += Math.abs(dx);
    }
    prev = cur;
  }
  if (!arrived) fail(tag, `did not settle to idle within ${timeoutSeconds}s`);
  if (stableFrames < MIN_STABLE_FRAMES) {
    fail(tag, `only ${stableFrames} stable frames sampled (expected >= ${MIN_STABLE_FRAMES})`);
  }
  if (stableMoved < minDistance) {
    fail(tag, `stable displacement ${stableMoved.toFixed(2)}px below ${minDistance}px`);
  }
  const endGap = Math.abs(prev.x - toX);
  if (endGap > 3) fail(tag, `arrived at x=${prev.x.toFixed(2)} instead of target ${toX} (gap ${endGap.toFixed(2)}px)`);

  const stop = checkStoppedAndHidden(body, root, `${tag}:stop`, prev.x);
  return {
    tag,
    expected,
    stableFrames,
    stableMoved: round2(stableMoved),
    endX: round2(prev.x),
    stopDrift: stop.drift,
    hiddenOpacity: stop.opacity,
  };
}

function runStopScenario(body, root, cfg) {
  const {tag, fromX, toX, facing} = cfg;
  const start = setupAt(body, root, fromX, facing, tag);
  if (typeof body.stopWalk !== 'function') fail(tag, 'body.stopWalk is not a function');
  const id = `profile-${tag}`;
  const accepted = body.walk(toX, false, id);
  if (accepted !== true) fail(tag, `body.walk(${toX}, false, ${id}) returned ${accepted}`);

  const dir = Math.sign(toX - start.x);
  if (!dir) fail(tag, 'target equals start position');
  const expected = dir > 0 ? 'right' : 'left';

  let prev = start;
  let stableFrames = 0;
  let stableMoved = 0;
  const watchFrames = Math.ceil((STABLE_DELAY + 0.7) / FRAME);
  for (let i = 0; i < watchFrames; i++) {
    const frameTag = `${tag}:step:${i}`;
    const cur = stepFrame(body, frameTag);
    if (cur.mode !== 'walk') {
      fail(tag, `expected walking before manual stop, got mode=${cur.mode} at frame ${i}`);
    }
    const dx = cur.x - prev.x;
    const t = (i + 1) * FRAME;
    if (t > STABLE_DELAY) {
      if (!(dx * dir > 0.05)) {
        fail(tag, `stable frame ${i}: screen displacement dx=${dx.toFixed(3)}px does not match "${expected}"`);
      }
      assertVisibleProfile(readProfiles(root, frameTag), expected, tag, `stable frame ${i}, dx=${dx.toFixed(3)}`);
      stableFrames++;
      stableMoved += Math.abs(dx);
    }
    prev = cur;
  }
  if (stableFrames < MIN_STABLE_FRAMES) {
    fail(tag, `only ${stableFrames} stable frames before stop (expected >= ${MIN_STABLE_FRAMES})`);
  }
  if (stableMoved < 30) fail(tag, `only moved ${stableMoved.toFixed(2)}px before stop`);

  body.stopWalk(id);
  const stopped = stepFrame(body, `${tag}:stop-call`);
  if (stopped.mode !== 'idle') fail(tag, `body.stopWalk(${id}) left mode=${stopped.mode}`);

  const stop = checkStoppedAndHidden(body, root, `${tag}:after-stop`, stopped.x);
  return {
    tag,
    expected,
    stableFrames,
    stableMoved: round2(stableMoved),
    stopX: round2(stopped.x),
    stopDrift: stop.drift,
    hiddenOpacity: stop.opacity,
  };
}

function runReverseScenario(body, root) {
  const tag = 'reverse';
  const start = setupAt(body, root, 150, 1, tag);
  const outId = 'profile-reverse-out';
  const acceptedOut = body.walk(850, true, outId);
  if (acceptedOut !== true) fail(tag, `initial run right returned ${acceptedOut}`);

  let prev = start;
  let preStableFrames = 0;
  let preMoved = 0;
  const preFrames = Math.ceil(1.1 / FRAME);
  for (let i = 0; i < preFrames; i++) {
    const frameTag = `${tag}:out:${i}`;
    const cur = stepFrame(body, frameTag);
    if (cur.mode !== 'run') fail(tag, `expected run before reversal, got mode=${cur.mode} at frame ${i}`);
    const dx = cur.x - prev.x;
    const t = (i + 1) * FRAME;
    if (t > STABLE_DELAY) {
      if (!(dx > 0.05)) fail(tag, `before reversal: displacement dx=${dx.toFixed(3)}px is not rightward`);
      assertVisibleProfile(readProfiles(root, frameTag), 'right', tag, `before reversal frame ${i}, dx=${dx.toFixed(3)}`);
      preStableFrames++;
      preMoved += dx;
    }
    prev = cur;
  }
  if (preStableFrames < 12) fail(tag, `only ${preStableFrames} stable rightward frames before reversal`);
  if (preMoved < 120) fail(tag, `only moved ${preMoved.toFixed(2)}px right before reversal`);

  const reverseX = prev.x;
  const backId = 'profile-reverse-back';
  const acceptedBack = body.walk(150, true, backId);
  if (acceptedBack !== true) fail(tag, `mid-way reverse walk left returned ${acceptedBack}`);

  let postPrev = prev;
  let postStableFrames = 0;
  let postMoved = 0;
  let arrived = false;
  const maxFrames = Math.ceil(12 / FRAME);
  for (let i = 0; i < maxFrames; i++) {
    const frameTag = `${tag}:back:${i}`;
    const cur = stepFrame(body, frameTag);
    if (cur.mode === 'idle') {
      arrived = true;
      postPrev = cur;
      break;
    }
    if (cur.mode !== 'run') fail(tag, `expected run after reversal, got mode=${cur.mode} at frame ${i}`);
    const dx = cur.x - postPrev.x;
    const t = (i + 1) * FRAME;
    if (t > REVERSE_CHECK_AFTER) {
      if (!(dx < -0.05)) {
        fail(tag, `after ${Math.round(TRANSITION_ALLOW * 1000)}ms transition, displacement dx=${dx.toFixed(3)}px is not leftward at frame ${i}`);
      }
      assertVisibleProfile(readProfiles(root, frameTag), 'left', tag, `after 350ms transition frame ${i}, dx=${dx.toFixed(3)}`);
      postStableFrames++;
      postMoved += Math.abs(dx);
    }
    postPrev = cur;
  }
  if (!arrived) fail(tag, 'did not settle to idle within 12s after reversal');
  if (postStableFrames < MIN_REVERSE_FRAMES) {
    fail(tag, `only ${postStableFrames} stable leftward frames after reversal (expected >= ${MIN_REVERSE_FRAMES})`);
  }
  if (postMoved < REVERSE_MIN_DISTANCE) {
    fail(tag, `moved only ${postMoved.toFixed(2)}px left after reversal transition (expected >= ${REVERSE_MIN_DISTANCE})`);
  }
  const stop = checkStoppedAndHidden(body, root, `${tag}:stop`, postPrev.x);
  return {
    tag,
    reverseX: round2(reverseX),
    preStableFrames,
    preMoved: round2(preMoved),
    postStableFrames,
    postMoved: round2(postMoved),
    endX: round2(postPrev.x),
    stopDrift: stop.drift,
    hiddenOpacity: stop.opacity,
  };
}

async function main() {
  const {body, root} = await makeBody(STAGE, 'init');
  try {
    body.set({roam: 'off'});
    const results = [];
    results.push(runMoveScenario(body, root, {
      tag: 'run-right', fromX: 150, toX: 850, facing: 1, run: true, minDistance: RUN_MIN_DISTANCE,
    }));
    results.push(runMoveScenario(body, root, {
      tag: 'run-left', fromX: 850, toX: 150, facing: -1, run: true, minDistance: RUN_MIN_DISTANCE,
    }));
    results.push(runMoveScenario(body, root, {
      tag: 'walk-right', fromX: 150, toX: 430, facing: 1, run: false, minDistance: WALK_MIN_DISTANCE,
    }));
    results.push(runStopScenario(body, root, {
      tag: 'walk-left-stop', fromX: 850, toX: 150, facing: -1,
    }));
    results.push(runReverseScenario(body, root));

    console.log('PASS dragon-profile-test');
    console.log(JSON.stringify({
      frameSeconds: FRAME,
      stage: STAGE,
      steps: totalSteps,
      layoutChecks: totalFrames,
      results,
    }, null, 2));
  } finally {
    body.dispose();
  }
}

try {
  await main();
} catch (err) {
  console.error(`FAIL dragon-profile-test: ${err.message}`);
  process.exit(1);
}
