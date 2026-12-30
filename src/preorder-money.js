/* PRE-ORDER MONEY (hub #1545). Pure helpers, so the cart, the pay sheet and the tests all use one set of numbers.
   A pre-order is paid in two parts: a deposit now, the rest later. The server (create_commerce_order / claim_commerce_balance_card_payment) charges
     now   = deposit + service fee on the deposit + tax + tip + delivery
     later = balance + a service fee on the balance (same rule: bps of the amount + a flat amount)
   Before this, the pay sheet called the full price "Food", the tip was a % of the full price, and the balance said nothing about its fee.
   Exports for tests/preorder-money.test.mjs. */
(function(){
/* the deposit applies only when it is real and smaller than the line's unit price (cart.tsx groupTotals, same rule) */
const lineNow=l=>{ const dep=l&&l.d&&l.d.preorder?Number(l.d.preorderDepositCents)||0:0; const u=Number(l.unit)||0; return (dep>0&&dep<u?dep:u)*(Number(l.q)||0); };
/* what the card is charged now, before fee/tax/delivery: the deposit on a pre-order line, the full price on any other */
const dueNow=lines=>(lines||[]).reduce((n,l)=>n+lineNow(l),0);
/* the same rounding as the server: round half up on bps, plus the flat cents */
const ruleCents=(rule,cents)=>{ const c=Math.round(Number(cents)||0); if(!rule||c<=0) return 0; return Math.floor((c*Math.round(rule.bps)+5000)/10000)+Math.round(rule.fixed); };
const tipCents=(pct,dueNowCents)=>Math.round((Number(dueNowCents)||0)*(Number(pct)||0)/100);
/* the balance leg: what is owed later, its own service fee, and what the card will be charged */
const balanceDue=(balance,rule)=>{ const b=Math.max(0,Math.round(Number(balance)||0)); if(!b) return {balance:0,fee:null,total:null}; if(!rule) return {balance:b,fee:null,total:null}; const fee=ruleCents(rule,b); return {balance:b,fee,total:b+fee}; };
const api={lineNow,dueNow,ruleCents,tipCents,balanceDue};
window.PreorderMoney=api;
if(typeof module!=='undefined') module.exports=api;
})();
