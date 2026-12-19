/* Drops + "Text me when orders open" (hub munchor #1425 lane B; Munchor migration 0530).
   The RULES are pure and sit first so tests/drops.test.mjs can load them in Node with no browser.
   The browser half reads the kitchen's live drops (RPC store_open_drops: anyone may read it, no personal data), shows one card per drop, holds the
   dishes of a drop that is sold out / closed / not open yet, and joins a person to the kitchen's list through the drop-signup function (no account).
   The server is the judge: an order for a held dish is refused at checkout (drop_sold_out / drop_closed / drop_not_open) even if this file is stale. */

const DROP_CONSENT='Msg & data rates may apply. Reply STOP to cancel.';
/* soon | open | closed | sold_out, from the drop's own times + the server's count. Same order of checks as the database (drop_state). */
function dropStateNow(d,now=Date.now()){
  const o=Date.parse(d.opensAt||''), c=Date.parse(d.cutoffAt||'');
  if(isFinite(o)&&now<o) return 'soon';
  if(isFinite(c)&&now>=c) return 'closed';
  if(d.state==='sold_out') return 'sold_out';
  return 'open';
}
function dropWhenText(iso,tz){
  const t=new Date(iso); if(isNaN(t)) return '';
  const zone=tz||'America/New_York';
  try{
    const day=new Intl.DateTimeFormat('en-US',{timeZone:zone,weekday:'short',month:'short',day:'numeric'}).format(t);
    const time=new Intl.DateTimeFormat('en-US',{timeZone:zone,hour:'numeric',minute:'2-digit'}).format(t).replace(':00','');
    return `${day}, ${time}`;
  }catch(e){ return ''; }
}
function dropHeadline(d,now=Date.now()){
  const st=dropStateNow(d,now);
  if(st==='sold_out') return {state:st,head:'Sold out',sub:d.title,canOrder:false};
  if(st==='closed') return {state:st,head:'Orders closed',sub:d.title,canOrder:false};
  if(st==='soon') return {state:st,head:'Opens soon',sub:d.title,canOrder:false};
  const left=d.left!=null&&d.maxOrders?` · ${d.left} of ${d.maxOrders} left`:'';
  return {state:st,head:'Orders open',sub:d.title+left,canOrder:true};
}
/* why one dish can't be ordered because of a live drop, or '' */
function dropHold(drops,productId,now=Date.now()){
  const d=(drops||[]).find(x=>(x.productIds||[]).includes(productId)); if(!d) return '';
  const st=dropStateNow(d,now);
  return st==='sold_out'?'Sold out':st==='closed'?'Closed':st==='soon'?'Opens soon':'';
}
/* the person typed a phone and/or an email: either is enough, a filled one has to look right (the server checks again) */
function dropContact(email,phone){
  const e=String(email||'').trim(), p=String(phone||'').trim();
  if(!e&&!p) return {error:'Add a phone number or an email so we can tell you.'};
  if(e&&!/^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/.test(e)) return {error:'That email does not look right. Check it and try again.'};
  if(p){ const d=p.replace(/\D/g,''), ok=/^[+\d\s().-]+$/.test(p)&&(d.length===10||(d.length===11&&d[0]==='1'))&&/^[2-9]/.test(d.length===11?d.slice(1):d); if(!ok) return {error:'Use a 10 digit US phone number, like (919) 555-1234.'}; }
  return {email:e,phone:p};
}
function dropJoined(r){
  if(r.text&&r.textsPending) return r.email?'You are on the list. We will email you when a drop opens. Texts are pending carrier approval, so we have not started texting yet.':'You are on the list. Texts are pending carrier approval, so we cannot text you yet. Add an email too and we will use that until texts start.';
  if(r.text) return 'You are on the list. We will text you when a drop opens.';
  return 'You are on the list. We will email you when a drop opens.';
}

/* ---------------- browser half ---------------- */
const Drops=(typeof document==='undefined')?null:{
  cache:{}, inflight:{},
  list(liveId){ const c=this.cache[liveId]; return c?c.list:[]; },
  /* one fetch per kitchen per minute; fail-open: any error means "no drops" and the page is exactly what it was */
  get(liveId){
    const c=this.cache[liveId], now=Date.now();
    if(this.inflight[liveId]) return this.inflight[liveId];
    if(c&&now-c.at<60000) return Promise.resolve({list:c.list,changed:false});
    return this.inflight[liveId]=fetch(`${LIVE.url}/rest/v1/rpc/store_open_drops`,{method:'POST',headers:{apikey:LIVE.key,Authorization:'Bearer '+LIVE.key,'Content-Type':'application/json'},body:JSON.stringify({p_store:liveId})})
      .then(r=>r.ok?r.json():null).catch(()=>null).then(rows=>{
        const okRows=Array.isArray(rows), list=okRows?rows.filter(x=>x&&typeof x.id==='string'&&Array.isArray(x.productIds)):[];
        const changed=!(c&&c.ok)&&okRows;
        this.cache[liveId]={list,at:Date.now(),ok:okRows}; delete this.inflight[liveId];
        return {list,changed};
      });
  },
  holdFor(d){ const s=DB.stall(d.stallId); return s&&s.live?dropHold(this.list(s.liveId),d.productId):''; },
  /* true once the database answered (migration 0530 applied): until then nothing drop-related is drawn, not even the form */
  ready(liveId){ const c=this.cache[liveId]; return !!(c&&c.ok); }
};

function dropCards(s){
  if(!Drops||!s||!s.live||!Drops.ready(s.liveId)) return '';
  const now=Date.now(), cards=Drops.list(s.liveId).map(d=>{
    const h=dropHeadline(d,now);
    return `<div class="fh-drop${h.canOrder?'':' off'}" role="group" aria-label="Drop: ${esc(d.title)}"><b class="fh-drophead">${esc(h.head)}</b><span class="fh-dropsub">${esc(h.sub)}</span>
      <span class="sm muted">Order by ${esc(dropWhenText(d.cutoffAt,d.tz))}</span><span class="sm muted">Pickup ${esc(dropWhenText(d.pickupAt,d.tz))}${d.pickupNote?' · '+esc(d.pickupNote):''}</span></div>`;
  }).join('');
  if(s.preview) return cards;
  return `${cards}<form class="fh-droplist" id="droplist" onsubmit="return joinDropList(event,'${esc(s.liveId)}')" novalidate>
    <b>Text me when orders open</b><span class="sm muted">Join ${esc(s.name)}'s list. We tell you the minute a new drop opens.</span>
    <input type="tel" name="phone" inputmode="tel" autocomplete="tel" placeholder="Mobile number" aria-label="Mobile number" maxlength="20">
    <input type="email" name="email" inputmode="email" autocomplete="email" autocapitalize="none" placeholder="or email" aria-label="Email" maxlength="254">
    <input type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px;opacity:0;height:0;width:0">
    <p class="sm fh-err fh-droperr" role="status" aria-live="polite" hidden></p>
    <button class="btn" type="submit">Join the list</button>
    <span class="xs muted">By tapping Join you agree to get texts or emails from ${esc(s.name)} through Munchor about new drops. ${esc(DROP_CONSENT)}</span></form>`;
}
if(typeof window!=='undefined') window.joinDropList=function(ev,liveId){
  if(ev&&ev.preventDefault) ev.preventDefault();
  const f=document.getElementById('droplist'); if(!f||f.dataset.busy==='1') return false;   /* one tap, one request */
  const err=f.querySelector('.fh-droperr'), btn=f.querySelector('button'), say=m=>{ err.textContent=m; err.hidden=!m; };
  const c=dropContact(f.email.value,f.phone.value); if(c.error){ say(c.error); return false; }
  say(''); f.dataset.busy='1'; btn.disabled=true; const old=btn.textContent; btn.textContent='Joining…';
  fetch(`${LIVE.url}/functions/v1/drop-signup`,{method:'POST',headers:{apikey:LIVE.key,Authorization:'Bearer '+LIVE.key,'Content-Type':'application/json'},
    body:JSON.stringify({storeId:liveId,email:c.email,phone:c.phone,source:'stall',website:f.website.value})})
    .then(async r=>({ok:r.ok,d:await r.json().catch(()=>({}))})).catch(()=>({ok:false,d:{}}))
    .then(({ok,d})=>{
      f.dataset.busy=''; btn.disabled=false; btn.textContent=old;
      if(!ok||!d.ok){ say(ok?'We could not save that just now. Please try again.':(d.error&&!/non-2xx/i.test(d.error)?d.error:'We could not save that just now. Check your connection and try again.')); return; }
      f.innerHTML=`<b>You are on the list</b><span class="sm" role="status" aria-live="polite">${esc(dropJoined(d))}</span>`;
    });
  return false;
};
