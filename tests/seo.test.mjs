import { test } from 'node:test';
import assert from 'node:assert/strict';
import { storeJsonLd, withSeo, placeOf, robotsTxt, sitemapXml, llmsTxt, listable, AI_BOTS, ldScript } from '../src/api/_seo.js';
const S = (o = {}) => ({ id: 'a1', name: 'Kabob Stop', bio: 'Kabobs & wraps', store_kind: 'restaurant', store_types: ['restaurant'], food_categories: ['Mediterranean'], public_area: '12 Oak St, Richmond', location_reveal: 'on_ready', is_active: true, ...o });
const P = [{ name: 'Platter', price_cents: 1399, category: 'Mains', description: 'Rice <b>x</b>', available: true }, { name: 'Free', price_cents: 0 }, { name: 'Nul', price_cents: null }];
test('json-ld menu, zero/null price rows dropped, no street for private', () => {
  const ld = storeJsonLd(S(), P, 'https://n/kabobstop');
  assert.equal(ld['@type'], 'Restaurant'); assert.equal(ld.address, undefined); assert.equal(ld.areaServed, undefined);
  const it = ld.hasMenu.hasMenuSection[0].hasMenuItem; assert.equal(it.length, 1); assert.equal(it[0].offers.price, '13.99');
  assert.equal(placeOf(S({ public_area: 'Durham, NC' })), 'Durham, NC');
  assert.equal(placeOf(S({ public_area: '3085 Reynard Way, San Diego, CA', location_reveal: 'public' })), '3085 Reynard Way, San Diego, CA');
});
test('withSeo: head ld+json, noscript menu escaped, $& literal, app markup intact', () => {
  const html = '<html><head></head><body><div id="app"></div>\n<div class="toast" id="toast"></div></body></html>';
  const out = withSeo(html, S({ name: "A </script> $& $' Grill" }), P, 'https://n/a');
  assert.equal((out.match(/ld\+json/g) || []).length, 1); assert.ok(out.includes('<noscript><main><h1>A &lt;/script&gt; $&amp; $&#39; Grill</h1>'));
  assert.ok(out.includes('Rice &lt;b&gt;x&lt;/b&gt;')); assert.equal((out.match(/<\/body>/g) || []).length, 1); assert.ok(out.includes('<div class="toast" id="toast"'));
  const inner = ldScript({ a: '</script>' }).replace(/^<script[^>]*>/, '').replace(/<\/script>$/, ''); assert.ok(!inner.includes('</script'));
});
test('robots names every AI bot; sitemap + llms list unique-slug stores only', () => {
  const r = robotsTxt('https://n'); for (const b of AI_BOTS) assert.ok(r.includes(`User-agent: ${b}\nAllow: /\n`)); assert.ok(r.includes('Sitemap: https://n/sitemap.xml'));
  const st = [S(), S({ id: 'b', name: 'Twin' }), S({ id: 'c', name: 'twin!' }), S({ id: 'd', name: 'Demo Cafe' }), S({ id: 'e', name: 'Hid', hidden: true })];
  assert.deepEqual(listable(st).map(s => s.id), ['a1']);
  assert.ok(sitemapXml('https://n', st).includes('<loc>https://n/kabobstop</loc>')); assert.ok(!sitemapXml('https://n', st).includes('twin'));
  assert.ok(llmsTxt('https://n', st, [{ store_id: 'a1', name: 'Platter', price_cents: 1399 }]).includes('Platter $13.99'));
});
