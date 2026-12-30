import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import vm from 'node:vm';
/* 0574 seller deals and codes (hub munchor #1547). The server prices every deal; these pin the words and the "was $X" math. */
const src=fs.readFileSync(new URL('../src/deals.js',import.meta.url),'utf8');
const ctx={module:{exports:{}},Intl,Date}; vm.createContext(ctx); vm.runInContext(src,ctx);
const {dealErrorText,dealSponsorLabel,dealOpenAt,dishSpecialPrice}=ctx.module.exports;
const deal=o=>({id:'d1',code:null,active:true,kind:'percent',value_bps:2500,value_cents:null,applies_to:'products',product_ids:['p1'],menu_id:null,min_subtotal_cents:0,first_order_only:false,time_zone:'America/New_York',...o});
const at=new Date('2026-12-29T20:00:00Z'); /* 3 pm in New York, a Tuesday */

test('the same sentences as the Munchor app and the database (0574)',()=>{
  assert.equal(dealErrorText('expired'),'That code has expired.');
  assert.equal(dealErrorText('used_up'),'That code has been used up.');
  assert.equal(dealErrorText('per_customer'),'You’ve already used that code.');
  assert.equal(dealErrorText('min_not_met',{minSubtotalCents:2000,subtotalCents:1200}),'Add $8.00 more to use that code (minimum $20.00).');
  assert.equal(dealErrorText('first_order',{storeName:'Mama’s'}),'That code is for your first order from Mama’s.');
  assert.equal(dealErrorText('delivery_only'),'That code is for delivery orders.');
  assert.equal(dealErrorText('preorder'),'Codes can’t be used on pre-orders yet.');
  /* each of these is also, word for word, in the migration and in src/lib/storeDeals.ts of Munchor.com */
  for(const s of ['That code has expired.','That code has been used up.','You’ve already used that code.','That code is for delivery orders.','Nothing in your cart is part of that deal.','Your order already has the most off it can get.','Codes can’t be used on pre-orders yet.'])
    assert.ok(src.includes(s),s);
});
test('who paid: the store, or a Munchor special',()=>{
  assert.equal(dealSponsorLabel('seller','Mama’s'),'Paid by Mama’s');
  assert.equal(dealSponsorLabel('munchor','Mama’s'),'Paid by Munchor');
  assert.equal(dealSponsorLabel('mixed','Mama’s'),'Paid by Mama’s and Munchor');
});
test('happy hour, overnight hours and weekdays are judged in the deal’s own time zone',()=>{
  assert.equal(dealOpenAt(deal({daily_start:'15:00:00',daily_end:'18:00:00'}),at),true);
  assert.equal(dealOpenAt(deal({daily_start:'16:00:00',daily_end:'18:00:00'}),at),false);
  assert.equal(dealOpenAt(deal({daily_start:'22:00',daily_end:'02:00'}),new Date('2026-12-30T05:00:00Z')),true);
  assert.equal(dealOpenAt(deal({days_of_week:[2]}),at),true);
  assert.equal(dealOpenAt(deal({days_of_week:[3]}),at),false);
  assert.equal(dealOpenAt(deal({ends_at:'2026-12-01T00:00:00Z'}),at),false);
});
test('"was $X" only for a dish the special names, never for codes or order-wide deals',()=>{
  assert.equal(dishSpecialPrice({id:'p1',priceCents:1200},[deal()],at).priceCents,900);
  assert.equal(dishSpecialPrice({id:'p2',priceCents:1200},[deal()],at),null);
  assert.equal(dishSpecialPrice({id:'p1',priceCents:1200},[deal({code:'X'})],at),null);
  assert.equal(dishSpecialPrice({id:'p1',priceCents:1200},[deal({applies_to:'order'})],at),null);
  assert.equal(dishSpecialPrice({id:'p1',priceCents:1200},[deal({kind:'amount',value_cents:5000})],at).priceCents,0);
});
test('checkout sends a code and the quoted discount only when there is one, and maps the server refusals',()=>{
  const lo=fs.readFileSync(new URL('../src/live-order.js',import.meta.url),'utf8');
  assert.match(lo,/\.\.\.\(c\.code\?\{promoCode:c\.code\}:\{\}\),\.\.\.\(deal\?\{expectedDiscountCents:deal\.discountCents\}:\{\}\)/);
  assert.match(lo,/d\.code==='promo_invalid'/); assert.match(lo,/d\.code==='discount_changed'/);
  /* the only new backend calls: the quote RPC and the public specials read */
  assert.match(src,/sb\.rpc\('quote_store_promotions'/); assert.match(src,/from\('store_promotions'\)\.select\('\*'\)\.eq\('store_id',storeId\)\.is\('code',null\)/);
  const html=fs.readFileSync(new URL('../src/index.html',import.meta.url),'utf8');
  assert.ok(html.indexOf('/deals.js')>0&&html.indexOf('/deals.js')<html.indexOf('/live-order.js'),'deals.js loads before live-order.js');
});
