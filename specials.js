/* Tri-Star Best Tech Deals.
   Reads data/specials.json (written daily by tools/firstshop-sync/specials-sync.js
   or by the GitHub Actions workflow).

   - Home page: adds a "Best Tech Deals" teaser to the Shop tile; the tile opens specials.html.
   - specials.html: category tabs + deal cards. Every FirstShop link gets the Tri-Star referral.

   If the data file is missing the site behaves as before (no teaser / friendly empty state). */
(function () {
  var DATA_READY = true;
  if (!DATA_READY || !window.fetch) return;
  var REF = window.FIRSTSHOP_REF || 'tri-star';
  var tile = document.querySelector('.homepage-shop-tile');
  var grid = document.getElementById('sp-grid');
  var tabsEl = document.getElementById('sp-tabs');
  if (!tile && !grid) return;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function rand(n) { return 'R\u00a0' + Math.round(Number(n)).toLocaleString('en-ZA'); }
  function ref(u) {
    try {
      var x = new URL(u);
      if (/(^|\.)firstshop\.co\.za$/i.test(x.hostname)) x.searchParams.set('ref', REF);
      return x.toString();
    } catch (e) { return u; }
  }

  function card(p, i) {
    var s = p.specs || {}, chips = [];
    if (s.cpu) chips.push(s.cpu);
    if (s.ram) chips.push(s.ram + ' RAM');
    if (s.storage) chips.push(s.storage);
    if (s.screen) chips.push(s.screen + '"');
    var emoji = '💻';
    if (p.category === 'monitors') emoji = '🖥️';
    else if (p.category === 'printers') emoji = '🖨️';
    else if (p.category === 'parts') emoji = '🧩';
    else if (p.category === 'storage') emoji = '💾';
    else if (p.category === 'networking') emoji = '📶';
    else if (p.category === 'cctv') emoji = '📷';
    else if (p.category === 'accessories') emoji = '⌨️';
    else if (p.category === 'software') emoji = '💿';
    else if (p.category === 'tv-audio') emoji = '📺';
    else if (p.category === 'top-deals') emoji = '🔥';
    else if (p.category === 'computers-tablets') emoji = '🖥️';
    return '<a class="sp-card" href="' + esc(ref(p.url)) + '" target="_blank" rel="sponsored noopener">' +
      '<span class="fsp-badge">' + esc(p.pct) + '% off</span>' +
      (i === 0 ? '<span class="sp-best">Top deal</span>' : '') +
      '<span class="fsp-img sp-ph">' +
        (p.image ? '<img src="' + esc(p.image) + '" alt="" loading="lazy" onerror="this.remove()">' : '') +
        '<i aria-hidden="true">' + emoji + '</i></span>' +
      '<span class="fsp-title">' + esc(p.title) + '</span>' +
      (chips.length ? '<ul class="sp-specs">' + chips.map(function (c) {
        return '<li>' + esc(c) + '</li>';
      }).join('') + '</ul>' : '') +
      '<span class="sp-price"><b>' + rand(p.price) + '</b><s>' + rand(p.was) + '</s></span>' +
      '<span class="sp-save">You save ' + rand(p.saving) + '</span>' +
      '<span class="fsp-buy">View deal on FirstShop \u2197</span></a>';
  }

  function renderGrid(items) {
    if (!grid) return;
    if (!items || !items.length) {
      grid.innerHTML = '<p class="sp-empty">No deals in this category right now. Try another tab, or browse the full shop on FirstShop.</p>';
      return;
    }
    grid.innerHTML = items.map(card).join('');
  }

  function renderStats(items, stamp) {
    var st = document.getElementById('sp-stats');
    if (!st) return;
    var top = items.reduce(function (a, b) { return Math.max(a, b.saving || 0); }, 0);
    st.innerHTML =
      '<span><b>' + items.length + '</b> deals</span>' +
      (top ? '<span>Up to <b>' + rand(top) + '</b> off</span>' : '') +
      (stamp ? '<span>Updated <b>' + esc(stamp) + '</b></span>' : '');
  }

  function setActiveTab(btn) {
    if (!tabsEl) return;
    tabsEl.querySelectorAll('.sp-tab').forEach(function (t) {
      t.classList.toggle('is-active', t === btn);
      t.setAttribute('aria-selected', t === btn ? 'true' : 'false');
    });
  }

  function buildTabs(data) {
    if (!tabsEl) return;
    var cats = data.categories || [];
    var html = '<button type="button" class="sp-tab is-active" data-cat="all" role="tab" aria-selected="true">All best deals</button>';
    cats.forEach(function (c) {
      if (!c.items || !c.items.length) return;
      html += '<button type="button" class="sp-tab" data-cat="' + esc(c.id) + '" role="tab" aria-selected="false">' +
        (c.icon ? '<span aria-hidden="true">' + c.icon + '</span> ' : '') + esc(c.name) +
        ' <em>' + c.items.length + '</em></button>';
    });
    tabsEl.innerHTML = html;
    tabsEl.hidden = false;

    tabsEl.addEventListener('click', function (e) {
      var btn = e.target.closest('.sp-tab');
      if (!btn) return;
      var id = btn.getAttribute('data-cat');
      setActiveTab(btn);
      var items;
      if (id === 'all') {
        items = data.items || [];
        if (!items.length) {
          items = [];
          (data.categories || []).forEach(function (c) {
            (c.items || []).forEach(function (it) { items.push(it); });
          });
          items.sort(function (a, b) { return (b.saving || 0) - (a.saving || 0); });
        }
      } else {
        var cat = (data.categories || []).find(function (c) { return c.id === id; });
        items = (cat && cat.items) || [];
      }
      renderGrid(items);
      renderStats(items, window.__spStamp || '');
      var more = document.getElementById('sp-more-fs');
      if (more && id !== 'all') {
        var cat2 = (data.categories || []).find(function (c) { return c.id === id; });
        if (cat2) {
          more.href = 'https://www.firstshop.co.za/collections/' + encodeURIComponent(cat2.collection) +
            '?sort_by=manual&filter.p.tag=Promotions_On+sale&ref=' + encodeURIComponent(REF);
          more.textContent = 'See all ' + cat2.name + ' deals on FirstShop ↗';
        }
      } else if (more) {
        more.href = 'https://www.firstshop.co.za/collections/special-deals?ref=' + encodeURIComponent(REF);
        more.textContent = 'See all top deals on FirstShop ↗';
      }
    });
  }

  fetch('data/specials.json', { cache: 'no-cache' }).then(function (r) {
    if (!r.ok) throw 0;
    return r.json();
  }).then(function (d) {
    var items = (d && d.items) || [];
    var cats = (d && d.categories) || [];
    if (!items.length && cats.length) {
      cats.forEach(function (c) { (c.items || []).forEach(function (it) { items.push(it); }); });
      items.sort(function (a, b) { return (b.saving || 0) - (a.saving || 0); });
    }
    if (!items.length && !cats.length) throw 0;

    var when = new Date(d.generatedAt);
    var stamp = isNaN(when) ? '' : when.toLocaleDateString('en-ZA', { day: 'numeric', month: 'long', year: 'numeric' });
    window.__spStamp = stamp;

    /* Home page teaser on the Shop tile */
    if (tile) {
      var top = items.reduce(function (a, b) { return (b.saving || 0) > (a.saving || 0) ? b : a; }, items[0]);
      var count = items.length;
      var t = document.createElement('span');
      t.className = 'tile-deal';
      t.innerHTML =
        '<small>Best Tech Deals</small>' +
        '<strong>Up to ' + rand(top.saving) + ' off</strong>' +
        '<em>' + count + ' deals · tap to view \u2197</em>';
      tile.appendChild(t);
      tile.href = 'specials.html';
      tile.target = '_blank';
      tile.rel = 'noopener';
      tile.setAttribute('aria-label', 'Best Tech Deals: up to ' + rand(top.saving) + ' off. Opens in a new tab.');
    }

    /* Best Tech Deals page */
    if (grid) {
      buildTabs(d);
      renderGrid(items);
      renderStats(items, stamp);
      var meta = document.getElementById('sp-meta');
      if (meta) {
        meta.textContent = 'Prices and stock as listed on FirstShop' +
          (stamp ? ' on ' + stamp : '') +
          '. FirstShop sets the final price and stock at checkout, and deals can end without notice.';
      }
    }
  }).catch(function () {
    if (grid) {
      grid.innerHTML = '<p class="sp-empty">Best Tech Deals are being refreshed. You can still browse every category on the <a href="shop.html">Shop</a> page.</p>';
    }
  });
})();
