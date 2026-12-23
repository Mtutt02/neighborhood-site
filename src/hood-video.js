/* Video-first store pages (K tg 16575/16569: a store page is the business's website, and a store with a cover video shows it).
   core.js carries s.coverVideo (https .mp4/.webm cover) and package.video (products.video_url). Both are muted, looping and silent
   until the diner is looking at them: package clips play only while on screen. A clip that fails to load falls back to the photo. */
(function(){
const qa=(sel,r)=>[...(r||document).querySelectorAll(sel)];
const still=()=>window.matchMedia&&matchMedia('(prefers-reduced-motion:reduce)').matches;
function cover(v,s){
  const inside=v.querySelector('.inside'), img=inside&&inside.querySelector(':scope > img'); if(!inside||!img||!s.coverVideo||inside.querySelector('.hv-cover')) return;
  const m=document.createElement('video'); m.className='hv-cover'; m.src=s.coverVideo; m.poster=img.getAttribute('src')||''; m.muted=true; m.defaultMuted=true; m.loop=true; m.playsInline=true; m.autoplay=!still(); m.preload='auto'; m.setAttribute('aria-label',s.name+' video'); m.setAttribute('muted','');
  m.addEventListener('error',()=>m.remove()); m.addEventListener('loadeddata',()=>inside.classList.add('hv-on'),{once:true});
  img.after(m); if(!still()) m.play().catch(()=>{});
}
function clips(v){
  const list=qa('video.hv-clip',v); if(!list.length) return;
  list.forEach(c=>{ c.muted=true; c.addEventListener('error',()=>{ const p=c.closest('.fh-pic'); if(c.poster&&p){ const im=document.createElement('img'); im.src=c.poster; im.alt=''; im.loading='lazy'; im.draggable=false; c.replaceWith(im); } else c.remove(); },{once:true}); });
  if(still()||!window.IntersectionObserver) return;
  const io=new IntersectionObserver(es=>es.forEach(e=>{ if(!e.target.isConnected){ io.unobserve(e.target); return; } if(e.isIntersecting) e.target.play().catch(()=>{}); else e.target.pause(); }),{threshold:.35});
  list.forEach(c=>io.observe(c));
}
const _SV=window.StallView;
window.StallView=function(id){
  const v=_SV(id), s=DB.stall(id);
  if(!v||!s||!v.classList) return v;
  try{ cover(v,s); }catch(e){ console.warn('hood-video',e); }
  const a=v._after; v._after=function(view){ if(a) a.call(this,view); try{ cover(view,s); clips(view); }catch(e){ console.warn('hood-video',e); } };
  return v;
};
})();
