/* ============================================================
   HELP FOR ONE ORDER (opened from the tracking sheet). A glass sheet with what a person needs when something is off:
   message the kitchen, message the driver, see the receipt, cancel before the kitchen accepts, report a problem.
   It talks to the SAME backend the Munchor Food Hall order page uses, so nothing new is built on the server:
   - messages with the kitchen:  table order_messages (RLS: the order's buyer and the kitchen), seen-state in order_message_reads
   - messages with the driver:   rpc open_run_contact(run, 'driver') -> a conversation; tables messages / conversations; fn notify-message
   - cancel before accept:       edge fn stripe-refund {kind:'order', id, idempotencyKey:'cancel-<id>'} (the server refuses once accepted)
   - report:                     table reports (subject_type 'order')
   - refund claim status:        rpc get_order_claim (read only; filing a claim needs the in-app photo camera, so that stays in the Munchor app)
   ?demo=1 runs all of it against fixtures, nothing leaves the page.
   ============================================================ */
"use strict";
const Help=(()=>{
const DEMO=/[?&]demo=1\b/.test(location.search);
const isDemo=id=>DEMO&&/^demo-/.test(String(id));
const POLL_MS=5000;
const DRIVER_OPEN=['at_store','picked_up','delivering'], DRIVER_SOON=['claimed','heading_to_store'];
const QUICK={kitchen:['Can I change something?','Is it almost ready?','Any allergens in this?'],driver:['I’m at the door','Can you leave it at the door?','Where are you now?']};
let H=null;   /* {id, view, msgs:{kitchen:[],driver:[]}, conv, claim, unread, busy, sending, ...} */

const T=()=>typeof Track!=='undefined'?Track.state:null;
const $s=sel=>document.querySelector('#sheet '+sel);
const kitchenName=()=>{ if(H&&H.ext) return H.ext.kitchen; const t=T(); return t&&t.o?(isDemo(t.o.id)?'Demo Kitchen':storeName(t.o.store_id)):'the kitchen'; };
const driverName=()=>{ if(H&&H.ext) return H.ext.driver||'your driver'; const t=T(); const n=t&&t.d&&t.d.driver&&t.d.driver.name; return n?String(n).split(' ')[0]:'your driver'; };
const clock=at=>{ try{ return new Date(at).toLocaleTimeString([], {hour:'numeric',minute:'2-digit'}); }catch(e){ return ''; } };
const shortNo=id=>isDemo(id)?'#7A3F':'#'+String(id||'').slice(0,4).toUpperCase();
const online=()=>navigator.onLine!==false;
const uid=()=>{ const u=Auth.user(); return u?u.id:null; };

/* ---------- demo fixtures ---------- */
function demoMsgs(kind){
  const now=Date.now();
  return kind==='kitchen'
    ?[{id:'d1',mine:false,text:'Got it! Your jerk plate is on the grill now.',at:new Date(now-9*60000).toISOString()},{id:'d2',mine:true,text:'Thank you! Could you go easy on the pepper sauce?',at:new Date(now-7*60000).toISOString()},{id:'d3',mine:false,text:'Of course, I’ll keep it mild.',at:new Date(now-6*60000).toISOString()}]
    :[{id:'e1',mine:false,text:'Hi! I’m at the kitchen picking up your food.',at:new Date(now-5*60000).toISOString()}];
}

/* ---------- opening and closing ---------- */
function open(){
  const t=T(); if(!t||!t.o) return;
  if(!isDemo(t.id)&&!Auth.user()){ closeSheet(); signIn({then:()=>{ open(); }}); return; }
  stop();
  H={id:t.id,view:'home',msgs:{kitchen:isDemo(t.id)?demoMsgs('kitchen'):[],driver:isDemo(t.id)?demoMsgs('driver'):[]},conv:null,claim:null,unread:0,busy:false,sending:false,err:'',reportReason:'',reportDone:false};
  show('home'); loadClaim(); loadUnread();
  if(window.visualViewport){ visualViewport.addEventListener('resize',fit); visualViewport.addEventListener('scroll',fit); }
}
function stop(){
  if(!H) { fitReset(); return; }
  clearInterval(H.timer); if(H.chan&&sb){ try{ sb.removeChannel(H.chan); }catch(e){} }
  if(window.visualViewport){ visualViewport.removeEventListener('resize',fit); visualViewport.removeEventListener('scroll',fit); }
  const was=H.ext; fitReset(); H=null;
  if(was) try{ document.dispatchEvent(new CustomEvent('help-thread-closed')); }catch(e){}
}
/* a thread opened straight from the Messages list (no tracking sheet): x = {orderId, kind:'kitchen'|'driver', kitchen, driver, conv, live}; back and close both return to the list */
function openThread(x){
  if(!Auth.user()){ signIn({then:()=>openThread(x)}); return; }
  stop();
  H={id:x.orderId,view:x.kind,ext:{kitchen:x.kitchen||'the kitchen',driver:x.driver||'',live:x.live!==false,kicker:x.kicker||''},msgs:{kitchen:[],driver:[]},conv:x.conv||null,claim:null,unread:0,busy:false,sending:false,err:'',reportReason:'',reportDone:false};
  show(x.kind);
  if(window.visualViewport){ visualViewport.addEventListener('resize',fit); visualViewport.addEventListener('scroll',fit); }
}
/* keep the sheet above the on-screen keyboard (iOS leaves fixed elements under it) */
function fit(){
  const sc=document.getElementById('scrim'), v=window.visualViewport; if(!H||!sc||!v) return;
  sc.style.top=v.offsetTop+'px'; sc.style.bottom='auto'; sc.style.height=v.height+'px'; sc.style.setProperty('--vvh',v.height+'px');
}
function fitReset(){ const sc=document.getElementById('scrim'); if(!sc) return; sc.style.top=sc.style.bottom=sc.style.height=''; sc.style.removeProperty('--vvh'); }
const _close=closeSheet; closeSheet=function(){ stop(); _close(); };

/* ---------- views ---------- */
function show(view){
  if(!H) return; clearInterval(H.timer); if(H.chan&&sb){ try{ sb.removeChannel(H.chan); }catch(e){} H.chan=null; }
  H.view=view; H.err=''; fit();
  openSheet(view==='home'?homeHtml():view==='receipt'?receiptHtml():view==='report'?reportHtml():view==='cancel'?cancelHtml():chatHtml(view));
  window._sheetLock=false;
  if(view==='kitchen'||view==='driver') startChat(view);
  if(view==='report'&&H.reportDone===false){ const b=$s('#hl_rgo'); if(b) b.disabled=!H.reportReason; }
}
const bar=(title,kick)=>`<div class="hlp-bar">${H.view!=='home'?`<button class="hlp-back" onclick="${H.ext?'closeSheet()':"Help.go('home')"}" aria-label="${H.ext?'Back to messages':'Back to help'}">${ic('chevLeft')}</button>`:''}<div class="grow"><div class="fh-kicker">${esc(kick||'Order '+shortNo(H.id)+' · '+kitchenName())}</div><h2 class="hlp-h">${esc(title)}</h2></div><button class="hlp-x" onclick="closeSheet()" aria-label="Close help">${ic('x')}</button></div>`;

function claimCard(){
  const c=H.claim&&H.claim.role==='diner'?H.claim.claim:null; if(!c) return '';
  const words={open:'You started a refund claim. Finish it in the Munchor app; it needs photos.',awaiting_vendor:'Sent to the kitchen. They have a little time to answer.',in_review:'A person at Munchor is looking at it.',approved:'Approved. Your refund is on its way.',partially_approved:'Partly approved. The refund is on its way.',paid:'Refunded to how you paid.',declined:'Not approved.',withdrawn:'You withdrew this claim.'}[c.status]||'We’re working on it.';
  const dec=c.decision&&c.status!=='awaiting_vendor'?`<p class="hlp-claimnote">${esc(String(c.decision).slice(0,300))}</p>`:'';
  return `<div class="hlp-claim" role="status"><b>Your refund claim</b><span>${esc(words)}</span>${dec}</div>`;
}
function homeHtml(){
  const t=T(), o=t.o, del=o.fulfillment==='delivery', run=t.run;
  const drvOpen=del&&run&&run.id&&DRIVER_OPEN.includes(run.status), drvSoon=del&&run&&run.id&&DRIVER_SOON.includes(run.status);
  const canCancel=!!o.paid&&o.status==='placed';
  const row=(cls,icon,title,sub,act,extra)=>`<button class="hlp-row ${cls}" onclick="${act}"><span class="ico">${ic(icon)}</span><span class="grow"><b>${title}</b><small>${sub}</small></span>${extra||''}<span class="chev" aria-hidden="true">${ic('chevLeft')}</span></button>`;
  const dot=H.unread>0?`<span class="hlp-dot" aria-label="${H.unread} new message${H.unread>1?'s':''}">${H.unread}</span>`:'';
  return `<div class="hlp" data-v="home">${bar('Need a hand?')}
    <div class="hlp-list-rows">
      ${row('pri','msg','Message '+esc(kitchenName()),'Ask a question or change something',"Help.go('kitchen')",dot)}
      ${drvOpen?row('','car','Message '+esc(driverName()),'Your driver, about this delivery',"Help.go('driver')"):''}
      ${canCancel?row('danger','x','Cancel this order','The kitchen hasn’t accepted it yet: full refund',"Help.go('cancel')"):''}
      ${row('','receipt','Receipt',(o.paid?'Paid ':'')+money(o.total_cents||0)+' · '+(o.order_items||[]).reduce((n,i)=>n+(Number(i.qty)||1),0)+' item'+((o.order_items||[]).reduce((n,i)=>n+(Number(i.qty)||1),0)===1?'':'s'),"Help.go('receipt')")}
      ${row('','alert','Report a problem','Safety, a scam, or something else',"Help.go('report')")}
    </div>
    ${drvSoon?`<p class="hlp-foot">You can message your driver once they reach the kitchen.</p>`:''}
    ${claimCard()}
    <p class="hlp-foot">Food not right? Message the kitchen first, it’s the fastest fix. Refund claims with photos are in the <a href="${ORDER_URL(H.id)}" target="_blank" rel="noopener">Munchor app</a>.</p>
  </div>`;
}

/* ----- receipt ----- */
function receiptHtml(){
  const t=T(), o=t.o, del=o.fulfillment==='delivery';
  const items=(o.order_items||[]).map(i=>`<li><span>${esc(i.qty)} ×</span> ${esc(i.name)}</li>`).join('');
  const tot=totalsRows({subtotalCents:o.subtotal_cents,feeCents:o.fee_cents,deliveryFeeCents:o.delivery_fee_cents,taxCents:o.tax_cents,tipCents:o.tip_cents,discountLines:o.discount_lines||[],storeName:typeof storeName==='function'?storeName(o.store_id):''},o.total_cents||0).replace('>Total<',`>${o.paid?'Paid':'Total'}<`);
  const when=o.created_at?new Date(o.created_at).toLocaleString([], {weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}):'';
  const st={placed:'Sent to the kitchen',accepted:'Accepted',preparing:'Cooking',ready:'Ready',completed:del?'Delivered':'Picked up',canceled:'Canceled',refunded:'Refunded'}[o.status]||'In progress';
  return `<div class="hlp" data-v="receipt">${bar('Receipt')}
    <div class="hlp-card"><div class="hlp-meta"><span>Order</span><b>${esc(shortNo(o.id))}</b></div>
      <div class="hlp-meta"><span>From</span><b>${esc(kitchenName())}</b></div>
      ${when?`<div class="hlp-meta"><span>Placed</span><b>${esc(when)}</b></div>`:''}
      <div class="hlp-meta"><span>Status</span><b>${esc(st)}</b></div>
      <div class="hlp-meta"><span>${del?'Delivery':'Pickup'}</span><b>${del?esc(t.address||'To your address'):'At the kitchen'}</b></div></div>
    <div class="hlp-card">${items?`<ul class="trk-items">${items}</ul>`:'<p class="xs muted">No items to show.</p>'}${tot}</div>
    <p class="hlp-foot">Questions about a charge? Message the kitchen, or write support@munchor.com with your order number.</p>
  </div>`;
}

/* ----- report ----- */
const REASONS=[['safety','Safety concern'],['harassment','Rude or threatening'],['fraud','Looks like a scam'],['other','Something else']];
function reportHtml(){
  if(H.reportDone) return `<div class="hlp" data-v="report">${bar('Report a problem')}<div class="hlp-done" role="status"><span class="ok">${ic('check')}</span><b>Thank you. We got it.</b><p>Munchor will look into it. If it’s urgent, message the kitchen too.</p><button class="btn ghost" onclick="Help.go('home')">Back to help</button></div></div>`;
  return `<div class="hlp" data-v="report">${bar('Report a problem')}
    <p class="hlp-lead">What kind of problem is it? Late, missing or wrong food: message the kitchen first, they can fix it fastest.</p>
    <div class="hlp-chips" role="radiogroup" aria-label="Kind of problem">${REASONS.map(([v,l])=>`<button class="fh-chip hlp-chip${H.reportReason===v?' on':''}" role="radio" aria-checked="${H.reportReason===v}" onclick="Help.reason('${v}')">${esc(l)}</button>`).join('')}</div>
    <div class="field"><label for="hl_det">What happened? (optional)</label><textarea class="input hlp-ta" id="hl_det" rows="3" maxlength="1000" placeholder="A few words help us a lot">${esc(H.reportText||'')}</textarea></div>
    <div class="hlp-err" id="hl_err" role="alert" hidden></div>
    <button class="btn" id="hl_rgo" onclick="Help.sendReport()" ${H.reportReason?'':'disabled'}>SEND REPORT</button></div>`;
}
function reason(v){ const d=$s('#hl_det'); if(d) H.reportText=d.value; H.reportReason=v; $s('.hlp').querySelectorAll('.hlp-chip').forEach(b=>{ const on=b.getAttribute('onclick')===`Help.reason('${v}')`; b.classList.toggle('on',on); b.setAttribute('aria-checked',String(on)); }); const g=$s('#hl_rgo'); if(g) g.disabled=false; }
async function sendReport(){
  if(!H||H.busy||!H.reportReason) return;
  const det=($s('#hl_det')||{}).value||''; H.reportText=det; H.busy=true; const b=$s('#hl_rgo'); if(b){ b.disabled=true; b.textContent='SENDING…'; }
  let ok=false, msg='';
  if(isDemo(H.id)){ await new Promise(r=>setTimeout(r,500)); ok=true; }
  else if(!online()) msg='No connection. Check your signal and try again.';
  else{
    try{ const {error}=await sb.from('reports').insert({reporter_id:uid(),subject_type:'order',subject_id:H.id,reason:H.reportReason,details:det.trim().slice(0,1000)||null});
      if(!error||error.code==='23505') ok=true; else msg=/jwt|auth/i.test(error.message||'')?'Your sign-in expired. Sign in again, then send it.':'The report didn’t go through. Try again in a moment.'; }
    catch(e){ msg='No connection. Check your signal and try again.'; }
  }
  if(!H) return; H.busy=false;
  if(ok){ H.reportDone=true; show('report'); return; }
  const e=$s('#hl_err'); if(e){ e.textContent=msg; e.hidden=false; } if(b){ b.disabled=false; b.textContent='SEND REPORT'; }
}

/* ----- cancel (only before the kitchen accepts; the server decides) ----- */
function cancelHtml(){
  const o=T().o;
  return `<div class="hlp" data-v="cancel">${bar('Cancel this order?')}
    <p class="hlp-lead">The kitchen hasn’t accepted it yet, so the full <b>${money(o.total_cents||0)}</b> goes straight back to how you paid.</p>
    <div class="hlp-err" id="hl_err" role="alert" hidden></div>
    <button class="btn hlp-danger" id="hl_cgo" onclick="Help.cancel()">CANCEL ORDER · FULL REFUND</button>
    <div class="gap8"></div><button class="btn ghost" onclick="Help.go('home')">Keep my order</button></div>`;
}
async function cancel(){
  if(!H||H.busy) return; H.busy=true; const b=$s('#hl_cgo'); if(b){ b.disabled=true; b.textContent='CANCELING…'; }
  const fail=m=>{ if(!H) return; H.busy=false; const e=$s('#hl_err'); if(e){ e.textContent=m; e.hidden=false; } if(b){ b.disabled=false; b.textContent='CANCEL ORDER · FULL REFUND'; } };
  if(isDemo(H.id)){ await new Promise(r=>setTimeout(r,600)); H.busy=false; closeSheet(); toast('Sample order: nothing was canceled'); return; }
  if(!online()) return fail('No connection. Check your signal and try again. Nothing was canceled.');
  const tok=await Auth.token(); if(!tok){ H.busy=false; closeSheet(); signIn({then:()=>{ toast('Signed in. Tap Help to cancel.'); }}); return; }
  let res, d={};
  try{ res=await fetch(`${LIVE.url}/functions/v1/stripe-refund`,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+tok,apikey:LIVE.key},body:JSON.stringify({kind:'order',id:H.id,idempotencyKey:'cancel-'+H.id})}); try{ d=await res.json()||{}; }catch(e){} }
  catch(e){ return fail('No connection. Check your signal and try again. Nothing was canceled.'); }
  if(d.ok||d.status==='succeeded'||d.pending||d.status==='pending'){
    const pending=!!(d.pending||d.status==='pending'); closeSheet();
    toast(pending?'Cancel sent. Your refund is processing.':'Order canceled. Your refund is on its way.');
    Orders.refresh().then(()=>{ if(typeof Track!=='undefined') Track.refresh(); }).catch(()=>{}); return;
  }
  if(d.code==='needs_claim') return fail('The kitchen just accepted your order, so it can’t be canceled here. Message the kitchen if something’s wrong.');
  if(res&&res.status===401) return fail('Your sign-in expired. Sign in again, then try once more.');
  return fail('Your order couldn’t be canceled right now. Try again in a moment, or message the kitchen.');
}

/* ----- the two message threads ----- */
function chatHtml(kind){
  const who=kind==='driver'?driverName():kitchenName();
  return `<div class="hlp hlp-chat" data-v="${kind}">${bar(who,H.ext&&H.ext.kicker?H.ext.kicker:kind==='driver'?'Your driver · '+shortNo(H.id):'Order '+shortNo(H.id))}
    <div class="hlp-msgs" id="hl_list" role="log" aria-live="polite" aria-label="Messages with ${esc(who)}"></div>
    <div class="hlp-chips" id="hl_chips"></div>
    <div class="hlp-err" id="hl_err" role="alert" hidden></div>
    <form class="hlp-compose" onsubmit="Help.send();return false"><label class="sr" for="hl_in">Your message</label>
      <textarea id="hl_in" rows="1" maxlength="1000" placeholder="Message ${esc(who)}" enterkeyhint="send" autocomplete="off"></textarea>
      <button class="hlp-send" id="hl_go" type="submit" aria-label="Send message" disabled>Send</button></form></div>`;
}
function paintMsgs(kind,stick){
  const el=$s('#hl_list'); if(!el||!H||H.view!==kind) return; const list=H.msgs[kind];
  const near=el.scrollHeight-el.scrollTop-el.clientHeight<80;
  el.innerHTML=list.length?list.map(m=>`<div class="hlp-m ${m.mine?'me':'them'}${m.pending?' pend':''}${m.failed?' fail':''}"><p>${esc(m.text)}</p><span>${m.failed?'Not sent':m.pending?'Sending…':esc(clock(m.at))}</span></div>`).join('')
    :`<p class="hlp-empty">No messages yet. ${kind==='driver'?'Say hi, or tell them where to find you.':'Say hello, or ask about your order.'}</p>`;
  if(stick||near) el.scrollTop=el.scrollHeight;
  const ch=$s('#hl_chips'); if(ch) ch.innerHTML=list.length?'':QUICK[kind].map(q=>`<button type="button" class="fh-chip hlp-chip" onclick="Help.quick(this.textContent)">${esc(q)}</button>`).join('');
}
function quick(t){ const i=$s('#hl_in'); if(!i) return; i.value=t; i.focus(); i.dispatchEvent(new Event('input')); }
async function startChat(kind){
  const t=T()||{}; paintMsgs(kind,true);
  const inp=$s('#hl_in'), go=$s('#hl_go');
  const grow=()=>{ inp.style.height='auto'; inp.style.height=Math.min(112,inp.scrollHeight)+'px'; go.disabled=!inp.value.trim()||H.sending; };
  inp.addEventListener('input',grow); inp.addEventListener('keydown',e=>{ if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){ e.preventDefault(); send(); } });
  if(isDemo(H.id)) return;
  if(H.ext&&kind==='driver'&&!H.ext.live) chatErr('This delivery is finished, so you can read the chat but not reply.',true);
  if(kind==='driver'&&!H.conv){
    try{ const {data,error}=await sb.rpc('open_run_contact',{p_run:t.run&&t.run.id,p_party:'driver'});
      if(error) throw error; if(!data||!data.ok||!data.conversationId){ const e=data&&data.error; return chatErr(e==='closed'||e==='no_driver'?'You can message your driver once they reach the kitchen, and until your food is delivered.':'We couldn’t open the chat with your driver. Try again in a moment.',true); }
      H.conv=data.conversationId; }
    catch(e){ return chatErr('We couldn’t open the chat with your driver. Try again in a moment.',true); }
  }
  if(!H||H.view!==kind) return;
  await pull(kind,true);
  H.timer=setInterval(()=>{ if(document.visibilityState==='visible'&&H&&H.view===kind) pull(kind); },POLL_MS);
  try{ const tbl=kind==='kitchen'?'order_messages':'messages', col=kind==='kitchen'?'order_id':'conversation_id', val=kind==='kitchen'?H.id:H.conv;
    H.chan=sb.channel('hlp-'+kind+'-'+val).on('postgres_changes',{event:'INSERT',schema:'public',table:tbl,filter:col+'=eq.'+val},()=>pull(kind)); H.chan.subscribe(); }catch(e){ H.chan=null; }
}
function chatErr(m,lock){ const e=$s('#hl_err'); if(e){ e.textContent=m; e.hidden=!m; } if(lock){ const i=$s('#hl_in'); if(i) i.disabled=true; } }
const rowOf=(r,kind)=>({id:r.id,mine:r.sender_id===uid(),text:String(r.content||''),at:r.created_at});
async function pull(kind,first){
  if(!H||isDemo(H.id)) return; const mine=H;
  try{
    const q=kind==='kitchen'?await sb.from('order_messages').select('id,sender_id,content,created_at').eq('order_id',H.id).order('created_at',{ascending:true}).limit(300)
      :await sb.from('messages').select('id,sender_id,content,created_at').eq('conversation_id',H.conv).order('created_at',{ascending:true}).limit(300);
    if(H!==mine) return; if(q.error) throw q.error;
    const rows=(q.data||[]).map(r=>rowOf(r,kind)), have=new Set(rows.map(r=>r.id));
    const keep=H.msgs[kind].filter(m=>(m.pending||m.failed)&&!have.has(m.id));
    const before=H.msgs[kind].length; H.msgs[kind]=rows.concat(keep);
    if(first||rows.length!==before) paintMsgs(kind,first||rows.length>before);
    if(!(H.ext&&kind==='driver'&&!H.ext.live)) chatErr(''); if(kind==='kitchen'){ markRead(); H.unread=0; }
  }catch(e){ if(H===mine&&(first||!online())) chatErr(online()?'Messages aren’t loading right now. We’ll keep trying.':'No connection. Your messages will load when you’re back.'); }
}
function markRead(){ if(isDemo(H.id)||!uid()) return; sb.from('order_message_reads').upsert({order_id:H.id,user_id:uid(),last_read_at:new Date().toISOString()},{onConflict:'order_id,user_id'}).then(()=>{},()=>{}); }
async function send(){
  if(!H||H.sending) return; const kind=H.view; if(kind!=='kitchen'&&kind!=='driver') return;
  const inp=$s('#hl_in'), go=$s('#hl_go'); const text=(inp&&inp.value||'').trim(); if(!text) return;
  H.sending=true; if(go) go.disabled=true; chatErr('');
  const tmp={id:(crypto.randomUUID?crypto.randomUUID():'t'+Date.now()),mine:true,text,at:new Date().toISOString(),pending:true};
  H.msgs[kind].push(tmp); inp.value=''; inp.style.height='auto'; paintMsgs(kind,true);
  let ok=false;
  if(isDemo(H.id)){ await new Promise(r=>setTimeout(r,500)); ok=true; }
  else if(online()){
    try{
      if(kind==='kitchen'){ const {data,error}=await sb.from('order_messages').insert({order_id:H.id,sender_id:uid(),content:text}).select('id,created_at').single(); ok=!error; if(ok){ tmp.id=data.id; tmp.at=data.created_at; } }
      else{ const at=new Date().toISOString(); const {error}=await sb.from('messages').insert({id:tmp.id,conversation_id:H.conv,sender_id:uid(),content:text,read:false,created_at:at,kind:'text'}); ok=!error;
        if(ok){ sb.from('conversations').update({last_message_at:at}).eq('id',H.conv).then(()=>{},()=>{}); Auth.token().then(tok=>{ if(tok) fetch(`${LIVE.url}/functions/v1/notify-message`,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+tok,apikey:LIVE.key},body:JSON.stringify({conversationId:H.conv,kind:'message'})}).catch(()=>{}); }); } }
    }catch(e){ ok=false; }
  }
  if(!H) return; H.sending=false; tmp.pending=false;
  if(!ok){ tmp.failed=true; H.msgs[kind]=H.msgs[kind].filter(m=>m!==tmp); const i=$s('#hl_in'); if(i&&!i.value){ i.value=text; i.dispatchEvent(new Event('input')); }
    chatErr(online()?'Your message didn’t send. It’s still here; try again.':'No connection. Your message is still here; send it when you’re back.'); paintMsgs(kind,true); return; }
  paintMsgs(kind,true); const i=$s('#hl_in'); if(i){ i.dispatchEvent(new Event('input')); i.focus(); }
}

/* ----- small background reads for the home screen ----- */
async function loadClaim(){
  if(!H||isDemo(H.id)) return; const mine=H;
  try{ const {data,error}=await sb.rpc('get_order_claim',{p_order:H.id}); if(error||H!==mine) return; H.claim=data||null; if(H.view==='home') show('home'); }catch(e){}
}
async function loadUnread(){
  if(!H||isDemo(H.id)) return; const mine=H;
  try{
    const [m,r]=await Promise.all([sb.from('order_messages').select('sender_id,created_at').eq('order_id',H.id).limit(300),sb.from('order_message_reads').select('last_read_at').eq('order_id',H.id).eq('user_id',uid()).maybeSingle()]);
    if(H!==mine||m.error) return; const seen=r&&r.data&&r.data.last_read_at?new Date(r.data.last_read_at).getTime():0;
    H.unread=(m.data||[]).filter(x=>x.sender_id!==uid()&&new Date(x.created_at).getTime()>seen).length; if(H.unread&&H.view==='home') show('home');
  }catch(e){}
}

return {open,openThread,go:show,send,quick,reason,sendReport,cancel,get state(){ return H; }};
})();
window.Help=Help;
