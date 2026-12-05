/* Gymora — the member's app (the #member view).
   It opens from the personal link the gym sends on WhatsApp (#pass=…). Everything it shows, from the
   check-in pass to the prices, comes from that link, and the last link is kept on the member's phone. */
(function () {
  'use strict';
  const CB = window.CB, S = CB.store, U = CB.ui;
  const { $, $$, esc, icon, money, date, dateY, plural, first } = U;
  const ME_KEY = 'gymora-me-v1';

  // mode: 'link' (opened from a link), 'saved' (last link on this phone), 'preview' (the gym looking), 'none'
  let host = null, data = null, mode = 'none', back = '#owner', bad = false;
  let tab = U.pref('mtab', 'home'), cat = 'all', pick = null;
  // goalEdit: the goal form is open; tmpGoal: a goal tried out in a preview, never saved.
  let goalEdit = false, tmpGoal = null;

  const readMe = () => { try { return JSON.parse(localStorage.getItem(ME_KEY)) || {}; } catch (e) { return {}; } };
  const writeMe = (o) => { try { localStorage.setItem(ME_KEY, JSON.stringify(o)); } catch (e) { /* ignore */ } };
  const preview = () => mode === 'preview';

  // Called by the router for #pass=…
  function open(b64) {
    const d = S.decode(b64);
    bad = !d;
    data = d;
    mode = d ? 'link' : 'none';
    pick = null; goalEdit = false;
    if (d) { const me = readMe(); me.pass = b64; writeMe(me); }
  }
  // The gym looking at a member's app, or the website showing the example member.
  function showPreview(d, backHash) {
    data = d; mode = 'preview'; bad = false; back = backHash || '#owner'; tab = 'home'; pick = null; goalEdit = false; tmpGoal = null;
  }
  function loadSaved() {
    const me = readMe(), d = me.pass ? S.decode(me.pass) : null;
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
  function openNow(o, c) {
    const mins = (s) => { const x = /^(\d{1,2}):(\d{2})$/.exec(s || ''); return x ? +x[1] * 60 + +x[2] : null; };
    const a = mins(o), b = mins(c), d = new Date(), n = d.getHours() * 60 + d.getMinutes();
    if (a == null || b == null) return null;
    return a <= b ? n >= a && n < b : n >= a || n < b;
  }
  const hello = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };
  const gymAv = (d) => '<i class="m-gym">' + esc(U.initials(d.g.n)) + '</i>';
  const gkey = (d) => d.g.k + '.' + d.m.i;
  // Weigh-ins saved on this phone. The example member shows the weeks since their goal was set.
  function weights(d) {
    const me = readMe(), w = (me.w && me.w[gkey(d)]) || [];
    const q = d.x && !w.length && !tmpGoal ? S.cleanBody(d.q) : null;
    if (!q) return w;
    const from = S.fromIso(q.at);
    return [0, 0.6, 0.9, 1.5, 1.8, 2.4, 2.7, 3.1, 3.6].map((x, i) => ({ t: S.addDays(from, i * 7) + 7 * 36e5, kg: Math.round((q.w - x) * 10) / 10 })).filter((x) => x.t <= Date.now());
  }
  const refInfo = (d) => (Array.isArray(d.r) && (d.r[0] > 0 || d.r[1] > 0) ? d.r : null);

  /* ---------- drawing ---------- */
  function draw(anim) {
    if (!host) return;
    const bar = preview() ? '<div class="m-bar">' + icon('eye') + '<span>' + (back === '#home' ? 'An example member’s app' : 'This is what ' + esc(first(data.m.n)) + ' sees') + '</span><a class="btn sm ghost" href="' + back + '">' + icon('back') + ' Back</a></div>' : '';
    host.innerHTML = bar + '<div class="stage"><div class="device"><div class="mapp">' + (data ? app(anim) : nopass()) + '</div></div>' +
      (data ? '<p class="stage-tip">' + icon('phone') + ' On a phone, open this link and tap <b>Add to Home screen</b> to keep it like an app.</p>' : '') + '</div>';
    const gf = $('#goalForm', host);
    if (gf) CB.goal.wire(gf);
    if (anim) CB.goal.animate(host);
  }
  function toTop() {
    const b = $('#mBody', host);
    if (b) b.scrollTop = 0;
    if (window.matchMedia('(max-width: 560px)').matches) window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function nopass() {
    return '<div class="m-empty"><span class="m-empty-ic">' + icon(bad ? 'alert' : 'qr') + '</span>' +
      '<h1>' + (bad ? 'This link isn’t complete' : 'Your gym app') + '</h1>' +
      '<p>' + (bad ? 'Part of the link is missing. Ask your gym to send it again, and open it straight from WhatsApp.' : 'Open the link your gym sent you on WhatsApp. It has your check-in pass, your plan dates and the gym’s prices, and you can pay the gym by UPI from it.') + '</p>' +
      '<div class="m-empty-acts"><a class="btn ghost" href="#home">What is Gymora?</a><a class="link" href="#owner">I run a gym</a></div></div>';
  }

  function app(anim) {
    const d = data, I = info(d);
    const tabs = [['home', 'Home', 'home'], ['goal', 'My goal', 'target'], ['plan', 'My plan', 'card']].concat(d.a.length ? [['shop', 'Extras', 'bag']] : []);
    if (!tabs.some((t) => t[0] === tab)) tab = 'home';
    const body = tab === 'plan' ? planTab(d, I) : tab === 'shop' ? shopTab(d) : tab === 'goal' ? goalTab(d) : homeTab(d, I);
    return '<header class="m-top">' + gymAv(d) + '<div><small>' + esc(d.g.n) + '</small><b>' + hello() + ', ' + esc(first(d.m.n)) + '</b></div></header>' +
      '<div class="m-body" id="mBody"><div class="m-in' + (anim ? ' enter' : '') + '">' + body + '</div></div>' +
      '<nav class="m-nav" style="--n:' + tabs.length + '" aria-label="Sections">' + tabs.map((t) => '<button type="button" data-tab="' + t[0] + '"' + (t[0] === tab ? ' class="on" aria-current="page"' : '') + '>' + icon(t[2]) + '<span>' + t[1] + '</span></button>').join('') + '</nav>';
  }

  function alertCard(tone, ic, title, sub, action) {
    return '<div class="m-card m-alert ' + tone + '"><span class="m-ic">' + icon(ic) + '</span><div><b>' + title + '</b><small>' + sub + '</small></div>' +
      (action ? '<button class="btn sm primary" type="button" data-tab="plan">' + action + '</button>' : '') + '</div>';
  }

  function homeTab(d, I) {
    let out = '';
    if (I.status === 'expired') out += alertCard('red', 'alert', 'Your plan ended on ' + date(I.end), 'Renew to keep training.', 'Renew');
    else if (I.status === 'ending') out += alertCard('amber', 'calendar', I.left === 0 ? 'Your plan ends today' : 'Your plan ends in ' + plural(I.left, 'day'), 'Renew now so there’s no break.', 'Renew');
    else if (I.paused) out += alertCard('blue', 'pause', 'Paused till ' + date(I.till), 'Your end date has moved forward. Checking in ends the pause early.', '');

    out += '<section class="m-card pass' + (I.status === 'expired' ? ' off' : '') + '"><div class="pass-qr">' + U.qrSvg(S.checkinUrl(d.g.k, d.m.i), 'Check-in pass for ' + d.m.n) + '</div>' +
      '<div class="pass-who"><div><small>Member</small><b>' + esc(d.m.n) + '</b></div><div class="r"><small>ID</small><b class="mono">' + esc(d.m.i) + '</b></div></div>' +
      '<div class="pass-who"><div><small>Plan</small><b>' + esc(d.m.p) + '</b></div><div class="r"><small>Valid till</small><b>' + dateY(I.end) + '</b></div></div>' +
      '<p class="pass-tip">' + icon('scan') + ' Show this at the desk to check in</p></section>';

    out += goalHome(d);

    const g = d.g, hours = g.o && g.c ? U.hm(g.o) + ' to ' + U.hm(g.c) : '', on = openNow(g.o, g.c);
    out += '<section class="m-card gym"><div class="m-row">' + gymAv(d) + '<div><b>' + esc(g.n) + '</b>' + (g.a ? '<small>' + esc(g.a) + '</small>' : '') + '</div></div>' +
      (hours ? '<p class="gym-hours">' + icon('clock') + '<span>Open ' + hours + '</span>' + (on == null ? '' : '<em class="' + (on ? 'open' : '') + '">' + (on ? 'Open now' : 'Closed now') + '</em>') + '</p>' : '') +
      '<div class="m-actions">' + (g.p && !preview() ? '<a class="btn" href="tel:+' + esc(g.p) + '">' + icon('phone') + ' Call</a>' : '<button class="btn" type="button" data-act="call">' + icon('phone') + ' Call</button>') +
      '<button class="btn wa" type="button" data-act="waGym">' + icon('chat') + ' WhatsApp</button></div></section>';

    out += referCard(d);

    out += '<p class="m-foot">Plan dates and prices as of ' + dateY(S.fromIso(d.t) || Date.now()) + '. ' + esc(d.g.n) + ' sends you a new link when they change.</p><p class="m-pow">Gym app by <b>' + CB.brand.name + '</b></p>';
    return out;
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

  /* ---------- my goal ---------- */
  // The member's own goal on this phone, else the goal plan the gym made for them.
  function myGoal(d) {
    if (preview() && tmpGoal) return { v: tmpGoal, own: true };
    const me = readMe(), own = !preview() && me.goal ? S.cleanBody(me.goal[gkey(d)]) : null;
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
        (cur ? '' : weightCard(d)) + '<p class="m-foot">' + G.NOTE + '</p>';
    }
    const v = cur.v, r = G.calc(v, nowKg(d, v));
    return '<h2 class="m-h">My goal</h2>' + progressCard(d, v, r, cur.own) +
      '<section class="m-card"><h3 class="g-h">Every day</h3>' + G.plan(v, r) + '</section>' +
      '<section class="m-card"><h3 class="g-h">My body</h3>' + G.bodyCard(v, r) + '</section>' +
      '<section class="m-card"><h3 class="g-h">How to get there</h3>' + G.tips(v) + '</section>' +
      helpCard(d) +
      '<div class="m-actions"><button class="btn" type="button" data-act="goalEdit">' + icon('edit') + ' Change goal</button><button class="btn wa" type="button" data-act="goalShare">' + icon('chat') + ' Ask a trainer</button></div>' +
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

  function planTab(d, I) {
    let out = '<section class="m-card now"><small>Current plan</small><b>' + esc(d.m.p) + '</b><span>' + date(I.start) + ' to ' + dateY(I.end) + '</span>' +
      '<em class="' + I.status + '">' + (I.status === 'expired' ? 'Ended ' + U.rel(I.end) : I.paused ? 'Paused till ' + date(I.till) : I.left === 0 ? 'Last day today' : plural(I.left, 'day') + ' left') + '</em></section>';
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
  const sign = () => esc(data.m.n) + ' (member ID ' + esc(data.m.i) + ')';

  // Paying the gym: UPI straight to the gym's account, then a WhatsApp message so they can record it.
  function payModal(title, amount, what) {
    const d = data, g = d.g;
    if (d.x) {
      U.modal(title, '<p class="muted">This is the example gym, so payments are switched off. In your gym’s app, this is where you pay ' + money(amount) + ' with any UPI app, straight to the gym.</p><div class="modal-actions"><button class="btn primary" type="button" data-close>OK</button></div>', null, { focus: false });
      return;
    }
    const tell = 'Hi ' + g.n + ', this is ' + data.m.n + ' (member ID ' + data.m.i + '). I’ve paid ' + money(amount) + ' by UPI for ' + what + '.';
    if (!g.u) {
      U.modal(title, '<p class="muted">Pay <b>' + money(amount) + '</b> for ' + esc(what) + ' at the front desk, by cash, UPI or card.</p>' +
        '<div class="modal-actions"><button class="btn wa" type="button" id="mpAsk">' + icon('chat') + ' Tell the gym on WhatsApp</button></div>',
        (card) => $('#mpAsk', card).addEventListener('click', () => toGym('Hi ' + g.n + ', this is ' + data.m.n + ' (member ID ' + data.m.i + '). I’d like to pay for ' + what + ' (' + money(amount) + '). When can I come?')), { focus: false });
      return;
    }
    const upi = S.upiLink(g.u, g.n, amount, data.m.i + ' ' + what);
    U.modal(title,
      '<p class="muted">Pay <b>' + money(amount) + '</b> to ' + esc(g.n) + '. The money goes straight to the gym’s UPI account.</p>' +
      (preview() ? '<button class="btn primary lg wide" type="button" id="mpUpi">' + icon('wallet') + ' Pay with a UPI app</button>' : '<a class="btn primary lg wide" href="' + esc(upi) + '">' + icon('wallet') + ' Pay with a UPI app</a>') +
      '<p class="fine c">Opens GPay, PhonePe, Paytm or your bank’s app.</p>' +
      '<div class="upi-qr">' + U.qrSvg(upi, 'UPI QR code for ' + money(amount)) + '<small>Paying from another phone? Scan this with any UPI app.<span class="upi-id">UPI ID <b>' + esc(g.u) + '</b> <button class="link" type="button" id="mpCopy">Copy</button></span></small></div>' +
      '<h4 class="pf-h">After you pay</h4><p class="muted sm">Tell the gym, so they can update your plan and send your receipt.</p>' +
      '<button class="btn wa wide" type="button" id="mpTell">' + icon('chat') + ' I’ve paid, tell the gym</button>',
      (card) => {
        const u = $('#mpUpi', card);
        if (u) u.addEventListener('click', () => U.toast('In the member’s app, this opens their UPI app'));
        $('#mpCopy', card).addEventListener('click', () => U.copy(g.u, 'UPI ID'));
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
      toTop();
      return;
    }
    if (e.target.closest('[data-gcancel]')) { goalEdit = false; draw(false); toTop(); return; }
    const b = e.target.closest('[data-act]');
    if (!b || !data) return;
    const d = data;
    switch (b.dataset.act) {
      case 'payPlan': { const p = d.p[pick]; payModal('Renew: ' + p[0], p[2], 'the ' + p[0] + ' plan'); break; }
      case 'buy': { const a = d.a[+b.dataset.i]; payModal(a[0], a[1], a[0]); break; }
      case 'cat': cat = b.dataset.c; draw(false); break;
      case 'call': U.toast(preview() ? 'In the member’s app, this calls the gym' : 'The gym hasn’t added a phone number', 'warn'); break;
      case 'waGym': toGym('Hi ' + d.g.n + ', this is ' + d.m.n + ' (member ID ' + d.m.i + ').'); break;
      case 'askPause': {
        const n = +($('input[name=pz]:checked', host) || { value: 14 }).value;
        toGym('Hi ' + d.g.n + ', this is ' + d.m.n + ' (member ID ' + d.m.i + '). I’ll be away and would like to pause my plan for ' + n + ' days from ' + dateY(Date.now()) + '.', 'Ask for a pause');
        break;
      }
      case 'invite': {
        const g = d.g, r = refInfo(d);
        const text = 'Hey! I train at ' + g.n + (g.a ? ', ' + g.a : '') + '. ' + (r && r[1] > 0 ? 'Join with my name and you get ' + plural(r[1], 'day') + ' free on your first plan.' : 'Come for a free trial workout with me.') +
          ' Tell them ' + d.m.n + ' (member ID ' + d.m.i + ') sent you.' + (g.p ? ' Call or WhatsApp the gym on +' + g.p + '.' : '');
        U.msgModal({ title: 'Invite a friend', text, num: '', preview: preview(), note: 'Opens WhatsApp with this message. Choose your friend’s chat and press send.' });
        break;
      }
      case 'goalEdit': goalEdit = true; draw(false); toTop(); break;
      case 'goalShare': {
        const cur = myGoal(d);
        if (!cur) break;
        const r = CB.goal.calc(cur.v, nowKg(d, cur.v));
        toGym('Hi ' + d.g.n + ', this is ' + d.m.n + ' (member ID ' + d.m.i + '). My goal plan:\n' + CB.goal.text(cur.v, r) + '\nCan a trainer help me with my workouts and diet?', 'Ask a trainer');
        break;
      }
    }
  }
  function onChange(e) {
    if (e.target.name !== 'mp') return;
    pick = +e.target.value;
    const s = $('#mSum', host), p = $('#mPay', host);
    if (s) s.innerHTML = sumHtml(data, info(data));
    if (p) p.innerHTML = payLabel(data);
  }
  function onSubmit(e) {
    if (e.target.id === 'goalForm') { e.preventDefault(); saveGoal(e.target); return; }
    if (e.target.id !== 'wtForm') return;
    e.preventDefault();
    const kg = Math.round(parseFloat(String(e.target.elements.kg.value).replace(',', '.')) * 10) / 10;
    if (!(kg >= 20 && kg <= 300)) { U.toast('Type your weight in kg, for example 72.5', 'warn'); return; }
    if (preview()) { U.toast('Members log their weight on their own phone'); return; }
    const me = readMe(), key = data.g.k + '.' + data.m.i;
    me.w = me.w || {};
    const list = (me.w[key] || []).filter((x) => S.sod(x.t) !== S.sod(Date.now()));
    list.push({ t: Date.now(), kg });
    me.w[key] = list.slice(-200);
    writeMe(me);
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
      const me = readMe(), key = gkey(data);
      me.goal = me.goal || {};
      me.goal[key] = v;
      me.w = me.w || {};
      const list = (me.w[key] || []).filter((w) => S.sod(w.t) !== S.sod(Date.now()));
      list.push({ t: Date.now(), kg: v.w });
      me.w[key] = list.slice(-200);
      writeMe(me);
    }
    goalEdit = false;
    draw(true);
    toTop();
    U.toast(preview() ? 'Here’s the plan. In the member’s app it’s saved on their phone.' : 'Your plan is ready');
  }

  function render(rootEl) {
    if (mode !== 'preview' && mode !== 'link') loadSaved();
    rootEl.innerHTML = '<div class="member view" id="member"></div>';
    host = $('#member', rootEl);
    host.addEventListener('click', onClick);
    host.addEventListener('change', onChange);
    host.addEventListener('submit', onSubmit);
    draw(true);
    return () => { host = null; tmpGoal = null; goalEdit = false; if (mode === 'preview') { mode = 'none'; data = null; } };
  }

  CB.member = { render, open, preview: showPreview };
})();
