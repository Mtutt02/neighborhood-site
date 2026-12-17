/* ============================================================
   MESSAGES: every order conversation in one list, newest first. Opened from the account menu and from Your orders.
   Reads the SAME tables the order Help sheet uses (nothing new on the server):
   - kitchen threads:  order_messages (buyer + kitchen) with seen-state in order_message_reads
   - driver threads:   delivery_runs.customer_conversation_id -> messages (the chat open_run_contact made)
   Tapping a row opens the thread through Help.openThread, the same chat UI as the order's Help sheet.
   Order threads only: this never touches Munchor's social chats.
   ============================================================ */
"use strict";
const Messages=(()=>{
const LIVE_RUN=['claimed','heading_to_store','at_store','picked_up','delivering'];
const SEEN_KEY='nb_driver_seen_v1';
let list=[], state='idle', at=0, uidAt=null;
const seenMap=()=>{ try{ return JSON.parse(localStorage.getItem(SEEN_KEY))||{}; }catch(e){ return {}; } };
const markSeen=conv=>{ const m=seenMap(); m[conv]=Date.now(); try{ localStorage.setItem(SEEN_KEY,JSON.stringify(m)); }catch(e){} };
const when=iso=>{ const d=new Date(iso), now=new Date(); if(isNaN(d)) return '';
  if(d.toDateString()===now.toDateString()) return d.toLocaleTimeString([], {hour:'numeric',minute:'2-digit'});
  const y=new Date(now-864e5); if(d.toDateString()===y.toDateString()) return 'Yesterday';
  return d.toLocaleDateString([], {month:'short',day:'numeric'}); };
const snip=(t,mine)=>{ const s=String(t||'').replace(/\s+/g,' ').trim(); return (mine?'You: ':'')+(s.length>90?s.slice(0,89)+'…':s); };

async function load(force){
  const u=Auth.user(); if(!u||!sb){ list=[]; state='idle'; return list; }
  if(!force&&state==='ok'&&uidAt===u.id&&Date.now()-at<20000) return list;
  state='loading';
  try{ await Orders.refresh(); }catch(e){}
  const orders=Orders.list||[], ids=orders.map(o=>o.id); if(!ids.length){ list=[]; state='ok'; at=Date.now(); uidAt=u.id; return list; }
  const [mq,rq,dq]=await Promise.all([
    sb.from('order_messages').select('order_id,sender_id,content,created_at').in('order_id',ids).order('created_at',{ascending:false}).limit(600),
    sb.from('order_message_reads').select('order_id,last_read_at').eq('user_id',u.id).in('order_id',ids),
    sb.from('delivery_runs').select('id,order_id,status,customer_conversation_id').in('order_id',ids).not('customer_conversation_id','is',null)]);
  if(mq.error&&dq.error){ state='error'; throw mq.error; }
  if(!Auth.user()||Auth.user().id!==u.id){ state='idle'; return []; }
  const seen={}; (rq.data||[]).forEach(r=>{ seen[r.order_id]=new Date(r.last_read_at).getTime()||0; });
  const byOrder={}; (mq.data||[]).forEach(m=>{ const b=byOrder[m.order_id]||(byOrder[m.order_id]={last:m,unread:0}); if(m.sender_id!==u.id&&new Date(m.created_at).getTime()>(seen[m.order_id]||0)) b.unread++; });
  const out=[]; orders.forEach(o=>{ const b=byOrder[o.id]; if(b) out.push({kind:'kitchen',orderId:o.id,storeId:o.store_id,title:storeName(o.store_id),at:b.last.created_at,text:snip(b.last.content,b.last.sender_id===u.id),unread:b.unread}); });
  const runs=(dq.data||[]).filter(r=>r.customer_conversation_id);
  if(runs.length){
    const cq=await sb.from('messages').select('conversation_id,sender_id,content,created_at').in('conversation_id',runs.map(r=>r.customer_conversation_id)).order('created_at',{ascending:false}).limit(400);
    const lastBy={}, theirs={}, sm=seenMap(); (cq.data||[]).forEach(m=>{ if(!lastBy[m.conversation_id]) lastBy[m.conversation_id]=m; if(m.sender_id!==u.id&&new Date(m.created_at).getTime()>(sm[m.conversation_id]||0)) theirs[m.conversation_id]=(theirs[m.conversation_id]||0)+1; });
    runs.forEach(r=>{ const m=lastBy[r.customer_conversation_id]; if(!m) return; const o=orders.find(x=>x.id===r.order_id);
      out.push({kind:'driver',orderId:r.order_id,storeId:o&&o.store_id,conv:r.customer_conversation_id,live:LIVE_RUN.includes(r.status),title:'Your driver',sub:o?storeName(o.store_id):'',at:m.created_at,text:snip(m.content,m.sender_id===u.id),unread:theirs[r.customer_conversation_id]||0}); });
  }
  out.sort((a,b)=>new Date(b.at)-new Date(a.at));
  list=out; state='ok'; at=Date.now(); uidAt=u.id; return list;
}
const unreadTotal=()=>list.reduce((n,t)=>n+(t.unread?1:0),0);

function row(t,i){
  const dot=t.unread?`<span class="hlp-dot" aria-label="${t.unread} new message${t.unread>1?'s':''}">${t.unread}</span>`:'';
  const av=t.kind==='driver'?`<span class="msg-av drv">${ic('car')}</span>`:logoTile(DB.stall('live_'+t.storeId)||{name:t.title},'av');
  return `<button class="fh-orow msg-row${t.unread?' unread':''}" onclick="Messages.open(${i})" aria-label="${esc(t.title)}${t.kind==='driver'&&t.sub?' for your '+esc(t.sub)+' order':''}, ${t.unread?t.unread+' new, ':''}${esc(t.text)}">${av}<span class="grow"><b>${esc(t.title)}</b>${t.kind==='driver'&&t.sub?`<span class="msg-sub">${esc(t.sub)} order</span>`:`<span class="msg-sub">Order ${esc('#'+String(t.orderId).slice(0,4).toUpperCase())}</span>`}<span class="msg-snip">${esc(t.text)}</span></span><span class="msg-end"><span class="sm muted">${esc(when(t.at))}</span>${dot}</span></button>`;
}
function body(){
  if(state==='error'&&!list.length) return `<div class="empty" style="padding-top:40px"><div class="sign">Messages didn’t load</div><p class="muted">Check your connection and try again.</p><div class="gap16"></div><button class="btn" onclick="Messages.refresh()">Try again</button></div>`;
  if(state==='loading'&&!list.length) return `<div class="empty" style="padding-top:60px"><div class="hand">opening your messages…</div></div>`;
  return list.length?list.map(row).join('')
    :`<div class="empty" style="padding-top:40px"><div class="sign">No messages yet</div><div class="hand">chats about your orders land here</div><p class="muted" style="max-width:300px;margin:12px auto 0">Message a kitchen from an order’s Help, and the whole conversation shows up on this page.</p><div class="gap16"></div><button class="btn" onclick="go('#/orders')">${ic('receipt','sm')} Your orders</button></div>`;
}
function paint(){ const w=document.getElementById('msg_list'); if(w) w.innerHTML=body(); const b=document.querySelector('.msg-badge'); if(b){ const n=unreadTotal(); b.textContent=n; b.hidden=!n; } }
function view(){
  if(Auth.user()&&uidAt&&uidAt!==Auth.user().id){ list=[]; state='idle'; uidAt=null; }
  if(!Auth.user()) return scr(`${topbar()}<div class="px"><div class="empty" style="padding-top:60px"><div class="sign">Your messages</div><p class="muted">Sign in to see your conversations with kitchens and drivers.</p><div class="gap16"></div><button class="btn" onclick="signIn({then:()=>render()})">Sign in</button><div class="gap8"></div><button class="btn ghost" onclick="goBack('#/')">Find food</button></div></div>`);
  const v=scr(`<div class="top"><button class="ibtn" aria-label="Back" onclick="goBack('#/')">${ic('chevLeft')}</button><div class="ttl"><div class="sign" style="font-size:20px">Messages</div></div><button class="ibtn" aria-label="Your orders" onclick="go('#/orders')">${ic('receipt')}</button></div>
    <div class="px rise"><p class="xs muted" style="margin:0 0 14px">Your chats with kitchens and drivers about your orders, newest first.</p><div id="msg_list" aria-live="polite">${body()}</div><div style="height:60px"></div></div>`);
  v._after=()=>refresh();
  return v;
}
function refresh(){ return load(true).then(paint).catch(()=>{ state='error'; paint(); if(list.length) toast('No connection. Showing what we had.'); }); }
function open(i){
  const t=list[i]; if(!t) return;
  if(t.kind==='driver') markSeen(t.conv);
  Help.openThread({orderId:t.orderId,kind:t.kind,kitchen:storeName(t.storeId),conv:t.conv,live:t.live});
}
document.addEventListener('help-thread-closed',()=>{ if(/^\/messages/.test((location.hash||'').slice(1))) refresh(); });
/* the account menu button asks for a quiet unread count */
function badge(){ if(!Auth.user()) return; if(uidAt&&uidAt!==Auth.user().id){ list=[]; state='idle'; uidAt=null; } load(false).then(paint).catch(()=>{}); }
return {view,open,refresh,badge,_load:load};
})();
window.Messages=Messages;
