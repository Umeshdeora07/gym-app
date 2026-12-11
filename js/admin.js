/* Gymzaro — the admin page (admin.html), for whoever runs Gymzaro: every gym's plan, the payments gyms say they've
   made, and buttons to confirm them, add time and remind gyms on WhatsApp.
   Only accounts listed as admin in firestore.rules can see anything here. Sign in (or make an account), then run the
   line this page shows in Google Cloud Shell: it adds the account to the rules (tools/publish-rules.py). */
(function () {
  'use strict';
  const CB = window.CB, S = CB.store, U = CB.ui, Q = CB.cloud, P = CB.plan, C = CB.config;
  // Files from an older Gymzaro, kept on this device by sw.js: wait for the newest (admin.html opens the page again).
  if (!(S && S.planGet && U && Q && Q.adminList && P && P.offered && P.cleanBill && CB.bill && C && C.billing)) {
    window.gzAdminOld = true;
    document.getElementById('admin').innerHTML = '<div class="adm-body"><section class="card set adm-in"><div class="set-h"><h3>Getting the newest Gymzaro…</h3>' +
      '<p>This device has an older version saved. This page opens again by itself in a moment. If it doesn’t, press Reload.</p></div>' +
      '<div class="row-btns"><button class="btn sm primary" type="button" onclick="location.reload()">Reload</button></div></section></div>';
    return;
  }
  const { $, esc, icon, money, dateY, plural } = U;
  const DAY = 864e5, WAIT = 3;
  const root = document.getElementById('admin');
  const LEVELS = {
    trial: ['Free trial', 'paused'], ok: ['Paid', 'active'], soon: ['Ends soon', 'ending'], wait: ['Payment to check', 'due'], locked: ['Closed', 'away'],
  };
  const FILTERS = [['all', 'All'], ['soon', 'Ends soon'], ['locked', 'Closed'], ['trial', 'Free trial'], ['ok', 'Paid'], ['wait', 'Payment to check']];

  let view = 'loading', why = '', mode = 'in', gyms = [], pays = [], filter = 'all', q = '', busy = false;

  const btn = (act, label, ic, cls, data) => '<button class="btn sm ' + (cls || 'ghost') + '" type="button" data-act="' + act + '"' + (data || '') + '>' + (ic ? icon(ic) : '') + '<span>' + label + '</span></button>';
  const card = (title, sub, body, id) => '<section class="card set"' + (id ? ' id="' + id + '"' : '') + '><div class="set-h"><h3>' + title + '</h3>' + (sub ? '<p>' + sub + '</p>' : '') + '</div>' + body + '</section>';
  const shell = (body) => '<header class="adm-top"><span class="o-brand">' + CB.brand.mark + '<span>' + CB.brand.name + ' admin</span></span>' +
    (Q.session() && view !== 'out' ? '<span class="adm-who">' + esc(Q.session().email) + '</span>' + btn('signOut', 'Sign out', 'out') : '') + '</header><div class="adm-body">' + body + '</div>';
  const line = (uid) => 'curl -fsSL https://raw.githubusercontent.com/Umeshdeora07/gym-app/HEAD/tools/publish-rules.py | python3 - ' + C.firebase.projectId + ' ' + uid;

  function errText(e) {
    switch (e && e.code) {
      case 'offline': return 'No internet right now. Connect and try again.';
      case 'INVALID_LOGIN_CREDENTIALS': case 'INVALID_PASSWORD': case 'EMAIL_NOT_FOUND': return 'That email and password don’t match.';
      case 'INVALID_EMAIL': case 'MISSING_EMAIL': return 'That email address doesn’t look right.';
      case 'EMAIL_EXISTS': return 'There’s already an account with this email. Sign in instead.';
      case 'WEAK_PASSWORD': return 'The password needs at least 6 letters or numbers.';
      case 'TOO_MANY_ATTEMPTS_TRY_LATER': return 'Too many tries. Wait a few minutes, then try again.';
      case 'OPERATION_NOT_ALLOWED': case 'ADMIN_ONLY_OPERATION': case 'CONFIGURATION_NOT_FOUND': return 'Email sign-in isn’t switched on yet (Firebase → Authentication → Email/Password).';
      case 'BAD_KEY': return 'Gymzaro online isn’t set up right: check apiKey and projectId in js/config.js.';
      case 'NO_DATABASE': return 'Gymzaro online has no database yet. In Firebase, open Firestore Database and press Create database.';
      case 'PERMISSION_DENIED': return 'Gymzaro online refused this. Check that this account is an admin (see the steps on this page).';
      default: return 'Something went wrong (' + esc((e && e.code) || 'unknown') + '). Try again in a minute.';
    }
  }

  /* ---------- each gym's plan ---------- */
  function about(d, t) {
    const c = P.calc({ start: d.st, made: d.made, paid: d.paid }, t);
    const notes = pays.filter((x) => x.g === d.id);
    const note = notes.length ? notes[notes.length - 1] : null;
    // A gym that sent a payment note stays open for a few days while it's checked.
    const level = note && t < Math.max(c.end, notes[0].t + WAIT * DAY) ? 'wait' : t >= c.end ? 'locked' : c.end - t <= P.remindDays() * DAY ? 'soon' : c.trial ? 'trial' : 'ok';
    return Object.assign(c, { level, note });
  }
  const until = (d, a) => (a.level === 'locked' ? 'Ended ' + dateY(a.end) : (a.trial ? 'Free until ' : 'Paid until ') + dateY(a.end));
  const tag = (lv) => '<span class="tag ' + LEVELS[lv][1] + '">' + LEVELS[lv][0] + '</span>';
  // A gym's WhatsApp number as its app sends it: digits with the country code. Anything else isn't used.
  const waDigits = (p) => { const x = String(p || '').replace(/\D/g, ''); return x.length >= 10 && x.length <= 15 ? x : ''; };
  const phoneText = (p) => (waDigits(p) ? '+' + waDigits(p) : '');
  // The WhatsApp reminder for a gym, in words that suit where its plan stands.
  function remindText(d, a) {
    const hi = 'Hi ' + (d.n || 'there') + ', this is Gymzaro. ', P1 = money(P.price());
    if (a.level === 'locked') return hi + 'Your Gymzaro ' + (a.trial ? 'free trial' : 'plan') + ' ended on ' + dateY(a.end) + ', so Gymzaro is closed for now. Your data is safe. Open Gymzaro and press Pay ' + P1 + ' to open it again. Thank you!';
    if (a.level === 'soon') return hi + 'Your Gymzaro ' + (a.trial ? 'free trial' : 'plan') + ' ends on ' + dateY(a.end) + '. Please renew for ' + P1 + ' a month to keep Gymzaro open: open Gymzaro and press Renew at the top. Thank you!';
    if (a.level === 'trial') return hi + 'Your free trial runs until ' + dateY(a.end) + '. To keep using Gymzaro after that, pay ' + P1 + ' a month: in Gymzaro, open Settings → Your Gymzaro plan → Pay. Thank you!';
    if (a.level === 'wait') return hi + 'We got your payment note, and we’re checking it now.';
    return hi + 'Thank you for using Gymzaro! Your plan is paid until ' + dateY(a.end) + '.';
  }
  const waBtn = (d, a, label) => (waDigits(d.p) ? '<a class="btn sm wa" href="' + esc(U.waHref(waDigits(d.p), remindText(d, a))) + '" target="_blank" rel="noopener">' + icon('chat') + '<span>' + (label || 'WhatsApp') + '</span></a>' : '');

  /* ---------- screens ---------- */
  function draw() {
    if (!Q.ready()) {
      root.innerHTML = shell(card('Gymzaro online isn’t set up', 'Fill in apiKey and projectId in js/config.js first. The README explains how.', ''));
      return;
    }
    if (!Q.session()) view = 'out';
    if (view === 'out') root.innerHTML = shell(signInView());
    else if (view === 'loading') root.innerHTML = shell('<p class="muted adm-wait">' + icon('refresh') + ' Loading…</p>');
    else if (view === 'notAdmin') root.innerHTML = shell(notAdminView());
    else if (view === 'err') root.innerHTML = shell(card('Couldn’t load', why, '<div class="row-btns">' + btn('load', 'Try again', 'refresh', 'primary') + '</div>'));
    else root.innerHTML = shell(mainView());
  }
  function signInView() {
    const isNew = mode === 'new';
    return '<section class="card adm-in"><h1>' + (isNew ? 'Make your admin account' : 'Sign in') + '</h1>' +
      '<p class="muted">' + (isNew ? 'Use your own email and a password only you know. Then you’ll add this account as Gymzaro’s admin.' : 'Gymzaro’s admin page: every gym’s plan and the payments to check.') + '</p>' +
      '<form class="form" id="fIn" novalidate><label class="fld"><span>Email</span><input name="email" type="email" autocomplete="username" required></label>' +
      '<label class="fld"><span>Password</span><input name="pass" type="password" autocomplete="' + (isNew ? 'new-password' : 'current-password') + '" required minlength="6"></label>' +
      '<p class="err" id="inErr" role="alert"></p><button class="btn primary wide" type="submit">' + (isNew ? 'Make account' : 'Sign in') + '</button></form>' +
      '<div class="adm-alt"><button class="link" type="button" data-act="mode">' + (isNew ? 'I have an account: sign in' : 'New here? Make an admin account') + '</button>' +
      (isNew ? '' : '<button class="link" type="button" data-act="forgot">Forgot password?</button>') + '</div></section>';
  }
  function notAdminView() {
    const s = Q.session();
    return card('Make this account Gymzaro’s admin', 'You’re signed in, but this account isn’t an admin yet, so it can’t see gyms or payments. Do this once:',
      '<ol class="adm-steps"><li>On a computer, open <b>shell.cloud.google.com</b>, signed in with the Google account you made the Firebase project with.</li>' +
      '<li>Copy this line, paste it there and press Enter. If a box asks you to authorize Cloud Shell, press Authorize.<pre class="adm-line" id="admLine">' + esc(line(s.uid)) + '</pre>' + btn('copyLine', 'Copy the line', 'copy', 'primary') + '</li>' +
      '<li>When it says <b>Done</b>, come back here and press <b>Check again</b>.</li></ol>' +
      '<dl class="facts one"><div><dt>Your admin ID</dt><dd>' + esc(s.uid) + '</dd></div></dl>' +
      '<div class="row-btns">' + btn('load', 'Check again', 'refresh', 'primary') + btn('copyId', 'Copy admin ID', 'copy') + '</div>');
  }
  function mainView() {
    const t = Date.now(), list = gyms.map((d) => ({ d, a: about(d, t) }));
    const count = (lv) => list.filter((x) => x.a.level === lv).length;
    const paying = list.filter((x) => !x.a.trial && x.a.level !== 'locked').length;
    let h = '<div class="o-head"><div><h1>Gymzaro admin</h1><p>' + plural(gyms.length, 'gym') + ' · ' + plural(pays.length, 'payment') + ' to check</p></div><div class="o-head-acts">' + btn('load', 'Refresh', 'refresh') + '</div></div>';
    if (!C.billing.upi) h += '<div class="ex-bar">' + icon('alert') + '<span><b>The Gymzaro plan is switched off.</b> Gyms don’t see it and are never closed. Put your UPI ID in js/config.js (billing.upi) to switch it on.</span></div>';
    h += '<div class="tiles"><div class="tile hi"><small>' + icon('rupee') + 'Paying gyms</small><b>' + paying + '</b><em>Up to ' + money(paying * P.price()) + ' a month</em></div>' +
      '<div class="tile"><small>' + icon('clock') + 'On free trial</small><b>' + count('trial') + '</b></div>' +
      '<div class="tile"><small>' + icon('alert') + 'Ending in ' + plural(P.remindDays(), 'day') + '</small><b>' + count('soon') + '</b></div>' +
      '<div class="tile"><small>' + icon('lock') + 'Closed</small><b>' + count('locked') + '</b></div></div>';
    h += payList(t);
    h += gymList(list);
    return h;
  }
  function payList(t) {
    if (!pays.length) return card('Payments to check', 'None right now. When a gym presses “I’ve paid”, it shows here.', '');
    const rows = pays.map((x) => {
      const d = gyms.find((g) => g.id === x.g);
      const right = x.amt === P.cost(x.mo);
      return '<div class="lrow adm-pay" data-pay="' + esc(x.id) + '"><div class="lrow-main"><i class="av">' + esc(U.initials(x.n || '?')) + '</i><span class="who"><b>' + esc(x.n || 'A gym') + '</b><small>' +
        '<b class="adm-amt">' + money(x.amt) + '</b> for ' + plural(x.mo, 'month') + (right ? '' : ' (' + money(P.cost(x.mo)) + ' expected)') + ' · ' + (x.ref ? 'UPI ref ' + esc(x.ref) : 'no UPI ref') + ' · sent ' + esc(U.ago(x.t)) + ' · code ' + esc(String(x.g).slice(0, 6)) + (d ? '' : ' · <em>no plan record</em>') + '</small></span></div>' +
        '<div class="acts">' + btn('payOk', 'Confirm', 'check', 'primary') + btn('payNo', 'Not received', 'x') + '</div></div>';
    }).join('');
    return card('Payments to check', 'Check each one reached your UPI or bank account (match the amount, time and UPI reference), then confirm it. The gym’s app updates within 6 hours, or straight away when they press “Check now” (or “Check for updates” in Settings).', '<div class="adm-list">' + rows + '</div>', 'admPays');
  }
  function gymList(list) {
    const text = q.trim().toLowerCase();
    const shown = list.filter((x) => (filter === 'all' || x.a.level === filter) &&
      (!text || [x.d.n, x.d.a, x.d.p, x.d.id].some((v) => String(v || '').toLowerCase().includes(text))))
      .sort((x, y) => x.a.end - y.a.end);
    const chips = FILTERS.map(([k, l]) => '<button class="chip' + (filter === k ? ' on' : '') + '" type="button" data-act="filter" data-f="' + k + '">' + l + ' <span>' + (k === 'all' ? list.length : list.filter((x) => x.a.level === k).length) + '</span></button>').join('');
    const rows = shown.map(({ d, a }) => '<div class="lrow" data-code="' + esc(d.id) + '"><button class="lrow-main" type="button" data-act="gym"><i class="av">' + esc(U.initials(d.n || '?')) + '</i><span class="who"><b>' + esc(d.n || 'No name') + '</b><small>' +
      esc(until(d, a)) + (d.a ? ' · ' + esc(d.a) : '') + ' · ' + plural(+d.c || 0, 'member') + (d.s ? ' · opened ' + esc(U.ago(d.s)) : '') + '</small></span><span class="lrow-r">' + tag(a.level) + '</span></button>' +
      '<div class="acts">' + waBtn(d, a, a.level === 'soon' || a.level === 'locked' ? 'Remind' : 'WhatsApp') + '</div></div>').join('');
    return '<section class="card set" id="admGyms"><div class="set-h"><h3>Gyms</h3><p>Every gym that has opened Gymzaro since the plan was switched on. Tap one to add time or see more.</p></div>' +
      '<div class="adm-tools"><label class="search sm">' + icon('search') + '<input id="admQ" type="search" placeholder="Search name, area, phone or code" value="' + esc(q) + '" autocomplete="off"></label></div>' +
      '<nav class="chips adm-chips" aria-label="Show">' + chips + '</nav>' +
      '<div class="adm-list" id="admRows">' + (rows || '<div class="empty">' + icon('search') + '<p>' + (gyms.length ? 'No gyms match.' : 'No gyms yet. A gym shows here the first time it opens Gymzaro with the plan switched on.') + '</p></div>') + '</div></section>';
  }

  /* ---------- a gym's details ---------- */
  function gymModal(code) {
    const d = gyms.find((g) => g.id === code);
    if (!d) return;
    const t = Date.now(), a = about(d, t);
    const body = '<p>' + tag(a.level) + ' <span class="muted">' + esc(until(d, a)) + '</span></p>' +
      '<dl class="facts adm-facts"><div><dt>Area</dt><dd>' + esc(d.a || '—') + '</dd></div><div><dt>WhatsApp</dt><dd>' + esc(phoneText(d.p) || '—') + '</dd></div>' +
      '<div><dt>Members</dt><dd>' + (+d.c || 0) + '</dd></div><div><dt>Started</dt><dd>' + dateY(a.start) + '</dd></div>' +
      '<div><dt>Last opened Gymzaro</dt><dd>' + (d.s ? esc(U.ago(d.s)) : '—') + '</dd></div><div><dt>Plan code</dt><dd>' + esc(d.id) + '</dd></div></dl>' +
      '<h4 class="pf-h">Add time</h4><div class="row-btns">' + btn('add', '+1 month', 'plus', 'primary', ' data-mo="1"') + btn('add', '+7 days', 'plus', 'ghost', ' data-days="7"') + '</div>' +
      '<form class="form adm-date" id="fDate" novalidate><label class="fld"><span>Or set the last day of the plan</span><input name="day" type="date" value="' + S.iso(a.end) + '"></label><button class="btn ghost" type="submit">Set date</button></form>' +
      (billsOf(d).length ? '<h4 class="pf-h">Bills</h4><div class="bill-list">' + billsOf(d).map((b, i) => '<button class="bill-row" type="button" data-act="bill" data-i="' + i + '"><span><b>' + esc(b.no) + ' · ' + money(b.amt) + '</b><small>' + plural(b.mo, 'month') + ' · confirmed ' + dateY(b.t) + '</small></span><em>' + icon('download') + ' PDF</em></button>').join('') + '</div>' : '') +
      '<h4 class="pf-h">More</h4><div class="row-btns">' + waBtn(d, a, 'WhatsApp reminder') + btn('copyCode', 'Copy plan code', 'copy') + btn('drop', 'Remove', 'trash', 'danger') + '</div>' +
      '<p class="fine">Adding time counts from the day the plan ends, or from today if it has already ended. Remove is for test or duplicate gyms: if that gym opens Gymzaro again, it comes back here as a new gym on a free trial.</p>';
    U.modal(d.n || 'Gym', body, (box, close) => {
      box.addEventListener('click', (e) => {
        const b = e.target.closest('[data-act]');
        if (!b) return;
        if (b.dataset.act === 'add') {
          const base = Math.max(a.end, Date.now());
          const to = b.dataset.mo ? S.addMonths(base, +b.dataset.mo) : base + (+b.dataset.days) * DAY;
          close();
          setPaid(d, to, (b.dataset.mo ? 'Added 1 month' : 'Added 7 days') + ' for ' + (d.n || 'the gym'));
        } else if (b.dataset.act === 'copyCode') U.copy(d.id, 'Plan code');
        else if (b.dataset.act === 'bill') { const bl = billsOf(d)[+b.dataset.i || 0]; if (bl && CB.bill) CB.bill.gymzaro(bl, d.id, { back: () => gymModal(code) }); }
        else if (b.dataset.act === 'drop') {
          U.confirm({ title: 'Remove ' + (d.n || 'this gym') + '?', text: 'Its plan record and payment notes are removed. Use this for test or duplicate gyms only.', ok: 'Remove', danger: true,
            onOk: () => act(async () => { await Promise.all(pays.filter((x) => x.g === d.id).map((x) => Q.adminDrop('pays/' + x.id))); await Q.adminDrop('billing/' + d.id); }, 'Removed') });
        }
      });
      $('#fDate', box).addEventListener('submit', (e) => {
        e.preventDefault();
        const v = /^(\d{4})-(\d{2})-(\d{2})$/.exec(e.target.elements.day.value || '');
        if (!v) { U.toast('Choose a date first', 'warn'); return; }
        close();
        setPaid(d, new Date(+v[1], +v[2] - 1, +v[3], 23, 59, 59).getTime(), 'Plan now runs until ' + dateY(new Date(+v[1], +v[2] - 1, +v[3]).getTime()));
      });
    }, { focus: false });
  }
  const setPaid = (d, to, done) => act(() => Q.adminSet(d.id, { paid: to }), done);

  /* Bills. Confirming a payment saves Gymzaro's bill for it on the gym's plan record (fields b1, b2… in
     billing/{code}), where the gym's app finds it. Their numbers count up across all gyms: GZ-0001, GZ-0002… */
  const NO_KEY = 'gymzaro-admin-billno';
  const billKeys = (d) => Object.keys(d).filter((k) => /^b\d+$/.test(k));
  const billsOf = (d) => billKeys(d).map((k) => { try { return P.cleanBill(JSON.parse(d[k])); } catch (e) { return null; } }).filter(Boolean).sort((a, b) => b.t - a.t);
  function billFor(d, x, from, to) {
    let top = +(localStorage.getItem(NO_KEY) || 0) || 0;
    gyms.forEach((g) => billsOf(g).forEach((b) => { top = Math.max(top, +b.no.slice(3) || 0); }));
    const n = top + 1, key = 'b' + (billKeys(d).reduce((mx, k) => Math.max(mx, +k.slice(1) || 0), 0) + 1);
    const bill = { no: 'GZ-' + String(n).padStart(4, '0'), t: Date.now(), pt: x.t, amt: x.amt, mo: x.mo, ref: x.ref || '', from, to, n: d.n || '', a: d.a || '', p: d.p || '' };
    return { n, no: bill.no, field: { [key]: JSON.stringify(bill) } };
  }

  // Runs one change, then loads everything again.
  async function act(fn, done) {
    if (busy) return;
    busy = true;
    try { await fn(); U.toast(done); } catch (e) { U.toast(e.code === 'signedOut' ? 'Signed out. Sign in again.' : errText(e).replace(/<[^>]+>/g, ''), 'warn'); } finally { busy = false; }
    load();
  }

  async function load() {
    if (!Q.ready()) { draw(); return; }
    if (!Q.session()) { view = 'out'; draw(); return; }
    if (view !== 'main') { view = 'loading'; draw(); }
    try {
      const [g, p] = await Promise.all([Q.adminList('billing'), Q.adminList('pays')]);
      gyms = g;
      pays = p.sort((x, y) => x.t - y.t);
      view = 'main';
    } catch (e) {
      if (e.code === 'signedOut') view = 'out';
      else if (e.code === 'PERMISSION_DENIED') view = 'notAdmin';
      else { view = 'err'; why = errText(e); }
    }
    const y = window.scrollY;
    draw();
    window.scrollTo(0, y);
  }

  /* ---------- events ---------- */
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const s = Q.session();
    switch (b.dataset.act) {
      case 'signOut': Q.signOut(); view = 'out'; gyms = []; pays = []; draw(); break;
      case 'mode': mode = mode === 'new' ? 'in' : 'new'; draw(); break;
      case 'forgot': {
        const email = ($('#fIn [name=email]', root) || {}).value || '';
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { $('#inErr', root).textContent = 'Type your email first, then press Forgot password.'; break; }
        Q.resetPassword(email.trim()).then(() => U.toast('Email sent. Open it to set a new password.'), (x) => { $('#inErr', root).textContent = errText(x); });
        break;
      }
      case 'load': load(); break;
      case 'copyLine': if (s) U.copy(line(s.uid), 'Line'); break;
      case 'copyId': if (s) U.copy(s.uid, 'Admin ID'); break;
      case 'filter': filter = b.dataset.f; draw(); break;
      case 'gym': gymModal(b.closest('[data-code]').dataset.code); break;
      case 'payOk': case 'payNo': {
        const x = pays.find((p) => p.id === b.closest('[data-pay]').dataset.pay);
        if (!x) break;
        const d = gyms.find((g) => g.id === x.g);
        if (!d) {
          U.confirm({ title: 'Remove this note?', text: 'There’s no plan record for this gym any more, so there’s nothing to update.', ok: 'Remove note', onOk: () => act(() => Q.adminDrop('pays/' + x.id), 'Note removed') });
          break;
        }
        if (b.dataset.act === 'payOk') {
          // Paid early: the months count from when the plan ends. Paid after it ended: from when they paid.
          const a = about(d, Date.now()), from = Math.max(a.end, x.t), to = S.addMonths(from, x.mo);
          U.confirm({ title: 'Confirm ' + money(x.amt) + ' from ' + (d.n || 'this gym') + '?', text: 'First check that it reached your account' + (x.ref ? ' (UPI ref <b>' + esc(x.ref) + '</b>)' : '') + '. Their plan will then run until <b>' + dateY(to) + '</b>, and their app gets a bill (PDF) for it.', ok: 'Confirm',
            onOk: () => {
              const bl = billFor(d, x, from, to);
              act(async () => {
                await Q.adminSet(d.id, Object.assign({ paid: to }, bl.field), x.id);
                try { localStorage.setItem(NO_KEY, String(bl.n)); } catch (e) { /* the gyms' bills still give the number */ }
              }, 'Confirmed. ' + (d.n || 'The gym') + ' is paid until ' + dateY(to) + '. Bill ' + bl.no + ' is ready for them.');
            } });
        } else {
          U.confirm({ title: 'Payment not received?', text: 'The note is removed and ' + esc(d.n || 'the gym') + ' is told we couldn’t find the payment. If their plan has ended, Gymzaro closes for them until they pay.', ok: 'Not received', danger: true,
            onOk: () => act(() => Q.adminSet(d.id, { no: Math.max(Date.now(), x.t + 1) }, x.id), 'Done. The gym will be told.') });
        }
        break;
      }
    }
  });
  root.addEventListener('input', (e) => {
    if (e.target.id !== 'admQ') return;
    q = e.target.value;
    const box = $('#admGyms', root);
    if (box) {
      const t = Date.now(), tmp = document.createElement('div');
      tmp.innerHTML = gymList(gyms.map((d) => ({ d, a: about(d, t) })));
      $('#admRows', root).replaceWith($('#admRows', tmp));
      $('.adm-chips', root).replaceWith($('.adm-chips', tmp));
    }
  });
  root.addEventListener('submit', async (e) => {
    if (e.target.id !== 'fIn') return;
    e.preventDefault();
    const f = e.target, err = $('#inErr', root), go = $('button[type=submit]', f);
    const email = f.elements.email.value.trim(), pass = f.elements.pass.value;
    err.textContent = '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { err.textContent = 'That email address doesn’t look right.'; return; }
    if (pass.length < 6) { err.textContent = 'The password needs at least 6 letters or numbers.'; return; }
    go.disabled = true;
    try {
      await Q.signIn(email, pass, mode === 'new');
      view = 'loading';
      load();
    } catch (x) {
      err.textContent = errText(x);
      go.disabled = false;
    }
  });

  load();
})();
