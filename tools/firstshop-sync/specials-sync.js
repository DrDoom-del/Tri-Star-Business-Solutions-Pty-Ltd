#!/usr/bin/env node
/* Tri-Star Best Tech Deals sync.
   Pulls discounted, in-stock products from the main FirstShop collections
   and writes data/specials.json for the static website.

   Run:   node tools/firstshop-sync/specials-sync.js
   Test:  node tools/firstshop-sync/specials-sync.js --input tools/firstshop-sync/sample-products.json

   Needs Node 18+. No packages to install.
   If FirstShop cannot be reached or a category returns too few deals,
   that category is skipped / the previous file is kept when overall too thin. */
'use strict';
const fs = require('fs'), path = require('path');

const BASE = 'https://www.firstshop.co.za';
const OUT = path.join(__dirname, '..', '..', 'data', 'specials.json');
const MAX_PER_CATEGORY = 6;
const MAX_PER_BRAND = 2;
const MIN_SAVING = 200;
const MIN_PCT = 8;
const MIN_PRICE = 99;
const UA = 'TriStarBestDealsBot/1.0 (+https://tri-star-technologies.wispbyte.org; affiliate partner tri-star)';

/* Main shop categories shown as tabs on Best Tech Deals. */
const CATEGORIES = [
  { id: 'laptops', name: 'Laptops', collection: 'laptops', minPrice: 3000, minSaving: 1000, icon: '💻' },
  { id: 'computers-tablets', name: 'Computers & Tablets', collection: 'computers-tablets', minPrice: 1500, minSaving: 400, icon: '🖥️' },
  { id: 'monitors', name: 'Monitors', collection: 'monitors', minPrice: 800, minSaving: 200, icon: '🖥️' },
  { id: 'printers', name: 'Printers & Ink', collection: 'printers-ink-toner', minPrice: 150, minSaving: 80, icon: '🖨️' },
  { id: 'parts', name: 'PC Parts', collection: 'parts-components', minPrice: 200, minSaving: 100, icon: '🧩' },
  { id: 'storage', name: 'Storage', collection: 'drives-storage', minPrice: 150, minSaving: 80, icon: '💾' },
  { id: 'networking', name: 'WiFi & Networking', collection: 'wifi-networking', minPrice: 150, minSaving: 80, icon: '📶' },
  { id: 'cctv', name: 'CCTV & Security', collection: 'cctv-security', minPrice: 200, minSaving: 100, icon: '📷' },
  { id: 'accessories', name: 'Accessories', collection: 'computer-accessories', minPrice: 80, minSaving: 50, icon: '⌨️' },
  { id: 'software', name: 'Software', collection: 'software', minPrice: 50, minSaving: 30, icon: '💿' },
  { id: 'tv-audio', name: 'TV, Audio & Video', collection: 'tv-audio-video', minPrice: 200, minSaving: 100, icon: '📺' },
  { id: 'top-deals', name: 'Top Deals', collection: 'special-deals', minPrice: 99, minSaving: 100, icon: '🔥' }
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

async function fetchCollection(handle, pages) {
  const products = [];
  for (let page = 1; page <= pages; page++) {
    const url = BASE + '/collections/' + handle + '/products.json?limit=250&page=' + page;
    const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' } });
    if (!res.ok) throw new Error('FirstShop answered ' + res.status + ' for ' + url);
    const json = await res.json();
    if (!json.products || !json.products.length) break;
    products.push(...json.products);
    await sleep(1200);
  }
  return products;
}

function specsFromTitle(title) {
  const m = (re) => { const x = title.match(re); return x ? x[1] : ''; };
  const afterDash = (title.split(' - ')[1] || '').replace(/\s+\d+\s?(GB|TB).*$/i, '').trim();
  return {
    cpu: afterDash || '',
    ram: m(/(\d+\s?GB)\s+RAM/i).replace(/\s/g, ''),
    storage: m(/(\d+\s?(?:GB|TB))\s+(?:SSD|HDD|UFS|NVMe)/i).replace(/\s/g, ''),
    screen: m(/(\d+(?:\.\d+)?)-inch/i)
  };
}

function image(src) {
  if (!src) return '';
  try { const u = new URL(src); u.searchParams.set('width', '460'); return u.toString(); } catch (e) { return src; }
}

function toDeal(p, cat) {
  const vs = (p.variants || []).filter(v => v.available !== false);
  let best = null;
  vs.forEach(v => {
    const price = parseFloat(v.price), was = parseFloat(v.compare_at_price);
    if (!(price > 0) || !(was > price)) return;
    if (!best || was - price > best.was - best.price) best = { price: price, was: was };
  });
  if (!best) return null;
  const minPrice = cat.minPrice != null ? cat.minPrice : MIN_PRICE;
  const minSaving = cat.minSaving != null ? cat.minSaving : MIN_SAVING;
  if (best.price < minPrice) return null;
  const saving = Math.round(best.was - best.price), pct = Math.round((1 - best.price / best.was) * 100);
  if (saving < minSaving || pct < MIN_PCT) return null;
  return {
    id: String(p.id),
    title: p.title,
    brand: brandFromTitle(p.title, p.vendor),
    url: BASE + '/products/' + p.handle,
    image: image(p.images && p.images[0] && p.images[0].src),
    price: best.price,
    was: best.was,
    saving: saving,
    pct: pct,
    inStock: true,
    category: cat.id,
    specs: specsFromTitle(p.title),
    score: pct + saving / 500
  };
}

function pick(deals, maxItems) {
  const seen = {}, out = [];
  deals.sort((a, b) => b.score - a.score).forEach(d => {
    const k = (d.brand || '?').toLowerCase();
    if (out.length >= maxItems || (seen[k] || 0) >= MAX_PER_BRAND) return;
    seen[k] = (seen[k] || 0) + 1;
    out.push(d);
  });
  return out.map(d => { delete d.score; return d; });
}

async function run(input) {
  const categories = [];
  let allItems = [];

  if (input) {
    const raw = JSON.parse(fs.readFileSync(input, 'utf8')).products || [];
    const cat = CATEGORIES[0];
    const deals = raw.map(p => toDeal(p, cat)).filter(Boolean);
    const items = pick(deals, MAX_PER_CATEGORY);
    categories.push({ id: cat.id, name: cat.name, collection: cat.collection, icon: cat.icon, items: items });
    allItems = items.slice();
    console.log('[sample] products: ' + raw.length + ' | deals: ' + deals.length + ' | chosen: ' + items.length);
  } else {
    for (const cat of CATEGORIES) {
      try {
        const pages = (cat.id === 'laptops' || cat.id === 'top-deals') ? 4 : 2;
        const raw = await fetchCollection(cat.collection, pages);
        const deals = raw.map(p => toDeal(p, cat)).filter(Boolean);
        const items = pick(deals, MAX_PER_CATEGORY);
        console.log(cat.id + ': products ' + raw.length + ' | deals ' + deals.length + ' | chosen ' + items.length);
        if (items.length >= 2) {
          categories.push({ id: cat.id, name: cat.name, collection: cat.collection, icon: cat.icon, items: items });
          allItems = allItems.concat(items);
        }
      } catch (e) {
        console.error(cat.id + ' failed: ' + e.message);
      }
    }
  }

  if (categories.length < 1 || allItems.length < 3) {
    throw new Error('Too few deals found across categories. Keeping the existing specials file.');
  }

  const topItems = allItems.slice().sort((a, b) => b.saving - a.saving).slice(0, 8);

  const data = {
    generatedAt: new Date().toISOString(),
    source: input ? 'sample file' : BASE,
    topSaving: Math.max.apply(null, allItems.map(i => i.saving)),
    items: topItems,
    categories: categories
  };

  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT + '.tmp', JSON.stringify(data, null, 1));
  fs.renameSync(OUT + '.tmp', OUT);
  console.log('Wrote ' + OUT + ' (' + categories.length + ' categories, ' + allItems.length + ' deals)');
  return data;
}

module.exports = { run, OUT, CATEGORIES };

if (require.main === module) {
  run(arg('--input')).then(data => {
    (data.items || []).slice(0, 5).forEach(i =>
      console.log(' R' + i.saving + ' off (' + i.pct + '%)  [' + i.category + '] ' + i.title.slice(0, 60)));
  }).catch(e => { console.error(e.message); process.exit(1); });
}
