/* ============================================================
   MUNCHOR r3 · SERVING VESSELS (r3-vessel.js). Loads before r3-menu.js. (hub #1228, Kennedy tg 9448)
   The walk-in counter used to put every dish on a plate. "We can't just do plates": a $25 Thanksgiving pan, a lunch
   box, a grazing board and a plated dinner are different things. This picks the container a dish is really sold in and
   draws it from real rendered layers (r3-vessel-data.js + img/vessel/<kind>-*.webp):
       base  = the empty vessel     open  = alpha mask of where food shows     shade = the rim's shadow on that spot (multiply)
       rim   = the vessel without the opening, drawn on top of the photo so the food sits IN the container.
   The dish's own photo goes inside. No photo: the empty matching vessel + a small "Photo coming" tag.
   When a store's own photo already shows its container (a boxed board, cups), that photo is shown as it is, framed like the
   container ("asis") instead of being put inside a second one. Nothing here is generated: renders are ours, photos are theirs.
   Pure display: reads the dish row loadLive() already fetched; no network, nothing written, no new input trusted.
   ============================================================ */
"use strict";
(function(){
const D=window.R3V_DATA||{};
const BASE='/img/vessel/', V='?v=r3v-7';
const KINDS=['plate','bowl','hotel_pan','foil_half','foil_full','clamshell','kraft_box','grazing_board','grazing_table','cup','tray','hplate','hbowl'];
const LABEL={plate:'plate',bowl:'bowl',hotel_pan:'steel hotel pan',foil_half:'half foil pan',foil_full:'full foil pan',clamshell:'to-go box',kraft_box:'lunch box',grazing_board:'grazing board',grazing_table:'grazing table',cup:'cup',tray:'catering tray'};
const SIZE={plate:156,bowl:156,cup:132,clamshell:150,kraft_box:140,foil_half:140,foil_full:124,hotel_pan:124,tray:130,grazing_board:132,grazing_table:112,hplate:156,hbowl:156};   /* css px height on the counter; width = height x aspect (never wider than the phone) */

/* ---------- owner / admin override: the kitchen's real container. Keyed by store id, then the first rule whose pattern matches the dish name.
   A value is a kind, or {asis:'rect'|'round'} = "their photo already shows the container: show the photo as it is", or {kind,asis,float}. ---------- */
const OVR=Object.assign(Object.create(null),{
  /* Bull & Brie (Kennedy 11-21: grazing table floating). Boxes and cups are shot in the real acrylic box / clear cup: show their photo as is. */
  'bb0b1e00-2026-4a24-9e01-d0bcc0a1b21e':{float:true,rules:[
    [/grazing table/i,'grazing_table'],
    [/\bboard\b/i,{kind:'grazing_board',asis:'rect'}],   /* their photo IS the finished board in its box: show it as is; no photo = our walnut board */
    [/\bcup\b|\bcups\b/i,{asis:'round'}],
    [/\bbox\b/i,{asis:'rect'}],
    [/brie|strawberr/i,'plate'],
    [/gift/i,'kraft_box']]},
  /* Hapi HibachiSD (Kennedy 11-25: "this is what it should look like"). Every Hapi photo is shot in the kitchen's own black take-out
     container (round bowl, rectangular tray), so show the photo as it is instead of seating a tray inside our white plate. */
  '402c3c81-397b-ae62-84c9-c5518bf34dfb':{rules:[
    [/\bplate\b/i,{kind:'plate',asis:'rect'}],
    [/\btea\b|\bwater\b/i,'cup'],
    [/./,{kind:'bowl',asis:'round'}]]},
  /* Jen Creates LLC (caterer; one holiday dinner at $25, no photo): sold by the pan */
  '68f65ddb-9e1b-491a-8079-ce0f8ef51a3b':{rules:[[/thanksgiving/i,'foil_half']]}
});

/* ---------- name / category / description rules, first hit wins. Name matters most; a description only breaks ties. ---------- */
const has=(re,t)=>re.test(t);
function menuName(d,s){ const m=s&&d&&d.menuId&&(s.menus||[]).find(x=>x&&x.id===d.menuId); return String((m&&m.name)||'').toLowerCase(); }
function guess(d,s){
  const name=String(d.name||''), sec=String(d.section||''), desc=String(d.desc||''), nm=(name+' '+sec).toLowerCase(), all=(name+' '+sec+' '+desc).toLowerCase(), c=d.priceCents||0;
  const mn=menuName(d,s);   /* the kitchen's own menu / category name (Hapi: "Hibachi Plates HH", "Hibachi Bowls"): products.category is often empty, the menu is what the owner filed the dish under */
  if(/\bgrazing (table|station|bar)\b|\bdessert table\b/.test(nm)) return 'grazing_table';
  if(/\bgrazing\b|\bcharcuterie\b|\bboard\b/.test(nm)) return 'grazing_board';
  if(/\b(hotel|steam ?table|chafing|chafer)\b/.test(all)&&/\b(pan|tray|dish)\b/.test(all)) return 'hotel_pan';
  if(/\b(pan|pans|tray|trays)\b/.test(nm)&&!/\bpan (de|con|dulce|frito)\b|\bpan-?(fried|seared|roasted)\b|\bpanini|\bpancake|\bpanzerotti/.test(nm)){
    if(/\b(half|small|short|mini|medium|1\/2)\b/.test(nm)) return 'foil_half';
    if(/\b(full|large|big|long|party|catering|\d+[- ]pan)\b/.test(nm)) return 'foil_full';
    if(/\btray\b/.test(nm)&&!/\bpan\b/.test(nm)) return 'tray';
    return 'foil_half';
  }
  if(/\bcatering\b/.test(nm)&&/\b(special|package|pack|per (person|guest))\b/.test(nm)) return 'foil_full';
  if(/\b(serves|feeds)\s*(approx\.?\s*)?(\d+)/.test(all)){ const n=+(all.match(/\b(?:serves|feeds)\s*(?:approx\.?\s*)?(\d+)/)||[])[1]; if(n>=8) return 'foil_full'; }
  if(/\bplatter\b/.test(nm)&&c>=8000) return 'tray';
  if(/\b(party|family|big|tailgate|taquiza|brunch pickup) (pack|package|platter|special|function|feast)\b|\bfeast\b/.test(nm)&&c>=9000) return 'foil_full';
  if(!/\b(loaf|bread|sourdough)\b/.test(nm)&&/\b(sandwich|sandwiches|sub|hoagie|wrap|wraps|panini|po'?boy|grilled cheese|lunch box|box lunch|bento|sammie)\b/.test(nm)) return 'kraft_box';
  if(/\b(meal prep|to-?go|togo|takeout|take-out|clamshell|combo box|snack box)\b|\bbox\b/.test(nm)) return 'clamshell';
  if(/\bcups?\b/.test(nm)&&!/\bcupcake|\bwith (a |an )?(cup|drink)|\band (a )?drink/.test(nm)) return 'cup';
  if(name.length<=42&&!/[,+&]|\bwith\b|\bincludes?\b/i.test(name)&&/\b(lemonade|sweet tea|iced tea|juice|smoothie|shake|milkshake|latte|coffee|horchata|sorrel|soda|punch|drink|slushie|tea)\b/.test(nm)&&!/\bcupcake|\bwith (a |an )?(drink|soda|tea)|\band (a )?drink|\b(flan|cake|pudding|pie|cookie|cheesecake|ice cream|banana|cobbler)\b/.test(nm)&&!/\b(plate|dinner|combo|wings|sandwich)\b/.test(nm)) return 'cup';
  if(/\b(bowl|bowls|soup|stew|gumbo|chili (bowl|soup)|ramen|pho|poke|salad|oatmeal|grits|porridge|congee|curry|chowder)\b/.test(nm)) return 'bowl';
  if(/\bplates?\b/.test(nm)) return 'plate';
  /* the name says nothing about the vessel: the menu it sits in decides (Plates menu = plates, Bowls menu = bowls), except for things that are never served in either */
  if(!/\b(wings?|rolls?|edamame|sauces?|dips?|sides?|fries|snacks?|spices?|water|extras?)\b/.test(nm)){
    if(/\bbowls?\b/.test(mn)) return 'bowl';
    if(/\bplates?\b/.test(mn)) return 'plate';
  }
  return 'plate';
}

/* ---------- the pick. Memoised on the dish object; never throws, never returns an unknown kind. ---------- */
function pick(d,s){
  if(d&&d.__v) return d.__v;
  let k=null, fl=false;
  const o=s&&OVR[s.liveId||s.storeId||s.id&&String(s.id).replace(/^live_/,'')];
  if(o){ fl=!!o.float; const r=o.rules.find(x=>x[0].test(String(d.name||''))); if(r){ const v=r[1]; if(typeof v==='string') k=v; else { k=v.kind||null; if(v.float!=null) fl=!!v.float; } } }
  if(!k) k=guess(d,s);   /* K 12-07 tg 13159/13179: a dish is ALWAYS the dish in its container render; the old "show their photo as it is" (asis) picks are ignored */
  if(!k) k='plate';
  if(KINDS.indexOf(k)<0) k='plate';
  const art=k==='bowl'?'hbowl':(s&&s.window&&k==='plate')?'hplate':k;   /* K 12-07 tg 13179: there is no other bowl render, so every store's bowl is the hbowl container (it was a flat photo before) */   /* the face-on plate and bowl renders belong to the "at the window" stall (Hapi) only: every other store keeps the v33 plate and the old bowl fallback (Marlowe 11-25, Kennedy asked about Hapi) */
  const r={kind:k,art:art,asis:null,float:fl||k==='grazing_table',ready:!!D[art]};
  if(d) d.__v=r; return r;
}
const kindOf=(d,s)=>pick(d,s).kind, artOf=(d,s)=>pick(d,s).art;

/* ---------- html ---------- */
const esc=t=>String(t==null?'':t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeUrl=u=>/^(https:\/\/|\/(?![\/\\\t\r\n]))/i.test(String(u||''))?u:'';
const px=(k,h)=>`--h:${h||SIZE[k]||150}px;--ar:${(D[k]||{ar:1}).ar}`;
function layers(k,photoUrl,alt){
  const m=D[k]; if(!m) return '';
  const [x,y,w,h]=m.open, z=m.zoom||1, u=n=>`${BASE}${k}-${n}.webp${V}`;   /* zoom > 1 crops the photo's own container edge (a takeout tray, a black bowl) so only the food sits in the opening */
  const ph=photoUrl?`<span class="r3v-ph" style="-webkit-mask-image:url(${u('open')});mask-image:url(${u('open')})"><img src="${esc(photoUrl)}" alt="${esc(alt||'')}" draggable="false" decoding="async" data-ph="big" style="left:${x-(z-1)/2*w}%;top:${y-(z-1)/2*h}%;width:${w*z}%;height:${h*z}%"></span><img class="r3v-shade" src="${u('shade')}" alt="" draggable="false" style="-webkit-mask-image:url(${u('open')});mask-image:url(${u('open')})">`:'';
  return `<img class="r3v-base" src="${u('base')}" alt="" draggable="false" decoding="async">${ph}${photoUrl?`<img class="r3v-rim" src="${u('rim')}" alt="" draggable="false" decoding="async">`:''}`;
}
const logoSrc=s=>s&&!s.logoBad?safeUrl(s.logo):'';
/* the big vessel on the counter, or a smaller one for a list/card. kind in data-v so a failed photo can be swapped for the empty vessel. */
function big(d,s,o){
  o=o||{}; if(d.vesselBad) return ''; const p=pick(d,s), k=p.kind, a=p.art, ph=d.photoBad?'':safeUrl(d.photo);
  if(!p.ready) return '';   /* no render for this kind yet: the caller shows the old plate */
  const lg=ph?'':logoSrc(s), src=ph||lg;   /* K 12-05 tg 12613: no dish photo = the store's LOGO in the plate, not an empty one */
  return `<span class="r3v k-${k}${a!==k?' k-'+a:''}${p.float?' fl':''}${src?'':' empty'}${lg?' lg':''}" data-v="${k}" style="${px(a,o.h)}">${layers(a,src,d.name)}${src?'':'<span class="r3v-soon">Photo coming</span>'}</span>`;
}
/* an empty vessel for a missing / broken photo (list thumb, dish card); no text on a plate, a quiet tag instead */
function empty(d,s,sm){
  const p=pick(d,s), k=p.kind, a=p.art; if(!D[a]) return '';
  const lg=logoSrc(s); if(lg) return `<span class="r3v k-${k}${a!==k?' k-'+a:''} lg ${sm?'sm':'md'}" data-v="${k}" style="${px(a,sm?44:96)}">${layers(a,lg,d&&d.name)}</span>`;
  return `<span class="r3v k-${k}${a!==k?' k-'+a:''} empty ${sm?'sm':'md'}" data-v="${k}" style="${px(a,sm?44:96)}"><img class="r3v-base" src="${BASE}${a}-base.webp${V}" alt="" draggable="false" decoding="async">${sm?'':'<span class="r3v-soon">Photo coming</span>'}</span>`;
}
/* warm the next dishes' vessel images */
const warm={}; function preload(k){ if(!D[k]||warm[k]) return; warm[k]=1; ['base','rim','open','shade'].forEach(n=>{ const i=new Image(); i.src=`${BASE}${k}-${n}.webp${V}`; }); }

window.R3Vessel={pick,kind:kindOf,art:artOf,label:k=>LABEL[k]||'plate',big,empty,preload,guess,KINDS,ready:k=>!!D[k]};
})();
