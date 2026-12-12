/* Tri-Star category page (e.g. laptops.html).
   Reads data/catalog-<category>.json (refreshed every 4 hours by the GitHub job,
   tools/firstshop-sync/catalog-sync.js), shows filters and product cards.
   Every product link goes to FirstShop with the Tri-Star referral code.
   If the data cannot be loaded, a friendly message links to FirstShop. */
(function () {
  var root = document.getElementById('cat-root');
  if (!root || !window.fetch) return;
  var CAT = root.getAttribute('data-category');
  var FS_COLLECTION = root.getAttribute('data-collection') || CAT;
  var REF = window.FIRSTSHOP_REF || 'tri-star';
  var DATA_URL = 'https://raw.githubusercontent.com/DrDoom-del/Tri-Star-Business-Solutions-Pty-Ltd/main/data/catalog-' + CAT + '.json';
  var LOCAL_URL = 'data/catalog-' + CAT + '.json';
  var STEP = 24, shown = STEP, all = [], view = [];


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

  var $ = function (id) { return document.getElementById(id); };
  var el = { q: $('cat-q'), brand: $('cat-brand'), ram: $('cat-ram'), storage: $('cat-storage'),
    min: $('cat-min'), max: $('cat-max'), sale: $('cat-sale'), sort: $('cat-sort'),
    reset: $('cat-reset'), grid: $('cat-grid'), count: $('cat-count'), more: $('cat-more'), meta: $('cat-meta') };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function rand(n) { return 'R\u00a0' + Math.round(Number(n)).toLocaleString('en-ZA'); }
  function link(handle) {
    return 'https://www.firstshop.co.za/products/' + encodeURIComponent(handle) + '?ref=' + encodeURIComponent(REF);
  }
  function img(src) {
    if (!src) return '';
    try { var u = new URL(src); u.searchParams.set('width', '460'); return u.toString(); } catch (e) { return src; }
  }
  function specs(title) {
    var m = function (re) { var x = title.match(re); return x ? x[1].replace(/\s/g, '').toUpperCase() : ''; };
    var dash = (title.split(' - ')[1] || '').replace(/\s+\d+\s?(GB|TB).*$/i, '').trim();
    return {
      cpu: dash,
      ram: m(/(\d+\s?GB)\s+RAM/i),
      storage: m(/(\d+\s?(?:GB|TB))\s+(?:SSD|HDD|UFS|NVMe)/i),
      screen: (title.match(/(\d+(?:\.\d+)?)-inch/i) || [])[1] || ''
    };
  }
  function toGB(s) { var n = parseFloat(s); return /TB/i.test(s) ? n * 1000 : n; }

  function card(p) {
    var s = p.sp, chips = [];
    if (s.cpu) chips.push(s.cpu);
    if (s.ram) chips.push(s.ram + ' RAM');
    if (s.storage) chips.push(s.storage);
    if (s.screen) chips.push(s.screen + '"');
    var pct = p.was ? Math.round((1 - p.price / p.was) * 100) : 0;
    return '<a class="sp-card" href="' + esc(link(p.handle)) + '" target="_blank" rel="sponsored noopener">' +
      (pct >= 3 ? '<span class="fsp-badge">' + pct + '% off</span>' : '') +
      '<span class="fsp-img sp-ph">' + (p.image ? '<img src="' + esc(img(p.image)) + '" alt="" loading="lazy" onerror="this.remove()">' : '') +
      '<i aria-hidden="true">\uD83D\uDCBB</i></span>' +
      '<span class="fsp-title">' + esc(p.title) + '</span>' +
      (chips.length ? '<ul class="sp-specs">' + chips.map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('') + '</ul>' : '') +
      '<span class="sp-price"><b>' + rand(p.price) + '</b>' + (p.was ? '<s>' + rand(p.was) + '</s>' : '') + '</span>' +
      (p.was ? '<span class="sp-save">You save ' + rand(p.was - p.price) + '</span>' : '') +
      '<span class="fsp-buy">View on FirstShop \u2197</span></a>';
  }

  function fillSelect(sel, values, label, sorter) {
    var uniq = [];
    values.forEach(function (v) { if (v && uniq.indexOf(v) < 0) uniq.push(v); });
    uniq.sort(sorter || function (a, b) { return a.localeCompare(b); });
    sel.innerHTML = '<option value="">' + label + '</option>' +
      uniq.map(function (v) { return '<option value="' + esc(v) + '">' + esc(v) + '</option>'; }).join('');
  }

  function apply() {
    var q = (el.q.value || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
    var brand = el.brand.value, ram = el.ram.value, st = el.storage.value;
    var min = parseFloat(el.min.value), max = parseFloat(el.max.value), sale = el.sale.checked;
    view = all.filter(function (p) {
      if (brand && p.brand !== brand) return false;
      if (ram && p.sp.ram !== ram) return false;
      if (st && p.sp.storage !== st) return false;
      if (min > 0 && p.price < min) return false;
      if (max > 0 && p.price > max) return false;
      if (sale && !p.was) return false;
      if (q.length) {
        var t = (p.title + ' ' + p.brand).toLowerCase();
        for (var i = 0; i < q.length; i++) if (t.indexOf(q[i]) < 0) return false;
      }
      return true;
    });
    var s = el.sort.value;
    view.sort(function (a, b) {
      if (s === 'low') return a.price - b.price;
      if (s === 'high') return b.price - a.price;
      if (s === 'save') return (b.was ? b.was - b.price : 0) - (a.was ? a.was - a.price : 0);
      if (s === 'az') return a.title.localeCompare(b.title);
      return a.i - b.i;
    });
    shown = STEP;
    render();
  }

  function render() {
    if (!view.length) {
      el.grid.innerHTML = '<p class="sp-empty">No laptops match those filters. Try clearing a filter, or <a href="https://www.firstshop.co.za/collections/' +
        esc(FS_COLLECTION) + '?ref=' + esc(REF) + '" target="_blank" rel="sponsored noopener">browse all on FirstShop</a>.</p>';
    } else {
      el.grid.innerHTML = view.slice(0, shown).map(card).join('');
    }
    el.count.textContent = view.length + (view.length === 1 ? ' product' : ' products') + ' (of ' + all.length + ')';
    el.more.hidden = view.length <= shown;
  }

  function init(d) {
    var list = (d && d.products) || [];
    if (!list.length) throw 0;
    all = list.map(function (p, i) { p.i = i; p.brand = brandFromTitle(p.title, p.brand); p.sp = specs(p.title || ''); return p; });
    fillSelect(el.brand, all.map(function (p) { return p.brand; }), 'All brands');
    fillSelect(el.ram, all.map(function (p) { return p.sp.ram; }), 'Any memory', function (a, b) { return toGB(a) - toGB(b); });
    fillSelect(el.storage, all.map(function (p) { return p.sp.storage; }), 'Any storage', function (a, b) { return toGB(a) - toGB(b); });
    var when = new Date(d.generatedAt), stamp = '';
    if (!isNaN(when)) {
      stamp = when.toLocaleString('en-ZA', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Johannesburg' });
      if (Date.now() - when.getTime() > 36 * 3600e3) stamp += ' (this list may be out of date)';
    }
    el.meta.textContent = 'Prices and stock as listed on FirstShop' + (stamp ? ' on ' + stamp : '') +
      '. Lists refresh every few hours. FirstShop sets the final price and stock at checkout.';
    root.classList.add('is-ready');
    apply();
  }

  function load() {
    return fetch(DATA_URL, { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw 0;
      return r.json();
    }).catch(function () {
      return fetch(LOCAL_URL, { cache: 'no-cache' }).then(function (r) {
        if (!r.ok) throw 0;
        return r.json();
      });
    });
  }

  ['input', 'change'].forEach(function (ev) {
    [el.q, el.brand, el.ram, el.storage, el.min, el.max, el.sale, el.sort].forEach(function (c) { c.addEventListener(ev, apply); });
  });
  el.reset.addEventListener('click', function () {
    el.q.value = ''; el.brand.value = ''; el.ram.value = ''; el.storage.value = '';
    el.min.value = ''; el.max.value = ''; el.sale.checked = false; el.sort.value = 'featured';
    apply();
  });
  el.more.addEventListener('click', function () { shown += STEP; render(); });

  load().then(init).catch(function () {
    el.grid.innerHTML = '<p class="sp-empty">This list is being refreshed. You can browse every laptop right now on ' +
      '<a href="https://www.firstshop.co.za/collections/' + esc(FS_COLLECTION) + '?ref=' + esc(REF) + '" target="_blank" rel="sponsored noopener">FirstShop</a>, ' +
      'or go back to the <a href="shop.html">Shop</a> page.</p>';
    el.count.textContent = '';
  });
})();
