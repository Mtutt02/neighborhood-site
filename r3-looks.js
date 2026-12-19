/* r3-looks.js: every stall its own identity (hub #1228, Kennedy tg 9451, 2026-11-21).
   1) six stall fronts (wood, tile, neon, brick, pastel, buffet) next to the seven older hall finishes;
   2) a real sign on every front: the kitchen's own logo when it has one, else its name set as a wordmark with a monogram, in a material that fits the front;
   3) which front a kitchen gets: the owner's pick wins (core.js pickedLook), else by what it cooks (autoRank); next-door stalls never repeat (spreadLooks, courtBays).
   Logo URLs come from the database: only https, run through new URL() and esc() before they touch markup. */
const STALL_LOOKS={
  /* sign = [x0,y0,x1,y1] of the blank panel in the finished render (sign.json from the renderer), as fractions of the picture.
     standin = the older front shown (with that front's own sign rect, FCSIGN) until the design's own render is listed in STALL_READY */
  wood:  {label:'Market wood',    sign:[0.178,0.14,0.822,0.272], standin:'counter',   room:false},
  tile:  {label:'White tile',     sign:[0.178,0.14,0.822,0.272], standin:'counter_b', room:false},
  neon:  {label:'Black steel',    sign:[0.178,0.14,0.822,0.272], standin:'grill',     room:false},
  brick: {label:'Brick + chalk',  sign:[0.178,0.145,0.822,0.26], standin:'cart',      room:false},
  pastel:{label:'Bakery case',    sign:[0.178,0.17,0.822,0.285], standin:'sweets',    room:false},
  buffet:{label:'Catering line',  sign:[0.16,0.145,0.84,0.26], standin:'cart_b',    room:false}
};
/* designs whose own front render is shipped in /img/3d/fc-slice-<key>.webp: flip a key to true the same commit the file lands */
const STALL_READY={wood:1,tile:1,neon:1,brick:1,pastel:1,buffet:1};
const LOOK_KEYS=Object.keys(STALL_LOOKS);
/* the looks a kitchen may get automatically, best first. Bakery cases are for bakers and buffet lines for caterers only: a BBQ spot never gets a pastry stall (owner, 2026-11-02) */
const LOOK_RANK={
  sweets:['pastel','tile','wood'], catering:['buffet','tile','wood','brick'], bbq:['brick','wood','neon'], asian:['neon','tile','wood'], healthy:['tile','wood','brick'],
  other:['wood','tile','brick','neon']
};
const hasLook=k=>Object.prototype.hasOwnProperty.call(STALL_LOOKS,k);
/* the look a stall shows: the one the street walk gave it, else (a direct link, before any street was drawn) its best automatic look, else the front it always had */
function lookKey(s){ if(!s) return ''; if(s._look) return s._look; if(autoLookOK(s)) return autoRank(s)[0]; return s.stall||''; }
/* the front picture on the street: the design's own render once it is listed in STALL_READY, else the older front it stands in for */
function sliceKey(s){ const k=lookKey(s); return hasLook(k)&&!STALL_READY[k]?STALL_LOOKS[k].standin:k; }
/* the picture used inside ("walk up"): its own render if the design has one, else the nearest older counter */
function roomKey(s){ const k=lookKey(s); return hasLook(k)&&!STALL_LOOKS[k].room?STALL_LOOKS[k].standin:k; }
/* a kitchen takes an automatic look only if nobody chose one for it: live indie stall in the hall, no owner pick, no custom build */
function autoLookOK(s){ return !!(s&&s.live&&s.kind==='indie'&&(s.place||'hall')==='hall'&&!s.picked&&!s.premium&&!s.concept); }
function lookClass(s){
  const st=foodStyle(s), nm=String(s.name||'').toLowerCase(), ty=(s.types||[]).join(' ').toLowerCase();
  if(/caterer|private_chef|event_pro/.test(ty)||/cater/.test(nm)) return 'catering';
  if(st==='Sweets & bakery') return 'sweets';
  if(st==='BBQ & grill'||st==='Burgers & wings') return 'bbq';
  if(st==='Asian') return 'asian';
  if(st==='Healthy') return 'healthy';
  return 'other';
}
function autoRank(s){
  const c=lookClass(s); let r=LOOK_RANK[c];
  if(c==='other'){ const h=hashOf(s.id||s.name)%r.length; r=r.slice(h).concat(r.slice(0,h)); }   /* so the unspecified kitchens spread over four fronts instead of one */
  return r;
}
/* walk the stalls in the order they stand: each automatic stall takes its best look that is not the one beside it (before, or a fixed look after) */
function spreadLooks(list){
  let prev='', prev2='';
  list.forEach((s,i)=>{
    if(!s) return;
    if(!autoLookOK(s)){ prev2=prev; prev=lookKey(s); return; }
    const nx=list[i+1], nxk=nx&&!autoLookOK(nx)?lookKey(nx):'', rank=autoRank(s);
    const best=lookClass(s)!=='other'&&rank[0]!==prev&&rank[0]!==nxk?rank[0]:'';   /* a caterer gets the catering line even two doors from another one; neighbours still never match */
    const k=best||rank.find(x=>x!==prev&&x!==prev2&&x!==nxk)||rank.find(x=>x!==prev&&x!==nxk)||rank.find(x=>x!==prev)||rank[0];
    s._look=k; prev2=prev; prev=k;
  });
}
const httpsLogo=u=>{ try{ const x=new URL(String(u||'')); return x.protocol==='https:'?x.href:''; }catch(e){ return ''; } };
const NEON_INK=['#ff4fa3','#38e8ff','#ffb020','#9dff4f','#ff6a3d','#b98cff'];
/* what the sign says: the name without a "(...)" aside or a trailing LLC/Inc, so it reads at 390px; the full name stays in aria-label */
const signName=n=>{ const t=String(n||'').replace(/\s*\([^)]*\)/g,'').replace(/[,\s]+(LLC|L\.L\.C\.|Inc\.?)$/i,'').replace(/\s+/g,' ').trim(); return t.length>=3?t:String(n||'').trim(); };
/* glyph width per skin (share of the font size), so the CSS can fit one line or two into the panel without an ellipsis */
const SIGN_FIT={wood:.68,tile:1,neon:.52,brick:.52,pastel:.6,buffet:1,plaque:.62};
/* the sign: the logo (or a monogram) and the name, as the physical sign this look would have. Positioned over the blank panel of the render. */
function stallSign(s,{small=false}={}){
  const key=lookKey(s), L=hasLook(key)?STALL_LOOKS[key]:null, own=L&&STALL_READY[key], b=own?L.sign:(Object.prototype.hasOwnProperty.call(FCSIGN,L?L.standin:key)?FCSIGN[L?L.standin:key]:null);
  if(!b||s.premium) return '';
  const logo=httpsLogo(s.logo), full=String(s.name||'').trim()||'Your Name Here', name=signName(full), skin=L?key:'plaque';
  const ink=NEON_INK[hashOf(s.id||s.name)%NEON_INK.length], lines=name.length>11&&/\s/.test(name)?2:1;
  const mark=logo
    ?`<i class="blogo"><img src="${esc(logo)}" alt="" loading="lazy" draggable="false" onload="if(this.naturalWidth>1.25*this.naturalHeight||this.naturalHeight>1.25*this.naturalWidth)this.classList.add('fit')" onerror="this.parentNode.className='bmono';this.parentNode.textContent=this.dataset.m;this.remove()" data-m="${esc(initials(name))}"></i>`
    :`<i class="bmono" aria-hidden="true">${esc(initials(name))}</i>`;
  return `<span class="boardname sg sg-${skin}${small?' sm':''}${lines>1?' two':''}${logo?' haslogo':''}" data-ink="${esc(key)}" role="img" aria-label="${esc(full)}" style="left:${b[0]*100}%;top:${b[1]*100}%;width:${(b[2]-b[0])*100}%;height:${(b[3]-b[1])*100}%;--n:${Math.max(6,name.length)};--lw:${Math.max(4,...name.split(' ').map(x=>x.length))};--w:${SIGN_FIT[skin]||.6};--b:${esc(s.brand||'#15120f')};--nc:${ink}">${mark}<span class="bn">${esc(name)}</span></span>`;
}
