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
  { id: 'clearance', name: 'Clearance', collection: 'clearance-sale', pages: 4 },
  { id: 'windows-laptops', name: 'Windows Laptops', collection: 'windows-laptops', pages: 3 },
  { id: 'ai-co-pilot-laptops', name: 'AI + Copilot Laptops', collection: 'ai-co-pilot-laptops', pages: 3 },
  { id: '2-in-1-laptop', name: '2-in-1 Laptops', collection: '2-in-1-laptop', pages: 3 },
  { id: 'gaming-laptops', name: 'Gaming Laptops', collection: 'gaming-laptops', pages: 3 },
  { id: 'macbook', name: 'MacBook', collection: 'macbook', pages: 3 },
  { id: 'chromebook', name: 'Chromebooks', collection: 'chromebook', pages: 3 },
  { id: 'workstation-laptops', name: 'Workstation Laptops', collection: 'workstation-laptops', pages: 3 },
  { id: 'dell-laptops', name: 'Dell Laptops', collection: 'dell-laptops', pages: 3 },
  { id: 'hp-laptops', name: 'HP Laptops', collection: 'hp-laptops', pages: 3 },
  { id: 'lenovo-laptops', name: 'Lenovo Laptops', collection: 'lenovo-laptops', pages: 3 },
  { id: 'asus-laptops', name: 'Asus Laptops', collection: 'asus-laptops', pages: 3 },
  { id: 'acer-laptops', name: 'Acer Laptops', collection: 'acer-laptops', pages: 3 },
  { id: 'laptop-accessories', name: 'Laptop Accessories', collection: 'laptop-accessories', pages: 3 },
  { id: 'desktops', name: 'Desktops & All-in-Ones', collection: 'desktops', pages: 3 },
  { id: 'tablets', name: 'Tablets', collection: 'tablets', pages: 3 },
  { id: 'tablet-accessories', name: 'Tablet Accessories', collection: 'tablet-accessories', pages: 3 },
  { id: 'curved-monitors', name: 'Curved Monitors', collection: 'curved-monitors', pages: 3 },
  { id: '4k-monitors', name: '4K Monitors', collection: '4k-monitors', pages: 3 },
  { id: 'gaming-monitors', name: 'Gaming Monitors', collection: 'gaming-monitors', pages: 3 },
  { id: '24-inch-monitors', name: '24 Inch Monitors', collection: '24-inch-monitors', pages: 3 },
  { id: '27-inch-monitors', name: '27 Inch Monitors', collection: '27-inch-monitors', pages: 3 },
  { id: 'monitor-accessories', name: 'Monitor Accessories', collection: 'monitor-accessories', pages: 3 },
  { id: 'printers', name: 'All Printers', collection: 'printers', pages: 3 },
  { id: 'ink-toner', name: 'Ink & Toner', collection: 'ink-toner', pages: 3 },
  { id: 'ink-tank-printers', name: 'Ink Tank Printers', collection: 'ink-tank-printers', pages: 3 },
  { id: 'laser-printers', name: 'Laser Printers', collection: 'laser-printers', pages: 3 },
  { id: 'inkjet-printers', name: 'Inkjet Printers', collection: 'inkjet-printers', pages: 3 },
  { id: 'multifunction-printers', name: 'Multifunction Printers', collection: 'multifunction-printers', pages: 3 },
  { id: 'label-printers', name: 'Label Printers', collection: 'label-printers', pages: 3 },
  { id: 'large-format-printers', name: 'Large Format Printers', collection: 'large-format-printers', pages: 3 },
  { id: 'pos-printers', name: 'POS Printers', collection: 'pos-printers', pages: 3 },
  { id: 'printer-accessories', name: 'Printer Accessories', collection: 'printer-accessories', pages: 3 },
  { id: 'memory-ram', name: 'Memory RAM', collection: 'memory-ram', pages: 3 },
  { id: 'graphics-cards', name: 'Graphics Cards', collection: 'graphics-cards', pages: 3 },
  { id: 'hard-drives', name: 'Hard Drives', collection: 'hard-drives', pages: 3 },
  { id: 'motherboards', name: 'Motherboards', collection: 'motherboards', pages: 3 },
  { id: 'cpu-fans-and-cooling', name: 'Fans & Coolers', collection: 'cpu-fans-and-cooling', pages: 3 },
  { id: 'internal-power-supplies', name: 'Power Supplies', collection: 'internal-power-supplies', pages: 3 },
  { id: 'cpu-processors', name: 'CPU Processors', collection: 'cpu-processors', pages: 3 },
  { id: 'computer-cases', name: 'Computer Cases', collection: 'computer-cases', pages: 3 },
  { id: 'laptop-bags-and-cases', name: 'Laptop Bags & Cases', collection: 'laptop-bags-and-cases', pages: 3 },
  { id: 'wireless-keyboard-and-mouse', name: 'Keyboard & Mouse', collection: 'wireless-keyboard-and-mouse', pages: 3 },
  { id: 'computer-accessories-keyboards', name: 'Keyboards', collection: 'computer-accessories-keyboards', pages: 3 },
  { id: 'headphones-and-earbuds', name: 'Headphones & Earbuds', collection: 'headphones-and-earbuds', pages: 3 },
  { id: 'microphones', name: 'Microphones', collection: 'microphones', pages: 3 },
  { id: 'laptop-chargers', name: 'Chargers', collection: 'laptop-chargers', pages: 3 },
  { id: 'computer-webcams', name: 'Webcams', collection: 'computer-webcams', pages: 3 },
  { id: 'usb-hubs', name: 'USB Hubs', collection: 'usb-hubs', pages: 3 },
  { id: 'docking-stations', name: 'Docking Stations', collection: 'docking-stations', pages: 3 },
  { id: 'wifi-routers', name: 'WiFi Routers', collection: 'wifi-routers', pages: 3 },
  { id: 'wifi-range-extender-repeaters', name: 'Range Extenders', collection: 'wifi-range-extender-repeaters', pages: 3 },
  { id: 'network-switches', name: 'Network Switches', collection: 'network-switches', pages: 3 },
  { id: 'wireless-adapters', name: 'Wireless Adapters', collection: 'wireless-adapters', pages: 3 },
  { id: 'wireless-access-points', name: 'Access Points', collection: 'wireless-access-points', pages: 3 },
  { id: 'security-cameras', name: 'Security Cameras', collection: 'security-cameras', pages: 3 },
  { id: 'security-dvr-nvr-kits', name: 'DVR & NVR Kits', collection: 'security-dvr-nvr-kits', pages: 3 },
  { id: 'security-systems', name: 'Security Systems', collection: 'security-systems', pages: 3 },
  { id: 'access-control', name: 'Access Control', collection: 'access-control', pages: 3 },
  { id: 'security-accessories', name: 'Security Accessories', collection: 'security-accessories', pages: 3 },
  { id: 'microsoft-office', name: 'Microsoft Office', collection: 'microsoft-office', pages: 3 },
  { id: 'antivirus-security', name: 'Antivirus & Internet Security', collection: 'antivirus-security', pages: 3 },
  { id: 'software-applications', name: 'Creation & Editing', collection: 'software-applications', pages: 3 },
  { id: 'external-hard-drives', name: 'External Hard Drives', collection: 'external-hard-drives', pages: 3 },
  { id: 'ssd-hard-drive', name: 'SSD Drives', collection: 'ssd-hard-drive', pages: 3 },
  { id: 'usb-flash-drives', name: 'USB Flash Drives', collection: 'usb-flash-drives', pages: 3 },
  { id: 'memory-cards', name: 'Memory Cards', collection: 'memory-cards', pages: 3 },
  { id: 'micro-sd-cards', name: 'Micro SD Cards', collection: 'micro-sd-cards', pages: 3 },
  { id: 'servers', name: 'Servers', collection: 'servers', pages: 3 },
  { id: 'tv-televisions', name: 'Televisions', collection: 'tv-televisions', pages: 3 },
  { id: 'projectors', name: 'Projectors', collection: 'projectors', pages: 3 },
  { id: 'speakers', name: 'Speakers', collection: 'speakers', pages: 3 },
  { id: 'video-conferencing', name: 'Video Conferencing', collection: 'video-conferencing', pages: 3 },
  { id: 'telephones-accessories', name: 'Telephones', collection: 'telephones-accessories', pages: 3 },
  { id: 'scanners', name: 'Scanners', collection: 'scanners', pages: 3 },
  { id: 'office-electronics', name: 'Office Electronics', collection: 'office-electronics', pages: 3 },
  { id: 'ups', name: 'UPS', collection: 'ups', pages: 3 },
  { id: 'power-adapters-inverters', name: 'Inverters', collection: 'power-adapters-inverters', pages: 3 },
  { id: 'surge-protection', name: 'Surge Protection', collection: 'surge-protection', pages: 3 },
  { id: 'computer-accessories-batteries', name: 'Batteries', collection: 'computer-accessories-batteries', pages: 3 },
  { id: 'cables', name: 'Cables & Accessories', collection: 'cables', pages: 3 },
  { id: 'presentation-products', name: 'Presentation Products', collection: 'presentation-products', pages: 3 },
  { id: 'calculators', name: 'Calculators', collection: 'calculators', pages: 3 }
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
    let res;
    for (let attempt = 1; attempt <= 3; attempt++) {
      res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' } });
      if (res.ok || (res.status !== 429 && res.status < 500)) break;
      await sleep(4000 * attempt);   // FirstShop is busy: wait a little and try again
    }
    if (!res.ok) throw new Error('FirstShop answered ' + res.status + ' for ' + url);
    const json = await res.json();
    if (!json.products || !json.products.length) break;
    products.push(...json.products);
    if (json.products.length < 250) break;
    await sleep(900);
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
    if (!input) await sleep(700);
  }
  if (!ok) throw new Error('No category could be updated. Keeping existing files.');
  /* Small file with the time of this check, so the pages can say when prices were last checked. */
  fs.writeFileSync(path.join(DATA_DIR, 'catalog-updated.json'), JSON.stringify({ generatedAt: new Date().toISOString() }));
}

module.exports = { run, CATALOG };
if (require.main === module) run(arg('--input')).catch(e => { console.error(e.message); process.exit(1); });
