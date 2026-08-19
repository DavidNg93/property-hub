/* Property Hub — service worker
   Tugasnya: menyimpan salinan aplikasi di HP, supaya tetap bisa dibuka
   walau sedang tidak ada internet. Tidak menyentuh data listing/klien
   (data itu ada di penyimpanan browser, terpisah dari cache ini). */

var VERSION = 'ph-v1';
var SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(VERSION).then(function (c) {
      return Promise.all(SHELL.map(function (u) {
        return c.add(new Request(u, { cache: 'reload' })).catch(function () {});
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        return k === VERSION ? null : caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

function cacheable(url) {
  return url.indexOf(self.location.origin) === 0 ||
         url.indexOf('fonts.googleapis.com') > -1 ||
         url.indexOf('fonts.gstatic.com') > -1;
}

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;

  // Halaman: coba jaringan dulu supaya pembaruan cepat masuk,
  // kalau gagal (offline) pakai salinan yang tersimpan.
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then(function (r) {
        var cp = r.clone();
        caches.open(VERSION).then(function (c) { c.put('./index.html', cp); });
        return r;
      }).catch(function () {
        return caches.match('./index.html').then(function (hit) {
          return hit || caches.match('./');
        });
      })
    );
    return;
  }

  // Sisanya: pakai salinan dulu biar instan, sambil disegarkan diam-diam.
  e.respondWith(
    caches.match(req).then(function (hit) {
      var net = fetch(req).then(function (r) {
        if (r && (r.ok || r.type === 'opaque') && cacheable(req.url)) {
          var cp = r.clone();
          caches.open(VERSION).then(function (c) { c.put(req, cp); });
        }
        return r;
      }).catch(function () { return hit; });
      return hit || net;
    })
  );
});
