/* ============================================================
   MUNCHOR r3 · THE NEIGHBORHOOD: DETAIL SHEETS (preview layer, branch r3/c-hood)
   One draggable bottom sheet for every detail card (stall sheet, unclaimed sheet, booking, the stall page's counter card).
   It rests low (peek: name, score, main button) so the live scene stays visible above; drag up to half or full, down to shrink.
   Pointer events (touch + mouse), 3 snap points, velocity flick, axis lock after 10px so a sideways swipe flips to the next or
   previous stall without fighting the vertical drag. Reduced motion: no animation. The right-hand rail fades out while any card is open.
   Loads after r3.js. r3.js owns the markup; this file owns the behaviour. Nothing here touches the backend.
   ============================================================ */
"use strict";
(function(){
if(!window.R3||!R3.on('r3')) return;
const R=window.R3, root=document.documentElement, qs=(s,r=document)=>r.querySelector(s);
const reduce=()=>{ try{ return matchMedia('(prefers-reduced-motion: reduce)').matches; }catch(e){ return false; } };
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
let safeTop=0, safeBot=0;
function readSafe(){ const p=document.createElement('div'); p.style.cssText='position:fixed;top:0;left:0;visibility:hidden;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)'; document.body.appendChild(p); const cs=getComputedStyle(p); safeTop=parseFloat(cs.paddingTop)||0; safeBot=parseFloat(cs.paddingBottom)||0; p.remove(); }
readSafe();

/* every mounted sheet; root classes follow it: r3-card-open (rail fades out) and r3-sheet-full (the page behind stops scrolling) */
const live=new Set();
function sync(){
  live.forEach(s=>{ if(!s.el.isConnected||s.dead) live.delete(s); });
  root.classList.toggle('r3-card-open',[...live].some(s=>!s.isMin()));
  root.classList.toggle('r3-sheet-full',[...live].some(s=>s.isFull()));
}

/* ---------- neighbours: the row a stall sits in, in the order the street shows it ---------- */
function order(id){
  const s=typeof DB!=='undefined'&&DB.stall(id); if(!s) return {list:[],i:-1};
  let list=[]; try{ list=byNear(placeStalls(s.place||'hall')); }catch(e){}
  if(!list.some(x=>x.id===id)) list=DB.stalls().filter(x=>(x.place||'hall')===(s.place||'hall')&&!(R3.hidden&&R3.hidden(x))&&!soonHidden(x));
  return {list,i:list.findIndex(x=>x.id===id)};
}
const neighbour=(id,dir)=>{ const o=order(id); return o.i<0?null:(o.list[o.i+dir]||null); };

/* the handle row: prev / next (the swipe, for taps and keys), the grab handle, "3 of 8", close */
R.grabRow=function(id,closable){
  return `<div class="r3-grabrow"><div class="r3-pager"><button class="r3-nav" type="button" data-flip="-1" aria-label="Previous stall">${ic('chevLeft','sm')}</button><button class="r3-nav" type="button" data-flip="1" aria-label="Next stall">${ic('chevRight','sm')}</button></div>
    <button class="r3-grab" type="button" aria-label="Details. Tap or drag to expand" aria-expanded="false"><i></i></button>
    <div class="r3-rt"><span class="r3-pos" aria-hidden="true"></span><button class="r3-min" type="button" data-min aria-label="Minimize details">${ic('chevDown','sm')}</button>${closable?`<button class="r3-x" type="button" data-close aria-label="Close details">${ic('x','sm')}</button>`:''}</div><span class="r3-sronly" role="status" aria-live="polite"></span></div>`;
};
function setPager(row,id){
  if(!row) return; const o=order(id), pv=o.list[o.i-1], nx=o.list[o.i+1], many=o.list.length>1&&o.i>=0;
  const pager=qs('.r3-pager',row); if(pager) pager.hidden=!many;
  const b=row.querySelectorAll('[data-flip]'); if(b[0]){ b[0].disabled=!pv; b[0].setAttribute('aria-label',pv?'Previous stall: '+pv.name:'No previous stall'); } if(b[1]){ b[1].disabled=!nx; b[1].setAttribute('aria-label',nx?'Next stall: '+nx.name:'No next stall'); }
  const pos=qs('.r3-pos',row); if(pos) pos.textContent=many?`${row.closest&&row.closest('.r3-win')?'Stall ':''}${o.i+1} of ${o.list.length}`:'';   /* "Stall n of m" only on the at-the-window page, where the dish pill also has arrows; every other stall reads as on live v33 */
  const sr=qs('.r3-sronly',row), s=DB.stall(id); if(sr&&s) sr.textContent=many?`${s.name}, ${o.i+1} of ${o.list.length}`:s.name;
}

/* ---------- the sheet itself ---------- */
function peekPx(el,sel){ const m=qs(sel||'.r3-peekend',el)||qs('.r3-btns',el); if(!m) return 220; return m.getBoundingClientRect().bottom-el.getBoundingClientRect().top+16+safeBot; }   /* breathing room + the home indicator; the next block starts 24px below, so no cropped sliver shows */
function makeSheet(o){
  const el=o.el, S={el,dead:false}; let full=0, snaps=[0], vis=0, g=null, moved=false, mn=34, isMin=false, back='peek', rest='peek';   /* rest: the last settled snap that was not minimized, so restore returns there */ const ac=new AbortController(), L={signal:ac.signal};   /* every listener below dies with the sheet: #sheet outlives it */
  const host=()=>o.host||el.parentElement, H=()=>host().clientHeight||innerHeight;
  function measure(){
    const h=H(); full=Math.max(260,Math.round(h-safeTop-56)); mn=30+safeBot+(o.lift?o.lift():0);   /* mn: the slim handle that stays when the card is minimized; lift = a bar docked at the bottom (View your cart) that must not cover it */
    const peek=Math.min(clamp(Math.round(o.peek?o.peek():210),150,Math.round(h*(o.cap||.46))),full-90), half=Math.round(h*.6), list=[peek];
    if(half>peek+56&&half<full-56) list.push(half); list.push(full); snaps=list; el.style.height=(full+48)+'px';
  }
  const val=n=>n==='min'?mn:n==='full'?snaps[snaps.length-1]:n==='half'?(snaps.length>2?snaps[1]:snaps[snaps.length-1]):snaps[0];
  const nameOf=v=>{ if(v>0&&v<snaps[0]-12) return 'min'; let b=0; snaps.forEach((s,i)=>{ if(Math.abs(s-v)<Math.abs(snaps[b]-v)) b=i; }); return b===0?'peek':b===snaps.length-1?'full':'half'; };
  S.name=()=>nameOf(vis); S.isMin=()=>isMin&&!S.dead; S.isFull=()=>vis>=full-2&&!S.dead; S.dragging=()=>!!g&&!!g.axis;
  function place(v,anim){
    vis=v; el.classList.toggle('r3-anim',!!anim&&!reduce());
    el.style.setProperty('--r3-ty',(full+48-v).toFixed(1)+'px');
    const f=v>=full-2, p=v<=snaps[0]+2, tall=v>H()*(o.cap?o.cap+.04:.56);   /* is-peek also covers minimized: the content below the fold stays hidden */
    el.classList.toggle('is-full',f); el.classList.toggle('is-peek',p);
    if(o.scene){ o.scene.style.setProperty('--r3-vis',Math.round(v)+'px'); o.scene.classList.toggle('r3-hi',tall); }
    const gr=qs('.r3-grab',el); if(gr){ gr.setAttribute('aria-expanded',String(!p)); gr.setAttribute('aria-label',p?'Details. Tap or drag up to see more':f?'Details. Tap to shrink, or drag down':'Details. Tap or drag to see more'); }
    sync();
  }
  function to(n,anim){
    const v=typeof n==='number'?n:val(n), m=v>0&&v<snaps[0]-12;
    isMin=m;
    place(v,anim!==false); if(m) back=rest; else rest=S.name(); el.classList.toggle('is-min',m);
    if(o.content) o.content.inert=m;                                                                   /* a minimized card is not tabbable */
    const gr=qs('.r3-grab',el); if(gr&&m){ gr.setAttribute('aria-label','Details minimized. Tap to open'); gr.setAttribute('aria-expanded','false'); }
    if(o.onSnap) o.onSnap(S.name());
  }
  S.minimize=()=>{ if(isMin) return; const hadFocus=el.contains(document.activeElement); to('min',true); if(hadFocus){ const gr=qs('.r3-grab',el); if(gr) try{ gr.focus({preventScroll:true}); }catch(e){} } };   /* the focused Minimize button hides with the row: focus goes to the handle */
  S.restore=()=>{ if(isMin) to(back||'peek',true); };
  S.to=to;
  S.open=function(n,instant){ measure(); if(instant){ to(n||'peek',false); return; } place(0,false); void el.offsetHeight; to(n||'peek',true); };
  S.refit=function(anim){ const n=S.name(); measure(); to(n,!!anim); };
  S.close=function(){ if(o.close) o.close(); };
  S.escape=function(){ if(isMin){ S.restore(); return; } if(o.dismiss) S.close(); else if(S.name()!=='peek') to('peek',true); };
  S.flip=function(dir){
    if(!o.canFlip||!o.canFlip(dir)){ spring(); return false; }
    const c=o.content, W=el.clientWidth||390;
    if(S.dead||!el.isConnected) return false;
    if(reduce()){ o.onFlip(dir); return true; }
    c.style.transition='transform .17s cubic-bezier(.4,0,1,1),opacity .17s linear'; c.style.transform=`translateX(${-dir*W*.28}px)`; c.style.opacity='0';
    setTimeout(()=>{
      if(S.dead||!el.isConnected) return;                                                           /* the card was torn down during the slide-out */
      if(o.here&&!o.here()) return;                                                                 /* the user left meanwhile (a re-render alone does not count) */
      o.onFlip(dir); if(!c.isConnected) return;
      c.style.transition='none'; c.style.transform=`translateX(${dir*W*.28}px)`; c.style.opacity='0'; void c.offsetWidth;
      c.style.transition='transform .28s cubic-bezier(.2,.8,.2,1),opacity .2s linear'; c.style.transform=''; c.style.opacity='';
      setTimeout(()=>{ c.style.transition=''; },320);
    },170);
    return true;
  };
  function spring(){ const c=o.content; if(!c) return; c.style.transition=reduce()?'none':'transform .3s cubic-bezier(.2,.8,.2,1),opacity .3s'; c.style.transform=''; c.style.opacity=''; setTimeout(()=>{ c.style.transition=''; },320); }
  const inHScroll=t=>{ for(let n=t;n&&n!==el;n=n.parentElement){ const cs=getComputedStyle(n); if((cs.overflowX==='auto'||cs.overflowX==='scroll')&&n.scrollWidth>n.clientWidth+2) return true; } return false; };

  el.addEventListener('pointerdown',e=>{
    if(e.pointerType==='mouse'&&e.button!==0) return;
    if(e.target.closest('input,textarea,select,[contenteditable],[data-nodrag]')) return;
    g={id:e.pointerId,x0:e.clientX,y0:e.clientY,v0:vis,axis:null,zone:!!e.target.closest('.r3-grabrow,.r3-top'),target:e.target,pts:[[e.timeStamp,e.clientY,e.clientX]]};
  },L);
  el.addEventListener('pointermove',e=>{
    if(!g||e.pointerId!==g.id) return;
    const dx=e.clientX-g.x0, dy=e.clientY-g.y0;
    if(!g.axis){
      if(Math.abs(dx)<10&&Math.abs(dy)<10) return;
      g.axis=Math.abs(dy)>=Math.abs(dx)?'v':'h';
      if(g.axis==='v'&&el.classList.contains('is-full')&&!g.zone){ g=null; return; }                 /* full: the body scrolls, only the handle and header drag */
      if(g.axis==='h'&&(!o.onFlip||inHScroll(g.target))){ g=null; return; }
      try{ el.setPointerCapture(e.pointerId); }catch(_){}
      el.classList.add('r3-drag'); if(o.scene) o.scene.classList.add('r3-dragging'); moved=true; g.x0=e.clientX; g.y0=e.clientY;   /* re-base: no jump when the 10px lock releases */
      return;
    }
    g.pts.push([e.timeStamp,e.clientY,e.clientX]); if(g.pts.length>12) g.pts.shift();
    if(g.axis==='v'){
      let v=g.v0-(e.clientY-g.y0);
      const lo=(o.dismiss&&g.v0>=snaps[0])?snaps[0]:mn; if(v>full) v=full+Math.min(40,(v-full)*.3); else if(v<lo) v=lo-(o.dismiss?(lo-v)*.9:Math.min(24,(lo-v)*.25));   /* a street card can be closed by dragging down; every card can rest minimized */
      place(clamp(v,0,full+40),false);
    } else if(o.content){
      const w=el.clientWidth||390, can=o.canFlip&&o.canFlip(dx<0?1:-1), x=dx*(can?1:.22);
      o.content.style.transition='none'; o.content.style.transform=`translateX(${x}px)`; o.content.style.opacity=String(1-Math.min(.5,Math.abs(x)/w));
    }
  },L);
  function end(e){
    if(!g||e.pointerId!==g.id) return; const d=g; g=null;
    try{ el.releasePointerCapture(e.pointerId); }catch(_){}
    el.classList.remove('r3-drag'); if(o.scene) o.scene.classList.remove('r3-dragging'); setTimeout(()=>{ moved=false; },80);
    if(!d.axis) return;                                                                            /* a plain tap: the click goes through */
    const last=d.pts[d.pts.length-1]; let first=d.pts[0]; for(const p of d.pts){ if(last[0]-p[0]<=100){ first=p; break; } }
    const dt=Math.max(1,last[0]-first[0]), vy=(last[1]-first[1])/dt, vx=(last[2]-first[2])/dt;      /* px per ms, down and right are positive */
    if(d.axis==='v'){
      const proj=vis-(e.type==='pointercancel'?0:vy*240), cands=(o.dismiss?[0]:[]).concat([mn],snaps); let best=cands[0];
      cands.forEach(c=>{ if(Math.abs(c-proj)<Math.abs(best-proj)) best=c; });
      if(best===0) S.close(); else to(best,true);
    } else {
      const dx=e.clientX-d.x0, W=el.clientWidth||390;
      if(e.type!=='pointercancel'&&(Math.abs(dx)>Math.min(90,W*.22)||Math.abs(vx)>.5)) S.flip(dx<0?1:-1); else spring();
    }
  }
  el.addEventListener('pointerup',end,L); el.addEventListener('pointercancel',end,L);
  el.addEventListener('click',e=>{ if(moved){ e.preventDefault(); e.stopPropagation(); } },{capture:true,signal:ac.signal});   /* a drag is not a tap */
  el.addEventListener('click',e=>{
    const f=e.target.closest('[data-flip]'); if(f){ if(!f.disabled) S.flip(Number(f.dataset.flip)); return; }
    if(e.target.closest('[data-close]')){ S.close(); return; }
    if(e.target.closest('[data-min]')){ S.minimize(); return; }
    if(isMin){ S.restore(); return; }                                                                 /* the slim handle: tap anywhere on it to bring the card back */
    if(e.target.closest('.r3-grab,.r3-grabrow,.r3-top')&&!e.target.closest('button:not(.r3-grab),a,input,select,textarea')){ if(S.name()==='full'){ if(!e.target.closest('.r3-top')) to('peek',true); } else to('full',true); }   /* tap the handle or the name row: all the way up; tap the handle again to rest */
  },L);
  el.addEventListener('keydown',e=>{
    if(!e.target.closest('.r3-grab')) return;
    const i=snaps.indexOf(val(S.name()));
    if(e.key==='ArrowUp'){ e.preventDefault(); if(isMin) S.restore(); else to(snaps[Math.min(snaps.length-1,i+1)],true); }
    else if(e.key==='ArrowDown'){ e.preventDefault(); if(i<=0) S.minimize(); else to(snaps[Math.max(0,i-1)],true); }
    else if(e.key==='ArrowLeft'){ e.preventDefault(); S.flip(-1); } else if(e.key==='ArrowRight'){ e.preventDefault(); S.flip(1); }
  },L);
  S.destroy=function(){ S.dead=true; ac.abort(); live.delete(S); sync(); };
  live.add(S);
  return S;
}
/* Escape goes to the street card first, then the page card: a re-render can re-mount the page sheet after the card opened, so Set order is not enough */
addEventListener('keydown',e=>{ if(e.key!=='Escape'||e.defaultPrevented) return; const t=(Dm.sheet&&!Dm.sheet.dead&&Dm.sheet.el.isConnected)?Dm.sheet:[...live].reverse().find(s=>s.el.isConnected&&!s.dead); if(t){ e.preventDefault(); t.escape(); } });
let rz; addEventListener('resize',()=>{ clearTimeout(rz); rz=setTimeout(()=>{ readSafe(); live.forEach(s=>s.el.isConnected&&s.refit(false)); },120); });
R.refit=function(){ live.forEach(s=>s.el.isConnected&&s.refit(true)); };

/* ---------- the modal detail sheet (street): the existing #sheet, turned into a draggable non-modal bottom sheet ---------- */
const Dm={sheet:null,id:null,opener:null,timer:0};
const _open=window.openSheet;
function detailOff(){
  clearTimeout(Dm.timer); Dm.timer=0; const el=qs('#sheet'), sc=qs('#scrim');
  if(Dm.sheet){ Dm.sheet.destroy(); Dm.sheet=null; }
  el.classList.remove('r3-d','r3-sc','r3-anim','is-full','is-peek','is-min','r3-drag'); el.style.removeProperty('height'); el.style.removeProperty('--r3-ty'); el.setAttribute('aria-modal','true'); el.removeAttribute('aria-label');
  sc.classList.remove('r3-dm'); sync();
}
window.openSheet=function(html){ detailOff(); _open(html); };   /* any plain sheet (Make it mine, sign-in, location) leaves the draggable detail card first; a stale latch used to keep it, so the options body sat in an overflow:hidden card */
const _close=window.closeSheet;
window.closeSheet=function(){
  const d=Dm.sheet, opener=Dm.opener; _close();
  if(!d) return;
  d.to(0,true); Dm.sheet=null; d.destroy();                                                       /* slides away, then the sheet goes back to plain */
  Dm.timer=setTimeout(detailOff,reduce()?0:460);
  if(opener&&opener.isConnected&&opener.focus){ try{ opener.focus({preventScroll:true}); }catch(e){} } Dm.opener=null;
};
R.detailOpen=()=>!!Dm.sheet;
R.detail=function(html,o){
  o=o||{};
  if(Dm.sheet){ R.detailSwap(html,o); return; }
  clearTimeout(Dm.timer); if(Dm.timer){ Dm.timer=0; detailOff(); }
  const el=qs('#sheet'), sc=qs('#scrim'); Dm.opener=document.activeElement; Dm.id=o.id||null;
  _open(`<div class="r3-fw">${html}</div>`);
  const old=qs('.grab',el); if(old) old.outerHTML=R.grabRow(Dm.id,true);
  const fw=qs('.r3-fw',el), row=qs('.r3-grabrow',el), s=Dm.id&&DB.stall(Dm.id);
  el.classList.add('r3-d','r3-sc'); sc.classList.add('r3-dm'); el.setAttribute('aria-modal','false'); if(s) el.setAttribute('aria-label',s.name+' details'); setPager(row,Dm.id);
  const flipOk=o.flip!==false&&!!Dm.id;
  const S=Dm.sheet=makeSheet({el,host:sc,content:fw,dismiss:true,peek:()=>peekPx(el,o.peek),
    here:()=>Dm.sheet===S,
    canFlip:flipOk?dir=>!!neighbour(Dm.id,dir):null,
    onFlip:flipOk?dir=>{ const n=neighbour(Dm.id,dir); if(!n) return; R.detailSwap(R.sheetFor(n),{id:n.id}); }:null,
    close:()=>window.closeSheet()});
  S.open(o.initial||'peek');
  const gr=qs('.r3-grab',el); if(gr) try{ gr.focus({preventScroll:true}); }catch(e){}
};
/* swap the card's content in place (flip, diner/owner view): keeps the snap point, re-measures the peek */
R.detailSwap=function(html,o){
  o=o||{}; const S=Dm.sheet; if(!S) return; const el=qs('#sheet'), fw=qs('.r3-fw',el);
  if(o.id&&o.id!==Dm.id){ Dm.id=o.id; const s=DB.stall(o.id); if(s) el.setAttribute('aria-label',s.name+' details'); if(R.focusTag) R.focusTag(o.id); }
  fw.innerHTML=html; fw.scrollTop=0; setPager(qs('.r3-grabrow',el),Dm.id); if(S.isMin()){ S.refit(false); S.restore(); } else S.refit(true);
};

/* ---------- the stall page's card (counter card, menu, story): the same sheet over the 3D store ---------- */
R.mountPage=function(v,o){
  const sheet=qs('.r3-psheet',v), fw=sheet&&qs('.r3-fw',sheet), scene=qs('.inside',v), sc=qs('.scroll',v); if(!sheet||!fw||!sc) return;
  v.classList.add('r3-pg'); const id=o.id;
  /* a background re-render of the same stall (hours, reviews arriving) must not drop the card back to peek: reopen at the last snap, no slide */
  let same=false; try{ same=_route==='/stall/'+id; }catch(e){}
  const dflt=!R.keepSnap&&!(same&&R.pageSnap&&R.pageSnap.id===id), snap=R.keepSnap||(same&&R.pageSnap&&R.pageSnap.id===id?R.pageSnap.name:'peek'); R.keepSnap=null;
  sheet.classList.add('r3-sc'); sheet.setAttribute('role','region'); const s=DB.stall(id); if(s) sheet.setAttribute('aria-label',s.name+' details');
  setPager(qs('.r3-grabrow',sheet),id);
  const bar=()=>{ const b=qs('.actionbar',v); return b?b.offsetHeight:0; };
  const S=makeSheet({el:sheet,host:sc,content:fw,scene:v,dismiss:false,lift:bar,cap:v.classList.contains('r3-win')?.7:0,   /* the stall page rests tall enough that the dish buttons are on screen: with the menu tabs and the location box above them a 46% cap hid Add on a 390x844 phone (hub #1228, hapi 1125) */
    onSnap:n=>{ R.pageSnap={id,name:n}; },
    peek:()=>{ sheet.style.setProperty('--r3-bar',bar()+'px'); return peekPx(sheet,'.r3-peekend')+bar(); },
    here:()=>(location.hash||'').indexOf(id)>-1,
    canFlip:dir=>!!neighbour(id,dir),
    onFlip:dir=>{ const n=neighbour(id,dir); if(!n) return; R.keepSnap=S.name(); R.refocus=true; try{ if(dir<0) _back=true; }catch(e){} history.replaceState(null,'','#/stall/'+n.id); render(); setTimeout(()=>{ if(!R.refocus&&document.activeElement&&document.activeElement!==document.body) return; R.refocus=false; const h=qs('.r3-grab',qs('.r3-psheet')||document); if(h&&h.isConnected) try{ h.focus({preventScroll:true}); }catch(e){} },1200); }});   /* the handle keeps focus even when the new card mounted late */
  v._r3sheet=S;
  const start=()=>{ if(S.dead) return; S.open(dflt&&window.R3.on('walkinPill')&&qs('.r3m-stagewrap',v)?'min':snap,same);   /* walkinPill: a first walk-in opens collapsed so the room shows; the label above the dish carries the facts */ if(R.refocus){ R.refocus=false; const h=qs('.r3-grab',sheet); if(h) try{ h.focus({preventScroll:true}); }catch(e){} } const gr=qs('.r3-grab',sheet); if(document.fonts&&document.fonts.ready) document.fonts.ready.then(()=>{ if(!S.dead&&sheet.isConnected) S.refit(false); }); setTimeout(()=>{ if(!S.dead&&sheet.isConnected&&!sheet.classList.contains('r3-drag')) S.refit(false); },700); };
  const a=v._after; v._after=function(view){ if(a) a(view); start(); };
};

/* the render wrapper in r3.js changes screens: drop sheets whose screen is gone, and clear the keep-snap hand-over */
const _render=window.render; let deferT=0;
window.render=function(){
  /* hours / reviews / menu arriving re-render the same screen; never under a finger that is dragging the card */
  let same=false; try{ same=(location.hash||'#/').slice(1)===_route; }catch(e){}
  if(same&&[...live].some(s=>s.dragging&&s.dragging())){ clearTimeout(deferT); deferT=setTimeout(()=>window.render(),250); return; }
  _render(); sync(); setTimeout(sync,400);
};
addEventListener('hashchange',()=>{ setTimeout(sync,0); setTimeout(sync,450); });
})();
