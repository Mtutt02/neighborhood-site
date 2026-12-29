/* Dish lead time (hub munchor #1526): mocked-backend end-to-end test of the notice label, the cart date and the blocked too-soon checkout.
   Nothing here touches the real Munchor backend: every supabase call (catalog, wallet, orders, edge functions) is answered
   by this file, so it can never place an order or move money.
   Run:  PW=/path/to/node_modules/playwright-core CHROME=/path/to/chrome node tests/notice.e2e.mjs
   Optional: SHOTS=dir to save 390px light+dark screenshots. Serves src/ with the same headers as vercel.json (so CSP breaks show up). */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const SRC = process.env.SRC_DIR || path.join(here, '..', 'src');
const PW = process.env.PW || 'playwright-core';
const { chromium } = createRequire(import.meta.url)(PW);
const SHOTS = process.env.SHOTS || '';
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });

/* ---------- static server with vercel.json headers ---------- */
const vj = JSON.parse(fs.readFileSync(path.join(SRC, 'vercel.json'), 'utf8'));
const allHeaders = Object.fromEntries((vj.headers.find(h => h.source === '/(.*)')?.headers || []).map(h => [h.key, h.value]));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.mp4': 'video/mp4', '.svg': 'image/svg+xml' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p === '/') p = '/index.html';
  const f = path.join(SRC, p);
  if (!f.startsWith(SRC) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404, allHeaders); return res.end('nf'); }
  res.writeHead(200, { ...allHeaders, 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}`;

/* ---------- fixtures ---------- */
const LIVE_URL = 'https://ubqtmlgvcyqjvdzljslh.supabase.co';
const U = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const SHOP = U(1), CAKE = U(11), BOX = U(12), COOKIE = U(13), USER = U(99), ORDER = U(500);
const store = (id, name) => ({ id, owner_id: U(77), name, bio: 'Test fixture bakery', location_reveal: 'public', store_kind: 'restaurant', store_types: ['bakery'], food_categories: ['Baked Goods'], avatar_url: '', public_area: 'Durham, NC', public_lat: 35.99, public_lng: -78.9, is_sample: false, fulfillment_pickup: true, fulfillment_delivery: false });
const product = (id, store_id, name, description, price_cents) => ({ id, store_id, name, description, price_cents, image_url: null, available: true, unavailable_until: null, option_groups: [], preorder: false, sort_order: 1, category: 'Cakes', menu_id: null });
const CATALOG = {
  stores: [store(SHOP, 'Fixture Bakery')],
  products: [
    product(CAKE, SHOP, 'Celebration Cake (8-inch)', 'Two layers, your flavor and colors. 48 hours notice.', 6500),   /* notice only in the text: the fallback */
    product(BOX, SHOP, 'Wedding Cookie Box', 'Boxed and ribboned.', 9000),                                           /* notice from the column */
    product(COOKIE, SHOP, 'Cookie', 'Baked this morning. Dough rested 24 hours ahead, made 2 days in advance.', 300),                                                      /* no notice */
  ],
  notice: [{ id: BOX, notice_hours: 72 }],
};
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const FAR = Math.floor(Date.now() / 1000) + 86400 * 365;
const jwt = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: USER, role: 'authenticated', exp: FAR, email: 'buyer@example.com' })}.sig`;
const SESSION = { access_token: jwt, refresh_token: 'r', expires_in: 31536000, expires_at: FAR, token_type: 'bearer', user: { id: USER, aud: 'authenticated', role: 'authenticated', email: 'buyer@example.com', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' } };
const LEGAL = [{ doc: 'terms', version: '2026-08-24' }, { doc: 'privacy', version: '2026-08-31' }, { doc: 'foodhall_safety', version: '2026-07-12' }];

/* ---------- harness ---------- */
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
let pass = 0, fail = 0; const failures = [];
const ok = (cond, msg) => { if (cond) { pass++; console.log('  ok  ' + msg); } else { fail++; failures.push(msg); console.log('  FAIL ' + msg); } };

async function open(scn) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: scn.scheme || 'light' });
  const page = await ctx.newPage();
  const calls = [], problems = [];
  page.on('pageerror', e => problems.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|ERR_FAILED/.test(m.text())) problems.push('console: ' + m.text()); if (/Content Security Policy/i.test(m.text())) problems.push('CSP: ' + m.text()); });
  await page.addInitScript(([signedIn, session, tray]) => {
    if (signedIn) localStorage.setItem('munchor_hub_auth', JSON.stringify(session));
    if (tray) localStorage.setItem('munchor_foodhall_tray', JSON.stringify(tray));
    localStorage.setItem('munchor_foodhall_seen', '1'), localStorage.setItem('munchor_nb_welcome_v1', '1');
  }, [!!scn.signedIn, SESSION, scn.tray || {}]);
  const j = (route, status, body, delayMs = 0) => new Promise(r => setTimeout(r, delayMs)).then(() => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) }));
  await page.route(/supabase\.co\//, async route => {
    const req = route.request(), url = new URL(req.url()), p = url.pathname, m = req.method();
    if (m === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
    if (p.endsWith('/rest/v1/stores') && /accepts_mobucks/.test(url.search)) return j(route, 200, []);
    if (p.endsWith('/rest/v1/stores')) return j(route, 200, CATALOG.stores);
    if (p.endsWith('/rest/v1/stores_public')) return j(route, 200, /select=id&|select=id,name,bio/.test(url.search) && /name,bio/.test(url.search) ? CATALOG.stores : []);
    if (p.endsWith('/rest/v1/products')) {
      if (/preorder_ready_at/.test(url.search)) return j(route, 400, { code: '42703', message: 'column products.preorder_ready_at does not exist' });   /* what prod answers today: the client must carry on */
      if (/notice_hours/.test(url.search)) { calls.push({ fn: 'notice-read' }); return scn.noColumn ? j(route, 400, { code: '42703', message: 'column products.notice_hours does not exist' }) : j(route, 200, CATALOG.notice); }
      if (/is_package/.test(url.search)) return j(route, 200, []);
      return j(route, 200, CATALOG.products);
    }
    if (p.endsWith('/rest/v1/legal_acceptances')) return j(route, 200, LEGAL);
    if (p.endsWith('/rest/v1/rpc/store_statuses')) return j(route, 200, { [SHOP]: { pickup: { accepting: true, timezone: 'America/New_York' } } });
    if (p.includes('/rest/v1/')) return j(route, 200, []);
    if (p.includes('/auth/v1/')) return j(route, 200, SESSION.user);
    if (p.endsWith('/functions/v1/stripe-order-checkout')) {
      const body = JSON.parse(req.postData() || '{}'); calls.push({ fn: 'stripe-order-checkout', body });
      if (body.action === 'create') {
        /* the same rule the real function enforces, so the wiring (pickupTime is sent) is what is under test */
        const need = body.lines.some(l => l.productId === BOX) ? 72 : body.lines.some(l => l.productId === CAKE) ? 48 : 0;
        if (need && !(Date.parse(body.pickupTime) >= Date.now() + need * 3600e3 - 120e3)) return j(route, 422, { error: `An item in your cart needs ${need} hours notice.`, code: 'notice_required', noticeHours: need });
        return j(route, 200, { order: { orderId: ORDER, subtotalCents: 6500, feeCents: 400, taxCents: 0, tipCents: 0, deliveryFeeCents: 0, totalCents: 6900, balanceCents: 0 } });
      }
      if (body.action === 'checkout') return j(route, 200, { clientSecret: 'pi_secret_x', amount: 6900 });
      return j(route, 200, {});
    }
    calls.push({ fn: 'UNMOCKED ' + m + ' ' + p }); return j(route, 200, []);
  });
  await page.route(/^https?:\/\/(?!127\.0\.0\.1|[^/]*supabase\.co|fonts\.(googleapis|gstatic)\.com)/, r => r.abort());
  await page.goto(BASE + (scn.url || '/#/tray'), { waitUntil: 'domcontentloaded' });
  await page.waitForSelector(scn.wait || '[data-pay]', { timeout: 15000 }).catch(async e => { console.log('HASH', await page.evaluate(() => location.hash), (await page.evaluate(() => document.body.innerText)).slice(0, 600)); if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'debug.png') }); throw e; });
  return { ctx, page, calls, problems, close: () => ctx.close() };
}
const until = async (page, fn, arg, timeout = 6000) => { const t0 = Date.now(); for (;;) { if (await page.evaluate(fn, arg)) return true; if (Date.now() - t0 > timeout) throw new Error('timeout waiting for: ' + fn); await new Promise(r => setTimeout(r, 60)); } };
const shot = async (page, name) => { if (!SHOTS) return; await until(page, () => { const sp = document.getElementById('splash'); return !sp || sp.classList.contains('gone'); }, null, 6000); await new Promise(r => setTimeout(r, 700)); await page.screenshot({ path: path.join(SHOTS, name + '.png') }); };
const txt = async (page, sel) => (await page.locator(sel).first().innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
const noUnmocked = (calls, label) => ok(!calls.some(c => c.fn.startsWith('UNMOCKED')), `${label}: no unmocked backend call (${calls.filter(c => c.fn.startsWith('UNMOCKED')).map(c => c.fn).join(',') || 'none'})`);
const STALL = `#/stall/live_${SHOP}`, PAY = `[data-pay="live_${SHOP}"]`, WHEN = `#when_${SHOP}`;
const TRAY = { ['lp_' + CAKE]: 1 };
const creates = calls => calls.filter(c => c.fn === 'stripe-order-checkout' && c.body.action === 'create');

for (const scheme of ['light', 'dark']) {
  console.log(`shop page (${scheme})`);
  { const t = await open({ scheme, url: '/' + STALL, wait: '.r3m-row', tray: {} });
    const rows = await t.page.locator('.r3m-row').allTextContents();
    const row = n => rows.find(r => r.includes(n)) || '';
    ok(/Order 48 hrs ahead/.test(await t.page.locator('.r3-top:has(.r3m-name)').textContent()), 'dish card (cake, notice only in its description) shows "Order 48 hrs ahead"');
    ok(/Order 48 hrs ahead/.test(row('Celebration Cake')), 'menu row: cake shows "Order 48 hrs ahead"');
    ok(/Order 72 hrs ahead/.test(row('Wedding Cookie Box')), 'menu row: box (notice from the column) shows "Order 72 hrs ahead"');
    ok(rows.filter(r => /hrs ahead/.test(r)).length === 2, 'exactly the two notice dishes carry a notice (a plain cookie does not)');
    await t.page.getByText('Skip', { exact: true }).first().click({ timeout: 1500 }).catch(() => {});
    await shot(t.page, `01-shop-notice-${scheme}`);
    ok(t.problems.length === 0, 'no console/CSP errors: ' + t.problems.join(' | ')); noUnmocked(t.calls, 'shop'); await t.close(); }

  console.log(`cart (${scheme})`);
  { const t = await open({ scheme, signedIn: true, tray: TRAY });
    ok(/needs 48 hours notice/.test(await txt(t.page, '.fh-notice-box')), 'cart warns the cake needs 48 hours notice');
    ok(await t.page.locator(WHEN).count() === 1, 'cart asks for a pickup date and time');
    const min = await t.page.locator(WHEN).getAttribute('min'), minMs = new Date(min).getTime();
    ok(Math.abs(minMs - (Date.now() + 48 * 3600e3)) < 5 * 60e3, 'the picker starts 48 hours out (' + min + ')');
    await t.page.locator(PAY).scrollIntoViewIfNeeded(); await shot(t.page, `02-cart-warning-${scheme}`);
    /* no date at all */
    await t.page.locator(PAY).click();
    ok(/Pick a pickup date/.test(await txt(t.page, '.fh-werr')), 'no date: checkout is refused with a reason');
    ok(creates(t.calls).length === 0, 'no date: no order was created');
    /* a date 15 minutes out */
    await t.page.locator(WHEN).evaluate(el => { const d = new Date(Date.now() + 15 * 60e3), p = n => String(n).padStart(2, '0'); el.value = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; el.dispatchEvent(new Event('change', { bubbles: true })); });
    await t.page.locator(PAY).click();
    ok(/too soon/.test(await txt(t.page, '.fh-werr')), 'too-soon date: checkout is blocked with a reason');
    ok(creates(t.calls).length === 0, 'too-soon date: no order was created');
    await t.page.locator('.fh-werr').scrollIntoViewIfNeeded(); await shot(t.page, `03-cart-too-soon-blocked-${scheme}`);
    noUnmocked(t.calls, 'cart blocked'); ok(t.problems.length === 0, 'no console/CSP errors: ' + t.problems.join(' | ')); await t.close(); }
}

console.log('cart: far enough date goes through, carrying pickupTime');
{ const t = await open({ signedIn: true, tray: TRAY });
  await t.page.locator(WHEN).evaluate(el => { const d = new Date(Date.now() + 72 * 3600e3), p = n => String(n).padStart(2, '0'); el.value = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; el.dispatchEvent(new Event('change', { bubbles: true })); });
  await t.page.locator(PAY).click();
  await until(t.page, () => !!document.querySelector('.fh-pay, [data-pay]'), null, 4000);
  await new Promise(r => setTimeout(r, 800));
  const c = creates(t.calls);
  ok(c.length === 1, 'one order created (' + c.length + ')');
  ok(c[0] && Date.parse(c[0].body.pickupTime) >= Date.now() + 47.9 * 3600e3, 'create carries pickupTime >= 48h out: ' + (c[0] && c[0].body.pickupTime));
  noUnmocked(t.calls, 'far date'); await t.close(); }

console.log('cart: signed out is blocked the same way, before sign-in');
{ const t = await open({ signedIn: false, tray: TRAY });
  await t.page.locator(PAY).click();
  ok(/Pick a pickup date/.test(await txt(t.page, '.fh-werr')), 'signed out, no date: refused with the reason');
  ok(creates(t.calls).length === 0, 'signed out: no order call'); await t.close(); }

console.log('cart: a plain dish has no date, no warning');
{ const t = await open({ signedIn: true, tray: { ['lp_' + COOKIE]: 1 } });
  ok(await t.page.locator('.fh-notice-box').count() === 0, 'no notice box for a cookie');
  await t.page.locator(PAY).click(); await new Promise(r => setTimeout(r, 800));
  const c = creates(t.calls);
  ok(c.length === 1 && c[0].body.pickupTime === undefined, 'cookie order is created with no pickupTime (unchanged behaviour)'); await t.close(); }

console.log('database without notice_hours (migration 0570 not applied): description still covers the cake');
{ const t = await open({ noColumn: true, url: '/' + STALL, wait: '.r3m-row', tray: {} });
  const rows = await t.page.locator('.r3m-row').allTextContents();
  ok(/Order 48 hrs ahead/.test(rows.find(r => r.includes('Celebration Cake')) || ''), 'cake still shows "Order 48 hrs ahead"');
  ok(!/hrs ahead/.test(rows.find(r => r.includes('Wedding Cookie Box')) || ''), 'box (column only) shows nothing, no crash');
  ok(t.problems.length === 0, 'no console errors: ' + t.problems.join(' | ')); await t.close(); }

await browser.close(); server.close();
console.log(`\n${pass} passed, ${fail} failed`); if (fail) { console.log(failures.join('\n')); process.exit(1); }
