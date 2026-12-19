/* ============================================================
   NEAR YOU (owner, 2026-11-06)
   "It should be geo location based so it populates closest to you and tells you city and state, so people aren't
   thinking they can order from a place that's not near them." Plus a search box, and an address box that filters.

   - Where you are: your phone's location (only when you tap for it, or silently if you already allowed it), or an
     address / city / ZIP you type. Kept on this device only (localStorage), never sent to Munchor.
   - Where a business is: its public point (stores.public_lat/lng, the same approximate pin the Munchor map shows),
     a truck's live spot or next stop, else its public area ("Durham, NC") looked up once and cached.
   - Lookups go to Photon (OpenStreetMap data, keyless, CORS-open): the same free fallback the Munchor app's address
     fields use (supabase/functions/_shared/addressLookup.ts). Low volume: typing is debounced, areas are cached.
   ============================================================ */
const STATE_ABBR={alabama:'AL',alaska:'AK',arizona:'AZ',arkansas:'AR',california:'CA',colorado:'CO',connecticut:'CT',delaware:'DE',
  'district of columbia':'DC',florida:'FL',georgia:'GA',hawaii:'HI',idaho:'ID',illinois:'IL',indiana:'IN',iowa:'IA',kansas:'KS',kentucky:'KY',
  louisiana:'LA',maine:'ME',maryland:'MD',massachusetts:'MA',michigan:'MI',minnesota:'MN',mississippi:'MS',missouri:'MO',montana:'MT',
  nebraska:'NE',nevada:'NV','new hampshire':'NH','new jersey':'NJ','new mexico':'NM','new york':'NY','north carolina':'NC','north dakota':'ND',
  ohio:'OH',oklahoma:'OK',oregon:'OR',pennsylvania:'PA','rhode island':'RI','south carolina':'SC','south dakota':'SD',tennessee:'TN',texas:'TX',
  utah:'UT',vermont:'VT',virginia:'VA',washington:'WA','west virginia':'WV',wisconsin:'WI',wyoming:'WY','puerto rico':'PR'};
const ABBRS=new Set(Object.values(STATE_ABBR));
const stateAbbr=s=>{ const t=String(s||'').trim(); if(ABBRS.has(t.toUpperCase())&&t.length===2) return t.toUpperCase(); return STATE_ABBR[t.toLowerCase()]||''; };

const Near={
  KEY:'munchor_nb_where', AREAS:'munchor_nb_areas', API:'https://photon.komoot.io',
  /* past this a kitchen is "far": pickup there, not something that comes to you */
  FAR_MI:40,
  /* past this (or the kitchen's own delivery radius if that is bigger) you can look but not order (K 11-21 9454: "so people aren't trying to order from places nowhere near them") */
  ORDER_MI:50,
  me:null, _areas:{}, _pending:{}, _baked:{},
  init(){
    /* city points baked at build time (near-areas.js, tools/geocode-areas.mjs) are used FIRST, so a distance shows even when Photon is down.
       Kept apart from _areas (which is saved to localStorage) so the flag (?flags=-bakedAreas) turns them fully off. */
    try{ if(window.NEAR_AREAS&&!(window.R3&&R3.on&&!R3.on('bakedAreas'))) this._baked=window.NEAR_AREAS; }catch(e){}
    try{ const v=JSON.parse(localStorage.getItem(this.KEY)||'null'); if(v&&isFinite(v.lat)&&isFinite(v.lng)) this.me=v; }catch(e){}
    try{ this._areas=JSON.parse(localStorage.getItem(this.AREAS)||'{}')||{}; }catch(e){ this._areas={}; }
    /* already allowed location for this site before? then just use it, no prompt */
    if(!this.me&&navigator.permissions&&navigator.geolocation) navigator.permissions.query({name:'geolocation'}).then(p=>{ if(p.state==='granted') this.locate(true); }).catch(()=>{});
  },
  set(v){ this.me=v; try{ localStorage.setItem(this.KEY,JSON.stringify(v)); }catch(e){} if(typeof render==='function') render(); },
  clear(){ this.me=null; try{ localStorage.removeItem(this.KEY); }catch(e){} if(typeof render==='function') render(); },
  /* the phone's location → a point plus "City, ST" for the bar */
  locate(quiet){
    return new Promise(res=>{
      if(!navigator.geolocation){ if(!quiet) toast('This browser can’t share your location. Type your city or ZIP instead.'); return res(false); }
      navigator.geolocation.getCurrentPosition(async p=>{
        const lat=p.coords.latitude, lng=p.coords.longitude, place=await this.reverse(lat,lng).catch(()=>null);
        this.set({lat,lng,label:place&&place.cityState||'Your location',source:'gps'}); res(true);
      },()=>{ if(!quiet) toast('Location is off for this app. Type your city or ZIP instead.'); res(false); },{enableHighAccuracy:false,timeout:12000,maximumAge:600000});
    });
  },
  _feature(f){
    const p=f&&f.properties||{}, c=f&&f.geometry&&f.geometry.coordinates;
    if(!c||!isFinite(c[0])||!isFinite(c[1])||String(p.countrycode||'').toUpperCase()!=='US') return null;
    const st=stateAbbr(p.state), city=p.city||p.town||p.village||p.district||p.county||(/^(city|town|village|locality|district)$/.test(p.type)?p.name:'')||'';
    const street=p.housenumber&&p.street?`${p.housenumber} ${p.street}`:p.street||'';
    const head=p.type==='house'||p.housenumber?street:(p.type==='postcode'||/^\d{5}$/.test(String(p.name||''))?String(p.postcode||p.name):p.name)||'';
    const cityState=[city,st].filter(Boolean).join(', ');
    const label=[head&&head!==city?head:'',cityState].filter(Boolean).join(', ')||cityState||head;
    return {lat:c[1],lng:c[0],cityState,label};
  },
  /* typed address / city / ZIP → up to 5 US places, nearest to you first when we know where you are */
  async search(q){
    const t=String(q||'').trim(); if(t.length<2) return [];
    const bias=this.me?`&lat=${this.me.lat}&lon=${this.me.lng}`:'';
    try{
      const r=await fetch(`${this.API}/api/?q=${encodeURIComponent(t)}&limit=10&lang=en${bias}`);
      if(!r.ok) throw new Error('lookup '+r.status);
      const seen=new Set(); return ((await r.json()).features||[]).map(f=>this._feature(f)).filter(x=>x&&!seen.has(x.label)&&seen.add(x.label)).slice(0,5);
    }catch(e){ const local=this._local(t); if(local) return local; throw e; }
  },
  /* Photon is down: a typed city that one of our kitchens is in still works, from the baked city points. null = nothing to offer (the caller shows its "couldn't look that up" line). */
  _local(t){
    const q=t.toLowerCase().replace(/\s+/g,' '), seen=new Set(), out=[];
    for(const k in this._baked){ const v=this._baked[k]; if(!v||!isFinite(v.lat)||!v.cityState||seen.has(v.cityState)) continue;
      if(v.cityState.toLowerCase().startsWith(q)||k.startsWith(q)){ seen.add(v.cityState); out.push({lat:v.lat,lng:v.lng,cityState:v.cityState,label:v.cityState}); } }
    return out.length?out.slice(0,5):null;
  },
  async reverse(lat,lng){
    const r=await fetch(`${this.API}/reverse?lat=${lat}&lon=${lng}&lang=en`); if(!r.ok) throw new Error('reverse '+r.status);
    const f=((await r.json()).features||[])[0]; return f?this._feature(f):null;
  },
  /* "3085 Reynard Way, San Diego, CA" → "San Diego, CA"; "Coming soon · Durham, NC" → "Durham, NC"; "Durham" → '' (looked up) */
  areaCityState(area){
    const parts=String(area||'').replace(/^coming soon\s*·\s*/i,'').split(',').map(x=>x.trim()).filter(Boolean);
    if(parts.length<2) return '';
    const st=stateAbbr(parts[parts.length-1].replace(/\s+\d{5}(-\d{4})?$/,''));
    return st?`${parts[parts.length-2]}, ${st}`:'';
  },
  /* where a business is, as best we know it: {lat,lng,cityState} or null */
  where(s){
    if(!s) return null;
    let lat=s.lat, lng=s.lng;
    if(s.kind==='truck'&&typeof truckWhere==='function'){ const w=truckWhere(s); if(w&&isFinite(w.lat)){ lat=w.lat; lng=w.lng; } }
    const area=String(s.area||'').replace(/^coming soon\s*·\s*/i,'').trim(), cached=area&&(this._baked[area.toLowerCase()]||this._areas[area.toLowerCase()]);
    const cityState=this.areaCityState(area)||(cached&&cached.cityState)||'';
    if(!isFinite(lat)||!isFinite(lng)){ if(cached&&isFinite(cached.lat)){ lat=cached.lat; lng=cached.lng; } else return cityState?{cityState}:null; }
    return {lat,lng,cityState};
  },
  /* look up the public areas we have no point or no state for, once each, then redraw */
  fill(stalls){
    if(this._filling) return;   /* one pass at a time: every redraw calls fill() again, and a pass per redraw made the whole screen rebuild every few seconds */
    const todo=[...new Set(stalls.filter(s=>s.live&&!(isFinite(s.lat)&&this.areaCityState(s.area))).map(s=>String(s.area||'').replace(/^coming soon\s*·\s*/i,'').trim())
      .filter(a=>a&&!this._baked[a.toLowerCase()]&&!this._areas[a.toLowerCase()]&&!this._pending[a.toLowerCase()]))];
    if(!todo.length) return;
    this._filling=true; let got=0;
    const batch=async()=>{ const part=todo.splice(0,8);
      await Promise.all(part.map(a=>{ this._pending[a.toLowerCase()]=1;
        return this.search(a).then(r=>{ this._areas[a.toLowerCase()]=r[0]?{lat:r[0].lat,lng:r[0].lng,cityState:r[0].cityState}:{none:1}; got++; }).catch(()=>{}); }));
      if(todo.length) return batch(); };
    batch().catch(()=>{}).then(()=>{ this._filling=false; if(!got) return; try{ localStorage.setItem(this.AREAS,JSON.stringify(this._areas)); }catch(e){} if(typeof render==='function') render(); });   /* ONE redraw at the end, and none when nothing was learned */
  },
  miles(a,b){
    if(!a||!b||!isFinite(a.lat)||!isFinite(b.lat)) return null;
    const R=3958.8, r=x=>x*Math.PI/180, dLat=r(b.lat-a.lat), dLng=r(b.lng-a.lng);
    const h=Math.sin(dLat/2)**2+Math.cos(r(a.lat))*Math.cos(r(b.lat))*Math.sin(dLng/2)**2;
    return 2*R*Math.asin(Math.min(1,Math.sqrt(h)));
  },
  /* everything the screens say about a business and you: city, how far, delivers to you or pickup only */
  reach(s){
    const w=this.where(s), mi=this.me&&w?this.miles(this.me,w):null, radius=Number(s&&s.radius)||6;
    /* your point may be a ZIP's middle, so a few miles of slack before saying it can't deliver; the address check at
       checkout is the real answer */
    const delivers=!!(s&&s.delivery)&&(mi==null||mi<=radius+3);
    return {cityState:w&&w.cityState||'',mi,far:mi!=null&&mi>this.FAR_MI,delivers,radius};
  },
  /* can you order from this kitchen where you are? No location set, or no spot for it = no block (the screens nudge you to set a location instead) */
  tooFar(s){
    if(!s||!s.live||!this.me) return false;
    const w=this.where(s), mi=w?this.miles(this.me,w):null;
    return mi!=null&&mi>Math.max(this.ORDER_MI,Number(s.radius)||0);
  },
  /* where this kitchen sits against you: 'near' (you can order), 'far' (look, don't order), 'unk' (we have not placed it yet; the lookup is still running), '' (no location set) */
  band(s){
    if(!this.me) return '';
    const w=this.where(s), mi=w?this.miles(this.me,w):null;
    return mi==null?'unk':this.tooFar(s)?'far':'near';
  },
  fmt(mi){ return mi==null?'':mi<0.95?'under a mile':mi<10?`${mi.toFixed(1)} mi`:`${Math.round(mi).toLocaleString('en-US')} mi`; }
};

const cap=t=>t?t[0].toUpperCase()+t.slice(1):t;
/* one short line: "San Diego, CA · 3.2 mi" / "Durham, NC · 2,310 mi away" */
function reachShort(s){
  if(!s||!s.live) return '';
  const r=Near.reach(s), bits=[r.cityState, r.mi!=null?(r.far?`${Near.fmt(r.mi)} away`:Near.fmt(r.mi)):''].filter(Boolean);
  return bits.join(' · ');
}
/* the store page / menu line: where it is, and plainly whether it comes to you */
function reachLine(s){
  if(!s||!s.live) return '';
  const r=Near.reach(s), where=r.cityState?`<b>${esc(r.cityState)}</b>`:'';
  let how;
  if(s.service) how='Book a date. They come to you.';
  else if(s.kind==='truck') how='Order ahead and pick up at the truck.';
  else if(!Near.me) how=s.delivery?`Pickup, or delivery within ${r.radius} mi of them.`:'Pickup only.';
  else if(Near.tooFar(s)) how=`That’s ${Near.fmt(r.mi)} from you. <b>Too far to order from here</b>, but you can look around.`;
  else if(r.far) how=`That’s ${Near.fmt(r.mi)} from you, so this is pickup there, not delivery to you.`;
  else if(r.delivers) how=`${cap(Near.fmt(r.mi))} from you. They deliver to you, or pick up.`;
  else how=`${cap(Near.fmt(r.mi))} from you. Pickup only${s.delivery?` (they deliver within ${r.radius} mi)`:''}.`;
  return `<div class="fh-reach${r.far||Near.tooFar(s)?' far':''}">${ic('pin','sm')}<span>${where?`${where}. `:''}${how}${Near.me?'':` <button class="linkbtn" onclick="whereSheet()">Set your location</button> to see how far.`}</span></div>`;
}

/* ---------- the pinned bar: where you are, search, and the rows ---------- */
const findState={q:'',focus:false};
/* a redraw (live data arriving, a looked-up area) must not throw someone out of the box they're typing in */
function refocusFind(view){
  if(!findState.focus) return; const i=view&&view.querySelector('#findq'); if(!i) return;
  i.focus({preventScroll:true}); const n=i.value.length; try{ i.setSelectionRange(n,n); }catch(e){}
}
function findBar(place,chipsHtml){
  const me=Near.me;
  return `<div class="fh-find" id="findbar">
    ${places(place)}
    <div class="fh-findrow">
      <button class="fh-where${me?'':' unset'}" onclick="whereSheet()" aria-label="${me?`Showing kitchens near ${esc(me.label)}. Change location`:'Set your location'}">${ic('pin','sm')}<span>${me?esc(me.label):'Set location'}</span></button>
      <label class="fh-search">${ic('search','sm')}<input id="findq" type="search" enterkeyhint="search" autocomplete="off" placeholder="Search kitchens, dishes, cuisines" value="${esc(findState.q)}" oninput="findType(this.value)" onfocus="findState.focus=true" onblur="if(this.isConnected)findState.focus=false" aria-label="Search kitchens, dishes and cuisines">${findState.q?`<button class="ibtn sm" aria-label="Clear search" onclick="findType('');document.getElementById('findq').value=''">${ic('x','sm')}</button>`:''}</label>
    </div>
    ${chipsHtml||''}
    <div class="fh-results" id="findres" ${findState.q.trim()?'':'hidden'}>${findState.q.trim()?findResults(findState.q):''}</div>
  </div>`;
}
window.findType=function(v){
  findState.q=v; const box=document.getElementById('findres'); if(!box) return;
  box.hidden=!v.trim(); box.innerHTML=v.trim()?findResults(v):'';
};
function findResults(q){
  const t=q.trim().toLowerCase(), hit=x=>String(x||'').toLowerCase().includes(t);
  const byDist=(a,b)=>(b.live-a.live)||((Near.reach(a).mi??1e9)-(Near.reach(b).mi??1e9));
  const stalls=DB.stalls().filter(s=>s.open&&!s.sampleTruck&&!soonHidden(s)&&(hit(s.name)||hit(s.cuisine)||(s.cats||[]).some(hit)||hit(Near.reach(s).cityState)||hit(s.area))).sort(byDist).slice(0,8);
  const dishes=DB.allDishes().filter(d=>{ const s=DB.stall(d.stallId); return s&&s.open&&s.live&&!d.soldOut&&(hit(d.name)||hit(d.desc)); })
    .sort((a,b)=>byDist(DB.stall(a.stallId),DB.stall(b.stallId))).slice(0,8);
  if(!stalls.length&&!dishes.length) return `<p class="sm muted" style="margin:10px 4px">Nothing matches “${esc(q.trim())}”${Near.me?` near ${esc(Near.me.label)}`:''}.</p>`;
  const kind=s=>s.kind==='restaurant'?'Restaurant':s.kind==='truck'?'Food truck':s.service?'Event bar & catering':'Indie kitchen';
  return `${stalls.map(s=>`<button class="fh-res" onclick="go('#/stall/${s.id}')">${stallPic(s,'sm')}<span class="grow"><b>${esc(s.name)}</b><small>${esc([kind(s),s.cuisine].filter((x,i,a)=>x&&a.findIndex(y=>String(y).toLowerCase()===String(x).toLowerCase())===i).join(' · '))}${s.live?(reachShort(s)?' · '+esc(reachShort(s)):''):' · '+esc(notLive(s))+': not taking orders'}</small></span></button>`).join('')}
    ${dishes.length?`<div class="fh-kicker" style="margin:10px 4px 4px">Dishes</div>`:''}
    ${dishes.map(d=>{ const s=DB.stall(d.stallId); return `<button class="fh-res" onclick="go('#/stall/${s.id}')">${foodPic(d,'sm')}<span class="grow"><b>${esc(d.name)}</b><small>${esc(s.name)} · ${money(d.priceCents)}${s.live&&reachShort(s)?' · '+esc(reachShort(s)):''}</small></span></button>`; }).join('')}`;
}

/* ---------- "Where are you?" ---------- */
let whereTimer=null;
window.whereSheet=function(){
  openSheet(`<div class="fh-wheresheet"><div class="fh-kicker">Where are you?</div>
    <div class="sign" style="font-size:24px">See what’s near you</div>
    <p class="sm muted" style="margin:4px 0 12px">Closest kitchens come first, and each one shows its city and how far it is. Kept on this device only.</p>
    <button class="btn" id="usegps" onclick="useGps(this)">${ic('pin','sm')} Use my location</button>
    <div class="gap12"></div>
    <label class="fh-search big">${ic('search','sm')}<input id="whereq" type="text" inputmode="search" enterkeyhint="search" autocomplete="street-address" placeholder="Address, city or ZIP" oninput="whereType(this.value)" aria-label="Address, city or ZIP"></label>
    <div id="wherelist" class="fh-wherelist" aria-live="polite"></div>
    ${Near.me?`<div class="gap12"></div><div class="row"><span class="sm grow">Now: <b>${esc(Near.me.label)}</b></span><button class="btn sm ghost" onclick="Near.clear();closeSheet()">Clear</button></div>`:''}
  </div>`);
};
window.useGps=async function(btn){
  if(btn.dataset.busy) return; btn.dataset.busy='1'; btn.disabled=true; const old=btn.innerHTML; btn.innerHTML='<span>Finding you…</span>';
  const ok=await Near.locate(false); btn.dataset.busy=''; btn.disabled=false; btn.innerHTML=old; if(ok) closeSheet();
};
window.whereType=function(v){
  clearTimeout(whereTimer); const list=document.getElementById('wherelist'); if(!list) return;
  if(String(v).trim().length<2){ list.innerHTML=''; return; }
  whereTimer=setTimeout(async()=>{
    list.innerHTML='<p class="sm muted" style="margin:8px 2px">Looking…</p>';
    try{
      const rs=await Near.search(v); window._whereOpts=rs;
      list.innerHTML=rs.length?rs.map((r,i)=>`<button class="fh-res" onclick="pickWhere(${i})">${ic('pin','sm')}<span class="grow"><b>${esc(r.label)}</b></span></button>`).join('')
        :'<p class="sm muted" style="margin:8px 2px">No US place matches that. Try a city and state, or a ZIP.</p>';
    }catch(e){ list.innerHTML='<p class="sm muted" style="margin:8px 2px">Couldn’t look that up right now. Check your connection and try again.</p>'; }
  },350);
};
window.pickWhere=function(i){ const r=(window._whereOpts||[])[i]; if(!r) return; Near.set({lat:r.lat,lng:r.lng,label:r.cityState||r.label,detail:r.label,source:'typed'}); closeSheet(); };

/* ============================================================
   OPEN OR CLOSED (2026-11-06): the same status the Munchor Food Hall reads (store_statuses, 0400; diners may call it
   signed in or not). One call for every live business, cached a minute. Before this a paused kitchen looked exactly
   like an open one until checkout refused the order.
   ============================================================ */
const Status={by:{},at:0,_p:null,
  load(){
    if(typeof LIVE==='undefined'||this._p||Date.now()-this.at<60000) return;
    const ids=DB.stalls().filter(s=>s.live&&/^[0-9a-f-]{36}$/i.test(s.liveId)).map(s=>s.liveId); if(!ids.length) return;
    this._p=fetch(`${LIVE.url}/rest/v1/rpc/store_statuses`,{method:'POST',headers:{apikey:LIVE.key,Authorization:'Bearer '+LIVE.key,'Content-Type':'application/json'},body:JSON.stringify({p_stores:ids})})
      .then(r=>r.ok?r.json():null).then(j=>{ if(j&&typeof j==='object'){ this.by=j; this.at=Date.now(); if(typeof render==='function') render(); } })
      .catch(()=>{}).finally(()=>{ this._p=null; });
  },
  /* {open, until, reopens, busy, tz} for a live business, or null when we don't know yet */
  of(s){
    const v=s&&s.live&&this.by[s.liveId]; if(!v) return null;
    const ch=[v.pickup,v.delivery].filter(Boolean), on=ch.filter(c=>c.accepting!==false), c=on[0]||ch[0]; if(!c) return null;
    const reopens=ch.map(x=>x.reopensAt).filter(Boolean).sort()[0]||null;
    const t={open:on.length>0,until:c.lastOrderAt||c.closesAt||null,reopens,busy:Number(c.busyMinutes)||0,paused:!on.length&&ch.some(x=>x.pausedIndefinitely),tz:c.timezone||null};
    /* open on paper but nothing to order (no priced dishes): Coming soon everywhere, until the kitchen adds dishes (K tg 9966, Nora's Sweet Treats) */
    if(t.open&&this.noMenu(s)) return {...t,open:false,reopens:null,paused:true,until:null,busy:0};
    /* a service that takes bookings (packages) is paused for orders but open for booking: labels say Booking open, ordering stays off */
    if(!t.open&&s.service&&(s.packages||[]).some(k=>!k.soldOut)) return {...t,book:true};
    return t;
  },
  noMenu(s){ return typeof DB!=='undefined'&&DB.liveLoaded()&&!DB.dishes(s.id).length&&!(s.packages||[]).length; },   /* a catering-only kitchen (packages, no plates) is open for booking, not Coming soon (v32 merge) */
  /* the business's own clock: a Durham kitchen closing at 9 is "9 PM EST" to someone in San Diego */
  time(iso,tz){
    const d=new Date(iso); if(isNaN(d)) return '';
    const mine=Intl.DateTimeFormat().resolvedOptions().timeZone, other=tz&&tz!==mine;
    const day=d.toDateString()===new Date().toDateString()?'':d.toLocaleDateString('en-US',{weekday:'short',...(tz?{timeZone:tz}:{})})+' ';
    try{ return day+d.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',...(tz?{timeZone:tz}:{}),...(other?{timeZoneName:'short'}:{})}).replace(':00',''); }
    catch(e){ return day+d.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'}).replace(':00',''); }
  },
  text(s){
    const t=this.of(s); if(!t) return '';
    if(t.book) return 'Booking open';
    if(t.open) return t.busy?`Open · busy, about ${t.busy} min extra`:t.until?`Open · orders till ${this.time(t.until,t.tz)}`:'Open';
    if(t.reopens) return `Closed · opens ${this.time(t.reopens,t.tz)}`;
    /* paused with no reopening time = an unclaimed kitchen we've listed ahead of its owner (Kennedy, 2026-11-19:
       "clearly marked Paused or Coming soon, must NOT take orders") */
    return t.paused?'Coming soon':'Closed';
  }
};
const isClosed=s=>{ const t=Status.of(s); return !!t&&!t.open; };
/* listed but not taking orders until its owner claims it (pickup + delivery paused indefinitely) */
const isPaused=s=>{ const t=Status.of(s); return !!t&&!t.open&&!!t.paused; };
/* street order: taking orders now, then closed till later today, then coming soon, then showcase stalls */
const liveRank=s=>!s.live?3:isPaused(s)?2:isClosed(s)?1:0;

/* ---------- saved kitchens: a heart on the store page, a "Saved" chip in the bar (this device only) ---------- */
const Fav={KEY:'munchor_nb_saved',
  all(){ try{ const v=JSON.parse(localStorage.getItem(this.KEY)||'[]'); return Array.isArray(v)?v:[]; }catch(e){ return []; } },
  has(id){ return this.all().includes(id); },
  toggle(id){ const a=this.all(), i=a.indexOf(id); if(i>=0) a.splice(i,1); else a.unshift(id); try{ localStorage.setItem(this.KEY,JSON.stringify(a.slice(0,100))); }catch(e){} return i<0; }
};
window.toggleFav=function(id){ const s=DB.stall(id); if(!s) return; const on=Fav.toggle(id); toast(on?`Saved ${s.name}`:`Removed ${s.name} from saved`); render(); };

/* ---------- order again: the same dishes and the same choices, back in the bag ---------- */
window.orderAgain=async function(orderId,btn){
  if(!sb||(btn&&btn.dataset.busy)) return; if(btn){ btn.dataset.busy='1'; btn.disabled=true; }
  try{
    const {data,error}=await sb.from('order_items').select('product_id,qty,selected_options').eq('order_id',orderId);
    if(error) throw error;
    let added=0, gone=0;
    (data||[]).forEach(i=>{
      const d=DB.dish('lp_'+i.product_id), st=d&&DB.stall(d.stallId);
      if(!d||d.soldOut||!st||!st.live){ gone++; return; }
      const opts=(Array.isArray(i.selected_options)?i.selected_options:[]).map(o=>o&&o.optionId).filter(x=>typeof x==='string');
      const ok=new Set((d.groups||[]).flatMap(g=>(g.options||[]).filter(o=>o.available!==false).map(o=>o.id)));
      if(opts.some(o=>!ok.has(o))){ gone++; return; }
      for(let n=0;n<Math.min(50,Number(i.qty)||1);n++) Tray.add(d.id,opts); added++;
    });
    if(!added){ toast(gone?'Those dishes aren’t on the menu any more.':'Nothing to add from that order.'); return; }
    const dishes=n=>n===1?'1 dish':`${n} dishes`;
    toast(gone?`Added ${dishes(added)}. ${dishes(gone)} changed or sold out, so we left ${gone===1?'it':'them'} out.`:`Added ${dishes(added)} to your cart`);
    go('#/tray');
  }catch(e){ toast('Couldn’t load that order. Check your connection and try again.'); }
  finally{ if(btn){ btn.dataset.busy=''; btn.disabled=false; } }
};

/* ---------- first visit: ask where you are, once, in the page (not a browser pop-up) ---------- */
function nearPrompt(){
  if(Near.me) return '';
  let hid=false; try{ hid=localStorage.getItem('munchor_nb_noprompt')==='1'; }catch(e){}
  if(hid) return '';
  return `<div class="fh-nearprompt"><div class="row"><b class="grow">See what’s near you</b><button class="ibtn sm" aria-label="Not now" onclick="try{localStorage.setItem('munchor_nb_noprompt','1')}catch(e){};render()">${ic('x','sm')}</button></div>
    <p class="sm muted" style="margin:4px 0 10px">Closest kitchens first, with their city and how far they are, so you know what can come to you.</p>
    <div class="row"><button class="btn sm" onclick="useGps(this)">${ic('pin','sm')} Use my location</button><button class="btn sm ghost" onclick="whereSheet()">Type city or ZIP</button></div></div>`;
}
/* nothing live near you: say so, and turn it into a way to bring a kitchen here */
function inviteCook(place){
  const what=place==='restaurants'?'restaurant':place==='trucks'?'food truck':'home cook';
  const link='https://neighborhood.munchor.com/#/open', msg=`Sell your food on Munchor: neighbors order ahead and you get buzzed when it's time. ${link}`;
  return `<button class="btn sm ghost" onclick="shareInvite(${JSON.stringify(msg).replace(/"/g,'&quot;')})">${ic('share','sm')} Know a great ${what} near you? Invite them</button>`;
}
window.shareInvite=function(msg){
  if(navigator.share) navigator.share({text:msg}).catch(()=>{});
  else if(navigator.clipboard) navigator.clipboard.writeText(msg).then(()=>toast('Invite copied. Paste it to them.'),()=>toast(msg));
  else toast(msg);
};

/* the one backstop for every way into the bag (addDish, Make it mine, order again, the menu counter): a kitchen that is too far from you never lands in it */
(function(){ const add=Tray.add; let at=0;
  Tray.add=function(id,opts){ const d=DB.dish(id), st=d&&DB.stall(d.stallId);
    if(st&&Near.tooFar(st)){ if(Date.now()-at>1500&&typeof toast==='function'){ at=Date.now(); toast(`${st.name} is too far to order from here`); } return; }
    return add.call(this,id,opts); }; })();

Near.init();
