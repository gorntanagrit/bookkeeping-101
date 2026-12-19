(function(){
  var doc = document.getElementById('doc');
  if (!doc) return;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var secs = [].slice.call(doc.querySelectorAll('section.sec'));
  var total = secs.length;
  var navbar = document.querySelector('.navbar'), titleEl = navbar.querySelector('.navtitle'), countEl = navbar.querySelector('.count');
  var progEl = navbar.querySelector('.progress b');
  var drawer = document.getElementById('drawer'), backdrop = document.querySelector('.backdrop'), navBtn = document.querySelector('.navbtn');
  var loadAll = /[?&]all/.test(location.search);
  function each(list, fn){ Array.prototype.forEach.call(list, fn); }
  var T = Object.assign({next: 'Next Step', over: 'Start Over', nextAria: 'Next step, {n} of {m}', overAria: 'Start over', step: 'Step {n} of {m}',
    back: 'Back to the start', fail: '“{x}” didn’t load.', failHint: 'Check your connection, then try again.', retry: 'Try Again', of: 'of'}, window.UI_TEXT || {});
  function fmt(t, o){ return t.replace(/\{(\w+)\}/g, function(_, k){ return o[k]; }); }
  function barH(){ return navbar.getBoundingClientRect().height; }

  // ── animations that start when a block scrolls into view
  var REVEAL = '.stagger, .tacct, .fam5, svg.close, .mtl, table.mx, .flow, .depchart, .hero, .sym';
  var revealIO = ('IntersectionObserver' in window && !reduce) ? new IntersectionObserver(function(entries){
    entries.forEach(function(en){ if (en.isIntersecting) { en.target.classList.add('in'); revealIO.unobserve(en.target); } });
  }, {rootMargin: '0px 0px -6% 0px', threshold: 0.08}) : null;

  // ── build steps inside one part (data-s = appears on step n, data-only = shown only at step n)
  function paint(sec, n, quiet){
    var max = sec._max || 0;
    sec._step = n;
    sec.setAttribute('data-step', n);
    sec.style.setProperty('--p', max ? n / max : 1);
    each(sec.querySelectorAll('[data-s]'), function(el){ var k = +el.getAttribute('data-s'); el.classList.toggle('on', k <= n); el.classList.toggle('now', k === n); });
    each(sec.querySelectorAll('[data-only]'), function(el){ el.classList.toggle('on', el.getAttribute('data-only').split(',').indexOf(String(n)) >= 0); });
    var bar = sec.querySelector('.stepbar');
    if (bar && max) {
      var d = ''; for (var k = 1; k <= max; k++) d += '<i class="' + (k <= n ? 'on' : '') + '"></i>';
      bar.querySelector('.sdots').innerHTML = d;
      var nb = bar.querySelector('.stepnext');
      nb.textContent = n < max ? T.next : T.over;
      nb.setAttribute('aria-label', n < max ? fmt(T.nextAria, {n: n + 1, m: max}) : T.overAria);
      bar.querySelector('.stepall').disabled = n >= max;
      if (!quiet) bar.querySelector('.live').textContent = n ? fmt(T.step, {n: n, m: max}) : T.back;
    }
  }

  function setup(sec){
    each(sec.querySelectorAll('.stagger'), function(c){
      var kids = c.tagName === 'TABLE' ? c.querySelectorAll('tr') : c.children;
      each(kids, function(k, i){ k.style.setProperty('--i', i); });
    });
    each(sec.querySelectorAll(REVEAL), function(t){ if (revealIO) revealIO.observe(t); else t.classList.add('in'); });
    var max = 0; each(sec.querySelectorAll('[data-s]'), function(el){ max = Math.max(max, +el.getAttribute('data-s')); });
    sec._max = max;
    var bar = sec.querySelector('.stepbar');
    if (bar) {
      bar.querySelector('.stepnext').addEventListener('click', function(){ paint(sec, sec._step < max ? sec._step + 1 : 0); });
      bar.querySelector('.stepall').addEventListener('click', function(){ paint(sec, max); });
    }
    paint(sec, loadAll ? 0 : 0, true);
    var sim = sec.querySelector('#sim');
    if (sim && window.initSim) sec._sim = window.initSim(sim, reduce);
    each(sec.querySelectorAll('.opennav'), function(b){ b.addEventListener('click', openNav); });
    each(sec.querySelectorAll('a[href^="#"]'), function(a){ a.addEventListener('click', function(ev){ var k = a.getAttribute('href').slice(1); if (document.getElementById(k)) { ev.preventDefault(); goTo(k); } }); });
  }

  // ── skeleton loading: a part's content is fetched when it comes near the screen
  function skeletonHTML(sec){ return sec._skel || ''; }
  function load(sec){
    if (sec.getAttribute('data-loaded')) return Promise.resolve();
    if (sec._loading) return sec._loading;
    if (!sec._skel) sec._skel = sec.innerHTML;
    sec._loading = fetch(sec.getAttribute('data-src')).then(function(r){
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.text();
    }).then(function(text){
      var above = sec.getBoundingClientRect().bottom <= barH() + 1;  // wholly above what you are reading
      var before = sec.offsetHeight;
      sec.innerHTML = text;
      sec.setAttribute('data-loaded', '1');
      sec.classList.remove('skel-on');
      sec.removeAttribute('aria-busy');
      sec.removeAttribute('aria-label');
      sec.setAttribute('aria-labelledby', 'h-' + sec.id);
      if (above) window.scrollBy(0, sec.offsetHeight - before);  // keep your place
      setup(sec);
      sec._loading = null;
    }).catch(function(){
      sec._loading = null;
      sec.classList.remove('skel-on');
      sec.innerHTML = '<div class="loaderr" role="alert"><p class="le1">' + fmt(T.fail, {x: sec.getAttribute('data-title')}) + '</p>' +
        '<p class="le2">' + T.failHint + '</p><button type="button" class="btn primary retry">' + T.retry + '</button></div>';
      sec.querySelector('.retry').addEventListener('click', function(){ sec.classList.add('skel-on'); sec.innerHTML = skeletonHTML(sec); load(sec); });
    });
    return sec._loading;
  }
  // ── example business: retail / dive / energy. Parts marked data-vary load the chosen business's examples.
  var CTXS = ['retail', 'dive', 'energy'];
  var dirs = JSON.parse(doc.getAttribute('data-dirs') || '{}'), ctxNames = JSON.parse(doc.getAttribute('data-ctxnames') || '{}');
  function readCtx(){
    var m = location.search.match(/[?&]ctx=(\w+)/), c = m ? m[1] : null;
    if (!c) { try { c = localStorage.getItem('bk101.ctx'); } catch (e) {} }
    return CTXS.indexOf(c) >= 0 ? c : 'retail';
  }
  var ctx = readCtx();
  function markCtx(){
    each(document.querySelectorAll('[data-ctx]'), function(b){ var on = b.getAttribute('data-ctx') === ctx; b.setAttribute('aria-checked', on ? 'true' : 'false'); b.classList.toggle('on', on); });
    document.documentElement.setAttribute('data-ctx', ctx);
  }
  function applySrc(){
    var shift = 0, top = barH() + 1;
    secs.forEach(function(sec){
      if (!sec.hasAttribute('data-vary')) return;
      var base = sec.getAttribute('data-src-base');
      sec.setAttribute('data-src', base.replace(/^[^\/]+/, dirs[ctx] || base.split('/')[0]));
      if (sec.getAttribute('data-loaded')) return;
      var hp = sec.getAttribute('data-hp-' + ctx), hd = sec.getAttribute('data-hd-' + ctx);
      var above = sec.getBoundingClientRect().bottom <= top, before = above ? sec.offsetHeight : 0;
      if (hp) sec.style.setProperty('--hp', hp + 'px');
      if (hd) sec.style.setProperty('--hd', hd + 'px');
      if (above) shift += sec.offsetHeight - before;   // placeholders above you change size: keep your place
    });
    if (shift) window.scrollBy(0, shift);
  }
  function reload(sec){
    var src = sec.getAttribute('data-src');
    return fetch(src).then(function(r){ if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); }).then(function(text){
      if (sec.getAttribute('data-src') !== src) return;  // the choice changed again meanwhile
      var above = sec.getBoundingClientRect().bottom <= barH() + 1, before = sec.offsetHeight;
      sec.innerHTML = text;
      if (above) window.scrollBy(0, sec.offsetHeight - before);
      setup(sec);
    }).catch(function(){});
  }
  function setCtx(c){
    if (CTXS.indexOf(c) < 0 || c === ctx) { markCtx(); return; }
    ctx = c;
    try { localStorage.setItem('bk101.ctx', c); } catch (e) {}
    if (history.replaceState) history.replaceState(null, '', location.pathname + (c === 'retail' ? '' : '?ctx=' + c) + location.hash);
    markCtx(); applySrc();
    secs.forEach(function(sec){ if (sec.hasAttribute('data-vary') && sec.getAttribute('data-loaded')) reload(sec); });
    var lv = document.getElementById('ctxlive'); if (lv) lv.textContent = (ctxNames[c] || c);
  }
  document.addEventListener('click', function(ev){ var b = ev.target.closest('[data-ctx]'); if (b) { ev.preventDefault(); setCtx(b.getAttribute('data-ctx')); } });
  document.addEventListener('keydown', function(ev){
    var b = ev.target.closest && ev.target.closest('[role="radiogroup"] [data-ctx]');
    if (!b || (ev.key !== 'ArrowRight' && ev.key !== 'ArrowLeft' && ev.key !== 'ArrowDown' && ev.key !== 'ArrowUp')) return;
    ev.preventDefault(); ev.stopPropagation();
    var list = [].slice.call(b.parentNode.querySelectorAll('[data-ctx]')), i = list.indexOf(b) + ((ev.key === 'ArrowRight' || ev.key === 'ArrowDown') ? 1 : -1);
    var n = list[(i + list.length) % list.length]; n.focus(); setCtx(n.getAttribute('data-ctx'));
  }, true);
  applySrc(); markCtx();

  var loadIO = ('IntersectionObserver' in window) ? new IntersectionObserver(function(entries){
    entries.forEach(function(en){ if (en.isIntersecting) { load(en.target); loadIO.unobserve(en.target); } });
  }, {rootMargin: '1200px 0px 1200px 0px'}) : null;
  secs.forEach(function(sec){
    if (sec.getAttribute('data-loaded')) setup(sec);
    else if (loadIO && !loadAll) loadIO.observe(sec);
  });
  if (loadAll || !loadIO) {
    Promise.all(secs.map(load)).then(function(){ document.documentElement.setAttribute('data-all-loaded', '1'); });
  }

  // ── go to a part (Contents, links, address bar)
  function scrollToSec(sec){ window.scrollTo(0, sec.getBoundingClientRect().top + window.scrollY - barH() + 1); }
  function goTo(key){
    var sec = document.getElementById(key);
    if (!sec) return;
    var i = secs.indexOf(sec), wait = [load(sec)];
    if (secs[i - 1]) wait.push(load(secs[i - 1]));
    scrollToSec(sec);
    Promise.all(wait).then(function(){ scrollToSec(sec); track(); });
    if (history.replaceState) history.replaceState(null, '', '#' + key);
  }

  // ── where am I: title, count, progress line, Contents highlight, address
  var curKey = null, ticking = false;
  function track(){
    ticking = false;
    var line = barH() + window.innerHeight * 0.3, cur = secs[0];
    for (var i = 0; i < secs.length; i++) { if (secs[i].getBoundingClientRect().top <= line) cur = secs[i]; else break; }
    var h = document.documentElement.scrollHeight - window.innerHeight;
    progEl.style.width = (h > 0 ? Math.min(1, window.scrollY / h) * 100 : 0) + '%';
    if (cur.id === curKey) return;
    curKey = cur.id;
    titleEl.textContent = cur.getAttribute('data-title');
    countEl.textContent = cur.getAttribute('data-n') + ' ' + T.of + ' ' + total;
    var dark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    var tc = document.querySelector('meta[name="theme-color"]' + (dark ? '[media*="dark"]' : '[media*="light"]'));
    if (tc) tc.setAttribute('content', cur.getAttribute(dark ? 'data-skyd' : 'data-sky'));
    each(drawer.querySelectorAll('a[data-key]'), function(a){ if (a.getAttribute('data-key') === curKey) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
    if (history.replaceState && window.scrollY > 20) history.replaceState(null, '', '#' + curKey);
  }
  window.addEventListener('scroll', function(){ if (!ticking) { ticking = true; requestAnimationFrame(track); } }, {passive: true});
  window.addEventListener('resize', track);

  // ── Contents drawer (button at the top left)
  var lastFocus = null;
  function trap(ev){
    if (ev.key === 'Escape') { ev.preventDefault(); closeNav(); return; }
    if (ev.key !== 'Tab') return;
    var f = drawer.querySelectorAll('a[href], button'), first = f[0], last = f[f.length - 1];
    if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); last.focus(); }
    else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); }
  }
  function openNav(){
    lastFocus = document.activeElement;
    drawer.hidden = false; backdrop.hidden = false;
    doc.inert = true;
    requestAnimationFrame(function(){ requestAnimationFrame(function(){ document.body.classList.add('nav-open'); }); });
    navBtn.setAttribute('aria-expanded', 'true');
    var cur = drawer.querySelector('[aria-current]');
    if (cur) { drawer.scrollTop = Math.max(0, cur.offsetTop - drawer.clientHeight / 2); cur.focus({preventScroll: true}); }
    else drawer.querySelector('.closenav').focus();
    document.addEventListener('keydown', trap);
  }
  function closeNav(back){
    document.body.classList.remove('nav-open');
    navBtn.setAttribute('aria-expanded', 'false');
    doc.inert = false;
    document.removeEventListener('keydown', trap);
    setTimeout(function(){ drawer.hidden = true; backdrop.hidden = true; }, reduce ? 0 : 260);
    if (back !== false && lastFocus) lastFocus.focus({preventScroll: true});
  }
  each(document.querySelectorAll('.navbar .opennav'), function(b){ b.addEventListener('click', openNav); });
  drawer.querySelector('.closenav').addEventListener('click', function(){ closeNav(); });
  backdrop.addEventListener('click', function(){ closeNav(); });
  each(drawer.querySelectorAll('a[data-key]'), function(a){
    a.addEventListener('click', function(ev){ ev.preventDefault(); closeNav(false); goTo(a.getAttribute('data-key')); var h = document.getElementById('h-' + a.getAttribute('data-key')); });
  });

  // ── keyboard (desktop): arrows step through the current part, then move to the next part
  document.addEventListener('keydown', function(ev){
    if (ev.metaKey || ev.ctrlKey || ev.altKey || ev.shiftKey || document.body.classList.contains('nav-open')) return;
    if (/INPUT|TEXTAREA|SELECT/.test(ev.target.tagName)) return;
    var sec = document.getElementById(curKey || secs[0].id), i = secs.indexOf(sec);
    if (ev.key === 'ArrowRight') { ev.preventDefault(); if (sec._max && sec._step < sec._max) paint(sec, sec._step + 1); else if (secs[i + 1]) goTo(secs[i + 1].id); }
    else if (ev.key === 'ArrowLeft') { ev.preventDefault(); if (sec._max && sec._step > 0) paint(sec, sec._step - 1); else if (secs[i - 1]) goTo(secs[i - 1].id); }
  });

  // the language button keeps your place
  each(document.querySelectorAll('.langbtn, .langlink'), function(a){
    a.addEventListener('click', function(){ a.setAttribute('href', a.getAttribute('href').split(/[?#]/)[0] + (ctx !== 'retail' ? '?ctx=' + ctx : '') + (curKey ? '#' + curKey : '')); });
  });

  // open at the part named in the address (e.g. #dep)
  var start = (location.hash || '').slice(1);
  if (start && document.getElementById(start) && start !== secs[0].id) goTo(start); else track();
})();
