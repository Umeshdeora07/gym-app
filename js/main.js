/* Comeback — router and page chrome. Views: #home, #owner, #member; any other hash scrolls the website. */
(function () {
  'use strict';
  const CB = window.CB, U = CB.ui, $ = U.$;
  const VIEWS = { home: CB.home, owner: CB.owner, member: CB.member };
  const root = $('#app'), nav = $('#nav'), prog = $('#prog'), sw = $('#switch');
  let current = null, cleanup = null;

  function moveSwitch() {
    const on = sw.querySelector('a.on'), pill = sw.querySelector('.pill');
    if (!on || !pill) return;
    pill.style.width = on.offsetWidth + 'px';
    pill.style.transform = 'translateX(' + on.offsetLeft + 'px)';
  }

  function show(view) {
    if (cleanup) { try { cleanup(); } catch (e) { /* ignore */ } cleanup = null; }
    U.resetReveal();
    cleanup = VIEWS[view].render(root) || null;
    current = view;
    document.body.dataset.view = view;
    sw.querySelectorAll('a').forEach((a) => {
      const on = a.dataset.v === view;
      a.classList.toggle('on', on);
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    moveSwitch();
  }

  function route() {
    const h = decodeURIComponent(location.hash.slice(1));
    if (VIEWS[h]) {
      if (h !== current) show(h);
      window.scrollTo({ top: 0, behavior: 'instant' });
      return;
    }
    if (current !== 'home') show('home');
    const el = h && document.getElementById(h);
    if (el) requestAnimationFrame(() => el.scrollIntoView({ behavior: U.reduced() ? 'auto' : 'smooth', block: 'start' }));
    else window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function onScroll() {
    const y = window.scrollY;
    nav.classList.toggle('solid', y > 8);
    const max = document.documentElement.scrollHeight - innerHeight;
    prog.style.transform = 'scaleX(' + (max > 0 ? Math.min(1, y / max) : 0) + ')';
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
  window.addEventListener('resize', moveSwitch);
  window.addEventListener('hashchange', route);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(moveSwitch);
  route();
  onScroll();
})();
