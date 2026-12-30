/* Pre-order money (hub #1545): deposit now / balance later, tip on what is charged now. Run: node --test tests/preorder-money.test.mjs */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
globalThis.window = {};
const { dueNow, tipCents, ruleCents, balanceDue } = require('../src/preorder-money.js');
const rd = f => fs.readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');
const STD = { bps: 700, fixed: 30 }, PRO = { bps: 450, fixed: 30 };
const tray = { d: { preorder: true, preorderDepositCents: 1500 }, unit: 5000, q: 1 };

test('a $50 tray with a $15 deposit is $15 due now, not $50', () => {
  assert.equal(dueNow([tray]), 1500);
  assert.equal(dueNow([{ ...tray, q: 2 }]), 3000);
});
test('a normal line is its full price; a deposit not below the price is ignored', () => {
  assert.equal(dueNow([{ d: { preorder: false }, unit: 1200, q: 3 }]), 3600);
  assert.equal(dueNow([{ d: { preorder: true, preorderDepositCents: 5000 }, unit: 5000, q: 1 }]), 5000);
  assert.equal(dueNow([{ d: { preorder: true, preorderDepositCents: 0 }, unit: 5000, q: 1 }]), 5000);
  assert.equal(dueNow([tray, { d: { preorder: false }, unit: 1000, q: 1 }]), 2500);
  assert.equal(dueNow([]), 0);
});
test('tip is a percentage of what is charged now (the deposit), as in the app', () => {
  assert.equal(tipCents(20, dueNow([tray])), 300);      // not $10 on the full $50
  assert.equal(tipCents(0, 1500), 0);
});
test('service fee rule matches the server rounding: $15 -> $1.35, $35 -> $2.75 (Pro+ $0.98 / $1.88)', () => {
  assert.equal(ruleCents(STD, 1500), 135);
  assert.equal(ruleCents(STD, 3500), 275);
  assert.equal(ruleCents(PRO, 1500), 98);
  assert.equal(ruleCents(PRO, 3500), 188);
});
test('balance leg: $35 + $2.75 = $37.75 (Pro+ $36.88); unknown rule gives no invented number', () => {
  assert.deepEqual(balanceDue(3500, STD), { balance: 3500, fee: 275, total: 3775 });
  assert.deepEqual(balanceDue(3500, PRO), { balance: 3500, fee: 188, total: 3688 });
  assert.deepEqual(balanceDue(3500, null), { balance: 3500, fee: null, total: null });
  assert.deepEqual(balanceDue(0, STD), { balance: 0, fee: null, total: null });
});
test('wiring: pay sheet says Deposit now / Balance later; tip and button use the due-now amount; deposit is fetched', () => {
  const lo = rd('live-order.js'), vw = rd('views.js'), core = rd('core.js'), html = rd('index.html');
  assert.match(lo, /later\?'Deposit now':'Food'/);
  assert.match(lo, /Balance later/);
  assert.match(lo, /sub=PreorderMoney\.dueNow\(group\), tip=tipCents\(c,sub\)/);
  assert.match(vw, /sub=PreorderMoney\.dueNow\(ls\), tip=tipCents\(c,sub\)/);
  assert.match(core, /select=id,preorder_ready_at,preorder_cutoff_at,deposit_cents&preorder=eq\.true/);
  assert.ok(html.indexOf('/preorder-money.js') > 0 && html.indexOf('/preorder-money.js') < html.indexOf('/live-order.js'));
});
