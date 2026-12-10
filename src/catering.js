/* Catering showcase logic (hub munchor #1269, premium pass): the "How many people?" estimate, the pre-order countdown, and the Book sheet.
   The MATH is pure and sits first so tests/catering-math.test.mjs can load it in Node with no browser (it needs only usd()).
   Everything money-related here is an ESTIMATE the kitchen confirms; nothing is ever charged or saved from this file. */

const CROWD={min:5,max:500,step:5,def:20,n:20};
const crowdClamp=n=>{ n=Math.round(Number(n)); if(!isFinite(n)) n=CROWD.def; n=Math.round(n/CROWD.step)*CROWD.step; return Math.max(CROWD.min,Math.min(CROWD.max,n)); };
const crowdStep=(n,dir)=>crowdClamp(Number(n)+(dir<0?-1:1)*CROWD.step);
/* What a package costs for n people.
   per-person: price x n, and it always fits (it is priced for exactly this group).
   flat tray/package: needs ceil(n / serves) of them; it "fits" only when ONE covers the group without being far too big.
   serves unknown: we make no claim at all (no estimate, no fit tag). */
function crowdPlan(k,n){
  n=crowdClamp(n);
  if(k.perPerson) return {kind:'per',n,need:1,total:k.priceCents*n,fits:true,known:true};
  const sv=Math.floor(Number(k.serves))||0;
  if(sv<=0) return {kind:'flat',n,need:1,total:k.priceCents,fits:false,known:false};
  const need=Math.ceil(n/sv);
  return {kind:'flat',n,need,serves:sv,total:k.priceCents*need,fits:need===1&&sv<=Math.max(Math.round(n*1.5),n+10),known:true};
}
/* the one line under the price: what it costs for THIS crowd, in plain words */
function crowdText(k,n){
  const p=crowdPlan(k,n); if(!p.known) return '';
  if(p.kind==='per') return `For ${p.n}: ${usd(p.total)} est.`;
  if(p.need===1) return `Covers your ${p.n}${p.serves>p.n?` (feeds ${p.serves})`:''}`;
  if(p.need===2) return `Feeds ${p.serves}, add a second? ${usd(p.total)} est.`;
  return `Feeds ${p.serves}. ${p.need} cover ${p.n}: ${usd(p.total)} est.`;
}
/* Ordering countdown. The bar drains over the last 72 hours before the cutoff (we are not told when ordering opened, so
   "full" means "three or more days left"); amber in the last 6 hours. null = already closed. */
const PRE_WINDOW=72*36e5, PRE_WARM=6*36e5;
function closesIn(cutMs,nowMs){
  const rem=cutMs-nowMs; if(!isFinite(rem)||rem<=0) return null;
  const d=Math.floor(rem/864e5), h=Math.floor(rem%864e5/36e5), m=Math.floor(rem%36e5/6e4), u=(n,w)=>`${n} ${w}${n===1?'':'s'}`;
  const t=d>0?(h>0?`${u(d,'day')} ${u(h,'hr')}`:u(d,'day')):h>0?(m>0?`${u(h,'hr')} ${u(m,'min')}`:u(h,'hr')):u(Math.max(1,m),'min');
  return {text:`Ordering closes in ${t}`,frac:Math.max(0,Math.min(1,rem/PRE_WINDOW)),warm:rem<=PRE_WARM};
}
const _TILE_D=['SUN','MON','TUE','WED','THU','FRI','SAT'], _TILE_M=['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
const dateTile=ms=>{ const d=new Date(ms); return {dow:_TILE_D[d.getDay()],day:d.getDate(),mon:_TILE_M[d.getMonth()]}; };

/* ---------- browser behaviour (skipped when this file is loaded in Node for the math tests) ---------- */
if(typeof document!=='undefined'&&document.getElementById){
  const reduced=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
  const seenRise=new Set();
  /* repaint every estimate in place (never a re-render: the carousel keeps its place and its cards do not animate again) */
  function paintCrowd(root){
    (root||document).querySelectorAll('.fh-cat[data-stall]').forEach(sec=>{
      const st=DB.stall(sec.dataset.stall); if(!st) return; const n=CROWD.n;
      const v=sec.querySelector('.fh-crowd [role=spinbutton]'); if(v){ v.textContent=String(n); v.setAttribute('aria-valuenow',n); v.setAttribute('aria-valuetext',`${n} guests`); }
      const dn=sec.querySelector('.fh-crowd .dn'), up=sec.querySelector('.fh-crowd .up'); if(dn) dn.disabled=n<=CROWD.min; if(up) up.disabled=n>=CROWD.max;
      sec.querySelectorAll('[data-pid]').forEach(el=>{ const k=(st.packages||[]).find(x=>x.productId===el.dataset.pid); if(!k||k.soldOut) return;
        const line=el.querySelector('.fh-crowd-line'); if(line) line.textContent=crowdText(k,n);
        const fit=crowdPlan(k,n).fits; el.classList.toggle('fit',fit); const tag=el.querySelector('.fh-fit'); if(tag) tag.hidden=!fit; });
    });
  }
  window.crowdBump=function(dir){ CROWD.n=crowdStep(CROWD.n,dir); paintCrowd(); };
  window.crowdKey=function(e){ const k=e.key; if(k==='ArrowUp'||k==='ArrowRight'){ e.preventDefault(); crowdBump(1); } else if(k==='ArrowDown'||k==='ArrowLeft'){ e.preventDefault(); crowdBump(-1); } else if(k==='Home'){ e.preventDefault(); CROWD.n=CROWD.min; paintCrowd(); } else if(k==='End'){ e.preventDefault(); CROWD.n=CROWD.max; paintCrowd(); } };
  window.mountCat=function(root){
    (root||document).querySelectorAll('.fh-cat[data-stall]').forEach(sec=>{
      paintCrowd(sec.parentNode);
      const track=sec.querySelector('.fh-evs'); if(!track||track._wired) return; track._wired=true;
      const cards=[...track.querySelectorAll('.fh-ev')], dots=[...sec.querySelectorAll('.fh-dots button')];
      let t=0; track.addEventListener('scroll',()=>{ cancelAnimationFrame(t); t=requestAnimationFrame(()=>{
        const mid=track.scrollLeft+track.clientWidth/2; let best=0,bd=1e9; cards.forEach((c,i)=>{ const d=Math.abs(c.offsetLeft+c.offsetWidth/2-mid); if(d<bd){bd=d;best=i;} });
        dots.forEach((d,i)=>{ d.setAttribute('aria-current',i===best?'true':'false'); }); }); },{passive:true});
      /* the entrance plays once per kitchen: it is only marked seen when it has finished, so a re-render mid-animation just starts it again instead of popping the cards in */
      if(!seenRise.has(sec.dataset.stall)&&!reduced()&&cards.length){ cards.forEach(c=>c.classList.add('rise')); cards[cards.length-1].addEventListener('animationend',()=>seenRise.add(sec.dataset.stall),{once:true}); }
    });
  };
  window.dotGo=function(btn,i){ const sec=btn.closest('.fh-cat'), track=sec&&sec.querySelector('.fh-evs'), c=track&&track.querySelectorAll('.fh-ev')[i]; if(c) track.scrollTo({left:c.offsetLeft-20,behavior:reduced()?'auto':'smooth'}); };

  /* ---- the Book sheet: shown BEFORE leaving the site ---- */
  let _opener=null;
  const sheetOpen=()=>document.getElementById('scrim').classList.contains('show');
  window.bookClose=function(){ closeSheet(); };
  window.bookOpen=function(sid,pid,opener){
    const st=DB.stall(sid), k=st&&(st.packages||[]).find(x=>x.productId===pid); if(!k||k.soldOut) return;
    _opener=opener||null; const n=CROWD.n, plan=crowdPlan(k,n), href=`https://srvd.me/store/${st.liveId}?package=${k.productId}`;
    const dep=k.depositCents?usd(k.depositCents):'';
    const pic=k.photo?`<img src="${esc(k.photo)}" alt="" draggable="false">`:logoTile(st,'ev');
    openSheet(`<div class="fh-bk"><div class="fh-bkpic">${pic}</div>
      <h2 class="sign fh-bkname" id="bk-title">${esc(k.name)}</h2>
      <dl class="fh-bkfacts"><div><dt>Guests</dt><dd>${n}${plan.known?` · ${esc(crowdText(k,n))}`:''}</dd></div>${dep?`<div><dt>Deposit</dt><dd>${dep}</dd></div>`:''}<div><dt>Price</dt><dd>${usd(k.priceCents)}${k.perPerson?' per person':''}${k.serves?` · feeds ${k.serves}`:''}</dd></div></dl>
      <h3 class="fh-bkh">What happens next</h3>
      <ol class="fh-steps"><li><span>1</span>Pick your date on their page</li><li><span>2</span>${dep?`Pay the ${dep} deposit`:'Send your booking request'}</li><li><span>3</span>They confirm with you</li></ol>
      <a class="btn fh-bk-go" href="${href}" target="_blank" rel="noopener" onclick="bookContinue(this,event)"><span class="t">Continue to booking</span> ${ic('ext','sm')}</a>
      <button class="btn ghost fh-bk-no" onclick="bookClose()">Not now</button>
      <p class="xs muted fh-bknote">Opens their booking page on SRVD in a new tab. The estimate is a guide; the kitchen confirms the price.</p></div>`);
    const sh=document.getElementById('sheet'); sh.setAttribute('aria-labelledby','bk-title'); sh.removeAttribute('aria-label'); sh.scrollTop=0;
    setTimeout(()=>{ const g=sh.querySelector('.fh-bk-go'); if(g) g.focus({preventScroll:true}); },60);
  };
  window.bookContinue=function(a,e){ if(a.dataset.busy){ e.preventDefault(); return; } a.dataset.busy='1'; a.setAttribute('aria-busy','true'); a.classList.add('busy'); const t=a.querySelector('.t'), was=t.textContent; t.textContent='Opening…';
    setTimeout(()=>{ if(sheetOpen()&&a.isConnected) closeSheet(); },900); setTimeout(()=>{ delete a.dataset.busy; a.removeAttribute('aria-busy'); a.classList.remove('busy'); if(a.isConnected) t.textContent=was; },3000); };
  /* keyboard: Esc closes, Tab stays inside the sheet; focus goes back to the Book button that opened it */
  document.addEventListener('keydown',e=>{ if(!sheetOpen()||!document.querySelector('#sheet .fh-bk')) return;
    if(e.key==='Escape'){ e.preventDefault(); closeSheet(); return; }
    if(e.key==='Tab'){ const f=[...document.querySelectorAll('#sheet a[href],#sheet button:not([disabled])')]; if(!f.length) return; const first=f[0], last=f[f.length-1];
      if(e.shiftKey&&document.activeElement===first){ e.preventDefault(); last.focus(); } else if(!e.shiftKey&&document.activeElement===last){ e.preventDefault(); first.focus(); } } });
  new MutationObserver(()=>{ if(!sheetOpen()&&_opener){ const o=_opener; _opener=null; if(o.isConnected) o.focus({preventScroll:true}); } }).observe(document.getElementById('scrim'),{attributes:true,attributeFilter:['class']});

  /* ---- pre-order countdown: text and bar are updated in place once a minute (no re-render, no animation loop) ---- */
  function tickPre(){
    let closed=false;
    document.querySelectorAll('.fh-closes[data-cut]').forEach(el=>{ const c=closesIn(+el.dataset.cut,Date.now()); if(!c){ closed=true; return; }
      const tx=el.querySelector('.tx'); if(tx&&tx.textContent!==c.text) tx.textContent=c.text; const bar=el.querySelector('.fh-bar i'); if(bar) bar.style.transform=`scaleX(${c.frac.toFixed(3)})`; el.classList.toggle('warm',c.warm); });
    if(closed&&typeof render==='function') render();
  }
  window.tickPre=tickPre;
  setInterval(()=>{ if(!document.hidden) tickPre(); },60000);
  document.addEventListener('visibilitychange',()=>{ if(!document.hidden) tickPre(); });
}
