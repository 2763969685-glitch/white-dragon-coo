// Rebuild or check the import ZIP without touching an installed Coopanion instance.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, readdirSync, lstatSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { unzipSync, zipSync } from 'fflate';
import * as source from '../white-dragon-coo/figure.js';

const dir = 'white-dragon-coo';
const read = name => readFileSync(dir + '/' + name);
const manifest = JSON.parse(read('figure.json'));
assert.equal(manifest.id, dir);
assert.equal(manifest.version, JSON.parse(readFileSync('package.json')).version);
assert.equal(manifest.entry, 'figure.js');
assert.equal(typeof source[manifest.export], 'function');
assert.equal(manifest.api, 2);
assert.equal(manifest.manifest, 2);
const art = source.images.map(name => name + '.webp');
assert(art.includes(manifest.thumb));
const allowed = ['figure.json', 'figure.js', 'CREDITS.md', 'LICENSE.md', ...art];
assert.deepEqual(readdirSync(dir).sort(), [...allowed].sort());
const files = {};
for (const file of allowed) {
  assert(!file.includes('/') && !file.includes('\\') && lstatSync(dir + '/' + file).isFile());
  files[file] = read(file);
  if (art.includes(file)) {
    assert.equal(files[file].toString('ascii', 8, 12), 'WEBP', file);
    assert(files[file][20] & 16, 'Expected transparency in ' + file);
  }
}
const words = manifest.vocab.map(w => w.id);
assert.equal(new Set(words).size, words.length);
for (const name of Object.keys(source.programs)) {
  assert(words.includes(name));
  assert(source.durations[name] > 0);
}
assert.deepEqual(manifest.moves.map(x => x.id).sort(), Object.keys(source.destinations).sort());
const path = 'dist/WhiteDragon-Coo.zip';
if (!process.argv.includes('--verify')) {
  mkdirSync('dist', {recursive: true});
  const epoch = new Date(2026,11,15,0,0,0);
  writeFileSync(path, zipSync(files, {level: 6, mtime: epoch}));
}
const bytes = readFileSync(path);
const contents = unzipSync(bytes);
assert.deepEqual(Object.keys(contents).sort(), [...allowed].sort());
for (const file of allowed) assert(files[file].equals(contents[file]), file);
console.log('Verified', allowed.length, 'files,', art.length, 'sprites,', words.length, 'actions and expressions');
console.log(createHash('sha256').update(bytes).digest('hex'), path);
