/* Tri-Star contact + email helper
   1) TristarMail.send(form)  - sends a form (FormSubmit first, optional Web3Forms backup)
   2) TristarMail.fallback()  - shows email / WhatsApp / copy options if sending fails
   3) Email links             - every mailto: link opens a small chooser (Outlook web, Gmail,
                                email app, copy address) so it works even with no email app installed.

   OPTIONAL BACKUP SERVICE (recommended): get a free access key at https://web3forms.com
   (enter Tri-Star-Business-Solutions@outlook.com, the key is emailed to you) and paste it below.
   If FormSubmit ever fails, the form automatically retries through Web3Forms. */
(function () {
  'use strict';
  var EMAIL = 'Tri-Star-Business-Solutions@outlook.com';
  var WHATSAPP = '27737070861';
  var WEB3FORMS_KEY = '';            // <-- paste your Web3Forms access key between the quotes (optional)
  var FS_AJAX = 'https://formsubmit.co/ajax/' + EMAIL;

  var TM = window.TristarMail = {};

  /* ---------- sending ---------- */
  function viaFormSubmit(fd) {
    return fetch(FS_AJAX, { method: 'POST', body: fd, headers: { Accept: 'application/json' } })
      .then(function (r) {
        return r.json().catch(function () { return null; }).then(function (d) {
          var ok = d && (d.success === true || d.success === 'true' || d.ok === true || d.ok === 'true');
          return (r.ok && ok) ? { ok: true } : { ok: false, message: (d && d.message) || ('HTTP ' + r.status) };
        });
      });
  }

  function viaWeb3(fd) {
    var o = {};
    fd.forEach(function (v, k) { if (k.charAt(0) !== '_') o[k] = v; });
    o.access_key = WEB3FORMS_KEY;
    o.subject = fd.get('_subject') || 'Website enquiry - Tri-Star website';
    o.from_name = 'Tri-Star website';
    if (o.email) o.replyto = o.email;
    return fetch('https://api.web3forms.com/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(o)
    }).then(function (r) {
      return r.json().catch(function () { return null; }).then(function (d) {
        return (d && d.success) ? { ok: true } : { ok: false, message: (d && d.message) || ('HTTP ' + r.status) };
      });
    });
  }

  TM.send = function (form) {
    var fd = new FormData(form);
    if (fd.get('_honey')) return Promise.resolve({ ok: true });      // spam trap filled in: pretend success
    return viaFormSubmit(fd)
      .catch(function () { return { ok: false, message: 'network' }; })
      .then(function (res) {
        if (res.ok || !WEB3FORMS_KEY) return res;
        return viaWeb3(fd).catch(function () { return res; }).then(function (r2) { return r2.ok ? r2 : res; });
      })
      .then(function (res) {
        if (!res.ok) { res.needsActivation = /activat/i.test(res.message || ''); try { console.warn('[Tri-Star form] send failed:', res.message); } catch (e) {} }
        return res;
      });
  };

  /* ---------- helpers ---------- */
  function summary(form) {
    var fd = new FormData(form), lines = [];
    fd.forEach(function (v, k) {
      if (k.charAt(0) === '_' || k === 'consent' || !String(v).trim()) return;
      lines.push(k.replace(/_/g, ' ').replace(/^./, function (c) { return c.toUpperCase(); }) + ': ' + String(v).trim());
    });
    return lines.join('\n');
  }
  function outlookUrl(to, su, body) { return 'https://outlook.live.com/mail/0/deeplink/compose?to=' + encodeURIComponent(to) + '&subject=' + encodeURIComponent(su || '') + '&body=' + encodeURIComponent(body || ''); }
  function gmailUrl(to, su, body) { return 'https://mail.google.com/mail/?view=cm&fs=1&to=' + encodeURIComponent(to) + '&su=' + encodeURIComponent(su || '') + '&body=' + encodeURIComponent(body || ''); }
  function mailtoUrl(to, su, body) { return 'mailto:' + to + '?subject=' + encodeURIComponent(su || '') + '&body=' + encodeURIComponent(body || ''); }
  function copyText(t) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(t).then(function () { return true; }, function () { return legacyCopy(t); });
    return Promise.resolve(legacyCopy(t));
  }
  function legacyCopy(t) {
    try { var a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(a); a.select(); var ok = document.execCommand('copy'); a.remove(); return ok; } catch (e) { return false; }
  }

  /* ---------- failure fallback under a form ---------- */
  TM.fallback = function (el, form, res) {
    if (!el) return;
    var body = summary(form), su = (new FormData(form)).get('_subject') || 'Enquiry from Tri-Star website';
    el.style.color = '#ffaaa8';
    el.textContent = res && res.needsActivation
      ? 'Our website mailbox is still being activated, so your message did not go through. Please use one of these instead (your message is already filled in):'
      : 'We could not send your message from the website right now. Please use one of these instead (your message is already filled in):';
    var box = document.createElement('div');
    box.className = 'tsm-fallback';
    function link(label, href, ext) { var a = document.createElement('a'); a.textContent = label; a.href = href; if (ext) { a.target = '_blank'; a.rel = 'noopener'; } return a; }
    box.appendChild(link('Outlook (web)', outlookUrl(EMAIL, su, body), true));
    box.appendChild(link('Gmail', gmailUrl(EMAIL, su, body), true));
    box.appendChild(link('WhatsApp', 'https://wa.me/' + WHATSAPP + '?text=' + encodeURIComponent('Hi Tri-Star, ' + body.slice(0, 900)), true));
    var c = document.createElement('a'); c.href = '#'; c.textContent = 'Copy message';
    c.addEventListener('click', function (e) { e.preventDefault(); copyText('To: ' + EMAIL + '\n\n' + body).then(function (ok) { c.textContent = ok ? 'Copied ✓' : 'Copy failed'; }); });
    box.appendChild(c);
    el.appendChild(box);
  };

  /* ---------- email chooser (replaces bare mailto: links) ---------- */
  var css = '.tsm-back{position:fixed;inset:0;z-index:2147483000;background:rgba(3,10,22,.72);display:grid;place-items:center;padding:20px}' +
    '.tsm-box{width:min(440px,100%);border:1px solid rgba(148,190,232,.25);border-radius:20px;padding:26px;background:linear-gradient(160deg,#132f50,#0a1c34);color:#f4f8ff;font:400 15px/1.55 "DM Sans",system-ui,sans-serif;box-shadow:0 30px 80px rgba(0,0,0,.5)}' +
    '.tsm-box h3{margin:0 0 6px;font:800 1.2rem "Manrope",sans-serif}.tsm-box p{margin:0 0 16px;color:#a9bbd1;font-size:.9rem}' +
    '.tsm-addr{display:block;margin:0 0 16px;padding:11px 13px;border-radius:11px;background:#08192e;border:1px solid rgba(148,190,232,.22);color:#51e1e9;font-weight:700;overflow-wrap:anywhere;user-select:all}' +
    '.tsm-opts{display:grid;gap:10px}.tsm-opts a,.tsm-opts button{display:block;width:100%;padding:12px 14px;border-radius:12px;border:1px solid rgba(148,190,232,.25);background:rgba(255,255,255,.04);color:#f4f8ff;text-align:left;text-decoration:none;font:600 .93rem "DM Sans",sans-serif;cursor:pointer}' +
    '.tsm-opts a:hover,.tsm-opts button:hover{border-color:#51e1e9;background:rgba(81,225,233,.1)}' +
    '.tsm-close{margin-top:14px;background:none;border:0;color:#a9bbd1;cursor:pointer;font:600 .85rem "DM Sans",sans-serif;padding:6px 0}' +
    '.tsm-fallback{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}.tsm-fallback a{padding:8px 14px;border-radius:999px;border:1px solid rgba(81,225,233,.5);color:#51e1e9;text-decoration:none;font-weight:600;font-size:.85rem}.tsm-fallback a:hover{background:rgba(81,225,233,.12)}';
  var st = document.createElement('style'); st.textContent = css; (document.head || document.documentElement).appendChild(st);

  var openEl = null, lastFocus = null;
  function closeChooser() { if (openEl) { openEl.remove(); openEl = null; document.removeEventListener('keydown', onKey); if (lastFocus && lastFocus.focus) { try { lastFocus.focus(); } catch (e) {} } } }
  function onKey(e) { if (e.key === 'Escape') closeChooser(); }

  function chooser(href) {
    var to = EMAIL, su = '', body = '';
    try {
      var u = new URL(href); to = decodeURIComponent(u.pathname) || EMAIL;
      su = u.searchParams.get('subject') || ''; body = u.searchParams.get('body') || '';
    } catch (e) {}
    closeChooser();
    lastFocus = document.activeElement;
    var back = document.createElement('div'); back.className = 'tsm-back'; back.setAttribute('role', 'dialog'); back.setAttribute('aria-modal', 'true'); back.setAttribute('aria-label', 'Send us an email');
    var box = document.createElement('div'); box.className = 'tsm-box';
    box.innerHTML = '<h3>Send us an email</h3><p>Pick whichever email you use. No email app on this device? Use the web options or copy our address.</p>';
    var addr = document.createElement('span'); addr.className = 'tsm-addr'; addr.textContent = to; box.appendChild(addr);
    var opts = document.createElement('div'); opts.className = 'tsm-opts';
    function a(label, url, ext) { var x = document.createElement('a'); x.textContent = label; x.href = url; if (ext) { x.target = '_blank'; x.rel = 'noopener'; } x.addEventListener('click', function () { setTimeout(closeChooser, 150); }); opts.appendChild(x); }
    a('Outlook / Hotmail (web)', outlookUrl(to, su, body), true);
    a('Gmail (web)', gmailUrl(to, su, body), true);
    a('My email app on this device', mailtoUrl(to, su, body), false);
    var cp = document.createElement('button'); cp.type = 'button'; cp.textContent = 'Copy email address';
    cp.addEventListener('click', function () { copyText(to).then(function (ok) { cp.textContent = ok ? 'Address copied ✓' : 'Select the address above and copy it'; }); });
    opts.appendChild(cp);
    var f = document.getElementById('cform');
    if (f) { var uf = document.createElement('button'); uf.type = 'button'; uf.textContent = 'Use the contact form instead';
      uf.addEventListener('click', function () { closeChooser(); f.scrollIntoView({ behavior: 'smooth', block: 'center' }); var n = document.getElementById('name'); setTimeout(function () { try { n && n.focus({ preventScroll: true }); } catch (e) {} }, 500); });
      opts.appendChild(uf); }
    box.appendChild(opts);
    var cl = document.createElement('button'); cl.type = 'button'; cl.className = 'tsm-close'; cl.textContent = 'Close'; cl.addEventListener('click', closeChooser); box.appendChild(cl);
    back.appendChild(box); back.addEventListener('click', function (e) { if (e.target === back) closeChooser(); });
    document.body.appendChild(back); openEl = back; document.addEventListener('keydown', onKey);
    var first = opts.querySelector('a'); if (first) first.focus();
  }

  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="mailto:"]');
    if (!a || e.defaultPrevented || a.closest('.tsm-box')) return;
    e.preventDefault();
    chooser(a.getAttribute('href'));
  });
})();
