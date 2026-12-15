import {JSDOM} from 'jsdom';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {createDragon} from '../white-dragon-coo/figure.js';

const projectDir = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const figureDir = path.join(projectDir, 'white-dragon-coo');
const manifest = JSON.parse(fs.readFileSync(path.join(figureDir, 'figure.json'), 'utf8'));
const appArg = process.argv[2];

if (!appArg) {
  console.error('Usage: node tests/dragon-stress.mjs <app目录>');
  process.exit(2);
}

const appUrl = pathToFileURL(path.resolve(appArg) + path.sep);
const kitUrl = new URL('node_modules/cortico-world-desktop-pet/web/kit/body.js', appUrl);
const kit = await import(kitUrl.href);

const {window} = new JSDOM('<!doctype html><html><head></head><body><div></div></body></html>');
const doc = window.document;
const root = doc.querySelector('div');
const baselineDocNodes = doc.querySelectorAll('*').length;

const FRAME = 1 / 32;
const MAX_ROOT_NODES = 1200;
const MAX_DOC_NODES = 1300;
const BAD_TOKEN = /NaN|Infinity|undefined/;
const VISUAL_SELECTOR = '[transform],[opacity],[fill-opacity],[stroke-opacity],[d]';
const LOCAL_URL = /url\(\s*['"]?#([^)'"\s]+)['"]?\s*\)/g;
const FULL_EVERY = 6;

let steps = 0;
let frameChecks = 0;
let fullChecks = 0;
let peakRootNodes = 0;
let peakDocNodes = 0;

function fail(tag, message) {
  throw new Error(`[${tag}] ${message}`);
}

function checkFiniteNumbers(value, where, seen = new Set()) {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) fail(where, `non-finite number: ${value}`);
    return;
  }
  if (!value || typeof value !== 'object' || seen.has(value)) return;
  seen.add(value);
  if (Array.isArray(value)) {
    value.forEach((item, index) => checkFiniteNumbers(item, `${where}[${index}]`, seen));
    return;
  }
  for (const [key, item] of Object.entries(value)) {
    checkFiniteNumbers(item, `${where}.${key}`, seen);
  }
}

function checkVisual(tag) {
  frameChecks++;
  for (const el of root.querySelectorAll(VISUAL_SELECTOR)) {
    for (const name of ['transform', 'opacity', 'fill-opacity', 'stroke-opacity', 'd']) {
      const value = el.getAttribute(name);
      if (value !== null && BAD_TOKEN.test(value)) {
        fail(tag, `<${el.tagName.toLowerCase()}> ${name}="${value}"`);
      }
    }
  }
  const rootNodes = root.querySelectorAll('*').length;
  const docNodes = doc.querySelectorAll('*').length;
  if (rootNodes > peakRootNodes) peakRootNodes = rootNodes;
  if (docNodes > peakDocNodes) peakDocNodes = docNodes;
  if (rootNodes > MAX_ROOT_NODES) {
    fail(tag, `root node count ${rootNodes} exceeds ${MAX_ROOT_NODES}`);
  }
  if (docNodes > MAX_DOC_NODES) {
    fail(tag, `document node count ${docNodes} exceeds ${MAX_DOC_NODES}`);
  }
}

function checkReferences(tag) {
  const ids = new Set();
  for (const el of root.querySelectorAll('[id]')) {
    const id = el.getAttribute('id');
    if (!id) fail(tag, 'empty id attribute');
    if (ids.has(id)) fail(tag, `duplicate id #${id}`);
    ids.add(id);
  }

  for (const el of root.querySelectorAll('*')) {
    for (const attr of el.attributes) {
      const value = attr.value;
      if (BAD_TOKEN.test(value)) {
        fail(tag, `<${el.tagName.toLowerCase()}> ${attr.name}="${value}" contains invalid token`);
      }
      if ((attr.name === 'href' || attr.name === 'xlink:href') && value.startsWith('#')) {
        const id = value.slice(1);
        if (!ids.has(id)) {
          fail(tag, `dangling reference ${value} on <${el.tagName.toLowerCase()}>`);
        }
      }
      for (const match of value.matchAll(LOCAL_URL)) {
        const id = match[1];
        if (!ids.has(id)) {
          fail(tag, `dangling url(#${id}) in ${attr.name} on <${el.tagName.toLowerCase()}>`);
        }
      }
    }
  }
}

function verify(b, tag, full = true) {
  checkVisual(tag);
  if (!full) return;
  fullChecks++;
  if (!root.querySelector('svg')) fail(tag, 'rendered SVG missing');
  checkReferences(tag);
  const layout = b.layout();
  if (!layout || !Array.isArray(layout.hit) || layout.hit.length === 0) {
    fail(tag, 'layout hit list is empty');
  }
  checkFiniteNumbers(layout, `${tag}.layout`);
}

function advance(b, seconds, tag, fullEvery = FULL_EVERY) {
  const frames = Math.max(1, Math.ceil(seconds / FRAME));
  for (let i = 0; i < frames; i++) {
    b.step(FRAME);
    steps++;
    verify(b, `${tag}@${i}`, i % fullEvery === 0);
  }
  verify(b, `${tag}:end`, true);
}

const events = [];
const host = {
  root,
  bounds: () => ({W: 800, H: 720, floorY: 680, S: 0.73}),
  start: {x: 400},
  emit: (kind, detail) => events.push([kind, detail]),
  sound() {},
};
const opts = {
  kit,
  host,
  scheme: '',
  asset: name => name,
  loadImage: async name => {
    const file = path.join(figureDir, name);
    if (!fs.existsSync(file)) throw new Error(`missing image asset: ${file}`);
  },
};

async function make(tag) {
  const body = await createDragon(null, opts);
  body.set({roam: 'off'});
  body.step(FRAME);
  steps++;
  verify(body, `${tag}:create`, true);
  return body;
}

function checkDisposed(tag) {
  if (root.childNodes.length !== 0 || root.querySelectorAll('*').length !== 0) {
    fail(tag, `root not empty after dispose (${root.childNodes.length} child nodes)`);
  }
  if (doc.head.children.length !== 0) {
    fail(tag, `head not cleaned after dispose (${doc.head.children.length} style nodes)`);
  }
  const docNodes = doc.querySelectorAll('*').length;
  if (docNodes !== baselineDocNodes) {
    fail(tag, `document node count after dispose is ${docNodes}, expected ${baselineDocNodes}`);
  }
}

function tryDo(b, id, tag, attempts = 4, wait = 0.5) {
  for (let i = 0; i < attempts; i++) {
    if (b.do(id)) return true;
    advance(b, wait, `${tag}:wait-${i}`);
  }
  return false;
}

const vocab = Array.isArray(manifest.vocab) ? manifest.vocab : [];

// 1. One instance, all manifest expressions/motions played one after another.
{
  const body = await make('manifest');
  let accepted = 0;
  const rejected = [];
  for (const item of vocab) {
    const id = item.id;
    const ok = tryDo(body, id, `manifest:${id}`);
    if (ok) accepted++;
    else rejected.push(id);
    const seconds = Number.isFinite(item.seconds) && item.seconds > 0 ? item.seconds : 0.5;
    advance(body, seconds + 0.8, `manifest:${id}`);
    if (item.lasting) {
      tryDo(body, 'stand', `manifest:${id}:stand`, 3, 0.4);
      advance(body, 0.6, `manifest:${id}:recover`);
    }
  }
  body.dispose();
  checkDisposed('manifest');
  console.log(`manifest: ${accepted}/${vocab.length} accepted` + (rejected.length ? `, state-rejected: ${rejected.join(',')}` : ''));
}

// 2. Rapid action switching with a few frames between commands.
{
  const body = await make('rapid');
  const sequence = [];
  for (let round = 0; round < 3; round++) {
    sequence.push(...vocab.map(v => v.id));
    sequence.push(...vocab.slice().reverse().map(v => v.id));
  }
  let rejected = 0;
  for (let i = 0; i < sequence.length; i++) {
    if (!body.do(sequence[i])) rejected++;
    body.step(FRAME);
    steps++;
    verify(body, `rapid:${i}:${sequence[i]}`, i % 8 === 0);
    if (i % 2 === 1) {
      body.step(FRAME);
      steps++;
      verify(body, `rapid:${i}:b`, false);
    }
    if (i % 37 === 0) {
      body.set({listening: i % 2 === 0, thinking: i % 3 === 0});
      body.talk();
    }
  }
  body.set({listening: false, thinking: false});
  advance(body, 2.5, 'rapid:settle');
  body.dispose();
  checkDisposed('rapid');
  console.log(`rapid: ${sequence.length} switches (${rejected} state-rejected)`);
}

// 3. Drag, drop, and a faster throw.
{
  const body = await make('drag');
  const cycles = [
    {tag: 'drag-gentle', delta: 45, spacing: 70},
    {tag: 'drag-throw', delta: 170, spacing: 40},
  ];
  for (const {tag, delta, spacing} of cycles) {
    const hit = body.layout().hit[0];
    const t0 = 1000;
    body.pointer('down', {x: hit.x, y: hit.y, t: t0});
    let last = {x: hit.x + delta * 0.3, y: hit.y - delta * 0.3};
    body.pointer('move', {...last, t: t0 + spacing});
    body.step(FRAME);
    steps++;
    verify(body, `${tag}:moved`, true);
    if (body.layout().mode !== 'drag') {
      fail(tag, `drag was not entered (mode=${body.layout().mode})`);
    }
    for (let i = 1; i <= 6; i++) {
      last = {x: hit.x + delta * (0.3 + i * 0.12), y: hit.y - delta * (0.3 + i * 0.08)};
      body.pointer('move', {...last, t: t0 + spacing + i * spacing});
      body.step(FRAME);
      steps++;
      verify(body, `${tag}:move-${i}`, i % 3 === 0);
    }
    body.pointer('up', {...last, t: t0 + spacing * 8 + 20});
    body.step(FRAME);
    steps++;
    verify(body, `${tag}:released`, true);
    if (body.layout().mode === 'drag') fail(tag, 'still in drag mode after pointer up');
    advance(body, 3.0, `${tag}:land`);
  }
  body.dispose();
  checkDisposed('drag');
  console.log('drag/drop: 2 cycles (gentle drop, throw)');
}

// 4. Sleep and wake through both poke and stand.
{
  const body = await make('sleep-wake');
  let sleepAccepted = 0;
  let standAccepted = 0;
  for (let cycle = 0; cycle < 2; cycle++) {
    if (tryDo(body, 'sleep', `sleep:${cycle}`)) sleepAccepted++;
    advance(body, 2.0, `sleep:${cycle}:rest`);
    if (cycle === 0) {
      const hit = body.layout().hit[0];
      const t = 20000 + cycle * 1000;
      body.pointer('down', {x: hit.x, y: hit.y, t});
      body.step(FRAME);
      steps++;
      verify(body, `sleep:${cycle}:press`, false);
      body.pointer('up', {x: hit.x, y: hit.y, t: t + 80});
      body.step(FRAME);
      steps++;
      verify(body, `sleep:${cycle}:poke`, true);
    } else if (tryDo(body, 'stand', `sleep:${cycle}:stand`)) {
      standAccepted++;
    }
    advance(body, 3.0, `sleep:${cycle}:wake`);
  }
  body.dispose();
  checkDisposed('sleep-wake');
  console.log(`sleep/wake: 2 cycles (sleep accepted ${sleepAccepted}, stand accepted ${standAccepted})`);
}

// 5. Dispose and rebuild repeatedly on the same host root.
{
  const rebuildCycles = 3;
  for (let cycle = 0; cycle < rebuildCycles; cycle++) {
    const body = await make(`rebuild-${cycle}`);
    const sample = Math.min(6, vocab.length);
    for (let i = 0; i < sample; i++) {
      const item = vocab[(cycle * 7 + i * 3) % vocab.length];
      body.do(item.id);
      const seconds = Number.isFinite(item.seconds) && item.seconds > 0 ? item.seconds : 0.5;
      advance(body, Math.min(0.8, seconds), `rebuild-${cycle}:${item.id}`);
    }
    body.dispose();
    checkDisposed(`rebuild-${cycle}:disposed`);
  }
  console.log(`dispose/rebuild: ${rebuildCycles} cycles`);
}

console.log('PASS dragon-stress');
console.log(JSON.stringify({
  manifestWords: vocab.length,
  rapidSwitches: vocab.length * 6,
  dragCycles: 2,
  sleepWakeCycles: 2,
  rebuildCycles: 3,
  steps,
  frameChecks,
  fullChecks,
  peakRootNodes,
  peakDocNodes,
  limits: {root: MAX_ROOT_NODES, document: MAX_DOC_NODES},
}, null, 2));
