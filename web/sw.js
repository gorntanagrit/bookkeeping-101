// Offline copy of Bookkeeping 101 (written by web.py; VERSION changes with every build, which replaces the old copy).
// Everything is served from the device first; a new build installs in the background and the page offers a reload.
const VERSION = 'bk101-6a06fb7a41';
const PRECACHE = ["app.css", "app.js", "components.css", "fonts/LICENSE.txt", "fonts/noto-sans-thai-var.woff2", "fonts/prompt-300.woff2", "fonts/prompt-400.woff2", "fonts/prompt-500.woff2", "icon-180.png", "icon-512.png", "img/moon.svg", "index-th.html", "index.html", "manifest.webmanifest", "s-th/02-today.html", "s-th/03-rules.html", "s-th/04-law.html", "s-th/05-eq.html", "s-th/06-tacc.html", "s-th/07-fam.html", "s-th/08-fam1.html", "s-th/09-fam2.html", "s-th/10-fam3.html", "s-th/11-fam4.html", "s-th/12-fam5.html", "s-th/13-mx.html", "s-th/14-acts.html", "s-th/15-sim.html", "s-th/16-cycle.html", "s-th/17-docs.html", "s-th/18-journal.html", "s-th/19-tb.html", "s-th/20-vat.html", "s-th/21-wht.html", "s-th/22-cal.html", "s-th/23-why.html", "s-th/24-four.html", "s-th/25-dep.html", "s-th/26-what.html", "s-th/27-flow.html", "s-th/28-clean.html", "s-th/29-soft.html", "s-th/30-mist.html", "s-th/31-prac.html", "s-th/32-ans.html", "s-th/33-ebitda.html", "s-th/34-cash.html", "s-th/35-keep.html", "s/02-today.html", "s/03-rules.html", "s/04-law.html", "s/05-eq.html", "s/06-tacc.html", "s/07-fam.html", "s/08-fam1.html", "s/09-fam2.html", "s/10-fam3.html", "s/11-fam4.html", "s/12-fam5.html", "s/13-mx.html", "s/14-acts.html", "s/15-sim.html", "s/16-cycle.html", "s/17-docs.html", "s/18-journal.html", "s/19-tb.html", "s/20-vat.html", "s/21-wht.html", "s/22-cal.html", "s/23-why.html", "s/24-four.html", "s/25-dep.html", "s/26-what.html", "s/27-flow.html", "s/28-clean.html", "s/29-soft.html", "s/30-mist.html", "s/31-prac.html", "s/32-ans.html", "s/33-ebitda.html", "s/34-cash.html", "s/35-keep.html", "sim.js"];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('bk101-') && k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  let path = url.pathname;
  if (path.endsWith('/')) path += 'index.html';
  e.respondWith(caches.open(VERSION).then(c => c.match(path).then(hit => hit || fetch(req).then(res => {
    if (res.ok && res.type === 'basic') c.put(path, res.clone());
    return res;
  }).catch(() => req.mode === 'navigate' ? c.match(new URL('index.html', self.registration.scope).pathname) : Response.error()))));
});
