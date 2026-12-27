/* Gymzaro — the member's app (the #member view).
   It opens from the personal link the gym sends on WhatsApp (#pass=…). Everything it shows, from the
   check-in pass to the prices, comes from that link, and the last link is kept on the member's phone.
   What members add themselves (workouts, weigh-ins, measurements, photos) stays on their own phone. */
(function () {
  'use strict';
  const CB = window.CB, S = CB.store, U = CB.ui, T = CB.train;
  const { $, $$, esc, icon, money, date, dateY, time, plural, first } = U;
  const ME_KEY = 'gymzaro-me-v1', PIC_KEY = 'gymzaro-photos-v1';

  // mode: 'link' (opened from a link), 'saved' (last link on this phone), 'preview' (the gym looking), 'none'
  let host = null, data = null, mode = 'none', back = '#owner', bad = false;
  let tab = U.pref('mtab', 'home'), cat = 'all', pick = null;
  // goalEdit: the goal form is open; tmpGoal: a goal tried out in a preview, never saved.
  let goalEdit = false, tmpGoal = null;
  // In a preview nothing is saved on the phone: workouts and the rest are kept here until it closes.
  let mem = null, memPics = null;
  // The gym's check-in QR, scanned with the phone's own camera app (#ci=…): pendingCi waits for the app to
  // open; ciOpen is the one it opened with. pendingPass and passOpen: the same for a member's pass (#in=…)
  // opened on a phone without a gym.
  let pendingCi = '', ciOpen = '', pendingPass = false, passOpen = false;
  // ciWait: getting the gym's page for a new person who scanned its check-in QR.
  let ciWait = false;

  const readMe = () => { try { return JSON.parse(localStorage.getItem(ME_KEY)) || {}; } catch (e) { return {}; } };
  const writeMe = (o) => { try { localStorage.setItem(ME_KEY, JSON.stringify(o)); return true; } catch (e) { return false; } };
  const preview = () => mode === 'preview';
  // What this member keeps on their phone.
  const me = () => (preview() ? mem || (mem = {}) : readMe());
  const keep = (o) => { if (preview()) { mem = o; return true; } return writeMe(o); };

  // Called by the router for #pass=…
  function open(b64) {
    const d = S.decode(b64);
    bad = !d;
    data = d;
    mode = d ? 'link' : 'none';
    pick = null; goalEdit = false; tab = 'home';
    if (d) { const o = readMe(); o.pass = b64; writeMe(o); }
  }
  // The gym looking at a member's app, or the website showing the example member.
  function showPreview(d, backHash) {
    data = d; mode = 'preview'; bad = false; back = backHash || '#owner'; tab = 'home'; pick = null; goalEdit = false; tmpGoal = null;
    mem = d.x ? exampleMe(d) : {}; memPics = {};
  }
  function loadSaved() {
    const o = readMe(), d = o.pass ? S.decode(o.pass) : null;
    data = d; mode = d ? 'saved' : 'none'; bad = false;
  }

  /* ---------- facts from the link ---------- */
  function info(d) {
    const today = S.sod(Date.now()), end = S.fromIso(d.m.e), start = S.fromIso(d.m.s);
    const left = S.diffDays(today, end), till = d.m.z ? S.fromIso(d.m.z) : null;
    const paused = till != null && till > today && left >= 0;
    return { start, end, left, till, paused, status: left < 0 ? 'expired' : paused ? 'paused' : left <= 7 ? 'ending' : 'active' };
  }
  const perMonth = (d) => { const m1 = d.p.find((p) => p[1] === 1); return m1 ? m1[2] : 0; };
  const saving = (d, p) => { const b = perMonth(d); return b ? Math.max(0, b * p[1] - p[2]) : 0; };
  const mins = (s) => { const x = /^(\d{1,2}):(\d{2})$/.exec(s || ''); return x ? +x[1] * 60 + +x[2] : null; };
  const hello = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };
  const gymAv = (d) => '<i class="m-gym">' + esc(U.initials(d.g.n)) + '</i>';
  const gkey = (d) => d.g.k + '.' + d.m.i;
  // Weigh-ins saved on this phone. The example member shows the weeks since their goal was set.
  function weights(d) {
    const o = me(), w = (o.w && o.w[gkey(d)]) || [];
    const q = d.x && !w.length && !tmpGoal ? S.cleanBody(d.q) : null;
    if (!q) return w;
    const from = S.fromIso(q.at);
    return [0, 0.6, 0.9, 1.5, 1.8, 2.4, 2.7, 3.1, 3.6].map((x, i) => ({ t: S.addDays(from, i * 7) + 7 * 36e5, kg: Math.round((q.w - x) * 10) / 10 })).filter((x) => x.t <= Date.now());
  }
  const refInfo = (d) => (Array.isArray(d.r) && (d.r[0] > 0 || d.r[1] > 0) ? d.r : null);
  const classes = (d) => (Array.isArray(d.cl) ? d.cl : []).slice().sort((a, b) => mins(a[2]) - mins(b[2]));
  const DAY3 = S.DAY_NAMES;
  function daysText(bits) {
    const on = S.WEEK.filter((x) => (bits >> x) & 1);
    if (on.length === 7) return 'Every day';
    if (on.length === 6 && !(bits & 1)) return 'Mon to Sat';
    if (on.length === 5 && [1, 2, 3, 4, 5].every((x) => (bits >> x) & 1)) return 'Mon to Fri';
    return on.map((x) => DAY3[x]).join(', ');
  }

  // The example member on the website: five weeks of workouts and a few measurements, so every card has something.
  function exampleMe(d) {
    const key = gkey(d), wk = T.weekOf(Date.now()), p = d.wo && T.plan(d.wo) ? d.wo : 'f4', n = T.plan(p).days.length, log = [];
    for (let w = 5; w >= 1; w--) [0, 2, 4].forEach((day) => log.push({ t: S.addDays(wk, day - 7 * w) + 18.5 * 36e5, d: log.length % n, p }));
    const at = (days) => S.addDays(S.sod(Date.now()), -days) + 8 * 36e5;
    const ms = [
      { t: at(42), v: { waist: 97, chest: 104, arm: 34.5, hip: 105, thigh: 61 } },
      { t: at(21), v: { waist: 95.5, chest: 103.5, arm: 35, hip: 103.5, thigh: 60 } },
      { t: at(2), v: { waist: 93.5, chest: 103, arm: 35.5, hip: 102, thigh: 59 } },
    ];
    const o = { wo: {}, ms: {} };
    o.wo[key] = { p: '', log, tick: null };
    o.ms[key] = ms;
    return o;
  }

  /* ---------- drawing ---------- */
  function draw(anim) {
    if (!host) return;
    const old = $('#mBody', host), y = old && !anim ? old.scrollTop : 0;
    const bar = preview() ? '<div class="m-bar">' + icon('eye') + '<span>' + (back === '#home' ? 'An example member’s app' : 'This is what ' + esc(first(data.m.n)) + ' sees') + '</span><a class="btn sm ghost" href="' + back + '">' + icon('back') + ' Back</a></div>' : '';
    host.innerHTML = bar + '<div class="stage"><div class="device"><div class="mapp">' + (data ? app(anim) : nopass()) + '</div></div>' +
      (data ? '<p class="stage-tip">' + icon('phone') + ' On a phone, open this link and tap <b>Add to Home screen</b> to keep it like an app.</p>' : '') + '</div>';
    if (y) { const b = $('#mBody', host); if (b) b.scrollTop = y; }
    const gf = $('#goalForm', host);
    if (gf) CB.goal.wire(gf);
    if (anim) CB.goal.animate(host);
  }
  function toTop() {
    const b = $('#mBody', host);
    if (b) b.scrollTop = 0;
    if (window.matchMedia('(max-width: 560px)').matches) window.scrollTo({ top: 0, behavior: 'instant' });
  }

  const emptyView = (ic, title, body, acts) => '<div class="m-empty"><span class="m-empty-ic">' + icon(ic) + '</span><h1>' + title + '</h1>' + body + '<div class="m-empty-acts">' + acts + '</div></div>';
  function nopass() {
    // The gym set up on this phone, if any (not the example gym).
    const gym = S.state.setup && !S.state.example ? S.state.gym : null;
    if (ciOpen) {
      // Only that gym's own QR is "your gym's". Another gym's QR does nothing on this phone.
      const q = S.parseCi('ci=' + ciOpen);
      if (gym && q && q.code === gym.code) {
        return emptyView('scan', 'This is your gym’s check-in QR', '<p>Members scan it with their Gymzaro app to check in. You see them on Today in your gym app.</p>', '<a class="btn primary" href="#owner">Open gym app</a>');
      }
      if (gym) {
        return emptyView('scan', 'This QR is for another gym', '<p>This phone has the gym app of <b>' + esc(gym.name) + '</b>. This check-in QR belongs to a different gym, so it does nothing here. That gym’s members scan it with their own Gymzaro app.</p>',
          '<a class="btn ghost" href="#owner">Open your gym app</a>');
      }
      if (ciWait) return '<div class="m-empty"><span class="m-empty-ic"><span class="spinner"></span></span><h1>One moment</h1><p>Getting this gym’s plans and prices…</p></div>';
      return emptyView('scan', 'This is a gym’s check-in QR',
        '<p><b>Already a member?</b> Open the app link your gym sent you on WhatsApp, then tap Scan to check in. If you added the app to your home screen, open it from there.</p>' +
        '<p><b>New here?</b> Ask at the desk to join. The gym adds you and sends your own app link on WhatsApp, with your plan, the prices and how to pay.</p>',
        '<a class="btn ghost" href="#home">What is Gymzaro?</a><a class="link" href="#owner">I run this gym</a>');
    }
    // A member's pass, opened on a phone without a gym: only the gym's own phone can check them in with it.
    if (passOpen) {
      return emptyView('qr', 'This is a member’s pass',
        '<p>The gym scans it at the desk to check the member in. It works only on the phone that has the gym’s Gymzaro app.</p>' +
        '<p><b>Member?</b> Open the app link your gym sent you on WhatsApp. It has your plan, the prices and how to pay.</p>' +
        '<p><b>Your gym?</b> ' + (CB.cloud.ready() ? 'Sign in with your owner login on this phone, then scan the pass again.' : 'Scan it with the phone that has your gym app.') + '</p>',
        '<a class="btn primary" href="#owner">I run this gym</a><a class="link" href="#home">What is Gymzaro?</a>');
    }
    return '<div class="m-empty"><span class="m-empty-ic">' + icon(bad ? 'alert' : 'qr') + '</span>' +
      '<h1>' + (bad ? 'This link isn’t complete' : 'Your gym app') + '</h1>' +
      '<p>' + (bad ? 'Part of the link is missing. Ask your gym to send it again, and open it straight from WhatsApp.' : 'Open the link your gym sent you on WhatsApp. It has your check-in pass, your plan dates and the gym’s prices, and you can pay the gym by UPI from it.') + '</p>' +
      '<div class="m-empty-acts"><a class="btn ghost" href="#home">What is Gymzaro?</a><a class="link" href="#owner">I run a gym</a></div></div>';
  }

  const top = (d) => '<header class="m-top">' + gymAv(d) + '<div><small>' + esc(d.g.n) + '</small><b>' + hello() + ', ' + esc(first(d.m.n)) + '</b></div></header>';
  function app(anim) {
    const d = data, I = info(d);
    // A plan that has ended locks the app: the member sees how to renew, and nothing else, until the gym's new link.
    if (I.status === 'expired') return top(d) + '<div class="m-body" id="mBody"><div class="m-in' + (anim ? ' enter' : '') + '">' + lockTab(d, I) + '</div></div>';
    const tabs = [['home', 'Home', 'home'], ['train', 'Train', 'dumbbell'], ['goal', 'My goal', 'target'], ['plan', 'My plan', 'card']].concat(d.a.length ? [['shop', 'Extras', 'bag']] : []);
    if (!tabs.some((t) => t[0] === tab)) tab = 'home';
    const body = tab === 'plan' ? planTab(d, I) : tab === 'shop' ? shopTab(d) : tab === 'goal' ? goalTab(d) : tab === 'train' ? trainTab(d) : homeTab(d, I);
    return top(d) +
      '<div class="m-body" id="mBody"><div class="m-in' + (anim ? ' enter' : '') + '">' + body + '</div></div>' +
      '<nav class="m-nav" style="--n:' + tabs.length + '" aria-label="Sections">' + tabs.map((t) => '<button type="button" data-tab="' + t[0] + '"' + (t[0] === tab ? ' class="on" aria-current="page"' : '') + '>' + icon(t[2]) + '<span>' + t[1] + '</span></button>').join('') + '</nav>';
  }

  function alertCard(tone, ic, title, sub, btn) {
    return '<div class="m-card m-alert ' + tone + '"><span class="m-ic">' + icon(ic) + '</span><div><b>' + title + '</b><small>' + sub + '</small></div>' + (btn || '') + '</div>';
  }
  const tabBtn = (t, label) => '<button class="btn sm primary" type="button" data-tab="' + t + '">' + label + '</button>';

  const POW = '<p class="m-pow">Gym app by <b>' + CB.brand.name + '</b> · <a href="privacy.html" target="_blank" rel="noopener">Privacy</a></p>';

  /* ---------- home ---------- */
  function homeTab(d, I) {
    let out = '';
    if (I.status === 'ending') out += alertCard('amber', 'calendar', I.left === 0 ? 'Your plan ends today' : 'Your plan ends in ' + plural(I.left, 'day'), 'Renew now so there’s no break.', tabBtn('plan', 'Renew'));
    else if (I.paused) out += alertCard('blue', 'pause', 'Paused till ' + date(I.till), 'Your end date has moved forward. Checking in ends the pause early.', '');
    if (d.du) out += alertCard('violet', 'rupee', money(d.du[0]) + ' left to pay', 'For ' + esc(d.du[1] || 'your plan') + '. Pay by UPI here, or at the desk.', '<button class="btn sm primary" type="button" data-act="payDue">Pay</button>');

    out += canScan(d) ? ciCard(d, I) + passCard(d, I, true) : passCard(d, I, false);

    out += trainHome(d) + classesToday(d) + goalHome(d);

    // Opening hours: one timing, morning and evening, or 24 hours, and whether it's open right now.
    const g = d.g, rows = U.hoursRows(g), ot = U.openText(g);
    out += '<section class="m-card gym"><div class="m-row">' + gymAv(d) + '<div><b>' + esc(g.n) + '</b>' + (g.a ? '<small>' + esc(g.a) + '</small>' : '') + '</div></div>' +
      (rows.length ? '<div class="gym-hours">' + icon('clock') + '<dl>' + rows.map((r) => '<div><dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd></div>').join('') + '</dl>' +
        (ot ? '<em class="' + (ot.on ? 'open' : '') + '">' + esc(ot.text) + '</em>' : '') + '</div>' : '') +
      '<div class="m-actions">' + (g.p && !preview() ? '<a class="btn" href="tel:+' + esc(g.p) + '">' + icon('phone') + ' Call</a>' : '<button class="btn" type="button" data-act="call">' + icon('phone') + ' Call</button>') +
      '<button class="btn wa" type="button" data-act="waGym">' + icon('chat') + ' WhatsApp</button></div></section>';

    out += reviewCard(d) + referCard(d) + installCard();

    out += '<p class="m-foot">Plan dates and prices as of ' + dateY(S.fromIso(d.t) || Date.now()) + '. ' + esc(d.g.n) + ' sends you a new link when they change.</p>' + POW;
    return out;
  }

  // The member's pass. slim: without the QR, which then opens from a button (QR check-in does the rest).
  function passCard(d, I, slim) {
    return '<section class="m-card pass' + (slim ? ' slim' : '') + (I.status === 'expired' ? ' off' : '') + '">' + (slim ? '' : '<div class="pass-qr">' + U.qrSvg(S.checkinUrl(d.g.k, d.m.i), 'Check-in pass for ' + d.m.n) + '</div>') +
      '<div class="pass-who"><div><small>Member</small><b>' + esc(d.m.n) + '</b></div><div class="r"><small>ID</small><b class="mono">' + esc(d.m.i) + '</b></div></div>' +
      '<div class="pass-who"><div><small>Plan</small><b>' + esc(d.m.p) + '</b></div><div class="r"><small>Valid till</small><b>' + dateY(I.end) + '</b></div></div>' +
      (slim ? '<button class="pass-tip link" type="button" data-act="showPass">' + icon('qr') + ' No signal? Show your pass at the desk</button>' : '<p class="pass-tip">' + icon('scan') + ' Show this at the desk to check in</p>') + '</section>';
  }
  function passModal(d) {
    U.modal('Your member pass', '<div class="pass-big"><div class="pass-qr">' + U.qrSvg(S.checkinUrl(d.g.k, d.m.i), 'Check-in pass for ' + d.m.n) + '</div><b>' + esc(d.m.n) + '</b><small class="mono">' + esc(d.m.i) + '</small></div>' +
      '<p class="muted">Show this at the desk. The gym scans it to check you in.</p><div class="modal-actions"><button class="btn primary" type="button" data-close>Done</button></div>', null, { focus: false });
  }

  /* ---------- checking in with the gym's QR ----------
     The member scans the QR on the gym's wall. The app sends the check-in to Gymzaro online with their own secret
     code from their app link, and the gym's phone picks it up. Without a signal it's kept on the phone and sent
     as soon as it can be, the same day. */
  const canScan = (d) => CB.cloud.ready() && !!d.m.k;
  // Today's check-in from this phone: { day, t, q }. q (the scanned QR) is there while it still has to be sent.
  function ciToday(d) {
    const x = ((me().ci || {})[gkey(d)]) || null;
    return x && x.day === S.dayKey(Date.now()) ? x : null;
  }
  function setCi(d, x) {
    const o = me();
    o.ci = o.ci && typeof o.ci === 'object' ? o.ci : {};
    if (x) o.ci[gkey(d)] = x; else delete o.ci[gkey(d)];
    keep(o);
  }
  function ciCard(d, I) {
    const x = ciToday(d);
    if (x && !x.q) return '<section class="m-card ci-in"><span class="m-ic lime">' + icon('check') + '</span><div><b>Checked in today</b><small>At ' + time(x.t) + '. Have a great workout!</small></div></section>';
    if (x) return '<section class="m-card ci-in wait"><span class="m-ic amber">' + icon('clock') + '</span><div><b>Check-in saved on your phone</b><small>It goes to ' + esc(d.g.n) + ' as soon as you’re online.</small></div><button class="btn sm" type="button" data-act="ciSend">Send now</button></section>';
    return '<button class="m-card ci-scan' + (I.status === 'expired' ? ' off' : '') + '" type="button" data-act="scanIn"><span class="ci-scan-ic">' + icon('scan') + '</span><span><b>Scan to check in</b><small>Point your camera at the QR code at the gym</small></span>' + icon('chev') + '</button>';
  }
  // What a scanned code means for this member: words to show, or a check-in QR for their gym.
  function readCode(d, text) {
    const q = S.parseCi(text);
    if (!q) {
      if (/[#?&]gym=/.test(text)) return 'That’s the QR for the gym’s page. Scan the one that says “Scan to check in”.';
      if (/[#?&](in|pass)=/.test(text)) return 'That’s a member pass. Scan the gym’s check-in QR instead.';
      return 'That isn’t a Gymzaro check-in QR. Scan the one that says “Scan to check in”.';
    }
    if (q.code !== d.g.k) return 'This QR is for a different gym.';
    return q;
  }
  function scanIn(d) {
    if (preview()) { U.toast('In the member’s app, this opens the camera to scan the gym’s QR'); return; }
    if (info(d).status === 'expired') { endedModal(d); return; }
    if (ciToday(d)) { draw(false); return; }
    CB.scan.open({
      title: 'Scan to check in',
      tip: 'Point your camera at the QR code at ' + d.g.n + '.',
      onText: (text) => {
        const q = readCode(d, text);
        if (typeof q === 'string') return q;
        setTimeout(() => sendIn(d, q), 0);
        return '';
      },
    });
  }
  function endedModal(d) {
    U.modal('Your plan has ended', '<p class="muted">Your ' + esc(d.m.p) + ' plan ended on ' + dateY(info(d).end) + '. Renew it to check in. If you’ve renewed already, open the new link ' + esc(d.g.n) + ' sent you.</p>' +
      '<div class="modal-actions"><button class="btn ghost" type="button" data-close>Close</button><button class="btn primary" type="button" id="ciRenew">Renew</button></div>',
      (card, close) => $('#ciRenew', card).addEventListener('click', () => {
        close();
        // The locked app shows the plans already: go down to them.
        const h = host && $('.m-lock ~ .m-h', host);
        if (h) h.scrollIntoView({ behavior: U.reduced() ? 'auto' : 'smooth', block: 'start' }); else goTab('plan');
      }), { focus: false });
  }
  // q: the gym's QR. o.anyway: the member said they're at the gym although the timings say it's closed.
  async function sendIn(d, q, o) {
    o = o || {};
    const now = Date.now(), day = S.dayKey(now), ot = U.openText(d.g);
    if (ot && !ot.on && !o.anyway) {
      U.modal('Is the gym open?', '<p class="muted">By the timings in your app, ' + esc(d.g.n) + ' is closed now' + (ot.text.indexOf('·') > 0 ? ' and ' + esc(ot.text.split('·')[1].trim()) : '') + '. If you’re at the gym, check in anyway.</p>' +
        '<div class="modal-actions"><button class="btn ghost" type="button" data-close>Cancel</button><button class="btn primary" type="button" id="ciAny">Check in anyway</button></div>',
        (card) => $('#ciAny', card).addEventListener('click', () => sendIn(d, q, { anyway: true })), { focus: false });
      return;
    }
    U.modal('Checking you in', '<div class="ci-busy"><span class="spinner"></span><p class="muted">Sending your check-in to ' + esc(d.g.n) + '…</p></div>', null, { focus: false });
    try {
      await CB.cloud.checkIn({ gid: q.gid, key: q.key, m: d.m.i, s: d.m.k, day, c: 0 });
      setCi(d, { day, t: now });
      doneModal(d, now);
    } catch (e) {
      if (e.code === 'offline') { setCi(d, { day, t: now, q: q.gid + '.' + q.key }); savedModal(d); }
      else failedModal(d, q, e);
    }
    if (host && tab === 'home') draw(false);
  }
  function doneModal(d, t) {
    U.modal('You’re checked in', '<div class="ok-wrap">' + U.okMark + '<b class="ok-t">Have a great workout, ' + esc(first(d.m.n)) + '!</b><p class="muted">' + esc(d.g.n) + ' · ' + time(t) + '</p>' +
      '<div class="ok-acts"><button class="btn ghost" type="button" data-close>Done</button><button class="btn primary" type="button" id="ciTrain">' + icon('dumbbell') + ' Today’s workout</button></div></div>',
      (card, close) => {
        $('#ciTrain', card).addEventListener('click', () => { close(); goTab('train'); });
        setTimeout(() => U.burstAt($('.ok-big', card)), 250);
        // A short buzz. Phones allow it only once the member has touched the page, so not when the camera app opened it.
        try { if (navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate(60); } catch (e) { /* ignore */ }
      }, { focus: false });
  }
  function savedModal(d) {
    U.modal('Saved on your phone', '<div class="ok-wrap"><span class="ci-wait-ic">' + icon('clock') + '</span><b class="ok-t">No internet right now</b><p class="muted">Your check-in is saved. It goes to ' + esc(d.g.n) + ' as soon as your phone is online again. Open this app again later today if it hasn’t gone.</p>' +
      '<div class="ok-acts"><button class="btn primary" type="button" data-close>OK</button></div></div>', null, { focus: false });
  }
  function failedModal(d, q, e) {
    const no = e && e.code === 'PERMISSION_DENIED';
    U.modal('Couldn’t check you in', '<p class="muted">' + (no ? 'Gymzaro online didn’t accept this check-in. If you joined the gym just now, wait a minute and try again. If it still doesn’t work, ask the gym to send your app link again, or show your pass at the desk.' :
      'Couldn’t reach Gymzaro online. Please try again in a minute.') + '</p>' +
      '<div class="modal-actions"><button class="btn ghost" type="button" id="ciPass">' + icon('qr') + ' Show my pass</button><button class="btn primary" type="button" id="ciAgain">Try again</button></div>',
      (card) => {
        $('#ciPass', card).addEventListener('click', () => passModal(d));
        $('#ciAgain', card).addEventListener('click', () => sendIn(d, q, { anyway: true }));
      }, { focus: false });
  }
  // Sends a check-in that was saved without a signal. One from an earlier day is too late, and is dropped.
  let sending = false;
  async function sendSaved(loud) {
    if (sending || preview() || !data || !canScan(data)) return;
    const d = data, all = me().ci || {}, x = all[gkey(d)];
    if (!x || !x.q) return;
    if (x.day !== S.dayKey(Date.now())) { setCi(d, null); if (host && tab === 'home') draw(false); return; }
    const p = String(x.q).split('.');
    sending = true;
    try {
      await CB.cloud.checkIn({ gid: p[0], key: p[1], m: d.m.i, s: d.m.k, day: x.day, c: x.t });
      setCi(d, { day: x.day, t: x.t });
      U.toast('Your check-in from ' + time(x.t) + ' reached ' + d.g.n);
    } catch (e) {
      if (e.code !== 'offline') { setCi(d, null); U.toast('Your saved check-in couldn’t be sent. Scan the QR again.', 'warn'); }
      else if (loud) U.toast('Still no internet. It goes as soon as you’re online.', 'warn');
    } finally { sending = false; }
    if (host && tab === 'home') draw(false);
  }
  // The gym's QR was scanned with the phone's own camera app.
  function runScanned(v) {
    if (!v || !data || preview()) return;
    const d = data;
    const q = readCode(d, 'ci=' + v);
    if (typeof q === 'string') { U.toast(q, 'warn'); return; }
    if (!canScan(d)) {
      U.modal('Check in at the desk', '<p class="muted">Your app can’t check in with the QR yet. Ask ' + esc(d.g.n) + ' to send your app link again, and show your pass at the desk for now.</p><div class="modal-actions"><button class="btn primary" type="button" id="ciPass">' + icon('qr') + ' Show my pass</button></div>',
        (card) => $('#ciPass', card).addEventListener('click', () => passModal(d)), { focus: false });
      return;
    }
    if (info(d).status === 'expired') { endedModal(d); return; }
    const x = ciToday(d);
    if (x && !x.q) { U.toast('You’re already checked in today, at ' + time(x.t)); return; }
    sendIn(d, q);
  }
  function goTab(t) {
    tab = t;
    goalEdit = false;
    U.setPref('mtab', tab);
    draw(true);
    toTop();
  }

  // Today's workout, one tap from home.
  function trainHome(d) {
    const w = woOf(d), td = today(d, w), c = T.counts(w.log);
    const row = (cls, ic, title, sub) => '<button class="m-card m-go' + cls + '" type="button" data-tab="train"><span class="m-ic lime">' + icon(ic) + '</span><span><b>' + title + '</b><small>' + sub + '</small></span>' + icon('chev') + '</button>';
    if (td.done) return row(' done', 'check', 'Workout done today', plural(c.week, 'workout') + ' this week' + (c.streak > 1 ? ' · ' + c.streak + ' weeks in a row' : ''));
    if (!td.pl) return row('', 'dumbbell', 'Get a workout plan', 'Ready-made plans. Tick off each exercise and earn badges.');
    return row('', 'dumbbell', 'Today: ' + esc(td.day.n), plural(td.day.ex.length, 'exercise') + ' · tap to start');
  }

  function classesToday(d) {
    const day = new Date().getDay(), t = new Date(), n = t.getHours() * 60 + t.getMinutes();
    const list = classes(d).filter((c) => (c[1] >> day) & 1).map((c) => ({ c, s: mins(c[2]), e: mins(c[2]) + c[3] }));
    if (!list.length || list.every((x) => n >= x.e)) return '';
    let next = false;
    return '<section class="m-card cls"><div class="wk-h"><h3 class="g-h">Classes today</h3><button class="link" type="button" data-tab="train" data-to="mCls">All classes</button></div><ul class="cl-l">' + list.map((x) => {
      const past = n >= x.e, on = !past && n >= x.s;
      let tag = '';
      if (on) { tag = '<em class="now">On now</em>'; next = true; } else if (!past && !next) { tag = '<em>Next</em>'; next = true; }
      return '<li' + (past ? ' class="past"' : '') + '><span class="cl-t">' + U.hm(x.c[2]) + '</span><span><b>' + esc(x.c[0]) + '</b><small>' + x.c[3] + ' min' + (x.c[4] ? ' · ' + esc(x.c[4]) : '') + '</small></span>' + tag + '</li>';
    }).join('') + '</ul></section>';
  }

  // Regulars are asked for a Google review, once. "Not now" hides it for a month.
  function reviewCard(d) {
    if (!d.rv || ((d.vt || [])[1] || 0) < 10) return '';
    const s = (me().rv || {})[gkey(d)];
    if (s && (s.done || Date.now() - s.t < 30 * 864e5)) return '';
    return '<section class="m-card m-rv"><div class="m-row"><span class="m-ic gold">' + icon('star') + '</span><div><b>Enjoying ' + esc(d.g.n) + '?</b><small>A Google review helps the gym a lot, and takes a minute.</small></div></div>' +
      '<div class="m-actions"><button class="btn" type="button" data-act="rvLater">Not now</button>' +
      (preview() ? '<button class="btn primary" type="button" data-act="rvGo">' + icon('star') + ' Write a review</button>' : '<a class="btn primary" href="' + esc(d.rv) + '" target="_blank" rel="noopener" data-act="rvGo">' + icon('star') + ' Write a review</a>') + '</div></section>';
  }

  /* Keep the app on the home screen, when the phone offers it (Android). Not on an iPhone: an app added to its Home
     Screen keeps its own data, apart from Safari, so it would open without the member's pass, and the gym's new links
     (after a renewal) always open in Safari. There the WhatsApp link opens the app. */
  function installCard() {
    if (preview() || U.install.installed() || !U.install.can()) return '';
    return '<section class="m-card inst"><div class="m-row"><span class="m-ic lime">' + icon('download') + '</span><div><b>Keep this app on your phone</b><small>Open it from your home screen, like any other app.</small></div></div>' +
      '<button class="btn primary wide" type="button" data-act="install">' + icon('download') + ' Add to home screen</button></section>';
  }

  function weightCard(d) {
    const w = weights(d);
    const last = w[w.length - 1], firstW = w[0];
    let head = '<div class="wt-h"><div><small>My weight</small>' + (last ? '<b>' + last.kg.toFixed(1) + '<em> kg</em></b>' : '<b class="none">Not logged yet</b>') + '</div>';
    if (w.length > 1) {
      const dlt = Math.round((last.kg - firstW.kg) * 10) / 10;
      head += '<span class="delta">' + (dlt > 0 ? '+' : dlt < 0 ? '−' : '') + Math.abs(dlt).toFixed(1) + ' kg<small>since ' + date(firstW.t) + '</small></span>';
    }
    head += '</div>';
    return '<section class="m-card wt">' + head + (w.length > 1 ? U.spark(w.slice(-30).map((x) => x.kg), 'Weight from ' + firstW.kg + ' to ' + last.kg + ' kg') : '') + weighForm() + '</section>';
  }
  const weighForm = () => '<form class="wt-form" id="wtForm" novalidate><input name="kg" type="number" inputmode="decimal" step="0.1" min="20" max="300" placeholder="Today’s weight in kg" aria-label="Today’s weight in kg"><button class="btn sm primary" type="submit">Save</button></form>' +
    '<small class="wt-note">Saved on this phone only.</small>';

  /* ---------- workouts ----------
     Saved on the phone as { p: the plan the member chose, log: [{ t, d, p }], tick: today's ticked exercises }. */
  function woOf(d) {
    const w = ((me().wo || {})[gkey(d)]) || {};
    return { p: typeof w.p === 'string' ? w.p : '', log: Array.isArray(w.log) ? w.log.filter((x) => x && x.t) : [], tick: w.tick || null };
  }
  function woSave(d, w) {
    const o = me();
    o.wo = o.wo || {};
    o.wo[gkey(d)] = { p: w.p, log: w.log.slice(-500), tick: w.tick };
    return keep(o);
  }
  // The plan in use: the member's own choice, else the one their trainer picked.
  const planId = (d, w) => (w.p && T.plan(w.p) ? w.p : d.wo && T.plan(d.wo) ? d.wo : '');
  /* The days of a plan take turns: today's is the one after the last workout done with that plan.
     done is today's logged workout, if there is one. */
  function today(d, w) {
    const pl = T.plan(planId(d, w)), t0 = S.sod(Date.now()), last = w.log[w.log.length - 1];
    const done = last && S.sod(last.t) === t0 ? last : null;
    if (!pl) return { pl: null, done };
    const mine = w.log.filter((x) => x.p === pl.id), prev = mine[mine.length - 1], n = pl.days.length;
    let di = prev ? (prev.d + 1) % n : 0;
    if (done && done.p === pl.id) di = done.d % n;
    const tk = w.tick, ticks = !done && tk && tk.t === t0 && tk.p === pl.id && tk.d === di && Array.isArray(tk.x) ? tk.x : [];
    return { pl, di, day: pl.days[di], next: done && done.p === pl.id ? pl.days[(di + 1) % n] : pl.days[di], done, ticks };
  }
  function earned(d, w) {
    const cur = myGoal(d), reached = !!(cur && cur.v.g !== 'fit' && CB.goal.calc(cur.v, nowKg(d, cur.v)).reached);
    return T.badges(w.log, (d.vt || [])[1] || 0, reached);
  }
  const suggest = (g) => (g === 'lose' ? 'f4' : g === 'gain' ? 'm4' : g === 'fit' ? 'fit3' : 'b3');

  function trainTab(d) {
    const w = woOf(d), td = today(d, w), c = T.counts(w.log);
    return '<div class="tr-stats">' +
        '<div class="tr-st' + (c.week ? ' hot' : '') + '"><b>' + c.week + '</b><small>' + (c.week === 1 ? 'Workout' : 'Workouts') + ' this week</small></div>' +
        '<div class="tr-st' + (c.streak ? ' hot' : '') + '"><b>' + c.streak + '</b><small>' + (c.streak === 1 ? 'Week' : 'Weeks') + ' in a row</small></div>' +
        '<div class="tr-st"><b>' + c.n + '</b><small>' + (c.n === 1 ? 'Workout' : 'Workouts') + ' in all</small></div></div>' +
      (td.pl || td.done ? workoutCard(d, td) : pickCard()) +
      ptCard(d) + weekCard(w, td, c) + badgeCard(d, w) + classCard(d) +
      (td.pl ? allDays(td.pl) : '') +
      '<button class="btn wide m-share" type="button" data-act="share">' + icon('share') + ' Share my progress</button>' +
      '<p class="m-foot">Your workouts are saved on this phone. New to an exercise? Ask a trainer to show you.</p>';
  }

  function pickCard() {
    return '<section class="m-card wo-card"><div class="m-row"><span class="m-ic lime">' + icon('dumbbell') + '</span><div><b>Get a workout plan</b><small>Ready-made plans for the gym or for home. Each day shows what to do, and you tick off each exercise.</small></div></div>' +
      '<button class="btn primary wide" type="button" data-act="woPick">' + icon('dumbbell') + ' Choose a plan</button></section>';
  }

  function workoutCard(d, td) {
    if (td.done) {
      return '<section class="m-card wo-card done" id="mWo"><div class="wo-done">' + icon('check') + '<div><b>Workout done today</b><small>Great work. Drink water, eat well and sleep 7 to 8 hours.</small></div></div>' +
        (td.next ? '<p class="wo-next">' + icon('calendar') + '<span>Next time: <b>' + esc(td.next.n) + '</b></span></p>' : '') +
        '<button class="link" type="button" data-act="woUndo">' + icon('undo') + ' Undo</button></section>';
    }
    const pl = td.pl, ex = td.day.ex, n = td.ticks.length, all = n === ex.length;
    const from = !woOf(d).p && d.wo === pl.id ? ' · from your trainer' : '';
    return '<section class="m-card wo-card" id="mWo"><div class="wo-h"><div><small>Today’s workout · day ' + (td.di + 1) + ' of ' + pl.days.length + '</small><b>' + esc(td.day.n) + '</b></div>' +
        '<span class="wo-n' + (all ? ' all' : '') + '" id="woN" aria-live="polite">' + n + '/' + ex.length + '</span></div>' +
      '<ul class="wo-ex">' + ex.map((e, i) => '<li><label class="ex"><input type="checkbox" name="ex" value="' + i + '"' + (td.ticks.includes(i) ? ' checked' : '') + '><i>' + icon('check') + '</i><span><b>' + esc(e[0]) + '</b><small>' + esc(e[1]) + '</small></span></label></li>').join('') + '</ul>' +
      '<button class="btn primary lg wide' + (all ? ' ready' : '') + '" type="button" data-act="woDone" id="woDone">' + icon('check') + ' Workout done</button>' +
      '<p class="wo-tip">Tick each exercise as you finish it. Rest about a minute between sets.</p>' +
      '<p class="wo-plan"><span>Plan: <b>' + esc(pl.name) + '</b>' + from + '</span><button class="link" type="button" data-act="woPick">Change</button></p></section>';
  }

  function ptCard(d) {
    if (!d.pt) return '';
    const left = d.pt[0], n = d.pt[1], coach = d.pt[2], done = Math.max(0, n - left);
    return '<section class="m-card ptc"><div class="m-row"><span class="m-ic lime">' + icon('users') + '</span><div><b>Personal training' + (coach ? ' with ' + esc(coach) : '') + '</b><small>' +
      (left ? plural(left, 'session') + ' left of ' + n : 'All ' + plural(n, 'session') + ' done') + '</small></div></div>' +
      '<div class="pt-dots" aria-hidden="true">' + Array.from({ length: n }, (x, i) => '<i' + (i < done ? ' class="on"' : '') + '></i>').join('') + '</div>' +
      '<button class="btn wa wide" type="button" data-act="ptBook">' + icon('chat') + (left ? ' Book my next session' : ' Ask about a new pack') + '</button></section>';
  }

  function weekCard(w, td, c) {
    const days = T.weekDays(w.log), L = ['M', 'T', 'W', 'T', 'F', 'S', 'S'], N = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    const per = td.pl ? td.pl.per : 3, did = days.map((x, i) => (x.on ? N[i] : '')).filter(Boolean);
    const note = c.streak ? '<b>' + plural(c.streak, 'week') + ' in a row</b> with 2 or more workouts. ' + (c.week >= 2 ? 'Keep it going!' : 'Do 2 this week to keep it going.') :
      'Work out 2 or more times this week to start a streak.';
    return '<section class="m-card wk"><div class="wk-h"><h3 class="g-h">This week</h3><span>' + c.week + ' of ' + per + ' workouts</span></div>' +
      '<div class="wk-days" role="img" aria-label="' + (did.length ? 'Workouts this week: ' + did.join(', ') : 'No workouts yet this week') + '">' +
        days.map((x, i) => '<span class="wk-d' + (x.on ? ' on' : '') + (x.today ? ' today' : '') + (x.future ? ' fut' : '') + '"><i>' + (x.on ? icon('check') : '') + '</i><small>' + L[i] + '</small></span>').join('') + '</div>' +
      '<p class="wk-note">' + icon('flame') + '<span>' + note + '</span></p></section>';
  }

  function badgeCard(d, w) {
    const b = earned(d, w), n = b.filter((x) => x.on).length;
    return '<section class="m-card bdg"><div class="wk-h"><h3 class="g-h">My badges</h3><span>' + n + ' of ' + b.length + '</span></div><div class="bdg-g">' +
      b.map((x, i) => '<button class="bdg-b' + (x.on ? ' on' : '') + '" type="button" data-act="badge" data-i="' + i + '" aria-label="' + esc(x.name) + (x.on ? ', earned' : ', not earned yet') + '"><i>' + icon(x.on ? x.icon : 'lock') + '</i><small>' + esc(x.name) + '</small></button>').join('') +
      '</div><p class="bdg-how" id="bdgHow" aria-live="polite">Tap a badge to see how to earn it.</p></section>';
  }

  function classCard(d) {
    const list = classes(d), day = new Date().getDay();
    if (!list.length) return '';
    return '<section class="m-card cls" id="mCls"><h3 class="g-h">Classes at the gym</h3><ul class="cl-l">' + list.map((c) => {
      const on = (c[1] >> day) & 1;
      return '<li><span class="cl-t">' + U.hm(c[2]) + '</span><span><b>' + esc(c[0]) + '</b><small>' + daysText(c[1]) + ' · ' + c[3] + ' min' + (c[4] ? ' · ' + esc(c[4]) : '') + '</small></span>' + (on ? '<em>Today</em>' : '') + '</li>';
    }).join('') + '</ul></section>';
  }

  function allDays(pl) {
    return '<details class="m-card wo-all"><summary><span><small>My workout plan</small><b>' + esc(pl.name) + '</b></span>' + icon('chev') + '</summary>' +
      '<p class="muted sm">' + esc(pl.about) + ' ' + pl.per + ' days a week. The days take turns, whatever day of the week it is.</p>' +
      pl.days.map((x, i) => '<div class="wo-day"><b>Day ' + (i + 1) + ': ' + esc(x.n) + '</b><ul>' + x.ex.map((e) => '<li><span>' + esc(e[0]) + '</span><small>' + esc(e[1]) + '</small></li>').join('') + '</ul></div>').join('') +
      '<button class="btn wide" type="button" data-act="woPick">' + icon('refresh') + ' Change plan</button></details>';
  }

  function pickModal(d) {
    const w = woOf(d), cur = planId(d, w), g = (myGoal(d) || { v: {} }).v.g, sug = suggest(g), on = cur || d.wo || sug;
    U.modal('Choose a workout plan',
      '<p class="muted">Pick the one that fits you. You can change it any time.</p>' +
      '<div class="wo-picks" role="radiogroup" aria-label="Workout plan">' + T.PLANS.map((p) => {
        const tag = p.id === d.wo ? 'Your trainer’s pick' : !d.wo && g && p.id === sug ? 'Good for your goal' : '';
        return '<label class="wo-pick"><input type="radio" name="wp" value="' + p.id + '"' + (p.id === on ? ' checked' : '') + '><span><b>' + esc(p.name) + (tag ? ' <i class="tag gold">' + tag + '</i>' : '') + '</b><small>' + p.per + ' days a week · ' + esc(p.lvl) + '</small><em>' + esc(p.about) + '</em></span></label>';
      }).join('') + '</div>' +
      '<div class="modal-actions"><button class="btn ghost" type="button" data-close>Cancel</button><button class="btn primary" type="button" id="wpOk">Use this plan</button></div>',
      (card, close) => {
        $('#wpOk', card).addEventListener('click', () => {
          const id = ($('input[name=wp]:checked', card) || {}).value;
          if (!id || !T.plan(id)) return;
          const x = woOf(d);
          x.p = id === d.wo ? '' : id;
          x.tick = null;
          if (!woSave(d, x)) { U.toast('This phone’s storage is full, so the plan wasn’t saved', 'warn'); return; }
          close();
          draw(false);
          const td = today(d, x);
          U.toast(td.done ? 'Plan saved' : 'Plan saved. Today: ' + td.day.n);
        });
      }, { cls: 'sheet', focus: false });
  }

  function tick() {
    const d = data, w = woOf(d), td = today(d, w);
    if (!td.pl || td.done) return;
    const x = $$('input[name=ex]:checked', host).map((i) => +i.value), all = x.length === td.day.ex.length;
    w.tick = { t: S.sod(Date.now()), p: td.pl.id, d: td.di, x };
    woSave(d, w);
    const n = $('#woN', host), b = $('#woDone', host);
    if (n) { n.textContent = x.length + '/' + td.day.ex.length; n.classList.toggle('all', all); }
    if (b) b.classList.toggle('ready', all);
  }

  function woDone(d) {
    const w = woOf(d), td = today(d, w);
    if (!td.pl || td.done) return;
    const had = earned(d, w).filter((x) => x.on).map((x) => x.id);
    w.log = w.log.concat([{ t: Date.now(), d: td.di, p: td.pl.id }]);
    w.tick = null;
    if (!woSave(d, w)) { U.toast('This phone’s storage is full, so the workout wasn’t saved', 'warn'); return; }
    const nb = earned(d, w).filter((x) => x.on && !had.includes(x.id)), c = T.counts(w.log);
    draw(false);
    U.burstAt($('#mWo', host));
    if (nb.length) setTimeout(() => U.burstAt($('.bdg', host)), 500);
    U.toast('Workout saved. ' + (nb.length ? 'New badge: ' + nb.map((x) => x.name).join(', ') + '!' : 'That’s ' + plural(c.week, 'workout') + ' this week.'), 'ok', { label: 'Undo', fn: () => woUndo(d) });
  }
  function woUndo(d) {
    const w = woOf(d), last = w.log[w.log.length - 1];
    if (!last || S.sod(last.t) !== S.sod(Date.now())) return;
    w.log = w.log.slice(0, -1);
    const pl = T.plan(last.p);
    w.tick = pl ? { t: S.sod(Date.now()), p: last.p, d: last.d, x: pl.days[last.d % pl.days.length].ex.map((x, i) => i) } : null;
    woSave(d, w);
    draw(false);
    U.toast('Workout taken off');
  }

  /* ---------- my goal ---------- */
  // The member's own goal on this phone, else the goal plan the gym made for them.
  function myGoal(d) {
    if (preview() && tmpGoal) return { v: tmpGoal, own: true };
    const o = readMe(), own = !preview() && o.goal ? S.cleanBody(o.goal[gkey(d)]) : null;
    if (own) return { v: own, own: true };
    const q = S.cleanBody(d.q);
    return q ? { v: q, own: false } : null;
  }
  // Weigh-ins since the goal was set; the latest is "now".
  const since = (d, v) => { const from = S.fromIso(v.at) || 0; return weights(d).filter((x) => S.sod(x.t) >= from); };
  const nowKg = (d, v) => { const w = since(d, v); return w.length ? w[w.length - 1].kg : v.w; };
  function pctOf(v, now) {
    const total = Math.abs(v.w - v.t), done = v.g === 'lose' ? v.w - now : now - v.w;
    return Math.round(Math.max(0, Math.min(1, total ? done / total : 1)) * 100);
  }

  function goalHome(d) {
    const G = CB.goal, cur = myGoal(d);
    if (!cur) {
      return '<section class="m-card"><div class="m-row"><span class="m-ic lime">' + icon('target') + '</span><div><b>Set your fitness goal</b><small>See how much to eat each day, and when you can reach your goal.</small></div></div>' +
        '<button class="btn primary wide" type="button" data-tab="goal">' + icon('target') + ' Set my goal</button></section>';
    }
    const v = cur.v, r = G.calc(v, nowKg(d, v)), fit = v.g === 'fit', pct = fit ? 0 : pctOf(v, r.w);
    return '<button class="m-card gp mini" type="button" data-tab="goal"><span class="gp-h"><span><small>My goal</small><b>' + esc(G.title(v)) + '</b></span>' +
      (fit ? icon('chev') : '<span class="gp-pct">' + pct + '%</span>') + '</span>' +
      (fit ? '' : '<span class="gp-bar"><i style="--p:' + pct + '%"></i></span>') +
      '<span class="gp-note">' + (r.reached ? 'Goal reached. Well done!' : fit ? G.kg(r.w) + ' now' : G.kg(r.togo) + ' to go') + ' · ' + r.kcal.toLocaleString('en-IN') + ' kcal and ' + r.protein + ' g protein a day</span></button>';
  }

  function goalTab(d) {
    const G = CB.goal, cur = myGoal(d);
    if (!cur || goalEdit) {
      const w = weights(d), last = w.length ? w[w.length - 1].kg : '';
      const base = cur ? Object.assign({}, cur.v, { w: last || cur.v.w }) : { w: last };
      return '<h2 class="m-h">' + (cur ? 'Change my goal' : 'My goal') + '</h2>' +
        '<p class="m-sub">' + (cur ? 'Update your weight, or choose a new goal.' : 'Answer a few questions. You’ll see how much to eat each day, and when you can reach your goal.') + '</p>' +
        '<section class="m-card">' + G.form('goalForm', base, { cancel: !!cur, submit: cur ? 'Update my plan' : 'Get my plan' }) + '</section>' +
        (cur ? '' : weightCard(d) + measureCard(d) + photoCard(d)) + '<p class="m-foot">' + G.NOTE + '</p>';
    }
    const v = cur.v, r = G.calc(v, nowKg(d, v));
    return '<h2 class="m-h">My goal</h2>' + progressCard(d, v, r, cur.own) +
      '<section class="m-card"><h3 class="g-h">Every day</h3>' + G.plan(v, r) + '</section>' +
      dietCard(v, r) +
      '<section class="m-card"><h3 class="g-h">My body</h3>' + G.bodyCard(v, r) + '</section>' +
      measureCard(d) + photoCard(d) +
      '<section class="m-card"><h3 class="g-h">How to get there</h3>' + G.tips(v) + '</section>' +
      helpCard(d) +
      '<div class="m-actions"><button class="btn" type="button" data-act="goalEdit">' + icon('edit') + ' Change goal</button><button class="btn wa" type="button" data-act="goalShare">' + icon('chat') + ' Ask a trainer</button></div>' +
      '<button class="btn wide m-share" type="button" data-act="share">' + icon('share') + ' Share my progress</button>' +
      '<p class="m-foot">' + G.NOTE + '</p>';
  }

  function progressCard(d, v, r, own) {
    const G = CB.goal, w = since(d, v), now = r.w, from = S.fromIso(v.at);
    const series = (w.length && S.sod(w[0].t) === from ? [] : [v.w]).concat(w.map((x) => x.kg));
    let main = '', note = '', badge = '';
    if (v.g === 'fit') {
      const diff = Math.round((now - v.w) * 10) / 10;
      main = '<div class="gp-now"><b>' + G.kg(now) + '</b><small>' + (w.length ? 'Weighed ' + U.rel(w[w.length - 1].t) : 'When you set your goal') + '</small></div>';
      note = Math.abs(diff) <= 1 ? 'You’re within 1 kg of your weight. Keep it up.' : (diff > 0 ? 'Up ' : 'Down ') + G.kg(Math.abs(diff)) + ' since ' + date(from) + '. ' + (diff > 0 ? 'Walk a little more and cut snacks.' : 'Eat a little more to stay strong.');
    } else {
      const pct = pctOf(v, now), done = Math.round(Math.abs(now - v.w) * 10) / 10;
      badge = '<span class="gp-pct">' + pct + '%</span>';
      main = '<div class="gp-bar" role="progressbar" aria-label="Progress to your goal" aria-valuenow="' + pct + '" aria-valuemin="0" aria-valuemax="100"><i style="--p:' + pct + '%"></i></div>' +
        '<div class="gp-ends"><span><b>' + G.kg(v.w) + '</b><small>Start</small></span><span><b>' + G.kg(now) + '</b><small>Now</small></span><span><b>' + G.kg(v.t) + '</b><small>Goal</small></span></div>';
      note = r.reached ? 'You’ve reached your goal. Well done! Set a new one to keep going.' :
        (pct > 0 && done >= 0.1 ? G.kg(done) + (v.g === 'lose' ? ' down, ' : ' up, ') : '') + G.kg(r.togo) + ' to go.' + (r.weeks ? ' At ' + r.rate + ' kg a week, you’ll get there by about ' + dateY(r.by) + '.' : '');
    }
    return '<section class="m-card gp"><div class="gp-h"><div><small>' + (own ? 'Set ' + date(from) : 'Goal from ' + esc(d.g.n)) + '</small><b>' + esc(G.title(v)) + '</b></div>' + badge + '</div>' + main +
      '<p class="gp-note">' + note + '</p>' + (series.length > 1 ? U.spark(series.slice(-30), 'Weight from ' + series[0] + ' to ' + series[series.length - 1] + ' kg') : '') + weighForm() + '</section>';
  }

  // A sample day of Indian food, sized to the goal's calories and protein.
  function dietCard(v, r) {
    const type = U.pref('diet', 'v'), x = T.diet(type, r.kcal, r.protein, v.g);
    return '<section class="m-card diet" id="mDiet"><h3 class="g-h">What to eat</h3>' +
      '<div class="seg" role="radiogroup" aria-label="What you eat">' + T.DIETS.map(([k, l]) => '<label><input type="radio" name="diet" value="' + k + '"' + (k === type ? ' checked' : '') + '><span>' + l + '</span></label>').join('') + '</div>' +
      '<p class="dt-sum">A sample day with about <b>' + x.kcal.toLocaleString('en-IN') + ' kcal</b> and <b>' + x.protein + ' g protein</b>.</p>' +
      '<div class="dt-meals">' + x.meals.map((m) => '<div class="dt-m"><b>' + esc(m.name) + '</b><ul>' + m.items.map((i) => '<li>' + esc(i) + '</li>').join('') + '</ul></div>').join('') + '</div>' +
      (x.short ? '<p class="dt-tip">' + icon('alert') + '<span>This day is about ' + x.short + ' g short of your protein. Add a scoop of whey protein, or have more soya chunks, paneer or dal.</span></p>' : '') +
      '<small class="dt-note">Swap any food for a similar one you like. Use 2 to 3 teaspoons of oil a day, and go easy on sugar and fried snacks.</small></section>';
  }

  /* ---------- measurements and photos (on this phone only) ---------- */
  const MS = [['waist', 'Waist'], ['chest', 'Chest'], ['arm', 'Arms'], ['hip', 'Hips'], ['thigh', 'Thighs']];
  const MS_RANGE = { waist: [40, 200], chest: [50, 200], arm: [15, 70], hip: [50, 200], thigh: [25, 100] };
  // Waist and hips going down, and chest and arms going up, is what most people want to see.
  const MS_GOOD = { waist: -1, hip: -1, chest: 1, arm: 1, thigh: 0 };
  const inches = () => U.pref('msu', 'cm') === 'in';
  const inUnit = (cm, inch) => Math.round((inch ? cm / 2.54 : cm) * 10) / 10;
  const num1 = (x) => (Math.round(x * 10) % 10 ? x.toFixed(1) : String(Math.round(x)));
  const unitSeg = (name, inch) => '<div class="seg sm" role="radiogroup" aria-label="Unit"><label><input type="radio" name="' + name + '" value="cm"' + (inch ? '' : ' checked') + '><span>cm</span></label><label><input type="radio" name="' + name + '" value="in"' + (inch ? ' checked' : '') + '><span>inches</span></label></div>';
  function msOf(d) {
    const l = (me().ms || {})[gkey(d)];
    return Array.isArray(l) ? l.filter((x) => x && x.t && x.v && typeof x.v === 'object') : [];
  }

  function measureCard(d) {
    const list = msOf(d), inch = inches(), u = inch ? 'in' : 'cm', last = list[list.length - 1];
    let body = '';
    if (!last) body = '<p class="muted sm ms-empty">The scale doesn’t show everything. Measure every 2 to 4 weeks to see your body change, even when your weight stays the same.</p>';
    else {
      body = '<ul class="ms-l">' + MS.map(([k, n]) => {
        const has = list.filter((x) => +x.v[k] > 0);
        if (!has.length) return '';
        const f = has[0], l = has[has.length - 1], v = +l.v[k], ch = f !== l ? Math.round((v - f.v[k]) * 10) / 10 : null;
        const good = ch && MS_GOOD[k] && Math.sign(ch) === MS_GOOD[k];
        return '<li><span>' + n + '</span><b>' + num1(inUnit(v, inch)) + ' ' + u + '</b><em' + (good ? ' class="good"' : '') + '>' +
          (ch == null ? '' : ch === 0 ? 'same' : (ch > 0 ? '+' : '−') + num1(inUnit(Math.abs(ch), inch)) + ' ' + u) + '</em></li>';
      }).join('') + '</ul><small class="ms-when">Measured ' + date(last.t) + (list.length > 1 ? ' · change since ' + date(list[0].t) : '') + '</small>';
    }
    return '<section class="m-card ms" id="mMs"><div class="ms-h"><h3 class="g-h">Body measurements</h3>' + unitSeg('msu', inch) + '</div>' + body +
      '<button class="btn wide" type="button" data-act="msAdd">' + icon('ruler') + (last ? ' Add new measurements' : ' Add my measurements') + '</button></section>';
  }

  function msModal(d) {
    let inch = inches();
    const last = msOf(d).slice(-1)[0];
    const ph = (k) => (last && +last.v[k] > 0 ? num1(inUnit(+last.v[k], inch)) : '');
    U.modal('Add measurements',
      '<form class="form" id="msForm" novalidate><div class="fld"><span>Unit</span>' + unitSeg('mu', inch) + '</div>' +
        '<div class="ms-f">' + MS.map(([k, n]) => '<label class="fld"><span>' + n + ' (<i class="mu">' + (inch ? 'inches' : 'cm') + '</i>)</span><input name="' + k + '" type="number" inputmode="decimal" step="0.1" min="0" autocomplete="off" placeholder="' + ph(k) + '"></label>').join('') + '</div>' +
        '<p class="fine ms-how">Use a soft tape, in the morning before you eat. Waist: at your belly button. Chest, arms and thighs: at the widest part. Hips: around the widest part of your bottom. Fill in only what you measured.</p>' +
        '<p class="err" id="msErr" role="alert"></p>' +
        '<div class="modal-actions"><button class="btn ghost" type="button" data-close>Cancel</button><button class="btn primary" type="submit">Save</button></div></form>',
      (card, close) => {
        const f = $('#msForm', card), err = $('#msErr', card);
        f.addEventListener('change', (e) => {
          if (e.target.name !== 'mu') return;
          const was = inch;
          inch = e.target.value === 'in';
          if (was === inch) return;
          $$('.mu', card).forEach((i) => { i.textContent = inch ? 'inches' : 'cm'; });
          MS.forEach(([k]) => {
            const el = f.elements[k], x = parseFloat(String(el.value).replace(',', '.'));
            if (x > 0) el.value = num1(Math.round((inch ? x / 2.54 : x * 2.54) * 10) / 10);
            el.placeholder = ph(k);
          });
        });
        f.addEventListener('submit', (e) => {
          e.preventDefault();
          const v = {};
          let why = '', at = null;
          MS.forEach(([k, n]) => {
            const raw = String(f.elements[k].value).trim().replace(',', '.');
            if (!raw || why) return;
            const cm = Math.round((inch ? parseFloat(raw) * 2.54 : parseFloat(raw)) * 10) / 10, lim = MS_RANGE[k];
            if (!(cm >= lim[0] && cm <= lim[1])) { why = 'Check the ' + n.toLowerCase() + '. It should be between ' + num1(inUnit(lim[0], inch)) + ' and ' + num1(inUnit(lim[1], inch)) + ' ' + (inch ? 'inches' : 'cm') + '.'; at = f.elements[k]; return; }
            v[k] = cm;
          });
          if (!why && !Object.keys(v).length) { why = 'Type at least one measurement.'; at = f.elements.waist; }
          if (why) { err.textContent = why; if (at) at.focus(); return; }
          U.setPref('msu', inch ? 'in' : 'cm');
          const o = me(), key = gkey(d), t0 = S.sod(Date.now());
          o.ms = o.ms || {};
          const list = Array.isArray(o.ms[key]) ? o.ms[key] : [], same = list.find((x) => x && S.sod(x.t) === t0);
          if (same) Object.assign(same.v, v); else list.push({ t: Date.now(), v });
          o.ms[key] = list.slice(-60);
          if (!keep(o)) { err.textContent = 'This phone’s storage is full, so this couldn’t be saved.'; return; }
          close();
          draw(false);
          U.toast('Measurements saved');
        });
      });
  }

  const readPics = () => { try { return JSON.parse(localStorage.getItem(PIC_KEY)) || {}; } catch (e) { return {}; } };
  function picsOf(d) {
    const l = (preview() ? memPics || {} : readPics())[gkey(d)];
    return Array.isArray(l) ? l.filter((x) => x && x.t && /^data:image\/(jpeg|png|webp);base64,[a-z0-9+/=]+$/i.test(String(x.src))) : [];
  }
  function savePics(d, list) {
    if (preview()) { memPics = memPics || {}; memPics[gkey(d)] = list; return true; }
    const all = readPics();
    all[gkey(d)] = list;
    try { localStorage.setItem(PIC_KEY, JSON.stringify(all)); return true; } catch (e) { return false; }
  }
  const thumb = (p, i, label) => '<button class="ph-t" type="button" data-act="phView" data-i="' + i + '"><img src="' + esc(p.src) + '" alt="Progress photo from ' + date(p.t) + '" loading="lazy">' +
    (label ? '<small>' + label + ' · ' + date(p.t, { day: 'numeric', month: 'short' }) + '</small>' : '') + '</button>';

  function photoCard(d) {
    const ps = picsOf(d);
    let body;
    if (!ps.length) body = '<p class="muted sm ms-empty">Take a photo every 2 to 4 weeks, in the same spot and light. Side by side, they show changes the scale can’t.</p>';
    else if (ps.length === 1) body = '<div class="ph-vs">' + thumb(ps[0], 0, 'First') + '<div class="ph-wait">' + icon('camera') + '<small>Add your next photo in 2 to 4 weeks</small></div></div>';
    else {
      const a = ps[0], b = ps[ps.length - 1], wk = Math.round(S.diffDays(S.sod(a.t), S.sod(b.t)) / 7);
      body = '<div class="ph-vs">' + thumb(a, 0, 'First') + thumb(b, ps.length - 1, 'Latest') + '</div>' +
        '<p class="ph-gap">' + (wk >= 1 ? plural(wk, 'week') + ' apart' : 'A few days apart') + '</p>' +
        (ps.length > 2 ? '<div class="ph-all">' + ps.slice(1, -1).map((p, j) => thumb(p, j + 1, '')).join('') + '</div>' : '');
    }
    return '<section class="m-card ph"><div class="ms-h"><h3 class="g-h">Progress photos</h3><span class="ph-lock">' + icon('lock') + ' Only on this phone</span></div>' + body +
      '<button class="btn wide" type="button" data-act="phAdd">' + icon('camera') + ' Add a photo</button></section>';
  }

  // Photos are made smaller before they're saved, so a phone can keep a dozen of them.
  function shrink(file, max, q) {
    return new Promise((ok, fail) => {
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => {
        try {
          const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(img.naturalWidth * k));
          c.height = Math.max(1, Math.round(img.naturalHeight * k));
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          URL.revokeObjectURL(url);
          ok(c.toDataURL('image/jpeg', q));
        } catch (e) { fail(e); }
      };
      img.onerror = () => { URL.revokeObjectURL(url); fail(new Error('not a picture')); };
      img.src = url;
    });
  }
  function addPhoto(d) {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = 'image/*';
    inp.addEventListener('change', () => {
      const f = inp.files && inp.files[0];
      if (!f) return;
      shrink(f, 720, 0.72).then((src) => {
        const list = picsOf(d).concat([{ t: Date.now(), src }]);
        // Keep the first photo and the latest ones.
        while (list.length > 12) list.splice(1, 1);
        if (!savePics(d, list)) { U.toast('There’s no space left for photos on this phone. Delete an old one first.', 'warn'); return; }
        draw(false);
        U.toast('Photo saved on this phone');
      }).catch(() => U.toast('That photo couldn’t be opened. Try another one.', 'warn'));
    });
    inp.click();
  }
  function photoModal(d, i) {
    const p = picsOf(d)[i];
    if (!p) return;
    U.modal('Photo from ' + dateY(p.t), '<img class="ph-big" src="' + esc(p.src) + '" alt="Progress photo from ' + dateY(p.t) + '">' +
      '<div class="modal-actions"><button class="btn ghost red-t" type="button" id="phDel">' + icon('trash') + ' Delete</button><button class="btn primary" type="button" data-close>Close</button></div>',
      (card) => $('#phDel', card).addEventListener('click', () => U.confirm({ title: 'Delete this photo?', text: 'It’s only on this phone, so it can’t be brought back.', ok: 'Delete', danger: true,
        onOk: () => { savePics(d, picsOf(d).filter((x) => !(x.t === p.t && x.src === p.src))); draw(false); U.toast('Photo deleted'); } })), { focus: false });
  }

  /* ---------- share my progress ----------
     A picture for WhatsApp status or Instagram, drawn on the phone. Only the first name is on it. */
  function facts(d) {
    const w = woOf(d), c = T.counts(w.log), cur = myGoal(d);
    let head = '', sub = '', pct = -1, goal = '';
    if (cur) {
      const v = cur.v, now = nowKg(d, v), diff = Math.round(Math.abs(now - v.w) * 10) / 10;
      goal = CB.goal.title(v);
      if (v.g !== 'fit') pct = pctOf(v, now);
      if (v.g === 'lose' && now < v.w && diff >= 0.5) head = 'Down ' + num1(diff) + ' kg';
      else if (v.g === 'gain' && now > v.w && diff >= 0.5) head = 'Up ' + num1(diff) + ' kg';
      if (head) sub = 'since ' + dateY(S.fromIso(v.at) || Date.now());
    }
    if (!head && c.n) { head = plural(c.n, 'workout'); sub = 'and counting'; }
    if (!head) { head = 'Day one'; sub = 'Starting my fitness journey'; }
    return { head, sub, goal, pct, n: c.n, streak: c.streak, badges: earned(d, w).filter((x) => x.on).length, total: T.BADGES.length, visits: (d.vt || [])[1] || 0 };
  }
  function rr(x, l, t, w, h, r) {
    x.beginPath();
    x.moveTo(l + r, t); x.arcTo(l + w, t, l + w, t + h, r); x.arcTo(l + w, t + h, l, t + h, r); x.arcTo(l, t + h, l, t, r); x.arcTo(l, t, l + w, t, r);
    x.closePath();
  }
  // The biggest font size (down to min) at which text fits in w.
  function fitFont(x, text, size, weight, fam, w, min, narrow) {
    let s = size;
    for (;;) {
      x.font = weight + ' ' + s + 'px ' + fam;
      if (narrow && 'fontStretch' in x) x.fontStretch = 'condensed';
      if (x.measureText(text).width <= w || s <= min) return s;
      s -= 4;
    }
  }
  function drawShare(d) {
    const W = 1080, H = 1350, P = 84, f = facts(d), g = d.g;
    const FD = 'Archivo, "Arial Narrow", sans-serif', FB = 'Inter, system-ui, sans-serif';
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const x = c.getContext('2d');
    const glow = (cx, cy, r, col) => { const gr = x.createRadialGradient(cx, cy, 0, cx, cy, r); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(12,12,14,0)'); x.fillStyle = gr; x.fillRect(0, 0, W, H); };
    x.fillStyle = '#0c0c0e'; x.fillRect(0, 0, W, H);
    glow(W, 0, 980, 'rgba(212,255,58,0.30)');
    glow(0, H, 900, 'rgba(255,65,54,0.22)');
    // The gym
    rr(x, P, P, 104, 104, 30); x.fillStyle = '#d4ff3a'; x.fill();
    x.fillStyle = '#1b2100'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '800 40px ' + FB;
    x.fillText(U.initials(g.n), P + 52, P + 54);
    x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.fillStyle = '#f4f4f5';
    fitFont(x, g.n, 44, 700, FB, W - P * 2 - 132, 26); x.fillText(g.n, P + 132, P + (g.a ? 46 : 66));
    if (g.a) { x.fillStyle = '#9b9ba4'; fitFont(x, g.a, 32, 500, FB, W - P * 2 - 132, 22); x.fillText(g.a, P + 132, P + 92); }
    // The headline
    let y = 400;
    x.fillStyle = '#d4ff3a'; x.font = '700 34px ' + FB;
    x.fillText((first(d.m.n) + '’s progress').toUpperCase(), P, y);
    y += 170;
    x.fillStyle = '#ffffff';
    fitFont(x, f.head.toUpperCase(), 190, 800, FD, W - P * 2, 80, true); x.fillText(f.head.toUpperCase(), P, y);
    x.fontStretch && (x.fontStretch = 'normal');
    if (f.sub) { y += 74; x.fillStyle = '#c9c9cf'; fitFont(x, f.sub, 44, 500, FB, W - P * 2, 28); x.fillText(f.sub, P, y); }
    // Goal progress
    if (f.pct >= 0) {
      y += 104;
      x.fillStyle = '#9b9ba4'; fitFont(x, 'Goal: ' + f.goal, 34, 600, FB, W - P * 2 - 160, 24); x.fillText('Goal: ' + f.goal, P, y);
      x.textAlign = 'right'; x.fillStyle = '#d4ff3a'; x.font = '800 40px ' + FB; x.fillText(f.pct + '%', W - P, y); x.textAlign = 'left';
      y += 30;
      rr(x, P, y, W - P * 2, 28, 14); x.fillStyle = '#26262c'; x.fill();
      rr(x, P, y, Math.max(28, (W - P * 2) * f.pct / 100), 28, 14); x.fillStyle = '#d4ff3a'; x.fill();
    }
    // Four numbers
    const st = [[f.n, f.n === 1 ? 'workout' : 'workouts'], [f.streak, f.streak === 1 ? 'week in a row' : 'weeks in a row'], [f.badges + '/' + f.total, 'badges'], [f.visits, f.visits === 1 ? 'gym visit' : 'gym visits']];
    const top = H - 482, cw = (W - P * 2 - 24) / 2, ch = 168;
    st.forEach((s, i) => {
      const l = P + (i % 2) * (cw + 24), t = top + Math.floor(i / 2) * (ch + 24);
      rr(x, l, t, cw, ch, 32); x.fillStyle = 'rgba(255,255,255,0.06)'; x.fill();
      x.strokeStyle = 'rgba(255,255,255,0.10)'; x.lineWidth = 2; x.stroke();
      x.fillStyle = i === 1 && s[0] ? '#d4ff3a' : '#ffffff'; fitFont(x, String(s[0]), 80, 800, FD, cw - 64, 40, true); x.fillText(String(s[0]), l + 34, t + 92);
      x.fontStretch && (x.fontStretch = 'normal');
      x.fillStyle = '#9b9ba4'; x.font = '500 30px ' + FB; x.fillText(s[1], l + 34, t + 138);
    });
    // Footer: the date, and the Gymzaro mark
    x.fillStyle = '#6e6e78'; x.font = '500 28px ' + FB; x.fillText(dateY(Date.now()), P, H - 66);
    const m = 44, ml = W - P - m, mt = H - 66 - 32;
    x.save(); x.translate(ml, mt); x.scale(m / 34, m / 34);
    rr(x, 0.5, 0.5, 33, 33, 9.5); x.fillStyle = '#17171b'; x.fill();
    x.strokeStyle = 'rgba(255,255,255,0.14)'; x.lineWidth = 1; x.stroke();
    x.strokeStyle = '#fff'; x.lineWidth = 3; x.lineCap = 'round'; x.lineJoin = 'round';
    x.stroke(new Path2D('M11.2 11.5H22.8L11.2 22.5H22.8'));
    x.fillStyle = '#d4ff3a'; rr(x, 7.3, 7.3, 3.4, 8.4, 1.7); x.fill(); rr(x, 23.3, 18.3, 3.4, 8.4, 1.7); x.fill();
    x.restore();
    x.textAlign = 'right'; x.fillStyle = '#9b9ba4'; x.font = '600 28px ' + FB; x.fillText('Made with ' + CB.brand.name, ml - 16, H - 66);
    return c;
  }
  function shareProgress(d) {
    const fonts = document.fonts && document.fonts.load ? Promise.all(['800 100px Archivo', '700 40px Inter', '500 30px Inter'].map((s) => document.fonts.load(s))) : Promise.resolve();
    const wait = Promise.race([fonts.catch(() => {}), new Promise((ok) => setTimeout(ok, 1500))]);
    wait.then(() => {
      const c = drawShare(d);
      c.toBlob((blob) => {
        if (!blob) { U.toast('The picture couldn’t be made on this phone', 'warn'); return; }
        const url = URL.createObjectURL(blob);
        setTimeout(() => URL.revokeObjectURL(url), 120000);
        let file = null;
        try { file = new File([blob], 'my-progress.png', { type: 'image/png' }); } catch (e) { file = null; }
        const canShare = !preview() && !!file && !!navigator.canShare && navigator.canShare({ files: [file] });
        U.modal('Share my progress', '<img class="sh-img" src="' + url + '" alt="Your progress picture">' +
          '<div class="modal-actions">' + (canShare ? '<button class="btn ghost" type="button" id="shSave">' + icon('download') + ' Save</button><button class="btn primary" type="button" id="shGo">' + icon('share') + ' Share</button>' :
            '<button class="btn primary" type="button" id="shSave">' + icon('download') + ' Save picture</button>') + '</div>' +
          '<p class="fine">' + (canShare ? 'Post it on your WhatsApp status or Instagram, or send it to a friend.' : 'Save it, then post it on your WhatsApp status or Instagram.') + ' Only your first name is on it.</p>',
          (card) => {
            $('#shSave', card).addEventListener('click', () => { if (!U.downloadBlob('my-progress.png', blob)) U.toast('Press and hold the picture to save it', 'warn'); });
            const go = $('#shGo', card);
            if (go) go.addEventListener('click', () => { navigator.share({ files: [file], title: 'My progress', text: 'My progress at ' + d.g.n }).catch(() => {}); });
          }, { cls: 'sheet', focus: false });
      }, 'image/png');
    });
  }

  // Point members who want help at the gym's coaching or diet extras.
  function helpCard(d) {
    const a = d.a.find((x) => x[3] === 'training') || d.a.find((x) => x[3] === 'nutrition');
    if (!a) return '';
    return '<section class="m-card"><div class="m-row"><span class="m-ic lime">' + icon(a[3] === 'training' ? 'dumbbell' : 'bowl') + '</span><div><b>Want a coach to help?</b><small>' + esc(a[0]) + ' · ' + money(a[1]) + (S.UNITS[a[2]] || '') + '</small></div></div>' +
      '<button class="btn wide" type="button" data-tab="shop">' + icon('bag') + ' See extras</button></section>';
  }

  /* ---------- refer a friend ---------- */
  function referCard(d) {
    const r = refInfo(d), g = d.g;
    if (!r) {
      return '<section class="m-card"><div class="m-row"><span class="m-ic lime">' + icon('gift') + '</span><div><b>Bring a friend</b><small>Training is easier together. Send them the gym’s details.</small></div></div>' +
        '<button class="btn wa wide" type="button" data-act="invite">' + icon('chat') + ' Invite on WhatsApp</button></section>';
    }
    const mine = r[0] > 0, theirs = r[1] > 0;
    const title = mine ? 'Refer a friend, get ' + plural(r[0], 'day') + ' free' : 'Bring a friend, they get ' + plural(r[1], 'day') + ' free';
    const sub = 'When a friend joins ' + esc(g.n) + ' with your name, ' + (mine ? 'you get ' + plural(r[0], 'free day') + (theirs ? ' and they get ' + plural(r[1], 'free day') : '') : 'they get ' + plural(r[1], 'free day')) + '.';
    return '<section class="m-card rf"><div class="m-row"><span class="m-ic lime">' + icon('gift') + '</span><div><b>' + title + '</b><small>' + sub + '</small></div></div>' +
      (r[2] > 0 ? '<p class="rf-stat">' + icon('users') + '<span>You’ve brought <b>' + plural(r[2], 'friend') + '</b>' + (r[3] > 0 ? ' and earned <b>' + plural(r[3], 'free day') + '</b>' : '') + '. Thank you!</span></p>' : '') +
      '<button class="btn wa wide" type="button" data-act="invite">' + icon('chat') + ' Invite on WhatsApp</button></section>';
  }

  /* ---------- my plan and extras ---------- */
  function planTab(d, I) {
    let out = '<section class="m-card now"><small>Current plan</small><b>' + esc(d.m.p) + '</b><span>' + date(I.start) + ' to ' + dateY(I.end) + '</span>' +
      '<em class="' + I.status + '">' + (I.status === 'expired' ? 'Ended ' + U.rel(I.end) : I.paused ? 'Paused till ' + date(I.till) : I.left === 0 ? 'Last day today' : plural(I.left, 'day') + ' left') + '</em></section>';
    if (d.du) out += '<section class="m-card m-alert violet"><span class="m-ic">' + icon('rupee') + '</span><div><b>' + money(d.du[0]) + ' left to pay</b><small>For ' + esc(d.du[1] || 'your plan') + '</small></div><button class="btn sm primary" type="button" data-act="payDue">Pay</button></section>';
    if (!d.p.length) return out + '<p class="m-sub">Ask at the desk about plans and prices.</p>';
    if (pick == null || !d.p[pick]) { const i = d.p.findIndex((p) => p[0] === d.m.p); pick = i < 0 ? 0 : i; }
    out += '<h2 class="m-h">Renew</h2><div class="opts" role="radiogroup" aria-label="Plans">' + d.p.map((p, i) => {
      const sv = saving(d, p);
      return '<label class="opt"><input type="radio" name="mp" value="' + i + '"' + (i === pick ? ' checked' : '') + '><span><b>' + esc(p[0]) + '</b><small>' + plural(p[1], 'month') + (sv ? ' · <em class="save">save ' + money(sv) + '</em>' : '') + '</small></span>' +
        '<span class="opt-p">' + money(p[2]) + (p[1] > 1 ? '<small>' + money(Math.round(p[2] / p[1])) + ' a month</small>' : '') + '</span></label>';
    }).join('') + '</div><div class="m-card sum" id="mSum">' + sumHtml(d, I) + '</div>' +
      '<button class="btn primary lg wide" type="button" data-act="payPlan" id="mPay">' + payLabel(d) + '</button>';
    if (d.z > 0 && I.status !== 'expired' && !I.paused) {
      const opts = [7, 14, 21, 30].filter((n) => n <= d.z);
      if (!opts.length) opts.push(d.z);
      out += '<section class="m-card pz"><div class="m-row"><span class="m-ic blue">' + icon('pause') + '</span><div><b>Going away?</b><small>Ask the gym to pause your plan instead of losing days. You have ' + plural(d.z, 'day') + ' of pause left this year.</small></div></div>' +
        '<div class="picks" role="radiogroup" aria-label="Pause length">' + opts.map((n, i) => '<label class="pick"><input type="radio" name="pz" value="' + n + '"' + (i === Math.min(1, opts.length - 1) ? ' checked' : '') + '><span>' + n + ' days</span></label>').join('') + '</div>' +
        '<button class="btn wide" type="button" data-act="askPause">' + icon('chat') + ' Ask the gym on WhatsApp</button></section>';
    }
    return out;
  }
  function sumHtml(d, I) {
    const p = d.p[pick], start = I.left >= 0 ? S.addDays(I.end, 1) : S.sod(Date.now());
    return '<div><span>New plan</span><span>' + esc(p[0]) + '</span></div><div><span>Starts</span><span>' + dateY(start) + '</span></div>' +
      '<div><span>Valid till</span><span>' + dateY(S.endFor(start, p[1])) + '</span></div><div class="tot"><span>To pay</span><span>' + money(p[2]) + '</span></div>';
  }
  const payLabel = (d) => icon('wallet') + ' Pay ' + money(d.p[pick][2]);

  /* The app once the plan has ended: renew and pay the gym, or, once renewed, open the new link the gym sends with
     the receipt. Workouts, weigh-ins and photos stay saved on the phone, and come back with the new link. */
  function lockTab(d, I) {
    return '<section class="m-card m-lock"><span class="m-lock-ic">' + icon('lock') + '</span><h1>Your plan has ended</h1>' +
      '<p>Your ' + esc(d.m.p) + ' plan at ' + esc(d.g.n) + ' ended on <b>' + dateY(I.end) + '</b>. Renew it to check in and use your app again.</p>' +
      '<small>Your workouts and progress stay saved on this phone.</small></section>' +
      planTab(d, I) +
      '<section class="m-card m-paid"><b>Renewed already?</b><small>Open the new app link ' + esc(d.g.n) + ' sent you on WhatsApp with your receipt. It opens your app again.</small>' +
      '<button class="btn wa wide" type="button" data-act="askLink">' + icon('chat') + ' Ask for my new link</button>' +
      // The app on the home screen: on an iPhone it keeps its own storage, so a link opened from WhatsApp doesn't reach it.
      (U.install.installed() && !preview() ? '<small class="m-paste">Still locked here? Press and hold the link in WhatsApp, tap Copy, then paste it here.</small>' +
        '<form class="wt-form" id="linkForm" novalidate><input name="lk" type="url" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Paste your new link" aria-label="Your new app link"><button class="btn sm primary" type="submit">Open</button></form>' : '') +
      '</section>' +
      '<p class="m-foot">Plan dates and prices as of ' + dateY(S.fromIso(d.t) || Date.now()) + '.</p>' + POW;
  }
  // A new app link pasted into the locked app (the whole WhatsApp message is fine too).
  function openPasted(text) {
    const m = /#pass=([A-Za-z0-9_-]+)/.exec(String(text || ''));
    const d = m ? S.decode(m[1]) : null;
    if (!d) { U.toast('That isn’t a Gymzaro app link. Copy the whole link from WhatsApp.', 'warn'); return; }
    if (info(d).status === 'expired') { U.toast('That link’s plan has ended too. Ask the gym for your new link.', 'warn'); return; }
    location.hash = 'pass=' + m[1];
  }

  function shopTab(d) {
    const cats = Object.keys(S.CATS).filter((k) => d.a.some((a) => a[3] === k));
    if (cat !== 'all' && !cats.includes(cat)) cat = 'all';
    const list = d.a.map((a, i) => ({ a, i })).filter((x) => cat === 'all' || x.a[3] === cat);
    return '<h2 class="m-h">Extras</h2><p class="m-sub">From ' + esc(d.g.n) + '. Pay by UPI here, or ask at the desk.</p>' +
      (cats.length > 1 ? '<div class="m-tabs" role="tablist">' + [['all', 'All']].concat(cats.map((k) => [k, S.CATS[k]])).map((c) => '<button type="button" role="tab" data-act="cat" data-c="' + c[0] + '" aria-selected="' + (cat === c[0]) + '" class="' + (cat === c[0] ? 'on' : '') + '">' + c[1] + '</button>').join('') + '</div>' : '') +
      list.map((x) => '<article class="m-card prod"><div><b>' + esc(x.a[0]) + '</b>' + (x.a[4] ? '<small>' + esc(x.a[4]) + '</small>' : '') +
        '<strong>' + money(x.a[1]) + '<em>' + (S.UNITS[x.a[2]] || '') + '</em></strong><button class="btn sm primary" type="button" data-act="buy" data-i="' + x.i + '">Get this</button></div>' +
        '<i class="art ' + esc(x.a[3]) + '">' + icon(U.CAT_ICON[x.a[3]] || 'star') + '</i></article>').join('');
  }

  /* ---------- talking to the gym ---------- */
  function toGym(text, title) {
    const g = data.g;
    U.msgModal({ title: title || 'Message ' + g.n, who: g.n, phone: g.p ? '+' + g.p : '', num: g.p, text, preview: preview(),
      note: preview() ? 'In the member’s app this opens WhatsApp with the gym’s number.' : g.p ? 'Opens WhatsApp with this message to the gym. Press send.' : 'Opens WhatsApp with this message. Choose the gym’s chat and press send.' });
  }
  const iAm = (d) => 'Hi ' + d.g.n + ', this is ' + d.m.n + ' (member ID ' + d.m.i + ').';

  /* Paying the gym, in the ways the gym chose: a UPI app, a QR, bank transfer or the desk. The money goes straight to
     the gym; then a WhatsApp message tells them, so they can record it and send the receipt. */
  const bankRow = (label, v, k) => '<div><dt>' + label + '</dt><dd>' + esc(v) + (k ? ' <button class="link" type="button" data-copy="' + k + '">Copy</button>' : '') + '</dd></div>';
  function payModal(title, amount, what) {
    const d = data, g = d.g;
    if (d.x) {
      U.modal(title, '<p class="muted">This is the example gym, so payments are switched off. In your gym’s app, this is where you pay ' + money(amount) + ' with any UPI app, straight to the gym.</p><div class="modal-actions"><button class="btn primary" type="button" data-close>OK</button></div>', null, { focus: false });
      return;
    }
    // Links made before gyms chose their ways show a UPI app when there's a UPI ID, else the desk. The QR is the gym's
    // own, uploaded by the owner (qi): a link without one shows no QR, as Gymzaro no longer makes one from the UPI ID.
    const pm = g.pm || (g.u ? [1, 1, 0, 0] : [0, 0, 0, 1]);
    const qi = S.payQrInfo(g.qr);
    const w = { upi: !!(pm[0] && g.u), qr: !!(pm[1] && qi && !qi.fixed), bank: !!(pm[2] && g.bk), desk: !!pm[3] };
    const deskLine = 'at the front desk, by cash, UPI or card.' + (g.dn ? '</p><p class="muted sm">' + esc(g.dn) : '');
    if (!w.upi && !w.qr && !w.bank) {
      U.modal(title, '<p class="muted">' + (w.desk ? 'Pay <b>' + money(amount) + '</b> for ' + esc(what) + ' ' + deskLine : 'Ask ' + esc(g.n) + ' how to pay <b>' + money(amount) + '</b> for ' + esc(what) + '.') + '</p>' +
        '<div class="modal-actions"><button class="btn wa" type="button" id="mpAsk">' + icon('chat') + ' Tell the gym on WhatsApp</button></div>',
        (card) => $('#mpAsk', card).addEventListener('click', () => toGym(iAm(d) + ' I’d like to pay for ' + what + ' (' + money(amount) + '). ' + (w.desk ? 'When can I come?' : 'How can I pay?'))), { focus: false });
      return;
    }
    const upi = g.u ? S.upiLink(g.u, g.n, amount, d.m.i + ' ' + what) : '';
    const tell = iAm(d) + ' I’ve paid ' + money(amount) + ' for ' + what + '.';
    const idLine = (id, k) => '<span class="upi-id">UPI ID <b>' + esc(id) + '</b> <button class="link" type="button" data-copy="' + k + '">Copy</button></span>';
    let h = '<p class="muted">Pay <b>' + money(amount) + '</b> to ' + esc(g.n) + '. The money goes straight to the gym' + (w.upi || w.qr ? '’s UPI account' : '') + '.</p>';
    if (w.upi) {
      h += (preview() ? '<button class="btn primary lg wide" type="button" id="mpUpi">' + icon('wallet') + ' Pay with a UPI app</button>' : '<a class="btn primary lg wide" href="' + esc(upi) + '">' + icon('wallet') + ' Pay with a UPI app</a>') +
        '<p class="fine c">Opens GPay, PhonePe, Paytm or your bank’s app.</p>';
    }
    if (w.qr) h += '<div class="upi-qr"><b class="upi-qr-h">Scan to pay ' + esc(g.n) + '</b>' + U.qrSvg(qi.text, g.n + '’s UPI QR') + '<small>' +
      (w.upi ? 'Paying from another phone? Scan this with Google Pay, PhonePe, Paytm or any UPI app.' : 'Scan this with Google Pay, PhonePe, Paytm or any UPI app. On this phone? Take a screenshot, then choose it in your UPI app’s scanner.') +
      ' Then enter <b>' + money(amount) + '</b> and pay.' + (qi.id ? idLine(qi.id, 'q') : w.upi ? idLine(g.u, 'u') : '') + '</small></div>';
    else if (w.upi) h += '<p class="fine c pay-id">' + idLine(g.u, 'u') + '</p>';
    if (w.bank) {
      const b = g.bk;
      h += '<div class="pay-bank"><h4 class="pf-h">' + icon('bank') + ' Bank transfer</h4><dl class="facts one">' + bankRow('Name', b[0]) + bankRow('Account number', b[1], 'acc') + bankRow('IFSC', b[2], 'ifsc') + (b[3] ? bankRow('Bank', b[3]) : '') + '</dl>' +
        '<p class="fine">Send ' + money(amount) + ' by IMPS, NEFT or your bank’s app. Put “' + esc(d.m.i) + '” in the note.</p></div>';
    }
    if (w.desk) h += '<p class="muted sm pay-desk">' + icon('pin') + '<span>Or pay ' + deskLine.replace('</p><p class="muted sm">', ' ') + '</span></p>';
    h += '<h4 class="pf-h">After you pay</h4><p class="muted sm">Tell the gym, so they can update your plan and send your receipt.</p>' +
      '<button class="btn wa wide" type="button" id="mpTell">' + icon('chat') + ' I’ve paid, tell the gym</button>';
    U.modal(title, h, (card) => {
      const u = $('#mpUpi', card);
      if (u) u.addEventListener('click', () => U.toast('In the member’s app, this opens their UPI app'));
      card.addEventListener('click', (e) => {
        const c = e.target.closest('[data-copy]');
        if (!c) return;
        const k = c.dataset.copy;
        if (k === 'u') U.copy(g.u, 'UPI ID');
        else if (k === 'q') U.copy(qi.id, 'UPI ID');
        else if (k === 'acc') U.copy(g.bk[1], 'Account number');
        else if (k === 'ifsc') U.copy(g.bk[2], 'IFSC');
      });
      $('#mpTell', card).addEventListener('click', () => toGym(tell));
    }, { focus: false });
  }

  /* ---------- events ---------- */
  function onClick(e) {
    const t = e.target.closest('[data-tab]');
    if (t) {
      tab = t.dataset.tab;
      goalEdit = false;
      U.setPref('mtab', tab);
      draw(true);
      const to = t.dataset.to && $('#' + t.dataset.to, host);
      if (to) to.scrollIntoView({ block: 'start', behavior: U.reduced() ? 'auto' : 'smooth' }); else toTop();
      return;
    }
    if (e.target.closest('[data-gcancel]')) { goalEdit = false; draw(false); toTop(); return; }
    const b = e.target.closest('[data-act]');
    if (!b || !data) return;
    const d = data;
    switch (b.dataset.act) {
      case 'payPlan': { const p = d.p[pick]; payModal('Renew: ' + p[0], p[2], 'the ' + p[0] + ' plan'); break; }
      case 'payDue': if (d.du) payModal('Pay what’s left', d.du[0], 'the balance (' + (d.du[1] || 'my plan') + ')'); break;
      case 'buy': { const a = d.a[+b.dataset.i]; payModal(a[0], a[1], a[0]); break; }
      case 'cat': cat = b.dataset.c; draw(false); break;
      case 'call': U.toast(preview() ? 'In the member’s app, this calls the gym' : 'The gym hasn’t added a phone number', 'warn'); break;
      case 'waGym': toGym(iAm(d)); break;
      case 'askLink': toGym(iAm(d) + ' I’ve renewed my plan. Please send me my new app link.', 'Ask for your new link'); break;
      case 'askPause': {
        const n = +($('input[name=pz]:checked', host) || { value: 14 }).value;
        toGym(iAm(d) + ' I’ll be away and would like to pause my plan for ' + n + ' days from ' + dateY(Date.now()) + '.', 'Ask for a pause');
        break;
      }
      case 'invite': {
        const g = d.g, r = refInfo(d);
        const text = 'Hey! I train at ' + g.n + (g.a ? ', ' + g.a : '') + '. ' + (r && r[1] > 0 ? 'Join with my name and you get ' + plural(r[1], 'day') + ' free on your first plan.' : (d.tr ? 'Come for a free trial workout with me.' : 'Come and train with me.')) +
          ' Tell them ' + d.m.n + ' (member ID ' + d.m.i + ') sent you.' + (g.p ? ' Call or WhatsApp the gym on +' + g.p + '.' : '');
        U.msgModal({ title: 'Invite a friend', text, num: '', preview: preview(), note: 'Opens WhatsApp with this message. Choose your friend’s chat and press send.' });
        break;
      }
      case 'goalEdit': goalEdit = true; draw(false); toTop(); break;
      case 'goalShare': {
        const cur = myGoal(d);
        if (!cur) break;
        const r = CB.goal.calc(cur.v, nowKg(d, cur.v));
        toGym(iAm(d) + ' My goal plan:\n' + CB.goal.text(cur.v, r) + '\nCan a trainer help me with my workouts and diet?', 'Ask a trainer');
        break;
      }
      case 'woPick': pickModal(d); break;
      case 'woDone': woDone(d); break;
      case 'woUndo': woUndo(d); break;
      case 'badge': {
        const x = earned(d, woOf(d))[+b.dataset.i], el = $('#bdgHow', host);
        if (!x || !el) break;
        el.innerHTML = '<b>' + esc(x.name) + '</b> · ' + (x.on ? 'Earned. Well done!' : esc(x.how));
        $$('.bdg-b', host).forEach((y) => y.classList.toggle('sel', y === b));
        break;
      }
      case 'ptBook': {
        if (!d.pt) break;
        const coach = d.pt[2];
        toGym(iAm(d) + (d.pt[0] > 0 ? ' I’d like to book my next personal training session' + (coach ? ' with ' + coach : '') + '. When is a good time?' :
          ' I’ve finished my ' + plural(d.pt[1], 'personal training session') + '. I’d like to know about a new pack.'), d.pt[0] > 0 ? 'Book a session' : 'Ask about a new pack');
        break;
      }
      case 'msAdd': msModal(d); break;
      case 'phAdd': addPhoto(d); break;
      case 'phView': photoModal(d, +b.dataset.i); break;
      case 'share': shareProgress(d); break;
      case 'rvGo': {
        if (preview()) { U.toast('In the member’s app, this opens the gym’s Google review page'); break; }
        const o = me();
        o.rv = o.rv || {};
        o.rv[gkey(d)] = { t: Date.now(), done: 1 };
        keep(o);
        setTimeout(() => draw(false), 600);
        break;
      }
      case 'rvLater': {
        const o = me();
        o.rv = o.rv || {};
        o.rv[gkey(d)] = { t: Date.now(), done: 0 };
        keep(o);
        draw(false);
        break;
      }
      case 'install': U.install.run().then(() => draw(false)); break;
      case 'scanIn': scanIn(d); break;
      case 'ciSend': sendSaved(true); break;
      case 'showPass': passModal(d); break;
    }
  }
  function onChange(e) {
    const t = e.target;
    if (!data) return;
    if (t.name === 'ex') { tick(); return; }
    if (t.name === 'diet' || t.name === 'msu') {
      if (t.name === 'diet') U.setPref('diet', t.value); else U.setPref('msu', t.value);
      const id = t.name === 'diet' ? 'mDiet' : 'mMs', el = $('#' + id, host);
      const cur = myGoal(data);
      if (el) {
        if (t.name === 'diet') { if (cur) el.outerHTML = dietCard(cur.v, CB.goal.calc(cur.v, nowKg(data, cur.v))); } else el.outerHTML = measureCard(data);
        const r = $('#' + id + ' input[name=' + t.name + ']:checked', host);
        if (r) r.focus({ preventScroll: true });
      }
      return;
    }
    if (t.name !== 'mp') return;
    pick = +t.value;
    const s = $('#mSum', host), p = $('#mPay', host);
    if (s) s.innerHTML = sumHtml(data, info(data));
    if (p) p.innerHTML = payLabel(data);
  }
  function onSubmit(e) {
    if (e.target.id === 'goalForm') { e.preventDefault(); saveGoal(e.target); return; }
    if (e.target.id === 'linkForm') { e.preventDefault(); openPasted(e.target.elements.lk.value); return; }
    if (e.target.id !== 'wtForm') return;
    e.preventDefault();
    const kg = Math.round(parseFloat(String(e.target.elements.kg.value).replace(',', '.')) * 10) / 10;
    if (!(kg >= 20 && kg <= 300)) { U.toast('Type your weight in kg, for example 72.5', 'warn'); return; }
    if (preview()) { U.toast('Members log their weight on their own phone'); return; }
    const o = readMe(), key = gkey(data);
    o.w = o.w || {};
    const list = (o.w[key] || []).filter((x) => S.sod(x.t) !== S.sod(Date.now()));
    list.push({ t: Date.now(), kg });
    o.w[key] = list.slice(-200);
    writeMe(o);
    U.toast('Weight saved: ' + kg.toFixed(1) + ' kg');
    draw(false);
  }

  // A goal is kept on this phone, with the weight it was set with as today's weigh-in.
  function saveGoal(f) {
    const x = CB.goal.read(f);
    if (!x.v) { CB.goal.showErr(f, x); return; }
    const v = S.cleanBody(x.v);
    if (preview()) tmpGoal = v;
    else {
      const o = readMe(), key = gkey(data);
      o.goal = o.goal || {};
      o.goal[key] = v;
      o.w = o.w || {};
      const list = (o.w[key] || []).filter((w) => S.sod(w.t) !== S.sod(Date.now()));
      list.push({ t: Date.now(), kg: v.w });
      o.w[key] = list.slice(-200);
      writeMe(o);
    }
    goalEdit = false;
    draw(true);
    toTop();
    U.toast(preview() ? 'Here’s the plan. In the member’s app it’s saved on their phone.' : 'Your plan is ready');
  }

  /* A new person scanned a gym's check-in QR: open the gym's page, with its plans and prices, if the gym's phone keeps
     it online (js/owner.js). Without it, or a signal, after 12 seconds at most, the words for members and new people. */
  async function ciPage(v) {
    const q = S.parseCi('ci=' + v);
    let b = '';
    try { b = q ? await Promise.race([CB.cloud.pageGet(q.gid), new Promise((ok) => setTimeout(() => ok(''), 12000))]) : ''; } catch (e) { b = ''; }
    if (!host || ciOpen !== v) return;
    const pg = b ? S.decodePage(b) : null;
    if (pg && !pg.x && pg.g.k === q.code) { CB.page.fromQr(); location.replace('#gym=' + b); return; }
    ciWait = false;
    draw(false);
  }

  function render(rootEl) {
    if (mode !== 'preview' && mode !== 'link') loadSaved();
    rootEl.innerHTML = '<div class="member view" id="member"></div>';
    host = $('#member', rootEl);
    host.addEventListener('click', onClick);
    host.addEventListener('change', onChange);
    host.addEventListener('submit', onSubmit);
    const onInstallable = () => { if (tab === 'home' && !preview()) draw(false); };
    document.addEventListener('gymzaro-installable', onInstallable);
    const onBack = () => { if (!document.hidden) sendSaved(); };
    window.addEventListener('online', onBack);
    document.addEventListener('visibilitychange', onBack);
    ciOpen = pendingCi;
    pendingCi = '';
    passOpen = pendingPass;
    pendingPass = false;
    if (ciOpen && data) tab = 'home';
    // A new person (no member link, no gym on this phone): the gym's page, if the gym keeps it online.
    ciWait = !!ciOpen && !data && !(S.state.setup && !S.state.example) && CB.cloud.ready();
    draw(true);
    if (ciWait) ciPage(ciOpen);
    if (ciOpen && data) { const v = ciOpen; setTimeout(() => runScanned(v), 60); }
    if (passOpen && data) setTimeout(() => U.toast('That’s a member’s pass. The gym scans it at the desk to check members in.'), 60);
    sendSaved();
    if (data && canScan(data) && !preview() && info(data).status !== 'expired') setTimeout(() => CB.scan.warm(), ciOpen ? 0 : 600);
    return () => {
      document.removeEventListener('gymzaro-installable', onInstallable);
      window.removeEventListener('online', onBack);
      document.removeEventListener('visibilitychange', onBack);
      ciOpen = ''; passOpen = false; ciWait = false;
      host = null; tmpGoal = null; goalEdit = false;
      if (mode === 'preview') { mode = 'none'; data = null; mem = null; memPics = null; }
    };
  }

  // Called by the router for #ci=… (the gym's check-in QR, scanned with the phone's camera app).
  const scanned = (v) => { pendingCi = String(v || ''); };
  // Called by the router for #in=… (a member's pass) on a phone without a gym.
  const passScanned = () => { pendingPass = true; };

  CB.member = { render, open, preview: showPreview, scanned, passScanned };
})();
