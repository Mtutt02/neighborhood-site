/* AI / search crawlability for neighborhood.munchor.com (Kennedy 2026-12-10, "AI SEO").
   Pure helpers (no network) used by api/store.js (one store page) and api/seo.js (sitemap.xml, llms.txt).
   A crawler that never runs the app gets: schema.org JSON-LD (Restaurant > Menu > MenuItem > Offer) in the
   <head> and the same menu as plain HTML inside <noscript> (people with JavaScript never see it).
   Reads only what the signed-out app reads (public anon key; RLS decides). No street address for a private
   kitchen, no owner, phone, coordinates. The underscore keeps Vercel from routing this file. */

export const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const clean = (s, n = 400) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const https = u => (typeof u === 'string' && /^https:\/\/[^\s"<>]+$/i.test(u.trim()) ? u.trim() : '');
const money = c => (Number(c) / 100).toFixed(2);
const CITY_ST = /^[A-Za-z][A-Za-z .'-]{1,40},\s*[A-Z]{2}$/;
const FIXTURE = /\b(test|demo|sample|staging|dummy|do not use)\b/i;

/* same as core.js slugOf() and api/store.js slugOf() */
export const slugOf = n => String(n || '').normalize('NFKD').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 60);

/** A place to print, or '' : the full area only when the store shows its location publicly, else only "City, ST". */
export function placeOf(store) {
  const area = clean(store.public_area, 160);
  if (!area) return '';
  if (store.location_reveal === 'public') return area;
  return CITY_ST.test(area) ? area : '';
}

/** Menu rows the app shows (price above 0, available), grouped by category in sort order. */
export function menuGroups(products) {
  const rows = (products || []).filter(p => p && clean(p.name) && p.price_cents != null && Number(p.price_cents) > 0 && p.available !== false)
    .sort((a, b) => (Number(a.sort_order) || 0) - (Number(b.sort_order) || 0));
  const m = new Map();
  for (const p of rows) { const c = clean(p.category, 60) || 'Menu'; if (!m.has(c)) m.set(c, []); m.get(c).push(p); }
  return [...m].map(([name, items]) => ({ name, items }));
}

export function describe(store, place) {
  const bio = clean(store.bio, 200);
  if (bio) return bio;
  const cats = (store.food_categories || []).filter(c => typeof c === 'string' && c.trim()).slice(0, 4).join(', ');
  return clean(`${store.store_kind === 'restaurant' ? 'Restaurant' : 'Home kitchen'}${place ? ' in ' + place : ''}${cats ? ': ' + cats : ''}. Order from their stall in the Neighborhood.`, 200);
}

/** schema.org object for one store at `url` (its canonical Neighborhood link). */
export function storeJsonLd(store, products, url) {
  const place = placeOf(store);
  const restaurant = store.store_kind === 'restaurant' || (store.store_types || []).includes('restaurant');
  const ld = { '@context': 'https://schema.org', '@type': restaurant ? 'Restaurant' : 'FoodEstablishment', '@id': url + '#store', name: clean(store.name, 120), url, description: describe(store, place) };
  const img = (store.cover_type !== 'video' && !/\.(mp4|mov|webm|m3u8)(\?|$)/i.test(store.cover_url || '') ? https(store.cover_url) : '') || https(store.avatar_url);
  if (img) ld.image = img;
  const cats = (store.food_categories || []).filter(c => typeof c === 'string' && c.trim());
  if (cats.length) ld.servesCuisine = cats.slice(0, 6);
  if (place) { if (store.location_reveal === 'public') ld.address = place; else ld.areaServed = place; }
  const groups = menuGroups(products);
  if (groups.length) {
    ld.hasMenu = { '@type': 'Menu', name: clean(store.name, 100) + ' menu', url, hasMenuSection: groups.map(g => ({
      '@type': 'MenuSection', name: g.name,
      hasMenuItem: g.items.map(p => {
        const it = { '@type': 'MenuItem', name: clean(p.name, 120), offers: { '@type': 'Offer', price: money(p.price_cents), priceCurrency: 'USD', availability: 'https://schema.org/InStock', url } };
        const d = clean(p.description, 300); if (d) it.description = d;
        const im = https(p.image_url); if (im) it.image = im;
        return it;
      }),
    })) };
  }
  return ld;
}

export const ldScript = obj => `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`;

/** The menu as plain HTML for <noscript>. */
export function noscriptMenu(store, products, url) {
  const place = placeOf(store), bio = clean(store.bio, 600);
  const body = menuGroups(products).map(g => `<h2>${esc(g.name)}</h2><ul>${g.items.map(p => `<li>${esc(clean(p.name, 120))} — $${money(p.price_cents)}${clean(p.description, 300) ? '. ' + esc(clean(p.description, 300)) : ''}</li>`).join('')}</ul>`).join('');
  return `<noscript><main><h1>${esc(clean(store.name, 120))}</h1>${place ? `<p>${esc(place)}</p>` : ''}${bio ? `<p>${esc(bio)}</p>` : ''}${body}<p><a href="${esc(url)}">Order from ${esc(clean(store.name, 120))} in the Munchor Neighborhood</a></p></main></noscript>`;
}

/** Add JSON-LD to <head> and the menu noscript right after the app root. Function replacers: store text may hold "$&". */
export function withSeo(html, store, products, url) {
  return html
    .replace('</head>', () => `${ldScript(storeJsonLd(store, products, url))}\n</head>`)
    .replace('<div class="toast" id="toast"', () => `${noscriptMenu(store, products, url)}\n<div class="toast" id="toast"`);
}

/** Stores that may be listed: real, visible, with a slug no other store shares (the app resolves slugs only when unique). */
export function listable(stores) {
  const rows = (stores || []).filter(s => s && s.is_active !== false && s.hidden !== true && s.is_sample !== true && clean(s.name) && !FIXTURE.test(s.name) && slugOf(s.name).length >= 2);
  const count = new Map(); for (const s of rows) count.set(slugOf(s.name), (count.get(slugOf(s.name)) || 0) + 1);
  return rows.filter(s => count.get(slugOf(s.name)) === 1);
}

export const AI_BOTS = ['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-User', 'Claude-SearchBot', 'anthropic-ai', 'PerplexityBot', 'Perplexity-User', 'Google-Extended', 'Applebot-Extended', 'CCBot'];

export function robotsTxt(origin) {
  const rules = 'Allow: /\nDisallow: /claim/\nDisallow: /api/\n';
  return `User-agent: *\n${rules}\n${AI_BOTS.map(b => `User-agent: ${b}\n${rules}`).join('\n')}\nSitemap: ${origin}/sitemap.xml\n`;
}

export function sitemapXml(origin, stores) {
  const locs = [origin + '/', ...listable(stores).map(s => `${origin}/${slugOf(s.name)}`)];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${locs.map(l => `  <url><loc>${esc(l)}</loc></url>`).join('\n')}\n</urlset>\n`;
}

export function llmsTxt(origin, stores, products) {
  const by = new Map(); for (const p of products || []) { if (!by.has(p.store_id)) by.set(p.store_id, []); by.get(p.store_id).push(p); }
  const lines = listable(stores).map(s => {
    const place = placeOf(s);
    const items = menuGroups(by.get(s.id) || []).flatMap(g => g.items).slice(0, 6).map(p => `${clean(p.name, 60)} $${money(p.price_cents)}`).join('; ');
    return `- [${clean(s.name, 100)}](${origin}/${slugOf(s.name)})${place ? ' (' + place + ')' : ''}: ${describe(s, place)}${items ? ' Menu: ' + items + '.' : ''}`;
  });
  return `# Munchor · The Neighborhood\n\n> A street of real local kitchens and restaurants. Walk in, see the menu, order for pickup or delivery. Part of Munchor (https://munchor.com).\n\n## Stores\n\nEach store page lists its menu as schema.org JSON-LD (Restaurant, Menu, MenuItem, Offer).\n\n${lines.join('\n')}\n\n## More\n- [Munchor](https://munchor.com/llms.txt): Munchor home, store pages and kitchen guides\n- [Sitemap](${origin}/sitemap.xml)\n`;
}
