import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import vm from 'node:vm';
const src=fs.readFileSync(new URL('../src/messages.js',import.meta.url),'utf8');
const tbl=(rows)=>{ const q={ select:()=>q, in:()=>q, eq:()=>q, not:()=>q, order:()=>q, limit:()=>q, then:(r)=>r({data:rows,error:null}) }; return q; };
function run(data){
  const store={}, win={}; const ctx={ localStorage:{getItem:k=>store[k]||null,setItem:(k,v)=>{store[k]=v;}}, document:{addEventListener(){},getElementById:()=>null,querySelector:()=>null}, location:{hash:''},
    window:win, Auth:{user:()=>({id:'me'})}, sb:{from:t=>tbl(data[t]||[])}, Orders:{list:[{id:'o1aaaa',store_id:'s1'},{id:'o2bbbb',store_id:'s2'}],refresh:async()=>{}}, storeName:id=>'Kitchen '+id, esc:s=>s, ic:()=>'', logoTile:()=>'', DB:{stall:()=>null}, scr:x=>x, topbar:()=>'', console };
  vm.createContext(ctx); vm.runInContext(src+';this.M=Messages;',ctx); return ctx.M;
}
test('threads: kitchen + driver, newest first, unread counted',async()=>{
  const M=run({order_messages:[{order_id:'o1aaaa',sender_id:'k',content:'Ready!',created_at:'2026-12-17T10:00:00Z'},{order_id:'o2bbbb',sender_id:'me',content:'hi',created_at:'2026-12-16T10:00:00Z'}],
    order_message_reads:[],delivery_runs:[{id:'r1',order_id:'o2bbbb',status:'delivering',customer_conversation_id:'c1'}],messages:[{conversation_id:'c1',sender_id:'d',content:'At the door',created_at:'2026-12-17T11:00:00Z'}]});
  const list=await M._load(true);
  assert.equal(list.map(t=>t.kind+':'+t.orderId).join(),['driver:o2bbbb','kitchen:o1aaaa','kitchen:o2bbbb'].join());
  assert.equal(list[0].live,true); assert.equal(list[1].unread,1); assert.equal(list[1].text,'Ready!'); assert.equal(list[0].unread,1);
});
