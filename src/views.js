/* ============================================================
   MUNCHOR FOOD HALL — a mall-style food court you stroll through.
   Indie cooks each get a stall (their name painted on the sign); restaurants can pay to bring their real place,
   built in 3D (see Lucia's). One tray for any number of stalls, one pager that buzzes when food is up.
   Renders: ~/munchor-block-3d/foodcourt.py (stalls, counters, hero, walk-in) + dishes.py (the food).
   ============================================================ */
ICONS.tray='<path d="M3 7h18l-2 11H5Z"/><path d="M8 7V5a4 4 0 0 1 8 0v2"/>';
ICONS.pager='<rect x="5" y="3" width="14" height="18" rx="7"/><circle cx="12" cy="12" r="3"/>';
ICONS.chef='<path d="M6 14a4 4 0 0 1 1-7.9A5 5 0 0 1 17 6.1 4 4 0 0 1 18 14v6H6Z"/><path d="M6 17h12"/>';
ICONS.sparkle='<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8Z"/>';
ICONS.camera='<path d="M4 8h3l2-3h6l2 3h3v11H4Z"/><circle cx="12" cy="13" r="3.5"/>';
ICONS.play='<path d="M8 5v14l11-7Z"/>';
ICONS.map='<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/>';
ICONS.lock='<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>';

/* where each stall's blank sign board sits in its picture (fractions), measured by the renderer */
const FCSIGN=/*FCSIGN*/{"counter":[0.1516,0.1857,0.8484,0.2729],"cart":[0.1516,0.1857,0.8484,0.2729],"noodle":[0.1516,0.1857,0.8484,0.2729],"grill":[0.1516,0.1857,0.8484,0.2729],"sweets":[0.1516,0.1857,0.8484,0.2729],"counter_b":[0.1516,0.1857,0.8484,0.2729],"cart_b":[0.1516,0.1857,0.8484,0.2729],"truck":[0.3625,0.6425,0.875,0.7342],"truck_b":[0.3625,0.6425,0.875,0.7342],"truck_c":[0.3625,0.6425,0.875,0.7342],"row_downtown":[0.1094,0.1455,0.8906,0.2418],"row_standalone":[0.1953,0.1668,0.8047,0.2585],"row_inside":[0.1094,0.3666,0.5469,0.4446]}/*/FCSIGN*/;
/* the landing view's lineup of stall looks + each sign's corners per frame (renderer, fc-convert.py) */
const FCHERO=/*FCHERO*/{"lineup":["seat_a","seat_b","seat_a","sweets","sweets","cart_b","seat_b","counter","noodle","grill","sweets","counter_b"],"frames":[[null,null,null,[[0.4754,0.2798],[0.5667,0.3168],[0.5667,0.3553],[0.4754,0.3271]],[[0.5966,0.3289],[0.6506,0.3509],[0.6505,0.3811],[0.5965,0.3645]],[[0.6694,0.3585],[0.7051,0.373],[0.705,0.3979],[0.6693,0.3869]],null,[[0.7528,0.3923],[0.7717,0.4],[0.7716,0.4185],[0.7527,0.4126]],[[0.7789,0.4029],[0.7935,0.4088],[0.7934,0.4252],[0.7788,0.4207]],[[0.7992,0.4111],[0.8109,0.4159],[0.8107,0.4305],[0.7991,0.4269]],[[0.8154,0.4177],[0.825,0.4216],[0.8248,0.4349],[0.8153,0.4319]],[[0.8287,0.4231],[0.8366,0.4263],[0.8365,0.4385],[0.8286,0.4361]]],[null,null,null,[[0.4085,0.2526],[0.5237,0.2994],[0.5237,0.342],[0.4086,0.3065]],[[0.5601,0.3141],[0.6245,0.3403],[0.6244,0.3731],[0.56,0.3532]],[[0.6465,0.3492],[0.6876,0.3659],[0.6875,0.3925],[0.6464,0.3798]],null,[[0.7413,0.3877],[0.7623,0.3962],[0.7621,0.4155],[0.7412,0.4091]],[[0.7702,0.3994],[0.7862,0.4059],[0.786,0.4229],[0.77,0.418]],[[0.7923,0.4084],[0.805,0.4135],[0.8048,0.4287],[0.7922,0.4248]],[[0.8099,0.4155],[0.8201,0.4196],[0.82,0.4334],[0.8098,0.4302]],[[0.8242,0.4213],[0.8326,0.4247],[0.8325,0.4373],[0.8241,0.4346]]],[null,null,null,[[0.3202,0.2168],[0.4701,0.2776],[0.4702,0.3255],[0.3205,0.2793]],[[0.5155,0.2961],[0.5936,0.3277],[0.5935,0.3635],[0.5155,0.3395]],[[0.6197,0.3383],[0.6675,0.3577],[0.6674,0.3863],[0.6196,0.3716]],null,[[0.7285,0.3825],[0.7518,0.3919],[0.7517,0.4123],[0.7284,0.4051]],[[0.7606,0.3955],[0.7781,0.4026],[0.778,0.4204],[0.7604,0.415]],[[0.7849,0.4053],[0.7986,0.4109],[0.7985,0.4268],[0.7847,0.4225]],[[0.8039,0.4131],[0.815,0.4175],[0.8148,0.4318],[0.8038,0.4284]],[[0.8193,0.4193],[0.8283,0.423],[0.8282,0.4359],[0.8192,0.4331]]],[null,null,null,[[0.1984,0.1674],[0.4017,0.2499],[0.4018,0.3044],[0.199,0.2419]],[[0.4598,0.2734],[0.5565,0.3127],[0.5565,0.3521],[0.4599,0.3223]],[[0.5878,0.3254],[0.6443,0.3483],[0.6442,0.3792],[0.5878,0.3618]],null,[[0.7142,0.3767],[0.7403,0.3872],[0.7401,0.4088],[0.7141,0.4007]],[[0.75,0.3912],[0.7694,0.399],[0.7692,0.4177],[0.7498,0.4118]],[[0.7767,0.402],[0.7917,0.4081],[0.7916,0.4246],[0.7766,0.42]],[[0.7975,0.4104],[0.8094,0.4153],[0.8093,0.4301],[0.7974,0.4264]],[[0.814,0.4172],[0.8237,0.4211],[0.8236,0.4345],[0.8139,0.4315]]],[null,null,null,[[0.0196,0.0949],[0.311,0.2131],[0.3113,0.2765],[0.0207,0.1869]],[[0.3882,0.2444],[0.5111,0.2943],[0.5111,0.3381],[0.3884,0.3003]],[[0.5495,0.3098],[0.6171,0.3373],[0.617,0.3708],[0.5495,0.35]],null,[[0.6979,0.3701],[0.7273,0.382],[0.7272,0.4048],[0.6978,0.3957]],[[0.7382,0.3864],[0.7597,0.3951],[0.7595,0.4147],[0.7381,0.4081]],[[0.7678,0.3984],[0.7842,0.4051],[0.7841,0.4223],[0.7677,0.4173]],[[0.7905,0.4076],[0.8034,0.4128],[0.8033,0.4282],[0.7903,0.4242]],[[0.8084,0.4149],[0.8188,0.4191],[0.8187,0.433],[0.8083,0.4298]]],[null,null,null,[[-0.2686,-0.0221],[0.1854,0.1621],[0.186,0.2379],[-0.2663,0.0984]],[[0.2928,0.2057],[0.4542,0.2712],[0.4542,0.3206],[0.2931,0.2709]],[[0.5024,0.2907],[0.5847,0.3241],[0.5847,0.3608],[0.5024,0.3354]],null,[[0.6794,0.3625],[0.7128,0.3761],[0.7127,0.4003],[0.6793,0.39]],[[0.725,0.3811],[0.749,0.3908],[0.7488,0.4114],[0.7249,0.4041]],[[0.7579,0.3944],[0.776,0.4017],[0.7758,0.4198],[0.7578,0.4142]],[[0.7828,0.4045],[0.7969,0.4102],[0.7968,0.4262],[0.7827,0.4219]],[[0.8023,0.4124],[0.8136,0.417],[0.8134,0.4314],[0.8022,0.4279]]],[null,null,null,[[-0.811,-0.2421],[-0.0004,0.0868],[0.0008,0.1807],[-0.8053,-0.0679]],[[0.1593,0.1515],[0.3809,0.2414],[0.381,0.298],[0.1599,0.2298]],[[0.4432,0.2667],[0.5457,0.3083],[0.5457,0.3488],[0.4432,0.3172]],null,[[0.6581,0.3539],[0.6964,0.3694],[0.6963,0.3952],[0.6579,0.3834]],[[0.7102,0.375],[0.7371,0.3859],[0.7369,0.4078],[0.7101,0.3995]],[[0.7471,0.39],[0.767,0.3981],[0.7668,0.417],[0.7469,0.4109]],[[0.7745,0.4011],[0.7898,0.4073],[0.7897,0.424],[0.7744,0.4193]],[[0.7957,0.4097],[0.8079,0.4147],[0.8078,0.4296],[0.7956,0.4259]]]]}/*/FCHERO*/;
const HALL_STYLES=[['counter','Emerald'],['cart','Oxblood'],['counter_b','Ivory'],['cart_b','Navy'],['noodle','Charred cedar'],['grill','Hearth'],['sweets','Blush marble']];
const TRUCK_STYLES=[['truck','Cream & teal'],['truck_b','Black & gold'],['truck_c','Classic red']];
/* Restaurant Row: the kind of place a restaurant really is, until it sends photos for its own custom front (owner, 2026-10-31) */
const ROW_STYLES=[['row_downtown','Downtown storefront'],['row_standalone','Standalone building'],['row_inside','Inside another place']];
ICONS.hall='<path d="M3 21h18M4 21V10l8-6 8 6v11"/><path d="M9 21v-6h6v6"/>';
ICONS.dine='<path d="M7 3v8a2 2 0 0 0 2 2v8M5 3v5M9 3v5M17 21V3c-2 1-3 4-3 7h3"/>';
const PLACES=[{id:'hall',label:'Indie Kitchens',icon:'hall',route:'#/'},{id:'restaurants',label:'Restaurant Row',icon:'dine',route:'#/restaurants'},
  {id:'shelf',label:'Shelf · groceries',icon:'store',href:'https://shelf.munchor.com/'},{id:'shop',label:'Shop',icon:'tag',href:'https://munchor.com/market'},{id:'pro',label:'Book a pro',icon:'chef',href:'https://munchor.com/srvd'}];
/* food pictures are the business's own photos; a dish with no photo shows the business's logo, filling the whole spot */
/* the neighborhood: places you move between. The hall and Restaurant Row (restaurants and food trucks) live here; Shelf (grocery, formerly The Block) is its own app for now */
function places(cur){
  return `<nav class="fh-places" aria-label="The neighborhood">${PLACES.map(p=>{const inner=`${ic(p.icon,'sm')}<span>${p.label}</span>`;
    return p.id===cur?`<span class="pl on" aria-current="page">${inner}</span>`:p.route?`<a class="pl" href="${p.route}">${inner}</a>`:`<a class="pl" href="${p.href}" target="_blank" rel="noopener">${inner}${ic('ext','xs')}</a>`;}).join('')}</nav>`;
}
/* a logo that will not load turns into the name's wordmark on the brand colour, never an empty dark square (the name rides in data-n, so it is never run as script) */
window.logoFail=function(img){ const p=img.parentNode, n=String(img.dataset.n||''); if(!p) return; p.classList.remove('logo'); p.classList.add('word'); p.style.setProperty('--n',Math.max(4,Math.min(16,n.length))); const b=document.createElement('b'); b.textContent=n; img.replaceWith(b); };
function logoTile(s,cls=''){
  if(!s) return `<span class="fh-pic ${cls}"></span>`;
  if(s.logo) return `<span class="fh-pic logo ${cls}" style="--b:${esc(s.brand||'#15120f')}"><img src="${esc(s.logo)}" alt="${esc(s.name)} logo" draggable="false" loading="lazy" onload="if(this.naturalWidth>1.3*this.naturalHeight||this.naturalHeight>1.3*this.naturalWidth)this.classList.add('fit')" onerror="logoFail(this)" data-n="${esc(s.name)}"></span>`;
  /* no uploaded logo yet: the business name set as a wordmark on its brand colour */
  return `<span class="fh-pic word ${cls}" style="--b:${esc(s.brand||'#15120f')};--n:${Math.max(4,Math.min(16,s.name.length))}" role="img" aria-label="${esc(s.name)}"><b>${esc(s.name)}</b></span>`;
}
function stallPic(s,cls=''){
  const d=s&&(DB.dishes(s.id).find(x=>x.photo&&!x.soldOut)||(!s.hideSoldOut&&DB.dishes(s.id).find(x=>x.photo)));
  return d?`<span class="fh-pic ${cls}"><img src="${esc(d.photo)}" alt="${esc(s.name)}: ${esc(d.name)}" loading="lazy" draggable="false"></span>`:logoTile(s,cls);
}
function foodPic(d,cls=''){
  const s=DB.stall(d.stallId);
  /* the owner's clip for this dish (products.video_url): muted, looping, plays only while on screen (hood-video.js clips); the photo is its poster and its fallback */
  if(d.video) return `<span class="fh-pic ${cls}"><video class="hv-clip" src="${esc(d.video)}"${d.photo?` poster="${esc(d.photo)}"`:''} muted loop playsinline preload="none" aria-label="${esc(d.name)}"></video></span>`;
  return d.photo?`<span class="fh-pic ${cls}"><img src="${esc(d.photo)}" alt="${esc(d.name)} from ${esc(s?s.name:'')}" loading="lazy" draggable="false"></span>`:logoTile(s,cls);
}
const initials=s=>(s||'?').trim().split(/\s+/).map(w=>w[0]).slice(0,2).join('').toUpperCase();
function board(s,{small=false}={}){
  /* trucks keep their painted side; every other front carries a sign from r3-looks.js (the kitchen's own logo or a wordmark, in the look's own material) */
  if(!/^truck/.test(lookKey(s))) return stallSign(s,{small});
  const b=FCSIGN[s.stall]; if(!b||s.premium)return '';
  const logo=/^https:\/\//i.test(String(s.logo||''))?s.logo:'';
  return `<span class="boardname${small?' sm':''}${logo?' haslogo':''}" data-ink="${esc(s.stall)}" style="left:${b[0]*100}%;top:${b[1]*100}%;width:${(b[2]-b[0])*100}%;height:${(b[3]-b[1])*100}%;--n:${Math.max(6,s.name.length)}">${logo?`<i class="blogo"><img src="${esc(logo)}" alt="" loading="lazy" draggable="false"></i>`:''}<span>${esc(s.name)}</span></span>`;
}
const sliceImg=s=>`<img class="bg" src="/img/3d/fc-slice-${esc(sliceKey(s))}.webp" alt="" draggable="false" loading="lazy">`;
function kindBadge(s){
  const src=s.live?`<span class="fh-badge live"><i></i>Live on Munchor</span>`:s.claimed?'<span class="fh-badge">Opening soon · not taking orders</span>':s.preview&&s.sample?'<span class="fh-badge">Coming soon · not taking orders</span>':s.sample?'<span class="fh-badge">Showcase · not taking orders</span>':'';
  return src+kindBadge2(s);
}
function kindBadge2(s){
  if(s.rendered) return '<span class="fh-badge gold" title="Modelled from photos of the real place">Rendered from real photos · preview</span><span class="fh-badge">Restaurant</span>';
  if(s.premium) return s.premium.map(t=>`<span class="fh-badge gold">${ic('sparkle','sm')}Real ${t}</span>`).join('');
  const mk=s.preview?'<span class="fh-badge gold" title="A draft page built from public information">Preview: not affiliated until claimed</span>':s.placeholder?'<span class="fh-badge" title="Built from the name and brand colours only; the real front comes with the owner\u2019s photos">Placeholder front</span>':s.concept?'<span class="fh-badge gold" title="A 3D front modelled on the owner\u2019s own storefront design">3D from their own design</span>':'';
  const build=mk+(s.buildRequested?'<span class="fh-badge">3D build in progress</span>':'');
  return build+(s.kind==='restaurant'?'<span class="fh-badge">Restaurant</span>':s.kind==='truck'?'<span class="fh-badge">Food truck</span>':s.service?'<span class="fh-badge">Event bar & catering</span>':'<span class="fh-badge">Indie kitchen</span>')
    +(s.popup?'<span class="fh-badge" title="Cooks from a shared kitchen: order ahead and pick up, no dining room">Pop-up kitchen</span>':'');
}

/* ---------- router ---------- */
/* a shared store link is neighborhood.munchor.com/<name>: turn it into the #/s/<name> route before the first render */
/* a claim link is neighborhood.munchor.com/claim/<64 hex>: keep the token for this tab only and take it out of the address bar (claim.js) */
(function(){ const c=location.pathname.match(/^\/claim\/([0-9a-fA-F]{64})\/?$/); if(c){ window.__claimTok=c[1].toLowerCase(); try{sessionStorage.setItem('nb_claim_token',window.__claimTok);}catch(e){} history.replaceState(null,'','/#/claim'); } })();
(function(){ const d=location.pathname.match(/^\/d\/([0-9a-f]{8})\/?$/); if(d&&(!location.hash||location.hash==='#/')) history.replaceState(null,'','/#/d/'+d[1]); })();
(function(){ const m=location.pathname.match(/^\/([A-Za-z0-9-]{2,60})\/?$/); if(m&&(!location.hash||location.hash==='#/')) history.replaceState(null,'',/^(restaurants|trucks)$/i.test(m[1])?'/#/restaurants':'/#/s/'+slugOf(m[1])); })();
let _cur=null,_back=false,_route=null,_noSlide=false;
function go(hash){ if(location.hash===hash) render(); else location.hash=hash; }
window.go=go; window.goBack=function(h){_back=true;go(h);};
window.addEventListener('hashchange',render);
window.addEventListener('load',()=>{ if(!location.hash)location.hash='#/'; render();
  /* pull the real Munchor businesses, then redraw in place (scroll positions are kept) */
  const LIVE_WAIT_MS=20000, settle=()=>{ const first=!window._liveTried; window._liveTried=true; return first; };   /* answered, failed or 20 s (a 4 s-per-request phone needs ~12 s for the paged catalog): the court stops waiting; a late answer still redraws it */
  const liveT=setTimeout(()=>{ if(settle()&&!/^#\/s\//.test(location.hash)) render(); },LIVE_WAIT_MS);
  loadLive().then(async ok=>{ if(window.DropsHood){ try{ await DropsHood.prefetch(); }catch(e){} } return ok; }).then(ok=>{ clearTimeout(liveT); const first=settle(); if(ok||first||/^#\/s\//.test(location.hash)) render(); }); /* hand-off: the first screen is already drawn under the splash; hold it until the intro has played (900 ms from when the splash first showed, 250 ms on repeat visits / reduced motion), then fade it away */
  const sp=$('#splash'); if(sp){const min=(!prefersMotion||sp.classList.contains('quick'))?250:900;const t=Math.max(0,Math.round(min-(performance.now()-(window.__nbT0||0))));setTimeout(()=>sp.classList.add('gone'),t);setTimeout(()=>sp.remove(),t+450);} });
window.addEventListener('storage',e=>{ if(e.key==='munchor_foodhall_tray') render(); });
function scr(inner,bars='',cls=''){ return el(`<div class="scr ${cls}"><div class="scroll">${inner}</div>${bars}</div>`); }
const SHOPROW=()=>!!(window.R3&&R3.on("retailLane"));
function render(){
  if(window._liveTimer){clearInterval(window._liveTimer);window._liveTimer=null;}
  if(/^#\/trucks(\/|$)/i.test(location.hash||'')){ try{ history.replaceState(null,'','#/restaurants'); }catch(e){ location.hash='#/restaurants'; } }   /* Truck Row was folded into Restaurant Row (12-23): an old link or bookmark lands on the row that lists the trucks now */
  const main=$('#main'), route=(location.hash||'#/').slice(1), same=route===_route; let view;
  main.querySelectorAll('.scr.leave,.scr.leaveB').forEach(n=>n.remove());
  try{
    if(route.startsWith('/stall/')) view=StallView(route.split('/')[2]);
    else if(route.startsWith('/s/')) view=StallBySlug(slugOf(route.split('/')[2]));
    else if(route.startsWith('/d/')&&window.DropsHood&&DropsHood.on('dropsHoodRow')) view=DropsHood.page(route.split('/')[2]);
    else if(route.startsWith('/restaurants')) view=Court('restaurants');
    else if(route.startsWith('/shop/')&&window.RetailRoom&&SHOPROW()){ const rp=route.split('/'), dec=x=>{ try{ return decodeURIComponent(x||''); }catch(e){ return ''; } }; view=RetailRoom(dec(rp[2]),/^f[1-9]$/.test(rp[3]||'')?rp[3]:'',rp[3]&&/^f[1-9]$/.test(rp[3])?dec(rp[4]):''); }   /* #/shop/<id>[/f2[/<category>]]: the floor and an optional category (opens the piece sheet on it) */
    else if(route.startsWith('/retail')&&window.RetailLane&&SHOPROW()) view=RetailLane();
    else if(route.startsWith('/tray')) view=TrayView();
    else if(route.startsWith('/order/')) view=OrderView(route.split('/')[2]);
    else if(route.startsWith('/messages')&&window.Messages) view=Messages.view();
    else if(route.startsWith('/booking')&&window.Booking) view=Booking.view(route);
    else if(route.startsWith('/orders')) view=OrdersView();
    else if(route.startsWith('/open')) view=OpenStall();
    else if(route.startsWith('/claim')) view=ClaimView();
    else view=(route==='/'||route==='')&&Welcome.due()?WelcomeView():Court();
  }catch(e){ console.error(e); view=scr(`<div class="px" style="padding-top:90px"><div class="empty"><div class="sign">That page spilled</div><p>Your cart and orders are safe.</p><div class="gap16"></div><button class="btn" onclick="goBack('#/')">Find food</button></div></div>`); }
  const sc=n=>n&&n.querySelector('.scroll'), old=_cur, keep=same&&sc(old)?sc(old).scrollTop:0;
  if(same) view.classList.add('still');
  if(prefersMotion&&old&&old.parentNode===main&&!same&&!_noSlide){ view.classList.add(_back?'enterB':'enter'); old.classList.add(_back?'leaveB':'leave'); main.appendChild(view); old.addEventListener('animationend',()=>old.remove(),{once:true}); setTimeout(()=>{ if(old.parentNode) old.remove(); },900);   /* hub #1228: the leaving screen must not stay in the page if animationend never fires (hidden tab, software GL) */ view.addEventListener('animationend',()=>view.classList.remove('enter','enterB'),{once:true}); }
  else { main.innerHTML=''; main.appendChild(view); }
  _cur=view; _back=false; _noSlide=false; _route=route; if(sc(view)) sc(view).scrollTop=keep;
  animateCounts(view); if(view._after) view._after(view);
}

/* ---------- shared bits ---------- */
function topbar(){
  const o=typeof Orders!=='undefined'&&Orders.active(), n=Tray.count(), me=typeof Auth!=='undefined'&&Auth.user();
  return `<div class="top fh-top"><div class="fh-brand"><picture><source srcset="/img/neighborhood-logo-white.png" media="(prefers-color-scheme: dark)"><img class="nb-logo" src="/img/neighborhood-logo.png" width="103" height="44" alt="The Neighborhood by Munchor" decoding="async"></picture></div><span class="grow"></span>
    ${o?`<button class="fh-pagerchip${o.status==='ready'?' buzz':''}" onclick="go('#/order/${o.id}')" aria-label="Your order from ${esc(storeName(o.store_id))}: ${esc(ORDER_STATE[stateOf(o)].t)}">${ic('pager','sm')}<b>${esc(shortNo(o.id))}</b></button>`:''}
    <button class="ibtn" aria-label="${me?'Your account and orders':'Sign in'}" onclick="accountSheet()">${ic('user')}</button>
    <button class="ibtn" aria-label="Your cart, ${plural(n,'item')}" onclick="go('#/tray')">${ic('tray')}${n?`<span class="n">${n}</span>`:''}</button></div>`;
}
/* ---------- Appearance: Light / Dark / Auto (hub munchor #1373). Auto follows the phone and is the default; the head script (index.html #nb-theme) does the work. ---------- */
function appearanceHint(m){ return m==='light'?'Always light, whatever your phone does.':m==='dark'?'Always dark, whatever your phone does.':'Follows your phone (now '+(NBTheme.dark()?'dark':'light')+').'; }
function appearanceHtml(card){
  const m=window.NBTheme?NBTheme.get():'auto', b=(v,l)=>`<button type="button" class="nb-seg${m===v?' on':''}" role="radio" aria-checked="${m===v}" tabindex="${m===v?0:-1}" data-mode="${v}" onclick="nbPick('${v}')">${l}</button>`,
    segs=`<div class="nb-segs" role="radiogroup" aria-labelledby="nbapp-l" onkeydown="nbKey(event)">${b('light','Light')}${b('dark','Dark')}${b('auto','Auto')}</div>`, hint=`<${card?'span':'p'} class="${card?'':'xs muted '}nb-hint" role="status" aria-live="polite">${appearanceHint(m)}</${card?'span':'p'}>`;
  return card?`<div class="r3-app nb-app nb-appcard"><b id="nbapp-l">Appearance</b>${segs}${hint}</div>`:`<div class="nb-app"><div class="fh-kicker" id="nbapp-l">Appearance</div>${segs}${hint}</div>`;
}
function nbPaint(){
  const m=NBTheme.get();
  document.querySelectorAll('.nb-app').forEach(w=>{ w.querySelectorAll('.nb-seg').forEach(b=>{ const on=b.dataset.mode===m; b.classList.toggle('on',on); b.setAttribute('aria-checked',String(on)); b.tabIndex=on?0:-1; }); const h=w.querySelector('.nb-hint'); if(h) h.textContent=appearanceHint(m); });
  document.querySelectorAll('.nb-applink b').forEach(b=>{ b.textContent=m==='light'?'Light':m==='dark'?'Dark':'Auto'; });
}
window.nbPick=function(v){ if(!window.NBTheme) return; NBTheme.set(v); nbPaint(); };
/* radiogroup keys (ARIA APG): arrows move AND select (wrapping), Home/End jump; only the checked one is a tab stop */
window.nbKey=function(e){
  const k=e.key, ORDER=['light','dark','auto']; let i=ORDER.indexOf(NBTheme.get());
  if(k==='ArrowRight'||k==='ArrowDown') i=(i+1)%3; else if(k==='ArrowLeft'||k==='ArrowUp') i=(i+2)%3; else if(k==='Home') i=0; else if(k==='End') i=2; else return;
  e.preventDefault(); nbPick(ORDER[i]);
  const b=e.currentTarget.querySelector('.nb-seg[data-mode="'+ORDER[i]+'"]'); if(b) b.focus();
};
if(window.NBTheme) document.addEventListener('nbtheme',nbPaint);   /* the phone flips while the Menu is open in Auto, or another tab changes it: hint and buttons follow */
window.appearanceSheet=function(){ openSheet(`<div class="fh-auth"><div class="sign" style="font-size:24px">Appearance</div><div class="gap16"></div>${appearanceHtml()}<div class="gap8"></div><button class="btn ghost" onclick="closeSheet()">Done</button></div>`); };
window.accountSheet=function(){
  if(!Auth.user()) return signIn({then:()=>go('#/orders')});
  openSheet(`<div class="fh-auth"><div class="fh-kicker">Signed in</div><div class="sign" style="font-size:24px;word-break:break-all">${esc(Auth.label())}</div>
    <div class="gap16"></div><button class="btn" onclick="closeSheet();go('#/orders')">${ic('receipt','sm')} Your orders</button>
    <div class="gap8"></div><button class="btn ghost" onclick="closeSheet();go('#/bookings')">${ic('tray','sm')} Your bookings</button>
    <div class="gap8"></div><button class="btn ghost msg-acct" onclick="closeSheet();go('#/messages')">${ic('msg','sm')} Messages<span class="hlp-dot msg-badge" hidden></span></button>
    <div class="gap8"></div>${Auth.bridged?'<p class="muted" style="margin:0">You’re signed in with your Munchor account. To sign out or switch accounts, use Munchor.</p>':`<button class="btn ghost" onclick="Auth.signOut()">${ic('logout','sm')} Sign out</button>`}
    <p class="xs muted" style="margin:14px 0 0">This is your Munchor account. Change your details, payment history or delete the account in Munchor Food Hall: <a href="https://foodhall.munchor.com/account" target="_blank" rel="noopener">foodhall.munchor.com</a>.</p></div>`);
  if(window.Messages) Messages.badge();
};
function trayBar(){
  const n=Tray.count(); if(!n)return '';
  return `<div class="actionbar"><button class="btn split" onclick="go('#/tray')"><span>${ic('tray','sm')} View cart · ${n}</span><span>${money(Tray.subtotal())}</span></button></div>`;
}
window.addDish=function(id,node){
  const d=DB.dish(id); if(!d)return; if(d.soldOut){toast('That one’s sold out');return;}
  { const pre=preorderInfo(d); if(pre&&pre.closed){ toast('Pre-orders for that one are closed'); return; } }
  const st=DB.stall(d.stallId); if(st&&st.retail){ toast('This shop is paused. It can’t take orders yet.'); return; }
  if(!st||!st.live){ toast(st&&st.claimed?'Ordering isn’t open yet for this restaurant':st&&st.preview?'Coming soon: ordering opens when the owner claims this page.':'Example stall: it isn’t a real kitchen and can’t take orders. Look for Live kitchens.'); return; }
  if(isClosed(st)){ toast(`${st.name}: ${Status.text(st)}. Try again then, or pick an open kitchen.`); return; }
  if(d.custom) return optionSheet(id);
  Tray.add(id);
  const host=node&&node.closest('.fh-dish,.fh-pop'), img=host&&host.querySelector('.fh-pic img'), from=img?img.getBoundingClientRect():null;
  render();
  const to=document.querySelector('.actionbar .btn')||document.querySelector('.fh-top .ibtn:last-child');
  if(from&&to&&prefersMotion){ const t=to.getBoundingClientRect(), f=document.createElement('img'); f.src=img.src; f.className='fly cut fh-fly'; document.body.appendChild(f);
    const x0=from.left+from.width/2-28,y0=from.top+from.height/2-28,x1=t.left+t.width/2-28,y1=t.top-6;
    f.style.left='0';f.style.top='0';
    f.animate([{transform:`translate(${x0}px,${y0}px) scale(1)`},{transform:`translate(${(x0+x1)/2}px,${Math.min(y0,y1)-80}px) scale(.85) rotate(-14deg)`},{transform:`translate(${x1}px,${y1}px) scale(.4)`,opacity:.5}],{duration:560,easing:'cubic-bezier(.3,.6,.4,1)'}).onfinish=()=>f.remove(); }
  toast(d.name+' added to your cart'+(d.noticeHours?`. It needs ${d.noticeHours} hrs notice: you pick the date at checkout.`:''));
};

/* ============================================================
   THE COURT
   ============================================================ */
const court={style:{}}, courtPos={};
const hideScene=s=>!!(window.R3&&R3.hidden&&R3.hidden(s));   /* r3 flag hideBlankScenes: blank truck panels and blurry unclaimed stills stay off the street */
/* K tg 13419 (12-08): customers never see a Coming soon kitchen (live but paused with no reopening time) on any street, hero card or search; its owner still sees it. A read filter: nothing is deleted. */
const soonHidden=s=>{ try{ if(!s) return false; if(!s.live) return !!(s.preview&&!s.claimed&&!s.sample&&!s.sampleTruck); if(!isPaused(s)) return false; const u=Auth.user(); return !(u&&s.ownerId&&s.ownerId===u.id); }catch(e){ return false; } };
const isTruckStall=s=>!!s&&s.kind==='truck';   /* a food truck stands on Restaurant Row with a Food truck tag (Truck Row was folded in, 12-23) */
const placeStalls=place=>{
  const all=DB.stalls().filter(s=>s.open&&(s.place||'hall')===place&&!hideScene(s)&&!soonHidden(s));
  /* once a place has REAL_ENOUGH live kitchens, the made-up example stalls step aside: a newcomer should only meet
     kitchens they can order from (owner, 2026-11-17: "confusing for ppl that don't know what they are looking at").
     Opening-soon and concept fronts are real businesses, so they stay; unclaimed Coming soon previews and paused kitchens are hidden by soonHidden (K tg 13419). */
  return all.filter(s=>s.live).length>=REAL_ENOUGH?all.filter(s=>!isExample(s)):all;
};
/* a front that isn't taking orders: a real business's preview, one opening soon, or a made-up example (owner, 2026-11-17) */
const notLive=s=>s.claimed?'Opening soon':(s.preview||s.concept||s.placeholder||s.premium)?'Preview':'Example';
const REAL_ENOUGH=3, isExample=s=>!s.live&&!s.claimed&&!s.preview&&!s.concept&&!s.placeholder&&!s.premium;
/* with your location set, the closest live kitchens come first; ones we can't place next; showcase stalls last (near.js) */
/* plates (K tg 11170 + 11185, r3-front.js R3Front.tier): on the Indie Kitchens street OPEN kitchens come first, each group by what its counter shows (a dish photo, then its logo, then its monogram), then closed ones, then coming soon,
   so the street opens on an open kitchen that has a real plate, else the best open one. Inside a group the old order holds (nearest first). With a location set only kitchens you can order from get this order; farther ones keep theirs, after them.
   No script (flag off) or not the hall = the old order. */
function byNear(list,plates){
  if(findState.open) list=list.filter(s=>s.live&&!isClosed(s));
  if(findState.saved) list=list.filter(s=>Fav.has(s.id));
  if(findState.catering) list=list.filter(hasCatering);
  if(findState.trucks) list=list.filter(isTruckStall);
  /* once you've said where you are, the example (showcase) stalls step aside: only real kitchens, closest first */
  if(Near.me) list=list.filter(s=>s.live);
  const pl=plates&&window.R3Front&&R3Front.tier, dist=s=>Near.me&&s.live?(Near.reach(s).mi??5e4):0;
  const k=pl?s=>Near.me&&Near.band(s)!=='near'?1e9+liveRank(s)*1e5+dist(s):liveRank(s)*1e7+R3Front.tier(s)*1e6+dist(s):s=>liveRank(s)*1e5+dist(s);
  return list.map((s,i)=>({s,i,d:k(s)})).sort((a,b)=>a.d-b.d||a.i-b.i).map(x=>x.s);
}
function courtBays(place){
  const want=court.style[place]||'all', st=byNear(placeStalls(place).filter(s=>want==='all'||foodStyle(s)===want),place==='hall');
  if(place==='restaurants') return [{seat:'row_park'}].concat(st,[{vacant:true}]);   // a street: a parklet, the restaurants, then a storefront waiting for the next one
  if(place==='hall') spreadLooks(st);   /* next-door stalls never share a front (r3-looks.js) */
  const out=[]; st.forEach((s,i)=>{ out.push(s); if(i%3===0&&i<st.length-1) out.push({seat:place==='trucks'?'truck_seat':(out.filter(x=>x.seat).length%2?'seat_b':'seat_a')}); });
  return out;
}
function Court(place='hall'){
  const hall=place==='hall', row=place==='restaurants', bays=courtBays(place), stalls=bays.filter(b=>!b.seat&&!b.vacant);
  /* filter by food style: only the styles this place actually has (owner, 2026-10-31) */
  const styles=[...new Set(placeStalls(place).map(foodStyle))].sort((a,b)=>(a==='More')-(b==='More')||a.localeCompare(b)), want=court.style[place]||'all';
  const chip=(k,l)=>`<button class="fh-chip${want===k?' on':''}" aria-pressed="${want===k}" onclick="court.style['${place}']='${esc(k)}';courtPos['${place}']=0;render()">${esc(l)}</button>`;
  const tog=(k,l)=>`<button class="fh-chip${findState[k]?' on':''}" aria-pressed="${!!findState[k]}" onclick="findState.${k}=!findState.${k};courtPos['${place}']=0;render()">${l}</button>`;
  const anyCatering=placeStalls(place).some(hasCatering), anyTrucks=row&&placeStalls(place).some(isTruckStall);
  if(findState.catering&&!anyCatering) findState.catering=false;
  if(findState.trucks&&!anyTrucks) findState.trucks=false;
  const chips=`<div class="fh-chips" role="group" aria-label="Filters">${tog('open','Open now')}${Fav.all().length?tog('saved',`${ic('heart','sm')} Saved`):''}${anyCatering?tog('catering','Catering'):''}${anyTrucks?tog('trucks',`${ic('truck','sm')} Food trucks`):''}${styles.length>1?`<span class="fh-chipsep" aria-hidden="true"></span>${chip('all','All')}${styles.map(x=>chip(x,x)).join('')}`:''}</div>`;
  const v=scr(`${topbar()}${findBar(place,chips)}
    ${orderNow(hall?'':place)}
    <div class="px rise">
      ${hall?'<div class="fh-kicker">Or take a walk</div><div class="gap8"></div><div class="fh-hero" id="hero"><span class="hint">drag to look around</span></div>':''}
      <div class="fh-kicker">${hall?'Under one roof':'On the street'}</div>
      <div class="sign fh-h1">${hall?'Indie Kitchens':'Restaurant Row'}</div>
      ${courtIntro(place,stalls)}
      ${hall?howTo():''}
      ${DB.stalls().some(s=>s.open&&s.live&&(hall||s.place===place))?'':nearPrompt()}
      ${!stalls.length&&!findState.open&&!findState.saved&&!Near.me&&DB.stalls().some(s=>s.open&&(s.place||'hall')===place&&hideScene(s))?`<p class="sm fh-none-near">${ic('truck','sm')}This street is being repainted: its stalls come back as soon as their real fronts are ready. <button class="linkbtn" onclick="go('#/')">Back to the hall</button></p>`:''}
      ${!stalls.length&&(findState.open||findState.saved||findState.catering||findState.trucks)?`<p class="sm fh-none-near">${ic('search','sm')}${findState.catering?'No caterers match here yet':findState.trucks?'No food trucks match here yet':findState.saved?'None of your saved kitchens are here':'Nothing here is open right now'}. <button class="linkbtn" onclick="findState.open=false;findState.saved=false;findState.catering=false;findState.trucks=false;render()">Show all</button></p>`:''}
      ${Near.me&&!placeStalls(place).some(s=>s.live&&Near.reach(s).mi!=null&&!Near.reach(s).far)?`<div class="fh-none-near stack"><p class="sm" style="margin:0">${ic('pin','sm')}No live ${hall?'indie kitchens':'restaurants or food trucks'} within ${Near.FAR_MI} mi of ${esc(Near.me.label)} yet.${stalls.length?' The ones below are farther away: pickup is where they are.':''}</p><div class="gap8"></div>${inviteCook(place)}</div>`:''}
    </div>
    <div class="stroll fh-court">
      <div class="dir" id="dir">${stalls.map(s=>`<button class="dsec" data-id="${s.id}" onclick="courtTo('${s.id}')">${esc(s.name)}</button>`).join('')}</div>
      <div class="track" id="track" tabindex="0" aria-label="The food court">${bays.map(b=>b.vacant
        ?`<section class="bay stallbay vacant" role="button" tabindex="0" aria-label="Your restaurant here: bring your real place" onclick="openForm.tab='rest';go('#/open')"><div class="shotwrap"><img class="bg" src="/img/3d/fc-slice-row_vacant.webp" alt="" loading="lazy" draggable="false"></div><div class="fh-plate"><b>Your restaurant here</b><span>Bring your real place →</span></div></section>`
        :b.seat
        ?`<section class="bay seat" aria-hidden="true"><img class="bg" src="/img/3d/fc-slice-${b.seat}.webp" alt="" loading="lazy" draggable="false"></section>`
        :`<section class="bay stallbay" data-id="${b.id}" role="button" tabindex="0" aria-label="${esc(b.name)}, ${esc(b.cuisine)}, about ${b.wait} minutes" onclick="walkUp('${b.id}',this)" onkeydown="if(event.key==='Enter'){walkUp('${b.id}',this)}">
            <div class="shotwrap">${sliceImg(b)}${board(b)}</div>
            <div class="fh-plate${plateLogo(b)?' haslogo':''}">${plateLogo(b)}<div class="ptxt"><b>${esc(b.name)}</b><span>${b.live?(isClosed(b)&&!b.service?'<em class="cl">Closed</em> ':'<em class="lv">Live</em> '):`<em class="ex">${notLive(b)}</em> `}${b.kind==='truck'?'<em class="bk tk">Food truck</em> ':''}${hasCatering(b)?'<em class="bk">Books ahead</em> ':''}${esc(b.cuisine)}${b.popup?' · Pop-up kitchen':''}${b.kind==='truck'?' · '+esc(truckShort(b)):b.live&&reachShort(b)?' · '+esc(reachShort(b)):` · ~${b.wait} min`}</span></div>${b.premium?`<i>${ic('sparkle','sm')}</i>`:''}</div></section>`).join('')}</div>
      <div class="you" aria-hidden="true"><i id="youdot">${ic('walk','sm')}</i></div>
    </div>
    <div class="px">
      <div class="fh-here" id="heremenu" aria-live="polite"></div>
      <div class="gap24"></div>
      ${row&&!stalls.some(s=>isTruckStall(s)&&s.live&&truckWhere(s).state!=='none')?`<button class="fh-open fh-truckpost" onclick="openForm.tab='truck';go('#/open')"><span class="ico">${ic('truck')}</span><span class="grow"><span class="sign">Run a food truck?</span><br><span class="sm muted">Post today’s spot in SRVD and your truck shows up on Restaurant Row, open, with directions.</span></span>${ic('chevRight')}</button><div class="gap12"></div>`:''}
      <button class="fh-open" onclick="go('#/open')"><span class="ico">${ic('chef')}</span><span class="grow"><span class="sign">Open a stall</span><br><span class="sm muted">Indie kitchens and food trucks join free. Restaurants can bring their real place.</span></span>${ic('chevRight')}</button>
      <p class="xs muted fh-foot">Kitchens marked <b>Live</b> take real orders through Munchor. Ones marked <b>Preview</b> or <b>Example</b> aren’t taking orders.<br>${legalLink('terms')} · ${legalLink('privacy')} · ${legalLink('foodhall_safety')} · <a href="https://foodhall.munchor.com/legal/accessibility" target="_blank" rel="noopener">Accessibility</a> · <a href="mailto:support@munchor.com">Help</a> · <button type="button" class="nb-applink" onclick="appearanceSheet()">Appearance: <b>${window.NBTheme&&NBTheme.get()==='light'?'Light':window.NBTheme&&NBTheme.get()==='dark'?'Dark':'Auto'}</b></button></p>
    </div>`, trayBar());
  v._after=view=>{ if(hall) mountHero(view.querySelector('#hero')); mountCourt(view,place); Near.fill(DB.stalls()); Status.load(); refocusFind(view); };
  return v;
}
function mountCourt(view,place){
  const t=view.querySelector('#track'), dir=view.querySelector('#dir'), dot=view.querySelector('#youdot'); if(!t)return;
  const chips=[...dir.querySelectorAll('.dsec')], bays=[...t.querySelectorAll('.bay')];
  if(!bays.length) return;   /* a street with every stall filtered out (hideBlankScenes) has nothing to stand in front of */
  /* first visit to a row: stand in front of its first business, so the stall you see and the menu below are the same one
     (Restaurant Row used to open on its empty parklet while the menu showed Hapi's — owner, 2026-11-02) */
  if(courtPos[place]) t.scrollLeft=courtPos[place];
  else { const first=bays.find(b=>b.dataset.id); if(first) t.scrollLeft=first.offsetLeft-(t.clientWidth-first.offsetWidth)/2; }
  let curId=null;
  const upd=()=>{
    courtPos[place]=t.scrollLeft; const mid=t.scrollLeft+t.clientWidth/2; let best=bays[0],bd=1e9;
    bays.forEach(b=>{const d=Math.abs(b.offsetLeft+b.offsetWidth/2-mid);if(d<bd){bd=d;best=b;}});
    bays.forEach(b=>b.classList.toggle('here',b===best));
    const id=best.dataset.id||curId||(bays.find(b=>b.dataset.id)||{dataset:{}}).dataset.id; if(id!==curId){ curId=id; const hm=view.querySelector('#heremenu'); if(hm){ hm.innerHTML=hereMenu(id); fillSocial(hm); mountBook(hm); fillTruckOrders(hm); } chips.forEach(c=>{const on=c.dataset.id===id;c.classList.toggle('on',on);if(on)dir.scrollTo({left:c.offsetLeft-(dir.clientWidth-c.offsetWidth)/2,behavior:prefersMotion?'smooth':'auto'});}); }
    dot.style.left=(t.scrollLeft/Math.max(1,t.scrollWidth-t.clientWidth)*100)+'%';
    const bs=best.dataset.id&&DB.stall(best.dataset.id); if(bs&&bs.premium&&bs.premium.includes('interior')) preWalk(bs);
  };
  t.addEventListener('scroll',upd,{passive:true}); upd(); menuJump(view);
}
/* ============================================================
   FIRST VISIT: what this is, and two doors (owner, 2026-11-17: "make it easy for the seller and customers")
   Shown once, only to someone who opens the home screen; a shared store or claim link goes straight to it.
   ?welcome=1 shows it again (for a preview or a demo).
   ============================================================ */
const Welcome={KEY:'munchor_nb_welcome_v1',
  due(){ if(this._done) return false; if(/[?&]welcome=1\b/.test(location.search)) return true; try{ return localStorage.getItem(this.KEY)!=='1'; }catch(e){ return true; } },
  done(){ this._done=true; try{ localStorage.setItem(this.KEY,'1'); }catch(e){} }
};
function WelcomeView(){
  const live=DB.stalls().filter(s=>s.live&&!soonHidden(s));
  return scr(`<div class="nb-welcome">
    <div class="fh-brand nb-wbrand"><picture><source srcset="/img/neighborhood-logo-white.png" media="(prefers-color-scheme: dark)"><img class="nb-logo" src="/img/neighborhood-logo.png" width="103" height="44" alt="The Neighborhood by Munchor" decoding="async"></picture></div>
    <div class="nb-wart" aria-hidden="true"><img src="/img/3d/fc-slice-counter.webp" alt="" draggable="false"><img src="/img/3d/fc-slice-truck.webp" alt="" draggable="false"><img src="/img/3d/fc-slice-row_downtown.webp" alt="" draggable="false"></div>
    <h1 class="sign nb-wh1">Real food from your neighbors</h1>
    <p class="nb-wsub">Order from home cooks, food trucks and local restaurants near you. Pick it up, or get it delivered where the kitchen offers it.</p>
    <div class="nb-wdoors">
      <button class="nb-door" onclick="welcomeGo('eat')"><span class="ico">${ic('bag')}</span><span class="grow"><span class="sign">I’m hungry</span><span class="sm muted">See the kitchens taking orders</span></span>${ic('chevRight')}</button>
      <button class="nb-door" onclick="welcomeGo('sell')"><span class="ico">${ic('chef')}</span><span class="grow"><span class="sign">I sell food</span><span class="sm muted">Open your stall free in a few minutes</span></span>${ic('chevRight')}</button>
    </div>
    <button class="linkbtn nb-wskip" onclick="welcomeGo('look')">Just looking around</button>
    ${live.length?`<p class="xs muted nb-wlive"><i></i>${plural(live.length,'local kitchen')} on Munchor right now</p>`:''}
  </div>`,'','nb-wscr');
}
window.welcomeGo=function(k){ Welcome.done(); if(k==='sell') go('#/open'); else render(); };

/* the kitchens taking orders, real ones only, at the top of the home screen: open first, closest first once we know
   where you are, dish photos first. Tapping one opens its whole menu. */
/* the business's own logo, wherever its name is shown (owner, 2026-11-17: "add the business logo at the bottom"):
   the same uploaded logo the sign above carries; nothing when there is none, and it quietly drops out if it can't load */
const logoSrc=s=>{ const u=String(s&&s.logo||''); return /^https:\/\//i.test(u)||/^\/img\//.test(u)?u:''; };
function plateLogo(s){ const u=logoSrc(s); return u?`<div class="plogo"><img src="${esc(u)}" alt="${esc(s.name)} logo" loading="lazy" draggable="false" onerror="const w=this.closest('.fh-plate');this.parentNode.remove();if(w)w.classList.remove('haslogo')"></div>`:''; }
function courtIntro(place,stalls){
  const n=stalls.filter(s=>s.live&&!isPaused(s)).length, soon=stalls.filter(s=>s.live&&isPaused(s)).length, what={hall:['neighbor','indie kitchens'],restaurants:['restaurant','restaurants']}[place]||['kitchen','kitchens'];
  const t=place==='restaurants'?stalls.filter(s=>s.live&&!isPaused(s)&&isTruckStall(s)).length:0, hasT=place==='restaurants'&&stalls.some(isTruckStall);
  const how=`Swipe along the ${place==='restaurants'?'street':'stalls'}: the menu of the one in front of you shows below. Add from any of them to one cart, and each ${place==='restaurants'?'restaurant':'kitchen'} lets you know when your food is ready.`+(hasT?' Food trucks carry a Food truck tag: order ahead, then pick up where the truck is.':'');
  const later=soon?` <span class="nb-soon">${soon} more coming soon</span>.`:'';
  if(DB.liveWaiting&&DB.liveWaiting()) return '<p class="muted" role="status" style="margin:6px 0 14px">Finding kitchens…</p>';   /* live answer not in yet (first visit): no examples are shown, so no "examples below" line either */
  if(n){ const count=t?(n-t?`${plural(n-t,'restaurant')} and ${plural(t,'food truck')}`:plural(t,'food truck')):plural(n,what[0]); return `<p class="muted" style="margin:6px 0 14px">${count} ${place==='hall'?'cooking from home':'taking orders'}.${later} ${how}</p>`; }
  const soonLine=soon?`<p class="muted" style="margin:6px 0 10px">${plural(soon,what[0])} coming soon: they’re listed, and ordering opens once each one finishes setting up.</p>`:'';
  const tab=place==='restaurants'?'rest':'indie', who=place==='restaurants'?'Own a restaurant?':'Cook from home?';
  return soonLine+`<div class="nb-empty"><p class="nb-emptyt"><b>No ${what[1]} are taking orders here yet.</b> The ones below are examples of how a place looks here, so you can't order from them.</p>
    <button class="btn sm" onclick="openForm.tab='${tab}';go('#/open')">${ic('chef','sm')} ${who} Join free</button></div>`;
}
function orderNow(place=''){
  /* "Order now" is for ordering: a kitchen that's only listed (coming soon, unclaimed) waits on the street below */
  const live=DB.stalls().filter(s=>s.open&&s.live&&!isPaused(s)&&(!place||s.place===place)&&(!findState.catering||hasCatering(s)));   /* the Catering chip filters this row too: it is the first thing a person sees */
  if(!live.length) return '';
  const hasPic=s=>DB.dishes(s.id).some(d=>d.photo);
  const k=s=>(isClosed(s)?1e6:0)+(Near.me?(Near.reach(s).mi??5e4):0)+(hasPic(s)?0:1);
  const list=live.map((s,i)=>({s,i,d:k(s)})).sort((a,b)=>a.d-b.d||a.i-b.i).map(x=>x.s);
  const card=s=>{ const closed=isClosed(s), st=Status.text(s)||'Taking orders', where=reachShort(s);
    return `<button class="nb-card" onclick="go('#/stall/${s.id}')" aria-label="${esc(s.name)}, ${esc(s.cuisine)}${where?', '+esc(where):''}. ${esc(st)}. See menu">
      ${stallPic(s,'nb-cpic')}${logoSrc(s)&&hasPic(s)?`<span class="nb-clogo"><img src="${esc(logoSrc(s))}" alt="" loading="lazy" draggable="false" onerror="this.parentNode.remove()"></span>`:''}
      <span class="nb-cbody"><b class="nb-cname">${esc(s.name)}</b><span class="nb-cmeta">${esc(s.cuisine)}${where?` · ${esc(where)}`:''}</span>
      ${hasCatering(s)||s.kind==='truck'?`<span class="fh-aheadrow">${s.kind==='truck'?'<span class="fh-ahead tk">Food truck</span>':''}${hasCatering(s)?`<span class="fh-ahead">Books ahead</span><span class="fh-from">Catering from ${usd(Math.min(...s.packages.filter(k=>!k.soldOut).map(k=>k.priceCents)))}</span>`:''}</span>`:''}<span class="nb-cst${closed?' off':''}"><i></i>${esc(st)}</span></span></button>`; };
  return `<section class="nb-now" aria-labelledby="nbnow">
    <div class="px"><div class="row nb-nowhd"><div class="grow"><div class="fh-kicker">Real kitchens</div><h2 class="sign nb-h2" id="nbnow">Order now</h2></div>
      ${Near.me?'':`<button class="btn sm ghost nb-where" onclick="whereSheet()">${ic('pin','sm')} Near me</button>`}</div>
    <p class="sm muted nb-nowsub">Tap one to see its menu. You can add from more than one kitchen.</p></div>
    <div class="nb-cards" role="list">${list.map(s=>`<div role="listitem">${card(s)}</div>`).join('')}</div>
  </section>`;
}

/* first visit: how it works, in three steps (owner, 2026-10-31: "the learning curve may be hard") */
function howTo(){
  let seen=false; try{ seen=localStorage.getItem('munchor_fh_howto')==='1'; }catch(e){}
  if(seen) return '';
  return `<div class="fh-howto" id="howto"><div class="row"><b class="grow">How it works</b><button class="ibtn sm" aria-label="Got it, hide this" onclick="hideHowTo()">${ic('x','sm')}</button></div>
    <ol><li><i>1</i><span>Swipe along the stalls below.</span></li><li><i>2</i><span>The menu of the stall in front of you shows underneath. Tap + to add to your cart. You can mix kitchens.</span></li><li><i>3</i><span>Open your cart and pay, then pick up, or get delivery where the kitchen offers it. The kitchen lets you know when it’s ready.</span></li><li><i>4</i><span>Indie kitchens are neighbors cooking from home. You pick up from them, and the exact address comes with your order.</span></li></ol></div>`;
}
window.hideHowTo=function(){ try{ localStorage.setItem('munchor_fh_howto','1'); }catch(e){} const n=$('#howto'); if(n) n.remove(); };
/* how pickup works at a stall — the new part of this for most people (owner, 2026-11-02: "people will ask, how does
   this work?"). Indie kitchens are neighbors cooking from home: the exact spot is theirs to share, and Munchor hands it
   over by the store's own rule (location_reveal): right away, once you've paid, or when your food is ready. */
function pickupCard(s){
  if(!s.live||s.kind==='truck') return '';
  const indie=s.kind!=='restaurant', who=indie?(s.cook||s.name):s.name, area=String(s.area||'').replace(/^coming soon\s*·\s*/i,'');
  const when=s.reveal==='on_paid'?'as soon as you pay':'the moment your order is ready';
  let body;
  if(s.pickupSpot) body=`Pick up at ${s.pickupSpot.meetup?'their meetup spot':'their place'}: <b>${esc(s.pickupSpot.label?s.pickupSpot.label+', ':'')}${esc(s.pickupSpot.address)}</b>.`;
  else if(indie) body=`${esc(who)} cooks from their own kitchen${area?` in <b>${esc(area)}</b>`:''}. You pick up from their kitchen or a meetup spot they choose, and the exact address comes with your order, ${when}.`;
  else body=`Pick up at the restaurant${area?` in <b>${esc(area)}</b>`:''}. The exact address comes with your order, ${when}.`;
  return `<div class="fh-pickup"><div class="fh-kicker">${ic('bag','sm')} How pickup works here</div><p class="sm" style="margin:6px 0 0">${body}${s.delivery?' Or choose delivery at checkout.':''}</p></div>`;
}

/* where a truck is: one short line for its plate, a card above its menu (where, hours, directions, and when it takes orders) */
function truckShort(s){ const w=truckWhere(s); return w.state==='here'?`Here now · ${w.label}`:w.state==='today'?`Today ${w.hours.replace(/^today /,'')}`:w.state==='next'?`Next ${w.hours}`:'Spot not posted yet'; }
function truckCard(s){
  const w=truckWhere(s), dir=w.lat!=null?`https://www.google.com/maps/dir/?api=1&destination=${w.lat},${w.lng}`:'';
  const kick=w.state==='here'?'Posted up now':w.state==='today'?'Today':w.state==='next'?'Next stop':'Where we are';
  if(w.state==='none') return `<div class="fh-truck none"><div class="fh-kicker">${kick}</div><p class="sm muted" style="margin:4px 0 0">This truck hasn’t posted where it is today. ${s.live?'You can still order ahead; it tells you where to pick up.':'Check back soon.'}</p></div>`;
  return `<div class="fh-truck ${w.state}"><div class="fh-kicker">${w.state==='here'?'<i class="dot"></i>':''}${kick}</div>
    <div class="sign" style="font-size:21px;margin-top:2px">${esc(w.label)}</div>
    ${w.address?`<p class="sm muted" style="margin:2px 0 0">${esc(w.address)}</p>`:''}
    <p class="sm fh-truckhrs">${ic('clock','sm')} ${esc(w.hours.charAt(0).toUpperCase()+w.hours.slice(1))}</p>
    ${w.note?`<p class="xs muted" style="margin:2px 0 0">${esc(w.note)}</p>`:''}
    ${s.live?`<p class="xs fh-truckorders" data-orders="${s.liveId}"></p>`:''}
    ${dir?`<a class="btn ghost sm fh-dir" href="${dir}" target="_blank" rel="noopener">${ic('pin','sm')} Get directions</a>`:''}</div>`;
}
/* the truck's ordering hours, next to where it is, so the two never disagree (store_order_status via OpenNow) */
function fillTruckOrders(root){ (root||document).querySelectorAll('[data-orders]').forEach(n=>{ OpenNow.get(n.dataset.orders).then(st=>{ const t=OpenNow.text(st); n.textContent=t?`${t}.`:'Taking orders now.'; n.classList.toggle('closed',!!t); }).catch(()=>{}); }); }

/* ============================================================
   THE MENU BOOK (owner, 2026-11-02: "one long, drawn-out menu is a lot… maybe it slides left and right").
   A kitchen's menus (Lunch / Dinner…, live by the same hours rule as Munchor Food Hall) pick the page set; its sections
   (Starters, Mains, Pizzas… — products.category) are pages you swipe left and right, with tabs that follow.
   A big menu with no sections yet is sorted by dish name until the kitchen sets its own.
   ============================================================ */
const AUTO_SECTIONS=[['Drinks',/\b(tea|soda|coke|sprite|lemonade|juice|water|coffee|latte|smoothie|shake|drink|boba|ramune)\b/i],
  ['Desserts',/(cake|cookie|brownie|dessert|mochi|ice cream|pie\b|cupcake|pudding|churro|cheesecake|macaron|pastry|donut|doughnut)/i],
  ['Kids',/\bkids?\b/i],['Sauces',/\bsauces?\b|\bdressing\b|\bdip\b/i],['Combos',/(combo|platter|family|meal deal|for two|bundle|feast)/i],
  ['Starters',/(gyoza|dumpling|wings?\b|egg ?rolls?|spring rolls?|appetizer|starter|bites|nachos|calamari|tots|sliders|edamame|bruschetta|garlic knots)/i],
  ['Pizza',/(pizza|calzone|stromboli)/i],['Pasta',/(pasta|spaghetti|penne|lasagna|ravioli|fettuccine|linguine|rigatoni|gnocchi)/i],
  ['Burgers & sandwiches',/(burger|sandwich|\bsub\b|wrap|panini|hoagie)/i],['Tacos & burritos',/(taco|burrito|quesadilla|enchilada)/i],
  ['Bowls',/\bbowls?\b/i],['Plates',/(\bplates?\b|hibachi|entr[eé]e)/i],
  ['Rice & sides',/\b(rice|fries|side|soup|miso|salad|slaw|extra|add[- ]?on)\b/i]];
const SECTION_ORDER=['Starters','Plates','Bowls','Pizza','Pasta','Burgers & sandwiches','Tacos & burritos','Mains','Combos','Rice & sides','Sauces','Kids','Desserts','Drinks'];
function autoSection(d){ const hit=AUTO_SECTIONS.find(([,re])=>re.test(d.name||'')); return hit?hit[0]:'Mains'; }
/* the pages of one stall's menu right now: [{key,label,live,note,sections:[{name,dishes}]}] */
function menuPages(s){
  /* the owner can leave sold-out dishes off entirely (stores.hide_sold_out, 0485) */
  const ds=DB.dishes(s.id).filter(d=>!(s.hideSoldOut&&d.soldOut)), menus=(s.menus||[]).filter(m=>m.isActive).sort((a,b)=>a.sort-b.sort), known=new Set(menus.map(m=>m.id));
  const groups=menus.map(m=>({key:m.id,label:m.name,live:menuLiveNow(m),note:menuLiveNow(m)?'':menuHoursText(m),its:ds.filter(d=>d.menuId===m.id)})).filter(g=>g.its.length);
  /* dishes on no menu (or on one that didn't load) are always served — the same "fail open" as Munchor's storefront */
  const loose=ds.filter(d=>!d.menuId||!known.has(d.menuId)&&!(s.menus||[]).some(m=>m.id===d.menuId&&!m.isActive));
  if(loose.length) groups.push({key:'all',label:groups.length?'All day':'Menu',live:true,note:'',its:loose});
  const anySection=ds.some(d=>d.section);
  return groups.map(g=>{
    const by=new Map(); const auto=!anySection&&g.its.length>=8;
    g.its.forEach(d=>{ const k=d.section||(auto?autoSection(d):'Menu'); if(!by.has(k)) by.set(k,[]); by.get(k).push(d); });
    /* photos first, sold out last (owner, 2026-11-13: "photos should be the priority, the logo is for missing
       stuff" / "make sure sold out items are at the bottom"). Stable, so the kitchen's order holds inside each
       group; the same order as Munchor's storefront (src/lib/menuBook.ts dishDisplayOrder). */
    const rank=d=>d.soldOut?2:d.photo?0:1;
    let sections=[...by.entries()].map(([name,dishes])=>({name,dishes:dishes.map((d,i)=>({d,i})).sort((a,b)=>rank(a.d)-rank(b.d)||a.i-b.i).map(x=>x.d)}));
    if(auto) sections.sort((a,b)=>SECTION_ORDER.indexOf(a.name)-SECTION_ORDER.indexOf(b.name));
    return {...g,sections};
  });
}
const bookSel={};
function menuBook(s,{cap=0}={}){
  const pages=menuPages(s); if(!pages.length) return '<div class="empty"><div class="hand">menu’s coming</div></div>';
  const pic=p=>p.sections.some(x=>x.dishes.some(d=>d.photo));
  const sel=bookSel[s.id]||(bookSel[s.id]={menu:(pages.find(p=>p.live&&pic(p))||pages.find(p=>p.live)||pages[0]).key,sec:0});
  const page=pages.find(p=>p.key===sel.menu)||pages[0], tray=Tray.get();
  const menuTabs=pages.length>1?`<div class="fh-menus" role="tablist" aria-label="Menus">${pages.map(p=>`<button role="tab" aria-selected="${p.key===page.key}" class="${p.key===page.key?'on':''}" onclick="bookMenu('${s.id}','${p.key}')">${esc(p.label)}${p.live?'':' <small>· later</small>'}</button>`).join('')}</div>`:'';
  const note=page.live?'':`<p class="sm fh-menunote">${ic('clock','sm')} ${esc(page.note)}. You can look now; ordering opens then.</p>`;
  const stack=pages.length>1, multi=!stack&&page.sections.length>1, heads=multi||(stack&&page.sections.length>1);
  const tabs=multi?`<div class="fh-sectabs" role="tablist" aria-label="Sections">${page.sections.map((x,i)=>`<button role="tab" data-i="${i}" aria-selected="${i===sel.sec}" class="${i===sel.sec?'on':''}" onclick="bookGo(this,${i})">${esc(x.name)} <span>${x.dishes.length}</span></button>`).join('')}</div>`:'';
  const dish=d=>page.live?dishRow(d,s,tray):dishRow({...d,closedMenu:true},{...s,live:false},tray);
  const pagesHtml=page.sections.map((x,i)=>{ const list=cap&&x.dishes.length>cap?x.dishes.slice(0,cap):x.dishes;
    return `<section class="fh-page" data-i="${i}" aria-label="${esc(x.name)}">${heads?`<div class="fh-pagehd">${esc(x.name)}</div>`:''}${list.map(dish).join('')}${list.length<x.dishes.length?`<button class="btn ghost sm fh-seeall" onclick="go('#/stall/${s.id}')">See all ${x.dishes.length} ${esc(x.name.toLowerCase())}</button>`:''}</section>`; }).join('');
  return `<div class="fh-book" data-stall="${s.id}">${menuTabs}${note}${tabs}<div class="fh-pages${multi?' multi':''}" data-sec="${Math.min(sel.sec,page.sections.length-1)}">${pagesHtml}</div>${multi?'<p class="xs muted fh-swipehint">Swipe left or right for more of the menu</p>':''}</div>`;
}
window.bookMenu=function(sid,key){ bookSel[sid]={menu:key,sec:0}; const b=document.querySelector(`.fh-book[data-stall="${sid}"]`), s=DB.stall(sid); if(b&&s){ const cap=b.closest('#heremenu')?6:0; b.outerHTML=menuBook(s,{cap}); mountBook(document); } };
window.bookGo=function(btn,i){ const b=btn.closest('.fh-book'), pg=b&&b.querySelector('.fh-pages'), el=pg&&pg.querySelector(`.fh-page[data-i="${i}"]`); if(el) pg.scrollTo({left:el.offsetLeft-pg.offsetLeft,behavior:prefersMotion?'smooth':'auto'}); };
/* tabs follow the swipe; the page you were on is kept when the screen redraws */
function mountBook(root){
  (root||document).querySelectorAll('.fh-book').forEach(b=>{
    if(b._wired) return; b._wired=true; const pg=b.querySelector('.fh-pages'), sid=b.dataset.stall; if(!pg||!pg.classList.contains('multi')) return;
    const start=+pg.dataset.sec||0, first=pg.querySelector(`.fh-page[data-i="${start}"]`); if(first) pg.scrollLeft=first.offsetLeft-pg.offsetLeft;
    let t=0; pg.addEventListener('scroll',()=>{ cancelAnimationFrame(t); t=requestAnimationFrame(()=>{
      const i=Math.round(pg.scrollLeft/Math.max(1,pg.clientWidth)); if(bookSel[sid]) bookSel[sid].sec=i;
      b.querySelectorAll('.fh-sectabs button').forEach(x=>{ const on=+x.dataset.i===i; x.classList.toggle('on',on); x.setAttribute('aria-selected',on); if(on) x.scrollIntoView({block:'nearest',inline:'center',behavior:prefersMotion?'smooth':'auto'}); });
    }); },{passive:true});
  });
}

/* under the court: the menu of the stall you're standing at (owner, 2026-10-31: "it should be showing that place's menu") */
function hereMenu(id){
  const s=id&&DB.stall(id); if(!s) return '';
  const ds=DB.dishes(id), tray=Tray.get();
  const cateringOnly=(!menuPages(s).length||s.service)&&s.live&&(s.packages||[]).length>0;   /* no plates: the catering line is the whole menu */
  return `<div class="gap24"></div><div class="fh-kicker">You’re at</div>
    <div class="row fh-herehd"><div class="sign grow" style="font-size:26px">${esc(s.name)}</div><button class="btn sm ghost" onclick="go('#/stall/${s.id}')">See full menu ${ic('chevRight','sm')}</button></div>
    <p class="sm muted" style="margin:2px 0 8px">${esc(s.cuisine)}${s.popup?' · Pop-up kitchen':''} · ${waitText(s)} · ${s.live?(isClosed(s)?`<b class="fh-closedtxt">${esc(Status.text(s))}</b>`:`<b class="fh-livetxt">${esc(Status.text(s)||'Live: taking orders')}</b>`):(s.claimed?'Opening soon: ordering isn’t open yet':notLive(s)==='Preview'?'Preview: not taking orders yet':'Example: not a real kitchen, can’t be ordered from')}</p>
    ${(ds.length&&!cateringOnly)?`<div class="nb-menuanchor" data-menu-for="${esc(s.name)}"></div>`:''}
    ${cateringOnly?'':menuBook(s,{cap:6})}
    ${cateringTease(s)}
    ${reachLine(s)}
    ${cateringOnly?'':s.kind==='truck'?truckCard(s):pickupCard(s)}
    ${socialRow(s)}
    ${srvdLinks(s)}`;
}
/* "where's the menu?" (owner, 2026-11-17: "ppl won't see the menu or know to scroll down"): while the menu is below
   the screen, a button floats at the bottom: "See <kitchen>'s menu ↓". One tap scrolls to it; it goes away once the
   menu is on screen or scrolled past. It follows the stall in front of you as you swipe along the row. */
/* "Nora’s Sweet Treats" -> "Nora’s Sweet Treats’", "Hapi HibachiSD" -> "Hapi HibachiSD’s": a name ending in s takes no second s */
const possessive=n=>{ const t=String(n||'').trim(); return /[sS]$/.test(t)?t+'’':t+'’s'; };
function menuJump(view){
  const sc=view&&view.querySelector('.scroll'); if(!sc||view._jump) return;
  const b=document.createElement('button'); b.type='button'; b.className='nb-jump'; b.hidden=true;
  view.appendChild(b); view._jump=b; if(view.querySelector('.actionbar')) b.classList.add('up');
  const target=()=>view.querySelector('.nb-menuanchor');
  const check=()=>{ const a=target(); if(!a){ b.hidden=true; return; }
    const r=a.getBoundingClientRect(), box=sc.getBoundingClientRect();
    b.hidden=!(r.top>box.bottom-120)||!!view.querySelector("#r3card");   /* the r3 street has its own card with Walk in at the bottom: the pill would sit on top of it */
    const who=a.dataset.menuFor||''; const label=`${ic('chevDown','sm')}<span>${who?`See ${esc(possessive(who))} menu`:'See the menu'}</span>`;
    if(b._l!==label){ b._l=label; b.innerHTML=label; b.setAttribute('aria-label',who?`Scroll to ${possessive(who)} menu`:'Scroll to the menu'); } };
  /* land just under whatever sticks to the top (the find bar on the court), with the menu's name in view */
  const covered=()=>{ const box=sc.getBoundingClientRect(); let y=box.top; view.querySelectorAll('.fh-find,.fh-top').forEach(n=>{ const st=getComputedStyle(n).position; if(st==='sticky'||st==='fixed'){ const r=n.getBoundingClientRect(); if(r.top<=box.top+4) y=Math.max(y,r.bottom); } }); return y-box.top; };
  b.onclick=()=>{ const a=target(); if(!a) return; const top=a.getBoundingClientRect().top-sc.getBoundingClientRect().top+sc.scrollTop-covered()-90;
    sc.scrollTo({top,behavior:prefersMotion?'smooth':'auto'}); };
  let t=0; const soon=()=>{ cancelAnimationFrame(t); t=requestAnimationFrame(check); };
  sc.addEventListener('scroll',soon,{passive:true}); const tr=view.querySelector('#track'); if(tr) tr.addEventListener('scroll',soon,{passive:true});
  addEventListener('resize',soon); setTimeout(check,60); setTimeout(check,900);
}
/* business social: the kitchen's own posts and what neighbors post about it, newest first */
function socialRow(s){
  if(!s||!s.live) return '';
  const post=`https://munchor.com/upload?storeId=${encodeURIComponent(s.liveId)}&storeName=${encodeURIComponent(s.name)}`;
  return `<div class="fh-social" data-social="${s.id}"><div class="gap24"></div>
    <div class="row"><div class="grow"><div class="fh-kicker">On Munchor</div><div class="sign" style="font-size:22px">What people are posting</div></div>
      ${/^[0-9a-f-]{36}$/i.test(String(s.liveId))?`<a class="sm fh-srvdlink" href="https://munchor.com/store/${s.liveId}" target="_blank" rel="noopener">Their timeline ${ic('ext','xs')}</a>`:''}</div>
    <div class="fh-posts" aria-live="polite"><div class="fh-post sk"></div><div class="fh-post sk"></div></div>
    <a class="btn ghost sm fh-postbtn" href="${post}" target="_blank" rel="noopener">${ic('camera','sm')} Post about ${esc(s.name)}</a></div>`;
}
function fillSocial(root){
  (root||document).querySelectorAll('.fh-social[data-social]').forEach(n=>{
    const st=DB.stall(n.dataset.social); if(!st)return;
    Social.load(st).then(list=>{ const box=n.querySelector('.fh-posts'); if(!box||!n.isConnected)return;
      if(list===null){ box.innerHTML=`<p class="sm muted">Posts couldn’t load. Check your connection.</p>`; return; }
      if(window.R3&&R3.on('r3')) list=list.filter(p=>!p.fromKitchen);   /* r3: the kitchen's own posts have their own "From the kitchen" row */
      if(!list.length){ box.innerHTML=`<p class="sm muted fh-noposts">No posts about ${esc(st.name)} yet. Eaten here? Be the first to post.</p>`; return; }
      box.innerHTML=list.map(p=>`<a class="fh-post" href="https://munchor.com/post/${p.id}" target="_blank" rel="noopener" aria-label="${p.fromKitchen?'From the kitchen':'Posted by '+esc(p.who.user||'a neighbor')}: ${esc(p.text.slice(0,80))}">
        ${p.pic?`<img src="${esc(p.pic)}" alt="" loading="lazy">${p.video?`<i class="play">${ic('play','sm')}</i>`:''}`:`<span class="txt">${esc(p.text.slice(0,140)||'A post')}</span>`}
        <span class="by ${p.fromKitchen?'k':''}">${p.fromKitchen?'From the kitchen':'@'+esc(p.who.user||'neighbor')}</span></a>`).join('');
    });
  });
}
/* Catering & events: the kitchen's packages. Each "Book this" opens the request form (booking.js) right here: request, kitchen quote, deposit,
   all on the same backend as SRVD, never in a tray, so there is nothing to double-submit. Not shown for kitchens that are not live yet. */
/* catering prices are round numbers: $140, not $140.00 */
const usd=c=>c%100===0?'$'+(c/100):money(c);
function cateringPrice(k){ return `${usd(k.priceCents)}${k.perPerson?' per person':''}`; }
/* Catering showcase: "How many people?" estimate, then a snap carousel of tall event cards (a plain list for one package).
   Each Book opens a sheet BEFORE leaving the site (catering.js). Photo = the kitchen's own; no photo = its art tile. */
function cateringCard(s,{heading=true}={}){
  if(!s||!s.live||!(s.packages||[]).length||!/^[0-9a-f-]{36}$/i.test(String(s.liveId))) return '';
  const ks=s.packages.slice().sort((a,b)=>(a.soldOut?1:0)-(b.soldOut?1:0)), many=ks.length>1, shown=ks.slice(0,24);
  const art=(k,cls)=>k.video?`<span class="fh-pic ${cls}"><video class="hv-clip" src="${esc(k.video)}"${k.photo?` poster="${esc(k.photo)}"`:''} muted loop playsinline preload="none" aria-label="${esc(k.name)}"></video></span>`:k.photo?`<span class="fh-pic ${cls}"><img src="${esc(k.photo)}" alt="" loading="lazy" draggable="false"></span>`:logoTile(s,cls);
  const facts=k=>`<span class="fh-pkgfacts"><em class="fh-pkgprice">${usd(k.priceCents)}</em>${k.perPerson?'<span class="sm fh-pkgper">per person</span>':''}${k.serves?`<span class="fh-feeds">Feeds ${k.serves}</span>`:''}</span>`;
  const bookBtn=(k,extra='')=>k.soldOut?'<span class="sm fh-pkgout">Not taking bookings right now</span>'
    :`<button class="btn fh-book-this${extra}" onclick="bookOpen('${s.id}','${k.productId}',this)" aria-haspopup="dialog" aria-label="Book ${esc(k.name)}${k.depositCents?', '+usd(k.depositCents)+' deposit':''}. Opens the booking request."><span class="t">${k.depositCents?`Book · ${usd(k.depositCents)} deposit`:'Book this package'}</span></button>`;
  const card=(k,i)=>`<article class="fh-ev${k.soldOut?' gone':''}" style="--i:${i}" role="group" aria-roledescription="slide" aria-label="${i+1} of ${shown.length}: ${esc(k.name)}" data-pid="${k.productId}">
      ${art(k,'ev')}<span class="fh-fit" hidden>${ic('check','xs')} Fits your group</span>
      <div class="fh-evbody"><h3 class="fh-evname">${esc(k.name)}</h3>${facts(k)}
        <p class="fh-crowd-line"></p><hr class="fh-hair">
        ${k.depositCents?`<p class="fh-pkgdep">${usd(k.depositCents)} deposit holds your date</p>`:''}${bookBtn(k)}</div></article>`;
  const row=(k,i)=>`<div class="fh-pkg${k.soldOut?' gone':''}" data-pid="${k.productId}">${art(k,'pkg')}
      <div class="grow"><b>${esc(k.name)}</b>${facts(k)}<span class="sm fh-crowd-line"></span>${k.depositCents?`<span class="sm fh-pkgdep">${usd(k.depositCents)} deposit holds your date</span>`:''}${k.desc?`<span class="sm fh-pkgdesc">${esc(k.desc)}</span>`:''}</div>${bookBtn(k)}</div>`;
  const stepper=`<div class="fh-crowd" role="group" aria-labelledby="crowd-l"><span class="fh-crowd-l" id="crowd-l">How many people?</span>
      <span class="ctl"><button class="dn" aria-label="Fewer guests" onclick="crowdBump(-1)">${ic('minus')}</button><span role="spinbutton" tabindex="0" aria-label="Guests" aria-valuemin="${CROWD.min}" aria-valuemax="${CROWD.max}" aria-valuenow="${CROWD.n}" onkeydown="crowdKey(event)" class="n">${CROWD.n}</span><button class="up" aria-label="More guests" onclick="crowdBump(1)">${ic('plus')}</button></span>
      <span class="sm fh-crowd-note">Estimate only. The kitchen confirms the price.</span></div>`;
  const dots=many&&shown.length>1?`<div class="fh-dots" role="group" aria-label="Choose a package">${shown.map((k,i)=>`<button aria-label="Package ${i+1} of ${shown.length}: ${esc(k.name)}" aria-current="${i===0}" onclick="dotGo(this,${i})"></button>`).join('')}</div>`:'';
  return `<section class="fh-cat" aria-label="Catering and events" data-stall="${s.id}">${heading?`<div class="sign" style="font-size:22px">Catering packages</div><p class="sm fh-catnote">Pick a package, send your date. You pay the deposit here once the kitchen confirms.</p>`:''}
    ${many?`<div class="fh-evs" role="region" aria-roledescription="carousel" aria-label="Catering packages" tabindex="0">${shown.map(card).join('')}</div>${dots}`:ks.map(row).join('')}
    ${stepper}</section>`;
}
function cateringTease(s){
  const ks=hasCatering(s)?s.packages.filter(k=>!k.soldOut):[]; if(!ks.length) return '';
  const lo=Math.min(...ks.map(k=>k.priceCents));
  return `<button class="fh-cat-tease" onclick="go('#/stall/${s.id}')">${ic('tray','sm')}<span class="grow"><b>Catering &amp; events</b><br><span class="sm muted">${plural(ks.length,'package')} from ${usd(lo)}</span></span>${ic('chevRight','sm')}</button>`;
}
/* every business here is a Munchor business: its SRVD shop has everything it sells, its SRVD page is where you book it (owner, 2026-10-31) */
function srvdLinks(s){
  if(!s||!s.live||!/^[0-9a-f-]{36}$/i.test(String(s.liveId))) return '';
  return `<div class="fh-srvd"><a class="btn ghost" href="https://srvd.me/store/${s.liveId}" target="_blank" rel="noopener">See what else ${esc(s.name)} sells ${ic('ext','sm')}</a></div>`;
}
window.courtTo=function(id){ const t=$('#track'), b=t&&t.querySelector(`.bay[data-id="${id}"]`); if(b) t.scrollTo({left:b.offsetLeft-(t.clientWidth-b.offsetWidth)/2,behavior:prefersMotion?'smooth':'auto'}); };

/* landing diorama: 9 renders along the court, scrubbed by drag */
function mountHero(host){
  if(!host)return; const N=7, MID=3, still=!prefersMotion; let frames=[], cur=MID, target=MID, shown=-1, drag=null, t0=performance.now();
  const src=i=>`/img/3d/fc-hero-${String(i).padStart(2,'0')}.webp`;
  const img=new Image(); img.className='frames'; img.alt='The Market Hall: marble floors, brass globe lights and a row of kitchen stalls'; img.draggable=false;
  img.onload=()=>host.classList.add('on'); img.src=src(MID); host.appendChild(img);
  const tags=document.createElement('div'); tags.className='fh-htags'; host.appendChild(tags); heroTags(tags,MID);
  setTimeout(()=>{for(let i=0;i<N;i++){const f=new Image();f.decoding='async';f.src=src(i);frames[i]=f;}},400);
  host.addEventListener('pointerdown',e=>{ if(e.target.closest&&e.target.closest('.fh-htag')) return; drag={x:e.clientX,i:target};host.setPointerCapture(e.pointerId);});
  host.addEventListener('pointermove',e=>{if(drag)target=Math.max(0,Math.min(N-1,drag.i-(e.clientX-drag.x)/26));});
  const up=()=>{drag=null;t0=performance.now();}; host.addEventListener('pointerup',up); host.addEventListener('pointercancel',up);
  (function tick(now){ if(!host.isConnected)return; requestAnimationFrame(tick);
    if(!drag&&!still&&now-t0>1500) target=MID+Math.sin((now-t0)/3200)*2.6;
    cur+=(target-cur)*.16; const i=Math.round(cur), f=frames[i]; if(i!==shown&&f&&f.complete&&f.naturalWidth){img.src=f.src;shown=i;heroTags(tags,i);} })(performance.now());
}

/* the REAL indie kitchens on the landing view (owner, 2026-11-02): each rendered stall in the lineup gets the kitchen whose
   stall look matches it (live kitchens first), shown as a name + logo tag over its sign. Nearer stalls get bigger tags;
   a far tag that would collide with a nearer one is left out. Tap one to go to that kitchen's stall below. */
function heroCast(){
  if(!FCHERO||!Array.isArray(FCHERO.lineup)) return [];
  /* the signs you see go to kitchens taking orders first; one that's only coming soon gets no tag at all */
  const pool=placeStalls('hall').filter(s=>!isPaused(s)).map((s,i)=>({s,i})).sort((a,b)=>liveRank(a.s)-liveRank(b.s)||a.i-b.i).map(x=>x.s), used=new Set(), lu=FCHERO.lineup, out=lu.map(()=>null);
  /* r3: the wall belongs to who is open right now. They take the stall slots first (their own look when a slot with it is free, any free slot after),
     then the other kitchens fill what is left. Before this the first kitchen in database order took each look, open or not (only 1-2 open ones showed). */
  const openNow=s=>s.live&&typeof Status!=='undefined'&&typeof isClosed==='function'&&!!Status.of(s)&&!isClosed(s);
  const open=typeof byNear==='function'?byNear(pool.filter(openNow)):pool.filter(openNow), put=(i,k)=>{ out[i]=k; used.add(k.id); };
  const free=i=>!out[i]&&!/^seat/.test(lu[i]);
  open.forEach(k=>{ const i=lu.findIndex((l,j)=>free(j)&&l===k.stall); if(i>=0) put(i,k); });
  open.filter(k=>!used.has(k.id)).forEach(k=>{ const i=lu.findIndex((l,j)=>free(j)); if(i>=0) put(i,k); });
  lu.forEach((look,i)=>{ if(!free(i)) return; const k=pool.find(s=>!used.has(s.id)&&s.stall===look); if(k) put(i,k); });
  return out;
}
function heroTags(host,frame){
  if(!host||!FCHERO) return; const q=(FCHERO.frames||[])[frame]; if(!q){ host.innerHTML=''; return; }
  const cast=heroCast(), boxes=[];
  const order=q.map((c,i)=>({c,i})).filter(o=>o.c&&cast[o.i]).sort((a,b)=>Math.abs(b.c[1][0]-b.c[0][0])-Math.abs(a.c[1][0]-a.c[0][0]));
  host.innerHTML=order.map(({c,i})=>{
    const s=cast[i], w=Math.abs(c[1][0]-c[0][0]), x=(c[0][0]+c[1][0])/2, y=Math.min(c[0][1],c[1][1]);
    if(x<.02||x>.98||y<.03||y>.95||w<.006) return '';
    const logo=/^https:\/\//i.test(String(s.logo||''))?s.logo:'', far=w<.05&&!!logo;
    const sc=far?Math.max(.7,Math.min(1,w*14)):Math.max(.62,Math.min(1,w*3)), bw=(far?.075:.36)*sc, bh=.11*sc;
    /* a tag that would sit on a nearer one steps up a row (twice at most) before it gives up */
    let ty=y, box=null;
    for(let step=0;step<3;step++){ const b0=[x-bw/2,ty-bh,x+bw/2,ty]; if(b0[1]>=.01&&!boxes.some(b=>!(b0[2]<b[0]||b0[0]>b[2]||b0[3]<b[1]||b0[1]>b[3]))){ box=b0; break; } ty-=bh*1.05; }
    if(!box) return '';
    boxes.push(box);
    return `<button class="fh-htag${far?' far':''}" style="left:${(x*100).toFixed(2)}%;top:${(ty*100).toFixed(2)}%;--s:${sc.toFixed(3)}" onclick="event.stopPropagation();heroGo('${s.id}')" aria-label="${esc(s.name)}: go to their stall">${logo?`<i><img src="${esc(logo)}" alt="" draggable="false"></i>`:''}<span>${esc(s.name)}</span></button>`;
  }).join('');
}
window.heroGo=function(id){ courtTo(id); const c=document.querySelector('.fh-court'); if(c) c.scrollIntoView({behavior:prefersMotion?'smooth':'auto',block:'center'}); };

/* walking up to a stall: the stall grows toward its counter, then you're standing at it.
   The paid tier (Lucia's) gets its own rendered walk-in through the arch. */
let _walkV=null;
/* the room behind a store's counter. A bar/event service (s.service: bartender|event_pro, no food kind) on the standard cart_b room gets the same room with an espresso cup and a spirit bottle on the marble (K tg 11761, hub #1404; decor, no sale). Every other store keeps its own picture. */
const counterSrc=s=>s.counterArt||(s.service&&roomKey(s)==='cart_b'?'/img/3d/fc-counter-bar_cart_b.webp?v=bar1':`/img/3d/fc-counter-${roomKey(s)}.webp`);
function preWalk(s){ if(_walkV&&_walkV._for===s.stall)return; const v=document.createElement('video'); v.muted=true; v.playsInline=true; v.setAttribute('playsinline',''); v.preload='auto'; v.src=`/img/3d/walk-fc_${s.stall}-day.mp4`; v.load(); v._for=s.stall; _walkV=v; }
window.walkUp=function(id,node,enter){
  const t=node.parentNode; if(!enter&&!node.classList.contains('here')){   /* enter = a tap that already says "go in" (the plate, See more, the card's Walk in): no bringing the bay to the middle first */ node.scrollIntoView({behavior:prefersMotion?'smooth':'auto',inline:'center',block:'nearest'}); return; }
  if(!prefersMotion||document.querySelector('.walkin')){ go('#/stall/'+id); return; }
  const s=DB.stall(id), wrap=node.querySelector('.shotwrap'), r=wrap.getBoundingClientRect(), W=innerWidth, H=innerHeight;
  const ov=document.createElement('div'); ov.className='walkin doorway'; let done=false;
  const finish=()=>{ if(done)return; done=true; _noSlide=true; go('#/stall/'+id); setTimeout(()=>{ov.classList.add('out');setTimeout(()=>ov.remove(),450);},80); };
  if(s.premium&&s.premium.includes('interior')){   /* only a built dining room has a walk-in clip; a front alone zooms to the door */
    preWalk(s); const v=_walkV; _walkV=null; v.currentTime=0; ov.className='walkin'; ov.appendChild(v);
    ov.style.clipPath=`inset(${Math.max(0,r.top)}px ${Math.max(0,W-r.right)}px ${Math.max(0,H-r.bottom)}px ${Math.max(0,r.left)}px round 8px)`;
    document.body.appendChild(ov); void ov.offsetWidth; ov.classList.add('open'); ov.style.clipPath='inset(0px 0px 0px 0px round 0px)';
    v.addEventListener('ended',finish,{once:true}); v.addEventListener('error',finish,{once:true}); setTimeout(finish,4800);
    setTimeout(()=>{ if(done)return; v.playbackRate=.85; const p=v.play(); if(p&&p.catch)p.catch(finish); },460);
    return;
  }
  const z=document.createElement('div'); z.className='wzoom'; z.innerHTML=wrap.innerHTML; Object.assign(z.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px'});
  const at=document.createElement('img'); at.className='fh-at'; at.src=counterSrc(s); at.alt='';
  ov.append(z,at); document.body.appendChild(ov);
  const truck=s.kind==='truck', k=(truck?1.9:1.7)*W/r.width, cx=(truck?.62:.5)*r.width, cy=(truck?.5:.6)*r.height, tx=W/2-r.left-k*cx, ty=.5*H-r.top-k*cy;
  z.animate([{transform:'none',filter:'blur(0)'},{transform:`translate(${tx}px,${ty}px) scale(${k})`,filter:'blur(3px)'}],{duration:620,easing:'cubic-bezier(.55,0,.8,.45)',fill:'forwards'});
  setTimeout(()=>ov.classList.add('play'),460); setTimeout(finish,1150);
};

/* ============================================================
   A STALL — standing at the counter
   ============================================================ */
/* The shop's wait line. A kitchen whose every dish needs lead time says so instead of "~15 min" (hub munchor #1526); a mix keeps the wait and names the longest notice. */
function waitText(s){
  const ds=DB.dishes(s.id).filter(d=>!d.soldOut), n=maxNotice(ds);
  if(!n||!s.live) return `~${s.wait} min`;
  return ds.every(d=>d.noticeHours)?esc(noticeLabel(n)):`~${s.wait} min · some items need ${n} ${n===1?'hr':'hrs'} notice`;
}
/* Pre-orders: never let a neighbor think it is hot and ready now. "Pre-order · pickup Sat 11/22 · order by Thu 6 PM". */
const _wd=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const fmtDay=t=>{ const x=new Date(t); return `${_wd[x.getDay()]} ${x.getMonth()+1}/${x.getDate()}`; };
const fmtCut=(t,now)=>{ const x=new Date(t), far=(t-now)>6*864e5, h=x.getHours(), m=x.getMinutes(), late=(h===23&&m>=59)||(h===0&&m===0);
  return `${_wd[x.getDay()]}${far?` ${x.getMonth()+1}/${x.getDate()}`:''}${late?'':` ${h%12||12}${m?':'+String(m).padStart(2,'0'):''} ${h<12?'AM':'PM'}`}`; };
function preorderInfo(d,now=Date.now()){
  if(!d||!d.preorder) return null;
  const ready=Date.parse(d.preorderReadyAt||''), cut=Date.parse(d.preorderCutoffAt||''), hasR=isFinite(ready), hasC=isFinite(cut);
  if(hasC&&cut<now) return {closed:true,line:`Ordering closed ${fmtCut(cut,cut)}`,short:'pre-order closed',tile:hasR?ready:null};
  const line=hasC?`Order by ${fmtCut(cut,now)}`:hasR?`Pickup from ${fmtTime(ready)}`:'Not ready today';
  return {closed:false,line,short:hasR?`pre-order · pickup ${fmtDay(ready)}`:'pre-order',tile:hasR?ready:null,cut:hasC?cut:null,ready:hasR?ready:null};
}
const fmtTime=t=>{ const x=new Date(t), h=x.getHours(), m=x.getMinutes(); return `${h%12||12}${m?':'+String(m).padStart(2,'0'):''} ${h<12?'AM':'PM'}`; };
/* the pre-order block of a dish row: a calendar tile for the pickup day, a PRE-ORDER pill, a live "closes in" line with a bar that drains */
function preBlock(pre,now=Date.now()){
  const tile=pre.tile?(()=>{ const t=dateTile(pre.tile); return `<span class="fh-cal${pre.closed?' shut':''}" role="img" aria-label="Pickup ${esc(t.dow)} ${esc(t.mon)} ${t.day}"><b aria-hidden="true">${t.dow}</b><i aria-hidden="true">${t.day}</i><u aria-hidden="true">${t.mon}</u></span>`; })():'';
  const c=pre.cut?closesIn(pre.cut,now):null;
  const live=c?`<span class="fh-closes${c.warm?' warm':''}" data-cut="${pre.cut}"><span class="tx">${esc(c.text)}</span><span class="fh-bar" aria-hidden="true"><i style="transform:scaleX(${c.frac.toFixed(3)})"></i></span></span>`:'';
  return `<span class="fh-pre2${pre.closed?' shut':''}">${tile}<span class="fh-prebody"><span class="fh-prepill${pre.closed?' shut':''}">Pre-order</span>${live}<span class="sm fh-preline${pre.closed?' shut':''}">${esc(pre.line)}</span></span></span>`;
}
function dishRow(d,s,tray){
  const pre=preorderInfo(d);
  return `<div class="fh-dish${d.soldOut?' gone':''}">${foodPic(d)}
    <div class="grow"><b>${esc(d.name)}</b>${d.tag?` <span class="fh-tag">${esc(d.tag)}</span>`:''}<br><span class="sm muted">${esc(d.desc||'')}</span>${d.priceCents==null?'':`<br><em>${money(d.priceCents)}</em>`}${d.noticeHours?`<span class="fh-notice" data-notice="${d.noticeHours}">${esc(noticeLabel(d.noticeHours))}</span>`:''}${pre?preBlock(pre):''}</div>
    ${Tray.qtyOf(d.id)?`<span class="fh-q">${Tray.qtyOf(d.id)}</span>`:''}${!s.live?'':d.soldOut?'<span class="fh-tag">Sold out</span>':Drops&&Drops.holdFor(d)?`<span class="fh-tag">${esc(Drops.holdFor(d))}</span>`:pre&&pre.closed?'<span class="fh-tag">Closed</span>':Near.tooFar(s)?'<span class="fh-tag">Too far</span>':`<button class="fh-add lg" aria-label="${d.custom?'Choose options for':'Add'} ${esc(d.name)}" onclick="addDish('${d.id}',this)">${ic('plus')}</button>`}</div>`;
}
/* #/s/<name>: the store a share link names. Waits for the live menu on a first visit; a name two stores share, or none does, says so. */
function StallBySlug(slug){
  const s=DB.stallBySlug(slug);
  if(s){ history.replaceState(null,'','#/stall/'+s.id); _route='/stall/'+s.id; return StallView(s.id); }
  if(!DB.liveLoaded()&&!window._liveTried) return scr(`${topbar()}<div class="empty"><div class="sign">Finding that kitchen…</div></div>`);
  return scr(`${topbar()}<div class="empty"><div class="sign">We couldn’t find that kitchen</div><p>The link may be old, or the kitchen may have closed its stall.</p><div class="gap16"></div><button class="btn" onclick="goBack('#/')">Walk the Neighborhood</button></div>`);
}
/* Share a store's door. Inside the Munchor app the app's own share sheet opens; in a browser the phone's share sheet; otherwise the link is copied. */
function stallLink(s){ const slug=slugOf(s.name), unique=slug.length>=2&&DB.stalls().filter(x=>x.live&&slugOf(x.name)===slug).length===1; return location.origin+(unique?'/'+slug:'/#/stall/'+s.id); }
function copyLink(url){
  const done=()=>toast('Link copied'), manual=()=>{ try{ window.prompt('Copy this link',url); }catch(e){} };
  if(navigator.clipboard&&navigator.clipboard.writeText) return navigator.clipboard.writeText(url).then(done).catch(()=>{ legacyCopy(url)?done():manual(); });
  legacyCopy(url)?done():manual();
}
function legacyCopy(url){ try{ const t=document.createElement('textarea'); t.value=url; t.setAttribute('readonly',''); t.style.cssText='position:fixed;opacity:0;top:0'; document.body.appendChild(t); t.select(); const ok=document.execCommand('copy'); t.remove(); return ok; }catch(e){ return false; } }
window.shareStall=function(id){
  const s=DB.stall(id); if(!s) return; const url=stallLink(s), title=s.name, text=`${s.name} on Munchor — order from their stall in the Neighborhood`;
  if(window.ReactNativeWebView&&window.ReactNativeWebView.postMessage){ window.ReactNativeWebView.postMessage(JSON.stringify({type:'share',url,title,text})); return; }
  if(navigator.share) return navigator.share({title,text,url}).catch(e=>{ if(!e||e.name!=='AbortError') copyLink(url); });
  copyLink(url);
};
function StallView(id){
  const s=DB.stall(id); if(!s) return scr(`${topbar()}<div class="empty"><div class="sign">We couldn’t find that kitchen</div><div class="gap16"></div><button class="btn" onclick="goBack('#/')">Find food</button></div>`);
  const ds=DB.dishes(id), tray=Tray.get();
  /* a kitchen that only sells catering packages has no menu: the packages are the page, and "pickup when your order is ready" does not apply to a booking */
  const cateringOnly=(!menuPages(s).length||s.service)&&s.live&&(s.packages||[]).length>0;
  const v=scr(`<div class="inside fh-counter${s.preview?' prev':''}"><img src="${esc(counterSrc(s))}" alt="${s.popup?'The serving window of '+esc(s.name)+', looking into the kitchen':'At the counter of '+esc(s.name)}">${s.preview?'<div class="fh-prevband">Preview · not affiliated until claimed</div>':''}
      <div class="inside-top"><div class="row"><button class="ibtn" aria-label="Back" onclick="goBack('${s.place==='restaurants'||s.place==='trucks'?'#/restaurants':'#/'}')">${ic('chevLeft')}</button><span class="grow"></span>${s.live?`<button class="ibtn fh-fav${Fav.has(s.id)?' on':''}" aria-pressed="${Fav.has(s.id)}" aria-label="${Fav.has(s.id)?'Remove '+esc(s.name)+' from saved':'Save '+esc(s.name)}" onclick="toggleFav('${s.id}')">${ic('heart')}</button>`:''}${s.live?`<button class="ibtn" aria-label="Share ${esc(s.name)}" onclick="shareStall('${s.id}')">${ic('share')}</button>`:''}<button class="ibtn" aria-label="Your cart" onclick="go('#/tray')">${ic('tray')}${Tray.count()?`<span class="n">${Tray.count()}</span>`:''}</button></div></div>
      <div class="inside-sign"><span class="sign">${esc(s.name)}</span><small>${esc(s.cuisine)}${s.live&&reachShort(s)?' · '+esc(reachShort(s)):''} · ${s.kind==='truck'||s.popup?'at the window':s.rendered?'inside, rendered from real photos':s.premium&&s.premium.includes('interior')?'inside, the real room':/^row_|^rest_/.test(s.stall)?'at the door':'at the counter'}</small></div></div>
    <div class="px rise">
      <div class="fh-cook">${logoSrc(s)?`<span class="av logo"><img src="${esc(logoSrc(s))}" alt="${esc(s.name)} logo" draggable="false" onerror="const p=this.parentNode;p.classList.remove('logo');p.textContent='${esc(initials(s.cook))}'"></span>`:`<span class="av">${esc(initials(s.cook))}</span>`}<span class="grow"><span class="xs muted">Cooked by</span><br><b>${esc(s.cook)}</b></span></div>
      <div class="fh-badges">${s.live&&Status.text(s)?`<span class="fh-badge nb-st${isClosed(s)?' off':''}"><i></i>${esc(Status.text(s))}</span>`:''}${kindBadge(s)}</div>
      ${reachLine(s)}
      ${s.story?`<p class="hand fh-story${s.story.length>160?' long':''}" onclick="this.classList.remove('long')">“${esc(s.story)}”</p>`:''}
      <div class="facts">${s.area?`<span class="fact">${ic('pin','sm')}${esc(s.area)}</span>`:''}${s.live&&s.service?`<span class="fact">${ic('car','sm')}They come to you</span><span class="fact">${ic('pager','sm')}Quote confirmed in writing</span>`:s.live?`<span class="fact">${ic(s.delivery?'car':'bag','sm')}${s.pickup&&s.delivery?'Pickup or delivery':s.delivery?'Delivery':'Pickup'}</span><span class="fact">${ic('pager','sm')}They let you know when it’s ready</span>`:`<span class="fact">${ic('eye','sm')}${s.claimed?'Opening soon':'Showcase'}</span>`}${s.hours?`<span class="fact">${ic('clock','sm')}${esc(s.hours)}</span>`:''}</div>
      ${s.live?`<div class="fh-open-now" id="opennow" hidden></div>`:((s.claimed||s.preview)?`<p class="xs muted" style="margin:10px 0 0">Ordering isn’t open yet. You can look around now.</p>`:`<p class="xs muted" style="margin:10px 0 0">A showcase stall: it shows what Restaurant Row will look like and isn’t taking orders. Live kitchens are marked <b>Live on Munchor</b>.</p>`)}
      ${dropCards(s)}
      <div class="gap16"></div>${cateringOnly?'':`<div class="sign${DB.dishes(s.id).length?' nb-menuanchor':''}" data-menu-for="${esc(s.name)}" style="font-size:20px">On the menu</div><div class="gap8"></div>`}
      ${cateringOnly?'':s.kind==='truck'?truckCard(s):pickupCard(s)}
      ${cateringOnly?'':menuBook(s)}
      ${cateringCard(s,{heading:true})}
      ${socialRow(s)}
      ${srvdLinks(s)}
      <div style="height:130px"></div>
    </div>`, trayBar());
  v._after=view=>{ if(s.live&&Drops) Drops.get(s.liveId).then(r=>{ if(r.changed&&location.hash.includes(id)) render(); }); mountBook(view); mountCat(view); fillTruckOrders(view); Status.load(); menuJump(view); if(s.live) (fillSocial(view),OpenNow.get(s.liveId,s.delivery&&!s.pickup?'delivery':'pickup')).then(st=>{ const t=OpenNow.text(st), n=view.querySelector('#opennow'); if(n&&t){ n.hidden=false; n.innerHTML=`${ic('clock','sm')}<span>${s.service?'Booking open. Pick a package to check your date.':esc(t)+'. You can still look; checkout opens when they do.'}</span>`; } }); };
  return v;
}

/* ============================================================
   OPTIONS: sizes, sides, add-ons — the same rules as Munchor Food Hall (src/lib/menuOptions.ts):
   radio groups swap, checkbox groups stop at their max, a required radio can't be cleared,
   sold-out options can't be picked. The server prices the choice again at checkout.
   ============================================================ */
const optOut=o=>o.available===false&&!(Number(o.unavailableUntilMs)>0&&Number(o.unavailableUntilMs)<=Date.now());
const optRule=g=>g.min>=1?(g.min===g.max?`Required · choose ${g.min}`:`Required · choose ${g.min}–${g.max}`):(g.max===1?'Optional · choose 1':`Optional · up to ${g.max}`);
const optGroups=d=>(d.groups||[]).map(g=>({id:String(g.id),name:String(g.name||''),min:Number(g.min)||0,max:Number(g.max)||((g.options||[]).length||1),options:(g.options||[]).map(o=>({...o,id:String(o.id)}))}));
function optNeed(d,cur){ for(const g of optGroups(d)){ const n=g.options.filter(o=>cur.includes(o.id)).length; if(n<g.min) return g.min-n===1&&g.min===1?`Choose ${g.name.replace(/^choice of\s+/i,'')}`:`Choose ${g.min-n} more: ${g.name}`; } return null; }
const optState={id:null,cur:[]};
window.optionSheet=function(id){ const d=DB.dish(id); if(!d)return; { const st=DB.stall(d.stallId); if(!st||!st.live) return; } optState.id=id; optState.cur=[]; openSheet(optBody(d)); };
function optBody(d){
  const cur=optState.cur, delta=optGroups(d).reduce((n,g)=>n+g.options.filter(o=>cur.includes(o.id)).reduce((m,o)=>m+(Number(o.priceDeltaCents)||0),0),0), need=optNeed(d,cur);
  return `<div class="fh-opts" id="optsheet"><div class="fh-kicker">Make it yours</div><div class="sign" style="font-size:24px">${esc(d.name)}</div>
    ${optGroups(d).map(g=>`<fieldset class="fh-optg"><legend><b>${esc(g.name)}</b><span class="xs muted">${optRule(g)}</span></legend>
      ${g.options.map(o=>{const on=cur.includes(o.id), out=optOut(o), radio=g.max===1;
        return `<button class="fh-opt${on?' on':''}" role="${radio?'radio':'checkbox'}" aria-checked="${on}" ${out?'disabled':''} data-oid="${esc(o.id)}"><i class="${radio?'r':'c'}">${on?ic('check','xs'):''}</i><span class="grow">${esc(o.name)}${out?' · sold out':''}</span>${Number(o.priceDeltaCents)?`<em>+${money(Number(o.priceDeltaCents))}</em>`:''}</button>`;}).join('')}</fieldset>`).join('')}
    <div class="gap8"></div>
    <button class="btn split" ${need?'disabled':''} onclick="optAdd(this)"><span>${need?esc(need):'Add to cart'}</span><span>${money(d.priceCents+delta)}</span></button></div>`;
}
/* One delegated listener: the option id rides in data-oid (an escaped attribute value), never inside script text. */
document.addEventListener('click',e=>{ const b=e.target.closest&&e.target.closest('[data-oid]'); if(!b||b.disabled||!optIdOk(b.dataset.oid))return; optTap(b.dataset.oid); });
window.optTap=function(oid){ const d=DB.dish(optState.id); if(!d)return; const gs=optGroups(d), g=gs.find(x=>x.options.some(o=>o.id===oid)); if(!g)return;
  const o=g.options.find(x=>x.id===oid), inG=new Set(g.options.map(x=>x.id)), cur=optState.cur;
  if(cur.includes(oid)){ if(!(g.max===1&&g.min>=1)) optState.cur=cur.filter(x=>x!==oid); }
  else if(!optOut(o)){ if(g.max===1) optState.cur=[...cur.filter(x=>!inG.has(x)),oid]; else if(cur.filter(x=>inG.has(x)).length<g.max) optState.cur=[...cur,oid]; }
  const host=$('#optsheet'); if(host) host.outerHTML=optBody(d);
};
window.optAdd=function(btn){ const d=DB.dish(optState.id); { const st=d&&DB.stall(d.stallId); if(!st||!st.live) return; } if(!d||optNeed(d,optState.cur)||btn.dataset.busy)return; btn.dataset.busy='1';
  Tray.add(d.id,optState.cur); closeSheet(); render(); toast(d.name+' added to your cart'); };

/* ============================================================
   THE TRAY → one order, a ticket per stall, one pager
   ============================================================ */
const trayForm={};
/* Lead time in the cart (hub munchor #1526): says which dish needs how much notice and asks for a date and time at least that far out. payStall refuses without one; the server refuses too. */
const pad2=n=>String(n).padStart(2,'0');
const localInput=ms=>{ const x=new Date(ms); return `${x.getFullYear()}-${pad2(x.getMonth()+1)}-${pad2(x.getDate())}T${pad2(x.getHours())}:${pad2(x.getMinutes())}`; };
function noticeNeeded(ls){ const n=maxNotice(ls.map(l=>l.d)); return n; }
function noticeBlock(sid,s,ls,c,del){
  const n=noticeNeeded(ls); if(!n) return '';
  const who=ls.filter(l=>l.d.noticeHours).map(l=>l.d.name), earliest=Date.now()+n*36e5, id='when_'+s.liveId;
  return `<div class="fh-notice-box" role="group" aria-labelledby="${id}_h"><p class="fh-notice-h" id="${id}_h"><b>${esc(who.join(', '))}</b> ${who.length>1?'need':'needs'} ${n} ${n===1?'hour':'hours'} notice.</p>
    <label class="xs muted" for="${id}">Choose a ${del?'delivery':'pickup'} date and time at least ${n} ${n===1?'hour':'hours'} from now</label>
    <input class="input" id="${id}" type="datetime-local" min="${localInput(earliest)}" value="${esc(c.when||'')}" onchange="setWhen('${sid}',this.value)">
    <p class="fh-err fh-werr" data-werr="${sid}" role="alert">${esc(c.whenErr||'')}</p></div>`;
}
function TrayView(){
  const lines=Tray.lines();
  if(!lines.length) return scr(`${topbar()}<div class="px"><div class="empty" style="padding-top:60px"><div class="sign">Your cart is empty</div><div class="hand">pick a kitchen to start</div><div class="gap16"></div><button class="btn" onclick="goBack('#/')">Find food</button>${Auth.user()?`<div class="gap8"></div><button class="btn ghost" onclick="go('#/orders')">Your orders</button>`:''}</div></div>`);
  const by={}; lines.forEach(l=>{(by[l.d.stallId]=by[l.d.stallId]||[]).push(l);});
  const ids=Object.keys(by), live=ids.filter(id=>(DB.stall(id)||{}).live), showcase=ids.filter(id=>!(DB.stall(id)||{}).live);
  /* The food safety notice is about home cooks ("independent sellers in their own kitchens, which Munchor doesn't
     inspect"). Restaurants and food trucks are inspected businesses, so it only shows when the bag has an indie
     kitchen in it (owner, 2026-11-06). payStall asks for it on the same rule: indieKitchen(). */
  const indie=live.some(id=>indieKitchen(DB.stall(id)));
  const needSafety=indie&&!(Auth.user()&&Auth.accepted&&Legal.has('foodhall_safety'));
  const group=sid=>{
    const s=DB.stall(sid), ls=by[sid], c=Checkout.st(s.liveId), sub=ls.reduce((n,l)=>n+l.unit*l.q,0), tip=tipCents(c,sub);
    /* delivery only when you're inside their delivery range, as far as we can tell from where you said you are; the
       address check at checkout is the real answer (near.js) */
    const rr=Near.reach(s), canDel=s.delivery&&rr.delivers;
    if(c.fulfillment==='delivery'&&!canDel&&s.pickup) c.fulfillment='pickup'; if(c.fulfillment==='pickup'&&!s.pickup&&s.delivery) c.fulfillment='delivery';
    const q=c.quote&&c.quote.address===c.address.trim()?c.quote:null, del=c.fulfillment==='delivery';
    return `<div class="fh-trayg live"><div class="hd">${logoTile(s,'av')}<b class="grow">${esc(s.name)}</b><span class="fh-badge live"><i></i>Live</span></div>
      ${isClosed(s)?`<div class="fh-reach far">${ic('clock','sm')}<span><b>${esc(s.name)}</b>: ${esc(Status.text(s))}. You can check out once they’re taking orders again.</span></div>`:''}
      ${rr.far?`<div class="fh-reach far">${ic('pin','sm')}<span><b>${esc(s.name)}</b> is in <b>${esc(rr.cityState||'another area')}</b>, ${esc(Near.fmt(rr.mi))} from you. This is pickup there, not delivery to you.</span></div>`
        :s.delivery&&!canDel&&s.pickup?`<p class="xs muted" style="margin:6px 0 0">${esc(s.name)} delivers within ${rr.radius} mi; you’re ${esc(Near.fmt(rr.mi))} away, so this one is pickup.</p>`:''}
      ${ls.map(l=>`<div class="ln">${foodPic(l.d,'sm')}<span class="grow">${esc(l.d.name)}${l.sel.length?`<br><span class="xs muted">${esc(l.sel.map(x=>x.name).join(', '))}</span>`:''}<br><span class="sm muted">${money(l.unit)}${l.d.preorder?' · '+esc(preorderInfo(l.d).short):''}${l.d.noticeHours?' · '+esc(noticeLabel(l.d.noticeHours)):''}</span></span>
        <span class="fh-qty"><button aria-label="One less ${esc(l.d.name)}" onclick="Tray.setQty('${l.key}',${l.q-1});render()">${ic('minus','sm')}</button><span>${l.q}</span><button aria-label="One more ${esc(l.d.name)}" onclick="Tray.setQty('${l.key}',${Math.min(50,l.q+1)});render()">${ic('plus','sm')}</button></span></div>`).join('')}
      ${noticeBlock(sid,s,ls,c,del)}
      ${s.pickup&&canDel?`<div class="seg fh-seg2" role="tablist" aria-label="Pickup or delivery from ${esc(s.name)}"><button role="tab" aria-selected="${!del}" class="${!del?'on':''}" onclick="setFulfil('${sid}','pickup')">${ic('bag','sm')}Pickup</button><button role="tab" aria-selected="${del}" class="${del?'on':''}" onclick="setFulfil('${sid}','delivery')">${ic('car','sm')}Delivery</button></div>`
        :`<p class="xs muted fh-mode">${ic(del?'car':'bag','xs')} ${del?'Delivery':'Pickup'} only. ${del?'':'You get the pickup spot as soon as it’s paid.'}</p>`}
      ${del?`<div class="field" style="margin-top:10px"><label for="addr_${s.liveId}">Deliver to</label><input class="input" id="addr_${s.liveId}" autocomplete="street-address" value="${esc(c.address)}" placeholder="Street, city, ZIP" enterkeyhint="done" oninput="Checkout.st('${s.liveId}').address=this.value"></div>
        <button class="btn sm ghost" onclick="checkAddress('${sid}',this)">${q&&q.ok?'Check again':'Check delivery to this address'}</button>
        ${q?`<p class="sm fh-quote${q.ok?'':' bad'}">${q.ok?`${ic('check','xs')} Delivers here${q.miles!=null?` (${esc(q.miles)} mi)`:''} · delivery ${money(q.fee)}`:esc(q.msg)}</p>`:''}
        <div class="field fh-phone"><label for="ph_${s.liveId}">Your mobile number</label><input class="input" id="ph_${s.liveId}" type="tel" inputmode="tel" autocomplete="tel-national" value="${esc(phoneVal(c))}" placeholder="(555) 123-4567" enterkeyhint="done" aria-describedby="phh_${s.liveId} phe_${s.liveId}"${c.phoneErr?' aria-invalid="true"':''} oninput="setPhone('${sid}',this.value)" onfocus="setTimeout(()=>this.scrollIntoView({block:'center',behavior:prefersMotion?'smooth':'auto'}),250)">
          <p class="xs muted" id="phh_${s.liveId}">Your driver calls or texts this if they can’t find you. Only the kitchen and your driver get it.</p><p class="fh-err fh-perr" id="phe_${s.liveId}" data-perr="${sid}" role="alert">${esc(c.phoneErr||'')}</p></div>`:''}
      <div class="fh-tips" role="radiogroup" aria-label="Tip for ${esc(s.name)}"><span class="xs muted">Tip</span>${[0,10,15,20].map(p=>`<button role="radio" aria-checked="${c.tipPct===p}" class="${c.tipPct===p?'on':''}" onclick="setTip('${sid}',${p})">${p?p+'%':'None'}</button>`).join('')}${tip?`<span class="xs muted">${money(tip)}</span>`:''}</div>
      <div class="fh-paym" data-paym="${sid}">${payMethodHtml(sid)}</div>
      <div class="fh-err" data-err="${sid}" role="alert"></div>
      <button class="btn split" data-pay="${sid}" onclick="payStall('${sid}',this)"><span class="lbl">${payLbl(sid)}</span><span>${money(sub+tip+(del&&q&&q.ok?q.fee:0))}+</span></button>
      <p class="xs muted" style="margin:6px 0 0">Food${tip?' + tip':''}${del&&q&&q.ok?' + delivery':''}. The service fee and any sales tax are added by Munchor and shown before you pay.</p></div>`;
  };
  const v=scr(`<div class="top"><button class="ibtn" aria-label="Back" onclick="goBack('#/')">${ic('chevLeft')}</button><div class="ttl"><div class="sign" style="font-size:20px">Your cart</div></div><button class="ibtn" aria-label="Your orders" onclick="${Auth.user()?"go('#/orders')":'accountSheet()'}">${ic('receipt')}</button></div>
    <div class="px rise">
      <p class="muted" style="margin:0 0 14px">${live.length>1?`${plural(live.length,'kitchen')}: you pay each one separately, so each gets its own order, and each lets you know when it’s ready.`:'The kitchen lets you know when your order is ready, and you can follow it under Your orders.'}</p>
      ${live.map(group).join('')}
      ${showcase.length?`<div class="fh-trayg"><div class="hd"><b class="grow">Showcase stalls</b></div><p class="sm muted" style="margin:8px 0">These stalls aren’t taking orders yet, so they can’t be checked out.</p><button class="btn sm ghost" onclick="${showcase.map(sid=>by[sid].map(l=>`Tray.setQty('${l.key}',0);`).join('')).join('')}render()">Remove them</button></div>`:''}
      ${indie?`${needSafety?'':`<p class="sm muted fh-safe">Food is made by independent sellers in their own kitchens, which Munchor doesn’t inspect, and may contain allergens. ${legalLink('foodhall_safety')}.</p>`}
      ${needSafety?`<label class="fh-check" id="safety"><input type="checkbox" ${Checkout.safety?'checked':''} onchange="Checkout.safety=this.checked;this.closest('label').classList.remove('need')"><span class="box">${ic('check','sm')}</span><span>Food is made by independent sellers in their own kitchens, which Munchor doesn’t inspect, and may contain allergens. I’ve read the ${legalLink('foodhall_safety')}.</span></label>`:''}`:''}
      <div style="height:120px"></div>
    </div>`);
  const liveIds=live.map(id=>DB.stall(id).liveId);
  v._after=()=>{
    if(live.length&&(Auth.user()||DEMO_CR)) Credits.load(liveIds).then(paintAllPay);
    if(Auth.user()&&!Auth.accepted) Legal.load().then(()=>{ if(Legal.has('foodhall_safety')) render(); }).catch(()=>{});
  };
  return v;
}

/* ============================================================
   THE PAGER: your real order, as the kitchen moves it along (Munchor's order status)
   ============================================================ */
const ORDER_STATE={
  unpaid:{t:'Waiting for payment',sub:'Not charged yet. Finish paying to send it to the kitchen.',bar:4,face:'UNPAID'},
  sent:{t:'Sent to the kitchen',sub:'They’ll accept it in a moment.',bar:18,face:'SENT'},
  accepted:{t:'Accepted',sub:'The kitchen has your ticket.',bar:38,face:'ON IT'},
  cooking:{t:'Cooking',sub:'It’s on the line now.',bar:66,face:'COOKING'},
  ready:{t:'Ready: come get it!',sub:'Your food is up.',bar:100,face:'FOOD’S UP'},
  done:{t:'Picked up',sub:'Enjoy. Come back hungry.',bar:100,face:'ENJOY'},
  canceled:{t:'Canceled',sub:'This order was canceled. If you were charged, the refund goes back to your card.',bar:0,face:'CANCELED'},
  refunded:{t:'Refunded',sub:'The refund is on its way back to your card.',bar:0,face:'REFUNDED'}};
function stateOf(o){ if(!o) return 'sent'; if(o.status==='canceled') return 'canceled'; if(o.status==='refunded') return 'refunded'; if(!o.paid) return 'unpaid';
  return {placed:'sent',accepted:'accepted',preparing:'cooking',ready:'ready',completed:'done'}[o.status]||'sent'; }
const shortNo=id=>String(id||'').slice(0,4).toUpperCase();
function signedOutOrders(){ return scr(`${topbar()}<div class="px"><div class="empty" style="padding-top:60px"><div class="sign">Your orders</div><p class="muted">Sign in to see your orders and where each one is.</p><div class="gap16"></div><button class="btn" onclick="signIn({then:()=>render()})">Sign in</button><div class="gap8"></div><button class="btn ghost" onclick="goBack('#/')">Find food</button></div></div>`); }
function OrderView(id){
  if(typeof Track!=='undefined'&&Track.isDemo(id)) return Track.view(Track.demoOrder(id));
  if(!Auth.user()) return signedOutOrders();
  const o=Orders.get(id);
  if(!o){ const v=scr(`${topbar()}<div class="px"><div class="empty" style="padding-top:60px"><div class="sign">Finding your order…</div><div class="gap16"></div><button class="btn ghost" onclick="go('#/orders')">All your orders</button></div></div>`);
    v._after=()=>Orders.refresh().then(()=>{ if(Orders.get(id)) render(); else { const e=v.querySelector('.empty .sign'); if(e) e.textContent='We couldn’t find that order on this account'; } }).catch(()=>toast('No connection. Try again.')); return v; }
  const k=stateOf(o), S=ORDER_STATE[k], name=storeName(o.store_id), live=!['done','canceled','refunded'].includes(k), del=o.fulfillment==='delivery';
  /* a paid order with somewhere to show on a map gets the live map screen; the pager below stays for unpaid orders, pickup with no kitchen pin, and phones without WebGL */
  if(typeof Track!=='undefined'&&Track.wants(o)) return Track.view(o);
  const items=(o.order_items||[]).map(i=>`<span>${esc(i.qty)} × ${esc(i.name)}</span>`).join('');
  const v=scr(`<div class="top"><button class="ibtn" aria-label="Back" onclick="goBack('#/orders')">${ic('chevLeft')}</button><div class="ttl"><div class="sign" style="font-size:20px">Your pager</div></div><span style="width:46px"></span></div>
    <div class="px rise" style="text-align:center">
      <div class="fh-pager${k==='ready'?' buzz':''}${live?'':' still'}" role="img" aria-label="Order ${esc(shortNo(o.id))}: ${esc(S.t)}"><div class="leds">${Array.from({length:12},(_,i)=>`<i style="transform:rotate(${i*30}deg) translateY(calc(min(230px,62vw) * -.41));animation-delay:${(i*.2).toFixed(1)}s"></i>`).join('')}</div><div class="face"><small>${esc(name.toUpperCase().slice(0,18))}</small><b>${esc(shortNo(o.id))}</b><small>${esc(S.face)}</small></div></div>
      <div class="sign" style="font-size:26px;margin:22px 0 4px">${esc(k==='ready'&&del?'Ready: heading your way':S.t)}</div>
      <p class="muted" style="margin:0 0 6px">${esc(k==='ready'&&del?'The kitchen is handing it to your driver.':S.sub)}</p>
      ${live?`<p class="xs muted fh-livetag"><i></i>Live · updates on its own${o.pickup_time?` · pickup ${esc(clock(o.pickup_time))}`:''}</p>`:''}
    </div>
    <div class="px">
      <div class="fh-ticket ${k==='ready'?'ready':k==='done'?'picked':'cooking'}"><div class="hd">${logoTile(DB.stall('live_'+o.store_id)||{name},'av')}<b class="grow">${esc(name)}</b><span class="fh-state">${esc(S.t)}</span></div>
        <div class="bar"><i style="width:${S.bar}%"></i></div><div class="items">${items}</div></div>
      <div class="fh-tot" style="margin-top:14px"><div><span>${del?'Delivery':'Pickup'} · ${esc(new Date(o.created_at).toLocaleDateString([], {month:'short',day:'numeric'}))} ${esc(clock(o.created_at))}</span><span></span></div><div class="t"><span>${o.paid?'Paid':'Total'}</span><span>${money(o.total_cents||0)}</span></div></div>
      <div class="gap16"></div>
      ${k==='unpaid'?`<button class="btn" onclick="finishPaying('${o.id}',this)">${ic('lock','sm')} Finish paying</button><div class="gap8"></div>`:''}
      <a class="btn ghost fh-order" href="${ORDER_URL(o.id)}" target="_blank" rel="noopener">${del?'Delivery details, receipt & help':'Pickup spot, receipt & help'}${ic('ext','sm')}</a>
      <p class="xs muted" style="margin:8px 0 0;text-align:center">Opens your order in Munchor Food Hall (sign in with the same ${Auth.user().email?'email':'number'}). Message the kitchen or get help there.</p>
      <div class="gap16"></div><button class="btn ghost" onclick="orderAgain('${o.id}',this)">${ic('tray','sm')} Order this again</button>
      <div class="gap8"></div><button class="btn ghost" onclick="go('#/')">Find food</button><div style="height:60px"></div>
    </div>`);
  v._after=()=>{ if(live) window._liveTimer=setInterval(()=>{ if(document.visibilityState==='visible') Orders.refresh().then(ch=>{ if(ch) render(); }).catch(()=>{}); },8000); };
  return v;
}
function OrdersView(){
  if(!Auth.user()) return signedOutOrders();
  const list=Orders.list;
  const v=scr(`<div class="top"><button class="ibtn" aria-label="Back" onclick="goBack('#/')">${ic('chevLeft')}</button><div class="ttl"><div class="sign" style="font-size:20px">Your orders</div></div><button class="ibtn" aria-label="Messages" onclick="go('#/messages')">${ic('msg')}</button><button class="ibtn" aria-label="Account" onclick="accountSheet()">${ic('user')}</button></div>
    <div class="px rise">
      ${list.length?list.map(o=>{const k=stateOf(o);return `<button class="fh-orow" onclick="go('#/order/${o.id}')">${logoTile(DB.stall('live_'+o.store_id)||{name:storeName(o.store_id)},'av')}<span class="grow"><b>${esc(storeName(o.store_id))}</b><br><span class="sm muted">${esc(new Date(o.created_at).toLocaleDateString([], {month:'short',day:'numeric'}))} · ${money(o.total_cents||0)}</span></span><span class="fh-st ${k}">${o.fulfillment==='delivery'&&o.paid&&['sent','accepted','cooking','ready'].includes(k)?'Track on map':esc(ORDER_STATE[k].t.replace(/:.*/,''))}</span>${ic('chevRight','sm')}</button>`;}).join('')
        :`<div class="empty" style="padding-top:40px"><div class="sign">No orders yet</div><div class="hand">your first order is a tap away</div><div class="gap16"></div><button class="btn" onclick="go('#/')">Find food</button></div>`}
      <p class="xs muted" style="margin:18px 0 60px;text-align:center">Every Munchor Food Hall order on this account, from any Munchor app.</p>
    </div>`);
  v._after=()=>Orders.refresh().then(ch=>{ if(ch) render(); }).catch(()=>{ toast('No connection. Showing what we had.'); });
  return v;
}

/* ============================================================
   OPEN A STALL — indie kitchens free; restaurants bring their real place (paid build, price TBD by Munchor)
   ============================================================ */
const openForm={tab:'indie',name:'',style:'counter',addons:{exterior:false,interior:false}};
const TABS={indie:{label:'Indie kitchen',icon:'chef',styles:HALL_STYLES,blurb:'Cooking from home or a shared kitchen? Take a stall in the Market Hall, free. Choose a finish; we set your name in gold.'},
  truck:{label:'Food truck',icon:'truck',styles:TRUCK_STYLES,blurb:'Park on Restaurant Row, free. Choose your truck’s colors; your name goes on the side.'},
  rest:{label:'Restaurant',icon:'store',styles:ROW_STYLES,blurb:'Every restaurant gets a front on Restaurant Row, free. Pick the kind of place you are: a storefront downtown, a building of your own, or a kitchen inside another place. Want diners to see your actual building? Send photos for a real 3D build.'}};
/* the sign-up itself is Munchor's real business onboarding (account, menu, photos, payouts, kitchen screen); this page is the preview */
const JOIN_URL='https://srvd.pro/srvd/join';
/* carry the look and name the cook just tried into the real sign-up; the sign-up stashes them and saves the look on the store (hub munchor #1116).
   Restaurants carry only the name: their front is built by Munchor, not picked. */
function joinHref(){ const f=openForm, q=[]; if(f.tab!=='rest') q.push('stall='+encodeURIComponent(f.style)); const n=(f.name||'').trim().slice(0,28); if(n) q.push('sname='+encodeURIComponent(n)); return JOIN_URL+(q.length?'?'+q.join('&'):''); }
function OpenStall(){
  const f=openForm, T=TABS[f.tab]; if(!T.styles.some(x=>x[0]===f.style)) f.style=T.styles[0][0];
  const demo={name:f.name||'Your Name Here',stall:f.style}, back=f.tab==='truck'||f.tab==='rest'?'#/restaurants':'#/';
  const wants=Object.keys(f.addons).filter(k=>f.addons[k]);
  const mail=`mailto:hello@munchor.com?subject=${encodeURIComponent('3D build for '+(f.name.trim()||'my restaurant'))}&body=${encodeURIComponent(`Restaurant: ${f.name.trim()}\nWhat we want: ${wants.map(k=>'real '+k).join(' + ')||'real exterior / interior'}\nAddress:\n\nPhotos attached: storefront and sign${f.addons.interior?', dining room, bar, counter':''}.`)}`;
  const v=scr(`<div class="top"><button class="ibtn" aria-label="Back" onclick="goBack('${back}')">${ic('chevLeft')}</button><div class="ttl"><div class="sign" style="font-size:20px">Open a stall</div></div><span style="width:46px"></span></div>
    <div class="px rise">
      <div class="seg three" role="tablist">${Object.entries(TABS).map(([k,t])=>`<button role="tab" aria-selected="${f.tab===k}" class="${f.tab===k?'on':''}" onclick="openForm.tab='${k}';render()">${ic(t.icon,'sm')}${t.label}</button>`).join('')}</div>
      <p class="muted" style="margin:14px 0">${T.blurb}</p>
      <div class="fh-preview"><div class="shotwrap">${sliceImg(demo)}${board(demo)}</div></div>
      <div class="fh-styles" role="radiogroup" aria-label="Finish">${T.styles.map(([k,l])=>`<button role="radio" aria-checked="${f.style===k}" class="${f.style===k?'on':''}" onclick="openForm.style='${k}';render()"><img src="/img/3d/fc-slice-${k}.webp" alt="" loading="lazy"><span>${l}</span></button>`).join('')}</div>
      <div class="field"><label for="o_name">${f.tab==='rest'?'Restaurant name':f.tab==='truck'?'Truck name':'Stall name'}</label><input class="input" id="o_name" maxlength="28" value="${esc(f.name)}" placeholder="${f.tab==='truck'?'e.g. The Wing Wagon':'e.g. Mama Rosa’s'}" oninput="openForm.name=this.value;paintPreview()"></div>
      <p class="xs muted" style="margin:4px 0 0">Preview only. You set up the real thing (menu, your own photos, logo, payouts) in the next step.</p>
      ${f.tab==='truck'?`<div class="fh-pickup"><div class="fh-kicker">${ic('pin','sm')} Tell people where you are</div>
        <p class="sm" style="margin:6px 0 10px">Moving today? Post your spot from SRVD any time and Restaurant Row shows it right away: where you are, your hours, and directions.</p>
        <a class="btn ghost sm" style="text-decoration:none" href="https://srvd.pro/srvd/live-selling" target="_blank" rel="noopener">I’m here now: go live</a>
        <div class="gap8"></div><a class="btn ghost sm" style="text-decoration:none" href="https://srvd.pro/srvd/truck-route" target="_blank" rel="noopener">Set my weekly route</a></div>`:''}
      ${f.tab==='rest'?`
      <div class="fh-kicker" style="margin-top:26px">Premium: your real place, in 3D</div>
      <div class="fh-example"><img src="/img/3d/fc-slice-rest_lucia.webp" alt="Lucia’s Trattoria, a custom storefront in 3D"><img src="/img/3d/fc-counter-rest_lucia.webp" alt="Inside Lucia’s, a custom dining room in 3D"></div>
      <p class="xs muted" style="margin:6px 0 12px">Example build: Lucia’s Trattoria (a showcase). Real exterior + real interior.</p>
      ${[['exterior','Real exterior','Your storefront, sign and colors, modeled from photos. Diners see your actual front on Restaurant Row.'],['interior','Real interior','Tap in and walk into your actual room: the layout, the bar, the oven.']].map(([k,t,d])=>`
        <label class="fh-addon${f.addons[k]?' on':''}"><input type="checkbox" ${f.addons[k]?'checked':''} onchange="openForm.addons.${k}=this.checked;render()"><span class="box">${ic('check','sm')}</span><span class="grow"><b>${t}</b><br><span class="sm muted">${d}</span></span></label>`).join('')}
      <div class="fh-price">${ic('sparkle','sm')}<span><b>3D build: pricing coming soon</b><br><span class="sm muted">Open today with a free stall; we swap in your real place when the build is ready. Email us your photos and we’ll quote it.</span></span></div>
      ${wants.length?`<a class="btn ghost fh-order" href="${mail}">${ic('camera','sm')} Email photos for a 3D build</a>`:''}`:''}
      <div class="gap24"></div>
      <a class="btn fh-order" id="o_join" href="${esc(joinHref())}" target="_blank" rel="noopener">${f.tab==='truck'?'Park my truck on Munchor':'Open my stall on Munchor'}${ic('ext','sm')}</a>
      <p class="xs muted" style="text-align:center;margin:10px 0 60px">Free to join. Your stall shows up here, in Munchor Food Hall and in the Munchor app as soon as you go live.</p>
    </div>`);
  return v;
}
window.paintPreview=function(){ const j=document.getElementById('o_join'); if(j) j.href=joinHref(); const b=document.querySelector('.fh-preview .boardname span'); if(b){ const n=openForm.name||'Your Name Here'; b.textContent=n; b.parentNode.style.setProperty('--n',Math.max(6,n.length)); } };
