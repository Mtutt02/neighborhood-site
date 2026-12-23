import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import vm from 'node:vm';
const src=fs.readFileSync(new URL('../src/booking.js',import.meta.url),'utf8');
const ctx={module:{exports:{}}}; vm.createContext(ctx); vm.runInContext(src,ctx);
const {bkValidate,bkDetails,bkStage,bkHasContact}=ctx.module.exports;
const ok={date:'2027-01-15',time:'18:30',where:'1600 Pennsylvania Ave NW, Washington DC',guests:'40',note:''};
test('validate: a complete request passes and is cleaned',()=>{ const r=bkValidate(ok,'2026-12-23'); assert.equal(r.ok,true); assert.equal(r.v.guests,40); });
test('validate: every required field is named when missing',()=>{ const r=bkValidate({date:'',time:'',where:'',guests:'',note:''},'2026-12-23'); assert.deepEqual(Object.keys(r.errs).sort(),['date','guests','time','where']); });
test('validate: a past date, zero or fractional headcount, short address fail',()=>{
  assert.ok(bkValidate({...ok,date:'2026-12-01'},'2026-12-23').errs.date);
  assert.ok(bkValidate({...ok,guests:'0'},'2026-12-23').errs.guests); assert.ok(bkValidate({...ok,guests:'2.5'},'2026-12-23').errs.guests); assert.ok(bkValidate({...ok,guests:'5000'},'2026-12-23').errs.guests);
  assert.ok(bkValidate({...ok,where:'DC'},'2026-12-23').errs.where); });
test('validate: today is allowed',()=>{ assert.equal(bkValidate({...ok,date:'2026-12-23'},'2026-12-23').ok,true); });
test('contact details are kept out of the request, like SRVD',()=>{ assert.ok(bkHasContact('call 202-555-0142')); assert.ok(bkHasContact('me@x.com')); assert.equal(bkHasContact('Gate code 4412, ring twice'),false);
  assert.ok(bkValidate({...ok,note:'text me 2025550142'},'2026-12-23').errs.note); });
test('details always clear the RPC minimum (10 chars) and name the package',()=>{ const d=bkDetails({name:'Hibachi Party',priceCents:45000,perPerson:false},{guests:40,note:''}); assert.match(d,/^Package: Hibachi Party \(\$450\)\. 40 guests\./); assert.ok(d.length>=10); });
test('stage mirrors SRVD: open -> quoted -> accepted+due -> held -> released',()=>{
  assert.equal(bkStage({status:'open'},[]).key,'requested'); assert.equal(bkStage({status:'quoted'},[]).key,'quoted');
  assert.equal(bkStage({status:'accepted'},[{kind:'deposit',status:'due'},{kind:'balance',status:'due'}]).key,'deposit_due');
  assert.equal(bkStage({status:'accepted'},[{kind:'deposit',status:'held'},{kind:'balance',status:'due'}]).label,'Deposit paid · balance due');
  assert.equal(bkStage({status:'accepted'},[{kind:'deposit',status:'held'}]).key,'held');
  assert.equal(bkStage({status:'accepted'},[{kind:'deposit',status:'released'}]).key,'released');
  assert.equal(bkStage({status:'canceled'},[]).key,'canceled'); assert.equal(bkStage({status:'declined'},[]).tone,'off'); });
test('no booking code sends the customer to srvd.me, and the old wording is gone',()=>{
  for(const f of ['booking.js','catering.js','views.js']){ const t=fs.readFileSync(new URL('../src/'+f,import.meta.url),'utf8'); assert.equal(/srvd\.me\/store\/\$\{[^}]+\}\?package/.test(t),false,f); assert.equal(/Opens their booking page/.test(t),false,f); }
  assert.equal(/srvd\.me/.test(src),false);
  const views=fs.readFileSync(new URL('../src/views.js',import.meta.url),'utf8'); assert.match(views,/Booking\.view\(route\)/); });
test('only the existing backend is called (no new endpoints)',()=>{ const calls=[...src.matchAll(/(?:rpc\('|\},')([a-z_-]+)'/g)].map(m=>m[1]); const allowed=new Set(['create_conversation','create_booking_request','respond_booking_request','booking-checkout','booking-release','booking-cancel']);
  for(const c of calls) assert.ok(allowed.has(c),c); });
test('every script the page loads still compiles (a template literal cut in half once blanked the whole app)',()=>{
  for(const f of fs.readdirSync(new URL('../src/',import.meta.url)).filter(n=>/\.js$/.test(n)&&n!=='sw.js')) new vm.Script(fs.readFileSync(new URL('../src/'+f,import.meta.url),'utf8'),{filename:f}); });

test('Message the kitchen reuses the existing chat (Help.openThread on the booking conversation), no new table or function',()=>{ assert.match(src,/Help\.openThread\(\{orderId:r\.id,kind:'driver'/); assert.match(src,/conv:r\.conversation_id/); });
test('index.html loads each script once (a doubled catering.js redeclared CROWD and broke the page)',()=>{ const h=fs.readFileSync(new URL('../src/index.html',import.meta.url),'utf8'); const s=[...h.matchAll(/<script src="(\/[^"?]+)/g)].map(m=>m[1]); assert.equal(new Set(s).size,s.length); for(const f of ['booking.js','hood-sections.js']) assert.ok(s.includes('/'+f),f); });
