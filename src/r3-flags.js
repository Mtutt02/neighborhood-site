/* r3 flags (Neighborhood). Same idea as Munchor src/r3/flags.ts: one module decides what is real and what is "coming soon".
   LAUNCH BUILD (r3/prod-mode, hub #1228, Kennedy 11-23): production defaults. Checkout is the real checkout; there is no preview switch.
   A link can only turn things OFF (?flags=-hideBlankScenes). It can never turn ON the gated rows (nerraRoom, showUnclaimed, retailLane): those change only here. */
"use strict";
(function(){
  /* ONE SWITCH for Shop Row (retail lane: Aesthetic Appeal, real shop, browse only, nothing orderable). Marlowe: change false to true, deploy. */
  const SHOP_ROW=true;
  /* ONE SWITCH for the dish on each Indie Kitchens front (r3-front.js, Kennedy tg 10315). false = the street exactly as before; a link can still turn it off (?flags=-frontPlate). */
  const FRONT_PLATE=true;
  /* ONE SWITCH for the counter shelf (r3-menu.js, K tg 11794, hub #1404): up to two more of the kitchen's own photo dishes stand on the counter, each a button (tap = Add), and Steam & Spirit's espresso cup and bottle open their booking. false = the room exactly as before; a link can still turn it off (?flags=-counterShelf). */
  const COUNTER_SHELF=true;
  /* ONE SWITCH for the embedded sign-in bridge (bridge.js, hub #1228): inside the Munchor app the Munchor account is used, no second sign-in. Marlowe: change true to false, deploy = back to exactly the old behaviour (a link can also pass ?flags=-sso to try it off). */
  const SSO=true;
  /* ONE SWITCH for the baked city points (near-areas.js, tools/geocode-areas.mjs): the "2.3 mi" distance no longer waits on the live Photon lookup. false = near.js exactly as before; a link can still turn it off (?flags=-bakedAreas). */
  const BAKED_AREAS=true;
  /* ONE SWITCH for the walk-in item label (r3-menu.js, K tg 10527/10529, hub #1228): a small glass label floating above the dish (name, price, status, distance), and the bottom card starts collapsed so the room shows. false = the walk-in exactly as before; a link can still turn it off (?flags=-walkinPill). */
  const WALKIN_PILL=true;
  /* ONE SWITCH for the 3D food-truck lane (r3-truck.js; truck lane T2, 11-23). GATED below, so a link can never turn it on for a visitor; ?flags=-truck3d turns it off (the plain Classic-style truck panels return). */
  const TRUCK3D=true;
  /* ONE SWITCH for Drops on the street (drops-hood.js, plan drops-menuboard-1206; needs Munchor migration 0561): the "Dropping soon" row, the drop line on the street card, and the /d/<slug> page. ON since 12-07 (Munchor 0561 live, anon readers re-granted 0564). GATED: a link can never turn it on. */
  const DROPS_HOOD_ROW=true;
  /* ONE SWITCH for the featured visual (drops-hood.js + r3-front.js; needs Munchor migration 0562): the stall's centre plate shows the cook's pick (flyer by default, this week's drop, hot item, best seller) instead of the dish/logo/monogram plate. ON since 12-07 (store_flyers loaded for 4 claimed kitchens; a stall with no flyer returns null and looks as before). GATED. false = the street exactly as before. */
  const FEATURED_VISUAL=true;
  /* PREVIEW ONLY: ?trucksim=1 lets a reviewer see the 4 sample trucks (tagged Sample) with their example routes. false in this build (never on prod). */
  const TRUCK_SIM=false;
  /* ONE SWITCH for the Sample trucks that fill the food trucks on Restaurant Row (K tg 11211): while fewer than 3 real trucks have posted a spot, up to 3 trucks badged "Sample" (generic names, nothing orderable) stand after the real posted ones. false = the trucks exactly as before; a link can still turn it off (?flags=-sampleTrucks). Needs truck3d. */
  const SAMPLE_TRUCKS=true;
  const DEFAULT=['r3','hideBlankScenes',...(TRUCK3D?['truck3d']:[]),...(SAMPLE_TRUCKS?['sampleTrucks']:[]),...(BAKED_AREAS?['bakedAreas']:[]),...(WALKIN_PILL?['walkinPill']:[]),...(SHOP_ROW?['retailLane']:[]),...(SSO?['sso']:[]),...(FRONT_PLATE?['frontPlate']:[]),...(COUNTER_SHELF?['counterShelf']:[]),...(DROPS_HOOD_ROW?['dropsHoodRow']:[]),...(FEATURED_VISUAL?['featuredVisual']:[])];   // nerraRoom and showUnclaimed stay OFF (no public yes / unclaimed fronts stay hidden); verifiedVisits OFF: the Coming soon: Verified visits pill is gone (11-25); the real check lives in the Munchor app, no per-review data here
  const LOCKED=['r3'];
  const GATED=['nerraRoom','showUnclaimed','retailLane','verifiedVisits','reserveTable','sso','truck3d','sampleTrucks','dropsHoodRow','featuredVisual'];   // a link can never switch these on (sso too: only a deploy turns the sign-in bridge back on); reserveTable = the Reserve a table row, hidden until real booking exists (N10, hub #1228)
  const set=new Set(DEFAULT);
  try{
    const q=new URLSearchParams(location.search).get('flags');
    if(q) q.split(',').map(s=>s.trim()).filter(Boolean).forEach(f=>{ if(f[0]==='-'){ if(!LOCKED.includes(f.slice(1))) set.delete(f.slice(1)); } else { const k=f.replace(/^\+/,''); if(!GATED.includes(k)) set.add(k); } });
  }catch(e){}
  /* core.js already appends window.SEED_STALLS to Restaurant Row (and drops any whose name a live store has): unclaimed drafts only when the flag is on */
  /* hideBlankScenes: the street/scene grids skip stalls whose scene is a blank truck panel or a blurry unclaimed carryout still (a filter, nothing is deleted;
     ?flags=-hideBlankScenes brings them back; a direct link to one still opens). nerraRoom: Nerra's rendered front, room and walk-in (private preview until her public yes). */
  /* truck3d: the 3D truck lane shows the REAL trucks (they get the kit render). Sample trucks and the Munchor look stay hidden (no fake truck shown as real); the preview-only ?trucksim=1 (r3-truck.js) shows the samples labelled Sample. */
  const trk=s=>/^truck(_[a-z]+)?$/.test(String(s.stall||''));
  /* which sample trucks stand on the row right now: 3 minus the real trucks that have posted a spot (here now, later today, or a next stop); real = a live truck, never a sample. Computed from the live list on every call, so a truck that posts takes a sample's place. */
  const sampleFill=()=>{ try{
    if(!set.has('sampleTrucks')||!set.has('truck3d')||typeof DB==='undefined'||typeof truckWhere!=='function') return new Set();
    const all=DB.stalls(), posted=all.filter(s=>trk(s)&&!s.sample&&s.live&&truckWhere(s).state!=='none').length;
    return new Set(all.filter(s=>s.sampleTruck).slice(0,Math.max(0,Math.min(3,3-posted))).map(s=>s.id)); }catch(e){ return new Set(); } };
  const showTruck=s=>set.has('truck3d')&&s.stall!=='truck_munchor'&&(!s.sample||!!(window.R3&&window.R3.sim)||(!!s.sampleTruck&&sampleFill().has(s.id)));
  const hidden=s=>set.has('hideBlankScenes')&&!!s&&(!!s.unclaimed||(trk(s)&&!showTruck(s)));
  window.SEED_STALLS=set.has('showUnclaimed')?(window.R3_UNCLAIMED||[]):[];
  window.R3={
    flags:set, on:k=>set.has(k), hidden, sampleFill,
    sim:(()=>{ try{ return TRUCK_SIM&&set.has('truck3d')&&new URLSearchParams(location.search).get('trucksim')==='1'; }catch(e){ return false; } })(),
    MUNCHOR:'https://munchor.com',                    // the Munchor app (Reviews, Film, place pages)
    MUNCHOR_LIVE:'https://munchor.com',               // the Munchor app
    reviews:{}, reviewsAt:0, book:{}
  };
})();
