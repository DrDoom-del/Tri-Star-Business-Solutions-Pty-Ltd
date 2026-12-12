/* ================================================================
   TRI-STAR SHOP LINK  -  FirstShop referral settings
   ----------------------------------------------------------------
   Tri-Star sells its hardware via its partner FirstShop.
   FIRSTSHOP_REF is Tri-Star's FirstShop Partner Network code.
   Every link to firstshop.co.za on the site is given ?ref=<code>,
   so all category and product links earn referral commission.
   General "Shop" buttons (data-shop) open the FirstShop home page
   with the referral code. Change the code here only.
   ================================================================ */
window.FIRSTSHOP_REF = 'tri-star';
window.TRISTAR_SHOP_URL = 'https://www.firstshop.co.za/?ref=' + window.FIRSTSHOP_REF;

(function () {
  var ref = (window.FIRSTSHOP_REF || '').trim();
  if (!ref) return;
  function withRef(href) {
    try {
      var u = new URL(href, location.href);
      if (!/(^|\.)firstshop\.co\.za$/i.test(u.hostname)) return href;
      u.searchParams.set('ref', ref);
      return u.toString();
    } catch (e) { return href; }
  }
  function setNewTab(a) {
    a.target = '_blank';
    a.rel = 'sponsored noopener';
  }
  // Generic Shop buttons -> FirstShop home page with referral code
  document.querySelectorAll('a[data-shop]').forEach(function (a) {
    a.href = window.TRISTAR_SHOP_URL;
    setNewTab(a);
  });
  // Any FirstShop link (categories, products) -> make sure ref is present
  document.querySelectorAll('a[href*="firstshop.co.za"]').forEach(function (a) {
    a.href = withRef(a.getAttribute('href'));
    setNewTab(a);
  });
})();
