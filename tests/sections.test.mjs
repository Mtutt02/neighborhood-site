/* Owner-settings rendering helpers (src/hood-sections.js) and the core.js wiring. Run: node --test tests/sections.test.mjs */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
globalThis.window = {};
const { normalize, plan } = require('../src/hood-sections.js');
const core = fs.readFileSync(new URL('../src/core.js', import.meta.url), 'utf8');
const views = fs.readFileSync(new URL('../src/views.js', import.meta.url), 'utf8');
const html = fs.readFileSync(new URL('../src/index.html', import.meta.url), 'utf8');

test('null, empty or unknown settings keep the default page', () => {
  assert.equal(normalize(null), null);
  assert.equal(normalize([]), null);
  assert.equal(normalize(['nope']), null);
  assert.equal(plan(null, ['packages', 'menu']), null);
});
test('known keys keep the owner order, drop repeats and unknowns', () => {
  assert.deepEqual(normalize(['menu', 'packages', 'menu', 'x']), ['menu', 'packages']);
});
test('a section the owner left out is hidden; present ones follow the list', () => {
  assert.deepEqual(plan(['menu', 'packages'], ['packages', 'shop', 'feed', 'menu']), { order: ['menu', 'packages'], hide: ['shop', 'feed'] });
});
test('sections not on this page are ignored, not invented', () => {
  assert.deepEqual(plan(['feed', 'menu', 'packages'], ['packages']), { order: ['packages'], hide: [] });
});
test('core.js reads storefront_sections and the dish video; views draws the clip', () => {
  assert.match(core, /stores_public\?select=[^`]*storefront_sections/);
  assert.match(core, /sections:Array\.isArray\(s\.storefront_sections\)/);
  assert.match(core, /image_url,video_url,available/);
  assert.match(core, /video:\/\\\.\(mp4\|webm\)/);
  assert.match(views, /class="hv-clip" src="\$\{esc\(d\.video\)\}"/);
});
test('hood-sections.js is loaded after hood-video.js', () => {
  assert.ok(html.indexOf('hood-sections.js') > html.indexOf('hood-video.js'));
});
