// Shared by the slideshow and the web pages: one debit and one credit per activity, a chip flies from the credit to the debit.
window.initSim = function(root, reduce){
    if (!root) return null;
    var X = Object.assign({balance: 'Balance', assets: 'Assets', liab: 'Liabilities', equity: 'Equity', profit: 'Profit', ok: 'Balanced ✓', bad: 'Not balanced',
      done: 'All thirteen done', doneWhy: 'Every activity was one debit and one credit of the same amount, so the two sides never drifted apart.'}, window.SIM_TEXT || {});
    function each(list, fn){ Array.prototype.forEach.call(list, fn); }
    var acts = JSON.parse(document.getElementById('simdata').textContent).acts;
    var NORMAL = {A: 'dr', L: 'cr', E: 'cr', R: 'cr', X: 'dr'};
    var done = {}, busy = false, playing = false, sb = root;
    var fx = document.createElement('div'); fx.className = 'simfx'; sb.appendChild(fx);
    var entry = root.querySelector('.simentry'), first = entry.innerHTML;
    function col(f){ return root.querySelector('.sc[data-f="' + f + '"]'); }
    function fmt(v){ return Math.abs(v).toLocaleString('en-US'); }
    function line(f, side, acct, amt, pending){
      var d = document.createElement('div'); d.className = 'sl' + (pending ? ' pending' : ' flash');
      d.innerHTML = '<span>' + acct + '</span><b>' + fmt(amt) + '</b>';
      col(f).querySelector(side === 'dr' ? '.sdr' : '.scr').appendChild(d); return d;
    }
    function totals(){
      var t = {A: 0, L: 0, E: 0, R: 0, X: 0};
      acts.forEach(function(a, i){ if (!done[i]) return;
        t[a.dr[0]] += NORMAL[a.dr[0]] === 'dr' ? a.amt : -a.amt;
        t[a.cr[0]] += NORMAL[a.cr[0]] === 'cr' ? a.amt : -a.amt; });
      return t;
    }
    function render(){
      var t = totals();
      Object.keys(t).forEach(function(f){
        var v = t[f], side = v === 0 ? '' : ((v > 0) === (NORMAL[f] === 'dr') ? 'Dr ' : 'Cr ');
        col(f).querySelector('.sbal').innerHTML = X.balance + ' <b>' + side + fmt(v) + '</b>';
      });
      var A = t.A, L = t.L, E = t.E, P = t.R - t.X, right = L + E + P, max = Math.max(200000, A, L + E + Math.max(P, 0));
      var w = function(v){ return Math.max(v, 0) / max * 100 + '%'; };
      root.querySelector('.ba').style.width = w(A);
      root.querySelector('.bl').style.width = w(L);
      root.querySelector('.be').style.width = w(E + Math.min(P, 0));
      root.querySelector('.bp').style.width = w(P);
      root.querySelector('.va').textContent = fmt(A);
      root.querySelector('.vr').textContent = fmt(right);
      root.querySelector('.eqtext').innerHTML = X.assets + ' ' + fmt(A) + ' = ' + X.liab + ' ' + fmt(L) + ' + ' + X.equity + ' ' + fmt(E) + ' + ' + X.profit + ' ' + (P < 0 ? '−' : '') + fmt(P) +
        (Object.keys(done).length ? (A === right ? ' <span class="ok">' + X.ok + '</span>' : ' <span class="ok">' + X.bad + '</span>') : '');
    }
    function say(i){
      var a = acts[i];
      entry.innerHTML = '<span class="k">' + (i + 1) + ' · ' + a.label + '</span><b>Dr</b> ' + a.dr[1] + ' ' + fmt(a.amt) +
        ' &nbsp;/&nbsp; <b>Cr</b> ' + a.cr[1] + ' ' + fmt(a.amt) + '<span class="why">' + a.why + '</span>';
    }
    function run(i, instant, cb){
      if (done[i] || busy) { if (cb) cb(); return; }
      var a = acts[i];
      done[i] = true; root.querySelector('.simbtns button[data-i="' + i + '"]').classList.add('done'); say(i);
      if (instant || reduce) { line(a.cr[0], 'cr', a.cr[1], a.amt); line(a.dr[0], 'dr', a.dr[1], a.amt); render(); if (cb) cb(); return; }
      busy = true;
      var cc = col(a.cr[0]), dc = col(a.dr[0]); cc.classList.add('hot'); dc.classList.add('hot');
      var src = line(a.cr[0], 'cr', a.cr[1], a.amt), dst = line(a.dr[0], 'dr', a.dr[1], a.amt, true);
      var box = sb.getBoundingClientRect(), k = box.width / sb.offsetWidth;
      var r1 = src.getBoundingClientRect(), r2 = dst.getBoundingClientRect();
      var x1 = (r1.left - box.left) / k, y1 = (r1.top - box.top) / k, x2 = (r2.left - box.left) / k, y2 = (r2.top - box.top) / k;
      var chip = document.createElement('div'); chip.className = 'simchip'; chip.textContent = fmt(a.amt);
      chip.style.left = x1 + 'px'; chip.style.top = y1 + 'px'; fx.appendChild(chip);
      requestAnimationFrame(function(){ requestAnimationFrame(function(){ chip.style.transform = 'translate(' + (x2 - x1) + 'px,' + (y2 - y1) + 'px)'; }); });
      setTimeout(function(){
        dst.classList.remove('pending'); dst.classList.add('flash'); chip.remove(); render();
        setTimeout(function(){ cc.classList.remove('hot'); dc.classList.remove('hot'); busy = false; if (cb) cb(); }, 380);
      }, 1000);
    }
    function reset(){
      playing = false; done = {};
      each(root.querySelectorAll('.sdr, .scr'), function(e){ e.innerHTML = ''; });
      each(root.querySelectorAll('.simbtns button'), function(b){ b.classList.remove('done'); });
      entry.innerHTML = first; render();
    }
    function finish(){
      if (Object.keys(done).length === acts.length) {
        var t = totals();
        entry.innerHTML = '<span class="k">' + X.done + '</span>' + X.assets + ' ' + fmt(t.A) + ' = ' + X.liab + ' ' + fmt(t.L) + ' + ' + X.equity + ' ' + fmt(t.E) + ' + ' + X.profit + ' ' + fmt(t.R - t.X) +
          '<span class="why">' + X.doneWhy + '</span>';
      }
    }
    function playAll(){
      if (playing) return; playing = true; var i = 0;
      (function nxt(){ while (i < acts.length && done[i]) i++; if (i >= acts.length || !playing) { playing = false; finish(); return; } run(i, false, function(){ setTimeout(nxt, 700); }); })();
    }
    root.addEventListener('click', function(ev){
      var b = ev.target.closest('button'); if (!b) return; ev.stopPropagation();
      if (b.hasAttribute('data-i')) { if (!playing) run(+b.getAttribute('data-i'), false, finish); }
      else if (b.classList.contains('play')) playAll();
      else if (b.classList.contains('reset')) reset();
    });
    render();
    return { fillAll: function(){ playing = false; busy = false; acts.forEach(function(_, i){ run(i, true); }); finish(); } };
};
