#!/usr/bin/env node
/* Tri-Star category catalogue sync.
   Saves the in-stock products of each category below to data/catalog-<id>.json,
   which the category pages on the website (e.g. laptops.html) read.

   Run:   node tools/firstshop-sync/catalog-sync.js
   Test:  node tools/firstshop-sync/catalog-sync.js --input tools/firstshop-sync/sample-products.json

   Needs Node 18+. No packages to install.
   If FirstShop cannot be reached, or a category returns too few products,
   that category's previous file is kept. */
'use strict';
const fs = require('fs'), path = require('path');

const BASE = 'https://www.firstshop.co.za';
const DATA_DIR = path.join(__dirname, '..', '..', 'data');
const UA = 'TriStarCatalogBot/1.0 (+https://tri-star-technologies.wispbyte.org; affiliate partner tri-star)';
const MAX_PAGES = 6;      // 250 products per page
const MIN_PRODUCTS = 5;   // fewer than this = something is wrong, keep the old file

/* Add more categories here later (same shape). */
const CATALOG = [
  { id: 'laptops', name: 'Laptops', collection: 'laptops' }
];

const arg = n => { const i = process.argv.indexOf(n); return i > -1 ? process.argv[i + 1] : null; };
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function fetchCollection(handle) {
  const products = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const url = BASE + '/collections/' + handle + '/products.json?limit=250&page=' + page;
    const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' } });
    if (!res.ok) throw new Error('FirstShop answered ' + res.status + ' for ' + url);
    const json = await res.json();
    if (!json.products || !json.products.length) break;
    products.push(...json.products);
    if (json.products.length < 250) break;
    await sleep(1200);
  }
  return products;
}

/* Keep only products that are in stock; use the cheapest in-stock variant. */
function toItem(p) {
  let best = null;
  (p.variants || []).forEach(v => {
    if (v.available === false) return;
    const price = parseFloat(v.price), was = parseFloat(v.compare_at_price);
    if (!(price > 0)) return;
    if (!best || price < best.price) best = { price: price, was: was > price ? was : 0 };
  });
  if (!best) return null;
  return {
    id: String(p.id),
    title: p.title,
    brand: p.vendor || '',
    handle: p.handle,
    image: (p.images && p.images[0] && p.images[0].src) || '',
    price: best.price,
    was: best.was
  };
}

async function runCategory(cat, input) {
  const raw = input
    ? (JSON.parse(fs.readFileSync(input, 'utf8')).products || [])
    : await fetchCollection(cat.collection);
  const seen = {}, items = [];
  raw.forEach(p => { const it = toItem(p); if (it && !seen[it.id]) { seen[it.id] = 1; items.push(it); } });
  console.log(cat.id + ': products ' + raw.length + ' | in stock ' + items.length);
  if (items.length < MIN_PRODUCTS) throw new Error(cat.id + ': too few products (' + items.length + '). Keeping the existing file.');
  const out = path.join(DATA_DIR, 'catalog-' + cat.id + '.json');
  const data = {
    generatedAt: new Date().toISOString(),
    source: input ? 'sample file' : BASE,
    category: { id: cat.id, name: cat.name, collection: cat.collection },
    count: items.length,
    products: items
  };
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(out + '.tmp', JSON.stringify(data));
  fs.renameSync(out + '.tmp', out);
  console.log('Wrote ' + out);
}

async function run(input) {
  let ok = 0;
  for (const cat of CATALOG) {
    try { await runCategory(cat, input); ok++; } catch (e) { console.error(cat.id + ' failed: ' + e.message); }
    if (!input) await sleep(1200);
  }
  if (!ok) throw new Error('No category could be updated. Keeping existing files.');
}

module.exports = { run, CATALOG };
if (require.main === module) run(arg('--input')).catch(e => { console.error(e.message); process.exit(1); });
