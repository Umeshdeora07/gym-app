/* Gymzaro — keeps the app's files on the phone, so it opens even without internet.
   Files come from the internet when it's there, so changes show at once, and from the saved copy when it isn't.
   The gym's data never passes through here: it's kept in the browser's own storage, and Gymzaro online
   (check-ins sent with the gym's QR) is always asked directly. */
const CACHE = 'gymzaro-v1';
const FILES = ['./', './index.html', './css/style.css', './js/vendor/qrcode.js', './js/vendor/jsQR.js', './js/store.js', './js/ui.js', './js/config.js',
  './js/cloud.js', './js/scan.js', './js/goal.js', './js/train.js', './js/home.js', './js/owner.js', './js/member.js', './js/page.js', './js/main.js',
  './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png'];

self.addEventListener('install', (e) => {
  // One missing file shouldn't stop the rest from being saved.
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(FILES.map((f) => c.add(f).catch(() => null)))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const url = new URL(r.url);
  const fonts = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (url.origin !== self.location.origin && !fonts) return;
  const saved = () => caches.match(r, { ignoreSearch: true }).then((hit) => hit || (r.mode === 'navigate' ? caches.match('./index.html') : null));
  const net = fetch(r).then((res) => {
    if (res && (res.ok || res.type === 'opaque')) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(r, copy)).catch(() => {}); }
    return res;
  });
  e.respondWith(new Promise((done) => {
    let sent = false;
    const give = (res) => { if (res && !sent) { sent = true; done(res); } };
    // On a slow connection, wait up to 4 seconds before opening the saved copy.
    const slow = setTimeout(() => saved().then(give), 4000);
    net.then((res) => { clearTimeout(slow); give(res); }, () => { clearTimeout(slow); saved().then((res) => give(res || Response.error())); });
  }));
});
