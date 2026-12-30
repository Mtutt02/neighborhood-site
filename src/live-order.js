/* ============================================================
   REAL ORDERING: Munchor sign-in, server-priced orders, Stripe's card form, live order status.
   Same backend and contract as Munchor Food Hall (munchor-mobile supabase/functions/stripe-order-checkout):
   the app sends product ids + quantities only and the server prices everything; the card form is
   Stripe's own iframe, so a card number never touches this app. Nothing here can mark an order paid.
   ============================================================ */
"use strict";
/* the versions a buyer must have agreed to; keep in step with munchor-mobile src/data/legal.ts */
const LEGAL={terms:'2026-08-24',privacy:'2026-08-31',foodhall_safety:'2026-07-12'};
const LEGAL_TITLE={terms:'Terms of Service',privacy:'Privacy Policy',foodhall_safety:'Food Safety Notice'};
const LEGAL_URL=id=>`https://foodhall.munchor.com/legal/${id}`;
const ORDER_URL=id=>`https://foodhall.munchor.com/order/${id}`;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const legalLink=id=>`<a href="${LEGAL_URL(id)}" target="_blank" rel="noopener">${LEGAL_TITLE[id]}</a>`;

const sb=(typeof supabase!=='undefined'&&typeof LIVE!=='undefined')
  ? supabase.createClient(LIVE.url,LIVE.key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false,storageKey:'munchor_hub_auth'}})
  : null;

/* ---------- account ---------- */
const Auth={session:null,accepted:null,
  user(){ return this.session&&this.session.user||null; },
  label(){ const u=this.user(); return u?(u.email||(u.phone?'+'+u.phone:'your account')):''; },
  async init(){
    if(!sb) return;
    try{ const {data}=await sb.auth.getSession(); this.session=data.session; }catch(e){}
    sb.auth.onAuthStateChange((ev,s)=>{ if(this.bridged) return; const was=!!this.session; this.session=s; if(!s) this.wipeUser(); if(was!==!!s) render(); });
    if(this.session) Orders.refresh().then(()=>render()).catch(()=>{});
    if(window.Bridge) Bridge.start();   /* embedded sign-in bridge (bridge.js): asks the Munchor app for its session; no answer = nothing changes */
  },
  /* everything that belongs to one account, cleared at once (sign-out, and an account switch in the Munchor app) */
  wipeUser(){ this.accepted=null; Orders.list=[]; Credits.reset(); try{ localStorage.removeItem(PHONE_KEY); }catch(e){} Object.values(Checkout.by).forEach(c=>{ c.phone=''; c.phoneSet=false; c.phoneErr=''; }); },
  /* ---- embedded in the Munchor app: its account wins while embedded; this page's own saved session is left alone, never deleted ---- */
  bridged:false, ownGet:null,
  /* the server vouches for the token (signature, expiry, user exists); nothing is stored. A plain fetch on purpose: sb.auth.getUser(jwt) deletes THIS page's own saved session when the answer is "session not found" */
  async verify(token){
    try{
      const r=await fetch(LIVE.url+'/auth/v1/user',{headers:{apikey:LIVE.key,Authorization:'Bearer '+token}});
      if(!r.ok) return {data:{user:null},error:{status:r.status}};
      const u=await r.json(); return {data:{user:u&&u.id?u:null},error:null};
    }catch(e){ return {data:{user:null},error:e}; }
  },
  /* an account switch or the fall-back to this page's own session: also forget the last person's delivery address, price quote and card-attempt key, and close what they were looking at */
  wipeBridgeUser(){ this.wipeUser(); if(!window._sheetLock){ try{ Checkout.by={}; }catch(e){} try{ closeSheet(); }catch(e){} }   /* never mid-payment (the sheet lock is on while a card is being confirmed) */
    if(/^#\/orders?(\/|$)/.test(location.hash||'')) go('#/'); },
  useBridge(s,had){
    if(!this.bridged){ this.ownGet=sb.auth.getSession; try{ sb.auth.stopAutoRefresh(); }catch(e){} }
    this.bridged=true;
    /* the ONE override: fn(), rest, functions and realtime all read the token through auth.getSession */
    sb.auth.getSession=async()=>{
      const cur=Auth.session;
      if(Auth.bridged&&cur&&cur.expires_at*1000-Date.now()<15000&&window.Bridge){ const ok=await Bridge.ask(); if(!ok&&Auth.session&&Auth.session.expires_at*1000<=Date.now()) Bridge.clear('expired'); }
      if(!Auth.bridged) return sb.auth.getSession();      /* the bridge ended while we asked: answer from the page's own session, never the dead token */
      return {data:{session:Auth.session},error:null};
    };
    const changed=!had||had.id!==s.user.id;      /* a token refresh for the same person changes nothing they see */
    if(had&&had.id!==s.user.id) this.wipeBridgeUser();      /* a DIFFERENT person was here: forget them. First use with nobody signed in forgets nothing (the saved phone and open pages stay) */
    this.session=s;
    try{ sb.realtime.setAuth(); }catch(e){}
    if(changed){ Orders.refresh().then(()=>render()).catch(()=>{}); render(); }
  },
  dropBridge(){
    if(!this.bridged) return;
    this.bridged=false; this.wipeBridgeUser();
    sb.auth.getSession=this.ownGet; this.ownGet=null;
    try{ sb.auth.startAutoRefresh(); }catch(e){}
    sb.auth.getSession().then(({data})=>{ this.session=data&&data.session||null; try{ sb.realtime.setAuth(); }catch(e){} if(this.session) Orders.refresh().catch(()=>{}); if(!window._sheetLock) closeSheet(); render(); }).catch(()=>{ this.session=null; render(); });
  },
  async token(){
    if(!sb) return null;
    try{ const {data}=await sb.auth.getSession(); this.session=data.session; return data.session?data.session.access_token:null; }catch(e){ return null; }
  },
  async signOut(){ if(this.bridged){ try{ toast('To sign out, use Munchor'); }catch(e){} return; }   /* embedded: signing out is the Munchor app's job, and this page's own saved session is not ours to end */
    try{ await sb.auth.signOut(); }catch(e){} this.session=null; this.accepted=null; Orders.list=[]; Credits.reset(); closeSheet(); toast('Signed out'); go('#/'); }
};

/* clickwrap proof lives in legal_acceptances (RLS: a user reads and writes only their own rows), exactly as the Munchor apps record it */
const Legal={
  async load(){
    if(Auth.accepted) return Auth.accepted;
    const who=Auth.user()&&Auth.user().id;
    const {data,error}=await sb.from('legal_acceptances').select('doc,version'); if(error) throw error;
    const m={}; (data||[]).forEach(r=>{ (m[r.doc]=m[r.doc]||[]).push(r.version); });
    if((Auth.user()&&Auth.user().id)!==who) return m;   /* the person changed while this was loading: do not keep their agreements for the new account */
    Auth.accepted=m; return m;
  },
  has(id){ const m=Auth.accepted; return !!(m&&m[id]&&m[id].includes(LEGAL[id])); },
  async record(ids){
    const u=Auth.user(); if(!u) return; await Legal.load();
    const need=ids.filter(id=>!Legal.has(id)); if(!need.length) return;
    const {error}=await sb.from('legal_acceptances').insert(need.map(id=>({user_id:u.id,doc:id,version:LEGAL[id]})));
    if(error&&error.code!=='23505') throw error;
    need.forEach(id=>{ (Auth.accepted[id]=Auth.accepted[id]||[]).push(LEGAL[id]); });
  }
};

/* ---------- the server ---------- */
async function fn(body,name='stripe-order-checkout'){
  let r=await fn1(body,name);
  /* embedded: a 401 means the token ran out before the page knew. Ask the Munchor app once more and retry that one call once (a 401 means nothing was done). Still 401 = this page's own sign-in. */
  if(r.status===401&&Auth.bridged&&window.Bridge){ if(await Bridge.refreshOnce()) r=await fn1(body,name); if(r.status===401) Bridge.clear('401'); }
  return r;
}
async function fn1(body,name){
  const tok=await Auth.token(); if(!tok) return {status:401,data:{error:'Sign in first.'}};
  let res;
  try{ res=await fetch(`${LIVE.url}/functions/v1/${name}`,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+tok},body:JSON.stringify(body)}); }
  catch(e){ return {status:0,data:{error:'offline'}}; }
  let data={}; try{ data=await res.json()||{}; }catch(e){}
  return {status:res.status,data};
}
/* the server's own reason, in words a diner can act on (never a raw code) */
function why(r,fallback){
  const d=(r&&r.data)||{}, e=String(d.error||'');
  if(r&&r.status===0||e==='offline') return 'No connection. Check your signal and try again. Nothing was charged.';
  if(r&&r.status===401) return 'Your sign-in expired. Sign in again; your cart is still here.';
  if(d.code==='store_closed'||/store_closed/.test(e)) return d.message||d.error&&!/^store_closed$/.test(d.error)&&d.error||'This kitchen just closed for orders. Nothing was charged.';
  if(e==='delivery_too_far') return `That address is ${d.miles!=null?d.miles+' miles':'too far'} away; this kitchen delivers up to ${d.maxMiles} miles. Try pickup.`;
  if(e==='delivery_quote_unavailable') return 'We couldn’t price delivery right now. Try pickup, or try again in a minute.';
  if(/delivery_tier_changed|delivery_fee_changed/.test(e)) return 'The delivery price just changed. Check the address again to see the new fee.';
  if(d.code==='drop_sold_out'||d.code==='drop_closed'||d.code==='drop_not_open') return (d.error||'That drop is not taking orders.')+' Nothing was charged.';
  if(e==='pickup_slot_full') return 'That pickup time just filled up. Nothing was charged.';
  if(e==='tax_changed') return 'This kitchen just updated its sales tax. Tap again to see the new total. Nothing was charged.';
  /* 0574 deals: the server's own sentence for a code, or a deal that changed since the cart asked */
  if(d.code==='promo_invalid') return (d.error||dealErrorText(d.reason))+' Nothing was charged.';
  if(d.code==='discount_changed') return d.message||'A deal at this store just changed. Check the new total and tap again. Nothing was charged.';
  if(/not active/i.test(e)) return 'This Munchor account is paused, so it can’t order. Contact support@munchor.com.';
  if(/^(Invalid order request|Unknown action)$/.test(e)) return fallback;
  return e||fallback;
}

/* ---------- your orders ---------- */
const TERMINAL=['completed','canceled','refunded'];
const Orders={list:[],
  async refresh(){
    const u=Auth.user(); if(!u||!sb) return [];
    const COLS='id,status,paid,total_cents,subtotal_cents,fee_cents,tax_cents,tip_cents,delivery_fee_cents,balance_cents,fulfillment,created_at,store_id,pickup_time,order_items(name,qty)';
    /* 0574: the deal lines for the receipt; a database without them falls back to the same list as before */
    let q=await sb.from('orders').select(COLS+',discount_cents,discount_sponsor,discount_lines').eq('buyer_id',u.id).order('created_at',{ascending:false}).limit(25);
    if(q.error) q=await sb.from('orders').select(COLS).eq('buyer_id',u.id).order('created_at',{ascending:false}).limit(25);
    if(q.error) q=await sb.from('orders').select('id,status,paid,total_cents,fulfillment,created_at,store_id').eq('buyer_id',u.id).order('created_at',{ascending:false}).limit(25);
    if(q.error) throw q.error;
    if(!Auth.user()||Auth.user().id!==u.id) return [];   /* the person changed while this was loading: their list is not for the new account */
    const before=new Map(this.list.map(o=>[o.id,o.status+(o.paid?1:0)]));
    this.list=q.data||[]; buzzReady(); return this.list.some(o=>before.get(o.id)!==o.status+(o.paid?1:0))||before.size!==this.list.length;
  },
  get(id){ return this.list.find(o=>o.id===id); },
  active(){ return this.list.find(o=>o.paid&&!TERMINAL.includes(o.status)); }
};
function storeName(id){ const s=DB.stall('live_'+id); return s?s.name:'A Munchor kitchen'; }
/* the pager buzzes once per order, the moment the kitchen marks it ready (any screen, while the app is open) */
function buzzReady(){
  let seen={}; try{ seen=JSON.parse(localStorage.getItem('munchor_hub_buzzed'))||{}; }catch(e){}
  Orders.list.forEach(o=>{ if(o.status==='ready'&&!seen[o.id]){ seen[o.id]=1; try{ navigator.vibrate&&navigator.vibrate([220,90,220,90,320]); }catch(e){} toast(storeName(o.store_id)+': your food’s up!'); } });
  try{ localStorage.setItem('munchor_hub_buzzed',JSON.stringify(seen)); }catch(e){}
}
setInterval(()=>{ if(Auth.user()&&Orders.active()&&document.visibilityState==='visible'&&!/^\/order/.test((location.hash||'').slice(1))) Orders.refresh().catch(()=>{}); },15000);
document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='visible'&&Auth.user()) Orders.refresh().then(ch=>{ if(ch&&/^\/order/.test(location.hash.slice(1))) render(); }).catch(()=>{}); });

/* ---------- is the kitchen taking orders right now? (store_order_status, readable signed out) ---------- */
const OpenNow={by:{},
  /* channel: a delivery-only kitchen (a caterer that drops off) is judged on delivery; its pickup channel is switched off, which read as "Coming soon" (K tg 16575) */
  async get(storeId,channel='pickup'){
    const key=channel==='pickup'?storeId:storeId+':'+channel, c=this.by[key]; if(c&&Date.now()-c.at<60000) return c.v;
    try{ const {data,error}=await sb.rpc('store_order_status',{p_store:storeId,p_channel:channel==='delivery'?'delivery':'pickup'}); if(error) throw error; this.by[key]={v:data,at:Date.now()}; return data; }
    catch(e){ return null; }
  },
  text(st){
    if(!st||st.accepting!==false) return '';
    const at=st.reopensAt?new Date(st.reopensAt):null;
    /* reason is a code (closed / paused / off), never shown as is */
    return at?`Closed now · opens ${typeof Status!=='undefined'?Status.time(st.reopensAt,st.timezone):at.toLocaleString([], {weekday:at.toDateString()===new Date().toDateString()?undefined:'short',hour:'numeric',minute:'2-digit'})}`
      :st.pausedIndefinitely?'Coming soon':st.reason==='closed'?'Closed right now':'Not taking orders right now';
  }
};

/* ============================================================
   SIGN IN: a code by email or text. New accounts tick the agreement box first, like every Munchor app.
   ============================================================ */
const signin={step:'start',via:'email',email:'',phone:'',name:'',agree:false,code:'',sentAt:0,busy:false,err:'',then:null};
function e164(p){ const d=String(p).replace(/[^\d+]/g,''); if(/^\+\d{10,15}$/.test(d)) return d; const n=d.replace(/\D/g,''); if(n.length===10) return '+1'+n; if(n.length===11&&n[0]==='1') return '+'+n; return ''; }
const emailOk=s=>/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(s).trim());
window.signIn=function(opts={}){ signin.then=opts.then||null; signin.title=opts.title||''; signin.lead=opts.lead||''; signin.err=''; if(signin.step==='code'&&Date.now()-signin.sentAt>10*60000) signin.step='start'; paintSignIn(); };
function paintSignIn(){
  const s=signin, target=s.via==='email'?s.email:s.phone;
  if(s.step==='code') openSheet(`<div class="fh-auth">
      <div class="sign" style="font-size:26px">Enter your code</div>
      <p class="muted" style="margin:6px 0 16px">We sent a code to <b>${esc(target)}</b>. It works for about an hour.</p>
      <div class="field"><label for="a_code">Code</label><input class="input fh-code" id="a_code" inputmode="numeric" autocomplete="one-time-code" maxlength="8" value="${esc(s.code)}" placeholder="••••••" enterkeyhint="go" oninput="signin.code=this.value.replace(/\\D/g,'');this.value=signin.code;if(signin.code.length===6||signin.code.length===8)verifyCode()"></div>
      <div class="fh-err" id="a_err" role="alert">${esc(s.err)}</div>
      <button class="btn" id="a_go" onclick="verifyCode()">Sign in</button>
      <div class="row fh-authlinks"><button class="lnk" onclick="signin.step='start';signin.code='';signin.err='';paintSignIn()">Use a different ${s.via==='email'?'email':'number'}</button><button class="lnk" id="a_resend" onclick="sendCode(true)">Send a new code</button></div>
    </div>`);
  else openSheet(`<div class="fh-auth">
      <div class="sign" style="font-size:26px">${esc(s.title||'Sign in to order')}</div>
      <p class="muted" style="margin:6px 0 14px">${esc(s.lead||'Use your Munchor account, the same one as Munchor and Food Hall. No password: we send you a code.')}</p>
      <div class="seg" role="tablist" aria-label="Get the code by"><button role="tab" aria-selected="${s.via==='email'}" class="${s.via==='email'?'on':''}" onclick="signin.via='email';signin.err='';paintSignIn()">Email</button><button role="tab" aria-selected="${s.via==='phone'}" class="${s.via==='phone'?'on':''}" onclick="signin.via='phone';signin.err='';paintSignIn()">Text message</button></div>
      <div class="gap8"></div>
      ${s.via==='email'
        ?`<div class="field"><label for="a_id">Email</label><input class="input" id="a_id" type="email" inputmode="email" autocomplete="email" autocapitalize="off" spellcheck="false" value="${esc(s.email)}" placeholder="you@example.com" enterkeyhint="send" oninput="signin.email=this.value.trim();authErr('')" onkeydown="if(event.key==='Enter')sendCode()"></div>`
        :`<div class="field"><label for="a_id">Mobile number</label><input class="input" id="a_id" type="tel" inputmode="tel" autocomplete="tel" value="${esc(s.phone)}" placeholder="(555) 123-4567" enterkeyhint="send" oninput="signin.phone=this.value;authErr('')" onkeydown="if(event.key==='Enter')sendCode()"></div>`}
      <label class="fh-check"><input type="checkbox" ${s.agree?'checked':''} onchange="signin.agree=this.checked;paintSignIn()"><span class="box">${ic('check','sm')}</span><span><b>New to Munchor?</b> I have read and agree to the ${legalLink('terms')} and ${legalLink('privacy')}.</span></label>
      ${s.agree?`<div class="field"><label for="a_name">Your first name <span class="muted">(optional)</span></label><input class="input" id="a_name" autocomplete="given-name" value="${esc(s.name)}" placeholder="So the kitchen can call you" oninput="signin.name=this.value"></div>`:''}
      <div class="fh-err" id="a_err" role="alert">${esc(s.err)}</div>
      <button class="btn" id="a_go" onclick="sendCode()">Send my code</button>
      ${s.via==='phone'?'<p class="xs muted" style="margin:10px 0 0">One text with your code. Message and data rates may apply.</p>':''}
    </div>`);
  const i=$('#sheet input.input'); if(i&&!('ontouchstart' in window)) setTimeout(()=>i.focus(),60);
}
window.authErr=authErr;
function authErr(msg){ signin.err=msg; const e=$('#a_err'); if(e) e.textContent=msg; }
function authBusy(on,label){ signin.busy=on; window._sheetLock=on; const b=$('#a_go'); if(b){ b.disabled=on; if(label) b.textContent=label; } }
window.sendCode=async function(resend){
  const s=signin; if(s.busy) return;
  if(resend&&Date.now()-s.sentAt<30000){ authErr(`You can ask for a new code in ${Math.ceil((30000-(Date.now()-s.sentAt))/1000)} seconds.`); return; }
  const email=s.email.trim(), phone=e164(s.phone);
  if(s.via==='email'&&!emailOk(email)){ authErr('That email doesn’t look right. Check it and try again.'); return; }
  if(s.via==='phone'&&!phone){ authErr('Enter a US mobile number, or a full number starting with +.'); return; }
  authBusy(true,'Sending…'); authErr('');
  const name=s.name.trim().slice(0,40);
  const options={shouldCreateUser:!!s.agree,data:{signup_app:LIVE.app,...(s.agree&&name?{display_name:name,name}:{})}};
  let error=null;
  try{ ({error}=await sb.auth.signInWithOtp(s.via==='email'?{email,options}:{phone,options})); }catch(e){ error={message:'offline'}; }
  authBusy(false,resend?null:'Send my code');
  if(error){
    const m=String(error.message||'');
    if(/signups? not allowed|user not found|not found/i.test(m)) return authErr(`We couldn’t find a Munchor account for that ${s.via==='email'?'email':'number'}. New here? Tick the box above to create one.`);
    if(/offline|fetch/i.test(m)) return authErr('No connection. Check your signal and try again.');
    if(/rate|security purposes|too many/i.test(m)) return authErr('Too many codes in a row. Wait a minute, then try again.');
    if(/phone.*(provider|disabled)|sms/i.test(m)) return authErr('We can’t send texts right now. Use email instead.');
    return authErr(m||'We couldn’t send a code. Try again.');
  }
  s.sentAt=Date.now(); s.step='code'; s.code=''; s.err=''; paintSignIn();
  if(resend) toast('New code sent');
};
window.verifyCode=async function(){
  const s=signin; if(s.busy) return;
  if(!/^\d{6,8}$/.test(s.code)){ authErr('Enter the code from your '+(s.via==='email'?'email':'text')+'.'); return; }
  authBusy(true,'Signing in…'); authErr('');
  let res;
  try{ res=s.via==='email'?await sb.auth.verifyOtp({email:s.email.trim(),token:s.code,type:'email'}):await sb.auth.verifyOtp({phone:e164(s.phone),token:s.code,type:'sms'}); }
  catch(e){ res={error:{message:'offline'}}; }
  if(res.error||!res.data||!res.data.session){
    authBusy(false,'Sign in');
    const m=String(res.error&&res.error.message||'');
    return authErr(/offline|fetch/i.test(m)?'No connection. Check your signal and try again.':/expired|invalid/i.test(m)?'That code didn’t work or has expired. Check it, or send a new one.':(m||'That code didn’t work.'));
  }
  Auth.session=res.data.session;
  /* the box ticked before the account existed becomes the acceptance record now there is a user to attach it to */
  try{ if(s.agree) await Legal.record(['terms','privacy']); else await Legal.load(); }catch(e){}
  authBusy(false); const then=s.then; Object.assign(signin,{step:'start',code:'',agree:false,name:'',then:null,err:'',title:'',lead:''});
  closeSheet(); toast('Signed in'); Orders.refresh().catch(()=>{}); render();
  if(then) setTimeout(then,120);
};

/* signed in but never agreed to the current Terms/Privacy (an old account, or the docs changed): ask once, before any order */
function legalGate(then){
  const missing=['terms','privacy'].filter(id=>!Legal.has(id));
  openSheet(`<div class="fh-auth"><div class="sign" style="font-size:26px">One thing first</div>
    <p class="muted" style="margin:6px 0 14px">Please review and agree to the following to use your account.</p>
    <label class="fh-check"><input type="checkbox" id="lg_box" onchange="$('#lg_go').disabled=!this.checked"><span class="box">${ic('check','sm')}</span><span>I have read and agree to the ${missing.map(legalLink).join(' and ')}.</span></label>
    <div class="fh-err" id="lg_err" role="alert"></div>
    <button class="btn" id="lg_go" disabled>Agree and continue</button></div>`);
  $('#lg_go').onclick=async()=>{ const b=$('#lg_go'); if(b.dataset.busy) return; b.dataset.busy='1'; b.disabled=true;
    try{ await Legal.record(missing); closeSheet(); then&&then(); }catch(e){ $('#lg_err').textContent='We couldn’t save that. Check your connection and try again.'; b.dataset.busy=''; b.disabled=false; } };
}

/* ============================================================
   CHECKOUT: one order per kitchen (the server prices it), then Stripe's card form
   ============================================================ */
const Checkout={by:{},safety:false,
  st(storeId){ return this.by[storeId]||(this.by[storeId]={fulfillment:'pickup',tipPct:0,address:'',quote:null,attempt:null,pay:'card',phone:'',phoneSet:false,phoneErr:'',
    code:null,codeTry:null,codeInput:'',codeErr:'',dealNote:'',deal:null}); }
};

/* the cart lines as the server wants them: ids and quantities only, never a price */
function reqLines(stallId){
  return groupLines(stallId).map(l=>({productId:l.d.productId||String(l.d.id).replace(/^lp_/,''),qty:l.q,...(l.opts.length?{optionIds:[...l.opts].sort()}:{})})).filter(l=>UUID.test(l.productId));
}

/* ---------- 0574 deals: the kitchen's specials and codes, priced by the server (deals.js) ---------- */
function dealKey(stallId){
  const s=DB.stall(stallId), c=Checkout.st(s.liveId), g=groupLines(stallId), sub=g.reduce((n,l)=>n+l.unit*l.q,0);
  const q=c.quote&&c.quote.ok&&c.quote.address===c.address.trim()?c.quote:null, del=c.fulfillment==='delivery'&&q?q.fee:0;
  return JSON.stringify([reqLines(stallId),c.fulfillment,c.codeTry||c.code||'',del,tipCents(c,sub)]);
}
/* ask the server what comes off this exact cart; settles a code being tried, takes off one that no longer fits */
async function refreshDeal(stallId,force){
  const s=DB.stall(stallId); if(!s||!s.liveId) return false; const c=Checkout.st(s.liveId);
  const key=dealKey(stallId);
  if(!force&&c.deal&&c.deal.key===key) return false;
  if(!(Deals.specials[s.liveId]||[]).length&&!c.code&&!c.codeTry){ const had=!!c.deal; c.deal=null; return had; }
  const [lines,fulfillment,code,del,tip]=JSON.parse(key);
  const q=await Deals.quote(s.liveId,lines,fulfillment,code,del,tip);
  if(dealKey(stallId)!==key) return false;   /* the cart changed while we asked; the next paint asks again */
  c.deal={key,q};
  if(c.codeTry){
    if(!q) c.codeErr=dealErrorText('unavailable');
    else if(q.error) c.codeErr=q.error.message||dealErrorText(q.error.code,{storeName:s.name});
    else { c.code=c.codeTry; c.codeErr=''; }
    c.codeTry=null; c.deal=null;   /* re-asked below with the settled code (or none) */
    await refreshDeal(stallId,true);
  } else if(c.code&&q&&q.error){
    c.codeErr=`Code ${c.code} came off: ${q.error.message||dealErrorText(q.error.code,{storeName:s.name})}`; c.code=null; c.deal=null;
    await refreshDeal(stallId,true);
  }
  return true;
}
/* the deal to show and charge: a clean answer, for exactly what is on screen, with money off */
function dealNow(stallId){
  const s=DB.stall(stallId), c=Checkout.st(s.liveId), d=c.deal;
  return d&&d.key===dealKey(stallId)&&d.q&&!d.q.error&&d.q.discountCents>0?d.q:null;
}
window.applyCode=function(stallId){
  const s=DB.stall(stallId); if(!s) return; const c=Checkout.st(s.liveId);
  const i=$('#code_'+s.liveId); if(i) c.codeInput=i.value;
  const code=String(c.codeInput||'').trim().toUpperCase().replace(/\s+/g,''); if(!code) return;
  if(!Auth.user()) return signIn({title:'Sign in to use a code',lead:'Codes are checked against your Munchor account. Your cart stays right here.',then:()=>applyCode(stallId)});
  c.codeTry=code; c.codeErr=''; c.dealNote=''; render();
  refreshDeal(stallId,true).then(()=>render());
};
window.removeCode=function(stallId){
  const s=DB.stall(stallId); if(!s) return; const c=Checkout.st(s.liveId);
  c.code=null; c.codeTry=null; c.codeErr=''; c.codeInput=''; c.dealNote=''; c.deal=null; render();
};
/* the code box + the deal lines, in the kitchen's tray card */
function dealBoxHtml(stallId){
  const s=DB.stall(stallId), c=Checkout.st(s.liveId), q=dealNow(stallId), lid=s.liveId;
  const lines=q?q.lines.map(x=>`<div class="fh-dl"><span>${esc(x.title)}${x.code?` · ${esc(x.code)}`:''}<br><span class="xs muted">${esc(dealSponsorLabel(x.sponsor,s.name))}</span></span><b>−${money(x.cents)}</b></div>`).join(''):'';
  const box=c.code
    ?`<div class="fh-codeon">${ic('check','sm')}<b class="grow">${esc(c.code)}${q&&q.lines.find(x=>!x.automatic)?` · −${money(q.lines.find(x=>!x.automatic).cents)}`:''}</b><button class="lnk" onclick="removeCode('${stallId}')" aria-label="Remove code ${esc(c.code)}">Remove</button></div>`
    :`<div class="fh-code"><label class="xs muted" for="code_${lid}">Have a code from ${esc(s.name)}?</label><div class="row"><input class="input" id="code_${lid}" autocapitalize="characters" autocomplete="off" spellcheck="false" maxlength="24" value="${esc(c.codeTry||c.codeInput||'')}" placeholder="Enter code" enterkeyhint="done" oninput="Checkout.st('${lid}').codeInput=this.value.toUpperCase()" onkeydown="if(event.key==='Enter')applyCode('${stallId}')"><button class="btn sm ghost" ${c.codeTry?'disabled':''} onclick="applyCode('${stallId}')">${c.codeTry?'Checking…':'Apply'}</button></div></div>`;
  const msg=c.codeErr||c.dealNote;
  return `${lines?`<div class="fh-deals">${lines}</div>`:''}${box}${msg?`<p class="fh-err" role="alert">${esc(msg)}</p>`:''}`;
}
/* "was $X" on a dish under a live automatic special that is in this cart's deal */
function lineMoneyHtml(stall,l){
  const q=dealNow(stall.id);
  const sp=q&&dishSpecialPrice({id:l.d.productId||String(l.d.id).replace(/^lp_/,''),priceCents:l.unit,menuId:l.d.menuId},Deals.specials[stall.liveId],new Date());
  return sp&&q.lines.some(x=>x.automatic&&x.promotionId===sp.id)?`${money(sp.priceCents)} <s class="fh-was" aria-label="was ${money(sp.wasCents)}">${money(sp.wasCents)}</s>`:money(l.unit);
}

/* The customer's mobile for a delivery: the driver calls or texts it. Same rule as the server (a US number, area code and exchange start 2-9),
   so a typo is caught here and never reaches the courier. Returns +1XXXXXXXXXX or ''. */
function usPhone(raw){
  const s=String(raw==null?'':raw).trim(); if(!s||s.length>32||!/^[+\d\s().-]+$/.test(s)) return '';
  let d=s.replace(/\D/g,'');
  if(s[0]==='+'){ if(d[0]!=='1') return ''; d=d.slice(1); } else if(d.length===11&&d[0]==='1') d=d.slice(1);
  return /^[2-9]\d{2}[2-9]\d{6}$/.test(d)?'+1'+d:'';
}
const fmtPhone=e=>{ const m=/^\+1(\d{3})(\d{3})(\d{4})$/.exec(e||''); return m?`(${m[1]}) ${m[2]}-${m[3]}`:(e||''); };
const PHONE_KEY='munchor_foodhall_phone';
/* what the field shows: what they typed, else the last number they delivered to, else the phone on their sign-in */
function phoneVal(c){
  if(c.phoneSet) return c.phone;
  let last=''; try{ last=localStorage.getItem(PHONE_KEY)||''; }catch(e){}
  const u=Auth.user(); return fmtPhone(usPhone(last)||usPhone(u&&(u.phone?'+'+String(u.phone).replace(/^\+/,''):'')));
}
window.setPhone=function(stallId,v){ const s=DB.stall(stallId); if(!s) return; const c=Checkout.st(s.liveId); c.phone=v; c.phoneSet=true; c.phoneErr='';
  const e=document.querySelector(`[data-perr="${stallId}"]`); if(e) e.textContent=''; const i=$('#ph_'+s.liveId); if(i) i.removeAttribute('aria-invalid'); };
function phoneFail(stallId,liveId,msg){
  const c=Checkout.st(liveId); c.phoneErr=msg;
  const e=document.querySelector(`[data-perr="${stallId}"]`), i=$('#ph_'+liveId);
  if(e) e.textContent=msg; if(i){ i.setAttribute('aria-invalid','true'); i.focus({preventScroll:true}); i.scrollIntoView({block:'center',behavior:prefersMotion?'smooth':'auto'}); }
}

/* ============================================================
   MUNCHOR CREDITS: pay the order from the buyer's own wallet
   Same backend as munchor.com's cart. The balance is the buyer's own wallets row (RLS: you read only yours) and the
   money moves in the wallet-checkout edge function (one database transaction: debit, ledger, order paid, vendor
   settlement). Nothing here can debit a wallet or mark an order paid.
   ?demo=1&credits=ok|low|off shows fixture wallets in the tray and never places an order.
   ============================================================ */
const DEMO_CR=/[?&]demo=1\b/.test(location.search)?((location.search.match(/[?&]credits=(ok|low|off)\b/)||[])[1]||''):'';
const Credits={state:'idle',bal:0,approved:false,flags:null,uid:null,at:0,_p:null,
  reset(){ this.state='idle'; this.bal=0; this.approved=false; this.flags=null; this.uid=null; this.at=0; this._p=null; },
  /* ids: the kitchens in the tray. Reads the wallet and each kitchen's payout mode / MoBucks choice (both public columns). */
  load(ids,force){
    if(DEMO_CR){ this.state='ok'; this.approved=DEMO_CR!=='off'; this.bal=DEMO_CR==='low'?300:2500; this.flags={}; (ids||[]).forEach(i=>{ this.flags[i]={managed:false,mobucks:true}; }); return Promise.resolve(); }
    const u=Auth.user(); if(!sb||!u){ this.reset(); return Promise.resolve(); }
    if(this.uid&&this.uid!==u.id) this.reset();
    if(this._p) return this._p;
    if(!force&&this.state==='ok'&&Date.now()-this.at<20000) return Promise.resolve();
    if(this.state!=='ok') this.state='loading';
    const mine=u.id, list=[...new Set(ids||[])];
    this._p=Promise.all([
      sb.from('wallets').select('balance_cents,approved').eq('user_id',mine).maybeSingle(),
      list.length?sb.from('stores').select('id,accepts_mobucks,payouts_mode').in('id',list):Promise.resolve({data:[]})
    ]).then(([w,s])=>{
      if(w.error) throw w.error;
      if(!Auth.user()||Auth.user().id!==mine) return;
      this.uid=mine; this.bal=Number(w.data&&w.data.balance_cents)||0; this.approved=!!(w.data&&w.data.approved);
      /* a kitchen whose flags we couldn't read gets no credits option (card still works) */
      if(list.length||!this.flags){ this.flags={}; (s.error?[]:(s.data||[])).forEach(x=>{ this.flags[x.id]={managed:x.payouts_mode==='managed',mobucks:x.accepts_mobucks!==false}; }); }
      this.state='ok'; this.at=Date.now();
    }).catch(()=>{ if(this.state!=='ok') this.state='error'; }).then(()=>{ this._p=null; });
    return this._p;
  }
};
/* the least this order can cost before the service fee and tax (those are added by Munchor after the order is made) */
function creditsNeed(stallId){
  const s=DB.stall(stallId), c=Checkout.st(s.liveId), g=groupLines(stallId);
  if(g.some(l=>l.d.preorder)) return 0; /* a preorder is paid in two parts; the server decides what is due now */
  const sub=g.reduce((n,l)=>n+l.unit*l.q,0), q=c.quote&&c.quote.ok&&c.quote.address===c.address.trim()?c.quote:null;
  return sub+tipCents(c,sub)+(c.fulfillment==='delivery'&&q?q.fee:0);
}
function creditsFor(s){
  if(!DEMO_CR&&!Auth.user()) return {mode:'none'};
  if(Credits.state==='idle'||Credits.state==='loading') return {mode:'loading'};
  if(Credits.state==='error') return {mode:'error'};
  if(!Credits.approved) return {mode:'none'};
  const f=Credits.flags&&Credits.flags[s.liveId]; if(!f) return {mode:'none'};
  if(f.managed) return {mode:'card-only',why:`${s.name} takes cards only.`};
  if(!f.mobucks) return {mode:'card-only',why:`${s.name} doesn’t take Munchor Credits. Pay by card.`};
  const need=creditsNeed(s.id);
  return {mode:'ok',bal:Credits.bal,need,short:Credits.bal<need||Credits.bal<50};
}
/* "Pay with: Card | Credits · $12.40". Card is the default and always there; credits only when this buyer can really use them */
function payMethodHtml(sid){
  const s=DB.stall(sid), c=Checkout.st(s.liveId), m=creditsFor(s); if(m.mode==='none'){ c.pay='card'; return ''; }
  if(m.mode!=='ok') c.pay='card'; else if(m.short) c.pay='card';
  const on=c.pay==='credits'&&m.mode==='ok';
  const cardBtn=`<button role="radio" aria-checked="${!on}" class="${!on?'on':''}" onclick="setPayWith('${sid}','card')">${ic('card','sm')}Card</button>`;
  let credBtn='', hint='';
  if(m.mode==='loading') credBtn=`<button role="radio" aria-checked="false" disabled>${ic('wallet','sm')}Credits<span class="fh-skel2"></span></button>`;
  else if(m.mode==='ok'){
    credBtn=`<button role="radio" aria-checked="${on}" class="${on?'on':''}" ${m.short?'disabled aria-describedby="crwhy_'+sid+'"':''} onclick="setPayWith('${sid}','credits')">${ic('wallet','sm')}Credits · ${money(m.bal)}</button>`;
    hint=m.short?(m.bal<50?`Your credits (${money(m.bal)}) are too low to pay with. Pay by card, or top up in your Munchor wallet.`
        :`Not enough credits: you have ${money(m.bal)} and this order is at least ${money(m.need)} before the service fee and tax. Pay by card, or top up in your Munchor wallet.`)
      :on?'Paid straight from your Munchor Credits. The service fee and tax are added before you confirm.':'';
  }
  else if(m.mode==='card-only') hint=m.why;
  else if(m.mode==='error') hint=`We couldn’t load your Munchor Credits. <button class="fh-lnk" onclick="reloadCredits()">Try again</button>`;
  return `${credBtn?`<div class="fh-paywith"><span class="xs muted">Pay with</span><div class="seg fh-seg2 fh-paym2" role="radiogroup" aria-label="Pay with">${cardBtn}${credBtn}</div></div>`:''}
    ${hint?`<p class="xs fh-payhint${m.short?' bad':''}" id="crwhy_${sid}" role="status">${hint}</p>`:''}`;
}
const payLbl=sid=>{ const s=DB.stall(sid); return Checkout.st(s.liveId).pay==='credits'?`${ic('wallet','sm')} Pay with credits`:`${ic('lock','sm')} Check out`; };
/* repaint just the chooser and the button label (never the whole tray, so a half-typed address survives) */
function paintPay(sid){
  const box=document.querySelector(`[data-paym="${sid}"]`); if(!box) return;
  box.innerHTML=payMethodHtml(sid);
  const l=document.querySelector(`[data-pay="${sid}"] .lbl`); if(l) l.innerHTML=payLbl(sid);
}
function paintAllPay(){ document.querySelectorAll('[data-paym]').forEach(b=>paintPay(b.dataset.paym)); }
window.setPayWith=function(sid,m){ const s=DB.stall(sid); if(!s) return; const c=Checkout.st(s.liveId); if(m==='credits'&&(creditsFor(s).mode!=='ok'||creditsFor(s).short)) return; c.pay=m; paintPay(sid); };
window.reloadCredits=function(){ Credits.state='loading'; paintAllPay(); Credits.load(Tray.lines().map(l=>(DB.stall(l.d.stallId)||{}).liveId).filter(Boolean),true).then(paintAllPay); };
/* the server's own words for a refused credits payment */
function creditsWhy(r){
  const d=(r&&r.data)||{}, e=String(d.error||'');
  if(r.status===0||e==='offline') return 'No connection. Check your signal and tap again; it’s the same order, so you won’t be charged twice.';
  if(r.status===401) return 'Your sign-in expired. Sign in again; your cart is still here.';
  if(d.code==='store_closed'||/store_closed/.test(e)) return why(r,'');
  if(r.status===402) return 'Your credits don’t cover this order, or your wallet isn’t set up for credits. Nothing was charged. Pay by card instead.';
  if(r.status===409&&e&&!/already paid|not payable/i.test(e)) return e.replace(/\s*[—-]\s*/g,'. ')+' Nothing was charged.';
  return 'We couldn’t confirm that credits payment. Look in Your orders before you try again. Your order is saved.';
}
async function payCredits(order,s,undo,btn){
  const c=Checkout.st(s.liveId), owed=Number(order.totalCents)||0;
  if(!groupLines(s.id).some(l=>l.d.preorder)&&owed>Credits.bal){
    c.pay='card'; undo(`Your credits (${money(Credits.bal)}) don’t cover the ${money(owed)} total with the service fee and tax. Nothing was charged. Your order is saved: tap Check out to pay by card.`); paintPay(s.id); return;
  }
  btn.innerHTML='<span>Paying with credits…</span>';
  const r=await fn({orderId:order.orderId},'wallet-checkout');
  if(r.status===200&&r.data.ok){ if(Number.isFinite(Number(r.data.balanceCents))) Credits.bal=Number(r.data.balanceCents); undo(); return paid(order.orderId,s,true,'credits'); }
  if(r.status===409&&/already paid/i.test(String((r.data||{}).error||''))){ undo(); return paid(order.orderId,s,true,'credits'); }
  if(r.status===401){ undo(); return signIn({then:()=>payStall(s.id,document.querySelector(`[data-pay="${s.id}"]`))}); }
  /* anything we can't be sure of: re-read the wallet and orders so the screen tells the truth */
  if(![0,401,402].includes(r.status)&&!(r.status===409&&(r.data||{}).error)) { Orders.refresh().catch(()=>{}); Credits.load(null,true).then(paintAllPay); }
  undo(creditsWhy(r));
  if(r.status===402||r.status===409){ c.pay='card'; paintPay(s.id); } /* after undo(), which puts the old button label back */
}
function groupLines(stallId){ return Tray.lines().filter(l=>l.d.stallId===stallId); }
function tipCents(c,sub){ return Math.round(sub*c.tipPct/100); }
/* the idempotency key belongs to exactly this request: change the dishes, the tip, the address or the phone and it is a new order, tap twice and it is the same one */
function attemptKey(storeId,lines,c,tip,phone){
  const sig=JSON.stringify([lines.map(l=>[l.productId,l.qty,(l.optionIds||[]).join(',')]).sort(),c.fulfillment,c.fulfillment==='delivery'?c.address.trim():'',tip,c.fulfillment==='delivery'?phone:'',c.code||'',(dealNow(c._sid)||{}).discountCents||0]);
  if(!c.attempt||c.attempt.sig!==sig) c.attempt={sig,key:(crypto.randomUUID?crypto.randomUUID():uid('k')+uid('k'))};
  return c.attempt.key;
}
window.setFulfil=function(stallId,mode){ const s=DB.stall(stallId); if(!s)return; const c=Checkout.st(s.liveId); c.fulfillment=mode; render(); };
window.setTip=function(stallId,pct){ const s=DB.stall(stallId); if(!s)return; Checkout.st(s.liveId).tipPct=pct; render(); };
window.checkAddress=async function(stallId,btn){
  const s=DB.stall(stallId); if(!s||btn.dataset.busy) return; const c=Checkout.st(s.liveId);
  if(!Auth.user()) return signIn({then:()=>render()});
  if(c.address.trim().length<8){ toast('Add the street, city and ZIP'); const i=$('#addr_'+s.liveId); if(i)i.focus(); return; }
  btn.dataset.busy='1'; btn.disabled=true; btn.textContent='Checking…';
  const r=await fn({action:'quote',storeId:s.liveId,deliveryAddress:c.address.trim()});
  if(r.status===200&&r.data.ok) c.quote={ok:true,address:c.address.trim(),fee:Number(r.data.deliveryFeeCents)||0,surcharge:Number(r.data.surchargeCents)||0,miles:r.data.miles};
  else c.quote={ok:false,address:c.address.trim(),msg:r.status===422?'We couldn’t find that address. Add the city and ZIP.':why(r,'We couldn’t check that address.')};
  render();
};
window.payStall=async function(stallId,btn){
  const s=DB.stall(stallId); if(!s||!s.live||!btn||btn.dataset.busy) return;
  const again=()=>payStall(stallId,document.querySelector(`[data-pay="${stallId}"]`));
  if(DEMO_CR){ toast('Sample cart: nothing was ordered'); return; }
  if(!sb){ toast('Ordering is offline right now'); return; }
  if(!Auth.user()) return signIn({then:again});
  try{ await Legal.load(); }catch(e){ toast('No connection. Try again.'); return; }
  if(!Legal.has('terms')||!Legal.has('privacy')) return legalGate(again);
  const indie=indieKitchen(s);
  if(indie&&!Legal.has('foodhall_safety')&&!Checkout.safety){ const b=$('#safety'); if(b){ b.classList.add('need'); b.scrollIntoView({block:'center',behavior:prefersMotion?'smooth':'auto'}); } toast('Tick the food safety box first'); return; }
  const c=Checkout.st(s.liveId), group=groupLines(stallId), cm=creditsFor(s), useCredits=c.pay==='credits'&&cm.mode==='ok'&&!cm.short;
  const lines=reqLines(stallId);
  if(!lines.length){ toast('Your cart has nothing from '+s.name); return; }
  /* 0574: the deal must be the server's answer for exactly this cart before anything is created */
  if(c.codeTry){ toast('Still checking your code'); return; }
  c._sid=stallId;
  if(((Deals.specials[s.liveId]||[]).length||c.code)&&!(c.deal&&c.deal.key===dealKey(stallId))){
    const had=c.code; await refreshDeal(stallId,true);
    if(had&&!c.code){ render(); return; }   /* the code no longer fits this cart: the box says why */
  }
  const deal=dealNow(stallId);
  if(c.fulfillment==='delivery'&&!(c.quote&&c.quote.ok&&c.quote.address===c.address.trim())){ toast('Check the delivery address first'); return; }
  const phone=c.fulfillment==='delivery'?usPhone(phoneVal(c)):'';
  if(c.fulfillment==='delivery'&&!phone) return phoneFail(stallId,s.liveId,phoneVal(c).trim()?'That number doesn’t look right. Use a US mobile, like (555) 123-4567.':'Add your mobile number so your driver can reach you.');
  const sub=group.reduce((n,l)=>n+l.unit*l.q,0), tip=tipCents(c,sub);
  const old=btn.innerHTML; btn.dataset.busy='1'; btn.disabled=true; btn.innerHTML='<span>Placing your order…</span>';
  const undo=msg=>{ btn.dataset.busy=''; btn.disabled=false; btn.innerHTML=old; if(msg) showErr(stallId,msg); };
  try{ if(indie&&!Legal.has('foodhall_safety')) await Legal.record(['foodhall_safety']); }catch(e){ return undo('We couldn’t save your food safety agreement. Check your connection and try again.'); }
  const body={action:'create',sourceApp:LIVE.app,storeId:s.liveId,fulfillment:c.fulfillment,idempotencyKey:attemptKey(s.liveId,lines,c,tip,phone),lines,tipCents:tip,
    ...(c.fulfillment==='delivery'?{deliveryAddress:c.address.trim(),deliveryPhone:phone,expectedSurchargeCents:c.quote.surcharge,expectedDeliveryFeeCents:c.quote.fee}:{}),
    /* 0574: named only with a code / a quoted deal, so every other body is what it was */
    ...(c.code?{promoCode:c.code}:{}),...(deal?{expectedDiscountCents:deal.discountCents}:{})};
  const r=await fn(body);
  if(r.status!==200||!r.data.order||!UUID.test(String(r.data.order.orderId||''))){
    if(r.status===401) return undo(), signIn({then:again});
    if(r.data.code==='delivery_phone_invalid'){ undo(); return phoneFail(stallId,s.liveId,'That number doesn’t look right. Use a US mobile, like (555) 123-4567.'); }
    if(r.data.code==='promo_invalid'){ c.code=null; c.deal=null; c.codeErr=why(r,''); undo(); return render(); }
    if(r.data.code==='discount_changed'){ c.deal=null; c.dealNote=why(r,''); undo(); return render(); }
    if(/delivery/.test(String(r.data.error))) c.quote=null;
    return undo(why(r,'We couldn’t place that order. Nothing was charged.'));
  }
  const order=r.data.order;
  if(phone){ try{ localStorage.setItem(PHONE_KEY,phone); }catch(e){} }
  if(useCredits) return payCredits(order,s,undo,btn);
  btn.innerHTML='<span>Opening secure checkout…</span>';
  const ck=await fn({action:'checkout',orderId:order.orderId,surface:'web'});
  if(ck.status===200&&ck.data.status==='paid'){ undo(); return paid(order.orderId,s); }
  if(ck.status!==200||!ck.data.clientSecret) return undo(why(ck,'We couldn’t start the payment. Your order is saved unpaid; nothing was charged.'));
  undo(); openPay({orderId:order.orderId,order,secret:ck.data.clientSecret,amount:Number(ck.data.amount)||order.totalCents,stall:s});
};
function showErr(stallId,msg){ const e=document.querySelector(`[data-err="${stallId}"]`); if(e){ e.textContent=msg; e.scrollIntoView({block:'nearest',behavior:prefersMotion?'smooth':'auto'}); } else toast(msg); }
/* an unpaid order from Orders: same order, new card attempt */
window.finishPaying=async function(orderId,btn){
  if(!btn||btn.dataset.busy) return; btn.dataset.busy='1'; btn.disabled=true; const old=btn.textContent; btn.textContent='Opening…';
  const o=Orders.get(orderId), s=o&&(DB.stall('live_'+o.store_id)||{name:storeName(o.store_id),liveId:o.store_id,id:'live_'+o.store_id});
  const ck=await fn({action:'checkout',orderId,surface:'web'}); btn.dataset.busy=''; btn.disabled=false; btn.textContent=old;
  if(ck.status===200&&ck.data.status==='paid'){ await Orders.refresh().catch(()=>{}); render(); return toast('That order is already paid'); }
  if(ck.status!==200||!ck.data.clientSecret) return toast(why(ck,'We couldn’t start the payment.'));
  openPay({orderId,order:o?{subtotalCents:o.subtotal_cents,feeCents:o.fee_cents,deliveryFeeCents:o.delivery_fee_cents,taxCents:o.tax_cents,tipCents:o.tip_cents,totalCents:o.total_cents,balanceCents:o.balance_cents,discountLines:o.discount_lines||[],storeName:s&&s.name}:{},secret:ck.data.clientSecret,amount:Number(ck.data.amount)||0,stall:s});
};

let _stripe=null;
/* Stripe.js loads only when someone is about to pay (it never runs while you browse) */
function stripeJs(){
  if(_stripe) return Promise.resolve(_stripe);
  return new Promise((ok,no)=>{
    const make=()=>{ try{ _stripe=window.Stripe(LIVE.stripe); ok(_stripe); }catch(e){ no(e); } };
    if(window.Stripe) return make();
    const sc=document.createElement('script'); sc.src='https://js.stripe.com/v3/'; sc.onload=make; sc.onerror=()=>no(new Error('stripe')); document.head.appendChild(sc);
  });
}
function totalsRows(o,amount){
  const row=(l,v)=>v?`<div><span>${l}</span><span>${money(v)}</span></div>`:'';
  const later=Number(o.balanceCents)||0;
  /* 0574: each deal, what came off, and who paid for it */
  const deals=(o.discountLines||[]).map(d=>`<div class="fh-dl"><span>${esc(d.title)}${d.code?` · ${esc(d.code)}`:''}<br><span class="xs muted">${esc(dealSponsorLabel(d.sponsor,o.storeName))}</span></span><span>−${money(d.cents)}</span></div>`).join('');
  return `<div class="fh-tot">${row('Food',o.subtotalCents)}${deals}${row('Service fee',o.feeCents)}${row('Delivery',o.deliveryFeeCents)}${row('Sales tax',o.taxCents)}${row('Tip',o.tipCents)}
    <div class="t"><span>${later?'Due now':'Total'}</span><span>${money(amount)}</span></div>${later?`<div><span>Due when it’s ready</span><span>${money(later)}</span></div>`:''}</div>`;
}
async function openPay({orderId,order,secret,amount,stall}){
  let busy=false;
  openSheet(`<div class="fh-pay"><div class="fh-kicker">Secure checkout</div><div class="sign" style="font-size:26px">Pay ${esc(stall.name)}</div>
    ${totalsRows(Object.assign({storeName:stall.name},order||{}),amount)}
    <div id="payel" class="fh-payel"><div class="fh-skel">Loading the secure card form…</div></div>
    <div class="fh-err" id="payerr" role="alert"></div>
    <button class="btn" id="paybtn" disabled>Pay ${money(amount)}</button>
    <button class="btn ghost sm" id="paycancel" style="margin-top:10px">Not now</button>
    <p class="xs muted" style="text-align:center;margin:12px 0 0">${ic('check','xs')} Card details go straight to Stripe. Munchor never sees your card number.</p></div>`);
  const btn=$('#paybtn'), err=m=>{ const e=$('#payerr'); if(e) e.textContent=m; };
  $('#paycancel').onclick=()=>{ if(busy) return; closeSheet(); Orders.refresh().catch(()=>{}); toast('Not charged. Your order is saved; pay any time from Orders.'); };
  let stripe; try{ stripe=await stripeJs(); }catch(e){ err('Couldn’t load the secure card form. Check your connection and try again.'); return; }
  const dark=window.NBTheme?NBTheme.dark():matchMedia('(prefers-color-scheme: dark)').matches;
  let elements;
  try{
    elements=stripe.elements({clientSecret:secret,appearance:{theme:dark?'night':'stripe',variables:{colorPrimary:dark?'#e0bf78':'#15120f',colorBackground:dark?'#1a1714':'#ffffff',borderRadius:'4px',fontFamily:'Inter, -apple-system, system-ui, sans-serif'}}});
    const pe=elements.create('payment',{layout:'tabs'}); pe.mount('#payel');
    pe.on('ready',()=>{ const sk=$('#payel .fh-skel'); if(sk) sk.remove(); if(btn) btn.disabled=false; });
    pe.on('loaderror',()=>err('The card form didn’t load. Close this and tap Pay again. Nothing was charged.'));
  }catch(e){ err('The card form didn’t load. Close this and tap Pay again. Nothing was charged.'); return; }
  btn.onclick=async()=>{
    if(busy) return; busy=true; window._sheetLock=true; btn.disabled=true; btn.textContent='Paying…'; err('');
    let res; try{ res=await stripe.confirmPayment({elements,confirmParams:{return_url:location.origin+'/'},redirect:'if_required'}); }catch(e){ res={error:{message:'No connection. Nothing was charged; try again.'}}; }
    if(res.error){ busy=false; window._sheetLock=false; btn.disabled=false; btn.textContent='Pay '+money(amount); return err(res.error.message||'The payment didn’t go through. Nothing was charged.'); }
    btn.textContent='Confirming…';
    /* the server checks Stripe and marks the order paid (the webhook does too, if this call is lost) */
    const cf=await fn({action:'checkout',orderId,surface:'web'});
    busy=false; window._sheetLock=false; closeSheet(); paid(orderId,stall,cf.status===200&&cf.data.status==='paid');
  };
}
function paid(orderId,stall,confirmed=true,how='card'){
  groupLines(stall.id).forEach(l=>Tray.setQty(l.key,0)); if(stall.liveId) delete Checkout.by[stall.liveId];
  try{ navigator.vibrate&&navigator.vibrate(60); }catch(e){}
  toast(confirmed?`${how==='credits'?'Paid with credits':'Paid'}. ${stall.name} has your ticket.`:'Payment received. Confirming with the kitchen…');
  Orders.refresh().catch(()=>{}).then(()=>go('#/order/'+orderId));
}
/* back from a bank's 3-D Secure page: drop Stripe's query string (it holds a client secret) and show the orders */
(function(){ const q=new URLSearchParams(location.search); if(q.has('payment_intent')||q.has('payment_intent_client_secret')){ history.replaceState(null,'',location.pathname+'#/orders'); } })();
Auth.init();
