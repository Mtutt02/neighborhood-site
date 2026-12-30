/* ============================================================
   SELLER DEALS AND CODES (Munchor migration 0574, hub munchor #1547)
   A kitchen sets its own specials (they apply by themselves) and codes (typed in the cart).
   THE SERVER PRICES THEM: quote_store_promotions is the same engine create_commerce_order runs, so the cart shows the
   server's answer and sends it back as expectedDiscountCents (a changed deal refuses the order, nothing is charged).
   This file holds only the words (the same sentences as Munchor src/lib/storeDeals.ts and the SQL), the "was $X" math
   for a dish on a live special, and the two reads. Codes are never listed: diners can read automatic specials only.
   ============================================================ */
"use strict";
/* the diner's words for a code that can't be used; the server sends the same text, this is the fallback */
function dealErrorText(code,ctx){
  ctx=ctx||{}; const store=ctx.storeName||'this store', m=c=>'$'+(Math.max(0,c)/100).toFixed(2);
  switch(code){
    case 'not_found': return `That code doesn’t work at ${store}.`;
    case 'paused': return 'That code isn’t on right now.';
    case 'sign_in': return 'Sign in to use a code.';
    case 'not_started': return 'That code isn’t on yet.';
    case 'expired': return 'That code has expired.';
    case 'wrong_day': return 'That code doesn’t work today.';
    case 'wrong_time': return 'That code doesn’t work right now.';
    case 'first_order': return `That code is for your first order from ${store}.`;
    case 'per_customer': return 'You’ve already used that code.';
    case 'used_up': return 'That code has been used up.';
    case 'min_not_met': return `Add ${m((ctx.minSubtotalCents||0)-(ctx.subtotalCents||0))} more to use that code (minimum ${m(ctx.minSubtotalCents||0)}).`;
    case 'delivery_only': return 'That code is for delivery orders.';
    case 'not_applicable': return 'Nothing in your cart is part of that deal.';
    case 'nothing_left': return 'Your order already has the most off it can get.';
    case 'preorder': return 'Codes can’t be used on pre-orders yet.';
    default: return 'Codes aren’t working right now. Try again in a minute.';
  }
}
/* who paid for a discount, on the cart and the receipt */
function dealSponsorLabel(sponsor,storeName){
  if(sponsor==='munchor') return 'Paid by Munchor';
  if(sponsor==='mixed') return `Paid by ${storeName||'the store'} and Munchor`;
  return `Paid by ${storeName||'the store'}`;
}
/* is the deal's calendar open now? (dates, daily hours in the deal's own time zone, weekdays) */
function dealOpenAt(d,at){
  const t=at.getTime();
  if(d.starts_at&&t<Date.parse(d.starts_at)) return false;
  if(d.ends_at&&t>=Date.parse(d.ends_at)) return false;
  let p; try{ p=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:d.time_zone||'America/New_York',weekday:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(at).map(x=>[x.type,x.value])); }catch(e){ return false; }
  const dow=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].indexOf(p.weekday), min=Number(p.hour)*60+Number(p.minute);
  if(d.days_of_week&&d.days_of_week.length&&!d.days_of_week.includes(dow)) return false;
  if(d.daily_start&&d.daily_end){
    const hm=s=>{ const [h,mm]=String(s).split(':').map(Number); return h*60+(mm||0); }, s=hm(d.daily_start), e=hm(d.daily_end);
    if(!(s<e?(min>=s&&min<e):(min>=s||min<e))) return false;
  }
  return true;
}
/* "was $X": a live automatic special that names this dish (percent or $ off, no minimum). Display only; the quote is the price. */
function dishSpecialPrice(dish,specials,at){
  let best=null;
  for(const d of specials||[]){
    if(d.code||!d.active||d.min_subtotal_cents>0||d.first_order_only) continue;
    if(d.kind!=='percent'&&d.kind!=='amount') continue;
    const hit=(d.applies_to==='products'&&(d.product_ids||[]).includes(dish.id))||(d.applies_to==='category'&&d.menu_id&&d.menu_id===dish.menuId);
    if(!hit||!dealOpenAt(d,at)) continue;
    const off=Math.min(dish.priceCents,d.kind==='percent'?Math.floor((dish.priceCents*d.value_bps+5000)/10000):d.value_cents);
    if(off<=0) continue;
    if(!best||dish.priceCents-off<best.priceCents) best={priceCents:dish.priceCents-off,wasCents:dish.priceCents,id:d.id};
  }
  return best;
}
const Deals={specials:{},_sp:{},
  /* the kitchen's live automatic specials (RLS: diners see nothing else) */
  loadSpecials(storeId){
    if(this.specials[storeId]) return Promise.resolve(this.specials[storeId]);
    if(this._sp[storeId]) return this._sp[storeId];
    if(typeof sb==='undefined'||!sb) return Promise.resolve([]);
    this._sp[storeId]=sb.from('store_promotions').select('*').eq('store_id',storeId).is('code',null).eq('active',true)
      .then(({data,error})=>{ this.specials[storeId]=error?[]:(data||[]); delete this._sp[storeId]; return this.specials[storeId]; })
      .catch(()=>{ delete this._sp[storeId]; return []; });
    return this._sp[storeId];
  },
  /* the server's answer for exactly this cart; null = couldn't ask (offline, or the deals feature isn't live yet) */
  async quote(storeId,lines,fulfillment,code,deliveryFeeCents,tipCents){
    if(typeof sb==='undefined'||!sb||!lines.length) return null;
    try{
      const {data,error}=await sb.rpc('quote_store_promotions',{p_store:storeId,p_lines:lines,p_fulfillment:fulfillment,p_code:code||null,p_delivery_fee:Math.max(0,Math.round(deliveryFeeCents||0)),p_tip:Math.max(0,Math.round(tipCents||0))});
      if(error||!data) return null;
      return {ok:data.ok!==false,error:data.error&&typeof data.error==='object'?data.error:null,lines:Array.isArray(data.lines)?data.lines:[],
        discountCents:Number(data.discountCents)||0,feeCents:Number(data.feeCents)||0,taxCents:Number(data.taxCents)||0,totalCents:Number(data.totalCents)||0,sponsor:data.sponsor||null};
    }catch(e){ return null; }
  }
};
if(typeof module!=='undefined') module.exports={dealErrorText,dealSponsorLabel,dealOpenAt,dishSpecialPrice};
