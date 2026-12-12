/* FirstShop product display. Reads data/firstshop-products.json (made by
   tools/firstshop-sync/sync.js). If the file is missing, the section stays hidden. */
(function () {
  /* Set to true once data/firstshop-products.json is uploaded (after FirstShop's permission).
     While false, the page never requests the file, so no 404s are logged. */
  var DATA_READY = false;
  if (!DATA_READY) return;
  var box = document.getElementById('fs-products');
  if (!box || !window.fetch) return;
  var tabs = box.querySelector('.fsp-tabs'), grid = box.querySelector('.fsp-grid'),
      more = box.querySelector('.fsp-more'), all = box.querySelector('.fsp-all'),
      q = box.querySelector('.fsp-search'), meta = box.querySelector('.fsp-meta'),
      STEP = 12, data, cur, shown = STEP;
  var REF = window.FIRSTSHOP_REF || 'tri-star';
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function rand(n) { return 'R\u00a0' + Number(n).toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function ref(u) { try { var x = new URL(u); if (/firstshop\.co\.za$/i.test(x.hostname)) x.searchParams.set('ref', REF); return x.toString(); } catch (e) { return u; } }
  function card(p) {
    var off = p.was ? Math.round((1 - p.price / p.was) * 100) : 0;
    return '<a class="fsp-card" href="' + esc(ref(p.url)) + '" target="_blank" rel="sponsored noopener">' +
      (off >= 3 ? '<span class="fsp-badge">' + off + '% off</span>' : '') +
      '<span class="fsp-img">' + (p.image ? '<img src="' + esc(p.image) + '" alt="" loading="lazy" onerror="this.remove()">' : '') + '</span>' +
      '<span class="fsp-title">' + esc(p.title) + '</span>' +
      '<span class="fsp-price"><b>' + rand(p.price) + '</b>' + (p.was ? '<s>' + rand(p.was) + '</s>' : '') + '</span>' +
      '<span class="fsp-stock' + (p.inStock ? '' : ' out') + '">' + (p.inStock ? 'In stock' : 'Check stock on FirstShop') + '</span>' +
      '<span class="fsp-buy">Buy on FirstShop ↗</span></a>';
  }
  function list() {
    var v = (q.value || '').trim().toLowerCase();
    if (!v) return cur.products;
    var words = v.split(/\s+/), seen = {}, out = [];
    data.categories.forEach(function (c) { c.products.forEach(function (p) {
      var t = (p.title + ' ' + p.brand + ' ' + c.name).toLowerCase();
      if (!seen[p.id] && words.every(function (w) { return t.indexOf(w) > -1; })) { seen[p.id] = 1; out.push(p); }
    }); });
    return out;
  }
  function render() {
    var items = list(), searching = !!q.value.trim();
    grid.innerHTML = items.slice(0, shown).map(card).join('') ||
      '<p class="fsp-none">No matching products here. Try the full category list below or WhatsApp us.</p>';
    more.hidden = items.length <= shown;
    all.hidden = searching;
    all.href = ref(cur.url);
    all.textContent = 'See all ' + cur.name + ' on FirstShop ↗';
    [].forEach.call(tabs.children, function (b) { b.setAttribute('aria-selected', String(!searching && b.dataset.h === cur.handle)); });
  }
  fetch('data/firstshop-products.json', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (d) {
    data = d; d.categories = (d.categories || []).filter(function (c) { return c.products && c.products.length; });
    if (!d.categories.length) return;
    cur = d.categories[0];
    tabs.innerHTML = d.categories.map(function (c) { return '<button type="button" role="tab" data-h="' + esc(c.handle) + '">' + esc(c.name) + '</button>'; }).join('');
    tabs.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return;
      cur = d.categories.filter(function (c) { return c.handle === b.dataset.h; })[0]; q.value = ''; shown = STEP; render(); });
    q.addEventListener('input', function () { shown = STEP; render(); });
    more.addEventListener('click', function () { shown += STEP; render(); });
    var when = new Date(d.generatedAt);
    meta.textContent = 'Prices and stock as listed on FirstShop' + (isNaN(when) ? '' : ' on ' + when.toLocaleDateString('en-ZA', { day: 'numeric', month: 'long', year: 'numeric' })) +
      '. FirstShop sets the final price and stock at checkout.';
    box.hidden = false; render();
  }).catch(function () { /* no data file yet: keep section hidden */ });
})();
