/* Gymzaro — router. #home is the website, #owner the gym's app, #member the member's app.
   #pass=… is a member's personal link; #in=… is a member's QR pass, scanned with the gym's phone (a phone
   without a gym says what it is);
   #ci=… is a gym's check-in QR, scanned with a member's phone;
   #gym=… is a gym's own page; #start is where the installed app opens. */
(function () {
  'use strict';
  const CB = window.CB, U = CB.ui, $ = U.$;
  const VIEWS = { home: CB.home, owner: CB.owner, member: CB.member, page: CB.page };
  const root = $('#app'), nav = $('#nav'), prog = $('#prog');
  let current = null, cleanup = null;

  function show(view) {
    if (cleanup) { try { cleanup(); } catch (e) { console.error(e); } cleanup = null; }
    U.closeModal();
    U.resetReveal();
    current = view;
    document.body.dataset.view = view;
    cleanup = VIEWS[view].render(root) || null;
    window.scrollTo({ top: 0, behavior: 'instant' });
    onScroll();
  }

  function route() {
    const raw = location.hash.slice(1);
    if (raw.startsWith('pass=')) { CB.member.open(raw.slice(5)); show('member'); return; }
    if (raw.startsWith('gym=')) { CB.page.open(raw.slice(4)); show('page'); return; }
    // The installed app opens the gym's app if this device has a gym, else the member's app if a pass is saved here.
    if (raw === 'start') {
      let pass = '';
      try { pass = (JSON.parse(localStorage.getItem('gymzaro-me-v1')) || {}).pass || ''; } catch (e) { /* ignore */ }
      const to = CB.store.state.setup ? 'owner' : pass ? 'member' : 'home';
      history.replaceState(null, '', '#' + to);
      show(to);
      return;
    }
    // The gym's check-in QR, scanned with a phone's own camera app: the member's app checks them in.
    if (raw.startsWith('ci=')) {
      CB.member.scanned(decodeURIComponent(raw.slice(3)));
      history.replaceState(null, '', '#member');
      show('member');
      return;
    }
    // A member's pass checks them in only on the phone that has their gym. A phone without a gym explains it.
    if (raw.startsWith('in=') && !CB.store.state.setup) {
      CB.member.passScanned();
      history.replaceState(null, '', '#member');
      show('member');
      return;
    }
    if (raw.startsWith('in=')) {
      CB.owner.queueCheckin(decodeURIComponent(raw.slice(3)));
      history.replaceState(null, '', '#owner');
      show('owner');
      return;
    }
    const h = decodeURIComponent(raw);
    if (VIEWS[h] && h !== 'page') {
      if (h !== current) show(h);
      else window.scrollTo({ top: 0, behavior: 'instant' });
      return;
    }
    if (current !== 'home') show('home');
    const el = h && document.getElementById(h);
    if (el) requestAnimationFrame(() => el.scrollIntoView({ behavior: U.reduced() ? 'auto' : 'smooth', block: 'start' }));
  }

  function onScroll() {
    const y = window.scrollY;
    nav.classList.toggle('solid', y > 8);
    const max = document.documentElement.scrollHeight - innerHeight;
    prog.style.transform = 'scaleX(' + (max > 0 && current === 'home' ? Math.min(1, y / max) : 0) + ')';
  }

  // Clicking the link for the view you're already on goes back to its top.
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[href^="#"]');
    if (a && a.getAttribute('href') === location.hash && VIEWS[location.hash.slice(1)]) {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: U.reduced() ? 'auto' : 'smooth' });
    }
  });

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('hashchange', route);
  route();

  // Netlify's free plan puts a "Powered by Netlify" badge in the bottom right corner of the screen, on top of
  // everything. Gymzaro leaves the badge as it is and keeps its own menus and buttons above it: while the badge is on
  // the page, --badge in css/style.css is its height. (It's only taller while someone has it open: that's left alone.)
  let badge = null, room = '0px';
  const roomForBadge = () => {
    const f = document.getElementById('nl-badge-frame');
    if (f && f !== badge) { badge = f; new MutationObserver(roomForBadge).observe(f, { attributes: true, attributeFilter: ['style'] }); }
    const h = f ? Math.ceil(f.getBoundingClientRect().height) : 0;
    if (h <= 120 && room !== h + 'px') { room = h + 'px'; document.documentElement.style.setProperty('--badge', room); }
  };
  new MutationObserver(roomForBadge).observe(document.body, { childList: true });
  roomForBadge();

  // Keep the app's files on the phone, so it opens without internet. Only on a web address.
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', () => {
      try { navigator.serviceWorker.register('sw.js').catch(() => {}); } catch (e) { /* not allowed here */ }
    });
    /* A newer Gymzaro has just been kept on this phone, and sw.js has taken over. (On a first visit nothing ran
       before it, so there's nothing to do.) Open the new version now, so changes show without closing the app:
       straight away if nobody has typed and no window is open, otherwise with a Reload button. Either way the next
       open uses it. */
    const before = !!navigator.serviceWorker.controller;
    let typed = false, reloading = false;
    document.addEventListener('input', () => { typed = true; }, true);
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!before || reloading) return;
      const a = document.activeElement;
      if (typed || U.modalOpen() || (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) {
        U.toast('A new version of Gymzaro is ready.', 'ok', { label: 'Reload', ms: 15000, fn: () => { reloading = true; location.reload(); } });
        return;
      }
      reloading = true;
      location.reload();
    });
  }
})();
