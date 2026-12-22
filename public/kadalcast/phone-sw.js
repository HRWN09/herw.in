/* Keeps KadalCast's phone version working with no signal. It only looks after /kadalcast/phone. */
var CACHE = 'kadalcast-phone-1';
var PAGE = '/kadalcast/phone';
var SHELL = [PAGE, PAGE + '/app.js', PAGE + '/manifest.webmanifest', PAGE + '/icons/icon-192.png'];
var DATA = PAGE + '/data.json';

self.addEventListener('install', function (e) {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(SHELL.concat(DATA)); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (names) {
    return Promise.all(names.filter(function (n) { return n.indexOf('kadalcast-phone-') === 0 && n !== CACHE; }).map(function (n) { return caches.delete(n); }));
  }).then(function () { return self.clients.claim(); }));
});

function keep(path, res) {
  if (!res.ok) return;
  var copy = res.clone();
  caches.open(CACHE).then(function (c) { c.put(path, copy); });
}
function saved(path) { return caches.open(CACHE).then(function (c) { return c.match(path); }); }

/* The forecast: ask the network first, but on a bad link use the saved copy after 4 seconds. */
function forecast(req) {
  return new Promise(function (resolve, reject) {
    var done = false;
    function fallBack(last) {
      saved(DATA).then(function (r) {
        if (done) return;
        if (!r) { if (last) { done = true; reject(new Error('offline')); } return; }
        done = true;
        var h = new Headers(r.headers); h.set('X-Saved-Copy', '1');
        r.blob().then(function (b) { resolve(new Response(b, { status: 200, headers: h })); });
      });
    }
    var timer = setTimeout(function () { fallBack(false); }, 4000);
    fetch(req).then(function (r) {
      clearTimeout(timer); keep(DATA, r);
      if (!done) { done = true; resolve(r); }
    }).catch(function () { clearTimeout(timer); fallBack(true); });
  });
}

self.addEventListener('fetch', function (e) {
  var url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname === DATA) { e.respondWith(forecast(e.request)); return; }
  if (SHELL.indexOf(url.pathname) < 0) return;
  /* The app itself: open from the saved copy at once, and refresh that copy in the background. */
  var fresh = fetch(e.request).then(function (r) { keep(url.pathname, r); return r; });
  e.respondWith(saved(url.pathname).then(function (r) {
    if (!r) return fresh;
    e.waitUntil(fresh.catch(function () {}));
    return r;
  }));
});
