/* Seller deals and codes in the Neighborhood tray (hub munchor #1547): mocked-backend end-to-end run + 390px light/dark screenshots.
   Nothing here touches the real Munchor backend: every supabase call (REST, RPC, edge fn) is answered by this file, so it can never place an order or move money.
   Run:  PW=/path/to/node_modules/playwright-core CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" SHOTS=dir node tests/deals.e2e.mjs
   Serves src/ with the same headers as vercel.json (so CSP breaks show up). */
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
const U = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const SHOP = U(1), DISH = U(11), USER = U(99), SPECIAL = U(700), ORDER = U(500);
const STORE_NAME = 'Fixture Kitchen';
const store = { id: SHOP, owner_id: U(77), name: STORE_NAME, bio: 'Test fixture kitchen', location_reveal: 'public', store_kind: 'restaurant', store_types: ['restaurant'], food_categories: ['Soul Food'], avatar_url: '', public_area: 'Durham, NC', public_lat: 35.99, public_lng: -78.9, is_sample: false, fulfillment_pickup: true, fulfillment_delivery: false };
const product = { id: DISH, store_id: SHOP, name: 'Peach Cobbler Tray', description: 'Warm, with a scoop of vanilla.', price_cents: 1200, image_url: null, available: true, unavailable_until: null, option_groups: [], preorder: false, sort_order: 1, category: 'Dessert', menu_id: null };
const special = { id: SPECIAL, store_id: SHOP, title: 'Cobbler Monday', code: null, active: true, kind: 'percent', value_bps: 2500, value_cents: null, applies_to: 'products', product_ids: [DISH], menu_id: null, min_subtotal_cents: 0, first_order_only: false, starts_at: null, ends_at: null, daily_start: null, daily_end: null, days_of_week: null, time_zone: 'America/New_York' };
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const FAR = Math.floor(Date.now() / 1000) + 86400 * 365;
const jwt = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: USER, role: 'authenticated', exp: FAR, email: 'buyer@example.com' })}.sig`;
const SESSION = { access_token: jwt, refresh_token: 'r', expires_in: 31536000, expires_at: FAR, token_type: 'bearer', user: { id: USER, aud: 'authenticated', role: 'authenticated', email: 'buyer@example.com', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' } };
const LEGAL = [{ doc: 'terms', version: '2026-08-24' }, { doc: 'privacy', version: '2026-08-31' }, { doc: 'foodhall_safety', version: '2026-07-12' }];

/* the mocked quote_store_promotions: 2 x $12.00 = $24.00; the special is 25% off = $6.00; codes below */
const SUB = 2400, SPECIAL_LINE = { title: 'Cobbler Monday', cents: 600, sponsor: 'store', automatic: true, promotionId: SPECIAL };
function quote(code) {
  if (!code) return { ok: true, lines: [SPECIAL_LINE], discountCents: 600, feeCents: 150, taxCents: 0, totalCents: SUB - 600 + 150, sponsor: 'store' };
  if (code === 'SAVE5') return { ok: true, lines: [SPECIAL_LINE, { title: 'Welcome $5', code: 'SAVE5', cents: 500, sponsor: 'store', automatic: false }], discountCents: 1100, feeCents: 150, taxCents: 0, totalCents: SUB - 1100 + 150, sponsor: 'store' };
  if (code === 'OLD10') return { ok: false, error: { code: 'expired', message: 'That code has expired.' }, lines: [], discountCents: 0 };
  if (code === 'BIG50') return { ok: false, error: { code: 'min_not_met', message: 'Add $26.00 more to use that code (minimum $50.00).' }, lines: [], discountCents: 0 };
  return { ok: false, error: { code: 'not_found', message: `That code doesn’t work at ${STORE_NAME}.` }, lines: [], discountCents: 0 };
}

/* ---------- harness ---------- */
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
let pass = 0, fail = 0; const failures = [];
const ok = (cond, msg) => { if (cond) { pass++; console.log('  ok  ' + msg); } else { fail++; failures.push(msg); console.log('  FAIL ' + msg); } };
const allProblems = [];

async function open(scheme) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: scheme });
  const page = await ctx.newPage();
  const calls = [], problems = [];
  page.on('pageerror', e => problems.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') problems.push('console: ' + m.text().slice(0, 300)); });
  page.on('requestfailed', r => problems.push('requestfailed: ' + r.url().slice(0, 120) + ' ' + (r.failure() || {}).errorText));
  await page.addInitScript(([session, tray]) => {
    localStorage.setItem('munchor_hub_auth', JSON.stringify(session));
    localStorage.setItem('munchor_foodhall_tray', JSON.stringify(tray));
    localStorage.setItem('munchor_foodhall_seen', '1'), localStorage.setItem('munchor_nb_welcome_v1', '1');
  }, [SESSION, { ['lp_' + DISH]: 2 }]);
  const j = (route, status, body) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
  await page.route(/supabase\.co\//, async route => {
    const req = route.request(), url = new URL(req.url()), p = url.pathname, m = req.method();
    if (m === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
    if (p.endsWith('/rest/v1/stores') && /accepts_mobucks/.test(url.search)) return j(route, 200, []);
    if (p.endsWith('/rest/v1/stores')) return j(route, 200, [store]);
    if (p.endsWith('/rest/v1/stores_public')) return j(route, 200, /name,bio/.test(url.search) ? [store] : []);
    if (p.endsWith('/rest/v1/store_promotions')) { calls.push({ fn: 'store_promotions' }); return j(route, 200, [special]); }
    if (p.endsWith('/rest/v1/rpc/quote_store_promotions')) { const b = JSON.parse(req.postData() || '{}'); calls.push({ fn: 'quote', code: b.p_code }); return j(route, 200, quote(b.p_code)); }
    if (p.endsWith('/rest/v1/products')) {
      if (/preorder_ready_at/.test(url.search)) return j(route, 400, { code: '42703', message: 'column does not exist' });
      if (/notice_hours/.test(url.search)) return j(route, 200, []);
      if (/is_package/.test(url.search)) return j(route, 200, []);
      return j(route, 200, [product]);
    }
    if (p.endsWith('/rest/v1/legal_acceptances')) return j(route, 200, LEGAL);
    if (p.endsWith('/rest/v1/rpc/store_statuses')) return j(route, 200, { [SHOP]: { pickup: { accepting: true, timezone: 'America/New_York' } } });
    if (p.includes('/rest/v1/')) return j(route, 200, []);
    if (p.includes('/auth/v1/')) return j(route, 200, SESSION.user);
    if (p.endsWith('/functions/v1/stripe-order-checkout')) {
      const body = JSON.parse(req.postData() || '{}'); calls.push({ fn: 'stripe-order-checkout', body });
      if (body.action === 'create') return j(route, 200, { order: { orderId: ORDER, subtotalCents: SUB, feeCents: 150, taxCents: 0, tipCents: 0, deliveryFeeCents: 0, totalCents: 1450, balanceCents: 0 } });
      return j(route, 200, {});
    }
    calls.push({ fn: 'UNMOCKED ' + m + ' ' + p }); return j(route, 200, []);
  });
  await page.route(/^https?:\/\/(?!127\.0\.0\.1|[^/]*supabase\.co|fonts\.(googleapis|gstatic)\.com)/, r => r.abort());
  await page.goto(BASE + '/#/tray', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-pay]', { timeout: 15000 });
  return { ctx, page, calls, problems };
}
const settle = async page => { await page.waitForFunction(() => { const sp = document.getElementById('splash'); return !sp || sp.classList.contains('gone'); }, null, { timeout: 6000 }).catch(() => {}); await new Promise(r => setTimeout(r, 700)); };
const shot = async (page, name) => { if (!SHOTS) return; await settle(page); await page.screenshot({ path: path.join(SHOTS, name + '.png') }); };
const txt = async (page, sel) => (await page.locator(sel).first().innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
const overflow = page => page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));

for (const scheme of ['light', 'dark']) {
  console.log(`tray deals (${scheme})`);
  const t = await open(scheme), { page } = t;
  /* 1: the automatic special: was $X + Paid by <store> */
  await page.waitForSelector('.fh-dl', { timeout: 8000 }).catch(() => {});
  ok(/Cobbler Monday/.test(await txt(page, '.fh-deals')) && /Paid by Fixture Kitchen/.test(await txt(page, '.fh-deals')), 'special shows its title and "Paid by Fixture Kitchen"');
  ok(/−\$6\.00/.test(await txt(page, '.fh-dl')), 'special shows −$6.00');
  ok(/\$9\.00\s*\$12\.00/.test(await txt(page, '.ln')) && await page.locator('.fh-was').count() === 1, 'dish line shows $9.00 with struck "was $12.00"');
  ok(/\$18\.00\+/.test(await txt(page, '[data-pay]')), 'pay button shows food minus deal ($18.00+)');
  await page.locator('.fh-deals').scrollIntoViewIfNeeded(); await page.evaluate(() => window.scrollBy(0, -120));
  await shot(page, `01-tray-special-was-paid-by-${scheme}`);
  /* 2: invalid codes */
  const input = page.locator('.fh-promo .input');
  await input.fill('old10'); await page.locator('.fh-promo .btn').click();
  await page.waitForSelector('.fh-err[role=alert]', { timeout: 5000 });
  ok(/That code has expired/.test(await txt(page, '.fh-err[role=alert]')), 'expired code: refusal says "That code has expired."');
  await page.locator('.fh-promo').scrollIntoViewIfNeeded(); await page.evaluate(() => window.scrollBy(0, -200));
  await shot(page, `02-tray-code-expired-${scheme}`);
  await page.locator('.fh-promo .input').fill('big50'); await page.locator('.fh-promo .btn').click();
  await page.waitForFunction(() => /minimum/.test(document.querySelector('.fh-err[role=alert]')?.textContent || ''), null, { timeout: 5000 });
  ok(/Add \$26\.00 more.*minimum \$50\.00/.test(await txt(page, '.fh-err[role=alert]')), 'min-not-met code: refusal names the gap and the minimum');
  ok(await page.locator('.fh-promoon').count() === 0, 'refused code is not left applied');
  await page.locator('.fh-promo').scrollIntoViewIfNeeded(); await page.evaluate(() => window.scrollBy(0, -200));
  await shot(page, `03-tray-code-min-not-met-${scheme}`);
  /* 3: valid code */
  await page.locator('.fh-promo .input').fill('save5'); await page.locator('.fh-promo .btn').click();
  await page.waitForSelector('.fh-promoon', { timeout: 5000 });
  ok(/SAVE5/.test(await txt(page, '.fh-promoon')) && /−\$5\.00/.test(await txt(page, '.fh-promoon')), 'valid code shows applied chip with −$5.00');
  ok(/Welcome \$5 · SAVE5/.test(await txt(page, '.fh-deals')), 'code appears as a deal line');
  ok(/\$13\.00\+/.test(await txt(page, '[data-pay]')), 'pay button shows $13.00+ with both deals');
  ok(!/minimum \$50|has expired/.test(await txt(page, 'body')), 'old refusal cleared once a code applies');
  await page.locator('.fh-promoon').scrollIntoViewIfNeeded(); await page.evaluate(() => window.scrollBy(0, -260));
  await shot(page, `04-tray-code-applied-${scheme}`);
  const ov = await overflow(page); ok(ov.sw <= ov.cw, `no horizontal overflow at 390px (${ov.sw} vs ${ov.cw})`);
  /* 4: pay sends the code + expected discount */
  await page.locator('[data-pay]').click();
  await new Promise(r => setTimeout(r, 800));
  const cr = t.calls.find(c => c.fn === 'stripe-order-checkout' && c.body.action === 'create');
  ok(cr && cr.body.promoCode === 'SAVE5' && cr.body.expectedDiscountCents === 1100, 'create order carries promoCode SAVE5 and expectedDiscountCents 1100 ' + JSON.stringify(cr && { p: cr.body.promoCode, e: cr.body.expectedDiscountCents }));
  ok(!JSON.stringify(cr ? cr.body : {}).match(/priceCents|price_cents/), 'create body carries no client price');
  ok(!t.calls.some(c => c.fn.startsWith('UNMOCKED')), 'no unmocked backend call: ' + t.calls.filter(c => c.fn.startsWith('UNMOCKED')).map(c => c.fn).join(',') );
  console.log('  problems:', t.problems.length ? t.problems.join('\n    ') : 'none');
  allProblems.push(...t.problems.map(p => scheme + ' ' + p));
  await t.ctx.close();
}
await browser.close(); server.close();
console.log(`\n${pass} ok, ${fail} failed`); if (failures.length) console.log(failures.join('\n'));
fs.writeFileSync(path.join(SHOTS || here, 'tray-problems.txt'), allProblems.join('\n') || 'none');
process.exit(fail ? 1 : 0);
