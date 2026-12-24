/* BOOKING INSIDE THE NEIGHBORHOOD (K tg 16621, DL-my0oh67m). "Book this package" never leaves the app: request (date, time, address, headcount)
   -> the kitchen quotes and the customer accepts -> pay the deposit -> money held by Munchor until after the event.
   There is NO second backend here: it calls the SAME RPCs and edge functions SRVD calls (create_conversation, create_booking_request,
   respond_booking_request, booking-checkout, booking-release, booking-cancel). The 5% recipient fee and the hold are enforced there.
   The pure helpers sit first so tests/booking.test.mjs can load this file in Node with no browser. */
"use strict";

const BK_POLICY={
  flexible:'Full refund up to 7 days before. Half the deposit back inside 7 days. Nothing back inside 48 hours.',
  moderate:'Deposit is non-refundable. Balance refunded in full up to 7 days before, half inside 7 days, nothing inside 48 hours.',
  strict:'Deposit is non-refundable. Balance refunded in full up to 14 days before; nothing back inside 14 days.'};
const BK_UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/* an email or a phone number typed into the request would reach the kitchen outside the app: SRVD blocks it, so do we */
const bkHasContact=t=>/[^\s@]+@[^\s@]+\.[^\s@]{2,}/.test(String(t||''))||/(?:\+?\d[\s().-]?){9,}/.test(String(t||''));
const bkUsd=c=>c==null?'':(c%100===0?'$'+(c/100):'$'+(c/100).toFixed(2));
const bkIso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
/* the form -> {ok, errs:{field:msg}, v:clean values}. Every field but the note is required: the kitchen cannot quote a date it was never given. */
function bkValidate(f,today){
  const errs={}, v={date:String(f.date||'').trim(),time:String(f.time||'').trim(),where:String(f.where||'').trim().replace(/\s+/g,' '),note:String(f.note||'').trim(),guests:Number(String(f.guests||'').trim())};
  if(!/^\d{4}-\d{2}-\d{2}$/.test(v.date)||isNaN(Date.parse(v.date+'T12:00:00'))) errs.date='Pick the date of your event.';
  else if(v.date<(today||bkIso(new Date()))) errs.date='That date has passed. Pick a day from today on.';
  if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(v.time)) errs.time='Pick the time you want them there.';
  if(v.where.length<6) errs.where='Enter the full event address, so they know where to bring the food.';
  if(!Number.isInteger(v.guests)||v.guests<1||v.guests>2000) errs.guests='Enter how many people, a whole number.';
  if(bkHasContact(v.where)||bkHasContact(v.note)) errs.note='Keep phone numbers and emails out of the request; the kitchen answers you here in the app.';
  if(v.note.length>600) errs.note='Keep the note under 600 characters.';
  return {ok:!Object.keys(errs).length,errs,v};
}
/* what the kitchen reads first (the RPC needs 10+ characters; SRVD's package request starts the same way: "Package: <name> (<price>).") */
function bkDetails(k,v){
  if(k.quote) return `Quote request: a custom quote, no package picked. ${v.guests} guests.${v.note?' '+v.note:''}`.slice(0,1000);
  const price=k.priceCents!=null?` (${bkUsd(k.priceCents)}${k.perPerson?' per person':''})`:'';
  return `Package: ${k.name}${price}. ${v.guests} guests.${v.note?' '+v.note:''}`.slice(0,1000);
}
/* where a booking stands, in plain words: mirrors SRVD's bookingStage so both apps say the same thing */
function bkStage(req,pays){
  pays=pays||[]; const s=req.status;
  if(s==='declined') return {key:'declined',label:'Declined',tone:'off'};
  if(s==='withdrawn') return {key:'withdrawn',label:'Withdrawn',tone:'off'};
  if(s==='canceled') return {key:'canceled',label:'Canceled',tone:'off'};
  if(s==='accepted'&&pays.length){
    if(pays.some(p=>p.status==='disputed')) return {key:'disputed',label:'In review',tone:'act'};
    if(pays.every(p=>p.status==='released'||p.status==='refunded'||p.status==='canceled')) return {key:'released',label:'Paid out',tone:'done'};
    const due=pays.find(p=>p.status==='due');
    if(!due) return {key:'held',label:'Paid · held',tone:'done'};
    return due.kind==='deposit'?{key:'deposit_due',label:'Deposit due',tone:'act'}:{key:'balance_due',label:pays.some(p=>p.kind==='deposit'&&p.status!=='due')?'Deposit paid · balance due':'Balance due',tone:'act'};
  }
  if(s==='accepted') return {key:'accepted',label:'Accepted',tone:'done'};
  if(s==='quoted') return {key:'quoted',label:'Quote ready',tone:'act'};
  return {key:'requested',label:'Waiting for the kitchen',tone:'wait'};
}
const bkTimeText=t=>{ const m=/^(\d{1,2}):(\d{2})/.exec(String(t||'')); if(!m) return String(t||''); const h=+m[1]; return (h%12||12)+':'+m[2]+(h<12?' AM':' PM'); };
const bkDateText=iso=>{ const d=new Date(String(iso||'')+'T12:00:00'); return isNaN(d)?String(iso||''):d.toLocaleDateString([], {weekday:'short',month:'short',day:'numeric',year:'numeric'}); };

/* ---------- browser behaviour (skipped when this file is loaded in Node for the tests) ---------- */
if(typeof document!=='undefined'&&document.getElementById){
const Booking=(()=>{
  let draft=null, sending=false, list=[], state='idle', pays={}, kitchens={}, timer=0;
  const REQ_COLS='id,status,client_id,pro_id,conversation_id,event_type,event_date,event_time,location,guests,details,quote_cents,quote_note,deposit_pct,balance_due_days_before,cancellation_policy,created_at';
  const kitchenName=r=>(kitchens[r.pro_id]&&kitchens[r.pro_id].name)||'The kitchen';
  const pkgName=r=>{ if(/^Quote request/.test(r.details||'')) return 'Quote request'; const m=/^Package:\s*(.+?)(?:\s\([^)]*\))?\.\s/.exec(r.details||''); return m?m[1]:(r.event_type||'Catering'); };
  const err=(id,msg)=>{ const e=document.getElementById(id); if(e) e.textContent=msg||''; };
  const busy=(b,on,label)=>{ if(!b) return; b.disabled=!!on; b.setAttribute('aria-busy',on?'true':'false'); if(label!=null){ const t=b.querySelector('.t'); (t||b).textContent=label; } };

  /* ---- step 1: the request form, in a sheet ---- */
  /* "Request a quote" (the owner's setting, SRVD "Quote requests") opens this same form with no package: pid 'quote' */
  const QUOTE={productId:'quote',name:'Custom quote',priceCents:null,quote:true};
  const pkgFor=(st,pid)=>pid==='quote'?(st&&st.acceptsQuotes?QUOTE:null):st&&(st.packages||[]).find(x=>x.productId===pid);
  function open(sid,pid,opener){
    const st=DB.stall(sid), k=pkgFor(st,pid); if(!k||k.soldOut) return;
    if(!draft||draft.pid!==pid) draft={sid,pid,f:{date:'',time:'',where:'',note:'',guests:String(CROWD.n)}};
    if(window.bookOpener) bookOpener(opener);
    paintForm(st,k);
  }
  function paintForm(st,k){
    const f=draft.f, dep=k.depositCents?usd(k.depositCents):'', pic=k.photo?`<img src="${esc(k.photo)}" alt="" draggable="false">`:logoTile(st,'ev'), today=bkIso(new Date());
    openSheet(`<div class="fh-bk bk-form">${k.quote?'':`<div class="fh-bkpic">${pic}</div>`}
      <h2 class="sign fh-bkname" id="bk-title">${k.quote?'Request a quote':esc(k.name)}</h2>
      <p class="sm muted bk-sub">${k.quote?`${esc(st.name)} · tell them about your event and they send you a price`:`${esc(st.name)} · ${usd(k.priceCents)}${k.perPerson?' per person':''}${k.serves?` · feeds ${k.serves}`:''}${dep?` · ${dep} deposit`:''}`}</p>
      <div class="field"><label for="bk_date">Event date</label><input class="input" id="bk_date" type="date" min="${today}" value="${esc(f.date)}" oninput="Booking.set('date',this.value)" aria-describedby="bk_e_date"><div class="fh-err" id="bk_e_date" role="alert"></div></div>
      <div class="field"><label for="bk_time">Start time</label><input class="input" id="bk_time" type="time" value="${esc(f.time)}" oninput="Booking.set('time',this.value)" aria-describedby="bk_e_time"><div class="fh-err" id="bk_e_time" role="alert"></div></div>
      <div class="field"><label for="bk_where">Event address</label><input class="input" id="bk_where" autocomplete="street-address" placeholder="Street, city, ZIP" value="${esc(f.where)}" oninput="Booking.set('where',this.value)" aria-describedby="bk_e_where"><div class="fh-err" id="bk_e_where" role="alert"></div></div>
      <div class="field"><label for="bk_guests">How many people</label><input class="input" id="bk_guests" type="number" inputmode="numeric" min="1" max="2000" value="${esc(f.guests)}" oninput="Booking.set('guests',this.value)" aria-describedby="bk_e_guests"><div class="fh-err" id="bk_e_guests" role="alert"></div></div>
      <div class="field"><label for="bk_note">Anything the kitchen should know <span class="muted">(optional)</span></label><textarea class="input" id="bk_note" rows="2" maxlength="600" placeholder="Allergies, setup, dietary needs" oninput="Booking.set('note',this.value)" aria-describedby="bk_e_note">${esc(f.note)}</textarea><div class="fh-err" id="bk_e_note" role="alert"></div></div>
      <ol class="fh-steps"><li><span>1</span>Send your request. Nothing is charged yet.</li><li><span>2</span>${esc(st.name)} confirms the price and terms</li><li><span>3</span>You accept and pay${dep?` the ${dep} deposit`:''} here. Munchor holds it until after your event.</li></ol>
      <button class="btn fh-bk-go" id="bk_go" onclick="Booking.send(this)"><span class="t">Send my request</span></button>
      <button class="btn ghost fh-bk-no" onclick="closeSheet()">Not now</button></div>`);
    const sh=document.getElementById('sheet'); sh.setAttribute('aria-labelledby','bk-title'); sh.removeAttribute('aria-label'); sh.scrollTop=0;
  }
  function set(key,val){ if(draft) draft.f[key]=val; }
  async function me(){ const u=Auth.user(); return u&&u.id; }
  async function send(btn){
    if(sending||!draft) return; const st=DB.stall(draft.sid), k=pkgFor(st,draft.pid); if(!k) return;
    const c=bkValidate(draft.f); ['date','time','where','guests','note'].forEach(n=>err('bk_e_'+n,c.errs[n]||''));
    if(!c.ok){ const first=Object.keys(c.errs)[0], el=document.getElementById('bk_'+first); if(el) el.focus(); return; }
    if(!Auth.user()) return signIn({title:'Sign in to book',lead:'Use your Munchor account, the same one as Munchor and Food Hall. Your request is saved; we send it right after you sign in.',then:()=>{ paintForm(st,k); setTimeout(()=>send(),80); }});
    if(!BK_UUID.test(String(st.liveId))) { err('bk_e_note','This kitchen is not taking bookings here yet.'); return; }
    btn=btn||document.getElementById('bk_go'); sending=true; window._sheetLock=true; busy(btn,true,'Sending…');
    try{
      const uid=await me(); if(!uid) throw new Error('auth');
      const own=await sb.from('stores').select('owner_id').eq('id',st.liveId).maybeSingle();
      const pro=own&&own.data&&own.data.owner_id; if(!pro||!BK_UUID.test(pro)) throw new Error('nopro');
      if(pro===uid) throw new Error('self');
      let conv=null;
      try{ const mine=await sb.from('conversation_participants').select('conversation_id').eq('user_id',uid).limit(500), ids=(mine.data||[]).map(r=>r.conversation_id);
        if(ids.length){ const both=await sb.from('conversation_participants').select('conversation_id').eq('user_id',pro).in('conversation_id',ids).limit(1); conv=both.data&&both.data[0]&&both.data[0].conversation_id; } }catch(e){}
      if(!conv) conv=crypto.randomUUID();
      const o=await sb.rpc('create_conversation',{p_conv:conv,p_participants:[uid,pro]}); if(o.error) throw o.error;
      const r=await sb.rpc('create_booking_request',{p_conversation:conv,p_pro:pro,p_details:bkDetails(k,c.v),p_event_type:'Catering',p_event_date:c.v.date,p_event_time:c.v.time,p_location:c.v.where,p_guests:c.v.guests,p_budget_cents:null,p_source_post:null});
      if(r.error) throw r.error;
      draft=null; sending=false; window._sheetLock=false; closeSheet(); list=[]; state='idle'; toast('Request sent'); go('#/booking/'+r.data);
    }catch(e){
      sending=false; window._sheetLock=false; busy(btn,false,'Send my request');
      const m=String(e&&e.message||'');
      err('bk_e_note',/open booking request/i.test(m)?'You already have an open request with this kitchen. Open Your bookings to see it.':/yourself|self/i.test(m)?'This is your own kitchen, so you can’t book it.':/offline|fetch|network/i.test(m)?'No connection. Check your signal and try again. Nothing was sent.':'We couldn’t send that. Try again in a moment.');
    }
  }

  /* ---- the status page and the list ---- */
  async function load(force){
    const u=Auth.user(); if(!u||!sb){ list=[]; state='idle'; return list; }
    if(!force&&state==='ok') return list;
    state='loading';
    const q=await sb.from('booking_requests').select(REQ_COLS).eq('client_id',u.id).order('created_at',{ascending:false}).limit(30);
    if(q.error) throw q.error;
    list=q.data||[]; const ids=list.map(r=>r.id), pros=[...new Set(list.map(r=>r.pro_id))];
    const [pq,sq]=await Promise.all([ids.length?sb.from('booking_payments').select('id,request_id,kind,amount_cents,status,due_at,release_after,refunded_cents').in('request_id',ids).order('created_at'):{data:[]},
      pros.length?sb.from('stores').select('owner_id,name').in('owner_id',pros):{data:[]}]);
    pays={}; (pq.data||[]).forEach(p=>{ (pays[p.request_id]=pays[p.request_id]||[]).push(p); });
    kitchens={}; (sq.data||[]).forEach(s=>{ kitchens[s.owner_id]={name:s.name}; });
    state='ok'; return list;
  }
  const pill=s=>`<span class="bk-pill ${s.tone}">${esc(s.label)}</span>`;
  function rowHtml(r){ const s=bkStage(r,pays[r.id]); return `<button class="fh-orow" onclick="go('#/booking/${r.id}')"><span class="grow"><b>${esc(kitchenName(r))}</b><br><span class="sm muted">${esc(pkgName(r))} · ${esc(bkDateText(r.event_date))}${r.guests?' · '+r.guests+' guests':''}</span></span>${pill(s)}</button>`; }
  function listView(){
    if(!Auth.user()) return scr(`${topbar()}<div class="px"><div class="empty" style="padding-top:60px"><div class="sign">Your bookings</div><p class="muted">Sign in to see your catering requests and payments.</p><div class="gap16"></div><button class="btn" onclick="signIn({then:()=>render()})">Sign in</button></div></div>`);
    const v=scr(`<div class="top"><button class="ibtn" aria-label="Back" onclick="goBack('#/')">${ic('chevLeft')}</button><div class="ttl"><div class="sign" style="font-size:20px">Your bookings</div></div><button class="ibtn" aria-label="Your orders" onclick="go('#/orders')">${ic('receipt')}</button></div>
      <div class="px rise"><div id="bk_list" aria-live="polite">${listBody()}</div><div style="height:60px"></div></div>`);
    v._after=()=>load(true).then(paintList).catch(()=>{ state='error'; paintList(); });
    return v;
  }
  const listBody=()=>state==='loading'&&!list.length?'<div class="empty" style="padding-top:60px"><div class="hand">opening your bookings…</div></div>':list.length?list.map(rowHtml).join(''):`<div class="empty" style="padding-top:40px"><div class="sign">No bookings yet</div><div class="hand">book a caterer for your next event</div><div class="gap16"></div><button class="btn" onclick="go('#/')">Find a caterer</button></div>`;
  function paintList(){ const w=document.getElementById('bk_list'); if(w) w.innerHTML=listBody(); }

  function detailBody(r){
    const s=bkStage(r,pays[r.id]), ps=pays[r.id]||[], who=esc(kitchenName(r)), due=ps.find(p=>p.status==='due'), held=ps.filter(p=>p.status==='held');
    const facts=`<dl class="fh-bkfacts"><div><dt>Package</dt><dd>${esc(pkgName(r))}</dd></div><div><dt>Date</dt><dd>${esc(bkDateText(r.event_date))}${r.event_time?' · '+esc(bkTimeText(r.event_time)):''}</dd></div><div><dt>Address</dt><dd>${esc(r.location||'')}</dd></div><div><dt>Guests</dt><dd>${esc(r.guests||'')}</dd></div></dl>`;
    let act='', note='';
    if(s.key==='requested'){ note=`<p class="muted bk-line">Your request is with ${who}. They confirm the price and terms, usually within a day. You’ll see it here, and nothing is charged until you accept.</p>`; act=`<button class="btn ghost" onclick="Booking.act('withdraw','${r.id}',this)"><span class="t">Withdraw request</span></button>`; }
    else if(s.key==='quoted'){ const dp=r.deposit_pct||0, dep=dp===100?r.quote_cents:Math.round(r.quote_cents*dp/100), bal=r.quote_cents-dep;
      note=`<div class="bk-quote"><div class="fh-kicker">${who} quoted</div><div class="sign" style="font-size:34px">${bkUsd(r.quote_cents)}</div>${r.quote_note?`<p class="sm">${esc(r.quote_note)}</p>`:''}
        <dl class="fh-bkfacts"><div><dt>Deposit now</dt><dd>${bkUsd(dep)}</dd></div>${bal>0?`<div><dt>Balance</dt><dd>${bkUsd(bal)}${r.balance_due_days_before?` · due ${r.balance_due_days_before} days before`:''}</dd></div>`:''}</dl>
        ${BK_POLICY[r.cancellation_policy]?`<p class="xs muted"><b>Cancellation:</b> ${esc(BK_POLICY[r.cancellation_policy])}</p>`:''}</div>`;
      act=`<button class="btn fh-bk-go" onclick="Booking.act('accept','${r.id}',this)"><span class="t">Accept quote</span></button><button class="btn ghost" onclick="Booking.act('withdraw','${r.id}',this)"><span class="t">Decline</span></button>`; }
    else if(s.key==='deposit_due'||s.key==='balance_due'){ note=`<p class="muted bk-line">${who} accepted. Pay ${due.kind==='deposit'?'the deposit':'the balance'} to lock in your date. Your money is held by Munchor and goes to the kitchen only after your event.</p>`;
      act=`<button class="btn fh-bk-go" onclick="Booking.act('pay','${due.id}',this)"><span class="t">Pay ${bkUsd(due.amount_cents)} ${due.kind}</span></button>`; }
    else if(s.key==='held'){ note=`<p class="muted bk-line">Paid. Munchor is holding ${bkUsd(held.reduce((n,p)=>n+p.amount_cents,0))} and sends it to ${who} after your event. You pay only the price; the kitchen pays Munchor’s 5% fee.</p>`;
      act=held.map(p=>`<button class="btn ghost" onclick="Booking.act('release','${p.id}',this)"><span class="t">Event done: pay ${who} now</span></button>`).join('')+`<button class="btn ghost" onclick="Booking.act('cancel','${r.id}',this)"><span class="t">Cancel booking</span></button>`; }
    else if(s.key==='accepted'){ note=`<p class="muted bk-line">${who} accepted. Your payment schedule is being set up.</p>`; }
    else if(s.key==='released'){ note=`<p class="muted bk-line">Paid out to ${who}. Thank you for booking on Munchor.</p>`; }
    else if(s.key==='disputed'){ note=`<p class="muted bk-line">This booking is in review. Munchor is holding the payment until it’s sorted.</p>`; }
    else { note=`<p class="muted bk-line">This booking is closed${s.key==='canceled'?', and any refund follows the cancellation terms':''}.</p>`; }
    return `<div class="bk-head"><div class="fh-kicker">Catering booking</div><div class="sign" style="font-size:28px">${who}</div><div>${pill(s)}</div></div>${facts}${note}<div class="fh-err" id="bk_err" role="alert"></div><div class="bk-acts">${act}${r.conversation_id?`<button class="btn ghost" onclick="Booking.msg('${r.id}')"><span class="t">Message ${who}</span></button>`:''}</div>`;
  }
  /* "Message the kitchen": the SAME chat the order Help sheet and Messages use (messages by conversation); the thread is the booking's own conversation */
  function msg(id){ const r=list.find(x=>x.id===id); if(!r||!r.conversation_id||!BK_UUID.test(r.conversation_id)) return;
    if(window.Help) Help.openThread({orderId:r.id,kind:'driver',kitchen:kitchenName(r),driver:kitchenName(r),conv:r.conversation_id,live:true,kicker:'Booking · '+kitchenName(r)}); }
  function paintDetail(id){ const r=list.find(x=>x.id===id), w=document.getElementById('bk_detail'); if(w&&r) w.innerHTML=detailBody(r); }
  function view(route){
    const id=(route.split('/')[2]||'').split('?')[0];
    if(!id) return listView();
    if(!BK_UUID.test(id)) return listView();
    if(!Auth.user()) return scr(`${topbar()}<div class="px"><div class="empty" style="padding-top:60px"><div class="sign">Your booking</div><p class="muted">Sign in to see this booking.</p><div class="gap16"></div><button class="btn" onclick="signIn({then:()=>render()})">Sign in</button></div></div>`);
    const have=list.find(x=>x.id===id);
    const v=scr(`<div class="top"><button class="ibtn" aria-label="Back" onclick="goBack('#/bookings')">${ic('chevLeft')}</button><div class="ttl"><div class="sign" style="font-size:20px">Your booking</div></div><button class="ibtn" aria-label="All bookings" onclick="go('#/bookings')">${ic('receipt')}</button></div>
      <div class="px rise" id="bk_detail" aria-live="polite">${have?detailBody(have):'<div class="empty" style="padding-top:60px"><div class="hand">opening your booking…</div></div>'}</div><div style="height:60px"></div>`);
    const refresh=()=>load(true).then(()=>{ if(!list.find(x=>x.id===id)){ const w=document.getElementById('bk_detail'); if(w) w.innerHTML='<div class="empty" style="padding-top:40px"><div class="sign">Booking not found</div><div class="gap16"></div><button class="btn" onclick="go(\'#/bookings\')">Your bookings</button></div>'; } else paintDetail(id); }).catch(()=>{ if(!list.length){ const w=document.getElementById('bk_detail'); if(w) w.innerHTML='<div class="empty" style="padding-top:40px"><div class="hand">No connection.</div><div class="gap16"></div><button class="btn" onclick="render()">Try again</button></div>'; } });
    v._after=()=>{ refresh(); clearInterval(timer); timer=setInterval(()=>{ if(document.visibilityState==='visible'&&/^\/booking\//.test((location.hash||'').slice(1))) refresh(); else if(!/^\/booking/.test((location.hash||'').slice(1))){ clearInterval(timer); timer=0; } },6000); };
    return v;
  }
  async function act(kind,id,btn){
    if(btn&&btn.getAttribute('aria-busy')==='true') return; const was=btn&&btn.querySelector('.t')?btn.querySelector('.t').textContent:''; err('bk_err','');
    const fail=m=>{ busy(btn,false,was); err('bk_err',m); };
    try{
      if(kind==='cancel'&&!confirm('Cancel this booking? Any refund follows the cancellation terms shown on your quote.')) return;
      busy(btn,true,'One moment…');
      if(kind==='accept'||kind==='withdraw'){ const r=await sb.rpc('respond_booking_request',{p_request:id,p_status:kind==='accept'?'accepted':'withdrawn'}); if(r.error) return fail('That didn’t go through. Refresh and try again.'); }
      else if(kind==='pay'){ const r=await fn({paymentId:id,surface:'neighborhood'},'booking-checkout'); const d=r.data||{};
        if(!(d.ok&&typeof d.url==='string'&&/^https:\/\/checkout\.stripe\.com\//.test(d.url))) return fail(d.error==='booking_not_active'?'This booking is no longer active.':/^payment_/.test(String(d.error||''))?'That payment is already handled. Refreshing…':'We couldn’t start the payment. Nothing was charged. Try again.');
        window._sheetLock=true; location.assign(d.url); return; }
      else if(kind==='release'){ const r=await fn({paymentId:id},'booking-release'); if(!(r.data&&r.data.ok)) return fail('We couldn’t release that yet. Try again in a moment.'); }
      else if(kind==='cancel'){ const r=await fn({requestId:id},'booking-cancel'); if(!(r.data&&r.data.ok)) return fail('We couldn’t cancel that. Try again, or message the kitchen from Munchor.'); }
      await load(true); const rid=kind==='pay'||kind==='release'?(Object.keys(pays).find(k=>(pays[k]||[]).some(p=>p.id===id))||''):id; if(rid) paintDetail(rid); else render();
      toast(kind==='accept'?'Quote accepted':kind==='withdraw'?'Request closed':kind==='release'?'Payment released':'Booking canceled');
    }catch(e){ fail('No connection. Check your signal and try again.'); }
  }
  return {open,set,send,view,act,msg,load,_state:()=>({list,pays})};
})();
window.Booking=Booking;
/* every "Book this package" button lands here (catering.js bookOpen is kept as a thin alias) */
window.bookOpen=function(sid,pid,opener){ Booking.open(sid,pid,opener); };
window.bookClose=function(){ closeSheet(); };
}
if(typeof module!=='undefined') module.exports={bkValidate,bkDetails,bkStage,bkHasContact,bkIso,bkUsd,BK_POLICY};
