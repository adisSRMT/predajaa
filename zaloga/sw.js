// Service worker: shrani aplikacijo v telefon, da se odpre tudi brez signala.
// Aplikacija je v mapi /zaloga/ repozitorija predajaa; logotipi ustanov so v korenu repozitorija, ikone aplikacije pa v mapi zaloga.
const CACHE = 'zaloga-v4';
const CORE = ['./', 'index.html', 'app.css', 'app.js', 'logika.js', 'store.js', 'config.js', 'manifest.webmanifest',
  'icon.svg', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'favicon-32.png', 'apple-touch-icon.png',
  '../logo-zd.png', '../logo-zd-light.png', '../logo-nmp.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(CORE); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k.indexOf('zaloga-') === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var r = e.request;
  if (r.method !== 'GET') return;
  var u = new URL(r.url);
  var same = u.origin === self.location.origin && (u.pathname.indexOf('/zaloga/') >= 0 || /\.(png|svg)$/.test(u.pathname));
  var sdk = u.hostname === 'www.gstatic.com' && u.pathname.indexOf('/firebasejs/') === 0;
  if (!same && !sdk) return;            // promet do baze gre mimo
  if (sdk) {                            // Firebase knjižnice: najprej iz telefona
    e.respondWith(caches.match(r).then(function (m) {
      return m || fetch(r).then(function (res) {
        var c = res.clone(); caches.open(CACHE).then(function (x) { x.put(r, c); }); return res;
      });
    }));
    return;
  }
  // Datoteke aplikacije: najprej omrežje (da dobiš posodobitve), sicer iz telefona
  e.respondWith(fetch(r).then(function (res) {
    if (res.ok) { var c = res.clone(); caches.open(CACHE).then(function (x) { x.put(r, c); }); }
    return res;
  }).catch(function () {
    return caches.match(r).then(function (m) {
      return m || (r.mode === 'navigate' ? caches.match('index.html') : null) || Response.error();
    });
  }));
});
// Aplikacija lahko zaprosi za obnovitev predpomnjenih datotek (npr. ce jih je pocistil drug service worker).
self.addEventListener('message', function (e) {
  if (e.data !== 'obnovi') return;
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(CORE.map(function (u) {
      return fetch(u).then(function (res) { if (res && res.ok) return c.put(u, res); }).catch(function () { });
    }));
  }));
});
