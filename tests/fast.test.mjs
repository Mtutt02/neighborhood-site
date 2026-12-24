/* Fewer taps, catering words, Request a quote (src/hood-fast.js + core.js/booking.js wiring). Run: node --test tests/fast.test.mjs */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
globalThis.window = {};
const { isCaterer, wantsQuote, label, packagesFirst } = require('../src/hood-fast.js');
const rd = f => fs.readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');
const UUID = '494cf4d9-04c2-451b-acef-cfa484374712';
const cat = { live: true, liveId: UUID, packages: [{ soldOut: false }] };

test('a live kitchen with an open package is a caterer; sold-out or none is not', () => {
  assert.equal(isCaterer(cat), true);
  assert.equal(isCaterer({ ...cat, packages: [{ soldOut: true }] }), false);
  assert.equal(isCaterer({ live: true, packages: [] }), false);
  assert.equal(isCaterer(null), false);
});
test('Plates becomes Catering packages for caterers only, other words stay', () => {
  assert.equal(label('Plates', cat), 'Catering packages');
  assert.equal(label('Bowls', cat), 'Bowls');
  assert.equal(label('Plates', { live: true, packages: [] }), 'Plates');
});
test('Request a quote shows only when the owner switch is on, the store is live and the id is real', () => {
  assert.equal(wantsQuote({ ...cat, acceptsQuotes: true }), true);
  assert.equal(wantsQuote({ ...cat, acceptsQuotes: false }), false);
  assert.equal(wantsQuote({ ...cat }), false);
  assert.equal(wantsQuote({ ...cat, acceptsQuotes: 'true' }), false);
  assert.equal(wantsQuote({ live: false, liveId: UUID, acceptsQuotes: true }), false);
  assert.equal(wantsQuote({ live: true, liveId: 'x', acceptsQuotes: true }), false);
});
test('packages are only lifted when they are first among the showing sections', () => {
  assert.equal(packagesFirst([{ k: '' }, { k: 'packages' }, { k: 'feed' }]), true);
  assert.equal(packagesFirst([{ k: 'menu' }, { k: 'packages' }]), false);
  assert.equal(packagesFirst([{ k: 'packages', hidden: true }, { k: 'feed' }]), false);
});
test('wiring: core asks for the switch fail-open, the form takes pid quote, the script is loaded', () => {
  const core = rd('core.js'), bk = rd('booking.js'), html = rd('index.html');
  assert.match(core, /accepts_quote_requests=eq\.true[^\n]*\.catch\(\(\)=>\[\]\)/);
  assert.match(core, /st\.acceptsQuotes=quoting\.has/);
  assert.match(bk, /pid==='quote'\?\(st&&st\.acceptsQuotes\?QUOTE:null\)/);
  assert.match(bk, /Quote request: a custom quote/);
  assert.match(html, /hood-fast\.js\?v=h[0-9a-f]{8}/);
});
