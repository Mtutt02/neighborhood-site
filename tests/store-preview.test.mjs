/* Store link previews (src/api/store.js): pure checks, no network.
   Run: node --test tests/store-preview.test.mjs */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { slugOf, storeForSlug, previewFor, withPreview } from '../src/api/store.js';

const html = fs.readFileSync(new URL('../src/index.html', import.meta.url), 'utf8');
const hapi = { id: '402c3c81-397b-ae62-84c9-c5518bf34dfb', name: 'Hapi HibachiSD', store_kind: 'restaurant', public_area: '3085 Reynard Way, San Diego, CA', fulfillment_delivery: true, bio: 'Hibachi in San Diego. Order ahead for pickup.', avatar_url: null };
const ORIGIN = 'https://neighborhood.munchor.com';

test('slug matches the app (core.js slugOf)', () => {
  assert.equal(slugOf('Hapi HibachiSD'), 'hapihibachisd');
  assert.equal(slugOf('Café Olé!'), 'cafeole');
});

test('a slug names one store, or none', () => {
  assert.equal(storeForSlug([hapi, { id: 'x', name: 'Other' }], 'hapihibachisd'), hapi);
  assert.equal(storeForSlug([{ id: 'a', name: 'Twin' }, { id: 'b', name: 'twin!' }], 'twin'), null, 'shared slug: plain page, like the app');
  assert.equal(storeForSlug([], 'hapihibachisd'), null);
});

test('Hapi preview: its name, its line, its own 3D front, canonical share link', () => {
  const p = previewFor(hapi, ORIGIN);
  assert.equal(p.title, 'Hapi HibachiSD on Munchor');
  assert.match(p.description, /^Order from their stall in the Neighborhood\. Pickup or delivery · 3085 Reynard Way, San Diego, CA\. Hibachi in San Diego/);
  assert.equal(p.image, `${ORIGIN}/img/3d/fc-slice-rest_hapi.webp`);
  assert.ok(fs.existsSync(new URL('../src/img/3d/fc-slice-rest_hapi.webp', import.meta.url)), 'the picture exists in the site');
  assert.equal(p.url, `${ORIGIN}/hapihibachisd`);
});

test('other stores: https logo, else the app icon; pickup-only says Pickup', () => {
  assert.equal(previewFor({ id: 'z', name: 'Z', avatar_url: 'https://cdn/x.png' }, ORIGIN).image, 'https://cdn/x.png');
  assert.equal(previewFor({ id: 'z', name: 'Z', avatar_url: 'http://insecure/x.png' }, ORIGIN).image, `${ORIGIN}/icon-512.png`);
  assert.match(previewFor({ id: 'z', name: 'Z', fulfillment_delivery: false }, ORIGIN).description, /\. Pickup\./);
});

test('head rewrite: one title, one description, one set of og tags, HTML escaped, body untouched', () => {
  const out = withPreview(html, previewFor({ ...hapi, name: 'A <b>"x"</b>' }, ORIGIN));
  assert.equal((out.match(/<title>/g) || []).length, 1);
  assert.match(out, /<title>A &lt;b&gt;&quot;x&quot;&lt;\/b&gt; on Munchor<\/title>/);
  assert.equal((out.match(/<meta name="description"/g) || []).length, 1);
  assert.equal((out.match(/property="og:title"/g) || []).length, 1, 'site-wide og tags replaced, not doubled');
  assert.equal((out.match(/property="og:image"/g) || []).length, 1);
  assert.ok(!/<b>"x"<\/b>/.test(out), 'no raw HTML from store data');
  assert.equal(out.slice(out.indexOf('<body>')), html.slice(html.indexOf('<body>')), 'the app page itself is unchanged');
});

test('no "Food Hall" left in the home-screen name', () => {
  assert.ok(!/content="Food Hall"/.test(html));
  const m = JSON.parse(fs.readFileSync(new URL('../src/manifest.webmanifest', import.meta.url), 'utf8'));
  assert.ok(!/Food Hall/.test(m.name + m.short_name));
});

test('never serves a page that is not the app (e.g. a login wall): redirects to the app route instead', async () => {
  const { default: handler } = await import('../src/api/store.js');
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response('<!DOCTYPE html><html><head><title>Login – Vercel</title></head><body>log in</body></html>', { status: 200 });
  try {
    const r = await handler(new Request('https://x.example/api/store?slug=hapihibachisd'));
    assert.equal(r.status, 302);
    assert.equal(r.headers.get('location'), 'https://x.example/#/s/hapihibachisd');
  } finally { globalThis.fetch = realFetch; }
});
