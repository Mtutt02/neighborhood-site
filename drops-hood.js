/* Drops on the street + the featured visual (drops-menuboard-1206; Munchor migrations 0561 + 0562). Loads after drops.js.
   FLAGS (r3-flags.js, both OFF in the prod build): dropsHoodRow = the "Dropping today" row, the street-card line and the /d/<slug> page;
   featuredVisual = the stall's centre plate shows the cook's featured picture (flyer, this week's drop, hot item or best seller) from featured_for_stores.
   The RULES are pure and sit first so tests/drops-hood.test.mjs can load them in Node with no browser.
   Everything here is read-only and public: open_drops_nearby / drop_by_slug / featured_for_stores return store name, drop times, places left, flyer,
   slug, item names and prices. Never an owner, a buyer, a phone or an email. Fail-open: any error = nothing is drawn and the street is what it was. */

const DH_SLUG=/^[0-9a-f]{8}$/, DH_UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/* only our own storage may supply a picture here (the page's CSP lets any https image in, this does not) */
function dhImg(u,origin){
  try{ if(typeof u!=='string'||u.length>600||!origin) return ''; const x=new URL(u);
    return x.origin===origin&&!x.username&&!x.password&&x.pathname.startsWith('/storage/v1/object/public/')&&!/%2f|%5c|%00/i.test(x.pathname)?x.origin+x.pathname:''; }catch(e){ return ''; }
}
/* "Closes in 2d 4h" / "Closes in 3h 5m" / "Closes in 12m" / "Closed" */
function dhCountdown(cutoffIso,now=Date.now()){
  const ms=Date.parse(cutoffIso||'')-now; if(!isFinite(ms)||ms<=0) return 'Closed';
  const m=Math.floor(ms/60000), d=Math.floor(m/1440), h=Math.floor((m%1440)/60), mm=m%60;
  return d>0?`Closes in ${d}d ${h}h`:h>0?`Closes in ${h}h ${mm}m`:`Closes in ${Math.max(1,mm)}m`;
}
function dhTime(iso,tz,day=true){
  const t=new Date(iso); if(isNaN(t)) return '';
  try{ const z=tz||'America/New_York', time=new Intl.DateTimeFormat('en-US',{timeZone:z,hour:'numeric',minute:'2-digit'}).format(t).replace(':00','');
    return day?new Intl.DateTimeFormat('en-US',{timeZone:z,weekday:'short'}).format(t)+' '+time:time; }catch(e){ return ''; }
}
/* the rows of open_drops_nearby that are safe to draw: a real store id, an 8-hex slug, a cutoff still ahead, a picture only from our storage */
function dhNearbyRows(rows,origin,now=Date.now()){
  if(!Array.isArray(rows)) return [];
  return rows.filter(r=>r&&typeof r.storeId==='string'&&DH_UUID.test(r.storeId)&&typeof r.shareSlug==='string'&&DH_SLUG.test(r.shareSlug)&&typeof r.storeName==='string'&&r.storeName&&Date.parse(r.cutoffAt||'')>now&&(r.state==='open'||r.state==='sold_out'))
    .map(r=>({storeId:r.storeId,storeName:r.storeName.slice(0,60),title:String(r.title||'').slice(0,80),cutoffAt:r.cutoffAt,pickupAt:r.pickupAt,tz:r.tz||'America/New_York',left:typeof r.left==='number'?r.left:null,flyer:dhImg(r.flyerUrl,origin),slug:r.shareSlug,state:r.state}));
}
/* the featured_for_stores answer ({ "<store id>": {...} }) -> { "<store id>": {kind,imageUrl,title,priceCents,productId,dropSlug} }, anything off is dropped */
function dhFeaturedMap(raw,origin){
  const out={}; if(!raw||typeof raw!=='object') return out;
  for(const id of Object.keys(raw)){ const r=raw[id]; if(!DH_UUID.test(id)||!r||typeof r!=='object') continue;
    const kind=['flyer','drop','hot','best'].includes(r.kind)?r.kind:'', img=dhImg(r.imageUrl,origin); if(!kind||!img) continue;
    const imgs=Array.isArray(r.images)?r.images.map(u=>dhImg(u,origin)).filter(Boolean).slice(0,5):[]; if(!imgs.includes(img)) imgs.unshift(img);   /* all the flyers of a kitchen, each from our storage; the first is the one shown
    */out[id]={kind,imageUrl:img,images:imgs.slice(0,5),title:String(r.title||'').slice(0,80),priceCents:typeof r.priceCents==='number'?r.priceCents:null,
      productId:typeof r.productId==='string'&&DH_UUID.test(r.productId)?r.productId:null,dropSlug:typeof r.dropSlug==='string'&&DH_SLUG.test(r.dropSlug)?r.dropSlug:null}; }
  return out;
}
/* where a tap on the centre plate goes: the drop page, the dish, or (flyer) the kitchen */
function dhTarget(f){ return f&&f.kind==='drop'&&f.dropSlug?{to:'drop',slug:f.dropSlug}:f&&(f.kind==='hot'||f.kind==='best')&&f.productId?{to:'item',productId:f.productId}:{to:'stall'}; }

/* ---------------- browser half ---------------- */
const DropsHood=(typeof document==='undefined')?null:{
  near:{rows:[],at:0,ok:false}, feat:{map:{},at:0,ok:false}, pn:null, pf:null,
  on(flag){ try{ return !!(window.R3&&R3.on(flag)); }catch(e){ return false; } },
  origin(){ try{ return typeof LIVE!=='undefined'&&LIVE.url?new URL(LIVE.url).origin:''; }catch(e){ return ''; } },
  rpc(name,body,ms=2500){
    const c=typeof AbortController!=='undefined'?new AbortController():null, t=c?setTimeout(()=>c.abort(),ms):0;
    return fetch(`${LIVE.url}/rest/v1/rpc/${name}`,{method:'POST',headers:{apikey:LIVE.key,Authorization:'Bearer '+LIVE.key,'Content-Type':'application/json'},body:JSON.stringify(body),signal:c?c.signal:undefined})
      .then(r=>r.ok?r.json():null).catch(()=>null).then(x=>{ clearTimeout(t); return x; });
  },
  /* Two independent reads, each cached 60 s and each with its own in-flight promise: the nearby list (one call) and the featured pictures for the live kitchens
     (one call per 200). A featured read that runs BEFORE the live kitchens are loaded has no ids: it asks nothing and caches nothing, so the real one still happens. */
  fetchNear(){
    if(!this.on('dropsHoodRow')) return Promise.resolve(false);
    if(this.pn) return this.pn; if(Date.now()-this.near.at<60000) return Promise.resolve(false);
    return this.pn=this.rpc('open_drops_nearby',{p_limit:20}).then(raw=>{ const had=this.near.rows.length; this.near={rows:dhNearbyRows(raw,this.origin()),at:Date.now(),ok:Array.isArray(raw)}; this.pn=null; return this.near.rows.length!==had; },()=>{ this.pn=null; return false; });
  },
  fetchFeat(){
    if(!this.on('featuredVisual')) return Promise.resolve(false);
    if(this.pf) return this.pf; if(Date.now()-this.feat.at<60000) return Promise.resolve(false);
    let ids=[]; try{ ids=DB.stalls().filter(s=>s.live&&DH_UUID.test(String(s.liveId))).map(s=>s.liveId); }catch(e){}
    if(!ids.length) return Promise.resolve(false);
    const o=this.origin(), chunks=[]; for(let i=0;i<ids.length&&i<400;i+=200) chunks.push(ids.slice(i,i+200));
    return this.pf=Promise.all(chunks.map(c=>this.rpc('featured_for_stores',{p_ids:c}))).then(parts=>{ const map={}; let ok=false; parts.forEach(p=>{ if(p&&typeof p==='object'){ ok=true; Object.assign(map,dhFeaturedMap(p,o)); } }); const had=Object.keys(this.feat.map).length; this.feat={map,at:Date.now(),ok}; this.pf=null; return Object.keys(map).length!==had; },()=>{ this.pf=null; return false; });
  },
  /* resolves true when something new arrived */
  prefetch(){ if(typeof LIVE==='undefined') return Promise.resolve(false); return Promise.all([this.fetchNear(),this.fetchFeat()]).then(r=>r.some(Boolean)); },
  featuredOf(s){ if(!s||!s.live||!this.on('featuredVisual')) return null; return this.feat.map[s.liveId]||null; },
  dropOf(s){ if(!s||!s.live) return null; return this.near.rows.find(r=>r.storeId===s.liveId)||null; },
  /* "Dropping today" row: flyer thumb, store, "Closes in 2d 4h", "8 left". Hidden when empty. Tap = the drop page. */
  rowHtml(){
    const rows=this.near.rows.filter(r=>Date.parse(r.cutoffAt)>Date.now()); if(!rows.length) return '';
    return `<section class="dh-row" aria-label="Dropping soon"><div class="dh-h"><b>Dropping soon</b><span class="muted">${rows.length} ${rows.length===1?'drop':'drops'} open</span></div><div class="dh-scroll">${rows.map(r=>{
      const img=r.flyer?`<img class="dh-img" src="${esc(r.flyer)}" alt="" width="64" height="86" loading="lazy" decoding="async">`:`<span class="dh-img dh-mono" aria-hidden="true">${esc((typeof initials==='function'?initials(r.storeName):r.storeName.slice(0,1)).slice(0,2))}</span>`;
      const left=r.state==='sold_out'?'Sold out':r.left!=null?`${r.left} left`:'';
      return `<button class="dh-card" type="button" onclick="go('#/d/${r.slug}')" aria-label="${esc(r.storeName)}: ${esc(r.title)}. ${esc(dhCountdown(r.cutoffAt))}${left?'. '+esc(left):''}">${img}<span class="dh-t"><b>${esc(r.storeName)}</b><span>${esc(r.title)}</span><i>${esc(dhCountdown(r.cutoffAt))}</i>${left?`<em class="dh-left${r.state==='sold_out'?' out':''}">${esc(left)}</em>`:''}</span></button>`; }).join('')}</div></section>`;
  },
  /* put the row into a drawn Court (once); a late answer fills it in without a redraw */
  mountRow(view,mode){
    if(!view||!this.on('dropsHoodRow')) return;
    const place=()=>{ if(!view.isConnected||view.querySelector('.dh-row')) return; const h=this.rowHtml(); if(!h) return; const sc=view.querySelector('.scroll'); if(!sc) return;
      const t=document.createElement('template'); t.innerHTML=h.trim(); const n=t.content.firstElementChild;
      const st=sc.querySelector('.r3-street'); if(st&&mode!=='regular') st.insertAdjacentElement('afterend',n); else { const top=sc.querySelector('.fh-top'); if(top) top.insertAdjacentElement('afterend',n); else sc.insertBefore(n,sc.firstChild); } };
    /* Court() returns the view BEFORE render() puts it in the page: place the row once it is connected (two frames), and again when a late answer arrives */
    requestAnimationFrame(()=>requestAnimationFrame(place)); if(!this.near.ok||Date.now()-this.near.at>60000) this.prefetch().then(()=>place());
  },
  /* the card under the street: one line when the kitchen in front has a drop open */
  decorateCard(card){
    try{ const c=card&&card.querySelector('.r3-card[data-id]'); if(!c||c.querySelector('.dh-chip')||!this.on('dropsHoodRow')) return;
      const s=DB.stall(c.dataset.id), d=this.dropOf(s), row=c.querySelector('.r3-cl'); if(!d||!row||Date.parse(d.cutoffAt)<=Date.now()) return;
      row.insertAdjacentHTML('beforeend',`<a class="dh-chip" href="#/d/${d.slug}" aria-label="${esc(d.title)}: ${esc(dhCountdown(d.cutoffAt))}">${esc(dhCountdown(d.cutoffAt).replace('Closes in ','Drop · '))}</a>`); }catch(e){}
  },
  /* the page behind /d/<slug>: the flyer, what is in it, when it closes, one button to the kitchen. An ended drop says so and nothing else. */
  page(slug){
    const s=String(slug||'').toLowerCase(), bad=!DH_SLUG.test(s);
    const view=scr(`${topbar()}<div class="px dh-page" id="dhpage"><div class="empty"><div class="sign">${bad?'We couldn’t find that drop':'Finding the drop…'}</div>${bad?'<p>The link may be old.</p><div class="gap16"></div><button class="btn" onclick="goBack(\'#/\')">Walk the Neighborhood</button>':''}</div></div>`);
    if(bad||typeof LIVE==='undefined') return view;
    view._after=v=>{ this.rpc('drop_by_slug',{p_slug:s},4000).then(d=>{ const host=v.querySelector('#dhpage'); if(!host||!v.isConnected) return; host.innerHTML=this.pageHtml(d); }); };
    return view;
  },
  pageHtml(d){
    const none='<div class="empty"><div class="sign">We couldn’t find that drop</div><p>The link may be old.</p><div class="gap16"></div><button class="btn" onclick="goBack(\'#/\')">Walk the Neighborhood</button></div>';
    if(!d||typeof d!=='object'||typeof d.storeName!=='string'||!DH_UUID.test(String(d.storeId||''))) return none;
    const o=this.origin(), fly=dhImg(d.flyerUrl,o), name=esc(d.storeName.slice(0,60)), sid='live_'+d.storeId;
    const go_=`<button class="btn" onclick="go('#/stall/${sid}')">Order from ${name}</button>`;
    if(d.ended) return `<div class="dh-hero ended">${fly?`<img class="dh-flyer" src="${esc(fly)}" alt="Flyer from ${name}" decoding="async">`:''}</div><h1 class="fh-h1">${name}</h1><p class="dh-end"><b>This drop ended.</b> Follow for next week.</p><div class="gap16"></div>${go_}`;
    const items=(Array.isArray(d.items)?d.items:[]).filter(i=>i&&typeof i.name==='string').slice(0,12), open=d.state==='open'||d.state==='sold_out'||d.state==='soon';
    const left=d.left!=null?(d.left===0?'Sold out':`${d.left} left`):'';
    const cta=open&&d.state!=='soon'&&left!=='Sold out'?go_:`<button class="btn ghost" onclick="go('#/stall/${sid}')">See ${name}</button>`;
    /* the one action sits right under the times, above the dish list, so it is on the first screen on a phone */
    return `<div class="dh-hero">${fly?`<img class="dh-flyer" src="${esc(fly)}" alt="Flyer: ${esc(String(d.title||'').slice(0,80))}, ${name}" decoding="async">`:''}</div>
      <div class="fh-kicker">${name}</div><h1 class="fh-h1">${esc(String(d.title||'This week’s drop').slice(0,80))}</h1>
      <p class="dh-when"><b>${esc(dhCountdown(d.cutoffAt))}</b>${left?` · ${esc(left)}`:''}</p>
      <p class="muted">Order by ${esc(dhTime(d.cutoffAt,d.tz))}. Pickup ${esc(dhTime(d.pickupAt,d.tz))}${d.pickupNote?' · '+esc(String(d.pickupNote).slice(0,80)):''}.</p>
      <div class="gap8"></div>${cta}
      ${items.length?`<ul class="dh-items">${items.map(i=>`<li><span>${esc(i.name.slice(0,60))}</span>${typeof i.priceCents==='number'?`<b>${esc(money(i.priceCents).replace(/\.00$/,''))}</b>`:''}</li>`).join('')}</ul>`:''}`;
  }
};
if(DropsHood) window.DropsHood=DropsHood;
