/* Gymzaro — the owner's app: first-time setup, today's work, members, enquiries, money and settings.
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
  const FILTERS = [['all', 'All'], ['active', 'Active'], ['due', 'Renewal due'], ['expired', 'Expired'], ['away', 'Not coming'], ['paused', 'Paused'], ['owes', 'To collect']];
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
    ['due', 'Money to collect', 'Reminds a member to pay what’s still left'],
    ['winback', 'Invite back', 'For members whose plan ended a while ago'],
    ['review', 'Google review', 'Asks a regular member for a review'],
    ['ptnew', 'Training pack done', 'When a member finishes their training sessions'],
  ];
  const VARS = { name: 'First name', gym: 'Gym name', days: 'Days since last visit', date: 'Plan end date', plan: 'Plan name', amount: 'Amount paid', item: 'What they paid for', link: 'Their app link', price: 'Lowest plan price', time: 'Trial date and time', friend: 'Friend who joined', free: 'Free days given', due: 'Amount still to pay', review: 'Your Google review link', coach: 'Trainer’s name', sessions: 'Sessions in the pack' };
  const MSG_VARS = { missed: ['name', 'gym', 'days', 'date'], renew: ['name', 'gym', 'plan', 'date', 'link'], welcome: ['name', 'gym', 'plan', 'date', 'link'], pass: ['name', 'gym', 'link'], receipt: ['name', 'gym', 'amount', 'item', 'date', 'link'], bday: ['name', 'gym'], enquiry: ['name', 'gym', 'price'], trial: ['name', 'gym', 'time'], refer: ['name', 'gym', 'friend', 'free', 'date', 'link'], due: ['name', 'gym', 'due', 'item', 'link'], winback: ['name', 'gym', 'price'], review: ['name', 'gym', 'review'], ptnew: ['name', 'gym', 'sessions', 'coach'] };
  const EXP_OPTS = Object.keys(S.EXP_CATS).map((k) => [k, S.EXP_CATS[k]]);
  const PT_SIZES = [8, 12, 16, 24];
  const OK = U.okMark;

  let host = null, sec = 'today', unlocked = false, pendingIn = null, wiz = null;
  const vs = { memQ: '', memF: 'all', memN: 50, leadF: 'new', mon: null };

  /* ---------- small builders ---------- */
  const ex = () => !!S.state.example;
  // Whether the gym offers a free trial workout (Settings → Free trials).
  const trialsOn = () => !!S.state.rules.trials;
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
    return Object.assign({
      name: first(m.name), gym: S.state.gym.name, days: fx.absent(m), date: dateY(m.expiry), plan: m.planName, link: S.passLink(m.id), price: money(S.lowestPrice()),
      due: money(fx.due(m)), item: fx.dueFor(m), review: S.state.gym.review, coach: (m.pt && m.pt.coach) || 'your trainer', sessions: m.pt ? m.pt.n : '',
    }, more || {});
  }
  // Sending a message marks that follow-up as done.
  function sent(id, k) {
    const m = S.member(id);
    if (!m) return;
    if (k === 'missed') S.setContacted(id, true);
    if (k === 'renew') S.setReminded(id);
    if (k === 'bday') S.setWished(id, new Date(fx.nextBday(m)).getFullYear());
    if (k === 'due') S.setDueAsked(id);
    if (k === 'winback') S.setWinback(id);
    if (k === 'review') S.setAsked(id);
    if (k === 'ptnew') S.ptSeen(id);
    refresh();
  }
  const ptLine = (m) => fx.ptLeft(m) + ' of ' + plural(m.pt.n, 'session') + ' left' + (m.pt.coach ? ' with ' + m.pt.coach : '');
  // Members checked in today who have training sessions left and none marked yet.
  const ptWaiting = (st) => st.todayLog.map((x) => x.m).filter((m, i, a) => a.indexOf(m) === i && m.pt && fx.ptLeft(m) > 0 && !fx.ptToday(m));
  const dueChk = (id) => '<label class="check due-chk" id="' + id + '" hidden><input type="checkbox" name="due" checked><span></span></label>';
  // "Collect the other ₹600 later": shown when less than the price is paid.
  function dueShow(box, price, typed, on) {
    const paid = S.int(typed);
    box.hidden = !(on && price > 0 && String(typed).trim() !== '' && paid >= 0 && paid < price);
    if (!box.hidden) $('span', box).innerHTML = 'Collect the other <b>' + money(price - paid) + '</b> later<small>Untick if you gave a discount</small>';
    return box.hidden ? 0 : price - paid;
  }
  // The gym's bank details, for a member paying by bank transfer at the desk.
  function bankFacts(amt) {
    const p = S.state.gym.pay;
    if (ex() || !S.payWays().bankOk) return '';
    return '<div class="bank-facts"><dl class="facts one"><div><dt>Name</dt><dd>' + esc(p.holder) + '</dd></div><div><dt>Account number</dt><dd>' + esc(p.account) + '</dd></div><div><dt>IFSC</dt><dd>' + esc(p.ifsc) + (p.bankName ? '<small>' + esc(p.bankName) + '</small>' : '') + '</dd></div></dl>' +
      '<p class="fine">The member sends ' + (amt > 0 ? '<b>' + money(amt) + '</b>' : 'the amount') + ' to this account. Save once the money reaches you.</p></div>';
  }
  const dueLine = (amt, text) => '<p class="due-line">' + icon('rupee') + '<span>' + money(amt) + ' ' + text + '</span></p>';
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
    try { return sessionStorage.getItem('gymzaro-open') === '1'; } catch (e) { return false; }
  }
  function setUnlocked(on) {
    unlocked = on;
    try { if (on) sessionStorage.setItem('gymzaro-open', '1'); else sessionStorage.removeItem('gymzaro-open'); } catch (e) { /* ignore */ }
  }

  /* ---------- drawing ---------- */
  function draw() {
    if (!host) return;
    if (!S.state.setup) { host.innerHTML = wizardView(); focusFirst(); return; }
    if (!isUnlocked()) { host.innerHTML = lockView(); setTimeout(() => { const i = $('#pinIn', host); if (i) i.focus(); }, 60); return; }
    // The gym's Gymzaro plan ended unpaid: only paying (or a backup) is offered.
    CB.plan.kick();
    if (CB.plan.locked()) { host.innerHTML = CB.plan.lockView(); return; }
    host.innerHTML = shell();
    paint(true);
    if (pendingIn) setTimeout(runPending, 30);
    setTimeout(() => { if (host) CB.plan.popups(); }, 500);
  }
  /* The Gymzaro plan changed (a day passed, or Gymzaro confirmed a payment): show it. Returns false when it has to
     wait because a form is open, and it's asked again a minute later. */
  function planChanged() {
    if (!host || !S.state.setup || !isUnlocked()) return true;
    const lockShown = !!$('.plan-lock', host);
    if (CB.plan.locked() !== lockShown) {
      if (U.modalOpen()) return false;
      draw();
      return true;
    }
    if (!lockShown) {
      const b = $('#planBar', host), c = $('#set-plan', host);
      if (b) b.outerHTML = CB.plan.bar();
      if (c) c.outerHTML = planCard();
      CB.plan.popups();
    }
    return true;
  }
  function planCard() {
    const c = CB.plan.card();
    return c ? setCard('set-plan', 'Your Gymzaro plan', c.sub, c.body) : '';
  }
  function focusFirst() {
    if (!window.matchMedia || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    // Only if the owner hasn't already clicked into a box: never move the cursor away from where they're typing.
    setTimeout(() => {
      const f = $('.wiz input:not([type=checkbox])', host), a = document.activeElement;
      if (f && (!a || a === document.body || !host.contains(a))) f.focus();
    }, 60);
  }

  /* A warning at the top when this browser stops saving the gym's data (its storage for Gymzaro has no more room,
     or it's a private window), or when the data has grown close to the most a browser keeps for a site. */
  const BIG = 3600000;
  function saveBar() {
    const none = '<div id="saveBar" hidden></div>';
    if (!S.state.setup || ex()) return none;
    const mail = (CB.config && CB.config.support && CB.config.support.email) || '', write = mail ? ', then email ' + esc(mail) : '';
    let cls = 'last', text;
    if (!S.storageOk && S.storageWhy === 'full') text = '<b>Your latest changes aren’t saved.</b> This phone’s browser has no more room for Gymzaro. Download a backup now' + write + '.';
    else if (!S.storageOk) text = '<b>This browser isn’t saving your data.</b> Open Gymzaro in a normal window, not a private one, and download a backup now.';
    else if (S.savedChars > BIG) { cls = 'soon'; text = '<b>Your gym’s data is getting too big for this phone’s browser.</b> Download a backup' + write + ', so we can make room in time.'; }
    else return none;
    return '<div id="saveBar" class="plan-bar ' + cls + '" role="alert">' + icon('alert') + '<span>' + text + '</span>' + btn('backup', 'Download backup', 'download', 'primary') + '</div>';
  }
  function onSaved() {
    const b = host && $('#saveBar', host);
    if (!b) return;
    const h = saveBar();
    if (b.outerHTML !== h) b.outerHTML = h;
  }

  function shell() {
    const g = S.state.gym;
    const tabs = (cls) => SECTIONS.map((s) => '<button class="' + cls + '" type="button" data-sec="' + s.id + '">' + icon(s.icon) + '<span>' + s.label + '</span><em class="badge" hidden></em></button>').join('');
    return '<div class="oapp">' +
      '<aside class="o-side"><a class="o-brand" href="#home">' + CB.brand.mark + '<span>' + CB.brand.name + '</span></a>' +
        '<div class="o-gym"><b>' + esc(g.name) + '</b><small>' + esc(g.area || 'Your gym') + '</small></div>' +
        '<nav class="o-tabs" aria-label="Sections">' + tabs('o-tab') + '</nav>' +
        '<div class="o-side-foot">' + (S.state.pin ? '<button class="o-tab sm" type="button" data-act="lock">' + icon('lock') + '<span>Lock now</span></button>' : '') +
        '<a class="o-tab sm" href="#home">' + icon('out') + '<span>Gymzaro website</span></a></div></aside>' +
      '<div class="o-wrap"><header class="o-top"><a class="o-brand" href="#home" aria-label="Gymzaro website">' + CB.brand.mark + '</a><b>' + esc(g.name) + '</b>' +
        (S.state.pin ? '<button class="icon-btn" type="button" data-act="lock" aria-label="Lock the app">' + icon('lock') + '</button>' : '') + '</header>' +
        (ex() ? '<div class="ex-bar">' + icon('alert') + '<span><b>Example gym.</b> Try anything. None of these people are real.</span><button class="btn sm primary" type="button" data-act="leaveExample">Set up my own gym</button></div>' : '') +
        CB.plan.bar() + saveBar() +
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
    const todo = st.toCall.length + st.toRemind.length + st.toReply.length + st.trialsToday.length + st.toWish.length + st.toCollect.length + st.ptDone.length + ptWaiting(st).length;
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

  /* ---------- opening hours (setup and Settings) ----------
     One timing for the whole day, a morning and an evening timing, or open 24 hours.
     On Sunday the gym keeps the same timings, opens only in the morning, or stays closed. */
  const HRS_MODES = [['one', 'One timing'], ['two', 'Morning and evening'], ['24', 'Open 24 hours']];
  const SUN_MODES = [['same', 'Same timings'], ['am', 'Morning only'], ['off', 'Closed']];
  function hoursFields(g) {
    const hrs = ['one', 'two', '24'].includes(g.hrs) ? g.hrs : 'one', two = hrs === 'two', M = S.toMin;
    const ok = (t) => M(t) != null;
    // Every set of boxes starts with sensible times, so switching between them is easy.
    const allDay = hrs !== '24' || g.open !== g.close;
    const o1 = ok(g.open) && allDay ? g.open : '06:00';
    const c1 = two && ok(g.close2) ? g.close2 : ok(g.close) && allDay ? g.close : '22:00';
    let mo = two ? g.open : o1, mc = two ? g.close : '11:00', eo = two ? g.open2 : '16:00', ec = two ? g.close2 : c1;
    if (!two && M(mo) >= M(mc)) mo = '06:00';
    if (!two && M(ec) !== 0 && M(ec) <= M(eo)) ec = '22:00';
    const t = (n, label, v) => '<label class="fld"><span>' + label + '</span><input name="' + n + '" type="time" value="' + esc(v || '') + '"></label>';
    return '<fieldset class="hrs-ed" data-hrs="' + hrs + '"><legend>Opening hours</legend>' + seg('hrs', HRS_MODES, hrs) +
      '<div class="two hrs-one">' + t('open', 'Opens at', o1) + t('close', 'Closes at', c1) + '</div>' +
      '<div class="hrs-two"><p class="hrs-h">' + icon('sun') + ' Morning</p><div class="two">' + t('mOpen', 'Opens at', mo) + t('mClose', 'Closes at', mc) + '</div>' +
        '<p class="hrs-h">' + icon('moon') + ' Evening</p><div class="two">' + t('eOpen', 'Opens at', eo) + t('eClose', 'Closes at', ec) + '</div></div>' +
      '<div class="fld hrs-sun"><span>On Sunday</span>' + seg('sun', SUN_MODES, g.sun === 'am' && !two ? 'same' : g.sun || 'same') + '</div></fieldset>';
  }
  // Reads the hours editor: the gym's hours, or { err, field } when a time is missing or wrong.
  function readHours(form) {
    const el = form.elements, v = (n) => (el[n] ? el[n].value : ''), M = S.toMin;
    const pick = (n, d) => (form.querySelector('input[name=' + n + ']:checked') || {}).value || d;
    const hrs = pick('hrs', 'one');
    let sun = pick('sun', 'same');
    if (sun === 'am' && hrs !== 'two') sun = 'same';
    const bad = (err, field) => ({ err, field });
    if (hrs === '24') return { hrs, open: M(v('open')) != null ? v('open') : '06:00', close: M(v('close')) != null ? v('close') : '22:00', open2: '', close2: '', sun };
    if (hrs === 'one') {
      const o = v('open'), c = v('close');
      if (M(o) == null) return bad('Please choose the time the gym opens.', 'open');
      if (M(c) == null) return bad('Please choose the time the gym closes.', 'close');
      if (M(o) === M(c)) return bad('The opening and closing times are the same. If the gym never closes, choose “Open 24 hours”.', 'close');
      return { hrs, open: o, close: c, open2: '', close2: '', sun };
    }
    const mo = v('mOpen'), mc = v('mClose'), eo = v('eOpen'), ec = v('eClose');
    const miss = [['mOpen', mo, 'the morning opens'], ['mClose', mc, 'the morning closes'], ['eOpen', eo, 'the evening opens'], ['eClose', ec, 'the evening closes']].find((x) => M(x[1]) == null);
    if (miss) return bad('Please choose the time ' + miss[2] + '.', miss[0]);
    const a = M(mo), b = M(mc) || 1440, c = M(eo);
    let d = M(ec);
    if (b <= a) return bad('In the morning, the closing time must be after the opening time.', 'mClose');
    if (c < b) return bad('The evening must open after the morning closes (' + U.hm(mc) + ').', 'eOpen');
    if (d === c) return bad('In the evening, the closing time must be after the opening time.', 'eClose');
    if (d < c && d > a) return bad('The evening must close before the next morning opens.', 'eClose');
    return { hrs, open: mo, close: mc, open2: eo, close2: ec, sun };
  }
  // Shows a form error and puts the cursor in the field it is about.
  function formErr(form, box, text, field) {
    const e = typeof box === 'string' ? $(box, form) : box;
    if (e) e.textContent = text;
    const x = field && form.elements[field];
    if (x && typeof x.focus === 'function') x.focus();
    return false;
  }
  // Prices: a plan from ₹100, an extra from ₹10, nothing over ₹10,00,000.
  function priceProblem(n, lo) {
    if (!(n > 0)) return 'Please type the price.';
    if (n < (lo || 10)) return 'A price of ' + money(n) + ' looks too low. Please check it.';
    if (n > 1000000) return 'A price of ' + money(n) + ' looks too high. Please check it.';
    return '';
  }
  // Amounts: whole rupees, and not more than ₹10,00,000 (₹1 crore for a bill).
  const amountProblem = (n, what, top) => (!(n >= 0) ? 'Please type the ' + (what || 'amount') + ', in rupees.' : n > (top || 1000000) ? 'An amount of ' + money(n) + ' looks too high. Please check it.' : '');
  // Dates. d is a day from S.fromIso. keep: the date the record had before, which is always allowed.
  const today0 = () => S.sod(Date.now());
  function paidProblem(d, keep) {
    if (d == null) return 'Please choose the date it was paid.';
    if (d === keep) return '';
    if (d > today0()) return 'The date it was paid can’t be in the future.';
    if (d < S.addMonths(today0(), -24)) return 'That date is more than 2 years ago. Please check the year.';
    return '';
  }
  function startProblem(d, keep) {
    if (d == null) return 'Please choose the date the plan starts.';
    if (d === keep) return '';
    if (d < S.addMonths(today0(), -36)) return 'That start date is more than 3 years ago. Please check the year.';
    if (d > S.addMonths(today0(), 12)) return 'That start date is more than a year away. Please check the year.';
    return '';
  }
  function dobProblem(v) {
    if (!v) return '';
    const d = S.fromIso(v);
    if (d == null) return 'Please choose a real birthday.';
    if (d > today0()) return 'The birthday can’t be in the future.';
    const b = new Date(d), n = new Date();
    const age = n.getFullYear() - b.getFullYear() - (n.getMonth() * 32 + n.getDate() < b.getMonth() * 32 + b.getDate() ? 1 : 0);
    if (age < 5) return 'That birthday makes them younger than 5. Please check the year.';
    if (age > 100) return 'That birthday makes them older than 100. Please check the year.';
    return '';
  }
  // min and max for a date box, in days from today.
  const dlim = (lo, hi) => (lo != null ? ' min="' + S.iso(S.addDays(today0(), lo)) + '"' : '') + (hi != null ? ' max="' + S.iso(S.addDays(today0(), hi)) + '"' : '');
  // Someone else with the same mobile number: a member, or an enquiry that hasn't joined.
  function samePhone(phone, skip) {
    const n = S.waNum(phone);
    if (!n) return null;
    const m = S.state.members.find((x) => x.id !== skip && S.waNum(x.phone) === n);
    if (m) return { name: m.name, text: m.name + ' (member ' + m.id + ')' };
    const l = S.state.leads.find((x) => x.id !== skip && !x.mid && S.waNum(x.phone) === n);
    return l ? { name: l.name, text: l.name + ' (an enquiry)' } : null;
  }
  // When a form shows a "same number" warning, the button becomes "… anyway" until the number changes.
  function dupGuard(btn, label, phoneInput) {
    let ok = false;
    const reset = () => { ok = false; btn.innerHTML = label; };
    phoneInput.addEventListener('input', reset);
    return { ok: () => ok, warn: (anyway) => { ok = true; btn.innerHTML = anyway; } };
  }

  /* ---------- first-time setup ---------- */
  function wizardView() {
    if (!wiz) wiz = { step: 0, gym: { name: '', area: '', phone: '', hrs: 'one', open: '06:00', close: '22:00', open2: '', close2: '', sun: 'same', upi: '' }, plans: S.state.plans.map((p) => ({ name: p.name, months: p.months, price: p.price })), pin: '', trials: false };
    const w = wiz, g = w.gym, last = loginReady() ? 4 : 3;
    const dots = '<ol class="wiz-steps" aria-label="Step ' + w.step + ' of ' + last + '">' + [1, 2, 3, 4].slice(0, last).map((i) => '<li class="' + (i < w.step ? 'done' : i === w.step ? 'on' : '') + '"></li>').join('') + '</ol>';
    const nav = (next) => '<p class="err" id="wizErr" role="alert"></p><div class="wiz-acts"><button class="btn ghost" type="button" data-act="wizBack">' + icon('back') + ' Back</button><button class="btn primary" type="submit">' + next + '</button></div>';
    let body;
    if (w.step === 0) {
      body = '<div class="wiz-hero">' + CB.brand.mark + '<span>' + CB.brand.name + '</span></div>' +
        '<h1>Set up your gym</h1><p class="lead-s">Add your gym’s name, plans and prices. It takes about two minutes, and you can change everything later in Settings.' +
          (CB.plan.offered() && CB.plan.trialDays() ? ' Your first ' + plural(CB.plan.trialDays(), 'day') + ' are free, then ' + money(CB.plan.price()) + ' a month.' : '') + '</p>' +
        '<ul class="wiz-list"><li>' + icon('check') + 'Check members in and see who has stopped coming</li><li>' + icon('check') + 'Know whose plan is ending, and renew in a tap</li><li>' + icon('check') + 'Members get their own app link on WhatsApp</li></ul>' +
        '<button class="btn primary lg wide" type="button" data-act="wizNext">Start setup ' + icon('arrow') + '</button>' +
        '<div class="wiz-alt">' + (loginReady() ? '<button class="link" type="button" data-act="wizSignIn">Already use Gymzaro? Sign in with your owner login</button>' : '') +
          '<button class="link" type="button" data-act="wizRestore">Moving from another phone, laptop or browser? Restore a backup</button><button class="link" type="button" data-act="wizExample">Just looking? Open an example gym</button></div>' +
        '<p class="fine">' + (loginReady() ? 'Your gym’s data is saved on this device. With an owner login (the last step), a copy is also kept online, so nothing is lost if the device is.' : 'Your members’ names, phone numbers and payments are saved on this device, not online.') +
          ' By setting up, you agree to Gymzaro’s <a href="terms.html" target="_blank" rel="noopener">Terms of use</a> and <a href="privacy.html" target="_blank" rel="noopener">Privacy policy</a>.</p>' +
        (U.install.ios() ? '<p class="fine">On an iPhone? First tap the Share button, then <b>Add to Home Screen</b>, and set up your gym in that app' + (loginReady() ? ' (or sign in there)' : '') + '. It keeps its own data, separate from Safari.</p>' : '');
      return '<div class="wiz"><div class="wiz-card">' + body + '</div></div>';
    }
    if (w.step === 1) {
      body = '<h2>Your gym</h2><p class="lead-s">Members see this in their app and in your messages.</p>' +
        '<label class="fld"><span>Gym name</span><input name="name" maxlength="60" value="' + esc(g.name) + '" placeholder="e.g. Iron Temple Gym" autocomplete="organization" autocapitalize="words"></label>' +
        '<label class="fld"><span>Area or address</span><input name="area" maxlength="80" value="' + esc(g.area) + '" placeholder="e.g. Andheri West, Mumbai" autocapitalize="words"></label>' +
        '<label class="fld"><span>Gym’s WhatsApp number</span><input name="phone" type="tel" inputmode="tel" maxlength="16" value="' + esc(g.phone) + '" placeholder="e.g. 98765 43210" autocomplete="tel"></label>' +
        '<p class="fine fld-note">A 10-digit mobile number. Members, and people who see your gym’s page, message you on it.</p>' +
        hoursFields(g);
      return '<div class="wiz"><form class="wiz-card form" id="wizForm" novalidate>' + dots + body + nav('Next ' + icon('arrow')) + '</form></div>';
    }
    if (w.step === 2) {
      body = '<h2>Plans and prices</h2><p class="lead-s">Change these to match your gym. Add or remove plans as you need.</p>' +
        '<div class="plan-ed" id="planEd">' + w.plans.map((p, i) => planEdRow(p, i)).join('') + '</div>' +
        '<button class="btn ghost sm" type="button" data-act="wizAddPlan">' + icon('plus') + ' Add a plan</button>' +
        '<label class="check wiz-trial"><input type="checkbox" name="wizTrials"' + (w.trials ? ' checked' : '') + '><span>We give new people a free trial workout</span></label>' +
        '<p class="fine">Leave it unticked if you don’t. You can change this later in Settings.</p>';
      return '<div class="wiz"><form class="wiz-card form" id="wizForm" novalidate>' + dots + body + nav('Next ' + icon('arrow')) + '</form></div>';
    }
    if (w.step === 3) {
      body = '<h2>Payments and privacy</h2><p class="lead-s">Both are optional. You can add them later in Settings.</p>' +
        '<label class="fld"><span>Your UPI ID</span><input name="upi" maxlength="60" value="' + esc(g.upi) + '" placeholder="e.g. irontemple@okaxis" autocapitalize="off" autocomplete="off" spellcheck="false"></label>' +
        '<p class="fine">Members can then pay you straight from their app with GPay, PhonePe or Paytm. The money goes directly to you.</p>' +
        '<label class="fld"><span>4-digit PIN to open the app</span><input name="pin" type="password" inputmode="numeric" maxlength="4" value="' + esc(w.pin) + '" placeholder="Leave empty for no PIN" autocomplete="new-password"></label>' +
        '<p class="fine">Useful if staff or members can see this phone or laptop.</p>';
      return '<div class="wiz"><form class="wiz-card form" id="wizForm" novalidate>' + dots + body + nav(last > 3 ? 'Next ' + icon('arrow') : icon('check') + ' Finish setup') + '</form></div>';
    }
    // The owner login: signed in already (at the start), or an email and password to make one.
    const s = w.login && Q.session();
    body = '<h2>Keep your gym safe online</h2>' + (s ? '<p class="lead-s">Your gym will be saved online with your owner login, <b>' + esc(s.email) + '</b>. Sign in with it on another phone or laptop to use the same gym there.</p>' :
      '<p class="lead-s">Make an owner login with your email. Your gym is then saved online too, so nothing is lost if this phone is lost or reset. Sign in with it on another phone or laptop to use the same gym there.</p>' +
      '<label class="fld"><span>Your email</span><input name="email" type="email" inputmode="email" autocomplete="email" autocapitalize="off" spellcheck="false" maxlength="120" value="' + esc(w.email || '') + '" placeholder="e.g. irontemple@gmail.com"></label>' +
      '<label class="fld"><span>Choose a password</span><input name="pass" type="password" autocomplete="new-password" maxlength="100" placeholder="At least 6 letters or numbers"></label>' +
      '<p class="fine">Use an email you check: if you forget the password, a link to set a new one is sent there. Your members’ names, phone numbers and payments are then kept online for your login only. See the <a href="privacy.html" target="_blank" rel="noopener">Privacy policy</a>.</p>') +
      '<p class="err" id="wizErr" role="alert"></p><div class="wiz-acts"><button class="btn ghost" type="button" data-act="wizBack">' + icon('back') + ' Back</button><button class="btn primary" type="submit">' + icon('check') + ' Finish setup</button></div>' +
      (s ? '' : '<div class="wiz-alt"><button class="link" type="button" data-act="wizSkip">Skip: keep the data only on this device</button></div>');
    return '<div class="wiz"><form class="wiz-card form" id="wizForm" novalidate>' + dots + body + '</form></div>';
  }
  function planEdRow(p, i) {
    return '<div class="pe-row" data-i="' + i + '"><label class="fld"><span>Plan name</span><input name="pn" maxlength="40" value="' + esc(p.name) + '"></label>' +
      '<label class="fld"><span>Months</span><select name="pm">' + monthOpts(p.months) + '</select></label>' +
      '<label class="fld"><span>Price (₹)</span><input name="pp" inputmode="numeric" maxlength="9" value="' + esc(p.price) + '"></label>' +
      '<button class="icon-btn" type="button" data-act="wizDelPlan" aria-label="Remove ' + esc(p.name || 'plan') + '">' + icon('trash') + '</button></div>';
  }
  const MONTHS = [1, 2, 3, 4, 6, 9, 12, 18, 24];
  const monthOpts = (v) => MONTHS.concat(MONTHS.includes(+v) ? [] : [+v]).sort((a, b) => a - b).map((n) => '<option value="' + n + '"' + (n === +v ? ' selected' : '') + '>' + n + '</option>').join('');
  function readPlans(form) {
    return $$('.pe-row', form).map((r) => ({ name: $('[name=pn]', r).value.trim(), months: +$('[name=pm]', r).value, price: S.int($('[name=pp]', r).value) }));
  }
  // Setup's plan rows: each needs a name with letters, its own name, and a sensible price.
  // Returns [message, field] for the first problem, with the cursor put in that row.
  function plansProblem(pl, form) {
    const rows = $$('.pe-row', form), at = (i, n) => { const x = rows[i] && $('[name=' + n + ']', rows[i]); if (x) x.focus(); return undefined; };
    if (!pl.length) return ['Add at least one plan.'];
    const seen = {};
    for (let i = 0; i < pl.length; i++) {
      const p = pl[i], label = p.name ? '“' + p.name + '”: ' : '';
      const nm = S.nameProblem(p.name, { empty: 'Every plan needs a name.' });
      if (nm) return [label + nm, at(i, 'pn')];
      const k = p.name.toLowerCase().replace(/\s+/g, ' ');
      if (seen[k]) return ['Two plans are called “' + p.name + '”. Give each plan its own name.', at(i, 'pn')];
      seen[k] = 1;
      const pr = priceProblem(p.price, 100);
      if (pr) return [label + pr, at(i, 'pp')];
    }
    return null;
  }
  const UPI_RE = /^[\w.\-]{2,}@[A-Za-z][\w]{1,}$/;
  function wizSubmit(form) {
    const val = (n) => (form.elements[n] ? form.elements[n].value.trim() : '');
    const bad = (t, n) => formErr(form, '#wizErr', t, n);
    if (wiz.step === 1) {
      const nm = S.nameProblem(val('name'), { empty: 'Please type your gym’s name.' });
      if (nm) return bad(nm, 'name');
      const ph = S.phoneProblem(val('phone'));
      if (ph) return bad(ph, 'phone');
      const h = readHours(form);
      if (h.err) return bad(h.err, h.field);
      Object.assign(wiz.gym, { name: val('name'), area: val('area'), phone: S.cleanPhone(val('phone')) }, h);
    } else if (wiz.step === 2) {
      const pl = readPlans(form);
      wiz.plans = pl;
      if (form.elements.wizTrials) wiz.trials = form.elements.wizTrials.checked;
      const pp = plansProblem(pl, form);
      if (pp) return bad(pp[0], pp[1]);
    } else if (wiz.step === 3) {
      const upi = val('upi'), pin = val('pin');
      if (upi && !UPI_RE.test(upi)) return bad('That doesn’t look like a UPI ID. It should look like name@bank.', 'upi');
      if (pin && !/^\d{4}$/.test(pin)) return bad('The PIN must be exactly 4 digits.', 'pin');
      wiz.gym.upi = upi; wiz.pin = pin;
      if (!loginReady()) { finishSetup(false); return; }
    } else if (wiz.step === 4) {
      wizLogin(form);
      return;
    }
    wiz.step++;
    draw();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  // The new gym is saved on this device and opens. online: its owner login is signed in, so it goes online too.
  function finishSetup(online) {
    S.setup({ gym: wiz.gym, plans: wiz.plans, pin: wiz.pin, trials: wiz.trials });
    wiz = null; U.setPref('pinGone', '');
    setUnlocked(true);
    sec = 'today'; U.setPref('osec', 'today');
    if (online) Y.enable('push').then(() => paint(false), (e) => U.toast('Your login is made, but the gym isn’t online yet. ' + syncErrText(e && e.code), 'warn'));
    draw();
    window.scrollTo({ top: 0, behavior: 'instant' });
    readyModal();
  }
  // Setup's last step: makes the owner login (or signs in, if the email has one), then finishes.
  async function wizLogin(form) {
    const bad = (t, n) => formErr(form, '#wizErr', t, n), go = $('button[type=submit]', form);
    const wait = (yes) => { go.disabled = yes; go.innerHTML = yes ? 'Please wait…' : icon('check') + ' Finish setup'; };
    let s = wiz.login && Q.session();
    if (!s) {
      const email = form.elements.email.value.trim().toLowerCase(), pass = form.elements.pass.value;
      wiz.email = email;
      if (!EMAIL_RE.test(email)) return bad('Please type a proper email address, like name@gmail.com.', 'email');
      if (pass.length < 6) return bad('The password needs at least 6 letters or numbers.', 'pass');
      bad('');
      wait(true);
      try { s = await makeLogin(email, pass); } catch (e) {
        const pw = /PASSWORD|LOGIN|EXISTS|EMAIL/.test(e.code || '');
        if (form.isConnected) { bad(loginErrText(e) + (pw ? '' : ' Or tap Skip below.'), pw ? 'pass' : ''); wait(false); }
        return;
      }
    } else wait(true);
    let head;
    try { head = await Y.peek(); } catch (e) {
      if (form.isConnected) { bad(e.code === 'PERMISSION_DENIED' ? 'Saving online isn’t ready yet. Tap Skip below, and turn it on later in Settings → Owner login.' : loginErrText(e) + ' Or tap Skip below.'); wait(false); }
      return;
    }
    if (!form.isConnected || !wiz) return;
    if (head) {
      wait(false);
      U.modal('This login already has a gym', '<p class="muted"><b>' + esc(s.email) + '</b> already has a gym saved online: <b>' + esc(head.gym || 'your gym') + '</b>, ' + plural(+head.mem || 0, 'member') + '. Open it on this device, or set up this new gym with a different email.</p>' +
        '<div class="modal-actions"><button class="btn ghost" type="button" id="whOther">Use another email</button><button class="btn primary" type="button" id="whOpen">Open ' + esc(head.gym || 'it') + '</button></div>',
        (card, close) => {
          $('#whOther', card).addEventListener('click', () => { close(); Q.signOut(); wiz.login = null; draw(); });
          $('#whOpen', card).addEventListener('click', () => { close(); adopt(); });
        }, { focus: false });
      return;
    }
    finishSetup(true);
  }
  /* Makes a new owner login. If the email has one already, signs in to it instead, when the password matches.
     Rejects with the sign-in service's code, or EXISTS_PW (the email has a login with another password). */
  async function makeLogin(email, pass) {
    try { return await Q.signIn(email, pass, true); } catch (e) {
      if (e.code !== 'EMAIL_EXISTS') throw e;
      try { return await Q.signIn(email, pass, false); } catch (x) {
        if (/LOGIN|PASSWORD|EMAIL_NOT/.test(x.code || '')) { const f = new Error('EXISTS_PW'); f.code = 'EXISTS_PW'; throw f; }
        throw x;
      }
    }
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
      '<div class="ci-res" id="ciRes" aria-live="polite"></div>' + ciQr() + '</section>' +
      '<div id="todayRest">' + todayRest(S.stats()) + '</div>';
  }
  // Under "Check in a member": the gym's own QR, so members can check in themselves with their app.
  function ciQr() {
    const live = qrLive(), can = qrReady();
    const [t, s] = live ? ['Or members scan your QR', 'In their Gymzaro app they tap Scan to check in. Tap the QR to show it big, or print it for the entrance.']
      : can ? ['QR check-in is off', 'Turn it on, and members check in by scanning this QR with their Gymzaro app.']
        : ex() ? ['Your gym’s check-in QR', 'In your own gym, members scan it with their Gymzaro app to check in.']
          : ['Your gym’s check-in QR', 'Members can scan it to check in once Gymzaro online is connected.'];
    return '<div class="ci-qr"><button class="ci-qr-img" type="button" data-act="qrPoster" aria-label="Show your gym’s check-in QR big">' + U.qrSvg(S.ciLink(), 'Your gym’s check-in QR', 'L') + '</button>' +
      '<div class="ci-qr-t"><b>' + t + '</b><small>' + s + '</small><div class="row-btns">' +
        (can && !live ? btn('go', 'Turn on', 'check', 'primary', ' data-to="settings:set-qr"') : '') + btn('qrPoster', 'Show QR', 'qr') + '</div></div></div>';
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
    const nudge = loginNudge();
    out += installCard() + nudge + checklist() + (nudge ? '' : backupCard());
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
    if (st.toCollect.length) {
      const sum = st.toCollect.reduce((n, m) => n + fx.due(m), 0);
      blocks.push(todo('violet', 'Money to collect', st.toCollect.length, money(sum) + ' still to pay. Collect it at the desk, or send a friendly reminder.',
        st.toCollect.slice(0, 5).map((m, i) => row(m, '<span class="due-t">' + money(fx.due(m)) + '</span> for ' + esc(fx.dueFor(m)), btn('collect', 'Collect', 'rupee', 'primary') + btn('wa', 'Remind', 'chat', 'wa', ' data-msg="due"') + btn('dueAsked', 'Done', 'check'), i)).join(''),
        st.toCollect.length > 5 ? 'members:owes' : ''));
    }
    const ptNow = ptWaiting(st);
    if (ptNow.length) {
      blocks.push(todo('lime', 'Personal training today', ptNow.length, 'They checked in and have sessions left. Mark the session when it’s done.',
        ptNow.map((m, i) => row(m, esc(ptLine(m)), btn('ptDo', 'Session done', 'check', 'primary'), i)).join(''), ''));
    }
    if (st.ptDone.length) {
      blocks.push(todo('lime', 'Training packs finished', st.ptDone.length, 'Offer the next pack while they’re keen.',
        st.ptDone.map((m, i) => row(m, esc(plural(m.pt.n, 'session') + (m.pt.coach ? ' with ' + m.pt.coach : '') + ' · last one ' + U.rel(m.pt.used[m.pt.used.length - 1])), btn('ptNew', 'New pack', 'plus', 'primary') + btn('wa', 'Offer', 'chat', 'wa', ' data-msg="ptnew"') + btn('ptSeen', 'Done', 'check'), i)).join(''), ''));
    }
    if (st.trialsToday.length) {
      blocks.push(todo('lime', 'Free trials today', st.trialsToday.length, 'After the workout, ask how it went and offer a plan.',
        st.trialsToday.map((l, i) => leadRow(l, i, callBtn(l.phone) + btn('ljoin', 'Joined', 'userPlus', 'primary'))).join(''), ''));
    }
    if (st.toReply.length) {
      blocks.push(todo('blue', 'Reply to enquiries', st.toReply.length, trialsOn() ? 'Reply the same day and offer a free trial.' : 'Reply the same day, while they’re still keen.',
        st.toReply.slice(0, 5).map((l, i) => leadRow(l, i, callBtn(l.phone) + btn('lwa', 'WhatsApp', 'chat', 'wa', ' data-msg="enquiry"') + nextStep())).join(''),
        st.toReply.length > 5 ? 'leads:new' : ''));
    }
    if (st.toWish.length) {
      blocks.push(todo('pink', 'Birthdays this week', st.toWish.length, 'A wish costs nothing and is remembered.',
        st.toWish.map((x, i) => row(x.m, 'Turns ' + fx.turning(x.m) + ' ' + (S.diffDays(Date.now(), x.t) === 0 ? 'today' : 'on ' + date(x.t, { weekday: 'long' })), btn('wa', 'Wish', 'cake', 'wa', ' data-msg="bday"'), i)).join(''), ''));
    }
    if (blocks.length) out += '<div class="todo-grid">' + blocks.join('') + '</div>';
    else if (S.state.members.length) out += '<section class="card alldone">' + icon('check') + '<div><b>All done for now</b><p>Nobody to call, no plans ending and no enquiries waiting. Nice work.</p></div></section>';
    // Not urgent: ways to grow the gym.
    const grow = [];
    if (st.winback.length) {
      grow.push(todo('teal', 'Invite old members back', st.winback.length, 'Their plans ended 1 to 6 months ago. ' + (trialsOn() ? 'A free workout invite' : 'A friendly message') + ' brings some of them back.',
        st.winback.slice(0, 4).map((m, i) => row(m, esc('Plan ended ' + U.rel(m.expiry) + ' · ' + m.planName), btn('wa', 'Invite', 'chat', 'wa', ' data-msg="winback"') + btn('wbDone', 'Done', 'check'), i)).join(''),
        st.winback.length > 4 ? 'members:expired' : ''));
    }
    if (st.toReview.length) {
      const nr = st.toReview.length;
      grow.push(todo('gold', 'Ask for a Google review', Math.min(3, nr), 'They come often, so they probably like the gym. Good reviews bring new members.' + (nr > 3 ? ' ' + nr + ' regulars could be asked. Start with these.' : ''),
        st.toReview.slice(0, 3).map((m, i) => row(m, plural(fx.visitsSince(m, 30), 'visit') + ' in the last 30 days', btn('wa', 'Ask', 'star', 'wa', ' data-msg="review"') + btn('askedDone', 'Done', 'check'), i)).join(''), ''));
    }
    if (st.top.length >= 3) {
      grow.push(todo('blue', 'Most regular members', Math.min(3, st.top.length), 'Most visits in the last 30 days. A quick thank-you keeps them coming.',
        st.top.slice(0, 3).map((x, i) => row(x.m, plural(x.n, 'visit') + ' in 30 days', btn('thank', 'Thank', 'chat', 'wa', ' data-n="' + x.n + '"'), i, i === 0 ? '<span class="tag gold">' + icon('crown') + ' Top</span>' : '')).join(''), ''));
    }
    if (grow.length) out += '<h2 class="o-sub">When you have time</h2><div class="todo-grid">' + grow.join('') + '</div>';
    return out;
  }
  function todo(tone, title, n, hint, rows, all) {
    return '<section class="card todo ' + tone + '"><div class="todo-h"><h3>' + title + ' <em>' + n + '</em></h3>' + (all ? '<button class="link" type="button" data-act="go" data-to="' + all + '">See all</button>' : '') + '</div>' +
      '<p class="hint">' + hint + '</p><div class="rows">' + rows + '</div></section>';
  }
  /* Install Gymzaro on this device, like the member's "Add to home screen" card: on Today when the browser offers it
     (or on an iPhone), until it's installed or put off with Not now. Settings → Use it like an app always has it. */
  function installCard() {
    const I = U.install;
    if (ex() || I.installed() || U.pref('instHide', '') === '1') return '';
    const can = I.can();
    if (!can && !I.ios()) return '';
    return '<section class="card inst-o"><span class="m-ic lime">' + icon('download') + '</span><div class="inst-t"><b>Install the Gymzaro app</b><small>' +
      (can ? 'Open it from your home screen like any other app, even without internet.' : Y.isOn() ? 'In Safari, tap the Share button, then <b>Add to Home Screen</b>. The app there keeps its own data, separate from Safari, so it starts empty: open it and sign in with your owner login.' : 'In Safari, tap the Share button, then <b>Add to Home Screen</b>. The app there keeps its own data, separate from Safari, so it starts empty: download a backup here first, then open the app and tap Restore a backup.') + '</small>' +
      '<div class="row-btns">' + (can ? btn('install', 'Install app', 'download', 'primary') : Y.isOn() ? '' : btn('backup', 'Download backup', 'download', 'primary')) + '<button class="link" type="button" data-act="instHide">Not now</button></div></div></section>';
  }
  /* Settings tells owners to download a backup every week: this card reminds them when a week has gone by.
     Until the first backup, the Getting started list asks for it instead (unless it's hidden). "Later" waits 3 days. */
  function backupCard() {
    const st = S.state, now = Date.now(), DAY = 864e5;
    if (ex() || Y.isOn() || !st.members.length || +U.pref('bkLater', '0') > now) return '';
    if (!st.backupAt && U.pref('chkHide', '') !== '1') return '';
    if (!U.install.can() && installCard()) return '';   // the iPhone install card already offers Download backup
    const last = st.backupAt || st.created || now, days = Math.floor((now - last) / DAY);
    if (days < 7) return '';
    return '<section class="card inst-o" id="bkCard"><span class="m-ic amber">' + icon('download') + '</span><div class="inst-t"><b>Time for a backup</b><small>' +
      (st.backupAt ? 'Your last backup was ' + plural(days, 'day') + ' ago. ' : 'You haven’t downloaded a backup yet. ') +
      'Your gym’s data is only on this device. Download a backup and send the file to your email or Google Drive, so it’s safe even if this device is lost or reset.</small>' +
      '<div class="row-btns">' + btn('backup', 'Download backup', 'download', 'primary') + '<button class="link" type="button" data-act="bkLater">Later</button></div></div></section>';
  }
  function checklist() {
    const st = S.state;
    if (U.pref('chkHide', '') === '1' || ex()) return '';
    const steps = [
      [true, 'Gym details, plans and prices', 'Saved. Change them any time in Settings.', ''],
      [st.members.length > 0, 'Add your members', 'Already have members? Add them with the date their current plan started.', btn('add', 'Add member', 'userPlus', 'primary')],
      qrReady() ? [qrLive(), 'Turn on QR check-in', 'Members check in by scanning your gym’s QR with their app. Print the poster and put it up.', btn('go', 'Turn on', 'qr', 'ghost', ' data-to="settings:set-qr"')] : null,
      [!!st.gym.upi || S.payWays().bank || S.payWays().qr, 'Choose how members pay you', 'Your UPI ID, QR or bank details, so members can pay you from their app.', btn('go', 'Add UPI ID', 'wallet', 'ghost', ' data-to="settings:set-pay"')],
      [!!st.gym.review, 'Add your Google review link', 'Gymzaro then tells you which happy members to ask for a review.', btn('go', 'Add link', 'star', 'ghost', ' data-to="settings:set-gym"')],
      [st.addons.some((a) => a.active), 'Switch on the extras you sell', 'Personal training, diet plans, protein. Optional.', btn('go', 'Choose extras', 'bag', 'ghost', ' data-to="settings:set-addons"')],
      loginReady() ? [Y.isOn(), 'Save your gym online', 'Make an owner login. If this device is lost or reset, sign in on a new one and everything comes back.', btn(qrAcct() ? 'loginOn' : 'loginMake', qrAcct() ? 'Turn on' : 'Make login', 'lock', 'ghost')]
        : [!!st.backupAt, 'Download a backup', 'Your data lives on this device. Keep a copy safe.', btn('backup', 'Download backup', 'download', 'ghost')],
    ].filter(Boolean);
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
      return row(m, m.id + ' · ' + esc(endText(m)), act, i, (fx.due(m) > 0 ? '<span class="tag due">' + money(fx.due(m)) + ' due</span>' : '') + (stt === 'expired' || stt === 'paused' ? tag(stt) : ''));
    }).join('') + '</div>';
  }
  function doCheckIn(id, force, after) {
    const r = S.checkIn(id, force);
    if (!r.ok) {
      if (r.why === 'already') U.toast(first(r.m.name) + ' already checked in today at ' + time(fx.last(r.m)), 'warn');
      else if (r.why === 'expired') expiredModal(r.m, after);
      return r;
    }
    const id0 = r.m.id, owes = fx.due(r.m);
    const more = (owes > 0 ? ' · ' + money(owes) + ' to collect' : '') + (r.m.pt && fx.ptLeft(r.m) > 0 ? ' · PT: ' + fx.ptLeft(r.m) + ' left' : '');
    U.toast(first(r.m.name) + ' checked in' + (r.resumed != null ? ', pause ended' : '') + ' · ' + plural(r.week, 'visit') + ' this week' + more, owes > 0 ? 'warn' : 'ok', { label: 'Undo', fn: () => { S.undoCheckIn(id0); refresh(); } });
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
      (fx.due(m) > 0 ? dueLine(fx.due(m), 'still to pay for ' + esc(fx.dueFor(m))) : '') +
      '<div class="ok-acts">' + (r.ok ? '<button class="btn ghost" type="button" id="scUndo">' + icon('undo') + ' Undo</button>' : '') +
      (fx.due(m) > 0 ? '<button class="btn" type="button" id="scCol">' + icon('rupee') + ' Collect</button>' : '') +
      (m.pt && fx.ptLeft(m) > 0 && !fx.ptToday(m) ? '<button class="btn" type="button" id="scPt">' + icon('check') + ' PT session done</button>' : '') +
      '<button class="btn primary" type="button" data-close>Done</button></div></div>',
      (card, close) => {
        const u = $('#scUndo', card), c = $('#scCol', card), pt = $('#scPt', card);
        if (u) u.addEventListener('click', () => { S.undoCheckIn(id); close(); refresh(); U.toast('Check-in undone'); });
        if (c) c.addEventListener('click', () => collectModal(id));
        if (pt) pt.addEventListener('click', () => { const l = S.ptSession(id); close(); refresh(); U.toast('Session marked. ' + (l ? plural(l, 'session') + ' left' : 'That was the last one.'), 'ok', { label: 'Undo', fn: () => { S.undoPtSession(id); refresh(); } }); });
      }, { focus: false });
  }

  /* ---------- Members ---------- */
  function membersView() {
    const n = S.state.members.length;
    return head('Members', n ? plural(n, 'member') : 'Add your members to start', btn('add', 'Add member', 'userPlus', 'primary')) +
      '<div class="toolbar"><div class="search sm">' + icon('search') + '<input id="memQ" type="search" placeholder="Search name, phone or ID" value="' + esc(vs.memQ) + '" autocomplete="off"></div></div>' +
      '<div class="chips" id="memChips">' + memChips() + '</div><div id="memList">' + memRows() + '</div>';
  }
  function memChips() {
    const st = S.stats(), c = Object.assign({ due: st.ending.length, owes: st.dues.length }, st.counts);
    return FILTERS.filter(([k]) => k !== 'owes' || c.owes || vs.memF === 'owes').map(([k, l]) => '<button class="chip' + (vs.memF === k ? ' on' : '') + '" type="button" data-act="memF" data-f="' + k + '" aria-pressed="' + (vs.memF === k) + '">' + l + ' <span>' + c[k] + '</span></button>').join('');
  }
  function memRows() {
    const all = S.state.members;
    if (!all.length) return empty('userPlus', 'No members yet. Add the people who train at your gym. Existing members can be added with the date their plan started.', btn('add', 'Add your first member', 'userPlus', 'primary'));
    let list = vs.memQ ? S.search(vs.memQ) : all.slice();
    if (vs.memF === 'due') { const due = new Set(S.stats().ending.map((m) => m.id)); list = list.filter((m) => due.has(m.id)); }
    else if (vs.memF === 'owes') list = list.filter((m) => fx.due(m) > 0);
    else if (vs.memF !== 'all') list = list.filter((m) => fx.status(m) === vs.memF);
    if (!vs.memQ) {
      const by = { owes: (a, b) => fx.due(b) - fx.due(a), due: (a, b) => a.expiry - b.expiry, ending: (a, b) => a.expiry - b.expiry, expired: (a, b) => b.expiry - a.expiry, away: (a, b) => fx.absent(b) - fx.absent(a) };
      list.sort(by[vs.memF] || ((a, b) => a.name.localeCompare(b.name)));
    }
    if (!list.length) return empty('search', vs.memQ ? 'Nobody matches “' + esc(vs.memQ) + '”.' : 'Nobody here right now.');
    const shown = list.slice(0, vs.memN);
    return '<div class="rows">' + shown.map((m, i) => {
      const st = fx.status(m);
      const sub = esc(m.planName) + ' · ' + esc(endText(m)) + (st === 'away' ? ' · ' + esc(lastText(m).toLowerCase()) : '') + (fx.due(m) > 0 ? ' · <span class="due-t">' + money(fx.due(m)) + ' to collect</span>' : '');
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
    const gr = m.body ? CB.goal.calc(m.body) : null, wo = m.wo && CB.train.plan(m.wo);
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
      (fx.due(m) > 0 ? '<div class="pf-note due">' + icon('rupee') + '<div><b>' + money(fx.due(m)) + ' still to pay</b><small>For ' + esc(fx.dueFor(m)) + (m.dueAsked ? ' · reminded ' + U.ago(m.dueAsked) : '') + '</small></div>' +
        '<button class="btn sm wa" type="button" data-pa="wa" data-msg="due" aria-label="Remind on WhatsApp">' + icon('chat') + '</button><button class="btn sm primary" type="button" data-pa="collect">Collect</button></div>' : '') +
      '<dl class="facts">' + facts.map((f) => '<div><dt>' + f[0] + '</dt><dd>' + f[1] + '</dd></div>').join('') + '</dl>' +
      (m.notes ? '<p class="pf-notes">' + icon('edit') + '<span>' + esc(m.notes) + '</span></p>' : '') +
      '<h4 class="pf-h">Member app</h4><p class="muted sm">Send ' + esc(first(m.name)) + ' a personal link with their pass, plan dates, workouts and prices. They can pay you by UPI from it.</p>' +
      '<div class="pf-row"><button class="btn wa sm" type="button" data-pa="link">' + icon('link') + ' Send app link</button><button class="btn ghost sm" type="button" data-pa="preview">' + icon('eye') + ' Preview their app</button></div>' +
      '<h4 class="pf-h">Training</h4><div class="tr-rows">' +
        trRow('goal', 'target', 'Goal plan', gr ? CB.goal.title(m.body) + ' · ' + gr.kcal.toLocaleString('en-IN') + ' kcal and ' + gr.protein + ' g protein a day' : 'Calories and protein for their goal, and when they can reach it', gr ? 'Open' : 'Make') +
        trRow('wo', 'dumbbell', 'Workout plan', wo ? CB.train.planLine(wo) : 'Not chosen. They can also pick one in their app.', wo ? 'Change' : 'Choose') +
        trRow('pt', 'user', 'Personal training', m.pt ? ptLine(m) : 'Sell a pack of sessions with a trainer', m.pt ? 'Open' : 'Start') +
      '</div>' +
      '<h4 class="pf-h">Payments</h4>' +
      (pays.length ? '<div class="pay-list">' + pays.slice(0, 6).map(payRow).join('') + '</div><p class="fine">Tap a payment to send its bill (PDF) or change it.' + (pays.length > 6 ? ' ' + (pays.length - 6) + ' older payments are in Money.' : '') + '</p>' : '<p class="muted sm">No payments recorded yet.</p>') +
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
          case 'wa': sendMsg(m, b.dataset.msg, () => sent(id, b.dataset.msg)); break;
          case 'collect': collectModal(id, back); break;
          case 'wo': workoutModal(id, back); break;
          case 'pt': if (m.pt) ptModal(id, back); else ptStartModal(id, back); break;
          case 'link': sendMsg(m, 'pass'); break;
          case 'call': U.toast('Calling ' + m.name + ' · ' + m.phone); break;
          case 'nocall': U.toast(ex() ? 'Example member: there’s no real number to call' : 'No phone number saved for ' + first(m.name), 'warn'); break;
          case 'preview': close(); CB.member.preview(S.passData(id)); location.hash = '#member'; break;
          case 'pause': pauseModal(m, back); break;
          case 'resume': { const d = S.resume(id); U.toast('Pause ended' + (d ? '. ' + plural(d, 'unused day') + ' given back' : '')); refresh(); back(); break; }
          case 'edit': editModal(id); break;
          case 'delete': U.confirm({ title: 'Delete ' + m.name + '?', text: 'Their details and visits are removed from this device. Payments stay in Money so your totals don’t change. This can’t be undone.', ok: 'Delete member', danger: true, onOk: () => { S.deleteMember(id); qrSoon(); U.toast(m.name + ' deleted'); refresh(); } }); break;
          case 'payEdit': payEditModal(b.dataset.pid, back); break;
          case 'goal': goalModal('m', id, back); break;
          case 'ref': if (S.member(m.ref)) profile(m.ref); break;
        }
      });
    }, { focus: false, cls: 'sheet' });
  }
  const trRow = (pa, ic, title, sub, act) => '<button class="tr-row" type="button" data-pa="' + pa + '"><i class="tr-ic">' + icon(ic) + '</i><span><b>' + title + '</b><small>' + esc(sub) + '</small></span><em>' + act + icon('chev') + '</em></button>';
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
        '<div class="two"><label class="fld"><span>Full name</span><input name="name" maxlength="60" autocomplete="off" autocapitalize="words" value="' + esc(pre.name || '') + '"></label>' +
        '<label class="fld"><span>Mobile number</span><input name="phone" type="tel" inputmode="tel" maxlength="16" autocomplete="off" placeholder="e.g. 98765 43210" value="' + esc(pre.phone || '') + '"></label></div>' +
        '<label class="fld"><span>Plan</span><select name="plan">' + pl.map((p) => '<option value="' + p.id + '"' + (p.id === pick ? ' selected' : '') + '>' + esc(p.name) + ' · ' + plural(p.months, 'month') + ' · ' + money(p.price) + '</option>').join('') + '</select></label>' +
        '<div class="two"><label class="fld"><span>Plan starts</span><input type="date" name="start" value="' + S.iso(Date.now()) + '"' + dlim(-1095, 365) + '></label><div class="fld"><span>Valid till</span><b class="py-end" id="adEnd"></b></div></div>' +
        '<div class="ref-f">' + (pre.ref ? '' : '<button class="link add-ref" type="button" id="adRefOpen">' + icon('gift') + ' Referred by a member?</button>') +
          '<div class="fld" id="adRefBox"' + (pre.ref ? '' : ' hidden') + '><span>Referred by</span><div id="adRef"></div><small class="ref-note" id="adRefNote"></small></div></div>' +
        '<label class="check"><input type="checkbox" name="pay" checked><span>Record the payment now</span></label>' +
        '<div id="adPay"><div class="two"><label class="fld"><span>Amount (₹)</span><input name="amount" inputmode="numeric" maxlength="9"></label><label class="fld"><span>Paid on</span><input type="date" name="day" value="' + S.iso(Date.now()) + '"' + dlim(-730, 0) + '></label></div>' + dueChk('adDue') +
        '<div class="fld"><span>Paid by</span>' + seg('method', METHOD_OPTS, method) + '</div></div>' +
        '<p class="fine">Adding someone who joined before? Set the date their current plan started, and untick the payment if you recorded it elsewhere.</p>' +
        '<details class="more-f"><summary>More details (optional)</summary>' +
          '<div class="two"><label class="fld"><span>Birthday</span><input type="date" name="dob"' + dlim(-36525, 0) + '></label><label class="fld"><span>Goal</span><select name="goal"><option value="">Not set</option>' + S.GOALS.map((g) => '<option>' + esc(g) + '</option>').join('') + '</select></label></div>' +
          '<label class="fld"><span>Notes</span><textarea name="notes" rows="2" maxlength="300" placeholder="Injuries, preferred timing, referred by…"></textarea></label>' +
        '</details>' +
        '<p class="err" id="adErr" role="alert"></p>' +
        '<div class="modal-actions"><button class="btn ghost" type="button" data-close>Cancel</button><button class="btn primary" type="submit" id="adGo">' + icon('check') + ' Add member</button></div>' +
      '</form>',
      (card, close) => {
        const f = $('#fAdd', card), el = f.elements, R = S.state.rules;
        let getRef = () => '';
        const dup = dupGuard($('#adGo', card), icon('check') + ' Add member', el.phone);
        const upd = (amt) => {
          const p = S.plan(el.plan.value), s = S.fromIso(el.start.value), bonus = getRef() && R.friendDays > 0 ? R.friendDays : 0;
          $('#adEnd', card).innerHTML = p && s != null ? dateY(S.addDays(S.endFor(s, p.months), bonus)) + (bonus ? '<small>+' + bonus + ' free days</small>' : '') : '—';
          if (amt && p) el.amount.value = p.price;
          $('#adPay', card).hidden = !el.pay.checked;
          dueShow($('#adDue', card), p ? p.price : 0, el.amount.value, el.pay.checked);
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
        el.amount.addEventListener('input', () => upd(false));
        upd(true);
        f.addEventListener('submit', (e) => {
          e.preventDefault();
          const err = (t, field) => formErr(f, '#adErr', t, field);
          const name = el.name.value.trim(), phone = el.phone.value.trim(), start = S.fromIso(el.start.value);
          const nm = S.nameProblem(name, { person: true, empty: 'Please type the member’s name.' });
          if (nm) return err(nm, 'name');
          const ph = S.phoneProblem(phone);
          if (ph) return err(ph, 'phone');
          const sp = startProblem(start);
          if (sp) return err(sp, 'start');
          const amount = S.int(el.amount.value), day = S.fromIso(el.day.value);
          if (el.pay.checked) {
            const ap = amountProblem(amount, 'amount paid') || paidProblem(day);
            if (ap) return err(ap, amountProblem(amount, 'amount paid') ? 'amount' : 'day');
          }
          const dp = dobProblem(el.dob.value);
          if (dp) { $('.more-f', f).open = true; return err(dp, 'dob'); }
          // The enquiry being turned into a member has the same number: that's the same person.
          const same = samePhone(phone, pre.leadId);
          if (same && !dup.ok()) { dup.warn(icon('check') + ' Add anyway'); return err(same.text + ' already has this number. Check it isn’t the same person, then press Add anyway.'); }
          const how = ($('input[name=method]:checked', card) || {}).value || 'cash';
          const pl0 = S.plan(el.plan.value), owe = el.pay.checked && el.due.checked ? dueShow($('#adDue', card), pl0 ? pl0.price : 0, el.amount.value, true) : 0;
          const r = S.addMember({ name, phone, planId: el.plan.value, start, pay: el.pay.checked, amount, due: owe, method: how, payDay: day, dob: el.dob.value, goal: el.goal.value, notes: el.notes.value, leadId: pre.leadId, ref: getRef() });
          qrSoon();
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
    $('.modal-body', card).innerHTML = '<div class="ok-wrap">' + OK + '<b class="ok-t">' + esc(first(m.name)) + ' is added</b><p class="muted">' + esc(m.planName) + ' plan · valid till ' + dateY(m.expiry) + (m.bonus ? ' with ' + plural(m.bonus, 'free day') : '') + ' · member ID ' + m.id + '</p>' + (fx.due(m) ? dueLine(fx.due(m), 'to collect later. It stays on Today until it’s paid.') : '') +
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
            const text = 'Hi ' + first(p.name) + ', here’s your goal plan from ' + S.state.gym.name + '.\n' + G.text(v, r) + '\n' + (isM ? 'Your app has your plan and a weight log: ' + S.passLink(id) : (trialsOn() ? 'Come for a free trial workout this week and we’ll help you start.' : 'Visit us this week and we’ll help you start.'));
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
        '<div class="two"><label class="fld"><span>Full name</span><input name="name" maxlength="60" autocapitalize="words" value="' + esc(m.name) + '"></label>' +
        '<label class="fld"><span>Mobile number</span><input name="phone" type="tel" inputmode="tel" maxlength="16" value="' + esc(m.phone) + '"></label></div>' +
        '<label class="fld"><span>Plan</span><select name="plan">' + (S.plan(m.plan) ? '' : '<option value="">' + esc(m.planName) + ' (removed plan)</option>') + pl.map((p) => '<option value="' + p.id + '"' + (p.id === m.plan ? ' selected' : '') + '>' + esc(p.name) + '</option>').join('') + '</select></label>' +
        '<div class="two"><label class="fld"><span>Plan started</span><input type="date" name="start" value="' + S.iso(m.start) + '"></label><label class="fld"><span>Valid till</span><input type="date" name="expiry" value="' + S.iso(m.expiry) + '"></label></div>' +
        '<p class="fine">Changing dates here doesn’t record a payment. Use Renew for that.</p>' +
        '<div class="two"><label class="fld"><span>Birthday</span><input type="date" name="dob" value="' + esc(m.dob) + '"' + dlim(-36525, 0) + '></label><label class="fld"><span>Goal</span><select name="goal"><option value="">Not set</option>' + S.GOALS.map((g) => '<option' + (g === m.goal ? ' selected' : '') + '>' + esc(g) + '</option>').join('') + '</select></label></div>' +
        '<label class="fld"><span>Notes</span><textarea name="notes" rows="3" maxlength="300">' + esc(m.notes) + '</textarea></label>' +
        '<p class="err" id="edErr" role="alert"></p>' +
        '<div class="modal-actions"><button class="btn ghost" type="button" id="edBack">Cancel</button><button class="btn primary" type="submit" id="edGo">Save changes</button></div>' +
      '</form>',
      (card) => {
        const f = $('#fEdit', card), el = f.elements;
        $('#edBack', card).addEventListener('click', () => profile(id));
        const dup = dupGuard($('#edGo', card), 'Save changes', el.phone);
        f.addEventListener('submit', (e) => {
          e.preventDefault();
          const err = (t, field) => formErr(f, '#edErr', t, field);
          const nm = S.nameProblem(el.name.value, { person: true, empty: 'Please type the member’s name.' });
          if (nm) return err(nm, 'name');
          const ph = S.phoneProblem(el.phone.value);
          if (ph) return err(ph, 'phone');
          const s = S.fromIso(el.start.value), x = S.fromIso(el.expiry.value);
          if (s == null) return err('Please choose the date the plan started.', 'start');
          if (x == null) return err('Please choose the date the plan is valid till.', 'expiry');
          const sp = startProblem(s, m.start);
          if (sp) return err(sp, 'start');
          if (x < s) return err('“Valid till” can’t be before the plan started.', 'expiry');
          if (x !== m.expiry && x > S.addMonths(s, 36)) return err('“Valid till” is more than 3 years after the start. Please check the year.', 'expiry');
          const dp = dobProblem(el.dob.value);
          if (dp) return err(dp, 'dob');
          const same = S.waNum(el.phone.value) !== S.waNum(m.phone) && samePhone(el.phone.value, id);
          if (same && !dup.ok()) { dup.warn('Save anyway'); return err(same.text + ' already has this number. Check it isn’t the same person, then press Save anyway.', 'phone'); }
          S.updateMember(id, { name: el.name.value, phone: el.phone.value, planId: el.plan.value || null, start: s, expiry: x, dob: el.dob.value, goal: el.goal.value, notes: el.notes.value });
          U.toast('Saved');
          refresh();
          profile(id);
        });
      }, { focus: false });
  }

  /* One form for every payment: renewing a plan, selling an extra, or anything else.
     o: { mid, kind: 'plan' | 'addon' | 'other', back, thenCheckIn } */
  /* The gym's own UPI QR (uploaded in Settings), shown on the owner's phone for a member at the desk to scan.
     It has no amount in it, so it says how much to enter. */
  const deskQr = (qi, amt) => '<div class="upi-qr">' + U.qrSvg(qi.text, 'Your UPI QR') + '<small>The member scans your QR with any UPI app and enters <b>' + money(amt) + '</b>' +
    (qi.name ? ' to pay ' + esc(qi.name) : '') + '. Save once the money reaches you.</small></div>';
  function payModal(o) {
    o = o || {};
    let mid = o.mid || null;
    const pl = S.plans(), ad = S.addons(), g = S.state.gym, myQr = S.payQrInfo(g.pay && g.pay.qrText);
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
        '<div class="two"><label class="fld"><span>Amount (₹)</span><input name="amount" inputmode="numeric" maxlength="9" autocomplete="off"></label><label class="fld"><span>Paid on</span><input type="date" name="day" value="' + S.iso(Date.now()) + '"' + dlim(-730, 0) + '></label></div>' + dueChk('pyDue') +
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
          if (m) box.innerHTML = '<div class="py-who">' + av(m.name) + '<span class="who"><b>' + esc(m.name) + '</b><small>' + m.id + ' · ' + esc(m.planName) + ' · ' + esc(endText(m)) + (fx.due(m) > 0 ? ' · <span class="due-t">' + money(fx.due(m)) + ' to collect</span>' : '') + '</small></span>' + (o.mid ? '' : '<button class="link" type="button" data-py="change">Change</button>') + '</div>';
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
        // The full price of what's being paid for, to spot a part payment.
        const priceOf = (k) => (k === 'plan' ? (S.plan(el.plan.value) || {}).price || 0 : k === 'addon' && el.addon ? (S.addon(el.addon.value) || {}).price || 0 : 0);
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
          dueShow($('#pyDue', card), priceOf(k), el.amount.value, true);
          const box = $('#pyUpi', card);
          if (method() === 'bank') box.innerHTML = bankFacts(amt);
          else if (method() !== 'upi') box.innerHTML = '';
          else if (!myQr || ex()) box.innerHTML = '<p class="fine">' + (ex() ? 'The example gym has no QR.' : 'Upload your UPI QR in Settings → How members pay you, to show it here for the member to scan.') + '</p>';
          else if (!qrOn) box.innerHTML = '<button class="btn ghost sm" type="button" data-py="qr">' + icon('qr') + ' Show your QR for the member to scan</button>';
          else box.innerHTML = deskQr(myQr, amt);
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
          const err = (t, field) => formErr(f, '#pyErr', t, field);
          if (!mid) return err('Choose who paid.');
          const k = kind(), amount = S.int(el.amount.value), day = S.fromIso(el.day.value);
          const ap = amountProblem(amount);
          if (ap) return err(ap, 'amount');
          const dp = paidProblem(day);
          if (dp) return err(dp, 'day');
          const base = { amount, method: method(), note: el.note.value, day };
          base.due = el.due.checked ? dueShow($('#pyDue', card), priceOf(k), el.amount.value, true) : 0;
          let pay = null;
          if (k === 'plan') {
            const s = S.fromIso(el.start.value), sp = startProblem(s);
            if (sp) return err(sp, 'start');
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
          paidView(card, close, pay, o, k === 'other' ? 0 : base.due);
        });
      }, { focus: false });
  }
  // again: shown once more after the bill, without the confetti.
  function paidView(card, close, pay, o, due, again) {
    const m = S.member(pay.mid);
    const line = pay.kind === 'plan' ? first(m.name) + '’s ' + m.planName + ' plan is valid till ' + dateY(m.expiry) + '.' : pay.label + ', ' + m.name + '.';
    $('#modalTitle', card).textContent = 'Payment saved';
    $('.modal-body', card).innerHTML = '<div class="ok-wrap">' + OK + '<b class="ok-t">' + money(pay.amount) + ' saved</b><p class="muted">' + esc(line) + '</p>' + (due ? dueLine(due, 'to collect later. It stays on Today until it’s paid.') : '') +
      '<div class="ok-acts col"><button class="btn wa" type="button" data-ok="receipt">' + icon('chat') + ' Send receipt on WhatsApp</button>' + '<button class="btn ghost" type="button" data-ok="bill">' + icon('receipt') + ' Send bill (PDF)</button>' +
      (o.thenCheckIn ? '<button class="btn primary" type="button" data-ok="checkin">' + icon('check') + ' Check in now</button>' : '') +
      '<button class="btn ghost" type="button" data-ok="done">Done</button></div></div>';
    if (!again) U.burstAt($('.ok-big', card));
    $('.modal-body', card).addEventListener('click', (e) => {
      const b = e.target.closest('[data-ok]');
      if (!b) return;
      if (b.dataset.ok === 'receipt') sendMsg(m, 'receipt', null, { amount: money(pay.amount), item: pay.label });
      if (b.dataset.ok === 'bill') CB.bill.member(pay.id, { back: () => U.modal('Payment saved', '', (c2, close2) => paidView(c2, close2, pay, o, due, true), { focus: false }) });
      if (b.dataset.ok === 'checkin') { close(); doCheckIn(m.id); }
      if (b.dataset.ok === 'done') { if (o.back) o.back(); else close(); }
    });
  }
  function payEditModal(pid, back) {
    const p = S.payment(pid);
    if (!p) return;
    U.modal('Edit payment',
      '<form class="form" id="fPe" novalidate><p class="muted">' + esc(p.name || 'Member') + (p.mid ? ' · ' + p.mid : '') + '</p>' +
        '<button class="btn ghost wide" type="button" id="peBill">' + icon('receipt') + ' Send bill (PDF)' + (p.bn ? ' · ' + esc(p.bn) : '') + '</button>' +
        '<label class="fld"><span>For</span><input name="label" maxlength="60" value="' + esc(p.label) + '"></label>' +
        '<div class="two"><label class="fld"><span>Amount (₹)</span><input name="amount" inputmode="numeric" maxlength="9" value="' + p.amount + '"></label><label class="fld"><span>Paid on</span><input type="date" name="day" value="' + S.iso(p.t) + '"' + dlim(null, 0) + '></label></div>' +
        '<div class="fld"><span>Paid by</span>' + seg('method', METHOD_OPTS, p.method) + '</div>' +
        '<label class="fld"><span>Note</span><input name="note" maxlength="120" value="' + esc(p.note) + '"></label>' +
        (p.kind === 'plan' ? '<p class="fine">Editing or deleting this doesn’t change the member’s plan dates. Use Edit details on the member for that.</p>' : '') +
        '<p class="err" id="peErr" role="alert"></p>' +
        '<div class="modal-actions"><button class="btn ghost red-t" type="button" id="peDel">' + icon('trash') + ' Delete</button><button class="btn ghost" type="button" id="peBack">Cancel</button><button class="btn primary" type="submit">Save</button></div></form>',
      (card, close) => {
        const f = $('#fPe', card), el = f.elements;
        const done = () => { refresh(); if (back) back(); else close(); };
        $('#peBack', card).addEventListener('click', () => { if (back) back(); else close(); });
        $('#peBill', card).addEventListener('click', () => CB.bill.member(pid, { back: () => payEditModal(pid, back) }));
        $('#peDel', card).addEventListener('click', () => U.confirm({ title: 'Delete this payment?', text: esc(money(p.amount) + ' · ' + p.label + ' · ' + dateY(p.t)) + '. It’s removed from your totals.', ok: 'Delete payment', danger: true, onOk: () => { S.deletePayment(pid); U.toast('Payment deleted'); refresh(); if (back) back(); } }));
        f.addEventListener('submit', (e) => {
          e.preventDefault();
          const amount = S.int(el.amount.value), day = S.fromIso(el.day.value);
          const pe = amountProblem(amount) || paidProblem(day, S.sod(p.t));
          if (pe) { formErr(f, '#peErr', pe, amountProblem(amount) ? 'amount' : 'day'); return; }
          S.updatePayment(pid, { label: el.label.value, amount, day, method: ($('input[name=method]:checked', card) || {}).value, note: el.note.value });
          U.toast('Payment updated');
          done();
        });
      }, { focus: false });
  }

  /* Money still to pay: collect all of it or part of it. "Forget it" is for a discount. */
  function collectModal(id, back) {
    const m = S.member(id), due = m ? fx.due(m) : 0;
    if (!m) return;
    if (!due) { U.toast(first(m.name) + ' has nothing left to pay'); return; }
    const g = S.state.gym, what = fx.dueFor(m), myQr = S.payQrInfo(g.pay && g.pay.qrText);
    U.modal('Collect from ' + first(m.name),
      '<form class="form" id="fCol" novalidate><div class="py-who">' + av(m.name) + '<span class="who"><b>' + esc(m.name) + '</b><small>' + money(due) + ' still to pay for ' + esc(what) + '</small></span></div>' +
        '<div class="two"><label class="fld"><span>Amount paid now (₹)</span><input name="amount" inputmode="numeric" maxlength="9" autocomplete="off" value="' + due + '"></label><label class="fld"><span>Paid on</span><input type="date" name="day" value="' + S.iso(Date.now()) + '"' + dlim(-730, 0) + '></label></div>' +
        '<div class="fld"><span>Paid by</span>' + seg('method', METHOD_OPTS, U.pref('paym', 'cash')) + '</div><div id="colUpi"></div>' +
        '<label class="fld"><span>Note (optional)</span><input name="note" maxlength="120" placeholder="e.g. UPI ref 4312"></label>' +
        '<p class="fine" id="colLeft"></p><p class="err" id="colErr" role="alert"></p>' +
        '<div class="modal-actions"><button class="btn ghost red-t" type="button" id="colForget">Forget it</button><button class="btn ghost" type="button" id="colBack">Cancel</button><button class="btn primary" type="submit" id="colGo">Save</button></div></form>',
      (card, close) => {
        const f = $('#fCol', card), el = f.elements;
        let qrOn = false;
        const method = () => ($('input[name=method]:checked', card) || {}).value || 'cash';
        const upd = () => {
          const a = S.int(el.amount.value) || 0;
          $('#colGo', card).textContent = a > 0 ? 'Save ' + money(Math.min(a, due)) : 'Save';
          $('#colLeft', card).textContent = a > 0 && a < due ? money(due - a) + ' will still be left to pay.' : '';
          const box = $('#colUpi', card);
          if (method() === 'bank') box.innerHTML = bankFacts(Math.min(a, due));
          else if (method() !== 'upi' || !myQr || ex()) box.innerHTML = '';
          else if (!qrOn) box.innerHTML = '<button class="btn ghost sm" type="button" id="colQr">' + icon('qr') + ' Show your QR for the member to scan</button>';
          else box.innerHTML = deskQr(myQr, Math.min(a, due));
        };
        upd();
        el.amount.addEventListener('input', upd);
        card.addEventListener('change', (e) => { if (e.target.name === 'method') upd(); });
        card.addEventListener('click', (e) => { if (e.target.closest('#colQr')) { qrOn = true; upd(); } });
        $('#colBack', card).addEventListener('click', () => { if (back) back(); else close(); });
        $('#colForget', card).addEventListener('click', () => U.confirm({ title: 'Forget ' + money(due) + '?', text: 'Use this if you gave a discount or won’t collect it. It’s taken off ' + esc(first(m.name)) + '’s profile, and nothing is added to Money.', ok: 'Forget it', onOk: () => { S.clearDue(id); U.toast(first(m.name) + ' has nothing left to pay'); refresh(); if (back) back(); } }));
        f.addEventListener('submit', (e) => {
          e.preventDefault();
          const err = (t) => { $('#colErr', card).textContent = t; };
          const a = S.int(el.amount.value), day = S.fromIso(el.day.value);
          if (!(a > 0)) return err('Please type the amount paid, in rupees.');
          if (a > due) return err('That’s more than the ' + money(due) + ' still to pay. Record anything extra with Other payment.');
          const dp = paidProblem(day);
          if (dp) return err(dp);
          const r = S.collectDue(id, { amount: a, method: method(), note: el.note.value, day });
          U.setPref('paym', method());
          refresh();
          $('#modalTitle', card).textContent = 'Payment saved';
          $('.modal-body', card).innerHTML = '<div class="ok-wrap">' + OK + '<b class="ok-t">' + money(r.total) + ' collected</b><p class="muted">' + esc(m.name) + ' · ' + esc(what) + '</p>' +
            (r.left ? dueLine(r.left, 'still to pay') : '<p class="muted">Nothing left to pay.</p>') +
            '<div class="ok-acts col"><button class="btn wa" type="button" data-ok="receipt">' + icon('chat') + ' Send receipt on WhatsApp</button>' + '<button class="btn ghost" type="button" data-ok="bill">' + icon('receipt') + ' Send bill (PDF)</button>' + '<button class="btn ghost" type="button" data-ok="done">Done</button></div></div>';
          U.burstAt($('.ok-big', card));
          $('.modal-body', card).addEventListener('click', (ev) => {
            const b = ev.target.closest('[data-ok]');
            if (!b) return;
            if (b.dataset.ok === 'receipt') sendMsg(m, 'receipt', null, { amount: money(r.total), item: 'your ' + what + ' balance' });
            if (b.dataset.ok === 'bill') CB.bill.member(r.pays[0].id, { back });
            if (b.dataset.ok === 'done') { if (back) back(); else close(); }
          });
        });
      }, { focus: false });
  }

  /* Personal training: a pack of sessions with a trainer. Each session is marked when it's done,
     and the trainer's share is worked out from the sessions done in each month. */
  function ptPrice(coach, n, mine) {
    const k = (mine && (!coach || mine.coach === coach) ? mine : null) || S.lastPT(coach) || S.lastPT('');
    if (k && k.n) return Math.round(k.price / k.n * n / 100) * 100;
    const a = S.state.addons.find((x) => x.cat === 'training' && /personal|pt\b/i.test(x.name));
    if (!a) return '';
    return a.unit === 'session' ? a.price * n : Math.round(a.price * n / 12 / 100) * 100;
  }
  function ptStartModal(id, back) {
    const m = S.member(id);
    if (!m) return;
    const mine = m.pt || m.ptLog[0] || null, last = mine || S.lastPT(''), names = S.coaches();
    const n0 = last ? last.n : 12, sizes = PT_SIZES.concat(PT_SIZES.includes(n0) ? [] : [n0]).sort((a, b) => a - b);
    const coach0 = last ? last.coach : names[0] || '';
    U.modal((m.pt ? 'New training pack for ' : 'Personal training for ') + first(m.name),
      '<form class="form" id="fPt" novalidate><p class="muted">One-on-one sessions with a trainer. Mark each session when it’s done. Gymzaro counts what’s left and works out the trainer’s share.</p>' +
        '<div class="fld"><span>Sessions in the pack</span><div class="picks" role="radiogroup" aria-label="Sessions">' + sizes.map((n) => '<label class="pick"><input type="radio" name="n" value="' + n + '"' + (n === n0 ? ' checked' : '') + '><span>' + n + '</span></label>').join('') + '</div></div>' +
        '<label class="fld"><span>Trainer</span><input name="coach" maxlength="30" list="ptCoaches" value="' + esc(coach0) + '" placeholder="Trainer’s name" autocomplete="off" autocapitalize="words"><datalist id="ptCoaches">' + names.map((c) => '<option value="' + esc(c) + '">').join('') + '</datalist></label>' +
        '<div class="two"><label class="fld"><span>Price of the pack (₹)</span><input name="price" inputmode="numeric" maxlength="9" autocomplete="off"></label><label class="fld"><span>Trainer’s share (%)</span><input name="share" type="number" inputmode="numeric" min="0" max="100" value="' + (last ? last.share : 50) + '"></label></div>' +
        '<label class="check"><input type="checkbox" name="pay" checked><span>Record the payment now</span></label>' +
        '<div id="ptPay"><div class="two"><label class="fld"><span>Amount paid (₹)</span><input name="amount" inputmode="numeric" maxlength="9" autocomplete="off"></label><label class="fld"><span>Paid on</span><input type="date" name="day" value="' + S.iso(Date.now()) + '"' + dlim(-730, 0) + '></label></div>' + dueChk('ptDue') +
          '<div class="fld"><span>Paid by</span>' + seg('method', METHOD_OPTS, U.pref('paym', 'cash')) + '</div></div>' +
        '<p class="err" id="ptErr" role="alert"></p>' +
        '<div class="modal-actions"><button class="btn ghost" type="button" id="ptBack">Cancel</button><button class="btn primary" type="submit">' + icon('check') + ' Start the pack</button></div></form>',
      (card, close) => {
        const f = $('#fPt', card), el = f.elements;
        let priceSet = false, amountSet = false;
        const n = () => +(($('input[name=n]:checked', card) || {}).value || n0);
        const upd = () => {
          if (!priceSet) el.price.value = ptPrice(el.coach.value.trim(), n(), mine);
          if (!amountSet) el.amount.value = el.price.value;
          $('#ptPay', card).hidden = !el.pay.checked;
          dueShow($('#ptDue', card), S.int(el.price.value) || 0, el.amount.value, el.pay.checked);
        };
        upd();
        card.addEventListener('change', (e) => { if (['n', 'coach', 'pay'].includes(e.target.name)) upd(); });
        el.price.addEventListener('input', () => { priceSet = true; upd(); });
        el.amount.addEventListener('input', () => { amountSet = true; upd(); });
        $('#ptBack', card).addEventListener('click', () => { if (back) back(); else close(); });
        f.addEventListener('submit', (e) => {
          e.preventDefault();
          const err = (t, field) => formErr(f, '#ptErr', t, field);
          const price = S.int(el.price.value), share = S.int(el.share.value), amount = S.int(el.amount.value), day = S.fromIso(el.day.value);
          const cn = S.nameProblem(el.coach.value, { person: true, empty: 'Please type the trainer’s name.' });
          if (cn) return err(cn, 'coach');
          const pp = amountProblem(price, 'price of the pack');
          if (pp) return err(pp, 'price');
          if (!(share >= 0 && share <= 100)) return err('The trainer’s share should be between 0 and 100.', 'share');
          if (el.pay.checked) {
            const ap = amountProblem(amount, 'amount paid');
            if (ap) return err(ap, 'amount');
            const dp = paidProblem(day);
            if (dp) return err(dp, 'day');
          }
          const due = el.pay.checked && el.due.checked ? dueShow($('#ptDue', card), price, el.amount.value, true) : 0;
          const how = ($('input[name=method]:checked', card) || {}).value || 'cash';
          const r = S.startPT(id, { n: n(), coach: el.coach.value, price, share, pay: el.pay.checked, amount, method: how, day, due });
          if (!r || !r.m.pt) return err('That didn’t save. Please try again.');
          if (el.pay.checked) U.setPref('paym', how);
          refresh();
          const k = r.m.pt, fn = esc(first(m.name));
          $('#modalTitle', card).textContent = 'Training pack started';
          $('.modal-body', card).innerHTML = '<div class="ok-wrap">' + OK + '<b class="ok-t">' + plural(k.n, 'session') + (k.coach ? ' with ' + esc(k.coach) : '') + '</b><p class="muted">Mark each session on Today or on ' + fn + '’s profile. ' + fn + ' sees the sessions left in their app.</p>' +
            (due ? dueLine(due, 'to collect later') : '') +
            '<div class="ok-acts col">' + (r.pay ? '<button class="btn wa" type="button" data-ok="receipt">' + icon('chat') + ' Send receipt on WhatsApp</button>' + '<button class="btn ghost" type="button" data-ok="bill">' + icon('receipt') + ' Send bill (PDF)</button>' : '') +
            (fx.inToday(r.m) && !fx.ptToday(r.m) ? '<button class="btn primary" type="button" data-ok="session">' + icon('check') + ' Mark today’s session</button>' : '') +
            '<button class="btn ghost" type="button" data-ok="done">Done</button></div></div>';
          U.burstAt($('.ok-big', card));
          $('.modal-body', card).addEventListener('click', (ev) => {
            const b = ev.target.closest('[data-ok]');
            if (!b) return;
            if (b.dataset.ok === 'receipt') sendMsg(r.m, 'receipt', null, { amount: money(r.pay.amount), item: r.pay.label.toLowerCase() });
            if (b.dataset.ok === 'bill') CB.bill.member(r.pay.id, { back });
            if (b.dataset.ok === 'session') { S.ptSession(id); refresh(); U.toast('Session marked. ' + plural(fx.ptLeft(r.m), 'session') + ' left'); if (back) back(); else close(); }
            if (b.dataset.ok === 'done') { if (back) back(); else close(); }
          });
        });
      }, { focus: false });
  }
  function ptModal(id, back) {
    const m = S.member(id);
    if (!m) return;
    if (!m.pt) { ptStartModal(id, back); return; }
    const k = m.pt, left = fx.ptLeft(m), done = fx.ptToday(m);
    const dots = '<div class="pt-dots" aria-hidden="true">' + Array.from({ length: k.n }, (x, i) => '<i' + (i < k.used.length ? ' class="on"' : '') + '></i>').join('') + '</div>';
    const log = k.used.map((t, i) => '<li><span>Session ' + (i + 1) + '</span><span>' + date(t, { weekday: 'short', day: 'numeric', month: 'short' }) + '</span></li>').reverse().join('');
    const hist = m.ptLog.map((x) => '<li><span>' + x.used.length + ' of ' + plural(x.n, 'session') + (x.coach ? ' with ' + esc(x.coach) : '') + '</span><span>' + date(x.t, { month: 'short', year: 'numeric' }) + '</span></li>').join('');
    U.modal('Personal training · ' + first(m.name),
      '<div class="pt-head"><b>' + (left ? plural(left, 'session') + ' left' : 'All sessions used') + '</b><small>' + k.used.length + ' of ' + k.n + ' done' + (k.coach ? ' · with ' + esc(k.coach) : '') + '</small>' + dots + '</div>' +
      '<div class="pt-acts">' + (left ? (done ? '<span class="in-today big">' + icon('check') + ' Today’s session is marked</span><button class="btn ghost" type="button" data-pt="undo">' + icon('undo') + ' Undo</button>' : '<button class="btn primary" type="button" data-pt="do">' + icon('check') + ' Session done today</button>') : '<button class="btn primary" type="button" data-pt="new">' + icon('plus') + ' Start a new pack</button>') + '</div>' +
      '<dl class="facts"><div><dt>Started</dt><dd>' + dateY(k.t) + '</dd></div><div><dt>Price</dt><dd>' + money(k.price) + '</dd></div><div><dt>Trainer’s share</dt><dd>' + k.share + '% <small>' + money(Math.round(k.price * k.share / 100)) + ' for the pack</small></dd></div><div><dt>Per session</dt><dd>' + money(Math.round(k.price / k.n)) + '</dd></div></dl>' +
      (log ? '<h4 class="pf-h">Sessions done</h4><ol class="pt-log">' + log + '</ol>' : '<p class="muted sm pt-none">No sessions marked yet.</p>') +
      (hist ? '<h4 class="pf-h">Earlier packs</h4><ul class="pt-log">' + hist + '</ul>' : '') +
      '<div class="pf-more">' + (back ? btnP('back', 'Back', 'back') : '') + (left ? btnP('new', 'New pack', 'plus') + btnP('end', 'End this pack', 'x', 'danger') : '') + '</div>',
      (card) => card.addEventListener('click', (e) => {
        const b = e.target.closest('[data-pt],[data-pa]');
        if (!b) return;
        const a = b.dataset.pt || b.dataset.pa;
        if (a === 'do') {
          const l = S.ptSession(id);
          refresh();
          U.toast(l ? 'Session marked. ' + plural(l, 'session') + ' left' : 'Session marked. That was the last one, so offer the next pack.', 'ok', { label: 'Undo', fn: () => { S.undoPtSession(id); refresh(); } });
          ptModal(id, back);
        }
        if (a === 'undo') { S.undoPtSession(id); refresh(); U.toast('Session removed'); ptModal(id, back); }
        if (a === 'new') ptStartModal(id, () => ptModal(id, back));
        if (a === 'back' && back) back();
        if (a === 'end') U.confirm({ title: 'End this pack?', text: 'The ' + plural(k.used.length, 'session') + ' done still count for the trainer’s share. The ' + plural(left, 'session') + ' left are dropped.', ok: 'End the pack', danger: true, onOk: () => { S.endPT(id); refresh(); U.toast('Pack ended'); if (back) back(); } });
      }), { focus: false, cls: 'sheet' });
  }

  /* The workout plan a member sees in their app. */
  const woPick = (v, name, sub, about, on) => '<label class="wo-pick"><input type="radio" name="wo" value="' + v + '"' + (on ? ' checked' : '') + '><span><b>' + esc(name) + '</b><small>' + esc(sub) + '</small>' + (about ? '<em>' + esc(about) + '</em>' : '') + '</span></label>';
  function workoutModal(id, back) {
    const m = S.member(id), T = CB.train;
    if (!m) return;
    U.modal('Workout plan for ' + first(m.name),
      '<form class="form" id="fWo"><p class="muted">It shows in ' + esc(first(m.name)) + '’s app with each day’s exercises, and they tick off workouts as they go.</p>' +
        '<div class="wo-picks" role="radiogroup" aria-label="Workout plan">' + T.PLANS.map((p) => woPick(p.id, p.name, p.per + ' days a week · ' + p.lvl, p.about, m.wo === p.id)).join('') +
        woPick('', 'Let them choose', 'They pick a plan in their app', '', !m.wo) + '</div>' +
        '<div class="modal-actions"><button class="btn ghost" type="button" id="woBack">Cancel</button><button class="btn primary" type="submit">Save</button></div></form>',
      (card, close) => {
        $('#woBack', card).addEventListener('click', () => { if (back) back(); else close(); });
        $('#fWo', card).addEventListener('submit', (e) => {
          e.preventDefault();
          const v = ($('input[name=wo]:checked', card) || {}).value || '';
          S.setWorkout(id, v);
          refresh();
          if (back) back(); else close();
          U.toast(v ? 'Saved. Send ' + first(m.name) + ' their link to see it.' : 'Saved. ' + first(m.name) + ' can pick a plan in their app.', 'ok', { label: 'Send link', fn: () => sendMsg(m, 'pass') });
        });
      }, { focus: false, cls: 'sheet' });
  }

  /* Expenses: rent, salaries, bills. Money in minus these is what's left. */
  function expenseModal(id, pre) {
    const x = id ? S.expense(id) : Object.assign({ cat: 'rent', amount: '', method: U.pref('expm', 'cash'), note: '', t: Date.now() }, pre || {});
    if (!x) return;
    U.modal(id ? 'Edit expense' : 'Add an expense',
      '<form class="form" id="fExp" novalidate>' +
        '<div class="fld"><span>What was it for?</span><div class="picks" role="radiogroup" aria-label="Type of expense">' + EXP_OPTS.map(([k, l]) => '<label class="pick"><input type="radio" name="cat" value="' + k + '"' + (k === x.cat ? ' checked' : '') + '><span>' + esc(l) + '</span></label>').join('') + '</div></div>' +
        '<div class="two"><label class="fld"><span>Amount (₹)</span><input name="amount" inputmode="numeric" maxlength="11" value="' + esc(x.amount) + '" autocomplete="off"></label><label class="fld"><span>Paid on</span><input type="date" name="day" value="' + S.iso(x.t) + '"' + dlim(null, 0) + '></label></div>' +
        '<div class="fld"><span>Paid by</span>' + seg('method', METHOD_OPTS, x.method) + '</div>' +
        '<label class="fld"><span>Note (optional)</span><input name="note" maxlength="120" value="' + esc(x.note) + '" placeholder="e.g. December rent, Ravi’s salary"></label>' +
        '<p class="err" id="exErr" role="alert"></p>' +
        '<div class="modal-actions">' + (id ? '<button class="btn ghost red-t" type="button" id="exDel">' + icon('trash') + ' Delete</button>' : '') + '<button class="btn ghost" type="button" data-close>Cancel</button><button class="btn primary" type="submit">Save expense</button></div></form>',
      (card, close) => {
        const f = $('#fExp', card), el = f.elements;
        if (id) $('#exDel', card).addEventListener('click', () => U.confirm({ title: 'Delete this expense?', text: esc(money(x.amount) + ' · ' + (S.EXP_CATS[x.cat] || x.cat) + ' · ' + dateY(x.t)), ok: 'Delete', danger: true, onOk: () => { S.deleteExpense(id); U.toast('Expense deleted'); refresh(); } }));
        f.addEventListener('submit', (e) => {
          e.preventDefault();
          const err = (t, field) => formErr(f, '#exErr', t, field);
          const amount = S.int(el.amount.value), day = S.fromIso(el.day.value);
          const ap = amount === 0 ? 'Please type the amount, in rupees.' : amountProblem(amount, 'amount', 10000000);
          if (ap) return err(ap, 'amount');
          const dp = paidProblem(day, id ? S.sod(x.t) : undefined);
          if (dp) return err(dp, 'day');
          const method = ($('input[name=method]:checked', card) || {}).value || 'cash';
          S.saveExpense({ id, cat: ($('input[name=cat]:checked', card) || {}).value, amount, method, note: el.note.value, day });
          U.setPref('expm', method);
          const d = new Date(day);
          vs.mon = d.getFullYear() * 12 + d.getMonth();
          close();
          refresh();
          U.toast(id ? 'Expense updated' : 'Expense added: ' + money(amount));
        });
      }, { focus: false });
  }

  /* Class timetable */
  function daysText(days) {
    const on = S.WEEK.filter((d) => days.includes(d));
    if (on.length === 7) return 'Every day';
    if (on.length === 6 && !days.includes(0)) return 'Mon to Sat';
    if (on.length === 5 && !days.includes(0) && !days.includes(6)) return 'Mon to Fri';
    return on.map((d) => S.DAY_NAMES[d]).join(', ');
  }
  /* Is the gym open for the whole of something that starts at `start` (minutes after midnight) and lasts
     `mins`, on each of these days? Returns a message for the first day it isn't, or ''. */
  function closedFor(days, start, mins) {
    const h = S.gymHours();
    if (!S.hasHours(h)) return '';
    const open = (d, m) => (m < 1440 ? S.openAt(h, d, m) : S.openAt(h, d, m) || S.openAt(h, (d + 1) % 7, m - 1440));
    for (const d of S.WEEK.filter((x) => days.includes(x))) {
      const pts = [];
      for (let m = start; m < start + mins; m += 15) pts.push(m);
      pts.push(start + Math.max(0, mins - 1));
      if (!open(d, start)) return 'The gym is closed at ' + U.hm(S.fromMin(start)) + ' on ' + U.FULL_DAYS[d] + '. Opening hours: ' + U.hoursLine(h) + '.';
      if (!pts.every((m) => open(d, m))) return 'This class would still be on after the gym closes on ' + U.FULL_DAYS[d] + '. Opening hours: ' + U.hoursLine(h) + '.';
    }
    return '';
  }
  const classLine = (c) => daysText(c.days) + ' · ' + U.hm(c.time) + ' · ' + c.mins + ' min' + (c.coach ? ' · ' + c.coach : '');
  function classModal(id) {
    const c = id ? S.klass(id) : { name: '', days: [1, 3, 5], time: '07:00', mins: 45, coach: '' };
    if (!c) return;
    const lens = [30, 45, 60, 90].concat([30, 45, 60, 90].includes(c.mins) ? [] : [c.mins]).sort((a, b) => a - b);
    U.modal(id ? 'Edit class' : 'Add a class',
      '<form class="form" id="fClass" novalidate>' +
        '<label class="fld"><span>Class name</span><input name="name" maxlength="30" value="' + esc(c.name) + '" placeholder="e.g. Zumba, Yoga, HIIT" autocapitalize="words"></label>' +
        '<div class="fld"><span>Days</span><div class="picks days">' + S.WEEK.map((d) => '<label class="pick"><input type="checkbox" name="d" value="' + d + '"' + (c.days.includes(d) ? ' checked' : '') + '><span>' + S.DAY_NAMES[d] + '</span></label>').join('') + '</div></div>' +
        '<div class="two"><label class="fld"><span>Starts at</span><input type="time" name="time" value="' + esc(c.time) + '"></label><label class="fld"><span>Length</span><select name="mins">' + lens.map((n) => '<option value="' + n + '"' + (n === c.mins ? ' selected' : '') + '>' + n + ' min</option>').join('') + '</select></label></div>' +
        '<label class="fld"><span>Trainer (optional)</span><input name="coach" maxlength="30" list="clCoaches" value="' + esc(c.coach) + '" autocomplete="off" autocapitalize="words"><datalist id="clCoaches">' + S.coaches().map((x) => '<option value="' + esc(x) + '">').join('') + '</datalist></label>' +
        '<p class="err" id="clErr" role="alert"></p><div class="modal-actions">' + (id ? '<button class="btn ghost red-t" type="button" id="clDel">' + icon('trash') + ' Delete</button>' : '') + '<button class="btn ghost" type="button" data-close>Cancel</button><button class="btn primary" type="submit">Save class</button></div></form>',
      (card, close) => {
        const f = $('#fClass', card), el = f.elements;
        if (id) $('#clDel', card).addEventListener('click', () => U.confirm({ title: 'Delete ' + c.name + '?', text: 'It’s removed from your timetable.', ok: 'Delete class', danger: true, onOk: () => { S.deleteClass(id); U.toast('Class deleted'); refresh(); } }));
        f.addEventListener('submit', (e) => {
          e.preventDefault();
          const err = (t, field) => formErr(f, '#clErr', t, field);
          const days = $$('input[name=d]:checked', card).map((i) => +i.value);
          const nm = S.nameProblem(el.name.value, { empty: 'Please give the class a name.' });
          if (nm) return err(nm, 'name');
          if (!days.length) return err('Choose at least one day.');
          if (!/^\d{2}:\d{2}$/.test(el.time.value)) return err('Please choose the time it starts.', 'time');
          const cn = S.nameProblem(el.coach.value, { person: true, optional: true });
          if (cn) return err('Trainer: ' + cn, 'coach');
          const shut = closedFor(days, S.toMin(el.time.value), +el.mins.value);
          if (shut) return err(shut, 'time');
          S.saveClass({ id, name: el.name.value, days, time: el.time.value, mins: +el.mins.value, coach: el.coach.value });
          U.toast('Class saved');
          close();
          refresh();
        });
      }, { focus: true });
  }

  /* A poster with a QR code for the gym's page, to print and stick up at the desk. */
  function posterModal() {
    const g = S.state.gym, link = S.pageLink();
    U.modal('QR poster for your gym',
      '<p class="muted">Print it and put it up at the desk or the door. People scan it to see your plans' + (trialsOn() ? ' and book a free trial' : ', prices and timings') + '. If you change prices, print a new one.</p>' +
      '<div class="poster" id="poster"><div class="poster-in">' + (g.area ? '<small>' + esc(g.area) + '</small>' : '') + '<h2>' + esc(g.name) + '</h2><p>' + (trialsOn() ? 'Scan to see our plans and prices<br>and book a free trial' : 'Scan to see our plans,<br>prices and timings') + '</p>' + U.qrSvg(link, 'QR code for ' + g.name + '’s page', 'L') +
        (trialsOn() ? '<b>' + icon('check') + ' Free trial workout</b>' : g.phone ? '<b>' + icon('chat') + ' WhatsApp ' + esc(g.phone) + '</b>' : '') + (U.hoursRows(S.gymHours()).length ? '<span class="poster-t">' + U.hoursRows(S.gymHours()).map((r) => esc(r[0] + ': ' + r[1])).join('<br>') + '</span>' : '') + '<span class="poster-by">Made with Gymzaro</span></div></div>' +
      '<p class="fine">If printing doesn’t open here, take a screenshot of the poster and print that.</p>' +
      '<div class="modal-actions"><button class="btn ghost" type="button" data-close>Close</button><button class="btn primary" type="button" id="psPrint">' + icon('print') + ' Print</button></div>',
      wirePrint, { focus: false, cls: 'sheet' });
  }
  // The Print button of a poster: prints only the poster.
  function wirePrint(card) {
    $('#psPrint', card).addEventListener('click', () => {
      const off = () => { document.body.classList.remove('printing'); window.removeEventListener('afterprint', off); };
      document.body.classList.add('printing');
      window.addEventListener('afterprint', off);
      try { window.print(); } catch (e) { off(); U.toast('Printing is blocked here. Take a screenshot instead.', 'warn'); }
      setTimeout(off, 1500);
    });
  }

  /* ---------- QR check-in ----------
     Every gym has its own check-in QR, made at setup. Members scan it with their Gymzaro app, and the check-in
     goes to Gymzaro online (js/cloud.js), where it waits until this phone picks it up: every minute while the
     app is open, when it's opened again and when the internet comes back. */
  const Q = CB.cloud;
  const qrReady = () => Q.ready() && !ex();
  const qrLive = () => qrReady() && !!S.state.online && !!Q.session();
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  let qrBusy = null, qrTimer = 0, qrSoonT = 0, qrErr = null;

  function qrErrText(e) {
    const c = e && e.code;
    if (c === 'offline') return 'No internet right now. Members’ check-ins wait online and arrive when this phone is back online.';
    if (c === 'signedOut') return 'Signed out. Sign in again to get check-ins on this phone.';
    if (c === 'PERMISSION_DENIED') return 'Gymzaro online refused this. Its rules may not be published yet (see firestore.rules).';
    if (c === 'taken') return 'This QR belongs to a different Gymzaro account.';
    if (c === 'BAD_KEY') return 'Gymzaro online isn’t set up right: check apiKey and projectId in js/config.js.';
    if (c === 'NO_DATABASE') return 'Gymzaro online has no database yet. In Firebase, open Firestore Database and press Create database.';
    return 'Couldn’t reach Gymzaro online. It tries again every minute.';
  }
  function authText(e, email) {
    switch (e && e.code) {
      case 'INVALID_LOGIN_CREDENTIALS': case 'INVALID_PASSWORD': case 'EMAIL_NOT_FOUND': return 'That email and password don’t match. Check them, or tap “Forgot password?”.';
      case 'INVALID_EMAIL': case 'MISSING_EMAIL': return 'That email address doesn’t look right.';
      case 'WEAK_PASSWORD': return 'The password needs at least 6 letters or numbers.';
      case 'TOO_MANY_ATTEMPTS_TRY_LATER': return 'Too many tries. Wait a few minutes, then try again.';
      case 'USER_DISABLED': return 'This account has been switched off.';
      case 'OPERATION_NOT_ALLOWED': case 'ADMIN_ONLY_OPERATION': case 'CONFIGURATION_NOT_FOUND': return 'Email sign-in isn’t switched on in Gymzaro online yet (Firebase → Authentication → Email/Password).';
      case 'taken': return 'This gym’s QR belongs to a different Gymzaro account' + (email ? ' (' + email + ')' : '') + '. Sign in with that account, or make a new QR code.';
      default: return qrErrText(e);
    }
  }

  // Sends members' secret codes and picks up their check-ins. loud: say how it went, even when nothing came.
  function qrSync(loud) {
    if (!qrLive() || !isUnlocked()) return Promise.resolve();
    if (qrBusy) return qrBusy;
    qrBusy = (async () => {
      const gid = S.state.qr.id;
      try {
        if (S.state.online.kp) { await Q.setGym(S.state.qr, S.state.gym.name); S.qrSynced({ kp: 0 }); }
        const up = S.qrUploads();
        if (up.length) { await Q.putMembers(gid, up); S.qrUploaded(up.map((x) => x.id), gid); }
        const del = S.state.online ? S.state.online.del.slice() : [];
        if (del.length) { await Q.dropMembers(gid, del); S.qrDeleted(del); }
        const list = await Q.inbox(gid);
        // The QR or the account changed meanwhile: the next round picks these up.
        if (!S.state.online || !S.state.qr || S.state.qr.id !== gid) return;
        const got = S.qrCheckins(list);
        if (list.length) await Q.clear(list.map((x) => x.name));
        S.qrSynced({ last: Date.now() });
        qrErr = null;
        if (got.length) qrArrived(got);
        else if (loud) U.toast('All up to date. No new check-ins.');
        await pageSync(gid);
      } catch (e) {
        qrErr = e;
        if (e.code !== 'offline') console.warn('Gymzaro online:', e.code);
        if (loud) U.toast(qrErrText(e), 'warn');
      } finally {
        qrBusy = null;
        qrShowStatus();
      }
    })();
    return qrBusy;
  }
  /* The gym's page (plans, prices, timings), kept online so a new person who scans the check-in QR sees it. Sent when
     it changes, and once a week so its "Prices as of" date stays recent. It never holds up check-ins: when Gymzaro
     online refuses it (its rules from before 27 December 2026), it's tried again when the app next opens, or in
     6 hours. */
  let pageWait = 0;
  async function pageSync(gid) {
    const on = S.state.online;
    if (!on || !S.state.qr || S.state.qr.id !== gid || ex() || Date.now() < pageWait) return;
    const sig = S.pageSig();
    if (on.pg === sig && Date.now() - (on.pgAt || 0) < 7 * 864e5) return;
    const code = S.pageCode();
    if (code.length > 20000) return;
    try {
      await Q.pagePut(gid, code);
      S.qrSynced({ pg: sig, pgAt: Date.now() });
    } catch (e) {
      if (e.code === 'PERMISSION_DENIED') pageWait = Date.now() + 6 * 36e5;
      else if (e.code !== 'offline') console.warn('Gymzaro online (page):', e.code);
    }
  }
  // Soon after a member is added or deleted, so a new member can check in straight away.
  function qrSoon() { clearTimeout(qrSoonT); if (qrLive()) qrSoonT = setTimeout(() => qrSync(), 1200); }
  const qrWake = () => { if (!document.hidden) qrSync(); };
  function qrStart() {
    qrStop();
    if (!Q.ready()) return;
    qrTimer = setInterval(() => { if (!document.hidden) qrSync(); }, 60000);
    document.addEventListener('visibilitychange', qrWake);
    window.addEventListener('online', qrWake);
    qrSync();
  }
  function qrStop() {
    clearInterval(qrTimer); clearTimeout(qrSoonT); qrTimer = 0;
    document.removeEventListener('visibilitychange', qrWake);
    window.removeEventListener('online', qrWake);
  }
  // Members' check-ins arrived: tell the owner, and show them on Today.
  function qrArrived(got) {
    if (!host) return;
    if (!U.modalOpen() && (sec === 'today' || sec === 'members')) refresh(); else tabs();
    if (got.length === 1) {
      const m = got[0].m, owes = fx.due(m), ended = fx.left(m) < 0;
      U.toast(first(m.name) + ' checked in with the QR at ' + time(got[0].at) + (ended ? ' · plan ended ' + date(m.expiry) : '') + (owes > 0 ? ' · ' + money(owes) + ' to collect' : ''), ended || owes > 0 ? 'warn' : 'ok', { label: 'Open', fn: () => profile(m.id) });
    } else {
      const ended = got.filter((x) => fx.left(x.m) < 0).length;
      U.toast(plural(got.length, 'member') + ' checked in with the QR' + (ended ? ' · ' + ended + ' with an ended plan' : ''), ended ? 'warn' : 'ok', { label: 'See', fn: todayLogModal });
    }
  }

  // The status line in Settings → Check-in QR.
  function qrStatus() {
    const on = S.state.online;
    if (ex()) return ['off', 'The example gym can’t turn this on. Set up your own gym to use it.'];
    if (!Q.ready()) return ['off', '<b>Not connected yet.</b> QR check-in starts working once Gymzaro online is connected. Until then, members check in at the desk.'];
    if (!on) return ['off', '<b>Off.</b> Turn it on, then print your QR poster and put it up at the entrance.'];
    if (!Q.session()) return ['warn', '<b>Signed out on this phone.</b> Sign in to get members’ check-ins here. Until then they wait online.'];
    if (qrErr) return ['warn', '<b>On.</b> ' + esc(qrErrText(qrErr))];
    return ['on', '<b>On.</b> ' + (on.last ? 'Checked for new check-ins ' + U.ago(on.last) + '.' : 'Checking for check-ins…')];
  }
  const qrStatHtml = () => { const s = qrStatus(); return '<p class="qr-stat ' + s[0] + '" id="qrStat"><i></i><span>' + s[1] + '</span></p>'; };
  function qrShowStatus() { const el = host && $('#qrStat', host); if (el) el.outerHTML = qrStatHtml(); }
  function qrCard() {
    const on = S.state.online, live = qrLive();
    let acts;
    if (!qrReady()) acts = btn('qrPoster', 'See the QR poster', 'qr');
    else if (!on) acts = btn('qrOn', 'Turn on QR check-in', 'check', 'primary') + btn('qrPoster', 'See the QR poster', 'qr');
    else if (!live) acts = btn('qrOn', 'Sign in', 'lock', 'primary') + btn('qrPoster', 'QR poster', 'qr');
    else acts = btn('qrPoster', 'Print QR poster', 'print', 'primary') + btn('qrNow', 'Check now', 'refresh') + btn('qrNew', 'New QR code', 'qr') + (Y.isOn() ? '' : btn('qrOut', 'Sign out', 'out'));
    return setCard('set-qr', 'Check-in QR', 'Your gym’s own QR code. Members scan it with their Gymzaro app to check in, so no one needs to be at the desk.',
      '<div class="qr-set"><div class="qr-mini">' + U.qrSvg(S.ciLink(), 'Your gym’s check-in QR', 'L') + '</div><div>' + qrStatHtml() +
        (on && live ? '<p class="fine">New people who scan it with their phone’s camera see your plans and prices. Account: ' + esc(on.email) + '. If a member’s app has no “Scan to check in” button, send them their app link again: open the member and tap Send app link.</p>' : '') + '</div></div>' +
      '<div class="row-btns">' + acts + '</div>');
  }

  // Shown once, when a new gym finishes setup: the gym's own check-in QR, made for it just now.
  function readyModal() {
    const g = S.state.gym, can = qrReady();
    U.modal(g.name + ' is ready',
      '<div class="ok-wrap"><div class="qr-ready">' + U.qrSvg(S.ciLink(), 'Check-in QR for ' + g.name, 'L') + '</div>' +
        '<b class="ok-t">Your own check-in QR</b>' +
        '<p class="muted">Gymzaro made this QR for ' + esc(g.name) + ' just now. No other gym has the same one. Members scan it with their Gymzaro app to check in' + (can ? '.' : ', once Gymzaro online is connected.') + '</p>' +
        '<div class="ok-acts">' + (can ? '<button class="btn ghost" type="button" data-close>Later</button><button class="btn primary" type="button" id="rdOn">' + icon('check') + ' Turn on QR check-in</button>'
          : '<button class="btn ghost" type="button" data-close>OK</button><button class="btn primary" type="button" id="rdPoster">' + icon('qr') + ' See the QR poster</button>') + '</div>' +
        '<p class="fine">It’s always on Today, under Check in a member, and in Settings → Check-in QR.</p></div>',
      (card) => {
        const on = $('#rdOn', card), po = $('#rdPoster', card);
        if (on) on.addEventListener('click', qrTurnOn);
        if (po) po.addEventListener('click', qrPosterModal);
      }, { focus: false });
  }

  // The poster for the gym's wall.
  function qrPosterModal() {
    const g = S.state.gym, live = qrLive();
    U.modal('Check-in QR poster',
      '<p class="muted">' + (live ? 'Print it and put it up at the entrance, where members can scan it as they come in.' : qrReady() && !ex() ? 'Turn on QR check-in in Settings before you put this up, so members’ check-ins reach you.' : 'Members can scan this once QR check-in is turned on.') + '</p>' +
      '<div class="poster ci-poster" id="poster"><div class="poster-in">' + (g.area ? '<small>' + esc(g.area) + '</small>' : '') + '<h2>' + esc(g.name) + '</h2>' +
        '<b class="ci-go">' + icon('scan') + ' Scan to check in</b>' + U.qrSvg(S.ciLink(), 'Check-in QR for ' + g.name, 'L') +
        '<ol class="ci-steps"><li>Open your <b>Gymzaro</b> app</li><li>Tap <b>Scan to check in</b></li><li>Point your camera at this QR</li></ol>' +
        '<span class="poster-by">New here? Scan it with your phone’s camera to see our plans and prices.</span></div></div>' +
      '<p class="fine">If printing doesn’t open here, take a screenshot of the poster and print that.</p>' +
      '<div class="modal-actions"><button class="btn ghost" type="button" data-close>Close</button><button class="btn primary" type="button" id="psPrint">' + icon('print') + ' Print</button></div>',
      wirePrint, { focus: false, cls: 'sheet' });
  }

  /* "Turn on QR check-in". With the owner login signed in, it uses that account straight away; signed out, the
     owner signs in to the login; without a login, it asks for an account (qrOnModal). */
  function qrTurnOn() {
    const y = S.state.sync, s = Q.session();
    if (!Y.isOn()) { qrOnModal(); return; }
    if (!s || !y || s.uid !== y.uid) { U.closeModal(); loginIn(); return; }
    if (S.state.online) { qrSync(true); return; }
    const done = busyModal('Turning on QR check-in…');
    (async () => {
      try { await Q.claimGym(S.state.qr, S.state.gym.name); } catch (x) {
        if (x.code !== 'taken') throw x;
        S.newQrKey(true);
        await Q.claimGym(S.state.qr, S.state.gym.name);
      }
      S.qrOn({ email: s.email, uid: s.uid });
      S.qrSynced({ kp: 0 });
    })().then(() => { done(); qrErr = null; qrSync(); paint(false); qrDoneModal(); }, (x) => { done(); U.toast(authText(x), 'warn'); paint(false); });
  }
  // Turn on QR check-in with a Gymzaro online account, or sign in again on this phone.
  function qrOnModal() {
    const on = S.state.online;
    U.modal(on ? 'Sign in to Gymzaro online' : 'Turn on QR check-in',
      '<p class="muted">' + (on ? 'QR check-in is on for this gym with <b>' + esc(on.email) + '</b>. Sign in to get members’ check-ins on this phone.' :
        'Members will check in by scanning your gym’s QR with their Gymzaro app. Make an account for your gym, and their check-ins come to this phone. On a new phone, sign in with the same email and password.') + '</p>' +
      '<form class="form" id="fQr" novalidate>' +
        '<label class="fld"><span>Email</span><input name="email" type="email" inputmode="email" autocomplete="email" autocapitalize="off" spellcheck="false" maxlength="120" value="' + esc(on ? on.email : '') + '" placeholder="e.g. irontemple@gmail.com"></label>' +
        '<label class="fld"><span>Password</span><input name="pass" type="password" autocomplete="' + (on ? 'current-password' : 'new-password') + '" maxlength="100" placeholder="At least 6 letters or numbers"></label>' +
        '<p class="err" id="qrErr" role="alert"></p>' +
        '<div class="modal-actions"><button class="btn ghost" type="button" id="qrForgot">Forgot password?</button><button class="btn primary" type="submit">' + (on ? 'Sign in' : 'Turn on') + '</button></div></form>',
      (card, close) => {
        const f = $('#fQr', card), el = f.elements, go = $('button[type=submit]', f);
        const err = (t, n) => formErr(f, '#qrErr', t, n);
        const wait = (yes) => { go.disabled = yes; go.textContent = yes ? 'Please wait…' : on ? 'Sign in' : 'Turn on'; };
        $('#qrForgot', card).addEventListener('click', () => {
          const email = el.email.value.trim().toLowerCase();
          if (!EMAIL_RE.test(email)) { err('Type your email first, then tap “Forgot password?”.', 'email'); return; }
          Q.resetPassword(email).then(() => U.toast('If this email has an account, a link to set a new password is on its way.'), (e) => err(authText(e)));
        });
        f.addEventListener('submit', async (e) => {
          e.preventDefault();
          const email = el.email.value.trim().toLowerCase(), pass = el.pass.value;
          if (!EMAIL_RE.test(email)) return err('Please type a proper email address, like name@gmail.com.', 'email');
          if (pass.length < 6) return err('The password needs at least 6 letters or numbers.', 'pass');
          err('');
          wait(true);
          try {
            let s;
            if (on) s = await Q.signIn(email, pass, false);
            else {
              try { s = await Q.signIn(email, pass, true); } catch (x) { if (x.code !== 'EMAIL_EXISTS') throw x; s = await Q.signIn(email, pass, false); }
            }
            try { await Q.claimGym(S.state.qr, S.state.gym.name); } catch (x) {
              // First time on, and this QR's ID is somehow taken: make a fresh QR and use that.
              if (x.code !== 'taken' || on) throw x;
              S.newQrKey(true);
              await Q.claimGym(S.state.qr, S.state.gym.name);
            }
            if (on) S.qrSynced({ email: s.email, uid: s.uid }); else S.qrOn({ email: s.email, uid: s.uid });
            S.qrSynced({ kp: 0 });
            qrErr = null;
            close();
            qrSync();
            paint(false);
            if (!on) qrDoneModal(); else U.toast('Signed in. Members’ check-ins now come to this phone.');
          } catch (x) {
            // Signed in, but not with the account that owns this gym's QR.
            if (x.code === 'taken') Q.signOut();
            if (card.isConnected) { err(authText(x, on && on.email), /PASSWORD|LOGIN|EMAIL_NOT/.test(x.code || '') ? 'pass' : ''); wait(false); }
          }
        });
      }, { focus: true });
  }
  function qrDoneModal() {
    U.modal('QR check-in is on', '<div class="ok-wrap">' + OK + '<b class="ok-t">Members can check in with the QR</b><p class="muted">They open their Gymzaro app, tap Scan to check in and point the camera at your gym’s QR. You see them on Today.</p>' +
      '<ol class="steps-l"><li>Print your QR poster and put it up at the entrance.</li><li>If a member’s app has no “Scan to check in” button, send them their app link again.</li></ol>' +
      '<div class="ok-acts"><button class="btn ghost" type="button" data-close>Done</button><button class="btn primary" type="button" id="qdPoster">' + icon('print') + ' Print QR poster</button></div></div>',
      (card) => $('#qdPoster', card).addEventListener('click', qrPosterModal), { focus: false });
  }


  /* ---------- owner login (js/sync.js) ----------
     The gym's data, saved online with the owner's email and password: nothing is lost with a phone, and the owner's
     phone, the desk's phone and a laptop share one gym. QR check-in uses the same account. */
  const Y = CB.sync;
  const loginReady = () => Q.ready() && !ex();
  // QR check-in's account, when it's on here: the owner login must be the same one.
  const qrAcct = () => (S.state.online && S.state.online.email) || '';
  const support = () => (CB.config && CB.config.support && CB.config.support.email) || '';
  const coded = (code) => { const e = new Error(code); e.code = code; return e; };
  function syncErrText(c) {
    const mail = support(), write = mail ? ' If it lasts, email ' + mail + '.' : '';
    if (c === 'offline') return 'No internet right now. Your changes are safe on this device and go online when it’s back.';
    if (c === 'signedOut') return 'Signed out. Sign in again to keep saving online.';
    if (c === 'PERMISSION_DENIED') return 'Gymzaro online isn’t taking saves right now. Your data is safe on this device, and it tries again by itself.' + write;
    if (c === 'tooBig') return 'Your gym’s data is too big to save online in one piece. Your data is safe on this device.' + (mail ? ' Please email ' + mail + '.' : '');
    if (c === 'newer') return 'Another phone or laptop saved with a newer Gymzaro. Close Gymzaro and open it again to update.';
    if (c === 'empty') return 'No gym is saved online for this login.';
    if (c === 'broken') return 'The online copy couldn’t be read. Your data is safe on this device.' + write;
    if (c === 'BAD_KEY' || c === 'NO_DATABASE') return qrErrText({ code: c });
    return 'Couldn’t reach Gymzaro online. It tries again by itself.';
  }
  // The status line in Settings → Owner login.
  function loginStatus() {
    const i = Y.info();
    switch (i.st) {
      case 'off': return ['off', '<b>Off.</b> Your gym’s data is only on this device.'];
      case 'signedOut': return ['warn', '<b>Signed out on this device.</b> Sign in again to keep saving online. Until then, changes stay on this device.'];
      case 'gone': return ['warn', '<b>The online copy was deleted</b> on another phone or laptop. This device still has everything, but isn’t saving online.'];
      case 'busy': return ['on', '<b>On.</b> Saving…'];
      case 'wait': return ['on', '<b>On.</b> ' + (navigator.onLine === false ? 'No internet. Your changes are safe on this device and go online when it’s back.' : 'Saving your latest changes…')];
      case 'err': return ['warn', '<b>On.</b> ' + esc(syncErrText(i.code))];
      default: return ['on', '<b>On.</b> Everything is saved online' + (i.at ? ', last saved ' + U.ago(i.at) : '') + '.'];
    }
  }
  const loginStatHtml = () => { const s = loginStatus(); return '<p class="qr-stat ' + s[0] + '" id="loginStat"><i></i><span>' + s[1] + '</span></p>'; };
  function loginShowStatus() { const el = host && $('#loginStat', host); if (el) el.outerHTML = loginStatHtml(); }
  function loginCard() {
    if (!Q.ready()) return '';
    if (ex()) return setCard('set-login', 'Owner login', 'The example gym can’t be saved online. Set up your own gym to use it.', '');
    const i = Y.info();
    let acts;
    if (i.st === 'off') acts = qrAcct() ? btn('loginOn', 'Turn on', 'check', 'primary') : btn('loginMake', 'Make a login', 'userPlus', 'primary') + btn('loginHave', 'I already have a login', 'lock');
    else if (i.st === 'signedOut') acts = btn('loginIn', 'Sign in', 'lock', 'primary') + btn('loginOut', 'Sign out of this device', 'out');
    else if (i.st === 'gone') acts = btn('loginAgain', 'Save online again', 'upload', 'primary') + btn('loginStop', 'Stop saving online', 'x');
    else acts = btn('loginNow', 'Save now', 'refresh') + btn('loginOut', 'Sign out of this device', 'out') + btn('loginDrop', 'Delete online copy', 'trash');
    const sub = i.st === 'off' ? 'Save your gym online with your email and a password. If this phone is lost or reset, sign in on a new one and everything comes back. The desk phone or a laptop can use the same login.'
      : 'Your gym is saved online with <b>' + esc(i.email) + '</b>. Sign in with it on another phone or laptop to use the same gym there. The PIN stays on each device.';
    return setCard('set-login', 'Owner login', sub, loginStatHtml() +
      (i.st === 'off' && qrAcct() ? '<p class="fine">It uses your check-in QR account, ' + esc(qrAcct()) + '.</p>' : '') +
      '<div class="row-btns">' + acts + '</div>');
  }
  // On Today, for a gym without a login, once the Getting started list is hidden (until then it's a step there).
  function loginNudge() {
    if (!loginReady() || Y.isOn() || !S.state.members.length || +U.pref('loginLater', '0') > Date.now()) return '';
    if (U.pref('chkHide', '') !== '1') return '';
    return '<section class="card inst-o" id="loginCard"><span class="m-ic lime">' + icon('lock') + '</span><div class="inst-t"><b>Keep your gym safe online</b><small>' +
      'Your gym’s data is only on this device. Make an owner login, and if the device is lost or reset, sign in on a new one and everything comes back.</small>' +
      '<div class="row-btns">' + (qrAcct() ? btn('loginOn', 'Turn on', 'lock', 'primary') : btn('loginMake', 'Make a login', 'lock', 'primary')) + '<button class="link" type="button" data-act="loginLater">Not now</button></div></div></section>';
  }

  /* Email and password. o: { title, text, email, fixed (the email can't be changed), create (a new login), ok,
     done(session, close, err) } — done may reject with a coded error, shown in the form. */
  function authModal(o) {
    U.modal(o.title, '<p class="muted">' + o.text + '</p><form class="form" id="fAuth" novalidate>' +
      '<label class="fld"><span>Email</span><input name="email" type="email" inputmode="email" autocomplete="' + (o.create ? 'email' : 'username') + '" autocapitalize="off" spellcheck="false" maxlength="120" value="' + esc(o.email || '') + '"' + (o.fixed ? ' readonly' : '') + ' placeholder="e.g. irontemple@gmail.com"></label>' +
      '<label class="fld"><span>' + (o.create ? 'Choose a password' : 'Password') + '</span><input name="pass" type="password" autocomplete="' + (o.create ? 'new-password' : 'current-password') + '" maxlength="100" placeholder="At least 6 letters or numbers"' + (o.email ? ' autofocus' : '') + '></label>' +
      (o.create ? '<p class="fine">Use an email you check: if you forget the password, a link to set a new one is sent there.</p>' : '') +
      '<p class="err" id="auErr" role="alert"></p>' +
      '<div class="modal-actions"><button class="btn ghost" type="button" id="auForgot">Forgot password?</button><button class="btn primary" type="submit">' + esc(o.ok) + '</button></div></form>',
      (card, close) => {
        const f = $('#fAuth', card), el = f.elements, go = $('button[type=submit]', f);
        const err = (t, n) => formErr(f, '#auErr', t, n);
        const wait = (yes) => { go.disabled = yes; go.textContent = yes ? 'Please wait…' : o.ok; };
        $('#auForgot', card).addEventListener('click', () => {
          const email = el.email.value.trim().toLowerCase();
          if (!EMAIL_RE.test(email)) { err('Type your email first, then tap “Forgot password?”.', 'email'); return; }
          Q.resetPassword(email).then(() => U.toast('If this email has a login, a link to set a new password is on its way.'), (e) => err(loginErrText(e)));
        });
        f.addEventListener('submit', async (e) => {
          e.preventDefault();
          const email = el.email.value.trim().toLowerCase(), pass = el.pass.value;
          if (!EMAIL_RE.test(email)) return err('Please type a proper email address, like name@gmail.com.', 'email');
          if (pass.length < 6) return err('The password needs at least 6 letters or numbers.', 'pass');
          err('');
          wait(true);
          try {
            const s = o.create ? await makeLogin(email, pass) : await Q.signIn(email, pass, false);
            await o.done(s, close, err);
          } catch (x) {
            // The form may be gone (a please-wait note took its place): then the problem shows as a message.
            if (card.isConnected) { err(loginErrText(x), /PASSWORD|LOGIN|EMAIL_NOT|EXISTS_PW/.test(x.code || '') ? 'pass' : ''); wait(false); } else U.toast(loginErrText(x), 'warn');
          }
        });
      }, { focus: true });
  }
  const LOGIN_ERRS = {
    EXISTS_PW: 'This email already has a Gymzaro login, and that isn’t its password. Type its password, or tap “Forgot password?”.',
    otherUser: 'That’s a different login from the one this gym uses.',
    empty: 'No gym is saved online for this login.',
    PERMISSION_DENIED: 'Saving online isn’t ready yet. Please try again later.',
  };
  // What went wrong, in the login forms (the check-in QR's own words are about check-ins).
  function loginErrText(x) {
    const c = (x && x.code) || '';
    if (c in LOGIN_ERRS) return LOGIN_ERRS[c];
    if (c === 'offline') return 'No internet right now. Please try again when you’re online.';
    if (c === 'tooBig' || c === 'newer' || c === 'broken') return syncErrText(c);
    const t = authText(x);
    return t === qrErrText(null) ? 'Couldn’t reach Gymzaro online. Please try again.' : t;
  }
  // A please-wait note while something goes online.
  function busyModal(text) {
    let shut = null;
    U.modal('Please wait', '<p class="muted">' + text + '</p>', (card, close) => { shut = close; }, { focus: false });
    return () => { if (shut) shut(); };
  }

  // Signed in: turns on owner login here. If the login has a gym online already, the owner chooses which one to keep.
  async function startOnline(s) {
    const head = await Y.peek();
    if (!head) {
      const done = busyModal('Saving your gym online…');
      try { await Y.enable('push'); } catch (e) { done(); Y.forget(); throw e; }
      done();
      paint(false);
      U.toast('Your gym is saved online. Sign in with ' + s.email + ' on another phone or laptop to use it there.');
      return;
    }
    chooseModal(head);
  }
  // This device has a gym, and the login has one online too.
  function chooseModal(head) {
    const g = S.state.gym, n = S.state.members.length;
    U.modal('This login already has a gym online',
      '<p class="muted">Online: <b>' + esc(head.gym || 'a gym') + '</b>, ' + plural(+head.mem || 0, 'member') + (head.t ? ', saved ' + U.ago(head.t) : '') + '.<br>On this device: <b>' + esc(g.name) + '</b>, ' + plural(n, 'member') + '.</p>' +
      '<p class="muted">Which one do you want to keep? If they’re the same gym, keep the one with your latest changes.</p>' +
      '<div class="pick-list"><button class="btn ghost wide" type="button" id="chUse">' + icon('download') + '<span><b>Use the online gym here</b><small>This device’s gym is replaced. A backup of it is downloaded first.</small></span></button>' +
      '<button class="btn ghost wide" type="button" id="chPut">' + icon('upload') + '<span><b>Put this device’s gym online</b><small>The online gym is replaced by this one, on every phone signed in with this login.</small></span></button></div>' +
      '<div class="modal-actions"><button class="btn ghost" type="button" data-close>Cancel</button></div>',
      (card, close) => {
        $('#chUse', card).addEventListener('click', () => { close(); adopt(); });
        $('#chPut', card).addEventListener('click', () => {
          close();
          U.confirm({ title: 'Replace the online gym?', text: '<b>' + esc(head.gym || 'The online gym') + '</b> is replaced by <b>' + esc(g.name) + '</b> from this device. This can’t be undone.', ok: 'Replace it', danger: true,
            onOk: async () => {
              const done = busyModal('Saving your gym online…');
              try { await Y.enable('replace', head); done(); paint(false); U.toast('Done. Your gym from this device is saved online.'); } catch (e) { done(); Y.forget(); U.toast(loginErrText(e), 'warn'); paint(false); }
            } });
        });
      }, { focus: false });
  }
  // The gym saved online comes to this device, in place of what's here (after a backup of it is downloaded).
  async function adopt() {
    if (S.state.setup && !ex()) {
      const name = 'gymzaro-backup-' + S.iso(Date.now()) + '.json';
      if (U.download(name, S.exportData(), 'application/json')) S.markBackup();
    }
    const done = busyModal('Getting your gym from Gymzaro online…');
    try { await Y.enable('adopt'); } catch (e) {
      done(); Y.forget();
      U.toast(loginErrText(e), 'warn');
      draw();
      return;
    }
    done();
    wiz = null; setUnlocked(true); sec = 'today'; U.setPref('osec', 'today'); U.setPref('pinGone', '');
    draw();
    window.scrollTo({ top: 0, behavior: 'instant' });
    U.toast('Signed in. ' + S.state.gym.name + ' is on this device now.');
    qrSync();
  }
  // Setup's "Already use Gymzaro? Sign in".
  function signInModal() {
    authModal({ title: 'Sign in', text: 'Sign in with your owner login to open your gym on this device.', ok: 'Sign in',
      done: async (s, close) => {
        const head = await Y.peek();
        close();
        if (head) { adopt(); return; }
        U.modal('No gym online yet', '<p class="muted">No gym is saved online for <b>' + esc(s.email) + '</b> yet. Set up your gym now, and it’s saved online with this login.</p>' +
          '<div class="modal-actions"><button class="btn ghost" type="button" id="ngNo">Cancel</button><button class="btn primary" type="button" id="ngGo">Set up my gym</button></div>',
          (card, shut) => {
            $('#ngNo', card).addEventListener('click', () => { shut(); Q.signOut(); });
            $('#ngGo', card).addEventListener('click', () => { shut(); if (!wiz) draw(); wiz.login = true; wiz.step = 1; draw(); window.scrollTo({ top: 0, behavior: 'instant' }); });
          }, { focus: false });
      } });
  }
  // Settings and Today: turn owner login on for the gym on this device.
  function loginMake() {
    authModal({ title: 'Make your owner login', text: 'Your gym is then saved online too. If this device is lost or reset, sign in on a new one with the same email and password, and everything comes back.', ok: 'Make login', create: true,
      done: async (s, close) => { await startOnline(s); close(); } });
  }
  function loginHave() {
    authModal({ title: 'Sign in', text: 'Sign in with your owner login. This gym is then saved online with it.', ok: 'Sign in',
      done: async (s, close) => { close(); await startOnline(s).catch((e) => U.toast(loginErrText(e), 'warn')); } });
  }
  // With QR check-in on, the login is its account.
  function loginOn() {
    const s = Q.session(), on = S.state.online;
    if (s && on && s.uid === on.uid) { startOnline(s).catch((e) => U.toast(loginErrText(e), 'warn')); return; }
    authModal({ title: 'Turn on owner login', text: 'Type the password of your check-in QR account. Your gym is then saved online with it.', email: qrAcct(), fixed: true, ok: 'Turn on',
      done: async (x, close) => {
        if (on && x.uid !== on.uid) throw coded('otherUser');
        S.qrSynced({ email: x.email, uid: x.uid });
        close();
        await startOnline(x).catch((e) => U.toast(loginErrText(e), 'warn'));
      } });
  }
  // Signed out on this device (the password changed, or the sign-in ended): sign in again.
  function loginIn() {
    const i = Y.info();
    authModal({ title: 'Sign in again', text: 'Sign in with your owner login to keep saving this gym online.', email: i.email, fixed: true, ok: 'Sign in',
      done: async (s, close) => {
        const y = S.state.sync;
        if (!y || s.uid !== y.uid) { Q.signOut(); throw coded('otherUser'); }
        close();
        qrErr = null;
        Y.run('poll');
        qrSync();
        paint(false);
        U.toast('Signed in. Saving online again.');
      } });
  }
  // Forgot the PIN: the owner login opens the app instead, and the PIN goes.
  function pinByLogin() {
    const i = Y.info();
    authModal({ title: 'Forgot the PIN?', text: 'Sign in with your owner login to open the app. The PIN is then turned off, and you can set a new one in Settings.', email: i.email, fixed: true, ok: 'Sign in',
      done: async (s, close) => {
        const y = S.state.sync;
        if (!y || s.uid !== y.uid) throw coded('otherUser');
        close();
        S.setPin('');
        setUnlocked(true);
        draw();
        Y.run('poll');
        qrSync();
        U.toast('PIN turned off. Set a new one in Settings → PIN lock.');
      } });
  }
  // Removes the gym from this device; it stays online. Anything not online yet is offered as a backup first.
  function loginOut() {
    const i = Y.info();
    U.confirm({ title: 'Sign out of this device?', text: '<b>' + esc(S.state.gym.name) + '</b> is removed from this device. It stays saved online with ' + esc(i.email) + ', and comes back when you sign in again.', ok: 'Sign out',
      onOk: leaveDevice });
  }
  // Sign out and Start again (with a login): the latest changes go online first, or are offered as a backup.
  async function leaveDevice() {
    const done = busyModal('Saving your latest changes online…');
    let all = false;
    try { all = await Y.flush(); } catch (e) { all = false; }
    done();
    const out = () => { Q.signOut(); Y.forget(); startOver(); U.toast('Signed out. Your gym is saved online.'); };
    if (all) { out(); return; }
    U.modal('Some changes aren’t online yet', '<p class="muted">' + esc(syncErrText(Y.info().code || (navigator.onLine === false ? 'offline' : ''))) + '</p><p class="muted">If you sign out now, they’re lost. Download a backup first, so you can restore them later.</p>' +
      '<div class="modal-actions"><button class="btn ghost" type="button" data-close>Cancel</button><button class="btn red" type="button" id="soGo">' + icon('download') + ' Download backup and sign out</button></div>',
      (card, close) => $('#soGo', card).addEventListener('click', () => {
        const name = 'gymzaro-backup-' + S.iso(Date.now()) + '.json';
        if (!U.download(name, S.exportData(), 'application/json')) { U.toast(NO_DL, 'warn'); return; }
        close(); out();
      }), { focus: false });
  }
  // Deletes the online copy (after the password, as it can't be undone). Every device keeps its own data.
  function loginDrop() {
    const i = Y.info();
    authModal({ title: 'Delete the online copy?', text: '<b>' + esc(S.state.gym.name) + '</b> is deleted from Gymzaro online. This device keeps everything, and stops saving online. Other phones signed in with this login keep what they have. Type your password to confirm.', email: i.email, fixed: true, ok: 'Delete online copy',
      done: async (s, close) => {
        const y = S.state.sync;
        if (!y || s.uid !== y.uid) throw coded('otherUser');
        await Y.dropOnline();
        close();
        paint(false);
        U.toast('The online copy is deleted. Your gym is still on this device.');
      } });
  }
  // Members another phone gave the same number at the same moment: told once there's no form open.
  let renamedWait = [];
  function renamedNote() {
    if (!renamedWait.length || U.modalOpen()) return;
    const list = renamedWait;
    renamedWait = [];
    U.modal(list.length === 1 ? 'A member’s number changed' : 'Some members’ numbers changed',
      '<p class="muted">' + (list.length === 1 ? 'Another phone added a member at the same moment as this one, so this member got a new number. Their app link changed too: send it again' : 'Another phone added members at the same moment as this one, so these members got new numbers. Their app links changed too: send them again') + ' (open the member, then Send app link).</p>' +
      '<ul class="steps-l">' + list.map((x) => '<li><b>' + esc(x.name) + '</b> is now ' + esc(x.to) + ' (was ' + esc(x.from) + ')</li>').join('') + '</ul>' +
      '<div class="modal-actions"><button class="btn primary" type="button" data-close>OK</button></div>', null, { focus: false });
  }
  // News from another phone: redraw, unless the owner is typing or a form is open (then on the next news).
  let syncStale = false;
  function onSync(e) {
    const d = (e && e.detail) || {};
    if (!host) return;
    if (d.renamed && d.renamed.length) renamedWait = renamedWait.concat(d.renamed);
    if (d.changed) syncStale = true;
    const a = document.activeElement, typing = !!(a && host.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.id !== 'ciQ' && a.id !== 'memQ');
    if (syncStale && !U.modalOpen() && !typing) {
      syncStale = false;
      if (!S.state.setup || !$('#oMain', host)) { if (S.state.setup || !wiz) draw(); }
      else if (isUnlocked()) {
        $$('.o-gym b, .o-top b', host).forEach((b) => { b.textContent = S.state.gym.name; });
        refresh();
      }
    }
    loginShowStatus();
    renamedNote();
  }

  /* ---------- Enquiries ---------- */
  function leadsView() {
    const ls = S.state.leads, c = {};
    STAGES.forEach(([k]) => { c[k] = ls.filter((l) => l.stage === k).length; });
    // With free trials off, the "Trial booked" list only shows while someone is still booked in.
    const stages = STAGES.filter(([k]) => k !== 'trial' || trialsOn() || c.trial);
    if (!stages.some(([k]) => k === vs.leadF)) vs.leadF = 'new';
    const list = ls.filter((l) => l.stage === vs.leadF).sort((a, b) => (vs.leadF === 'trial' ? (a.trialAt || 0) - (b.trialAt || 0) : b.t - a.t));
    const hint = { new: trialsOn() ? 'Reply the same day and offer a free trial.' : 'Reply the same day, while they’re still keen. When they join, press Joined.', trial: 'After the trial, ask how it went and offer a plan.', joined: 'Enquiries that became members.', lost: 'People who said no. Try again in a month or two.' };
    return head('Enquiries', 'People who asked about joining', btn('addLead', 'Add enquiry', 'plus', 'primary')) +
      '<div class="chips">' + stages.map(([k, l]) => '<button class="chip' + (vs.leadF === k ? ' on' : '') + '" type="button" data-act="leadF" data-f="' + k + '" aria-pressed="' + (vs.leadF === k) + '">' + l + ' <span>' + c[k] + '</span></button>').join('') + '</div>' +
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
  // After the first reply: book a free trial, or, for a gym without trials, mark them as joined.
  const nextStep = () => (trialsOn() ? btn('ltrial', 'Book trial', 'calendar') : btn('ljoin', 'Joined', 'userPlus', 'primary'));
  function leadActs(l) {
    if (l.stage === 'new') return callBtn(l.phone) + btn('lwa', 'WhatsApp', 'chat', 'wa', ' data-msg="enquiry"') + nextStep();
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
      '<dl class="facts"><div><dt>Stage</dt><dd>' + stage + '</dd></div>' + (trialsOn() || l.trialAt ? '<div><dt>Trial</dt><dd>' + (l.trialAt ? date(l.trialAt, { weekday: 'short', day: 'numeric', month: 'short' }) + ', ' + time(l.trialAt) : '—') + '</dd></div>' : '') +
      '<div><dt>Last reply</dt><dd>' + (l.contacted ? U.ago(l.contacted) : 'Not yet') + '</dd></div><div><dt>Note</dt><dd>' + esc(l.note || '—') + '</dd></div></dl>' +
      '<div class="pf-acts">' + (ex() || !S.waNum(l.phone) ? '<button class="btn" type="button" data-la="nocall">' + icon('phone') + ' Call</button>' : '<a class="btn" href="tel:+' + S.waNum(l.phone) + '" data-la="call">' + icon('phone') + ' Call</a>') +
        '<button class="btn wa" type="button" data-la="wa">' + icon('chat') + ' WhatsApp</button>' +
        (l.stage === 'joined' ? '' : (trialsOn() || l.trialAt ? '<button class="btn" type="button" data-la="trial">' + icon('calendar') + ' ' + (l.trialAt ? 'Change trial' : 'Book trial') + '</button>' : '') + '<button class="btn primary" type="button" data-la="join">' + icon('userPlus') + ' Joined</button>') + '</div>' +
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
      '<form class="form" id="fLead" novalidate><div class="two"><label class="fld"><span>Name</span><input name="name" maxlength="60" autocapitalize="words" value="' + esc(l.name) + '"></label>' +
        '<label class="fld"><span>Mobile number</span><input name="phone" type="tel" inputmode="tel" maxlength="16" placeholder="e.g. 98765 43210" value="' + esc(l.phone) + '"></label></div>' +
        '<div class="fld"><span>How did they find you?</span>' + seg('source', S.SOURCES.map((s) => [s, s]), l.source) + '</div>' +
        '<div class="fld" id="lfRefF"' + (l.source === 'Friend' ? '' : ' hidden') + '><span>Which member sent them? (optional)</span><div id="lfRef"></div></div>' +
        '<label class="fld"><span>Note (optional)</span><input name="note" maxlength="120" value="' + esc(l.note) + '" placeholder="e.g. wants morning batch, asked about PT"></label>' +
        '<p class="err" id="lfErr" role="alert"></p><div class="modal-actions"><button class="btn ghost" type="button" data-close>Cancel</button><button class="btn primary" type="submit" id="lfGo">' + (id ? 'Save' : 'Add enquiry') + '</button></div></form>',
      (card, close) => {
        const f = $('#fLead', card), el = f.elements;
        const getRef = refPicker($('#lfRef', card), l.ref);
        const src = () => ($('input[name=source]:checked', card) || {}).value || 'Other';
        f.addEventListener('change', (e) => { if (e.target.name === 'source') $('#lfRefF', card).hidden = src() !== 'Friend'; });
        const dup = dupGuard($('#lfGo', card), id ? 'Save' : 'Add enquiry', el.phone);
        f.addEventListener('submit', (e) => {
          e.preventDefault();
          const err = (t, field) => formErr(f, '#lfErr', t, field);
          const nm = S.nameProblem(el.name.value, { person: true, empty: 'Please type their name.' });
          if (nm) return err(nm, 'name');
          // The number is optional here (some people only walk in), but if it's typed it must be right.
          if (el.phone.value.trim()) { const ph = S.phoneProblem(el.phone.value); if (ph) return err(ph, 'phone'); }
          const same = el.phone.value.trim() && (!id || S.waNum(el.phone.value) !== S.waNum(l.phone)) && samePhone(el.phone.value, id);
          if (same && !dup.ok()) { dup.warn(id ? 'Save anyway' : 'Add anyway'); return err(same.text + ' already has this number. Check it isn’t the same person, then press ' + (id ? 'Save' : 'Add') + ' anyway.', 'phone'); }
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
    const l = S.lead(id), h = S.gymHours();
    // A new trial starts at 6 pm tomorrow, or, if the gym is closed then, an hour after it next opens.
    let t0 = l.trialAt || S.addDays(S.sod(Date.now()), 1) + 18 * 36e5;
    if (!l.trialAt && S.hasHours(h)) {
      for (let k = 1; k <= 7; k++) {
        const dd = S.addDays(S.sod(Date.now()), k), wd = new Date(dd).getDay(), sl = S.slots(h, wd);
        if (!sl.length) continue;
        t0 = dd + (S.openAt(h, wd, 1080) ? 1080 : Math.max(sl[0][0], Math.min(sl[0][0] + 60, sl[0][1] - 30))) * 6e4;
        break;
      }
    }
    const d0 = new Date(t0), two = (n) => (n < 10 ? '0' : '') + n;
    const hl = U.hoursLine(h);
    U.modal('Book a free trial', '<p class="muted">For ' + esc(l.name) + '.' + (hl ? ' Opening hours: ' + esc(hl) + '.' : '') + '</p><form class="form" id="fTrial" novalidate><div class="two"><label class="fld"><span>Day</span><input type="date" name="day" value="' + S.iso(t0) + '"' + dlim(0, 60) + '></label>' +
      '<label class="fld"><span>Time</span><input type="time" name="time" value="' + two(d0.getHours()) + ':' + two(d0.getMinutes()) + '"></label></div><p class="err" id="trErr" role="alert"></p>' +
      '<div class="modal-actions"><button class="btn ghost" type="button" data-close>Cancel</button><button class="btn primary" type="submit">Book trial</button></div></form>',
      (card) => {
        const f = $('#fTrial', card), el = f.elements;
        f.addEventListener('submit', (e) => {
          e.preventDefault();
          const d = S.fromIso(el.day.value), tm = /^(\d{1,2}):(\d{2})$/.exec(el.time.value);
          const err = (t, field) => formErr(f, '#trErr', t, field);
          if (d == null) return err('Please choose the day of the trial.', 'day');
          if (!tm) return err('Please choose the time of the trial.', 'time');
          const at = d + (+tm[1]) * 36e5 + (+tm[2]) * 6e4;
          if (at < Date.now() - 30 * 6e4 && at !== l.trialAt) return err(d < today0() ? 'That day has already gone. Please choose today or a later day.' : 'That time has already gone today. Please choose a later time.', d < today0() ? 'day' : 'time');
          if (d > S.addDays(today0(), 60)) return err('That’s more than 2 months away. Please check the date.', 'day');
          const shut = closedFor([new Date(d).getDay()], (+tm[1]) * 60 + (+tm[2]), 1);
          if (shut) return err(shut, 'time');
          S.bookTrial(id, at);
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
    const y = Math.floor(vs.mon / 12), mo = vs.mon % 12, cur = vs.mon === nowK;
    const d = S.moneyFor(y, mo), hist = S.monthsBack(y, mo, 6), st = S.stats();
    const top = Math.max(1, ...hist.map((h) => Math.max(h.total, h.spent)));
    const mon = (o) => new Date(y, mo, 1).toLocaleDateString('en-IN', o);
    const label = mon({ month: 'long', year: 'numeric' }), mName = mon({ month: 'long' });
    const neg = d.profit < 0;
    const tile = (tg, cls, attrs, l, v, sub) => '<' + tg + ' class="tile' + cls + '"' + attrs + '><small>' + l + '</small><b>' + v + '</b>' + (sub ? '<em>' + sub + '</em>' : '') + '</' + tg + '>';
    const tiles = tile('div', ' hi', '', 'Money in', money(d.total), plural(d.count, 'payment')) +
      tile('button', '', ' type="button" data-act="jump" data-to="mExp"', 'Expenses', money(d.spent), d.exList.length ? plural(d.exList.length, 'bill') : 'None added yet') +
      tile('div', neg ? ' neg' : ' pos', '', 'Left after expenses', (neg ? '−' : '') + money(Math.abs(d.profit)), d.profit > 0 && d.total ? Math.round(d.profit / d.total * 100) + '% of money in' : '') +
      (st.dues.length ? tile('button', ' owe', ' type="button" data-act="go" data-to="members:owes"', 'To collect now', money(st.dueTotal), plural(st.dues.length, 'member')) : tile('div', '', '', 'To collect now', money(0), 'Nobody owes you'));
    const note = neg ? (cur ? 'Rent and salaries are usually paid early in the month, so this goes up as members pay.' : 'You spent more than you collected in ' + mName + '.') : '';
    const cats = Object.keys(d.cats).sort((a, b) => d.cats[b] - d.cats[a]);
    const coaches = Object.keys(d.pt).sort((a, b) => d.pt[b].amt - d.pt[a].amt);
    return head('Money', 'What came in, what went out, and what’s left', btn('pay', 'Record payment', 'plus', 'primary') + btn('expAdd', 'Add expense', 'receipt')) +
      '<div class="mon-bar"><button class="icon-btn" type="button" data-act="monPrev" aria-label="Previous month">' + icon('back') + '</button><b>' + label + '</b><button class="icon-btn" type="button" data-act="monNext" aria-label="Next month"' + (cur ? ' disabled' : '') + '>' + icon('chev') + '</button></div>' +
      '<div class="tiles">' + tiles + '</div>' + (note ? '<p class="hint mon-note">' + icon('alert') + note + '</p>' : '') +
      '<div class="cols"><section class="card"><div class="card-h"><h3>Last 6 months</h3><small><i class="key pl"></i> Plans <i class="key ad"></i> Extras and other <i class="key sp"></i> Expenses</small></div>' +
        '<div class="mbars">' + hist.map((h) => { const k = h.y * 12 + h.m; return '<button class="mb' + (k === vs.mon ? ' on' : '') + '" type="button" data-act="monSel" data-k="' + k + '" aria-label="' + h.label + ': ' + money(h.total) + ' in, ' + money(h.spent) + ' spent"><span class="mb-v">' + U.moneyShort(h.total) + '</span><span class="mb-t"><i class="mb-bar" style="--h:' + (h.total / top * 100).toFixed(1) + '%"><i class="ad" style="--p:' + (h.total ? h.addon / h.total * 100 : 0).toFixed(1) + '%"></i></i>' + (h.spent ? '<i class="mb-sp" style="--s:' + (h.spent / top * 100).toFixed(1) + '%"></i>' : '') + '</span><span class="mb-l">' + h.label + '</span></button>'; }).join('') + '</div></section>' +
        '<section class="card"><div class="card-h"><h3>Money in, by type</h3></div><dl class="facts one">' +
          '<div><dt>Plans</dt><dd>' + money(d.kinds.plan) + '</dd></div><div><dt>Extras</dt><dd>' + money(d.kinds.addon) + '</dd></div><div><dt>Other</dt><dd>' + money(d.kinds.other) + '</dd></div></dl>' +
          '<div class="card-h"><h3>Paid by</h3></div><dl class="facts one">' + ['cash', 'upi', 'card', 'bank'].map((k) => '<div><dt>' + S.METHODS[k] + '</dt><dd>' + money(d.by[k] || 0) + '</dd></div>').join('') + '</dl>' +
          (d.count || d.exList.length ? '<button class="btn ghost sm" type="button" data-act="csv">' + icon('download') + ' Download ' + mon({ month: 'short' }) + ' as a spreadsheet</button>' : '') + '</section></div>' +
      '<section class="card" id="mExp"><div class="card-h"><h3>Expenses in ' + mName + '</h3>' + (d.exList.length ? btn('expAdd', 'Add expense', 'plus') : '') + '</div>' +
        (d.exList.length ? '<div class="ex-cats">' + cats.map((c) => '<div class="ex-cat"><span>' + esc(S.EXP_CATS[c] || c) + '</span><i style="--p:' + (d.cats[c] / d.spent * 100).toFixed(1) + '%"></i><b>' + money(d.cats[c]) + '</b></div>').join('') + '</div>' +
          '<div class="pay-list">' + d.exList.map((x) => '<button class="pay-row" type="button" data-act="expEdit" data-xid="' + x.id + '"><span><b>' + esc(S.EXP_CATS[x.cat] || x.cat) + '</b><small>' + (x.note ? esc(x.note) + ' · ' : '') + date(x.t) + ' · ' + (S.METHODS[x.method] || x.method) + '</small></span><em class="out">−' + money(x.amount) + '</em></button>').join('') + '</div>'
          : empty('receipt', 'Add rent, salaries, electricity and other bills to see what’s really left each month.', btn('expAdd', 'Add an expense', 'plus', 'primary'))) + '</section>' +
      (coaches.length ? '<section class="card"><div class="card-h"><h3>Trainers’ share for ' + mName + '</h3></div><p class="hint">From the personal training sessions marked in ' + mName + ', at each trainer’s share. When you pay them, add it as an expense.</p>' +
        '<div class="pay-list">' + coaches.map((c) => '<div class="share-row"><span><b>' + esc(c) + '</b><small>' + plural(d.pt[c].n, 'session') + '</small></span><em>' + money(d.pt[c].amt) + '</em>' + btn('ptExp', 'Add as expense', 'plus', 'ghost', ' data-coach="' + esc(c) + '" data-amt="' + d.pt[c].amt + '" data-n="' + d.pt[c].n + '"') + '</div>').join('') + '</div></section>' : '') +
      '<section class="card"><div class="card-h"><h3>Payments in ' + mName + '</h3><small>Tap one to change or delete it</small></div>' +
        (d.list.length ? '<div class="pay-list">' + d.list.map((p) => '<button class="pay-row" type="button" data-act="payEdit" data-pid="' + p.id + '"><span><b>' + esc(p.name || '—') + '</b><small>' + esc(p.label) + ' · ' + date(p.t) + ' · ' + (S.METHODS[p.method] || p.method) + '</small></span><em>' + money(p.amount) + '</em></button>').join('') + '</div>'
          : empty('wallet', 'No payments recorded in ' + label + '.', cur ? btn('pay', 'Record a payment', 'plus', 'primary') : '')) + '</section>';
  }

  /* ---------- Settings ---------- */
  function settingsView() {
    const st = S.state, g = st.gym, R = st.rules;
    const jump = (CB.plan.on() ? [['set-plan', 'Gymzaro plan']] : []).concat(Q.ready() && !ex() ? [['set-login', 'Owner login']] : []).concat([['set-gym', 'Gym'], ['set-pay', 'Payments'], ['set-qr', 'Check-in QR'], ['set-plans', 'Plans'], ['set-addons', 'Extras'], ['set-classes', 'Classes'], ['set-page', 'Gym page'], ['set-trials', 'Free trials'], ['set-rules', 'Reminders'], ['set-refer', 'Referrals'], ['set-msgs', 'Messages'], ['set-pin', 'PIN'], ['set-backup', 'Backup']]);
    const planRows = S.plans(true).map((p) => setRow(p.name, plural(p.months, 'month') + ' · ' + money(p.price) + (S.saving(p) ? ' · saves ' + money(S.saving(p)) : ''), 'plan', p.id, p.active)).join('');
    const addonRows = st.addons.map((a) => setRow(a.name, S.CATS[a.cat] + ' · ' + money(a.price) + S.UNITS[a.unit], 'addon', a.id, a.active)).join('');
    const classRows = st.classes.slice().sort((a, b) => a.time.localeCompare(b.time) || a.name.localeCompare(b.name)).map((c) => '<button class="set-row btn-row" type="button" data-act="classEdit" data-id="' + c.id + '"><span class="set-main"><b>' + esc(c.name) + '</b><small>' + esc(classLine(c)) + '</small></span>' + icon('chev') + '</button>').join('');
    const num = (n, v, lo, hi) => '<input class="num" name="' + n + '" type="number" inputmode="numeric" min="' + lo + '" max="' + hi + '" value="' + v + '">';
    return head('Settings', 'Your gym, prices and reminders. Members see new prices the next time you send them their link.') +
      '<nav class="chips jump" aria-label="Settings sections">' + jump.map((j) => '<button class="chip" type="button" data-act="jump" data-to="' + j[0] + '">' + j[1] + '</button>').join('') + '</nav>' +
      planCard() +
      loginCard() +
      setCard('set-gym', 'Gym details', 'Shown to members in their app and in your messages.',
        '<form class="form" id="fGym" novalidate><div class="two"><label class="fld"><span>Gym name</span><input name="name" maxlength="60" value="' + esc(g.name) + '" autocapitalize="words"></label><label class="fld"><span>Area or address</span><input name="area" maxlength="80" value="' + esc(g.area) + '" autocapitalize="words"></label></div>' +
        '<div class="two"><label class="fld"><span>WhatsApp number</span><input name="phone" type="tel" inputmode="tel" maxlength="16" value="' + esc(g.phone) + '" placeholder="e.g. 98765 43210" autocomplete="tel"></label></div>' +
        hoursFields(g) +
        '<label class="fld"><span>Google review link (optional)</span><input name="review" type="url" maxlength="300" value="' + esc(g.review || '') + '" placeholder="https://g.page/r/…/review" autocapitalize="off" spellcheck="false"></label>' +
        '<p class="fine fld-note">In Google Maps, open your gym’s listing and tap “Ask for reviews” to copy this link. Gymzaro then tells you which happy members to ask.</p>' +
        '<p class="err" id="gymErr" role="alert"></p><div class="form-foot"><button class="btn primary" type="submit">Save gym details</button></div></form>') +
      payCard() +
      qrCard() +
      setCard('set-plans', 'Plans and prices', 'Switch a plan off to stop offering it. Members already on it keep their dates.',
        '<div class="set-list">' + (planRows || '<p class="muted">No plans yet.</p>') + '</div><button class="btn ghost sm" type="button" data-act="planEdit">' + icon('plus') + ' Add a plan</button>') +
      setCard('set-addons', 'Extras you sell', 'Personal training, diet plans, supplements and more. Members see the ones switched on in their app.',
        '<div class="set-list">' + (addonRows || '<p class="muted">No extras yet.</p>') + '</div><button class="btn ghost sm" type="button" data-act="addonEdit">' + icon('plus') + ' Add an extra</button>') +
      setCard('set-classes', 'Class timetable', 'Group classes like Zumba, yoga or HIIT. Members see them in their app, and they show on your gym’s page.',
        '<div class="set-list">' + (classRows || '<p class="muted">No classes yet.</p>') + '</div><button class="btn ghost sm" type="button" data-act="classEdit">' + icon('plus') + ' Add a class</button>') +
      setCard('set-page', 'Your gym’s page', 'A web page for your gym with plans, prices, timings and classes, and a button to ' + (R.trials ? 'book a free trial' : 'ask about joining') + ' on WhatsApp. Put the link in your Instagram bio, your Google listing and your WhatsApp status.',
        '<div class="row-btns">' + btn('pageOpen', 'Open your page', 'eye', 'primary') + btn('pageCopy', 'Copy link', 'link') + btn('pageWa', 'Share on WhatsApp', 'chat', 'wa') + btn('pagePoster', 'QR poster', 'qr') + '</div>' +
        '<p class="fine">The link carries your prices and timings. After you change them, share the new link.</p>') +
      setCard('set-trials', 'Free trials', R.trials ? 'On. People can book a free trial workout from your gym’s page and QR poster, and you can book one for anyone who asks.' : 'Off. Your gym’s page asks people to join instead, and no message offers a free workout.',
        '<div class="set-list"><div class="set-row' + (R.trials ? '' : ' off') + '"><span class="set-main"><b>Offer a free trial workout</b><small>' + (R.trials ? 'On' : 'Off') + '</small></span>' +
        '<label class="toggle"><input type="checkbox" data-act="trialsOn"' + (R.trials ? ' checked' : '') + ' aria-label="Offer a free trial workout"><span></span></label></div></div>' +
        '<p class="fine">After you change this, share your gym’s page link again and print a new QR poster.</p>') +
      setCard('set-rules', 'Reminders and rules', 'When Gymzaro asks you to follow up.',
        '<form class="form" id="fRules" novalidate>' +
        '<label class="rule"><span>Ask me to call a member after</span>' + num('awayDays', R.awayDays, 3, 60) + '<span>days without a visit</span></label>' +
        '<label class="rule"><span>Remind members</span>' + num('renewDays', R.renewDays, 1, 30) + '<span>days before their plan ends</span></label>' +
        '<label class="rule"><span>Each member can pause up to</span>' + num('pauseDays', R.pauseDays, 0, 120) + '<span>days a year</span></label>' +
        '<label class="check"><input type="checkbox" name="memberPause"' + (R.memberPause ? ' checked' : '') + '><span>Members can ask for a pause from their app</span></label>' +
        '<p class="err" id="ruErr" role="alert"></p><div class="form-foot"><button class="btn primary" type="submit">Save reminders</button></div></form>') +
      setCard('set-refer', 'Refer a friend', 'Members invite friends from their app. When a friend joins, choose who sent them in the add-member form, and both get free days. Set 0 for no free days.',
        '<form class="form" id="fRefer" novalidate>' +
        '<label class="rule"><span>The member who referred gets</span>' + num('referDays', R.referDays, 0, 60) + '<span>free days on their plan</span></label>' +
        '<label class="rule"><span>The friend who joins gets</span>' + num('friendDays', R.friendDays, 0, 60) + '<span>free days on their first plan</span></label>' +
        '<p class="err" id="rfErr" role="alert"></p><div class="form-foot"><button class="btn primary" type="submit">Save referral rewards</button></div></form>') +
      setCard('set-msgs', 'WhatsApp messages', 'The messages Gymzaro writes for you. Change them to your own words.',
        '<div class="set-list">' + MSG_INFO.filter((x) => x[0] !== 'trial' || R.trials).map((x) => '<button class="set-row btn-row" type="button" data-act="msgEdit" data-k="' + x[0] + '"><span class="set-main"><b>' + x[1] + (st.msgs[x[0]] ? ' <em class="tag active">Edited</em>' : '') + '</b><small>' + esc(S.msg(x[0])) + '</small></span>' + icon('chev') + '</button>').join('') + '</div>') +
      setCard('set-pin', 'PIN lock', st.pin ? 'On. The app asks for the PIN when it’s opened in a new tab or window.' : 'Off. Set a PIN if staff or members can see this device.',
        '<div class="row-btns">' + (st.pin ? btn('pinSet', 'Change PIN', 'lock') + btn('pinOff', 'Turn off', 'x') + btn('lock', 'Lock now', 'lock') : btn('pinSet', 'Set a PIN', 'lock', 'primary')) + '</div>') +
      setCard('set-backup', 'Backup', Y.isOn() ? 'Your gym is saved online and on this device. A backup file is an extra copy you keep yourself. Restoring one replaces your gym on this device and online.' : 'Everything is saved in this browser on this device. Download a backup every week and keep it somewhere safe, like your email or Google Drive. Restore it to move to a new phone or laptop.',
        '<p class="muted sm">Last backup: <b>' + (st.backupAt ? dateY(st.backupAt) + ' (' + U.ago(st.backupAt) + ')' : 'never') + '</b>' + (S.storageOk ? '' : ' · <span class="red-t">' + (S.storageWhy === 'full' ? 'This phone’s browser has no more room for Gymzaro, so new changes aren’t saved. Download a backup now.' : 'This browser isn’t saving data. Use a normal window, not a private one.') + '</span>') + '</p>' +
        '<div class="row-btns">' + btn('backup', 'Download backup', 'download', 'primary') + btn('restore', 'Restore from a file', 'upload') + '</div>') +
      appCard() +
      setCard('set-danger', ex() ? 'Leave the example gym' : 'Start again', ex() ? 'Remove the example gym and set up your own.' : Y.isOn() ? 'Delete every member, payment and setting on this device, and sign out. The online copy stays: to delete it too, use Delete online copy above first.' : 'Delete every member, payment and setting on this device. Download a backup first if you might need it.',
        '<div class="row-btns">' + (ex() ? btn('leaveExample', 'Set up my own gym', 'arrow', 'primary') : btn('wipe', 'Delete all data on this device', 'trash', 'danger')) + '</div>') +
      // In a new tab: an installed app on an iPhone has no Back button to come back from another page.
      '<p class="set-legal"><a href="privacy.html" target="_blank" rel="noopener">Privacy policy</a><a href="terms.html" target="_blank" rel="noopener">Terms of use</a></p>';
  }
  // Installing Gymzaro on this phone or laptop.
  function appCard() {
    const I = U.install, off = 'serviceWorker' in navigator && navigator.serviceWorker.controller ? ' and works without internet' : '';
    if (I.installed()) return setCard('set-app', 'Use it like an app', 'Gymzaro is open as an app on this device' + (off ? off.replace(' and', ', and it') : '') + '.', '');
    const how = I.can() ? 'Install Gymzaro on this device. It opens from your home screen like an app' + off + '.' :
      I.ios() ? 'On an iPhone or iPad, tap the Share button in Safari, then “Add to Home Screen”. It then opens like an app' + off + '. The app there keeps its own data, separate from Safari: download a backup here first, then open the app and tap Restore a backup.' :
      'In Chrome, tap the ⋮ menu and choose “Install app” or “Add to Home screen”. It then opens like an app' + off + '.';
    return setCard('set-app', 'Use it like an app', how, I.can() ? '<div class="row-btns">' + btn('install', 'Install Gymzaro', 'download', 'primary') + '</div>' : I.ios() ? '<div class="row-btns">' + btn('backup', 'Download backup', 'download') + '</div>' : '');
  }
  /* How members pay the gym: the UPI ID and which ways members see in their app. Each way has its own switch;
     bank transfer and the desk have their own details, shown while their switch is on. */
  function payCard() {
    const g = S.state.gym, p = S.cleanPay(g.pay);
    const fld = (n, label, v, more) => '<label class="fld"><span>' + label + '</span><input name="' + n + '" value="' + esc(v) + '"' + (more || '') + '></label>';
    const row = (n, title, sub, on, extra) => '<div class="set-row pay-way' + (on ? '' : ' off') + '"><span class="set-main"><b>' + title + '</b><small>' + sub + '</small></span>' +
      '<label class="toggle"><input type="checkbox" name="' + n + '"' + (on ? ' checked' : '') + ' aria-label="Show members: ' + esc(title) + '"><span></span></label></div>' +
      (extra ? '<div class="pay-more" data-for="' + n + '"' + (on ? '' : ' hidden') + '>' + extra + '</div>' : '');
    const bank = '<div class="two">' + fld('holder', 'Account holder’s name', p.holder, ' maxlength="60" autocapitalize="words" autocomplete="off"') + fld('account', 'Account number', p.account, ' inputmode="numeric" maxlength="24" autocomplete="off"') + '</div>' +
      '<div class="two">' + fld('ifsc', 'IFSC', p.ifsc, ' maxlength="11" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="e.g. HDFC0001234"') + fld('bankName', 'Bank and branch (optional)', p.bankName, ' maxlength="40" autocapitalize="words" autocomplete="off"') + '</div>';
    const desk = fld('deskNote', 'Note for members (optional)', p.deskNote, ' maxlength="120" placeholder="e.g. At the front desk, 6 to 10 am and 5 to 9 pm"');
    return setCard('set-pay', 'How members pay you', 'Choose what members see when they pay in their app. The money comes straight to you; Gymzaro never touches it.',
      '<form class="form" id="fPay" novalidate>' +
      fld('upi', 'Your UPI ID', g.upi, ' maxlength="60" placeholder="e.g. irontemple@okaxis" autocapitalize="off" autocomplete="off" spellcheck="false"') +
      '<div class="set-list">' +
      row('pUpi', 'Pay with a UPI app', 'One tap opens their UPI app with the amount filled in. Needs your UPI ID.', p.upi) +
      row('pQr', 'Your QR code', 'Upload the UPI QR you show customers. Members scan it from another phone, then enter the amount.', p.qr,
        '<div id="payQrPrev">' + payQrPrev(p.qrText) + '</div><input type="hidden" name="qrText" value="' + esc(p.qrText) + '">' +
        '<input type="file" id="payQrFile" accept="image/*" hidden><p class="pq-say" id="payQrSay" role="status" aria-live="polite"></p>') +
      row('pBank', 'Bank transfer', 'Your account details, for IMPS or NEFT.', p.bank, bank) +
      row('pDesk', 'Cash or card at the desk', 'Members can pay at the front desk.', p.desk, desk) +
      '</div><p class="fine">Members see your choices the next time you send them their link.</p>' +
      '<p class="err" id="payErr" role="alert"></p><div class="form-foot"><button class="btn primary" type="submit">Save payment options</button></div></form>');
  }
  /* "Your QR code" in How members pay you: the gym's own UPI QR, uploaded from a photo or screenshot. Members get this
     same QR (Gymzaro keeps the text inside it, since their app comes as a link, which can't carry a photo).
     Gymzaro never makes a QR from the typed UPI ID: until the owner uploads theirs, members see no QR. */
  function payQrPrev(text) {
    const qi = S.payQrInfo(text);
    if (!qi) return '<div class="pq-up">' + icon('qr') + '<div class="pq-t"><b>No QR yet</b><small>Upload a photo or screenshot of your UPI QR from PhonePe, Google Pay, Paytm or your bank. Members see that same QR when they pay.</small>' +
      '<button class="btn primary sm" type="button" data-act="payQrPick">' + icon('upload') + ' Upload your QR</button></div></div>';
    const who = qi.name ? 'Pays <b>' + esc(qi.name) + '</b>' + (qi.id ? ' · ' + esc(qi.id) : '') : qi.id ? 'Pays <b>' + esc(qi.id) + '</b>' : 'Read from your photo';
    return '<div class="pay-qr-prev"><button class="pq-img" type="button" data-act="payQrBig" aria-label="Show your QR big">' + U.qrSvg(qi.text, 'Your UPI QR') + '</button>' +
      '<div class="pq-t"><b>Your QR</b><small>' + who + '. Members see this QR when they pay, and enter the amount themselves.</small>' +
      '<span class="pq-links"><button class="link" type="button" data-act="payQrBig">Show it big</button><button class="link" type="button" data-act="payQrPick">Change</button>' +
      '<button class="link red-t" type="button" data-act="payQrDel">Remove</button></span></div></div>';
  }
  /* Reads the owner's QR from the photo they chose. It must be a UPI QR (or a Bharat QR) with no fixed amount.
     It goes into the form, with the UPI ID in it filled in above; Save keeps both. */
  async function payQrRead(file, f) {
    const say = $('#payQrSay', f);
    const tell = (t, bad) => { if (say) { say.textContent = t; say.classList.toggle('bad', !!bad); } };
    tell('Reading the photo…');
    let text = '';
    try { text = String((await CB.scan.readPhoto(file)) || '').trim(); } catch (e) { tell((e && e.text) || 'That photo couldn’t be opened. Try another one.', true); return; }
    if (!f.isConnected) return;
    if (!text) { tell('No QR code found in that photo. Take it closer, with the whole QR in the picture.', true); return; }
    const qi = S.payQrInfo(text);
    if (!qi) { tell(text.length > 600 ? 'That QR has too much in it to use. Try the QR from your UPI app.' : 'That isn’t a UPI payment QR. Upload the QR you show customers to get paid.', true); return; }
    if (qi.fixed) { tell('That QR asks for one fixed amount (' + money(qi.fixed) + '). Upload your shop’s QR, which has no amount in it.', true); return; }
    f.elements.qrText.value = qi.text;
    $('#payQrPrev', f).innerHTML = payQrPrev(qi.text);
    const inp = f.elements.upi, fill = !!(qi.id && inp && inp.value.trim() !== qi.id);
    if (fill) inp.value = qi.id;
    tell(fill ? 'Your UPI ID above is filled in from it too.' : '');
    U.toast('Your QR is ready. Press Save to keep it.');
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
        '<div class="two"><label class="fld"><span>Length in months</span><select name="months">' + monthOpts(p.months) + '</select></label><label class="fld"><span>Price (₹)</span><input name="price" inputmode="numeric" maxlength="9" value="' + esc(p.price) + '"></label></div>' +
        (used ? '<p class="fine">' + plural(used, 'member') + ' on this plan. A new price applies from their next renewal.</p>' : '') +
        '<p class="err" id="plErr" role="alert"></p><div class="modal-actions">' + (id ? '<button class="btn ghost red-t" type="button" id="plDel">' + icon('trash') + ' Delete</button>' : '') + '<button class="btn ghost" type="button" data-close>Cancel</button><button class="btn primary" type="submit">Save plan</button></div></form>',
      (card, close) => {
        const f = $('#fPlan', card), el = f.elements;
        if (id) $('#plDel', card).addEventListener('click', () => U.confirm({ title: 'Delete the ' + p.name + ' plan?', text: used ? plural(used, 'member') + ' on it keep their dates and the plan name. You could switch it off instead.' : 'It’s removed from your plans.', ok: 'Delete plan', danger: true, onOk: () => { S.deletePlan(id); U.toast('Plan deleted'); refresh(); } }));
        f.addEventListener('submit', (e) => {
          e.preventDefault();
          const price = S.int(el.price.value), err = (t, field) => formErr(f, '#plErr', t, field);
          const nm = S.nameProblem(el.name.value, { empty: 'Please give the plan a name.' });
          if (nm) return err(nm, 'name');
          const key = (n) => String(n).trim().toLowerCase().replace(/\s+/g, ' ');
          if (S.state.plans.some((x) => x.id !== id && key(x.name) === key(el.name.value))) return err('You already have a plan called “' + el.name.value.trim() + '”. Give this one its own name.', 'name');
          const pp = priceProblem(price, 100);
          if (pp) return err(pp, 'price');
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
        '<div class="two"><label class="fld"><span>Price (₹)</span><input name="price" inputmode="numeric" maxlength="9" value="' + esc(a.price) + '"></label><label class="fld"><span>Charged</span><select name="unit"><option value="month"' + (a.unit === 'month' ? ' selected' : '') + '>Per month</option><option value="session"' + (a.unit === 'session' ? ' selected' : '') + '>Per session</option><option value="once"' + (a.unit === 'once' ? ' selected' : '') + '>One time</option></select></label></div>' +
        '<label class="fld"><span>Short description for members</span><input name="blurb" maxlength="70" value="' + esc(a.blurb) + '" placeholder="e.g. 12 one-on-one sessions a month"></label>' +
        '<p class="err" id="aoErr" role="alert"></p><div class="modal-actions">' + (id ? '<button class="btn ghost red-t" type="button" id="aoDel">' + icon('trash') + ' Delete</button>' : '') + '<button class="btn ghost" type="button" data-close>Cancel</button><button class="btn primary" type="submit">Save extra</button></div></form>',
      (card, close) => {
        const f = $('#fAddon', card), el = f.elements;
        if (id) $('#aoDel', card).addEventListener('click', () => U.confirm({ title: 'Delete ' + a.name + '?', text: 'It’s removed from your extras. Past payments stay in Money.', ok: 'Delete extra', danger: true, onOk: () => { S.deleteAddon(id); U.toast('Extra deleted'); refresh(); } }));
        f.addEventListener('submit', (e) => {
          e.preventDefault();
          const price = S.int(el.price.value), err = (t, field) => formErr(f, '#aoErr', t, field);
          const nm = S.nameProblem(el.name.value, { empty: 'Please give it a name.' });
          if (nm) return err(nm, 'name');
          const key = (n) => String(n).trim().toLowerCase().replace(/\s+/g, ' ');
          if (S.state.addons.some((x) => x.id !== id && key(x.name) === key(el.name.value))) return err('You already have an extra called “' + el.name.value.trim() + '”. Give this one its own name.', 'name');
          const pp = priceProblem(price, 10);
          if (pp) return err(pp, 'price');
          S.saveAddon({ id, name: el.name.value, cat: ($('input[name=cat]:checked', card) || {}).value, price, unit: el.unit.value, blurb: el.blurb.value, active: id ? undefined : true });
          U.toast('Extra saved'); refresh(); close();
        });
      }, { focus: true });
  }
  function msgEditModal(k) {
    const info = MSG_INFO.find((x) => x[0] === k);
    const g = S.state.gym;
    const sample = { due: money(1500), review: g.review || 'https://g.page/r/your-gym/review', coach: 'Ravi', sessions: 12, name: 'Aarav', gym: g.name, days: S.state.rules.awayDays + 2, date: dateY(S.addDays(Date.now(), 40)), plan: (S.plans()[0] || { name: 'Monthly' }).name, amount: money(3300), item: 'Quarterly plan', link: S.appUrl() + '#pass=…', price: money(S.lowestPrice()), time: date(S.addDays(Date.now(), 1), { weekday: 'short', day: 'numeric', month: 'short' }) + ', 6:00 pm', friend: 'Rahul', free: S.state.rules.referDays || 7 };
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
        $('#meReset', card).addEventListener('click', () => { ta.value = S.defMsg(k); upd(); });
        $('#meSave', card).addEventListener('click', () => { S.saveMsg(k, ta.value); U.toast('Message saved'); refresh(); close(); });
      }, { focus: false });
  }
  function pinModal() {
    U.modal(S.state.pin ? 'Change your PIN' : 'Set a PIN',
      '<p class="muted">Gymzaro will ask for this 4-digit PIN when it’s opened. Keep it somewhere safe: it can’t be recovered.</p>' +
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
  const NO_DL = 'Downloads are blocked in this window. Open Gymzaro in its own browser tab to download.';
  function backup() {
    const name = 'gymzaro-backup-' + S.iso(Date.now()) + '.json';
    if (U.download(name, S.exportData(), 'application/json')) { S.markBackup(); U.toast('Backup downloaded: ' + name); }
    else U.toast(NO_DL, 'warn');
    refresh();
  }
  function restore(fromWizard) {
    U.pickFile('.json,application/json', (text) => {
      // A wrong file is turned away before anything is asked; a right one says what's in it.
      const c = S.checkBackup(text);
      if (!c.ok) { U.toast(c.why, 'warn'); return; }
      const online = Y.isOn() && !fromWizard;
      const run = () => {
        const r = S.importData(text, online);
        if (!r.ok) { U.toast(r.why, 'warn'); return; }
        if (online) Y.replaceOnline();
        // After "Forgot the PIN?", the backup's PIN (the forgotten one) is left out, or the gym would lock again.
        const noPin = U.pref('pinGone', '') === '1' && !!S.state.pin;
        U.setPref('pinGone', '');
        if (noPin) S.setPin('');
        wiz = null; setUnlocked(true); sec = 'today'; U.setPref('osec', 'today');
        draw();
        U.toast('Backup restored: ' + plural(r.members, 'member') + (noPin ? '. The old PIN is off: set a new one in Settings.' : ''));
      };
      if (fromWizard) run();
      else U.confirm({ title: 'Restore this backup?', text: (c.name ? '<b>' + esc(c.name) + '</b>, ' : '') + plural(c.members, 'member') + (c.saved ? ', saved ' + dateY(c.saved) : '') + '. ' + (online ? 'Everything on this device, and your gym’s online copy, is replaced by what’s in this file.' : 'Everything on this device is replaced by what’s in this file.'), ok: 'Restore', danger: true, onOk: run });
    });
  }
  // Clears this device's data (the example gym, or everything on "Start again"), so the setup form comes next.
  function clearForSetup() {
    S.wipe();
    wiz = null; setUnlocked(false); sec = 'today'; U.setPref('osec', 'today'); U.setPref('chkHide', '');
  }
  function startOver() {
    clearForSetup();
    draw();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
  // The website's "Start free" buttons: if the example gym is open on this device, it goes, and the gym app opens
  // at the setup form. A real gym set up on this device is never touched.
  function leaveExample() { if (S.state.example) clearForSetup(); }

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
      case 'wizSignIn': signInModal(); break;
      case 'wizSkip': if (wiz) finishSetup(false); break;
      case 'wizAddPlan': { const f = $('#wizForm', host); wiz.plans = readPlans(f).concat([{ name: '', months: 1, price: '' }]); draw(); const ins = $$('.pe-row [name=pn]', host); if (ins.length) ins[ins.length - 1].focus(); break; }
      case 'wizDelPlan': { const f = $('#wizForm', host), i = +b.closest('.pe-row').dataset.i; wiz.plans = readPlans(f).filter((x, k) => k !== i); draw(); break; }
      case 'forgotPin': if (Y.isOn()) { pinByLogin(); break; } U.modal('Forgot the PIN?', '<p class="muted">For your security the PIN can’t be shown or reset. You can delete the data on this device and then restore your latest backup file. The restored gym opens without the old PIN, and you can set a new one in Settings.</p><div class="modal-actions"><button class="btn ghost" type="button" data-close>Cancel</button><button class="btn red" type="button" id="fpGo">Delete data on this device</button></div>',
        (card, close) => $('#fpGo', card).addEventListener('click', () => { close(); U.confirm({ title: 'Delete all data on this device?', text: 'This can’t be undone. You can restore a backup file afterwards.', ok: 'Delete everything', danger: true, onOk: () => { U.setPref('pinGone', '1'); startOver(); } }); }), { focus: false }); break;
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
      case 'wa': if (m) sendMsg(m, b.dataset.msg, () => sent(mid, b.dataset.msg)); break;
      case 'thank': if (m) U.msgModal({ title: 'Thank ' + first(m.name), who: m.name, phone: m.phone, num: waNumFor(m.phone), text: 'Hi ' + first(m.name) + ', you’ve come to ' + S.state.gym.name + ' ' + b.dataset.n + ' times in the last 30 days. That’s one of the best in the whole gym. Thank you, and keep it up!' }); break;
      // money to collect, training, growth
      case 'collect': if (m) collectModal(mid); break;
      case 'dueAsked': S.setDueAsked(mid); U.toast('Marked as asked. It comes back in 3 days if it’s still not paid.', 'ok', { label: 'Undo', fn: () => { S.setDueAsked(mid, false); refresh(); } }); refresh(); break;
      case 'ptDo': { if (!m) break; const left = S.ptSession(mid); refresh(); U.toast(first(m.name) + '’s session is marked. ' + (left ? plural(left, 'session') + ' left' : 'That was the last one.'), 'ok', { label: 'Undo', fn: () => { S.undoPtSession(mid); refresh(); } }); break; }
      case 'ptNew': if (m) ptStartModal(mid); break;
      case 'ptSeen': S.ptSeen(mid); U.toast('Done', 'ok', { label: 'Undo', fn: () => { S.ptSeen(mid, false); refresh(); } }); refresh(); break;
      case 'wbDone': S.setWinback(mid); U.toast(first(m.name) + ' won’t show here for 2 months', 'ok', { label: 'Undo', fn: () => { S.setWinback(mid, false); refresh(); } }); refresh(); break;
      case 'askedDone': S.setAsked(mid); U.toast('Marked as asked', 'ok', { label: 'Undo', fn: () => { S.setAsked(mid, false); refresh(); } }); refresh(); break;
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
      case 'expAdd': expenseModal(); break;
      case 'expEdit': expenseModal(b.dataset.xid); break;
      case 'ptExp': expenseModal(null, { cat: 'trainer', amount: +b.dataset.amt, note: b.dataset.coach + ', ' + plural(+b.dataset.n, 'session') }); break;
      case 'monPrev': vs.mon--; paint(false); break;
      case 'monNext': vs.mon++; paint(false); break;
      case 'monSel': vs.mon = +b.dataset.k; paint(false); break;
      case 'csv': {
        const y = Math.floor(vs.mon / 12), mo = vs.mon % 12;
        const ok = U.download('gymzaro-payments-' + y + '-' + String(mo + 1).padStart(2, '0') + '.csv', '﻿' + S.csv(y, mo), 'text/csv');
        U.toast(ok ? 'Spreadsheet downloaded' : NO_DL, ok ? 'ok' : 'warn');
        break;
      }
      // settings
      case 'planEdit': planEditModal(b.dataset.id); break;
      case 'addonEdit': addonEditModal(b.dataset.id); break;
      case 'msgEdit': msgEditModal(b.dataset.k); break;
      case 'classEdit': classModal(b.dataset.id); break;
      case 'pageOpen': location.hash = '#gym=' + S.encode(S.pageData()); break;
      case 'pageCopy': U.copy(S.pageLink(), 'Page link'); break;
      case 'pageWa': U.msgModal({ title: 'Share your gym’s page', text: S.state.gym.name + (S.state.gym.area ? ', ' + S.state.gym.area : '') + ': plans, prices' + (trialsOn() ? ', timings and a free trial' : ' and timings') + '. Have a look: ' + S.pageLink(), note: 'Opens WhatsApp. Choose a chat, a group or your status.' }); break;
      case 'pagePoster': posterModal(); break;
      case 'qrPoster': qrPosterModal(); break;
      case 'qrOn': qrTurnOn(); break;
      // owner login
      case 'loginMake': loginMake(); break;
      case 'loginHave': loginHave(); break;
      case 'loginOn': loginOn(); break;
      case 'loginIn': loginIn(); break;
      case 'loginOut': loginOut(); break;
      case 'loginDrop': loginDrop(); break;
      case 'loginNow': Y.flush().then((all) => { loginShowStatus(); U.toast(all ? 'Everything is saved online.' : syncErrText(Y.info().code || 'offline'), all ? 'ok' : 'warn'); }); loginShowStatus(); break;
      case 'loginAgain': Y.restart().then(() => paint(false), (x) => { U.toast(syncErrText(x.code), 'warn'); paint(false); }); break;
      case 'loginStop': U.confirm({ title: 'Stop saving online?', text: 'This device keeps everything, but stops saving online. You can make a login again later.', ok: 'Stop', onOk: () => { Y.forget(); paint(false); } }); break;
      case 'loginLater': U.setPref('loginLater', String(Date.now() + 7 * 864e5)); refresh(); U.toast('OK. You can do it any time in Settings → Owner login.'); break;
      case 'qrNow': qrSync(true); break;
      case 'qrNew': U.confirm({ title: 'Make a new QR code?', text: 'The QR you printed stops working, so print the new poster and put it up in place of the old one. Do this if someone is checking in from outside the gym with a photo of your QR.', ok: 'Make a new QR', onOk: () => { S.newQrKey(); qrSync(); paint(false); qrPosterModal(); } }); break;
      case 'qrOut': U.confirm({ title: 'Sign out on this phone?', text: 'Members can still check in with the QR. Their check-ins wait online until you sign in again, on this phone or another one.', ok: 'Sign out', onOk: () => { Q.signOut(); qrErr = null; paint(false); U.toast('Signed out of Gymzaro online'); } }); break;
      case 'install': U.install.run().then((ok) => { if (!ok) U.toast('Not installed. You can do it later from Settings.', 'warn'); paint(false); }); break;
      case 'pinSet': pinModal(); break;
      case 'pinOff': U.confirm({ title: 'Turn off the PIN?', text: 'Anyone with this device can then open the app.', ok: 'Turn off', onOk: () => { S.setPin(''); U.toast('PIN turned off'); draw(); } }); break;
      case 'payQrPick': { const f = b.closest('form'), inp = f && $('#payQrFile', f); if (inp) inp.click(); break; }
      case 'payQrDel': {
        const f = b.closest('form');
        if (!f) break;
        f.elements.qrText.value = '';
        $('#payQrPrev', f).innerHTML = payQrPrev('');
        $('#payQrSay', f).textContent = '';
        U.toast('QR removed. Press Save to keep this.');
        break;
      }
      case 'payQrBig': {
        const f = b.closest('form'), qi = S.payQrInfo(f ? f.elements.qrText.value : S.state.gym.pay.qrText);
        if (!qi) break;
        U.modal('Your QR', '<div class="pq-big">' + U.qrSvg(qi.text, 'Your UPI QR') + '</div>' +
          '<p class="muted">Members see this QR when they tap Pay in their app. It’s the QR you uploaded' + (qi.name ? ', and it pays <b>' + esc(qi.name) + '</b>' : '') + '. They enter the amount in their UPI app.</p>' +
          '<div class="modal-actions"><button class="btn primary" type="button" data-close>OK</button></div>', null, { focus: false });
        break;
      }
      case 'instHide': U.setPref('instHide', '1'); refresh(); U.toast('You can install it any time in Settings → Use it like an app.'); break;
      case 'bkLater': U.setPref('bkLater', String(Date.now() + 3 * 864e5)); refresh(); U.toast('OK. We’ll remind you again in 3 days.'); break;
      case 'backup': backup(); break;
      case 'planPay': CB.plan.pay(); break;
      case 'planCheck': CB.plan.check(); break;
      case 'planBill': CB.plan.bill(+b.dataset.i || 0); break;
      case 'restore': restore(false); break;
      case 'wipe':
        if (Y.isOn()) {
          U.confirm({ title: 'Delete all data on this device?', text: 'Every member, payment, enquiry and setting is removed from this device, and it signs out. Your gym stays saved online, and comes back when you sign in again.', ok: 'Delete and sign out', danger: true,
            onOk: leaveDevice });
          break;
        }
        U.confirm({ title: 'Delete all data on this device?', text: 'Every member, payment, enquiry and setting is removed. This can’t be undone. Download a backup first if you might need it.', ok: 'Delete everything', danger: true, onOk: startOver }); break;
      case 'leaveExample': U.confirm({ title: 'Leave the example gym?', text: 'The example members and payments are removed, and you can set up your own gym.', ok: 'Set up my own gym', onOk: startOver }); break;
    }
  }
  function onChange(e) {
    const t = e.target;
    if (t.name === 'hrs' && t.closest('.hrs-ed')) {
      const box = t.closest('.hrs-ed');
      box.dataset.hrs = t.value;
      // "Morning only" on Sunday needs a morning and an evening timing.
      const am = $('input[name=sun][value=am]', box);
      if (t.value !== 'two' && am && am.checked) $('input[name=sun][value=same]', box).checked = true;
    }
    if (t.name === 'wizTrials' && wiz) wiz.trials = t.checked;
    if (t.id === 'payQrFile' && t.form) {
      const file = t.files && t.files[0];
      t.value = '';
      if (file) payQrRead(file, t.form);
    }
    if (t.form && t.form.id === 'fPay' && t.type === 'checkbox') {
      const r = t.closest('.pay-way'), more = $('.pay-more[data-for="' + t.name + '"]', t.form);
      if (r) r.classList.toggle('off', !t.checked);
      if (more) more.hidden = !t.checked;
    }
    if (t.dataset.act === 'trialsOn') { S.saveRules({ trials: t.checked }); U.toast(t.checked ? 'Free trials switched on. Share your new page link.' : 'Free trials switched off. Share your new page link.'); paint(false); }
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
      if (t.value === S.state.pin) { setUnlocked(true); draw(); qrSync(); return; }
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
  // Each number box in Reminders and Referrals must be a whole number inside its own limits.
  function rulesOk(f) {
    const bad = $$('input.num', f).find((i) => { const v = i.value.trim(), n = Number(v); return !/^\d+$/.test(v) || n < +i.min || n > +i.max; });
    if (!bad) return true;
    const label = bad.closest('.rule') ? $('span', bad.closest('.rule')).textContent : 'This';
    formErr(f, f.id === 'fRules' ? '#ruErr' : '#rfErr', '“' + label + '”: choose a whole number from ' + bad.min + ' to ' + bad.max + '.', bad.name);
    return false;
  }
  function onSubmit(e) {
    const f = e.target;
    e.preventDefault();
    if (f.id === 'wizForm') { wizSubmit(f); return; }
    if (f.id === 'fGym') {
      const el = f.elements, err = (t, n) => formErr(f, '#gymErr', t, n);
      const nm = S.nameProblem(el.name.value, { empty: 'The gym needs a name.' });
      if (nm) return err(nm, 'name');
      // The example gym has no number; a real gym needs one for members and for people who see its page.
      if (!ex() || el.phone.value.trim()) { const ph = S.phoneProblem(el.phone.value); if (ph) return err(ph, 'phone'); }
      const h = readHours(f);
      if (h.err) return err(h.err, h.field);
      const rv = el.review.value.trim();
      if (rv && !/^https?:\/\/[^\s/]+\.[^\s]+$/i.test(rv)) return err('The review link should start with https://', 'review');
      S.saveGym(Object.assign({ name: el.name.value, area: el.area.value, phone: el.phone.value, review: rv }, h));
      U.toast('Gym details saved');
      draw();
      requestAnimationFrame(() => { const c = document.getElementById('set-gym'); if (c) c.scrollIntoView({ block: 'start' }); });
    }
    if (f.id === 'fPay') {
      const el = f.elements, err = (t, n) => formErr(f, '#payErr', t, n);
      const upi = el.upi.value.trim(), on = (n) => el[n].checked, qrText = S.payQrText(el.qrText.value);
      if (upi && !UPI_RE.test(upi)) return err('That doesn’t look like a UPI ID. It should look like name@bank.', 'upi');
      if (on('pUpi') && !upi) return err('Type your UPI ID, or switch off “Pay with a UPI app”.', 'upi');
      if (on('pQr') && !qrText) {
        err('Upload your QR, or switch off “Your QR code”.');
        const pick = $('[data-act=payQrPick]', f);
        if (pick) pick.focus();
        return;
      }
      const acc = el.account.value.replace(/[\s-]/g, ''), ifsc = el.ifsc.value.trim().toUpperCase();
      if (on('pBank') || acc || ifsc || el.holder.value.trim()) {
        if (on('pBank') && !el.holder.value.trim()) return err('Type the name on the bank account.', 'holder');
        if ((on('pBank') || acc) && !/^\d{6,20}$/.test(acc)) return err('The account number should be 6 to 20 digits.', 'account');
        if ((on('pBank') || ifsc) && !S.IFSC_RE.test(ifsc)) return err('An IFSC has 11 letters and numbers, like HDFC0001234. It’s on your cheque book or bank app.', 'ifsc');
      }
      if (!on('pUpi') && !on('pQr') && !on('pBank') && !on('pDesk')) return err('Switch on at least one way to pay, so members know how to pay you.', 'pDesk');
      S.savePay({ upi, pay: { upi: on('pUpi'), qr: on('pQr'), qrText, bank: on('pBank'), desk: on('pDesk'), holder: el.holder.value, account: acc, ifsc, bankName: el.bankName.value, deskNote: el.deskNote.value } });
      U.toast('Payment options saved. Members see them with their next link.');
      paint(false);
      requestAnimationFrame(() => { const c = document.getElementById('set-pay'); if (c) c.scrollIntoView({ block: 'start' }); });
    }
    if ((f.id === 'fRefer' || f.id === 'fRules') && !rulesOk(f)) return;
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
    const onInstall = () => {
      if (!host || U.modalOpen()) return;
      if (sec === 'settings') paint(false);
      else if (sec === 'today') refresh();
    };
    document.addEventListener('gymzaro-installable', onInstall);
    window.addEventListener('gymzaro-saved', onSaved);
    qrStart();
    const offPlan = CB.plan.start(planChanged);
    document.addEventListener('gymzaro-sync', onSync);
    // Changes from another phone that came while a popup was open are shown when it closes.
    const onModalClosed = () => { if (syncStale || renamedWait.length) onSync(null); };
    document.addEventListener('gymzaro-modal-closed', onModalClosed);
    const offSync = Y.start();
    return () => { off(); qrStop(); offPlan(); offSync(); document.removeEventListener('gymzaro-sync', onSync); document.removeEventListener('gymzaro-modal-closed', onModalClosed); document.removeEventListener('gymzaro-installable', onInstall); window.removeEventListener('gymzaro-saved', onSaved); host = null; };
  }

  CB.owner = { render, queueCheckin, leaveExample };
})();
