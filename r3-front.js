/* ============================================================
   MUNCHOR r3 · ONE PLATE ON THE FRONT (r3-front.js). Loads after r3-menu.js. (hub #1228, Kennedy tg 10315, 2026-11-25)
   "Put one of their plates on the front, a pan or whatever they make, just one thing, then See more."
   Each Indie Kitchens stall (the swipe street) shows ONE real item that kitchen sells, IN the container it is sold in (r3-vessel.js: plate, bowl, cup, box, pan),
   (round 5, tg 10550: the vessel is the one the cook's photo shows: compartment plate, foil pan, to-go box, bowl, cup or plate; see VK), standing face-on on the counter with a THIN rim and the food filling the well (round 4, tg 10520: round 3's bare photo card was rejected, round 2's thick white rim too), with a small tag (name + price) and "See more" that opens the stall's menu. Round 3 also shows how far the kitchen is from you
   ("2.3 mi") on the front and on the card below it, from the location the visitor already set (near.js Near.reach); no location = nothing is added.
   THE PICK (plain and stable): the first item in menu order (the stall's own live menu page, the same order the menu counter opens on)
   that is in stock, priced and has a real photo on our storage; a drink, sauce or side is passed over while a main exists.
   No such item = the stall is left exactly as it is. No owner "featured" field is loaded today, so none is used.
   Pure display: reads the rows loadLive() already fetched; the only extra request is the same public storage photo (sized by the
   storage image endpoint, ~40 KB instead of ~600 KB). Nothing is written. Flag frontPlate (r3-flags.js); OFF = the live street.
   Only the stall in front and the one each side are built (IntersectionObserver); the rest cost nothing.
   EMPTY COUNTERS (K tg 11170, 2026-11-29): a stall with no dish photo shows ITS OWN LOGO in the same thin-rim plate (the kitchen's uploaded logo on our storage, never a made-up picture) with "N on the menu" and See more;
   a stall with neither gets a MONOGRAM plate (K tg 11185): its initials, drawn in the colours and type of the monogram on its OWN sign (read from that sign), in the same thin-rim plate; typography only, nothing generated.
   R3Front.tier(s) = 0 dish photo, 1 logo, 2 monogram, 3 not a plate stall: the street order (views.js byNear) is open kitchens first, each by tier, then closed, then coming soon.
   ============================================================ */
"use strict";
(function(){
if(!window.R3||!R3.on('r3')||!R3.on('frontPlate')||typeof window.Court!=='function'||!window.R3Vessel) return;
const RV=window.R3Vessel, qs=(s,r=document)=>r.querySelector(s), qa=(s,r=document)=>[...r.querySelectorAll(s)];
/* only our own storage may supply a photo here: the page's CSP lets any https image in, this does not */
const STORE=(typeof LIVE!=='undefined'&&LIVE.url?LIVE.url:'https://ubqtmlgvcyqjvdzljslh.supabase.co').replace(/\/+$/,'');
const MEDIA='/storage/v1/object/public/media/';   /* the dish-photo bucket only (second reader, 11-25): not every public file on our host */
/* the photo URL, parsed and rebuilt from origin + path, or '': our storage origin, the media bucket, no userinfo, no encoded slashes; dot segments are collapsed by the parser, so a path that climbs out of the bucket fails the prefix test.
   Real file names hold ' and ( ) (sellerpic-...-Grandma's Mac & Cheese...): they are fine, every use goes through esc() or an encoded path. */
const clean=u=>{ try{ if(typeof u!=='string'||u.length>600) return ''; const x=new URL(u); return x.origin===STORE&&!x.username&&!x.password&&x.pathname.startsWith(MEDIA)&&!/%2f|%5c|%00/i.test(x.pathname)?x.origin+x.pathname:''; }catch(e){ return ''; } };
const okPhoto=u=>!!clean(u);
const sized=(u,w)=>STORE+'/storage/v1/render/image/public/media/'+clean(u).slice(STORE.length+MEDIA.length)+'?width='+w+'&quality=70&resize=contain';   /* resize=contain keeps the photo's own shape: without it the endpoint cuts every photo to a 640x600 centre crop (found 11-26) */
/* what is not "the thing they make": drinks, sauces, sides, extras, fees (by name or section; no owner "featured" field exists yet, so this is a name rule and can miss). Only skipped while a main exists. */
const EXTRA=/\b(drinks?|beverages?|sodas?|water|juices?|lemonades?|tea|coffee|sauces?|dips?|dressings?|sides?|add[- ]?ons?|extras?|toppings?|utensils?|napkins?|tips?|fees?|gift\s*(card|wrap)|donations?|collards?|greens|slaw|fries|cornbread|candied yams|green beans|baked beans)\b/i;
/* where the counter top is on each stall front, as fractions of the 900x1200 render (x centre, y of the counter top the dish stands on), how wide a plate is
   (share of the stall's width), and the stall's light: sh = shadow colour (the wall behind, the counter), hl = the highlight on the rim, bn = warm light bounced up from a glowing counter front (neon slats, brick, wood). One table, so every kitchen's dish is lit and scaled like its stall.
   Counter heights measured on the six 900x1200 hall renders (read off a 2% grid). Round 4 (tg 10520): dishes stand FACE-ON in their vessel again, as on the walk-in page. */
const LOOK={
  wood:{x:.5,y:.682,w:.44,sh:'46,26,10',hl:'255,228,186',bn:'255,200,140'}, tile:{x:.5,y:.682,w:.44,sh:'22,34,42',hl:'236,246,250'}, neon:{x:.5,y:.690,w:.44,sh:'0,0,0',hl:'255,172,112',bn:'255,150,80'},
  brick:{x:.5,y:.681,w:.44,sh:'38,14,6',hl:'255,200,150',bn:'255,160,100'}, pastel:{x:.5,y:.680,w:.44,sh:'86,46,58',hl:'255,242,240'}, buffet:{x:.5,y:.680,w:.44,sh:'26,20,16',hl:'255,236,204'}
};
/* visual width of each vessel against a plate (its drawn content, not its canvas); boxes and pans are stood up the same way, food visible */
const SCALE={tray_dark:.9,divided:1.04,divided_dark:1.04,plate:1,bowl:1,cup:1,clamshell:.92,kraft_box:.96,foil_half:1.08,foil_full:1.16,hotel_pan:1.16,tray:1.16,grazing_board:1.12,grazing_table:1.2};
/* where each vessel's drawn content sits in its layer canvas (x0,x1,y0,y1 as fractions): the dish is cropped to this, so a plate and a box are sized by what you see */
const BB={tray_dark:[.024,.976,.028,.972],divided:[.024,.976,.028,.972],divided_dark:[.024,.976,.028,.972],plate:[.039,.961,.044,.956],bowl:[.011,.989,.011,.989],cup:[.039,.961,.039,.961],clamshell:[.192,.808,.031,.978],kraft_box:[.131,.869,.037,.963],foil_half:[.039,.961,.06,.94],foil_full:[.039,.961,.052,.948],hotel_pan:[.039,.961,.052,.948],grazing_board:[.039,.961,.087,.913]};
/* THIN RIM (round 4, tg 10520: round 2's rim was a thick white ring, 14% of the plate; this one is 6%): the round vessels (plate, bowl, cup) come from tools/art/thin-rim.py, which takes the same layers as the walk-in vessels and
   opens the well out to ~88% of the diameter, leaving a thin lip with a soft shadow where the rim meets the food. open = where the food shows (% of the layer canvas). Boxes and pans already have thin walls and use the vessel kit's own layers. */
const THIN={plate:{ar:1,open:[9.28,9.28,81.16,81.16]},bowl:{ar:1,open:[6.84,6.84,86.04,86.04]},cup:{ar:1,open:[9.53,9.53,80.67,80.67]}};
/* ROUND 5 (tg 10550: "the vessel must MATCH what the photo shows"): the vessel is chosen per dish by reading the cook's photo once (VK, keyed like FOCUS by the photo's file-name start), never by the dish name:
   divided = the 3-compartment takeout plate (main + two sides; white foam or black plastic as in the photo), foil_half / foil_full = a foil pan (crab legs, egg rolls, a half pan of mac), clamshell = the white to-go box,
   bowl = a deep dish of sauce or pasta, cup = Bull & Brie's cups, plate = a plated dish that sits on a plate. A photo with no entry here falls back to the walk-in's name rules (r3-vessel.js), as in round 4.
   tray_dark = the black takeout tray with one floor (a taco in its holder). tools/art/divided.py bakes the compartment plate and the tray: comps = the three floors (side A, side B, main) as % of the layer canvas. */
const DIV={"divided":{"ar":1.2,"open":[0,0,100,100],"comps":[[8.17,9.8,38.53,29.9],[53.31,9.8,38.53,29.9],[8.17,47.63,83.67,42.57]]},"divided_dark":{"ar":1.2,"open":[0,0,100,100],"comps":[[8.17,9.8,38.53,29.9],[53.31,9.8,38.53,29.9],[8.17,47.63,83.67,42.57]]},"tray_dark":{"ar":1.2,"open":[0,0,100,100],"comps":[[8.17,9.8,83.67,80.4]]}};
const VK=[['bb-cups','cup'],['sellerpic-cheflex-kels-lunch','clamshell'],['sellerpic-domonessa','foil_half'],['sellerpic-pretty-girlz','divided_dark'],['sellerpic-relly-s-kitchen-salmon','divided_dark'],['sellerpic-riri-s','foil_full'],['sellerpic-lucy-mae','foil_half'],['sellerpic-legacy-grindz','foil_half'],['sellerpic-the-lunch-lady','tray_dark'],['sellerpic-troy-brown','bowl'],['sellerpic-mula-s','plate'],['sellerpic-kandi-sweetz','divided'],['sellerpic-crystalds','foil_half'],['sellerpic-the-soul-spot','divided'],['sellerpic-unforgettableeprepd','divided_dark'],['sellerpic-chef-d3','divided_dark'],['sellerpic-kitchen-butlers','bowl'],['sellerpic-niecytakeouts','divided'],['sellerpic-ellie-s','plate'],['sellerpic-munch-nyc','clamshell'],['sellerpic-yasshakur','bowl'],['sellerpic-kwee-s','foil_full']];
/* the food in each compartment of a divided plate: [file-name start, side A (top left), side B (top right), main (below)], each [x,y,w,h] as fractions of the photo, read off the cook's own photo (the sides and the main as the photo shows them); no entry = the photo's top left, top right and bottom */
const DIVSRC=[['sellerpic-pretty-girlz',[.02,.05,.30,.45],[.30,.04,.50,.38],[.05,.52,.88,.46]],['sellerpic-relly-s-kitchen-salmon',[0,0,.50,.40],[.52,0,.42,.35],[.10,.40,.85,.58]],['sellerpic-kandi-sweetz',[0,0,.50,.45],[.52,0,.45,.35],[.12,.40,.86,.58]],['sellerpic-the-soul-spot',[.47,.12,.20,.20],[.66,.12,.20,.22],[.33,.36,.47,.30]],['sellerpic-unforgettableeprepd',[0,.02,.36,.46],[.45,0,.38,.40],[.02,.56,.92,.44]],['sellerpic-chef-d3',[.58,.33,.20,.34],[.20,.75,.34,.20],[0,.48,.36,.30]],['sellerpic-niecytakeouts',[.04,.20,.40,.42],[.50,.20,.38,.38],[.10,.60,.68,.40]]];
const DIVDEF=[[0,0,.5,.45],[.5,0,.5,.45],[0,.45,1,.55]];
const nameOf=u=>{ let n=''; try{ n=decodeURIComponent(String(u).split('/media/').pop()).toLowerCase(); }catch(e){} return n.slice(n.lastIndexOf('/')+1); };
const vkOf=u=>{ const b=nameOf(u), f=VK.find(x=>b.startsWith(x[0])); return f?f[1]:null; };
const divOf=u=>{ const b=nameOf(u), f=DIVSRC.find(x=>b.startsWith(x[0])); return f?f.slice(1):DIVDEF; };
/* PER-PHOTO FOCUS, worked out once by looking at all 22 photos: [file-name start, centre x, centre y (fractions of the photo), zoom over a plain cover crop]. 
   Round 4: the photo is cover-fitted into the round/square well, so x/y choose WHICH part of a wider photo shows (centre on the food, hands/packaging out); zoom is 1 unless a hand or box edge has to go. A new photo has no entry: it gets the centre. */
const FOCUS=[['bb-cups',0.36,0.5,1.05],['sellerpic-cheflex-kels-lunch',0.6,0.55,1],['sellerpic-domonessa',0.5,0.5,1],['sellerpic-pretty-girlz',0.5,0.55,1],['sellerpic-relly-s-kitchen-salmon',0.5,0.62,1.15],['sellerpic-riri-s',0.55,0.5,1],['sellerpic-lucy-mae',0.55,0.5,1],['sellerpic-legacy-grindz',0.5,0.5,1],['sellerpic-the-lunch-lady',0.5,0.5,1],['sellerpic-troy-brown',0.47,0.55,1.05],['sellerpic-mula-s',0.5,0.5,1],['sellerpic-kandi-sweetz',0.55,0.55,1.1],['sellerpic-crystalds',0.52,0.5,1],['sellerpic-the-soul-spot',0.55,0.40,1.45],['sellerpic-unforgettableeprepd',0.5,0.5,1.15],['sellerpic-chef-d3',0.43,0.68,1.45],['sellerpic-kitchen-butlers',0.55,0.5,1],['sellerpic-niecytakeouts',0.5,0.6,1.15],['sellerpic-ellie-s',0.4,0.5,1],['sellerpic-munch-nyc',0.58,0.5,1],['sellerpic-yasshakur',0.55,0.5,1.1],['sellerpic-kwee-s',0.5,0.5,1]];
const focusOf=u=>{ let n=''; try{ n=decodeURIComponent(String(u).split('/media/').pop()).toLowerCase(); }catch(e){} const base=n.slice(n.lastIndexOf('/')+1); const f=FOCUS.find(x=>base.startsWith(x[0])); return f?{x:f[1],y:f[2],z:f[3]}:{x:.5,y:.5,z:1}; };
const isId=x=>/^live_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(x));

/* the one item (or null). Memoised per stall for the page's life: the data does not change under a swipe. */
const cache=new Map(), tried=new WeakSet(), retries=new WeakMap();
function pick(s){
  if(cache.has(s.id)) return cache.get(s.id);
  let out=null;
  try{
    const pages=(typeof menuPages==='function'?menuPages(s):[]).filter(p=>p.live);
    const withPic=pages.filter(p=>p.sections.some(x=>x.dishes.some(d=>d.photo))), order=withPic.concat(pages.filter(p=>withPic.indexOf(p)<0));
    for(const p of order){
      const ds=[]; p.sections.forEach(x=>x.dishes.forEach(d=>ds.push({d,sec:x.name})));
      const ok=ds.filter(x=>!x.d.soldOut&&!x.d.photoBad&&x.d.priceCents>0&&okPhoto(x.d.photo));
      const main=ok.find(x=>!EXTRA.test(String(x.d.name||'')+' '+String(x.sec||'')))||ok[0];
      if(main){ out=main.d; break; }
    }
  }catch(e){ out=null; }
  cache.set(s.id,out); return out;
}
/* the kitchen's own logo for an empty counter: same allow-list as a dish photo (our storage, media bucket), or '' */
const logoOf=s=>{ try{ return s&&s.logo?clean(s.logo):''; }catch(e){ return ''; } };
const eligible=s=>!!s&&isId(s.id)&&!!s.live&&!s.unclaimed&&s.place==='hall';   /* the same stalls build() dresses */
/* FEATURED VISUAL (flag featuredVisual, drops-hood.js + Munchor 0562; OFF = this file as it was): the cook's own pick for the centre plate. Server order: her flyer, then her best seller; or what she chose in SRVD
   (this week's drop flyer, hot item, best seller). Only a picture on our storage counts; anything else = no featured, the dish / logo / monogram plate below. */
const featOf=s=>{ try{ const f=R3.on('featuredVisual')&&window.DropsHood?DropsHood.featuredOf(s):null; return f&&okPhoto(f.imageUrl)?f:null; }catch(e){ return null; } };
/* what a stall's counter shows: 0 = a dish photo, 1 = only its logo, 2 = its monogram, 3 = not a plate stall (street order, views.js byNear) */
const tier=s=>{ try{ return !eligible(s)?3:featOf(s)||pick(s)?0:logoOf(s)?1:2; }catch(e){ return 3; } };
/* the monogram, as the stall's own sign draws it: the colours, type and letters of the sign's monogram disc (r3-looks.css, per look), else a dark disc with pale letters */
const rgbs=v=>String(v||'').match(/rgba?\([^)]*\)/g)||[];
const monoOf=(bay,s)=>{
  const m={bg:'#16181a',ink:'#fffffb',ff:'"Archivo Black","Arial Black",Impact,sans-serif',st:'normal',wt:'600',g:null,glow:'',tx:''};
  try{
    const el=qs('.boardname .bmono',bay), cs=el&&getComputedStyle(el);
    if(cs){ m.ink=cs.color||m.ink; m.ff=cs.fontFamily||m.ff; m.st=cs.fontStyle||'normal'; m.wt=cs.fontWeight||'600';
      const bg=rgbs(cs.backgroundColor)[0], gr=rgbs(cs.backgroundImage);
      if(gr.length>1) m.g=[gr[0],gr[1]]; else if(bg&&!/,\s*0\)$/.test(bg)&&!/rgba\(0,\s*0,\s*0,\s*0\)/.test(bg)) m.bg=bg; else m.bg='#2b2622';
      const gl=rgbs(cs.textShadow)[0]; if(gl) m.glow=gl; m.tx=String(el.textContent||'').trim().slice(0,3); }
  }catch(e){}
  if(!m.tx) m.tx=(typeof initials==='function'?initials(s.name):String(s.name||'?').trim().slice(0,1).toUpperCase())||'?';
  return m;
};
/* the tag under a logo plate: how much is on the menu (real count), never a made-up line */
const menuLine=s=>{ try{ if(s.service){ const k=(s.packages||[]).find(x=>!x.soldOut&&x.priceCents>0); if(k) return k.name+' · from '+money(k.priceCents).replace(/\.00$/,''); } const n=DB.dishes(s.id).filter(x=>x&&!x.soldOut&&x.priceCents>0).length; return n?n+' on the menu':'Menu coming soon'; }catch(e){ return 'Menu coming soon'; } };
/* coming soon / paused kitchens: the dish is shown but with no price and no ordering words */
const soon=s=>{ try{ const t=Status.of(s); return !!t&&!t.open&&!t.reopens&&!!t.paused; }catch(e){ return false; } };

/* HOW FAR (K tg 10492): "2.3 mi" from the location the visitor already set (near.js: Near.me stays on this device, Near.reach is the same maths the street sort uses).
   No location set, or no spot for that kitchen = '' (nothing is shown, never a made-up number); the strip's "Set your location" prompt is untouched. */
const miOf=s=>{ try{ if(typeof Near==='undefined'||!Near||!Near.me||!s||!s.live) return '';   /* Near is a page-level const (near.js), not a window property */ const m=Near.reach(s).mi; return m==null||!isFinite(m)?'':m<0.95?'Under 1 mi':Near.fmt(m); }catch(e){ return ''; } };
const pill=t=>`<span class="r3-fp-mi">${typeof ic==='function'?ic('pin','xs'):''}<b>${esc(t)}</b><span class="r3-fp-sr"> from you</span></span>`;
function addPill(bay,s){
  const wrap=qs('.shotwrap',bay), t=miOf(s); if(!wrap||!t||qs('.r3-fp-mi',wrap)) return;
  wrap.insertAdjacentHTML('beforeend',pill(t));
  if(window.r3Clear) r3Clear(wrap.closest('.r3-street'));
}
/* the card under the street: the distance moves out of the small grey line into one clear pill on the status row (same words as the front) */
function decorateCard(card){
  const c=card&&qs('.r3-card[data-id]',card); if(!c||qs('.r3-fp-mi',c)) return;
  const id=c.dataset.id, s=isId(id)&&DB.stall(id), t=s&&miOf(s), row=t&&qs('.r3-cl',c); if(!row) return;
  row.insertAdjacentHTML('beforeend',pill(t));
  const sp=qs('.r3-pl span',c); if(sp){ sp.textContent=sp.textContent.replace(/\s*·?\s*(under a mile|[\d,.]+ mi)\s*(away)?\s*$/i,''); if(!sp.textContent.trim()){ const pl=sp.closest('.r3-pl'); if(pl) pl.remove(); } }
}
function watchCard(view){
  const card=qs('#r3card',view); if(!card) return;
  decorateCard(card);
  try{ new MutationObserver(()=>decorateCard(card)).observe(card,{childList:true}); }catch(e){}   /* the card is rewritten on each swipe: direct children only, so adding the pill does not re-fire it */
}

/* The dish is flattened ONCE into one small canvas, FACE-ON like the walk-in plate (tg 10341): vessel base + the photo cut to the vessel's opening (alpha mask, focused on the food) + the rim's shade + the rim, a light across it, the wall shadow behind it and the contact shadow where it touches the counter.
   A swipe then moves one flat bitmap: no CSS masks, blend modes or 3D transforms on the street (those cost most of the frame time on a phone). Photos are drawn, never read back, so no CORS is needed. */
const SW=360, MX=44, MT=14, MB=40;   /* SW = the vessel layers' px across; MX/MT/MB = room left+right / above / below for the wall shadow and the contact shadow */
const scratch=[document.createElement('canvas'),document.createElement('canvas')];   /* reused for every dish: no allocation per build */
const imgs={}, load=u=>imgs[u]||(imgs[u]=new Promise((ok,no)=>{ const i=new Image(); i.decoding='async'; i.onload=()=>ok(i); i.onerror=()=>{ delete imgs[u]; no(new Error('img')); }; i.src=u; }));
const vurl=(k,n)=>DIV[k]?`/img/front/p5-${k}-${n}.webp?v=r5-1`:THIN[k]?`/img/front/p4-${k}-${n}.webp?v=r4-1`:`/img/front/v-${k}-${n}.webp?v=r3f-2`;   /* 360 px copies of the vessel layers (about 85% fewer bytes to fetch and decode than the 820 px ones the stall counter uses) */
function compose(kind,photo,focus,look){
  const D=DIV[kind]||THIN[kind]||(window.R3V_DATA||{})[kind]; if(!D) return Promise.reject(new Error('kind'));
  return Promise.all([load(vurl(kind,'base')),load(vurl(kind,'open')),load(vurl(kind,'shade')),load(vurl(kind,'rim')),focus.mono?null:load(photo),focus.mono?document.fonts.load(focus.mono.st+' '+focus.mono.wt+' 40px '+focus.mono.ff,focus.mono.tx).catch(()=>0):0]).then(([base,open,shade,rim,ph])=>{
    const cw=SW, vh=Math.round(cw/D.ar), bb=BB[kind]||BB.plate, sx=bb[0]*cw, sy=bb[2]*vh, sw=(bb[1]-bb[0])*cw, sh=(bb[3]-bb[2])*vh;   /* the vessel's own content box */
    const t=scratch[0]; t.width=cw; t.height=vh; const y=t.getContext('2d');   /* the vessel, face-on */
    y.drawImage(base,0,0,cw,vh);
    const p=scratch[1]; p.width=cw; p.height=vh; const z=p.getContext('2d'), NW=ph?ph.naturalWidth:1, NH=ph?ph.naturalHeight:1;
    if(DIV[kind]){   /* a compartment plate: each floor shows its own part of the photo (side, side, main), grown to the floor's shape and never stretched; the divider and the walls come from the rim layer */
      D.comps.forEach((c,i)=>{ const bx=c[0]/100*cw, by=c[1]/100*vh, bw=c[2]/100*cw, bh=c[3]/100*vh, a=bw/bh, r=D.comps.length===1?[focus.x-.5/focus.z,focus.y-.5/focus.z,1/focus.z,1/focus.z]:(focus.div||DIVDEF)[i];
        let rw=r[2]*NW, rh=r[3]*NH, cx=(r[0]+r[2]/2)*NW, cy=(r[1]+r[3]/2)*NH;
        if(rw/rh>a) rh=rw/a; else rw=rh*a;
        const f=Math.min(1,NW/rw,NH/rh); rw*=f; rh*=f;
        z.drawImage(ph,Math.min(Math.max(cx-rw/2,0),NW-rw),Math.min(Math.max(cy-rh/2,0),NH-rh),rw,rh,bx,by,bw,bh); });
    } else if(focus.mono){   /* the monogram: the sign's own disc colour fills the well, the letters in the sign's own type, a fine inner ring like the sign's disc edge */
      const M=focus.mono, ox=D.open[0]/100*cw, oy=D.open[1]/100*vh, ow=D.open[2]/100*cw, oh=D.open[3]/100*vh, mx=ox+ow/2, my=oy+oh/2;
      if(M.g){ const gg=z.createLinearGradient(ox,oy,ox+ow,oy+oh); gg.addColorStop(0,M.g[0]); gg.addColorStop(1,M.g[1]); z.fillStyle=gg; } else z.fillStyle=M.bg;
      z.fillRect(ox,oy,ow,oh);
      z.save(); z.globalAlpha=.34; z.strokeStyle=M.ink; z.lineWidth=ow*.011; z.beginPath(); z.arc(mx,my,ow*.405,0,Math.PI*2); z.stroke(); z.restore();
      let fs=oh*.44; z.font=M.st+' '+M.wt+' '+fs+'px '+M.ff; const tw=z.measureText(M.tx).width; if(tw>ow*.6){ fs*=ow*.6/tw; z.font=M.st+' '+M.wt+' '+fs+'px '+M.ff; }
      z.textAlign='center'; z.textBaseline='middle'; if(M.glow){ z.shadowColor=M.glow; z.shadowBlur=oh*.05; }
      z.fillStyle=M.ink; z.fillText(M.tx,mx,my+fs*.03); z.shadowBlur=0;
    } else if(focus.logo){   /* a logo: set in the well on a porcelain bed like a printed plate; a near-square logo fills the well (the round well trims only its corners), any other shape is shown whole */
      const ox=D.open[0]/100*cw, oy=D.open[1]/100*vh, ow=D.open[2]/100*cw, oh=D.open[3]/100*vh, sq=NW/NH>.87&&NW/NH<1.15, k=(sq?Math.max(ow/NW,oh/NH)*.96:Math.min(ow/NW,oh/NH)*.84);
      z.fillStyle='#f6f1e6'; z.fillRect(ox,oy,ow,oh); z.drawImage(ph,0,0,NW,NH,ox+(ow-NW*k)/2,oy+(oh-NH*k)/2,NW*k,NH*k);
    } else {
      const ox=D.open[0]/100*cw, oy=D.open[1]/100*vh, ow=D.open[2]/100*cw, oh=D.open[3]/100*vh, k0=Math.max(ow/NW,oh/NH), k=k0*Math.max(1,focus.z), ps=ow/k, pt=oh/k;   /* cover-fit into the opening, then zoomed on the food */
      const px=Math.min(Math.max(focus.x*NW-ps/2,0),NW-ps), py=Math.min(Math.max(focus.y*NH-pt/2,0),NH-pt);
      z.drawImage(ph,px,py,ps,pt,ox,oy,ow,oh);
    }
    z.globalCompositeOperation='multiply'; z.drawImage(shade,0,0,cw,vh);
    z.globalCompositeOperation='destination-in'; z.drawImage(open,0,0,cw,vh);
    y.drawImage(p,0,0); y.drawImage(rim,0,0,cw,vh); delete imgs[photo];   /* the photo is drawn: do not keep the decoded bitmap (second reader, round 2); the vessel layers stay cached */
    /* the stall's light on the dish: lit from above (the rim catches it), a little darker underneath; only where the dish is opaque */
    y.globalCompositeOperation='source-atop';
    const lg=y.createLinearGradient(0,sy,0,sy+sh); lg.addColorStop(0,`rgba(${look.hl},.26)`); lg.addColorStop(.4,`rgba(${look.hl},0)`); lg.addColorStop(.72,`rgba(${look.sh},0)`); lg.addColorStop(1,`rgba(${look.sh},.3)`); y.fillStyle=lg; y.fillRect(0,0,cw,vh);
    if(look.bn){ const bg=y.createLinearGradient(0,sy+sh*.62,0,sy+sh); bg.addColorStop(0,`rgba(${look.bn},0)`); bg.addColorStop(1,`rgba(${look.bn},.3)`); y.fillStyle=bg; y.fillRect(0,0,cw,vh); }   /* the underside catches the counter's glow */
    y.globalCompositeOperation='source-over';
    const W=Math.round(sw)+2*MX, H=Math.round(sh)+MT+MB, c=document.createElement('canvas'); c.width=W; c.height=H; const x=c.getContext('2d');
    const cx=W/2, yb=MT+Math.round(sh);   /* cx = middle, yb = the line where the dish touches the counter */
    /* contact shadow: a tight dark line and a soft pool, both flat on the counter where the rim touches it */
    x.save(); x.translate(cx,yb-2); x.scale(1,.2); let g=x.createRadialGradient(0,0,0,0,0,sw*.5); g.addColorStop(0,`rgba(${look.sh},.9)`); g.addColorStop(.45,`rgba(${look.sh},.5)`); g.addColorStop(1,`rgba(${look.sh},0)`); x.fillStyle=g; x.fillRect(-sw,-sw,2*sw,2*sw); x.restore();
    x.save(); x.translate(cx,yb); x.scale(1,.07); g=x.createRadialGradient(0,0,0,0,0,sw*.2); g.addColorStop(0,'rgba(0,0,0,.85)'); g.addColorStop(1,'rgba(0,0,0,0)'); x.fillStyle=g; x.fillRect(-sw,-sw,2*sw,2*sw); x.restore();
    /* the wall shadow behind it: the same silhouette, soft, offset away from the light (above, a little left) */
    x.save(); x.shadowColor=`rgba(${look.sh},.5)`; x.shadowBlur=22; x.shadowOffsetX=5; x.shadowOffsetY=12; x.drawImage(t,sx,sy,sw,sh,cx-sw/2,MT,sw,sh); x.restore();
    x.drawImage(t,sx,sy,sw,sh,cx-sw/2,MT,sw,sh);
    c.className='r3-fp-c'; c.setAttribute('aria-hidden','true'); c.dataset.vw=Math.round(sw); c.dataset.vh=Math.round(sh); c.style.marginBottom=(-MB/W*100).toFixed(2)+'%'; return c; });
}


const featFlyer=s=>{ const f=featOf(s); return !!(f&&(f.kind==='flyer'||f.kind==='drop')); };
/* THE MENU AT THE DOOR (K 12-07, tg 13027): the cook's own menu art standing at the stall door like a sign (Indie Kitchens: on the counter; Restaurant Row: a board in front of the door), at its TRUE shape, never cropped into a plate.
   Priority per stall is decided on the server (featured_resolve, 0565): owner's choice, the active drop, the flyer(s), the best seller. More than one menu (up to 5): a small "1/3 >" chip flips through them; a tap on the sign opens the full size, where they swipe. */
function buildCard(bay,s,FL){
  const wrap=qs('.shotwrap',bay); if(!wrap||qs('.r3-fp',wrap)) return;
  const m=/fc-slice-([a-z0-9_]+)\.webp/.exec((qs('img.bg',wrap)||{getAttribute(){return '';}}).getAttribute('src')||''), L=LOOK[m&&m[1]], hall=s.place==='hall';
  const imgs=(FL.images&&FL.images.length?FL.images:[FL.imageUrl]).slice(0,5), x=L?L.x:.5, y=hall?(L?L.y:.682):.72, baseW=hall?.4:.29, maxH=hall?.54:.38;   /* sizes are fractions of the stall's width; the sign may not grow past maxH tall */
  const nm=FL.kind==='drop'?String(FL.title||'This week’s drop').trim():imgs.length>1?'Our menus':'Our menu', first=new Image(); first.decoding='async'; first.alt=''; first.src=imgs[0];
  const el=document.createElement('div'); el.className='r3-fp r3-fp-flyer r3-fp-card'+(hall?'':' r3-fp-board'); el.dataset.feat=FL.kind; el.dataset.i='0';
  el.innerHTML=`<button type="button" class="r3-fp-d" data-fp="flyer" aria-label="${esc(s.name)}, ${esc(nm)}. ${FL.kind==='drop'?'Open the drop':'Read the full menu'}"><span class="r3-fp-t"><span class="r3-fp-sheet"></span></span></button>`
    +(imgs.length>1?`<button type="button" class="r3-fp-flip" data-fp="flip" aria-label="Next menu, 1 of ${imgs.length}"><span>1/${imgs.length} \u203A</span></button>`:'')
    +`<span class="r3-fp-tag"><b>${esc(nm)}</b><i>· tap to read</i></span>`+(hall?`<button type="button" class="r3-fp-more" data-fp="more" aria-label="See more from ${esc(s.name)}: open the menu"><span>See more</span></button>`:'');
  const done=()=>{ if(!bay.isConnected) return; const ratio=Math.max(.5,Math.min(2.2,(first.naturalHeight||5)/(first.naturalWidth||4))), w=Math.max(.2,Math.min(baseW,maxH/ratio)), sh=qs('.r3-fp-sheet',el);
    sh.style.aspectRatio=(first.naturalWidth||4)+'/'+(first.naturalHeight||5); sh.appendChild(first); el.style.cssText=`--fx:${x*100}%;--fy:${y*100}%;--fw:${(w*100).toFixed(1)}%`;
    if(imgs.length>1){ const cache=[first]; el._flip=()=>{ const n=(+el.dataset.i+1)%imgs.length, im=cache[n]||(cache[n]=new Image()); if(!im.src){ im.decoding='async'; im.alt=''; im.src=imgs[n]; } (im.decode?im.decode():Promise.resolve()).catch(()=>{}).then(()=>{ el.dataset.i=n; const c=qs('.r3-fp-sheet',el); c.replaceChildren(im); const f=qs('.r3-fp-flip',el); if(f){ f.setAttribute('aria-label','Next menu, '+(n+1)+' of '+imgs.length); qs('span',f).textContent=(n+1)+'/'+imgs.length+' \u203A'; } }); }; }
    wrap.appendChild(el); bay.setAttribute('data-fpon','1');
    bay.dataset.fpRole=bay.getAttribute('role')||''; bay.dataset.fpTab=bay.getAttribute('tabindex')||''; bay.setAttribute('role','group'); bay.removeAttribute('tabindex');
    requestAnimationFrame(()=>el.classList.add('in')); };
  (first.decode?first.decode():Promise.reject()).then(done,()=>{ if(first.complete&&first.naturalWidth) done(); });   /* decoded before it is put on the stall: no blank frame while it paints */
}
/* the menu full size: a dialog over the street, each menu at phone width, swipe sideways through them, Close, and a button that goes on to the kitchen's menu */
function openFlyer(s,F,id,start){
  if(qs('.r3-fl')) return; const imgs=(F.images&&F.images.length?F.images:[F.imageUrl]).slice(0,5), prev=document.activeElement, o=document.createElement('div'); o.className='r3-fl'; o.setAttribute('role','dialog'); o.setAttribute('aria-modal','true'); o.setAttribute('aria-label',s.name+' menu');
  o.innerHTML=`<div class="r3-fl-bar"><b>${esc(s.name)}</b>${imgs.length>1?`<span class="r3-fl-n" aria-live="polite">${(start||0)+1} / ${imgs.length}</span>`:''}<button type="button" class="r3-fl-x" aria-label="Close the menu">Close</button></div><div class="r3-fl-body">${imgs.map((u,i)=>`<div class="r3-fl-pg"><img alt="${esc(s.name)} menu${imgs.length>1?' '+(i+1)+' of '+imgs.length:''}" src="${esc(u)}"></div>`).join('')}</div><div class="r3-fl-foot"><button type="button" class="r3-fl-go">Walk in</button></div>`;
  const close=()=>{ document.removeEventListener('keydown',key,true); o.remove(); try{ prev&&prev.focus&&prev.focus(); }catch(e){} }, key=e=>{ if(e.key==='Escape'){ e.stopPropagation(); close(); } };
  o.addEventListener('click',e=>{ if(e.target===o||e.target.closest('.r3-fl-x')) close(); else if(e.target.closest('.r3-fl-go')){ close(); if(typeof r3WalkIn==='function') r3WalkIn(id); else go('#/stall/'+id); } });
  document.addEventListener('keydown',key,true); document.body.appendChild(o); const body=qs('.r3-fl-body',o), n=qs('.r3-fl-n',o);
  if(start) requestAnimationFrame(()=>{ body.scrollLeft=start*body.clientWidth; });
  if(n) body.addEventListener('scroll',()=>{ n.textContent=(Math.round(body.scrollLeft/Math.max(1,body.clientWidth))+1)+' / '+imgs.length; },{passive:true});
  const x=qs('.r3-fl-x',o); if(x) x.focus();
}
function build(bay){
  const id=bay.dataset.id, s=id&&DB.stall(id); if(!s||!isId(id)||!s.live||s.unclaimed) return;
  if(s.place!=='hall'&&!(s.place==='restaurants'&&featFlyer(s))) return;   /* Restaurant Row only gets the menu card of a kitchen that has a flyer; nothing else on that row changes */
  if(tried.has(bay)) return; tried.add(bay);   /* a stall with no dish and no distance is left byte-for-byte as it was: no attribute is written to it */
  addPill(bay,s);
  const F=featOf(s), FD=F&&(F.kind==='hot'||F.kind==='best')&&F.productId?(DB.dishes(s.id)||[]).find(x=>x&&x.productId===F.productId&&!x.soldOut&&okPhoto(x.photo)):null, FL=F&&!FD?F:null;   /* featured: her hot / best dish goes through the dish plate below; a flyer or drop flyer fills the plate */
  if(FL&&(FL.kind==='flyer'||FL.kind==='drop')){ buildCard(bay,s,FL); return; }   /* a flyer is shown whole on a fitted card, never cropped into a plate */
  const d=FL?null:FD||pick(s), lg=d||FL?'':logoOf(s), mono=d||lg||FL?null:monoOf(bay,s);   /* the featured picture first; else a dish photo; else the kitchen's logo; else its monogram */
  const wrap=qs('.shotwrap',bay), img=wrap&&qs('img.bg',wrap); if(!wrap||!img) return;
  const m=/fc-slice-([a-z0-9_]+)\.webp/.exec(img.getAttribute('src')||''), L=LOOK[m&&m[1]]; if(!L) return;   /* a front whose counter is not measured shows nothing rather than a guess */
  const v=d?RV.pick(d,s):{kind:'plate'}, bowl=v.kind==='bowl'&&!v.asis;
  /* a photo that already shows its container (Bull & Brie's cups and boxes) goes in OUR matching vessel, face-on: never a floating photo card (tg 10341, again 10520) */
  let kind=bowl?'bowl':v.asis?(v.asis==='round'?'cup':(v.kind&&v.kind!=='plate'?v.kind:'clamshell')):(v.ready?v.kind:'plate');
  const vk=d?vkOf(d.photo):null; if(vk&&BB[vk]) kind=vk;   /* round 5: the vessel the cook's own photo shows (VK), before any name rule */
  if(!BB[kind]) kind='plate';   /* a vessel with no render yet is shown on the plate */
  const src=FL?FL.imageUrl:d?d.photo:lg, photo=mono?'':sized(src,d||FL?640:480), orig=mono?'':clean(src), focus=FL?{x:.5,y:.22,z:1}:d?focusOf(d.photo):{x:.5,y:.5,z:1,logo:!mono,mono}; if(d) focus.div=divOf(d.photo);   /* a flyer is cover-fitted from its top, where the name and the food usually are */
  const nm=FL?(FL.kind==='drop'?String(FL.title||'This week’s drop').trim():FL.kind==='flyer'?'Our menu':String(FL.title||'Our menu').trim()):d?String(d.name||'').trim():menuLine(s), price=d&&!soon(s)?money(d.priceCents).replace(/\.00$/,''):FL&&(FL.kind==='hot'||FL.kind==='best')&&FL.priceCents>0&&!soon(s)?money(FL.priceCents).replace(/\.00$/,''):'';
  const finish=art=>{
    if(!bay.isConnected) return;
    const el=document.createElement('div'); el.className='r3-fp k-'+kind+(FL?' r3-fp-flyer':d?'':mono?' r3-fp-logo r3-fp-mono':' r3-fp-logo'); if(F) el.dataset.feat=F.kind; el.dataset.want=v.kind||'asis'; el.dataset.focus=focus.x+','+focus.y+','+focus.z;
    el.innerHTML=`<button type="button" class="r3-fp-d" data-fp="dish" aria-label="${d?esc(nm)+(price?', '+esc(price):'')+', from '+esc(s.name):esc(s.name)+', '+esc(nm)}. ${FL&&FL.kind==='drop'?'Open the drop':'Open the menu'}"><span class="r3-fp-t"></span></button>`
      +`<span class="r3-fp-tag"><b>${esc(nm)}</b>${price?`<i>· ${esc(price)}</i>`:''}</span><button type="button" class="r3-fp-more" data-fp="more" aria-label="See more from ${esc(s.name)}: open the menu"><span>See more</span></button>`;
    qs('.r3-fp-t',el).appendChild(art);
    const vw=+art.dataset.vw, share=L.w*(SCALE[kind]||1)*(art.width/vw);   /* the dish is L.w x SCALE of the stall wide; the canvas is a little wider than the dish (shadow room) */
    el.style.cssText=`--fx:${L.x*100}%;--fy:${L.y*100}%;--fw:${(share*100).toFixed(1)}%`;
    wrap.appendChild(el); bay.setAttribute('data-fpon','1');
    /* the bay is a role=button; controls cannot sit inside a button. It becomes a labelled group, the real controls are the dish and See more (the card below still has Walk in) */
    bay.dataset.fpRole=bay.getAttribute('role')||''; bay.dataset.fpTab=bay.getAttribute('tabindex')||''; bay.setAttribute('role','group'); bay.removeAttribute('tabindex');
    /* as big as the stall allows: never over its sign. The dish's top may not rise above the sign's bottom edge. */
    requestAnimationFrame(()=>{ try{ const sg=qs('.boardname',bay), wr=wrap.getBoundingClientRect(); if(sg&&wr.height>0){ const room=wr.top+L.y*wr.height-sg.getBoundingClientRect().bottom-10, hh=share*wr.width*(vw/art.width)*(+art.dataset.vh/vw); if(room>0&&hh>room) el.style.setProperty('--fw',(Math.max(share*room/hh,.26)*100).toFixed(1)+'%'); } }catch(e){} el.classList.add('in'); });
    return el;
  };
  /* a photo that fails to load: the stall stays exactly as it was (no empty vessel on the front); the full-size file is tried once */
  compose(kind,photo,focus,L).catch(e=>orig?compose(kind,orig,focus,L):Promise.reject(e)).then(finish,e=>{
    console.warn('r3-front: no dish for',id,e&&e.message);
    const n=(retries.get(bay)||0)+1; retries.set(bay,n);   /* a flaky network: look again in a moment, three tries at most, then the stall stays as it is */
    if(n<3&&bay.isConnected) setTimeout(()=>{ tried.delete(bay); build(bay); },1500*n); });
}
function restore(bay){ const r=bay.dataset.fpRole, t=bay.dataset.fpTab; if(r) bay.setAttribute('role',r); if(t) bay.setAttribute('tabindex',t); bay.removeAttribute('data-fp-role'); bay.removeAttribute('data-fp-tab'); }

/* a drag that starts on the dish is a swipe, not a tap */
let down=null;
function wire(track){
  track.addEventListener('pointerdown',e=>{ down=e.target.closest&&e.target.closest('.r3-fp')?{x:e.clientX,y:e.clientY,t:Date.now()}:null; },{passive:true,capture:true});
  track.addEventListener('click',e=>{
    const b=e.target.closest&&e.target.closest('[data-fp]'); if(!b) return;
    e.stopPropagation(); e.preventDefault();
    if(down&&(Math.abs(e.clientX-down.x)>10||Math.abs(e.clientY-down.y)>10)){ down=null; return; }   /* it was a swipe */
    const bay=b.closest('.bay'), id=bay&&bay.dataset.id, s=id&&DB.stall(id); if(!s||!isId(id)) return;
    if(b.dataset.fp==='flyer'){ const F=featOf(s); if(F&&F.kind==='drop'&&F.dropSlug&&window.R3.on('dropsHoodRow')){ go('#/d/'+F.dropSlug); return; } const c=b.closest('.r3-fp'); if(F) openFlyer(s,F,id,c?+c.dataset.i||0:0); return; }
    if(b.dataset.fp==='flip'){ const c=b.closest('.r3-fp'); if(c&&c._flip) c._flip(); return; }
    if(b.dataset.fp==='dish'){ const F=featOf(s); if(F&&F.kind==='drop'&&F.dropSlug&&window.R3.on('dropsHoodRow')){ go('#/d/'+F.dropSlug); return; } const d=(F&&(F.kind==='hot'||F.kind==='best')&&F.productId&&(DB.dishes(s.id)||[]).find(x=>x&&x.productId===F.productId))||pick(s); try{ if(d&&window.R3Menu&&R3Menu.focus) R3Menu.focus(s,d); }catch(x){} }   /* the menu counter opens on this dish */
    if(typeof r3WalkIn==='function') r3WalkIn(id); else go('#/stall/'+id);
  },true);
}
/* building a dish (markup + five images) waits for an idle moment so it never lands in the middle of a swipe frame */
const idleOnce=f=>window.requestIdleCallback?requestIdleCallback(f,{timeout:150}):setTimeout(f,60);
const queue=[]; let busy=false;
const idle=f=>{ queue.push(f); if(!busy) pump(); };   /* one dish at a time, each on its own idle moment */
function pump(){ if(!queue.length){ busy=false; return; } busy=true; idleOnce(()=>{ try{ queue.shift()(); }catch(x){ console.warn('r3-front',x); } pump(); }); }
function mount(view){
  const track=qs('.track',view); if(!track) return;
  wire(track);
  const bays=qa('.bay.stallbay[data-id]',track); if(!bays.length) return;
  /* only the stall in front and its two neighbours are built: the observer's root is the track, widened by one stall each side */
  const bw=()=>{ const b=bays.find(x=>x.offsetWidth>0); return b?b.offsetWidth:360; };
  let io; const start=()=>{ if(io) io.disconnect(); io=new IntersectionObserver(es=>es.forEach(e=>{ if(e.isIntersecting){ io.unobserve(e.target); idle(()=>{ try{ build(e.target); }catch(x){ console.warn('r3-front',x); } }); } }),{root:track,rootMargin:`0px ${bw()}px 0px ${bw()}px`});
    bays.forEach(b=>{ if(!tried.has(b)) io.observe(b); }); };
  requestAnimationFrame(()=>requestAnimationFrame(start));
}
const _Court=window.Court;
window.Court=function(place){
  cache.clear();   /* a street drawn again may sit on newly loaded data */
  const v=_Court.apply(this,arguments);
  try{ const pl=place||'hall'; if(pl==='hall'&&v&&v.classList&&!v.classList.contains('r3-home-regular')){ mount(v); watchCard(v); } else if(pl==='restaurants'&&v&&v.classList&&R3.on('featuredVisual')) mount(v); }catch(e){ console.warn('r3-front',e); }
  return v;
};
window.R3Front={pick,miOf,tier};
})();
