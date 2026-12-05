/* Gymora — the owner's app: first-time setup, today's work, members, enquiries, money and settings.
   On a phone the menu sits at the bottom; on a laptop it's on the left. */
(function () {
  'use strict';
  const CB = window.CB, S = CB.store, U = CB.ui, fx = S.fx;
  const { $, $$, esc, icon, money, date, dateY, time, plural, initials, first } = U;

  const SECTIONS = [
    { id: 'today', label: 'Today', icon: 'home' },
    { id: 'members', label: 'Members', icon: 'users' },
    { id: 'leads', label: 'Enquiries', icon: 'inbox' },
    { id: 'money', label: 'Money', icon: 'wallet' },
    { id: 'settings', label: 'Settings', icon: 'gear' },
  ];
  const STATUS = { active: 'Active', ending: 'Ending soon', expired: 'Expired', away: 'Not coming', paused: 'Paused' };
  const FILTERS = [['all', 'All'], ['active', 'Active'], ['due', 'Renewal due'], ['expired', 'Expired'], ['away', 'Not coming'], ['paused', 'Paused']];
  const STAGES = [['new', 'New'], ['trial', 'Trial booked'], ['joined', 'Joined'], ['lost', 'Not interested']];
  const METHOD_OPTS = [['cash', 'Cash'], ['upi', 'UPI'], ['card', 'Card'], ['bank', 'Bank']];
  const MSG_INFO = [
    ['missed', 'Not coming', 'For members who haven’t come in a while'],
    ['renew', 'Plan ending', 'Reminder when a plan is about to end or has ended'],
    ['welcome', 'Welcome', 'When you add a new member, with their app link'],
    ['pass', 'App link', 'Sends a member their app link'],
    ['receipt', 'Payment receipt', 'After a payment, with their updated app link'],
    ['bday', 'Birthday', 'Birthday wish'],
    ['enquiry', 'Enquiry reply', 'First reply to someone who asked about joining'],
    ['trial', 'Trial booked', 'Confirms a free trial time'],
    ['refer', 'Referral thank-you', 'When a friend a member referred joins, with their free days'],
  ];
  const VARS = { name: 'First name', gym: 'Gym name', days: 'Days since last visit', date: 'Plan end date', plan: 'Plan name', amount: 'Amount paid', item: 'What they paid for', link: 'Their app link', price: 'Lowest plan price', time: 'Trial date and time', friend: 'Friend who joined', free: 'Free days given' };
  const MSG_VARS = { missed: ['name', 'gym', 'days', 'date'], renew: ['name', 'gym', 'plan', 'date', 'link'], welcome: ['name', 'gym', 'plan', 'date', 'link'], pass: ['name', 'gym', 'link'], receipt: ['name', 'gym', 'amount', 'item', 'date', 'link'], bday: ['name', 'gym'], enquiry: ['name', 'gym', 'price'], trial: ['name', 'gym', 'time'], refer: ['name', 'gym', 'friend', 'free', 'date', 'link'] };
  const OK = '<div class="ok-big"><svg viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="25"/><path d="M15 27l7 7 15-16"/></svg></div>';

  let host = null, sec = 'today', unlocked = false, pendingIn = null, wiz = null;
  const vs = { memQ: '', memF: 'all', memN: 50, leadF: 'new', mon: null };

  /* ---------- small builders ---------- */
  const ex = () => !!S.state.example;
  const av = (name) => '<i class="av">' + esc(initials(name)) + '</i>';
  const tag = (st) => '<span class="tag ' + st + '">' + STATUS[st] + '</span>';
  const btn = (act, label, ic, cls, data) => '<button class="btn sm ' + (cls || 'ghost') + '" type="button" data-act="' + act + '"' + (data || '') + '>' + (ic ? icon(ic) : '') + '<span>' + label + '</span></button>';
  const seg = (name, opts, val) => '<div class="seg" role="radiogroup">' + opts.map(([v, l]) => '<label><input type="radio" name="' + name + '" value="' + esc(v) + '"' + (v === val ? ' checked' : '') + '><span>' + esc(l) + '</span></label>').join('') + '</div>';
  const head = (title, sub, acts) => '<div class="o-head"><div><h1>' + esc(title) + '</h1>' + (sub ? '<p>' + sub + '</p>' : '') + '</div>' + (acts ? '<div class="o-head-acts">' + acts + '</div>' : '') + '</div>';
  const empty = (ic, text, action) => '<div class="empty">' + icon(ic) + '<p>' + text + '</p>' + (action || '') + '</div>';
  const waNumFor = (phone) => (ex() ? '' : S.waNum(phone));
  function callBtn(phone, data) {
    const num = S.waNum(phone);
    if (ex() || !num) return btn(ex() ? 'exCall' : 'noPhone', 'Call', 'phone', 'ghost', data);
    return '<a class="btn sm ghost" href="tel:+' + num + '" data-act="call"' + (data || '') + '>' + icon('phone') + '<span>Call</span></a>';
  }
  function row(m, sub, acts, i, right) {
    return '<div class="lrow" style="--i:' + (i || 0) + '" data-mid="' + m.id + '"><button class="lrow-main" type="button" data-act="open">' + av(m.name) +
      '<span class="who"><b>' + esc(m.name) + '</b><small>' + sub + '</small></span>' + (right ? '<span class="lrow-r">' + right + '</span>' : '') + '</button>' +
      (acts ? '<div class="acts">' + acts + '</div>' : '') + '</div>';
  }
  function lastText(m) {
    const l = fx.last(m);
    return l == null ? 'No visits yet' : 'Last came ' + (S.sod(l) === S.sod(Date.now()) ? 'today' : U.rel(l));
  }
  function endText(m) {
    if (fx.paused(m)) return 'Paused till ' + date(m.frozen.until);
    const l = fx.left(m);
    return l < 0 ? 'Ended ' + U.rel(m.expiry) : l === 0 ? 'Ends today' : l <= 30 ? 'Ends ' + U.rel(m.expiry) : 'Valid till ' + date(m.expiry);
  }
  function vars(m, more) {
    return Object.assign({ name: first(m.name), gym: S.state.gym.name, days: fx.absent(m), date: dateY(m.expiry), plan: m.planName, link: S.passLink(m.id), price: money(S.lowestPrice()) }, more || {});
  }
  function sendMsg(m, key, onSend, more) {
    U.msgModal({ title: 'Message ' + first(m.name), who: m.name, phone: m.phone, num: waNumFor(m.phone), text: S.fill(key, vars(m, more)), onSend });
  }
  const leadVars = (l) => ({ name: first(l.name), gym: S.state.gym.name, price: money(S.lowestPrice()), time: l.trialAt ? date(l.trialAt, { weekday: 'short', day: 'numeric', month: 'short' }) + ', ' + time(l.trialAt) : '' });
  function sendLeadMsg(l, key, onSend) {
    U.msgModal({ title: 'Message ' + first(l.name), who: l.name, phone: l.phone, num: waNumFor(l.phone), text: S.fill(key, leadVars(l)), onSend });
  }

  /* ---------- locking ---------- */
  function isUnlocked() {
    if (!S.state.pin || unlocked) return true;
    try { return sessionStorage.getItem('gymora-open') === '1'; } catch (e) { return false; }
  }
  function setUnlocked(on) {
    unlocked = on;
    try { if (on) sessionStorage.setItem('gymora-open', '1'); else sessionStorage.removeItem('gymora-open'); } catch (e) { /* ignore */ }
  }

  /* ---------- drawing ---------- */
  function draw() {
    if (!host) return;
    if (!S.state.setup) { host.innerHTML = wizardView(); focusFirst(); return; }
    if (!isUnlocked()) { host.innerHTML = lockView(); setTimeout(() => { const i = $('#pinIn', host); if (i) i.focus(); }, 60); return; }
    host.innerHTML = shell();
    paint(true);
    if (pendingIn) setTimeout(runPending, 30);
  }
  function focusFirst() {
    if (!window.matchMedia || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    setTimeout(() => { const f = $('.wiz input:not([type=checkbox])', host); if (f) f.focus(); }, 60);
  }

  function shell() {
    const g = S.state.gym;
    const tabs = (cls) => SECTIONS.map((s) => '<button class="' + cls + '" type="button" data-sec="' + s.id + '">' + icon(s.icon) + '<span>' + s.label + '</span><em class="badge" hidden></em></button>').join('');
    return '<div class="oapp">' +
      '<aside class="o-side"><a class="o-brand" href="#home">' + CB.brand.mark + '<span>' + CB.brand.name + '</span></a>' +
        '<div class="o-gym"><b>' + esc(g.name) + '</b><small>' + esc(g.area || 'Your gym') + '</small></div>' +
        '<nav class="o-tabs" aria-label="Sections">' + tabs('o-tab') + '</nav>' +
        '<div class="o-side-foot">' + (S.state.pin ? '<button class="o-tab sm" type="button" data-act="lock">' + icon('lock') + '<span>Lock now</span></button>' : '') +
        '<a class="o-tab sm" href="#home">' + icon('out') + '<span>Gymora website</span></a></div></aside>' +
      '<div class="o-wrap"><header class="o-top"><a class="o-brand" href="#home" aria-label="Gymora website">' + CB.brand.mark + '</a><b>' + esc(g.name) + '</b>' +
        (S.state.pin ? '<button class="icon-btn" type="button" data-act="lock" aria-label="Lock the app">' + icon('lock') + '</button>' : '') + '</header>' +
        (ex() ? '<div class="ex-bar">' + icon('alert') + '<span><b>Example gym.</b> Try anything. None of these people are real.</span><button class="btn sm primary" type="button" data-act="leaveExample">Set up my own gym</button></div>' : '') +
        '<main class="o-main" id="oMain"></main></div>' +
      '<nav class="o-bottom" aria-label="Sections">' + tabs('o-btab') + '</nav></div>';
  }

  const VIEWS = { today: todayView, members: membersView, leads: leadsView, money: moneyView, settings: settingsView };
  function paint(anim) {
    const main = $('#oMain', host);
    if (!main) return;
    main.classList.toggle('quiet', !anim);
    main.innerHTML = '<div class="o-sec' + (anim ? ' swap' : '') + '">' + VIEWS[sec]() + '</div>';
    tabs();
  }
  function tabs() {
    const st = S.stats();
    const todo = st.toCall.length + st.toRemind.length + st.toReply.length + st.trialsToday.length + st.toWish.length;
    const n = { today: todo, leads: st.toReply.length };
    $$('[data-sec]', host).forEach((b) => {
      const on = b.dataset.sec === sec, e = $('.badge', b);
      b.classList.toggle('on', on);
      if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
      if (e) { e.hidden = !n[b.dataset.sec]; e.textContent = n[b.dataset.sec] > 99 ? '99+' : n[b.dataset.sec] || ''; }
    });
  }
  // Redraw after an action without losing the search box or the scroll position.
  function refresh() {
    if (!host) return;
    if (!$('#oMain', host)) { draw(); return; }
    if (sec === 'today' && $('#todayRest', host)) {
      const rest = $('#todayRest', host);
      rest.innerHTML = todayRest(S.stats());
      rest.classList.add('quiet');
      ciRender();
    } else if (sec === 'members' && $('#memList', host)) {
      $('#memList', host).innerHTML = memRows();
      $('#memChips', host).innerHTML = memChips();
      $('#memList', host).classList.add('quiet');
    } else paint(false);
    tabs();
  }
  function go(to) {
    const [s, arg] = String(to).split(':');
    if (!VIEWS[s]) return;
    if (s === 'members') { vs.memF = arg || 'all'; vs.memQ = ''; vs.memN = 50; }
    if (s === 'leads' && arg) vs.leadF = arg;
    sec = s;
    U.setPref('osec', s);
    paint(true);
    if (s === 'settings' && arg) requestAnimationFrame(() => { const el = document.getElementById(arg); if (el) el.scrollIntoView({ block: 'start' }); });
    else window.scrollTo({ top: 0, behavior: 'instant' });
  }

  /* ---------- first-time setup ---------- */
  function wizardView() {
    if (!wiz) wiz = { step: 0, gym: { name: '', area: '', phone: '', open: '06:00', close: '22:00', upi: '' }, plans: S.state.plans.map((p) => ({ name: p.name, months: p.months, price: p.price })), pin: '' };
    const w = wiz, g = w.gym;
    const dots = '<ol class="wiz-steps" aria-label="Step ' + w.step + ' of 3">' + [1, 2, 3].map((i) => '<li class="' + (i < w.step ? 'done' : i === w.step ? 'on' : '') + '"></li>').join('') + '</ol>';
    const nav = (next) => '<p class="err" id="wizErr" role="alert"></p><div class="wiz-acts"><button class="btn ghost" type="button" data-act="wizBack">' + icon('back') + ' Back</button><button class="btn primary" type="submit">' + next + '</button></div>';
    let body;
    if (w.step === 0) {
      body = '<div class="wiz-hero">' + CB.brand.mark + '<span>' + CB.brand.name + '</span></div>' +
        '<h1>Set up your gym</h1><p class="lead-s">Add your gym’s name, plans and prices. It takes about two minutes, and you can change everything later in Settings.</p>' +
        '<ul class="wiz-list"><li>' + icon('check') + 'Check members in and see who has stopped coming</li><li>' + icon('check') + 'Know whose plan is ending, and renew in a tap</li><li>' + icon('check') + 'Members get their own app link on WhatsApp</li></ul>' +
        '<button class="btn primary lg wide" type="button" data-act="wizNext">Start setup ' + icon('arrow') + '</button>' +
        '<div class="wiz-alt"><button class="link" type="button" data-act="wizExample">Just looking? Open an example gym</button><button class="link" type="button" data-act="wizRestore">Moving from another phone or laptop? Restore a backup</button></div>' +
        '<p class="fine">Your gym’s data is saved on this device and isn’t sent anywhere.</p>';
      return '<div class="wiz"><div class="wiz-card">' + body + '</div></div>';
    }
    if (w.step === 1) {
      body = '<h2>Your gym</h2><p class="lead-s">Members see this in their app and in your messages.</p>' +
        '<label class="fld"><span>Gym name</span><input name="name" maxlength="60" value="' + esc(g.name) + '" placeholder="e.g. Iron Temple Gym" autocomplete="organization"></label>' +
        '<label class="fld"><span>Area or address</span><input name="area" maxlength="80" value="' + esc(g.area) + '" placeholder="e.g. Andheri West, Mumbai"></label>' +
        '<label class="fld"><span>Gym phone or WhatsApp number</span><input name="phone" type="tel" inputmode="tel" maxlength="16" value="' + esc(g.phone) + '" placeholder="10-digit mobile number"></label>' +
        '<div class="two"><label class="fld"><span>Opens at</span><input name="open" type="time" value="' + esc(g.open) + '"></label><label class="fld"><span>Closes at</span><input name="close" type="time" value="' + esc(g.close) + '"></label></div>';
      return '<div class="wiz"><form class="wiz-card form" id="wizForm" novalidate>' + dots + body + nav('Next ' + icon('arrow')) + '</form></div>';
    }
    if (w.step === 2) {
      body = '<h2>Plans and prices</h2><p class="lead-s">Change these to match your gym. Add or remove plans as you need.</p>' +
        '<div class="plan-ed" id="planEd">' + w.plans.map((p, i) => planEdRow(p, i)).join('') + '</div>' +
        '<button class="btn ghost sm" type="button" data-act="wizAddPlan">' + icon('plus') + ' Add a plan</button>';
      return '<div class="wiz"><form class="wiz-card form" id="wizForm" novalidate>' + dots + body + nav('Next ' + icon('arrow')) + '</form></div>';
    }
    body = '<h2>Payments and privacy</h2><p class="lead-s">Both are optional. You can add them later in Settings.</p>' +
      '<label class="fld"><span>Your UPI ID</span><input name="upi" maxlength="60" value="' + esc(g.upi) + '" placeholder="e.g. irontemple@okaxis" autocapitalize="off" autocomplete="off" spellcheck="false"></label>' +
      '<p class="fine">Members can then pay you straight from their app with GPay, PhonePe or Paytm. The money goes directly to you.</p>' +
      '<label class="fld"><span>4-digit PIN to open the app</span><input name="pin" type="password" inputmode="numeric" maxlength="4" value="' + esc(w.pin) + '" placeholder="Leave empty for no PIN" autocomplete="new-password"></label>' +
      '<p class="fine">Useful if staff or members can see this phone or laptop.</p>';
    return '<div class="wiz"><form class="wiz-card form" id="wizForm" novalidate>' + dots + body + nav(icon('check') + ' Finish setup') + '</form></div>';
  }
  function planEdRow(p, i) {
    return '<div class="pe-row" data-i="' + i + '"><label class="fld"><span>Plan name</span><input name="pn" maxlength="40" value="' + esc(p.name) + '"></label>' +
      '<label class="fld"><span>Months</span><select name="pm">' + monthOpts(p.months) + '</select></label>' +
      '<label class="fld"><span>Price (₹)</span><input name="pp" inputmode="numeric" maxlength="7" value="' + esc(p.price) + '"></label>' +
      '<button class="icon-btn" type="button" data-act="wizDelPlan" aria-label="Remove ' + esc(p.name || 'plan') + '">' + icon('trash') + '</button></div>';
  }
  const MONTHS = [1, 2, 3, 4, 6, 9, 12, 18, 24];
  const monthOpts = (v) => MONTHS.concat(MONTHS.includes(+v) ? [] : [+v]).sort((a, b) => a - b).map((n) => '<option value="' + n + '"' + (n === +v ? ' selected' : '') + '>' + n + '</option>').join('');
  function readPlans(form) {
    return $$('.pe-row', form).map((r) => ({ name: $('[name=pn]', r).value.trim(), months: +$('[name=pm]', r).value, price: S.int($('[name=pp]', r).value) }));
  }
  const UPI_RE = /^[\w.\-]{2,}@[A-Za-z][\w]{1,}$/;
  function wizSubmit(form) {
    const err = (t) => { $('#wizErr', form).textContent = t; };
    const val = (n) => (form.elements[n] ? form.elements[n].value.trim() : '');
    if (wiz.step === 1) {
      if (!val('name')) { err('Please type your gym’s name.'); form.elements.name.focus(); return; }
      if (val('phone') && !S.validPhone(val('phone'))) { err('That phone number looks too short. Use a 10-digit number.'); return; }
      Object.assign(wiz.gym, { name: val('name'), area: val('area'), phone: val('phone'), open: val('open') || '06:00', close: val('close') || '22:00' });
    } else if (wiz.step === 2) {
      const pl = readPlans(form);
      wiz.plans = pl;
      if (!pl.length) { err('Add at least one plan.'); return; }
      if (pl.some((p) => !p.name)) { err('Every plan needs a name.'); return; }
      if (pl.some((p) => !(p.price > 0))) { err('Every plan needs a price.'); return; }
    } else if (wiz.step === 3) {
      const upi = val('upi'), pin = val('pin');
      if (upi && !UPI_RE.test(upi)) { err('That doesn’t look like a UPI ID. It should look like name@bank.'); return; }
      if (pin && !/^\d{4}$/.test(pin)) { err('The PIN must be exactly 4 digits.'); return; }
      wiz.gym.upi = upi; wiz.pin = pin;
      S.setup({ gym: wiz.gym, plans: wiz.plans, pin });
      wiz = null;
      setUnlocked(true);
      sec = 'today'; U.setPref('osec', 'today');
      draw();
      window.scrollTo({ top: 0, behavior: 'instant' });
      U.toast(S.state.gym.name + ' is ready');
      return;
    }
    wiz.step++;
    draw();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  /* ---------- lock screen ---------- */
  function lockView() {
    const g = S.state.gym;
    return '<div class="wiz"><div class="wiz-card lock-card"><div class="wiz-hero">' + CB.brand.mark + '<span>' + CB.brand.name + '</span></div>' +
      '<h1>' + esc(g.name) + '</h1><p class="lead-s">Enter your 4-digit PIN</p>' +
      '<input id="pinIn" class="pin-in" type="password" inputmode="numeric" maxlength="4" autocomplete="off" aria-label="PIN">' +
      '<p class="err" id="pinErr" role="alert"></p><button class="link" type="button" data-act="forgotPin">Forgot the PIN?</button></div></div>';
  }

  /* ---------- Today ---------- */
  function todayView() {
    const h = new Date().getHours();
    const hello = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
    return head(hello, esc(date(Date.now(), { weekday: 'long', day: 'numeric', month: 'long' }))) +
      '<section class="card checkin"><label class="ci-label" for="ciQ">' + icon('scan') + ' Check in a member</label>' +
      '<div class="search">' + icon('search') + '<input id="ciQ" type="search" placeholder="Type a name, phone or member ID" autocomplete="off" enterkeyhint="go"></div>' +
      '<div class="ci-res" id="ciRes" aria-live="polite"></div></section>' +
      '<div id="todayRest">' + todayRest(S.stats()) + '</div>';
  }
  function todayRest(st) {
    const R = S.state.rules;
    const tiles = [
      ['Checked in today', st.todayLog.length, 'users', 'todayLog', ''],
      ['Active members', st.live.length, 'user', 'go', 'members:active'],
      ['Renewals due', st.ending.length, 'calendar', 'go', 'members:due'],
      ['Collected this month', money(st.month.total), 'rupee', 'go', 'money'],
    ];
    let out = '<div class="tiles">' + tiles.map((t) => '<button class="tile" type="button" data-act="' + t[3] + '"' + (t[4] ? ' data-to="' + t[4] + '"' : '') + '><small>' + icon(t[2]) + t[0] + '</small><b>' + t[1] + '</b></button>').join('') + '</div>';
    out += checklist();
    const blocks = [];
    if (st.toCall.length) {
      blocks.push(todo('red', 'Call these members', st.toCall.length, 'No visit for ' + R.awayDays + '+ days. A call or message brings many back.',
        st.toCall.slice(0, 5).map((m, i) => row(m, esc(lastText(m)) + ' · ' + esc(m.planName), callBtn(m.phone) + btn('wa', 'WhatsApp', 'chat', 'wa', ' data-msg="missed"') + btn('called', 'Done', 'check'), i)).join(''),
        st.toCall.length > 5 ? 'members:away' : ''));
    }
    if (st.toRemind.length) {
      blocks.push(todo('amber', 'Renewals due', st.toRemind.length, 'Plans ending in the next ' + plural(R.renewDays, 'day') + ' or ended in the last 30. Remind them, or renew at the desk.',
        st.toRemind.slice(0, 5).map((m, i) => row(m, esc(endText(m)) + ' · ' + esc(m.planName), btn('renew', 'Renew', 'refresh', 'primary') + btn('wa', 'Remind', 'chat', 'wa', ' data-msg="renew"') + btn('reminded', 'Done', 'check'), i)).join(''),
        st.toRemind.length > 5 ? 'members:due' : ''));
    }
    if (st.trialsToday.length) {
      blocks.push(todo('lime', 'Free trials today', st.trialsToday.length, 'After the workout, ask how it went and offer a plan.',
        st.trialsToday.map((l, i) => leadRow(l, i, callBtn(l.phone) + btn('ljoin', 'Joined', 'userPlus', 'primary'))).join(''), ''));
    }
    if (st.toReply.length) {
      blocks.push(todo('blue', 'Reply to enquiries', st.toReply.length, 'Reply the same day and offer a free trial.',
        st.toReply.slice(0, 5).map((l, i) => leadRow(l, i, callBtn(l.phone) + btn('lwa', 'WhatsApp', 'chat', 'wa', ' data-msg="enquiry"') + btn('ltrial', 'Book trial', 'calendar'))).join(''),
        st.toReply.length > 5 ? 'leads:new' : ''));
    }
    if (st.toWish.length) {
      blocks.push(todo('pink', 'Birthdays this week', st.toWish.length, 'A wish costs nothing and is remembered.',
        st.toWish.map((x, i) => row(x.m, 'Turns ' + fx.turning(x.m) + ' ' + (S.diffDays(Date.now(), x.t) === 0 ? 'today' : 'on ' + date(x.t, { weekday: 'long' })), btn('wa', 'Wish', 'cake', 'wa', ' data-msg="bday"'), i)).join(''), ''));
    }
    if (blocks.length) out += '<div class="todo-grid">' + blocks.join('') + '</div>';
    else if (S.state.members.length) out += '<section class="card alldone">' + icon('check') + '<div><b>All done for now</b><p>Nobody to call, no plans ending and no enquiries waiting. Nice work.</p></div></section>';
    return out;
  }
  function todo(tone, title, n, hint, rows, all) {
    return '<section class="card todo ' + tone + '"><div class="todo-h"><h3>' + title + ' <em>' + n + '</em></h3>' + (all ? '<button class="link" type="button" data-act="go" data-to="' + all + '">See all</button>' : '') + '</div>' +
      '<p class="hint">' + hint + '</p><div class="rows">' + rows + '</div></section>';
  }
  function checklist() {
    const st = S.state;
    if (U.pref('chkHide', '') === '1' || ex()) return '';
    const steps = [
      [true, 'Gym details, plans and prices', 'Saved. Change them any time in Settings.', ''],
      [st.members.length > 0, 'Add your members', 'Already have members? Add them with the date their current plan started.', btn('add', 'Add member', 'userPlus', 'primary')],
      [!!st.gym.upi, 'Add your UPI ID', 'So members can pay you from their app.', btn('go', 'Add UPI ID', 'wallet', 'ghost', ' data-to="settings:set-gym"')],
      [st.addons.some((a) => a.active), 'Switch on the extras you sell', 'Personal training, diet plans, protein. Optional.', btn('go', 'Choose extras', 'bag', 'ghost', ' data-to="settings:set-addons"')],
      [!!st.backupAt, 'Download a backup', 'Your data lives on this device. Keep a copy safe.', btn('backup', 'Download backup', 'download', 'ghost')],
    ];
    const left = steps.filter((s) => !s[0]).length;
    if (!left) return '';
    return '<section class="card chk"><div class="todo-h"><h3>Getting started <em>' + (steps.length - left) + ' of ' + steps.length + '</em></h3><button class="link" type="button" data-act="hideChk">Hide</button></div><ol>' +
      steps.map((s) => '<li class="' + (s[0] ? 'done' : '') + '"><i>' + icon('check') + '</i><div><b>' + s[1] + '</b><small>' + s[2] + '</small></div>' + (s[0] ? '' : s[3]) + '</li>').join('') + '</ol></section>';
  }

  // Check-in search results under the box.
  function ciRender() {
    const inp = $('#ciQ', host), box = $('#ciRes', host);
    if (!inp || !box) return;
    const q = inp.value.trim();
    if (!q) { box.innerHTML = ''; return; }
    const list = S.search(q).slice(0, 6);
    if (!list.length) { box.innerHTML = '<div class="ci-none"><span>No member found for “' + esc(q) + '”.</span>' + btn('ciAdd', 'Add as a new member', 'userPlus', 'ghost') + '</div>'; return; }
    box.innerHTML = '<div class="rows">' + list.map((m, i) => {
      const inT = fx.inToday(m), stt = fx.status(m);
      const act = inT ? '<span class="in-today">' + icon('check') + ' In at ' + time(fx.last(m)) + '</span>' : btn('ci', 'Check in', 'check', stt === 'expired' ? 'ghost' : 'primary');
      return row(m, m.id + ' · ' + esc(endText(m)), act, i, stt === 'expired' || stt === 'paused' ? tag(stt) : '');
    }).join('') + '</div>';
  }
  function doCheckIn(id, force, after) {
    const r = S.checkIn(id, force);
    if (!r.ok) {
      if (r.why === 'already') U.toast(first(r.m.name) + ' already checked in today at ' + time(fx.last(r.m)), 'warn');
      else if (r.why === 'expired') expiredModal(r.m, after);
      return r;
    }
    const id0 = r.m.id;
    U.toast(first(r.m.name) + ' checked in' + (r.resumed != null ? ', pause ended' : '') + ' · ' + plural(r.week, 'visit') + ' this week', 'ok', { label: 'Undo', fn: () => { S.undoCheckIn(id0); refresh(); } });
    if (after) after(r);
    refresh();
    return r;
  }
  function expiredModal(m, after) {
    U.modal(first(m.name) + '’s plan has ended', '<p class="muted">' + esc(m.name) + '’s ' + esc(m.planName) + ' plan ended on ' + dateY(m.expiry) + '. Renew it now, or let them in today and renew later.</p>' +
      '<div class="modal-actions"><button class="btn ghost" type="button" id="exIn">Check in anyway</button><button class="btn primary" type="button" id="exRenew">' + icon('refresh') + ' Renew plan</button></div>',
      (card, close) => {
        $('#exIn', card).addEventListener('click', () => { close(); doCheckIn(m.id, true, after); });
        $('#exRenew', card).addEventListener('click', () => payModal({ mid: m.id, kind: 'plan', thenCheckIn: true }));
      }, { focus: false });
  }
  function todayLogModal() {
    const st = S.stats();
    U.modal('Checked in today', st.todayLog.length ? '<div class="rows">' + st.todayLog.map((x, i) => row(x.m, time(x.t) + ' · ' + esc(x.m.planName), '', i)).join('') + '</div>' : empty('users', 'Nobody has checked in yet today.'),
      (card, close) => card.addEventListener('click', (e) => { const r = e.target.closest('.lrow'); if (r) { close(); profile(r.dataset.mid); } }), { focus: false });
  }
  // A member's QR pass was opened on this device (#in=CODE.M1001).
  function queueCheckin(v) { pendingIn = v; }
  function runPending() {
    const v = pendingIn;
    pendingIn = null;
    if (!v || !S.state.setup) return;
    const dot = v.lastIndexOf('.'), code = v.slice(0, dot), id = v.slice(dot + 1);
    if (code !== S.state.gym.code) { U.toast('This pass is for a different gym', 'warn'); return; }
    const m = S.member(id);
    if (!m) { U.toast('No member ' + id + ' on this device', 'warn'); return; }
    const was = fx.inToday(m);
    const r = was ? { ok: false, why: 'already', m } : S.checkIn(id);
    if (!r.ok && r.why === 'expired') { expiredModal(m); return; }
    refresh();
    U.modal(r.ok ? 'Checked in' : 'Already in today', '<div class="ok-wrap">' + OK + '<b class="ok-t">' + esc(m.name) + '</b><p class="muted">' + m.id + ' · ' + esc(m.planName) + ' · ' + esc(endText(m)) + '</p><p class="muted">Checked in at ' + time(fx.last(m)) + '</p>' +
      '<div class="ok-acts">' + (r.ok ? '<button class="btn ghost" type="button" id="scUndo">' + icon('undo') + ' Undo</button>' : '') + '<button class="btn primary" type="button" data-close>Done</button></div></div>',
      (card, close) => { const u = $('#scUndo', card); if (u) u.addEventListener('click', () => { S.undoCheckIn(id); close(); refresh(); U.toast('Check-in undone'); }); }, { focus: false });
  }

  /* ---------- Members ---------- */
  function membersView() {
    const n = S.state.members.length;
    return head('Members', n ? plural(n, 'member') : 'Add your members to start', btn('add', 'Add member', 'userPlus', 'primary')) +
      '<div class="toolbar"><div class="search sm">' + icon('search') + '<input id="memQ" type="search" placeholder="Search name, phone or ID" value="' + esc(vs.memQ) + '" autocomplete="off"></div></div>' +
      '<div class="chips" id="memChips">' + memChips() + '</div><div id="memList">' + memRows() + '</div>';
  }
  function memChips() {
    const st = S.stats(), c = Object.assign({ due: st.ending.length }, st.counts);
    return FILTERS.map(([k, l]) => '<button class="chip' + (vs.memF === k ? ' on' : '') + '" type="button" data-act="memF" data-f="' + k + '" aria-pressed="' + (vs.memF === k) + '">' + l + ' <span>' + c[k] + '</span></button>').join('');
  }
  function memRows() {
    const all = S.state.members;
    if (!all.length) return empty('userPlus', 'No members yet. Add the people who train at your gym. Existing members can be added with the date their plan started.', btn('add', 'Add your first member', 'userPlus', 'primary'));
    let list = vs.memQ ? S.search(vs.memQ) : all.slice();
    if (vs.memF === 'due') { const due = new Set(S.stats().ending.map((m) => m.id)); list = list.filter((m) => due.has(m.id)); }
    else if (vs.memF !== 'all') list = list.filter((m) => fx.status(m) === vs.memF);
    if (!vs.memQ) {
      const by = { due: (a, b) => a.expiry - b.expiry, ending: (a, b) => a.expiry - b.expiry, expired: (a, b) => b.expiry - a.expiry, away: (a, b) => fx.absent(b) - fx.absent(a) };
      list.sort(by[vs.memF] || ((a, b) => a.name.localeCompare(b.name)));
    }
    if (!list.length) return empty('search', vs.memQ ? 'Nobody matches “' + esc(vs.memQ) + '”.' : 'Nobody here right now.');
    const shown = list.slice(0, vs.memN);
    return '<div class="rows">' + shown.map((m, i) => {
      const st = fx.status(m);
      const sub = esc(m.planName) + ' · ' + esc(endText(m)) + (st === 'away' ? ' · ' + esc(lastText(m).toLowerCase()) : '');
      return row(m, sub, '', Math.min(i, 12), tag(st) + icon('chev', 'lrow-chev'));
    }).join('') + '</div>' + (list.length > shown.length ? '<button class="btn ghost more-btn" type="button" data-act="more">Show more (' + (list.length - shown.length) + ' left)</button>' : '');
  }

  /* Member profile */
  function profile(id) {
    const m = S.member(id);
    if (!m) return;
    const st = fx.status(m), l = fx.left(m), last = fx.last(m);
    const pays = S.state.payments.filter((p) => p.mid === id).sort((a, b) => b.t - a.t);
    const facts = [
      ['Plan', esc(m.planName)],
      ['Valid till', dateY(m.expiry) + ' <small>' + (l < 0 ? 'ended' : l === 0 ? 'last day' : plural(l, 'day') + ' left') + '</small>'],
      ['Last visit', last == null ? 'No visits yet' : S.sod(last) === S.sod(Date.now()) ? 'Today, ' + time(last) : dateY(last) + ' <small>' + U.rel(last) + '</small>'],
      ['Visits, last 30 days', fx.visitsSince(m, 30) + (fx.streak(m) > 1 ? ' <small>' + fx.streak(m) + '-day streak</small>' : '')],
      ['Member since', dateY(m.joined)],
      ['Phone', esc(m.phone || '—')],
      ['Birthday', m.dob ? date(S.fromIso(m.dob), { day: 'numeric', month: 'long' }) : '—'],
      ['Goal', m.body ? esc(CB.goal.line(m.body)) : esc(m.goal || '—')],
    ];
    if (m.ref) { const rb = S.member(m.ref); facts.push(['Referred by', rb ? '<button class="link" type="button" data-pa="ref">' + esc(rb.name) + '</button>' : esc(m.ref) + ' <small>No longer a member</small>']); }
    if (m.refs.length) { const days = m.refs.reduce((n, x) => n + (x.d || 0), 0); facts.push(['Friends referred', m.refs.length + (days ? ' <small>' + plural(days, 'free day') + ' earned</small>' : '')]); }
    const gr = m.body ? CB.goal.calc(m.body) : null;
    const inT = fx.inToday(m);
    const waKey = st === 'away' ? 'missed' : st === 'ending' || st === 'expired' ? 'renew' : 'pass';
    const body =
      '<div class="pf-top">' + av(m.name) + '<div><small>' + m.id + '</small>' + tag(st) + '</div></div>' +
      '<div class="pf-acts">' +
        (inT ? '<span class="in-today big">' + icon('check') + ' In today, ' + time(last) + '</span>' : '<button class="btn primary" type="button" data-pa="checkin">' + icon('check') + ' Check in</button>') +
        '<button class="btn" type="button" data-pa="renew">' + icon('refresh') + ' Renew</button>' +
        '<button class="btn wa" type="button" data-pa="wa" data-msg="' + waKey + '">' + icon('chat') + ' WhatsApp</button>' +
        (ex() || !S.waNum(m.phone) ? '<button class="btn" type="button" data-pa="nocall">' + icon('phone') + ' Call</button>' : '<a class="btn" href="tel:+' + S.waNum(m.phone) + '" data-pa="call">' + icon('phone') + ' Call</a>') +
      '</div>' +
      (fx.paused(m) ? '<div class="pf-note pz">' + icon('pause') + '<div><b>On pause till ' + dateY(m.frozen.until) + '</b><small>Checking in ends the pause early.</small></div><button class="btn sm ghost" type="button" data-pa="resume">End pause</button></div>' : '') +
      '<dl class="facts">' + facts.map((f) => '<div><dt>' + f[0] + '</dt><dd>' + f[1] + '</dd></div>').join('') + '</dl>' +
      (m.notes ? '<p class="pf-notes">' + icon('edit') + '<span>' + esc(m.notes) + '</span></p>' : '') +
      '<h4 class="pf-h">Member app</h4><p class="muted sm">Send ' + esc(first(m.name)) + ' a personal link with their pass, plan dates and prices. They can pay you by UPI from it.</p>' +
      '<div class="pf-row"><button class="btn wa sm" type="button" data-pa="link">' + icon('link') + ' Send app link</button><button class="btn ghost sm" type="button" data-pa="preview">' + icon('eye') + ' Preview their app</button></div>' +
      '<h4 class="pf-h">Goal plan</h4><p class="muted sm">' + (gr ? esc(CB.goal.title(m.body)) + ' · ' + gr.kcal.toLocaleString('en-IN') + ' kcal and ' + gr.protein + ' g protein a day · made ' + date(S.fromIso(m.body.at)) : 'Work out the calories and protein ' + esc(first(m.name)) + ' needs each day for their goal, and when they can reach it. It shows in their app.') + '</p>' +
      '<div class="pf-row"><button class="btn sm" type="button" data-pa="goal">' + icon('target') + ' ' + (gr ? 'Open goal plan' : 'Make a goal plan') + '</button></div>' +
      '<h4 class="pf-h">Payments</h4>' +
      (pays.length ? '<div class="pay-list">' + pays.slice(0, 6).map(payRow).join('') + '</div>' + (pays.length > 6 ? '<p class="fine">' + (pays.length - 6) + ' older payments are in Money.</p>' : '') : '<p class="muted sm">No payments recorded yet.</p>') +
      '<div class="pf-more">' +
        btnP('sell', 'Sell an extra', 'bag') + (fx.paused(m) ? '' : btnP('pause', 'Pause plan', 'pause')) + btnP('pay', 'Other payment', 'rupee') + btnP('edit', 'Edit details', 'edit') + btnP('delete', 'Delete', 'trash', 'danger') +
      '</div>';
    U.modal(m.name, body, (card, close) => {
      card.addEventListener('click', (e) => {
        const b = e.target.closest('[data-pa]');
        if (!b) return;
        const back = () => profile(id);
        switch (b.dataset.pa) {
          case 'checkin': doCheckIn(id, false, () => profile(id)); break;
          case 'renew': payModal({ mid: id, kind: 'plan', back }); break;
          case 'sell': payModal({ mid: id, kind: 'addon', back }); break;
          case 'pay': payModal({ mid: id, kind: 'other', back }); break;
          case 'wa': sendMsg(m, b.dataset.msg, () => { if (b.dataset.msg === 'missed') S.setContacted(id, true); if (b.dataset.msg === 'renew') S.setReminded(id); refresh(); }); break;
          case 'link': sendMsg(m, 'pass'); break;
          case 'call': U.toast('Calling ' + m.name + ' · ' + m.phone); break;
          case 'nocall': U.toast(ex() ? 'Example member: there’s no real number to call' : 'No phone number saved for ' + first(m.name), 'warn'); break;
          case 'preview': close(); CB.member.preview(S.passData(id)); location.hash = '#member'; break;
          case 'pause': pauseModal(m, back); break;
          case 'resume': { const d = S.resume(id); U.toast('Pause ended' + (d ? '. ' + plural(d, 'unused day') + ' given back' : '')); refresh(); back(); break; }
          case 'edit': editModal(id); break;
          case 'delete': U.confirm({ title: 'Delete ' + m.name + '?', text: 'Their details and visits are removed from this device. Payments stay in Money so your totals don’t change. This can’t be undone.', ok: 'Delete member', danger: true, onOk: () => { S.deleteMember(id); U.toast(m.name + ' deleted'); refresh(); } }); break;
          case 'payEdit': payEditModal(b.dataset.pid, back); break;
          case 'goal': goalModal('m', id, back); break;
          case 'ref': if (S.member(m.ref)) profile(m.ref); break;
        }
      });
    }, { focus: false, cls: 'sheet' });
  }
  const btnP = (pa, label, ic, cls) => '<button class="btn sm ' + (cls || 'ghost') + '" type="button" data-pa="' + pa + '">' + icon(ic) + ' ' + label + '</button>';
  const payRow = (p) => '<button class="pay-row" type="button" data-pa="payEdit" data-pid="' + p.id + '"><span><b>' + esc(p.label) + '</b><small>' + dateY(p.t) + ' · ' + (S.METHODS[p.method] || p.method) + (p.note ? ' · ' + esc(p.note) : '') + '</small></span><em>' + money(p.amount) + '</em></button>';

  function pauseModal(m, back) {
    const R = S.state.rules, left = fx.pauseLeft(m);
    if (R.pauseDays <= 0) { U.toast('Pausing is switched off in Settings', 'warn'); return; }
    if (fx.left(m) < 0) { U.toast('The plan has ended. Renew it first.', 'warn'); return; }
    if (left < 1) { U.toast(first(m.name) + ' has used all ' + R.pauseDays + ' pause days this year', 'warn'); return; }
    let opts = [7, 14, 21, 30, 45, 60].filter((d) => d <= left);
    if (!opts.length) opts = [left];
    const d0 = opts.includes(14) ? 14 : opts[0];
    U.modal('Pause ' + first(m.name) + '’s plan',
      '<p class="muted">For a member who’s travelling, unwell or busy. The plan’s end date moves forward by the same number of days, and they stay off “Call these members” while away.</p>' +
      '<div class="picks" role="radiogroup" aria-label="Pause length">' + opts.map((d) => '<label class="pick"><input type="radio" name="pz" value="' + d + '"' + (d === d0 ? ' checked' : '') + '><span>' + d + ' days</span></label>').join('') + '</div>' +
      '<div class="m-card sum"><div><span>Back on</span><span id="pzBack"></span></div><div><span>Plan now valid till</span><span id="pzEnd"></span></div><div><span>Pause days left this year</span><span id="pzLeft"></span></div></div>' +
      '<div class="modal-actions"><button class="btn ghost" type="button" id="pzCancel">Cancel</button><button class="btn primary" type="button" id="pzGo"></button></div>',
      (card, close) => {
        const go2 = $('#pzGo', card);
        const days = () => +$('input[name=pz]:checked', card).value;
        const upd = () => {
          const d = days();
          $('#pzBack', card).textContent = date(S.addDays(S.sod(Date.now()), d), { weekday: 'short', day: 'numeric', month: 'short' });
          $('#pzEnd', card).innerHTML = '<s>' + date(m.expiry) + '</s>' + dateY(S.addDays(m.expiry, d));
          $('#pzLeft', card).textContent = (left - d) + ' of ' + R.pauseDays;
          go2.textContent = 'Pause for ' + d + ' days';
        };
        card.addEventListener('change', upd);
        upd();
        $('#pzCancel', card).addEventListener('click', () => { if (back) back(); else close(); });
        go2.addEventListener('click', () => { const d = days(); if (S.pause(m.id, d)) { U.toast(first(m.name) + '’s plan is paused for ' + d + ' days'); refresh(); if (back) back(); else close(); } });
      }, { focus: false });
  }

  function addModal(pre) {
    pre = pre || {};
    const pl = S.plans();
    if (!pl.length) { U.toast('Switch on at least one plan in Settings first', 'warn'); return; }
    const method = U.pref('paym', 'cash'), pick = defaultPlan(pl);
    U.modal(pre.leadId ? 'Add ' + first(pre.name) + ' as a member' : 'Add a member',
      '<form class="form" id="fAdd" novalidate>' +
        '<div class="two"><label class="fld"><span>Full name</span><input name="name" maxlength="60" autocomplete="off" value="' + esc(pre.name || '') + '"></label>' +
        '<label class="fld"><span>Mobile number</span><input name="phone" type="tel" inputmode="tel" maxlength="16" autocomplete="off" value="' + esc(pre.phone || '') + '"></label></div>' +
        '<label class="fld"><span>Plan</span><select name="plan">' + pl.map((p) => '<option value="' + p.id + '"' + (p.id === pick ? ' selected' : '') + '>' + esc(p.name) + ' · ' + plural(p.months, 'month') + ' · ' + money(p.price) + '</option>').join('') + '</select></label>' +
        '<div class="two"><label class="fld"><span>Plan starts</span><input type="date" name="start" value="' + S.iso(Date.now()) + '"></label><div class="fld"><span>Valid till</span><b class="py-end" id="adEnd"></b></div></div>' +
        '<div class="ref-f">' + (pre.ref ? '' : '<button class="link add-ref" type="button" id="adRefOpen">' + icon('gift') + ' Referred by a member?</button>') +
          '<div class="fld" id="adRefBox"' + (pre.ref ? '' : ' hidden') + '><span>Referred by</span><div id="adRef"></div><small class="ref-note" id="adRefNote"></small></div></div>' +
        '<label class="check"><input type="checkbox" name="pay" checked><span>Record the payment now</span></label>' +
        '<div id="adPay"><div class="two"><label class="fld"><span>Amount (₹)</span><input name="amount" inputmode="numeric" maxlength="7"></label><label class="fld"><span>Paid on</span><input type="date" name="day" value="' + S.iso(Date.now()) + '"></label></div>' +
        '<div class="fld"><span>Paid by</span>' + seg('method', METHOD_OPTS, method) + '</div></div>' +
        '<p class="fine">Adding someone who joined before? Set the date their current plan started, and untick the payment if you recorded it elsewhere.</p>' +
        '<details class="more-f"><summary>More details (optional)</summary>' +
          '<div class="two"><label class="fld"><span>Birthday</span><input type="date" name="dob"></label><label class="fld"><span>Goal</span><select name="goal"><option value="">Not set</option>' + S.GOALS.map((g) => '<option>' + esc(g) + '</option>').join('') + '</select></label></div>' +
          '<label class="fld"><span>Notes</span><textarea name="notes" rows="2" maxlength="300" placeholder="Injuries, preferred timing, referred by…"></textarea></label>' +
        '</details>' +
        '<p class="err" id="adErr" role="alert"></p>' +
        '<div class="modal-actions"><button class="btn ghost" type="button" data-close>Cancel</button><button class="btn primary" type="submit" id="adGo">' + icon('check') + ' Add member</button></div>' +
      '</form>',
      (card, close) => {
        const f = $('#fAdd', card), el = f.elements, R = S.state.rules;
        let dupOk = false, getRef = () => '';
        const upd = (amt) => {
          const p = S.plan(el.plan.value), s = S.fromIso(el.start.value), bonus = getRef() && R.friendDays > 0 ? R.friendDays : 0;
          $('#adEnd', card).innerHTML = p && s != null ? dateY(S.addDays(S.endFor(s, p.months), bonus)) + (bonus ? '<small>+' + bonus + ' free days</small>' : '') : '—';
          if (amt && p) el.amount.value = p.price;
          $('#adPay', card).hidden = !el.pay.checked;
        };
        // Who referred them, and what each side gets.
        getRef = refPicker($('#adRef', card), pre.ref, (mid) => {
          const by = mid && S.member(mid), note = $('#adRefNote', card);
          note.textContent = !by ? '' : R.referDays > 0 || R.friendDays > 0 ?
            [R.referDays > 0 ? first(by.name) + ' gets ' + plural(R.referDays, 'free day') + ' on their plan.' : '', R.friendDays > 0 ? 'The new member gets ' + plural(R.friendDays, 'free day') + ' too.' : ''].join(' ').trim() :
            'Saved on both profiles. Free days for referrals are off in Settings.';
          upd(false);
        });
        const open = $('#adRefOpen', card);
        if (open) open.addEventListener('click', () => { open.hidden = true; $('#adRefBox', card).hidden = false; const q = $('#adRef input', card); if (q) q.focus(); });
        el.plan.addEventListener('change', () => upd(true));
        el.start.addEventListener('input', () => upd(false));
        el.start.addEventListener('change', () => upd(false));
        el.pay.addEventListener('change', () => upd(false));
        el.phone.addEventListener('input', () => { dupOk = false; $('#adGo', card).innerHTML = icon('check') + ' Add member'; });
        upd(true);
        f.addEventListener('submit', (e) => {
          e.preventDefault();
          const err = (t, field) => { $('#adErr', card).textContent = t; if (field) field.focus(); };
          const name = el.name.value.trim(), phone = el.phone.value.trim(), start = S.fromIso(el.start.value);
          if (!name) return err('Please type the member’s name.', el.name);
          if (!S.validPhone(phone)) return err('Please type a 10-digit mobile number.', el.phone);
          if (start == null) return err('Please choose the date the plan starts.', el.start);
          const amount = S.int(el.amount.value);
          if (el.pay.checked && !(amount >= 0)) return err('Please type the amount paid, in rupees.', el.amount);
          const same = S.state.members.find((x) => S.digits(x.phone).slice(-10) === S.digits(phone).slice(-10));
          if (same && !dupOk) { dupOk = true; $('#adGo', card).innerHTML = icon('check') + ' Add anyway'; return err(same.name + ' (' + same.id + ') already has this number. Check it isn’t the same person, then press Add anyway.'); }
          const day = S.fromIso(el.day.value);
          const how = ($('input[name=method]:checked', card) || {}).value || 'cash';
          const r = S.addMember({ name, phone, planId: el.plan.value, start, pay: el.pay.checked, amount, method: how, payDay: day, dob: el.dob.value, goal: el.goal.value, notes: el.notes.value, leadId: pre.leadId, ref: getRef() });
          if (el.pay.checked) U.setPref('paym', how);
          U.setPref('aplan', el.plan.value);
          refresh();
          addedView(card, close, r.m, r.reward);
        });
      }, { focus: true });
  }
  // The plan picked last time; else the plan most members are on; else the first plan the owner set up.
  function defaultPlan(pl) {
    const last = U.pref('aplan', '');
    if (pl.some((p) => p.id === last)) return last;
    const n = {};
    S.state.members.forEach((m) => { n[m.plan] = (n[m.plan] || 0) + 1; });
    const top = pl.reduce((a, p) => ((n[p.id] || 0) > (n[a.id] || 0) ? p : a), pl[0]);
    if (n[top.id]) return top.id;
    const own = S.state.plans.find((p) => p.active);
    return own ? own.id : pl[0].id;
  }
  function addedView(card, close, m, reward) {
    $('.modal-body', card).innerHTML = '<div class="ok-wrap">' + OK + '<b class="ok-t">' + esc(first(m.name)) + ' is added</b><p class="muted">' + esc(m.planName) + ' plan · valid till ' + dateY(m.expiry) + (m.bonus ? ' with ' + plural(m.bonus, 'free day') : '') + ' · member ID ' + m.id + '</p>' +
      (reward ? '<div class="ref-done">' + icon('gift') + '<div><b>' + esc(reward.m.name) + (reward.days ? ' gets ' + plural(reward.days, 'free day') : ' referred ' + esc(first(m.name))) + '</b><small>' + (reward.days ? 'For referring ' + esc(first(m.name)) + '. Their plan is now valid till ' + dateY(reward.m.expiry) + '.' : 'Saved on both profiles.') + '</small></div></div>' : '') +
      '<div class="ok-acts col"><button class="btn wa" type="button" data-ok="welcome">' + icon('chat') + ' Send welcome and app link</button>' +
      (reward && reward.days ? '<button class="btn wa" type="button" data-ok="thank">' + icon('gift') + ' Thank ' + esc(first(reward.m.name)) + ' on WhatsApp</button>' : '') +
      (S.sod(m.start) <= S.sod(Date.now()) ? '<button class="btn primary" type="button" data-ok="checkin">' + icon('check') + ' Check in now</button>' : '') +
      '<div class="ok-row"><button class="btn ghost" type="button" data-ok="another">' + icon('plus') + ' Add another</button><button class="btn ghost" type="button" data-ok="done">Done</button></div></div></div>';
    $('#modalTitle', card).textContent = 'Member added';
    U.burstAt($('.ok-big', card));
    $('.modal-body', card).addEventListener('click', (e) => {
      const b = e.target.closest('[data-ok]');
      if (!b) return;
      if (b.dataset.ok === 'welcome') sendMsg(m, 'welcome');
      if (b.dataset.ok === 'thank') sendMsg(reward.m, 'refer', null, { friend: first(m.name), free: reward.days });
      if (b.dataset.ok === 'checkin') { close(); doCheckIn(m.id); }
      if (b.dataset.ok === 'another') addModal();
      if (b.dataset.ok === 'done') close();
    });
  }

  /* Pick the member who referred someone: a search box, or the chosen member with Remove.
     Returns a function that gives the chosen member ID ('' for none). */
  function refPicker(box, mid, onChange) {
    let cur = mid && S.member(mid) ? mid : '';
    const paint2 = (focus) => {
      const m = cur && S.member(cur);
      if (m) box.innerHTML = '<div class="py-who">' + av(m.name) + '<span class="who"><b>' + esc(m.name) + '</b><small>' + m.id + ' · ' + esc(m.planName) + '</small></span><button class="link" type="button" data-rf="clear">Remove</button></div>';
      else {
        box.innerHTML = '<span class="search sm">' + icon('search') + '<input type="search" data-rf="q" placeholder="Search name, phone or member ID" autocomplete="off" aria-label="Member who referred them"></span><div class="py-res" data-rf="res"></div>';
        if (focus) setTimeout(() => { const q = $('[data-rf=q]', box); if (q) q.focus(); }, 30);
      }
      if (onChange) onChange(cur);
    };
    const results = (q) => S.search(q).slice(0, 4);
    box.addEventListener('input', (e) => {
      if (e.target.dataset.rf !== 'q') return;
      const v = e.target.value, res = results(v);
      $('[data-rf=res]', box).innerHTML = res.map((m) => '<button class="py-pick" type="button" data-rf="pick" data-mid="' + m.id + '">' + av(m.name) + '<span class="who"><b>' + esc(m.name) + '</b><small>' + m.id + ' · ' + esc(endText(m)) + '</small></span></button>').join('') || (v.trim() ? '<p class="muted sm">No member found.</p>' : '');
    });
    // Enter picks the only match instead of sending the form.
    box.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || e.target.dataset.rf !== 'q') return;
      e.preventDefault();
      const res = results(e.target.value);
      if (res.length === 1) { cur = res[0].id; paint2(); }
    });
    box.addEventListener('click', (e) => {
      const b = e.target.closest('[data-rf]');
      if (!b || b.tagName === 'INPUT') return;
      if (b.dataset.rf === 'pick') { cur = b.dataset.mid; paint2(); }
      if (b.dataset.rf === 'clear') { cur = ''; paint2(true); }
    });
    paint2();
    return () => cur;
  }

  /* The goal calculator for a member (kind 'm') or an enquiry (kind 'l'). The plan is saved on them,
     and a member sees it in their app the next time they open their link. */
  const GOAL_KEY = { 'Weight loss': 'lose', 'Muscle gain': 'gain', Strength: 'gain' };
  function ageOf(dob) {
    const b = S.fromIso(dob);
    if (b == null) return '';
    const d = new Date(b), n = new Date();
    const a = n.getFullYear() - d.getFullYear() - (n < new Date(n.getFullYear(), d.getMonth(), d.getDate()) ? 1 : 0);
    return a >= 14 && a <= 80 ? a : '';
  }
  function goalModal(kind, id, back) {
    const G = CB.goal, isM = kind === 'm', p = isM ? S.member(id) : S.lead(id);
    if (!p) return;
    const base = p.body || { g: GOAL_KEY[p.goal] || (p.goal ? 'fit' : 'lose'), a: isM ? ageOf(p.dob) : '' };
    U.modal('Goal plan for ' + first(p.name),
      '<p class="muted">' + (isM ? 'What ' + esc(first(p.name)) + ' needs each day to reach their goal. It’s saved on their profile and shows in their app after you send their link.' : 'Show ' + esc(first(p.name)) + ' what they can achieve at your gym, then send the plan on WhatsApp.') + '</p>' +
      '<div id="gmOut"></div><h4 class="pf-h" id="gmFormH"' + (p.body ? '' : ' hidden') + '>Change the details</h4>' +
      G.form('gmForm', base, { other: true, cancel: !!back, submit: 'Work out the plan' }),
      (card, close) => {
        const f = $('#gmForm', card), out = $('#gmOut', card);
        G.wire(f);
        card.addEventListener('click', (e) => { if (e.target.closest('[data-gcancel]')) back(); });
        const show = (v, scroll) => {
          const r = G.calc(v);
          out.innerHTML = '<div class="gm-res"><h4 class="pf-h">' + esc(G.title(v)) + (r.weeks ? '<small>by about ' + dateY(r.by) + '</small>' : '') + '</h4>' + G.plan(v, r) + G.bodyCard(v, r) +
            '<div class="modal-actions"><button class="btn wa" type="button" id="gmSend">' + icon('chat') + ' Send to ' + esc(first(p.name)) + '</button></div></div>';
          $('#gmFormH', card).hidden = false;
          G.animate(out);
          $('#gmSend', out).addEventListener('click', () => {
            const text = 'Hi ' + first(p.name) + ', here’s your goal plan from ' + S.state.gym.name + '.\n' + G.text(v, r) + '\n' + (isM ? 'Your app has your plan and a weight log: ' + S.passLink(id) : 'Come for a free trial workout this week and we’ll help you start.');
            U.msgModal({ title: 'Send the goal plan', who: p.name, phone: p.phone, num: waNumFor(p.phone), text });
          });
          if (scroll) { const sc = card; sc.scrollTo({ top: Math.max(0, out.offsetTop - 70), behavior: U.reduced() ? 'auto' : 'smooth' }); }
        };
        f.addEventListener('submit', (e) => {
          e.preventDefault();
          const x = G.read(f);
          if (!x.v) { G.showErr(f, x); return; }
          $('[data-gerr]', f).textContent = '';
          const b = isM ? S.setBody(id, x.v) : S.setLeadBody(id, x.v);
          refresh();
          show(b || x.v, true);
          U.toast('Goal plan saved for ' + first(p.name));
        });
        if (p.body) show(p.body, false);
      }, { focus: false, cls: 'sheet' });
  }

  function editModal(id) {
    const m = S.member(id);
    const pl = S.plans(true);
    U.modal('Edit ' + first(m.name),
      '<form class="form" id="fEdit" novalidate>' +
        '<div class="two"><label class="fld"><span>Full name</span><input name="name" maxlength="60" value="' + esc(m.name) + '"></label>' +
        '<label class="fld"><span>Mobile number</span><input name="phone" type="tel" inputmode="tel" maxlength="16" value="' + esc(m.phone) + '"></label></div>' +
        '<label class="fld"><span>Plan</span><select name="plan">' + (S.plan(m.plan) ? '' : '<option value="">' + esc(m.planName) + ' (removed plan)</option>') + pl.map((p) => '<option value="' + p.id + '"' + (p.id === m.plan ? ' selected' : '') + '>' + esc(p.name) + '</option>').join('') + '</select></label>' +
        '<div class="two"><label class="fld"><span>Plan started</span><input type="date" name="start" value="' + S.iso(m.start) + '"></label><label class="fld"><span>Valid till</span><input type="date" name="expiry" value="' + S.iso(m.expiry) + '"></label></div>' +
        '<p class="fine">Changing dates here doesn’t record a payment. Use Renew for that.</p>' +
        '<div class="two"><label class="fld"><span>Birthday</span><input type="date" name="dob" value="' + esc(m.dob) + '"></label><label class="fld"><span>Goal</span><select name="goal"><option value="">Not set</option>' + S.GOALS.map((g) => '<option' + (g === m.goal ? ' selected' : '') + '>' + esc(g) + '</option>').join('') + '</select></label></div>' +
        '<label class="fld"><span>Notes</span><textarea name="notes" rows="3" maxlength="300">' + esc(m.notes) + '</textarea></label>' +
        '<p class="err" id="edErr" role="alert"></p>' +
        '<div class="modal-actions"><button class="btn ghost" type="button" id="edBack">Cancel</button><button class="btn primary" type="submit">Save changes</button></div>' +
      '</form>',
      (card) => {
        const f = $('#fEdit', card), el = f.elements;
        $('#edBack', card).addEventListener('click', () => profile(id));
        f.addEventListener('submit', (e) => {
          e.preventDefault();
          const err = (t) => { $('#edErr', card).textContent = t; };
          if (!el.name.value.trim()) return err('Please type the member’s name.');
          if (!S.validPhone(el.phone.value)) return err('Please type a 10-digit mobile number.');
          const s = S.fromIso(el.start.value), x = S.fromIso(el.expiry.value);
          if (s == null || x == null) return err('Please choose both plan dates.');
          if (x < s) return err('“Valid till” can’t be before the plan started.');
          S.updateMember(id, { name: el.name.value, phone: el.phone.value, planId: el.plan.value || null, start: s, expiry: x, dob: el.dob.value, goal: el.goal.value, notes: el.notes.value });
          U.toast('Saved');
          refresh();
          profile(id);
        });
      }, { focus: false });
  }

  /* One form for every payment: renewing a plan, selling an extra, or anything else.
     o: { mid, kind: 'plan' | 'addon' | 'other', back, thenCheckIn } */
  function payModal(o) {
    o = o || {};
    let mid = o.mid || null;
    const pl = S.plans(), ad = S.addons(), g = S.state.gym;
    if (!pl.length && (o.kind || 'plan') === 'plan') { U.toast('Switch on at least one plan in Settings first', 'warn'); return; }
    const m0 = mid && S.member(mid);
    const title = !m0 ? 'Record a payment' : o.kind === 'addon' ? 'Sell an extra to ' + first(m0.name) : o.kind === 'other' ? 'Payment from ' + first(m0.name) : 'Renew ' + first(m0.name) + '’s plan';
    U.modal(title,
      '<form class="form" id="fPay" novalidate><div id="pyWho"></div>' +
        '<div class="fld"><span>Payment for</span>' + seg('kind', [['plan', 'Plan'], ['addon', 'Extra'], ['other', 'Other']], o.kind || 'plan') + '</div>' +
        '<div class="py-part" data-k="plan"><label class="fld"><span>Plan</span><select name="plan">' + pl.map((p) => '<option value="' + p.id + '">' + esc(p.name) + ' · ' + plural(p.months, 'month') + ' · ' + money(p.price) + '</option>').join('') + '</select></label>' +
          '<div class="two"><label class="fld"><span>Starts</span><input type="date" name="start"></label><div class="fld"><span>Valid till</span><b class="py-end" id="pyEnd"></b></div></div></div>' +
        '<div class="py-part" data-k="addon">' + (ad.length ? '<label class="fld"><span>Extra</span><select name="addon">' + ad.map((a) => '<option value="' + a.id + '">' + esc(a.name) + ' · ' + money(a.price) + S.UNITS[a.unit] + '</option>').join('') + '</select></label>' : '<p class="muted">No extras are switched on. Add them in Settings → Extras.</p>') + '</div>' +
        '<div class="py-part" data-k="other"><label class="fld"><span>What is it for?</span><input name="label" maxlength="60" placeholder="e.g. Locker, admission fee"></label></div>' +
        '<div class="two"><label class="fld"><span>Amount (₹)</span><input name="amount" inputmode="numeric" maxlength="7" autocomplete="off"></label><label class="fld"><span>Paid on</span><input type="date" name="day" value="' + S.iso(Date.now()) + '"></label></div>' +
        '<div class="fld"><span>Paid by</span>' + seg('method', METHOD_OPTS, U.pref('paym', 'cash')) + '</div>' +
        '<div id="pyUpi"></div>' +
        '<label class="fld"><span>Note (optional)</span><input name="note" maxlength="120" placeholder="e.g. UPI ref 4312, discount given"></label>' +
        '<p class="err" id="pyErr" role="alert"></p>' +
        '<div class="modal-actions"><button class="btn ghost" type="button" id="pyCancel">Cancel</button><button class="btn primary" type="submit" id="pyGo">Save payment</button></div>' +
      '</form>',
      (card, close) => {
        const f = $('#fPay', card), el = f.elements;
        let qrOn = false;
        const kind = () => ($('input[name=kind]:checked', card) || {}).value || 'plan';
        const method = () => ($('input[name=method]:checked', card) || {}).value || 'cash';
        const who = () => {
          const box = $('#pyWho', card), m = mid && S.member(mid);
          if (m) box.innerHTML = '<div class="py-who">' + av(m.name) + '<span class="who"><b>' + esc(m.name) + '</b><small>' + m.id + ' · ' + esc(m.planName) + ' · ' + esc(endText(m)) + '</small></span>' + (o.mid ? '' : '<button class="link" type="button" data-py="change">Change</button>') + '</div>';
          else {
            box.innerHTML = '<label class="fld"><span>Who paid?</span><span class="search sm">' + icon('search') + '<input id="pyQ" type="search" placeholder="Search name, phone or ID" autocomplete="off"></span></label><div class="py-res" id="pyRes"></div>';
            $('#pyQ', card).addEventListener('input', (e) => {
              const res = S.search(e.target.value).slice(0, 5);
              $('#pyRes', card).innerHTML = res.map((m2) => '<button class="py-pick" type="button" data-py="pick" data-mid="' + m2.id + '">' + av(m2.name) + '<span class="who"><b>' + esc(m2.name) + '</b><small>' + m2.id + ' · ' + esc(endText(m2)) + '</small></span></button>').join('') || (e.target.value.trim() ? '<p class="muted sm">No member found.</p>' : '');
            });
          }
        };
        const setStart = () => {
          const m = mid && S.member(mid);
          el.start.value = S.iso(m ? fx.renewStart(m) : S.sod(Date.now()));
          if (m && S.plan(m.plan) && S.plan(m.plan).active) el.plan.value = m.plan;
        };
        const upd = (fillAmount) => {
          const k = kind();
          $$('.py-part', card).forEach((p) => { p.hidden = p.dataset.k !== k; });
          if (k === 'plan') {
            const p = S.plan(el.plan.value), s = S.fromIso(el.start.value);
            $('#pyEnd', card).textContent = p && s != null ? dateY(S.endFor(s, p.months)) : '—';
            if (fillAmount && p) el.amount.value = p.price;
          } else if (k === 'addon' && el.addon) {
            const a = S.addon(el.addon.value);
            if (fillAmount && a) el.amount.value = a.price;
          } else if (fillAmount) el.amount.value = '';
          const amt = S.int(el.amount.value) || 0;
          $('#pyGo', card).textContent = amt > 0 ? 'Save ' + money(amt) : 'Save payment';
          const box = $('#pyUpi', card);
          if (method() !== 'upi') box.innerHTML = '';
          else if (!g.upi || ex()) box.innerHTML = '<p class="fine">' + (ex() ? 'The example gym has no UPI ID.' : 'Add your UPI ID in Settings to show a QR the member can scan to pay.') + '</p>';
          else if (!qrOn) box.innerHTML = '<button class="btn ghost sm" type="button" data-py="qr">' + icon('qr') + ' Show QR for the member to scan</button>';
          else box.innerHTML = '<div class="upi-qr">' + U.qrSvg(S.upiLink(g.upi, g.name, amt, ((mid || '') + ' ' + (k === 'plan' ? 'plan renewal' : 'payment')).trim()), 'UPI QR code') + '<small>Scan with any UPI app to pay <b>' + money(amt) + '</b> to ' + esc(g.upi) + '. Save once the money reaches you.</small></div>';
        };
        who(); setStart(); upd(true);
        card.addEventListener('change', (e) => { const n = e.target.name; if (n === 'kind' || n === 'plan' || n === 'addon') upd(true); else if (n === 'method' || n === 'start') upd(false); });
        el.start.addEventListener('input', () => upd(false));
        el.amount.addEventListener('input', () => upd(false));
        card.addEventListener('click', (e) => {
          const b = e.target.closest('[data-py]');
          if (!b) return;
          if (b.dataset.py === 'pick') { mid = b.dataset.mid; who(); setStart(); upd(true); }
          if (b.dataset.py === 'change') { mid = null; who(); setStart(); upd(false); setTimeout(() => $('#pyQ', card).focus(), 30); }
          if (b.dataset.py === 'qr') { qrOn = true; upd(false); }
        });
        $('#pyCancel', card).addEventListener('click', () => { if (o.back) o.back(); else close(); });
        f.addEventListener('submit', (e) => {
          e.preventDefault();
          const err = (t) => { $('#pyErr', card).textContent = t; };
          if (!mid) return err('Choose who paid.');
          const k = kind(), amount = S.int(el.amount.value), day = S.fromIso(el.day.value);
          if (!(amount >= 0)) return err('Please type the amount, in rupees.');
          if (day == null) return err('Please choose the date it was paid.');
          const base = { amount, method: method(), note: el.note.value, day };
          let pay = null;
          if (k === 'plan') {
            const s = S.fromIso(el.start.value);
            if (s == null) return err('Please choose when the plan starts.');
            pay = S.renew(mid, Object.assign({ planId: el.plan.value, start: s }, base));
          } else if (k === 'addon') {
            if (!el.addon) return err('There are no extras to sell yet.');
            pay = S.sell(mid, el.addon.value, base);
          } else {
            if (!el.label.value.trim()) return err('Please say what the payment is for.');
            pay = S.otherPayment(mid, Object.assign({ label: el.label.value }, base));
          }
          if (!pay) return err('That didn’t save. Please try again.');
          U.setPref('paym', base.method);
          refresh();
          paidView(card, close, pay, o);
        });
      }, { focus: false });
  }
  function paidView(card, close, pay, o) {
    const m = S.member(pay.mid);
    const line = pay.kind === 'plan' ? first(m.name) + '’s ' + m.planName + ' plan is valid till ' + dateY(m.expiry) + '.' : pay.label + ', ' + m.name + '.';
    $('#modalTitle', card).textContent = 'Payment saved';
    $('.modal-body', card).innerHTML = '<div class="ok-wrap">' + OK + '<b class="ok-t">' + money(pay.amount) + ' saved</b><p class="muted">' + esc(line) + '</p>' +
      '<div class="ok-acts col"><button class="btn wa" type="button" data-ok="receipt">' + icon('chat') + ' Send receipt on WhatsApp</button>' +
      (o.thenCheckIn ? '<button class="btn primary" type="button" data-ok="checkin">' + icon('check') + ' Check in now</button>' : '') +
      '<button class="btn ghost" type="button" data-ok="done">Done</button></div></div>';
    U.burstAt($('.ok-big', card));
    $('.modal-body', card).addEventListener('click', (e) => {
      const b = e.target.closest('[data-ok]');
      if (!b) return;
      if (b.dataset.ok === 'receipt') sendMsg(m, 'receipt', null, { amount: money(pay.amount), item: pay.label });
      if (b.dataset.ok === 'checkin') { close(); doCheckIn(m.id); }
      if (b.dataset.ok === 'done') { if (o.back) o.back(); else close(); }
    });
  }
  function payEditModal(pid, back) {
    const p = S.payment(pid);
    if (!p) return;
    U.modal('Edit payment',
      '<form class="form" id="fPe" novalidate><p class="muted">' + esc(p.name || 'Member') + (p.mid ? ' · ' + p.mid : '') + '</p>' +
        '<label class="fld"><span>For</span><input name="label" maxlength="60" value="' + esc(p.label) + '"></label>' +
        '<div class="two"><label class="fld"><span>Amount (₹)</span><input name="amount" inputmode="numeric" maxlength="7" value="' + p.amount + '"></label><label class="fld"><span>Paid on</span><input type="date" name="day" value="' + S.iso(p.t) + '"></label></div>' +
        '<div class="fld"><span>Paid by</span>' + seg('method', METHOD_OPTS, p.method) + '</div>' +
        '<label class="fld"><span>Note</span><input name="note" maxlength="120" value="' + esc(p.note) + '"></label>' +
        (p.kind === 'plan' ? '<p class="fine">Editing or deleting this doesn’t change the member’s plan dates. Use Edit details on the member for that.</p>' : '') +
        '<p class="err" id="peErr" role="alert"></p>' +
        '<div class="modal-actions"><button class="btn ghost red-t" type="button" id="peDel">' + icon('trash') + ' Delete</button><button class="btn ghost" type="button" id="peBack">Cancel</button><button class="btn primary" type="submit">Save</button></div></form>',
      (card, close) => {
        const f = $('#fPe', card), el = f.elements;
        const done = () => { refresh(); if (back) back(); else close(); };
        $('#peBack', card).addEventListener('click', () => { if (back) back(); else close(); });
        $('#peDel', card).addEventListener('click', () => U.confirm({ title: 'Delete this payment?', text: esc(money(p.amount) + ' · ' + p.label + ' · ' + dateY(p.t)) + '. It’s removed from your totals.', ok: 'Delete payment', danger: true, onOk: () => { S.deletePayment(pid); U.toast('Payment deleted'); refresh(); if (back) back(); } }));
        f.addEventListener('submit', (e) => {
          e.preventDefault();
          const amount = S.int(el.amount.value), day = S.fromIso(el.day.value);
          if (!(amount >= 0)) { $('#peErr', card).textContent = 'Please type the amount, in rupees.'; return; }
          if (day == null) { $('#peErr', card).textContent = 'Please choose the date.'; return; }
          S.updatePayment(pid, { label: el.label.value, amount, day, method: ($('input[name=method]:checked', card) || {}).value, note: el.note.value });
          U.toast('Payment updated');
          done();
        });
      }, { focus: false });
  }

  /* ---------- Enquiries ---------- */
  function leadsView() {
    const ls = S.state.leads, c = {};
    STAGES.forEach(([k]) => { c[k] = ls.filter((l) => l.stage === k).length; });
    const list = ls.filter((l) => l.stage === vs.leadF).sort((a, b) => (vs.leadF === 'trial' ? (a.trialAt || 0) - (b.trialAt || 0) : b.t - a.t));
    const hint = { new: 'Reply the same day and offer a free trial.', trial: 'After the trial, ask how it went and offer a plan.', joined: 'Enquiries that became members.', lost: 'People who said no. Try again in a month or two.' };
    return head('Enquiries', 'People who asked about joining', btn('addLead', 'Add enquiry', 'plus', 'primary')) +
      '<div class="chips">' + STAGES.map(([k, l]) => '<button class="chip' + (vs.leadF === k ? ' on' : '') + '" type="button" data-act="leadF" data-f="' + k + '" aria-pressed="' + (vs.leadF === k) + '">' + l + ' <span>' + c[k] + '</span></button>').join('') + '</div>' +
      '<p class="hint">' + hint[vs.leadF] + '</p>' +
      (list.length ? '<div class="rows">' + list.map((l, i) => leadRow(l, Math.min(i, 12), leadActs(l))).join('') + '</div>' :
        empty('inbox', vs.leadF === 'new' ? 'When someone calls, walks in or messages about joining, add them here so nobody is forgotten.' : 'Nobody here yet.', vs.leadF === 'new' ? btn('addLead', 'Add enquiry', 'plus', 'primary') : ''));
  }
  function leadRow(l, i, acts) {
    const by = l.ref && S.member(l.ref);
    let sub = (by ? 'Friend of ' + esc(by.name) : esc(l.source)) + ' · ' + U.ago(l.t);
    if (l.stage === 'trial' && l.trialAt) sub = 'Trial ' + (S.sod(l.trialAt) === S.sod(Date.now()) ? 'today' : date(l.trialAt, { weekday: 'short', day: 'numeric', month: 'short' })) + ' at ' + time(l.trialAt);
    if (l.stage === 'new' && l.contacted) sub += ' · replied ' + U.ago(l.contacted);
    if (l.note) sub += ' · ' + esc(l.note);
    return '<div class="lrow" style="--i:' + (i || 0) + '" data-lid="' + l.id + '"><button class="lrow-main" type="button" data-act="lead">' + av(l.name) + '<span class="who"><b>' + esc(l.name) + '</b><small>' + sub + '</small></span></button>' + (acts ? '<div class="acts">' + acts + '</div>' : '') + '</div>';
  }
  function leadActs(l) {
    if (l.stage === 'new') return callBtn(l.phone) + btn('lwa', 'WhatsApp', 'chat', 'wa', ' data-msg="enquiry"') + btn('ltrial', 'Book trial', 'calendar');
    if (l.stage === 'trial') return callBtn(l.phone) + btn('ljoin', 'Joined', 'userPlus', 'primary');
    if (l.stage === 'joined') return l.mid && S.member(l.mid) ? btn('lmember', 'Open member', 'user') : '';
    return btn('lback', 'Move to new', 'undo');
  }
  function leadModal(id) {
    const l = S.lead(id);
    if (!l) return;
    const stage = STAGES.find((s) => s[0] === l.stage)[1], by = l.ref && S.member(l.ref);
    U.modal(l.name,
      '<p class="muted">' + esc(l.phone || 'No phone') + ' · ' + (by ? 'Friend of ' + esc(by.name) : esc(l.source)) + ' · added ' + U.ago(l.t) + '</p>' +
      '<dl class="facts"><div><dt>Stage</dt><dd>' + stage + '</dd></div><div><dt>Trial</dt><dd>' + (l.trialAt ? date(l.trialAt, { weekday: 'short', day: 'numeric', month: 'short' }) + ', ' + time(l.trialAt) : '—') + '</dd></div>' +
      '<div><dt>Last reply</dt><dd>' + (l.contacted ? U.ago(l.contacted) : 'Not yet') + '</dd></div><div><dt>Note</dt><dd>' + esc(l.note || '—') + '</dd></div></dl>' +
      '<div class="pf-acts">' + (ex() || !S.waNum(l.phone) ? '<button class="btn" type="button" data-la="nocall">' + icon('phone') + ' Call</button>' : '<a class="btn" href="tel:+' + S.waNum(l.phone) + '" data-la="call">' + icon('phone') + ' Call</a>') +
        '<button class="btn wa" type="button" data-la="wa">' + icon('chat') + ' WhatsApp</button>' +
        (l.stage === 'joined' ? '' : '<button class="btn" type="button" data-la="trial">' + icon('calendar') + ' ' + (l.trialAt ? 'Change trial' : 'Book trial') + '</button><button class="btn primary" type="button" data-la="join">' + icon('userPlus') + ' Joined</button>') + '</div>' +
      '<div class="pf-more">' + (l.stage === 'lost' || l.stage === 'joined' ? '' : '<button class="btn sm ghost" type="button" data-la="lost">' + icon('x') + ' Not interested</button>') +
        (l.stage === 'new' ? '' : '<button class="btn sm ghost" type="button" data-la="back">' + icon('undo') + ' Move to new</button>') +
        '<button class="btn sm ghost" type="button" data-la="goal">' + icon('target') + ' Goal plan</button>' +
        '<button class="btn sm ghost" type="button" data-la="edit">' + icon('edit') + ' Edit</button><button class="btn sm danger" type="button" data-la="del">' + icon('trash') + ' Delete</button></div>',
      (card, close) => card.addEventListener('click', (e) => {
        const b = e.target.closest('[data-la]');
        if (!b) return;
        switch (b.dataset.la) {
          case 'call': S.leadContacted(id); refresh(); break;
          case 'nocall': U.toast(ex() ? 'Example enquiry: there’s no real number to call' : 'No phone number saved', 'warn'); break;
          case 'wa': sendLeadMsg(l, l.stage === 'trial' ? 'trial' : 'enquiry', () => { S.leadContacted(id); refresh(); }); break;
          case 'trial': trialModal(id); break;
          case 'join': addModal({ name: l.name, phone: l.phone, leadId: id, ref: l.ref }); break;
          case 'goal': goalModal('l', id, () => leadModal(id)); break;
          case 'lost': S.setLeadStage(id, 'lost'); U.toast(first(l.name) + ' moved to Not interested'); refresh(); close(); break;
          case 'back': S.setLeadStage(id, 'new'); refresh(); close(); break;
          case 'edit': leadForm(id); break;
          case 'del': U.confirm({ title: 'Delete this enquiry?', text: esc(l.name) + ' is removed from your enquiries.', ok: 'Delete', danger: true, onOk: () => { S.deleteLead(id); refresh(); } }); break;
        }
      }), { focus: false, cls: 'sheet' });
  }
  function leadForm(id) {
    const l = id ? S.lead(id) : { name: '', phone: '', source: 'Walk-in', note: '', ref: '' };
    U.modal(id ? 'Edit enquiry' : 'Add an enquiry',
      '<form class="form" id="fLead" novalidate><div class="two"><label class="fld"><span>Name</span><input name="name" maxlength="60" value="' + esc(l.name) + '"></label>' +
        '<label class="fld"><span>Mobile number</span><input name="phone" type="tel" inputmode="tel" maxlength="16" value="' + esc(l.phone) + '"></label></div>' +
        '<div class="fld"><span>How did they find you?</span>' + seg('source', S.SOURCES.map((s) => [s, s]), l.source) + '</div>' +
        '<div class="fld" id="lfRefF"' + (l.source === 'Friend' ? '' : ' hidden') + '><span>Which member sent them? (optional)</span><div id="lfRef"></div></div>' +
        '<label class="fld"><span>Note (optional)</span><input name="note" maxlength="120" value="' + esc(l.note) + '" placeholder="e.g. wants morning batch, asked about PT"></label>' +
        '<p class="err" id="lfErr" role="alert"></p><div class="modal-actions"><button class="btn ghost" type="button" data-close>Cancel</button><button class="btn primary" type="submit">' + (id ? 'Save' : 'Add enquiry') + '</button></div></form>',
      (card, close) => {
        const f = $('#fLead', card), el = f.elements;
        const getRef = refPicker($('#lfRef', card), l.ref);
        const src = () => ($('input[name=source]:checked', card) || {}).value || 'Other';
        f.addEventListener('change', (e) => { if (e.target.name === 'source') $('#lfRefF', card).hidden = src() !== 'Friend'; });
        f.addEventListener('submit', (e) => {
          e.preventDefault();
          if (!el.name.value.trim()) { $('#lfErr', card).textContent = 'Please type their name.'; return; }
          if (el.phone.value.trim() && !S.validPhone(el.phone.value)) { $('#lfErr', card).textContent = 'That number looks too short. Use 10 digits.'; return; }
          const o = { name: el.name.value, phone: el.phone.value, source: src(), note: el.note.value, ref: src() === 'Friend' ? getRef() : '' };
          if (id) { S.updateLead(id, o); refresh(); leadModal(id); return; }
          const nl = S.addLead(o);
          vs.leadF = 'new';
          refresh();
          close();
          U.toast(first(nl.name) + ' added to enquiries', 'ok', nl.phone ? { label: 'Message', fn: () => sendLeadMsg(nl, 'enquiry', () => { S.leadContacted(nl.id); refresh(); }) } : null);
        });
      }, { focus: true });
  }
  function trialModal(id) {
    const l = S.lead(id);
    const t0 = l.trialAt || S.addDays(S.sod(Date.now()), 1) + 18 * 36e5;
    const d0 = new Date(t0), two = (n) => (n < 10 ? '0' : '') + n;
    U.modal('Book a free trial', '<p class="muted">For ' + esc(l.name) + '.</p><form class="form" id="fTrial" novalidate><div class="two"><label class="fld"><span>Day</span><input type="date" name="day" value="' + S.iso(t0) + '"></label>' +
      '<label class="fld"><span>Time</span><input type="time" name="time" value="' + two(d0.getHours()) + ':' + two(d0.getMinutes()) + '"></label></div><p class="err" id="trErr" role="alert"></p>' +
      '<div class="modal-actions"><button class="btn ghost" type="button" data-close>Cancel</button><button class="btn primary" type="submit">Book trial</button></div></form>',
      (card) => {
        const f = $('#fTrial', card), el = f.elements;
        f.addEventListener('submit', (e) => {
          e.preventDefault();
          const d = S.fromIso(el.day.value), tm = /^(\d{1,2}):(\d{2})$/.exec(el.time.value);
          if (d == null || !tm) { $('#trErr', card).textContent = 'Please choose a day and time.'; return; }
          S.bookTrial(id, d + (+tm[1]) * 36e5 + (+tm[2]) * 6e4);
          refresh();
          U.toast('Trial booked');
          sendLeadMsg(S.lead(id), 'trial', () => { S.leadContacted(id); refresh(); });
        });
      }, { focus: false });
  }

  /* ---------- Money ---------- */
  function moneyView() {
    const now = new Date(), nowK = now.getFullYear() * 12 + now.getMonth();
    if (vs.mon == null || vs.mon > nowK) vs.mon = nowK;
    const y = Math.floor(vs.mon / 12), mo = vs.mon % 12;
    const d = S.moneyFor(y, mo), hist = S.monthsBack(y, mo, 6);
    const top = Math.max(1, ...hist.map((h) => h.total));
    const label = new Date(y, mo, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
    const tiles = [['Collected', money(d.total), plural(d.count, 'payment')], ['Cash', money(d.by.cash), ''], ['UPI', money(d.by.upi), ''], ['Card and bank', money(d.by.card + d.by.bank), '']];
    return head('Money', 'Every payment you record, by month', btn('pay', 'Record payment', 'plus', 'primary')) +
      '<div class="mon-bar"><button class="icon-btn" type="button" data-act="monPrev" aria-label="Previous month">' + icon('back') + '</button><b>' + label + '</b><button class="icon-btn" type="button" data-act="monNext" aria-label="Next month"' + (vs.mon >= nowK ? ' disabled' : '') + '>' + icon('chev') + '</button></div>' +
      '<div class="tiles">' + tiles.map((t, i) => '<div class="tile' + (i === 0 ? ' hi' : '') + '"><small>' + t[0] + '</small><b>' + t[1] + '</b>' + (t[2] ? '<em>' + t[2] + '</em>' : '') + '</div>').join('') + '</div>' +
      '<div class="cols"><section class="card"><div class="card-h"><h3>Last 6 months</h3><small><i class="key pl"></i> Plans <i class="key ad"></i> Extras and other</small></div>' +
        '<div class="mbars">' + hist.map((h) => { const k = h.y * 12 + h.m; return '<button class="mb' + (k === vs.mon ? ' on' : '') + '" type="button" data-act="monSel" data-k="' + k + '" aria-label="' + h.label + ': ' + money(h.total) + '"><span class="mb-v">' + U.moneyShort(h.total) + '</span><span class="mb-t"><i class="mb-bar" style="--h:' + (h.total / top * 100).toFixed(1) + '%"><i class="ad" style="--p:' + (h.total ? h.addon / h.total * 100 : 0).toFixed(1) + '%"></i></i></span><span class="mb-l">' + h.label + '</span></button>'; }).join('') + '</div></section>' +
        '<section class="card"><div class="card-h"><h3>By type</h3></div><dl class="facts one">' +
          '<div><dt>Plans</dt><dd>' + money(d.kinds.plan) + '</dd></div><div><dt>Extras</dt><dd>' + money(d.kinds.addon) + '</dd></div><div><dt>Other</dt><dd>' + money(d.kinds.other) + '</dd></div></dl>' +
          (d.count ? '<button class="btn ghost sm" type="button" data-act="csv">' + icon('download') + ' Download ' + new Date(y, mo, 1).toLocaleDateString('en-IN', { month: 'short' }) + ' as a spreadsheet</button>' : '') + '</section></div>' +
      '<section class="card"><div class="card-h"><h3>Payments in ' + new Date(y, mo, 1).toLocaleDateString('en-IN', { month: 'long' }) + '</h3><small>Tap one to change or delete it</small></div>' +
        (d.list.length ? '<div class="pay-list">' + d.list.map((p) => '<button class="pay-row" type="button" data-act="payEdit" data-pid="' + p.id + '"><span><b>' + esc(p.name || '—') + '</b><small>' + esc(p.label) + ' · ' + date(p.t) + ' · ' + (S.METHODS[p.method] || p.method) + '</small></span><em>' + money(p.amount) + '</em></button>').join('') + '</div>'
          : empty('wallet', 'No payments recorded in ' + label + '.', vs.mon === nowK ? btn('pay', 'Record a payment', 'plus', 'primary') : '')) + '</section>';
  }

  /* ---------- Settings ---------- */
  function settingsView() {
    const st = S.state, g = st.gym, R = st.rules;
    const jump = [['set-gym', 'Gym'], ['set-plans', 'Plans'], ['set-addons', 'Extras'], ['set-rules', 'Reminders'], ['set-refer', 'Referrals'], ['set-msgs', 'Messages'], ['set-pin', 'PIN'], ['set-backup', 'Backup']];
    const planRows = S.plans(true).map((p) => setRow(p.name, plural(p.months, 'month') + ' · ' + money(p.price) + (S.saving(p) ? ' · saves ' + money(S.saving(p)) : ''), 'plan', p.id, p.active)).join('');
    const addonRows = st.addons.map((a) => setRow(a.name, S.CATS[a.cat] + ' · ' + money(a.price) + S.UNITS[a.unit], 'addon', a.id, a.active)).join('');
    const num = (n, v, lo, hi) => '<input class="num" name="' + n + '" type="number" inputmode="numeric" min="' + lo + '" max="' + hi + '" value="' + v + '">';
    return head('Settings', 'Your gym, prices and reminders. Members see new prices the next time you send them their link.') +
      '<nav class="chips jump" aria-label="Settings sections">' + jump.map((j) => '<button class="chip" type="button" data-act="jump" data-to="' + j[0] + '">' + j[1] + '</button>').join('') + '</nav>' +
      setCard('set-gym', 'Gym details', 'Shown to members in their app and in your messages.',
        '<form class="form" id="fGym" novalidate><div class="two"><label class="fld"><span>Gym name</span><input name="name" maxlength="60" value="' + esc(g.name) + '"></label><label class="fld"><span>Area or address</span><input name="area" maxlength="80" value="' + esc(g.area) + '"></label></div>' +
        '<div class="two"><label class="fld"><span>Phone / WhatsApp</span><input name="phone" type="tel" inputmode="tel" maxlength="16" value="' + esc(g.phone) + '"></label><label class="fld"><span>UPI ID for payments</span><input name="upi" maxlength="60" value="' + esc(g.upi) + '" placeholder="e.g. irontemple@okaxis" autocapitalize="off" spellcheck="false"></label></div>' +
        '<div class="two"><label class="fld"><span>Opens at</span><input name="open" type="time" value="' + esc(g.open) + '"></label><label class="fld"><span>Closes at</span><input name="close" type="time" value="' + esc(g.close) + '"></label></div>' +
        '<p class="err" id="gymErr" role="alert"></p><div class="form-foot"><button class="btn primary" type="submit">Save gym details</button></div></form>') +
      setCard('set-plans', 'Plans and prices', 'Switch a plan off to stop offering it. Members already on it keep their dates.',
        '<div class="set-list">' + (planRows || '<p class="muted">No plans yet.</p>') + '</div><button class="btn ghost sm" type="button" data-act="planEdit">' + icon('plus') + ' Add a plan</button>') +
      setCard('set-addons', 'Extras you sell', 'Personal training, diet plans, supplements and more. Members see the ones switched on in their app.',
        '<div class="set-list">' + (addonRows || '<p class="muted">No extras yet.</p>') + '</div><button class="btn ghost sm" type="button" data-act="addonEdit">' + icon('plus') + ' Add an extra</button>') +
      setCard('set-rules', 'Reminders and rules', 'When Gymora asks you to follow up.',
        '<form class="form" id="fRules" novalidate>' +
        '<label class="rule"><span>Ask me to call a member after</span>' + num('awayDays', R.awayDays, 3, 60) + '<span>days without a visit</span></label>' +
        '<label class="rule"><span>Remind members</span>' + num('renewDays', R.renewDays, 1, 30) + '<span>days before their plan ends</span></label>' +
        '<label class="rule"><span>Each member can pause up to</span>' + num('pauseDays', R.pauseDays, 0, 120) + '<span>days a year</span></label>' +
        '<label class="check"><input type="checkbox" name="memberPause"' + (R.memberPause ? ' checked' : '') + '><span>Members can ask for a pause from their app</span></label>' +
        '<div class="form-foot"><button class="btn primary" type="submit">Save reminders</button></div></form>') +
      setCard('set-refer', 'Refer a friend', 'Members invite friends from their app. When a friend joins, choose who sent them in the add-member form, and both get free days. Set 0 for no free days.',
        '<form class="form" id="fRefer" novalidate>' +
        '<label class="rule"><span>The member who referred gets</span>' + num('referDays', R.referDays, 0, 60) + '<span>free days on their plan</span></label>' +
        '<label class="rule"><span>The friend who joins gets</span>' + num('friendDays', R.friendDays, 0, 60) + '<span>free days on their first plan</span></label>' +
        '<div class="form-foot"><button class="btn primary" type="submit">Save referral rewards</button></div></form>') +
      setCard('set-msgs', 'WhatsApp messages', 'The messages Gymora writes for you. Change them to your own words, or write them in Hindi.',
        '<div class="set-list">' + MSG_INFO.map((x) => '<button class="set-row btn-row" type="button" data-act="msgEdit" data-k="' + x[0] + '"><span class="set-main"><b>' + x[1] + (st.msgs[x[0]] ? ' <em class="tag active">Edited</em>' : '') + '</b><small>' + esc(S.msg(x[0])) + '</small></span>' + icon('chev') + '</button>').join('') + '</div>') +
      setCard('set-pin', 'PIN lock', st.pin ? 'On. The app asks for the PIN when it’s opened in a new tab or window.' : 'Off. Set a PIN if staff or members can see this device.',
        '<div class="row-btns">' + (st.pin ? btn('pinSet', 'Change PIN', 'lock') + btn('pinOff', 'Turn off', 'x') + btn('lock', 'Lock now', 'lock') : btn('pinSet', 'Set a PIN', 'lock', 'primary')) + '</div>') +
      setCard('set-backup', 'Backup', 'Everything is saved in this browser on this device. Download a backup every week and keep it somewhere safe, like your email or Google Drive. Restore it to move to a new phone or laptop.',
        '<p class="muted sm">Last backup: <b>' + (st.backupAt ? dateY(st.backupAt) + ' (' + U.ago(st.backupAt) + ')' : 'never') + '</b>' + (S.storageOk ? '' : ' · <span class="red-t">This browser isn’t saving data. Use a normal window, not a private one.</span>') + '</p>' +
        '<div class="row-btns">' + btn('backup', 'Download backup', 'download', 'primary') + btn('restore', 'Restore from a file', 'upload') + '</div>') +
      setCard('set-app', 'Use it like an app', 'Add Gymora to your home screen. In Chrome, tap the ⋮ menu and choose “Add to Home screen”. On an iPhone, tap Share, then “Add to Home Screen”.', '') +
      setCard('set-danger', ex() ? 'Leave the example gym' : 'Start again', ex() ? 'Remove the example gym and set up your own.' : 'Delete every member, payment and setting on this device. Download a backup first if you might need it.',
        '<div class="row-btns">' + (ex() ? btn('leaveExample', 'Set up my own gym', 'arrow', 'primary') : btn('wipe', 'Delete all data on this device', 'trash', 'danger')) + '</div>');
  }
  const setCard = (id, title, sub, body) => '<section class="card set" id="' + id + '"><div class="set-h"><h3>' + title + '</h3><p>' + sub + '</p></div>' + body + '</section>';
  function setRow(name, sub, kind, id, on) {
    return '<div class="set-row' + (on ? '' : ' off') + '"><span class="set-main"><b>' + esc(name) + '</b><small>' + esc(sub) + '</small></span>' +
      '<label class="toggle" title="' + (on ? 'Shown to members' : 'Hidden from members') + '"><input type="checkbox" data-act="' + kind + 'On" data-id="' + id + '"' + (on ? ' checked' : '') + ' aria-label="Offer ' + esc(name) + '"><span></span></label>' +
      '<button class="icon-btn" type="button" data-act="' + kind + 'Edit" data-id="' + id + '" aria-label="Edit ' + esc(name) + '">' + icon('edit') + '</button></div>';
  }
  function planEditModal(id) {
    const p = id ? S.plan(id) : { name: '', months: 1, price: '' };
    const used = id ? S.state.members.filter((m) => m.plan === id).length : 0;
    U.modal(id ? 'Edit plan' : 'Add a plan',
      '<form class="form" id="fPlan" novalidate><label class="fld"><span>Plan name</span><input name="name" maxlength="40" value="' + esc(p.name) + '" placeholder="e.g. Quarterly, Couple plan, Student plan"></label>' +
        '<div class="two"><label class="fld"><span>Length in months</span><select name="months">' + monthOpts(p.months) + '</select></label><label class="fld"><span>Price (₹)</span><input name="price" inputmode="numeric" maxlength="7" value="' + esc(p.price) + '"></label></div>' +
        (used ? '<p class="fine">' + plural(used, 'member') + ' on this plan. A new price applies from their next renewal.</p>' : '') +
        '<p class="err" id="plErr" role="alert"></p><div class="modal-actions">' + (id ? '<button class="btn ghost red-t" type="button" id="plDel">' + icon('trash') + ' Delete</button>' : '') + '<button class="btn ghost" type="button" data-close>Cancel</button><button class="btn primary" type="submit">Save plan</button></div></form>',
      (card, close) => {
        const f = $('#fPlan', card), el = f.elements;
        if (id) $('#plDel', card).addEventListener('click', () => U.confirm({ title: 'Delete the ' + p.name + ' plan?', text: used ? plural(used, 'member') + ' on it keep their dates and the plan name. You could switch it off instead.' : 'It’s removed from your plans.', ok: 'Delete plan', danger: true, onOk: () => { S.deletePlan(id); U.toast('Plan deleted'); refresh(); } }));
        f.addEventListener('submit', (e) => {
          e.preventDefault();
          const price = S.int(el.price.value);
          if (!el.name.value.trim()) { $('#plErr', card).textContent = 'Please give the plan a name.'; return; }
          if (!(price > 0)) { $('#plErr', card).textContent = 'Please type the price in rupees.'; return; }
          S.savePlan({ id, name: el.name.value, months: el.months.value, price });
          U.toast('Plan saved'); refresh(); close();
        });
      }, { focus: true });
  }
  function addonEditModal(id) {
    const a = id ? S.addon(id) : { name: '', cat: 'training', price: '', unit: 'month', blurb: '' };
    U.modal(id ? 'Edit extra' : 'Add an extra',
      '<form class="form" id="fAddon" novalidate><label class="fld"><span>Name</span><input name="name" maxlength="40" value="' + esc(a.name) + '" placeholder="e.g. Personal training"></label>' +
        '<div class="fld"><span>Type</span>' + seg('cat', Object.keys(S.CATS).map((k) => [k, S.CATS[k]]), a.cat) + '</div>' +
        '<div class="two"><label class="fld"><span>Price (₹)</span><input name="price" inputmode="numeric" maxlength="7" value="' + esc(a.price) + '"></label><label class="fld"><span>Charged</span><select name="unit"><option value="month"' + (a.unit === 'month' ? ' selected' : '') + '>Per month</option><option value="session"' + (a.unit === 'session' ? ' selected' : '') + '>Per session</option><option value="once"' + (a.unit === 'once' ? ' selected' : '') + '>One time</option></select></label></div>' +
        '<label class="fld"><span>Short description for members</span><input name="blurb" maxlength="70" value="' + esc(a.blurb) + '" placeholder="e.g. 12 one-on-one sessions a month"></label>' +
        '<p class="err" id="aoErr" role="alert"></p><div class="modal-actions">' + (id ? '<button class="btn ghost red-t" type="button" id="aoDel">' + icon('trash') + ' Delete</button>' : '') + '<button class="btn ghost" type="button" data-close>Cancel</button><button class="btn primary" type="submit">Save extra</button></div></form>',
      (card, close) => {
        const f = $('#fAddon', card), el = f.elements;
        if (id) $('#aoDel', card).addEventListener('click', () => U.confirm({ title: 'Delete ' + a.name + '?', text: 'It’s removed from your extras. Past payments stay in Money.', ok: 'Delete extra', danger: true, onOk: () => { S.deleteAddon(id); U.toast('Extra deleted'); refresh(); } }));
        f.addEventListener('submit', (e) => {
          e.preventDefault();
          const price = S.int(el.price.value);
          if (!el.name.value.trim()) { $('#aoErr', card).textContent = 'Please give it a name.'; return; }
          if (!(price > 0)) { $('#aoErr', card).textContent = 'Please type the price in rupees.'; return; }
          S.saveAddon({ id, name: el.name.value, cat: ($('input[name=cat]:checked', card) || {}).value, price, unit: el.unit.value, blurb: el.blurb.value, active: id ? undefined : true });
          U.toast('Extra saved'); refresh(); close();
        });
      }, { focus: true });
  }
  function msgEditModal(k) {
    const info = MSG_INFO.find((x) => x[0] === k);
    const g = S.state.gym;
    const sample = { name: 'Aarav', gym: g.name, days: S.state.rules.awayDays + 2, date: dateY(S.addDays(Date.now(), 40)), plan: (S.plans()[0] || { name: 'Monthly' }).name, amount: money(3300), item: 'Quarterly plan', link: S.appUrl() + '#pass=…', price: money(S.lowestPrice()), time: date(S.addDays(Date.now(), 1), { weekday: 'short', day: 'numeric', month: 'short' }) + ', 6:00 pm', friend: 'Rahul', free: S.state.rules.referDays || 7 };
    U.modal(info[1] + ' message',
      '<p class="muted">' + info[2] + '. Words in {curly brackets} are filled in for each person. Tap one to add it.</p>' +
      '<textarea id="meText" rows="5" maxlength="700">' + esc(S.msg(k)) + '</textarea>' +
      '<div class="var-chips">' + MSG_VARS[k].map((v) => '<button class="chip" type="button" data-var="' + v + '" title="' + VARS[v] + '">{' + v + '}</button>').join('') + '</div>' +
      '<p class="lbl">How it will look</p><div class="bubble-prev" id="mePrev"></div>' +
      '<div class="modal-actions"><button class="btn ghost" type="button" id="meReset">Use the original</button><button class="btn primary" type="button" id="meSave">Save message</button></div>',
      (card, close) => {
        const ta = $('#meText', card), prev = $('#mePrev', card);
        const upd = () => { prev.textContent = S.fill(k, sample, ta.value); };
        ta.addEventListener('input', upd);
        upd();
        $('.var-chips', card).addEventListener('click', (e) => {
          const b = e.target.closest('[data-var]');
          if (!b) return;
          const s = ta.selectionStart == null ? ta.value.length : ta.selectionStart, ins = '{' + b.dataset.var + '}';
          ta.value = ta.value.slice(0, s) + ins + ta.value.slice(ta.selectionEnd == null ? s : ta.selectionEnd);
          ta.focus(); ta.selectionStart = ta.selectionEnd = s + ins.length;
          upd();
        });
        $('#meReset', card).addEventListener('click', () => { ta.value = S.DEFAULT_MSGS[k]; upd(); });
        $('#meSave', card).addEventListener('click', () => { S.saveMsg(k, ta.value); U.toast('Message saved'); refresh(); close(); });
      }, { focus: false });
  }
  function pinModal() {
    U.modal(S.state.pin ? 'Change your PIN' : 'Set a PIN',
      '<p class="muted">Gymora will ask for this 4-digit PIN when it’s opened. Keep it somewhere safe: it can’t be recovered.</p>' +
      '<form class="form" id="fPin" novalidate><div class="two"><label class="fld"><span>New PIN</span><input name="a" type="password" inputmode="numeric" maxlength="4" autocomplete="new-password"></label>' +
      '<label class="fld"><span>Type it again</span><input name="b" type="password" inputmode="numeric" maxlength="4" autocomplete="new-password"></label></div>' +
      '<p class="err" id="pnErr" role="alert"></p><div class="modal-actions"><button class="btn ghost" type="button" data-close>Cancel</button><button class="btn primary" type="submit">Save PIN</button></div></form>',
      (card, close) => {
        const f = $('#fPin', card), el = f.elements;
        f.addEventListener('submit', (e) => {
          e.preventDefault();
          if (!/^\d{4}$/.test(el.a.value)) { $('#pnErr', card).textContent = 'The PIN must be 4 digits.'; return; }
          if (el.a.value !== el.b.value) { $('#pnErr', card).textContent = 'The two PINs don’t match.'; return; }
          S.setPin(el.a.value); setUnlocked(true);
          U.toast('PIN saved'); close(); draw();
        });
      }, { focus: true });
  }
  const NO_DL = 'Downloads are blocked in this window. Open Gymora in its own browser tab to download.';
  function backup() {
    const name = 'gymora-backup-' + S.iso(Date.now()) + '.json';
    if (U.download(name, S.exportData(), 'application/json')) { S.markBackup(); U.toast('Backup downloaded: ' + name); }
    else U.toast(NO_DL, 'warn');
    refresh();
  }
  function restore(fromWizard) {
    U.pickFile('.json,application/json', (text) => {
      const run = () => {
        const r = S.importData(text);
        if (!r.ok) { U.toast(r.why, 'warn'); return; }
        wiz = null; setUnlocked(true); sec = 'today'; U.setPref('osec', 'today');
        draw();
        U.toast('Backup restored: ' + plural(r.members, 'member'));
      };
      if (fromWizard) run();
      else U.confirm({ title: 'Restore this backup?', text: 'Everything on this device is replaced by what’s in the backup file.', ok: 'Restore', danger: true, onOk: run });
    });
  }
  function startOver() {
    S.wipe();
    wiz = null; setUnlocked(false); sec = 'today'; U.setPref('osec', 'today'); U.setPref('chkHide', '');
    draw();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  /* ---------- events ---------- */
  function onClick(e) {
    const t = e.target;
    const s = t.closest('[data-sec]');
    if (s) { go(s.dataset.sec); return; }
    const b = t.closest('[data-act]');
    if (!b || b.tagName === 'INPUT') return;
    const r = b.closest('[data-mid]'), mid = b.dataset.mid || (r && r.dataset.mid);
    const lr = b.closest('[data-lid]'), lid = lr && lr.dataset.lid;
    const m = mid && S.member(mid), l = lid && S.lead(lid);
    switch (b.dataset.act) {
      // setup and lock
      case 'wizNext': wiz.step++; draw(); window.scrollTo({ top: 0, behavior: 'instant' }); break;
      case 'wizBack': { const f = $('#wizForm', host); if (f && wiz.step === 2) wiz.plans = readPlans(f); wiz.step--; draw(); break; }
      case 'wizExample': S.loadExample(); wiz = null; setUnlocked(true); sec = 'today'; U.setPref('osec', 'today'); draw(); U.toast('This is an example gym. Try anything.'); break;
      case 'wizRestore': restore(true); break;
      case 'wizAddPlan': { const f = $('#wizForm', host); wiz.plans = readPlans(f).concat([{ name: '', months: 1, price: '' }]); draw(); const ins = $$('.pe-row [name=pn]', host); if (ins.length) ins[ins.length - 1].focus(); break; }
      case 'wizDelPlan': { const f = $('#wizForm', host), i = +b.closest('.pe-row').dataset.i; wiz.plans = readPlans(f).filter((x, k) => k !== i); draw(); break; }
      case 'forgotPin': U.modal('Forgot the PIN?', '<p class="muted">For your security the PIN can’t be shown or reset. You can delete the data on this device and then restore your latest backup file.</p><div class="modal-actions"><button class="btn ghost" type="button" data-close>Cancel</button><button class="btn red" type="button" id="fpGo">Delete data on this device</button></div>',
        (card, close) => $('#fpGo', card).addEventListener('click', () => { close(); U.confirm({ title: 'Delete all data on this device?', text: 'This can’t be undone. You can restore a backup file afterwards.', ok: 'Delete everything', danger: true, onOk: startOver }); }), { focus: false }); break;
      case 'lock': setUnlocked(false); draw(); break;
      // navigation
      case 'go': go(b.dataset.to); break;
      case 'jump': { const el = document.getElementById(b.dataset.to); if (el) el.scrollIntoView({ behavior: U.reduced() ? 'auto' : 'smooth', block: 'start' }); break; }
      case 'hideChk': U.setPref('chkHide', '1'); refresh(); break;
      // members
      case 'open': if (m) profile(mid); break;
      case 'add': addModal(); break;
      case 'ci': doCheckIn(mid, false, () => { const q = $('#ciQ', host); if (q) { q.value = ''; if (window.matchMedia && matchMedia('(hover: hover)').matches) q.focus(); } }); break;
      case 'ciAdd': { const q = $('#ciQ', host), v = q ? q.value.trim() : ''; addModal(/\d{6,}/.test(v) ? { phone: v } : { name: v }); break; }
      case 'todayLog': todayLogModal(); break;
      case 'call': { const who = m || l; if (who) U.toast('Calling ' + who.name + ' · ' + who.phone); if (l) { S.leadContacted(lid); refresh(); } break; }
      case 'exCall': U.toast('This is the example gym, so there’s no real number to call', 'warn'); break;
      case 'noPhone': U.toast('No phone number saved', 'warn'); break;
      case 'wa': {
        if (!m) break;
        const k = b.dataset.msg;
        sendMsg(m, k, () => {
          if (k === 'missed') S.setContacted(mid, true);
          if (k === 'renew') S.setReminded(mid);
          if (k === 'bday') S.setWished(mid, new Date(fx.nextBday(m)).getFullYear());
          refresh();
        });
        break;
      }
      case 'called': S.setContacted(mid, true); U.toast(first(m.name) + ' marked as called', 'ok', { label: 'Undo', fn: () => { S.setContacted(mid, false); refresh(); } }); refresh(); break;
      case 'reminded': S.setReminded(mid); U.toast(first(m.name) + ' marked as reminded', 'ok', { label: 'Undo', fn: () => { S.setReminded(mid, false); refresh(); } }); refresh(); break;
      case 'renew': payModal({ mid, kind: 'plan' }); break;
      case 'memF': vs.memF = b.dataset.f; vs.memN = 50; refresh(); break;
      case 'more': vs.memN += 100; refresh(); break;
      // enquiries
      case 'addLead': leadForm(); break;
      case 'lead': if (l) leadModal(lid); break;
      case 'leadF': vs.leadF = b.dataset.f; paint(false); break;
      case 'lwa': if (l) sendLeadMsg(l, b.dataset.msg || 'enquiry', () => { S.leadContacted(lid); refresh(); }); break;
      case 'ltrial': if (l) trialModal(lid); break;
      case 'ljoin': if (l) addModal({ name: l.name, phone: l.phone, leadId: lid, ref: l.ref }); break;
      case 'lback': S.setLeadStage(lid, 'new'); refresh(); break;
      case 'lmember': if (l && l.mid) profile(l.mid); break;
      // money
      case 'pay': payModal({ kind: 'plan' }); break;
      case 'payEdit': payEditModal(b.dataset.pid); break;
      case 'monPrev': vs.mon--; paint(false); break;
      case 'monNext': vs.mon++; paint(false); break;
      case 'monSel': vs.mon = +b.dataset.k; paint(false); break;
      case 'csv': {
        const y = Math.floor(vs.mon / 12), mo = vs.mon % 12;
        const ok = U.download('gymora-payments-' + y + '-' + String(mo + 1).padStart(2, '0') + '.csv', '﻿' + S.csv(y, mo), 'text/csv');
        U.toast(ok ? 'Spreadsheet downloaded' : NO_DL, ok ? 'ok' : 'warn');
        break;
      }
      // settings
      case 'planEdit': planEditModal(b.dataset.id); break;
      case 'addonEdit': addonEditModal(b.dataset.id); break;
      case 'msgEdit': msgEditModal(b.dataset.k); break;
      case 'pinSet': pinModal(); break;
      case 'pinOff': U.confirm({ title: 'Turn off the PIN?', text: 'Anyone with this device can then open the app.', ok: 'Turn off', onOk: () => { S.setPin(''); U.toast('PIN turned off'); draw(); } }); break;
      case 'backup': backup(); break;
      case 'restore': restore(false); break;
      case 'wipe': U.confirm({ title: 'Delete all data on this device?', text: 'Every member, payment, enquiry and setting is removed. This can’t be undone. Download a backup first if you might need it.', ok: 'Delete everything', danger: true, onOk: startOver }); break;
      case 'leaveExample': U.confirm({ title: 'Leave the example gym?', text: 'The example members and payments are removed, and you can set up your own gym.', ok: 'Set up my own gym', onOk: startOver }); break;
    }
  }
  function onChange(e) {
    const t = e.target;
    if (t.dataset.act === 'planOn') { S.setPlanActive(t.dataset.id, t.checked); U.toast(t.checked ? 'Plan switched on' : 'Plan switched off. Members won’t see it.'); paint(false); }
    if (t.dataset.act === 'addonOn') { S.setAddonActive(t.dataset.id, t.checked); U.toast(t.checked ? 'Extra switched on' : 'Extra switched off. Members won’t see it.'); paint(false); }
  }
  function onInput(e) {
    const t = e.target;
    if (t.id === 'ciQ') ciRender();
    if (t.id === 'memQ') { vs.memQ = t.value; vs.memN = 50; $('#memList', host).innerHTML = memRows(); }
    if (t.id === 'pinIn') {
      t.value = t.value.replace(/\D/g, '').slice(0, 4);
      if (t.value.length < 4) { $('#pinErr', host).textContent = ''; return; }
      if (t.value === S.state.pin) { setUnlocked(true); draw(); return; }
      $('#pinErr', host).textContent = 'That PIN isn’t right. Try again.';
      t.value = '';
      t.classList.remove('shake'); void t.offsetWidth; t.classList.add('shake');
    }
  }
  function onKey(e) {
    if (e.key !== 'Enter' || e.target.id !== 'ciQ') return;
    e.preventDefault();
    const list = S.search(e.target.value);
    if (list.length === 1) { const inp = e.target; doCheckIn(list[0].id, false, () => { inp.value = ''; ciRender(); }); }
    else if (list.length > 1) U.toast(list.length + ' people match. Tap the right one.', 'warn');
  }
  function onSubmit(e) {
    const f = e.target;
    e.preventDefault();
    if (f.id === 'wizForm') { wizSubmit(f); return; }
    if (f.id === 'fGym') {
      const el = f.elements, err = (t) => { $('#gymErr', host).textContent = t; };
      if (!el.name.value.trim()) return err('The gym needs a name.');
      if (el.phone.value.trim() && !S.validPhone(el.phone.value)) return err('That phone number looks too short.');
      if (el.upi.value.trim() && !UPI_RE.test(el.upi.value.trim())) return err('That doesn’t look like a UPI ID. It should look like name@bank.');
      S.saveGym({ name: el.name.value, area: el.area.value, phone: el.phone.value, upi: el.upi.value, open: el.open.value, close: el.close.value });
      U.toast('Gym details saved');
      draw();
      requestAnimationFrame(() => { const c = document.getElementById('set-gym'); if (c) c.scrollIntoView({ block: 'start' }); });
    }
    if (f.id === 'fRefer') {
      const el = f.elements;
      S.saveRules({ referDays: el.referDays.value, friendDays: el.friendDays.value });
      U.toast('Referral rewards saved');
      paint(false);
      requestAnimationFrame(() => { const c = document.getElementById('set-refer'); if (c) c.scrollIntoView({ block: 'start' }); });
    }
    if (f.id === 'fRules') {
      const el = f.elements;
      S.saveRules({ awayDays: el.awayDays.value, renewDays: el.renewDays.value, pauseDays: el.pauseDays.value, memberPause: el.memberPause.checked });
      U.toast('Reminders saved');
      paint(false);
      requestAnimationFrame(() => { const c = document.getElementById('set-rules'); if (c) c.scrollIntoView({ block: 'start' }); });
    }
  }

  function render(rootEl) {
    rootEl.innerHTML = '<div class="owner view" id="owner"></div>';
    host = $('#owner', rootEl);
    sec = U.pref('osec', 'today');
    if (!VIEWS[sec]) sec = 'today';
    host.addEventListener('click', onClick);
    host.addEventListener('change', onChange);
    host.addEventListener('input', onInput);
    host.addEventListener('keydown', onKey);
    host.addEventListener('submit', onSubmit);
    draw();
    // Another tab changed the data: redraw, unless a form is open here.
    const off = S.subscribe(() => { if (!U.modalOpen()) draw(); });
    return () => { off(); host = null; };
  }

  CB.owner = { render, queueCheckin };
})();
