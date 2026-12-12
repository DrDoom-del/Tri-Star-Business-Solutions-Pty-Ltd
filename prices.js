/* ================================================================
   TRI-STAR PRICES  -  the ONE place to edit your prices
   ----------------------------------------------------------------
   1. Put the SAME US-dollar price that is set in Payhip next to each
      product below (the key is the product page's file name, without
      ".html").
   2. The website shows the rand value (live exchange rate) with the
      dollar price in smaller text in brackets, e.g.  R297 ($16.99).
   3. Customers are charged the dollar price through Payhip / PayPal.
      The rand value is only an estimate for convenience.
   ================================================================ */
window.TRISTAR_PRICES_USD = {
  'ultimate-pdf-suite': 16.99,
  'ultimate-quote-invoice-package': 8.99,
  'ultimate-accounting': 45.99,
  'ultimate-pc-maintenance-dash': 8.99,
  'ultimate-download-manager': 5.99,
  'ultimate-code-assistant': 22.99,
  'zora-voice-assistant': 8.99,
  'battery-monitor': 3.99,
  'ultimate-data-mobile-data-monitor': 7.99,
  'red-flag-voice-shutdown': 1.99,
  'net-alert': 1.99,
  'router-doctor': 5.99,
  'usb-safe': 5.99
};

/* OPTIONAL - genuine "was" prices (US dollars), for a REAL promotion.
   Leave this EMPTY unless the higher price is one you have genuinely
   charged. If you add a product here (e.g. 'usb-safe': 6.99) and its price
   above is lower, the site shows the old price crossed out plus a
   "Save N%" badge (N is worked out for you). Customers still pay the
   price listed above, so set the same sale price in Payhip. Remove the
   line when the promotion ends.

   Launch / early-adopter promo: current prices are ~15% below the planned
   regular price that will apply in a few months. The "was" figures below
   are the planned regular USD prices (current × 1/0.85, rounded). */
window.TRISTAR_WAS_USD = {
  'ultimate-pdf-suite': 19.99,
  'ultimate-quote-invoice-package': 10.59,
  'ultimate-accounting': 54.11,
  'ultimate-pc-maintenance-dash': 10.59,
  'ultimate-download-manager': 7.05,
  'ultimate-code-assistant': 27.05,
  'zora-voice-assistant': 10.59,
  'battery-monitor': 4.69,
  'ultimate-data-mobile-data-monitor': 9.40,
  'red-flag-voice-shutdown': 2.34,
  'net-alert': 2.34,
  'router-doctor': 7.05,
  'usb-safe': 7.05
};

/* Used only if the live rate cannot be loaded and nothing is saved in
   the visitor's browser. Update it now and then (rand per 1 US dollar). */
window.TRISTAR_FALLBACK_RATE = 17.5;

(function () {
  'use strict';

  var PRICES = window.TRISTAR_PRICES_USD || {};
  var WAS = window.TRISTAR_WAS_USD || {};
  var FALLBACK = Number(window.TRISTAR_FALLBACK_RATE) || 17.5;
  var CACHE_KEY = 'tristarUsdZar';
  var CACHE_MS = 6 * 60 * 60 * 1000; // re-check the rate every 6 hours
  var SOURCES = [
    { url: 'https://open.er-api.com/v6/latest/USD', pick: function (j) { return j && j.rates && j.rates.ZAR; } },
    { url: 'https://api.frankfurter.dev/v1/latest?base=USD&symbols=ZAR', pick: function (j) { return j && j.rates && j.rates.ZAR; } }
  ];

  (function () {
    var st = document.createElement('style');
    st.textContent = [
      '.was{position:relative;display:inline-block;font-weight:600;opacity:.72;margin-right:.5em;font-size:.82em;color:#9ca3af;text-decoration:none}',
      '.was::after{content:"";position:absolute;left:-4%;right:-4%;top:50%;height:2px;background:#ef4444;transform:rotate(-12deg);transform-origin:center;border-radius:1px;pointer-events:none}',
      '.save-badge{display:inline-block;margin-left:.5em;padding:2px 8px;border-radius:999px;background:#22c55e;color:#04210f;font:800 .62em Manrope,sans-serif;letter-spacing:.04em;text-transform:uppercase;vertical-align:middle;white-space:nowrap}'
    ].join('');
    document.head.appendChild(st);
  })();

  var state = { rate: FALLBACK, live: false, time: 0 };

  function validRate(r) { r = Number(r); return isFinite(r) && r > 5 && r < 60 ? r : 0; }

  function readCache() {
    try {
      var c = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
      if (c && validRate(c.rate)) return c;
    } catch (e) {}
    return null;
  }
  function writeCache(rate, time) {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify({ rate: rate, t: time })); } catch (e) {}
  }

  function groupThousands(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00A0'); }
  function usdText(usd) { return '$' + Number(usd).toFixed(2); }
  function randText(usd) { return 'R' + groupThousands(Math.round(usd * state.rate)); }

  function slugOf(key) { return String(key || '').replace(/\.html?$/i, '').replace(/^.*\//, ''); }

  /* Plain-text version, used by the chatbot: "R297 ($16.99)" */
  function text(key) {
    var usd = PRICES[slugOf(key)];
    if (typeof usd !== 'number') return null;
    return randText(usd) + ' (' + usdText(usd) + ')';
  }

  function render() {
    var els = document.querySelectorAll('[data-price]');
    for (var i = 0; i < els.length; i++) {
      var usd = PRICES[slugOf(els[i].getAttribute('data-price'))];
      if (typeof usd !== 'number') continue;
      els[i].innerHTML = '';
      var was = WAS[slugOf(els[i].getAttribute('data-price'))];
      var showWas = typeof was === 'number' && was > usd && !(els[i].closest && els[i].closest('.btn'));
      if (showWas) {
        var old = document.createElement('s');
        old.className = 'was';
        old.textContent = randText(was);
        els[i].appendChild(old);
      }
      els[i].appendChild(document.createTextNode(randText(usd)));
      var u = document.createElement('span');
      u.className = 'usd';
      u.textContent = '(' + usdText(usd) + ')';
      els[i].appendChild(u);
      if (showWas) {
        var b = document.createElement('span');
        b.className = 'save-badge';
        b.textContent = 'Save ' + Math.round((1 - usd / was) * 100) + '%';
        els[i].appendChild(b);
      }
    }
    var plain = document.querySelectorAll('[data-usd]');
    for (var k = 0; k < plain.length; k++) {
      var d = PRICES[slugOf(plain[k].getAttribute('data-usd'))];
      if (typeof d === 'number') plain[k].textContent = usdText(d);
    }
    var notes = document.querySelectorAll('[data-rate-note]');
    var msg = 'Exchange rate used: US$1 = R' + state.rate.toFixed(2) +
      (state.live && state.time ? ' (updated ' + new Date(state.time).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' }) + ')' : ' (approximate)') + '.';
    for (var j = 0; j < notes.length; j++) notes[j].textContent = msg;
  }

  function fetchWithTimeout(url, ms) {
    if (typeof fetch !== 'function') return Promise.reject(new Error('no fetch'));
    var ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, ms) : null;
    return fetch(url, { cache: 'no-store', signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) { if (timer) clearTimeout(timer); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .catch(function (e) { if (timer) clearTimeout(timer); throw e; });
  }

  function loadLive(i) {
    if (i >= SOURCES.length) return Promise.resolve(false);
    return fetchWithTimeout(SOURCES[i].url, 6000).then(function (j) {
      var r = validRate(SOURCES[i].pick(j));
      if (!r) throw new Error('bad rate');
      state.rate = r; state.live = true; state.time = Date.now();
      writeCache(r, state.time);
      return true;
    }).catch(function () { return loadLive(i + 1); });
  }

  /* Expose for the chatbot / other scripts */
  window.TristarPrice = {
    text: text,
    rate: function () { return state.rate; },
    refresh: function () { return loadLive(0).then(render); }
  };

  /* Start from a saved rate (or the fallback) so prices never flash empty */
  var cached = readCache();
  if (cached) { state.rate = cached.rate; state.live = true; state.time = cached.t || 0; }

  function start() {
    render();
    if (!cached || !state.time || Date.now() - state.time > CACHE_MS) {
      loadLive(0).then(render);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
