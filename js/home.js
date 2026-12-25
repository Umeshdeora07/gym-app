/* Gymzaro — the website (the #home view). The phones and numbers on it come from the example gym. */
(function () {
  'use strict';
  const CB = window.CB, S = CB.store, U = CB.ui, fx = S.fx;
  const { $, $$, esc, icon, money } = U;
  // Gymzaro's own price and free days (js/config.js → billing), for the website text.
  const GZ = () => { const b = (CB.config && CB.config.billing) || {}, n = (v, d) => (v === '' || v == null || !isFinite(+v) ? d : Math.max(0, Math.round(+v)));
    return { price: money(Math.max(1, n(b.price, 999))), free: n(b.trialDays, 7), remind: n(b.remindDays, 2), deals: CB.plan && CB.plan.deals ? CB.plan.deals() : [] }; };
  // “₹5,499 for 6 months or ₹9,999 for 12 months”: the lower prices for paying ahead (billing.deals in js/config.js).
  const dealWords = (g) => { const w = g.deals.map((d) => money(d.amt) + ' for ' + U.plural(d.mo, 'month')); return w.length < 2 ? w.join('') : w.slice(0, -1).join(', ') + ' or ' + w[w.length - 1]; };
  // Gymzaro's support email (js/config.js → support.email), or '' when it's empty or doesn't look like an email.
  const helpMail = () => { const e = String(((CB.config && CB.config.support) || {}).email || '').trim();
    return /^[^\s@<>"'&?#]+@[^\s@<>"'&?#]+\.[a-z]{2,}$/i.test(e) ? e : ''; };
  const mailLink = (e) => '<a class="mail" href="mailto:' + esc(e) + '?subject=' + encodeURIComponent('Gymzaro help') + '">' + esc(e) + '</a>';
  const startBtn = (cls) => '<a class="btn ' + cls + ' lg" href="#owner" data-act="start">' + (GZ().free ? 'Start free for ' + U.plural(GZ().free, 'day') : 'Set up your gym') + ' ' + icon('arrow') + '</a>';

  let storyObs = null, calcRaf = 0;

  /* ---------- phone pictures ---------- */
  const phone = (inner, cls) => '<div class="phone ' + (cls || '') + '"><div class="screen">' + inner + '</div></div>';
  const bar = (l, title, r, red) => '<div class="s-top">' + (l ? icon(l) : '<i></i>') + '<b class="' + (red ? 's-red' : '') + '">' + title + '</b>' + (r ? icon(r) : '<i></i>') + '</div>';
  const short = (n) => { const p = String(n).split(' '); return p[0] + (p[1] ? ' ' + p[1][0] + '.' : ''); };

  function scrToday(st) {
    return bar('', 'Today', 'bell') +
      '<div class="s-big"><b>' + st.toCall.length + '</b><small>members to call</small></div>' +
      st.toCall.slice(0, 6).map((m, i) => '<div class="s-row" style="--i:' + i + '"><i class="av">' + U.initials(m.name) + '</i><div class="who"><b>' + esc(short(m.name)) + '</b><small>Last came ' + U.date(fx.last(m)) + '</small></div><em>' + fx.absent(m) + ' days</em><span class="s-call">' + icon('phone') + '</span></div>').join('');
  }
  function scrPass(ex, me) {
    return bar('', esc(ex.gym.name), '') +
      '<p class="s-c"><b>Scan to check in</b><small>Point your camera at the QR at the gym</small></p>' +
      '<div class="s-qr">' + U.qrSvg(S.ciLink(ex), 'The gym’s check-in QR') + '<i class="scanline"></i></div>' +
      '<p class="s-ok">' + icon('check') + ' Checked in at 6:45 pm</p>' +
      '<div class="s-streak"><span class="fdot lime">' + icon('calendar') + '</span><div><b>' + esc(me.planName) + ' plan</b><small>Valid till ' + U.dateY(me.expiry) + '</small></div></div>';
  }
  function scrRenew(ex, me) {
    const pl = ex.plans.filter((p) => p.active), base = S.perMonthBase(pl), opts = pl.slice(1).reverse();
    return bar('back', 'My plan', '') +
      '<div class="s-mem"><b>' + icon('calendar') + ' ' + esc(me.planName) + ' plan</b><small>Valid till</small><strong>' + U.dateY(me.expiry) + '</strong><em>' + icon('alert') + ' Ends in ' + Math.max(0, fx.left(me)) + ' days</em></div>' +
      '<small class="s-lbl">Renew for</small>' +
      opts.map((p, i) => '<div class="s-opt ' + (i === 0 ? 'on' : '') + '" style="--i:' + i + '"><i></i><div><b>' + esc(p.name) + '</b><small>' + (S.saving(p, base) ? 'Save ' + money(S.saving(p, base)) : U.plural(p.months, 'month')) + '</small></div><span>' + money(p.price) + '</span></div>').join('') +
      '<div class="s-pay">Pay ' + money(opts[0].price) + ' by UPI</div>';
  }
  function scrShop(ex) {
    const list = Object.keys(S.CATS).map((k) => ex.addons.find((a) => a.active && a.cat === k)).filter(Boolean);
    return bar('back', 'Extras', 'bag') +
      '<div class="s-tabs"><b>All</b><span>Training</span><span>Nutrition</span><span>Recovery</span></div>' +
      list.map((a, i) => '<div class="s-prod" style="--i:' + i + '"><div><b>' + esc(a.name) + '</b><small>' + esc(a.blurb) + '</small><strong>' + money(a.price) + S.UNITS[a.unit] + '</strong><span class="s-btn">Get this</span></div><i class="art ' + a.cat + '">' + icon(U.CAT_ICON[a.cat]) + '</i></div>').join('');
  }

  /* ---------- sections ---------- */
  function hero(ex, st) {
    const r0 = st.toCall[0], q = ex.plans.find((p) => p.months === 3) || ex.plans[0];
    return '<section class="hero" id="top"><div class="hero-bg" aria-hidden="true"><i class="orb a"></i><i class="orb b"></i><div class="grid-bg"></div></div>' +
      '<div class="wrap hero-in"><div class="hero-copy">' +
        '<span class="kicker"><b>' + CB.brand.name + '</b> Gym software for India</span>' +
        '<h1><span class="line"><span>Keep your</span></span><span class="line"><span>members</span></span><span class="line"><span>coming</span></span><span class="line"><span>back.</span></span></h1>' +
        '<p class="lead">Gymzaro shows you who stopped coming, whose plan is ending and who asked about joining. Call, renew or reply in one tap. Your members get their own app on a WhatsApp link.</p>' +
        '<div class="cta-row">' + startBtn('primary') + '<button class="btn ghost lg" type="button" data-act="example">See an example gym</button></div>' +
        '<div class="ticks">' + (GZ().free ? '<span>' + icon('check') + U.plural(GZ().free, 'day') + ' free to try</span>' : '') + '<span>' + icon('check') + 'Works on any phone or laptop</span><span>' + icon('check') + 'UPI payments go straight to you</span><span>' + icon('check') + 'Your plans, your prices</span></div>' +
      '</div>' +
      '<div class="hero-vis"><div class="tilt" id="heroTilt"><div class="floaty">' + phone(scrToday(st), 'hero-phone') + '</div></div>' +
        (r0 ? '<div class="fcard f1"><span class="fdot red">' + icon('phone') + '</span><div><b>' + esc(short(r0.name)) + ' · ' + fx.absent(r0) + ' days</b><small>Top of today’s call list</small></div></div>' : '') +
        '<div class="fcard f2"><span class="fdot lime">' + icon('rupee') + '</span><div><b>' + money(q.price) + ' by UPI</b><small>' + esc(q.name) + ' plan renewed</small></div></div>' +
        '<div class="fcard f3"><span class="fdot wa">' + icon('chat') + '</span><div><b>Reminder sent</b><small>Written for you on WhatsApp</small></div></div>' +
      '</div></div>' +
      '<div class="wrap"><div class="hero-stats rv">' +
        '<div><b>2 min</b><span>to set up your gym</span></div><div><b>' + GZ().price + '</b><span>a month' + (GZ().free ? ', after ' + U.plural(GZ().free, 'day') + ' free' : ', all included') + '</span></div>' +
        '<div><b>0</b><span>apps to install</span></div><div><b>1 link</b><span>for each member’s app</span></div>' +
      '</div></div></section>';
  }

  function marquee() {
    const words = ['Check-ins', 'Renewal reminders', 'UPI payments', 'Money to collect', 'Expenses and profit', 'WhatsApp messages', 'Workout plans', 'Indian diet', 'Streaks and badges', 'Personal training', 'Class timetable', 'Your gym’s own page', 'Google reviews', 'Enquiries', 'Birthday wishes', 'Goal calculator', 'Refer a friend', 'Works offline'];
    const row = (hide) => '<div class="marquee-set"' + (hide ? ' aria-hidden="true"' : '') + '>' + words.map((w) => '<span>' + w + '</span>').join('') + '</div>';
    return '<div class="marquee"><div class="marquee-track">' + row(false) + row(true) + '</div></div>';
  }

  function leaks() {
    const items = [
      ['pulse', 'Members stop coming', 'Five days a week becomes two, then none. Nobody cancels, so nobody notices until the fee doesn’t come.'],
      ['calendar', 'Plans end unnoticed', 'Renewal dates sit in a register. The reminder call happens after the member has joined another gym.'],
      ['inbox', 'Enquiries go cold', 'Someone asks about fees at the desk or on Instagram. Nobody follows up, and they join another gym.'],
    ];
    return '<section class="band" id="problem"><div class="wrap">' +
      '<div class="sec-h rv"><span class="eyebrow">Where gyms lose money</span><h2>Members don’t leave at the door. They fade out.</h2><p>Gymzaro puts everyone who needs a call, a reminder or a reply into one list, every morning.</p></div>' +
      '<div class="leaks">' + items.map((it, i) => '<article class="card glow leak rv" style="--d:' + i + '"><span class="leak-ic">' + icon(it[0]) + '</span><h3>' + it[1] + '</h3><p>' + it[2] + '</p></article>').join('') + '</div>' +
      '</div></section>';
  }

  function how() {
    const steps = [
      ['gear', 'You set up your gym', 'Open Gymzaro on your phone or laptop. Add your gym’s name, plans, prices and UPI ID. It takes about two minutes, and you can change anything later in Settings.', ['Your own plans and prices', 'Extras like PT and diet plans', 'PIN lock for the front desk'], ''],
      ['scan', 'Your desk runs the day', 'Members check themselves in by scanning your gym’s QR, or you check them in by name. Record payments by cash or UPI. Each morning, Today shows who to call, who to renew and who to reply to.', ['QR check-in, no one needed at the desk', 'WhatsApp messages written for you', 'Money for every month'], ''],
      ['user', 'Members get their own app', 'Send each member their link on WhatsApp. They scan your gym’s QR to check in, see their plan dates and your prices, pay you by UPI, and follow a workout and diet plan for their goal. No download, no password.', ['Scan to check in', 'Renew and pay by UPI', 'Workouts, diet and badges'], '<button class="more-go" type="button" data-act="memberEx">See a member’s app ' + icon('arrow') + '</button>'],
    ];
    return '<section class="band how-band" id="how"><div class="wrap">' +
      '<div class="sec-h rv"><span class="eyebrow">How it works</span><h2>One link for you, your desk and your members</h2><p>Everyone opens the same Gymzaro website. You and your staff see the gym’s app; each member sees only their own.</p></div>' +
      '<div class="how">' + steps.map((s, i) => '<article class="card glow how-c rv" style="--d:' + i + '"><div class="how-top"><span class="leak-ic">' + icon(s[0]) + '</span><b class="how-n">' + (i + 1) + '</b></div><h3>' + s[1] + '</h3><p>' + s[2] + '</p><ul>' + s[3].map((p) => '<li>' + icon('check') + p + '</li>').join('') + '</ul>' + s[4] + '</article>').join('') + '</div>' +
      '</div></section>';
  }

  function story(ex, st, me) {
    const steps = [
      { icon: 'home', tag: 'Today', title: 'Every morning, know who to call', body: 'Members who haven’t come in 10 days, plans ending this week, money still to collect, enquiries waiting for a reply and birthdays. Tap Call or WhatsApp, then mark it done.', pts: ['You choose after how many days', 'Messages already written', 'Leaves the list when they’re back'], scr: scrToday(st) },
      { icon: 'qr', tag: 'Check-in', title: 'Members check themselves in', body: 'Every gym gets its own check-in QR. Members scan it with their Gymzaro app as they walk in, and the visit shows on your phone. No one needs to stand at the desk, and you can still check people in by name.', pts: ['Your own QR, made when you set up', 'Ended plans can’t check in', 'Saved even with no internet'], scr: scrPass(ex, me) },
      { icon: 'calendar', tag: 'Renewals', title: 'Renewals paid before the plan ends', body: 'Members see when their plan ends and what longer plans save them, and pay you by UPI from their app. You record it and send the receipt or a PDF bill in one tap.', pts: ['Money goes straight to your UPI', 'Longer plans shown with savings', 'Receipt and PDF bill on WhatsApp'], scr: scrRenew(ex, me) },
      { icon: 'bag', tag: 'Extras', title: 'Earn more from members you already have', body: 'Personal training, diet plans, protein, physio. Switch on what you sell, set your price, and members see it in their app.', pts: ['Your extras, your prices', 'Members pay or ask from the app', 'Sales show up in Money'], scr: scrShop(ex) },
    ];
    return '<section class="band story-band" id="features"><div class="wrap">' +
      '<div class="sec-h rv"><span class="eyebrow">What you get</span><h2>Call them. Check them in. Renew them.</h2></div>' +
      '<div class="story"><div class="steps">' + steps.map((s, i) =>
        '<article class="step' + (i === 0 ? ' on' : '') + '" data-i="' + i + '"><span class="chip-l">' + icon(s.icon) + s.tag + '</span><h3>' + s.title + '</h3><p>' + s.body + '</p><ul>' + s.pts.map((p) => '<li>' + icon('check') + p + '</li>').join('') + '</ul><div class="mini">' + phone(s.scr, 'sm') + '</div></article>').join('') +
      '</div><div class="stick-col"><div class="stick"><div class="phone big"><div class="screen layers">' + steps.map((s, i) => '<div class="layer' + (i === 0 ? ' on' : '') + '">' + s.scr + '</div>').join('') + '</div></div>' +
      '<div class="stick-dots" aria-hidden="true">' + steps.map((s, i) => '<i class="' + (i === 0 ? 'on' : '') + '"></i>').join('') + '</div></div></div></div>' +
      '</div></section>';
  }

  function more(ex, st) {
    const r0 = st.toCall[0] || ex.members[1];
    const text = S.fill('missed', { name: U.first(r0.name), gym: ex.gym.name, days: fx.absent(r0), date: U.dateY(r0.expiry) }, S.DEFAULT_MSGS.missed);
    const now = new Date(), months = [];
    for (let i = 5; i >= 0; i--) {
      const a = new Date(now.getFullYear(), now.getMonth() - i, 1).getTime(), b = new Date(now.getFullYear(), now.getMonth() - i + 1, 1).getTime();
      months.push(ex.payments.filter((p) => p.t >= a && p.t < b).reduce((s, p) => s + p.amount, 0));
    }
    const top = Math.max(1, ...months);
    const L = ex.leads, all = L.length, replied = L.filter((l) => l.contacted || l.stage === 'joined').length, joined = L.filter((l) => l.stage === 'joined').length;
    const pz = ex.members.find(fx.paused), bd = st.bdays[0];
    const line = (lead, title, sub, tail) => '<div class="mini-line">' + lead + '<span class="ml-t"><b>' + title + '</b><small>' + sub + '</small></span>' + (tail || '') + '</div>';
    // The example member's goal plan, eight weeks in, and the example gym's referrals.
    const me = ex.members[0], G = CB.goal, gv = me.body, gnow = gv.w - 3.6, gr = G.calc(gv, gnow), gpct = Math.round((gv.w - gnow) / (gv.w - gv.t) * 100);
    const refs = ex.members.filter((m) => m.ref).map((m) => ({ m, by: ex.members.find((x) => x.id === m.ref) })).filter((x) => x.by);
    const days = ex.rules.referDays;
    // A sample day of food for the example member, and last month's money in and out.
    const T = CB.train, diet = T.diet('v', gr.kcal, gr.protein, gv.g);
    const lm = new Date(now.getFullYear(), now.getMonth() - 1, 1), la = lm.getTime(), lb = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    const pIn = ex.payments.filter((x) => x.t >= la && x.t < lb).reduce((n, x) => n + x.amount, 0);
    const pOut = (ex.expenses || []).filter((x) => x.t >= la && x.t < lb).reduce((n, x) => n + x.amount, 0);
    const monName = lm.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
    return '<section class="band" id="more"><div class="wrap">' +
      '<div class="sec-h rv"><span class="eyebrow">Also in Gymzaro</span><h2>The small jobs that keep a gym full</h2></div>' +
      '<div class="bento">' +
        '<article class="card glow b-wide rv"><span class="leak-ic">' + icon('chat') + '</span><h3>WhatsApp messages, written for you</h3><p>Reminders, receipts and replies are ready to send. Change any message to your own words in Settings.</p>' +
          '<div class="chat"><div class="typing"><i></i><i></i><i></i></div><div class="bubble">' + esc(text) + '<time>7:02 pm</time></div></div></article>' +
        '<article class="card glow b-wide rv" style="--d:1"><span class="leak-ic">' + icon('chart') + '</span><h3>Money, month by month</h3><p>Cash, UPI and card, plans and extras, for every month. Download any month as a spreadsheet for your accountant.</p>' +
          '<div class="mini-rev">' + months.map((v, i) => '<span style="--h:' + Math.max(3, v / top * 100).toFixed(1) + '%;--i:' + i + '" class="' + (i === 5 ? 'now' : '') + '" title="' + U.moneyShort(v) + '"></span>').join('') + '</div></article>' +
        '<article class="card glow rv"><span class="leak-ic">' + icon('userPlus') + '</span><h3>Enquiries that turn into members</h3><p>Add walk-ins and calls in seconds and reply on WhatsApp. Book a free trial if you offer one, then make them a member in one tap.</p>' +
          '<div class="mini-fn">' + [[all, 'Enquiries'], [replied, 'Got a reply'], [joined, 'Joined']].map(([n, l]) => '<div><span>' + l + '</span><b>' + n + '</b><i style="--w:' + (n / Math.max(1, all) * 100).toFixed(1) + '%"></i></div>').join('') + '</div></article>' +
        '<article class="card glow rv" style="--d:1"><span class="leak-ic">' + icon('gear') + '</span><h3>Your prices, your rules</h3><p>Change plans, prices, extras and reminder days whenever you like.</p>' +
          '<div class="mini-prices">' + ex.plans.map((p) => '<div><span>' + esc(p.name) + '</span><b>' + money(p.price) + '</b>' + icon('edit') + '</div>').join('') + '</div></article>' +
        '<article class="card glow rv" style="--d:2"><span class="leak-ic">' + icon('pause') + '</span><h3>Pauses and birthdays</h3><p>Travelling members pause instead of quitting. Birthdays this week come with a wish ready to send.</p>' +
          '<div class="mini-stack">' + (pz ? line('<span class="tag paused">' + icon('pause') + 'Paused</span>', esc(short(pz.name)), 'Back ' + U.date(pz.frozen.until)) : '') +
          (bd ? line('<span class="pz-ic sm">' + icon('cake') + '</span>', esc(short(bd.m.name)), 'Turns ' + fx.turning(bd.m) + ' ' + (S.diffDays(Date.now(), bd.t) === 0 ? 'today' : U.date(bd.t, { weekday: 'long' })), '<span class="ml-btn wa">' + icon('chat') + 'Wish</span>') : '') + '</div></article>' +
        '<article class="card glow b-wide rv"><span class="leak-ic">' + icon('target') + '</span><h3>A goal calculator for every member</h3><p>Members choose a goal and see what to eat each day, how much protein they need and when they’ll reach their target. Trainers can make the plan for them, too.</p>' +
          '<div class="mini-goal"><div class="mg-k"><b>' + gr.kcal.toLocaleString('en-IN') + '</b><span>kcal a day</span></div>' +
          '<div class="mg-m"><span><i class="p"></i>' + gr.protein + ' g protein</span><span><i class="c"></i>' + gr.carbs + ' g carbs</span><span><i class="f"></i>' + gr.fat + ' g fat</span></div>' +
          '<div class="mg-p"><span>' + G.kg(gv.w) + '</span><i style="--p:' + gpct + '%"><em>' + G.kg(gnow) + '</em></i><span>' + G.kg(gv.t) + '</span></div></div></article>' +
        '<article class="card glow b-wide rv" style="--d:1"><span class="leak-ic">' + icon('gift') + '</span><h3>Refer a friend, ' + days + ' days free</h3><p>Members invite friends from their app. When a friend joins, both get free days on their plan. You choose how many in Settings.</p>' +
          '<div class="mini-stack">' + refs.map((x) => line('<i class="av">' + esc(U.initials(x.by.name)) + '</i>', esc(short(x.by.name)) + ' brought ' + esc(short(x.m.name)), 'Joined ' + U.rel(x.m.joined), '<span class="ml-btn">' + icon('gift') + '+' + days + ' days each</span>')).join('') + '</div></article>' +
        '<article class="card glow b-wide rv"><span class="leak-ic">' + icon('dumbbell') + '</span><h3>Workouts, streaks and badges</h3><p>Ready-made workout plans for the gym or home. Members tick off each exercise, keep a weekly streak, earn badges and share their progress. Trainers can choose the plan.</p>' +
          '<div class="mini-tr"><div class="wk-days">' + ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((l, i) => '<span class="wk-d' + (i % 2 || i > 4 ? '' : ' on') + '"><i>' + (i % 2 || i > 4 ? '' : icon('check')) + '</i><small>' + l + '</small></span>').join('') + '</div>' +
          '<div class="bdg-g">' + T.BADGES.slice(0, 4).map((b) => '<span class="bdg-b on"><i>' + icon(b[3]) + '</i><small>' + b[1] + '</small></span>').join('') + '</div></div></article>' +
        '<article class="card glow b-wide rv" style="--d:1"><span class="leak-ic">' + icon('bowl') + '</span><h3>What to eat, in Indian food</h3><p>A sample day of veg, egg or non-veg meals, sized to each member’s calories and protein. Rotis, dal, paneer, eggs, chicken: food they already eat.</p>' +
          '<div class="mini-diet">' + diet.meals.slice(0, 2).map((m) => '<div class="dt-m"><b>' + esc(m.name) + '</b><ul>' + m.items.slice(0, 3).map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul></div>').join('') + '</div></article>' +
        '<article class="card glow b-wide rv"><span class="leak-ic">' + icon('rupee') + '</span><h3>Money to collect, and what’s left</h3><p>Part payments are remembered until they’re paid. Add rent, salaries and bills to see what’s left each month, and what each trainer earned from personal training.</p>' +
          '<div class="mini-pl">' + [['Money in', pIn, ''], ['Expenses', pOut, ''], ['Left', pIn - pOut, pIn >= pOut ? ' pos' : ' neg']].map(([l, v, c]) => '<div class="' + c.trim() + '"><span>' + l + '</span><b>' + U.moneyShort(Math.abs(v)) + '</b></div>').join('') + '<small>' + esc(monName) + '</small></div>' +
          '<div class="mini-stack">' + st.dues.slice(0, 2).map((m) => line('<span class="tag due">' + money(fx.due(m)) + '</span>', esc(short(m.name)), esc(fx.dueFor(m)), '<span class="ml-btn">' + icon('rupee') + 'Collect</span>')).join('') + '</div></article>' +
        '<article class="card glow b-wide rv" style="--d:1"><span class="leak-ic">' + icon('globe') + '</span><h3>Your gym’s own page</h3><p>Plans, prices, timings and classes on one page. People message you on WhatsApp to join, or to book a free trial if you offer one. Share the link, or print the QR poster for your door.</p>' +
          '<div class="mini-page"><div class="mp-h"><i class="pg-logo">' + esc(U.initials(ex.gym.name)) + '</i><span><b>' + esc(ex.gym.name) + '</b><small>' + esc(ex.gym.area) + '</small></span></div>' +
          '<div class="mp-plans">' + ex.plans.filter((x) => x.price > 0).slice(0, 3).map((x) => '<span><b>' + esc(x.name) + '</b>' + money(x.price) + '</span>').join('') + '</div>' +
          '<button class="more-go" type="button" data-act="pageEx">See an example page ' + icon('arrow') + '</button></div></article>' +
      '</div></div></section>';
  }

  function calc() {
    const field = (id, label, min, max, step, val) => '<div class="field"><label for="c_' + id + '"><span>' + label + '</span><output id="o_' + id + '" for="c_' + id + '"></output></label><input type="range" id="c_' + id + '" name="' + id + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + val + '"></div>';
    return '<section class="band" id="calculator"><div class="wrap">' +
      '<div class="sec-h rv"><span class="eyebrow">Do the maths</span><h2>What is one saved member worth?</h2><p>Slide these to your gym’s numbers.</p></div>' +
      '<div class="calc rv"><form class="card calc-in" id="calcForm">' +
        field('members', 'Active members', 50, 1000, 10, 200) +
        field('fee', 'Average monthly fee', 500, 5000, 100, 1200) +
        field('churn', 'Members who stop coming each month', 1, 15, 1, 6) +
        field('win', 'Share of them you bring back', 5, 60, 5, 30) +
        field('months', 'Extra months a saved member stays', 1, 12, 1, 6) +
      '</form><div class="card calc-out"><span>Money you keep each year</span><b class="calc-big" id="cOut">₹0</b><p id="cWhy"></p><small>An estimate from your own numbers, not a promise.</small></div></div>' +
      '</div></section>';
  }

  function pricing() {
    const g = GZ();
    const pts = ['Unlimited members', ...(CB.cloud.ready() ? ['Owner login: your gym on every phone, saved online'] : []), 'QR check-in with your own gym QR', 'Renewal and missed-visit reminders', 'UPI payments, receipts and PDF bills', 'Money to collect and expenses', 'Personal training packs', 'Enquiries, with free trials if you offer them', 'A member app for everyone', 'Workouts, diet and badges', 'Goal calculator for members', 'Refer a friend rewards', 'Class timetable and your gym’s page', 'Your own plans, prices and extras', 'Money by month and backups'];
    return '<section class="band" id="pricing"><div class="wrap">' +
      '<div class="sec-h rv"><span class="eyebrow">Pricing</span><h2>One plan. Everything included.</h2><p>' + (g.free ? 'Try it free for ' + U.plural(g.free, 'day') + '. Then one' : 'One') + ' simple monthly price for your whole gym, with every feature.</p></div>' +
      '<article class="card price price-one hot rv"><div class="po-l"><h3>Gymzaro</h3><p class="muted">For one gym, with all its members</p>' +
        '<div class="amt">' + g.price + '<small>/month</small></div>' +
        (g.deals.length ? '<div class="po-deals">' + g.deals.map((d) => '<span><b>' + money(d.amt) + '</b> for ' + U.plural(d.mo, 'month') + '<i>Save ' + money(d.save) + '</i></span>').join('') + '</div>' : '') +
        '<p class="po-note">' + (g.free ? 'First ' + U.plural(g.free, 'day') + ' free. ' : '') + 'Then pay by UPI for 1, 3, 6 or 12 months at a time. Nothing is taken from your account on its own.</p>' +
        startBtn('primary') + '</div>' +
        '<ul class="po-r">' + pts.map((p) => '<li>' + icon('check') + p + '</li>').join('') + '</ul></article>' +
      '</div></section>';
  }

  function faq() {
    const g = GZ(), m = helpMail(), on = CB.cloud.ready();
    const qs = [
      ['Do my members need to download an app?', 'No. You send each member their own link on WhatsApp. It opens in any phone browser. They scan your gym’s QR with it to check in, and see their plan dates and your prices. On Android phones they can also add it to their home screen, like an app.'],
      on ? ['Where is my gym’s data kept?', 'On the phone or laptop where you use Gymzaro, inside its browser. With an owner login (you make it at setup, or later in Settings), a copy is also kept in Gymzaro online, where only your login can open it. So if your phone is lost or reset, sign in on a new one and everything comes back. Without a login, your members’ details stay only on your device: then download a backup from Settings every week and keep it somewhere safe.']
        : ['Where is my gym’s data kept?', 'On the phone or laptop where you set up Gymzaro, inside its browser. Your members’ names, phone numbers and payments stay there. Download a backup from Settings every week (Today reminds you) and keep it somewhere safe, like Google Drive or your email.'],
      on ? ['Can I use it on two phones?', 'Yes, with an owner login. Sign in with the same email and password on each phone or laptop, like your own phone and the desk phone, and they share one gym. A change on one reaches the others within a few minutes, and straight away when Gymzaro is opened. Each device can have its own PIN.']
        : ['Can I use it on two phones?', 'For now, Gymzaro keeps your gym on one device at a time. To move to a new phone or laptop, download a backup and restore it there.'],
      ['How much does Gymzaro cost?', (g.free ? 'The first ' + U.plural(g.free, 'day') + ' are free. Then it’s ' : '') + g.price + ' a month for one gym' + (g.deals.length ? ', or less when you pay ahead: ' + dealWords(g) : '') + '. Every feature is included: unlimited members, check-ins, reminders, UPI payments, money to collect and expenses, personal training packs, the member app with workouts and diet, and your gym’s own page.'],
      ['How do I pay for Gymzaro?', 'In the app, open Settings, then Your Gymzaro plan, and tap Pay. Pay with any UPI app, for 1, 3, 6 or 12 months, then tap “I’ve paid”. We check the money arrived and confirm it, usually within a day, and your bill (PDF) appears in the same place. Nothing is ever taken from your account on its own.'],
      ['What if I don’t renew in time?', 'From ' + U.plural(g.remind, 'day') + ' before your plan ends, the app reminds you to renew. If it isn’t paid by the end date, Gymzaro closes on your phone until you pay. Your gym’s data stays safe on your phone, you can still download a backup, and your members’ apps keep working. Your members never see your Gymzaro plan.'],
      ['How do members pay?', 'With any UPI app, straight to your own UPI ID, or by scanning your own UPI QR, which you upload in Settings. Gymzaro never touches the money. When it reaches you, record the payment in one tap. Then send the receipt on WhatsApp, or a PDF bill with its own number.'],
      ['What do members get in their app?', 'Scan to check in, their plan dates and your prices, and UPI payments to you. They also get a workout plan with exercises to tick off, a weekly streak and badges, a goal calculator, a sample day of Indian food for their goal, and places to log their weight, measurements and progress photos. What they log stays on their own phone.'],
      ['Can a trainer choose a member’s workout?', 'Yes. Open the member’s profile and pick a plan under Training. It shows in their app the next time you send them their link. You can also sell personal training packs and mark each session done.'],
      ['How does refer a friend work?', 'Members invite friends from their app. When a friend joins, choose who referred them in the add-member form. The member gets 7 free days on their plan and the friend gets 7 free days on their first plan. You can change the days, or set them to 0, in Settings.'],
      ['Can I change my prices and plans?', 'Yes. In Settings you can change plan names, lengths and prices, switch extras on or off, and choose when reminders appear. Members see new prices the next time you send them their link.'],
      ['How does check-in work?', 'Every gym gets its own check-in QR when it’s set up. In Settings, tap Turn on QR check-in. Then print the poster and put it up at the entrance. Members open their Gymzaro app, tap Scan to check in and point the camera at it, and the visit shows on your phone. At the desk, you can also type a member’s name and tap Check in.'],
      ['Does it work without internet?', 'Yes, once it has been opened on a phone or laptop. Add it to your home screen and it opens like an app, even with no internet. Check-ins and payments are saved on the device. A member’s QR check-in waits on their phone and is sent when it’s back online. Sending WhatsApp messages and paying by UPI need internet.'],
      on ? ['What if I forget my PIN?', 'Tap “Forgot the PIN?” and sign in with your owner login: the app opens, and the PIN is turned off so you can set a new one. Without a login, the PIN can’t be recovered: delete the data on that device and restore your latest backup.']
        : ['What if I forget my PIN?', 'The PIN can’t be recovered. Tap “Forgot the PIN?”, delete the data on that device and restore your latest backup. It opens without the old PIN, and you can set a new one. So keep your backups up to date.'],
      ...(m ? [['How do I get help?', 'Email us at ' + mailLink(m) + ' with your gym’s name and your question. If something looks wrong, add a screenshot.']] : []),
    ];
    return '<section class="band" id="faq"><div class="wrap faq-wrap">' +
      '<div class="sec-h rv"><span class="eyebrow">Questions</span><h2>Asked by gym owners</h2></div>' +
      '<div class="faq">' + qs.map((q, i) => '<details class="rv" style="--d:' + Math.min(i, 4) + '"' + (i === 0 ? ' open' : '') + '><summary>' + q[0] + icon('plus') + '</summary><p>' + q[1] + '</p></details>').join('') + '</div>' +
      '</div></section>';
  }

  function cta() {
    return '<section class="band"><div class="wrap"><div class="cta-band rv">' +
      '<h2>Set up your gym in two minutes</h2>' +
      '<div class="cta-foot"><p>Add your plans and prices, then your members. ' + (GZ().free ? 'Free for ' + U.plural(GZ().free, 'day') + ', then ' : '') + GZ().price + ' a month, with nothing to install.</p>' +
      '<div class="cta-row">' + startBtn('dark') + '<button class="btn outline-dark lg" type="button" data-act="example">See an example gym</button></div></div>' +
      '</div></div></section>';
  }

  function footer() {
    const m = helpMail();
    return '<footer class="foot"><div class="wrap foot-in' + (m ? ' has-help' : '') + '">' +
      '<div><a class="logo" href="#home">' + CB.brand.mark + '<span>' + CB.brand.name + '</span></a><p class="muted">Simple gym software for India: check-ins, renewals, enquiries, UPI payments and a member app, all from one link.</p></div>' +
      '<nav aria-label="Website"><b>Gymzaro</b><a href="#how">How it works</a><a href="#features">Features</a><a href="#pricing">Pricing</a><a href="#faq">Questions</a></nav>' +
      '<nav aria-label="Apps"><b>Apps</b><a href="#owner">Gym app</a><a href="#member">Member app</a><a href="#home" data-act="example">Example gym</a><a href="#home" data-act="pageEx">Example gym page</a></nav>' +
      (m ? '<div class="foot-help"><b>Help</b><p>Questions about Gymzaro? Email us.</p>' + mailLink(m) + '</div>' : '') +
      '</div><div class="wrap foot-base"><span>© ' + new Date().getFullYear() + ' Gymzaro</span><span class="foot-legal"><a href="privacy.html">Privacy policy</a><a href="terms.html">Terms of use</a></span><span>Made for gyms in India</span></div></footer>';
  }

  /* ---------- behaviour ---------- */
  function openExample() {
    if (S.state.setup && !S.state.example) {
      U.modal('Your gym is set up here', '<p class="muted">Opening the example would replace your gym’s data on this device, so it stays closed. To look around the example, open this website in another browser.</p><div class="modal-actions"><a class="btn primary" href="#owner" data-close>Open my gym</a></div>', null, { focus: false });
      return;
    }
    if (!S.state.example) S.loadExample();
    location.hash = '#owner';
  }
  function onClick(e) {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    e.preventDefault();
    // "Start free" means setting up the visitor's own gym: an example gym left open on this device goes first.
    if (b.dataset.act === 'start') { CB.owner.leaveExample(); location.hash = '#owner'; }
    if (b.dataset.act === 'example') openExample();
    if (b.dataset.act === 'memberEx') { CB.member.preview(S.examplePass(), '#home'); location.hash = '#member'; }
    if (b.dataset.act === 'pageEx') location.hash = '#gym=' + S.encode(S.examplePage());
  }

  function mountStory(root) {
    const steps = $$('.step', root), layers = $$('.stick .layer', root), dots = $$('.stick-dots i', root);
    const set = (i) => {
      steps.forEach((s, k) => s.classList.toggle('on', k === i));
      layers.forEach((l, k) => l.classList.toggle('on', k === i));
      dots.forEach((d, k) => d.classList.toggle('on', k === i));
    };
    if (!('IntersectionObserver' in window)) return;
    storyObs = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) set(+e.target.dataset.i); }), { rootMargin: '-48% 0px -48% 0px' });
    steps.forEach((s) => storyObs.observe(s));
  }

  function mountCalc(root) {
    const form = $('#calcForm', root), out = $('#cOut', root), why = $('#cWhy', root);
    if (!form) return;
    let shown = 0, target = 0;
    const fmt = { members: (v) => Number(v).toLocaleString('en-IN'), fee: (v) => money(v), churn: (v) => v + '%', win: (v) => v + '%', months: (v) => U.plural(+v, 'month') };
    const animate = () => {
      cancelAnimationFrame(calcRaf);
      if (U.reduced()) { shown = target; out.textContent = money(shown); return; }
      const step = () => {
        shown += (target - shown) * 0.16;
        if (Math.abs(target - shown) < 1) shown = target;
        out.textContent = money(shown);
        if (shown !== target) calcRaf = requestAnimationFrame(step);
      };
      step();
    };
    const update = () => {
      const v = {};
      $$('input[type=range]', form).forEach((el) => {
        v[el.name] = +el.value;
        el.style.setProperty('--fill', ((el.value - el.min) / (el.max - el.min) * 100) + '%');
        $('#o_' + el.name, form).textContent = fmt[el.name](el.value);
      });
      const quit = Math.round(v.members * v.churn / 100 * 12);
      const saved = Math.round(quit * v.win / 100);
      target = saved * v.fee * v.months;
      why.textContent = 'Of ' + v.members.toLocaleString('en-IN') + ' members, about ' + quit + ' stop coming over a year. Bring back ' + v.win + '% of them (' + saved + (saved === 1 ? ' person' : ' people') + ') and each pays ' + money(v.fee) + ' a month for ' + U.plural(v.months, 'more month') + '.';
      animate();
    };
    form.addEventListener('input', update);
    form.addEventListener('submit', (e) => e.preventDefault());
    update();
  }

  function render(root) {
    const ex = S.example(), st = S.stats(ex), me = ex.members[0];
    root.innerHTML = '<div class="view home" id="home">' + hero(ex, st) + marquee() + leaks() + how() + story(ex, st, me) + more(ex, st) + calc() + pricing() + faq() + cta() + footer() + '</div>';
    U.reveal(root);
    $('#home', root).addEventListener('click', onClick);
    const t = $('#heroTilt', root);
    if (t) U.tilt(t, 12);
    mountStory(root);
    mountCalc(root);
    return () => { if (storyObs) storyObs.disconnect(); storyObs = null; cancelAnimationFrame(calcRaf); };
  }

  CB.home = { render };
})();
