/* ============================================================
   CLAIM YOUR PAGE: neighborhood.munchor.com/claim/<link>
   Munchor builds a private preview store for a restaurant (its 3D front, the room inside, a menu). The owner gets ONE link.
   Open it → see your store → sign in with a code (email or text) → say how you want to hear about orders (email, text) → check the menu → put it on Restaurant Row.
   Nothing here is public until the owner taps the last button: unclaimed stores have no public record at all.
   Server side: Munchor.com migrations 0462 (link), 0463 (preview), 0492 (this flow). Every rule is enforced there; this file only asks.
   ============================================================ */
"use strict";
const NB={tok:'',st:null,loading:false,busy:false,err:'',view:'',draft:null,edit:null,
  /* how they hear about orders: the SAME notification_prefs row the Munchor/SRVD dashboard switches write (hub #1425) */
  al:{loaded:'',email:true,addr:'',sms:false,phone:'',had:false,done:false,busy:false,err:'',lines:null}};
NB.token=function(){ if(NB.tok) return NB.tok; let t=window.__claimTok||''; if(!t){ try{ t=sessionStorage.getItem('nb_claim_token')||''; }catch(e){} } return NB.tok=/^[0-9a-f]{64}$/.test(t)?t:''; };
const nbMoney=c=>'$'+(c/100).toFixed(2);
const nbCents=v=>{ const n=parseFloat(String(v||'').replace(/[^0-9.]/g,'')); return isFinite(n)?Math.round(n*100):0; };
const nbStall=k=>/^[a-z0-9_]{3,40}$/.test(String(k||''))?k:'';
const nbErr=e=>{ const m=String(e&&e.message||e||''); return /fetch|network|offline|failed to/i.test(m)?'offline':'error'; };

/* one read: the preview (before claiming) or "your store" (after), decided by the server */
NB.load=async function(){
  const t=NB.token(); if(!t){ NB.st={status:'invalid'}; return; }
  NB.loading=true; NB.err='';
  try{
    const {data,error}=await sb.rpc('neighborhood_claim_open',{p_token:t}); if(error) throw error;
    NB.st=data||{status:'invalid'};
    if(NB.st.status==='mine') await NB.loadAlerts();
    if(NB.st.status==='mine'&&!NB.view) NB.view=NB.st.published?'done':NB.al.done?'review':'alerts';
  }catch(e){ NB.st={status:nbErr(e)}; }
  NB.loading=false;
};
/* a new step of the claim starts at the top, not wherever the last step was scrolled to */
NB.top=function(){ setTimeout(()=>{ const s=document.querySelector('.nbc-scr:not(.leave):not(.leaveB) .scroll'); if(s) s.scrollTop=0; },30); };
NB.show=function(v){ NB.view=v; render(); NB.top(); };
window.NB=NB;

function nbShell(inner,bar=''){ return scr(`<div class="nbc">${inner}</div>`,bar,'nbc-scr'); }
function nbTop(){ return `<div class="nbc-top"><picture><source srcset="/img/neighborhood-logo-white.png" media="(prefers-color-scheme: dark)"><img class="nb-logo" src="/img/neighborhood-logo.png" width="103" height="44" alt="The Neighborhood by Munchor" decoding="async"></picture></div>`; }
function nbHero(look,name,room){
  const k=look&&nbStall(look.stall);
  return k?`<div class="nbc-hero${room?' room':''}"><img src="/img/3d/fc-${room?'counter':'slice'}-${k}.webp" alt="${room?'Inside':'The front of'} ${esc(name)}, in 3D" draggable="false"></div>`
    :`<div class="nbc-hero plain" style="background:${esc((look&&look.brand)||'#1b1b1d')}"><span class="sign">${esc(name)}</span></div>`;
}
function nbMsg(title,body,actions=''){
  return nbShell(`${nbTop()}<div class="px rise nbc-msg"><div class="sign" style="font-size:28px">${esc(title)}</div><p class="muted" style="margin:10px 0 20px">${esc(body)}</p>${actions}</div>`);
}

function ClaimView(){
  const st=NB.st;
  if(!st){ if(!NB.loading) NB.load().then(()=>render()); return nbMsg('Opening your page…',''); }
  if(st.status==='ok') return nbLanding(st);
  if(st.status==='mine') return NB.view==='done'?nbDone(st):NB.view==='alerts'?nbAlerts(st):nbReview(st);
  if(st.status==='expired') return nbMsg('This link has expired','Ask Munchor to send you a new one.');
  if(st.status==='used') return nbMsg('This page was already claimed','If that was you, sign in with the same email or number to get back to it.',
    `<button class="btn" onclick="NB.signInBack()">Sign in</button>`);
  if(st.status==='self') return nbMsg('This is your own link','It belongs to the account that set this page up. Send it to the owner and open it from their phone.');
  if(st.status==='offline') return nbMsg('No connection','Check your signal, then try again.',`<button class="btn" onclick="NB.retry()">Try again</button>`);
  if(st.status==='error') return nbMsg('That didn’t work','Something went wrong on our side. Try again in a minute.',`<button class="btn" onclick="NB.retry()">Try again</button>`);
  return nbMsg('This link isn’t working','Check that you opened the whole link, or ask Munchor to send it again.');
}
NB.retry=function(){ NB.st=null; NB.load().then(()=>render()); render(); };

/* ---------- 1. landing: your store, one button ---------- */
function nbLanding(st){
  const look=st.look, menu=Array.isArray(st.menu)?st.menu:[], shown=menu.filter(m=>m.available&&m.price_cents>0).slice(0,8), n=menu.length;
  return nbShell(`${nbTop()}${nbHero(look,st.name)}
    <div class="px rise">
      <div class="fh-kicker">Your page is ready</div>
      <h1 class="sign nbc-name">${esc(st.name)}</h1>
      <p class="nbc-lead">We built your restaurant in the Neighborhood: your front, the room inside${n?` and ${plural(n,'menu item')}`:''}. Look it over, fix anything, then put it on Restaurant Row.</p>
      ${NB.err?`<div class="fh-err" role="alert">${esc(NB.err)}</div>`:''}
      <button class="btn" id="nbc_go" onclick="NB.start()"${NB.busy?' disabled':''}>${NB.busy?'One moment…':'This is my restaurant'}</button>
      <p class="xs muted" style="margin:10px 0 0">You sign in with a code by email or text. No password.</p>
      <div class="gap24"></div>
      ${nbTwoStores()}
      <div class="gap24"></div>
      <div class="fh-kicker">Inside</div>
      ${nbHero(look,st.name,true)}
      ${shown.length?`<div class="gap16"></div><div class="fh-kicker">A look at your menu</div>
        <div class="nbc-peek">${shown.map(m=>`<div><span>${esc(m.name)}</span><b>${nbMoney(m.price_cents)}</b></div>`).join('')}</div>
        ${n>shown.length?`<p class="xs muted" style="margin:8px 0 0">and more. You check every item and price after you sign in.</p>`:''}`:''}
      <div class="gap24"></div>
    </div>`);
}
NB.start=function(){
  if(NB.busy) return;
  if(Auth.user()) return NB.claim();
  signIn({title:'Sign in to claim your page',lead:'We text or email you a code. No password. New here? Tick the box to make your account.',then:()=>NB.claim()});
};
NB.signInBack=function(){ signIn({title:'Sign in',lead:'Use the same email or number you claimed this page with.',then:()=>NB.retry()}); };
NB.claim=async function(){
  if(NB.busy) return; NB.busy=true; NB.err=''; render();
  try{
    const {data,error}=await sb.rpc('claim_store',{p_token:NB.token()}); if(error) throw error;
    const s=data&&data.status;
    if(data&&data.ok){ NB.st=null; NB.view=''; await NB.load(); }
    else if(s==='self') NB.st={status:'self'};
    else if(s==='used'||s==='expired'||s==='invalid') NB.st={status:s};
    else NB.err='That didn’t go through. Try again.';
  }catch(e){ NB.err=nbErr(e)==='offline'?'No connection. Check your signal and try again.':String(e&&e.code)==='28000'?'Your sign-in ran out. Sign in again.':'That didn’t go through. Try again.'; }
  NB.busy=false; render(); NB.top();
};

/* ---------- the "2 stores" line (same words as the claim page on srvd.pro / munchor.com: Munchor.com src/lib/twoStores.ts) ---------- */
function nbTwoStores(){
  return `<div class="nbc-two"><div class="sign" style="font-size:22px">You get 2 stores in one</div>
    <div class="nbc-two-row"><i>1</i><div><b>Your SRVD page</b><span>Your own page with a link you can share anywhere: Instagram, Facebook, a text.</span></div></div>
    <div class="nbc-two-row"><i>2</i><div><b>Your stall in the Munchor Neighborhood</b><span>Local buyers browse and order in the Neighborhood app.</span></div></div>
    <p><b>Same menu. Orders from both land in one place.</b></p>
    <p>Orders reach you by email or text, and in the SRVD app.</p></div>`;
}

/* ---------- 2. how do you want to get orders? (email and/or text) ---------- */
const NB_SMS_CONSENT='Get Munchor notifications by text. Message frequency varies. Msg & data rates may apply. Reply STOP to cancel, HELP for help.';
const nbEmailOk=v=>/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v||'').trim())&&String(v).length<=254;
NB.loadAlerts=async function(){
  const u=Auth.user(), a=NB.al; if(!u||!sb||a.loaded===u.id) return;
  a.loaded=u.id; a.addr=u.email||''; a.email=!!u.email; a.sms=!u.email; a.phone=u.email?'':fmtPhone(usPhone('+'+String(u.phone||'').replace(/^\+/,'')));
  try{
    const {data}=await sb.from('notification_prefs').select('notify_email,notify_sms,email,phone').eq('user_id',u.id).maybeSingle();
    if(data&&(data.notify_email||data.notify_sms)){ a.email=!!data.notify_email; a.sms=!!data.notify_sms; a.addr=data.email||a.addr; a.phone=fmtPhone(data.phone||''); a.had=true; a.done=true; }
  }catch(e){}
};
NB.alProblem=function(){
  const a=NB.al;
  if(!a.email&&!a.sms) return 'Pick email or text so you never miss an order.';
  if(a.email&&!nbEmailOk(a.addr)) return 'Enter your email, like name@example.com.';
  if(a.sms&&!usPhone(a.phone)) return 'Enter a mobile number like 555 123 4567.';
  return '';
};
NB.alSummary=function(){
  const a=NB.al, parts=[]; if(a.email&&nbEmailOk(a.addr)) parts.push('email at '+a.addr.trim()); if(a.sms&&usPhone(a.phone)) parts.push('text at '+fmtPhone(usPhone(a.phone)));
  return parts.length?'New orders will reach you by '+parts.join(' and ')+'.':'Choose how you want to get orders.';
};
NB.alSave=async function(){
  const u=Auth.user(), a=NB.al; if(!u||!sb) return false;
  const phone=a.sms?usPhone(a.phone):'';
  try{
    if(a.sms){
      const {data}=await sb.from('profiles_me').select('sms_consent_at').maybeSingle(); /* 0540: sms_consent_at is owner-only; read it through the owner view, never profiles */
      if(!(data&&data.sms_consent_at)){ const r=await sb.from('profiles').update({sms_consent_at:new Date().toISOString()}).eq('id',u.id); if(r.error) return false; }
    }
    const {error}=await sb.from('notification_prefs').upsert({user_id:u.id,notify_email:!!a.email,notify_sms:!!a.sms,email:a.email?a.addr.trim().toLowerCase():null,phone:phone||null,updated_at:new Date().toISOString()});
    return !error;
  }catch(e){ return false; }
};
function nbAlertErr(){ const x=$('#nba_err'); if(x) x.textContent=NB.al.err||''; }
NB.alTick=function(k,on){ NB.al[k]=on; NB.al.lines=null; NB.al.err=''; const b=$('#nba_'+k+'_box'); if(b) b.hidden=!on; const t=$('#nba_test_out'); if(t) t.textContent=''; nbAlertErr(); };
NB.alType=function(k,v){ NB.al[k]=v; NB.al.err=''; nbAlertErr(); };
NB.alNext=async function(){
  const a=NB.al; if(a.busy) return;
  const bad=NB.alProblem(); if(bad){ a.err=bad; nbAlertErr(); return; }
  a.busy=true; a.err=''; const b=$('#nba_go'); if(b){ b.disabled=true; b.textContent='Saving…'; }
  const ok=await NB.alSave(); a.busy=false;
  if(!ok){ a.err='That didn’t save. Check your signal and try again.'; if(b){ b.disabled=false; b.textContent='Continue'; } nbAlertErr(); return; }
  a.done=true; NB.show(NB.st.published?'done':'review');
};
/* a test alert goes through the channels they chose (the same edge function the Munchor claim page uses) */
NB.alTest=async function(){
  const a=NB.al; if(a.busy) return;
  const bad=NB.alProblem(); if(bad){ a.err=bad; nbAlertErr(); return; }
  a.busy=true; const out=$('#nba_test_out'), b=$('#nba_test'); if(b){ b.disabled=true; b.textContent='Sending…'; } if(out) out.textContent='';
  let line='';
  if(!(await NB.alSave())) line='That didn’t save. Check your signal and try again.';
  else{
    const r=await fn({},'order-alert-test'), d=r.data||{}, ch=d.channels||{}, names={email:'Email',sms:'Text',push:'App'};
    if(r.status===0) line='No connection. Check your signal and try again.';
    else if(d.rateLimited) line='That was a lot of tests. Try again in a few minutes.';
    else if(r.status===404||r.status===401&&!d.channels) line='Test alerts are not switched on here yet. Your choice is saved.';
    else{
      const why={not_configured:'is not switched on yet on our side. Use email for now',no_consent:'needs your OK first. Tick “Text me” and save',refused:'was refused by your carrier. If you replied STOP before, use email instead',failed:'did not go through. Try again in a minute'};
      const ls=['email','sms','push'].filter(k=>ch[k]&&ch[k]!=='off').map(k=>ch[k]==='sent'?names[k]+': sent. Check your '+(k==='email'?'inbox':k==='sms'?'phone':'app')+'.':names[k]+' '+(why[ch[k]]||why.failed)+'.');
      line=ls.length?ls.join(' '):'We could not send a test. Try again in a minute.';
    }
  }
  a.busy=false; const o2=$('#nba_test_out'), b2=$('#nba_test'); if(o2) o2.textContent=line; if(b2){ b2.disabled=false; b2.textContent='Send me a test alert'; }
};
function nbAlerts(st){
  const a=NB.al, live=!!st.published, again=a.done;
  const bar=`<div class="nbc-bar"><button class="btn" id="nba_go" onclick="NB.alNext()">${again?'Save':'Continue'}</button></div>`;
  return nbShell(`${nbTop()}<div class="nbc-hero short">${nbHero(st.look,st.name)}</div>
    <div class="px rise">
      <div class="fh-kicker">${live||again?'Your orders':'Step 2 of 3'}</div>
      <h1 class="sign nbc-name">How do you want to get orders?</h1>
      <p class="nbc-lead">We tell you the moment one is paid. You also see it in the SRVD app.</p>
      <label class="fh-check"><input type="checkbox" ${a.email?'checked':''} onchange="NB.alTick('email',this.checked)"><span class="box">${ic('check','sm')}</span><span><b>Email me</b></span></label>
      <div id="nba_email_box" class="nbc-al" ${a.email?'':'hidden'}><div class="field"><label for="nba_addr">Email</label><input class="input" id="nba_addr" type="email" inputmode="email" autocomplete="email" maxlength="254" value="${esc(a.addr)}" oninput="NB.alType('addr',this.value)"></div></div>
      <label class="fh-check"><input type="checkbox" ${a.sms?'checked':''} onchange="NB.alTick('sms',this.checked)"><span class="box">${ic('check','sm')}</span><span><b>Text me</b> · fastest when you are busy in the kitchen</span></label>
      <div id="nba_sms_box" class="nbc-al" ${a.sms?'':'hidden'}><div class="field"><label for="nba_phone">Mobile number</label><input class="input" id="nba_phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="32" value="${esc(a.phone)}" oninput="NB.alType('phone',this.value)"></div>
        <p class="xs muted" style="margin:8px 0 0">${esc(NB_SMS_CONSENT)}</p></div>
      <div class="fh-err" id="nba_err" role="alert">${esc(a.err)}</div>
      <button class="btn ghost" id="nba_test" style="margin-top:12px" onclick="NB.alTest()">Send me a test alert</button>
      <p class="xs" id="nba_test_out" role="status" style="margin:8px 0 0"></p>
      <p class="xs muted" style="margin:16px 0 0;text-align:center">Signed in as ${esc(Auth.label())} · <button class="lnk" onclick="Auth.signOut()">Sign out</button></p>
      <div class="gap24"></div><div class="gap24"></div>
    </div>`,bar);
}

/* ---------- 3. review: check the menu ---------- */
function nbItems(st){
  const items=Array.isArray(st.menu)?st.menu:[], by=[]; items.forEach(m=>{ const k=m.section||''; let g=by.find(x=>x.k===k); if(!g) by.push(g={k,list:[]}); g.list.push(m); });
  if(!items.length) return `<div class="empty"><div class="hand">no items yet</div></div>`;
  return by.map(g=>`${g.k?`<div class="fh-kicker nbc-sec">${esc(g.k)}</div>`:''}${g.list.map(m=>{ const id=UUID.test(m.id)?m.id:'', priced=m.price_cents>0, on=m.available&&priced;
    return `<div class="nbc-item${on?'':' off'}"><button class="nbc-main" onclick="NB.editItem('${id}')"><b>${esc(m.name)}</b>${m.description?`<span>${esc(m.description)}</span>`:''}</button>
      <button class="nbc-price${priced?'':' none'}" onclick="NB.editItem('${id}')" aria-label="Change price of ${esc(m.name)}">${priced?nbMoney(m.price_cents):'Add price'}</button>
      <label class="nbc-sw"><input type="checkbox" role="switch" ${on?'checked':''} onchange="NB.flip('${id}',this)"><i></i><span class="sr">Selling ${esc(m.name)}</span></label></div>`; }).join('')}`).join('');
}
function nbReady(st){ return (st.menu||[]).some(m=>m.available&&m.price_cents>0); }
function nbReview(st){
  const ready=nbReady(st), live=!!st.published;
  const bar=`<div class="nbc-bar">${ready?'':`<p class="xs muted" style="margin:0 0 8px;text-align:center">Turn on at least one item that has a price.</p>`}
    <button class="btn" ${ready?'':'disabled'} onclick="${live?'NB.show(\'done\')':'NB.confirmLive()'}">${live?'Done':'Go live on Restaurant Row'}</button></div>`;
  return nbShell(`${nbTop()}<div class="nbc-hero short">${nbHero(st.look,st.name)}</div>
    <div class="px rise">
      <div class="fh-kicker">${live?'Your menu':NB.al.had?'Step 2 of 2':'Step 3 of 3'}</div>
      <h1 class="sign nbc-name">Check your menu</h1>
      <p class="nbc-lead">This is what people will see. Fix a price, turn an item off, or add one. Nothing is public until you tap the button at the bottom.</p>
      ${nbItems(st)}
      <button class="btn ghost" style="margin-top:14px" onclick="NB.editItem('')">${ic('plus','sm')} Add an item</button>
      <p class="xs muted" style="margin:16px 0 0;text-align:center">Signed in as ${esc(Auth.label())} · <button class="lnk" onclick="Auth.signOut()">Sign out</button></p>
      <div class="gap24"></div><div class="gap24"></div>
    </div>`,bar);
}
NB.itemById=id=>((NB.st&&NB.st.menu)||[]).find(m=>m.id===id);
NB.editItem=function(id){
  const m=id?NB.itemById(id):null; if(id&&!m) return;
  NB.edit=id||'new'; NB.draft=m?{name:m.name,price:m.price_cents>0?(m.price_cents/100).toFixed(2):'',desc:m.description||'',on:m.price_cents>0?!!m.available:true}:{name:'',price:'',desc:'',on:true};
  paintEdit();
};
function paintEdit(err=''){
  const d=NB.draft, isNew=NB.edit==='new';
  openSheet(`<div class="fh-auth"><div class="sign" style="font-size:26px">${isNew?'Add an item':'Edit item'}</div>
    <div class="field" style="margin-top:14px"><label for="nbi_name">Name</label><input class="input" id="nbi_name" maxlength="80" autocomplete="off" value="${esc(d.name)}" oninput="NB.draft.name=this.value"></div>
    <div class="field"><label for="nbi_price">Price</label><input class="input" id="nbi_price" inputmode="decimal" autocomplete="off" placeholder="0.00" value="${esc(d.price)}" oninput="NB.draft.price=this.value"></div>
    <div class="field"><label for="nbi_desc">Description <span class="muted">(optional)</span></label><input class="input" id="nbi_desc" maxlength="200" autocomplete="off" value="${esc(d.desc)}" oninput="NB.draft.desc=this.value"></div>
    <label class="fh-check"><input type="checkbox" ${d.on?'checked':''} onchange="NB.draft.on=this.checked"><span class="box">${ic('check','sm')}</span><span>Selling this item</span></label>
    <div class="fh-err" id="nbi_err" role="alert">${esc(err)}</div>
    <button class="btn" id="nbi_go" onclick="NB.saveItem()">Save</button>
    <div class="row fh-authlinks"><button class="lnk" onclick="closeSheet()">Cancel</button></div></div>`);
}
NB.saveItem=async function(){
  if(NB.busy) return; const d=NB.draft, id=NB.edit==='new'?null:NB.edit;
  const e=m=>{ const x=$('#nbi_err'); if(x) x.textContent=m; };
  if(!String(d.name).trim()){ e('Give the item a name.'); return; }
  const cents=nbCents(d.price); if(String(d.price).trim()&&cents<=0){ e('Enter a price like 12.50, or leave it blank for now.'); return; }
  NB.busy=true; window._sheetLock=true; const b=$('#nbi_go'); if(b){ b.disabled=true; b.textContent='Saving…'; }
  const r=await NB.saveRaw(id,d.name,d.desc,cents,d.on);
  NB.busy=false; window._sheetLock=false;
  if(!r.ok){ if(b){ b.disabled=false; b.textContent='Save'; } e(r.msg); return; }
  closeSheet(); if(d.on&&cents<=0) toast('Saved. Add a price to turn it on'); else toast('Saved'); NB.edit=null; NB.draft=null;
};
NB.saveRaw=async function(id,name,desc,cents,on){
  try{
    const {data,error}=await sb.rpc('neighborhood_save_item',{p_store:NB.st.store_id,p_product:id,p_name:name,p_description:desc||null,p_price_cents:cents,p_available:!!on}); if(error) throw error;
    if(!data||!data.ok){ const s=data&&data.status; return {ok:false,msg:s==='too_many'?'That’s the most items one menu can hold.':s==='not_owner'?'This page belongs to another account. Sign in with the one you used to claim it.':'That didn’t save. Check the name and price.'}; }
    await NB.load(); render(); return {ok:true,data};
  }catch(e){ return {ok:false,msg:String(e&&e.code)==='28000'?'Your sign-in ran out. Sign in again.':nbErr(e)==='offline'?'No connection. Check your signal and try again.':'That didn’t save. Try again.'}; }
}
NB.flip=async function(id,box){
  const m=NB.itemById(id); if(!m||NB.busy){ box.checked=!box.checked; return; }
  if(box.checked&&!(m.price_cents>0)){ box.checked=false; toast('Add a price first'); NB.editItem(id); return; }
  NB.busy=true; const r=await NB.saveRaw(id,m.name,m.description,m.price_cents,box.checked); NB.busy=false;
  if(!r.ok){ box.checked=!box.checked; toast(r.msg); }
};

/* ---------- 4. the last button ---------- */
NB.confirmLive=function(){
  const st=NB.st; NB.draft={own:false};
  openSheet(`<div class="fh-auth"><div class="sign" style="font-size:26px">Put ${esc(st.name)} on Restaurant Row</div>
    <p class="muted" style="margin:8px 0 6px">People walking the Neighborhood will see your front, the room inside and your menu. Ordering opens once your license and payouts are set up on Munchor.</p>
    <label class="fh-check"><input type="checkbox" onchange="NB.draft.own=this.checked;authErr2('')"><span class="box">${ic('check','sm')}</span><span>I own or run ${esc(st.name)}.</span></label>
    <div class="fh-err" id="nbg_err" role="alert"></div>
    <button class="btn" id="nbg_go" onclick="NB.goLive()">Go live</button>
    <div class="row fh-authlinks"><button class="lnk" onclick="closeSheet()">Not yet</button></div></div>`);
};
window.authErr2=m=>{ const x=$('#nbg_err'); if(x) x.textContent=m; };
NB.goLive=async function(){
  if(NB.busy) return;
  if(!NB.draft||!NB.draft.own){ authErr2('Tick the box to continue.'); return; }
  NB.busy=true; window._sheetLock=true; const b=$('#nbg_go'); if(b){ b.disabled=true; b.textContent='Going live…'; }
  let msg='';
  try{
    const {data,error}=await sb.rpc('neighborhood_go_live',{p_store:NB.st.store_id,p_confirm:true}); if(error) throw error;
    const s=data&&data.status;
    if(data&&data.ok){ NB.busy=false; window._sheetLock=false; closeSheet(); NB.view='done'; await NB.load(); loadLive().then(()=>render()); render(); NB.top(); return; }
    msg=s==='no_menu'?'Turn on at least one item that has a price first.':s==='contact'?'We need to confirm your email or number first. Sign out, then sign in again with a code.':s==='confirm'?'Tick the box to continue.':'This page belongs to another account. Sign in with the one you used to claim it.';
  }catch(e){ msg=String(e&&e.code)==='28000'?'Your sign-in ran out. Sign in again.':nbErr(e)==='offline'?'No connection. Check your signal and try again.':'That didn’t go through. Try again.'; }
  NB.busy=false; window._sheetLock=false; if(b){ b.disabled=false; b.textContent='Go live'; } authErr2(msg);
};

/* ---------- 5. done ---------- */
function nbDone(st){
  return nbShell(`${nbTop()}${nbHero(st.look,st.name)}
    <div class="px rise">
      <div class="fh-kicker">${ic('check','sm')} You’re live</div>
      <h1 class="sign nbc-name">${esc(st.name)} is on Restaurant Row</h1>
      <p class="nbc-lead">${st.ordering_live?'People can order from you now.':'Ordering opens once your license and payouts are set up on Munchor.'}</p>
      ${nbTwoStores()}
      <p class="xs muted" style="margin:10px 0 16px">${esc(NB.alSummary())} <button class="lnk" onclick="NB.show('alerts')">Change</button></p>
      <button class="btn" onclick="NB.seeMine('${esc(st.store_id)}')">See my page</button>
      <div class="gap8"></div>
      <button class="btn ghost" onclick="NB.show('review')">Change my menu</button>
      <div class="gap16"></div>
      <p class="xs muted" style="text-align:center"><button class="lnk" onclick="NB.hide()">Hide my page</button></p>
    </div>`);
}
NB.seeMine=function(sid){ const id=UUID.test(sid)?sid:''; const s=DB.stalls().find(x=>x.id==='pub_'+id||x.liveId===id); go(s?'#/stall/'+s.id:'#/restaurants'); };
NB.hide=async function(){
  if(NB.busy||!confirm('Hide your page from Restaurant Row? You can put it back any time.')) return;
  NB.busy=true;
  try{ const {data,error}=await sb.rpc('neighborhood_unpublish',{p_store:NB.st.store_id}); if(error) throw error; if(data&&data.ok){ NB.view='review'; await NB.load(); loadLive().then(()=>render()); NB.top(); toast('Hidden'); } else toast('That didn’t go through. Try again.'); }
  catch(e){ toast('That didn’t go through. Try again.'); }
  NB.busy=false; render();
};
