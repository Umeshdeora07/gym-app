/* Comeback — member app (the #member view), shown inside a phone on wide screens. */
(function () {
  'use strict';
  const CB = window.CB, S = CB.store, U = CB.ui, fx = S.fx;
  const { icon, esc, money, $ } = U;

  const TABS = [['home', 'Home', 'home'], ['pass', 'Check-in', 'scan'], ['plan', 'Plan', 'card'], ['shop', 'Shop', 'bag'], ['ranks', 'Ranks', 'trophy']];
  const CATS = [['all', 'All'], ['training', 'Training'], ['nutrition', 'Nutrition'], ['recovery', 'Recovery']];
  const BADGES = [
    { name: 'First rep', icon: 'star', hint: 'First check-in', ok: (m) => m.visits.length > 0 },
    { name: 'Week warrior', icon: 'flame', hint: '7-day streak', ok: (m) => fx.best(m) >= 7 },
    { name: 'Fortnight', icon: 'zap', hint: '14-day streak', ok: (m) => fx.best(m) >= 14 },
    { name: 'Early bird', icon: 'sun', hint: '5 visits before 7 am', ok: (m) => m.visits.filter((t) => new Date(t).getHours() < 7).length >= 5 },
    { name: 'Night owl', icon: 'moon', hint: '5 visits after 9 pm', ok: (m) => m.visits.filter((t) => new Date(t).getHours() >= 21).length >= 5 },
    { name: '50 club', icon: 'trophy', hint: '50 visits', ok: (m) => m.visits.length >= 50 },
  ];
  const CALLOUTS = {
    l: [['home', 'flame', (me) => fx.streak(me) + '-day streak', 'Streaks make skipping a day feel like losing something.'],
      ['home', 'scale', () => 'Progress you can see', 'Members log their weight and watch the line move.'],
      ['pass', 'qr', () => 'QR gate pass', 'Shown at the desk. Check-in takes a second, no register.']],
    r: [['plan', 'calendar', () => 'Renew or pause', 'Longer plans show what they save. Going away? Pause instead of quitting.'],
      ['shop', 'bag', () => 'Add-on store', 'Personal training, diet plans and protein in two taps.'],
      ['ranks', 'trophy', () => 'Streak board', 'A little competition keeps regulars regular.']],
  };

  let tab = U.pref('mtab', 'home');
  if (!TABS.some((t) => t[0] === tab)) tab = 'home';
  let cat = 'all', cart = [], pick = 'm12', busy = false, done = null, sec = null;

  const longDate = (t) => U.date(t, { day: 'numeric', month: 'short', year: 'numeric' });
  const partOfDay = () => { const h = new Date().getHours(); return h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening'; };

  /* ---------- screens ---------- */
  function ring(n, goal) {
    const C = 2 * Math.PI * 34, off = C * (1 - Math.min(1, n / goal));
    return '<svg class="ring" viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="34" class="ring-bg"/><circle cx="40" cy="40" r="34" class="ring-fg" style="--c:' + C.toFixed(1) + ';--o:' + off.toFixed(1) + '"/></svg><b class="ring-n">' + n + '<small>/' + goal + '</small></b>';
  }

  function streakCard(me) {
    const streak = fx.streak(me), inToday = fx.inToday(me);
    const days = new Set(me.visits.map(S.sod)), today = S.sod(Date.now());
    let dots = '';
    for (let k = 13; k >= 0; k--) { const d = S.addDays(today, -k); dots += '<i class="' + (days.has(d) ? 'on' : '') + (k === 0 ? ' today' : '') + '" title="' + U.date(d) + '"></i>'; }
    return '<div class="m-card"><div class="streak"><span class="flame big">' + icon('flame') + '</span><div><b class="streak-n">' + streak + '<small> day streak</small></b><small>' +
      (inToday ? 'Checked in today. See you tomorrow.' : streak ? 'Check in today to make it ' + (streak + 1) + '.' : 'Check in today to start a streak.') + '</small></div></div><div class="dots" aria-label="Last 14 days">' + dots + '</div><div class="dots-x"><span>2 weeks ago</span><span>Today</span></div></div>';
  }

  function progress(me) {
    const w = me.weights || [];
    if (!w.length) return '<div class="m-card wt-card"><div class="wt-h"><div><small>Weight</small><b class="none">Not logged yet</b></div></div><div class="wt-f"><small>Log once a week to see your progress line.</small><button type="button" class="btn sm primary" data-act="weigh">' + icon('plus') + 'Log weight</button></div></div>';
    const now = w[w.length - 1].kg, start = w[0].kg, d = Math.round((now - start) * 10) / 10, goal = me.goalKg;
    const lose = goal != null ? goal < start : d <= 0, good = lose ? d < 0 : d > 0;
    const reached = goal != null && (lose ? now <= goal : now >= goal);
    const left = goal != null ? Math.round(Math.abs(now - goal) * 10) / 10 : null;
    return '<div class="m-card wt-card"><div class="wt-h"><div><small>Weight</small><b>' + now.toFixed(1) + '<em> kg</em></b></div>' +
      (w.length > 1 ? '<span class="delta' + (good ? ' good' : '') + '">' + (d > 0 ? '+' : d < 0 ? '−' : '') + Math.abs(d).toFixed(1) + ' kg<small>since ' + U.date(w[0].t) + '</small></span>' : '') + '</div>' +
      U.spark(w.slice(-24).map((x) => x.kg), 'Weight over time, from ' + start + ' to ' + now + ' kg') +
      '<div class="wt-f"><small>' + (goal == null ? 'Set a goal to track it here' : reached ? icon('check') + 'Goal of ' + goal + ' kg reached' : 'Goal ' + goal + ' kg · ' + left + ' kg to go') + '</small><button type="button" class="btn sm ghost" data-act="weigh">' + icon('plus') + 'Log weight</button></div></div>';
  }

  function invite(me) {
    const code = fx.refCode(me), mine = S.state.leads.filter((l) => l.by === me.id);
    const joined = mine.filter((l) => l.stage === 'joined').length;
    const text = 'Train with me at ' + S.GYM.name + ', ' + S.GYM.area + '! Show the code ' + code + ' at the desk: your trial is free, and we both get 7 extra days when you join.';
    return '<div class="m-card ref"><div class="ref-h"><span class="ref-ic">' + icon('gift') + '</span><div><b>Bring a friend</b><small>You both get 7 extra days when they join.</small></div></div>' +
      '<div class="ref-code"><span>Your code</span><b>' + code + '</b><button type="button" class="icon-btn" data-act="copyCode" aria-label="Copy your code ' + code + '" title="Copy code">' + icon('copy') + '</button></div>' +
      '<a class="btn wa" href="https://wa.me/?text=' + encodeURIComponent(text) + '" target="_blank" rel="noopener">' + icon('chat') + 'Invite on WhatsApp</a>' +
      (mine.length ? '<small class="ref-f">' + U.plural(mine.length, 'friend') + ' invited so far · ' + joined + ' joined</small>' : '') + '</div>';
  }

  function pausedCard(me) {
    return '<div class="m-card pause-card"><span class="pz-ic">' + icon('pause') + '</span><div><b>Paused till ' + U.date(S.addDays(me.frozen.until, -1)) + '</b><small>Your plan now ends ' + longDate(me.expiry) + '.</small></div><button type="button" class="btn sm" data-act="resume">' + icon('play') + 'Resume</button></div>';
  }

  function home(me) {
    const left = fx.left(me), streak = fx.streak(me), inToday = fx.inToday(me);
    const st = S.stats();
    const weekFrom = S.addDays(S.sod(Date.now()), -6);
    const week = new Set(me.visits.filter((t) => t >= weekFrom).map(S.sod)).size;
    let peak = 5;
    st.hourAvg.forEach((v, h) => { if (v > st.hourAvg[peak]) peak = h; });
    const p12 = S.plan('m12');
    const title = left < 0 ? 'Your plan has ended' : inToday ? 'Done for today. Nice.' : streak ? 'Keep the ' + streak + '-day streak going' : 'Let’s get a session in';
    const bday = me.dob && S.diffDays(Date.now(), fx.nextBday(me)) === 0;
    return '<p class="m-hi">Good ' + partOfDay() + ', ' + esc(U.first(me.name)) + '</p><h2 class="m-h1">' + title + '</h2>' +
      (bday ? '<div class="m-card bday-card"><span class="pz-ic">' + icon('cake') + '</span><div><b>Happy birthday, ' + esc(U.first(me.name)) + '!</b><small>Bring a friend for a free workout this week. It’s on us.</small></div></div>' : '') +
      (fx.paused(me) ? pausedCard(me) : '') +
      (left <= 7 && !fx.paused(me) ? '<button type="button" class="m-card alert-card" data-mtab="plan">' + icon('alert') + '<div><b>' + (left < 0 ? 'Plan ended ' + U.plural(-left, 'day') + ' ago' : left === 0 ? 'Your plan ends today' : 'Your plan ends in ' + U.plural(left, 'day')) + '</b><small>Renew now. A year saves you ' + money(p12.mrp - p12.price) + '.</small></div>' + icon('chev') + '</button>' : '') +
      streakCard(me) +
      '<div class="m-grid2"><div class="m-card ring-card"><div class="ring-w">' + ring(week, 5) + '</div><small>Weekly goal: 5</small></div>' +
      '<div class="m-card crowd-card"><small>Gym floor</small><b>' + U.crowdWord(st.live, st.hourAvg) + '</b><small>Usually busiest around ' + U.fmtHour(peak) + '</small></div></div>' +
      progress(me) +
      '<div class="m-actions"><button type="button" class="btn primary" data-mtab="pass">' + icon('scan') + 'Check in</button><button type="button" class="btn ghost" data-mtab="shop">' + icon('bag') + 'Add-ons</button></div>' +
      invite(me);
  }

  function pass(me) {
    const inToday = fx.inToday(me), expired = fx.left(me) < 0;
    return '<h2 class="m-h1 c">Your gate pass</h2><p class="m-sub c">Show this at the desk scanner and hold steady.</p>' +
      '<div class="qr-box' + (inToday ? ' ok' : '') + '" id="qrBox">' + U.qrSvg('COMEBACK:MEMBER:' + me.id, 'Gate pass for ' + me.name) + '<i class="scanline"></i><i class="cn tl"></i><i class="cn tr"></i><i class="cn bl"></i><i class="cn br"></i>' +
      (inToday ? '<div class="qr-ok"><svg viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="24"/><path d="M15 27l7 7 15-16"/></svg></div>' : '') + '</div>' +
      '<p class="c m-id">' + me.id + ' · ' + esc(me.name) + '</p>' +
      (fx.paused(me) && !inToday ? '<p class="m-note">' + icon('pause') + 'Your plan is paused. Checking in ends the pause early.</p>' : '') +
      (expired ? '<button type="button" class="btn red pay" data-mtab="plan">Plan ended. Renew to check in</button>'
        : inToday ? '<p class="checked">' + icon('check') + 'Checked in at ' + U.time(fx.last(me)) + '</p>'
        : '<button type="button" class="btn primary pay" data-act="scan">' + icon('scan') + 'Simulate the desk scan</button>') +
      streakCard(me);
  }

  function plan(me) {
    const cur = S.plan(me.plan), left = fx.left(me), sel = S.plan(pick);
    const base = left < 0 ? S.sod(Date.now()) : me.expiry;
    const tagCls = left < 0 ? 'expired' : left <= 7 ? 'expiring' : 'active';
    const tagTxt = left < 0 ? 'Ended ' + U.plural(-left, 'day') + ' ago' : left === 0 ? 'Ends today' : 'Ends in ' + U.plural(left, 'day');
    return '<div class="mem-card"><div class="mc-top"><span>' + icon('crown') + esc(cur.name) + ' plan</span><small>' + me.id + '</small></div><small>' + (left < 0 ? 'Ended on' : 'Valid till') + '</small><b class="mc-date">' + longDate(me.expiry) + '</b><span class="tag ' + tagCls + '">' + tagTxt + '</span></div>' +
      '<h3 class="m-lbl">Renew for</h3><div class="opts">' + S.PLANS.slice().reverse().map((p) =>
        '<label class="opt"><input type="radio" name="pl" value="' + p.id + '"' + (p.id === pick ? ' checked' : '') + '><div><b>' + U.plural(p.months, 'month') + '</b>' + (p.mrp > p.price ? '<small class="save">Save ' + money(p.mrp - p.price) + '</small>' : '<small>Pay month by month</small>') + '</div><span class="opt-p">' + money(p.price) + (p.mrp > p.price ? '<s>' + money(p.mrp) + '</s>' : '') + '</span></label>').join('') + '</div>' +
      '<div class="m-card sum"><div><span>Plan price</span><span>' + money(sel.mrp) + '</span></div><div><span>Discount</span><span class="save">− ' + money(sel.mrp - sel.price) + '</span></div><div class="tot"><span>Total</span><span>' + money(sel.price) + '</span></div><div><span>New end date</span><span>' + longDate(S.addMonths(base, sel.months)) + '</span></div></div>' +
      '<button type="button" class="btn primary pay" data-act="pay">Pay ' + money(sel.price) + '</button><p class="fine c">Demo checkout. No money moves.</p>' +
      (left < 0 ? '' : fx.paused(me) ? pausedCard(me)
        : '<div class="m-card pz"><div><b>Going away?</b><small>Pause up to ' + S.PAUSE_DAYS + ' days a year and your end date moves with it. ' + U.plural(fx.pauseLeft(me), 'day') + ' left.</small></div><button type="button" class="btn sm ghost" data-act="pause">' + icon('pause') + 'Pause</button></div>');
  }

  function shop(me) {
    const items = S.ADDONS.filter((a) => cat === 'all' || a.cat === cat);
    return '<h2 class="m-h1">Add-ons</h2><div class="m-tabs" role="group" aria-label="Category">' + CATS.map(([id, l]) => '<button type="button" class="' + (cat === id ? 'on' : '') + '" data-cat="' + id + '" aria-pressed="' + (cat === id) + '">' + l + '</button>').join('') + '</div>' +
      items.map((a, i) => {
        const owned = a.unit !== '' && me.addons.includes(a.id), inCart = cart.includes(a.id);
        const btn = owned ? '<span class="tag active">' + icon('check') + 'Active</span>'
          : '<button type="button" class="btn sm ' + (inCart ? 'done-btn' : 'primary') + '" data-act="cart" data-id="' + a.id + '" aria-pressed="' + inCart + '">' + (inCart ? icon('check') + 'Added' : icon('plus') + 'Add') + '</button>';
        return '<div class="m-card prod" style="--i:' + i + '"><div><b>' + a.name + '</b><small>' + a.blurb + '</small><strong>' + money(a.price) + '<em>' + a.unit + '</em></strong>' + btn + '</div><i class="art ' + a.cat + '">' + icon(a.icon) + '</i></div>';
      }).join('') + (cart.length ? '<div class="cart-space"></div>' : '');
  }

  function ranks(me) {
    const since = S.addDays(S.sod(Date.now()), -29);
    const all = S.state.members.filter((m) => fx.left(m) >= 0)
      .map((m) => ({ m, s: fx.streak(m), v: m.visits.filter((t) => t >= since).length }))
      .sort((a, b) => b.s - a.s || b.v - a.v);
    const pos = all.findIndex((x) => x.m.id === me.id) + 1;
    const row = (x, i) => '<li class="' + (x.m.id === me.id ? 'me' : '') + '" style="--i:' + i + '"><span class="rk r' + (i + 1) + '">' + (i + 1) + '</span><i class="av">' + esc(U.initials(x.m.name)) + '</i><div><b>' + (x.m.id === me.id ? 'You' : esc(U.short(x.m.name))) + '</b><small>' + U.plural(x.v, 'visit') + ' in 30 days</small></div><em>' + icon('flame') + x.s + '</em></li>';
    return '<h2 class="m-h1">Streak board</h2><p class="m-sub">Longest current streaks at ' + esc(S.GYM.name) + '.' + (pos ? ' You’re number ' + pos + '.' : '') + '</p>' +
      '<ol class="lb">' + all.slice(0, 8).map(row).join('') + (pos > 8 ? '<li class="gap" aria-hidden="true">···</li>' + row(all[pos - 1], pos - 1) : '') + '</ol>' +
      '<h3 class="m-lbl">Badges</h3><div class="badges">' + BADGES.map((b) => { const ok = b.ok(me); return '<div class="badge-i' + (ok ? '' : ' locked') + '">' + icon(b.icon) + '<b>' + b.name + '</b><small>' + (ok ? 'Unlocked' : b.hint) + '</small></div>'; }).join('') + '</div>';
  }

  function success() {
    return '<div class="done"><div class="ok-big"><svg viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="24"/><path d="M15 27l7 7 15-16"/></svg></div><h2 class="m-h1 c">' + done.title + '</h2><p class="c m-sub">' + esc(done.line) + '</p>' +
      '<div class="m-card sum"><div><span>Paid</span><span>' + money(done.amount) + '</span></div><div><span>Receipt</span><span>' + esc(done.receipt) + '</span></div><div><span>Date</span><span>' + longDate(Date.now()) + '</span></div></div>' +
      '<button type="button" class="btn primary pay" data-mtab="home">Back to home</button><p class="fine c">Demo payment. No money moved.</p></div>';
  }

  const SCREENS = { home, pass, plan, shop, ranks };

  /* ---------- painting ---------- */
  function cartBar() {
    const total = cart.reduce((s, id) => s + S.addon(id).price, 0);
    return '<div class="cartbar"><div><b>' + U.plural(cart.length, 'item') + '</b><small>' + money(total) + '</small></div><button type="button" class="btn primary sm" data-act="checkout">Pay ' + money(total) + '</button></div>';
  }

  function app(keepScroll) {
    const me = S.me(), box = $('#mapp');
    const prev = $('#mbody');
    const y = keepScroll && prev ? prev.scrollTop : 0;
    const t = TABS.find((x) => x[0] === tab);
    box.innerHTML = '<header class="m-top"><div><small>' + esc(S.GYM.name) + '</small><b>' + (done ? 'All set' : t[1]) + '</b></div><button type="button" class="icon-btn" data-mtab="' + (fx.left(me) <= 7 ? 'plan' : 'home') + '" aria-label="Alerts">' + icon('bell') + (fx.left(me) <= 7 ? '<i class="ping"></i>' : '') + '</button></header>' +
      '<div class="m-body" id="mbody"><div class="m-in' + (keepScroll ? '' : ' enter') + '">' + (done ? success() : SCREENS[tab](me)) + '</div></div>' +
      (tab === 'shop' && cart.length && !done ? cartBar() : '') +
      '<nav class="m-nav" aria-label="Member app">' + TABS.map(([id, l, ic]) => '<button type="button" class="' + (tab === id ? 'on' : '') + '" data-mtab="' + id + '"' + (tab === id ? ' aria-current="page"' : '') + '>' + icon(ic) + '<span>' + l + '</span>' + (id === 'shop' && cart.length ? '<i class="cnt">' + cart.length + '</i>' : '') + '</button>').join('') + '</nav>';
    if (y) $('#mbody').scrollTop = y;
  }

  function callouts() {
    const me = S.me();
    const c = (list) => list.map(([id, ic, title, text]) => '<button type="button" class="card glow callout' + (tab === id ? ' on' : '') + '" data-mtab="' + id + '"><span class="leak-ic">' + icon(ic) + '</span><b>' + esc(title(me)) + '</b><small>' + text + '</small></button>').join('');
    $('#sideL').innerHTML = c(CALLOUTS.l);
    $('#sideR').innerHTML = c(CALLOUTS.r);
  }

  function fillWho() {
    const me = S.me();
    const list = S.state.members.filter((m) => fx.left(m) >= -45).sort((a, b) => a.name.localeCompare(b.name));
    $('#whoSel').innerHTML = list.map((m) => '<option value="' + m.id + '"' + (m.id === me.id ? ' selected' : '') + '>' + esc(m.name) + ' · ' + (fx.streak(m) ? fx.streak(m) + '-day streak' : fx.status(m) === 'expired' ? 'plan ended' : fx.paused(m) ? 'paused' : 'no streak') + '</option>').join('');
  }

  // Payments and scans finish after a short delay; skip the repaint if the member view was left meanwhile.
  function paint(keepScroll) { if (!sec || !sec.isConnected) return; callouts(); app(keepScroll); }

  /* ---------- actions ---------- */
  const wait = (ms, fn) => setTimeout(fn, U.reduced() ? 250 : ms);

  function scan(btn) {
    if (busy) return;
    busy = true;
    const box = $('#qrBox');
    if (box) box.classList.add('scanning');
    btn.disabled = true;
    btn.innerHTML = '<i class="spinner"></i>Scanning…';
    wait(1400, () => {
      busy = false;
      const res = S.checkIn(S.me().id);
      paint(true);
      if (res.ok) { U.burstAt($('#qrBox')); U.toast(res.resumed != null ? 'Welcome back! Your pause has ended' : 'Checked in · ' + res.streak + '-day streak'); }
      else if (res.why === 'already') U.toast('Already checked in today', 'warn');
    });
  }

  function pay(btn) {
    if (busy) return;
    busy = true;
    btn.disabled = true;
    btn.innerHTML = '<i class="spinner"></i>Processing payment…';
    wait(1300, () => {
      busy = false;
      const me = S.me(), p = S.plan(pick);
      const receipt = S.renew(me.id, pick);
      done = { title: 'Plan renewed', amount: p.price, receipt: receipt.id, line: p.name + ' plan, valid till ' + longDate(me.expiry) };
      paint(false);
      U.burstAt($('.ok-big'));
      U.toast('Payment received · ' + money(p.price));
    });
  }

  function checkout(btn) {
    if (busy || !cart.length) return;
    busy = true;
    btn.disabled = true;
    btn.innerHTML = '<i class="spinner"></i>Paying…';
    wait(1200, () => {
      busy = false;
      const me = S.me();
      const total = cart.reduce((s, id) => s + S.addon(id).price, 0);
      const names = cart.map((id) => S.addon(id).name);
      const receipt = S.buy(me.id, cart);
      cart = [];
      done = { title: 'Order confirmed', amount: total, receipt: receipt ? receipt.id : '—', line: names.join(', ') };
      paint(false);
      U.burstAt($('.ok-big'));
      U.toast('Paid ' + money(total));
    });
  }

  function weighModal() {
    const me = S.me(), w = me.weights || [];
    U.modal('Log your weight',
      '<form id="wF" class="form" novalidate><div class="two"><div><label class="lbl" for="wKg">Today, in kg</label><input id="wKg" type="number" inputmode="decimal" step="0.1" min="25" max="250" value="' + (w.length ? w[w.length - 1].kg : '') + '"></div>' +
      '<div><label class="lbl" for="wGoal">Goal, in kg</label><input id="wGoal" type="number" inputmode="decimal" step="0.5" min="25" max="250" value="' + (me.goalKg || '') + '"></div></div>' +
      '<p class="err" id="wErr" role="alert" hidden></p>' +
      '<div class="modal-actions"><button class="btn ghost" type="button" data-close>Cancel</button><button class="btn primary" type="submit" id="wGo">Save</button></div></form>' +
      '<p class="fine">Weigh in at the same time of day, ideally in the morning, so the line is fair.</p>',
      (card, close) => {
        const err = (t) => { const e = $('#wErr', card); e.textContent = t; e.hidden = false; };
        $('#wF', card).addEventListener('submit', (e) => {
          e.preventDefault();
          const kg = parseFloat($('#wKg', card).value), gRaw = $('#wGoal', card).value.trim(), goal = parseFloat(gRaw);
          if (!(kg >= 25 && kg <= 250)) return err('Enter a weight between 25 and 250 kg.');
          if (gRaw && !(goal >= 25 && goal <= 250)) return err('Enter a goal between 25 and 250 kg, or leave it empty.');
          const start = w.length ? w[0].kg : kg, lows = w.length ? Math.min(...w.map((x) => x.kg)) : null;
          S.logWeight(me.id, kg, gRaw ? goal : null);
          close();
          paint(true);
          const d = Math.round((kg - start) * 10) / 10;
          U.toast('Logged ' + kg + ' kg' + (d ? ' · ' + (d < 0 ? 'down ' : 'up ') + Math.abs(d) + ' kg since you started' : ''));
          const g = S.me().goalKg;
          if (lows != null && kg < lows && g != null && g < start) U.burstAt($('.wt-card'));
        });
      });
  }

  function onClick(e) {
    const b = e.target.closest('[data-mtab],[data-act],[data-cat]');
    if (!b || b.disabled) return;
    if (b.dataset.mtab) {
      tab = b.dataset.mtab;
      done = null;
      U.setPref('mtab', tab);
      paint(false);
      return;
    }
    if (b.dataset.cat) { cat = b.dataset.cat; app(true); return; }
    switch (b.dataset.act) {
      case 'scan': scan(b); break;
      case 'pay': pay(b); break;
      case 'checkout': checkout(b); break;
      case 'weigh': weighModal(); break;
      case 'copyCode': U.copy(fx.refCode(S.me())); break;
      case 'pause':
        U.pauseModal(S.me(), true, (d) => { paint(true); U.toast('Plan paused for ' + d + ' days. Enjoy the break!'); });
        break;
      case 'resume': {
        const n = S.resume(S.me().id);
        paint(true);
        U.toast('Welcome back!' + (n ? ' ' + U.plural(n, 'unused pause day') + ' saved for later' : ''));
        break;
      }
      case 'cart': {
        const id = b.dataset.id, i = cart.indexOf(id);
        if (i < 0) cart.push(id); else cart.splice(i, 1);
        app(true);
        break;
      }
    }
  }

  function onChange(e) {
    const t = e.target;
    if (t.id === 'whoSel') { S.setMe(t.value); cart = []; done = null; fillWho(); paint(false); U.toast('Now viewing as ' + S.me().name); }
    else if (t.name === 'pl') { pick = t.value; app(true); }
  }

  function render(root) {
    tab = U.pref('mtab', tab);
    if (!TABS.some((t) => t[0] === tab)) tab = 'home';
    done = null; // a receipt screen is only shown right after paying
    root.innerHTML = '<section class="member view"><div class="stage">' +
      '<div class="stage-bar"><label class="who-pick">' + icon('users') + '<span>Viewing as</span><select id="whoSel" aria-label="Member to view as"></select></label><span class="fine">Sample members. Payments are simulated.</span></div>' +
      '<div class="stage-side l" id="sideL"></div><div class="device"><div class="mapp" id="mapp"></div></div><div class="stage-side r" id="sideR"></div>' +
      '</div></section>';
    sec = $('.member', root);
    fillWho();
    paint(false);
    sec.addEventListener('click', onClick);
    sec.addEventListener('change', onChange);
    return null;
  }

  CB.member = { render };
})();
