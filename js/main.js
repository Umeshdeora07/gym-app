/* Gymora — router. #home is the website, #owner the gym's app, #member the member's app.
   #pass=… is a member's personal link; #in=… is a member's QR pass, scanned with the gym's phone. */
(function () {
  'use strict';
  const CB = window.CB, U = CB.ui, $ = U.$;
  const VIEWS = { home: CB.home, owner: CB.owner, member: CB.member };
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
    if (raw.startsWith('in=')) {
      CB.owner.queueCheckin(decodeURIComponent(raw.slice(3)));
      history.replaceState(null, '', '#owner');
      show('owner');
      return;
    }
    const h = decodeURIComponent(raw);
    if (VIEWS[h]) {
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
})();
