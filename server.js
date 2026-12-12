/* Tri-Star website server for Wispbyte (optional).
   For a pure static host you do not need this file: use the GitHub
   Actions workflow (.github/workflows/daily-specials.yml) to refresh
   data/specials.json instead. This server is only useful if you run Node.

   1. Serves the website files in this folder.
   2. Refreshes data/specials.json every morning at 06:00 South Africa time (04:00 UTC),
      and once at start-up if the file is missing or more than 20 hours old.
   If FirstShop cannot be reached, the previous deals stay on the site and it tries again in an hour.

   Start command: node server.js      (Node 18 or newer, no packages needed)
   Port: uses the PORT (or SERVER_PORT) value Wispbyte gives the app, otherwise 3000. */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const sync = require('./tools/firstshop-sync/specials-sync.js');

const ROOT = __dirname;
const PORT = parseInt(process.env.PORT || process.env.SERVER_PORT || '3000', 10);
const RUN_HOUR_UTC = 4;             // 06:00 in South Africa
const MAX_AGE_MS = 20 * 3600e3;
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.xml': 'application/xml; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon', '.woff2': 'font/woff2'
};
/* Only website files are served: never the server code, tools or hidden folders. */
const BLOCKED = /^(server\.js|package(-lock)?\.json|tools|\.github|\.git|node_modules)(\/|$)/i;

http.createServer((req, res) => {
  let rel;
  try { rel = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch (e) { res.writeHead(400); return res.end('Bad request'); }
  if (rel.endsWith('/')) rel += 'index.html';
  const file = path.normalize(path.join(ROOT, rel));
  const inner = path.relative(ROOT, file).split(path.sep).join('/');
  if (inner.startsWith('..') || BLOCKED.test(inner) || inner.split('/').some(p => p.startsWith('.') && p !== '.well-known')) {
    res.writeHead(404); return res.end('Not found');
  }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Not found'); }
    const ext = path.extname(file).toLowerCase();
    const cache = inner === 'data/specials.json' ? 'no-cache' : (ext === '.html' ? 'no-cache' : 'public, max-age=3600');
    res.writeHead(200, { 'Content-Type': TYPES[ext] || 'application/octet-stream', 'Content-Length': st.size, 'Cache-Control': cache, 'X-Content-Type-Options': 'nosniff' });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(file).pipe(res);
  });
}).listen(PORT, () => console.log('Tri-Star website running on port ' + PORT));

/* ---------- daily specials refresh ---------- */
let running = false;
async function refresh(label) {
  if (running) return false;
  running = true;
  try { console.log('[specials] refresh (' + label + ')'); await sync.run(process.env.SPECIALS_INPUT || null); return true; }
  catch (e) { console.error('[specials] failed: ' + e.message); return false; }
  finally { running = false; }
}
function msUntilNextRun() {
  const now = new Date(), next = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), RUN_HOUR_UTC, 0, 5));
  if (next <= now) next.setUTCDate(next.getUTCDate() + 1);
  return next - now;
}
function scheduleDaily() {
  const wait = msUntilNextRun();
  console.log('[specials] next refresh in ' + Math.round(wait / 60000) + ' minutes');
  setTimeout(async () => {
    let ok = await refresh('daily');
    for (let i = 1; !ok && i <= 3; i++) { await new Promise(r => setTimeout(r, 3600e3)); ok = await refresh('retry ' + i); }
    scheduleDaily();
  }, wait);
}
fs.stat(sync.OUT, (err, st) => { if (err || Date.now() - st.mtimeMs > MAX_AGE_MS) refresh('start-up'); });
scheduleDaily();
process.on('unhandledRejection', e => console.error('[error] ' + (e && e.message || e)));
