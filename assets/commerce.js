/* Mehras Sports: local currency, shipping estimates, cart and PayPal checkout. */
(function () {
  var D = window.MEHRAS; if (!D) return;
  var root = document.documentElement.getAttribute('data-root') || '';
  // translations: window.MEHRAS_T holds this page's language; English is the fallback
  var LANG = document.documentElement.lang || 'en';
  window.T = window.T || function (s) { var a = arguments, d = window.MEHRAS_T || {}, r = d[s] || s; return r.replace(/\{(\d+)\}/g, function (m, i) { var v = a[+i + 1]; return v == null ? '' : v; }); };
  var T = window.T;
  var aroot = document.documentElement.getAttribute('data-aroot') || document.documentElement.getAttribute('data-root') || '';
  var CART = 'mehras-cart', LOC = 'mehras-loc';
  function store(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem(k)); localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* ---------- location and currency ---------- */
  function detectCountry() {
    var tz = ''; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) {}
    if (D.tz[tz]) return D.tz[tz];
    var lang = (navigator.language || '').split('-')[1];
    return lang && D.cur[lang.toUpperCase()] ? lang.toUpperCase() : 'US';
  }
  var loc = store(LOC) || {};
  if (!loc.country) loc.country = detectCountry();
  function curFor(c) { var x = D.cur[c] || 'USD'; return D.rates[x] ? x : 'USD'; }
  if (!loc.currency || !D.rates[loc.currency]) loc.currency = curFor(loc.country);
  var names; try { names = new Intl.DisplayNames([LANG], { type: 'region' }); } catch (e) { names = null; }
  function cname(c) { try { return names ? names.of(c) : c; } catch (e) { return c; } }
  function rate(cur) { return D.rates[cur] || 1; }
  function dec(cur) { return ['JPY', 'HUF', 'KRW', 'CLP', 'ISK', 'TWD', 'VND', 'IDR', 'PKR'].indexOf(cur) >= 0 ? 0 : 2; }
  function conv(usd, cur) { var d = dec(cur), f = Math.pow(10, d); return Math.round(usd * rate(cur) * f) / f; }
  function fmt(usd, cur) {
    cur = cur || loc.currency; var v = conv(usd, cur);
    // US dollars always show as "$39.99" (some languages would write "US$39.99")
    try { return new Intl.NumberFormat(LANG === 'en' ? (navigator.language || 'en') : LANG, { style: 'currency', currency: cur, currencyDisplay: cur === 'USD' ? 'narrowSymbol' : 'symbol', minimumFractionDigits: dec(cur), maximumFractionDigits: dec(cur) }).format(v); }
    catch (e) { return cur + ' ' + v.toFixed(dec(cur)); }
  }
  function chargeCur() { return D.paypal.indexOf(loc.currency) >= 0 ? loc.currency : 'USD'; }
  function saveLoc() { store(LOC, loc); paint(); }

  /* ---------- prices ---------- */
  function tierRate(q) { var r = 0; D.tiers.forEach(function (t) { if (q >= t[0]) r = t[1]; }); return r; }
  function basePrice(cat, mat) { var m = D.materialPrices[cat]; return (m && mat && m[mat]) || D.prices[cat] || 0; }
  function unitPrice(cat, mat, q) { return Math.round(basePrice(cat, mat) * (1 - tierRate(q)) * 100) / 100; }

  /* ---------- shipping (DHL Express public rates from Pakistan) ---------- */
  function dhl(kg, zone) {
    var w = D.dhl.w, r = D.dhl.z[zone]; if (!r) return null;
    kg = Math.max(0.5, Math.ceil(kg * 2) / 2);
    var usd;
    if (kg <= 30) {
      for (var i = 0; i < w.length; i++) {
        if (kg <= w[i]) { usd = i === 0 ? r[0] : r[i - 1] + (r[i] - r[i - 1]) * (kg - w[i - 1]) / (w[i] - w[i - 1]); break; }
      }
    } else {
      var extra = Math.ceil(kg - 30);
      usd = r[6] + extra * (kg > 70 ? D.dhl.over70[zone] : D.dhl.over30[zone]);
    }
    return Math.round(usd * 100) / 100;
  }
  function zoneOf(c) { return c === 'PK' ? 0 : (D.zone[c] || 10); }
  function shipFor(kg, c) { if (c === 'PK') return null; return dhl(kg, zoneOf(c)); }
  function arrival(extra) {
    extra = extra || 0;
    function add(n) { var d = new Date(), k = 0; while (k < n) { d.setDate(d.getDate() + 1); if (d.getDay() !== 0) k++; } return d; }
    var o = { month: 'short', day: 'numeric' };
    return add(8 + extra).toLocaleDateString(LANG, o) + ' – ' + add(14 + extra).toLocaleDateString(LANG, o);
  }

  /* ---------- cart ---------- */
  function cart() { return store(CART) || []; }
  function setCart(l) { store(CART, l); count(); }
  function count() { var n = cart().reduce(function (s, i) { return s + (+i.qty || 1); }, 0); document.querySelectorAll('[data-qcount]').forEach(function (e) { e.textContent = n; }); }
  function addItem(it) {
    var l = cart(), key = [it.slug, it.material || '', it.size || '', it.colour || '', it.custom || ''].join('|');
    var f = l.find(function (x) { return [x.slug, x.material || '', x.size || '', x.colour || '', x.custom || ''].join('|') === key; });
    if (f) { f.qty = (+f.qty || 0) + (+it.qty || 1); if (it.note) f.note = it.note; } else { it.qty = +it.qty || 1; l.push(it); }
    setCart(l);
  }
  function toast(html) {
    var t = document.querySelector('.toast');
    if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.innerHTML = html; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(function () { t.classList.remove('show'); }, 3500);
  }
  function bindAdd() {
    document.querySelectorAll('[data-add]:not([data-bound])').forEach(function (b) {
      b.setAttribute('data-bound', '');
      b.addEventListener('click', function () {
        var d = b.dataset, mats = D.materialPrices[d.cat];
        addItem({ slug: d.slug, name: d.name, code: d.code, img: d.img, cat: d.cat, material: mats ? Object.keys(mats).sort(function (a, c) { return mats[a] - mats[c]; })[0] : '', qty: 1 });
        b.textContent = T('Added'); toast(T('Added to your cart.') + ' <a href="' + root + 'cart">' + T('Go to cart') + '</a>');
      });
    });
  }

  /* ---------- painting prices everywhere ---------- */
  function paint() {
    document.querySelectorAll('[data-country-name]').forEach(function (e) { e.textContent = cname(loc.country); });
    document.querySelectorAll('[data-usd]').forEach(function (e) { e.textContent = fmt(+e.dataset.usd); });
    if (pd) paintProduct();
    if (cl) renderCart();
  }
  function fillSelects() {
    var cs = document.querySelector('[data-country-select]'), cu = document.querySelector('[data-currency-select]');
    var opts = D.countries.map(function (c) { return [c, cname(c)]; }).sort(function (a, b) { return a[1].localeCompare(b[1]); });
    var html = opts.map(function (o) { return '<option value="' + o[0] + '">' + esc(o[1]) + '</option>'; }).join('');
    document.querySelectorAll('[data-country-select],[data-ship-country]').forEach(function (s) { s.innerHTML = html; s.value = loc.country; });
    if (cu) {
      var cur = Object.keys(D.rates).filter(function (k) { return k.length === 3; }).sort();
      cu.innerHTML = cur.map(function (k) { return '<option>' + k + '</option>'; }).join(''); cu.value = loc.currency;
    }
  }
  var dlg = document.getElementById('loc');
  document.addEventListener('click', function (e) {
    if (e.target.closest('[data-deliver]') && dlg) { fillSelects(); dlg.showModal(); }
  });
  if (dlg) {
    dlg.querySelector('[data-country-select]').addEventListener('change', function (e) { loc.country = e.target.value; loc.currency = curFor(loc.country); dlg.querySelector('[data-currency-select]').value = loc.currency; });
    dlg.querySelector('[data-currency-select]').addEventListener('change', function (e) { loc.currency = e.target.value; });
    dlg.addEventListener('close', saveLoc);
  }

  /* ---------- product page ---------- */
  var pdEl = document.getElementById('pdata'), pd = pdEl ? JSON.parse(pdEl.textContent) : null;
  function qtyNow() { var s = document.querySelector('[data-qty]'); if (!s) return 1; return s.value === 'more' ? Math.max(11, +document.querySelector('[data-qty-more]').value || 11) : +s.value; }
  function customNow() { var c = document.querySelector('input[name=custom]:checked'); return c ? c.value : ''; }
  function matNow() { var m = document.querySelector('input[name=material]:checked'); return m ? m.value : ''; }
  function optT(x) {
    var m = /^As shown \((.+)\)$/.exec(x); if (!m) return T(x);
    var cs = m[1].split(/, | and /).map(function (c) { var t = T(c.charAt(0).toUpperCase() + c.slice(1)); return LANG === 'de' ? t : t.charAt(0).toLowerCase() + t.slice(1); });
    return T('As shown') + ' (' + cs.join(' / ') + ')';
  }
  function lbl(i) { return i.getAttribute('data-t') || i.value; }
  function paintProduct() {
    var q = qtyNow(), mat = matNow(), u = unitPrice(pd.cat, mat, q), base = basePrice(pd.cat, mat);
    document.querySelectorAll('[data-price-main],[data-price-box]').forEach(function (e) { e.dataset.usd = u; e.textContent = fmt(u); });
    document.querySelectorAll('[data-tier]').forEach(function (e) { e.textContent = fmt(Math.round(base * (1 - D.tiers[+e.dataset.tier][1]) * 100) / 100); });
    document.querySelectorAll('[data-mat-price]').forEach(function (e) { e.textContent = fmt(basePrice(pd.cat, e.dataset.matPrice)); });
    var ml = document.querySelector('[data-mat-label]'), mi = document.querySelector('input[name=material]:checked'); if (ml) ml.textContent = mi ? lbl(mi) : mat;
    var unit = document.querySelector('[data-unit]'); if (unit) unit.textContent = q > 1 ? q + ' × ' + fmt(u) + ' = ' + fmt(u * q) + (tierRate(q) ? ' (' + T('you save {0}%', Math.round(tierRate(q) * 100)) + ')' : '') : '';
    var ship = shipFor(D.weights[pd.cat] * q, loc.country);
    var txt = ship == null ? T('Delivery in Pakistan: contact us for the price') : T('{0} DHL Express shipping to {1} (estimate)', fmt(ship), cname(loc.country));
    document.querySelectorAll('[data-ship-line],[data-ship-line2]').forEach(function (e) { e.textContent = txt; });
    var cu = customNow(), cn = document.querySelector('[data-custom-note]'); if (cn) cn.hidden = !cu;
    var nt = document.querySelector('[data-note]'); if (nt) nt.placeholder = cu ? T('Describe your logo, name, colours or placement') : T('Notes for us (optional)');
    var a = document.querySelector('[data-arrive]'); if (a) a.innerHTML = T('Estimated delivery {0}', '<b>' + arrival(cu ? 5 : 0) + '</b>');
  }
  if (pd) {
    document.querySelectorAll('.opt input').forEach(function (i) { i.addEventListener('change', function () {
      var lab = i.closest('fieldset').querySelector('legend b'); if (lab) lab.textContent = lbl(i); paintProduct(); }); });
    document.querySelectorAll('input[name=custom]').forEach(function (i) { i.addEventListener('change', paintProduct); });
    var qs = document.querySelector('[data-qty]'), qm = document.querySelector('[data-qty-more]');
    qs.addEventListener('change', function () { qm.hidden = qs.value !== 'more'; if (!qm.hidden) qm.focus(); paintProduct(); });
    qm.addEventListener('input', paintProduct);
    document.querySelectorAll('[data-buy]').forEach(function (b) {
      b.addEventListener('click', function () {
        var size = document.querySelector('input[name=size]:checked'), col = document.querySelector('input[name=colour]:checked');
        addItem({ slug: pd.slug, name: pd.name, code: pd.code, img: pd.img, cat: pd.cat, material: matNow(), size: size ? size.value : '', colour: col ? col.value : '', custom: customNow(), qty: qtyNow(), note: document.querySelector('[data-note]').value.trim() });
        if (b.dataset.buy === 'now') location.href = '../cart'; else toast(T('Added to your cart.') + ' <a href="../cart">' + T('Go to cart') + '</a>');
      });
    });
    // gallery, zoom and full view
    var main = document.getElementById('mainimg'), thumbs = [].slice.call(document.querySelectorAll('.thumbs button'));
    var srcs = thumbs.map(function (t) { return t.querySelector('img').getAttribute('src'); }), cur = 0;
    function show(i) { cur = i; main.src = srcs[i]; thumbs.forEach(function (t, k) { t.setAttribute('aria-current', k === i ? 'true' : 'false'); }); }
    thumbs.forEach(function (t, i) { t.addEventListener('mouseenter', function () { show(i); }); t.addEventListener('click', function () { show(i); }); });
    var stage = document.querySelector('.stage'), lens = stage.querySelector('.lens'), pane = document.querySelector('.zpane');
    if (window.matchMedia('(hover:hover) and (min-width:1100px)').matches) {
      stage.addEventListener('mousemove', function (e) {
        var r = stage.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        lens.hidden = false; pane.hidden = false;
        var lw = r.width * 0.4; lens.style.width = lens.style.height = lw + 'px';
        lens.style.left = Math.min(r.width - lw, Math.max(0, x * r.width - lw / 2)) + 'px';
        lens.style.top = Math.min(r.height - lw, Math.max(0, y * r.height - lw / 2)) + 'px';
        pane.style.backgroundImage = 'url(' + main.src + ')';
        pane.style.backgroundPosition = (x * 100) + '% ' + (y * 100) + '%';
      });
      stage.addEventListener('mouseleave', function () { lens.hidden = true; pane.hidden = true; });
    }
    var lb = document.getElementById('lightbox'), lbi = lb.querySelector('[data-lb-img]');
    function openLb(i) { lbi.src = srcs[i]; lb.showModal(); }
    document.querySelector('.fullview').addEventListener('click', function () { openLb(cur); });
    stage.addEventListener('click', function () { openLb(cur); });
    lb.querySelectorAll('[data-lb]').forEach(function (b) { b.addEventListener('click', function () { lbi.src = srcs[+b.dataset.lb]; }); });
    // colour preview: repaint the main photo in the browser using the product's colour map
    var rcBox = document.querySelector('[data-recolour]');
    if (rcBox && pd.rc) {
      var PAL = { Red: [196, 30, 40], Blue: [28, 78, 205], Navy: [24, 36, 84], Black: [22, 22, 24], Gold: [206, 164, 62], Green: [0, 135, 72], Pink: [228, 88, 158], White: [240, 240, 240] };
      var orig = srcs[0], thumb0 = thumbs[0] && thumbs[0].querySelector('img'), done = {}, prep = null;
      var note = rcBox.querySelector('[data-rc-note]'), badge = document.querySelector('[data-rc-badge]');
      var LIN = []; for (var q = 0; q < 256; q++) { var c = q / 255; LIN[q] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
      function f(t) { return t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116; }
      function lab(r, g, b) {
        r = LIN[r]; g = LIN[g]; b = LIN[b];
        var x = (0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047, y = 0.2126729 * r + 0.7151522 * g + 0.0721750 * b, z = (0.0193339 * r + 0.1191920 * g + 0.9503041 * b) / 1.08883;
        var fx = f(x), fy = f(y), fz = f(z); return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
      }
      function finv(t) { var t3 = t * t * t; return t3 > 0.008856 ? t3 : (t - 16 / 116) / 7.787; }
      function gam(c) { c = c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055; return c < 0 ? 0 : c > 1 ? 255 : c * 255; }
      function rgb(L, a, b) {
        var fy = (L + 16) / 116, x = finv(a / 500 + fy) * 0.95047, y = finv(fy), z = finv(fy - b / 200) * 1.08883;
        return [gam(3.2404542 * x - 1.5371385 * y - 0.4985314 * z), gam(-0.9692660 * x + 1.8760108 * y + 0.0415560 * z), gam(0.0556434 * x - 0.2040259 * y + 1.0572252 * z)];
      }
      function img(u) { return new Promise(function (ok, bad) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = bad; i.src = u; }); }
      function pixels(i) { var c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; var x = c.getContext('2d'); x.drawImage(i, 0, 0); return x.getImageData(0, 0, c.width, c.height); }
      function load() {
        return prep || (prep = Promise.all([img(orig), img(aroot + 'images/p/' + pd.slug + '-cmap.webp' + (window.MEHRAS_IV && MEHRAS_IV[pd.slug] ? '?v=' + MEHRAS_IV[pd.slug] : ''))]).then(function (r) { return { src: pixels(r[0]), map: pixels(r[1]) }; }));
      }
      function paintColour(name) {
        if (done[name]) return Promise.resolve(done[name]);
        return load().then(function (d) {
          var s = d.src.data, m = d.map.data, out = new ImageData(new Uint8ClampedArray(s), d.src.width, d.src.height), o = out.data;
          var t = PAL[name], T = lab(t[0], t[1], t[2]), Lr = pd.rc.L, ua = pd.rc.u[0], ub = pd.rc.u[1];
          var tc = Math.hypot(T[1], T[2]), va = tc > 8 ? T[1] / tc : 0, vb = tc > 8 ? T[2] / tc : 0, keep = tc > 8 ? 1 : 0.15;
          for (var k = 0; k < s.length; k += 4) {
            var w = m[k] / 255, bw = m[k + 1] / 255; if (w <= 0.004 && bw <= 0.004) continue;
            var c = lab(s[k], s[k + 1], s[k + 2]);
            // 1) leftover tint of the source colour (edges, printed patterns): turn it to the new colour, keep lightness
            var r = c[1] * ua + c[2] * ub; r = r > 0 ? r : 0;
            var ha = c[1] - r * ua + r * va * keep, hb = c[2] - r * ub + r * vb * keep, hL = c[0];
            if (name === 'Black' && r > 0) hL = c[0] * (1 - Math.min(1, r / 40) * 0.6);
            // 2) the main coloured surface: full repaint with the source shading
            var dL = c[0] - Lr, Ln = T[0] + dL;
            if (name === 'Black') Ln = T[0] + dL * 0.55 + Math.max(dL, 0) * 0.35;
            else if (name === 'White') Ln = Math.min(100, 94 + dL * 0.45);
            Ln = Math.max(0, Math.min(100, Ln));
            var L2 = hL * (1 - w) + Ln * w, A2 = ha * (1 - w) + T[1] * w, B2 = hb * (1 - w) + T[2] * w;
            var bb = Math.max(bw, w), n = rgb(L2, A2, B2);
            o[k] = s[k] * (1 - bb) + n[0] * bb; o[k + 1] = s[k + 1] * (1 - bb) + n[1] * bb; o[k + 2] = s[k + 2] * (1 - bb) + n[2] * bb;
          }
          var cv = document.createElement('canvas'); cv.width = out.width; cv.height = out.height; cv.getContext('2d').putImageData(out, 0, 0);
          return new Promise(function (ok) { cv.toBlob(function (b) { ok(done[name] = URL.createObjectURL(b)); }, 'image/webp', 0.9); });
        });
      }
      function setPreview(name) {
        var on = name && name !== pd.rc.src;
        note.hidden = !on; if (badge) badge.hidden = !on;
        if (!on) { srcs[0] = orig; if (thumb0) thumb0.src = orig; show(0); return; }
        rcBox.classList.add('busy');
        paintColour(name).then(function (u) {
          var now = rcBox.querySelector('input[name=colour]:checked'); rcBox.classList.remove('busy');
          if (!now || now.dataset.rc !== name) return;
          srcs[0] = u; if (thumb0) thumb0.src = u; show(0);
        }).catch(function () { rcBox.classList.remove('busy'); note.hidden = true; if (badge) badge.hidden = true; });
      }
      rcBox.querySelectorAll('input[name=colour]').forEach(function (i) { i.addEventListener('change', function () { setPreview(i.dataset.rc || ''); }); });
    }
    // frequently bought together
    var fbt = document.querySelector('.fbt');
    function fbtTotal() { var s = 0; fbt.querySelectorAll('[data-fbt]:checked').forEach(function (c) { s += +c.dataset.price; }); fbt.querySelector('[data-fbt-total]').textContent = fmt(s); }
    if (fbt) {
      fbt.addEventListener('change', fbtTotal); fbtTotal();
      fbt.querySelector('[data-fbt-add]').addEventListener('click', function () {
        fbt.querySelectorAll('[data-fbt]:checked').forEach(function (c) {
          var d = c.dataset, mats = D.materialPrices[d.cat];
          addItem({ slug: d.slug, name: d.name, code: d.code, img: d.img, cat: d.cat, material: mats ? Object.keys(mats).sort(function (a, b) { return mats[a] - mats[b]; })[0] : '', qty: 1 });
        });
        toast(T('Added to your cart.') + ' <a href="../cart">' + T('Go to cart') + '</a>');
      });
    }
  }

  /* ---------- carousels with page counter ---------- */
  document.querySelectorAll('.carousel').forEach(function (c) {
    var row = c.querySelector('.row'), pg = c.querySelector('[data-pg]');
    function upd() { var pages = Math.max(1, Math.ceil(row.scrollWidth / row.clientWidth)); var p = Math.min(pages, Math.round(row.scrollLeft / row.clientWidth) + 1); if (pg) pg.textContent = T('Page {0} of {1}', p, pages); }
    c.querySelector('.prev').addEventListener('click', function () { row.scrollBy({ left: -row.clientWidth, behavior: 'smooth' }); });
    c.querySelector('.next').addEventListener('click', function () { row.scrollBy({ left: row.clientWidth, behavior: 'smooth' }); });
    row.addEventListener('scroll', function () { clearTimeout(row._t); row._t = setTimeout(upd, 80); }); upd();
  });

  /* ---------- cart page ---------- */
  var cl = document.getElementById('cartlist');
  function totals() {
    var l = cart(), items = 0, kg = 0;
    l.forEach(function (i) { items += unitPrice(i.cat, i.material, +i.qty) * i.qty; kg += (D.weights[i.cat] || 0.5) * i.qty; });
    var method = (document.querySelector('input[name=ship]:checked') || {}).value || 'dhl';
    var ship = method === 'dhl' ? shipFor(kg, loc.country) : 0;
    return { items: Math.round(items * 100) / 100, kg: kg, ship: ship, method: method };
  }
  function renderCart() {
    var l = cart();
    if (!l.length) {
      cl.innerHTML = '<div class="empty"><h2>' + T('Your cart is empty') + '</h2><p>' + T('Browse the range and press {0}. Prices drop from 11 pieces.', '<b>' + T('Add to cart') + '</b>') + '</p><a class="btn" href="' + (root || './') + '#ranges">' + T('Browse the range') + '</a></div>';
    } else {
      cl.innerHTML = l.map(function (i, k) {
        var u = unitPrice(i.cat, i.material, +i.qty), opts = [i.material, i.size, i.colour, i.custom ? T('Custom logo, name or colours') : ''].filter(Boolean).map(optT).join(' · ');
        return '<div class="citem"><img src="' + aroot + esc(i.img) + (window.MEHRAS_IV && MEHRAS_IV[i.slug] ? '?v=' + MEHRAS_IV[i.slug] : '') + '" alt="" width="110" height="110"><div><a href="' + root + 'products/' + esc(i.slug) + '"><b>' + esc(i.name) + '</b></a>' +
          (opts ? '<p class="note">' + esc(opts) + '</p>' : '') + (i.note ? '<p class="note">' + esc(i.note) + '</p>' : '') +
          '<p class="note">' + T('{0} each', fmt(u)) + (tierRate(+i.qty) ? ' (' + T('{0}% off for {1}+', Math.round(tierRate(+i.qty) * 100), i.qty) + ')' : '') + '</p>' +
          '<div class="crow"><label>' + T('Qty') + ' <input type="number" min="1" value="' + (+i.qty) + '" data-k="' + k + '"></label><button type="button" class="link" data-rm="' + k + '">' + T('Delete') + '</button></div></div><b class="lt">' + fmt(u * i.qty) + '</b></div>';
      }).join('');
    }
    var t = totals(), sc = document.querySelector('[data-ship-cost]'), sn = document.querySelector('[data-ship-note]');
    if (sc) sc.textContent = t.ship == null && loc.country === 'PK' ? '' : fmt(shipFor(t.kg, loc.country) || 0);
    if (sn) sn.textContent = loc.country === 'PK' ? T('For delivery in Pakistan, choose "Agree shipping with us".') : T('Estimate for {0} kg to {1}, DHL public rates incl. surcharges. Import duties are paid by the receiver.', t.kg.toFixed(1), cname(loc.country));
    if (loc.country === 'PK') { var c2 = document.querySelector('input[name=ship][value=contact]'); if (c2) c2.checked = true; t = totals(); }
    document.querySelector('[data-sum-items]').textContent = fmt(t.items);
    document.querySelector('[data-sum-ship]').textContent = t.method === 'contact' ? T('Agreed later') : fmt(t.ship || 0);
    document.querySelector('[data-sum-total]').textContent = fmt(t.items + (t.method === 'dhl' ? (t.ship || 0) : 0));
    var cc = chargeCur(), note = document.querySelector('[data-charge-note]');
    note.textContent = cc !== loc.currency ? T('You pay in {0} ({1}). Prices in {2} are approximate.', cc, fmt(t.items + (t.method === 'dhl' ? t.ship || 0 : 0), cc), loc.currency) : '';
    renderButtons();
  }
  // One PayPal SDK per currency, each in its own namespace: reloading a single SDK with a new currency is not supported.
  var sdks = {}, btnKey = '';
  var PPLOC = { es: 'es_ES', fr: 'fr_FR', de: 'de_DE', ar: 'ar_EG', he: 'he_IL', pt: 'pt_BR', it: 'it_IT', nl: 'nl_NL', pl: 'pl_PL', ru: 'ru_RU', tr: 'tr_TR', ja: 'ja_JP', zh: 'zh_CN' };
  function loadSdk(cur) {
    if (sdks[cur]) return sdks[cur];
    sdks[cur] = new Promise(function (ok, bad) {
      var ns = 'paypal_' + cur, s = document.createElement('script');
      s.setAttribute('data-namespace', ns);
      s.src = 'https://www.paypal.com/sdk/js?client-id=' + D.clientId + '&currency=' + cur + '&intent=capture&components=buttons&enable-funding=card&disable-funding=paylater,venmo' + (PPLOC[LANG.slice(0, 2)] ? '&locale=' + PPLOC[LANG.slice(0, 2)] : '');
      s.onload = function () { window[ns] ? ok(window[ns]) : bad(); };
      s.onerror = function () { delete sdks[cur]; bad(); };
      document.head.appendChild(s);
    });
    return sdks[cur];
  }
  function orderBody() {
    var cc = chargeCur(), t = totals(), l = cart(), items = [], sum = 0;
    l.forEach(function (i) {
      var u = conv(unitPrice(i.cat, i.material, +i.qty), cc); sum += u * i.qty;
      items.push({ name: (i.name + (i.material ? ', ' + i.material : '') + (i.size ? ', ' + i.size : '')).slice(0, 127), sku: (i.code || i.slug).slice(0, 127),
        description: [i.custom ? 'Custom (logo/name/colours)' : '', i.colour, i.note].filter(Boolean).join('; ').slice(0, 127) || undefined, quantity: String(i.qty), category: 'PHYSICAL_GOODS',
        unit_amount: { currency_code: cc, value: u.toFixed(dec(cc)) } });
    });
    var ship = t.method === 'dhl' ? conv(t.ship || 0, cc) : 0, d = dec(cc);
    sum = Math.round(sum * Math.pow(10, d)) / Math.pow(10, d);
    return { intent: 'CAPTURE', purchase_units: [{ description: 'Mehras Sports order' + (t.method === 'contact' ? ' (shipping to be agreed)' : ''), soft_descriptor: 'MEHRAS SPORTS',
      amount: { currency_code: cc, value: (sum + ship).toFixed(d), breakdown: { item_total: { currency_code: cc, value: sum.toFixed(d) }, shipping: { currency_code: cc, value: ship.toFixed(d) } } }, items: items }],
      application_context: { brand_name: 'Mehras Sports', shipping_preference: 'GET_FROM_FILE', user_action: 'PAY_NOW' } };
  }
  function renderButtons() {
    var l = cart(), msg = document.querySelector('[data-pay-msg]'), a = document.getElementById('paypal-paypal'), b = document.getElementById('paypal-card');
    if (!l.length) { a.innerHTML = b.innerHTML = ''; btnKey = ''; return; }
    var key = chargeCur(); if (key === btnKey && a.children.length) return; btnKey = key;
    a.innerHTML = b.innerHTML = '';
    loadSdk(key).then(function (paypal) {
      if (key !== btnKey) return;
      if (msg.dataset.err) { msg.textContent = ''; delete msg.dataset.err; }
      a.innerHTML = b.innerHTML = '';
      [['PAYPAL', a], ['CARD', b]].forEach(function (f) {
        var btn = paypal.Buttons({
          fundingSource: paypal.FUNDING[f[0]], style: { layout: 'vertical', shape: 'pill', label: f[0] === 'PAYPAL' ? 'pay' : undefined },
          createOrder: function (data, actions) { return actions.order.create(orderBody()); },
          onApprove: function (data, actions) {
            return actions.order.capture().then(function (det) {
              var id = det.id, l2 = cart();
              setCart([]); renderCart();
              msg.innerHTML = '<b>' + T('Thank you, your payment was received.') + '</b> ' + T('Order {0}.', esc(id)) + ' ' + T('PayPal has emailed your receipt. We will confirm your order and dispatch date within one working day.') + ' <a href="https://wa.me/923417007400?text=' + encodeURIComponent('Hello Mehras Sports, I just paid for order ' + id + ' (' + l2.map(function (i) { return i.name + ' x ' + i.qty; }).join(', ') + ').') + '">' + T('Message us on WhatsApp') + '</a>';
            });
          },
          onError: function () { msg.textContent = T('The payment did not go through. Nothing was charged. Please try again, or send us your cart as a quote.'); }
        });
        if (btn.isEligible()) btn.render(f[1]);
      });
    }).catch(function () { msg.dataset.err = 1; msg.textContent = T('PayPal could not load. Please check your connection, or send us your cart as a quote.'); });
  }
  if (cl) {
    fillSelects();
    cl.addEventListener('change', function (e) { var k = e.target.dataset.k; if (k == null) return; var l = cart(); l[k].qty = Math.max(1, +e.target.value || 1); setCart(l); renderCart(); });
    cl.addEventListener('click', function (e) { var k = e.target.dataset.rm; if (k == null) return; var l = cart(); l.splice(+k, 1); setCart(l); renderCart(); });
    document.querySelector('[data-ship-country]').addEventListener('change', function (e) { loc.country = e.target.value; loc.currency = curFor(loc.country); saveLoc(); });
    document.querySelectorAll('input[name=ship]').forEach(function (r) { r.addEventListener('change', renderCart); });
    // the quote form sends the cart too
    window.MEHRAS_CART_TEXT = function () { return cart().map(function (i) { return '- ' + i.name + (i.code ? ' (' + i.code + ')' : '') + ' x ' + i.qty + [i.material, i.size, i.colour, i.custom ? 'custom logo/name/colours' : '', i.note].filter(Boolean).map(function (x) { return ', ' + x; }).join(''); }).join('\n'); };
  }

  bindAdd(); document.addEventListener('cards-ready', function () { bindAdd(); paint(); });
  count(); paint();
})();
