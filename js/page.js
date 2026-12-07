/* Gymora — a gym's own web page (#gym=…): plans, prices, timings, classes, extras and a button to book
   a free trial on WhatsApp. Like the member's link, everything on the page comes from the link itself,
   so the gym shares a new link after changing prices. */
(function () {
  'use strict';
  const CB = window.CB, S = CB.store, U = CB.ui;
  const { $, esc, icon, money, plural } = U;
  const TIMES = [['morning', 'Morning'], ['afternoon', 'Afternoon'], ['evening', 'Evening']];
  const GOALS = [['lose weight', 'Lose weight'], ['build muscle', 'Build muscle'], ['get fit', 'Get fit']];

  let host = null, d = null, title0 = '';

  // Called by the router for #gym=…
  function open(b64) { d = S.decodePage(b64); }

  // Parts of the day for "best time for your trial": only the ones when the gym is open.
  const PARTS = { morning: [300, 720], afternoon: [720, 960], evening: [960, 1410] };
  function trialTimes() {
    const h = d.g;
    if (!S.hasHours(h)) return TIMES;
    const list = TIMES.filter(([k]) => {
      const [a, b] = PARTS[k];
      for (let day = 0; day < 7; day++) for (let m = a; m < b; m += 30) if (S.openAt(h, day, m)) return true;
      return false;
    });
    return list.length ? list : TIMES;
  }
  // The gym looking at its own page.
  const mine = () => !!(d && S.state.setup && S.state.gym.code && S.state.gym.code === d.g.k);
  const seg = (name, opts) => '<div class="seg" role="radiogroup">' + opts.map(([v, l], i) => '<label><input type="radio" name="' + name + '" value="' + v + '"' + (i === 0 && name === 'time' ? ' checked' : '') + '><span>' + l + '</span></label>').join('') + '</div>';

  function draw() {
    if (!host) return;
    if (!d) {
      host.innerHTML = '<div class="pg-wrap"><section class="pg-bad">' + icon('alert') + '<h1>This link is incomplete</h1><p>Part of the gym’s page link is missing. Ask the gym to send it again.</p><a class="btn primary" href="#home">Go to Gymora</a></section></div>';
      return;
    }
    const g = d.g, ot = U.openText(g), num = g.p;
    const ex = !!d.x;
    const bar = mine() ? '<div class="m-bar">' + icon('eye') + '<span>This is your gym’s page</span><button class="btn sm ghost" type="button" data-pg="copy">' + icon('link') + ' Copy link</button><a class="btn sm ghost" href="#owner">' + icon('back') + ' Back</a></div>' : '';
    const link = (href, cls, ic, label, act) => ex || !href ? '<button class="btn ' + cls + '" type="button" data-pg="' + (ex ? 'ex' : act || 'none') + '">' + icon(ic) + ' ' + label + '</button>' : '<a class="btn ' + cls + '" href="' + esc(href) + '" target="_blank" rel="noopener">' + icon(ic) + ' ' + label + '</a>';
    const maps = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(g.n + (g.a ? ', ' + g.a : ''));
    host.innerHTML = bar + '<div class="pg-wrap">' +
      '<header class="pg-hero"><i class="pg-logo">' + esc(U.initials(g.n)) + '</i><h1>' + esc(g.n) + '</h1>' +
        (g.a ? '<p class="pg-area">' + icon('pin') + esc(g.a) + '</p>' : '') +
        (ot ? '<p class="pg-open' + (ot.on ? ' on' : '') + '"><i></i>' + esc(ot.text) + '</p>' : '') +
        '<div class="pg-cta"><button class="btn primary lg" type="button" data-pg="trial">' + icon('dumbbell') + ' Book a free trial</button>' +
          '<div class="pg-cta-row">' + (num || ex ? link('tel:+' + num, 'ghost', 'phone', 'Call') + link(U.waHref(num, 'Hi ' + g.n + ', I have a question about joining.'), 'wa', 'chat', 'WhatsApp') : '') +
          link(maps, 'ghost', 'map', 'Directions', '') + '</div></div></header>' +
      plansSec() + hoursSec() + classesSec() + extrasSec() + trialSec(num) +
      '<footer class="pg-foot"><p>Prices as of ' + U.dateY(S.fromIso(d.t) || Date.now()) + '. Ask at the desk for the latest offers.</p>' +
        '<button class="link" type="button" data-pg="share">' + icon('share') + ' Share this page</button>' +
        '<a class="pg-by" href="#home">' + CB.brand.mark + '<span>Made with ' + CB.brand.name + '</span></a></footer>' +
    '</div>';
  }

  function plansSec() {
    if (!d.p.length) return '';
    const m1 = d.p.find((p) => p[1] === 1), base = m1 ? m1[2] : 0;
    const per = (p) => p[2] / Math.max(1, p[1]);
    const longer = d.p.filter((p) => p[1] > 1);
    const best = longer.length ? longer.reduce((a, p) => (per(p) < per(a) ? p : a), longer[0]) : null;
    return '<section class="pg-sec"><h2>Plans and prices</h2><div class="pg-plans">' + d.p.map((p) => {
      const save = base && p[1] > 1 ? Math.max(0, base * p[1] - p[2]) : 0;
      return '<div class="pg-plan' + (p === best ? ' best' : '') + '">' + (p === best ? '<span class="pg-tag">Best value</span>' : '') +
        '<b>' + esc(p[0]) + '</b><small>' + plural(p[1], 'month') + '</small><strong>' + money(p[2]) + '</strong>' +
        (p[1] > 1 ? '<em>' + money(Math.round(per(p))) + ' a month' + (save ? ' · save ' + money(save) : '') + '</em>' : '<em>Pay month by month</em>') + '</div>';
    }).join('') + '</div></section>';
  }

  function hoursSec() {
    const rows = U.hoursRows(d.g);
    if (!rows.length) return '';
    return '<section class="pg-sec"><h2>Timings</h2><div class="pg-hours">' + rows.map((r) => '<div class="pg-hr"><b>' + esc(r[0]) + '</b><span>' + esc(r[1]) + '</span></div>').join('') + '</div></section>';
  }

  function classesSec() {
    const cl = Array.isArray(d.cl) ? d.cl : [];
    if (!cl.length) return '';
    const today = new Date().getDay();
    const days = S.WEEK.map((day) => {
      const list = cl.filter((c) => (c[1] >> day) & 1).sort((a, b) => String(a[2]).localeCompare(String(b[2])));
      if (!list.length) return '';
      return '<div class="pg-day' + (day === today ? ' today' : '') + '"><b>' + S.DAY_NAMES[day] + (day === today ? '<small>Today</small>' : '') + '</b><ul>' +
        list.map((c) => '<li><span class="pg-time">' + U.hm(c[2]) + '</span><span><b>' + esc(c[0]) + '</b><small>' + c[3] + ' min' + (c[4] ? ' · ' + esc(c[4]) : '') + '</small></span></li>').join('') + '</ul></div>';
    }).join('');
    return '<section class="pg-sec"><h2>Class timetable</h2><div class="pg-week">' + days + '</div></section>';
  }

  function extrasSec() {
    const a = Array.isArray(d.a) ? d.a : [];
    if (!a.length) return '';
    return '<section class="pg-sec"><h2>Also at the gym</h2><div class="pg-extras">' + a.map((x) =>
      '<div class="pg-extra"><i class="art ' + esc(x[3] || 'other') + '">' + icon(U.CAT_ICON[x[3]] || 'star') + '</i><span><b>' + esc(x[0]) + '</b>' + (x[4] ? '<small>' + esc(x[4]) + '</small>' : '') + '</span><em>' + money(x[1]) + (S.UNITS[x[2]] || '') + '</em></div>').join('') + '</div></section>';
  }

  function trialSec(num) {
    const f = +d.f || 0;
    if (!num && !d.x) return '<section class="pg-sec pg-trial" id="gym-trial"><h2>Try a free workout</h2><p class="muted">Walk in any day during opening hours and ask at the desk for a free trial.</p></section>';
    return '<section class="pg-sec pg-trial" id="gym-trial"><h2>Book a free trial</h2><p class="muted">Try a workout on us. Send your name and the time that suits you, and the gym will reply on WhatsApp.</p>' +
      '<form class="form" id="pgForm" novalidate><label class="fld"><span>Your name</span><input name="name" maxlength="50" autocomplete="name" autocapitalize="words" placeholder="e.g. Rahul"></label>' +
        '<div class="fld"><span>Best time for you</span>' + seg('time', trialTimes()) + '</div>' +
        '<div class="fld"><span>Your goal (optional)</span>' + seg('goal', GOALS) + '</div>' +
        '<p class="err" id="pgErr" role="alert"></p><button class="btn wa lg wide" type="submit">' + icon('chat') + ' Send on WhatsApp</button></form>' +
      (f > 0 ? '<p class="pg-ref">' + icon('gift') + '<span>Have a friend who trains here? Join through them and you get ' + plural(f, 'free day') + '.</span></p>' : '') + '</section>';
  }

  function onClick(e) {
    const b = e.target.closest('[data-pg]');
    if (!b) return;
    switch (b.dataset.pg) {
      case 'trial': {
        const t = $('#gym-trial', host);
        if (t) t.scrollIntoView({ behavior: U.reduced() ? 'auto' : 'smooth', block: 'start' });
        const n = $('#pgForm [name=name]', host);
        if (n && window.matchMedia('(hover: hover)').matches) setTimeout(() => n.focus({ preventScroll: true }), 400);
        break;
      }
      case 'ex': U.toast('This is an example gym, so there’s no real number or address', 'warn'); break;
      case 'none': U.toast('The gym hasn’t added a phone number', 'warn'); break;
      case 'copy': U.copy(location.href, 'Page link'); break;
      case 'share': {
        const url = location.href;
        if (navigator.share) navigator.share({ title: d.g.n, text: d.g.n + ': plans, prices and a free trial', url }).catch(() => {});
        else U.copy(url, 'Page link');
        break;
      }
    }
  }
  function onSubmit(e) {
    if (e.target.id !== 'pgForm') return;
    e.preventDefault();
    const f = e.target, name = S.tidyName(f.elements.name.value);
    const nm = S.nameProblem(name, { person: true, empty: 'Please type your name.' });
    if (nm) { $('#pgErr', host).textContent = nm; f.elements.name.focus(); return; }
    $('#pgErr', host).textContent = '';
    const time = (f.querySelector('input[name=time]:checked') || {}).value || 'morning';
    const goal = (f.querySelector('input[name=goal]:checked') || {}).value;
    const text = 'Hi ' + d.g.n + ', I’d like to book a free trial. My name is ' + name + '. The best time for me is the ' + time + '.' + (goal ? ' I want to ' + goal + '.' : '');
    if (d.x) { U.msgModal({ title: 'Your message to the gym', text, preview: true, note: 'This is an example gym. On a real gym’s page, this opens WhatsApp with your message, ready to send.' }); return; }
    const a = document.createElement('a');
    a.href = U.waHref(d.g.p, text); a.target = '_blank'; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
    U.toast('WhatsApp opened. Press send, and the gym will reply.');
  }

  function render(root) {
    root.innerHTML = '<div class="gpage view" id="gpage"></div>';
    host = $('#gpage', root);
    host.addEventListener('click', onClick);
    host.addEventListener('submit', onSubmit);
    title0 = document.title;
    if (d) document.title = d.g.n + (d.g.a ? ', ' + d.g.a : '') + ': plans and prices';
    draw();
    if (d && d.x && !mine()) setTimeout(() => U.toast('This is an example gym page. The gym isn’t real.'), 400);
    return () => { host = null; document.title = title0; };
  }

  CB.page = { render, open };
})();
