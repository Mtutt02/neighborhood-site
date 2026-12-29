/* ============================================================
   Munchor Food Hall — a mall-style food court (diners · stalls)
   Presentation follows the Munchor design system (see app.css).
   Data layer is one swappable module (localStorage today → the Munchor backend later).
   ============================================================ */
"use strict";
const prefersMotion = (()=>{try{return matchMedia('(prefers-reduced-motion: no-preference)').matches;}catch(e){return true;}})();

/* ---------- helpers ---------- */
const $ = (s,r=document)=>r.querySelector(s);
const el = (h)=>{const t=document.createElement('template');t.innerHTML=h.trim();return t.content.firstElementChild;};
const money = c => c==null?'':'$'+(c/100).toFixed(2);
/* Lead time (hub munchor #1526). A dish needs notice when its notice_hours (0570) is set, else when its description says "48 hours notice".
   Same rule as the order function (supabase/functions/_shared/noticeHours.ts): the column wins, 1..720 hours. */
const NOTICE_RE=/(\d{1,3})\s*[-\u2010-\u2013 ]?\s*(hours?|hrs?|days?)\b['\u2019]?\s*(?:of\s+)?(?:notice|in advance|advance notice|ahead)/i;
function noticeFromText(t){ const m=NOTICE_RE.exec(String(t||'')); if(!m) return 0; const n=Number(m[1])*(/^d/i.test(m[2])?24:1); return n>=1&&n<=720?n:0; }
function noticeOf(column,desc,name){ const c=Number(column); return Number.isInteger(c)&&c>=1&&c<=720?c:(noticeFromText(desc)||noticeFromText(name)); }
const noticeLabel=h=>`Order ${h} ${h===1?'hr':'hrs'} ahead`;
/* the longest lead time among the dishes in a cart group (0 = none) */
const maxNotice=ds=>ds.reduce((n,d)=>Math.max(n,(d&&d.noticeHours)||0),0);
const uid = (p='id')=> p+'_'+Math.random().toString(36).slice(2,9)+Date.now().toString(36).slice(-3);
const esc = s => (s==null?'':String(s)).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
/* Option ids come from products.option_groups, which the store owner writes and anyone can read. Only plain tokens (real ids look like g1o1) are kept; an option with any other id is dropped at load, so it never reaches a page. */
const optIdOk=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,64}$/.test(x);
const cleanGroups=gs=>Array.isArray(gs)?gs.filter(g=>g&&optIdOk(String(g.id))).map(g=>({...g,options:(Array.isArray(g.options)?g.options:[]).filter(o=>o&&optIdOk(String(o.id)))})):[];
const clock = ts => new Date(ts).toLocaleTimeString([], {hour:'numeric',minute:'2-digit'});
const plural = (n,w)=>`${n} ${w}${n===1?'':'s'}`;

const ICONS = {
  pin:'<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
  chevDown:'<path d="m6 9 6 6 6-6"/>', chevLeft:'<path d="m15 18-6-6 6-6"/>', chevRight:'<path d="m9 18 6-6-6-6"/>',
  search:'<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  bag:'<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>',
  cart:'<circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/>',
  receipt:'<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M16 8h-8M16 12h-8M13 16h-5"/>',
  store:'<path d="M3 9h18l-1.5-5h-15Z"/><path d="M4 9v11h16V9"/><path d="M10 20v-6h4v6"/>',
  plus:'<path d="M12 5v14M5 12h14"/>', minus:'<path d="M5 12h14"/>',
  sliders:'<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  truck:'<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.62l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>',
  walk:'<circle cx="13" cy="4" r="2"/><path d="M9 21l2.5-6.5L14 17v4"/><path d="M7 12l2.5-4.5L13 8l3 4"/>',
  bell:'<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  phone:'<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92Z"/>',
  msg:'<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  scan:'<path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M7 8v8M10.5 8v8M14 8v8M17 8v8"/>',
  check:'<path d="M20 6 9 17l-5-5"/>',
  heart:'<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
  share:'<path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="m16 6-4-4-4 4"/><path d="M12 2v13"/>',
  box:'<path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>',
  car:'<path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/>',
  user:'<circle cx="12" cy="8" r="4"/><path d="M20 21a8 8 0 0 0-16 0"/>',
  clock:'<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  x:'<path d="M18 6 6 18M6 6l12 12"/>',
  leaf:'<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/>',
  alert:'<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4M12 17h.01"/>',
  home:'<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  list:'<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  eye:'<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff:'<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/><path d="m3 3 18 18"/>',
  ext:'<path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  logout:'<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  undo:'<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
  dollar:'<path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
  moon:'<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  wallet:'<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
  card:'<rect width="20" height="14" x="2" y="5" rx="2"/><path d="M2 10h20"/>',
};
const ic = (n,cls='')=>`<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]||''}</svg>`;

/* An indie kitchen: a neighbor cooking from home or a shared kitchen. Restaurants and food trucks are inspected
   businesses; anything not marked as one of those counts as indie, so the food safety notice errs on showing. */
function indieKitchen(s){return !!s&&s.kind!=='restaurant'&&s.kind!=='truck';}
function slugOf(n){return String(n||'').normalize('NFKD').toLowerCase().replace(/[^a-z0-9]/g,'').slice(0,60);}
function toast(msg){const t=$('#toast');t.innerHTML=ic('check','sm')+'<span>'+esc(msg)+'</span>';t.classList.add('show');clearTimeout(t._t);t._t=setTimeout(()=>t.classList.remove('show'),2200);}
function openSheet(html){const s=$('#sheet');s.innerHTML='<div class="grab"></div>'+html;$('#scrim').classList.add('show');}
function closeSheet(){window._sheetLock=false;$('#scrim').classList.remove('show');}
/* a payment or sign-in in flight locks the sheet open, so a stray tap can't hide it mid-charge */
$('#scrim').addEventListener('click',e=>{if(e.target.id==='scrim'&&!window._sheetLock)closeSheet();});
$('#sheet').addEventListener('focusin',e=>{if(e.target.matches('input,textarea'))setTimeout(()=>e.target.scrollIntoView({block:'center',behavior:'smooth'}),320);});
function animateCounts(root){
  root.querySelectorAll('[data-count]').forEach(elm=>{
    const to=parseFloat(elm.dataset.count)||0, isMoney=elm.dataset.money==='1';
    const fmt=v=>isMoney?money(Math.round(v)):String(Math.round(v));
    if(!prefersMotion||root.classList.contains('still')){elm.textContent=fmt(to);return;}
    const dur=700,t0=performance.now();
    (function tick(t){const p=Math.min(1,(t-t0)/dur),e=1-Math.pow(1-p,3);elm.textContent=fmt(to*e);if(p<1)requestAnimationFrame(tick);})(t0);
  });
}


/* ---------- DATA LAYER ----------
   stalls  = the kitchens in the court (indie cooks get a stall; restaurants can pay to bring their real place)
   dishes  = each stall's menu (art is a rendered 3D dish in /img/dish)
   orders  = one tray can hold food from several stalls; each stall gets its own ticket, the diner gets one pager */
const DB = (()=>{
  const KEY='munchor_foodhall_v5';
  const STALLS=[
    {id:'gloria',brand:'#1f5a46',name:"Auntie Gloria's",cuisine:'Jamaican',cook:'Gloria',kind:'indie',place:'hall',stall:'counter',wait:12,
      story:'Home-style Jamaican, cooked the way her mother taught her. The jerk marinade sits overnight.'},
    {id:'noodlelab',brand:'#1b1b1c',name:'Noodle Lab',cuisine:'Ramen & dumplings',cook:'Ken',kind:'indie',place:'hall',stall:'noodle',wait:14,
      story:'Broth simmered for twelve hours, dumplings folded by hand between orders.'},
    {id:'ember',brand:'#3a2416',name:'Smoke & Ember',cuisine:'Barbecue',cook:'Marcus',kind:'indie',place:'hall',stall:'grill',wait:15,
      story:'Brisket over oak since four in the morning. When it is gone, it is gone.'},
    {id:'lucia',brand:'#123326',name:"Lucia's Trattoria",cuisine:'Italian',cook:'The Lucia family',kind:'restaurant',place:'restaurants',stall:'rest_lucia',premium:['exterior'],wait:18,
      story:'A custom build from photos of the real place: the limestone front and gold sign outside, and inside the green banquette, the marble bar and the wood-fired oven. Since 1987.'},
    {id:'sugarhill',brand:'#b98f86',name:'Sugar Hill',cuisine:'Pâtisserie',cook:'Denise',kind:'indie',place:'hall',stall:'sweets',wait:5,
      story:'Tarts and macarons from a home bakery that outgrew the kitchen table.'},
    {id:'greenbowl',brand:'#2f5a33',name:'Green Bowl',cuisine:'Salads & juices',cook:'Priya',kind:'indie',place:'hall',stall:'counter_b',wait:7,
      story:'Big bowls, bright greens, juices pressed to order.'},
    {id:'fryday',brand:'#6e1f24',name:'Fry Day',cuisine:'Burgers',cook:'The Fry Day crew',kind:'restaurant',place:'restaurants',stall:'row_standalone',wait:10,
      story:'Smash burgers, fries cut in-house, shakes thick enough to need a spoon.'},
    {id:'lupita',brand:'#1f5a52',name:'Taquería Lupita',cuisine:'Tacos',cook:'Lupita',kind:'truck',place:'restaurants',stall:'truck',wait:8,
      story:'Street tacos from the window, tortillas pressed to order, salsa roja made every morning.'},
    {id:'wingwagon',brand:'#151515',name:'The Wing Wagon',cuisine:'Wings & fries',cook:'Andre',kind:'truck',place:'restaurants',stall:'truck_b',wait:12,
      story:'Smoked, then fried. Twelve sauces, one rule: napkins are free.'},
    {id:'munchortruck',brand:'#121112',logo:'/img/logo-munchor-1124.png',name:'The Munchor Truck',cuisine:'Street food',cook:'Team Munchor',kind:'truck',place:'restaurants',stall:'truck_munchor',wait:10,
      story:'Our own truck, wrapped in purple. Pulling up wherever the neighborhood is hungry.'},
    {id:'macattack',brand:'#a8322a',name:'Mac Attack',cuisine:'Comfort food',cook:'Tasha',kind:'truck',place:'restaurants',stall:'truck_c',wait:9,
      story:'Baked mac in six ways and a shake to wash it down.'}];
  const D=(stallId,slug,name,price,desc,tag='')=>({id:'d_'+stallId+'_'+slug,stallId,slug,name,priceCents:price,desc,tag,soldOut:false});
  const DISHES=[
    D('gloria','jerk','Jerk Chicken Plate',1399,'Rice & peas, sweet plantain','Popular'),D('gloria','patty','Beef Patty',450,'Flaky, golden, a little heat'),D('gloria','sorrel','Sorrel',399,'Hibiscus, ginger, a hint of clove'),
    D('noodlelab','ramen','Shoyu Ramen',1499,'Soft egg, nori, scallion','Popular'),D('noodlelab','dumplings','Pork Dumplings',899,'Seven, steamed, chili crisp on the side'),D('noodlelab','icedtea','Iced Barley Tea',350,'Toasty, unsweetened'),
    D('ember','brisket','Brisket Sandwich',1499,'Sliced fatty, pickles, onion','Popular'),D('ember','wings','Smoked Wings',1199,'Eight, dry rub or sauced'),D('ember','mac','Mac & Cheese',699,'Three cheeses, crisp top'),
    D('lucia','pizzaslice','Margherita',550,'Wood-fired, basil, fior di latte'),D('lucia','spaghetti','Spaghetti & Meatballs',1699,'The Sunday sauce','Popular'),D('lucia','tiramisu','Tiramisù',899,'Espresso, mascarpone, cocoa'),
    D('sugarhill','cupcake','Strawberry Cake',450,'Real berries in the frosting'),D('sugarhill','pudding','Banana Pudding',650,'Layered, wafers, fresh banana','Popular'),D('sugarhill','lemonade','Lemonade',450,'Fresh-squeezed'),
    D('greenbowl','salad','Market Greens',1299,'Greens, tomato, egg, lemon dressing'),D('greenbowl','smoothie','Berry Press',799,'Strawberry, banana, oat milk'),
    D('fryday','burger','Double Smash',1299,'American cheese, pickles, house sauce','Popular'),D('fryday','fries','Hand-cut Fries',499,'Sea salt'),D('fryday','shake','Strawberry Shake',799,'Whipped cream, cherry'),
    D('lupita','tacos','Tacos al Pastor',1099,'Three, pineapple, onion, cilantro','Popular'),D('lupita','elote','Elote',599,'Mayo, cotija, chili, lime'),D('lupita','horchata','Horchata',450,'Rice, cinnamon, vanilla'),
    D('wingwagon','wings','Smoked Wings',1199,'Eight, pick a sauce','Popular'),D('wingwagon','fries','Loaded Fries',699,'Cheese sauce, scallion'),D('wingwagon','lemonade','Lemonade',450,'Fresh-squeezed'),
    D('munchortruck','wings','Munchor Wings',1199,'Eight, smoked then fried','Popular'),D('munchortruck','fries','Purple Haze Fries',599,'Ube ketchup, sea salt'),
    D('macattack','mac','Classic Baked Mac',899,'Five cheeses, crumb top','Popular'),D('macattack','brisket','Brisket Mac Melt',1399,'On toasted brioche'),D('macattack','shake','Vanilla Shake',699,'Thick')];
  /* Restaurant Row fronts for two restaurants that are not live on Munchor yet (Kennedy, 2026-11-13). Showcase only: you can look, you can't order.
     When the real store is active, its own record takes the front (CUSTOM_BUILDS below, by id for Moebachi DC) and the stand-in steps aside
     (same name). Moebachi DC: 3D front modelled on the owner's own storefront graphic, menu from the store we seeded (the backend hides an
     inactive store from anonymous reads, so the menu is kept here until it goes live). NuVegan: a PLACEHOLDER front from the name and brand
     colours only (no photos yet). */
  const ROW_STALLS=[
    ...(window.R3&&R3.on('nerraRoom')?[{id:'row_nerra',brand:'#1d2a3a',name:'Nerra',cuisine:'Seafood & cocktails',cook:'Nerra',kind:'restaurant',place:'restaurants',stall:'rest_nerra',premium:['interior'],rendered:true,wait:20,
      area:'Durham, NC',hours:'',story:'A Durham restaurant. This front, room and walk-in are rendered from photos of the real place: a private preview, ordering is not open here.'}]:[]),
    /* Kabob Stop (Richmond, VA) and Marillos (Arlington, VA): pages built from the owners' own menus (K tg 11796). Preview only: the owner has not claimed it, there is no ordering and no licence badge;
       preview:true prints "Preview: not affiliated until claimed". Once a live store of the same name exists (rowStalls below) the real record replaces these. */
    {id:'row_kabobstop',brand:'#8a2a1c',name:'Kabob Stop',cuisine:'Kabobs & wraps',cook:'Kabob Stop',kind:'restaurant',place:'restaurants',stall:'grill',placeholder:true,preview:true,wait:15,area:'Richmond, VA',
      story:'Kabob platters, wraps and falafel in Richmond. Coming soon: ordering opens when the owner claims this page on Munchor.'},
    {id:'row_marillos',brand:'#2a2252',name:'Marillos',cuisine:'Tacos & burritos',cook:'Marillos',kind:'restaurant',place:'restaurants',stall:'cart',placeholder:true,preview:true,wait:15,area:'Arlington, VA',
      story:'Tijuana-style tacos, burritos and Mexican donuts from the Marillos food truck in Arlington. Coming soon: ordering opens when the owner claims this page on Munchor.'}].concat(window.SEED_STALLS||[]).map(s=>({...s,open:true,sample:true}));   /* + preview stores from seed-stores.js (tools/neighborhood-seed) */
  const RD=(slug,name,price,desc,tag='',section='Hibachi plates')=>({id:'d_row_moebachi_'+slug,stallId:'row_moebachi',slug,name,priceCents:price,desc,tag,section,soldOut:false});
  /* Moebachi's real menu (their IG posts of 2026-10-29 and 2026-11-07, sent by Kennedy 2026-11-13): signature plates, then every hibachi plate by protein
     combination, prices as printed. The five-protein combo's price is cut off on the poster, so it carries none (priceCents null: shown without a price). */
  const RICE=' served with fried rice and Mo’Mein noodles.';
  const PLATES=[['Chicken',3200],['Steak',3500],['Shrimp',3200],['Salmon',3500],['Lamb Chops',4700],['Chicken + Steak',4200],['Chicken + Shrimp',4200],['Chicken + Salmon',4500],['Chicken + Lamb Chops',5700],
    ['Steak + Shrimp',4200],['Steak + Salmon',4900],['Steak + Lamb Chops',5900],['Shrimp + Salmon',4200],['Shrimp + Lamb Chops',5700],['Salmon + Lamb Chops',5900],
    ['Chicken + Steak + Shrimp',4500],['Chicken + Steak + Salmon',5600],['Chicken + Shrimp + Salmon',5500],['Chicken + Steak + Lamb Chops',6500],['Chicken + Shrimp + Lamb Chops',6500],
    ['Steak + Shrimp + Salmon',6500],['Steak + Shrimp + Lamb Chops',6500],['Steak + Salmon + Lamb Chops',6500],['Chicken + Steak + Shrimp + Salmon',6900],['Chicken + Steak + Shrimp + Lamb Chops',6900],
    ['Chicken + Shrimp + Salmon + Lamb Chops',6900],['Steak + Shrimp + Salmon + Lamb Chops',6900],['Chicken + Steak + Shrimp + Salmon + Lamb Chops',null]];
  /* menus as the owners published them: Kabob Stop's flyer (sent to us 2026-11-23), Marillos' ordering site marillos.com/s/shop (read 2026-12-01). priceCents null = shown without a price. */
  const PD=(stall,slug,name,price,desc,section)=>({id:'d_row_'+stall+'_'+slug,stallId:'row_'+stall,slug,name,priceCents:price,desc:desc||'',tag:'',section,soldOut:false});
  const KB_SIDE='Comes with rice, salad, bread, and a side of hummus or harira.', KB_COMBO=' Combo includes fries and a drink.';
  const PREVIEW_DISHES=[
    PD('kabobstop','chicken-kabab-platter','Chicken Kabab Platter',1399,KB_SIDE,'Platters'),PD('kabobstop','sheesh-kabab','Sheesh Kabab (Ground Beef)',1499,KB_SIDE,'Platters'),
    PD('kabobstop','beef-kabab-platter','Beef Kabab Platter',1599,KB_SIDE,'Platters'),PD('kabobstop','chicken-beef-combo','Chicken and Beef Kabab Combo',1599,KB_SIDE+KB_COMBO,'Platters'),
    PD('kabobstop','lamb-chops-platter','Lamb Chops Platter',2299,KB_SIDE,'Platters'),PD('kabobstop','falefel-platter','Falefel Platter',1299,KB_SIDE,'Platters'),
    PD('kabobstop','chicken-tikka-wrap','Chicken Tikka Wrap',999,'','Wraps'),PD('kabobstop','chicken-tikka-wrap-combo','Chicken Tikka Wrap Combo',1399,'Includes fries and a drink.','Wraps'),
    PD('kabobstop','beef-kofta-wrap','Beef Kofta Wrap',1099,'','Wraps'),PD('kabobstop','beef-kofta-wrap-combo','Beef Kofta Wrap Combo',1499,'Includes fries and a drink.','Wraps'),
    PD('kabobstop','falafel-sandwich','Falafel Sandwich',899,'','Wraps'),PD('kabobstop','falafel-sandwich-combo','Falafel Sandwich Combo',1299,'Includes fries and a drink.','Wraps'),
    PD('kabobstop','hummus','Hummus',699,'','Sides and drinks'),PD('kabobstop','fries','Fries',299,'','Sides and drinks'),PD('kabobstop','drink','Drink',199,'','Sides and drinks'),
    PD('marillos','breakfast-burrito','Breakfast Burrito',1195,'Bacon, egg, cheddar & Monterey cheese. Flour tortilla, pasture-raised eggs, hash browns, and green onions.','Burritos and tacos'),
    PD('marillos','veggie','Veggie',995,'','Burritos and tacos'),PD('marillos','chicken','Chicken',995,'','Burritos and tacos'),PD('marillos','chorizo','Chorizo',995,'','Burritos and tacos'),
    PD('marillos','burrito-quesabirria','Burrito Quesabirria',1295,'','Burritos and tacos'),
    PD('marillos','taco','Taco',595,'Tijuana Adobo Marinated Chicken & Chihuahua Cheese. Served on handmade white corn tortilla, topped with freshly shredded/melted chihuahua cheese, cilantro, and onions. Killer GreenGo sauce and lime available on the side.','Burritos and tacos'),
    PD('marillos','birria-taco','Birria Taco',595,'Slow-braised beef, served with traditional Tijuana consomme. Served on handmade yellow corn tortilla topped with cilantro, onions, & freshly shredded/melted chihuahua cheese.','Burritos and tacos'),
    PD('marillos','mexican-donuts','Mexican Donuts',350,'Warm churro-style donuts, coated in cinnamon-sugar, served fresh with a side of rich condensed milk for dipping.','Sweets and drinks'),
    PD('marillos','marillos-oj','Marillos OJ',777,'','Sweets and drinks'),PD('marillos','water-can-soda','Water/Can Soda',125,'','Sweets and drinks'),PD('marillos','soda','Soda',300,'','Sweets and drinks'),
    PD('marillos','natalies-orange-juice','Natalie\u2019s Orange Juice',495,'','Sweets and drinks')];
  const ROW_DISHES=[RD('dubbowl','Dub Bowl',2200,'Fried rice bowl with one protein.','','Signatures'),RD('wharf','Wharf',4200,'Salmon and shrimp,'+RICE,'','Signatures'),RD('killmoe','Kill Moe',4500,'Chicken, steak and shrimp,'+RICE,'Popular','Signatures'),
    RD('byob','BYOB',null,'Build your own bowl.','','Signatures')].concat(PLATES.map(([n,c])=>RD(slugOf(n),n,c,'Hibachi '+n.replace(/ \+ /g,', ').replace(/, ([^,]+)$/,' and $1').toLowerCase()+','+RICE)));
  const rowStalls=()=>ROW_STALLS.filter(r=>!live.stalls.some(l=>slugOf(l.name).startsWith(slugOf(r.name))));  /* 'NuVegan Cafe' replaces the 'NuVegan' stand-in */
  const rowDishes=()=>{ const ids=new Set(rowStalls().map(s=>s.id)); return ROW_DISHES.concat(PREVIEW_DISHES,window.SEED_DISHES||[]).filter(d=>ids.has(d.stallId)); };
  function seed(){ return {stalls:STALLS.map(s=>({...s,open:true,sample:true})),dishes:DISHES.slice(),orders:[],_meta:{v:1}}; }
  /* live Munchor businesses (read from the backend each visit, cached for offline) come first; the samples stay, labelled */
  let live={stalls:[],dishes:[]};
  /* first visit, live answer not in yet (no cached copy, fetch pending): the made-up examples must not be shown, so nobody taps a kitchen that does not exist; they come back only if the live fetch fails or times out (views.js sets _liveTried) */
  const waiting=()=>!live.at&&!window._liveTried;
  try{ const c=JSON.parse(localStorage.getItem('munchor_foodhall_live2')); if(c&&c.stalls) live=c; }catch(e){}
  /* restaurants whose owner claimed them and went live on Restaurant Row (neighborhood_published_stalls, 0492): a showcase with their own 3D front until ordering opens */
  const pubS=()=>(live.pub&&live.pub.stalls)||[], pubD=()=>(live.pub&&live.pub.dishes)||[];
  function load(){ try{const r=JSON.parse(localStorage.getItem(KEY));if(r&&r.stalls){ r.stalls.forEach(s=>{ if(s&&s.place==='trucks') s.place='restaurants'; }); return r; }}catch(e){} return seed(); }   /* Truck Row was folded into Restaurant Row (12-23): a copy saved on this phone moves with it */
  let state=load();
  function save(){try{localStorage.setItem(KEY,JSON.stringify(state));}catch(e){}}
  const api={
    raw(){return state;}, reset(){state=seed();save();}, reload(){state=load();}, save,
    stalls(){return waiting()?live.stalls.concat(pubS()):live.stalls.concat(pubS(),state.stalls,rowStalls(),TRUCK_SAMPLES);}, liveWaiting:waiting, stall(id){return live.stalls.find(s=>s.id===id)||pubS().find(s=>s.id===id)||state.stalls.find(s=>s.id===id)||rowStalls().find(s=>s.id===id)||TRUCK_SAMPLES.find(s=>s.id===id);},
    /* a store's share link is its name with everything but letters and digits dropped: "Hapi HibachiSD" -> /hapihibachisd */
    /* exact name first; then a unique store whose name starts with the link ("moebachi" -> "Moebachi DC"), live ones before the showcase fronts (Nerra, Moebachi) */
    stallBySlug(slug){
      const pick=list=>{ const ex=list.filter(s=>slugOf(s.name)===slug); if(ex.length) return ex.length===1?ex[0]:null; const pre=slug.length>=4?list.filter(s=>slugOf(s.name).startsWith(slug)):[]; return pre.length===1?pre[0]:null; };
      const lv=live.stalls.filter(s=>slugOf(s.name)===slug); if(lv.length) return lv.length===1?lv[0]:null;
      return pick(rowStalls());   /* live stores: exact name only, like api/store.js and prod (security R4) */
    },
    liveLoaded(){return !!live.at;},
    dishes(stallId){return live.dishes.filter(d=>d.stallId===stallId).concat(pubD().filter(d=>d.stallId===stallId),state.dishes.filter(d=>d.stallId===stallId),rowDishes().filter(d=>d.stallId===stallId));},
    dish(id){return live.dishes.find(d=>d.id===id)||pubD().find(d=>d.id===id)||state.dishes.find(d=>d.id===id)||rowDishes().find(d=>d.id===id);}, allDishes(){return live.dishes.concat(pubD(),state.dishes,rowDishes());},
    setLive(l){live=l; try{localStorage.setItem('munchor_foodhall_live2',JSON.stringify(l));}catch(e){}}, liveCount(){return live.stalls.length;},
    addStall(s){const st={id:uid('stall'),open:true,wait:10,kind:'indie',place:'hall',...s};state.stalls.push(st);save();return st;},
    addDish(d){const x={id:uid('d'),soldOut:false,tag:'',...d};state.dishes.push(x);save();return x;},
    orders(){return state.orders;}, order(id){return state.orders.find(o=>o.id===id);},
    createOrder(o){const x={id:uid('ord'),createdAt:Date.now(),...o};state.orders.push(x);save();return x;},
    updateOrder(id,p){const o=api.order(id);if(o)Object.assign(o,p);save();return o;}
  };
  return api;
})();

/* the tray: one tray, any number of stalls (that's the point of a food hall) */
const Tray={ key:'munchor_foodhall_tray',
  get(){try{return JSON.parse(localStorage.getItem(this.key))||{};}catch(e){return {};}},
  set(t){try{localStorage.setItem(this.key,JSON.stringify(t));}catch(e){}},
  /* a line is the dish plus the options chosen for it: the same choices are one line, different ones are two (same rule as Munchor's cart) */
  keyOf(id,opts=[]){return opts.length?id+'|'+[...opts].sort().join(','):id;},
  add(id,opts=[]){const t=this.get(),k=this.keyOf(id,opts);t[k]=(t[k]||0)+1;this.set(t);}, setQty(k,q){const t=this.get();if(q<=0)delete t[k];else t[k]=q;this.set(t);},
  count(){return Object.values(this.get()).reduce((a,b)=>a+b,0);},
  qtyOf(id){const t=this.get();return Object.keys(t).filter(k=>k.split('|')[0]===id).reduce((n,k)=>n+t[k],0);},
  lines(){const t=this.get();return Object.keys(t).map(k=>{const [id,o]=k.split('|'),d=DB.dish(id); if(!d)return null;
    const opts=o?o.split(','):[], sel=[]; (d.groups||[]).forEach(g=>(g.options||[]).forEach(x=>{if(opts.includes(String(x.id)))sel.push({name:String(x.name),delta:Number(x.priceDeltaCents)||0});}));
    return {key:k,d,q:t[k],opts,sel,unit:d.priceCents+sel.reduce((n,x)=>n+x.delta,0)};}).filter(Boolean);},
  subtotal(){return this.lines().reduce((n,l)=>n+l.unit*l.q,0);}, clear(){this.set({});} };
/* ---------- LIVE: real Munchor businesses ----------
   Same tables the Food Hall app reads (stores + products, sales_channel 'plate'); anon can only see active vendors. */
const BRANDS=['#1f5a46','#6e1f24','#1d2a44','#3a2416','#123326','#4a2238','#2b2620'];
const HALL_KEYS=['counter','cart','counter_b','cart_b','noodle','grill','sweets'];
const hashOf=s=>{let h=0;for(const ch of String(s))h=(h*31+ch.charCodeAt(0))>>>0;return h;};
const titleCase=s=>String(s||'').replace(/[_-]+/g,' ').replace(/\b\w/g,m=>m.toUpperCase());
/* give each business the stall finish that suits what it cooks */
/* the stall's finish follows what the kitchen cooks: the SAME food style the filter chips use (foodStyle, which reads the
   stated cuisine before the name or story). Before 2026-11-02 the whole bio was scanned sweets-first, so a BBQ spot whose
   story mentioned dessert got the pink pastry stall (owner: "don't have a bakery-theme stall at a BBQ spot"). */
const LOOK_FOR_STYLE={'Sweets & bakery':'sweets','BBQ & grill':'grill','Burgers & wings':'grill','Asian':'noodle',
  'Caribbean':'counter','Healthy':'counter_b','Mexican':'cart','Soul & comfort':'cart','Italian':'cart_b','Charcuterie':'cart_b'};
function styleFor(st,h){ return LOOK_FOR_STYLE[foodStyle(st)]||['counter','cart','counter_b','cart_b'][h%4]; }
/* ---------- FOOD TRUCKS: where they are today (owner, 2026-11-02: "where they're posted up today… so people aren't confused") ----------
   Go Live beats the route: a truck that pulled up somewhere new says so. Otherwise the weekly route (0342) decides:
   here now → later today → the next day it's out. Times are the stop's own local times in the truck's timezone. */
const DAY_NAMES=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
function tzNow(tz,now=new Date()){
  try{ const f=new Intl.DateTimeFormat('en-US',{timeZone:tz,weekday:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(now), g=t=>(f.find(p=>p.type===t)||{}).value;
    return {dow:DAY_NAMES.indexOf(g('weekday')),mins:(+g('hour')%24)*60+(+g('minute'))}; }catch(e){ return {dow:now.getDay(),mins:now.getHours()*60+now.getMinutes()}; }
}
/* the showcase trucks' example routes (DC), so the food trucks on Restaurant Row show every state before real trucks join */
const SAMPLE_STOPS={
  lupita:[{label:'Union Market',address:'1309 5th St NE, Washington, DC',lat:38.9087,lng:-76.9977,days:[0,1,2,3,4,5,6],start:'06:00',end:'23:59',tz:'America/New_York'}],
  wingwagon:[{label:'Navy Yard, Tingey St',address:'Tingey St SE & 4th St SE, Washington, DC',lat:38.8757,lng:-77.0003,days:[0,1,2,3,4,5,6],start:'17:00',end:'23:30',tz:'America/New_York'}],
  munchortruck:[{label:'Dupont Circle',address:'Connecticut Ave NW & Dupont Circle, Washington, DC',lat:38.9096,lng:-77.0434,days:[4,5,6],start:'11:00',end:'15:00',tz:'America/New_York'}]};
/* SAMPLE TRUCKS (K tg 11211 "Put some sample trucks up"): Restaurant Row shows up to 3 of these, clearly badged Sample, only while fewer than 3 real trucks have posted a spot (r3-flags.js R3.sampleTrucks).
   Generic names (no real or invented business), no cook, no menu, nothing orderable. Kept OUT of the saved state on purpose (a returning phone must not keep an old copy). Three states: parked, on the road, idle. */
const TRUCK_SAMPLES=[
  {id:'sample_taco',brand:'#1f5a52',name:'Sample Taco Truck',cuisine:'Tacos',cook:'Sample',kind:'truck',place:'restaurants',stall:'truck',wait:0,sampleTruck:true,
    story:'Sample truck: real trucks show here when they post.'},
  {id:'sample_wings',brand:'#151515',name:'Sample Wing Truck',cuisine:'Wings',cook:'Sample',kind:'truck',place:'restaurants',stall:'truck_b',wait:0,sampleTruck:true,
    story:'Sample truck: real trucks show here when they post.'},
  {id:'sample_mac',brand:'#a8322a',name:'Sample Mac & Cheese Truck',cuisine:'Comfort food',cook:'Sample',kind:'truck',place:'restaurants',stall:'truck_c',wait:0,sampleTruck:true,
    story:'Sample truck: real trucks show here when they post.'}].map(s=>({...s,open:true,sample:true,preview:true}));
SAMPLE_STOPS.sample_taco=[{label:'Union Market',address:'',lat:38.9087,lng:-76.9977,days:[0,1,2,3,4,5,6],start:'06:00',end:'23:59',tz:'America/New_York'}];
SAMPLE_STOPS.sample_wings=[{label:'Navy Yard',address:'',lat:38.8757,lng:-77.0003,days:[0,1,2,3,4,5,6],start:'17:00',end:'23:30',tz:'America/New_York'}];
function truckWhere(s,now=new Date()){
  if(!s.stops&&!s.live&&SAMPLE_STOPS[s.id]) s={...s,stops:SAMPLE_STOPS[s.id]};
  if(s.liveSpot&&Date.parse(s.liveSpot.until)>now.getTime()){ const u=new Date(s.liveSpot.until);
    return {state:'here',label:s.liveSpot.label,address:'',lat:s.liveSpot.lat,lng:s.liveSpot.lng,note:s.liveSpot.note,hours:`till ${minutesToLabel(u.getHours()*60+u.getMinutes())}`}; }
  const stops=(s.stops||[]).map(x=>({...x,a:hhmmToMinutes(x.start),b:hhmmToMinutes(x.end)})).filter(x=>x.a!==null&&x.b!==null&&x.b>x.a&&x.days.length);
  if(!stops.length) return {state:'none'};
  const at=x=>tzNow(x.tz,now), span=x=>`${minutesToLabel(x.a)}–${minutesToLabel(x.b)}`;
  const here=stops.find(x=>{const t=at(x);return x.days.includes(t.dow)&&t.mins>=x.a&&t.mins<x.b;});
  if(here) return {state:'here',...here,hours:`till ${minutesToLabel(here.b)}`};
  const later=stops.filter(x=>{const t=at(x);return x.days.includes(t.dow)&&t.mins<x.a;}).sort((p,q)=>p.a-q.a)[0];
  if(later) return {state:'today',...later,hours:`today ${span(later)}`};
  for(let d=1;d<=7;d++){ const n=stops.filter(x=>x.days.includes((at(x).dow+d)%7)).sort((p,q)=>p.a-q.a)[0];
    if(n) return {state:'next',...n,hours:`${d===1?'tomorrow':DAY_NAMES[(at(n).dow+d)%7]} ${span(n)}`}; }
  return {state:'none'};
}

/* ---------- MENUS: the same rules as Munchor Food Hall (src/lib/menuSchedule.ts menuLiveNow), ported as-is ---------- */
const ALL_DAYS=[0,1,2,3,4,5,6];
function hhmmToMinutes(hhmm){ if(!hhmm)return null; const m=/^(\d{1,2}):(\d{2})/.exec(String(hhmm).trim()); if(!m)return null; const h=+m[1],mi=+m[2]; return h>23||mi>59?null:h*60+mi; }
function minutesToLabel(mins){ const h24=Math.floor(mins/60)%24, mi=mins%60, h12=h24%12===0?12:h24%12; return `${h12}:${String(mi).padStart(2,'0')} ${h24<12?'AM':'PM'}`; }
function menuLiveNow(menu,now=new Date()){
  if(!menu.isActive) return false; if(menu.scheduleMode!=='scheduled') return true;
  const days=menu.scheduleDays&&menu.scheduleDays.length?menu.scheduleDays:ALL_DAYS, dow=now.getDay(), mins=now.getHours()*60+now.getMinutes();
  const start=hhmmToMinutes(menu.scheduleStart), end=hhmmToMinutes(menu.scheduleEnd);
  if(start===null||end===null||start===end) return days.includes(dow);
  if(start<end) return days.includes(dow)&&mins>=start&&mins<end;
  const yesterday=(dow+6)%7; return (days.includes(dow)&&mins>=start)||(days.includes(yesterday)&&mins<end);
}
/* "Served from 5:00 PM" / "Served Mon–Fri" for a menu that isn't on right now */
function menuHoursText(menu){
  if(!menu.isActive) return 'Not being served right now';
  const s=hhmmToMinutes(menu.scheduleStart), e=hhmmToMinutes(menu.scheduleEnd);
  return s!==null&&e!==null&&s!==e?`Served ${minutesToLabel(s)}–${minutesToLabel(e)}`:'Not being served right now';
}

/* the food-style filter: every kitchen sorted into a short list people recognise */
const FOOD_STYLES=[['Sweets & bakery',/bak|cake|dessert|sweet|p[aâ]tisserie|pastr|cookie|cupcake|donut|doughnut/],
  ['BBQ & grill',/bbq|barbecue|grill|hibachi|smoke|brisket/],['Charcuterie',/charcuterie|cheese|brie|grazing/],
  ['Caribbean',/jamaic|caribbean|jerk|haiti|trinidad/],['Mexican',/taco|taquer|mexic|burrito|quesad/],
  ['Italian',/ital|pizza|pasta|trattoria/],['Asian',/ramen|noodle|sushi|asian|japan|korean|pho|dumpling|thai|chinese|viet/],
  ['Burgers & wings',/burger|fries|wing/],['Healthy',/salad|juice|smoothie|vegan|bowl/],['Soul & comfort',/soul|comfort|mac\b|fried chicken|street food/]];
function foodStyle(s){
  /* what they say they cook beats their name, which beats words in their story */
  for(const t of [s.cuisine,(s.cats||[]).join(' '),s.name,s.story]){
    const hit=t&&FOOD_STYLES.find(([,re])=>re.test(String(t).toLowerCase())); if(hit) return hit[0];
  }
  return 'More';
}
/* pop-up kitchens: cook out of a shared or borrowed kitchen (a ghost kitchen), so there is no dining room to walk into.
   Munchor has no field for this yet; a store_types value naming it counts too, so the list can go once one exists. */
const POPUP_KITCHENS=new Set(['402c3c81-397b-ae62-84c9-c5518bf34dfb' /* Hapi HibachiSD, 3085 Reynard Way (owner, 2026-10-31) */]);
/* custom 3D fronts built from the business's own photos (~/munchor-block-3d/foodcourt.py, ROW) */
const CUSTOM_BUILDS={'402c3c81-397b-ae62-84c9-c5518bf34dfb':{stall:'rest_hapi',premium:['exterior'],
    /* the counter picture: a portrait view into the working kitchen through the serving window (hub #1228, K tg 10240), not the old landscape wall; r3.js gives it the window layout */
    counterArt:'/img/3d/fc-counter-rest_hapi-w2.webp',window:true},
  /* Moebachi DC (restaurant): front modelled on the owner's own storefront graphic; inactive until its license is verified, so it attaches the day it goes live */
  '0e759510-e40e-461b-8d1b-db99fe2071e7':{stall:'rest_moebachi',concept:true}};
/* a bar / event service (Steam & Spirit): sells booked packages, not plates. bartender or event_pro, and none of the food kinds: pure caterers who also cook stay as they are. (K tg 11701, hub #1404) */
const isService=s=>{ const t=(s&&s.store_types)||[]; return t.some(x=>/^(bartender|event_pro)$/.test(x))&&!t.some(x=>/^(home_kitchen|restaurant|food_truck|bakery|meal_prep|farmers_market)$/.test(x)); };
const isPopup=s=>POPUP_KITCHENS.has(s.id)||(s.store_types||[]).some(t=>/ghost|pop.?up/i.test(t));
/* the look an owner picked for their own stall (0493, ported from 53bc6ed: not applied to the database yet, so this is fail-open and means automatic looks until it is). It wins over
   the automatic look, but only if it belongs to that place (indie hall finishes incl. the r3-looks.js fronts, truck colors); anything else is ignored. */
const PICKABLE={hall:new Set(['counter','cart','counter_b','cart_b','noodle','grill','sweets','wood','tile','neon','brick','pastel','buffet']),trucks:new Set(['truck','truck_b','truck_c'])};
let STALL_PICKS=new Map();
const pickedLook=(id,place)=>{ const p=STALL_PICKS.get(id); return p&&PICKABLE[place]&&PICKABLE[place].has(p)?p:''; };
function liveStall(s){
  const types=s.store_types||[], truck=types.some(t=>/truck/i.test(t)), munchor=/^munchor\b/i.test(s.name), h=hashOf(s.id),
    pick=munchor?'':pickedLook(s.id,truck?'trucks':s.store_kind==='restaurant'?'restaurants':'hall');
  const cats=(s.food_categories||[]).concat(types.filter(t=>!/home_kitchen|restaurant/.test(t)));
  /* retail rows are Paused for now (Kennedy 11/19: no orders from an unclaimed shop; Retail Lane is browse-only): live:false makes addDish, reorder, canBuy and search all refuse them */
  const retail=s.store_kind==='retail';
  return {id:'live_'+s.id,liveId:s.id,live:!retail,open:!retail,retail,name:s.name,pickup:s.fulfillment_pickup!==false,delivery:!!s.fulfillment_delivery,cook:s.name,kind:truck?'truck':s.store_kind==='restaurant'?'restaurant':s.store_kind==='retail'?'retail':'indie',
    /* Indie Kitchens = indie kitchens, Restaurant Row = restaurants AND food trucks (a truck is kind:'truck' on the row, tagged Food truck; Truck Row folded in 12-23, K tg 19:39) */
    place:truck?'restaurants':s.store_kind==='restaurant'?'restaurants':s.store_kind==='retail'?'retail':'hall',stall:munchor?'truck_munchor':pick?pick:truck?['truck','truck_b','truck_c'][h%3]:s.store_kind==='restaurant'?(isPopup(s)?'row_inside':'row_downtown'):styleFor({cuisine:cats.length?titleCase(cats[0]):'',cats,name:s.name,story:s.bio||''},h),
    brand:BRANDS[h%BRANDS.length],logo:s.avatar_url||'',
    /* the cover photo (not a video cover): a dish with no photo shows the store's own food (r3-menu.js storePic, hub #1397) */
    cover:s.cover_type==='video'||/\.(mp4|mov|webm|m3u8)(\?|$)/i.test(s.cover_url||'')?'':(/^https:\/\//i.test(s.cover_url||'')?s.cover_url:''),coverVideo:(s.cover_type==='video'||/\.(mp4|mov|webm)(\?|$)/i.test(s.cover_url||''))&&/^https:\/\//i.test(s.cover_url||'')&&/\.(mp4|webm)(\?|$)/i.test(s.cover_url)?s.cover_url:'',story:s.bio||'',sections:Array.isArray(s.storefront_sections)&&s.storefront_sections.length?s.storefront_sections.filter(k=>['packages','shop','feed','menu'].includes(k)):null,area:s.public_area||'',wait:15,picked:!!pick,types,
    /* the public (approximate) pin and delivery reach, for "near you" (near.js) */
    lat:isFinite(parseFloat(s.public_lat))?parseFloat(s.public_lat):undefined,lng:isFinite(parseFloat(s.public_lng))?parseFloat(s.public_lng):undefined,radius:Number(s.delivery_radius_mi)||6,
    reveal:['public','on_paid','on_ready'].includes(s.location_reveal)?s.location_reveal:'on_ready',
    ...(CUSTOM_BUILDS[s.id]||{}),popup:isPopup(s),ownerId:/^[0-9a-f-]{36}$/i.test(String(s.owner_id||''))?s.owner_id:'',
    service:isService(s),cats,cuisine:cats.length?titleCase(cats[0]):(s.store_kind==='restaurant'?'Restaurant':s.store_types&&isService(s)?'Event bar':'Home kitchen')};
}
/* business social: what the kitchen posts on Munchor and what people post about it (owner, 2026-10-31).
   posts_public is the same public view the Munchor feed reads; nothing here can write. */
const Social={_c:{},
  load(st){
    if(typeof LIVE==='undefined'||!st||!st.live) return Promise.resolve(null);
    const id=st.liveId, own=st.ownerId, U=/^[0-9a-f-]{36}$/i;
    if(!U.test(id)) return Promise.resolve(null);
    if(this._c[id]) return this._c[id];
    const h={apikey:LIVE.key,Authorization:'Bearer '+LIVE.key}, or=[`store_id.eq.${id}`,`author_store_id.eq.${id}`].concat(U.test(own||'')?[`author_id.eq.${own}`]:[]).join(',');
    const httpsOnly=u=>/^https:\/\//i.test(String(u||''))?u:'';
    return this._c[id]=fetch(`${LIVE.url}/rest/v1/posts_public?select=id,kind,title,caption,description,poster_url,video_url,created_at,author_id,store_id,author_store_id,expires_at&or=(${or})&order=created_at.desc&limit=12`,{headers:h})
      .then(r=>r.ok?r.json():Promise.reject(r.status))
      .then(async rows=>{
        const now=Date.now(), posts=rows.filter(p=>U.test(String(p.id))&&!(p.expires_at&&Date.parse(p.expires_at)<now));
        const ids=[...new Set(posts.map(p=>p.author_id).filter(a=>U.test(String(a))))]; let who={};
        if(ids.length){ try{ const pr=await fetch(`${LIVE.url}/rest/v1/profiles?select=id,username,photo_url&id=in.(${ids.join(',')})`,{headers:h}).then(r=>r.ok?r.json():[]);
          pr.forEach(x=>{who[x.id]={user:String(x.username||''),photo:httpsOnly(x.photo_url)};}); }catch(e){} }
        return posts.map(p=>({id:p.id,fromKitchen:p.author_store_id===id||(own&&p.author_id===own),
          text:String(p.caption||p.title||p.description||'').trim(),pic:httpsOnly(p.poster_url),video:!!p.video_url,at:p.created_at,who:who[p.author_id]||{}}));
      }).catch(()=>{ delete this._c[id]; return null; });
  }
};
/* The database answers at most 1,000 rows per request, so a table is read a page at a time (limit/offset) until a short
   page. Every query carries an id tiebreak so a page never repeats or skips a row. A first page that fails throws (the
   caller decides); a later page that fails keeps what has loaded and logs once, so a slow second page never blanks the street. */
/* Catering packages (Munchor src/lib/packages.ts): the is_package flag (0247) is the real answer; SRVD wrote a " [pkg]" name suffix and a
   "Package · per person — notes" description for weeks before it, and those rows are still live. A plate described "Packaged fresh daily" or
   "Package combo: ..." is not one: only the SRVD form (Package then ·, — or -) counts. */
const PKG_LEGACY_DESC=/^Package\s*(·|—|-|$)/;
function isPackageRow(p,flagged){ return !!(flagged&&flagged.has(p.id))||String(p.name||'').includes('[pkg]')||PKG_LEGACY_DESC.test(String(p.description||'')); }
function packageOf(p,x,httpsOnly,now){
  const raw=String(p.description||''), perPerson=/^Package\s*·\s*per person/i.test(raw);
  const body=raw.replace(/^Package[^\n—]*—?\s*/,'').split('\n')[0].trim().slice(0,140);   /* the "[pkg]" marker and the legacy prefix are plumbing: never shown */
  const sv=Number(x&&x.serves);
  return {id:'pk_'+p.id,productId:p.id,stallId:'live_'+p.store_id,name:String(p.name||'').replace('[pkg]','').trim().slice(0,80),priceCents:p.price_cents,desc:body,photo:httpsOnly(p.image_url),video:/\.(mp4|webm)(\?|$)/i.test(String(x&&x.video_url||''))?httpsOnly(x.video_url):'',
    serves:sv>0?Math.floor(sv):0,perPerson,depositCents:Number(x&&x.deposit_cents)>0&&Number(x.deposit_cents)<p.price_cents?Number(x.deposit_cents):0,
    soldOut:p.available===false||!!(p.unavailable_until&&Date.parse(p.unavailable_until)>now)};
}
const hasCatering=s=>!!(s&&s.live&&(s.packages||[]).some(k=>!k.soldOut));
const PAGE_ROWS=1000, MAX_PAGES=40;   /* a hard stop (40,000 rows) so a misbehaving answer can never loop the page */
let _pageWarned=false;
async function fetchPages(url,headers,{strict=true,fetchImpl=fetch}={}){
  const rows=[];
  for(let from=0;from<PAGE_ROWS*MAX_PAGES;from+=PAGE_ROWS){
    let page;
    try{
      const r=await fetchImpl(`${url}&limit=${PAGE_ROWS}&offset=${from}`,{headers});
      if(!r.ok) throw r.status;
      page=await r.json(); if(!Array.isArray(page)) throw 'bad page';
    }catch(e){
      if(from===0&&strict) throw e;
      if(!_pageWarned){ _pageWarned=true; try{ console.warn('Neighborhood: a page of the catalog did not load; showing what did',from===0?'(first page)':'(offset '+from+')'); }catch(_){ } }
      break;
    }
    rows.push(...page);
    if(page.length<PAGE_ROWS) break;
  }
  return rows;
}
async function loadLive(){
  if(typeof LIVE==='undefined')return false;
  const h={apikey:LIVE.key,Authorization:'Bearer '+LIVE.key};
  try{
    const nowIso=new Date().toISOString();
    /* the owner's "hide sold-out items" choice (0485): asked separately and fail-open, so a database
       without the column (or a slow answer) just shows sold-out dishes at the bottom, as before */
    const hideP=fetchPages(`${LIVE.url}/rest/v1/stores?select=id,hide_sold_out&is_active=eq.true&hide_sold_out=eq.true&order=id`,h,{strict:false}).catch(()=>[]);
    /* the owner's "Quote requests" switch (SRVD Neighborhood storefront editor): shows Request a quote. Fail-open and off by default: a database without the column just has no button */
    const quoteP=fetch(`${LIVE.url}/rest/v1/stores_public?select=id&is_active=eq.true&accepts_quote_requests=eq.true`,{headers:h}).then(r=>r.ok?r.json():[]).catch(()=>[]);
    /* catering packages (is_package, 0247) and pre-order dates (0502) are asked separately and fail-open, like hide_sold_out:
       the plate query below is untouched, so a database without these columns just shows every dish as a dish, as before */
    const pkgP=fetch(`${LIVE.url}/rest/v1/products?select=id,is_package,serves,deposit_cents,video_url&or=(is_package.eq.true,name.ilike.*%5Bpkg%5D*,description.ilike.Package*)`,{headers:h}).then(r=>r.ok?r.json():[]).catch(()=>[]);
    const preP=fetch(`${LIVE.url}/rest/v1/products?select=id,preorder_ready_at,preorder_cutoff_at&preorder=eq.true`,{headers:h}).then(r=>r.ok?r.json():[]).catch(()=>[]);
    /* per-dish lead time (0570). Asked separately and fail-open like the pre-order dates: a database without the column just falls back to reading the description */
    const noticeP=fetch(`${LIVE.url}/rest/v1/products?select=id,notice_hours&notice_hours=not.is.null`,{headers:h}).then(r=>r.ok?r.json():[]).catch(()=>[]);
    /* Restaurant Row restaurants their owners published (0492). Fail-open: a database without the function just has none. */
    /* owner-picked stall looks (0493). Fail-open: a database without the function just means automatic looks. */
    const picksP=fetch(`${LIVE.url}/rest/v1/rpc/neighborhood_stall_picks`,{method:'POST',headers:{...h,'Content-Type':'application/json'},body:'{}'}).then(r=>r.ok?r.json():[]).catch(()=>[]);
    const pubP=fetch(`${LIVE.url}/rest/v1/rpc/neighborhood_published_stalls`,{method:'POST',headers:{...h,'Content-Type':'application/json'},body:'{}'}).then(r=>r.ok?r.json():[]).catch(()=>[]);
    const [st,pr,mn,ts,ls,sl]=await Promise.all([
      fetchPages(`${LIVE.url}/rest/v1/stores_public?select=id,name,bio,location_reveal,store_kind,store_types,food_categories,avatar_url,cover_url,cover_type,storefront_sections,public_area,public_lat,public_lng,delivery_radius_mi,is_sample,fulfillment_pickup,fulfillment_delivery&is_active=eq.true&order=created_at,id`,h).catch(()=>fetchPages(`${LIVE.url}/rest/v1/stores?select=id,name,bio,location_reveal,store_kind,store_types,food_categories,avatar_url,cover_url,cover_type,storefront_sections,public_area,public_lat,public_lng,delivery_radius_mi,is_sample,fulfillment_pickup,fulfillment_delivery&is_active=eq.true&order=created_at,id`,h)),
      fetchPages(`${LIVE.url}/rest/v1/products?select=id,store_id,name,description,price_cents,image_url,video_url,available,unavailable_until,option_groups,preorder,sort_order,category,menu_id&sales_channel=eq.plate&order=sort_order.asc.nullslast,id`,h),
      fetchPages(`${LIVE.url}/rest/v1/menus?select=id,store_id,name,sort,is_active,schedule_mode,schedule_days,schedule_start,schedule_end&order=sort.asc,id`,h,{strict:false}).catch(()=>[]),
      /* food trucks: the weekly route (0342) and "we're HERE right now" (Go Live, 0239) — both public, both set from SRVD */
      fetch(`${LIVE.url}/rest/v1/truck_stops?select=id,store_id,label,address,lat,lng,days,start_local,end_local,timezone,note&active=eq.true`,{headers:h}).then(r=>r.ok?r.json():[]).catch(()=>[]),
      fetch(`${LIVE.url}/rest/v1/live_selling_sessions?select=store_id,place_label,lat,lng,note,starts_at,ends_at&active=eq.true&ended_at=is.null&ends_at=gt.${encodeURIComponent(nowIso)}`,{headers:h}).then(r=>r.ok?r.json():[]).catch(()=>[]),
      /* pickup spots Munchor shows to everyone: only stores that chose a PUBLIC address (store_locations RLS, 0202/0232) */
      fetch(`${LIVE.url}/rest/v1/store_locations?select=store_id,label,exact_address,kind&is_default=eq.true`,{headers:h}).then(r=>r.ok?r.json():[]).catch(()=>[])]);
    /* ids end up inside onclick handlers, so anything that is not a plain uuid is dropped, not escaped */
    const isId=x=>/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(x)), now=Date.now();
    const httpsOnly=u=>/^https:\/\//i.test(String(u||''))?u:'';
    STALL_PICKS=new Map((Array.isArray(await picksP)?await picksP:[]).filter(x=>x&&isId(x.id)&&typeof x.stall==='string').map(x=>[x.id,x.stall]));
    const stalls=st.filter(s=>isId(s.id)&&!s.is_sample&&!/\btest\b/i.test(s.name)).map(s=>({...s,avatar_url:httpsOnly(s.avatar_url)})).map(liveStall), ids=new Set(stalls.map(s=>s.liveId));
    const pkgRows=new Map((Array.isArray(await pkgP)?await pkgP:[]).filter(x=>x&&isId(x.id)).map(x=>[x.id,x]));
    const preRows=new Map((Array.isArray(await preP)?await preP:[]).filter(x=>x&&isId(x.id)).map(x=>[x.id,x]));
    const noticeRows=new Map((Array.isArray(await noticeP)?await noticeP:[]).filter(x=>x&&isId(x.id)).map(x=>[x.id,x]));
    const flagged=new Set([...pkgRows.values()].filter(x=>x.is_package===true).map(x=>x.id)), goodRows=pr.filter(p=>isId(p.id)&&ids.has(p.store_id)&&p.price_cents>0), isPkg=p=>isPackageRow(p,flagged);
    const packages=goodRows.filter(isPkg).map(p=>packageOf(p,pkgRows.get(p.id),httpsOnly,now));
    const validTime=v=>{ const t=Date.parse(v||''); return isFinite(t)?new Date(t).toISOString():''; };
    const svcIds=new Set(stalls.filter(s=>s.service).map(s=>s.liveId));   /* a bar/event service sells packages: its add-ons (per-guest extras) are priced in the written quote, never plates in the cart (K tg 11701) */
    const dishes=goodRows.filter(p=>!isPkg(p)&&!svcIds.has(p.store_id)).map(p=>({id:'lp_'+p.id,productId:p.id,stallId:'live_'+p.store_id,name:p.name,priceCents:p.price_cents,desc:p.description||'',photo:httpsOnly(p.image_url),video:/\.(mp4|webm)(\?|$)/i.test(String(p.video_url||''))?httpsOnly(p.video_url):'',
      soldOut:p.available===false||(p.unavailable_until&&Date.parse(p.unavailable_until)>now),
      /* a dish with options opens the picker (optionSheet); the server re-prices every choice */
      section:String(p.category||'').trim().slice(0,40),menuId:isId(p.menu_id)?p.menu_id:'',
      custom:cleanGroups(p.option_groups).length>0,groups:cleanGroups(p.option_groups),preorder:!!p.preorder,
      preorderReadyAt:validTime((preRows.get(p.id)||{}).preorder_ready_at),preorderCutoffAt:validTime((preRows.get(p.id)||{}).preorder_cutoff_at),noticeHours:noticeOf((noticeRows.get(p.id)||{}).notice_hours,p.description,p.name),tag:''}));
    stalls.forEach(st=>{ st.packages=packages.filter(k=>k.stallId===st.id); });
    /* each store's menus, same fields and the same live-now rule as Munchor Food Hall (src/lib/menuSchedule.ts) */
    const menus=(Array.isArray(mn)?mn:[]).filter(m=>isId(m.id)&&ids.has(m.store_id)).map(m=>({id:m.id,stallId:'live_'+m.store_id,name:String(m.name||'Menu').slice(0,40),sort:Number(m.sort)||0,
      isActive:m.is_active!==false,scheduleMode:m.schedule_mode==='scheduled'?'scheduled':'always',scheduleDays:Array.isArray(m.schedule_days)?m.schedule_days.map(Number):[],scheduleStart:m.schedule_start||'',scheduleEnd:m.schedule_end||''}));
    stalls.forEach(st=>{ st.menus=menus.filter(m=>m.stallId===st.id); });
    const hiding=new Set((await hideP).map(x=>x&&x.id)); stalls.forEach(st=>{ st.hideSoldOut=hiding.has(st.liveId); });
    { const qs=await quoteP; const quoting=new Set((Array.isArray(qs)?qs:[]).map(x=>x&&x.id)); stalls.forEach(st=>{ st.acceptsQuotes=quoting.has(st.liveId); }); }
    const fin=n=>typeof n==='number'&&isFinite(n);
    stalls.forEach(st=>{ const p=(Array.isArray(sl)?sl:[]).find(x=>x.store_id===st.liveId&&x.exact_address);
      st.pickupSpot=p&&st.reveal==='public'?{label:String(p.label||'').slice(0,80),address:String(p.exact_address).slice(0,240),meetup:p.kind==='meetup'}:null; });
    stalls.forEach(st=>{
      st.stops=(Array.isArray(ts)?ts:[]).filter(x=>x.store_id===st.liveId&&fin(x.lat)&&fin(x.lng)).map(x=>({label:String(x.label||'').slice(0,120),address:String(x.address||'').slice(0,240),lat:x.lat,lng:x.lng,
        days:Array.isArray(x.days)?x.days.map(Number):[],start:String(x.start_local||''),end:String(x.end_local||''),tz:String(x.timezone||'America/New_York'),note:String(x.note||'').slice(0,240)}));
      const live=(Array.isArray(ls)?ls:[]).filter(x=>x.store_id===st.liveId&&fin(x.lat)&&fin(x.lng)&&Date.parse(x.starts_at)<=Date.now()).sort((a,b)=>Date.parse(b.starts_at)-Date.parse(a.starts_at))[0];
      st.liveSpot=live?{label:String(live.place_label||'').slice(0,120),lat:live.lat,lng:live.lng,note:String(live.note||'').slice(0,240),until:live.ends_at}:null;
    });
    /* published restaurants: once ordering is live the real store takes the front; until then a showcase with the owner's menu */
    const pubRows=(await pubP), pub={stalls:[],dishes:[]}, STALLKEY=/^[a-z0-9_]{3,40}$/;
    (Array.isArray(pubRows)?pubRows:[]).filter(x=>x&&isId(x.store_id)&&STALLKEY.test(String(x.stall||''))).forEach(x=>{
      const lv=stalls.find(s=>s.liveId===x.store_id);
      if(lv){ lv.stall=x.stall; lv.picked=true; if(/^#[0-9a-f]{6}$/i.test(x.brand||'')) lv.brand=x.brand; return; }
      const id='pub_'+x.store_id;
      pub.stalls.push({id,claimed:true,sample:true,open:true,brand:/^#[0-9a-f]{6}$/i.test(x.brand||'')?x.brand:'#1b1b1d',name:String(x.name||'').slice(0,80),cuisine:String(x.cuisine||'Restaurant').slice(0,40),cook:String(x.name||'').slice(0,80),
        kind:'restaurant',place:['restaurants','hall'].includes(x.place)?x.place:'restaurants',stall:x.stall,wait:Number(x.wait)||15,area:String(x.area||'').slice(0,160),hours:String(x.hours||'').slice(0,80),
        story:String(x.story||'').slice(0,400),logo:httpsOnly(x.avatar_url)});
      (Array.isArray(x.menu)?x.menu:[]).filter(m=>isId(m.id)&&m.price_cents>0).forEach(m=>pub.dishes.push({id:'pd_'+m.id,productId:m.id,stallId:id,name:String(m.name||'').slice(0,80),priceCents:m.price_cents,
        desc:String(m.description||'').slice(0,200),photo:httpsOnly(m.image_url),soldOut:false,section:String(m.section||'').slice(0,40),tag:''}));
    });
    DB.setLive({stalls,dishes,pub,at:Date.now()}); return true;
  }catch(e){ return false; }
}
