import {JSDOM} from 'jsdom';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {createDragon} from '../white-dragon-coo/figure.js';

const projectDir = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const figureDir = path.join(projectDir, 'white-dragon-coo');
const appArg = process.argv[2];

if (!appArg) {
  console.error('Usage: node tests/dragon-roam-test.mjs <app目录>');
  process.exit(2);
}

const appUrl = pathToFileURL(path.resolve(appArg) + path.sep);
const kitUrl = new URL('node_modules/cortico-world-desktop-pet/web/kit/body.js', appUrl);
const kit = await import(kitUrl.href);

const FRAME = 1 / 32;
const ROAM_SECONDS = 90;
const SETTLE_SECONDS = 2.5;
const STILL_SECONDS = 3;
const STILL_TOLERANCE = 3;
const RESUME_SECONDS = 45;
const MOVE_THRESHOLD = 25;
const MANUAL_WATCH_SECONDS = 6;
const MANUAL_MOVE_THRESHOLD = 55;

let totalSteps = 0;
let totalFrames = 0;

function fail(tag, message) {
  throw new Error(`[${tag}] ${message}`);
}

function checkLayout(body, stage, tag) {
  totalFrames++;
  const layout = body.layout();
  if (!layout || typeof layout !== 'object') fail(tag, 'layout() did not return an object');
  if (!Number.isFinite(layout.x)) fail(tag, `layout.x is not finite: ${layout.x}`);
  if (!Number.isFinite(layout.y)) fail(tag, `layout.y is not finite: ${layout.y}`);
  if (!Array.isArray(layout.hit) || layout.hit.length === 0) {
    fail(tag, 'layout.hit is empty or not an array');
  }
  for (let i = 0; i < layout.hit.length; i++) {
    const hit = layout.hit[i];
    if (!hit || typeof hit !== 'object') fail(tag, `layout.hit[${i}] is not an object`);
    for (const key of ['x', 'y', 'r']) {
      if (!Number.isFinite(hit[key])) fail(tag, `layout.hit[${i}].${key} is not finite: ${hit[key]}`);
    }
  }
  if (layout.x < -2 || layout.x > stage.W + 2) {
    fail(tag, `layout.x ${layout.x} left the stage [0, ${stage.W}]`);
  }
  if (layout.y < -2 || layout.y > stage.floorY + 2) {
    fail(tag, `layout.y ${layout.y} left the ground range [0, ${stage.floorY}]`);
  }
  return layout;
}

function stepAndCheck(body, stage, tag) {
  body.step(FRAME);
  totalSteps++;
  return checkLayout(body, stage, tag);
}

function advance(body, stage, seconds, tag) {
  const frames = Math.max(1, Math.ceil(seconds / FRAME));
  let last = null;
  for (let i = 0; i < frames; i++) {
    last = stepAndCheck(body, stage, `${tag}:${i}`);
  }
  return last;
}

async function makeBody(stage) {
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
      if (!fs.existsSync(file)) throw new Error(`missing image asset: ${file}`);
    },
  };
  const body = await createDragon(null, opts);
  return {body, events};
}

function checkRoamApi(body, tag) {
  for (const name of ['set', 'walk', 'step', 'layout']) {
    if (typeof body[name] !== 'function') fail(tag, `body.${name} is not a function`);
  }
}

function manualTarget(x, stage) {
  const lo = Math.max(24, stage.W * 0.12);
  const hi = Math.min(stage.W - 24, stage.W * 0.88);
  const distance = Math.max(90, Math.min(160, stage.W * 0.22));
  let dir = x < stage.W / 2 ? 1 : -1;
  let target = Math.max(lo, Math.min(hi, x + dir * distance));
  if ((target - x) * dir < 55) {
    dir = -dir;
    target = Math.max(24, Math.min(stage.W - 24, x + dir * distance));
  }
  return {target, dir};
}

function testManualWalk(body, stage, run, id, tag) {
  const start = checkLayout(body, stage, `${tag}:start`);
  const {target, dir} = manualTarget(start.x, stage);
  const accepted = body.walk(target, run, id);
  if (accepted !== true) fail(tag, `body.walk(${target}, ${run}, ${id}) returned ${accepted}`);
  let last = start;
  const frames = Math.ceil(MANUAL_WATCH_SECONDS / FRAME);
  for (let i = 0; i < frames; i++) {
    last = stepAndCheck(body, stage, `${tag}:${i}`);
  }
  const moved = (last.x - start.x) * dir;
  if (!(moved >= MANUAL_MOVE_THRESHOLD)) {
    fail(tag, `manual ${run ? 'run' : 'walk'} moved ${moved.toFixed(2)}px toward target (expected >= ${MANUAL_MOVE_THRESHOLD})`);
  }
  return {moved, target};
}

function watchMovement(body, stage, base, seconds, tag) {
  const frames = Math.ceil(seconds / FRAME);
  let maxDistance = 0;
  for (let i = 0; i < frames; i++) {
    const layout = stepAndCheck(body, stage, `${tag}:${i}`);
    const distance = Math.hypot(layout.x - base.x, layout.y - base.y);
    if (distance > maxDistance) maxDistance = distance;
    if (distance > MOVE_THRESHOLD) return distance;
  }
  return maxDistance;
}

function checkStill(body, stage, base, tag) {
  let maxDrift = 0;
  const frames = Math.ceil(STILL_SECONDS / FRAME);
  for (let i = 0; i < frames; i++) {
    const layout = stepAndCheck(body, stage, `${tag}:${i}`);
    const drift = Math.hypot(layout.x - base.x, layout.y - base.y);
    if (drift > maxDrift) maxDrift = drift;
  }
  if (!(maxDrift <= STILL_TOLERANCE)) {
    fail(tag, `drifted ${maxDrift.toFixed(2)}px in ${STILL_SECONDS}s after settle (limit ${STILL_TOLERANCE}px)`);
  }
  return maxDrift;
}

async function runStage(name, stage) {
  const tag = name;
  const {body} = await makeBody(stage);
  try {
    checkRoamApi(body, `${tag}:api`);

    body.set({roam: 'free'});
    let layout = checkLayout(body, stage, `${tag}:init`);

    let minX = layout.x, maxX = layout.x, minY = layout.y, maxY = layout.y;
    const roamFrames = Math.ceil(ROAM_SECONDS / FRAME);
    for (let i = 0; i < roamFrames; i++) {
      layout = stepAndCheck(body, stage, `${tag}:roam:${i}`);
      if (layout.x < minX) minX = layout.x;
      if (layout.x > maxX) maxX = layout.x;
      if (layout.y < minY) minY = layout.y;
      if (layout.y > maxY) maxY = layout.y;
    }
    const rangeX = maxX - minX;
    const rangeY = maxY - minY;

    if (name === 'large') {
      if (!(rangeX > 100)) {
        fail(`${tag}:roam`, `X range over ${ROAM_SECONDS}s was ${rangeX.toFixed(2)}px (expected > 100)`);
      }
      if (!(rangeY > 40)) {
        fail(`${tag}:roam`, `Y range over ${ROAM_SECONDS}s was ${rangeY.toFixed(2)}px (expected > 40)`);
      }
    }

    // Turning roam off: allow the current action to wind down, then no autonomous movement.
    body.set({roam: 'off'});
    advance(body, stage, SETTLE_SECONDS, `${tag}:off:settle`);
    const offBase = checkLayout(body, stage, `${tag}:off:base`);
    const offDrift = checkStill(body, stage, offBase, `${tag}:off:still`);

    // External walk and run remain usable while roaming is off.
    const manualWalk = testManualWalk(body, stage, false, `manual-walk-${name}`, `${tag}:manual-walk`);
    const manualRun = testManualWalk(body, stage, true, `manual-run-${name}`, `${tag}:manual-run`);

    // Turning roam back on resumes autonomous movement.
    body.set({roam: 'free'});
    const resumeBase = checkLayout(body, stage, `${tag}:free-resume:base`);
    const offResumeDistance = watchMovement(body, stage, resumeBase, RESUME_SECONDS, `${tag}:free-resume`);
    if (!(offResumeDistance > MOVE_THRESHOLD)) {
      fail(`${tag}:free-resume`, `no autonomous movement within ${RESUME_SECONDS}s after roam:free (max ${offResumeDistance.toFixed(2)}px)`);
    }

    // Opening the dialog pauses roaming; closing it restores roaming.
    body.set({dialogOpen: true});
    advance(body, stage, SETTLE_SECONDS, `${tag}:dialog:settle`);
    const dialogBase = checkLayout(body, stage, `${tag}:dialog:base`);
    const dialogDrift = checkStill(body, stage, dialogBase, `${tag}:dialog:still`);
    body.set({dialogOpen: false});
    const afterDialog = checkLayout(body, stage, `${tag}:dialog-closed:base`);
    const dialogResumeDistance = watchMovement(body, stage, afterDialog, RESUME_SECONDS, `${tag}:dialog-closed`);
    if (!(dialogResumeDistance > MOVE_THRESHOLD)) {
      fail(`${tag}:dialog-closed`, `no autonomous movement within ${RESUME_SECONDS}s after closing dialog (max ${dialogResumeDistance.toFixed(2)}px)`);
    }

    return {
      stage: name,
      bounds: stage,
      rangeX: Number(rangeX.toFixed(2)),
      rangeY: Number(rangeY.toFixed(2)),
      offDrift: Number(offDrift.toFixed(2)),
      manualWalkMoved: Number(manualWalk.moved.toFixed(2)),
      manualRunMoved: Number(manualRun.moved.toFixed(2)),
      offResumeDistance: Number(offResumeDistance.toFixed(2)),
      dialogDrift: Number(dialogDrift.toFixed(2)),
      dialogResumeDistance: Number(dialogResumeDistance.toFixed(2)),
    };
  } finally {
    body.dispose();
  }
}

const stages = [
  ['small', {W: 360, H: 320, floorY: 290, S: 0.5}],
  ['large', {W: 1100, H: 760, floorY: 700, S: 0.7}],
];
const results = [];
for (const [name, stage] of stages) {
  results.push(await runStage(name, stage));
}

console.log('PASS dragon-roam-test');
console.log(JSON.stringify({
  frameSeconds: FRAME,
  roamSeconds: ROAM_SECONDS,
  steps: totalSteps,
  layoutChecks: totalFrames,
  results,
}, null, 2));
