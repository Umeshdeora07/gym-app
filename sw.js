/* Gymzaro — keeps the app's files on the phone, so it opens fast, and even without internet.
   Each version's files are kept on the phone and opened from there. Only this small file is checked online each
   time, so the website uses very little of the hosting plan's free allowance.
   To publish a new version, change VERSION below. Each phone then fetches the new files once, in the background,
   and uses them from the next time Gymzaro is opened. Until every file of the new version has arrived, the phone
   keeps using the version it has. (netlify.toml publishes the website only when this file changes.)
   The gym's data never passes through here: it's kept in the browser's own storage, and Gymzaro online
   (QR check-ins, and the gym's data with an owner login) is always asked directly. */
const VERSION = 'gymzaro-v18';
const CACHE = VERSION;
const FILES = ['./index.html', './css/style.css', './js/vendor/qrcode.js', './js/vendor/jsQR.js', './js/store.js', './js/ui.js', './js/config.js',
  './js/bill.js', './js/cloud.js', './js/sync.js', './js/scan.js', './js/goal.js', './js/train.js', './js/home.js', './js/plan.js', './js/owner.js', './js/member.js', './js/page.js', './js/main.js',
  './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png'];

// A copy that can be kept and used to open the app. (A copy that came through a redirect can't be used to open a page.)
const keepable = (res) => (res.redirected
  ? res.blob().then((body) => new Response(body, { status: res.status, statusText: res.statusText, headers: res.headers }))
  : Promise.resolve(res));

self.addEventListener('install', (e) => {
  // Every file is checked with the website, not taken from the browser's short-term copies. Only when all of them
  // have arrived are they kept; if one can't be fetched, the phone keeps its version and tries again next time.
  e.waitUntil(Promise.all(FILES.map((f) => fetch(new Request(f, { cache: 'no-cache' })).then((res) => {
    if (!res.ok) throw new Error('Could not fetch ' + f);
    return keepable(res).then((copy) => [f, copy]);
  })))
    .then((got) => caches.open(CACHE).then((c) => Promise.all(got.map(([f, copy]) => c.put(f, copy)))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  // The new version is in place: remove the files of older versions.
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const url = new URL(r.url);
  const fonts = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (url.origin !== self.location.origin && !fonts) return;
  // Opening Gymzaro, whatever comes after the # (the website, the gym's app, a member's link), is the app's one page.
  // Any other page of the website (like README.md or admin.html) is left to the website.
  const scope = new URL(self.registration.scope).pathname;
  const isApp = (path) => path === scope || path === scope + 'index.html';
  if (r.mode === 'navigate' && !isApp(url.pathname)) return;
  // The files those other pages ask for come from the website too, never from the kept copies, so they always match.
  const from = r.mode !== 'navigate' && /^https?:/.test(r.referrer) ? new URL(r.referrer) : null;
  if (from && from.origin === self.location.origin && !isApp(from.pathname) && !/\.css$/.test(from.pathname)) return;
  const key = r.mode === 'navigate' ? new URL('index.html', self.registration.scope).href : r;
  e.respondWith(caches.open(CACHE).then((c) => c.match(key, { ignoreSearch: true }).then((hit) => hit || fetch(r).then((res) => {
    // Something not kept yet (like the fonts, or a file the phone cleared to save space) is kept the first time it's used.
    if (res.ok || res.type === 'opaque') keepable(res.clone()).then((copy) => c.put(key, copy)).catch(() => {});
    return res;
  }))));
});
