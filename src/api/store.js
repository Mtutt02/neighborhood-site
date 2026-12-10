/* Store share links get their own link preview (Kennedy 2026-11-17, "fix links").
   neighborhood.munchor.com/<slug> is rewritten here (vercel.json). People still get the
   normal app page, unchanged; only the <head> is rewritten so a link pasted into a text,
   Instagram, Facebook or Google shows THAT kitchen's name, line and storefront picture
   instead of the generic "Munchor · The Neighborhood" card. The app itself still finds the
   store from the path (views.js), exactly as before.
   Never breaks a link: no match, a slug two stores share, or any error serves the plain page.
   Reads only what the app already reads with the public anon key (active stores). */
import { withSeo } from './_seo.js';
export const config = { runtime: 'edge' };

const SB = 'https://ubqtmlgvcyqjvdzljslh.supabase.co';
/* the public anon key, same one src/live.js ships to every browser; RLS decides what it reads */
const ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVicXRtbGd2Y3lxanZkemxqc2xoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODM1MTkxODEsImV4cCI6MjA5OTA5NTE4MX0.J1mHd2PpLVg2Xg-30ltTZt9FQHLARJxriZzI_M3uDf8';

/* same as core.js slugOf(): "Hapi HibachiSD" -> "hapihibachisd" */
export const slugOf = n => String(n || '').normalize('NFKD').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 60);
/* same as core.js CUSTOM_BUILDS: kitchens with their own 3D front */
const CUSTOM_FRONTS = { '402c3c81-397b-ae62-84c9-c5518bf34dfb': 'rest_hapi', '0e759510-e40e-461b-8d1b-db99fe2071e7': 'rest_moebachi' };

const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const clip = (s, n) => { const t = String(s || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t; };

/** The one store a slug names among active stores, or null (none, or shared). */
export function storeForSlug(stores, slug) {
  const hits = (stores || []).filter(s => slugOf(s.name) === slug);
  return hits.length === 1 ? hits[0] : null;
}

const https = u => (/^https:\/\//i.test(u || '') ? u : '');
/* a cover that is a picture (Hapi's cover is a Mux video: a link preview cannot show it) */
const coverPhoto = s => (s.cover_type === 'video' || /\.(mp4|mov|webm|m3u8)(\?|$)/i.test(s.cover_url || '') ? '' : https(s.cover_url));

/** The preview for one store: title, one line, picture, canonical link.
    Picture (Kennedy 2026-11-30): the kitchen's own food first (3D front, cover photo, first dish photo,
    its logo), else the Munchor brand card (1200x630, same as munchor.com), never the square app icon. */
export function previewFor(store, origin, dishPhoto = '') {
  const area = clip(store.public_area, 60);
  const how = store.fulfillment_delivery ? 'Pickup or delivery' : 'Pickup';
  const title = `${clip(store.name, 70)} on Munchor`;
  const line = clip(store.bio, 150) || `${store.store_kind === 'restaurant' ? 'Restaurant' : 'Local kitchen'}${area ? ' in ' + area : ''}.`;
  const description = clip(`Order from their stall in the Neighborhood. ${how}${area ? ' · ' + area : ''}. ${line}`, 200);
  const front = CUSTOM_FRONTS[store.id];
  const own = front ? `${origin}/img/3d/fc-slice-${front}.webp` : (coverPhoto(store) || https(dishPhoto) || https(store.avatar_url));
  const image = own || `${origin}/og-card.jpg`;
  return { title, description, image, card: !own, url: `${origin}/${slugOf(store.name)}` };
}

/** Swap the generic <head> tags for the store's, add Open Graph + Twitter tags. */
export function withPreview(html, p) {
  const tags = [
    `<meta property="og:type" content="website">`,
    `<meta property="og:site_name" content="Munchor · The Neighborhood">`,
    `<meta property="og:title" content="${esc(p.title)}">`,
    `<meta property="og:description" content="${esc(p.description)}">`,
    `<meta property="og:image" content="${esc(p.image)}">`,
    ...(p.card ? [`<meta property="og:image:width" content="1200">`, `<meta property="og:image:height" content="630">`] : []),
    `<meta property="og:image:alt" content="${esc(p.card ? 'Munchor' : p.title)}">`,
    `<meta property="og:url" content="${esc(p.url)}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${esc(p.title)}">`,
    `<meta name="twitter:description" content="${esc(p.description)}">`,
    `<meta name="twitter:image" content="${esc(p.image)}">`,
    `<link rel="canonical" href="${esc(p.url)}">`,
  ].join('\n');
  return html
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(p.title)}</title>`)
    .replace(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${esc(p.description)}">`)
    .replace(/<meta (property|name)="(og|twitter):[^"]*" content="[^"]*">\n?/g, '')
    .replace('</head>', `${tags}\n</head>`);
}

export default async function handler(req) {
  const url = new URL(req.url);
  const origin = url.origin;
  const slug = slugOf(url.searchParams.get('slug'));
  let html;
  try {
    const page = await fetch(new URL('/index.html', origin), { headers: { accept: 'text/html' } });
    if (!page.ok) throw new Error('index ' + page.status);
    html = await page.text();
    /* only ever serve OUR page: a protected preview URL answers with Vercel's login page instead */
    if (!html.includes('<div id="app">') || !html.includes('/views.js')) throw new Error('not the app page');
  } catch (e) {
    /* could not read the page itself: send the browser to the app's own route for this name (views.js #/s/<slug>) */
    return Response.redirect(`${origin}/#/s/${slug}`, 302);
  }
  const plain = () => new Response(html, { status: 200, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' } });
  try {
    if (slug.length < 2) return plain();
    const sbh = { headers: { apikey: ANON, authorization: `Bearer ${ANON}` } };
    const r = await fetch(`${SB}/rest/v1/stores?select=id,name,bio,store_kind,store_types,food_categories,avatar_url,cover_url,cover_type,public_area,location_reveal,fulfillment_delivery&is_active=eq.true`, sbh);
    if (!r.ok) return plain();
    const store = storeForSlug(await r.json(), slug);
    if (!store) return plain();
    /* no 3D front or cover photo: the first dish the app shows with a photo (same rows as core.js) */
    let dish = '';
    if (!CUSTOM_FRONTS[store.id] && !coverPhoto(store)) {
      try {
        const d = await fetch(`${SB}/rest/v1/products?select=image_url&store_id=eq.${encodeURIComponent(store.id)}&sales_channel=eq.plate&available=eq.true&price_cents=gt.0&image_url=like.https*&order=sort_order.asc.nullslast,id&limit=1`, sbh);
        if (d.ok) dish = ((await d.json())[0] || {}).image_url || '';
      } catch (e) { /* brand card */ }
    }
    /* crawlers that never run the app: schema.org JSON-LD + the menu as plain HTML (api/_seo.js); a failure here leaves the preview page as it was */
    let page = withPreview(html, previewFor(store, origin, dish));
    try {
      const m = await fetch(`${SB}/rest/v1/products?select=name,description,price_cents,category,image_url,sort_order,available&store_id=eq.${encodeURIComponent(store.id)}&sales_channel=eq.plate&available=eq.true&price_cents=gt.0&order=sort_order.asc.nullslast,id&limit=300`, sbh);
      page = withSeo(page, store, m.ok ? await m.json() : [], `${origin}/${slugOf(store.name)}`);
    } catch (e) { /* preview only */ }
    return new Response(page, {
      status: 200,
      headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=0, s-maxage=300, stale-while-revalidate=86400' },
    });
  } catch (e) {
    return plain();
  }
}
