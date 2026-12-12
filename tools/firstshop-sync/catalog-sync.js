#!/usr/bin/env node
/* Tri-Star category catalogue sync.
   Saves the in-stock products of each category below to data/catalog-<id>.json,
   which the category pages on the website (e.g. laptops.html) read. A category file is
   only rewritten when its products changed; data/catalog-updated.json holds the last check time.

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

const CATALOG = [
  { id: 'laptops', name: 'Laptops', collection: 'laptops', pages: 6 },
  { id: 'computers-tablets', name: 'Computers & Tablets', collection: 'computers-tablets', pages: 4 },
  { id: 'monitors', name: 'Monitors', collection: 'monitors', pages: 4 },
  { id: 'printers-ink-toner', name: 'Printers, Ink & Toner', collection: 'printers-ink-toner', pages: 4 },
  { id: 'pc-parts', name: 'PC Parts & Components', collection: 'parts-components', pages: 4 },
  { id: 'computer-accessories', name: 'Computer Accessories', collection: 'computer-accessories', pages: 4 },
  { id: 'wifi-networking', name: 'WiFi & Networking', collection: 'wifi-networking', pages: 4 },
  { id: 'cctv-security', name: 'CCTV & Security', collection: 'cctv-security', pages: 4 },
  { id: 'software', name: 'Software', collection: 'software', pages: 4 },
  { id: 'drives-storage', name: 'Drives, Storage & Servers', collection: 'drives-storage', pages: 4 },
  { id: 'tv-audio-video', name: 'TV, Audio & Video', collection: 'tv-audio-video', pages: 4 },
  { id: 'office-supplies', name: 'Office Supplies & Power', collection: 'office-supplies', pages: 4 },
  { id: 'clearance', name: 'Clearance', collection: 'clearance-sale', pages: 4 }
];

/* FirstShop lists every product under the vendor "FirstShop", so the real brand
   is read from the start of the product title instead. */
var BRAND_LIST = ['HP', 'Dell', 'Lenovo', 'ASUS', 'Acer', 'Apple', 'MSI', 'Microsoft', 'Samsung', 'Huawei', 'Gigabyte',
  'Razer', 'LG', 'Toshiba', 'Alienware', 'Honor', 'Xiaomi', 'Dynabook', 'Fujitsu', 'Panasonic', 'Google', 'Hisense', 'Epson',
  'Canon', 'Brother', 'Kingston', 'Seagate', 'Western Digital', 'SanDisk', 'TP-Link', 'D-Link', 'Hikvision', 'Dahua',
  'Logitech', 'Intel', 'AMD', 'Ubiquiti', 'Netgear', 'Sony', 'Philips', 'Corsair', 'Lexar', 'Crucial', 'Tenda', 'Mercusys',
  'Ezviz', 'Reolink', 'Benq', 'AOC', 'ViewSonic', 'Xerox', 'Kaspersky', 'ESET', 'Norton', 'McAfee', 'Adobe'];
function brandFromTitle(title, vendor) {
  var v = String(vendor || '').trim();
  if (v && !/^firstshop$/i.test(v)) return v;
  var t = String(title || '').trim(), low = t.toLowerCase();
  if (/^hewlett/.test(low)) return 'HP';
  if (/^(macbook|imac|ipad|iphone)\b/.test(low)) return 'Apple';
  if (/^(thinkpad|ideapad|thinkbook|legion|yoga|loq)\b/.test(low)) return 'Lenovo';
  if (/^(zenbook|vivobook|expertbook|rog|tuf)\b/.test(low)) return 'ASUS';
  if (/^(inspiron|latitude|vostro|xps|dell)\b/.test(low)) return 'Dell';
  if (/^(probook|elitebook|pavilion|omen|victus|envy|zbook)\b/.test(low)) return 'HP';
  if (/^(aspire|swift|nitro|predator|travelmate)\b/.test(low)) return 'Acer';
  for (var i = 0; i < BRAND_LIST.length; i++) {
    var b = BRAND_LIST[i].toLowerCase();
    if (low === b || low.indexOf(b + ' ') === 0 || low.indexOf(b + '-') === 0) return BRAND_LIST[i];
  }
  var w = (t.split(/\s+/)[0] || '').replace(/[^A-Za-z0-9\-]/g, '');
  if (!w) return 'Other';
  return w === w.toUpperCase() ? w : w.charAt(0).toUpperCase() + w.slice(1);
}

const arg = n => { const i = process.argv.indexOf(n); return i > -1 ? process.argv[i + 1] : null; };
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function fetchCollection(handle, maxPages) {
  const products = [];
  for (let page = 1; page <= (maxPages || MAX_PAGES); page++) {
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
    brand: brandFromTitle(p.title, p.vendor),
    handle: p.handle,
    image: (p.images && p.images[0] && p.images[0].src) || '',
    price: best.price,
    was: best.was
  };
}

async function runCategory(cat, input) {
  const raw = input
    ? (JSON.parse(fs.readFileSync(input, 'utf8')).products || [])
    : await fetchCollection(cat.collection, cat.pages);
  const seen = {}, items = [];
  raw.forEach(p => { const it = toItem(p); if (it && !seen[it.id]) { seen[it.id] = 1; items.push(it); } });
  console.log(cat.id + ': products ' + raw.length + ' | in stock ' + items.length);
  if (items.length < MIN_PRODUCTS) throw new Error(cat.id + ': too few products (' + items.length + '). Keeping the existing file.');
  const out = path.join(DATA_DIR, 'catalog-' + cat.id + '.json');
  let previous = null;
  try { previous = JSON.parse(fs.readFileSync(out, 'utf8')); } catch (e) { /* no earlier file */ }
  if (previous && JSON.stringify(previous.products) === JSON.stringify(items)) {
    console.log(cat.id + ': no changes, file left as it is');
    return;
  }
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
  const list = input ? CATALOG.slice(0, 1) : CATALOG;   // sample file is for the first category only
  for (const cat of list) {
    try { await runCategory(cat, input); ok++; } catch (e) { console.error(cat.id + ' failed: ' + e.message); }
    if (!input) await sleep(1200);
  }
  if (!ok) throw new Error('No category could be updated. Keeping existing files.');
  /* Small file with the time of this check, so the pages can say when prices were last checked. */
  fs.writeFileSync(path.join(DATA_DIR, 'catalog-updated.json'), JSON.stringify({ generatedAt: new Date().toISOString() }));
}

module.exports = { run, CATALOG };
if (require.main === module) run(arg('--input')).catch(e => { console.error(e.message); process.exit(1); });
