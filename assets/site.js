/* Mehras Sports: quote list, menus and forms. No tracking, no third-party scripts. */
(function () {
  var KEY = 'mehras-quote', WA = '923417007400', MAIL = 'info@mehrassportsent.com';
  var root = document.documentElement.getAttribute('data-root') || '';
  // translations: window.MEHRAS_T holds this page's language; English is the fallback
  var LANG = document.documentElement.lang || 'en';
  window.T = window.T || function (s) { var a = arguments, d = window.MEHRAS_T || {}, r = d[s] || s; return r.replace(/\{(\d+)\}/g, function (m, i) { var v = a[+i + 1]; return v == null ? '' : v; }); };
  var T = window.T;
  var aroot = document.documentElement.getAttribute('data-aroot') || document.documentElement.getAttribute('data-root') || '';
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } }
  function save(l) { try { localStorage.setItem(KEY, JSON.stringify(l)); } catch (e) {} count(); }
  function count() {
    var n = load().reduce(function (s, i) { return s + 1; }, 0);
    document.querySelectorAll('[data-qcount]').forEach(function (el) { el.textContent = n; });
  }
  function toast(html) {
    var t = document.querySelector('.toast');
    if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.innerHTML = html; t.classList.add('show');
    clearTimeout(t._h); t._h = setTimeout(function () { t.classList.remove('show'); }, 3200);
  }
  function add(item, qty, note) {
    var l = load(), f = l.find(function (i) { return i.slug === item.slug; });
    if (f) { f.qty = qty || f.qty; if (note) f.note = note; } else { l.push({ slug: item.slug, name: item.name, code: item.code, img: item.img, qty: qty || '', note: note || '' }); }
    save(l);
    toast(T('Added to your quote list.') + ' <a href="' + root + 'quote">' + T('View list') + '</a>');
  }
  function inList(slug) { return load().some(function (i) { return i.slug === slug; }); }

  // mobile menu
  var burger = document.querySelector('.burger');
  if (burger) burger.addEventListener('click', function () {
    var h = document.querySelector('.hdr'); var o = h.classList.toggle('open');
    burger.setAttribute('aria-expanded', o ? 'true' : 'false');
  });

  // colour filter on range pages
  var tools = document.querySelector('.tools');
  if (tools) tools.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    tools.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
    var c = b.dataset.colour;
    document.querySelectorAll('.grid .card').forEach(function (card) {
      card.hidden = !!c && (card.dataset.colours || '').split(',').indexOf(c) < 0;
    });
  });

  function message(form, withList) {
    var fd = new FormData(form), lines = [];
    var subject = form.dataset.subject || 'Quote request';
    lines.push(subject + ' from mehrassports.com', '');
    if (withList && window.MEHRAS_CART_TEXT) {
      var t = window.MEHRAS_CART_TEXT(); if (t) { lines.push('Products:', t, ''); }
    }
    fd.forEach(function (v, k) { if (v && k !== 'channel') lines.push(k.charAt(0).toUpperCase() + k.slice(1) + ': ' + v); });
    return { subject: subject, text: lines.join('\n') };
  }
  document.querySelectorAll('form[data-send]').forEach(function (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!form.reportValidity()) return;
      var via = (e.submitter && e.submitter.value) || 'whatsapp';
      var m = message(form, form.dataset.send === 'quote');
      if (via === 'email') location.href = 'mailto:' + MAIL + '?subject=' + encodeURIComponent(m.subject) + '&body=' + encodeURIComponent(m.text);
      else window.open('https://wa.me/' + WA + '?text=' + encodeURIComponent(m.text), '_blank', 'noopener');
      var done = form.querySelector('.sent'); if (done) done.hidden = false;
    });
  });

  // ---------- languages ----------
  var LANGS = ['es', 'fr', 'de', 'ar', 'he', 'pt', 'it', 'nl', 'pl', 'ru', 'tr', 'ja', 'zh'], LKEY = 'mehras-lang';
  var SUGGEST = { es: 'Ver este sitio en español', fr: 'Voir ce site en français', de: 'Diese Website auf Deutsch ansehen', ar: 'تصفح هذا الموقع بالعربية', he: 'הצגת האתר בעברית', pt: 'Ver este site em português', it: 'Visualizza questo sito in italiano', nl: 'Bekijk deze site in het Nederlands', pl: 'Zobacz tę stronę po polsku', ru: 'Открыть сайт на русском', tr: 'Bu siteyi Türkçe görüntüleyin', ja: 'このサイトを日本語で見る', zh: '以中文浏览本网站' };
  var cur = LANG.slice(0, 2);
  function getPref() { try { return localStorage.getItem(LKEY); } catch (e) { return null; } }
  function setPref(l) { try { localStorage.setItem(LKEY, l); } catch (e) {} }
  function enPath() { var p = location.pathname, m = p.match(/^\/([a-z]{2})(\/|$)/); return m && LANGS.indexOf(m[1]) >= 0 ? '/' + p.slice(m[0].length) : p; }
  function pathFor(l) { var p = enPath(); return l === 'en' ? p : '/' + l + (p === '/' ? '/' : p); }
  document.querySelectorAll('[data-setlang]').forEach(function (a) { a.addEventListener('click', function () { setPref(a.getAttribute('data-setlang')); }); });
  var menu = document.querySelector('details.langs');
  if (menu) {
    document.addEventListener('click', function (e) { if (menu.open && !menu.contains(e.target)) menu.open = false; });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && menu.open) { menu.open = false; menu.querySelector('summary').focus(); } });
  }
  var pref = getPref();
  if (cur === 'en' && pref && pref !== 'en' && LANGS.indexOf(pref) >= 0 && location.protocol !== 'file:') { location.replace(pathFor(pref) + location.search + location.hash); return; }
  if (cur === 'en' && !pref) {
    var want = null;
    (navigator.languages || [navigator.language || '']).some(function (x) { x = (x || '').toLowerCase().slice(0, 2); if (x === 'iw') x = 'he'; if (x === 'en') return true; if (LANGS.indexOf(x) >= 0) { want = x; return true; } return false; });
    var hdr = document.querySelector('.hdr');
    if (want && hdr) {
      var bar = document.createElement('div'); bar.className = 'langbar'; bar.setAttribute('lang', want === 'zh' ? 'zh-Hans' : want);
      if (want === 'ar' || want === 'he') bar.setAttribute('dir', 'rtl');
      bar.innerHTML = '<div class="wrap"><a href="' + pathFor(want) + '" data-setlang="' + want + '">' + SUGGEST[want] + '</a><button type="button" aria-label="Close">&times;</button></div>';
      hdr.parentNode.insertBefore(bar, hdr);
      bar.querySelector('a').addEventListener('click', function () { setPref(want); });
      bar.querySelector('button').addEventListener('click', function () { setPref('en'); bar.remove(); });
    }
  }
})();
