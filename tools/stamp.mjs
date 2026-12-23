#!/usr/bin/env node
/* Content-hash cache busting (hub #1228, Kennedy's phone showed an old build for 20 minutes).
   Every local script/style referenced from src/index.html gets ?v=h<sha1 of its bytes>, the gems bundle reference inside r3.js too,
   src/sw.js gets the same URLs in PRECACHE and a VERSION derived from all of them. A changed file therefore ALWAYS has a new URL,
   so no cache (service worker, browser, CDN) can answer it with an older copy; nothing to remember by hand.
   Usage: node tools/stamp.mjs [--check] [srcDir]     --check exits 1 if anything is out of date (run in CI / before deploy). */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2), CHECK = args.includes('--check');
const SRC = path.resolve(args.find(a => !a.startsWith('--')) || path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src'));
const sha = b => 'h' + crypto.createHash('sha1').update(b).digest('hex').slice(0, 8);
const virt = {};   /* --check: what a file WOULD contain after stamping, so dependent hashes are right without writing */
const rd = f => virt[f] || fs.readFileSync(path.join(SRC, f));
const wr = (f, s) => fs.writeFileSync(path.join(SRC, f), s);
const changed = [];
const put = (f, old, nu) => { if (old !== nu) { changed.push(f); if (!CHECK) wr(f, nu); } };
const hashes = {};

/* 1. the gems bundle first: r3.js points at it, so r3.js's own hash depends on it */
hashes['/vendor/r3-gems.js'] = sha(rd('vendor/r3-gems.js'));
{ const old = rd('r3.js').toString('utf8'), nu = old.replace(/(\/vendor\/r3-gems\.js\?v=)[\w-]+/g, '$1' + hashes['/vendor/r3-gems.js']); put('r3.js', old, nu); if (CHECK) virt['r3.js'] = Buffer.from(nu); }

/* 2. every versioned local file in index.html */
const html = rd('index.html').toString('utf8');
const refs = [...html.matchAll(/(?:href|src)="(\/[^"?]+)\?v=[\w-]+"/g)].map(m => m[1]);
for (const p of refs) hashes[p] = sha(rd(p.slice(1)));
{ const nu = html.replace(/((?:href|src)="(\/[^"?]+)\?v=)[\w-]+"/g, (m, a, p) => a + hashes[p] + '"'); put('index.html', html, nu); }

/* 3. service worker: same URLs in PRECACHE, VERSION from the whole set */
{
  const old = rd('sw.js').toString('utf8'), ver = 'foodhall-' + sha(Buffer.from(Object.keys(hashes).sort().map(k => k + hashes[k]).join('|')));
  let nu = old.replace(/(["'])(\/[^"'?]+)\?v=[\w-]+\1/g, (m, q, p) => hashes[p] ? q + p + '?v=' + hashes[p] + q : m).replace(/const VERSION = "(?!foodhall-v\d)[^"]*";/, 'const VERSION = "' + ver + '";'); /* a hand-named release (foodhall-v28-r3) keeps its name; asset URLs are still content-hashed */
  put('sw.js', old, nu);
}
if (CHECK) { if (changed.length) { console.log('stamp: OUT OF DATE: ' + [...new Set(changed)].join(', ') + ' (run: node tools/stamp.mjs)'); process.exit(1); } console.log('stamp: ok (' + Object.keys(hashes).length + ' files)'); }
else console.log('stamp: ' + (changed.length ? 'updated ' + [...new Set(changed)].join(', ') : 'nothing to change') + ' (' + Object.keys(hashes).length + ' files)');
