/* ============================================================
   MUNCHOR r3 · THE NEIGHBORHOOD (launch build, branch r3/prod-mode)
   Loads after views, live-order, claim and track. It wraps what is already there (Court, StallView, optBody, heroTags,
   payStall...), so every working flow keeps working underneath. Flags: r3-flags.js. Nothing here writes to the backend.
   Real vs "coming soon": a number is shown only when it can be computed from real rows; everything else is one shared
   dashed ComingSoon chip + sheet (soon()). Checkout is the real one (live-order.js); this layer never touches it.
   ============================================================ */
"use strict";
(function(){
if(!window.R3||!R3.on('r3')) return;
document.documentElement.dataset.r3='1';

/* ---------- icons ---------- */
Object.assign(ICONS,{
  r3home:'<path d="M4 11l8-7 8 7v9a1 1 0 01-1 1h-4v-6H9v6H5a1 1 0 01-1-1z"/>',
  r3reviews:'<rect x="3.5" y="4" width="17" height="13" rx="3"/><path d="M10 8.5l4.5 2.5L10 13.5z" fill="currentColor"/><path d="M8 21h8"/>',
  r3film:'<path d="M12 5v14M5 12h14"/>',
  r3apps:'<rect x="4" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.6"/>',
  r3cube:'<path d="M12 3 4 7.5v9L12 21l8-4.5v-9L12 3Z"/><path d="M4 7.5 12 12l8-4.5M12 12v9"/>',
  r3list:'<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.6" cy="6" r="1" fill="currentColor"/><circle cx="4.6" cy="12" r="1" fill="currentColor"/><circle cx="4.6" cy="18" r="1" fill="currentColor"/>',
  r3me:'<circle cx="12" cy="8.5" r="3.6"/><path d="M4.5 20c.8-4 3.5-6 7.5-6s6.7 2 7.5 6"/>',
  door:'<path d="M6 21V4a1 1 0 011-1h9l2 1v17"/><path d="M3 21h18"/><circle cx="14" cy="12" r=".8" fill="currentColor"/>',
  spoon:'<g transform="rotate(38 12 12)"><ellipse cx="12" cy="6.6" rx="4.2" ry="5.4" fill="currentColor"/><path d="M12 12v9.6" stroke-width="2.6"/></g>',
  seatc:'<path d="M5 11V6a3 3 0 013-3h8a3 3 0 013 3v5"/><path d="M3 11h18v4H3z"/><path d="M6 15v5M18 15v5"/>'
});
const R=window.R3, qs=(s,r=document)=>r.querySelector(s), qa=(s,r=document)=>[...r.querySelectorAll(s)];
const timeShort=(iso,tz)=>Status.time(iso,tz).replace(/\s?(AM|PM)/,' $1');

/* ---------- ComingSoon: ONE component, ONE look (dashed 1px, clock glyph). Never a fake number, never a fake check. ---------- */
const SOON={
  badges:{t:'Reviewer badges',what:'Top-reviewer marks for people whose reviews neighbors keep finding useful.',when:'It turns on once there is enough review history to earn one fairly.'},
  notify:{t:'Tell me when it opens',what:'Follow a place that has not joined Munchor yet, and get a note the day its owner opens the stall.',when:'We are building the follow list now. The first version asks for nothing but a tap.'},
  ownerproof:{t:'Proof by call or mail code',what:'Prove a place is yours with a call to the number on its listing or a code by mail.',when:'Today a claim starts with a private link from us: sign in, check your menu, go live when you say so.'},
  reserve:{t:'Reservations',what:'Pick a party size, a day and a time, and the restaurant holds your table.',when:'The booking desk opens soon. Until then call the restaurant to book.'},
  room3d:{t:'3D room',what:'Walk inside this store in 3D and look at the real room.',when:'This store has a regular page today; its 3D room is being built.'}
};
function soon(key,label){ const x=SOON[key]; return `<button class="r3-soon" type="button" onclick="r3Soon('${key}')" aria-label="Coming soon: ${esc((label||x.t))}">${ic('clock','xs')}<span>Coming soon: ${esc(label||x.t)}</span></button>`; }
window.r3Soon=function(key,extra){ const x=SOON[key]; if(!x) return;
  openSheet(`<div class="r3-sh"><div class="r3-eb">Coming soon</div><div class="r3-h">${esc(x.t)}</div><p class="r3-p">${esc(x.what)}</p><p class="r3-p mute">${esc(x.when)}</p>${extra||''}<div class="gap16"></div><button class="btn" onclick="closeSheet()">Got it</button></div>`); r3Sheet(false); };

/* ---------- sheets: the existing #sheet, restyled; a clear scrim when it opens over the street ---------- */
function r3Sheet(over){ const sc=$('#scrim'); sc.classList.toggle('r3-over',!!over); }
const _close=window.closeSheet;
window.closeSheet=function(){ _close(); const sc=$('#scrim'); sc.classList.remove('r3-over'); const st=qs('.r3-street'); if(st){ delete st.dataset.push; qa('.r3-tag.t1',st).forEach(t=>t.classList.remove('t1')); } };

/* ---------- REAL scores: one helper, one read. Posts about a store (store_id) written by someone other than the store,
   after the 0015 back-fill, rating_count <= 1 (0015 gave old posts random 4-43). Nothing else ever feeds a number. ---------- */
const BACKFILL_CUTOFF='2026-07-10', U=/^[0-9a-f-]{36}$/i;
async function loadReviews(){
  if(typeof LIVE==='undefined'||Date.now()-R.reviewsAt<120000) return;
  R.reviewsAt=Date.now();
  try{
    const h={apikey:LIVE.key,Authorization:'Bearer '+LIVE.key};
    const rows=await fetch(`${LIVE.url}/rest/v1/posts_public?select=id,store_id,author_store_id,created_at,poster_url,video_url,rating_flavor,rating_service,rating_vibes,rating_count&store_id=not.is.null&created_at=gt.${BACKFILL_CUTOFF}&order=created_at.desc&limit=300`,{headers:h}).then(r=>r.ok?r.json():[]);
    const by={};
    (Array.isArray(rows)?rows:[]).filter(p=>U.test(String(p.id))&&U.test(String(p.store_id))&&!p.author_store_id&&(p.rating_count==null||Number(p.rating_count)<=1)&&[p.rating_flavor,p.rating_service,p.rating_vibes].some(v=>v!=null))
      .forEach(p=>{ (by[p.store_id]=by[p.store_id]||[]).push(p); });
    R.reviews=by; if(Object.keys(by).length&&typeof render==='function') render();
  }catch(e){}
}
const avg=a=>{ const v=a.filter(x=>x!=null&&isFinite(+x)).map(Number); return v.length?v.reduce((n,x)=>n+x,0)/v.length:null; };
R.score=function(s){
  const ps=s&&s.live&&R.reviews[s.liveId]; if(!ps||!ps.length) return null;
  const per=ps.map(p=>avg([p.rating_flavor,p.rating_vibes,p.rating_service])).filter(x=>x!=null); if(!per.length) return null;
  const f=x=>x==null?null:Math.round(x*2*10)/10;
  return {n:per.length,score:f(avg(per)),taste:f(avg(ps.map(p=>p.rating_flavor))),vibe:f(avg(ps.map(p=>p.rating_vibes))),service:f(avg(ps.map(p=>p.rating_service))),posts:ps};
};
const scoreHtml=(sc,cls='')=>`<span class="r3-score ${cls}"><b>${sc.score.toFixed(1)}</b><i>/10</i></span>`;

/* ---------- small shared pieces ---------- */
const statusOf=s=>{ if(!s) return {k:'x',t:''};
  if(s.unclaimed) return {k:'unc',t:'Not claimed yet'};
  if(!s.live) return s.preview&&!s.claimed?{k:'unc',t:'Coming soon'}:{k:'ex',t:s.claimed?'Opening soon':'Example'};
  const t=Status.of(s); if(!t) return {k:'u',t:''};
  if(t.book) return {k:'open',t:'Booking open'};
  if(t.open) return {k:'open',t:t.until?'Open till '+timeShort(t.until,t.tz):'Open'};
  if(!t.reopens&&t.paused) return {k:'unc',t:'Coming soon'};   /* paused with no reopening time: listed ahead of its owner; same words as the classic page (Status.text, near.js) */
  return {k:'closed',t:t.reopens?'Closed · opens '+timeShort(t.reopens,t.tz):'Closed'}; };
const pill=s=>{ const x=statusOf(s); return x.t?`<span class="r3-pill ${x.k}">${esc(x.t)}</span>`:''; };
const tagLine=s=>{ const sc=R.score(s), x=statusOf(s); return (sc?scoreHtml(sc,'xs'):'')+(x.t?`<span class="r3-st ${x.k}">${esc(x.k==='open'?'Open':x.k==='closed'?'Closed':x.t)}</span>`:''); };
const filmLink=s=>s&&s.live?`${R.MUNCHOR}/upload?storeId=${encodeURIComponent(s.liveId)}&storeName=${encodeURIComponent(s.name)}`:R.MUNCHOR+'/upload';
const lineFor=s=>s.kind==='truck'?'Walk up':'Walk in';
const SEAT={restaurants:'Restaurant Row',hall:'Indie Kitchens'};

/* ---------- no rail (K 9423, 11-21: "that toolbar shouldn't be there, we don't have it at all") ----------
   What lived on the old Home / Reviews / Film / Me / Apps rail is one Menu button in the street header (r3Menu below); Home is the MUNCHOR mark and the Indie Kitchens chip. */
try{ localStorage.removeItem('r3_rail'); }catch(e){}
window.r3Menu=function(){
  const link=(h,t,d,cur)=>`<a class="r3-app${cur?' cur':''}" href="${h}" ${cur?'onclick="closeSheet()"':'target="_blank" rel="noopener"'}><b>${t}</b><span>${d}</span>${cur?'<em>You are here</em>':ic('ext','sm')}</a>`,
    same=(h,t,d)=>`<a class="r3-app" href="${h}"><b>${t}</b><span>${d}</span>${ic('chevRight','sm')}</a>`;
  openSheet(`<div class="r3-sh"><div class="r3-eb">Menu</div><div class="r3-h">Munchor</div><div class="r3-apps">
    <button class="r3-app" type="button" onclick="closeSheet();r3Toggle('regular')"><b>Classic view</b><span>A plain list of kitchens, no 3D. Stays until you switch back</span>${ic('r3list','sm')}</button>
    ${window.appearanceHtml?appearanceHtml(true):''}
    <button class="r3-app" type="button" onclick="accountSheet()"><b>Your account</b><span>Sign in, your orders</span>${ic('chevRight','sm')}</button>
    ${same(R.MUNCHOR+'/feed','Reviews','Watch what people filmed')}${same(R.MUNCHOR+'/upload','Film a review','Share a dish you tried')}
    ${link('#/','The Neighborhood','Walk the street, order food',1)}
    <button class="r3-app" type="button" onclick="closeSheet();window.MunchorTour&&MunchorTour.start()"><b>How it works</b><span>A quick walk through the app</span>${ic('chevRight','sm')}</button>
    ${link('https://restaurants.munchor.com/','Munchor Restaurants','For restaurant owners',0)}${link('https://drivers.munchor.com/','Munchor Drivers','Deliver with Munchor',0)}
    ${link('https://shelf.munchor.com/','Shelf','Groceries',0)}${link('https://srvd.me/','SRVD','Book a pro',0)}</div></div>`); r3Sheet(false);
};
window.r3Apps=window.r3Menu;

/* ---------- SHOP ROW (hub #1228, Kennedy 11-22: retail works like Restaurant Row; real shops only). Behind the retailLane flag. ----------
   One storefront and one inside room per shop: the street shows the storefront, "Walk in" opens the same room, a piece in the room opens its real photo + price
   from the shop's own site. A shop that has not joined Munchor is Paused: NO cart, NO order button anywhere (the shop's own site is the only way to buy); the old
   core.js/views.js refusals (live:false, s.retail) still guard addDish/optionSheet/payStall/canBuy for any store_kind=retail row the database returns.
   Shops are drafts in retail-stores.js plus any store_kind=retail row. The SAMPLE shops (Wick & Ember, Shea & Co.) are gone; the last bay says more local shops are coming. */
/* FLAGSHIP (hub #1228, Kennedy 11-22 20:15): a store field tier:'flagship' (set by us in retail-stores.js, never from the owner's own row) puts the shop first on the front screen, first on Shop Row and top of the retail ranking. No shop name is hard-coded. */
const isFlag=s=>!!s&&s.tier==='flagship';
const retailShops=()=>{ const live=DB.stalls().filter(s=>s.place==='retail'), seen=new Set(live.map(s=>String(s.name).toLowerCase()));
  return live.concat((window.R3_RETAIL||[]).filter(s=>!s.sample&&!seen.has(String(s.name).toLowerCase()))).map((s,i)=>({s,i})).sort((a,b)=>(isFlag(b.s)-isFlag(a.s))||(a.i-b.i)).map(x=>x.s); };
/* floors (hub #1228, plan s2): shop.floors = [{n,name,room,roomAr,rig?}], shop.cats[].floor = which floor that category lives on (default 1). A shop with no floors[] is one floor from shop.room. */
const rFloors=s=>{ const f=(Array.isArray(s.floors)?s.floors:[]).filter(x=>x&&isFinite(x.n)&&x.n>=1&&x.n<=9&&artSrc(x.room)).slice(0,6).map(x=>({n:Math.floor(+x.n),name:String(x.name||'Floor '+x.n).slice(0,30),room:x.room,roomAr:Number(x.roomAr)||Number(s.roomAr)||1.9,rig:x.rig||s.rig,alt:String(x.alt||'').slice(0,200),clip:x.clip||null,start:isFinite(x.start)&&x.start>=0&&x.start<=1?+x.start:null,light:Object.fromEntries(['golden','night'].map(k=>[k,artSrc((x.light||{})[k])]).filter(e=>e[1]))})).sort((a,b)=>a.n-b.n);
  return f.length?f:(artSrc(s.room)?[{n:1,name:s.cuisine||'Shop',room:s.room,roomAr:Number(s.roomAr)||1.9,rig:s.rig,alt:'',clip:null}]:[]); };
const catKey=x=>String(x==null?'':x).trim().toLowerCase();
const pFloor=(s,p)=>{ const k=catKey(p.cat), c=(Array.isArray(s.cats)?s.cats:[]).find(c=>c&&typeof c==='object'&&catKey(c.name)===k); return c&&isFinite(c.floor)&&c.floor>=1?Math.floor(+c.floor):1; };
const rSlug=x=>catKey(x).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const shopClaim=s=>`mailto:support@munchor.com?subject=${encodeURIComponent('Claim '+(s?s.name:'my shop')+' on Munchor')}`;
const shopTone=s=>/^#[0-9a-f]{3,8}$/i.test(String(s.brand||''))?s.brand:'#8a6a3a';
/* only same-origin art paths and the shop's own https site are ever put in an attribute */
const artSrc=u=>/^\/img\/[\w\/.-]+\.webp$/.test(String(u||''))?u:'';
const siteUrl=(u,site)=>{ try{ const x=new URL(String(u)), b=new URL(String(site)); return x.protocol==='https:'&&x.hostname===b.hostname?x.href:''; }catch(e){ return ''; } };
const priceTxt=p=>{ const n=Number(p); return isFinite(n)&&n>=0?'$'+(Number.isInteger(n)?n:n.toFixed(2)):''; };
const shopBay=s=>{ const f=artSrc(s.front), tone=shopTone(s);
  return `<section class="r3-srbay" data-id="${esc(s.id)}" style="--b:${tone};${f?`--bgimg:${cssUrl(f)}`:''}"><button class="r3-srfront" type="button" data-id="${esc(s.id)}" onclick="r3ShopIn(this.dataset.id,this)" aria-label="${esc(s.name)}, ${esc((s.cuisine||'shop').toLowerCase())} ${isFlag(s)?'flagship shop, browse only':'shop, not claimed yet'}. Walk in">${f?`<img src="${esc(f)}" alt="" draggable="false" decoding="async">`:`<span class="r3-srmark" aria-hidden="true">${esc(initials(s.name))}</span>`}</button></section>`; };
const vacantBay=()=>{ const f=artSrc((window.R3_RETAIL_VACANT||{}).front);
  return `<section class="r3-srbay vac" data-id="vacant" style="${f?`--bgimg:${cssUrl(f)}`:''}"><button class="r3-srfront" type="button" onclick="r3ShopMore()" aria-label="More local shops coming. Tap for details">${f?`<img src="${esc(f)}" alt="" draggable="false" decoding="async">`:''}</button></section>`; };
const shopCard=s=>{ if(!s) return `<div class="r3-srcard" data-for="vacant"><div class="grow"><div class="r3-eb">Coming up the block</div><div class="r3-cn">More local shops coming</div><div class="r3-cl"><span class="r3-st unc">Real shops only</span></div></div><button class="btn p r3-go" type="button" onclick="r3ShopMore()">Tell me more</button></div>`;
  return `<div class="r3-srcard" data-for="${esc(s.id)}"><div class="grow"><div class="r3-eb">${isFlag(s)?'<span class="r3-flag">Flagship</span> ':''}${esc(s.cuisine||'Shop')}${isFlag(s)?' · '+(rFloors(s).length>1?rFloors(s).length+' floors · ':'')+(s.pieces||[]).filter(p=>artSrc(p.photo)).length+' pieces':' · Not claimed yet'}</div><div class="r3-cn">${esc(s.name)}</div><div class="r3-cl"><span class="r3-st unc">${isFlag(s)?'Browse only · buy on their site':'Paused · browse only'}</span></div></div><button class="btn p r3-go" type="button" data-id="${esc(s.id)}" onclick="r3ShopIn(this.dataset.id)">${ic('door','sm')} Walk in</button></div>`; };
window.RetailLane=function(){
  const shops=retailShops();
  const v=scr(`<section class="r3-sr">${headerHtml('retail')}<div class="r3-srstage"><div class="r3-srtrack" id="r3srtrack" tabindex="0" aria-label="Shop Row. Swipe along the block, tap a shop.">${shops.map(shopBay).join('')}${vacantBay()}</div></div>
    <div class="r3-srhint">Swipe along the block · tap a shop</div><div id="r3srcard">${shopCard(shops[0])}</div></section>`,'','r3-srscr');
  shops.forEach(srPre);
  const tr=qs('#r3srtrack',v), bays=qa('.r3-srbay',tr), card=qs('#r3srcard',v);
  if(bays.length){ bays[0].classList.add('r3-edge-l'); bays[bays.length-1].classList.add('r3-edge-r'); }
  const sync=()=>{ const mid=tr.scrollLeft+tr.clientWidth/2; let best=0,bd=1e9;
    bays.forEach((b,i)=>{ const d=Math.abs(b.offsetLeft+b.offsetWidth/2-mid); b.style.setProperty('--o',Math.max(-1.2,Math.min(1.2,(b.offsetLeft+b.offsetWidth/2-mid)/b.offsetWidth)).toFixed(3)); if(d<bd){ bd=d; best=i; } });
    const id=bays[best]&&bays[best].dataset.id; if(id&&card.firstElementChild&&card.firstElementChild.dataset.for!==id) card.innerHTML=shopCard(shops.find(x=>x.id===id)); };
  let raf=0; tr.addEventListener('scroll',()=>{ if(!raf) raf=requestAnimationFrame(()=>{ raf=0; sync(); }); },{passive:true}); requestAnimationFrame(()=>requestAnimationFrame(sync));
  requestAnimationFrame(()=>{ const c=qs('.r3-chips',v), on=c&&qs('.r3-chip.on',c); if(!c||!on) return;   /* the Shop Row chip is 4th of 5: bring it into view, but never leave a half-cut chip at the left edge (round 2: the first visible chip was clipped) */
    const cr=c.getBoundingClientRect(), sl0=c.scrollLeft, need=on.getBoundingClientRect().right-cr.right+12+sl0; let tgt=need;   /* scroll just far enough that the current chip is whole, then snap to the next chip edge so the first visible chip starts clean */
    for(const k of c.children){ const rel=k.getBoundingClientRect().left-cr.left+sl0; if(rel>=need){ tgt=rel; break; } }
    c.scrollLeft=Math.max(0,tgt); });
  return v;
};
window.r3ShopMore=function(){
  openSheet(`<div class="r3-sh"><div class="r3-eb">Shop Row</div><div class="r3-h">More local shops coming</div>
    <p class="r3-p">Shop Row is for real shops only. We are lining up local shops now; each one gets a storefront on this block and a room you can walk into, the same everywhere it shows up.</p>
    <p class="r3-p mute">Nothing on Shop Row can be ordered yet. A shop opens for orders when its owner claims it. Own a shop? Claiming is free.</p>
    <div class="r3-btns r3-peekend"><a class="btn p" href="${shopClaim()}">Tell us about your shop</a><button class="btn" type="button" onclick="closeSheet()">Close</button></div></div>`); r3Sheet(false);
};
/* walk in: the shop's own rendered walk-in plays (street to door to room, 4 s, tap to skip); no clip (or reduced motion): the storefront pushes toward you; then you stand in the same room */
let _srWalk=null;
function srPre(s){ if(!s||!/^\/img\/[\w\/.-]+\.mp4$/.test(String(s.walk||''))||(_srWalk&&_srWalk._for===s.id)||!prefersMotion) return;
  const v=document.createElement('video'); v.muted=true; v.playsInline=true; v.setAttribute('playsinline',''); v.preload='auto'; v.src=s.walk; v._for=s.id; v.load(); _srWalk=v; }
window.r3ShopIn=function(id,btn){
  const s=retailShops().find(x=>x.id===id); if(!s) return;
  if(!s.room){ r3Shop(id); return; }
  const dest='#/shop/'+encodeURIComponent(id), sr=qs('.r3-sr');
  if(!prefersMotion||!sr||sr.classList.contains('walking')||qs('.r3-srwalkv')){ go(dest); return; }
  if(_srWalk&&_srWalk._for===id){
    const v=_srWalk; _srWalk=null; const ov=document.createElement('div'); ov.className='r3-srwalkv'; ov.setAttribute('aria-hidden','true'); v.currentTime=0; ov.appendChild(v);
    ov.insertAdjacentHTML('beforeend','<span>Tap to skip</span>'); document.body.appendChild(ov);
    let done=false; const fin=()=>{ if(done) return; done=true; go(dest); setTimeout(()=>{ ov.classList.add('out'); setTimeout(()=>ov.remove(),520); },80); };
    v.addEventListener('ended',fin); v.addEventListener('error',fin); ov.addEventListener('click',fin); setTimeout(fin,4800);
    const p=v.play(); if(p&&p.catch) p.catch(fin); return; }
  const im=btn&&qs('img',btn); if(im) im.style.transformOrigin='50% 68%';
  sr.classList.add('walking'); setTimeout(()=>go(dest),640);
};
/* a shop with no room (a database row) still gets its plain sheet */
window.r3Shop=function(id){
  const s=retailShops().find(x=>x.id===id); if(!s) return;
  openSheet(`<div class="r3-sh"><div class="r3-top"><div class="grow"><div class="r3-h">${esc(s.name)}</div><div class="r3-meta"><span class="r3-pill unc">Paused</span><span class="r3-dist">Coming soon</span></div></div></div>
    <p class="r3-p">${esc(s.name)} has not opened on Munchor yet, so nothing can be ordered here. It goes live when its owner claims it. Is this your shop? Claiming is free.</p>
    <div class="r3-btns r3-peekend"><a class="btn p" href="${shopClaim(s)}">Claim this shop</a><button class="btn" type="button" onclick="closeSheet()">Close</button></div></div>`); r3Sheet(false);
};
/* ---------- Shop Row 3D pieces (hub #1228 round 2): her real pieces as 3D models floating over the stands. Lazy: the bundle and models load only in a room that
   has modelled pieces, only where WebGL2 works and data-saver is off. Any failure leaves the photo hotspots exactly as they were. ---------- */
let gemsLoad=null;
const gemsOk=()=>{ try{ if(navigator.connection&&navigator.connection.saveData) return false; const c=document.createElement('canvas'); return !!c.getContext('webgl2'); }catch(e){ return false; } };
const gemsScript=()=>gemsLoad||(gemsLoad=new Promise((ok,no)=>{ if(window.R3Gems) return ok(); const t=document.createElement('script'); t.src='/vendor/r3-gems.js?v=h5e4554bf'; t.onload=()=>window.R3Gems?ok():no(new Error('gems')); t.onerror=()=>{ gemsLoad=null; no(new Error('gems')); }; document.head.appendChild(t); }));
const kmPos=(b,bx)=>{ b.style.left=(((bx[0]+bx[2])/2)*100).toFixed(2)+'%'; b.style.top=(((bx[1]+bx[3])/2)*100).toFixed(2)+'%'; b.style.width=((bx[2]-bx[0])*100).toFixed(2)+'%'; b.style.height=((bx[3]-bx[1])*100).toFixed(2)+'%'; };
function r3GemsMount(v,s,sc,fl){
  const onF=x=>pFloor(s,x.p)===fl.n;
  const gOn=p=>pFloor(s,p)===fl.n?p:(p.at&&p.at[fl.n]&&['gx','gy','bx','by','gs'].every(k=>isFinite(p.at[fl.n][k]))?p.at[fl.n]:null);
  const mods=(s.pieces||[]).map((p,i)=>({p,i,g:gOn(p)})).filter(x=>x.g).filter(x=>/^\/img\/3d\/gems\/[\w-]+\.glb$/.test(String(x.p.model||''))&&['gx','gy','bx','by','gs'].every(k=>isFinite(x.g[k])&&Number(x.g[k])>=0&&Number(x.g[k])<=1)).slice(0,24);   /* same-origin model path and 0..1 coordinates only: a shop row can never point the loader somewhere else */
  const cl=(s.pieces||[]).map((p,i)=>({p,i})).filter(onF).filter(x=>x.p.cloth&&/^\/img\/3d\/kim\/[\w-]+\.webp$/.test(String(x.p.cloth.img||''))&&/^\/img\/3d\/kim\/[\w-]+-s\.webp$/.test(String(x.p.cloth.sh||''))
    &&Array.isArray(x.p.cloth.hook)&&x.p.cloth.hook.length===3&&x.p.cloth.hook.every(n=>isFinite(n)&&Math.abs(n)<20)&&[x.p.cloth.w,x.p.cloth.h].every(n=>isFinite(n)&&n>0.1&&n<3)&&(x.p.cloth.yaw===undefined||(isFinite(x.p.cloth.yaw)&&Math.abs(x.p.cloth.yaw)<=360))).slice(0,24);   /* garments: same-origin images and room metres only, at most 24 */
  const sr=fl.rig, rig=sr&&Array.isArray(sr.cam)&&sr.cam.length===3&&sr.cam.every(isFinite)&&[sr.lon,sr.vmin,sr.vmax].every(isFinite)&&+sr.lon>5&&+sr.lon<=180&&+sr.vmax>+sr.vmin?{cam:sr.cam.map(Number),lon:+sr.lon,vmin:+sr.vmin,vmax:+sr.vmax}:null;
  if((!mods.length&&!(cl.length&&rig))||!gemsOk()) return;
  const room=qs('.r3-room',v), img=qs('.r3-roomimg',v); if(!room||!img) return;
  const go=()=>gemsScript().then(()=>{ if(!room.isConnected) return null; if(window.__r3gemsH){ try{ window.__r3gemsH.stop(); }catch(e){} window.__r3gemsH=null; } return window.R3Gems.mount({room,scroller:sc,base:'',pieces:mods.map((x,k)=>({id:x.p.id,url:x.p.model,u:x.g.gx,v:x.g.gy,bu:x.g.bx,bv:x.g.by,size:x.g.gs,phase:k*1.7})),
    rig,cloth:rig?cl.map((x,k)=>({id:x.p.id,url:x.p.cloth.img,shadow:x.p.cloth.sh,hook:x.p.cloth.hook.map(Number),w:+x.p.cloth.w,h:+x.p.cloth.h,yaw:+x.p.cloth.yaw||0,sg:(+x.p.cloth.sg===-1?-1:(+x.p.cloth.sg===1?1:0)),row:+x.p.cloth.row||0,flr:!!x.p.cloth.floor,phase:k*2.3+0.6})):[],
    onMoved:list=>{ (list||[]).forEach(c=>{ const x=cl.find(q=>q.p.id===c.id), b=x&&qs('.r3-pd.km[data-i="'+x.i+'"]',img); if(b&&c.box&&c.box.every(isFinite)) kmPos(b,c.box); }); },
    onReady:info=>{ if(!room.isConnected) return; room.classList.add('has3d');
      ((info&&info.cloth)||[]).forEach(c=>{ const x=cl.find(q=>q.p.id===c.id), bx=c.box; if(!x||!bx||!bx.every(isFinite)||qs('.r3-pd.km[data-i="'+x.i+'"]',img)) return;   /* the whole garment is the tap area; far end of the rail first, so the near garment's tap area sits on top */
        const b=document.createElement('button'); b.type='button'; b.className='r3-pd km'; b.dataset.sid=s.id; b.dataset.i=x.i; kmPos(b,bx);
        b.setAttribute('aria-label',x.p.t+', '+priceTxt(x.p.price)+(x.p.note?', '+x.p.note:'')); b.onclick=()=>r3Kim(b.dataset.sid,+b.dataset.i); img.appendChild(b); });
      mods.forEach(x=>{ const wall=qs('.r3-pd[data-i="'+x.i+'"]:not(.g3)',img); if(wall) wall.hidden=true;       /* the floating piece is the tap target now; the print on the wall stays as picture only */
        if(qs('.r3-pd.g3[data-i="'+x.i+'"]',img)) return;
        const ring=document.createElement('i'); ring.className='r3-gr'; ring.style.cssText='left:'+(x.g.bx*100).toFixed(2)+'%;top:'+(x.g.by*100).toFixed(2)+'%'; img.appendChild(ring);
        const b=document.createElement('button'); b.type='button'; b.className='r3-pd g3'; b.dataset.sid=s.id; b.dataset.i=x.i; b.style.cssText='left:'+(x.g.gx*100).toFixed(2)+'%;top:'+(x.g.gy*100).toFixed(2)+'%';
        b.setAttribute('aria-label',x.p.t+', '+priceTxt(x.p.price)+', 3D view'); b.onclick=()=>r3Piece(b.dataset.sid,+b.dataset.i); img.appendChild(b); }); }}).then(h=>{ if(h&&!room.isConnected){ try{ h.stop(); }catch(e){} return; } if(h){ window.__r3gemsH=h; if(h.light&&window.__r3tod) h.light(TOD[window.__r3tod]); } }); })
    .catch(()=>{ /* no WebGL after all, or the bundle did not load: the photo hotspots stay */ });
  const idle=window.requestIdleCallback||(f=>setTimeout(f,350)); idle(()=>{ if(room.isConnected) go(); });
}
/* AMBIENT SOUND (hub #1228, plan s4): MUTED by default, one speaker button turns it on (a tap is also what the browser's autoplay rule needs), remembered on this device. Files are our own synthesis, CC0 1.0 (licence line per file: img/3d/audio/LICENSES.txt), under 150 KB each, same-origin only. */
const sndOk=u=>/^\/img\/3d\/audio\/[\w.-]+\.m4a$/.test(String(u||''));
const Snd={ a:null, started:false, chimed:false,
  muted:(()=>{ try{ return localStorage.getItem('r3_snd')!=='on'; }catch(e){ return true; } })(),   /* muted by default (Kennedy 11-22): only the speaker button turns it on, and the choice is remembered */
  playing(){ return !!(this.a&&!this.a.paused); },
  play(s){ try{ if(!s||!s.sound||!sndOk(s.sound.loop)) return; if(!this.a||this.a._u!==s.sound.loop){ this.a=new Audio(s.sound.loop); this.a._u=s.sound.loop; this.a.loop=true; this.a.volume=0.32; }
    const pr=this.a.play(); if(pr&&pr.catch) pr.catch(()=>{ this.sync(); });
    if(!this.chimed&&sndOk(s.sound.chime)){ this.chimed=true; const c=new Audio(s.sound.chime); c.volume=0.5; const q=c.play(); if(q&&q.catch) q.catch(()=>{}); } }catch(e){}
    setTimeout(()=>this.sync(),120); },
  start(s){ if(this.started) return; this.started=true; if(!this.muted) this.play(s); this.sync(); },
  toggle(s){ if(this.playing()){ this.muted=true; try{ this.a.pause(); }catch(e){} } else { this.muted=false; this.started=true; this.play(s); } try{ localStorage.setItem('r3_snd',this.muted?'off':'on'); }catch(e){} this.sync(); },
  stop(){ try{ if(this.a) this.a.pause(); }catch(e){} this.started=false; this.chimed=false; this.sync(); },
  sync(){ const b=qs('.r3-snd'); if(!b) return; const on=this.playing(); b.classList.toggle('on',on); b.setAttribute('aria-pressed',on?'true':'false'); b.setAttribute('aria-label',on?'Sound on. Tap to mute':'Sound off. Tap to turn on'); } };
window.addEventListener('hashchange',()=>{ if(!/^#\/shop\//.test(location.hash)) Snd.stop(); });
window.r3Snd=function(id){ const s=retailShops().find(x=>x.id===id); if(s) Snd.toggle(s); };
const sndIcon=on=>`<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z"/>${on?'<path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>':'<path d="m16 9 5 6m0-6-5 6"/>'}</svg>`;
/* TIME OF DAY (hub #1228, plan s4): a floor may carry floor.light = {golden, night} stills rendered from the same camera; the room opens in the visitor's local hour, one button cycles day / golden / night / auto,
   and the garments + models in the WebGL layer follow the same light. A floor without those stills shows no button. */
const TOD={day:{tone:[1,1,1],key:1,env:1},golden:{tone:[1.07,.92,.74],key:1,env:.95},night:{tone:[.52,.57,.78],key:.5,env:.6}};
const todHour=()=>{ const h=new Date().getHours(); return h>=20||h<6?'night':(h>=17||h<8?'golden':'day'); };
const todMode=()=>{ try{ const m=localStorage.getItem('r3_tod'); return ['auto','day','golden','night'].includes(m)?m:'auto'; }catch(e){ return 'auto'; } };
const todEff=(fl,mode)=>{ const e=mode==='auto'?todHour():mode; return e==='day'||(fl.light&&fl.light[e])?e:'day'; };
const todIcon=e=>e==='night'?'<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z"/>':e==='golden'?'<path d="M4 18h16M7 18a5 5 0 0 1 10 0M12 6v3M5.6 9.6l1.8 1.8M18.4 9.6l-1.8 1.8"/>':'<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/>';
function todApply(fl,mode,fade,root){ const eff=todEff(fl,mode), img=qs('.r3-roomimg img',root||document), b=qs('.r3-tod',root||document); window.__r3tod=eff;
  const url=eff==='day'?fl.room:fl.light[eff];
  if(img&&img.getAttribute('src')!==url){ if(!fade||!prefersMotion) img.src=url; else { const pre=new Image(); pre.onload=()=>{ img.style.transition='opacity .22s ease-out'; img.style.opacity='0'; setTimeout(()=>{ img.src=url; img.style.opacity='1'; },200); }; pre.src=url; } }
  if(b){ const lab={auto:'Auto',day:'Day',golden:'Golden hour',night:'Night'}[mode]; b.innerHTML='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+todIcon(eff)+'</svg>'; b.setAttribute('aria-label','Light: '+lab+(mode==='auto'?' ('+eff+')':'')+'. Tap to change'); b.dataset.mode=mode; b.dataset.eff=eff; }
  const h=window.__r3gemsH; if(h&&h.light) h.light(TOD[eff]); }
window.r3Tod=function(id,n){ const s=retailShops().find(x=>x.id===id), fl=s&&rFloors(s).find(f=>f.n===+n); if(!fl) return; const order=['auto','day',...Object.keys(fl.light)], i=order.indexOf(todMode()), next=order[(i+1)%order.length]; try{ localStorage.setItem('r3_tod',next); }catch(e){} todApply(fl,next,true); };
/* the inside room: one wide render you drag across; every print on the walls and islands is a real piece */
window.RetailRoom=function(id,flTok,catTok){
  const s=retailShops().find(x=>x.id===id), fls=s?rFloors(s):[], want=parseInt(String(flTok||'').replace(/^f/,''),10)||1, fl=fls.find(f=>f.n===want)||fls[0], room=fl&&artSrc(fl.room);
  if(!s||!room) return scr(`<div class="px" style="padding-top:90px"><div class="empty"><div class="sign">That shop is not on the block</div><p>The link may be old.</p><div class="gap16"></div><button class="btn" onclick="goBack('#/retail')">Back to Shop Row</button></div></div>`);
  const multi=fls.length>1, here=p=>pFloor(s,p)===fl.n, total=(s.pieces||[]).filter(p=>artSrc(p.photo)).length;
  /* a piece can stand on two floors (hub #1228 round 2): its home floor uses p.u/p.v, another floor uses p.at[floor] = {u,v} from that floor's own render */
  const spot=p=>{ if(pFloor(s,p)===fl.n) return isFinite(p.u)&&isFinite(p.v)&&p.wall!==false?p:null; const a=p.at&&p.at[fl.n]; return a&&isFinite(a.u)&&isFinite(a.v)&&a.u>=0&&a.u<=1&&a.v>=0&&a.v<=1?a:null; };
  /* pins sit just BELOW the piece they point to (never on top of the artwork), and pins that would land on one spot are spread sideways */
  const pins=(s.pieces||[]).map((p,i)=>{ const a=artSrc(p.photo)&&spot(p); return a?{p,i,u:+a.u,v:+a.v+(/Sets/.test(p.cat||'')?0.115:0.058)}:null; }).filter(Boolean).sort((x,y)=>x.u-y.u);
  for(let k=0;k<pins.length;k++) for(let m=0;m<k;m++){ if(Math.abs(pins[k].v-pins[m].v)<0.045&&Math.abs(pins[k].u-pins[m].u)<0.014) pins[k].u=pins[m].u+0.014; }
  const dots=pins.map(x=>`<button class="r3-pd" type="button" style="left:${(x.u*100).toFixed(2)}%;top:${(x.v*100).toFixed(2)}%" data-sid="${esc(s.id)}" data-i="${x.i}" onclick="r3Piece(this.dataset.sid,+this.dataset.i)" aria-label="${esc(x.p.t)}, ${esc(priceTxt(x.p.price))}"><i></i></button>`).join('');
  const lift=multi?`<nav class="r3-lift" aria-label="Floors">${fls.slice().reverse().map(f=>`<button class="r3-lf${f.n===fl.n?' on':''}" type="button" data-n="${f.n}" aria-label="Floor ${f.n}: ${esc(f.name)}${f.n===fl.n?'. You are here. Opens the directory':''}"${f.n===fl.n?' aria-current="true"':''} onclick="r3Floor('${esc(s.id)}',${f.n})"><b>${f.n}</b></button>`).join('')}</nav>`:'';
  const eb=isFlag(s)?`<span class="r3-flag">Flagship</span> ${multi?'Floor '+fl.n:esc(s.cuisine||'Shop')}`:`${esc(s.cuisine||'Shop')} · Not claimed yet`;
  const v=scr(`<section class="r3-room" style="--ar:${fl.roomAr}"><div class="r3-roomtop"><button class="r3-rback" type="button" onclick="goBack('#/retail')" aria-label="Back to Shop Row">${ic('chevLeft','sm')}<span>Shop Row</span></button><span class="grow"></span>${Object.keys(fl.light).length?`<button class="r3-tod" type="button" aria-label="Light. Tap to change" onclick="r3Tod('${esc(s.id)}',${fl.n})"></button>`:''}${s.sound&&sndOk(s.sound.loop)?`<button class="r3-snd" type="button" aria-pressed="false" aria-label="Sound off. Tap to turn on" onclick="r3Snd('${esc(s.id)}')"><span class="si off">${sndIcon(false)}</span><span class="si on">${sndIcon(true)}</span></button>`:''}<button class="r3-rall" type="button" data-sid="${esc(s.id)}" onclick="r3Pieces(this.dataset.sid)">All ${total} pieces</button></div>
    <div class="r3-roomscroll" id="r3roomscroll" tabindex="0" aria-label="Inside ${esc(s.name)}${multi?', floor '+fl.n+', '+esc(fl.name):''}. Drag to look around, tap a piece."><div class="r3-roomimg"><img src="${esc(todEff(fl,todMode())==='day'?room:fl.light[todEff(fl,todMode())])}" alt="${esc(fl.alt||'Inside '+s.name)}" draggable="false">${dots}</div></div>
    ${lift}<div class="r3-roomhint" id="r3roomhint">Drag to look around · tap a piece</div>
    <div class="r3-roombar"><div class="grow"><div class="r3-eb">${eb}</div><div class="r3-cn">${esc(s.name)}</div></div><span class="r3-st unc">${isFlag(s)?'Browse only':'Paused · browse only'}</span></div></section>`,'','r3-roomscr');
  const sc=qs('#r3roomscroll',v); const center=()=>{ sc.scrollLeft=fl.start!=null?Math.max(0,fl.start*sc.scrollWidth-sc.clientWidth/2):(sc.scrollWidth-sc.clientWidth)/2; }; requestAnimationFrame(()=>requestAnimationFrame(center));
  ['pointerdown','wheel','touchstart','keydown'].forEach(t=>sc.addEventListener(t,()=>{ const h=qs('#r3roomhint'); if(h) h.classList.add('gone'); },{passive:true,once:true}));
  /* mouse: drag to pan like a finger would */
  let dn=false,sx=0,sl=0,moved=false; sc.addEventListener('pointerdown',e=>{ if(e.pointerType!=='mouse') return; dn=true; moved=false; sx=e.clientX; sl=sc.scrollLeft; });
  sc.addEventListener('pointermove',e=>{ if(!dn) return; const d=e.clientX-sx; if(Math.abs(d)>4&&!moved){ moved=true; try{ sc.setPointerCapture(e.pointerId); }catch(x){} } if(moved) sc.scrollLeft=sl-d; });   /* capture only once it is a drag, so a plain click still reaches the piece under the pointer */
  ['pointerup','pointercancel'].forEach(t=>sc.addEventListener(t,()=>{ dn=false; })); sc.addEventListener('click',e=>{ if(moved){ e.stopPropagation(); e.preventDefault(); moved=false; } },true);
  if(Object.keys(fl.light).length) todApply(fl,todMode(),false,v); else window.__r3tod=null;
  r3GemsMount(v,s,sc,fl);
  { const rm=qs('.r3-room',v); rm.addEventListener('click',e=>{ if(rm.classList.contains('kfocus')&&!e.target.closest('.r3-kbar,.r3-kv,.r3-pd.km,.r3-lift,.r3-rback,.r3-rall,.r3-snd,.r3-dir,.r3-tod')) kmClear(); }); }
  if(s.sound&&sndOk(s.sound.loop)){ const rm=qs('.r3-room',v); rm.addEventListener('click',e=>{ if(!e.target.closest('.r3-snd')) Snd.start(s); },true); requestAnimationFrame(()=>Snd.sync()); }
  /* the pill's lit button is the way back to the directory; the first walk in (per tab) shows the directory board by the door */
  if(multi){ const on=qs('.r3-lf.on',v); if(on) on.onclick=()=>r3Dir(s.id);
    let seen=false; try{ seen=!!sessionStorage.getItem('r3_dir_'+s.id); }catch(e){}
    if(!seen&&fl.n===fls[0].n&&!catTok) v._after=()=>{ setTimeout(()=>{ try{ sessionStorage.setItem('r3_dir_'+s.id,'1'); }catch(e){} if(qs('.r3-room')) r3Dir(s.id); },700); }; }
  if(catTok){ const key=(pieceCats(s).find(c=>[c.k,rSlug(c.name),rSlug(c.chip)].includes(rSlug(catTok)))||{}).k; if(key) v._after=()=>{ setTimeout(()=>{ if(qs('.r3-room')) r3Pieces(s.id,key); },500); }; }
  return v;
};
/* floors: the elevator pill. Switching pushes a history entry, so the phone's Back returns to the floor you came from; the room's own Back button still goes to Shop Row.
   A short fade (or the stair clip when a floor has one) covers the swap; reduced motion = a plain, shorter crossfade. */
window.r3Floor=function(id,n){
  const s=retailShops().find(x=>x.id===id); if(!s) return; const fls=rFloors(s), f=fls.find(x=>x.n===+n); if(!f) return;
  const dest='#/shop/'+encodeURIComponent(id)+(f.n>1?'/f'+f.n:''); if(location.hash===dest) return;
  const dirEl=qs('.r3-dir'); if(dirEl) dirEl.remove();
  const ov=document.createElement('div'); ov.className='r3-fx'; ov.setAttribute('aria-hidden','true'); document.body.appendChild(ov);
  const cur=parseInt((location.hash.match(/\/f(\d+)/)||[0,1])[1],10)||1, clip=prefersMotion&&f.clip&&/^\/img\/3d\/[\w.-]+\.mp4$/.test(String(cur<f.n?f.clip.up:f.clip.down||''))?(cur<f.n?f.clip.up:f.clip.down):'';
  let done=false; const fin=()=>{ if(done) return; done=true; try{ _noSlide=true; }catch(e){} go(dest); setTimeout(()=>{ ov.classList.remove('on'); setTimeout(()=>ov.remove(),360); },90); };
  requestAnimationFrame(()=>ov.classList.add('on'));
  if(clip){ const vd=document.createElement('video'); vd.muted=true; vd.playsInline=true; vd.setAttribute('playsinline',''); vd.src=clip; ov.appendChild(vd); ov.insertAdjacentHTML('beforeend','<span>Tap to skip</span>'); vd.addEventListener('ended',fin); vd.addEventListener('error',fin); ov.addEventListener('click',fin); setTimeout(fin,3200); const pr=vd.play(); if(pr&&pr.catch) pr.catch(fin); }
  else setTimeout(fin,prefersMotion?240:120);
};
/* the directory board by the door: one row per floor, tap = go there */
window.r3Dir=function(id){
  const s=retailShops().find(x=>x.id===id), room=qs('.r3-room'); if(!s||!room||qs('.r3-dir',room)) return; const fls=rFloors(s); if(fls.length<2) return;
  const cur=parseInt((location.hash.match(/\/f(\d+)/)||[0,1])[1],10)||1, cs=pieceCats(s);
  const row=f=>{ const mine=cs.filter(c=>c.items.length&&pFloor(s,c.items[0].p)===f.n), also=(s.pieces||[]).filter(p=>p.at&&p.at[f.n]&&pFloor(s,p)!==f.n&&artSrc(p.photo)), alsoCat=also.length?(cs.find(c=>c.items.some(x=>x.p===also[0]))||{}):{}, cnt=mine.reduce((a,c)=>a+c.items.length,0)+also.length;
    return `<button class="r3-dr${f.n===cur?' on':''}" type="button" onclick="r3Floor('${esc(s.id)}',${f.n})" aria-label="Floor ${f.n}, ${esc(f.name)}, ${cnt} pieces${f.n===cur?', you are here':''}"><b>${f.n}</b><span><strong>${esc(f.name)}</strong><small>${mine.map(c=>esc(c.chip||c.name)+' '+c.items.length).concat(also.length?[esc(alsoCat.chip||alsoCat.name||'More')+' '+also.length+' (also on floor '+pFloor(s,also[0])+')']:[]).join(' · ')}</small></span><i>${f.n===cur?'You are here':cnt+' pieces'}</i></button>`; };
  const d=document.createElement('div'); d.className='r3-dir'; d.setAttribute('role','dialog'); d.setAttribute('aria-label','Store directory');
  d.innerHTML=`<div class="r3-dirc"><div class="r3-eb">${isFlag(s)?'<span class="r3-flag">Flagship</span> ':''}Directory</div><div class="r3-cn">${esc(s.name)}</div>${fls.slice().reverse().map(row).join('')}<button class="r3-dx" type="button" onclick="this.closest('.r3-dir').remove()">Keep looking around</button></div>`;
  d.addEventListener('click',e=>{ if(e.target===d) d.remove(); }); room.appendChild(d);
  /* a board by the door, not a wall: the room behind stays live, and the first touch on it sends the board away */
  const sc=qs('#r3roomscroll',room), away=()=>{ if(!d.isConnected) return; d.classList.add('out'); setTimeout(()=>d.remove(),prefersMotion?200:0); };
  if(sc) sc.addEventListener('pointerdown',away,{once:true,passive:true});
  const on=qs('.r3-dr.on',d)||qs('.r3-dr',d); if(on) on.focus({preventScroll:true});
};
/* KIMONO (hub #1228, Kennedy 9663): tap a garment = it slides along the rail to the open spot, the neighbours part, a bar offers "Take it off the rail" (a stage: it turns, drag to spin, zoom, front/back) and "View card" (the piece sheet).
   Tap the room = everyone back on the rail. No WebGL = there is no garment tap area, so the card stays the fallback. Reduced motion = no slide animation, no auto-turn. */
const kmH=()=>window.__r3gemsH&&window.__r3gemsH.focus?window.__r3gemsH:null;
function kmClear(){ const r=qs('.r3-room'); if(!r) return; const b=qs('.r3-kbar',r); if(b){ b.classList.remove('on'); setTimeout(()=>b.remove(),180); } r.classList.remove('kfocus'); const h=kmH(); if(h) h.focus(null); }
window.r3Kim=function(sid,i){
  const s=retailShops().find(x=>x.id===sid), p=s&&(s.pieces||[])[i], h=kmH(), room=qs('.r3-room');
  if(!p||!room) return; if(!h||!p.cloth){ r3Piece(sid,i); return; }
  const old=qs('.r3-kbar',room); if(old&&old.dataset.i==i) return; if(old) old.remove();
  h.focus(p.id); room.classList.add('kfocus');
  const bar=document.createElement('div'); bar.className='r3-kbar'; bar.dataset.i=i; bar.setAttribute('role','group'); bar.setAttribute('aria-label',p.t);
  bar.innerHTML=`<div class="r3-kt"><b>${esc(p.t)}</b><span>${esc(priceTxt(p.price))}</span></div><div class="r3-kb"><button class="btn p" type="button" data-a="off">Take it off the rail</button><button class="btn" type="button" data-a="card">View card</button></div>`;
  bar.onclick=e=>{ const a=e.target.closest('button'); if(!a) return; if(a.dataset.a==='card') r3Piece(sid,i); else r3KimStage(sid,i); };
  room.appendChild(bar); requestAnimationFrame(()=>bar.classList.add('on'));
  const sc=qs('#r3roomscroll',room), img=qs('.r3-roomimg',room), centre=()=>{ const bb=(h.boxes().find(c=>c.id===p.id)||{}).box; if(!bb||!bb.every(isFinite)||!sc||!img) return; sc.scrollTo({left:Math.max(0,((bb[0]+bb[2])/2)*img.clientWidth-sc.clientWidth/2),behavior:prefersMotion?'smooth':'auto'}); };
  setTimeout(centre,prefersMotion?520:0);
};
const kimImg=u=>/^\/img\/3d\/kim\/[\w-]+\.webp$/.test(String(u||''))?u:'';
window.r3KimStage=function(sid,i){
  const s=retailShops().find(x=>x.id===sid), p=s&&(s.pieces||[])[i], c=p&&p.cloth, room=qs('.r3-room'), front=c&&kimImg(c.img); if(!front||!room||qs('.r3-kv')) return;
  const h=kmH(), bk=c.back&&kimImg(c.back.img), real=!!(bk&&c.back.real), link=siteUrl(p.page,s.site);
  if(h) h.hide(p.id,true);
  const faces=(src,cls)=>`<img class="${cls}" src="${esc(src)}" alt="" draggable="false">`;
  const slices=[1,2,3,4,5].map(k=>`<img class="ks" src="${esc(front)}" alt="" draggable="false" style="transform:translateZ(${(3-k*1.2).toFixed(1)}px)">`).join('');
  const kv=document.createElement('div'); kv.className='r3-kv'; kv.setAttribute('role','dialog'); kv.setAttribute('aria-modal','true'); kv.setAttribute('aria-label',p.t+', turn and zoom');
  kv.innerHTML=`<button class="r3-kx" type="button" aria-label="Put ${esc(p.t)} back on the rail">${ic('x')}</button>
    <div class="r3-kview" id="r3kview"><div class="r3-kfloor"></div><div class="r3-kz" id="r3kz"><div class="r3-kturn" id="r3kturn">${slices}${faces(front,'kf')}${faces(bk||front,'kb'+(bk?'':' mir'))}</div></div></div>
    <div class="r3-kinfo"><div class="r3-eb">${esc(s.name)}</div><div class="r3-kn">${esc(p.t)} <span>${esc(priceTxt(p.price))}</span></div>
      <p class="r3-knote" id="r3knote" aria-live="polite" hidden>${real?'Back view from the shop photos':'Back view illustrated from the front photo'}</p>
      <div class="r3-kctl"><div class="r3-kseg" role="group" aria-label="Side"><button type="button" data-v="0" aria-pressed="true">Front</button><button type="button" data-v="180" aria-pressed="false">Back</button></div>
      <div class="r3-kzm" role="group" aria-label="Zoom"><button type="button" data-z="-1" aria-label="Zoom out">−</button><button type="button" data-z="1" aria-label="Zoom in">+</button></div></div>
      <div class="r3-btns"><button class="btn p" type="button" data-a="card">View card</button><button class="btn" type="button" data-a="back">Back on the rail</button></div></div>`;
  room.appendChild(kv); const view=qs('#r3kview',kv), turn=qs('#r3kturn',kv), zz=qs('#r3kz',kv), note=qs('#r3knote',kv), segs=[...kv.querySelectorAll('.r3-kseg button')];
  let ang=-18, vel=0, zoom=1, px=0, py=0, auto=prefersMotion, drag=null, raf=0, tgt=null, pts=new Map(), pinch=0, last=0, tapAt=0;
  const draw=()=>{ turn.style.transform='rotateY('+ang.toFixed(2)+'deg)'; zz.style.transform='translate('+px.toFixed(1)+'px,'+py.toFixed(1)+'px) scale('+zoom.toFixed(3)+')';
    const back=Math.cos(ang*Math.PI/180)<-0.2; if(!real||true) note.hidden=!back||real&&false; segs.forEach(b=>{ const on=(+b.dataset.v===180)===back; b.setAttribute('aria-pressed',on?'true':'false'); }); };
  const tick=t=>{ raf=0; const dt=Math.min(0.05,(t-last)/1000||0.016); last=t;
    if(tgt!=null){ const d=((tgt-ang+540)%360)-180; ang+=d*(1-Math.exp(-dt*9)); if(Math.abs(d)<0.4){ ang=tgt; tgt=null; } }
    else if(!drag){ if(Math.abs(vel)>1){ ang+=vel*dt; vel*=Math.exp(-dt*3.2); } else if(auto&&zoom<1.05) ang+=14*dt; }
    draw(); if(tgt!=null||drag||Math.abs(vel)>1||(auto&&zoom<1.05)) raf=requestAnimationFrame(tick); };
  const kick=()=>{ if(!raf){ last=performance.now(); raf=requestAnimationFrame(tick); } };
  const setZoom=z=>{ zoom=Math.max(1,Math.min(2.8,z)); if(zoom===1){ px=0; py=0; } else { const m=(zoom-1)*130; px=Math.max(-m,Math.min(m,px)); py=Math.max(-m,Math.min(m,py)); } auto=false; draw(); };
  const turnTo=a=>{ auto=false; if(prefersMotion){ tgt=(Math.round((ang-a)/360)*360)+a; kick(); } else { ang=a; draw(); } };
  view.addEventListener('pointerdown',e=>{ pts.set(e.pointerId,[e.clientX,e.clientY]); try{ view.setPointerCapture(e.pointerId); }catch(x){} auto=false; tgt=null; vel=0; if(pts.size===2){ const [a,b]=[...pts.values()]; pinch=Math.hypot(a[0]-b[0],a[1]-b[1]); drag=null; } else { drag={x:e.clientX,y:e.clientY,t:performance.now()}; const n=performance.now(); if(n-tapAt<320){ setZoom(zoom>1.2?1:2.1); tapAt=0; } else tapAt=n; } });
  view.addEventListener('pointermove',e=>{ if(!pts.has(e.pointerId)) return; const o=pts.get(e.pointerId); pts.set(e.pointerId,[e.clientX,e.clientY]);
    if(pts.size===2){ const [a,b]=[...pts.values()], d=Math.hypot(a[0]-b[0],a[1]-b[1]); if(pinch) setZoom(zoom*d/pinch); pinch=d; return; }
    if(!drag) return; const dx=e.clientX-o[0], dy=e.clientY-o[1], n=performance.now(), dt=Math.max(8,n-drag.t); drag.t=n;
    if(zoom>1.05){ px+=dx; py+=dy; setZoom(zoom); } else { ang+=dx*0.55; vel=dx*0.55/dt*1000*0.6+vel*0.4; draw(); } });
  const up=e=>{ pts.delete(e.pointerId); pinch=0; if(!pts.size){ drag=null; if(prefersMotion&&Math.abs(vel)>1) kick(); else vel=0; } };
  view.addEventListener('pointerup',up); view.addEventListener('pointercancel',up);
  view.addEventListener('wheel',e=>{ e.preventDefault(); setZoom(zoom*(e.deltaY<0?1.12:0.9)); },{passive:false});
  segs.forEach(b=>b.onclick=()=>turnTo(+b.dataset.v)); kv.querySelectorAll('.r3-kzm button').forEach(b=>b.onclick=()=>setZoom(zoom+(+b.dataset.z)*0.5));
  const close=()=>{ document.removeEventListener('keydown',key); cancelAnimationFrame(raf); kv.classList.remove('on'); if(h) h.hide(p.id,false); setTimeout(()=>kv.remove(),prefersMotion?200:0); };
  const key=e=>{ if(e.key==='Escape'){ e.preventDefault(); close(); } else if(e.key==='ArrowLeft'){ ang-=15; draw(); } else if(e.key==='ArrowRight'){ ang+=15; draw(); } };
  document.addEventListener('keydown',key);
  qs('.r3-kx',kv).onclick=close;
  kv.querySelector('[data-a="back"]').onclick=()=>{ close(); kmClear(); };
  kv.querySelector('[data-a="card"]').onclick=()=>{ close(); kmClear(); r3Piece(sid,i); };
  draw(); requestAnimationFrame(()=>kv.classList.add('on')); if(auto) kick(); try{ qs('.r3-kx',kv).focus({preventScroll:true}); }catch(e){}
};
window.r3Piece=function(id,i){
  const s=retailShops().find(x=>x.id===id), p=s&&(s.pieces||[])[i]; if(!p||!artSrc(p.photo)) return;
  const link=siteUrl(p.page,s.site), host=(()=>{ try{ return new URL(s.site).hostname; }catch(e){ return ''; } })();
  openSheet(`<div class="r3-sh r3-piece"><div class="r3-pimgw"><img class="r3-pimg" src="${esc(p.photo)}" alt="${esc(p.t)}, photo from ${esc(host)}" draggable="false"></div>
    <div class="r3-eb">${esc(s.name)} · ${esc(catOf(s,p))}</div><div class="r3-h">${esc(p.t)}</div><div class="r3-pp">${esc(priceTxt(p.price))}${p.note?` <span class="r3-pn">· ${esc(p.note)}</span>`:''}</div>
    <p class="r3-p mute">Photo and price from ${esc(host)}, as of ${esc(s.asOf||'')}. ${isFlag(s)?esc(s.name)+' is a Munchor Flagship shop: browse the room here, buy on '+esc(host)+'.':esc(s.name)+' has not opened on Munchor yet, so nothing can be ordered here.'}</p>
    <div class="r3-btns r3-peekend"><button class="btn p" type="button" onclick="closeSheet()">Back to the room</button>${link?`<a class="btn" href="${esc(link)}" target="_blank" rel="noopener noreferrer">See it on ${esc(host)} ${ic('ext','sm')}</a>`:''}</div></div>`); r3Sheet(false);   /* the way out is secondary on purpose: nothing here is a buy button */
};
/* Categories (hub #1228, Kennedy 11-22 19:39): the OWNER names them. shop.cats = the order (strings or {name,chip}); piece.cat = free text, same words as the owner's item section in SRVD; piece.ord (optional number) orders inside a category. A category the owner only typed on a piece is added after the listed ones. */
function pieceCats(s){
  const key=x=>String(x==null?'':x).trim().toLowerCase(), out=[], by={};
  const add=(name,chip)=>{ const nm=String(name==null?'':name).trim().slice(0,40)||'More', k=key(nm); if(!by[k]){ by[k]={k,name:nm,chip:chip?String(chip).trim().slice(0,14):'',items:[]}; out.push(by[k]); } return by[k]; };
  (Array.isArray(s.cats)?s.cats:[]).slice(0,12).forEach(c=>{ if(typeof c==='string') add(c); else if(c&&c.name) add(c.name,c.chip); });
  (s.pieces||[]).forEach((p,i)=>{ if(artSrc(p.photo)) add(p.cat).items.push({p,i}); });
  out.forEach(c=>c.items.sort((x,y)=>(typeof x.p.ord==='number'?x.p.ord:x.i)-(typeof y.p.ord==='number'?y.p.ord:y.i)));
  return out.filter(c=>c.items.length);
}
const catOf=(s,p)=>{ const k=String(p.cat==null?'':p.cat).trim().toLowerCase(), c=pieceCats(s).find(x=>x.k===k||(!k&&x.name==='More')); return c?(c.chip||c.name):(s.cuisine||'Shop'); };
window.r3Pieces=function(id,key){
  const s=retailShops().find(x=>x.id===id); if(!s) return; const cs=pieceCats(s), n=cs.reduce((a,c)=>a+c.items.length,0), multi=cs.length>1;
  const tile=p_i=>`<button class="r3-pc" type="button" role="listitem" data-sid="${esc(s.id)}" data-i="${p_i.i}" onclick="r3Piece(this.dataset.sid,+this.dataset.i)" aria-label="${esc(p_i.p.t)}, ${esc(priceTxt(p_i.p.price))}"><img src="${esc(p_i.p.photo)}" alt="" loading="lazy" draggable="false"><b>${esc(p_i.p.t)}</b><small>${esc(priceTxt(p_i.p.price))}</small></button>`;
  openSheet(`<div class="r3-sh r3-cats"><div class="r3-eb">${esc(s.name)}</div><div class="r3-h">${n} pieces in the room</div>
    ${multi?`<div class="r3-cchips" role="group" aria-label="Filter pieces by category"><button class="r3-cc on" type="button" data-c="" aria-pressed="true" onclick="r3Cat(this)">All <i>${n}</i></button>${cs.map(c=>`<button class="r3-cc" type="button" data-c="${esc(c.k)}" aria-pressed="false" onclick="r3Cat(this)">${esc(c.chip||c.name)} <i>${c.items.length}</i></button>`).join('')}</div>`:''}
    ${cs.map(c=>`<section class="r3-csec" data-c="${esc(c.k)}">${multi?`<h3 class="r3-ch">${esc(c.name)} <small>${c.items.length}</small></h3>`:''}<div class="r3-pgrid" role="list">${c.items.map(tile).join('')}</div></section>`).join('')}
    <p class="r3-p mute">Photos and prices from ${esc((()=>{ try{ return new URL(s.site).hostname; }catch(e){ return ''; } })())}, as of ${esc(s.asOf||'')}. The room is drawn by Munchor; the pieces are the shop's own.</p></div>`); r3Sheet(false);
  if(key){ const b=qs('.r3-cc[data-c="'+String(key).replace(/["\\]/g,'')+'"]'); if(b) r3Cat(b); }
};
window.r3Cat=function(btn){
  const root=btn.closest('.r3-cats'); if(!root) return; const c=btn.dataset.c||'';
  root.querySelectorAll('.r3-cc').forEach(b=>{ const on=b===btn; b.classList.toggle('on',on); b.setAttribute('aria-pressed',on?'true':'false'); });
  root.querySelectorAll('.r3-csec').forEach(sec=>{ sec.hidden=!!c&&sec.dataset.c!==c; });
  const sh=document.getElementById('sheet'); if(sh&&sh.scrollTo) sh.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});
};

/* ---------- THE STREET (h1, h5): wraps Court() ---------- */
const _Court=window.Court;
function openNow(place){
  const all=byNear(placeStalls(place)).filter(s=>s.live), known=all.filter(s=>Status.of(s)), open=known.filter(s=>!isClosed(s));
  /* near = you can order from here; far = browse only (Near.tooFar). Both stay on the street. */
  return {open,near:open.filter(s=>Near.band(s)==='near'),far:open.filter(s=>Near.band(s)==='far'),unk:open.filter(s=>Near.band(s)==='unk'),loaded:known.length>0};
}
/* The header and the "open now" strip are ONE block in normal flow (.r3-ov): the strip starts where the chips end, at any text size, width or wrapping (it used to be absolute at top:130px, a number the header only matched at one text size).
   r3Clear measures where that block ends and (1) fits the street scene BELOW it: --r3-fit (0.5..1) scales the storefront about its bottom edge so its top, sign included, starts below the header + chips + strip (the 0.5 floor keeps the scene readable: a block taller than half the street, an extreme text size, would leave the scene's top sky under it rather than shrink it to nothing) (the scene used to be sized from a typed 211px, which only fit one phone height); --r3-ovh is the block height, for the diorama variant;
   (2) tells the distance pill on each front (--r3-clear, r3-front.css) how far down to sit, or to step aside when there is no room. Layout sizes only (offsetHeight/offsetTop), so a swipe, the peek zoom or the fit itself never feed back into the measure. No typed pixel heights. */
window.r3Clear=function(street){
  if(!street||street._clr) return;
  street._clr=requestAnimationFrame(()=>{ street._clr=0;
    const ov=qs('.r3-ov',street); if(!ov) return;
    const ovh=ov.offsetHeight, fw=qs('.bay:not(.r3t) .shotwrap',street);
    let fit=1;
    if(fw&&fw.offsetHeight&&fw.offsetParent){
      const z=parseFloat(getComputedStyle(street).getPropertyValue('--r3-z'))||1.06, bottom=fw.offsetTop+fw.offsetHeight;   /* z = the storefront's own scale (r3.css --r3-z); it grows from the bottom edge */
      fit=Math.max(.5,Math.min(1,(bottom-ovh)/(fw.offsetHeight*z)));
    }
    street.style.setProperty('--r3-ovh',ovh+'px'); street.style.setProperty('--r3-fit',fit.toFixed(3));
    const sw=qs('.shotwrap',street); if(!sw) return;
    const o=ov.getBoundingClientRect(), r=sw.getBoundingClientRect(), k=sw.offsetHeight?r.height/sw.offsetHeight:1;   /* k = the fronts' own scale, so the pill's inner offset is measured in its own units */
    const need=Math.max(0,Math.ceil((o.bottom+8-r.top)/(k||1)));
    street.style.setProperty('--r3-clear',need+'px');
    street.dataset.pill=need>48?'off':'on';   /* above the sign there is room for the pill only down to about 46px (2px for rounding): past that it would cover the sign, so it is hidden (the card at the bottom shows the same distance), never drawn over the strip or the sign */
  });
};
function stripHtml(place){
  const {open,near,far,unk,loaded}=openNow(place), trucks=place==='trucks', me=Near.me, else_=far.length+unk.length;
  const lab=me?(trucks?'Live near you':'Open near you'):(trucks?'Live now':'Open now');
  if(!loaded&&Status.gaveUp) return '';   /* still no answer after 2 s: show nothing, never a row of empty pills (it fills in by itself if the hours do arrive) */
  if(!loaded) return `<div class="r3-strip" aria-live="polite"><div class="r3-lab">${lab} <u>checking hours…</u></div><div class="r3-cs"><span class="r3-oc sk"></span><span class="r3-oc sk"></span><span class="r3-oc sk"></span></div></div>`;
  if(!open.length) return `<div class="r3-strip"><div class="r3-lab off">Nobody has confirmed open right now</div></div>`;
  const shown=me?near:open;   /* a location is set: the pills are the kitchens near it (a Virginia Beach kitchen never sits under a Washington header); the rest stay one tap away in "See all" */
  const head=me?(near.length?`${lab} · ${near.length}${else_?` · ${else_} elsewhere`:''}`:`Nobody near you is open right now`):`${lab} · ${open.length}${trucks?(open.length===1?' truck':' trucks'):''}`;
  return `<div class="r3-strip"><div class="r3-lab${me&&!near.length?' off':''}"><span class="r3-lt">${head}</span>${open.length>2||(me&&else_)?`<button class="r3-all" type="button" onclick="r3OpenList('${place}')">See all</button>`:''}</div>${shown.length?`<div class="r3-cs">${shown.map(s=>{ const t=Status.of(s), away=Near.tooFar(s), cs=Near.reach(s).cityState;
    return `<button class="r3-oc${away?' away':''}" type="button" onclick="r3Open('${s.id}')" aria-label="${esc(s.name)}, ${s.kind==='truck'?'food truck, ':''}open${away?', too far to order from here'+(cs?', in '+esc(cs):''):t.until?' till '+esc(timeShort(t.until,t.tz)):''}">${stallPic(s,'r3-oci')}<b>${esc(s.name)}</b>${away?(cs?`<small>${esc(cs)}</small>`:''):t.until?`<small>till ${esc(timeShort(t.until,t.tz).replace(/ (AM|PM)/,''))}</small>`:''}</button>`; }).join('')}</div>`:''}</div>`;
}
/* "See all": every kitchen confirmed open right now, one row each. With a location set: "Near you" first, then "Around the country · browse only" (K 9454:
   far kitchens are never hidden, they just say plainly they are too far to order from). No location: one list, and a bar to set it. */
function locNudge(){ return `<div class="r3-nudge"><div class="grow"><b>Set your location to see what’s near you</b><span>Kitchens close to you come first, so you don’t pick one that is hours away.</span></div><button class="btn p" type="button" onclick="useGps(this)">${ic('pin','sm')} Use my location</button><button class="r3-link" type="button" onclick="whereSheet()">Or type a city or ZIP ${ic('chevRight','xs')}</button></div>`; }
const placeBit=s=>{ const t=reachShort(s).replace(/ away$/,''); return t?`<small class="r3-pl">${ic('pin','xs')}<span>${esc(t)}</span></small>`:''; };
window.r3OpenList=function(place){
  const {open,near,far,unk}=openNow(place), trucks=place==='trucks', me=Near.me, noun=n=>trucks?(n===1?'truck':'trucks'):(n===1?'kitchen':'kitchens');
  const row=s=>{ const t=Status.of(s), sc=R.score(s), away=Near.tooFar(s);
      const lg=/^https:\/\//i.test(String(s.logo||''))?s.logo:'';
      return `<button class="r3-or${away?' away':''}" type="button" onclick="r3Open('${s.id}')" aria-label="${esc(s.name)}, ${s.kind==='truck'?'food truck, ':''}${away?'too far to order from here, ':''}${lineFor(s).toLowerCase()}"><span class="r3-ori">${lg?`<img src="${esc(lg)}" alt="" draggable="false" loading="lazy" onerror="this.remove()">`:esc(initials(s.name))}</span><span class="grow"><b>${esc(s.name)}</b><small>${esc(t.until?'Open till '+timeShort(t.until,t.tz):'Open')}${s.cuisine?' · '+esc(s.cuisine):''}${s.kind==='truck'?' · Food truck':''}</small>${placeBit(s)}</span>${sc?scoreHtml(sc,'xs'):''}<em>${away?'Look around':lineFor(s)}</em></button>`; };
  const grp=(t,n,sub)=>`<div class="r3-gh"><h3>${esc(t)}</h3><span>${n}</span></div>${sub?`<p class="r3-gsub">${esc(sub)}</p>`:''}`;
  let body;
  if(me) body=(near.length?grp('Near you',near.length)+`<div class="r3-ol">${near.map(row).join('')}</div>`:`<div class="r3-nonear"><b>Nobody near ${esc(me.label)} is open right now</b><span>Here is what other places have to offer.</span></div>`)
    +(unk.length?grp('Still finding where these are',unk.length,'We haven’t placed these yet. Check the address before you order.')+`<div class="r3-ol">${unk.map(row).join('')}</div>`:'')
    +(far.length?grp('Around the country · browse only',far.length,'Too far to order from here. Walk in to see what they make.')+`<div class="r3-ol">${far.map(row).join('')}</div>`:'');
  else body=locNudge()+`<div class="r3-ol">${open.map(row).join('')}</div>`;
  openSheet(`<div class="r3-sh"><div class="r3-eb">${me?(trucks?'Live near you':'Open near you'):(trucks?'Live now':'Open now')}</div><div class="r3-h">${me?(near.length?`${near.length} ${noun(near.length)} near you`:`Kitchens open elsewhere`):`${open.length} ${noun(open.length)} open`}</div>${body}</div>`);
  r3Sheet(false);
};
function featured(place){
  let list=byNear(placeStalls(place)).filter(s=>s.live);
  if(Near.me){ const nr=list.filter(s=>Near.band(s)==='near'), ok=nr.length?nr:list.filter(s=>Near.band(s)!=='far'); if(ok.length) list=ok; }   /* the card at the bottom is somewhere you can order from */
  const scored=list.map(s=>({s,sc:R.score(s)})).filter(x=>x.sc).sort((a,b)=>b.sc.score-a.sc.score);
  if(scored.length) return {s:scored[0].s,top:true};
  const open=list.filter(s=>Status.of(s)&&!isClosed(s));
  return {s:open[0]||list[0]||byNear(placeStalls(place))[0]||null,top:false};
}
/* a street whose every front is filtered out (hideBlankScenes) still lists the real businesses that are only coming soon, as the classic page does: the same r3 card, the same tag, no ordering */
function soonHtml(place){
  const list=byNear(DB.stalls().filter(s=>s.open&&s.live&&(s.place||'hall')===place&&hideScene(s)&&isPaused(s)&&!soonHidden(s)&&/^live_[0-9a-f-]{36}$/i.test(String(s.id))));   /* the id lands in an onclick: a plain live_<uuid> or it is not listed */
  if(!list.length) return '';
  const n=list.length, noun=place==='trucks'?(n===1?'truck':'trucks'):(n===1?'kitchen':'kitchens');
  return `<div class="r3-repaint r3-soonlist"><div class="r3-eb">${esc(SEAT[place]||'')}</div><div class="r3-cn">${n} ${noun} coming soon</div><p>They’re listed, and ordering opens once each one finishes setting up.</p>
    ${list.map(s=>`<div class="r3-card" data-id="${esc(s.id)}">${stallPic(s,'r3-cim')}<div class="grow"><div class="r3-cn">${esc(s.name)}</div><div class="r3-cl"><span class="r3-st unc">Coming soon</span></div>${placeBit(s)}</div><button class="btn p r3-go" type="button" onclick="r3Open('${esc(s.id)}')">See ${place==='trucks'?'truck':'kitchen'}</button></div>`).join('')}</div>`;
}
function cardHtml(s,top,place){
  if(!s) return `<div class="r3-card empty"><div class="grow"><div class="r3-eb">${esc(SEAT[place])}</div><div class="r3-cn">${typeof hideScene==='function'&&DB.stalls().some(x=>(x.place||'hall')===place&&hideScene(x))?'Being repainted: stalls return with their real fronts':'Nobody here matches that filter'}</div></div></div>`;
  const sc=R.score(s), x=statusOf(s), kick=Near.tooFar(s)?'Around the country':top?'Top rated here':s.kind==='truck'?(truckWhere(s).state==='here'?'Parked now':'On the lot'):s.unclaimed?'Not claimed yet':x.k==='open'?'Open now':x.k==='closed'?'Closed now':x.k==='unc'?'Not open yet':'On the street';
  const line=sc?scoreHtml(sc,'s'):`<span class="r3-st ${x.k}">${esc(x.t||'')}</span>`;
  const sub=s.kind==='truck'&&s.live?`<span class="r3-sub">${esc(truckShort(s))}</span>`:'', tag=s.kind==='truck'?'<span class="r3-tk">Food truck</span>':'';
  return `<div class="r3-card" data-id="${s.id}">${stallPic(s,'r3-cim')}<div class="grow"><div class="r3-eb">${esc(s.service&&x.k==='open'?'Booking open':kick)}</div><div class="r3-cn">${esc(s.name)}</div><div class="r3-cl">${tag}${line}${sub}</div>${placeBit(s)}</div>
    <button class="btn p r3-go" type="button" onclick="r3Open('${s.id}')">${s.kind==='truck'?'Walk up':'Walk in'}</button></div>`;
}
/* the location bar: always on the street, the rows and the Retail Lane (K 9454: "make sure it's always present where people are located").
   Unset it asks; set it says whose kitchens you are looking at. Kept on this device only (near.js). */
function cityLine(){ const me=Near.me;
  return me?`<div class="r3-loc"><button class="r3-lm" type="button" onclick="whereSheet()" aria-label="Showing kitchens near ${esc(me.label)}. Change location">${ic('pin','xs')}<span>Showing kitchens near <b>${esc(me.label)}</b></span><u>Change</u></button></div>`
    :`<div class="r3-loc unset"><button class="r3-lm" type="button" onclick="whereSheet()" aria-label="Set your location to see what’s near you">${ic('pin','xs')}<span>Set your location to see what’s near you</span></button><button class="r3-lg" type="button" onclick="useGps(this)" aria-label="Use my location">Use mine</button></div>`; }
/* Classic view (K tg 9943 + standing rule 11-23): one small icon that flips the whole app between the 3D walk and the plain list; the choice is r3_view (localStorage) and sticks.
   Its name says where it takes you ("Classic view" in 3D, "3D view" in Classic); 3D stays the default. */
const classic=()=>R.view==='regular';
const viewBtn=cls=>classic()?`<button class="${cls}" type="button" data-view-toggle aria-label="3D view" title="3D view" onclick="r3Toggle('3d')">${ic('r3cube')}</button>`
  :`<button class="${cls}" type="button" data-view-toggle aria-label="Classic view" title="Classic view" onclick="r3Toggle('regular')">${ic('r3list')}</button>`;
window.r3Toggle=function(k){ r3View(k); setTimeout(()=>{ const b=qs('[data-view-toggle]'); if(b) b.focus({preventScroll:true}); },90); };
function headerHtml(place){
  const n=Tray.count(), chip=(id,l,h)=>place===id?`<span class="r3-chip on" aria-current="page">${l}</span>`:`<a class="r3-chip" href="${h}">${l}</a>`,
    /* Retail (the Shop) and Groceries (Shelf) are the rest of the old Neighborhood places nav (views.js PLACES) that r3 dropped; they open in their own app */
    out=(l,h)=>`<a class="r3-chip ext" href="${h}" target="_blank" rel="noopener">${l}${ic('ext','xs')}</a>`;
  return `<header class="r3-hd"><div class="r3-l1"><a class="r3-lock" href="#/" aria-label="Munchor, The Neighborhood home"><img class="nb-logo" src="/img/neighborhood-script-white.png" width="97" height="32" alt="" decoding="async"></a><span class="grow"></span>
      ${place==='retail'?'':`${viewBtn('r3-ib')}<button class="r3-ib" type="button" aria-label="Search kitchens and dishes" onclick="r3Search()">${ic('search')}</button>`}
      <button class="r3-ib" type="button" aria-label="Your cart, ${plural(n,'item')}" onclick="go('#/tray')">${ic('bag')}${n?`<span class="n">${n}</span>`:''}</button>
      <button class="r3-ib" type="button" aria-label="Menu: account, reviews, film, apps" onclick="r3Menu()">${ic('r3apps')}</button></div>
    ${cityLine()}<div class="r3-chips" role="group" aria-label="Rows">${chip('hall','Indie Kitchens','#/')}${chip('restaurants','Restaurant Row','#/restaurants')}${R.on('retailLane')?chip('retail','Shop Row','#/retail'):out('Retail',R.MUNCHOR_LIVE+'/market')}${out('Groceries','https://shelf.munchor.com/')}</div></header>`;
}
window.r3Search=function(){ const f=qs('#findbar'); if(f){ f.scrollIntoView({behavior:prefersMotion?'smooth':'auto',block:'start'}); setTimeout(()=>{ const i=$('#findq'); if(i) i.focus(); },420); } };

/* rows: each facade's blurred backdrop is its own render (r3.css), and a few px of depth against the swipe (--o = how far the facade sits from the middle; none under reduced motion) */
const cssUrl=u=>`url('${String(u).replace(/["'\\()\n]/g,c=>'%'+c.charCodeAt(0).toString(16))}')`;   /* a src can never break out of its url('...'); single quotes so it also sits safely in a double-quoted style="" */
function walkTheBlock(street){
  const t=qs('.track',street); if(!t) return;
  /* Kennedy tg 9940: after a swipe the front stall filled half the screen and the rest was a flat blur. 267 stalls were each re-measured on every scroll frame (71 ms a call on a PC,
     a composited blur layer apiece), so the phone fell behind its own swipe. Now only the stall in front and 2 each side are live (the rest are visibility:hidden, .far),
     the depth offset is plain arithmetic (no layout reads), the stall each side loads its picture at once, and a quiet track that rests off a stall edge is eased onto the nearest one.
     Kennedy tg 3028 (11-25): the left ~48% of the front stall was a blurred smear with a dead-straight edge, sign text cut at the same line (48% of a 1082px phone = two 256px raster tiles).
     The stall was in place; the compositor had run out of tile memory. Every stall carries two big layers (its blurred backdrop, 492x940, and its picture, will-change) and ALL ~200 of them were
     live from the first frame until the first measurement two frames later, then 7 stayed live. Now every stall starts hidden, the window is measured before the first paint, the window is the
     front stall +-2, and only the front stall +-1 (what a swipe can show) builds a blurred backdrop (.nr, its --bgimg is set only then). */
  qa('.bay',t).forEach(b=>b.classList.add('far'));
  { const bs=qa('.bay',t).filter(b=>!(street.classList.contains('hall')&&b.classList.contains('seat'))); if(bs.length){ bs[0].classList.add('r3-edge-l'); bs[bs.length-1].classList.add('r3-edge-r'); } }   /* wide screens: the first / last stall's own blur carries on past its edge, no empty band beside it */
  const W=2; let vis=null, live=new Set(), raf=0, timer=0, touching=false;
  const upd=()=>{ raf=0; const tw=t.clientWidth; if(!tw) return;
    if(!vis||!vis.length){ vis=qa('.bay',t).filter(b=>b.offsetWidth>0); if(!vis.length) return; }
    const w=vis[0].offsetWidth||tw, mid=t.scrollLeft+tw/2-vis[0].offsetLeft, i=Math.max(0,Math.min(vis.length-1,Math.floor(mid/w))), next=new Set();
    for(let k=Math.max(0,i-W);k<=Math.min(vis.length-1,i+W);k++){ const b=vis[k]; next.add(b);
      b.classList.remove('far'); const near=Math.abs(k-i)<=1; b.classList.toggle('nr',near);
      if(near){ const im=qs('img.bg',b); if(im){ if(im.loading==='lazy') im.loading='eager'; if(!b.style.getPropertyValue('--bgimg')) b.style.setProperty('--bgimg',cssUrl(im.getAttribute('src'))); } }   /* the stall on each side is fetched now, so a swipe never lands on an unpainted one */
      if(prefersMotion) b.style.setProperty('--o',Math.max(-1.2,Math.min(1.2,(k*w+w/2-mid)/w)).toFixed(3)); }
    live.forEach(b=>{ if(!next.has(b)){ b.classList.add('far'); b.classList.remove('nr'); } });
    live=next; };
  const settle=()=>{ timer=0; if(touching||!vis||!vis.length||!t.isConnected) return; const tw=t.clientWidth, w=vis[0].offsetWidth||tw, k=Math.max(0,Math.min(vis.length-1,Math.round((t.scrollLeft+(tw-w)/2-vis[0].offsetLeft)/w))),
      to=Math.max(0,Math.min(t.scrollWidth-tw,vis[k].offsetLeft-(tw-w)/2));
    if(Math.abs(t.scrollLeft-to)>2) t.scrollTo({left:to,behavior:prefersMotion?'smooth':'auto'}); };
  const later=()=>{ clearTimeout(timer); timer=setTimeout(settle,170); };
  t.addEventListener('scroll',()=>{ if(!raf) raf=requestAnimationFrame(upd); later(); },{passive:true});
  t.addEventListener('touchstart',()=>{ touching=true; },{passive:true});
  ['touchend','touchcancel'].forEach(e=>t.addEventListener(e,()=>{ touching=false; later(); },{passive:true}));
  addEventListener('resize',later);
  Promise.resolve().then(()=>{ if(!raf) upd(); });   /* the street is in the page and its saved position is restored by the time this runs, still before the first paint */
  requestAnimationFrame(()=>requestAnimationFrame(()=>{ if(!live.size) upd(); }));
}
/* the Flagship card is no longer on the front screen (Kennedy tg 9721, 11-22 23:00): the flagship shows on Shop Row only, first position, tier:'flagship' keeps the ranking */
/* the panorama is a second, unsigned copy of the hall: take it out with its "Or take a walk" heading (kicker, gap, hero) */
function dropHero(h){ const g=h.previousElementSibling, k=g&&g.classList.contains('gap8')?g.previousElementSibling:null; if(k&&k.classList.contains('fh-kicker')) k.remove(); if(g&&g.classList.contains('gap8')) g.remove(); h.remove(); }
/* the street while the live kitchens load (first visit, no cached copy): the same dark stage, a bay-shaped shimmer and a card-shaped shimmer; nothing in it is a stall, a name or a button */
const WAIT_BAY='<div class="r3-wait"><div class="r3-wait-bay"><p class="r3-wait-msg" role="status">Finding kitchens…</p><i class="r3-sk r3-wait-sign"></i><i class="r3-sk r3-wait-shelf"></i><i class="r3-sk r3-wait-shelf b"></i><i class="r3-sk r3-wait-counter"></i></div></div>';
const WAIT_CARD='<div class="r3-card r3-wcard" aria-hidden="true"><span class="fh-pic r3-sk"></span><div class="grow"><i class="r3-sk r3-wl1"></i><i class="r3-sk r3-wl2"></i><i class="r3-sk r3-wl3"></i></div></div>';
window.Court=function(place='hall'){
  const v=_Court(place), sc=qs('.scroll',v); if(!sc) return v;
  if(classic()&&place!=='retail'){   /* Classic view: the plain page as it was (rows, search, filters, menus), no 3D hall; the old header gets the same one-icon switch back */
    v.classList.add('r3-home-regular'); const h0=qs('#hero',sc); if(h0) dropHero(h0);
    const ib=qs('.fh-top .ibtn',sc); if(ib) ib.insertAdjacentHTML('beforebegin',viewBtn('ibtn')); if(!Object.keys(R.reviews).length) loadReviews(); if(place==='hall'&&window.DropsHood) DropsHood.mountRow(v,'regular'); return v; }
  const hall=place==='hall', top=qs('.fh-top',sc), hero=hall&&qs('#hero',sc), walk=!hall||!!qs('.stroll.fh-court .bay.stallbay:not(.vacant)',sc);   /* hall: swipe past the real stalls (one per business, its own sign), exactly like the rows; the old fixed 7-angle photo only stays if there is no stall to walk past */
  const street=document.createElement('section'); street.className='r3-street '+(hall?(walk?'hall row':'hall'):'row'); street.dataset.place=place;
  const wait=!!(DB.liveWaiting&&DB.liveWaiting()), feat=wait?{}:featured(place);
  street.innerHTML=`<div class="r3-ov">${headerHtml(place)}${wait?'':stripHtml(place)}</div><div class="r3-stage" id="r3stage"></div>
    ${wait?'':hall?'<div class="r3-hint">Swipe to walk · tap a stall</div>':'<div class="r3-hint">Swipe along the row · tap a stall</div>'}<div id="r3card">${wait?WAIT_CARD:cardHtml(feat.s,feat.top,place)}</div>`;
  const stage=qs('#r3stage',street);
  if(wait){ stage.innerHTML=WAIT_BAY; const court=qs('.stroll.fh-court',sc); if(court) court.remove(); }   /* no bays, no vacant-stall button: nothing to tap until the live answer settles */
  else if(hall&&!walk){ if(hero) stage.appendChild(hero); }
  else { const court=qs('.stroll.fh-court',sc); if(court) stage.appendChild(court); }
  if(!hall&&!placeStalls(place).length&&DB.stalls().some(x=>(x.place||'hall')===place&&hideScene(x))){   /* every stall here is filtered out (hideBlankScenes): say so, no dark void */
    ['.r3-strip','.r3-hint','#r3card'].forEach(q=>{ const n=street.querySelector(q); if(n) n.remove(); }); stage.innerHTML=soonHtml(place)||`<div class="r3-repaint"><div class="r3-eb">${esc(SEAT[place]||'')}</div><div class="r3-cn">Being repainted</div><p>The stalls on this street come back as soon as their real fronts are ready.</p><button class="btn p" type="button" onclick="go('#/')">Back to the hall</button></div>`; }
  if(top) top.hidden=true;
  if(walk) walkTheBlock(street);
  if(hall&&(walk||wait)&&hero) dropHero(hero);   /* the panorama and its "Or take a walk" heading were a second, unsigned copy of the hall */
  sc.insertBefore(street,sc.firstChild);
  if(window.ResizeObserver){ const ro=new ResizeObserver(()=>{ if(!street.isConnected) return ro.disconnect(); r3Clear(street); }); ro.observe(street); const ov=qs('.r3-ov',street); if(ov) ro.observe(ov); }   /* text size, rotation, a wrapped label: the distance pill re-clears the strip */
  r3Clear(street);
  if(!Status.gaveUp&&!openNow(place).loaded){ clearTimeout(Status._gt); Status._gt=setTimeout(()=>{ Status.gaveUp=true; qa('.r3-strip').forEach(n=>{ if(qs('.sk',n)) n.remove(); }); },2000); }
  /* the old "title + how it works + filters" block stays below the street, so every working control is still one scroll away */
  const rise=qs('.px.rise',sc); if(rise) rise.classList.add('r3-below');
  if(!hall&&rise) rise.querySelectorAll('.fh-kicker,.fh-h1').forEach(n=>n.classList.add('r3-h1'));
  if(Tray.count()===0){} /* the cart lives in the header; the old action bar only shows when something is in it */
  if(!Object.keys(R.reviews).length) loadReviews();
  if(hall&&window.DropsHood){ DropsHood.mountRow(v,'3d'); const cd=qs('#r3card',v); if(cd){ DropsHood.decorateCard(cd); try{ new MutationObserver(()=>DropsHood.decorateCard(cd)).observe(cd,{childList:true}); }catch(e){} } }   /* flag dropsHoodRow: the Dropping soon row below the street + the drop line on the card */
  return v;
};
/* each bay in view updates the card (Restaurant Row) */
const _hereMenu=window.hereMenu;
window.hereMenu=function(id){
  const card=qs('#r3card'), s=id&&DB.stall(id), st=qs('.r3-street');
  if(card&&s&&st&&(st.dataset.place!=='hall'||st.classList.contains('row'))) card.innerHTML=cardHtml(s,false,st.dataset.place);
  return _hereMenu(id);
};

/* tags on the 3D street: bigger, photo + name + one real number or the open state; tap = lift toward you, then the stall sheet */
const _heroTags=window.heroTags;
window.heroTags=function(host,frame){
  _heroTags(host,frame);
  { const hero=host.closest&&host.closest('.fh-hero'), im=hero&&qs('img.frames',hero); if(im) hero.style.setProperty('--bgimg',cssUrl(im.getAttribute('src'))); }   /* the wall's own blurred light fills the screen around it */
  qa('.fh-htag',host).forEach(b=>{
    const m=/heroGo\('([^']+)'\)/.exec(b.getAttribute('onclick')||''); if(!m) return; const s=DB.stall(m[1]); if(!s) return;
    const far=b.classList.contains('far'), img=qs('img',b), logo=img?img.getAttribute('src'):'';
    b.classList.add('r3-tag'); b.dataset.id=s.id; b.classList.toggle('off',statusOf(s).k==='closed'||statusOf(s).k==='unc'); b.setAttribute('onclick',`event.stopPropagation();r3Open('${s.id}',this)`);
    b.dataset.cull='1'; b.innerHTML=(logo?`<i><img src="${esc(logo)}" alt="" draggable="false"></i>`:`<i class="w">${esc(initials(s.name))}</i>`)+(far?'':`<span class="r3-tn"><b>${esc(s.name)}</b><em>${tagLine(s)}</em></span>`);
  });
  /* narrow screens: tags are compact (logo over a short name, r3.css), so 3-4 fit between the edge and the rail instead of 1; nearer stalls place first and
     a tag that would sit on another steps down a row (two at most), then gives up (the strip and See all list everyone) */
  requestAnimationFrame(()=>{ const W=innerWidth, narrow=W<700, rail=0, placed=[], sc=b=>parseFloat(b.style.getPropertyValue('--s'))||1;
    qa('.r3-tag[data-cull]',host).sort((a,c)=>sc(c)-sc(a)).forEach(b=>{ b.style.marginTop=''; b.style.marginLeft=''; b.style.visibility='';
      const r0=b.getBoundingClientRect(), cx0=r0.left+r0.width/2, edge=narrow?r0.width/2+4:60;
      if(!narrow){ b.style.visibility=(cx0<70||cx0>W-rail-60||r0.top<150)?'hidden':''; return; }
      if(r0.top<184){ b.style.visibility='hidden'; return; }   /* never under the Open now strip */
      /* its stall is on screen but the tag would sit under the edge or the rail: slide it in (up to one tag width), further out = hidden */
      const lo=edge, hi=W-rail-edge, sx=cx0<lo?lo-cx0:cx0>hi?hi-cx0:0;
      if(Math.abs(sx)>r0.width){ b.style.visibility='hidden'; return; }
      const r={left:r0.left+sx,right:r0.right+sx,top:r0.top,bottom:r0.bottom,height:r0.height}; let dy=0;
      for(let k=0;k<3;k++){ const hit=placed.find(p=>r.left<p.right-2&&r.right>p.left+2&&r.top+dy<p.bottom+4&&r.bottom+dy>p.top-4); if(!hit) break; dy=hit.bottom+6-r.top; }
      if(dy>r.height*2.2){ b.style.visibility='hidden'; return; }
      if(sx) b.style.marginLeft=sx+'px'; if(dy) b.style.marginTop=dy+'px';
      placed.push({left:r.left,right:r.right,top:r.top+dy,bottom:r.bottom+dy}); }); });
};

/* too far to order from here: said plainly on the sheet and the walk-in, never by hiding the kitchen. Unset location: a nudge, not a block. */
function farNote(s){
  if(!s||!s.live) return '';
  if(Near.tooFar(s)){ const r=Near.reach(s);
    return `<div class="r3-toofar" role="note">${ic('pin','sm')}<div><b>Too far to order from here</b><span>${r.cityState?esc(r.cityState)+' is ':'This kitchen is '}${esc(Near.fmt(r.mi))} from ${esc(Near.me.label)}. You can still walk in and see what it makes.</span></div></div>`; }
  if(!Near.me) return `<button class="r3-link r3-setloc" type="button" onclick="whereSheet()">${ic('pin','xs')} Set your location to see if it’s near you</button>`;
  return '';
}

/* ---------- FROM THE KITCHEN (K 9454 B): what the business itself posts on Munchor, as a swipe row. Photos and visual menus first, newest next.
   "Posts about a store" in Munchor are the owner's own posts (author_id = the store's owner, or author_store_id = the store when posted as the store); a post the owner
   wrote about ANOTHER store's food is a review of that place, not theirs, so store_id must be empty or this store. Public view only (posts_public), read-only. ---------- */
/* Munchor migration 0452 (2026-10-18): the composer asks a business "About my business / Reviewing elsewhere" and stores about_business. The owner's own posts count from that flag; before it existed every post a sole owner made about their food counts. */
const ABOUT_CUTOFF='2026-10-18', KT={}, soleOwner=s=>U.test(String(s&&s.ownerId||''))&&DB.stalls().filter(x=>x.ownerId===s.ownerId).length===1;
function ktLoad(s){
  const id=s&&s.live&&String(s.liveId); if(!id||!U.test(id)||typeof LIVE==='undefined') return Promise.resolve(null);
  if(KT[id]) return KT[id];
  /* an account that runs several stores (or the house account) cannot say which store a post is about: those match author_store_id only */
  const own=soleOwner(s)?s.ownerId:'', who=[`author_store_id.eq.${id}`].concat(own?[`and(author_id.eq.${own},or(about_business.eq.true,created_at.lt.${ABOUT_CUTOFF}))`]:[]).join(',');
  const h={apikey:LIVE.key,Authorization:'Bearer '+LIVE.key}, https=u=>/^https:\/\//i.test(String(u||''))?u:'';
  return KT[id]=fetch(`${LIVE.url}/rest/v1/posts_public?select=id,kind,title,caption,description,poster_url,video_url,created_at,expires_at,about_business&and=(or(${who}),or(store_id.is.null,store_id.eq.${id}))&order=created_at.desc&limit=20`,{headers:h})
    .then(r=>r.ok?r.json():Promise.reject(r.status))
    .then(rows=>(Array.isArray(rows)?rows:[]).filter(p=>U.test(String(p.id))&&!(p.expires_at&&Date.parse(p.expires_at)<Date.now()))
      .map(p=>({id:p.id,pic:https(p.poster_url),video:!!p.video_url,text:String(p.caption||p.title||p.description||'').trim(),at:p.created_at}))
      .sort((a,b)=>(!!b.pic-!!a.pic)||(Date.parse(b.at)-Date.parse(a.at))).slice(0,10))
    .catch(()=>{ delete KT[id]; return null; });
}
const ago=iso=>{ const m=Math.max(0,(Date.now()-Date.parse(iso))/6e4); if(!isFinite(m)) return ''; if(m<60) return 'Just now'; if(m<1440) return Math.floor(m/60)+'h ago'; if(m<10080) return Math.floor(m/1440)+'d ago'; return new Date(iso).toLocaleDateString('en-US',{month:'short',day:'numeric'}); };
/* FLYERS (K 12-05 tg 12613): the cook's own flyers, uploaded in SRVD (Munchor 0560 store_flyers, public read). Same swipe row as "From the kitchen"; nothing renders when there are none. */
const FL={};
function flLoad(s){
  const id=s&&s.live&&String(s.liveId); if(!id||!U.test(id)||typeof LIVE==='undefined') return Promise.resolve(null);
  if(FL[id]) return FL[id];
  const h={apikey:LIVE.key,Authorization:'Bearer '+LIVE.key};
  return FL[id]=fetch(`${LIVE.url}/rest/v1/store_flyers?select=id,image_url,created_at&store_id=eq.${id}&order=created_at.desc&limit=12`,{headers:h})
    .then(r=>r.ok?r.json():Promise.reject(r.status))
    .then(rows=>(Array.isArray(rows)?rows:[]).filter(f=>U.test(String(f.id))&&/^https:\/\//i.test(String(f.image_url||''))).map(f=>({id:f.id,pic:f.image_url})))
    .catch(()=>{ delete FL[id]; return null; });
}
function flHtml(s,cls){
  if(!s||!s.live||!U.test(String(s.liveId))) return '';
  return `<section class="r3-fls ${cls||''}" data-fl="${esc(s.id)}" aria-label="Flyers" hidden><div class="r3-kth"><div class="r3-eb">Flyers</div></div><div class="r3-ktr" role="list"></div></section>`;
}
function fillFlyers(root){
  qa('.r3-fls[data-fl]',root||document).forEach(n=>{ const s=DB.stall(n.dataset.fl); if(!s||n.dataset.done) return;
    flLoad(s).then(fs=>{ if(!fs||!fs.length||!n.isConnected) return; n.dataset.done='1';
      qs('.r3-ktr',n).innerHTML=fs.map((f,i)=>`<a class="r3-kp" role="listitem" href="${esc(f.pic)}" target="_blank" rel="noopener" aria-label="Flyer ${i+1} of ${fs.length} from ${esc(s.name)}"><img src="${esc(f.pic)}" alt="" loading="lazy" draggable="false"></a>`).join('');
      n.hidden=false; if(R.refit) R.refit(); }); });
}
function ktHtml(s,cls){
  if(!s||!s.live||!U.test(String(s.liveId))) return '';
  return flHtml(s,cls)+`<section class="r3-kt ${cls||''}" data-kt="${esc(s.id)}" aria-label="From the kitchen" hidden><div class="r3-kth"><div class="r3-eb">From the kitchen</div><a href="${R.MUNCHOR}/store/${esc(s.liveId)}" target="_blank" rel="noopener">All posts ${ic('ext','xs')}</a></div><div class="r3-ktr" role="list"></div></section>`;
}
function fillKitchen(root){
  fillFlyers(root);
  qa('.r3-kt[data-kt]',root||document).forEach(n=>{ const s=DB.stall(n.dataset.kt); if(!s||n.dataset.done) return;
    ktLoad(s).then(ps=>{ if(!ps||!ps.length||!n.isConnected) return; n.dataset.done='1';
      qs('.r3-ktr',n).innerHTML=ps.map(p=>`<a class="r3-kp${p.pic?'':' txt'}" role="listitem" href="${R.MUNCHOR}/post/${esc(p.id)}" target="_blank" rel="noopener" aria-label="${esc(p.text.slice(0,80)||'A post from '+s.name)}, ${esc(ago(p.at))}">${p.pic?`<img src="${esc(p.pic)}" alt="" loading="lazy" draggable="false">${p.video?`<i>${ic('play','xs')}</i>`:''}`:`<span>${esc(p.text.slice(0,120)||'A post')}</span>`}<em>${esc(ago(p.at))}</em></a>`).join('');
      n.hidden=false; if(R.refit) R.refit(); }); });
}
addEventListener('DOMContentLoaded',()=>{   /* r3-sheet.js (R.detail) loads after this file: wrap once everything is there, so a sheet that opens or swaps neighbours fills its row */
  ['detail','detailSwap'].forEach(k=>{ const f=R[k]; if(typeof f!=='function') return; R[k]=function(){ const r=f.apply(this,arguments); try{ fillKitchen(document); }catch(e){} return r; }; });
});

/* ---------- TOO FAR TO ORDER (K 9454): the clear refusals. near.js Tray.add is the backstop under all of them. ---------- */
const farToast=s=>toast(`${s.name} is too far to order from here`);
['addDish','optionSheet'].forEach(k=>{ const f=window[k]; if(typeof f!=='function') return;
  window[k]=function(id){ const d=DB.dish(id), s=d&&DB.stall(d.stallId); if(s&&Near.tooFar(s)){ farToast(s); return; } return f.apply(this,arguments); }; });
{ const f=window.optAdd; if(typeof f==='function') window.optAdd=function(){ const d=DB.dish(optState.id), s=d&&DB.stall(d.stallId); if(s&&Near.tooFar(s)){ farToast(s); return; } return f.apply(this,arguments); }; }

/* ---------- STALL SHEET (h2) + the lift: tap -> press 120ms, stall rises, street pushes in 450ms ease-out; none under reduced motion ---------- */
window.r3Open=function(id,tagEl){
  const s=DB.stall(id); if(!s) return;
  const st=qs('.r3-street'), go_=()=>{ R.detail(sheetHtml(s),{id:s.id}); r3Sheet(false); };
  if(st) qa('.r3-tag.t1',st).forEach(t=>t.classList.remove('t1'));
  if(!st||!tagEl||!prefersMotion||!st.contains(tagEl)){ go_(); return; }
  tagEl.classList.add('t1');
  const r=tagEl.getBoundingClientRect(), sr=st.getBoundingClientRect();
  st.style.setProperty('--ox',((r.left+r.width/2-sr.left)/sr.width*100).toFixed(1)+'%'); st.style.setProperty('--oy',((r.top+r.height/2-sr.top)/sr.height*100).toFixed(1)+'%');
  setTimeout(()=>{ st.dataset.push='2'; },120); setTimeout(go_,300);
};
function clipsHtml(s,sc){
  if(!sc) return `<div class="r3-empty"><b>No reviews yet</b><span>Be the first to film it.</span></div>`;
  return `<div class="r3-clips">${sc.posts.slice(0,3).map(p=>`<a class="r3-clip" href="${R.MUNCHOR}/post/${esc(p.id)}" ${p.poster_url&&/^https:\/\//.test(p.poster_url)?`style="background-image:url('${esc(encodeURI(p.poster_url).replace(/'/g,'%27'))}')"`:''}>${p.video_url?`<i>${ic('play','xs')}</i>`:''}<p><b>${(avg([p.rating_flavor,p.rating_vibes,p.rating_service])*2).toFixed(1)}</b></p></a>`).join('')}</div>`;
}
R.sheetFor=s=>sheetHtml(s);
R.focusTag=id=>{ const st=qs('.r3-street'); if(!st) return; qa('.r3-tag.t1',st).forEach(t=>t.classList.remove('t1')); const t=qs(`.r3-tag[data-id="${id}"]`,st); if(t) t.classList.add('t1'); };
function sheetHtml(s){
  if(s.unclaimed) return unclaimedHtml(s,'diner');
  const sc=R.score(s), real=s.live, dist=reachShort(s);
  const meta=[pill(s),s.kind==='truck'?'<span class="r3-pill">Food truck</span>':'',real?'<span class="r3-pill claimed">Owner-claimed</span>':(s.claimed?'<span class="r3-pill claimed">Owner-claimed</span>':'<span class="r3-pill">Example, not a real kitchen</span>'),dist?`<span class="r3-dist">${esc(dist)}</span>`:''].join('');
  const where=s.kind==='truck'&&real?`<p class="r3-p">${ic('pin','xs')} ${esc(truckShort(s))}</p>`:'';
  const nrev=sc?`<span class="r3-rv">${plural(sc.n,'review')}</span>`:'<span class="r3-rv">No reviews yet</span>';
  return `<div class="r3-sh"><div class="r3-top"><div class="grow"><div class="r3-h">${esc(s.name)}</div><div class="r3-meta">${meta}</div></div>${sc?scoreHtml(sc):''}</div>
    ${farNote(s)}<div class="r3-btns r3-peekend"><button class="btn p" type="button" onclick="r3WalkIn('${s.id}')">${ic('door','sm')} ${lineFor(s)}</button>
      ${sc?`<a class="btn" href="${R.MUNCHOR}/store/${esc(s.liveId)}">Watch reviews</a>`:`<a class="btn" ${real?`href="${filmLink(s)}"`:'href="'+R.MUNCHOR+'/upload"'}>Film a review</a>`}</div>
    <div class="r3-meta2">${nrev}</div>${where}${clipsHtml(s,sc)}${ktHtml(s,'sheet')}</div>`;
}
window.r3WalkIn=function(id){
  closeSheet(); const bay=qs(`.bay[data-id="${id}"]`);
  /* every way into a stall plays the same doorway walk-in as a tap on the bay (views.js walkUp): the plate, See more and the card's Walk in used to jump straight in (walk-in gone on v45, canary 11-30). No street or no picture to zoom = straight in, as before; reduced motion is walkUp's own no-animation path. */
  if(bay&&typeof walkUp==='function'&&qs('.r3-street[data-place]')&&qs('.shotwrap',bay)) return walkUp(id,bay,true);
  go('#/stall/'+id);
};

/* ---------- UNCLAIMED (h6 diner / h6b owner), behind showUnclaimed. Approved claim wording only: the steps are the real ones. ---------- */
function unclaimedHtml(s,view){
  const seg=`<div class="r3-seg" role="tablist" aria-label="Preview as"><button role="tab" aria-selected="${view==='diner'}" class="${view==='diner'?'on':''}" onclick="r3Unc('${s.id}','diner')">Diner view</button><button role="tab" aria-selected="${view==='owner'}" class="${view==='owner'?'on':''}" onclick="r3Unc('${s.id}','owner')">Owner view</button></div>`;
  if(view==='owner') return `<div class="r3-sh">${seg}<div class="r3-h">Is this your kitchen?</div><p class="r3-p">Claim it free and open your own 3D stall.</p>
    <div class="r3-btns r3-peekend"><a class="btn p" href="mailto:support@munchor.com?subject=${encodeURIComponent('Claim '+s.name+' on Munchor')}">Claim it free</a><button class="btn" type="button" onclick="r3Unc('${s.id}','diner')">Not my place</button></div>
    <ol class="r3-steps"><li><i>1</i><div><b>Get your private link</b><span>We send you one claim link, only for you.</span></div></li><li><i>2</i><div><b>Check your menu and hours</b><span>Your prices, your photos.</span></div></li><li><i>3</i><div><b>Go live when you say so</b><span>Nothing is public until you tap the last button.</span></div></li></ol>
    <div class="r3-meta2">${soon('ownerproof')}</div></div>`;
  return `<div class="r3-sh">${seg}<div class="r3-top"><div class="grow"><div class="r3-h">${esc(s.name)}</div><div class="r3-meta"><span class="r3-pill">Not claimed yet</span><span class="r3-dist">Ordering off</span></div></div></div>
    <p class="r3-p">This place hasn’t joined Munchor yet, so there is no menu or ordering until its owner opens it.${s.area?` ${esc(s.area)}.`:''}</p>
    <div class="r3-btns r3-peekend"><button class="btn p" type="button" onclick="r3Soon('notify')">Tell me when it opens</button><a class="btn" href="${R.MUNCHOR}/upload">Be first to film it</a></div>
    <button class="r3-link" type="button" onclick="r3Unc('${s.id}','owner')">Own this place? Claim it free ${ic('chevRight','xs')}</button></div>`;
}
window.r3Unc=function(id,view){ const s=DB.stall(id); if(!s) return; const page=$('#r3unc');
  if(R.detailOpen()) R.detailSwap(unclaimedHtml(s,view),{id}); else if(page){ page.innerHTML=unclaimedHtml(s,view); R.refit(); } };

/* ---------- INSIDE THE STALL (h3) + host stand (h7): wraps StallView ---------- */
const _StallView=window.StallView;
function counterDish(s){ const ds=DB.dishes(s.id).filter(d=>!d.soldOut&&d.priceCents!=null); return ds.find(d=>d.photo)||ds[0]||null; }
window.StallView=function(id){
  const v=_StallView(id), s=DB.stall(id); if(!s) return v;
  const inside=qs('.inside',v), px=qs('.px.rise',v); if(!inside||!px) return v;
  v.classList.add('r3-in'); if(R.view==='regular') v.classList.add('r3-regular');
  /* a stall whose picture is a portrait "at the window" scene (s.window, core.js CUSTOM_BUILDS): the art fills the area above the card and the plate sits on its ledge (r3.css, end) */
  if(s.window&&R.view!=='regular'){ v.classList.add('r3-win'); inside.insertAdjacentHTML('beforeend','<div class="r3-steam" aria-hidden="true"><i></i><i></i><i></i></div>'); }
  { const im=qs('img',inside), u=im&&im.getAttribute('src'); if(u){ v.style.setProperty('--r3-in-bg',cssUrl(u)); const bg=document.createElement('div'); bg.className='r3-inbg'; bg.setAttribute('aria-hidden','true'); v.insertBefore(bg,v.firstChild); } }   /* wide screens: the storefront's own blur fills the sides of the 600px room */
  const sg=qs('.inside-sign',inside); if(sg){ const k=document.createElement('small'); k.className='r3-youre'; k.textContent=s.popup||s.kind==='truck'?'At the window':'You’re inside'; sg.insertBefore(k,sg.firstChild); }
  if(s.unclaimed){ v.classList.add('r3-uncv'); const c=document.createElement('section'); c.className='r3-unc'; c.id='r3unc'; c.innerHTML=unclaimedHtml(s,'diner'); px.insertBefore(c,px.firstChild); return pageSheet(v,inside,px,s); }
  const d=counterDish(s), x=statusOf(s), far=Near.tooFar(s), canBuy=s.live&&!isClosed(s)&&!far;
  if(d){
    const dish=document.createElement('div'); dish.className='r3-dishwrap'; dish.innerHTML=`<span class="r3-dish">${d.photo?`<img src="${esc(d.photo)}" alt="${esc(d.name)}" loading="lazy" draggable="false">`:foodPic(d)}</span><span class="r3-ptag"><b>${esc(d.name.length>22?d.name.slice(0,21)+'…':d.name)} · ${money(d.priceCents).replace(/\.00$/,'')}</b></span>`;
    inside.appendChild(dish);
    const card=document.createElement('section'); card.className='r3-oncounter';
    card.classList.add('r3-peekend'); card.innerHTML=`<div class="r3-top"><div class="grow"><div class="r3-eb">On the counter</div><div class="r3-cn">${esc(d.name)}</div>${d.desc?`<p class="r3-sub">${esc(d.desc)}</p>`:''}</div><div class="r3-price">${money(d.priceCents)}</div></div>
      <div class="r3-meta">${pill(s)}${(DB.dish(d.id)||d).noticeHours?`<span class="r3-dist fh-notice-txt">${esc(noticeLabel((DB.dish(d.id)||d).noticeHours))}</span>`:s.wait&&s.live?`<span class="r3-dist">Ready in about ${s.wait} min</span>`:''}</div>
      ${R.view==='regular'?farNote(s):''}<div class="r3-btns">${d.custom&&!far?`<button class="btn" type="button" onclick="optionSheet('${d.id}')">Make it mine</button>`:''}
        ${canBuy?`<button class="btn p" type="button" onclick="addDish('${d.id}',this)">Add · ${money(d.priceCents)}</button>`:`<button class="btn" type="button" disabled>${far?'Too far to order':s.live?esc(x.t||'Closed now'):s.claimed?'Opening soon':s.preview?'Coming soon':'Example stall: no orders'}</button>`}</div>`;
    px.insertBefore(card,px.firstChild);
  }
  if(R.on('reserveTable')&&(s.kind==='restaurant'||s.place==='restaurants')){
    const host=document.createElement('button'); host.type='button'; host.className='r3-host'; host.setAttribute('onclick',`r3Book('${s.id}')`);
    host.innerHTML=`<span class="r3-hs">${ic('seatc')}</span><span class="grow"><b>Reserve a table</b><small>Host stand · pick party, day and time</small></span>${ic('chevRight')}`;
    const after=qs('.r3-oncounter',px); if(after) after.after(host); else px.insertBefore(host,px.firstChild);
  }
  /* no "3D store / Classic" switch on a store page (hub #1397, Kennedy tg 3567: it confused people; the header icon still flips the whole app). The empty .r3-view stays as the anchor that orders card, "From the kitchen" and the menu list. */
  const sw=document.createElement('div'); sw.className='r3-view'; sw.hidden=true;
  px.insertBefore(sw,px.firstChild);
  const out=pageSheet(v,inside,px,s), sw2=qs('.r3-view',out);
  if(sw2&&!qs('.r3-kt',out)) sw2.insertAdjacentHTML('afterend',ktHtml(s,'page'));
  { const a=out._after; out._after=function(view){ if(a) a.call(this,view); fillKitchen(view); }; }
  return out;
};
/* 3D mode: the scene fills the screen and everything under it becomes the draggable sheet (peek = name, score, main button);
   Regular mode stays the plain page it was. The in-scene rail leaves with the card (r3-sheet.js sets html.r3-card-open). */
function pageSheet(v,inside,px,s){
  if(R.view==='regular'&&!s.unclaimed) return v;
  v.classList.remove('r3-regular');
  const sc=R.score(s), dist=reachShort(s), fw=document.createElement('div'); fw.className='r3-fw';
  while(px.firstChild) fw.appendChild(px.firstChild);
  if(!s.unclaimed){
    fw.insertAdjacentHTML('afterbegin',`<div class="r3-top r3-pghd"><div class="grow"><div class="r3-h">${esc(s.name)}</div><div class="r3-meta">${pill(s)}${dist?`<span class="r3-dist">${esc(dist)}</span>`:''}</div></div>${sc?scoreHtml(sc):''}</div>${farNote(s)}`);
    const sw=qs('.r3-view',fw), anchor=qs('.r3-host',fw)||qs('.r3-oncounter',fw); if(sw&&anchor) anchor.after(sw);
    if(!qs('.r3-peekend',fw)) qs('.r3-pghd',fw).classList.add('r3-peekend');
  }
  px.className='r3-psheet'; px.insertAdjacentHTML('afterbegin',R.grabRow(s.id,false)); px.appendChild(fw);
  R.mountPage(v,{id:s.id});
  return v;
}
window.r3View=function(k){ R.view=k==='regular'?'regular':'3d'; try{ localStorage.setItem('r3_view',R.view); }catch(e){} render(); };
try{ R.view=localStorage.getItem('r3_view')==='regular'?'regular':'3d'; }catch(e){}

/* ---------- MAKE IT MINE (h4): same rules as optBody (radio swaps, checkbox max, required radio stays), r3 layout ---------- */
const _optBody=window.optBody;
window.optBody=function(d){
  const cur=optState.cur, gs=optGroups(d), delta=gs.reduce((n,g)=>n+g.options.filter(o=>cur.includes(o.id)).reduce((m,o)=>m+(Number(o.priceDeltaCents)||0),0),0), need=optNeed(d,cur), s=DB.stall(d.stallId);
  const total=money(d.priceCents+delta).replace(/\.00$/,'');
  const group=g=>{ const radio=g.max===1, chips=radio&&g.options.length<=4&&g.options.every(o=>!Number(o.priceDeltaCents));
    return `<fieldset class="r3-og"><legend>${esc(g.name)}<span>${optRule(g)}</span></legend><div class="${chips?'r3-chipsrow':'r3-cards'}">${g.options.map(o=>{ const on=cur.includes(o.id), out=optOut(o), dl=Number(o.priceDeltaCents)||0;
      return chips?`<button class="r3-opt chip${on?' on':''}" role="radio" aria-checked="${on}" ${out?'disabled':''} data-oid="${esc(o.id)}">${esc(o.name)}${out?' · out':''}</button>`
      :`<button class="r3-opt${on?' on':''}" role="${radio?'radio':'checkbox'}" aria-checked="${on}" ${out?'disabled':''} data-oid="${esc(o.id)}"><span class="grow">${esc(o.name)}${out?' · sold out':''}</span>${dl?`<b>+${money(dl).replace(/\.00$/,'')}</b>`:''}</button>`; }).join('')}</div></fieldset>`; };
  return `<div class="r3-opts" id="optsheet"><div class="r3-ohd">${foodPic(d,'r3-oimg')}<div><div class="r3-eb">Make it mine</div><div class="r3-h">${esc(d.name)}</div><div class="r3-sub">${esc(s?s.name:'')}</div></div></div>
    ${gs.map(group).join('')}
    <div class="r3-obar"><div class="r3-orow"><span>${s&&s.kind==='truck'?'Pickup at the truck':'Pickup'}${d.noticeHours?` · ${esc(noticeLabel(d.noticeHours))}`:s&&s.wait?` · ready in about ${s.wait} min`:''}</span><b>Total ${total}</b></div>
    <button class="btn p" ${need?'disabled':''} onclick="optAdd(this)">${need?esc(need):'Add to cart · '+total}</button></div></div>`;
};

/* ---------- THE BOOKING STEPPER (h7): party -> day + time -> confirm. Clickable, keeps its state, NO availability numbers, ends honestly. ---------- */
function bookDays(){ const out=[], t=new Date(); for(let i=0;i<3;i++){ const d=new Date(t.getFullYear(),t.getMonth(),t.getDate()+i); out.push({k:i,l:i===0?'Tonight':d.toLocaleDateString('en-US',{weekday:'short'})+' '+d.getDate()}); } return out; }
const BOOK_TIMES=['5:30','6:15','7:00','7:45','8:30'];
window.r3Book=function(id,step){
  const s=DB.stall(id); if(!s) return; const b=R.book[id]||(R.book[id]={party:2,day:0,time:'7:00',step:1}); if(step) b.step=step;
  const steps=['Party','Time','Confirm'], stp=`<div class="r3-stp">${steps.map((n,i)=>`<button class="r3-sp${b.step===i+1?' on':''}${b.step>i+1?' done':''}" ${b.step>i+1?`onclick="r3Book('${id}',${i+1})"`:'disabled'}><i>${b.step>i+1?ic('check','xs'):i+1}</i>${n}</button>${i<2?'<u></u>':''}`).join('')}</div>`;
  const days=bookDays(), day=days[b.day]||days[0];
  let body='';
  if(b.step===1) body=`<div class="r3-lbl">How many are eating?</div><div class="r3-party">${[1,2,3,4,5,'6+'].map(n=>`<button class="r3-pc${String(b.party)===String(n)?' on':''}" onclick="R3.book['${id}'].party='${n}';r3Book('${id}')">${n}</button>`).join('')}</div><button class="btn p" onclick="r3Book('${id}',2)">Next · party of ${b.party}</button>`;
  else if(b.step===2) body=`<div class="r3-lbl">Day</div><div class="r3-days">${days.map(d=>`<button class="r3-dc${b.day===d.k?' on':''}" onclick="R3.book['${id}'].day=${d.k};r3Book('${id}')">${esc(d.l)}</button>`).join('')}</div>
    <div class="r3-lbl">Time</div><div class="r3-times">${BOOK_TIMES.map(t=>`<button class="r3-tc${b.time===t?' on':''}" onclick="R3.book['${id}'].time='${t}';r3Book('${id}')">${t}<small>PM</small></button>`).join('')}</div>
    <button class="btn p" onclick="r3Book('${id}',3)">Next · ${esc(day.l)} at ${b.time} PM</button>`;
  else body=`<div class="r3-sum"><b>${esc(s.name)}</b><span>Party of ${b.party} · ${esc(day.l)} · ${b.time} PM</span></div>
    <p class="r3-p mute">Choose your table time now. The restaurant confirms it once booking opens.</p>
    <button class="btn r3-soonbtn" type="button" onclick="r3Soon('reserve',r3Phone('${id}'))">${ic('clock','sm')} Reserve opens soon</button><button class="btn" type="button" onclick="r3Book('${id}',1)">Change my choices</button>`;
  R.detail(`<div class="r3-sh"><div class="r3-top"><div class="grow"><div class="r3-eb">${esc(SEAT[s.place]||'Restaurant')}</div><div class="r3-h">${esc(s.name)}</div></div></div>${stp}<div class="r3-bk">${body}</div>
    <div class="r3-view"><div class="r3-seg s2"><button class="on" onclick="closeSheet()">3D store</button><button onclick="r3View('regular');closeSheet()">Classic</button></div><span class="sm muted">Same table, either way</span></div></div>`,{peek:'.r3-stp',flip:false,initial:'half'}); r3Sheet(false);
};
window.r3Phone=id=>{ const s=DB.stall(id), p=s&&String(s.phone||'').replace(/[^0-9+]/g,''); return p&&p.length>=7?`<a class="btn" href="tel:${p}">${ic('phone','sm')} Call ${esc(s.name)}</a>`:''; };

/* ---------- chrome: route marker ---------- */
function chrome(){
  const route=(location.hash||'#/').slice(1);
  qa('body > .r3-rail').forEach(e=>e.remove());   /* a cached older page may still have one */
  document.body.dataset.r3route=route.split('/')[1]||'home';
}
const _render=window.render;
window.render=function(){ _render(); chrome(); };
addEventListener('hashchange',chrome);
chrome();
loadReviews();
})();
