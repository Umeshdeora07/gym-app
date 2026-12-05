/* Comeback — marketing website (the #home view). */
(function () {
  'use strict';
  const CB = window.CB, S = CB.store, U = CB.ui, fx = S.fx;
  const { icon, esc, money, $, $$ } = U;

  let storyObs = null, calcRaf = 0;

  /* ---------- phone mock-ups ---------- */
  const phone = (inner, cls) => '<div class="phone ' + (cls || '') + '"><div class="screen">' + inner + '</div></div>';
  const bar = (l, title, r, red) => '<div class="s-top">' + (l ? icon(l) : '<i></i>') + '<b class="' + (red ? 's-red' : '') + '">' + title + '</b>' + (r ? icon(r) : '<i></i>') + '</div>';

  function scrRed(st) {
    const list = st.red.filter((m) => fx.absent(m) >= 10);
    return bar('back', '10+ days absent', 'filter', true) +
      '<div class="s-big"><b>' + list.length + '</b><small>members</small></div>' +
      list.slice(0, 6).map((m, i) => '<div class="s-row" style="--i:' + i + '"><i class="av">' + U.initials(m.name) + '</i><div class="who"><b>' + esc(U.short(m.name)) + '</b><small>Last visit ' + U.date(fx.last(m)) + '</small></div><em>' + fx.absent(m) + ' days</em><span class="s-call">' + icon('phone') + '</span></div>').join('');
  }
  function scrQR(me) {
    const streak = fx.streak(me) + (fx.inToday(me) ? 0 : 1);
    const days = new Set(me.visits.map(S.sod)), today = S.sod(Date.now());
    let week = '';
    for (let k = 6; k >= 0; k--) week += '<i class="' + (k === 0 || days.has(S.addDays(today, -k)) ? 'on' : '') + '"></i>';
    return bar('menu', 'Check-in', 'bell') +
      '<p class="s-c"><b>Show at the desk</b><small>Hold steady</small></p>' +
      '<div class="s-qr">' + U.qrSvg('COMEBACK:MEMBER:' + me.id, 'Member pass') + '<i class="scanline"></i></div>' +
      '<p class="s-ok">' + icon('check') + ' Checked in · 6:45 pm</p>' +
      '<div class="s-streak"><span class="flame">' + icon('flame') + '</span><div><b>' + streak + '-day streak</b><small>Great consistency</small></div></div>' +
      '<div class="s-week"><small>This week</small><div class="s-dots">' + week + '</div></div>';
  }
  function scrRenew(me) {
    const p12 = S.plan('m12');
    return bar('back', 'Membership', '') +
      '<div class="s-mem"><b>' + icon('crown') + ' ' + esc(S.plan(me.plan).name) + ' plan</b><small>Expires on</small><strong>' + U.date(me.expiry, { day: 'numeric', month: 'short', year: 'numeric' }) + '</strong><em>' + icon('alert') + ' Ends in ' + Math.max(0, fx.left(me)) + ' days</em></div>' +
      '<small class="s-lbl">Renew for</small>' +
      S.PLANS.slice(1).reverse().map((p, i) => '<div class="s-opt ' + (i === 0 ? 'on' : '') + '" style="--i:' + i + '"><i></i><div><b>' + p.months + ' months</b><small>Save ' + money(p.mrp - p.price) + '</small></div><span>' + money(p.price) + '<s>' + money(p.mrp) + '</s></span></div>').join('') +
      '<div class="s-pay">Pay ' + money(p12.price) + '</div>';
  }
  function scrShop() {
    return bar('back', 'Add-ons', 'bag') +
      '<div class="s-tabs"><b>All</b><span>Training</span><span>Nutrition</span><span>Recovery</span></div>' +
      ['pt', 'diet', 'physio'].map((id, i) => { const a = S.addon(id); return '<div class="s-prod" style="--i:' + i + '"><div><b>' + a.name + '</b><small>' + a.blurb + '</small><strong>' + money(a.price) + a.unit + '</strong><span class="s-btn">View plan</span></div><i class="art ' + a.cat + '">' + icon(a.icon) + '</i></div>'; }).join('');
  }

  /* ---------- sections ---------- */
  function hero(st, me) {
    const r0 = st.red[0];
    const redN = st.red.filter((m) => fx.absent(m) >= 10).length;
    const p12 = S.plan('m12');
    return '<section class="hero" id="top"><div class="hero-bg" aria-hidden="true"><i class="orb a"></i><i class="orb b"></i><div class="grid-bg"></div></div>' +
      '<div class="wrap hero-in"><div class="hero-copy">' +
        '<span class="kicker"><b>For gym owners</b> Works in any phone browser</span>' +
        '<h1><span class="line"><span>Members</span></span><span class="line"><span>don’t quit.</span></span><span class="line"><span>They stop</span></span><span class="line"><span>showing up.</span></span></h1>' +
        '<p class="lead">Comeback spots the quiet ones before they’re gone, brings them back with one call or message, and turns renewals and add-ons into extra revenue. Nothing to install.</p>' +
        '<div class="cta-row"><a class="btn primary lg" href="#owner">Open the owner dashboard ' + icon('arrow') + '</a><a class="btn ghost lg" href="#member">Try the member app</a></div>' +
        '<div class="ticks"><span>' + icon('check') + 'Red list of no-shows</span><span>' + icon('check') + 'QR check-in</span><span>' + icon('check') + 'One-tap renewals</span></div>' +
      '</div>' +
      '<div class="hero-vis"><div class="tilt" id="heroTilt"><div class="floaty">' + phone(scrRed(st), 'hero-phone') + '</div></div>' +
        (r0 ? '<div class="fcard f1"><span class="fdot red">' + icon('phone') + '</span><div><b>' + esc(U.short(r0.name)) + ' · ' + fx.absent(r0) + ' days</b><small>Top of today’s call list</small></div></div>' : '') +
        '<div class="fcard f2"><span class="flame">' + icon('flame') + '</span><div><b>' + (fx.streak(me) + (fx.inToday(me) ? 0 : 1)) + '-day streak</b><small>' + esc(U.first(me.name)) + ' just checked in</small></div></div>' +
        '<div class="fcard f3"><span class="fdot lime">' + icon('rupee') + '</span><div><b>' + money(p12.price) + ' renewed</b><small>Annual plan, one tap</small></div></div>' +
      '</div></div>' +
      '<div class="wrap"><div class="hero-stats rv">' +
        '<div><b data-count="' + S.state.members.length + '">' + S.state.members.length + '</b><span>members tracked</span></div>' +
        '<div><b data-count="' + st.total30 + '">' + st.total30 + '</b><span>check-ins in 30 days</span></div>' +
        '<div><b data-count="' + redN + '">' + redN + '</b><span>on the red list today</span></div>' +
        '<div><b data-count="' + st.thisMonth + '" data-fmt="money">' + money(st.thisMonth) + '</b><span>collected this month</span></div>' +
      '</div><p class="fine">Live numbers from the sample gym in this demo.</p></div></section>';
  }

  function marquee() {
    const words = ['Red list', 'QR check-in', 'Auto renewal', 'Add-on store', 'Enquiries & trials', 'Day streaks', 'Plan pause', 'Crowd meter', 'WhatsApp nudges', 'Birthday wishes', 'Bring a friend', 'Weight progress', 'Revenue at a glance'];
    const row = (hide) => '<div class="marquee-set"' + (hide ? ' aria-hidden="true"' : '') + '>' + words.map((w) => '<span>' + w + '</span>').join('') + '</div>';
    return '<div class="marquee"><div class="marquee-track">' + row(false) + row(true) + '</div></div>';
  }

  function leaks() {
    const items = [
      ['pulse', 'Quiet quits', 'Five days a week becomes two, then none. Nobody cancels, so nobody notices until the fee doesn’t come.'],
      ['users', 'A blind front desk', 'Who came today? Who hasn’t been in for a fortnight? A paper register can’t tell you without an hour of flipping pages.'],
      ['calendar', 'Missed renewals', 'Plans end on a date nobody is watching. The reminder call happens after the member has already joined somewhere else.'],
    ];
    return '<section class="band" id="problem"><div class="wrap">' +
      '<div class="sec-h rv"><span class="eyebrow">Where gyms lose money</span><h2>Members don’t leave at the door. They fade out a few weeks in.</h2><p>The fix isn’t more ads for new joiners. It’s noticing the people you already have, early enough to do something.</p></div>' +
      '<div class="leaks">' + items.map((it, i) => '<article class="card glow leak rv" style="--d:' + i + '"><span class="leak-ic">' + icon(it[0]) + '</span><h3>' + it[1] + '</h3><p>' + it[2] + '</p></article>').join('') + '</div>' +
      '</div></section>';
  }

  function story(st, me) {
    const steps = [
      { icon: 'alert', tag: 'Red list', title: 'See who’s slipping before they’re gone', body: 'Anyone who hasn’t checked in for 7, 10 or 14 days lands on a list, longest gap first. Call or WhatsApp them from the list, then mark them contacted.', pts: ['Sorted by days absent', 'Call or message in one tap', 'Clears itself when they’re back'], scr: scrRed(st) },
      { icon: 'qr', tag: 'QR check-in', title: 'Check-in that takes one second', body: 'Members show the QR pass on their phone at the desk, or the desk searches their name. Every visit is logged with a time, so attendance data builds itself.', pts: ['No register, no fingerprint machine', 'Day streaks keep regulars regular', 'Live count of who’s inside'], scr: scrQR(me) },
      { icon: 'calendar', tag: 'Auto renewal', title: 'Renewals that land before the plan runs out', body: 'A week before expiry the member sees a renewal card with longer plans and what they save. The front desk sees every plan ending this week.', pts: ['Ending-this-week list for the desk', 'Longer plans shown with savings', 'One-tap checkout'], scr: scrRenew(me) },
      { icon: 'bag', tag: 'Add-on store', title: 'Earn more from members you already have', body: 'Personal training, diet plans, protein and recovery sessions, sold inside the app at the moment members are most motivated.', pts: ['Training, nutrition and recovery', 'See what sells and who buys', 'Revenue without new sign-ups'], scr: scrShop() },
    ];
    return '<section class="band story-band" id="features"><div class="wrap">' +
      '<div class="sec-h rv"><span class="eyebrow">Four screens that pay for themselves</span><h2>Spot them. Check them in. Renew them. Sell to them.</h2></div>' +
      '<div class="story"><div class="steps">' + steps.map((s, i) =>
        '<article class="step' + (i === 0 ? ' on' : '') + '" data-i="' + i + '"><span class="chip-l">' + icon(s.icon) + s.tag + '</span><h3>' + s.title + '</h3><p>' + s.body + '</p><ul>' + s.pts.map((p) => '<li>' + icon('check') + p + '</li>').join('') + '</ul><div class="mini">' + phone(s.scr, 'sm') + '</div></article>').join('') +
      '</div><div class="stick-col"><div class="stick"><div class="phone big"><div class="screen layers">' + steps.map((s, i) => '<div class="layer' + (i === 0 ? ' on' : '') + '">' + s.scr + '</div>').join('') + '</div></div>' +
      '<div class="stick-dots" aria-hidden="true">' + steps.map((s, i) => '<i class="' + (i === 0 ? 'on' : '') + '"></i>').join('') + '</div></div></div></div>' +
      '</div></section>';
  }

  function extras(st) {
    const top = S.state.members.filter((m) => fx.left(m) >= 0).map((m) => ({ m, s: fx.streak(m) })).sort((a, b) => b.s - a.s).slice(0, 3);
    const maxRev = Math.max(1, ...st.months.map((m) => m.plan + m.addon));
    const r0 = st.red[0];
    return '<section class="band" id="extras"><div class="wrap">' +
      '<div class="sec-h rv"><span class="eyebrow">Beyond the four screens</span><h2>The extras members actually notice</h2><p>Small touches that make a gym feel run by people who pay attention.</p></div>' +
      '<div class="bento">' +
        '<article class="card glow b-wide rv"><span class="leak-ic">' + icon('gauge') + '</span><h3>Live crowd meter</h3><p>Members check how busy the floor is before they leave home. Fewer peak-hour queues for the squat rack.</p>' + U.hourBars(st.hourAvg) + '</article>' +
        '<article class="card glow b-wide rv" style="--d:1"><span class="leak-ic">' + icon('chat') + '</span><h3>WhatsApp nudges, already written</h3><p>One tap opens WhatsApp with a personal message for the member you’re calling about.</p>' +
          '<div class="chat"><div class="typing"><i></i><i></i><i></i></div><div class="bubble">Hi ' + esc(r0 ? U.first(r0.name) : 'Rohit') + ', it’s ' + esc(S.GYM.name) + '. We haven’t seen you in ' + (r0 ? fx.absent(r0) : 12) + ' days — all okay? Your plan is still active. See you this evening?<time>7:02 pm</time></div></div></article>' +
        '<article class="card glow rv"><span class="leak-ic">' + icon('trophy') + '</span><h3>Streak board</h3><p>A little competition keeps regulars regular.</p><ol class="mini-lb">' + top.map((x, i) => '<li><span class="rk r' + (i + 1) + '">' + (i + 1) + '</span><b>' + esc(U.short(x.m.name)) + '</b><em>' + icon('flame') + x.s + '</em></li>').join('') + '</ol></article>' +
        '<article class="card glow rv" style="--d:1"><span class="leak-ic">' + icon('chart') + '</span><h3>Revenue at a glance</h3><p>Plans and add-ons, month by month.</p><div class="mini-rev">' + st.months.map((m, i) => '<span style="--h:' + ((m.plan + m.addon) / maxRev * 100).toFixed(1) + '%;--i:' + i + '" class="' + (i === 5 ? 'now' : '') + '"></span>').join('') + '</div></article>' +
        '<article class="card glow rv" style="--d:2"><span class="leak-ic">' + icon('scan') + '</span><h3>Front-desk mode</h3><p>Search a name, tap check in. Or print the gate QR for the entrance.</p><div class="mini-qr">' + U.qrSvg('COMEBACK:CHECKIN:' + S.GYM.code, 'Gate QR') + '</div></article>' +
      '</div></div></section>';
  }

  function more(st) {
    const me = S.me(), f = st.funnel, top = Math.max(1, f.all), w = (me.weights || []).map((x) => x.kg);
    const pz = st.paused[0], bd = st.bdays[0], invited = S.state.leads.filter((l) => l.by === me.id).length;
    const since = S.addDays(S.sod(Date.now()), -29);
    const line = (lead, title, sub, tail) => '<div class="mini-line">' + lead + '<span class="ml-t"><b>' + title + '</b><small>' + sub + '</small></span>' + (tail || '') + '</div>';
    const cards = [
      { go: 'owner:leads', icon: 'userPlus', title: 'Enquiries and free trials', body: 'Walk-ins, calls and Instagram messages land in one list with a reply already written. Book the trial, then mark them joined.',
        vis: '<div class="mini-fn">' + [[f.all, 'Enquiries, 30 days'], [f.trial, 'Came for a trial'], [f.joined, 'Joined']].map(([n, l]) => '<div><span>' + l + '</span><b>' + n + '</b><i style="--w:' + (n / top * 100).toFixed(1) + '%"></i></div>').join('') + '</div>' },
      { go: 'owner:red', icon: 'pause', title: 'Pause, don’t quit', body: 'Travelling or unwell? Members pause for up to ' + S.PAUSE_DAYS + ' days a year instead of cancelling. The end date moves, and they stay off the red list while away.',
        vis: pz ? line('<span class="tag paused">' + icon('pause') + 'Paused</span>', esc(U.short(pz.name)), 'Back ' + U.date(pz.frozen.until) + ' · plan now ends ' + U.date(pz.expiry)) : '' },
      { go: 'owner:overview', icon: 'cake', title: 'Birthday wishes', body: 'See whose birthday falls this week and send a wish with a bring-a-friend treat in one tap.',
        vis: bd ? line('<span class="pz-ic sm">' + icon('cake') + '</span>', esc(U.short(bd.m.name)), 'Turns ' + fx.turning(bd.m) + ' · ' + (S.diffDays(Date.now(), bd.t) === 0 ? 'today' : U.date(bd.t, { weekday: 'long' })), '<span class="ml-btn">' + icon('gift') + '<span class="ml-l">Wish</span></span>') : '' },
      { go: 'member:home', icon: 'scale', title: 'Weight progress', body: 'Members log a weigh-in and watch the line move toward their goal. Progress they can see is a reason to keep coming.',
        vis: w.length > 1 ? '<div class="mini-spark">' + U.spark(w, 'Sample member’s weight trend') + '<small>' + esc(U.first(me.name)) + ': ' + w[0] + ' → ' + w[w.length - 1] + ' kg</small></div>' : '' },
      { go: 'member:home', icon: 'gift', title: 'Bring a friend', body: 'Every member gets a personal code and a WhatsApp invite. Friends they send show up in your enquiries with their name attached.',
        vis: line('<span class="ml-code">' + fx.refCode(me) + '</span>', esc(U.first(me.name)), invited ? invited + ' invited' : 'Share to invite', '<span class="ml-btn wa">' + icon('chat') + '<span class="ml-l">Share</span></span>') },
      { go: 'owner:members', icon: 'user', title: 'Member profiles', body: 'Tap any member for their plan, visits, streak, weight and add-ons, then renew, pause or message them from the same screen.',
        vis: '<div class="mini-facts"><div><small>Streak</small><b>' + fx.streak(me) + '</b></div><div><small>Visits, 30 days</small><b>' + me.visits.filter((t) => t >= since).length + '</b></div><div><small>Weight</small><b>' + (w.length ? w[w.length - 1] : '—') + '</b></div></div>' },
    ];
    return '<section class="band" id="more"><div class="wrap">' +
      '<div class="sec-h rv"><span class="eyebrow">Also in the box</span><h2>The jobs that usually fall through the cracks</h2><p>New enquiries, members going away, birthdays, referrals. Small moments where a gym feels personal or forgettable.</p></div>' +
      '<div class="more">' + cards.map((c, i) => '<article class="card glow more-c rv" style="--d:' + (i % 3) + '"><span class="leak-ic">' + icon(c.icon) + '</span><h3>' + c.title + '</h3><p>' + c.body + '</p><div class="mv">' + c.vis + '</div><a class="more-go" href="#' + c.go.split(':')[0] + '" data-go="' + c.go + '">See it in the demo ' + icon('arrow') + '</a></article>').join('') + '</div>' +
      '</div></section>';
  }

  function calc() {
    const field = (id, label, min, max, step, val) => '<div class="field"><label for="c_' + id + '"><span>' + label + '</span><output id="o_' + id + '" for="c_' + id + '"></output></label><input type="range" id="c_' + id + '" name="' + id + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + val + '"></div>';
    return '<section class="band" id="calculator"><div class="wrap">' +
      '<div class="sec-h rv"><span class="eyebrow">Retention maths</span><h2>What is a saved member worth to you?</h2><p>Slide these to your gym’s numbers.</p></div>' +
      '<div class="calc rv"><form class="card calc-in" id="calcForm">' +
        field('members', 'Active members', 50, 1000, 10, 200) +
        field('fee', 'Average monthly fee', 500, 5000, 100, 1200) +
        field('churn', 'Members who quietly quit each month', 1, 15, 1, 6) +
        field('win', 'Share of them you win back', 5, 60, 5, 30) +
        field('months', 'Extra months a saved member stays', 1, 12, 1, 6) +
      '</form><div class="card calc-out"><span>Revenue you keep each year</span><b class="calc-big" id="cOut">₹0</b><p id="cWhy"></p><small>An estimate from your own inputs, not a promise.</small></div></div>' +
      '</div></section>';
  }

  function pricing() {
    const tiers = [
      { name: 'Starter', price: '₹999', for: 'One gym, up to 150 members', pts: ['Red list with call and WhatsApp', 'QR check-in and day streaks', 'Renewals ending this week', 'Plan pause and birthday wishes', 'Member app in the browser'] },
      { name: 'Growth', price: '₹1,999', for: 'Up to 500 members', pts: ['Everything in Starter', 'Enquiries and free-trial tracking', 'Add-on store for PT, diet and protein', 'Weight progress and bring-a-friend codes', 'Revenue dashboard'], hot: true },
      { name: 'Multi-branch', price: '₹3,999', for: 'Two or more locations', pts: ['Everything in Growth', 'Reports by branch', 'Staff logins for every desk', 'Priority set-up help'] },
    ];
    return '<section class="band" id="pricing"><div class="wrap">' +
      '<div class="sec-h rv"><span class="eyebrow">Pricing</span><h2>Costs less than one member who doesn’t renew</h2></div>' +
      '<div class="prices">' + tiers.map((t, i) => '<article class="card price rv' + (t.hot ? ' hot' : '') + '" style="--d:' + i + '">' + (t.hot ? '<span class="badge-hot">Most picked</span>' : '') +
        '<h3>' + t.name + '</h3><p class="muted">' + t.for + '</p><div class="amt">' + t.price + '<small>/month</small></div><ul>' + t.pts.map((p) => '<li>' + icon('check') + p + '</li>').join('') + '</ul>' +
        '<a class="btn ' + (t.hot ? 'primary' : 'ghost') + '" href="#owner">Try it in the demo</a></article>').join('') + '</div>' +
      '<p class="fine">Sample prices. Set your own in js/home.js.</p></div></section>';
  }

  function faq() {
    const qs = [
      ['Do members have to download an app?', 'No. The member app runs in any phone browser and can be added to the home screen so it opens like an app. Nothing to install from a store.'],
      ['How does check-in work?', 'Each member has a QR pass in their app. The front desk scans it, or searches the member’s name on the check-in desk screen and taps once. Every visit is saved with the time.'],
      ['Will it send WhatsApp messages for me?', 'From the red list and renewals screens, one tap opens WhatsApp with a personal message already written. Fully automatic sending needs the WhatsApp Business API, which charges per message.'],
      ['What if a member goes on holiday?', 'Pause their plan from the red list, or they can do it themselves in the member app. The end date moves by the same number of days and they stay off the red list while they’re away. Checking in ends the pause early.'],
      ['How do members pay?', 'Renewals and add-ons are built for UPI and cards through a payment gateway such as Razorpay. In this demo, payments are simulated and no money moves.'],
      ['Where is the data kept?', 'In this demo, everything stays in your own browser and the sample gym refreshes each day. A live set-up keeps it in an online database with separate logins for the owner and front-desk staff.'],
    ];
    return '<section class="band" id="faq"><div class="wrap faq-wrap">' +
      '<div class="sec-h rv"><span class="eyebrow">Questions</span><h2>Asked by gym owners</h2></div>' +
      '<div class="faq">' + qs.map((q, i) => '<details class="rv" style="--d:' + i + '"' + (i === 0 ? ' open' : '') + '><summary>' + q[0] + icon('plus') + '</summary><p>' + q[1] + '</p></details>').join('') + '</div>' +
      '</div></section>';
  }

  function cta() {
    return '<section class="band"><div class="wrap"><div class="cta-band rv">' +
      '<h2>Bring back the members you’re already losing</h2>' +
      '<div class="cta-foot"><p>Open the dashboard and work through today’s red list. It takes five minutes.</p>' +
      '<div class="cta-row"><a class="btn dark lg" href="#owner">Open the owner dashboard ' + icon('arrow') + '</a><a class="btn outline-dark lg" href="#member">Member app</a></div></div>' +
      '</div></div></section>';
  }

  function footer() {
    return '<footer class="foot"><div class="wrap foot-in">' +
      '<div><a class="logo" href="#home"><svg class="logo-mark" viewBox="0 0 34 34" aria-hidden="true"><rect width="34" height="34" rx="10" fill="#ff4136"/><path d="M6 18h6l3-7 4 13 3-6h6" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Comeback</span></a><p class="muted">Retention software for independent gyms. This is a working demo: every member, visit and payment is sample data kept in your browser.</p></div>' +
      '<nav aria-label="Footer"><b>Product</b><a href="#features">Features</a><a href="#extras">Extras</a><a href="#more">More tools</a><a href="#calculator">Calculator</a><a href="#pricing">Pricing</a></nav>' +
      '<nav aria-label="Demo"><b>Demo</b><a href="#owner">Owner dashboard</a><a href="#member">Member app</a><a href="#faq">FAQ</a></nav>' +
      '</div></footer>';
  }

  /* ---------- behaviour ---------- */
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
      why.textContent = 'Of ' + v.members.toLocaleString('en-IN') + ' members, about ' + quit + ' quietly quit over a year. Win back ' + v.win + '% of them (' + saved + (saved === 1 ? ' person' : ' people') + ') and each pays ' + money(v.fee) + ' a month for ' + v.months + ' more month' + (v.months === 1 ? '' : 's') + '.';
      animate();
    };
    form.addEventListener('input', update);
    form.addEventListener('submit', (e) => e.preventDefault());
    update();
  }

  function render(root) {
    const st = S.stats(), me = S.me();
    root.innerHTML = '<div class="view home" id="home">' + hero(st, me) + marquee() + leaks() + story(st, me) + extras(st) + more(st) + calc() + pricing() + faq() + cta() + footer() + '</div>';
    U.reveal(root);
    // "See it in the demo" links open the right tab of the dashboard or member app.
    $('#home', root).addEventListener('click', (e) => {
      const a = e.target.closest('[data-go]');
      if (!a) return;
      const [view, tab] = a.dataset.go.split(':');
      U.setPref(view === 'owner' ? 'otab' : 'mtab', tab);
    });
    const t = $('#heroTilt', root);
    if (t) U.tilt(t, 12);
    mountStory(root);
    mountCalc(root);
    return () => { if (storyObs) storyObs.disconnect(); storyObs = null; cancelAnimationFrame(calcRaf); };
  }

  CB.home = { render };
})();
