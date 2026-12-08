/* Mehras catalogue viewer: two-page spreads with a page turn on wide screens, single pages with swipe on phones. */
(function () {
  var C = JSON.parse(document.getElementById('cvdata').textContent);
  var root = document.documentElement.getAttribute('data-root') || '';
  // translations: window.MEHRAS_T holds this page's language; English is the fallback
  var LANG = document.documentElement.lang || 'en';
  window.T = window.T || function (s) { var a = arguments, d = window.MEHRAS_T || {}, r = d[s] || s; return r.replace(/\{(\d+)\}/g, function (m, i) { var v = a[+i + 1]; return v == null ? '' : v; }); };
  var T = window.T;
  var aroot = document.documentElement.getAttribute('data-aroot') || document.documentElement.getAttribute('data-root') || '';
  var base = aroot + 'images/catalogue/' + C.slug + '/';
  var book = document.querySelector('[data-cv-book]'), L = book.querySelector('.left img'), R = book.querySelector('.right img');
  var count = document.querySelector('[data-cv-count]'), slider = document.querySelector('[data-cv-slider]');
  var thumbs = [].slice.call(document.querySelectorAll('[data-cv-thumbs] button'));
  var grid = document.querySelector('[data-cv-gridview]'), zoom = document.querySelector('[data-cv-zoomview]'), zimg = document.querySelector('[data-cv-zimg]');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches, busy = false;
  function src(p) { return base + 'p' + ('00' + p).slice(-3) + '.webp'; }
  function wide() { return window.innerWidth >= 900; }
  // a "view" is the first page number of what is on screen: in spreads the cover stands alone on the right
  function spread(p) { if (!wide()) return [p]; if (p <= 1) return [0, 1]; var l = p % 2 === 0 ? p : p - 1; return [l, l + 1 <= C.n ? l + 1 : 0]; }
  function step(p, dir) { if (!wide()) return Math.min(C.n, Math.max(1, p + dir)); var s = spread(p), first = s[0] || s[1]; return dir > 0 ? (s[0] === 0 && s[1] === 1 ? 2 : first + 2) : Math.max(1, first - 2 < 1 ? 1 : first - 2); }
  var cur = Math.min(C.n, Math.max(1, parseInt((location.hash.match(/p=(\d+)/) || [])[1] || '1', 10)));
  function size() {
    var st = document.querySelector('.cv-stage').getBoundingClientRect(), two = wide();
    var maxH = st.height - (two ? 56 : 24), maxW = (st.width - (two ? 150 : 24)) / (two ? 2 : 1);
    var h = Math.min(maxH, maxW * C.h / C.w), w = h * C.w / C.h;
    book.style.setProperty('--pw', w + 'px'); book.style.setProperty('--ph', h + 'px');
    book.classList.toggle('single', !two);
  }
  function set(img, p) {
    var pg = img.parentNode;
    if (!p) { pg.classList.add('blank'); img.removeAttribute('src'); img.alt = ''; return; }
    pg.classList.remove('blank'); if (img.getAttribute('src') !== src(p)) img.src = src(p); img.alt = T('{0} catalogue, page {1}', C.name, p); pg.dataset.p = p;
  }
  function label() {
    var s = spread(cur).filter(Boolean);
    count.textContent = s.length > 1 ? T('Pages {0}–{1} of {2}', s[0], s[1], C.n) : T('Page {0} of {1}', s[0], C.n);
    slider.value = s[0];
    thumbs.forEach(function (t) { var on = s.indexOf(+t.dataset.p) >= 0; t.classList.toggle('on', on); if (on && s[0] === +t.dataset.p) t.scrollIntoView({ block: 'nearest', inline: 'center', behavior: reduce ? 'auto' : 'smooth' }); });
    document.querySelector('[data-cv-prev]').disabled = s[0] <= 1;
    document.querySelector('[data-cv-next]').disabled = s[s.length - 1] >= C.n;
    history.replaceState(null, '', '#p=' + s[0]);
    [s[0] - 2, s[0] - 1, s[s.length - 1] + 1, s[s.length - 1] + 2].forEach(function (q) { if (q >= 1 && q <= C.n) { var i = new Image(); i.src = src(q); } });
  }
  function render() {
    var s = spread(cur);
    if (wide()) { set(L, s[0]); set(R, s[1]); } else { set(R, s[0]); }
    // the cover and the back page sit centred, like a closed book
    book.classList.toggle('closed-front', wide() && !s[0]); book.classList.toggle('closed-back', wide() && !s[1]);
    label();
  }
  function go(target, dir) {
    target = Math.min(C.n, Math.max(1, target)); if (busy) return;
    var a = spread(cur), b = spread(target); if (a.join() === b.join()) return;
    dir = dir || (target > cur ? 1 : -1);
    if (reduce) { cur = target; render(); return; }
    busy = true;
    if (!wide()) { // phones: slide
      book.classList.add(dir > 0 ? 'out-l' : 'out-r');
      setTimeout(function () { cur = target; render(); book.classList.remove('out-l', 'out-r'); book.classList.add(dir > 0 ? 'in-r' : 'in-l');
        requestAnimationFrame(function () { requestAnimationFrame(function () { book.classList.remove('in-l', 'in-r'); busy = false; }); }); }, 180);
      return;
    }
    // wide screens: a leaf turns over the spine; front shows the old page, back shows the new one
    var leaf = document.createElement('div'); leaf.className = 'cv-leaf ' + (dir > 0 ? 'fwd' : 'back');
    var front = document.createElement('div'), back = document.createElement('div'); front.className = 'face front'; back.className = 'face back';
    var fp = dir > 0 ? a[1] : a[0], bp = dir > 0 ? b[0] : b[1];
    if (fp) front.innerHTML = '<img src="' + src(fp) + '" alt="">'; else front.classList.add('blank');
    if (bp) back.innerHTML = '<img src="' + src(bp) + '" alt="">'; else back.classList.add('blank');
    leaf.appendChild(front); leaf.appendChild(back); book.appendChild(leaf);
    if (dir > 0) set(R, b[1]); else set(L, b[0]);
    requestAnimationFrame(function () { requestAnimationFrame(function () { leaf.classList.add('turn'); }); });
    setTimeout(function () { cur = target; render(); leaf.remove(); busy = false; }, 640);
  }
  document.querySelector('[data-cv-next]').addEventListener('click', function () { go(step(cur, 1), 1); });
  document.querySelector('[data-cv-prev]').addEventListener('click', function () { go(step(cur, -1), -1); });
  book.addEventListener('click', function (e) {
    var pg = e.target.closest('.cv-page'); if (!pg || pg.classList.contains('blank')) return;
    if (wide()) { if (pg.dataset.side === 'right') go(step(cur, 1), 1); else go(step(cur, -1), -1); }
    else openZoom(+pg.dataset.p);
  });
  thumbs.forEach(function (t) { t.addEventListener('click', function () { go(+t.dataset.p); }); });
  slider.addEventListener('input', function () { go(+slider.value); });
  // swipe
  var sx = null; book.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; }, { passive: true });
  book.addEventListener('touchend', function (e) { if (sx == null) return; var dx = e.changedTouches[0].clientX - sx; sx = null; if (Math.abs(dx) > 45) go(step(cur, dx < 0 ? 1 : -1), dx < 0 ? 1 : -1); });
  // all pages
  function openGrid() { grid.hidden = false; document.body.classList.add('cv-lock'); var on = grid.querySelector('[data-p="' + spread(cur).filter(Boolean)[0] + '"]'); if (on) on.focus(); }
  function closeAll() { grid.hidden = true; zoom.hidden = true; document.body.classList.remove('cv-lock'); }
  document.querySelector('[data-cv-grid]').addEventListener('click', openGrid);
  grid.querySelectorAll('[data-p]').forEach(function (b) { b.addEventListener('click', function () { closeAll(); cur = +b.dataset.p; render(); }); });
  // zoom: the page at full width, scroll or drag to move around
  function openZoom(p) { zimg.src = src(p || spread(cur).filter(Boolean)[0]); zoom.hidden = false; document.body.classList.add('cv-lock'); zoom.querySelector('[data-cv-zscroll]').scrollTop = 0; }
  document.querySelector('[data-cv-zoom]').addEventListener('click', function () { openZoom(); });
  document.querySelectorAll('[data-cv-close]').forEach(function (b) { b.addEventListener('click', closeAll); });
  var zs = zoom.querySelector('[data-cv-zscroll]'), drag = null;
  zs.addEventListener('mousedown', function (e) { drag = { x: e.clientX, y: e.clientY, l: zs.scrollLeft, t: zs.scrollTop }; zs.classList.add('grab'); e.preventDefault(); });
  window.addEventListener('mousemove', function (e) { if (!drag) return; zs.scrollLeft = drag.l - (e.clientX - drag.x); zs.scrollTop = drag.t - (e.clientY - drag.y); });
  window.addEventListener('mouseup', function () { drag = null; zs.classList.remove('grab'); });
  // full screen
  var fsb = document.querySelector('[data-cv-full]');
  if (!document.documentElement.requestFullscreen) fsb.hidden = true;
  fsb.addEventListener('click', function () { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen(); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') return closeAll();
    if (!grid.hidden || !zoom.hidden || e.target.matches('input')) return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); go(step(cur, 1), 1); }
    if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); go(step(cur, -1), -1); }
    if (e.key === 'Home') go(1); if (e.key === 'End') go(C.n);
  });
  var hint = document.querySelector('[data-cv-hint]'); setTimeout(function () { hint.classList.add('gone'); }, 3500);
  var rt; window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { size(); render(); }, 120); });
  size(); render();
})();
