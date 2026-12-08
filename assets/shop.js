/* Mehras Sports shop: search, filters, sorting, paging, recently viewed. */
(function () {
  var root = document.documentElement.getAttribute('data-root') || '';
  // translations: window.MEHRAS_T holds this page's language; English is the fallback
  var LANG = document.documentElement.lang || 'en';
  window.T = window.T || function (s) { var a = arguments, d = window.MEHRAS_T || {}, r = d[s] || s; return r.replace(/\{(\d+)\}/g, function (m, i) { var v = a[+i + 1]; return v == null ? '' : v; }); };
  var T = window.T;
  var aroot = document.documentElement.getAttribute('data-aroot') || document.documentElement.getAttribute('data-root') || '';
  function iv(s) { var m = window.MEHRAS_IV; return m && m[s] ? '?v=' + m[s] : ''; }
  var PER = 48, index = null;
  function getIndex(cb) {
    if (index) return cb(index);
    fetch(aroot + 'assets/products' + (LANG !== 'en' ? '-' + LANG.split('-')[0] : '') + '.json').then(function (r) { return r.json(); }).then(function (d) { index = d; cb(d); });
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); }  // any language and script
  function score(p, q) {
    var hay = norm(p.n + ' ' + (p.ne || '') + ' ' + p.cn + ' ' + p.gn + ' ' + (p.k || '') + ' ' + p.col.join(' ') + ' ' + p.col.map(function (c) { return T(c); }).join(' ') + ' ' + (p.d || ''));
    var words = norm(q).split(' ').filter(Boolean), s = 0;
    for (var i = 0; i < words.length; i++) {
      var w = words[i].replace(/s$/, '');
      if (hay.indexOf(w) < 0) return 0;
      s += (norm(p.n).indexOf(w) >= 0 ? 3 : 1) + (norm(p.cn).indexOf(w) >= 0 ? 2 : 0);
    }
    return s;
  }

  /* header search: category picker + suggestions */
  var form = document.querySelector('.search');
  if (form) {
    var input = form.querySelector('input[name=q]'), box = form.querySelector('.suggest');
    input.addEventListener('focus', function () { getIndex(function () {}); });
    input.addEventListener('input', function () {
      var q = input.value.trim();
      if (q.length < 2) { box.hidden = true; return; }
      getIndex(function (d) {
        var scope = form.querySelector('select').value;
        var hits = d.filter(function (p) { return (!scope || p.g === scope) && score(p, q); })
          .sort(function (a, b) { return score(b, q) - score(a, q); }).slice(0, 7);
        var cats = {};
        d.forEach(function (p) { if (norm(p.cn).indexOf(norm(q)) >= 0) cats[p.cs] = p.cn; });
        var html = Object.keys(cats).slice(0, 3).map(function (s) { return '<a href="' + root + s + '"><b>' + esc(cats[s]) + '</b> <span>' + T('Category') + '</span></a>'; }).join('');
        html += hits.map(function (p) { return '<a href="' + root + 'products/' + p.s + '"><img src="' + aroot + 'images/p/' + p.s + '-480.webp' + iv(p.s) + '" alt="" width="36" height="36">' + esc(p.n) + '</a>'; }).join('');
        box.innerHTML = html || '<p>' + T('No matches. Press Enter to search everything.') + '</p>';
        box.hidden = false;
      });
    });
    document.addEventListener('click', function (e) { if (!form.contains(e.target)) box.hidden = true; });
    input.addEventListener('keydown', function (e) { if (e.key === 'Escape') box.hidden = true; });
  }

  /* "All" drawer */
  var drawer = document.getElementById('drawer');
  document.querySelectorAll('[data-drawer]').forEach(function (b) {
    b.addEventListener('click', function () {
      var open = b.dataset.drawer === 'open';
      drawer.classList.toggle('open', open); document.body.classList.toggle('lock', open);
      if (open) drawer.querySelector('button').focus();
    });
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && drawer && drawer.classList.contains('open')) { drawer.classList.remove('open'); document.body.classList.remove('lock'); } });

  /* results: filters, sort, pages */
  var results = document.querySelector('.results');
  function priceOf(cat) { var M = window.MEHRAS || {}, m = (M.materialPrices || {})[cat]; return m ? Math.min.apply(null, Object.keys(m).map(function (k) { return m[k]; })) : (M.prices || {})[cat] || 0; }
  function cardHTML(p) {
    var pr = priceOf(p.cs);
    var dots = p.col.map(function (c) { return '<i class="dot c-' + c.toLowerCase() + '" title="' + T(c) + '"></i>'; }).join('');
    return '<article class="card" data-cat="' + p.cs + '" data-colours="' + p.col.join(',') + '" data-code="' + (p.k ? 1 : 0) + '" data-name="' + esc(p.n) + '" data-order="' + p.o + '" data-price="' + pr + '">' +
      '<a class="pic" href="' + root + 'products/' + p.s + '"><img src="' + aroot + 'images/p/' + p.s + '-480.webp' + iv(p.s) + '" alt="' + esc(p.n) + '" width="480" height="480" loading="lazy"></a>' +
      '<div class="info"><h3><a href="' + root + 'products/' + p.s + '">' + esc(p.n) + '</a></h3>' +
      '<p class="cat">' + esc(p.cn) + '</p>' + (dots ? '<p class="dots">' + dots + '</p>' : '') +
      '<p class="price"><span data-usd="' + pr + '">$' + pr.toFixed(2) + '</span></p><p class="tier">' + T('{0}+ pcs: <{1}>{2}</{3}> each', '11', 'span data-usd="' + (Math.round(pr * 85) / 100) + '"', '', 'span') + '</p>' +
      '<p class="perk">' + T('Custom logo and colours') + '</p>' +
      '<button class="add" type="button" data-add data-slug="' + p.s + '" data-name="' + esc(p.n) + '" data-code="' + (p.k || '') + '" data-cat="' + p.cs + '" data-img="images/p/' + p.s + '-480.webp' + iv(p.s) + '">' + T('Add to cart') + '</button></div></article>';
  }
  function setup() {
    var grid = results.querySelector('.grid'), cards = [].slice.call(grid.children);
    var side = document.querySelector('.filters'), sortSel = results.querySelector('select[name=sort]');
    var countEl = results.querySelector('.count'), pager = results.querySelector('.pager');
    var label = results.dataset.label || '', page = 1;
    function chosen(name) { return side ? [].slice.call(side.querySelectorAll('input[name=' + name + ']:checked')).map(function (i) { return i.value; }) : []; }
    function apply(keepPage) {
      if (!keepPage) page = 1;
      var cats = chosen('cat'), cols = chosen('col'), coded = side && side.querySelector('input[name=coded]:checked');
      var list = cards.filter(function (c) {
        if (cats.length && cats.indexOf(c.dataset.cat) < 0) return false;
        if (cols.length && !cols.some(function (x) { return (c.dataset.colours || '').split(',').indexOf(x) >= 0; })) return false;
        if (coded && c.dataset.code !== '1') return false;
        return true;
      });
      var how = sortSel ? sortSel.value : 'featured';
      list.sort(function (a, b) {
        if (how === 'az') return a.dataset.name.localeCompare(b.dataset.name);
        if (how === 'za') return b.dataset.name.localeCompare(a.dataset.name);
        if (how === 'plh') return (+a.dataset.price - +b.dataset.price) || (+a.dataset.order - +b.dataset.order);
        if (how === 'phl') return (+b.dataset.price - +a.dataset.price) || (+a.dataset.order - +b.dataset.order);
        if (how === 'code') return (b.dataset.code - a.dataset.code) || (+a.dataset.order - +b.dataset.order);
        return +a.dataset.order - +b.dataset.order;
      });
      var pages = Math.max(1, Math.ceil(list.length / PER)); if (page > pages) page = pages;
      cards.forEach(function (c) { c.hidden = true; });
      list.forEach(function (c, i) { grid.appendChild(c); c.hidden = !(i >= (page - 1) * PER && i < page * PER); });
      var from = list.length ? (page - 1) * PER + 1 : 0, to = Math.min(page * PER, list.length);
      countEl.innerHTML = list.length ? (label ? T('{0}–{1} of {2} results for {3}', from, to, list.length, '<b>' + esc(label) + '</b>') : T('{0}–{1} of {2} results', from, to, list.length)) : T('No results. Try fewer filters.');
      if (pager) {
        var h = '';
        if (pages > 1) {
          h += '<button type="button" data-p="' + (page - 1) + '"' + (page === 1 ? ' disabled' : '') + '>' + T('Previous') + '</button>';
          for (var i = 1; i <= pages; i++) h += '<button type="button" data-p="' + i + '"' + (i === page ? ' aria-current="page"' : '') + '>' + i + '</button>';
          h += '<button type="button" data-p="' + (page + 1) + '"' + (page === pages ? ' disabled' : '') + '>' + T('Next') + '</button>';
        }
        pager.innerHTML = h;
      }
      var chips = results.querySelector('.active-filters');
      if (chips) chips.innerHTML = cats.concat(cols).length || coded ? '<button type="button" class="clear">' + T('Clear filters') + '</button>' : '';
    }
    if (side) side.addEventListener('change', function () { apply(); });
    if (sortSel) sortSel.addEventListener('change', function () { apply(); });
    if (pager) pager.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b || b.disabled) return; page = +b.dataset.p; apply(true); results.scrollIntoView({ behavior: 'smooth' }); });
    results.addEventListener('click', function (e) { if (e.target.classList.contains('clear')) { side.querySelectorAll('input').forEach(function (i) { i.checked = false; }); apply(); } });
    var ft = document.querySelector('.filter-toggle');
    if (ft) ft.addEventListener('click', function () { var o = side.classList.toggle('open'); ft.setAttribute('aria-expanded', o); });
    apply();
  }
  if (results && results.dataset.search !== undefined) {
    var q = new URLSearchParams(location.search).get('q') || '', scope = new URLSearchParams(location.search).get('in') || '';
    var si = document.querySelector('.search input[name=q]'); if (si) si.value = q;
    var ss = document.querySelector('.search select'); if (ss) ss.value = scope;
    results.dataset.label = q;
    getIndex(function (d) {
      var hits = d.filter(function (p) { return (!scope || p.g === scope) && (!q || score(p, q)); });
      if (q) hits.sort(function (a, b) { return score(b, q) - score(a, q); });
      hits.forEach(function (p, i) { p.o = i; });
      results.querySelector('.grid').innerHTML = hits.map(cardHTML).join('');
      var cats = {}, cols = {};
      hits.forEach(function (p) { cats[p.cs] = cats[p.cs] || [p.cn, 0]; cats[p.cs][1]++; p.col.forEach(function (c) { cols[c] = 1; }); });
      var side = document.querySelector('.filters');
      side.querySelector('[data-cats]').innerHTML = Object.keys(cats).map(function (s) { return '<label><input type="checkbox" name="cat" value="' + s + '"> ' + esc(cats[s][0]) + ' <span>(' + cats[s][1] + ')</span></label>'; }).join('');
      side.querySelector('[data-cols]').innerHTML = Object.keys(cols).sort().map(function (c) { return '<label class="sw"><input type="checkbox" name="col" value="' + c + '"><i class="dot c-' + c.toLowerCase() + '"></i>' + esc(T(c)) + '</label>'; }).join('');
      document.title = (q ? q + ' | ' : '') + T('Search') + ' | Mehras Sports';
      setup();
      document.dispatchEvent(new Event('cards-ready'));
    });
  } else if (results) setup();

  /* recently viewed */
  var KEY = 'mehras-seen';
  function seen() { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } }
  var me = document.querySelector('[data-viewed]');
  if (me) {
    var l = seen().filter(function (x) { return x.s !== me.dataset.viewed; });
    l.unshift({ s: me.dataset.viewed, n: me.dataset.name });
    try { localStorage.setItem(KEY, JSON.stringify(l.slice(0, 12))); } catch (e) {}
  }
  var strip = document.querySelector('.recent');
  if (strip) {
    var cur = me ? me.dataset.viewed : '';
    var items = seen().filter(function (x) { return x.s !== cur; }).slice(0, 8);
    if (items.length) {
      strip.hidden = false;
      strip.querySelector('.row').innerHTML = items.map(function (x) { return '<a href="' + root + 'products/' + x.s + '"><img src="' + aroot + 'images/p/' + x.s + '-480.webp' + iv(x.s) + '" alt="" width="140" height="140" loading="lazy"><span>' + esc(x.n) + '</span></a>'; }).join('');
    }
  }

  /* image zoom on the product page */
  var shot = document.querySelector('.zoom');
  if (shot && window.matchMedia('(hover:hover)').matches) {
    var img = shot.querySelector('img');
    shot.addEventListener('mousemove', function (e) {
      var r = shot.getBoundingClientRect();
      img.style.transformOrigin = ((e.clientX - r.left) / r.width * 100) + '% ' + ((e.clientY - r.top) / r.height * 100) + '%';
      img.style.transform = 'scale(2)';
    });
    shot.addEventListener('mouseleave', function () { img.style.transform = ''; });
  }
})();
