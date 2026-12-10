/* r3-truck.js: the 3D Truck Row lane (truck lane T2, 11-23). Behind flag truck3d (r3-flags.js; OFF on prod, the preview build defaults it ON).
   WHAT IT DOES: every truck on Truck Row is a real night-street render of one kit truck (tools/truck-kit, same light rig and 200 px/m scale as the Restaurant Row fronts),
   wrapped in the business's own colour with its own logo, or its name as a wordmark when it has no logo. Never an invented logo. No people anywhere.
   STATE comes from the data we already have (core.js truckWhere): here = PARKED (serving hatch open and lit; Walk up opens the window), today/next = ON THE ROAD (hatch shut, headlights on,
   "Next stop"), none = DARK ("Hasn't posted where it is today"). "On the road" is read from the weekly route, never live GPS, and the words never say "driving now".
   HOW: canvas 2D only (no WebGL, no object URLs, no pixel read-back): beauty + (brand x shade) cut by the wrap mask + the name/logo drawn before the shade multiply, so the print is lit like the paint.
   Classic view (r3_view=regular) never reaches this file's work: Court() returns the plain page before any of it runs. Reduced motion = no roll, no flap animation, no zoom. */
"use strict";
(function(){
  if(!window.R3||!R3.on('truck3d')) return;
  const KIT='/img/3d/truck/', esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const motion=()=>!matchMedia('(prefers-reduced-motion:reduce)').matches;
  const SAFE_ID=/^[A-Za-z0-9_-]{1,64}$/;   /* ids go into onclick handlers: a plain token or the bay is left alone */

  /* ---------- state: one pure mapping, tested with fixed clocks (tests/truck-lane.test.mjs) ---------- */
  const stateFor=w=>!w||w.state==='none'?'idle':w.state==='here'?'parked':'road';
  const where=(s,now)=>{ try{ const w=truckWhere(s,now);
    /* PREVIEW ONLY (?trucksim=1): one sample truck is always shown parked, so a reviewer can see the open hatch at any hour. Never runs on a real store or without the preview flag. */
    if(window.R3&&R3.sim&&s.sample&&s.id==='lupita'&&w.state!=='here') return {...w,state:'here',hours:'example stop (preview)'};
    return w; }catch(e){ return {state:'none'}; } };
  const kickFor=st=>st==='parked'?'Parked now':st==='road'?'Next stop':'Not posted today';
  function lineFor(w,st){
    if(st==='parked') return `Here now${w.label?' · '+w.label:''}${w.hours?' · '+w.hours:''}`;
    if(st==='road') return `${w.label?w.label+' · ':''}${w.hours||''}`.replace(/^ · | · $/g,'')||'Next stop soon';
    return 'Hasn’t posted where it is today. You can still see the menu.';
  }
  const SAMPLE_NOTE='Sample truck: real trucks show here when they post';
  const isSample=s=>!!(s&&s.sampleTruck);   /* the filler trucks (core.js TRUCK_SAMPLES): badged Sample, never orderable */
  const labelFor=(s,w,st)=>isSample(s)?`Sample truck, ${s.name}. ${SAMPLE_NOTE}.`:st==='parked'?`${s.name}, food truck, parked now${w.label?' at '+w.label:''}, serving window open`
    :st==='road'?`${s.name}, food truck, on the road. Next stop${w.label?': '+w.label:''}${w.hours?', '+w.hours:''}`:`${s.name}, food truck, has not posted where it is today`;

  /* ---------- kit: manifest + images, fetched lazily, once ---------- */
  let manifest=null; const imgs=new Map(), done=new Map();
  const getManifest=()=>manifest||(manifest=fetch(KIT+'kit.json',{credentials:'omit'}).then(r=>r.ok?r.json():Promise.reject(r.status)));
  const loadImg=src=>imgs.get(src)||(imgs.set(src,new Promise((res,rej)=>{ const i=new Image(); i.decoding='async'; i.onload=()=>res(i); i.onerror=()=>rej(new Error('img '+src)); i.src=src; })),imgs.get(src));
  const lum=h=>{ const n=parseInt(h.slice(1),16), c=[(n>>16)&255,(n>>8)&255,n&255].map(v=>{ v/=255; return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4); }); return .2126*c[0]+.7152*c[1]+.0722*c[2]; };
  const brandOf=s=>/^#[0-9a-f]{6}$/i.test(String(s.brand||''))?s.brand:'#1f5a46';
  const logoOf=s=>{ const u=String(s.logo||''); return /^https:\/\//i.test(u)||/^\/img\//.test(u)?u:''; };
  const fam=()=>{ const v=getComputedStyle(document.documentElement).getPropertyValue('--r3-serif').trim(); return v||'Georgia,"Times New Roman",serif'; };

  /* a rect from the anchors file: normalised top-left / bottom-right -> pixels */
  const rect=(a,W,H)=>a?{x:a.tl[0]*W,y:a.tl[1]*H,w:(a.br[0]-a.tl[0])*W,h:(a.br[1]-a.tl[1])*H}:null;
  /* the name as a painted wordmark: biggest size that fits, on 1 line, or split over up to `lines` lines (never clipped, never smaller than 8 px) */
  function splits(words,lines){ const out=[[words.join(' ')]];
    if(lines>1) for(let k=1;k<words.length;k++) out.push([words.slice(0,k).join(' '),words.slice(k).join(' ')]);
    if(lines>2&&words.length>=3) out.push(words.length===3?words.slice():[words[0],words.slice(1,-1).join(' '),words[words.length-1]]); return out; }
  function wordmark(ctx,text,r,ink,lines){
    const words=String(text||'').toUpperCase().replace(/\s+/g,' ').trim().split(' ').filter(Boolean); if(!words.length||!r) return;
    const f=sz=>`700 ${sz}px ${fam()}`, sp=sz=>ctx.letterSpacing!==undefined?sz*.04:0; let pick=null;
    for(const ls of splits(words,lines)){
      const fit=sz=>{ ctx.font=f(sz); return Math.max(...ls.map(t=>ctx.measureText(t).width+sp(sz)*t.length))<=r.w*.92&&sz*ls.length*1.08<=r.h; };
      let lo=6,hi=Math.floor(r.h/ls.length*.9); if(hi<8) continue;
      while(lo<hi){ const mid=Math.ceil((lo+hi)/2); fit(mid)?lo=mid:hi=mid-1; }
      if(fit(lo)&&(!pick||lo>pick.sz)) pick={ls,sz:lo}; }
    if(!pick) return; ctx.save(); ctx.fillStyle=ink; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.font=f(pick.sz); if(ctx.letterSpacing!==undefined) ctx.letterSpacing=sp(pick.sz)+'px';
    const lh=pick.sz*1.08, y0=r.y+r.h/2-(pick.ls.length-1)*lh/2; pick.ls.forEach((t,k)=>ctx.fillText(t,r.x+r.w/2,y0+k*lh)); ctx.restore();
  }
  /* beauty + (brand x shade) cut by the wrap mask; the name and logo are drawn on the brand layer BEFORE the shade multiply, so they are lit like the paint */
  async function compose(view,s,opts){
    const [B,Sh,M]=await Promise.all([loadImg(KIT+view.beauty),loadImg(KIT+view.shade),loadImg(KIT+view.mask)]);
    const logo=opts&&opts.logo&&logoOf(s)?await loadImg(logoOf(s)).catch(()=>null):null;
    try{ if(document.fonts&&document.fonts.load) await Promise.race([document.fonts.load('700 40px '+fam()),new Promise(r=>setTimeout(r,900))]); }catch(e){}
    const W=B.naturalWidth, H=B.naturalHeight, cv=document.createElement('canvas'); cv.width=W; cv.height=H; const cx=cv.getContext('2d'); cx.drawImage(B,0,0);
    const L=document.createElement('canvas'); L.width=W; L.height=H; const lx=L.getContext('2d'), brand=brandOf(s), ink=lum(brand)>.3?'#14110e':'#fff6e6';
    lx.fillStyle=brand; lx.fillRect(0,0,W,H);
    if(opts&&opts.marks){
      const nm=rect(view.anchors.name,W,H), lg=rect(view.anchors.logo,W,H);
      if(nm&&logo) wordmark(lx,s.name,nm,ink,1);   /* no logo: the name is painted once, on the big panel (never the name twice, never an invented logo) */
      if(lg){ if(logo){ const k=Math.min(lg.w/logo.naturalWidth,lg.h/logo.naturalHeight)*.9, w=logo.naturalWidth*k, h=logo.naturalHeight*k; lx.drawImage(logo,lg.x+(lg.w-w)/2,lg.y+(lg.h-h)/2,w,h); }
        else wordmark(lx,s.name,lg,ink,3); }
    }
    const g=view.gain||1.9; lx.globalCompositeOperation='multiply'; lx.drawImage(Sh,0,0,W,H); if(g>1){ lx.globalCompositeOperation='lighter'; lx.globalAlpha=Math.min(1,g-1); lx.drawImage(L,0,0); lx.globalAlpha=1; }
    lx.globalCompositeOperation='destination-in'; lx.drawImage(M,0,0,W,H);
    cx.drawImage(L,0,0); return cv;
  }
  const keyOf=(s,v)=>s.id+'|'+v+'|'+brandOf(s)+'|'+(logoOf(s)?'L':'n');
  /* two bodies (step van, trailer): a business keeps the same one (id hash); a body the kit lacks for that state falls back to the van */
  const hashId=id=>[...String(id)].reduce((a,c)=>(a*31+c.charCodeAt(0))>>>0,7);
  const pickBody=(s,m,st)=>{ const want=hashId(s.id)%2?'trailer':'van'; return m[want]&&m[want][st]?want:'van'; };
  function truckCanvas(s,st){   /* st = parked | road | idle ; resolves {cv,view,body}, cached per truck + state */
    const k=keyOf(s,st); if(done.has(k)) return done.get(k);
    const p=getManifest().then(m=>{ const body=pickBody(s,m,st), v=m[body]&&m[body][st]; if(!v) throw new Error('no view '+st); return compose(v,s,{marks:true,logo:true}).then(cv=>({cv,view:v,body})); });
    done.set(k,p); p.catch(()=>done.delete(k)); return p;
  }

  /* ---------- the lane ---------- */
  const isTruck=s=>!!s&&(s.kind==='truck'||s.place==='trucks');
  function sampleTag(){ return '<span class="r3-trk-tag" aria-hidden="true">Sample</span>'; }
  function mountBay(bay,s){
    const w=where(s), st=stateFor(w), sw=bay.querySelector('.shotwrap'); if(!sw||bay.dataset.trk) return;
    bay.dataset.trk=st; bay.classList.add('r3t','r3t-'+st); bay.style.setProperty('--bgimg','none');
    bay.setAttribute('aria-label',labelFor(s,w,st));
    const orig=sw.innerHTML; sw.innerHTML=`<div class="r3t-ph" aria-hidden="true"></div>${s.sample?sampleTag():''}`;
    if(isSample(s)){ bay.setAttribute('onclick','r3TruckSample()'); bay.setAttribute('onkeydown',"if(event.key==='Enter'||event.key===' '){event.preventDefault();r3TruckSample()}"); }
    else if(SAFE_ID.test(s.id)){ bay.setAttribute('onclick',`r3TruckWalk('${s.id}',this)`); bay.setAttribute('onkeydown',`if(event.key==='Enter'||event.key===' '){event.preventDefault();r3TruckWalk('${s.id}',this)}`); }
    truckCanvas(s,st).then(({cv,view,body})=>{ if(!bay.isConnected) return; bay.dataset.body=body; const c=document.createElement('canvas'); c.width=cv.width; c.height=cv.height; c.getContext('2d').drawImage(cv,0,0);
      c.className='r3t-cv'; c.setAttribute('role','img'); c.setAttribute('aria-label',labelFor(s,w,st)); sw.style.setProperty('--ar',view.w+'/'+view.h); sw.querySelector('.r3t-ph').replaceWith(c); bay.classList.add('r3t-ready'); })
      .catch(()=>{ if(!bay.isConnected) return; sw.innerHTML=orig; bay.classList.add('r3t-fallback'); bay.style.removeProperty('--bgimg'); });   /* a kit image that will not load: the old painted truck, never a blank bay */
  }
  function cardFor(s){
    if(isSample(s)) return `<div class="r3-card r3t-card idle sample" data-id="${esc(s.id)}" data-state="sample">${typeof stallPic==='function'?stallPic(s,'r3-cim'):''}<div class="grow"><div class="r3-eb">Sample</div><div class="r3-cn">${esc(s.name)}</div>
      <div class="r3-cl"><span class="r3-sub">${esc(SAMPLE_NOTE)}</span></div></div></div>`;
    const w=where(s), st=stateFor(w), dir=w.lat!=null&&isFinite(w.lat)?`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(w.lat+','+w.lng)}`:'';
    const walk=st==='parked';
    return `<div class="r3-card r3t-card ${st}" data-id="${esc(s.id)}" data-state="${st}">${typeof stallPic==='function'?stallPic(s,'r3-cim'):''}<div class="grow"><div class="r3-eb">${esc(kickFor(st))}${s.sample&&R3.sim?' · Sample':''}</div><div class="r3-cn">${esc(s.name)}</div>
      <div class="r3-cl"><span class="r3-sub">${esc(lineFor(w,st))}</span></div>${dir&&st!=='idle'?`<a class="r3-link r3t-dir" href="${esc(dir)}" target="_blank" rel="noopener">Directions</a>`:''}</div>
      <button class="btn p r3-go" type="button" onclick="r3TruckWalk('${esc(s.id)}')">${walk?'Walk up':'See menu'}</button></div>`;
  }
  /* the card names the truck in front: the id r3.js just walked to (hereMenu), else the first bay (the street opens on it; r3.js built the card for its own "featured" stall, which can be another truck when none is open) */
  function patchCard(root,want){
    const host=(root||document).querySelector('#r3card'), st=(root||document).querySelector('.r3-street[data-place="trucks"]'); if(!host||!st) return;
    const first=st.querySelector('.bay.stallbay[data-id]'), el=host.querySelector('.r3-card[data-id]'), sid=want||(first&&first.dataset.id)||(el&&el.dataset.id);
    if(!sid||(el&&el.classList.contains('r3t-card')&&el.dataset.id===sid)) return; const s=DB.stall(sid); if(!s||!isTruck(s)||!SAFE_ID.test(s.id)) return;
    host.innerHTML=cardFor(s); fitCard(st);
  }
  /* the card grows with a long name or place (3 lines at 360 px): the truck stands on top of whatever height it really has, so its wheels and name are never covered */
  function fitCard(st){ if(!st) return; const go=()=>{ const c=st.querySelector('#r3card .r3-card'); if(!c) return; const h=Math.ceil(c.getBoundingClientRect().height); if(h>40) st.style.setProperty('--r3t-cardh',(h+10)+'px'); };
    go(); requestAnimationFrame(go); setTimeout(go,450); }
  if(!window.__r3tFit&&window.addEventListener){ window.__r3tFit=1; window.addEventListener('resize',()=>{ const st=document.querySelector('.r3-street.trucks3d'); if(st) fitCard(st); }); }
  /* nobody on the row has posted a spot: say so plainly and point owners at the one place that fixes it (SRVD), never filler trucks */
  function postPanel(){
    return `<section class="bay r3t-post" role="group" aria-label="Run a food truck? Post today’s spot"><div class="r3t-postin"><div class="r3-eb">Truck Row</div><div class="r3-cn">Run a food truck?</div>
      <p>Post today’s spot in SRVD and your truck shows up here, lit and open, with directions. Nothing is posted yet for tonight.</p>
      <button class="btn p" type="button" onclick="openForm.tab='truck';go('#/open')">Post my truck, free</button><a class="r3-link" href="https://srvd.pro/srvd/truck-route" target="_blank" rel="noopener">Set my weekly route</a></div></section>`;
  }

  /* ---------- Court('trucks'): wrapped on top of r3.js ---------- */
  const _Court=window.Court;
  window.Court=function(place='hall'){
    if(place!=='trucks'||R3.view==='regular'||(window.R3&&R3.view==='regular')) return _Court(place);
    if(R3.sim){ try{ DB.stalls().forEach(s=>{ if(s.sample&&isTruck(s)&&s.stall!=='truck_munchor'){ s.preview=true; } }); }catch(e){} }   /* preview only: a sample truck stays on the row even once 3 real trucks exist (placeStalls drops plain examples then) */
    const v=_Court(place); if(!v||!v.querySelector) return v;
    const street=v.querySelector('.r3-street[data-place="trucks"]'); if(!street) return v;
    street.classList.add('trucks3d');
    const track=street.querySelector('.track'), bays=[...(track?track.querySelectorAll('.bay.stallbay[data-id]'):[])];
    /* order: real trucks that posted a spot, then the Sample trucks, then real trucks that have not posted (a stable sort; nothing else on the track moves) */
    if(track&&bays.some(b=>{ const s=DB.stall(b.dataset.id); return isSample(s); })){
      const rank=b=>{ const s=DB.stall(b.dataset.id); return isSample(s)?1:(s&&isTruck(s)&&stateFor(where(s))!=='idle')?0:2; };
      const sorted=bays.map((b,i)=>({b,i,r:rank(b)})).sort((a,c)=>a.r-c.r||a.i-c.i).map(x=>x.b);
      if(sorted.some((b,i)=>b!==bays[i])){ const ref=bays[bays.length-1].nextSibling; bays.forEach(b=>b.classList.remove('r3-edge-l','r3-edge-r')); sorted.forEach(b=>track.insertBefore(b,ref));
        sorted[0].classList.add('r3-edge-l'); sorted[sorted.length-1].classList.add('r3-edge-r'); bays.splice(0,bays.length,...sorted); } }
    bays.forEach(b=>{ const s=DB.stall(b.dataset.id); if(s&&isTruck(s)) mountBay(b,s); });
    if(track){ let any=false; bays.forEach(b=>{ const s=DB.stall(b.dataset.id); if(s&&isTruck(s)&&!isSample(s)&&stateFor(where(s))!=='idle') any=true; });
      if(!any) track.insertAdjacentHTML('beforeend',postPanel()); }
    else { const stage=street.querySelector('#r3stage'); if(stage&&!stage.querySelector('.bay')) stage.innerHTML=`<div class="r3t-empty">${postPanel()}</div>`; }
    patchCard(street.parentNode||v);
    return v;
  };
  /* a sample truck has no stall page (no menu, no cart): a link, a chip or See all that points at one lands on Truck Row with the Sample note */
  const _SV=window.StallView;
  if(_SV) window.StallView=function(id){ let s=null; try{ s=DB.stall(id); }catch(e){}
    if(isSample(s)){ try{ history.replaceState(null,'','#/trucks'); }catch(e){} setTimeout(()=>window.r3TruckSample&&window.r3TruckSample(),400); return window.Court('trucks'); }
    return _SV.apply(this,arguments); };
  const _here=window.hereMenu;
  window.hereMenu=function(id){ const r=_here?_here.apply(this,arguments):undefined; try{ patchCard(document,id); }catch(e){} return r; };

  /* ---------- walk up to the window ---------- */
  let win=null;
  function closeWin(back){ if(!win) return; const w=win; win=null; const fin=()=>{ w.el.remove(); document.body.classList.remove('r3-trkwin-open'); if(back&&back.isConnected&&back.focus) back.focus({preventScroll:true}); };
    document.removeEventListener('keydown',w.key,true); if(!motion()){ fin(); return; } w.el.classList.remove('open'); setTimeout(fin,260); }
  function menuHtml(s){
    const ds=(typeof DB!=='undefined'&&DB.dishes(s.id)||[]).filter(d=>!d.soldOut).slice(0,6), money_=typeof money==='function'?money:(c=>'$'+(c/100).toFixed(2));
    if(!ds.length) return `<p class="r3t-none">The menu is on the next page.</p>`;
    return `<ul class="r3t-menu">${ds.map(d=>`<li><b>${esc(d.name)}</b>${d.priceCents==null?'':`<em>${esc(money_(d.priceCents))}</em>`}</li>`).join('')}</ul>`;
  }
  /* a sample truck has no window, no menu and no cart: tapping it only says what it is */
  window.r3TruckSample=function(){ if(typeof toast==='function') toast(SAMPLE_NOTE); };
  window.r3TruckWalk=function(id,bayEl){
    const s=DB.stall(id); if(!s||!isTruck(s)) return; if(isSample(s)){ r3TruckSample(); return; } const w=where(s), st=stateFor(w);
    if(st!=='parked'){ if(typeof go==='function') go('#/stall/'+s.id); return; }   /* a shut hatch has no window to walk up to: straight to the menu page, where the truck's own hours and where-it-is card say when */
    if(win) return; const back=bayEl||document.activeElement;
    const el=document.createElement('div'); el.className='r3-trkwin'; el.setAttribute('role','dialog'); el.setAttribute('aria-modal','true'); el.setAttribute('aria-label',`${s.name}: the serving window`);
    el.innerHTML=`<div class="r3t-wbg"></div><div class="r3t-wstage"><div class="r3t-wph"></div></div>
      <div class="r3t-wtop"><button class="r3-ib r3t-wclose" type="button" aria-label="Back to Truck Row">${typeof ic==='function'?ic('chevLeft'):'‹'}</button><div class="r3t-wname"><b>${esc(s.name)}</b><span>${esc(lineFor(w,'parked'))}</span></div></div>
      <div class="r3t-wmenu" aria-live="polite"><div class="r3-eb">At the window</div>${menuHtml(s)}<div class="r3t-wbtns"><button class="btn p r3t-wopen" type="button">See the full menu</button></div></div>`;
    document.body.appendChild(el); document.body.classList.add('r3-trkwin-open'); win={el,key:null};
    const key=e=>{ if(e.key==='Escape'){ e.stopPropagation(); closeWin(back); } else if(e.key==='Tab'){ const f=[...el.querySelectorAll('button,a[href]')].filter(n=>!n.disabled); if(!f.length) return; const i=f.indexOf(document.activeElement); if(e.shiftKey&&(i<=0)){ e.preventDefault(); f[f.length-1].focus(); } else if(!e.shiftKey&&(i===f.length-1)){ e.preventDefault(); f[0].focus(); } } };
    win.key=key; document.addEventListener('keydown',key,true);
    el.querySelector('.r3t-wclose').addEventListener('click',()=>closeWin(back));
    el.querySelector('.r3t-wopen').addEventListener('click',()=>{ closeWin(null); go('#/stall/'+s.id); });
    requestAnimationFrame(()=>{ el.classList.add('open'); const b=el.querySelector('.r3t-wopen'); if(b) b.focus({preventScroll:true}); });
    getManifest().then(m=>{ const v=m.van&&m.van.window; if(!v||!win) throw new Error('no window view'); return compose(v,s,{marks:false}).then(cv=>{ if(!win) return; const c=document.createElement('canvas'); c.width=cv.width; c.height=cv.height; c.getContext('2d').drawImage(cv,0,0); c.className='r3t-wcv'; c.setAttribute('role','img'); c.setAttribute('aria-label',`The serving window of ${s.name}, open`); el.querySelector('.r3t-wph').replaceWith(c); el.classList.add('ready'); }); })
      .catch(()=>{ if(win) el.classList.add('noimg'); });   /* no render: the dark lit panel with the real menu is still a complete screen */
  };

  /* ---------- on the road: a few px of drift on the truck in front, transform only, still under reduced motion ---------- */
  let raf=0; function idle(t){ raf=0; if(!motion()){ return; } const b=document.querySelector('.r3-street.trucks3d .bay.r3t-road.here .r3t-cv'); document.querySelectorAll('.r3t-cv.roll').forEach(c=>{ if(c!==b){ c.classList.remove('roll'); c.style.transform=''; } });
    if(b){ b.classList.add('roll'); b.style.transform=`translate3d(${(Math.sin(t/1800)*3).toFixed(2)}px,0,0)`; } raf=requestAnimationFrame(idle); }
  document.addEventListener('visibilitychange',()=>{ if(document.hidden&&raf){ cancelAnimationFrame(raf); raf=0; } else if(!document.hidden&&!raf&&motion()) raf=requestAnimationFrame(idle); });
  new MutationObserver(()=>{ if(!raf&&motion()&&!document.hidden&&document.querySelector('.r3-street.trucks3d .bay.r3t-road')) raf=requestAnimationFrame(idle); }).observe(document.body,{childList:true,subtree:true});

  window.R3Truck={stateFor,kickFor,lineFor,labelFor,wordmark,brandOf,logoOf};
})();
