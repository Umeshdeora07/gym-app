/* Gymzaro — the gym's own Gymzaro plan: some days free (7), then a price a month (₹999), paid to Gymzaro by UPI
   for 1, 3, 6 or 12 months at a time, with a lower price for 6 and 12 months (billing.deals in js/config.js).
   It's switched on only once Gymzaro's UPI ID is in js/config.js (billing.upi), Gymzaro online is set up and its rules
   (firestore.rules) take plans. Until then nothing here shows and no gym is ever closed. The example gym is never charged, and members' apps never close.

   How it goes for a gym:
     1. A new gym gets 7 days free. A gym set up before the plan was switched on gets its 7 days from the day it is.
     2. From 2 days before the plan ends, a line at the top and a reminder (once a day) say so, with a Pay button.
     3. If it isn't paid by the time it ends, Gymzaro closes for that gym until it pays. Its data stays on the phone,
        and it can still download a backup.
   Paying: the gym pays by UPI and presses "I've paid", which sends a note to Gymzaro's admin page (admin.html).
   Gymzaro checks the money arrived and confirms it; the gym's app picks that up and the plan runs on for the months
   paid. While a note waits, the gym stays open for up to 3 days after it was first sent.

   Online, under a long random plan code that only the gym's phone knows (billing/{code}, see js/cloud.js): the gym's
   name, area and WhatsApp number, how many members it has and when its plan began. Members' details stay on the phone.
   On the phone the plan is kept apart from the gym's data (store.planGet), so "Start again" keeps it, and it goes into
   backups. */
(function () {
  'use strict';
  const CB = window.CB, S = CB.store, U = CB.ui, C = CB.config;
  const { $, esc, icon, money, dateY, plural } = U;
  const DAY = 864e5, HOUR = 36e5;
  const WAIT = 3;           // days a payment note keeps the gym open while Gymzaro checks it
  const EARLY = 2;          // days a plan may have begun on the phone before Gymzaro online first heard of it
  const EVERY = 6 * HOUR;   // how often the app asks Gymzaro online for news
  const MONTHS = [1, 3, 6, 12];

  const B = () => C.billing || {};
  const num = (v, d) => (v === '' || v == null || !isFinite(+v) ? d : Math.max(0, Math.round(+v)));
  const price = () => Math.max(1, num(B().price, 999));
  // What paying for mo months at once costs: the deal for it in js/config.js (billing.deals) when that's lower,
  // otherwise the price a month times mo.
  function cost(mo) {
    mo = Math.max(1, Math.round(+mo) || 1);
    const full = price() * mo, d = B().deals, v = d && typeof d === 'object' ? num(d[mo], 0) : 0;
    return v > 0 && v < full ? v : full;
  }
  const saving = (mo) => price() * mo - cost(mo);
  // The deals gyms can pick, as [{ mo, amt, save }], for the website.
  const deals = () => MONTHS.filter((m) => saving(m) > 0).map((m) => ({ mo: m, amt: cost(m), save: saving(m) }));
  const trialDays = () => num(B().trialDays, 7);
  const remindDays = () => num(B().remindDays, 2);   // days before the end when the reminders start
  const gzWa = () => String(B().whatsapp || '').replace(/\D/g, '');
  const offered = () => !!(B().upi && CB.cloud && CB.cloud.ready());   // the plan is switched on for gyms
  const can = () => offered() && !!S.state.setup && !S.state.example;
  // While Gymzaro online refuses plans (its new rules aren't published yet), the plan stays off, so no gym is closed
  // for a plan it had no way to pay. It's asked again every few hours, and comes on once the rules are there.
  const refused = () => { const p = S.planGet(); return !!(p && p.denied); };
  const on = () => can() && !refused();
  // The gym is saved online with an owner login (js/sync.js, which the admin page doesn't load).
  const savedOnline = () => { const i = CB.sync && CB.sync.info ? CB.sync.info() : null; return !!i && !['none', 'off', 'gone'].includes(i.st); };

  /* ---------- the plan on this phone ----------
     { code, start: when it began on this phone, made: when Gymzaro online first had it (its clock), paid: paid until,
       no: when Gymzaro turned down a payment note, seen: the latest time known (so turning the phone's clock back
       doesn't help), check: when Gymzaro online was last asked, sent: the latest payment note waiting to be checked,
       first: when the first note for this plan end was sent, nag: the day the reminder last showed,
       news: 'paid', 'more' or 'no', to tell the gym when it next looks,
       bills: Gymzaro's bills for the payments it confirmed, newest first (see bill below) } */
  const n = (v) => (isFinite(+v) && +v > 0 ? Math.round(+v) : 0);
  const txt = (v, max) => String(v == null ? '' : v).slice(0, max);
  /* A bill, as the admin page saves it when it confirms a payment (billing/{code}, fields b1, b2…, each JSON):
     { no: 'GZ-0001', t: when confirmed, pt: when the gym said it paid, amt, mo: months, ref: UPI reference,
       from, to: the time it paid for, n, a, p: the gym's name, area and phone then }. */
  function bill(b) {
    if (!b || typeof b !== 'object' || !/^GZ-\d{1,9}$/.test(String(b.no)) || !n(b.amt)) return null;
    return { no: String(b.no), t: n(b.t), pt: n(b.pt), amt: n(b.amt), mo: n(b.mo) || 1, ref: txt(b.ref, 30), from: n(b.from), to: n(b.to), n: txt(b.n, 60), a: txt(b.a, 80), p: txt(b.p, 20) };
  }
  function clean(o) {
    o = o || {};
    const s = o.sent && typeof o.sent === 'object' && n(o.sent.t) ? o.sent : null;
    const f = o.first && typeof o.first === 'object' && n(o.first.t0) ? o.first : null;
    return {
      code: String(o.code), start: n(o.start), made: n(o.made), paid: n(o.paid), no: n(o.no), seen: n(o.seen), check: n(o.check), denied: n(o.denied),
      sent: s ? { t0: n(s.t0) || n(s.t), t: n(s.t), at: n(s.at) || n(s.t), amt: n(s.amt), mo: n(s.mo) || 1, ref: String(s.ref || '').slice(0, 30), end: n(s.end) } : null,
      first: f ? { end: n(f.end), t0: n(f.t0) } : null,
      nag: String(o.nag || ''), news: ['paid', 'more', 'no'].includes(o.news) ? o.news : '',
      bills: (Array.isArray(o.bills) ? o.bills : []).map(bill).filter(Boolean).sort((a, b) => b.t - a.t).slice(0, 60),
    };
  }
  // The plan, made the first time it's needed: the free days start then.
  function get() {
    let p = S.planGet();
    if (!p) {
      p = { code: S.rand(24), start: Date.now() };
      S.planPut(p);
    }
    return clean(p);
  }
  function put(o) {
    const p = clean(Object.assign(get(), o));
    S.planPut(p);
    return p;
  }

  /* When the plan began, when it ends and when Gymzaro would close, from what Gymzaro online knows:
     o: { start (st), made, paid }. The admin page works it out the same way. */
  function calc(o, t) {
    const made = n(o.made), st = n(o.start) || made || t;
    const start = made ? Math.min(Math.max(st, made - EARLY * DAY), made) : st;
    const trialEnd = start + trialDays() * DAY, paid = n(o.paid), end = Math.max(trialEnd, paid);
    return { start, trialEnd, end, trial: !(paid > trialEnd) };
  }
  /* Where the plan stands now. level: 'trial' (free days left), 'ok' (paid), 'soon' (2 days or less left),
     'wait' (a payment note is being checked) or 'locked'. */
  function status(p) {
    p = p || get();
    const t = Math.max(Date.now(), p.seen);
    const c = calc(p, t);
    const note = p.sent && p.sent.end >= c.end - HOUR ? p.sent : null;
    const lock = note ? Math.max(c.end, note.t0 + WAIT * DAY) : c.end;
    let level;
    if (t >= lock) level = 'locked';
    else if (note) level = 'wait';
    else if (c.end - t <= remindDays() * DAY) level = 'soon';
    else level = c.trial ? 'trial' : 'ok';
    return Object.assign(c, { t, lock, note, level });
  }
  const locked = () => on() && status().level === 'locked';
  const short = (p) => p.code.slice(0, 6);
  const daysLeft = (a, t) => Math.max(0, Math.ceil((a - t) / DAY));
  // Calendar days from t to a: 0 today, 1 tomorrow.
  const dayGap = (a, t) => Math.round((S.sod(a) - S.sod(t)) / DAY);
  // "today", "tomorrow" or "on 17 Dec".
  function whenText(a, t) {
    const d = dayGap(a, t);
    return d <= 0 ? 'today' : d === 1 ? 'tomorrow' : 'in ' + d + ' days';
  }
  const what = (s) => (s.trial ? 'free trial' : 'plan');
  const waLink = (text) => U.waHref(gzWa(), text);
  const hello = () => 'Hi Gymzaro, this is ' + (S.state.gym.name || 'my gym') + ' (plan code ' + short(get()) + ').';

  /* ---------- asking Gymzaro online ---------- */
  let busy = null, lastErr = null, lastNews = '';
  function info() {
    const g = S.state.gym;
    return { n: String(g.name || '').slice(0, 60), a: String(g.area || '').slice(0, 80), p: S.waNum(g.phone) || '', c: S.state.members.length };
  }
  // Fetches the plan from Gymzaro online (making it there the first time) and keeps what it says.
  async function pull() {
    const p0 = get(), i = info();
    let doc = null, at = 0;
    try { doc = await CB.cloud.billGet(p0.code); } catch (e) {
      if (e && e.code === 'PERMISSION_DENIED') put({ denied: Date.now(), check: Date.now() });
      throw e;
    }
    if (!doc) {
      at = await CB.cloud.billMake(p0.code, Object.assign({ st: p0.start }, i));
      doc = { made: at || Date.now() };
    } else if (i.n !== doc.n || i.a !== doc.a || i.p !== doc.p || i.c !== doc.c || !doc.s || Math.abs(Date.now() - doc.s) > DAY) {
      at = await CB.cloud.billInfo(p0.code, i);
    }
    const p = get(); // another tab may have changed it meanwhile
    const o = { made: n(doc.made) || p.made, paid: n(doc.paid), no: n(doc.no), check: Date.now(), denied: 0 };
    const bills = Object.keys(doc).filter((k) => /^b\d+$/.test(k)).map((k) => { try { return JSON.parse(doc[k]); } catch (e) { return null; } }).filter(Boolean);
    if (bills.length) o.bills = bills;
    // Gymzaro online's clock is right, so it replaces the phone's (and puts right a phone clock that ran ahead).
    if (at) o.seen = at;
    const was = calc(p, Date.now()).end, now = calc(Object.assign({}, p, o), Date.now()).end;
    if (p.sent && now > p.sent.end + HOUR) { o.sent = null; o.news = 'paid'; }
    else if (p.sent && o.no > p.sent.at) { o.sent = null; o.news = 'no'; }
    else if (p.check && now > was + HOUR) o.news = 'more';
    lastNews = o.news || '';
    put(o);
  }
  // Rejects nothing: resolves to true when Gymzaro online answered.
  function sync(force) {
    if (!can()) return Promise.resolve(false);
    if (busy) return busy;
    const p = get(), t = Date.now();
    if (!force && p.check && t - p.check < EVERY && t >= p.check) return Promise.resolve(false);
    busy = pull().then(() => { lastErr = null; return true; }, (e) => { lastErr = e; return false; })
      .then((ok) => { busy = null; tick(); return ok; });
    return busy;
  }

  /* ---------- telling the gym's app ---------- */
  let listener = null, shown = '', timer = 0;
  const snap = () => (on() ? (({ level, end, lock, note }) => [level, end, lock, note ? note.t : 0].join('|'))(status()) : 'off') + '|' + get0().news;
  const get0 = () => (on() ? get() : { news: '' });
  // Called each minute and after each answer: tells the app when what it shows has changed.
  function tick() {
    if (!listener) return;
    if (on()) {
      const p = get(), t = Date.now();
      if (t > p.seen + HOUR) put({ seen: t });
    }
    const k = snap();
    if (k !== shown && listener() !== false) shown = k;
  }
  /* The gym's app calls start(fn) when it opens. fn redraws what the plan changes, and returns false when it can't
     yet (a form is open), so it's asked again a minute later. */
  function start(fn) {
    listener = fn;
    shown = snap();
    const vis = () => { if (document.visibilityState === 'visible') { tick(); sync(false); } };
    const back = () => sync(true);
    document.addEventListener('visibilitychange', vis);
    window.addEventListener('online', back);
    clearInterval(timer);
    timer = setInterval(() => { tick(); sync(false); }, 60e3);
    sync(false);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', vis);
      window.removeEventListener('online', back);
      listener = null;
    };
  }
  // Asks Gymzaro online now, unless it was asked a little while ago (the gym's app calls this as it opens).
  const kick = () => { sync(false); };

  /* ---------- what the gym sees ---------- */
  const actBtn = (act, label, cls, ic) => '<button class="btn sm ' + cls + '" type="button" data-act="' + act + '">' + (ic ? icon(ic) : '') + '<span>' + label + '</span></button>';
  // The line under the app's top bar.
  function bar() {
    const none = '<div id="planBar" hidden></div>';
    if (!on()) return none;
    const s = status(), P = money(price());
    let cls, ic = 'alert', text, act = actBtn('planPay', 'Pay ' + P, 'primary');
    if (s.level === 'trial') {
      cls = 'trial'; ic = 'clock';
      text = '<b>Free trial:</b> ' + plural(daysLeft(s.end, s.t), 'day') + ' left. Then ' + P + ' a month.';
      act = actBtn('planPay', 'Pay now', 'ghost');
    } else if (s.level === 'soon') {
      cls = dayGap(s.end, s.t) <= 0 ? 'last' : 'soon';
      text = '<b>Your ' + what(s) + ' ends ' + whenText(s.end, s.t) + (dayGap(s.end, s.t) <= 0 ? ' at ' + U.time(s.end) : '') + '.</b> Renew now to keep Gymzaro open.';
      act = actBtn('planPay', 'Renew ' + P, 'primary');
    } else if (s.level === 'wait') {
      cls = 'wait'; ic = 'clock';
      text = '<b>Thanks! We’re checking your payment of ' + money(s.note.amt) + '.</b> Gymzaro stays open meanwhile.';
      act = actBtn('planCheck', 'Check now', 'ghost');
    } else return none;
    return '<div id="planBar" class="plan-bar ' + cls + '" role="status">' + icon(ic) + '<span>' + text + '</span>' + act + '</div>';
  }

  // The "Your Gymzaro plan" card in Settings: { sub, body }, or null when the plan is off.
  function card() {
    if (!on()) return null;
    const p = get(), s = status(p), P = money(price()), wa = gzWa();
    const sub = {
      trial: 'Free trial: ' + plural(daysLeft(s.end, s.t), 'day') + ' left, until ' + dateY(s.end) + '. Then ' + P + ' a month.',
      ok: 'Paid until ' + dateY(s.end) + '. Thank you!',
      soon: 'Your ' + what(s) + ' ends ' + whenText(s.end, s.t) + ' (' + dateY(s.end) + '). Renew now to keep Gymzaro open.',
      wait: 'We’re checking your payment of ' + money(s.note ? s.note.amt : 0) + '. Gymzaro stays open meanwhile.',
      locked: 'Your ' + what(s) + ' ended on ' + dateY(s.end) + '.',
    }[s.level];
    const body = '<dl class="facts plan-facts"><div><dt>Price</dt><dd>' + P + ' a month' + deals().map((d) => '<small>' + money(d.amt) + ' for ' + plural(d.mo, 'month') + '</small>').join('') + '</dd></div><div><dt>' + (s.trial ? 'Free until' : 'Paid until') + '</dt><dd>' + dateY(s.end) + '</dd></div>' +
      '<div class="wide"><dt>Pay to UPI ID</dt><dd>' + esc(B().upi) + '<small>Your plan code: ' + esc(short(p)) + '</small></dd></div></dl>' +
      '<div class="row-btns">' + actBtn('planPay', s.level === 'ok' || s.level === 'trial' ? 'Pay ahead' : 'Pay ' + P, s.level === 'ok' || s.level === 'trial' ? 'ghost' : 'primary', 'wallet') +
        actBtn('planCheck', 'Check for updates', 'ghost', 'refresh') +
        (wa ? '<a class="btn sm wa" href="' + esc(waLink(hello())) + '" target="_blank" rel="noopener">' + icon('chat') + '<span>WhatsApp Gymzaro</span></a>' : '') + '</div>' +
      (p.bills.length ? '<h4 class="pf-h">Your bills</h4><div class="bill-list">' + p.bills.slice(0, 12).map((b, i) => '<button class="bill-row" type="button" data-act="planBill" data-i="' + i + '"><span><b>' + esc(b.no) + ' · ' + money(b.amt) + '</b><small>' + plural(b.mo, 'month') + ' · paid ' + dateY(b.pt || b.t) + '</small></span><em>' + icon('download') + ' PDF</em></button>').join('') + '</div>' : '') +
      '<p class="fine">Pay by UPI, then press “I’ve paid”. We check that the money arrived and confirm it, usually within a day. ' +
        'We remind you ' + plural(remindDays(), 'day') + ' before your plan ends. If it isn’t renewed by then, Gymzaro closes until it’s paid. Your data always stays safe on this device.</p>' +
      '<p class="fine">To run your plan, Gymzaro keeps your gym’s name, area, WhatsApp number and how many members you have online. ' +
        (savedOnline() ? 'With your owner login, your gym’s data is kept online too, and only your login can open it. Using Gymzaro on another phone or laptop too? Sign in there with your owner login, and it uses this same plan.'
          : 'Your members’ details never leave this device. Using Gymzaro on another phone or laptop too? Restore a backup there, and it uses this same plan.') + '</p>';
    return { sub, body };
  }

  // The screen shown instead of the app once a plan has ended without being renewed.
  function lockView() {
    const p = get(), s = status(p), g = S.state.gym, P = money(price()), wa = gzWa();
    return '<div class="wiz"><div class="wiz-card lock-card plan-lock"><div class="wiz-hero">' + CB.brand.mark + '<span>' + CB.brand.name + '</span></div>' +
      '<h1>Renew Gymzaro</h1><p class="lead-s">' + esc(g.name || 'Your gym') + '’s ' + what(s) + ' ended on ' + dateY(s.end) + '. Pay ' + P + ' a month to open Gymzaro again.</p>' +
      '<div class="lock-acts"><button class="btn primary lg wide" type="button" data-act="planPay">' + icon('wallet') + '<span>Pay ' + P + '</span></button>' +
        '<button class="btn ghost wide" type="button" data-act="planCheck">' + icon('refresh') + '<span>I’ve paid: check again</span></button>' +
        '<button class="btn ghost wide" type="button" data-act="backup">' + icon('download') + '<span>Download a backup</span></button>' +
        (wa ? '<a class="btn wa wide" href="' + esc(waLink(hello() + ' I’d like to renew.')) + '" target="_blank" rel="noopener">' + icon('chat') + '<span>WhatsApp Gymzaro</span></a>' : '') + '</div>' +
      '<p class="fine">Your members, payments and settings are safe on this device. Members’ apps keep working. Your plan code: ' + esc(short(p)) + '.</p></div></div>';
  }

  /* ---------- paying ---------- */
  function pay() {
    if (!on()) return;
    const p = get(), upiId = B().upi;
    let mo = 1;
    const link = () => S.upiLink(upiId, B().name || 'Gymzaro', cost(mo), 'Gymzaro ' + short(p) + ' ' + mo + 'm');
    const body = '<p class="muted">Gymzaro is <b>' + money(price()) + ' a month</b>' + (deals().length ? ', and less when you pay for longer' : '') + '. Pay by UPI, straight to Gymzaro.</p>' +
      '<div class="plan-mo" role="radiogroup" aria-label="How many months">' + MONTHS.map((m) => '<label><input type="radio" name="pmo" value="' + m + '"' + (m === 1 ? ' checked' : '') + '>' +
        '<span><b>' + plural(m, 'month') + '</b><em>' + money(cost(m)) + '</em>' + (saving(m) > 0 ? '<i>Save ' + money(saving(m)) + '</i>' : '') + '</span></label>').join('') + '</div>' +
      '<a class="btn primary lg wide" id="plUpi" href="#">' + icon('wallet') + '<span></span></a>' +
      '<p class="fine c">Opens GPay, PhonePe, Paytm or your bank’s app.</p>' +
      '<div class="upi-qr" id="plQr"></div>' +
      '<h4 class="pf-h">After you pay</h4>' +
      '<form class="form" id="plSent" novalidate><label class="fld"><span>UPI reference number (if you have it)</span><input name="ref" inputmode="numeric" maxlength="30" autocomplete="off" placeholder="The 12-digit number in your UPI app"></label>' +
      '<p class="err" id="plErr" role="alert"></p>' +
      '<button class="btn primary wide" type="submit" id="plSend">' + icon('check') + '<span>I’ve paid</span></button></form>' +
      '<p class="fine">We check that the money arrived and confirm it, usually within a day. Gymzaro stays open while we check.</p>';
    U.modal('Pay for Gymzaro', body, (card, close) => {
      const a = $('#plUpi', card), qr = $('#plQr', card), f = $('#plSent', card), err = $('#plErr', card), go = $('#plSend', card);
      const upd = () => {
        const amt = money(cost(mo));
        a.href = link();
        $('span', a).textContent = 'Pay ' + amt + ' with a UPI app';
        qr.innerHTML = U.qrSvg(link(), 'UPI QR code for ' + amt) + '<small>Paying from another phone? Scan this with any UPI app.<span class="upi-id">UPI ID <b>' + esc(upiId) + '</b> <button class="link" type="button" data-copy>Copy</button></span></small>';
      };
      upd();
      card.addEventListener('change', (e) => { if (e.target.name === 'pmo') { mo = +e.target.value || 1; upd(); } });
      card.addEventListener('click', (e) => { if (e.target.closest('[data-copy]')) U.copy(upiId, 'UPI ID'); });
      f.addEventListener('submit', async (e) => {
        e.preventDefault();
        const ref = f.elements.ref.value.replace(/[\s-]+/g, '');
        err.textContent = '';
        if (ref && !/^[A-Za-z0-9]{6,30}$/.test(ref)) { err.textContent = 'A UPI reference has only numbers and letters. Leave it empty if you can’t find it.'; return; }
        go.disabled = true;
        $('span', go).textContent = 'Sending…';
        try {
          const amt = cost(mo);
          await sendNote(mo, ref);
          close();
          thanks(amt, mo, ref);
        } catch (x) {
          err.innerHTML = esc(x.code === 'offline' ? 'No internet. Connect, then press “I’ve paid” again.' : 'That didn’t reach Gymzaro just now. Try again in a minute.') +
            (gzWa() ? ' <a href="' + esc(waLink(hello() + ' I’ve paid ' + money(cost(mo)) + ' by UPI' + (ref ? ', reference ' + ref : '') + '.')) + '" target="_blank" rel="noopener">Or tell us on WhatsApp.</a>' : '');
        } finally {
          go.disabled = false;
          $('span', go).textContent = 'I’ve paid';
        }
      });
    }, { focus: false });
  }
  async function sendNote(mo, ref) {
    if (!get().made) await pull(); // Gymzaro online must have the plan before a note can be added to it.
    const p = get(), s = status(p), amt = cost(mo);
    const at = await CB.cloud.payNote({ g: p.code, amt, mo, ref, n: String(S.state.gym.name || '').slice(0, 60) });
    const t = Date.now(), same = p.first && Math.abs(p.first.end - s.end) < DAY;
    // A plan end gets its 3 days of waiting once, however many notes are sent for it.
    const t0 = same ? p.first.t0 : t;
    put({ sent: { t0, t, at: at || t, amt, mo, ref, end: s.end }, first: { end: s.end, t0 }, seen: at || p.seen });
    tick();
  }
  function thanks(amt, mo, ref) {
    const wa = gzWa();
    U.modal('Thanks!', U.okMark + '<p class="muted c">We’ll check that ' + money(amt) + ' reached Gymzaro and confirm it, usually within a day. Gymzaro stays open meanwhile.</p>' +
      '<div class="modal-actions">' + (wa ? '<a class="btn wa" href="' + esc(waLink(hello() + ' I’ve paid ' + money(amt) + ' for ' + plural(mo, 'month') + ' by UPI' + (ref ? ', reference ' + ref : '') + '.')) + '" target="_blank" rel="noopener">' + icon('chat') + ' Tell us on WhatsApp</a>' : '') +
      '<button class="btn primary" type="button" data-close>OK</button></div>', null, { focus: false, onClose: () => setTimeout(tick, 30) });
  }
  // "Check again": asks Gymzaro online now and says what it found.
  async function check() {
    if (!on()) return;
    const ok = await sync(true);
    if (!ok) { U.toast(lastErr && lastErr.code === 'offline' ? 'No internet. Connect and try again.' : 'Couldn’t reach Gymzaro just now. Try again in a minute.', 'warn'); return; }
    if (lastNews) return; // the news is shown as a message
    const s = status();
    U.toast(s.level === 'wait' ? 'We’re still checking your payment. Gymzaro stays open meanwhile.'
      : s.level === 'locked' ? (s.note || get().sent ? 'We’re still checking your payment. Message Gymzaro on WhatsApp if it’s been more than a day.' : 'No payment yet. After you pay, press “I’ve paid”.')
        : 'Your Gymzaro plan is up to date.', s.level === 'locked' ? 'warn' : 'ok');
  }

  // News from Gymzaro, then the once-a-day reminder before the plan ends. The gym's app calls this when it's free.
  function popups() {
    if (!on() || U.modalOpen()) return;
    const p = get(), s = status(p);
    if (p.news) {
      put({ news: '' });
      if (p.news === 'no') {
        const wa = gzWa();
        U.modal('We couldn’t find your payment', '<p class="muted">We couldn’t match your payment note to money that reached Gymzaro. If the money left your account, send us the UPI reference number' + (wa ? ' on WhatsApp' : '') + '. If not, please pay again.</p>' +
          '<div class="modal-actions">' + (wa ? '<a class="btn wa" href="' + esc(waLink(hello() + ' About my payment:')) + '" target="_blank" rel="noopener">' + icon('chat') + ' WhatsApp Gymzaro</a>' : '') +
          '<button class="btn primary" type="button" id="plAgain">Pay again</button></div>', (c, close) => $('#plAgain', c).addEventListener('click', () => { close(); pay(); }), { focus: false });
      } else {
        const b = p.news === 'paid' && p.bills[0];
        U.modal(p.news === 'paid' ? 'Payment received' : 'Your plan was updated', U.okMark + '<p class="muted c">' + (p.news === 'paid' ? 'Thank you! ' : '') + 'Your Gymzaro plan now runs until <b>' + dateY(s.end) + '</b>.</p>' +
          (b ? '<p class="fine c">Your bill ' + esc(b.no) + ' is ready. You can also find it later in Settings → Your Gymzaro plan.</p>' : '') +
          '<div class="modal-actions">' + (b ? '<button class="btn ghost" type="button" id="plBill">' + icon('download') + ' Download bill</button>' : '') + '<button class="btn primary" type="button" data-close>OK</button></div>',
        (c) => { const x = $('#plBill', c); if (x) x.addEventListener('click', () => showBill(0)); }, { focus: false });
      }
      return;
    }
    if (s.level !== 'soon') return;
    const today = S.dayKey(Date.now());
    if (p.nag === today) return;
    put({ nag: today });
    const left = dayGap(s.end, s.t), ends = left <= 0 ? 'today at ' + U.time(s.end) : left === 1 ? 'tomorrow' : 'in ' + left + ' days, on ' + U.date(s.end);
    U.modal('Renew your Gymzaro plan', '<p class="muted">Your ' + what(s) + ' ends <b>' + ends + '</b>. Renew it now to keep Gymzaro open: when a plan ends unpaid, Gymzaro closes until it’s paid. Your data always stays safe.</p>' +
      '<div class="modal-actions"><button class="btn ghost" type="button" data-close>Later</button><button class="btn primary" type="button" id="plNagPay">' + icon('wallet') + ' Pay ' + money(price()) + '</button></div>',
    (c, close) => $('#plNagPay', c).addEventListener('click', () => { close(); pay(); }), { focus: false });
  }

  // Gymzaro's bill for one of the gym's payments (i: 0 is the newest), as a PDF.
  function showBill(i) {
    const p = get(), b = p.bills[i];
    if (b && CB.bill) CB.bill.gymzaro(b, p.code);
  }

  CB.plan = { on, offered, calc, status, locked, bar, card, lockView, pay, check, popups, start, kick, sync, price, cost, deals, trialDays, remindDays, bill: showBill, cleanBill: bill };
})();
