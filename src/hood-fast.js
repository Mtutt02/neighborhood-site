/* FEWER TAPS TO ORDER, CATERER WORDS, REQUEST A QUOTE (K tg 16659, 2026-12-23). Loads after hood-sections.js, so it wraps the finished store page.
   1. A kitchen with catering packages opens its page half-up (cover video above, packages under it) and the packages sit right under the name,
      above the location box, story, facts and the "text me" form. Each package's Book button is the one tap into the request form.
      The owner's own order wins: packages are only lifted when they are not placed after the menu, the feed or the shop.
   2. For those kitchens the auto menu label "Plates" reads "Catering packages".
   3. "Request a quote" (stores.accepts_quote_requests, the owner's switch in SRVD) opens the same booking request form with no package picked. Off = no button.
   Pure helpers are exported for tests/fast.test.mjs. */
(function(){
const isCaterer=s=>!!(s&&s.live&&(s.packages||[]).some(k=>!k.soldOut));
const wantsQuote=s=>!!(s&&s.live&&s.acceptsQuotes===true&&/^[0-9a-f-]{36}$/i.test(String(s.liveId)));
/* "Plates" -> "Catering packages" for a catering kitchen; every other word stays */
const label=(name,s)=>(isCaterer(s)&&/^plates$/i.test(String(name||'').trim()))?'Catering packages':name;
/* are the packages first of the sections that are showing? kids = [{k:'packages'|'feed'|'shop'|'menu'|'', hidden}] */
function packagesFirst(kids){ const shown=kids.filter(x=>x.k&&!x.hidden); return shown.length>0&&shown[0].k==='packages'; }
const quoteBtn=s=>`<button type="button" class="btn ghost hf-quote" onclick="bookOpen('${s.id}','quote',this)" aria-haspopup="dialog" style="width:100%;margin-top:12px">Inquire / Request a quote</button>`;
function kind(n){ const c=n.classList; if(!c) return ''; return c.contains('fh-cat')?'packages':c.contains('fh-social')?'feed':c.contains('fh-srvd')?'shop':(n.matches&&n.matches('.sign[data-menu-for]'))?'menu':''; }
function apply(v,s){
  const box=v.querySelector('.r3-fw')||v.querySelector('.px'); if(!box) return;
  const cat=box.querySelector(':scope > .fh-cat');
  if(wantsQuote(s)){
    const b=document.createElement('template'); b.innerHTML=quoteBtn(s).trim();
    if(cat&&!cat.hidden&&cat.style.display!=='none'){ const at=cat.querySelector('.fh-crowd'); if(at) cat.insertBefore(b.content.firstChild,at); else cat.appendChild(b.content.firstChild); }   /* right under the package cards */
    else { const top=box.querySelector(':scope > .r3-pghd')||box.firstElementChild; if(top) top.after(b.content.firstChild); }
  }
  if(!cat||cat.hidden||cat.style.display==='none'||!isCaterer(s)) return;
  const kids=[...box.children].map(n=>({n,k:kind(n),hidden:n.hidden||n.style.display==='none'}));
  if(!packagesFirst(kids)) return;
  const anchor=box.querySelector(':scope > .r3-pghd')||null;
  if(anchor) anchor.after(cat); else { const first=box.querySelector(':scope > .fh-cook'); if(first) box.insertBefore(cat,first); }
}
const _SV=window.StallView;
if(typeof _SV==='function'){
  window.StallView=function(id){
    const s=DB.stall(id), R=window.R3;
    if(s&&isCaterer(s)&&R&&!R.keepSnap&&!(R.pageSnap&&R.pageSnap.id===id)) R.keepSnap='half';
    const v=_SV(id);
    if(!v||!s||!v.querySelector) return v;
    try{ apply(v,s); }catch(e){ console.warn('hood-fast',e); }
    return v;
  };
}
const _AS=window.autoSection;
if(typeof _AS==='function'){ window.autoSection=function(d){ const r=_AS(d); try{ return label(r,DB.stall(d.stallId)); }catch(e){ return r; } }; }
/* the whole package card is the Book button: one tap anywhere on it opens the request form (the carousel swipe never fires a click) */
if(typeof document!=='undefined') document.addEventListener('click',e=>{ const c=e.target.closest&&e.target.closest('.fh-cat [data-pid]'); if(!c||e.target.closest('button,a,input,select,textarea')) return;
  const cat=c.closest('.fh-cat'), sid=cat&&cat.dataset.stall, pid=c.dataset.pid; if(!sid||!pid||c.classList.contains('gone')||typeof bookOpen!=='function') return; bookOpen(sid,pid,c); });
window.HoodFast={isCaterer,wantsQuote,label,packagesFirst};
if(typeof module!=='undefined') module.exports={isCaterer,wantsQuote,label,packagesFirst};
})();
