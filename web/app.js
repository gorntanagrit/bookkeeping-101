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
    back: 'Back to the start', fail: '“{x}” didn’t load.', failHint: 'Check your connection, then try again.', retry: 'Try Again', of: 'of', updated: 'New version ready.', reload: 'Reload', dismiss: 'Dismiss', cont: 'Continue: Part {n} · {t}'}, window.UI_TEXT || {});
  function fmt(t, o){ return t.replace(/\{(\w+)\}/g, function(_, k){ return o[k]; }); }
  function barH(){ return navbar.getBoundingClientRect().height; }

  // ── animations that start when a block scrolls into view
  var REVEAL = '.stagger, .tacct, .fam5, svg.close, .mtl, table.mx, .flow, .depchart, .hero, .sym';
  var revealIO = ('IntersectionObserver' in window && !reduce) ? new IntersectionObserver(function(entries){
    entries.forEach(function(en){ if (en.isIntersecting) { en.target.classList.add('in'); revealIO.unobserve(en.target); } });
  }, {rootMargin: '0px 0px -6% 0px', threshold: 0.08}) : null;

  // ── battery: loops (symbols, stars, the sun) run only in parts on screen
  if ('IntersectionObserver' in window) {
    document.documentElement.classList.add('pz');
    var visIO = new IntersectionObserver(function(entries){ entries.forEach(function(en){ en.target.classList.toggle('vis', en.isIntersecting); if (en.isIntersecting && en.target.getAttribute('data-loaded')) fitWide(en.target); }); }, {rootMargin: '80px 0px'});
    secs.forEach(function(sec){ visIO.observe(sec); });
  }

  // ── symbols: tap or hover to replay the little animation (it plays once on its own)
  function replaySym(el){ if (reduce || !el.classList.contains('in')) return; el.classList.remove('in'); void el.offsetWidth; el.classList.add('in'); }
  doc.addEventListener('click', function(ev){ var s = ev.target.closest && ev.target.closest('.sym'); if (s) replaySym(s); });
  doc.addEventListener('pointerover', function(ev){
    if (ev.pointerType !== 'mouse') return;
    var s = ev.target.closest && ev.target.closest('.sym'); if (!s || s._hov) return;
    s._hov = true; replaySym(s);
    s.addEventListener('pointerleave', function off(){ s._hov = false; s.removeEventListener('pointerleave', off); });
  });

  // ── build steps inside one part (data-s = appears on step n, data-only = shown only at step n)
  function paint(sec, n, quiet){
    var max = sec._max || 0, prev = sec._step || 0;
    sec._step = n;
    sec.setAttribute('data-step', n);
    sec.style.setProperty('--p', max ? n / max : 1);
    var cascade = !quiet && !reduce && n - prev > 1;   // Show All: a quick cascade instead of everything at once
    each(sec.querySelectorAll('[data-s]'), function(el){
      var k = +el.getAttribute('data-s');
      el.style.transitionDelay = cascade && k > prev && k <= n ? ((k - prev - 1) * 70) + 'ms' : '';
      el.classList.toggle('on', k <= n); el.classList.toggle('now', k === n);
      if (!quiet && k === n) { el.classList.remove('cue'); void el.offsetWidth; el.classList.add('cue'); setTimeout(function(){ el.classList.remove('cue'); }, 1300); }   // the wash follows a tap only
    });
    each(sec.querySelectorAll('[data-only]'), function(el){ el.classList.toggle('on', el.getAttribute('data-only').split(',').indexOf(String(n)) >= 0); });
    var bar = sec.querySelector('.stepbar');
    if (bar && max) {
      var d = ''; for (var k = 1; k <= max; k++) d += '<i class="' + (k <= n ? 'on' : '') + '"></i>';
      bar.querySelector('.sdots').innerHTML = d;
      var sc = bar.querySelector('.scount'); if (sc) sc.textContent = n + '/' + max;
      var nb = bar.querySelector('.stepnext');
      nb.textContent = n < max ? T.next : T.over;
      nb.classList.toggle('over', n >= max);   // Start Over looks secondary, so tapping on doesn't reset by surprise
      nb.setAttribute('aria-label', n < max ? fmt(T.nextAria, {n: n + 1, m: max}) : T.overAria);
      bar.querySelector('.stepall').disabled = n >= max;
      if (!quiet) {
        var now = sec.querySelector('.now'), what = now ? (now.innerText || now.textContent).replace(/\s+/g, ' ').trim().slice(0, 140) : '';
        bar.querySelector('.live').textContent = n ? fmt(T.step, {n: n, m: max}) + (what ? ' · ' + what : '') : T.back;
      }
    }
  }
  // after Next Step, bring the new item into view if it is hidden under the bars or below the screen
  function showNew(sec){
    var now = sec.querySelector('.now'); if (!now) return;
    var r = now.getBoundingClientRect(), bar = sec.querySelector('.stepbar'), top = bar ? bar.getBoundingClientRect().bottom + 12 : barH() + 12;
    if (r.height === 0 || (r.top >= top && r.bottom <= window.innerHeight - 12)) return;
    var y = window.scrollY + r.top - top;
    if (r.top >= top && r.height < window.innerHeight - top) y = window.scrollY + r.bottom - window.innerHeight + 24;   // below: scroll just enough
    window.scrollTo({top: y, behavior: reduce ? 'auto' : 'smooth'});
  }

  function setup(sec){
    each(sec.querySelectorAll('.stagger'), function(c){
      var kids = c.tagName === 'TABLE' ? c.querySelectorAll('tr') : c.children;
      each(kids, function(k, i){ k.style.setProperty('--i', i); });
    });
    each(sec.querySelectorAll(REVEAL), function(t){ if (revealIO && !sec._settled) revealIO.observe(t); else t.classList.add('in'); });   // a reloaded part arrives settled
    var max = 0; each(sec.querySelectorAll('[data-s]'), function(el){ max = Math.max(max, +el.getAttribute('data-s')); });
    sec._max = max;
    var bar = sec.querySelector('.stepbar');
    if (bar) {
      bar.querySelector('.stepnext').addEventListener('click', function(){ var fwd = sec._step < max; paint(sec, fwd ? sec._step + 1 : 0); if (fwd) showNew(sec); });
      bar.querySelector('.stepall').addEventListener('click', function(){ paint(sec, max); bar.querySelector('.stepnext').focus({preventScroll: true}); });   // Show All disables itself: keep focus in the bar
    }
    paint(sec, Math.min(sec._keepStep || 0, max), true); sec._keepStep = 0;   // a business switch keeps the step you were on
    fitWide(sec);
    var sim = sec.querySelector('#simbox');
    if (sim && window.initSim) sec._sim = window.initSim(sim, reduce);
    each(sec.querySelectorAll('.opennav'), function(b){ b.addEventListener('click', openNav); });
    each(sec.querySelectorAll('a[href^="#"]'), function(a){ a.addEventListener('click', function(ev){ var k = a.getAttribute('href').slice(1); if (document.getElementById(k)) { ev.preventDefault(); goTo(k, true); } }); });
  }

  // ── a block wider than the page (big text, long numbers) scrolls sideways instead of being cut off
  function fitWide(sec){
    var c = sec.querySelector('.content'); if (!c) return;
    each(c.children, function(el){
      if (el.classList.contains('stepbar')) return;
      el.classList.remove('xscroll'); el.removeAttribute('tabindex');
      if (el.scrollWidth > el.clientWidth + 2) { el.classList.add('xscroll'); el.setAttribute('tabindex', '0'); }   // focusable so keyboards can scroll it
    });
  }
  var fitT = null;
  function refit(){ clearTimeout(fitT); fitT = setTimeout(function(){ secs.forEach(function(s){ if (s.getAttribute('data-loaded')) fitWide(s); }); }, 250); }
  window.addEventListener('resize', refit);
  if (document.fonts) { document.fonts.ready.then(refit); document.fonts.addEventListener && document.fonts.addEventListener('loadingdone', refit); }   // Thai web fonts are wider than the fallback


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
    each(document.querySelectorAll('button[data-ctx]'), function(b){ var on = b.getAttribute('data-ctx') === ctx; b.setAttribute('aria-checked', on ? 'true' : 'false'); b.classList.toggle('on', on); b.tabIndex = on ? 0 : -1; });   // one Tab stop per group; arrows move
    document.documentElement.setAttribute('data-biz', ctx);   // not data-ctx: that would make every click look like a business button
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
      sec._keepStep = sec._step || 0; sec._settled = true; sec.classList.add('settled');   // no replay of entrance animations
      sec.innerHTML = text;
      if (above) window.scrollBy(0, sec.offsetHeight - before);
      setup(sec);
      if (!reduce) { sec.classList.remove('swapin'); void sec.offsetWidth; sec.classList.add('swapin'); }   // a short crossfade instead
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
    keepOffline();
  }
  document.addEventListener('click', function(ev){ var b = ev.target.closest('button[data-ctx]'); if (b) { ev.preventDefault(); setCtx(b.getAttribute('data-ctx')); } });
  // the "Example business: … Change" label on each part opens Contents at the business switch
  document.addEventListener('click', function(ev){
    if (!ev.target.closest('.ctxbtn')) return;
    openNav();
    requestAnimationFrame(function(){ var on = drawer.querySelector('.seg [aria-checked="true"]'); if (on) { drawer.scrollTop = 0; on.focus({preventScroll: true}); } });
  });
  document.addEventListener('keydown', function(ev){
    var b = ev.target.closest && ev.target.closest('[role="radiogroup"] [data-ctx]');
    if (!b || (ev.key !== 'ArrowRight' && ev.key !== 'ArrowLeft' && ev.key !== 'ArrowDown' && ev.key !== 'ArrowUp')) return;
    ev.preventDefault(); ev.stopPropagation();
    var list = [].slice.call(b.parentNode.querySelectorAll('button[data-ctx]')), i = list.indexOf(b) + ((ev.key === 'ArrowRight' || ev.key === 'ArrowDown') ? 1 : -1);
    var n = list[(i + list.length) % list.length]; n.focus(); setCtx(n.getAttribute('data-ctx'));
  }, true);
  applySrc(); markCtx();
  // with the offline copy active, fetch the chosen business's parts in idle time so they work offline too
  function keepOffline(){
    if (ctx === 'retail' || !('serviceWorker' in navigator) || !navigator.serviceWorker.controller) return;
    var list = secs.filter(function(s){ return s.hasAttribute('data-vary'); }).map(function(s){ return s.getAttribute('data-src'); });
    var idle = window.requestIdleCallback || function(f){ return setTimeout(f, 400); };
    (function next(){ if (!list.length) return; var u = list.shift(); idle(function(){ fetch(u).catch(function(){}).then(next); }); })();
  }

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

  // ── skip link: move focus into the content (the plain #doc jump is unreliable with the sticky bar)
  var skip = document.querySelector('.skip');
  if (skip) skip.addEventListener('click', function(ev){ ev.preventDefault(); var cur = document.getElementById(curKey || secs[0].id); focusHead(cur); });

  // ── keyboard: when focus enters a part, load the next two so Tab never runs out of loaded content
  doc.addEventListener('focusin', function(ev){
    var sec = ev.target.closest && ev.target.closest('section.sec'), i = secs.indexOf(sec);
    if (i >= 0) { if (secs[i + 1]) load(secs[i + 1]); if (secs[i + 2]) load(secs[i + 2]); }
  });

  // ── go to a part (Contents, links, address bar)
  function scrollToSec(sec){ window.scrollTo(0, sec.getBoundingClientRect().top + window.scrollY - barH() + 1); }
  function focusHead(sec){   // keyboard and VoiceOver users continue from the part they chose
    var h = document.getElementById('h-' + sec.id) || sec;
    if (!h.hasAttribute('tabindex')) h.setAttribute('tabindex', '-1');
    h.focus({preventScroll: true});
  }
  function goTo(key, focus){
    var sec = document.getElementById(key);
    if (!sec) return;
    var i = secs.indexOf(sec), wait = [load(sec)];
    if (secs[i - 1]) wait.push(load(secs[i - 1]));
    scrollToSec(sec);
    Promise.all(wait).then(function(){ scrollToSec(sec); track(); if (focus) focusHead(sec); });
    if (history.replaceState) history.replaceState(null, '', '#' + key);
  }

  // ── where am I: title, count, progress line, Contents highlight, address
  var curKey = null, ticking = false;
  function track(){
    ticking = false;
    var line = barH() + window.innerHeight * 0.3, cur = secs[0];
    for (var i = 0; i < secs.length; i++) { if (secs[i].getBoundingClientRect().top <= line) cur = secs[i]; else break; }
    var h = document.documentElement.scrollHeight - window.innerHeight;
    progEl.style.transform = 'scaleX(' + (h > 0 ? Math.min(1, window.scrollY / h) : 0) + ')';
    if (cur.id === curKey) return;
    curKey = cur.id;
    titleEl.textContent = cur.getAttribute('data-title');
    if (cur !== secs[0]) { try { localStorage.setItem('bk101.last', cur.id); } catch (e) {} }   // the cover offers to continue here next time
    countEl.innerHTML = cur.getAttribute('data-n') + '<span class="cof"> ' + T.of + ' </span><span class="csl">/</span>' + total;
    var dark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    var tc = document.querySelector('meta[name="theme-color"]' + (dark ? '[media*="dark"]' : '[media*="light"]'));
    if (tc) tc.setAttribute('content', cur.getAttribute(dark ? 'data-skyd' : 'data-sky'));
    each(drawer.querySelectorAll('a[data-key]'), function(a){ if (a.getAttribute('data-key') === curKey) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
    if (history.replaceState && window.scrollY > 20) history.replaceState(null, '', '#' + curKey);
  }
  // ── keep your place when the window is resized or the phone is rotated: remember the part and how far into it you are
  var anchor = null, resizing = false;
  function saveAnchor(){
    if (resizing) return;
    var line = barH() + 1;
    for (var i = 0; i < secs.length; i++) { var r = secs[i].getBoundingClientRect(); if (r.bottom > line) { anchor = {sec: secs[i], frac: (line - r.top) / Math.max(1, r.height)}; return; } }
  }
  var lastW = window.innerWidth;
  window.addEventListener('scroll', function(){ if (!resizing && window.innerWidth === lastW) saveAnchor(); if (!ticking) { ticking = true; requestAnimationFrame(track); } }, {passive: true});
  window.addEventListener('resize', function(){
    if (window.innerWidth === lastW) { track(); return; }   // height-only changes (iOS toolbars) need nothing
    lastW = window.innerWidth;
    if (!anchor) { track(); return; }
    resizing = true;
    var a = anchor;
    function restore(){ var r = a.sec.getBoundingClientRect(); window.scrollTo(0, window.scrollY + r.top + a.frac * r.height - barH() - 1); }
    clearTimeout(window.__bkRz);
    requestAnimationFrame(restore);
    window.__bkRz = setTimeout(function(){ restore(); resizing = false; saveAnchor(); track(); }, 400);   // again once late layout settles
  });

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
    a.addEventListener('click', function(ev){ ev.preventDefault(); closeNav(false); goTo(a.getAttribute('data-key'), true); });
  });

  // ── keyboard (desktop): arrows step through the current part, then move to the next part
  document.addEventListener('keydown', function(ev){
    if (ev.metaKey || ev.ctrlKey || ev.altKey || ev.shiftKey || document.body.classList.contains('nav-open')) return;
    if (/INPUT|TEXTAREA|SELECT/.test(ev.target.tagName)) return;
    var sec = document.getElementById(curKey || secs[0].id), i = secs.indexOf(sec);
    if (ev.key === 'ArrowRight') { ev.preventDefault(); if (sec._max && sec._step < sec._max) { paint(sec, sec._step + 1); showNew(sec); } else if (secs[i + 1]) goTo(secs[i + 1].id, true); }
    else if (ev.key === 'ArrowLeft') { ev.preventDefault(); if (sec._max && sec._step > 0) paint(sec, sec._step - 1); else if (secs[i - 1]) goTo(secs[i - 1].id, true); }
  });

  // the language button keeps your place
  each(document.querySelectorAll('.langbtn, .langlink'), function(a){
    a.addEventListener('click', function(){ a.setAttribute('href', a.getAttribute('href').split(/[?#]/)[0] + (ctx !== 'retail' ? '?ctx=' + ctx : '') + (curKey ? '#' + curKey : '')); });
  });

  // ── offline copy (https or localhost only). When a newer build takes over, offer a reload; no timer, it stays until used.
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) && !loadAll) {
    var hadSW = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js').catch(function(){});
    if (hadSW) keepOffline();
    navigator.serviceWorker.addEventListener('controllerchange', function(){
      if (!hadSW) { hadSW = true; keepOffline(); return; }
      if (document.querySelector('.updbar')) return;
      var bar = document.createElement('div'); bar.className = 'updbar'; bar.setAttribute('role', 'status');
      bar.innerHTML = '<span>' + T.updated + '</span><button type="button" class="btn primary">' + T.reload + '</button><button type="button" class="updx" aria-label="' + T.dismiss + '">×</button>';
      bar.querySelector('.primary').addEventListener('click', function(){ location.reload(); });
      bar.querySelector('.updx').addEventListener('click', function(){ bar.remove(); });
      document.body.appendChild(bar);
    });
  }

  // ── "How to use": once on the first visit; OK (or Esc, or a tap outside) closes it for good; Contents › How to Use reopens it
  var help = document.getElementById('help'), helpBack = null;
  function helpSeen(){ try { localStorage.setItem('bk101.help', '1'); } catch (e) {} }
  function openHelp(back){
    if (!help || help.open) return;
    helpBack = back || document.activeElement;
    if (help.showModal) help.showModal(); else help.setAttribute('open', '');
    help.querySelector('.helpbody').scrollTop = 0;
    help.querySelector('.helpok').focus({preventScroll: true});
  }
  function closeHelp(){ helpSeen(); if (help.close) help.close(); else { help.removeAttribute('open'); help.dispatchEvent(new Event('close')); } }
  if (help) {
    help.querySelector('.helpok').addEventListener('click', closeHelp);
    help.addEventListener('cancel', helpSeen);                                  // Esc
    help.addEventListener('click', function(ev){ if (ev.target === help) closeHelp(); });   // tap on the dimmed page
    help.addEventListener('close', function(){ if (helpBack && helpBack.focus) helpBack.focus({preventScroll: true}); helpBack = null; });
    each(document.querySelectorAll('.openhelp'), function(b){ b.addEventListener('click', function(){ closeNav(false); setTimeout(function(){ openHelp(navBtn); }, reduce ? 0 : 280); }); });
    var seen = null; try { seen = localStorage.getItem('bk101.help'); } catch (e) {}
    if (!seen && !loadAll) setTimeout(function(){ openHelp(); }, 600);
  }

  // open at the part named in the address (e.g. #dep)
  var start = (location.hash || '').slice(1);
  // no part named: if you have read before, the cover's main button continues where you stopped
  if (!start) {
    var last = null; try { last = localStorage.getItem('bk101.last'); } catch (e) {}
    var ls = last && document.getElementById(last), ctas = document.querySelector('#' + secs[0].id + ' .ctas');
    if (ls && ls !== secs[0] && secs.indexOf(ls) > 1 && ctas) {
      var go = document.createElement('a'); go.className = 'btn primary cont'; go.href = '#' + last;
      go.textContent = fmt(T.cont, {n: ls.getAttribute('data-n'), t: ls.getAttribute('data-title')});
      go.addEventListener('click', function(ev){ ev.preventDefault(); goTo(last, true); });
      var st = ctas.querySelector('.btn.primary'); if (st) st.classList.remove('primary');
      ctas.insertBefore(go, ctas.firstChild);
    }
  }
  if (start && document.getElementById(start) && start !== secs[0].id) goTo(start); else track();
})();
