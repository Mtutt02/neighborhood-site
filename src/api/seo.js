/* /sitemap.xml and /llms.txt for neighborhood.munchor.com, written from the live stores (vercel.json rewrites
   here with ?f=sitemap|llms). Same public anon read as api/store.js. On any error: 503 plain text, never a 200 with an
   empty list. */
import { sitemapXml, llmsTxt } from './_seo.js';
export const config = { runtime: 'edge' };

const SB = 'https://ubqtmlgvcyqjvdzljslh.supabase.co';
/* the public anon key, same one src/live.js and api/store.js ship; RLS decides what it reads */
const ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVicXRtbGd2Y3lxanZkemxqc2xoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODM1MTkxODEsImV4cCI6MjA5OTA5NTE4MX0.J1mHd2PpLVg2Xg-30ltTZt9FQHLARJxriZzI_M3uDf8';

export default async function handler(req) {
  const url = new URL(req.url);
  const origin = url.origin;
  const f = url.searchParams.get('f');
  const sbh = { headers: { apikey: ANON, authorization: `Bearer ${ANON}` } };
  try {
    const r = await fetch(`${SB}/rest/v1/stores?select=id,name,bio,store_kind,store_types,food_categories,public_area,location_reveal,is_active,hidden,is_sample&is_active=eq.true&hidden=eq.false&is_sample=eq.false&order=created_at.asc,id&limit=1000`, sbh);
    if (!r.ok) throw new Error('stores ' + r.status);
    const stores = await r.json();
    if (!Array.isArray(stores) || !stores.length) throw new Error('no stores');
    let body, type;
    if (f === 'sitemap') { body = sitemapXml(origin, stores); type = 'application/xml; charset=utf-8'; }
    else if (f === 'llms') {
      let products = [];
      try {
        const p = await fetch(`${SB}/rest/v1/products?select=store_id,name,price_cents,category,sort_order&sales_channel=eq.plate&available=eq.true&price_cents=gt.0&order=store_id,sort_order.asc.nullslast,id&limit=1000`, sbh);
        if (p.ok) products = await p.json();
      } catch (e) { /* stores without menu lines */ }
      body = llmsTxt(origin, stores, products); type = 'text/plain; charset=utf-8';
    } else return new Response('Not found', { status: 404, headers: { 'content-type': 'text/plain' } });
    return new Response(body, { status: 200, headers: { 'content-type': type, 'cache-control': 'public, max-age=0, s-maxage=900, stale-while-revalidate=86400' } });
  } catch (e) {
    return new Response('Temporarily unavailable', { status: 503, headers: { 'content-type': 'text/plain', 'retry-after': '300' } });
  }
}
