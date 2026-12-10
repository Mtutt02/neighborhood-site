/* The Neighborhood: first-run walkthrough (engine). Words and steps live in tour-steps.js.
   Front-end only: it reads the page, draws a spotlight, and remembers "done" in localStorage on this device. It sends nothing anywhere
   and never records what anyone taps. It never blocks the app: the dimmed area is click-through, so every real control keeps working.
   Replay: the "How it works" button in the header, or add ?tour=1 to the address. ?tour=0 turns the auto-start off. */
"use strict";
(function () {
  const T = window.MUNCHOR_TOUR; if (!T || !T.steps || !T.steps.length) return;
  const doc = document, body = doc.body, steps = T.steps, L = T.labels || {};
  const qs = (s, r) => { try { return (r || doc).querySelector(s); } catch (e) { return null; } };
  const mk = (tag, cls, txt) => { const e = doc.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const store = { done() { try { return !!localStorage.getItem(T.key); } catch (e) { return false; } }, set() { try { localStorage.setItem(T.key, '1'); } catch (e) {} } };
  const reduced = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const query = k => { try { return new URLSearchParams(location.search).get(k); } catch (e) { return null; } };

  const group = () => { const r = body.dataset.r3route || 'home'; return /^(home|restaurants|trucks|retail)$/.test(r) ? 'street' : r === 'stall' ? 'stall' : 'other'; };
  const vis = (e, inView) => {
    if (!e || !e.isConnected) return false;
    const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return false;
    const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || cs.display === 'none') return false;
    return inView === false || (r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth);
  };
  const label = e => (e.getAttribute('aria-label') || e.textContent || '').trim();
  /* named finders for controls with no stable class of their own */
  const FINDERS = {
    viewSwitch() {   /* the 3D hall / Regular (was Street / Classic) switch: found by its two labels, only when both are on the page */
      const bs = [...doc.querySelectorAll('button,[role=tab],[role=radio],a')].filter(vis);
      const a = bs.find(b => /^(street|3d( hall)?)$/i.test(label(b))), c = bs.find(b => /^(classic|regular)$/i.test(label(b)));
      if (!a || !c) return null; let p = a.parentElement; while (p && !p.contains(c)) p = p.parentElement;
      return p && p !== body && p !== doc.documentElement ? p : null;
    }
  };
  const resolve = s => { if (s.find) return FINDERS[s.find] ? FINDERS[s.find]() : null; for (const q of s.target || []) { const e = qs(q); if (vis(e, false)) return e; } return null; };   /* on the page and drawn; show() scrolls it into view */
  const routeOk = s => { const g = group(); return s.route === 'any' ? g !== 'other' : s.route === g; };
  const applicable = s => (!s.find || !!resolve(s)) && (!s.requires || vis(qs(s.requires))) && (!s.unless || !vis(qs(s.unless)));

  const S = { on: false, idx: 0, g: '', gT: 0, el: null, shown: '', root: null, ring: null, bub: null, timer: 0, raf: 0, prevFocus: null, base: new WeakMap(), seen: new Set() };

  function build() {
    const root = mk('div', 'mt-root'); root.hidden = true; root.setAttribute('data-tour-root', '');
    const ring = mk('div', 'mt-ring'); ring.setAttribute('aria-hidden', 'true');
    const b = mk('div', 'mt-bubble'); b.setAttribute('role', 'dialog'); b.setAttribute('aria-modal', 'false'); b.tabIndex = -1;
    b.id = 'mt-bubble'; b.setAttribute('aria-labelledby', 'mt-eb'); b.setAttribute('aria-describedby', 'mt-tx');
    const top = mk('div', 'mt-top'), mark = mk('span', 'mt-mark'), eb = mk('div', 'mt-eb'), dots = mk('ol', 'mt-dots');
    mark.setAttribute('aria-hidden', 'true'); eb.id = 'mt-eb'; dots.setAttribute('aria-hidden', 'true');
    try { if (typeof ic === 'function') mark.innerHTML = ic('spoon', 'sm'); } catch (e) {}
    top.append(mark, eb, dots);
    const tx = mk('p', 'mt-tx'); tx.id = 'mt-tx';
    const demo = mk('div', 'mt-swipe'); demo.setAttribute('aria-hidden', 'true'); demo.hidden = true; demo.append(mk('span', '', String.fromCharCode(8249)), mk('i'), mk('span', '', String.fromCharCode(8250)));
    const ft = mk('div', 'mt-ft'), skip = mk('button', 'mt-skip', L.skip || 'Skip'), next = mk('button', 'mt-next', L.next || 'Next');
    skip.type = next.type = 'button'; skip.setAttribute('aria-label', (L.skip || 'Skip') + ', ' + (L.close || 'close the tour'));
    skip.onclick = () => finish('skip'); next.onclick = onNext;
    ft.append(skip, next); b.append(top, tx, demo, ft); root.append(ring, b); body.appendChild(root);
    Object.assign(S, { root, ring, bub: b, eb, dots, tx, demo, skip, next });
  }

  /* the dots: one per main step; conditional / extra steps share a dot (dotAs) */
  function dotSteps() {
    return steps.filter((s, i) => !s.dotAs && (!(s.requires || s.find) || S.seen.has(s.id) || (i > S.idx && (!routeOk(s) || applicable(s)))));
  }
  function render(step) {
    const ds = dotSteps(), me = step.dotAs || step.id; let n = ds.findIndex(s => s.id === me); if (n < 0) n = Math.min(S.idx, ds.length - 1);
    S.eb.textContent = (L.step || 'Step') + ' ' + (n + 1) + ' ' + (L.of || 'of') + ' ' + ds.length;
    S.dots.textContent = ''; ds.forEach((s, i) => S.dots.appendChild(mk('li', i === n ? 'on' : i < n ? 'was' : '')));
    S.tx.textContent = step.text;
    S.demo.hidden = step.demo !== 'swipe';
    S.next.textContent = step.next || (step.last ? (L.done || 'Done') : (L.next || 'Next'));
    S.bub.setAttribute('data-step', step.id);
  }

  function place(el, step) {
    const vw = innerWidth, vh = innerHeight, m = 12, gap = 14, pad = 6, ring = S.ring, b = S.bub;
    const bw = Math.min(340, vw - 2 * m); b.style.width = bw + 'px';
    const r0 = el.getBoundingClientRect(), band = !!(step && step.band);   /* band: point at the middle stripe of a big area (the street) instead of the whole thing */
    const r = band ? { left: r0.left + 8, right: r0.right - 8, top: r0.top + r0.height * 0.26, bottom: r0.top + r0.height * 0.64, width: r0.width - 16, height: r0.height * 0.38 } : r0;
    const bh = b.offsetHeight, big = !band && (r.height > vh * 0.5 || r.width * r.height > vw * vh * 0.4);
    let top, side = 'none', ax = 0, left;
    if (big) {
      ring.hidden = true; top = (vh - bh) / 2; left = (vw - bw) / 2;
    } else {
      ring.hidden = false;
      const rl = Math.max(4, r.left - pad), rt = Math.max(4, r.top - pad), rr = Math.min(vw - 4, r.right + pad), rb = Math.min(vh - 4, r.bottom + pad);
      const rad = band ? 16 : parseFloat(getComputedStyle(el).borderRadius) || 12, w = rr - rl, h = rb - rt;
      Object.assign(ring.style, { left: rl + 'px', top: rt + 'px', width: w + 'px', height: h + 'px', borderRadius: Math.min(rad + pad, w / 2, h / 2) + 'px' });
      const below = vh - rb - gap - m, above = rt - gap - m;
      side = bh <= below ? 'below' : bh <= above ? 'above' : below >= above ? 'below' : 'above';
      top = side === 'below' ? rb + gap : rt - gap - bh;
      const cx = r.left + r.width / 2; left = clamp(cx - bw / 2, m, vw - bw - m); ax = clamp(cx - left, 24, bw - 24);
    }
    top = clamp(top, m, Math.max(m, vh - bh - m));
    b.style.left = left + 'px'; b.style.top = top + 'px'; b.dataset.side = side; b.style.setProperty('--ax', ax + 'px');
  }

  function hide() { if (S.root && !S.root.hidden) { S.root.hidden = true; body.classList.remove('mt-on'); } }
  function show(step, el) {
    const first = S.root.hidden; S.seen.add(step.id); S.root.hidden = false; body.classList.add('mt-on'); S.el = el;
    if (S.shown !== step.id) {
      render(step); S.base = new WeakMap();
      const r = el.getBoundingClientRect();
      if (r.top < 4 || r.bottom > innerHeight - 8) { try { el.scrollIntoView({ block: 'nearest', behavior: 'auto' }); } catch (e) {} }
    }
    place(el, step);
    if (S.shown !== step.id || first) { S.shown = step.id; S.bub.classList.remove('in'); void S.bub.offsetWidth; S.bub.classList.add('in'); try { S.bub.focus({ preventScroll: true }); } catch (e) {} }
  }

  /* one pass: decide which step belongs on this screen right now, and where it points */
  function sync() {
    if (!S.on) return;
    if (S.g !== group()) { S.g = group(); S.gT = Date.now(); }
    for (let guard = 0; guard < steps.length + 2; guard++) {
      const s = steps[S.idx]; if (!s) return finish('done');
      if (group() === 'other') return finish('left');          /* the person went somewhere the tour does not cover (e.g. their bag): it is done, out of the way */
      if (!routeOk(s)) {
        /* wrong screen for this step: jump to the next step that belongs here; a step for "any" screen only after the page has had time to draw (we may be mid-navigation) */
        const j = steps.findIndex((x, i) => i > S.idx && x.route === group() && applicable(x));
        if (j > -1) { S.idx = j; continue; }
        const k = Date.now() - S.gT > 2500 ? steps.findIndex((x, i) => i > S.idx && routeOk(x) && applicable(x)) : -1;
        if (k > -1) { S.idx = k; continue; } return hide();
      }
      if (!applicable(s)) { if (Date.now() - S.gT < 2500) return hide(); S.idx++; continue; }   /* a screen that just opened may still be drawing: give its optional steps a moment before skipping them */
      if (qs('#scrim.show') && !s.sheet) return hide();      /* a sheet (location, menu) is open: step aside until it closes */
      const el = resolve(s);
      if (!el) { const nx = steps[S.idx + 1]; if (nx && nx.sheet && resolve(nx)) { S.idx++; continue; } return hide(); }
      return show(s, el);
    }
  }
  const later = () => { if (S.raf) return; S.raf = requestAnimationFrame(() => { S.raf = 0; sync(); }); };
  const advance = () => {
    const was = steps[S.idx]; S.idx++; S.shown = '';
    const nx = steps[S.idx]; if (was && nx && was.route !== nx.route) S.gT = Date.now();   /* the next screen may still be opening: give it a moment */
    sync();
  };
  function onNext() {
    const s = steps[S.idx]; if (!s) return finish('done');
    if (s.click && S.el && vis(S.el)) { S.el.click(); return; }   /* "Show me": do the real tap for the person (the capture listener moves on) */
    if (s.last) return finish('done');
    advance();
  }
  function onClick(e) {
    if (!S.on || S.root.hidden || S.bub.contains(e.target)) return;
    const s = steps[S.idx]; if (!s || !s.tap || !S.el) return;
    const hit = typeof s.tap === 'string' ? e.target.closest && e.target.closest(s.tap) : S.el.contains(e.target);
    if (hit) setTimeout(() => { if (S.on && steps[S.idx] === s) { s.last ? finish('done') : advance(); } }, 0);
  }
  function onScroll(e) {
    if (!S.on || S.root.hidden) return; const s = steps[S.idx], t = e.target;
    if (!s || !s.swipe || !t || t.nodeType !== 1 || !t.closest || !t.closest(s.swipe) || S.bub.contains(t)) return;
    const base = S.base.get(t); if (base == null) { S.base.set(t, t.scrollLeft); return; }
    if (Math.abs(t.scrollLeft - base) > 60) advance();
  }
  function onKey(e) { if (S.on && !S.root.hidden && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish('esc'); } }

  function start(manual) {
    if (S.on) teardown();
    if (manual && group() === 'other') location.hash = '#/';
    Object.assign(S, { on: true, idx: 0, seen: new Set(), shown: '', g: group(), gT: 0, prevFocus: doc.activeElement });
    build();
    doc.addEventListener('click', onClick, true); doc.addEventListener('scroll', onScroll, true); doc.addEventListener('keydown', onKey, true);
    addEventListener('resize', later); addEventListener('hashchange', later); addEventListener('orientationchange', later);
    S.timer = setInterval(sync, 300); sync();
  }
  function teardown() {
    S.on = false; clearInterval(S.timer); if (S.raf) cancelAnimationFrame(S.raf); S.raf = 0;
    doc.removeEventListener('click', onClick, true); doc.removeEventListener('scroll', onScroll, true); doc.removeEventListener('keydown', onKey, true);
    removeEventListener('resize', later); removeEventListener('hashchange', later); removeEventListener('orientationchange', later);
    if (S.root) S.root.remove(); S.root = null; body.classList.remove('mt-on');
  }
  function finish(why) {
    store.set(); const back = S.prevFocus, hadFocus = S.root && S.root.contains(doc.activeElement); teardown();
    if (hadFocus) { const t = back && back.isConnected && back !== body ? back : qs('.mt-how'); try { t && t.focus({ preventScroll: true }); } catch (e) {} }
  }

  /* the visible "How it works" entry, in the header row of the street and the rows; the app re-draws that row, so it is put back whenever it is missing */
  function fit(l1, b) {
    b.classList.remove('mt-sm'); const kids = [...l1.children].filter(c => !c.classList.contains('grow'));
    const used = kids.reduce((a, c) => a + c.getBoundingClientRect().width, 0) + 6 * kids.length;
    if (used > l1.clientWidth) b.classList.add('mt-sm');
  }
  function pill() {
    const l1 = qs('.r3-l1'); if (!l1) return; let b = qs('.mt-how', l1);
    if (!b) {
      b = mk('button', 'mt-how'); b.type = 'button'; b.setAttribute('data-tour', 'how'); b.setAttribute('aria-label', T.how);
      b.append(mk('span', 'mt-q', '?'), mk('span', 'mt-hx', T.how)); b.querySelector('.mt-q').setAttribute('aria-hidden', 'true');
      b.onclick = () => start(true);
      const g = qs('.grow', l1); l1.insertBefore(b, g ? g.nextSibling : l1.children[1] || null);
    }
    fit(l1, b);
  }
  let pillT = 0; const pillLater = () => { clearTimeout(pillT); pillT = setTimeout(pill, 60); };
  const main = doc.getElementById('main'); if (main) new MutationObserver(pillLater).observe(main, { childList: true });
  addEventListener('resize', pillLater); setInterval(pill, 1500); pill();

  /* first visit: start by itself once the app has drawn a street or a stall; never again once finished or skipped */
  let tries = 0, auto = setInterval(() => {
    if (S.on || query('tour') === '0' || (store.done() && query('tour') !== '1') || ++tries > 80) { clearInterval(auto); return; }
    const spl = doc.getElementById('splash'); if (spl && vis(spl) && getComputedStyle(spl).opacity !== '0') return;
    if (group() === 'other' || !vis(qs('.r3-street, .r3-in'))) return;
    clearInterval(auto); start(false);
  }, 400);

  window.MunchorTour = { start: () => start(true), stop: () => finish('api'), active: () => S.on, step: () => (steps[S.idx] || {}).id || null };
})();
