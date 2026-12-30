/* ============================================================
   LIVE MAP TRACKING: the order screen for a delivery (and a pickup with a kitchen pin).
   The map is the main thing (top, ~60%); a frosted "liquid glass" sheet holds the status, ETA, step tracker,
   driver, items and help. Drag the sheet between half and full; the map stays interactive.
   Data is whatever the backend already lets the BUYER read (RLS): courier_deliveries (courier name, location, ETA),
   delivery_runs (own-driver status and position), orders.delivery_lat/lng (their own address) and the kitchen's
   PUBLIC approximate pin (stores.public_lat/lng). Nothing here writes, and no exact kitchen address is ever used.
   Map: MapLibre GL (self-hosted in /vendor) + OpenFreeMap tiles (keyless). Loaded only when this screen opens.
   ?demo=1 shows fixture orders (#/order/demo-transit, demo-cooking, demo-delivered, ...) for design review.
   ============================================================ */
"use strict";
const Track=(()=>{
const ML='/vendor/maplibre-gl-5.24.1';
const STYLE={light:'https://tiles.openfreemap.org/styles/positron',dark:'https://tiles.openfreemap.org/styles/dark'};
const POLL_MS=6000;
const DEMO=/[?&]demo=1\b/.test(location.search);
const reduce=()=>{ try{ return matchMedia('(prefers-reduced-motion: reduce)').matches; }catch(e){ return false; } };
const dark=()=>{ if(window.NBTheme) return NBTheme.dark(); try{ return matchMedia('(prefers-color-scheme: dark)').matches; }catch(e){ return false; } };
const STEPS_DELIVERY=['Placed','Cooking','Picked up','On the way','Delivered'], STEPS_PICKUP=['Placed','Cooking','Ready'];
let S=null;   /* the one order on screen: {id,o,cd,run,kitchen,drop,map,...}; kept across re-renders so the map never rebuilds */

/* ---------- geometry ---------- */
const rad=d=>d*Math.PI/180;
function meters(a,b){ const R=6371000,dLa=rad(b[1]-a[1]),dLn=rad(b[0]-a[0]),h=Math.sin(dLa/2)**2+Math.cos(rad(a[1]))*Math.cos(rad(b[1]))*Math.sin(dLn/2)**2; return 2*R*Math.asin(Math.sqrt(h)); }
const pt=(lat,lng)=>{ lat=Number(lat); lng=Number(lng); return Number.isFinite(lat)&&Number.isFinite(lng)&&Math.abs(lat)<=90&&Math.abs(lng)<=180&&!(lat===0&&lng===0)?[lng,lat]:null; };
const lerp=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];

/* ---------- loading MapLibre (only when the screen opens) ---------- */
let _ml=null;
function webgl(){ try{ const c=document.createElement('canvas'); return !!(c.getContext('webgl2')||c.getContext('webgl')); }catch(e){ return false; } }
function loadMap(){
  if(_ml) return _ml;
  _ml=new Promise((ok,no)=>{
    if(window.maplibregl) return ok(window.maplibregl);
    const css=document.createElement('link'); css.rel='stylesheet'; css.href=ML+'.css'; document.head.appendChild(css);
    const sc=document.createElement('script'); sc.src=ML+'.js';
    sc.onload=()=>{ try{ window.maplibregl.setWorkerUrl('/vendor/maplibre-gl-worker-5.24.1.js'); ok(window.maplibregl); }catch(e){ no(e); } };
    sc.onerror=()=>{ _ml=null; no(new Error('map')); }; document.head.appendChild(sc);
  });
  return _ml;
}

/* ---------- fixtures (?demo=1 only) ---------- */
const DEMO_K=[-78.8986,35.994], DEMO_D=[-78.8612,35.9724];
function demoState(kind){
  const base={id:'demo-'+kind,status:'preparing',paid:true,fulfillment:'delivery',store_id:'demo',created_at:new Date(Date.now()-22*60000).toISOString(),total_cents:3184,subtotal_cents:2450,fee_cents:199,tax_cents:185,tip_cents:350,delivery_fee_cents:0,
    order_items:[{name:'Jerk Chicken Plate',qty:1},{name:'Beef Patty',qty:2},{name:'Sorrel',qty:1}],delivery_address:'418 Hillside Ave, Durham NC'};
  const cd={status:'created',provider:'munchor',courier_name:'Marcus T.',courier_lat:null,courier_lng:null,dropoff_eta:null,tracking_url:null};
  const p=Math.min(.97,Math.max(.03,parseFloat((location.search.match(/[?&]p=([0-9.]+)/)||[])[1])||.55));
  const eta=m=>new Date(Date.now()+m*60000).toISOString();
  const pos=f=>{ const q=lerp(DEMO_K,DEMO_D,f); return {courier_lat:q[1]+Math.sin(f*9)*.0016,courier_lng:q[0]+Math.sin(f*7)*.0012}; };
  const m={
    placed:{o:{status:'placed'},cd:null},
    cooking:{o:{status:'preparing'},cd:{...cd,dropoff_eta:eta(29)}},
    ready:{o:{status:'ready'},cd:{...cd,status:'pickup',dropoff_eta:eta(21)}},
    nolocation:{o:{status:'ready'},cd:{...cd,status:'pickup',dropoff_eta:eta(18)},run:{id:'demo-run',status:'picked_up'}},
    transit:{o:{status:'ready'},cd:{...cd,status:'enroute',...pos(p),dropoff_eta:eta(Math.max(1,Math.round(14*(1-p))))},run:{id:'demo-run',status:'delivering',driver_lat:pos(p).courier_lat,driver_lng:pos(p).courier_lng,driver_ping_at:new Date().toISOString()}},
    delivered:{o:{status:'completed'},cd:{...cd,status:'delivered',...pos(.99)},run:{status:'delivered',delivered_at:new Date(Date.now()-4*60000).toISOString()}},
    canceled:{o:{status:'canceled'},cd:null},
    failed:{o:{status:'preparing'},cd:{...cd,status:'failed'}},
    pickup:{o:{status:'preparing',fulfillment:'pickup',pickup_time:new Date(Date.now()+12*60000).toISOString()},cd:null}
  }[kind]||{o:{},cd:null};
  return {o:{...base,...m.o},cd:m.cd,run:m.run||null,p};
}
const isDemo=id=>DEMO&&/^demo-/.test(String(id));

/* ---------- reading the backend (read-only; every failure is soft) ---------- */
const soft=r=>r&&!r.error?r.data||null:null;
const netErr=r=>!!(r&&r.error&&/fetch|network|load failed|timeout/i.test(String(r.error.message||'')));
async function fetchLive(){
  if(isDemo(S.id)){ const d=demoState(S.id.slice(5)); S.o={...S.o,...d.o}; return {o:S.o,cd:d.cd,run:d.run,ok:true}; }
  const id=S.id;
  const [c,r]=await Promise.all([
    sb.from('courier_deliveries').select('status,provider,courier_name,courier_lat,courier_lng,dropoff_eta,tracking_url,updated_at').eq('order_id',id).maybeSingle().then(x=>x,e=>({error:{message:'network '+e}})),
    sb.from('delivery_runs').select('id,status,driver_lat,driver_lng,driver_ping_at,picked_up_at,delivered_at').eq('order_id',id).not('status','in','(canceled,expired)').order('created_at',{ascending:false}).limit(1).maybeSingle().then(x=>x,e=>({error:{message:'network '+e}}))]);
  let o=S.o;
  try{ const ch=await Orders.refresh(); o=Orders.get(id)||o; }catch(e){ if(!navigator.onLine||/fetch|network/i.test(String(e&&e.message))) return {ok:false}; }
  if(netErr(c)&&netErr(r)) return {ok:false};
  return {o,cd:soft(c),run:soft(r),ok:true};
}
/* where the buyer lives: their own order row (separate query, so a missing column can never break the order list) */
async function loadDrop(){
  if(S.dropTried||S.drop) return; S.dropTried=true;
  if(isDemo(S.id)){ S.drop=DEMO_D; S.address=S.o.delivery_address; paint(true); return; }
  try{
    const {data}=await sb.from('orders').select('delivery_lat,delivery_lng,delivery_address').eq('id',S.id).maybeSingle();
    if(data){ S.address=data.delivery_address||''; S.drop=pt(data.delivery_lat,data.delivery_lng);
      if(!S.drop&&S.address){ const r=await fetch(`https://photon.komoot.io/api/?limit=1&q=${encodeURIComponent(S.address)}`); const j=await r.json(); const c=j&&j.features&&j.features[0]&&j.features[0].geometry&&j.features[0].geometry.coordinates; if(c) S.drop=pt(c[1],c[0]); } }
  }catch(e){}
  paint(true);
}

/* ---------- what the person should read ---------- */
function derive(){
  const o=S.o, cd=S.cd, run=S.run, del=o.fulfillment==='delivery', st=o.status, rs=run&&run.status, cs=cd&&cd.status;
  const name=cd&&cd.courier_name?String(cd.courier_name).split(' ')[0]:'';
  const d={del,steps:del?STEPS_DELIVERY:STEPS_PICKUP,step:0,key:'placed',head:'',sub:'',eta:null,etaClock:'',done:false,bad:false,driver:null};
  const eta=cd&&cd.dropoff_eta?new Date(cd.dropoff_eta).getTime():null;
  const mins=eta?Math.max(0,Math.ceil((eta-Date.now())/60000)):null;
  if(st==='canceled'||st==='refunded'){ Object.assign(d,{key:'canceled',bad:true,done:true,head:st==='refunded'?'Refunded':'Canceled',sub:st==='refunded'?'The refund is on its way back to your card.':'This order was canceled. If you were charged, the refund goes back to your card.'}); return d; }
  if(del){
    if(st==='completed'||cs==='delivered'||rs==='delivered'){ Object.assign(d,{key:'delivered',step:4,done:true,head:'Delivered',sub:'Enjoy. Come back hungry.'}); }
    else if(rs==='delivering'||cs==='enroute'){ Object.assign(d,{key:'enroute',step:3,head:mins!=null?(mins<=1?'Arriving now':`Arriving in ${mins} min`):'On the way',sub:name?`${name} has your order.`:'Your driver has your order.'}); }
    else if(rs==='picked_up'){ Object.assign(d,{key:'pickedup',step:2,head:'Picked up',sub:name?`${name} just left the kitchen.`:'Your driver just left the kitchen.'}); }
    else if(cs==='canceled'||cs==='failed'){ Object.assign(d,{key:'failed',bad:true,step:st==='preparing'||st==='ready'?1:0,head:'There’s a problem with the delivery',sub:'We’re looking into it. Tap Help and we’ll sort it out right away.'}); }
    else if(rs==='at_store'){ Object.assign(d,{key:'atstore',step:1,head:'Your driver is at the kitchen',sub:'Picking up your food now.'}); }
    else if(st==='ready'){ Object.assign(d,{key:'ready',step:1,head:'Your food is ready',sub:name?`${name} is heading to the kitchen.`:cs==='pickup'||cs==='created'||rs?'Your driver is heading to the kitchen.':'Waiting for a driver to pick it up.'}); }
    else if(st==='preparing'){ Object.assign(d,{key:'cooking',step:1,head:'The kitchen is cooking',sub:name?`${name} will pick it up when it’s ready.`:'It’s on the line now. We’ll show your driver once they’re on it.'}); }
    else if(st==='accepted'){ Object.assign(d,{key:'accepted',step:0,head:'The kitchen has your order',sub:'They’ll start cooking in a moment.'}); }
    else Object.assign(d,{key:'placed',step:0,head:'Order sent',sub:'Waiting for the kitchen to accept it.'});
    if(eta&&!d.done&&eta>Date.now()) d.etaClock=clock(eta);
    if(cd&&(cd.courier_name||['created','pickup','enroute'].includes(cs))||rs&&!['offered'].includes(rs)) d.driver={name:cd&&cd.courier_name||'',provider:cd&&cd.provider||'',url:cd&&/^https:\/\//.test(cd.tracking_url||'')?cd.tracking_url:''};
  }else{
    if(st==='completed') Object.assign(d,{key:'delivered',step:2,done:true,head:'Picked up',sub:'Enjoy. Come back hungry.'});
    else if(st==='ready') Object.assign(d,{key:'ready',step:2,head:'Ready: come get it!',sub:'Your food is up.'});
    else if(st==='preparing') Object.assign(d,{key:'cooking',step:1,head:'The kitchen is cooking',sub:'It’s on the line now.'});
    else if(st==='accepted') Object.assign(d,{key:'accepted',step:0,head:'The kitchen has your order',sub:'They’ll start cooking in a moment.'});
    else Object.assign(d,{key:'placed',step:0,head:'Order sent',sub:'Waiting for the kitchen to accept it.'});
    if(o.pickup_time&&!d.done) d.etaClock=clock(o.pickup_time);
  }
  return d;
}
/* the driver's pin: only while they are really on the job, and never a stale dot (older than 3 min) */
function driverPos(d){
  if(!d.del||d.done||d.bad) return null; /* delivered: the "You" pin turns green, no driver dot on top of it */
  const run=S.run, cd=S.cd;
  const stale=r=>r&&r.driver_ping_at&&Date.now()-new Date(r.driver_ping_at).getTime()>3*60000;
  return (run&&!stale(run)&&pt(run.driver_lat,run.driver_lng))||(cd&&['pickup','enroute'].includes(cd.status)&&pt(cd.courier_lat,cd.courier_lng))||null;
}

/* ---------- the screen ---------- */
const place=o=>{ const s=DB.stall('live_'+o.store_id); return s&&isFinite(s.lng)&&isFinite(s.lat)?pt(s.lat,s.lng):null; };
function wants(o){
  if(!o) return false; if(isDemo(o.id)) return true;
  if(!webgl()||!o.paid) return false;
  return o.fulfillment==='delivery'||!!place(o);
}
function view(o){
  const same=S&&S.id===o.id; if(!same){ teardown(); S={id:o.id,o,cd:null,run:null,full:false,follow:true,sig:{},offline:false,fails:0}; }
  S.o=o; S.kitchen=isDemo(o.id)?DEMO_K:place(o)||S.kitchen||null;
  const v=scr(`<div class="trk${dark()?' d':''}" id="trk" data-state="loading">
    <div class="trk-map" id="trkmapslot"><div class="trk-tint" aria-hidden="true"></div></div>
    <div class="trk-top"><button class="trk-glass trk-back" aria-label="Back to your orders" onclick="goBack('#/orders')">${ic('chevLeft')}</button>
      <div class="trk-glass trk-pill" id="trkpill"></div></div>
    <div class="trk-note trk-glass" id="trknote" role="status" hidden></div>
    <button class="trk-glass trk-recenter" id="trkrecenter" aria-label="Show the whole trip on the map" hidden>${ic('pin','sm')}</button>
    <section class="trk-sheet" id="trksheet" aria-label="Order status and details">
      <button class="trk-grab" id="trkgrab" aria-expanded="false" aria-controls="trkmore" aria-label="Show order details"><i></i></button>
        <div class="trk-head" id="trkhead"></div>
      <div class="trk-steps" id="trksteps"></div>
      <div id="trkdriver"></div>
      <div class="trk-more" id="trkmore" inert></div>
    </section></div>`,'','trk-scr');
  v._after=()=>start(v);
  return v;
}
function start(v){
  const root=v.querySelector('#trk'); S.root=root;
  S.sig={}; /* a re-rendered screen has fresh, empty regions: repaint them all */
  const slot=root.querySelector('#trkmapslot');
  if(S.holder){ slot.appendChild(S.holder); } /* same order re-rendered: the live map moves into the new screen as is */
  size(); paint(true);
  if(S.map) S.map.resize(); if(window.ResizeObserver){ if(S.ro) S.ro.disconnect(); S.ro=new ResizeObserver(()=>{ size(); fit(); }); S.ro.observe(root); }
  bindSheet();
  root.querySelector('#trkrecenter').onclick=()=>{ S.follow=true; fit(true); root.querySelector('#trkrecenter').hidden=true; };
  loadDrop();
  if(!S.map&&!S.mapFailed) openMap();
  poll(true);
  clearInterval(window._liveTimer);
  window._liveTimer=setInterval(()=>{ if(document.visibilityState==='visible'&&(!S.d||!S.d.done||S.finalPolls<2)) poll(); },POLL_MS);
  S.vis=S.vis||(()=>{ if(document.visibilityState==='visible'&&S) poll(); }); document.addEventListener('visibilitychange',S.vis);
  S.on=S.on||(()=>{ if(S){ S.offline=false; poll(true); } }); S.off=S.off||(()=>{ if(S){ S.offline=true; paint(); } });
  addEventListener('online',S.on); addEventListener('offline',S.off);
  if(!S.hash){ S.hash=()=>{ const r=(location.hash||'').slice(1); if(S&&r!=='/order/'+S.id) teardown(); }; addEventListener('hashchange',S.hash); }
  if(!S.scheme&&window.matchMedia){ S.scheme=matchMedia('(prefers-color-scheme: dark)'); S.schemeFn=()=>{ if(S&&S.map){ S.map.setStyle(STYLE[dark()?'dark':'light']); } if(S&&S.root) S.root.classList.toggle('d',dark()); }; S.scheme.addEventListener&&S.scheme.addEventListener('change',S.schemeFn); document.addEventListener('nbtheme',S.schemeFn); }
  realtime();
}
function realtime(){
  if(S.chan||isDemo(S.id)||!sb||!sb.channel) return;
  try{ S.chan=sb.channel('trk-'+S.id);
    ['courier_deliveries','delivery_runs'].forEach(t=>S.chan.on('postgres_changes',{event:'*',schema:'public',table:t,filter:'order_id=eq.'+S.id},()=>poll(true)));
    S.chan.subscribe(); }catch(e){ S.chan=null; }
}
async function poll(now){
  if(!S||S.busy) return; S.busy=true; const mine=S;
  try{ const r=await fetchLive(); if(S!==mine) return;
    if(!r.ok){ S.fails++; if(S.fails>=2||!navigator.onLine) S.offline=true; }
    else{ S.fails=0; S.offline=false; S.o=r.o||S.o; S.cd=r.cd; S.run=r.run; S.lastOk=Date.now(); }
    if(S.d&&S.d.done&&r.ok) S.finalPolls=(S.finalPolls||0)+1;
    paint();
  }finally{ if(S) S.busy=false; }
}
function teardown(){
  if(!S) return;
  clearInterval(window._liveTimer); window._liveTimer=null; cancelAnimationFrame(S.raf); clearInterval(S.dash);
  document.removeEventListener('visibilitychange',S.vis); removeEventListener('online',S.on); removeEventListener('offline',S.off); removeEventListener('hashchange',S.hash);
  S.scheme&&S.scheme.removeEventListener&&S.scheme.removeEventListener('change',S.schemeFn);
  if(S.ro) S.ro.disconnect(); if(S.chan&&sb){ try{ sb.removeChannel(S.chan); }catch(e){} }
  if(S.map){ try{ S.map.remove(); }catch(e){} } if(S.holder&&S.holder.parentNode) S.holder.remove();
  S=null;
}

/* ---------- painting the sheet (in place: no re-render, so nothing jumps) ---------- */
const set=(id,html,key)=>{ const e=S.root&&S.root.querySelector('#'+id); if(!e) return; const k=key||html; if(S.sig[id]===k) return; S.sig[id]=k; e.innerHTML=html; };
function stepsHtml(d){
  const n=d.steps.length, cur=d.step, pct=d.done?100:Math.round(cur/(n-1)*100);
  return `<ol class="trk-ol" style="--n:${n};--pct:${d.bad?Math.round(cur/(n-1)*100):pct}%" aria-label="Order progress">${d.steps.map((s,i)=>`<li class="${d.bad&&i===cur?'bad':i<cur||d.done?'done':i===cur?'on':''}"${i===cur&&!d.done?' aria-current="step"':''}><i>${(i<cur||d.done&&!d.bad)?ic('check','xs'):''}</i><span>${esc(s)}</span></li>`).join('')}</ol>`;
}
function driverHtml(d){
  if(!d.del||!d.driver||d.bad) return '';
  const nm=d.driver.name||'Your driver', who=d.driver.provider==='munchor'?'Munchor driver':'Delivery partner';
  return `<div class="trk-driver"><span class="av" aria-hidden="true">${esc(nm.trim().charAt(0).toUpperCase())}</span><span class="grow"><b>${esc(nm)}</b><br><span class="sm muted">${who}</span></span>${d.driver.url&&!d.done?`<a class="trk-link" href="${esc(d.driver.url)}" target="_blank" rel="noopener">Their tracking ${ic('ext','xs')}</a>`:''}</div>`;
}
function moreHtml(d){
  const o=S.o, items=(o.order_items||[]).map(i=>`<li><span>${esc(i.qty)} ×</span> ${esc(i.name)}</li>`).join('');
  const tot=typeof totalsRows==='function'?totalsRows({subtotalCents:o.subtotal_cents,feeCents:o.fee_cents,deliveryFeeCents:o.delivery_fee_cents,taxCents:o.tax_cents,tipCents:o.tip_cents,discountLines:o.discount_lines||[],storeName:typeof storeName==='function'?storeName(o.store_id):''},o.total_cents||0).replace('>Total<',`>${o.paid?'Paid':'Total'}<`):'';
  return `<div class="trk-block"><div class="fh-kicker">Your order${S.address&&d.del?` · to ${esc(S.address.split(',')[0])}`:''}</div>${items?`<ul class="trk-items">${items}</ul>`:''}${tot}</div>
    <button class="btn trk-help" onclick="Help.open()">${ic('msg','sm')} Help, receipt &amp; changes</button>
    <p class="xs muted" style="margin:8px 2px 0;text-align:center">Message the kitchen${d.del?' or your driver':''}, see your receipt, or cancel before they accept.</p>
    <div class="gap16"></div><button class="btn ghost" onclick="orderAgain('${o.id}',this)">${ic('tray','sm')} Order this again</button>
    <div class="gap8"></div><button class="btn ghost" onclick="go('#/orders')">All your orders</button><div style="height:calc(24px + env(safe-area-inset-bottom))"></div>`;
}
function paint(force){
  if(!S||!S.root) return;
  const d=S.d=derive(), o=S.o, name=isDemo(o.id)?'Demo Kitchen':storeName(o.store_id);
  S.root.dataset.state=d.key; S.root.classList.toggle('bad',d.bad); S.root.classList.toggle('done',d.done&&!d.bad);
  set('trkpill',`<b>${isDemo(o.id)?'#7A3F':esc(shortNo(o.id))}</b><span class="clip">${esc(name)}</span>${isDemo(o.id)?'<em>sample</em>':''}`);
  const eta=d.etaClock&&!d.done?`<span class="trk-eta" aria-label="${d.del?'Expected':'Pickup'} around ${esc(d.etaClock)}">${ic('clock','xs')}${d.del?'Around':'Pickup'} ${esc(d.etaClock)}</span>`:'';
  set('trkhead',`<div class="trk-h"><h1 class="trk-title">${esc(d.head)}</h1>${eta}</div><p class="trk-sub">${esc(d.sub)}</p>`);
  set('trksteps',stepsHtml(d)); set('trkdriver',driverHtml(d)); set('trkmore',moreHtml(d));
  /* a calm line over the map when there is no driver dot yet */
  const dp=driverPos(d), nt=S.root.querySelector('#trknote'); let note='';
  if(S.offline) note='No connection. Showing the last update; we’ll refresh when you’re back.';
  else if(d.del&&!d.done&&!d.bad&&!dp) note=d.step>=2?'Waiting for your driver’s live location':'Driver location appears once your courier picks up';
  else if(S.mapFailed) note='The map isn’t loading. Your order tracker still updates.';
  else if(!S.kitchen&&!S.drop&&!isDemo(o.id)&&S.dropTried) note='We can’t place this order on a map, but the tracker is live.';
  if(nt){ nt.hidden=!note; nt.textContent=note; }
  S.root.querySelector('#trkmapslot').setAttribute('aria-label',`Map of your ${d.del?'delivery':'pickup'}. ${d.head}.`);
  announce(d);
  moveDriver(dp); drawRoute(d,dp); pins();
  if(force) fit();
}
/* a quiet screen-reader announcement when the status changes (not on every poll) */
function announce(d){
  const key=d.key+'|'+(d.head); if(S.said===key) return; const first=S.said===undefined; S.said=key;
  let r=document.getElementById('trklive'); if(!r){ r=document.createElement('div'); r.id='trklive'; r.className='sr'; r.setAttribute('aria-live','polite'); document.body.appendChild(r); }
  if(!first) r.textContent=d.head+'. '+d.sub;
}

/* ---------- the map ---------- */
function pinEl(cls,icon,label,text){ const e=document.createElement('div'); e.className='trk-pin '+cls; e.setAttribute('role','img'); e.setAttribute('aria-label',label); e.innerHTML=`${cls==='d'?'<i class="pulse"></i>':''}<span>${ic(icon)}</span>${text?`<em>${esc(text)}</em>`:''}`; return e; }
async function openMap(){
  const mine=S;
  try{
    const gl=await loadMap(); if(S!==mine) return;
    const holder=document.createElement('div'); holder.className='trk-canvas'; S.holder=holder;
    S.root.querySelector('#trkmapslot').appendChild(holder);
    const start=S.kitchen||S.drop||[-98.5,39.8];
    const map=S.map=new gl.Map({container:holder,style:STYLE[dark()?'dark':'light'],center:start,zoom:S.kitchen||S.drop?13:3,attributionControl:false,dragRotate:false,pitchWithRotate:false,touchPitch:false,fadeDuration:reduce()?0:300,cooperativeGestures:false});
    map.touchZoomRotate.disableRotation();
    map.addControl(new gl.AttributionControl({compact:true}),'top-right');
    map.on('dragstart',e=>{ if(e.originalEvent){ S.follow=false; const b=S.root&&S.root.querySelector('#trkrecenter'); if(b) b.hidden=false; } });
    map.on('style.load',()=>{ routeLayers(); drawRoute(S.d||derive(),S.dp); });
    map.on('load',()=>{ S.root&&(S.root.dataset.map='ready'); const at=holder.querySelector('.maplibregl-compact-show'); if(at) at.classList.remove('maplibregl-compact-show'); fit(); });
    map.on('error',e=>{ const m=String(e&&e.error&&e.error.message||''); if(!S.root||S.mapOk) return; if(/Failed to fetch|NetworkError|Load failed|403|404/i.test(m)&&!map.loaded()) { S.mapFailed=true; paint(); } });
    map.on('idle',()=>{ S.mapOk=true; if(S.mapFailed){ S.mapFailed=false; paint(); } });
    pins(); size();
    if(S.root.querySelector('#trkmapslot')) map.resize();
  }catch(e){ if(S===mine){ S.mapFailed=true; paint(); } }
}
function routeLayers(){
  const m=S&&S.map; if(!m||!m.isStyleLoaded&&false) return;
  const gold=dark()?'#e0bf78':'#8a6a2a';
  ['trk-rest','trk-done'].forEach(id=>{ if(!m.getSource(id)) m.addSource(id,{type:'geojson',data:{type:'FeatureCollection',features:[]}}); });
  if(!m.getLayer('trk-rest-casing')) m.addLayer({id:'trk-rest-casing',type:'line',source:'trk-rest',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':dark()?'#0b0a09':'#fff','line-width':7,'line-opacity':.55}});
  if(!m.getLayer('trk-rest')) m.addLayer({id:'trk-rest',type:'line',source:'trk-rest',layout:{'line-cap':'butt','line-join':'round'},paint:{'line-color':gold,'line-width':3,'line-opacity':.9,'line-dasharray':[1.4,1.6]}});
  if(!m.getLayer('trk-done-casing')) m.addLayer({id:'trk-done-casing',type:'line',source:'trk-done',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':dark()?'#0b0a09':'#fff','line-width':9,'line-opacity':.6}});
  if(!m.getLayer('trk-done')) m.addLayer({id:'trk-done',type:'line',source:'trk-done',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':gold,'line-width':5}});
}
const line=c=>({type:'FeatureCollection',features:c&&c.length>1?[{type:'Feature',geometry:{type:'LineString',coordinates:c},properties:{}}]:[]});
function drawRoute(d,dp){
  const m=S&&S.map; if(!m||!m.getSource||!m.getSource('trk-rest')) return;
  const k=S.kitchen, y=d.del?S.drop:null;
  const done=d.key==='delivered'&&k&&y?[k,y]:dp&&k&&d.key!=='delivered'?[k,dp]:null;
  const rest=d.key==='delivered'||d.bad?null:(dp||k)&&y?[dp||k,y]:null;
  m.getSource('trk-rest').setData(line(rest)); m.getSource('trk-done').setData(line(done));
  /* the dashes march while the driver is moving (not with reduced motion) */
  clearInterval(S.dash);
  if(!reduce()&&d.key==='enroute'&&m.getLayer('trk-rest')){ const seq=[[0,1.6,1.4],[.4,1.6,1],[.8,1.6,.6],[1.2,1.6,.2],[0,.2,1.4,1.4],[0,.6,1.4,1],[0,1,1.4,.6],[0,1.4,1.4,.2]]; let i=0; S.dash=setInterval(()=>{ if(document.visibilityState==='visible'&&S&&S.map&&S.map.getLayer('trk-rest')) S.map.setPaintProperty('trk-rest','line-dasharray',seq[i=(i+1)%seq.length]); },120); }
}
function pins(){
  const m=S&&S.map; if(!m) return; const gl=window.maplibregl; if(!gl) return;
  const put=(k,coord,cls,icon,label,text)=>{ if(!coord){ if(S[k]){ S[k].remove(); S[k]=null; } return; }
    if(!S[k]) S[k]=new gl.Marker({element:pinEl(cls,icon,label,text),anchor:'center'}).setLngLat(coord).addTo(m); else S[k].setLngLat(coord); };
  const d=S.d||derive(), pick=!d.del;
  put('mk',S.kitchen,'k','store',`${storeName(S.o.store_id)}, ${pick?'pickup area':'kitchen'}`,pick?'Pickup area':'Kitchen');
  put('my',d.del?S.drop:null,'y',d.key==='delivered'?'check':'home',d.key==='delivered'?'Delivered to your address':'Your delivery address','You');
  if(S.my){ S.my.getElement().classList.toggle('ok',d.key==='delivered'); const sp=S.my.getElement().querySelector('span'); const icn=d.key==='delivered'?'check':'home'; if(sp&&sp.dataset.i!==icn){ sp.dataset.i=icn; sp.innerHTML=ic(icn); } S.my.getElement().setAttribute('aria-label',d.key==='delivered'?'Delivered to your address':'Your delivery address'); }
  if(S.mk) S.mk.getElement().classList.toggle('dim',d.bad);
}
/* the driver pin glides from where it was to where it is now (one update takes ~POLL_MS, so it never teleports) */
function moveDriver(dp){
  const m=S&&S.map, gl=window.maplibregl; S.dp=dp; if(!m||!gl) return;
  if(!dp){ if(S.md){ S.md.remove(); S.md=null; } S.dcur=null; S.root&&S.root.classList.remove('has-driver'); return; }
  S.root&&S.root.classList.add('has-driver');
  const d=S.d; const label=`${S.d&&S.d.driver&&S.d.driver.name||'Your driver'}${d&&d.done?', delivered':', current position'}`;
  if(!S.md){ S.md=new gl.Marker({element:pinEl('d','car',label),anchor:'center'}).setLngLat(dp).addTo(m); S.dcur=dp; S.md.getElement().classList.toggle('arrived',!!(d&&d.done)); fit(); return; }
  S.md.getElement().setAttribute('aria-label',label); S.md.getElement().classList.toggle('arrived',!!(d&&d.done));
  const from=S.dcur||dp; cancelAnimationFrame(S.raf);
  if(reduce()||meters(from,dp)<2||meters(from,dp)>8000){ S.md.setLngLat(dp); S.dcur=dp; follow(); return; }
  const t0=performance.now(), dur=Math.min(POLL_MS+500,6500);
  const step=t=>{ if(!S||!S.md) return; const f=Math.min(1,(t-t0)/dur); S.dcur=lerp(from,dp,f); S.md.setLngLat(S.dcur); if(f<1) S.raf=requestAnimationFrame(step); else follow(); };
  S.raf=requestAnimationFrame(step);
}
/* keep the trip in view while the driver moves, unless the person has taken the map into their own hands */
function follow(){ if(!S||!S.map||!S.follow||!S.dcur) return; const b=S.map.getBounds&&S.map.getBounds(); const p=S.map.project(S.dcur), pad=padding(); const c=S.map.getCanvas(); const w=c.clientWidth,h=c.clientHeight;
  if(p.x<pad.left||p.x>w-pad.right||p.y<pad.top||p.y>h-pad.bottom) fit(); }
function padding(){ const h=S.root?S.root.clientHeight:700, vis=h-sheetH(); return {top:92,left:48,right:48,bottom:Math.max(60,Math.min(h-120,h-vis+36))}; }
function fit(force){
  const m=S&&S.map; if(!m||!S.root) return; if((!S.follow&&!force)||S.full) return;
  const pts=[S.kitchen,S.d&&S.d.del?S.drop:null,S.dcur].filter(Boolean);
  if(!pts.length) return; const pad=padding(), dur=reduce()||!S.fitted?0:700; S.fitted=true;
  if(pts.length===1){ m.easeTo({center:pts[0],zoom:14.2,padding:pad,duration:dur}); return; }
  const b=pts.reduce((a,p)=>[[Math.min(a[0][0],p[0]),Math.min(a[0][1],p[1])],[Math.max(a[1][0],p[0]),Math.max(a[1][1],p[1])]],[[pts[0][0],pts[0][1]],[pts[0][0],pts[0][1]]]);
  m.fitBounds(b,{padding:pad,maxZoom:15.5,duration:dur});
}

/* ---------- the sheet: half <-> full ---------- */
const HALF_MIN=300,HALF_MAX=400;
function sheetH(){ const h=S&&S.root?S.root.clientHeight:700; return S&&S.full?fullH(h):halfH(h); }
const fullH=h=>Math.max(300,h-96), halfH=h=>Math.min(HALF_MAX,Math.max(HALF_MIN,Math.round(h*.4)));
function size(){
  if(!S||!S.root) return; const h=S.root.clientHeight; if(!h) return;
  const sh=S.root.querySelector('#trksheet'); sh.style.height=fullH(h)+'px'; S.root.style.setProperty('--full',fullH(h)+'px'); S.root.style.setProperty('--half',halfH(h)+'px');
  S.root.style.setProperty('--ty',S.full?'0px':(fullH(h)-halfH(h))+'px'); S.root.style.setProperty('--vis',(S.full?fullH(h):halfH(h))+'px');
}
function snap(full,fromDrag){
  if(!S||!S.root) return; S.full=!!full; const g=S.root.querySelector('#trkgrab'), more=S.root.querySelector('#trkmore');
  S.root.classList.toggle('full',S.full); g.setAttribute('aria-expanded',String(S.full)); g.setAttribute('aria-label',S.full?'Hide order details':'Show order details');
  if(S.full) more.removeAttribute('inert'); else { more.setAttribute('inert',''); const sc=S.root.querySelector('#trksheet'); sc.scrollTop=0; }
  size(); if(!S.full) setTimeout(()=>fit(),30); /* the map only re-frames when it grows back; full view is for reading */
}
function bindSheet(){
  const root=S.root, sh=root.querySelector('#trksheet'), grab=root.querySelector('#trkgrab'); if(sh._bound) return; sh._bound=1;
  let y0=null,t0=0,base=0,moved=false,id=null;
  const range=()=>S.root.clientHeight>0?fullH(S.root.clientHeight)-halfH(S.root.clientHeight):0;
  const onDown=e=>{ if(e.target.closest('a,button:not(.trk-grab)')&&!e.target.closest('.trk-grab')) return;
    /* in full view the details scroll; only the top strip drags the sheet down, so scrolling isn't hijacked */
    if(S.full&&!e.target.closest('.trk-grab,.trk-head,.trk-banner')&&sh.scrollTop>0) return;
    y0=e.clientY; t0=performance.now(); base=S.full?0:range(); moved=false; id=e.pointerId;
    /* listen on the window for this one gesture: a mouse drag leaves the sheet as soon as it goes up */
    addEventListener('pointermove',onMove,{passive:false}); addEventListener('pointerup',onUp); addEventListener('pointercancel',onUp); };
  const onMove=e=>{ if(y0==null||e.pointerId!==id) return; const dy=e.clientY-y0; if(!moved&&Math.abs(dy)<6) return;
    if(!moved){ moved=true; sh.classList.add('drag'); }
    const ty=Math.max(0,Math.min(range(),base+dy)); root.style.setProperty('--ty',ty+'px'); e.preventDefault(); };
  const onUp=e=>{ if(y0==null||e.pointerId!==id) return; removeEventListener('pointermove',onMove); removeEventListener('pointerup',onUp); removeEventListener('pointercancel',onUp); const dy=e.clientY-y0, v=dy/Math.max(1,performance.now()-t0); sh.classList.remove('drag'); y0=null;
    if(!moved){ return; }
    const ty=Math.max(0,Math.min(range(),base+dy)); const wantFull=Math.abs(v)>.45?v<0:ty<range()/2; snap(wantFull,true); S.swallow=true; setTimeout(()=>{ if(S) S.swallow=false; },0); };
  sh.addEventListener('pointerdown',onDown);
  grab.addEventListener('click',()=>{ if(S.swallow) return; snap(!S.full); });
  grab.addEventListener('keydown',e=>{ if(e.key==='ArrowUp'||e.key==='Home'){ e.preventDefault(); snap(true); } else if(e.key==='ArrowDown'||e.key==='End'||e.key==='Escape'){ e.preventDefault(); snap(false); } });
  if(S.full) snap(true);
}

/* ---------- entry points used by the Orders screens ---------- */
function demoOrder(id){ const d=demoState(id.slice(5)); return d.o; }
return {view,wants,isDemo,demoOrder,teardown,get state(){ return S; },fit,derive,refresh(){ if(S) poll(true); }};
})();
