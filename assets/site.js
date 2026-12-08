/* Mehras Sports: quote list, menus and forms. No tracking, no third-party scripts. */
(function () {
  var KEY = 'mehras-quote', WA = '923417007400', MAIL = 'info@mehrassportsent.com';
  var root = document.documentElement.getAttribute('data-root') || '';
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
    toast('Added to your quote list. <a href="' + root + 'quote.html">View list</a>');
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
})();
