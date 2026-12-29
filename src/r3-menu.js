/* ============================================================
   MUNCHOR r3 · THE MENU COUNTER (branch r3/c-hood-menu). Loads after r3.js and wraps StallView once more.
   Inside a store the counter used to show one dish. Now the diner walks the WHOLE menu:
     - category chips built from the store's real sections (menuPages: the kitchen's own sections, or the same auto
       sorting the Regular menu book uses for a big menu with none). One section = no chips. Empty section = never shown.
     - swipe the plate (or tap an arrow, or press an arrow key): the real dish photo in the real vessel slides to the
       next dish, across categories, in the kitchen's own order. A dish with no photo gets a plain empty plate that says
       so; it never shows a made-up dish.
     - tap the plate or a row: the dish card opens in the shared bottom sheet (openSheet), with Make it mine / Add.
     - under the counter card, every dish in a list, grouped by category, with the same Add rules as addDish().
       No "On the counter / Full menu" toggle (hub #1397, Kennedy tg 3567): the 3D counter is the top, scroll down for the whole menu.
     - a dish with no photo shows the store's own food photo (3D front, cover photo, first dish photo: api/store.js order), never a spoon or logo.
   Reads nothing new: it only uses the menu rows loadLive() already fetched. Checkout stays off (r3.js). Regular view is untouched.
   ============================================================ */
"use strict";
(function(){
if(!window.R3||!R3.on('r3')||typeof menuPages!=='function') return;
const qs=(s,r=document)=>r.querySelector(s), qa=(s,r=document)=>[...r.querySelectorAll(s)];
const M={};   /* per stall: {menu,idx,mode} - render() rebuilds the screen, this is what survives it */
/* the dish card opens in the shared draggable bottom sheet (r3-sheet.js); without it, the plain sheet */
const detail=(html,o)=>R3.detail?R3.detail(html,o):openSheet(html);
const tall=()=>innerHeight>=760;
const url=u=>/^(https:\/\/|\/(?![\/\\\t\r\n]))/i.test(String(u||''))?u:'';   /* https, or a path on this site; never //host or /\host */
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const priceTxt=c=>c==null?'':money(c).replace(/\.00$/,'');   /* an info line with no price (e.g. BYOB) shows no price, and cannot be added */

/* ---------- what the diner can walk through: one menu page, its sections flattened in the kitchen's order ---------- */
function plan(s){
  const pages=menuPages(s); if(!pages.length) return null;
  const st=M[s.id]||(M[s.id]={menu:null,idx:null,mode:'counter'});
  const photoPage=p=>p.sections.some(x=>x.dishes.some(d=>d.photo));
  let page=pages.find(p=>p.key===st.menu);
  if(!page){ page=pages.find(p=>p.live&&photoPage(p))||pages.find(p=>p.live)||pages[0]; st.menu=page.key; st.idx=null; }
  const secs=page.sections.filter(x=>x.dishes.length), items=[];
  secs.forEach((x,si)=>x.dishes.forEach(d=>items.push({d,si})));
  if(!items.length) return null;
  if(st.idx==null){ const a=items.findIndex(x=>x.d.photo&&!x.d.soldOut), b=items.findIndex(x=>!x.d.soldOut); st.idx=Math.max(0,a>=0?a:b); }   /* open on a real, orderable plate */
  st.idx=clamp(st.idx,0,items.length-1);
  /* two category systems under each other (Hapi: menu tabs "Hibachi Bowls / Plates / Sides" AND auto chips "Starters / Bowls / Mains") read as a contradiction.
     Where the kitchen filed its dishes in several menus and set no sections of its own, the menu tabs ARE the categories: the auto chips and headings stay off. */
  const own=DB.dishes(s.id).some(d=>d.section);
  return {s,pages,page,secs,items,st,cats:secs.length>1&&(own||pages.length<2)};
}
/* the front-page dish (r3-front.js): open this stall's menu counter on that dish. Pure state, nothing written. */
window.R3Menu=Object.assign(window.R3Menu||{},{focus(s,d){ const pages=menuPages(s), page=pages.find(p=>p.sections.some(x=>x.dishes.indexOf(d)>=0)); if(!page) return false;
  const st=M[s.id]||(M[s.id]={menu:null,idx:null,mode:'counter'}); st.menu=page.key; st.idx=null; st.mode='counter'; const P=plan(s); if(!P) return false;
  const i=P.items.findIndex(x=>x.d===d||(d.id!=null&&x.d.id===d.id)); if(i<0) return false; P.st.idx=i; return true; }});
const firstOf=(P,si)=>{ const i=P.items.findIndex(x=>x.si===si&&!x.d.soldOut); return i>=0?i:P.items.findIndex(x=>x.si===si); };
/* the counter walks orderable dishes only: a sold-out plate is never where the counter opens, ends, or where an arrow lands (it stays in Full menu, last). If everything is sold out, all are walked. */
const walkable=(P,i)=>!P.items.some(x=>!x.d.soldOut)||!P.items[i].d.soldOut;
const stepTo=(P,from,dir)=>{ for(let j=from+dir;j>=0&&j<P.items.length;j+=dir) if(walkable(P,j)) return j; return from; };
const livePos=P=>{ let k=0,n=0; P.items.forEach((x,i)=>{ if(walkable(P,i)){ n++; if(i<=P.st.idx) k++; } }); return {k:Math.max(k,1),n}; };
const canBuy=(P,d)=>!!(d.priceCents!=null&&P.s.live&&!isClosed(P.s)&&!Near.tooFar(P.s)&&P.page.live&&!d.soldOut);
const closedWhy=(P,d)=>Near.tooFar(P.s)?'Too far to order from here':d.priceCents==null?'Info only':d.soldOut?'Sold out':!P.s.live?(P.s.claimed?'Opening soon':P.s.preview?'Coming soon':'Example stall: no orders'):isClosed(P.s)?(Status.text(P.s)||'Closed now'):!P.page.live?'Orders open later':'';

/* ---------- pieces ---------- */
/* a dish with no photo shows the EMPTY container it is really sold in (r3-vessel.js), never a plate that says "no photo". Old plate text only if the renders did not load. */
const RV=window.R3Vessel;
/* the store's own food photo for a dish that has none (hub #1397): 3D front, cover photo, first dish photo, same order as api/store.js. Never the logo. */
function storePic(s){
  if(!s||s.picBad) return '';
  const b=typeof CUSTOM_BUILDS!=='undefined'&&CUSTOM_BUILDS[s.liveId], f=b&&b.stall?`/img/3d/fc-slice-${b.stall}.webp`:'';
  const d=DB.dishes(s.id).find(x=>url(x.photo)&&!x.photoBad);
  return url(f)||url(s.cover)||(d?d.photo:'');
}
/* nothing at all to show: a clean tile in the theme colours, no spoon, no logo, no words */
const phHtml=(s,big)=>`<span class="r3m-ph${big?' big':''}" role="img" aria-label="No photo yet"></span>`;
const hasPic=d=>url(d.photo)&&!d.photoBad;
/* K 12-05 tg 12613: a dish with no photo wears the store's LOGO (was: another dish's photo or a blank tile) */
const logoOf=s=>s&&!s.logoBad?url(s.logo):'';
const picOf=(d,s)=>hasPic(d)?d.photo:(logoOf(s)||storePic(s));
/* K 12-07 tg 13159/13179: wherever a dish picture shows in the store, it is the dish IN ITS CONTAINER (r3-vessel.js), never the flat photo; flat only if the render did not load */
const vesPic=(d,s,h)=>RV&&!d.vesselBad?RV.big(d,s,{h}):'';
const picHtml=(d,s,big)=>{ const u=picOf(d,s); return u?`<img${!hasPic(d)&&u===logoOf(s)?' class="r3m-logo"':''} src="${esc(u)}" alt="${hasPic(d)?esc(d.name):''}" draggable="false" decoding="async"${big?'':' loading="lazy"'} data-ph="${big?'big':'sm'}">`:phHtml(s,big); };
const chipsHtml=(P,cls)=>P.cats?`<div class="r3m-cats ${cls}" role="tablist" aria-label="Menu categories">${P.secs.map((x,si)=>`<button type="button" role="tab" class="r3m-chip" data-si="${si}" aria-selected="${P.items[P.st.idx].si===si}">${esc(x.name)}<span>${x.dishes.length}</span></button>`).join('')}</div>`:'';
const labelOf=P=>{ const it=P.items[P.st.idx], {k,n}=livePos(P); return P.cats?`${P.secs[it.si].name}${n>1?` · ${k} of ${n}`:''}`:n>1?`Dish ${k} of ${n}`:''; };

/* the walk-in item label (flag walkinPill): line 1 = name + price, line 2 = status + distance. Pure: same words as the status pill and the street's "2.0 mi". */
const miText=s=>{ try{ if(typeof Near==='undefined'||!Near||!Near.me||!s||!s.live) return ''; const m=Near.reach(s).mi; return m==null||!isFinite(m)?'':m<0.95?'Under 1 mi':Near.fmt(m); }catch(e){ return ''; } };   /* Near is a page-level const (near.js), not a window property */
function pillWords(s,d){
  const mi=miText(s); let st='';
  if(!s.live) st=s.claimed?'Opening soon':s.preview?'Coming soon':'Example';
  else { let t=null; try{ t=Status.of(s); }catch(e){}
    if(t&&t.book) return {name:String(d.name||''),price:d.priceCents==null?'':priceTxt(d.priceCents),line2:'Booking open'};
    if(t&&!t.open&&!t.reopens&&t.paused) return {name:String(d.name||''),price:d.priceCents==null?'':priceTxt(d.priceCents),line2:'Coming soon'};
    if(typeof Near!=='undefined'&&Near.tooFar(s)) st='Too far'; else if(t) st=t.open?'Open':'Closed'; }
  return {name:String(d.name||''),price:d.priceCents==null?'':priceTxt(d.priceCents),line2:[st,d.noticeHours?noticeLabel(d.noticeHours):'',mi].filter(Boolean).join(' · ')};
}
window.R3Menu=Object.assign(window.R3Menu||{},{pillWords});

function stageHtml(P){
  const n=livePos(P).n;
  return `<div class="r3m-stage" tabindex="0" role="group" aria-roledescription="carousel" aria-label="${esc(P.s.name)} menu. Swipe or use the arrows to change dish.">
    <button type="button" class="r3m-vessel" data-act="detail" aria-label="Open dish card"><span class="r3m-photo"></span></button>
    <button type="button" class="r3m-padd" data-act="padd" hidden>${ic('plus')}<i></i><em></em></button>
    ${R3.on('walkinPill')?`<button type="button" class="r3m-lab" data-act="lab" aria-haspopup="dialog"><span class="r3m-l1"><b></b><i></i></span><span class="r3m-l2"></span></button>`:''}<span class="r3m-ptag"><b></b></span>${n>1?`<span class="r3m-pager"><button type="button" class="r3m-arrow" data-dir="-1" aria-label="Previous dish">${ic('chevLeft')}</button><span class="r3m-count"></span><button type="button" class="r3m-arrow" data-dir="1" aria-label="Next dish">${ic('chevRight')}</button></span>`:''}
    <span class="r3m-sr" aria-live="polite"></span></div>`;
}
function cardHtml(P){
  const it=P.items[P.st.idx], d=it.d, ok=canBuy(P,d), why=closedWhy(P,d);
  return `<div class="r3-top"><div class="grow"><div class="r3-eb">${esc(labelOf(P))}</div><div class="r3-cn r3m-name">${esc(d.name)}</div>${d.desc?`<p class="r3-sub r3m-desc">${esc(d.desc)}</p>`:''}${d.noticeHours?`<span class="fh-notice" data-notice="${d.noticeHours}">${esc(noticeLabel(d.noticeHours))}</span>`:''}</div>${d.priceCents==null?'':`<div class="r3-price">${money(d.priceCents)}</div>`}</div>
    <div class="r3-btns">${d.custom&&ok?`<button class="btn" type="button" data-act="opts">Make it mine</button>`:`<button class="btn" type="button" data-act="detail">Details</button>`}
      ${ok?`<button class="btn p" type="button" data-act="add">Add · ${money(d.priceCents)}</button>`:`<button class="btn" type="button" disabled>${esc(why||'Not available')}</button>`}</div>`;
}
function statusPill(s){ if(!s.live) return s.preview&&!s.claimed?`<span class="r3-pill unc">Coming soon</span>`:`<span class="r3-pill">${s.claimed?'Opening soon':'Example'}</span>`; const t=Status.of(s); if(!t) return '';
  const hm=iso=>Status.time(iso,t.tz);
  if(t.book) return `<span class="r3-pill open">Booking open</span>`;
  if(!t.open&&!t.reopens&&t.paused) return `<span class="r3-pill unc">Coming soon</span>`;   /* same words as the classic page (Status.text) */
  return t.open?`<span class="r3-pill open">${t.until?'Open till '+esc(hm(t.until)):'Open'}</span>`:`<span class="r3-pill closed">${t.reopens?'Closed · opens '+esc(hm(t.reopens)):'Closed'}</span>`; }
function listHtml(P){
  const rows=P.items.map((it,i)=>{ const d=it.d, ok=canBuy(P,d), q=Tray.qtyOf(d.id);
    const head=P.cats&&(i===0||P.items[i-1].si!==it.si)?`<h3 class="r3m-sh" data-si="${it.si}">${esc(P.secs[it.si].name)}<span>${P.secs[it.si].dishes.length}</span></h3>`:'';
    return head+`<div class="r3m-row${i===P.st.idx?' cur':''}${d.soldOut?' gone':''}" data-i="${i}" role="button" tabindex="0" aria-label="${esc(d.name)}${d.priceCents==null?'':', '+priceTxt(d.priceCents)}. Open card"><span class="r3m-thumb${vesPic(d,P.s,54)?' v':''}">${vesPic(d,P.s,54)||picHtml(d,P.s,false)}</span>
      <span class="r3m-rt"><b>${esc(d.name)}</b>${d.desc?`<small>${esc(d.desc)}</small>`:''}${d.priceCents==null?'':`<em>${priceTxt(d.priceCents)}${d.custom?' · options':''}${d.noticeHours?' · '+esc(noticeLabel(d.noticeHours)):''}</em>`}</span>
      ${ok?`<button type="button" class="r3m-add" data-act="add" aria-label="${d.custom?'Choose options for':'Add'} ${esc(d.name)}">${q?`<i>${q}</i>`:ic('plus')}</button>`:(d.soldOut?`<span class="r3m-no">Sold out</span>`:'')}</div>`; }).join('');
  const why=Near.tooFar(P.s)?'Too far to order from here. You can look at the whole menu.':!P.s.live?(P.s.claimed?'Ordering opens when this restaurant goes live.':P.s.preview?'Coming soon: you can look at the menu. Ordering opens when the owner claims this page.':'Example stall: you can look, not order.'):isClosed(P.s)?`${Status.text(P.s)||'Closed now'}. You can look; ordering opens when they do.`:!P.page.live?`${P.page.note||'Later'}. You can look now; ordering opens then.`:'';
  return `${chipsHtml(P,'sticky')}${why?`<p class="r3m-note">${ic('clock','sm')}<span>${esc(why)}</span></p>`:''}<div class="r3m-list">${rows}</div>`;
}
function sheetHtml(P,i){
  const it=P.items[i], d=it.d, ok=canBuy(P,d), why=closedWhy(P,d), n=P.items.length;
  return `<div class="r3-sh r3m-dsh" data-i="${i}"><div class="r3m-dpic${d.photo?'':' none'}${vesPic(d,P.s,128)?' v':''}">${vesPic(d,P.s,128)||picHtml(d,P.s,true)}${d.video?`<video class="r3m-clip" src="${esc(d.video)}"${d.photo?` poster="${esc(d.photo)}"`:''} muted loop playsinline autoplay aria-label="${esc(d.name)}"></video>`:''}</div>
    <div class="r3-eb">${esc(P.cats?P.secs[it.si].name+' · ':'')}${esc(P.s.name)}</div>
    <div class="r3-top"><div class="grow"><div class="r3-h">${esc(d.name)}</div></div>${d.priceCents==null?'':`<div class="r3-price">${money(d.priceCents)}</div>`}</div>
    ${d.desc?`<p class="r3-p">${esc(d.desc)}</p>`:'<p class="r3-p mute">The kitchen has not added a description yet.</p>'}
    <div class="r3-meta">${statusPill(P.s)}${d.noticeHours?`<span class="r3-dist fh-notice-txt">${esc(noticeLabel(d.noticeHours))}</span>`:P.s.wait&&P.s.live?`<span class="r3-dist">Ready in about ${P.s.wait} min</span>`:''}</div>
    <div class="r3-btns r3-peekend">${d.custom&&ok?`<button class="btn" type="button" data-act="opts">Make it mine</button>`:''}${ok?`<button class="btn p" type="button" data-act="add">Add · ${money(d.priceCents)}</button>`:`<button class="btn" type="button" disabled>${esc(why||'Not available')}</button>`}</div>
    ${n>1?`<div class="r3m-pn"><button type="button" data-step="-1" ${i<1?'disabled':''}>${ic('chevLeft','sm')} Previous dish</button><span>${i+1} of ${n}</span><button type="button" data-step="1" ${i>=n-1?'disabled':''}>Next dish ${ic('chevRight','sm')}</button></div>`:''}</div>`;
}

/* ---------- mount: replaces r3.js's one-dish counter inside a freshly built StallView ---------- */
function mount(v,s){
  const P=plan(s); if(!P) return;
  const inside=qs('.inside',v), px=qs('.r3-fw',v)||qs('.px.rise',v); if(!inside||!px) return;   /* r3-sheet.js moves the page into .r3-fw; the plain page is .px.rise */
  v.classList.add('r3m-on');
  qa('.r3-dishwrap',inside).forEach(e=>e.remove());
  const old=qs('.r3-oncounter',px), sign=qs('.inside-sign',inside), stage=document.createElement('div');
  stage.className='r3m-stagewrap'; stage.innerHTML=stageHtml(P); inside.appendChild(stage);
  if(sign&&P.cats){ sign.insertAdjacentHTML('beforeend',chipsHtml(P,'scene')); }
  const root=document.createElement('section'); root.className='r3m'; root.setAttribute('aria-label','Menu');
  root.innerHTML=`${P.pages.length>1?`<div class="r3m-menus" role="tablist" aria-label="Menus">${P.pages.map(p=>`<button type="button" role="tab" class="${p.key===P.page.key?'on':''}" data-menu="${esc(p.key)}" aria-selected="${p.key===P.page.key}">${esc(p.label)}${p.live?'':' <small>· later</small>'}</button>`).join('')}</div>`:''}
    <div class="r3m-body"></div>`;
  if(old) old.replaceWith(root); else { const sw=qs('.r3-view',px); if(sw) sw.before(root); else px.insertBefore(root,px.firstChild); }
  /* the whole menu, right under the counter card (and the host stand), before "From the kitchen" and the story */
  const full=document.createElement('section'); full.className='r3m-full'; full.setAttribute('aria-label','Full menu');
  if(P.items.length>1) (qs('.r3-host',px)||root).after(full);
  /* the full menu lives here in 3D view; Regular view keeps the menu book */
  const sg=qa('.sign',px).find(x=>x.textContent.trim()==='On the menu'); if(sg){ sg.classList.add('r3m-hide'); if(sg.nextElementSibling&&sg.nextElementSibling.classList.contains('gap8')) sg.nextElementSibling.classList.add('r3m-hide'); }
  wire(v,s,P,{inside,stage,root,sign,full});
}

function wire(v,s,P,h){
  const st=P.st, body=qs('.r3m-body',h.root), list=h.full, vessel=qs('.r3m-vessel',h.stage), photo=qs('.r3m-photo',h.stage), ptag=qs('.r3m-ptag b',h.stage), count=qs('.r3m-count',h.stage), live=qs('.r3m-sr',h.stage), lab=qs('.r3m-lab',h.stage);
  const it=()=>P.items[st.idx], dishAt=i=>P.items[i].d;
  let busy=0;

  /* paint = make the scene, chips and card say what st.idx says */
  function paint(){
    const x=it(), d=x.d;
    /* the real container for this dish (pan, box, board...) with the photo seated in it; the old round plate only if the renders are missing */
    const sp=hasPic(d)?'':storePic(s), vd=sp?Object.assign(Object.create(d),{photo:sp,photoBad:false}):d;   /* no dish photo: the store's own food photo sits in the vessel */
    const vh=RV?RV.big(vd,s):''; vessel.classList.toggle('v',!!vh); photo.innerHTML=vh||picHtml(d,s,true);
    if(RV&&RV.ready) [st.idx-1,st.idx+1].forEach(j=>{ if(j>=0&&j<P.items.length) RV.preload(RV.art?RV.art(dishAt(j),s):RV.kind(dishAt(j),s)); });
    const nm=String(d.name||''); ptag.textContent=(nm.length>22?nm.slice(0,21)+'…':nm)+(d.priceCents==null?'':' · '+priceTxt(d.priceCents));
    if(lab){ const w=pillWords(s,d), pr=qs('i',lab);
      qs('.r3m-l1 b',lab).textContent=w.name; pr.textContent=w.price; pr.hidden=!w.price; qs('.r3m-l2',lab).textContent=w.line2; qs('.r3m-l2',lab).hidden=!w.line2;
      lab.setAttribute('aria-label',`${w.name}${w.price?', '+w.price:''}${w.line2?'. '+w.line2:''}. Open dish card`);
      if(prefersMotion&&lab.dataset.on) lab.animate([{opacity:0,transform:'translate(-50%,3px)'},{opacity:1,transform:'translate(-50%,0)'}],{duration:180,easing:'cubic-bezier(.2,.8,.2,1)'}); lab.dataset.on='1'; }
    { const pa=qs('.r3m-padd',h.stage), ok=canBuy(P,d), q=Tray.qtyOf(d.id);   /* Add straight from the counter (Kennedy 11-30 12:37): same rules as the card's Add, so too far / closed / sold out = no button */
      const far=!ok&&Near.tooFar(s);   /* out of range: the button stays, disabled, with the card's own words */
      pa.hidden=!ok&&!far; pa.disabled=!ok; pa.classList.toggle('off',far); qs('em',pa).textContent=far?'Too far to order':'';
      pa.classList.toggle('has',ok&&!!q); qs('i',pa).textContent=ok&&q?String(q):'';
      pa.setAttribute('aria-label',far?`${nm}: too far to order from here`:`${d.custom?'Choose options for':'Add'} ${nm}${d.priceCents==null?'':', '+priceTxt(d.priceCents)}${q?`. ${q} in your cart`:''}`); }
    if(count){ const lp=livePos(P); count.textContent=v.classList.contains('r3-win')?`Dish ${lp.k}/${lp.n}`:`${lp.k} / ${lp.n}`; }
    qa('.r3m-arrow',h.stage).forEach(b=>{ b.disabled=stepTo(P,st.idx,+b.dataset.dir)===st.idx; });
    qa('.r3m-chip',v).forEach(c=>{ const on=+c.dataset.si===x.si; c.classList.toggle('on',on); c.setAttribute('aria-selected',on); if(on&&c.closest('.r3m-cats.scene')){ const bar=c.parentNode; bar.scrollTo({left:c.offsetLeft-bar.clientWidth/2+c.offsetWidth/2,behavior:'auto'}); } });
    qa('.r3m-row',list).forEach(r=>r.classList.toggle('cur',+r.dataset.i===st.idx));
    { const c=qs('.r3m-card',body); if(c){ c.innerHTML=cardHtml(P); } }
    live.textContent=`${P.cats?P.secs[x.si].name+', ':''}dish ${livePos(P).k} of ${livePos(P).n}: ${nm}${d.priceCents==null?'':', '+priceTxt(d.priceCents)}`;
    [st.idx-1,st.idx+1].forEach(j=>{ if(j>=0&&j<P.items.length&&url(dishAt(j).photo)){ const im=new Image(); im.src=dishAt(j).photo; } });   /* next plate is warm before the swipe lands */
    shelfSync();
  }
  const tallP=()=>tall()||(v.classList.contains('r3-win')&&innerHeight>=600);   /* the "at the window" page rests tall enough on a short phone too (360x740) that Add / Make it mine are on screen */
  /* the counter card (the sheet rests down to its buttons), then the whole menu under it: scroll down for every dish */
  function body_(){
    body.innerHTML=`<div class="r3m-card r3-oncounter r3-peekend">${cardHtml(P)}</div>`;
    if(P.items.length>1) list.innerHTML=`<h2 class="r3m-all">Full menu <span>${P.items.length}</span></h2>${listHtml(P)}`;
  }
  /* go: move the plate to dish i. dir = +1 from the right, -1 from the left. A short slide out, swap, slide in. */
  function go(i,dir,fromDrag){
    i=clamp(i,0,P.items.length-1); if(i===st.idx){ if(fromDrag) snapBack(); return; }
    dir=dir||(i>st.idx?1:-1); st.idx=i; const tk=++busy;
    vessel.getAnimations().forEach(a=>a.cancel());
    if(!prefersMotion){ vessel.style.transform=''; vessel.style.opacity=''; paint(); return; }
    const from=vessel.style.transform||'translateX(0)', op=vessel.style.opacity||1;
    vessel.style.transform=''; vessel.style.opacity='';
    vessel.animate([{transform:from,opacity:op},{transform:`translateX(${-dir*46}px) scale(.94)`,opacity:0}],{duration:fromDrag?90:120,easing:'ease-in'}).onfinish=()=>{
      if(tk!==busy) return; paint();
      vessel.animate([{transform:`translateX(${dir*46}px) scale(.94)`,opacity:0},{transform:'none',opacity:1}],{duration:240,easing:'cubic-bezier(.2,.8,.2,1)'}); };
  }
  function snapBack(){ if(!prefersMotion){ vessel.style.transform=''; vessel.style.opacity=''; return; }
    const from=vessel.style.transform||'none', op=vessel.style.opacity||1; vessel.style.transform=''; vessel.style.opacity='';
    vessel.animate([{transform:from,opacity:op},{transform:'none',opacity:1}],{duration:220,easing:'cubic-bezier(.2,.8,.2,1)'}); }

  /* swipe: the plate follows the finger, lets go past 44px (or a quick flick) and slides to the next dish; the ends push back */
  let x0=null,y0=0,t0=0,dx=0,drag=false,pid=null;
  const stageEl=h.stage.firstElementChild;
  stageEl.addEventListener('pointerdown',e=>{ if(e.button>0||e.target.closest('.r3m-arrow,.r3m-padd')) return; x0=e.clientX; y0=e.clientY; t0=e.timeStamp; dx=0; drag=false; pid=e.pointerId; });
  stageEl.addEventListener('pointermove',e=>{ if(x0==null||e.pointerId!==pid) return; const mx=e.clientX-x0, my=e.clientY-y0;
    if(!drag){ if(Math.abs(mx)>8&&Math.abs(mx)>Math.abs(my)*1.2){ drag=true; vessel.getAnimations().forEach(a=>a.cancel()); try{ stageEl.setPointerCapture(pid); }catch(_){} } else return; }
    dx=mx; const atEnd=stepTo(P,st.idx,dx>0?-1:1)===st.idx, k=atEnd?.25:.85;
    vessel.style.transform=`translateX(${(dx*k).toFixed(1)}px) rotate(${(dx*k/14).toFixed(1)}deg)`; vessel.style.opacity=String(clamp(1-Math.abs(dx)/320,.55,1)); });
  const end=e=>{ if(x0==null||e.pointerId!==pid) return; const was=drag, vx=Math.abs(dx)/Math.max(1,e.timeStamp-t0); x0=null; drag=false;
    if(!was) return;
    stageEl.__swiped=true; setTimeout(()=>{ stageEl.__swiped=false; },0);   /* a swipe is not a tap on the plate */
    if(e.type==='pointercancel'){ snapBack(); return; }
    if(Math.abs(dx)>44||(vx>.45&&Math.abs(dx)>18)) go(stepTo(P,st.idx,dx<0?1:-1),dx<0?1:-1,true); else snapBack(); };
  stageEl.addEventListener('pointerup',end); stageEl.addEventListener('pointercancel',end);
  stageEl.addEventListener('keydown',e=>{ if(e.key==='ArrowRight'){ e.preventDefault(); go(stepTo(P,st.idx,1),1); } else if(e.key==='ArrowLeft'){ e.preventDefault(); go(stepTo(P,st.idx,-1),-1); } else if((e.key==='Enter'||e.key===' ')&&e.target===stageEl){ e.preventDefault(); openDish(st.idx); } });
  h.stage.addEventListener('click',e=>{
    const pa=e.target.closest('.r3m-padd'); if(pa){ const d=it().d; if(canBuy(P,d)){ if(d.custom) optionSheet(d.id); else { addDish(d.id,pa); paint(); } } return; }
    const a=e.target.closest('.r3m-arrow'); if(a){ go(stepTo(P,st.idx,+a.dataset.dir),+a.dataset.dir); return; }
    if(e.target.closest('.r3m-vessel,.r3m-lab')&&!stageEl.__swiped) openDish(st.idx); });

  /* chips: the plate jumps to that category's first dish; a chip in the list also scrolls the list there */
  const chip=c=>{ const si=+c.dataset.si, i=firstOf(P,si);
    if(c.closest('.r3m-list,.r3m-cats.sticky')){ const hd=qs(`.r3m-sh[data-si="${si}"]`,list); if(hd) hd.scrollIntoView({block:'start',behavior:prefersMotion?'smooth':'auto'}); }
    go(i,i>st.idx?1:-1); };
  const sceneCats=qs('.r3m-cats.scene',h.inside); if(sceneCats) sceneCats.addEventListener('click',e=>{ const c=e.target.closest('.r3m-chip'); if(c) chip(c); });
  const onClick=e=>{
    const c=e.target.closest('.r3m-chip'); if(c){ chip(c); return; }
    const m=e.target.closest('[data-menu]'); if(m){ st.menu=m.dataset.menu; st.idx=null; st.top=0; remount(); return; }
    const ad=e.target.closest('[data-act="add"]');
    if(ad){ e.stopPropagation(); const row=ad.closest('.r3m-row'); if(row){ st.idx=+row.dataset.i; paint(); } if(canBuy(P,it().d)) addDish(it().d.id,ad); return; }
    const op=e.target.closest('[data-act="opts"]'); if(op){ if(canBuy(P,it().d)) optionSheet(it().d.id); return; }
    const dt=e.target.closest('[data-act="detail"]'); if(dt){ openDish(st.idx); return; }
    const row=e.target.closest('.r3m-row'); if(row){ st.idx=+row.dataset.i; paint(); openDish(st.idx); } };
  h.root.addEventListener('click',onClick); list.addEventListener('click',onClick);
  list.addEventListener('keydown',e=>{ const row=e.target.closest&&e.target.closest('.r3m-row'); if(row&&e.target===row&&(e.key==='Enter'||e.key===' ')){ e.preventDefault(); st.idx=+row.dataset.i; paint(); openDish(st.idx); } });
  /* a photo that fails to load becomes the honest empty plate, never a broken image */
  const broken=e=>{ const im=e.target;
    if(im&&im.tagName==='IMG'&&im.classList.contains('r3v-base')&&im.closest('.r3m-photo')){ it().d.vesselBad=true; paint(); return; }   /* a render that did not load: back to the plain plate, never a hole */
    if(!(im&&im.tagName==='IMG'&&im.dataset.ph)) return;
    const own=im.closest('[data-i]'), onStage=!!im.closest('.r3m-photo'), d=own?dishAt(+own.dataset.i):(onStage?it().d:null), src=im.getAttribute('src');
    if(d&&hasPic(d)&&src===d.photo) d.photoBad=true; else if(src===logoOf(s)) s.logoBad=true; else if(src===storePic(s)) s.picBad=true; else if(d) d.photoBad=true;
    if(onStage){ paint(); return; }   /* the counter redraws the empty container */
    const big=im.dataset.ph==='big'; im.replaceWith(Object.assign(document.createElement('span'),{innerHTML:d?picHtml(d,s,big):phHtml(s,big)}).firstChild); };
  h.stage.addEventListener('error',broken,true); h.root.addEventListener('error',broken,true); list.addEventListener('error',broken,true);

  /* the dish card, inside the shared bottom sheet */
  function openDish(i){
    st.idx=i; paint();
    detail(sheetHtml(P,i),{flip:false,initial:tall()?'half':'full'});
    /* a long description can push the Previous/Next row below the fold at half height: open the card the rest of the way */
    setTimeout(()=>{ const pn=qs('#sheet .r3m-dsh .r3m-pn'), g=qs('#sheet .r3-grab'); if(pn&&g&&!qs('#sheet.is-full')&&pn.getBoundingClientRect().bottom>innerHeight-6) g.click(); },520);
    const sh=qs('#sheet .r3m-dsh'); if(!sh) return;
    const bd=qs('.r3m-dpic',sh); if(bd) bd.addEventListener('error',broken,true);
    sh.addEventListener('click',e=>{
      const stp=e.target.closest('[data-step]'); if(stp){ const j=clamp(i+(+stp.dataset.step),0,P.items.length-1); if(j!==i) openDish(j); return; }
      if(e.target.closest('[data-act="opts"]')){ if(canBuy(P,dishAt(i))) optionSheet(dishAt(i).id); return; }
      if(e.target.closest('[data-act="add"]')){ const b=e.target.closest('[data-act="add"]'), d=dishAt(i); if(canBuy(P,d)){ addDish(d.id,b); if(!d.custom) closeSheet(); } } });
  }
  function remount(){ qa('.r3m-stagewrap,.r3m-cats.scene,.r3s-shelf',h.inside).forEach(e=>e.remove()); h.root.remove(); h.full.remove(); qa('.r3m-hide',v).forEach(e=>e.classList.remove('r3m-hide')); mount(v,s);
    const S=v._r3sheet; if(S&&S.refit) S.refit(false); }

  /* ---------- the counter shelf (Kennedy tg 11794, hub #1404): up to two more of the kitchen's OWN dishes stand on the marble beside the plate, each its real photo in the vessel it is sold in, each a button.
     Tap = Add (the options sheet when the dish has options, same addDish as everywhere); a closed / too-far kitchen opens the dish card instead, with its reason. Photo dishes only: a dish with no photo is never drawn, and a kitchen with none keeps today's room.
     Pure display on the dishes loadLive() already fetched: nothing is written, no new request, no generated image. Flag counterShelf (r3-flags.js) turns it off. Windows, premium and preview stores keep their own rooms. ---------- */
  const CAL=SHELF_CAL[roomKey(s)]||0, onShelf=R3.on('counterShelf')&&!!CAL&&!s.counterArt&&!s.preview&&!v.classList.contains('r3-win')&&!!h.inside.querySelector(':scope > img');
  let shelf=null, shelfSig='';
  const shelfPick=()=>{ const cur=st.idx, c=[]; P.items.forEach((x,i)=>{ if(i!==cur&&hasPic(x.d)&&!x.d.soldOut&&x.d.priceCents!=null) c.push(i); });
    c.sort((a,b)=>Math.abs(a-cur)-Math.abs(b-cur)||b-a); return c.slice(0,2).sort((a,b)=>a-b); };   /* the two nearest photo dishes to the plate; the later one stands on the right */
  /* the container: the vessel the dish is really sold in (r3-vessel.js); a plain "plate" guess becomes a lunch box for a baker and a lidded to-go box for a caterer */
  function shelfVessel(d){
    if(!RV) return '';
    let vd=d; const p=RV.pick(d,s);
    if(p&&p.kind==='plate'&&!p.asis){ const k=roomKey(s)==='sweets'?'kraft_box':(s.service||/\bcater/i.test(String(s.name||'')+' '+String(s.cuisine||'')))?'clamshell':''; if(k&&RV.ready(k)){ vd=Object.create(d); vd.__v={kind:k,art:k,asis:null,float:false,ready:true}; } }
    return RV.big(vd,s,{h:80});
  }
  function shelfPlace(){
    if(!shelf||!shelf.isConnected) return;
    const img=h.inside.querySelector(':scope > img'), bw=h.inside.clientWidth, bh=h.inside.clientHeight; if(!img||!bw||!bh) return;
    const op=(getComputedStyle(img).objectPosition||'50% 50%').split(' '), py=(parseFloat(op[1])||50)/100, k=Math.max(bw/900,bh/600), dh=600*k;   /* the art is 900x600, object-fit cover: the same maths the browser does */
    let y=(bh-dh)*py+CAL*dh; const hh=clamp(Math.round(bh*.105),64,90);
    { const lab=qs('.r3m-lab',h.stage); if(lab&&lab.offsetParent){ y=Math.min(y,lab.getBoundingClientRect().top-h.inside.getBoundingClientRect().top-8); } }   /* the item label above the plate is never covered: on a short phone the items stand a little further back */
    shelf.hidden=bh<560||y<bh*.52;   /* a landscape phone or a very short window has no room for a shelf: the room stays as it was */
    shelf.style.setProperty('--r3s-y',y.toFixed(1)+'px'); shelf.style.setProperty('--r3s-h',hh+'px');
    qa('.r3v',shelf).forEach(e=>e.style.setProperty('--h',hh+'px'));
  }
  function shelfSync(){
    if(!onShelf||!h.inside.isConnected) return;
    const idx=shelfPick(), sig=idx.map(i=>{ const d=dishAt(i); return i+':'+(canBuy(P,d)?1:0)+':'+Tray.qtyOf(d.id); }).join('|');
    if(!shelf){ shelf=document.createElement('div'); shelf.className='r3s-shelf'; shelf.setAttribute('role','group'); shelf.setAttribute('aria-label','More from the counter');
      h.inside.appendChild(shelf);
      shelf.addEventListener('click',e=>{ const b=e.target.closest('.r3s-it'); if(!b) return; const i=+b.dataset.i, d=dishAt(i); if(!d) return;
        if(!canBuy(P,d)){ openDish(i); return; }
        const T=R3Menu._tap||(R3Menu._tap={}), now=Date.now(); if(T.id===d.id&&now-T.t<700) return; T.id=d.id; T.t=now;   /* a fast double tap is one add, not two */
        R3Menu._pop=d.id; R3Menu._focus=e.detail===0?{id:d.id,t:Date.now()}:null; addDish(d.id,b); });
      shelf.addEventListener('error',e=>{ const im=e.target; if(im&&im.tagName==='IMG'&&im.dataset.ph){ const own=im.closest('[data-i]'), d=own&&dishAt(+own.dataset.i); if(d) d.photoBad=true; shelfSig=''; shelfSync(); } },true);   /* a photo that does not load takes its item off the counter */
      if(window.ResizeObserver){ const ro=new ResizeObserver(()=>{ if(!h.inside.isConnected){ ro.disconnect(); return; } shelfPlace(); }); ro.observe(h.inside); }
      v.addEventListener('transitionend',e=>{ if(shelf.isConnected&&!(e.target.closest&&e.target.closest('.r3s-shelf'))) shelfPlace(); },true);   /* the card was dragged: the label moved, the shelf follows */
    }
    if(sig!==shelfSig){ shelfSig=sig;
      const xs=idx.length===1?[81]:[19,81];
      shelf.innerHTML=idx.map((i,n)=>{ const d=dishAt(i), ok=canBuy(P,d), q=Tray.qtyOf(d.id), nm=String(d.name||''), pr=priceTxt(d.priceCents), vh=shelfVessel(d);
        const lab=ok?(d.custom?`Choose options for ${nm}, ${pr}`:`Add ${nm} to cart, ${pr}`)+(q?`. ${q} in your cart`:''):`${nm}, ${pr}. ${closedWhy(P,d)||'Not available'}. Open dish card`;
        return `<button type="button" class="r3s-it${ok?'':' off'}${R3Menu._pop===d.id?' pop':''}" data-i="${i}" style="--r3s-x:${xs[n]}%" aria-label="${esc(lab)}"><span class="r3s-v">${vh||`<span class="r3s-rd"><img src="${esc(d.photo)}" alt="" draggable="false" decoding="async" data-ph="big"></span>`}</span><span class="r3s-tag"><b>${esc(pr)}</b>${ok?`<i aria-hidden="true">${q?q:ic('plus','xs')}</i>`:''}</span></button>`; }).join('');
      R3Menu._pop=null; }
    { const f=R3Menu._focus; if(f&&Date.now()-f.t<3000){ const b=qa('.r3s-it',shelf).find(x=>{ const d=dishAt(+x.dataset.i); return d&&d.id===f.id; }); if(b&&!shelf.contains(document.activeElement)) b.focus({preventScroll:true}); } }   /* the page redraws after an Add: a keyboard user keeps their place */
    shelfPlace();
  }

  body_(); paint();
  if(onShelf){ const a0=v._after; v._after=function(view){ if(a0) a0(view); shelfSync(); }; }   /* the view is built detached: the shelf is drawn once it is on the page */
  /* teach the swipe once per visit: a small nudge of the plate */
  if(prefersMotion&&P.items.length>1){ try{ if(!sessionStorage.getItem('r3m_nudge')){ sessionStorage.setItem('r3m_nudge','1'); setTimeout(()=>{ if(vessel.isConnected) vessel.animate([{transform:'none'},{transform:'translateX(-26px) rotate(-2deg)'},{transform:'none'}],{duration:900,easing:'cubic-bezier(.4,0,.2,1)'}); },900); } }catch(e){} }
}

/* where the marble top sits in the 900x600 room art (fraction of its height): the line a counter item's base stands on. Rooms not listed (windows, premium rooms) get no shelf. */
const SHELF_CAL={cart:.668,cart_b:.668,counter:.668,counter_b:.678,grill:.678,sweets:.676};
/* Steam & Spirit (K tg 11794, hub #1404): the espresso cup and the spirit bottle painted into the bar room (fc-counter-bar_cart_b.webp) are real buttons. Cup -> the espresso package, bottle -> the cocktail / spirit package, else the kitchen's first package; they open the same booking summary as the "Book" button (bookOpen), nothing is bought here.
   Boxes are in art coordinates (fraction of the 900x600 picture), mapped to the screen with the same object-fit cover maths, so they stay on the props at every phone size. */
const SVC_HOT=[{id:'cup',fx:.424,fy:.662,fw:.072,fh:.075,re:[/espresso|coffee|latte|caf[eé]/i]},{id:'bottle',fx:.6145,fy:.584,fw:.035,fh:.168,re:[/cocktail|liquor|mixolog|bartend|whisk|wine/i,/spirit/i]}];
function svcMount(v,s){
  if(!R3.on('counterShelf')||v.classList.contains('r3m-on')||v.classList.contains('r3-win')||!s.live||!s.service||typeof counterSrc!=='function'||!/bar_cart_b/.test(counterSrc(s))||typeof bookOpen!=='function') return;
  const inside=qs('.inside',v), img=inside&&inside.querySelector(':scope > img'), pk=(s.packages||[]).filter(k=>k&&k.productId&&!k.soldOut); if(!img||!pk.length) return;
  const pick=hot=>{ for(const re of hot.re){ const k=pk.find(x=>re.test(x.name||'')); if(k) return k; } return null; };
  const cupK=pick(SVC_HOT[0]), botK=pick(SVC_HOT[1]), first=pk[0];   /* no match = the kitchen's first package, still its own booking; the bottle prefers a different package than the cup */
  const forHot={cup:cupK||first,bottle:botK||pk.find(x=>x!==(cupK||first))||first};
  const layer=document.createElement('div'); layer.className='r3s-shelf r3s-svc'; layer.setAttribute('role','group'); layer.setAttribute('aria-label','Book from the counter');
  layer.innerHTML=SVC_HOT.map(hot=>{ const k=forHot[hot.id], dep=k.depositCents?`, ${usd(k.depositCents)} deposit`:'', nm=String(k.name||'').replace(/^the\s+/i,'');
    return `<button type="button" class="r3s-hot" data-hot="${hot.id}" data-pid="${esc(k.productId)}" aria-haspopup="dialog" aria-label="${esc(`Book ${k.name}, ${usd(k.priceCents)}${dep}. Opens a summary first.`)}"><span class="r3s-hotag"><b>${esc(nm)}</b><i>${esc(usd(k.priceCents))}</i></span></button>`; }).join('');
  inside.appendChild(layer);
  layer.addEventListener('click',e=>{ const b=e.target.closest('.r3s-hot'); if(!b) return; const T=R3Menu._tap||(R3Menu._tap={}), now=Date.now(); if(T.id===b.dataset.pid&&now-T.t<700) return; T.id=b.dataset.pid; T.t=now; bookOpen(s.id,b.dataset.pid,b); });
  const place=()=>{ if(!layer.isConnected) return; const bw=inside.clientWidth, bh=inside.clientHeight; if(!bw||!bh) return;
    const op=(getComputedStyle(img).objectPosition||'50% 50%').split(' '), px=(parseFloat(op[0])||50)/100, py=(parseFloat(op[1])||50)/100, k=Math.max(bw/900,bh/600), dw=900*k, dh=600*k, ox=(bw-dw)*px, oy=(bh-dh)*py;
    qa('.r3s-hot',layer).forEach(b=>{ const hot=SVC_HOT.find(x=>x.id===b.dataset.hot), cx=ox+hot.fx*dw, cy=oy+hot.fy*dh, w=Math.max(56,hot.fw*dw+14), hh=Math.max(56,hot.fh*dh+10);
      b.hidden=cx<8||cx>bw-8;   /* a prop panned out of view has no button */
      Object.assign(b.style,{left:cx.toFixed(1)+'px',top:cy.toFixed(1)+'px',width:w.toFixed(0)+'px',height:hh.toFixed(0)+'px'});
      const t=qs('.r3s-hotag',b); if(t&&!b.hidden){ t.style.setProperty('--dx','0px'); const r=t.getBoundingClientRect(), ir=inside.getBoundingClientRect(); const dx=r.left<ir.left+8?ir.left+8-r.left:r.right>ir.right-8?ir.right-8-r.right:0; t.style.setProperty('--dx',dx.toFixed(0)+'px'); } }); };
  place(); if(window.ResizeObserver){ const ro=new ResizeObserver(()=>{ if(!layer.isConnected){ ro.disconnect(); return; } place(); }); ro.observe(inside); }
}

/* the Regular book's name sorter files "Gift Wrap + Note" under Burgers & sandwiches ("wrap"): extras go with the sides, in both views */
if(typeof autoSection==='function'){ const _auto=window.autoSection; window.autoSection=function(d){ return /\b(gift|handwritten|note card|packag\w*|utensils?)\b/i.test(d.name||'')?'Rice & sides':_auto(d); }; }
const _SV=window.StallView;
window.StallView=function(id){
  const v=_SV(id), s=DB.stall(id);
  if(!s||!v||!v.classList||!v.classList.contains('r3-in')||v.classList.contains('r3-regular')||v.classList.contains('r3-uncv')) return v;
  try{ mount(v,s); svcMount(v,s); }catch(e){ console.warn('r3-menu',e); return v; }
  /* Add calls render(), which rebuilds the sheet: keep the menu list where the diner was scrolled to */
  const fw=qs('.r3-fw',v), st=M[id];
  if(fw&&st){ fw.addEventListener('scroll',()=>{ st.top=fw.scrollTop; },{passive:true});
    const a=v._after; v._after=function(view){ if(a) a(view); if(st.top) fw.scrollTop=st.top; }; }
  return v;
};
})();
