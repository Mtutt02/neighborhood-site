/* A store page renders FROM the owner's settings: stores.storefront_sections (SRVD "Edit my Neighborhood storefront").
   The list holds the sections the owner SHOWS, in order, from {packages, shop, feed, menu}; a key that is not in the list is hidden.
   null / empty / unknown keys = the default page, untouched. Wraps StallView after hood-video.js; pure helpers are exported for tests/sections.test.mjs. */
(function(){
const KEYS=['packages','shop','feed','menu'];
/* what core.js hands us (s.sections): the owner's ordered, de-duplicated, known keys, or null for "no choice made" */
function normalize(raw){
  if(!Array.isArray(raw)) return null;
  const out=raw.filter((k,i,a)=>KEYS.includes(k)&&a.indexOf(k)===i);
  return out.length?out:null;
}
/* groups: [{key, n}] in page order -> {order:[keys to show, in order], hide:[keys]}; groups not on the page are ignored */
function plan(sections,present){
  const want=normalize(sections); if(!want) return null;
  const have=KEYS.filter(k=>present.includes(k));
  return {order:want.filter(k=>have.includes(k)), hide:have.filter(k=>!want.includes(k))};
}
const keyOf=n=>{
  if(!n||n.nodeType!==1) return '';
  const c=n.classList;
  if(c.contains('fh-cat')) return 'packages';
  if(c.contains('fh-social')) return 'feed';
  if(c.contains('fh-srvd')) return 'shop';
  return '';
};
function apply(view,s){
  const sec=s&&s.sections; if(!sec) return;
  const box=view.querySelector('.r3-fw')||view.querySelector('.px'); if(!box) return;
  const kids=[...box.children], groups={packages:[],shop:[],feed:[],menu:[]};
  /* menu = from the "On the menu" sign up to the next other section; a catering-only page has no menu block */
  let inMenu=false;
  kids.forEach(n=>{
    const k=keyOf(n);
    if(k){ inMenu=false; groups[k].push(n); return; }
    if(n.matches&&n.matches('.sign[data-menu-for]')) inMenu=true;
    if(inMenu&&!n.matches('div[style*="height:130px"]')) groups.menu.push(n);
  });
  const present=KEYS.filter(k=>groups[k].length), p=plan(sec,present); if(!p) return;
  const tail=kids.find(n=>n.matches&&n.matches('div[style*="height:130px"]'))||null;
  p.hide.forEach(k=>groups[k].forEach(n=>{ n.hidden=true; n.style.display='none'; }));
  if(p.hide.includes('feed')) view.querySelectorAll('.r3-kt').forEach(n=>{ n.hidden=true; n.style.display='none'; });
  p.order.forEach(k=>groups[k].forEach(n=>box.insertBefore(n,tail)));
}
const _SV=window.StallView;
if(typeof _SV==='function'){
  window.StallView=function(id){
    const v=_SV(id), s=DB.stall(id);
    if(!v||!s||!s.sections||!v.querySelector) return v;
    try{ apply(v,s); }catch(e){ console.warn('hood-sections',e); }
    return v;
  };
}
window.HoodSections={normalize,plan};
if(typeof module!=='undefined') module.exports={normalize,plan};
})();
