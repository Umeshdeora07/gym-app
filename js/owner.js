/* Comeback — gym owner dashboard (the #owner view). */
(function () {
  'use strict';
  const CB = window.CB, S = CB.store, U = CB.ui, fx = S.fx;
  const { icon, esc, money, $ } = U;

  const TABS = [
    ['overview', 'Overview', 'grid'],
    ['red', 'Red list', 'alert'],
    ['renew', 'Renewals', 'calendar'],
    ['leads', 'Enquiries', 'userPlus'],
    ['desk', 'Check-in desk', 'scan'],
    ['members', 'Members', 'users'],
    ['addons', 'Add-ons', 'bag'],
  ];
  const STATUS = { active: 'Active', risk: 'At risk', expiring: 'Ending soon', paused: 'Paused', expired: 'Expired' };

  let tab = U.pref('otab', 'overview');
  if (!TABS.some((t) => t[0] === tab)) tab = 'overview';
  let redMin = 10, hideDone = false, renewMode = 'due', memQ = '', memF = 'all', deskQ = '', leadF = 'due';
  let chartRO = null, sec = null;

  const plural = U.plural;
  const empty = (t) => '<div class="empty">' + icon('check') + '<p>' + t + '</p></div>';
  const av = (m) => '<i class="av">' + esc(U.initials(m.name)) + '</i>';
  const tag = (m) => { const s = fx.status(m); return '<span class="tag ' + s + '">' + (s === 'paused' ? icon('pause') + 'Paused, back ' + U.date(m.frozen.until) : STATUS[s]) + '</span>'; };
  const hm = (t) => { const d = new Date(t); return d.getMinutes() ? U.time(t) : U.fmtHour(d.getHours()); }; // 7 pm, or 7:30 pm
  const rel = (t) => { if (t == null) return 'Never'; const d = S.diffDays(t, Date.now()); return d === 0 ? 'Today' : d === 1 ? 'Yesterday' : d + ' days ago'; };

  /* ---------- messages ---------- */
  function nudgeText(m) {
    return 'Hi ' + U.first(m.name) + ', it’s ' + S.GYM.name + '. We haven’t seen you in ' + fx.absent(m) + ' days and wanted to check everything’s okay. Your plan is active till ' + U.date(m.expiry) + '. Can we see you this evening? If it helps, a trainer can plan an easy restart session for you.';
  }
  function remindText(m) {
    const l = fx.left(m), p12 = S.plan('m12'), p3 = S.plan('m3');
    const when = l < 0 ? 'ended on ' + U.date(m.expiry) : l === 0 ? 'ends today' : 'ends on ' + U.date(m.expiry);
    return 'Hi ' + U.first(m.name) + ', your ' + S.plan(m.plan).name.toLowerCase() + ' plan at ' + S.GYM.name + ' ' + when + '. Renew for 3 months at ' + money(p3.price) + ', or a full year at ' + money(p12.price) + ' (you save ' + money(p12.mrp - p12.price) + '). Reply here or renew in the app. See you at the gym!';
  }

  function leadText(l) {
    const f = U.first(l.name), g = S.GYM.name;
    if (l.stage === 'trial' && l.trialAt > Date.now()) return 'Hi ' + f + ', it’s ' + g + '. Your free trial is booked for ' + U.date(l.trialAt, { weekday: 'long', day: 'numeric', month: 'short' }) + ' at ' + hm(l.trialAt) + '. Bring water and a towel and ask for us at the front desk. See you then!';
    if (l.stage === 'trial') return 'Hi ' + f + ', thanks for training with us at ' + g + '! Join this week and get 7 extra days free on any plan. Shall I hold that for you?';
    if (l.stage === 'lost') return 'Hi ' + f + ', it’s ' + g + '. New members this month get 7 extra days free on any plan, and your free trial is still open. Still thinking about getting started?';
    return 'Hi ' + f + ', thanks for asking about ' + g + '! Come in for a free trial session this week. We have slots at 7 am, 6 pm and 7 pm. Which suits you?';
  }
  function bdayText(m) {
    return 'Happy birthday, ' + U.first(m.name) + '! 🎉 Everyone at ' + S.GYM.name + ' wishes you a brilliant year ahead. Your birthday treat: bring a friend for a free workout this week.';
  }
  function hiText(m) {
    return 'Hi ' + U.first(m.name) + ', it’s ' + S.GYM.name + '. Just checking in: how’s training going? Reply here if there’s anything we can help with.';
  }

  /* ---------- rows ---------- */
  // compact = the short version used inside the overview cards.
  function redRow(m, i, compact) {
    const d = fx.absent(m);
    const call = '<a class="icon-btn" data-act="call" data-id="' + m.id + '" href="tel:' + esc(m.phone.replace(/[^\d+]/g, '')) + '" aria-label="Call ' + esc(m.name) + ' on ' + esc(m.phone) + '" title="Call ' + esc(m.phone) + '">' + icon('phone') + '</a>';
    const wa = '<button type="button" class="icon-btn wa-ic" data-act="wa" data-id="' + m.id + '" aria-label="WhatsApp ' + esc(m.name) + '" title="WhatsApp">' + icon('chat') + '</button>';
    return '<div class="row' + (m.contacted ? ' done' : '') + '" style="--i:' + i + '">' + av(m) +
      '<div class="who"><b>' + esc(m.name) + '</b><small>Last visit ' + U.date(fx.last(m) || m.joined) + (compact ? '' : ' · ' + esc(S.plan(m.plan).name) + ' · <span class="nowrap">' + esc(m.phone) + '</span>') + '</small></div>' +
      '<span class="days ' + (d >= 14 ? 'hot' : 'warm') + '">' + d + ' days</span>' +
      '<div class="acts">' + call + wa + (compact ? '' :
      '<button type="button" class="btn sm ghost" data-act="pause" data-id="' + m.id + '" aria-label="Pause ' + esc(m.name) + '’s plan">' + icon('pause') + 'Pause</button>' +
      '<button type="button" class="btn sm ' + (m.contacted ? 'done-btn' : 'ghost') + '" data-act="contacted" data-id="' + m.id + '" aria-pressed="' + !!m.contacted + '">' + (m.contacted ? icon('check') + 'Contacted' : 'Mark contacted') + '</button>') + '</div></div>';
  }
  function renewRow(m, i, compact) {
    const l = fx.left(m);
    const when = l < 0 ? 'Ended ' + plural(-l, 'day') + ' ago' : l === 0 ? 'Ends today' : compact ? 'In ' + plural(l, 'day') : 'Ends in ' + plural(l, 'day');
    return '<div class="row" style="--i:' + i + '">' + av(m) +
      '<div class="who"><b>' + esc(m.name) + '</b><small>' + esc(S.plan(m.plan).name) + ' · ' + U.date(m.expiry) + (m.reminded ? ' · reminded ' + rel(m.reminded).toLowerCase() : '') + '</small></div>' +
      '<span class="days ' + (l <= 2 ? 'hot' : 'warm') + '">' + when + '</span>' +
      '<div class="acts">' + (compact ? '<button type="button" class="icon-btn wa-ic" data-act="remind" data-id="' + m.id + '" aria-label="Remind ' + esc(m.name) + '" title="Send a reminder">' + icon('chat') + '</button>'
        : '<button type="button" class="btn sm ghost" data-act="remind" data-id="' + m.id + '">' + icon('chat') + 'Remind</button>') +
      '<button type="button" class="btn sm primary" data-act="renew" data-id="' + m.id + '">Renew</button></div></div>';
  }
  function leadWhen(l) {
    const now = Date.now(), today = S.sod(now);
    if (l.stage === 'joined') return ['ok', 'Joined'];
    if (l.stage === 'lost') return ['off', 'Lost'];
    if (l.stage === 'trial') {
      if (l.trialAt > now) return [S.sod(l.trialAt) === today ? 'hot' : 'warm', 'Trial ' + (S.sod(l.trialAt) === today ? 'today' : U.date(l.trialAt, { weekday: 'short' })) + ' ' + hm(l.trialAt)];
      return [l.followUp <= today ? 'hot' : 'warm', 'Trial done'];
    }
    const d = S.diffDays(l.followUp, today);
    return d > 0 ? ['hot', 'Overdue ' + plural(d, 'day')] : d === 0 ? ['hot', 'Reply today'] : ['warm', 'Next: ' + U.date(l.followUp, { weekday: 'short' })];
  }
  function leadRow(l, i, compact) {
    const [cls, when] = leadWhen(l), by = l.by ? S.member(l.by) : null;
    const call = '<a class="icon-btn" data-act="call" data-lid="' + l.id + '" href="tel:' + esc(l.phone.replace(/[^\d+]/g, '')) + '" aria-label="Call ' + esc(l.name) + ' on ' + esc(l.phone) + '" title="Call ' + esc(l.phone) + '">' + icon('phone') + '</a>';
    const wa = '<button type="button" class="icon-btn wa-ic" data-act="leadWa" data-lid="' + l.id + '" aria-label="WhatsApp ' + esc(l.name) + '" title="WhatsApp">' + icon('chat') + '</button>';
    const open = l.stage === 'new' || l.stage === 'trial';
    const lost = open ? '<button type="button" class="icon-btn" data-act="lost" data-lid="' + l.id + '" aria-label="Mark ' + esc(l.name) + ' as not interested" title="Not interested">' + icon('x') + '</button>' : '';
    const next = l.stage === 'new' ? '<button type="button" class="btn sm primary" data-act="trial" data-lid="' + l.id + '">Book trial</button>'
      : l.stage === 'trial' ? '<button type="button" class="btn sm primary" data-act="convert" data-lid="' + l.id + '">Joined</button>'
      : l.stage === 'lost' ? '<button type="button" class="btn sm ghost" data-act="reopen" data-lid="' + l.id + '">Reopen</button>'
      : '<span class="tag active">' + icon('check') + esc(l.member || 'Member') + '</span>';
    return '<div class="row' + (l.stage === 'lost' ? ' done' : '') + '" style="--i:' + i + '">' + av(l) +
      '<div class="who"><b>' + esc(l.name) + '</b><small>' + esc(l.source) + (by ? ' from ' + esc(U.first(by.name)) : '') + ' · ' + esc(l.goal) + (compact ? '' : ' · ' + rel(l.created).toLowerCase() + ' · <span class="nowrap">' + esc(l.phone) + '</span>') + '</small></div>' +
      '<span class="days ' + cls + '">' + when + '</span>' +
      '<div class="acts">' + (compact ? wa : call + wa + lost + next) + '</div></div>';
  }
  function bdayRow(x, i) {
    const m = x.m, d = S.diffDays(Date.now(), x.t), wished = m.wished && S.diffDays(m.wished, Date.now()) <= 7;
    return '<div class="row' + (wished ? ' done' : '') + '" style="--i:' + i + '">' + av(m) +
      '<div class="who"><b>' + esc(m.name) + '</b><small>Turns ' + fx.turning(m) + ' · ' + U.date(x.t, { weekday: 'short', day: 'numeric', month: 'short' }) + '</small></div>' +
      '<span class="days ' + (d === 0 ? 'ok' : 'warm') + '">' + (d === 0 ? 'Today' : d === 1 ? 'Tomorrow' : 'In ' + d + ' days') + '</span>' +
      '<div class="acts"><button type="button" class="icon-btn wa-ic" data-act="bday" data-id="' + m.id + '" aria-label="Send ' + esc(U.first(m.name)) + ' a birthday wish" title="' + (wished ? 'Wish sent' : 'Send a wish') + '">' + icon(wished ? 'check' : 'gift') + '</button></div></div>';
  }
  const redRowC = (m, i) => redRow(m, i, true);
  const renewRowC = (m, i) => renewRow(m, i, true);
  function deskRow(m, i) {
    const s = fx.status(m), streak = fx.streak(m);
    const act = s === 'expired' ? '<button type="button" class="btn sm red" data-act="renew" data-id="' + m.id + '">Renew first</button>'
      : fx.inToday(m) ? '<span class="tag active">' + icon('check') + 'In at ' + U.time(fx.last(m)) + '</span>'
      : '<button type="button" class="btn sm primary" data-act="checkin" data-id="' + m.id + '">Check in</button>';
    return '<div class="row" style="--i:' + i + '" data-row="' + m.id + '">' + av(m) +
      '<div class="who"><b>' + esc(m.name) + '</b><small>' + m.id + ' · ' + esc(S.plan(m.plan).name) + ' · ' + STATUS[s] + '</small></div>' +
      '<span class="days streak-mini">' + (streak ? icon('flame') + streak : '') + '</span><div class="acts">' + act + '</div></div>';
  }

  /* ---------- tabs ---------- */
  function kpi(ic, label, n, sub, cls, isMoney) {
    return '<div class="card kpi' + (cls ? ' ' + cls : '') + '"><small>' + icon(ic) + label + '</small><b data-count="' + n + '"' + (isMoney ? ' data-fmt="money"' : '') + '>' + (isMoney ? money(n) : n) + '</b><em>' + sub + '</em></div>';
  }

  function revBars(months) {
    const max = Math.max(1, ...months.map((m) => m.plan + m.addon));
    return '<div class="rev">' + months.map((m, i) => {
      const tot = m.plan + m.addon;
      return '<div class="rev-c' + (i === 5 ? ' now' : '') + '" style="--i:' + i + '"><span class="rev-v">' + U.moneyShort(tot) + '</span><div class="rev-track"><div class="rev-bar" style="--h:' + (tot / max * 100).toFixed(1) + '%"><i class="ad" style="flex:' + m.addon + '"></i><i class="pl" style="flex:' + m.plan + '"></i></div></div><span class="rev-l">' + m.label + (i === 5 ? ' so far' : '') + '</span></div>';
    }).join('') + '</div>';
  }

  function addonMeters(st) {
    const n = Math.max(1, st.active.length);
    return '<div class="meters">' + st.addons.slice().sort((a, b) => b.revenue - a.revenue).map((x, i) => {
      const pct = Math.round(x.users / n * 100);
      return '<div class="mrow" style="--i:' + i + '"><div class="mrow-h"><span>' + x.a.name + '</span><b>' + money(x.revenue) + '</b></div><div class="meter"><i style="--w:' + Math.max(2, pct) + '%"></i></div><small>' + plural(x.users, 'member') + ' using it now</small></div>';
    }).join('') + '</div>';
  }

  function overview(st) {
    const callNow = st.red.filter((m) => fx.absent(m) >= 10 && !m.contacted);
    const atStake = callNow.concat(st.due.filter((m) => callNow.indexOf(m) < 0)).reduce((s, m) => s + fx.monthly(m), 0);
    const title = callNow.length ? plural(callNow.length, 'member') + ' need' + (callNow.length === 1 ? 's' : '') + ' a call today' : 'Nobody is slipping right now';
    const dueSum = st.due.reduce((s, m) => s + S.plan(m.plan).price, 0);
    return '<div class="ph"><div><h1>' + title + '</h1><p>' + callNow.length + ' haven’t trained in 10+ days and ' + plural(st.due.length, 'plan') + ' end this week, about ' + money(atStake) + ' a month riding on them. ' + U.date(Date.now(), { weekday: 'long', day: 'numeric', month: 'long' }) + '.</p></div>' +
      '<div class="ph-act"><button type="button" class="btn primary" data-tab="red">' + icon('phone') + 'Start calling</button></div></div>' +
      '<div class="kpis">' +
        kpi('users', 'Active members', st.active.length, st.newThisMonth + ' joined this month' + (st.paused.length ? ' · ' + st.paused.length + ' paused' : '')) +
        kpi('scan', 'Checked in today', st.todayLog.length, st.live + ' inside now') +
        kpi('calendar', 'Plans ending this week', st.due.length, money(dueSum) + ' to collect', 'warn') +
        kpi('rupee', 'Collected this month', st.thisMonth, money(st.lastMonth) + ' all of last month', '', true) +
      '</div>' +
      '<div class="cols"><div class="card"><div class="card-h"><h3>Daily check-ins, last 30 days</h3><small>' + st.avgDaily + ' a day on average</small></div><div class="fig" id="chkChart"></div></div>' +
        '<div class="card"><div class="card-h"><h3>How busy is it?</h3><small>Typical check-ins by hour</small></div><div class="crowd"><b data-count="' + st.live + '">' + st.live + '</b><span>inside now<br><em>' + U.crowdWord(st.live, st.hourAvg) + '</em></span></div>' + U.hourBars(st.hourAvg) + '</div></div>' +
      '<div class="cols even"><div class="card"><div class="card-h"><h3>Call today</h3><button type="button" class="link" data-tab="red">See all ' + st.red.filter((m) => fx.absent(m) >= 10).length + '</button></div><div class="rows">' + (callNow.slice(0, 5).map(redRowC).join('') || empty('No one to call. Nice.')) + '</div></div>' +
        '<div class="card"><div class="card-h"><h3>Plans ending this week</h3><button type="button" class="link" data-tab="renew">See all ' + st.due.length + '</button></div><div class="rows">' + (st.due.slice(0, 5).map(renewRowC).join('') || empty('No plans end this week.')) + '</div></div></div>' +
      '<div class="cols even"><div class="card"><div class="card-h"><h3>Enquiries to answer</h3><button type="button" class="link" data-tab="leads">' + (st.leadsDue.length ? 'See all ' + st.leadsDue.length : 'Open') + '</button></div><div class="rows">' + (st.leadsDue.slice(0, 4).map((l, i) => leadRow(l, i, true)).join('') || empty('Every enquiry has a reply.')) + '</div></div>' +
        '<div class="card"><div class="card-h"><h3>Birthdays this week</h3><small>One tap sends a wish</small></div><div class="rows">' + (st.bdays.slice(0, 4).map(bdayRow).join('') || empty('No birthdays in the next 7 days.')) + '</div></div></div>' +
      '<div class="cols even"><div class="card"><div class="card-h"><h3>Revenue, last 6 months</h3><small class="keys"><i class="key pl"></i>Plans <i class="key ad"></i>Add-ons</small></div>' + revBars(st.months) + '</div>' +
        '<div class="card"><div class="card-h"><h3>Add-on revenue, 6 months</h3><button type="button" class="link" data-tab="addons">Details</button></div>' + addonMeters(st) + '</div></div>' +
      '<p class="fine">Sample gym data, regenerated each day on this device. <button type="button" class="link" data-act="reset">Reset it now</button></p>';
  }

  function red(st) {
    const inRange = st.red.filter((m) => fx.absent(m) >= redMin);
    const done = inRange.filter((m) => m.contacted).length;
    const list = hideDone ? inRange.filter((m) => !m.contacted) : inRange;
    return '<div class="ph"><div><h1>Red list</h1><p>Paid-up members who’ve stopped coming, longest gap first. Call or message, then mark them contacted. Checking in takes them off the list.' + (st.paused.length ? ' ' + plural(st.paused.length, 'member') + ' on a pause ' + (st.paused.length === 1 ? 'is' : 'are') + ' left off.' : '') + '</p></div>' +
      '<div class="ph-act"><div class="progress-pill"><span style="--w:' + (inRange.length ? done / inRange.length * 100 : 0) + '%"></span><b>' + done + ' of ' + inRange.length + ' contacted</b></div></div></div>' +
      '<div class="toolbar"><div class="chips" role="group" aria-label="Days absent">' + [7, 10, 14, 21].map((n) => '<button type="button" class="chip' + (redMin === n ? ' on' : '') + '" data-red="' + n + '" aria-pressed="' + (redMin === n) + '">' + n + '+ days <span>' + st.red.filter((m) => fx.absent(m) >= n).length + '</span></button>').join('') + '</div>' +
      '<label class="toggle"><input type="checkbox" id="hideDone"' + (hideDone ? ' checked' : '') + '><span></span>Hide contacted</label></div>' +
      '<div class="rows">' + (list.map((m, i) => redRow(m, i)).join('') || empty('Nobody in this range. Everyone has been contacted or is back.')) + '</div>';
  }

  function renew(st) {
    const list = renewMode === 'due' ? st.due : st.expired;
    const sum = list.reduce((s, m) => s + S.plan(m.plan).price, 0);
    return '<div class="ph"><div><h1>Renewals</h1><p>' + (renewMode === 'due' ? 'Plans ending in the next 7 days. A reminder now beats a call after they’ve gone.' : 'Plans that ran out in the last 45 days. Win them back before they settle somewhere else.') + '</p></div></div>' +
      '<div class="toolbar"><div class="chips" role="group" aria-label="Renewal list"><button type="button" class="chip' + (renewMode === 'due' ? ' on' : '') + '" data-renew="due">Ending this week <span>' + st.due.length + '</span></button><button type="button" class="chip' + (renewMode === 'expired' ? ' on' : '') + '" data-renew="expired">Expired <span>' + st.expired.length + '</span></button></div>' +
      '<span class="sumline">' + money(sum) + ' at their current plan prices</span></div>' +
      '<div class="rows">' + (list.map((m, i) => renewRow(m, i)).join('') || empty(renewMode === 'due' ? 'No plans end this week.' : 'No expired plans in the last 45 days.')) + '</div>';
  }

  function leads(st) {
    const L = S.state.leads;
    const groups = {
      due: st.leadsDue,
      new: L.filter((l) => l.stage === 'new'),
      trial: L.filter((l) => l.stage === 'trial').sort((a, b) => a.trialAt - b.trialAt),
      joined: L.filter((l) => l.stage === 'joined'),
      lost: L.filter((l) => l.stage === 'lost'),
    };
    const LBL = { due: 'To answer', new: 'New', trial: 'Trial booked', joined: 'Joined', lost: 'Not interested' };
    const f = st.funnel, pct = (a, b) => (a ? Math.round(b / a * 100) : 0) + '%';
    const fn = (n, label) => '<div class="fn"><b data-count="' + n + '">' + n + '</b><span>' + label + '</span><div class="fn-bar"><i style="--w:' + (f.all ? Math.max(3, n / f.all * 100) : 3).toFixed(1) + '%"></i></div></div>';
    const arrow = (a, b) => '<span class="fn-arrow" aria-hidden="true">' + icon('chev') + pct(a, b) + '</span>';
    return '<div class="ph"><div><h1>Enquiries</h1><p>Walk-ins, calls and Instagram messages in one list. Reply the same day and get them in for a free trial: that’s where people decide.</p></div>' +
      '<div class="ph-act"><button type="button" class="btn primary" data-act="addLead">' + icon('plus') + 'Add enquiry</button></div></div>' +
      '<div class="card funnel"><div class="card-h"><h3>Last 30 days</h3><small>' + pct(f.all, f.joined) + ' of enquiries became members</small></div><div class="fn-row">' +
        fn(f.all, 'enquiries') + arrow(f.all, f.trial) + fn(f.trial, 'came for a trial') + arrow(f.trial, f.joined) + fn(f.joined, 'joined') + '</div></div>' +
      '<div class="toolbar"><div class="chips" role="group" aria-label="Enquiry stage">' + Object.keys(groups).map((k) => '<button type="button" class="chip' + (leadF === k ? ' on' : '') + '" data-leadf="' + k + '" aria-pressed="' + (leadF === k) + '">' + LBL[k] + ' <span>' + groups[k].length + '</span></button>').join('') + '</div></div>' +
      '<div class="rows">' + (groups[leadF].map((l, i) => leadRow(l, i)).join('') || empty(leadF === 'due' ? 'All caught up. Every enquiry has a reply.' : 'Nothing here right now.')) + '</div>';
  }

  function deskList() {
    const q = deskQ.trim().toLowerCase(), qd = q.replace(/\D/g, '');
    let list;
    if (q) {
      list = S.state.members.filter((m) => m.name.toLowerCase().includes(q) || m.id.toLowerCase().includes(q) || (qd.length > 2 && m.phone.replace(/\D/g, '').includes(qd)));
    } else {
      const since = S.addDays(S.sod(Date.now()), -14);
      list = S.state.members.filter((m) => fx.left(m) >= 0).map((m) => ({ m, n: m.visits.filter((t) => t >= since).length })).sort((a, b) => b.n - a.n).map((x) => x.m);
    }
    return list.slice(0, 8).map(deskRow).join('') || empty('No member matches “' + esc(deskQ) + '”. Try a phone number or ID.');
  }
  function feed(st) {
    return st.todayLog.slice(0, 14).map((x) => '<li><time>' + U.time(x.t) + '</time><span>' + esc(x.m.name) + '</span></li>').join('') || '<li class="muted empty-li">No check-ins yet today. They’ll appear here as members arrive.</li>';
  }
  function desk(st) {
    return '<div class="ph"><div><h1>Check-in desk</h1><p>Type a name, member ID or phone number and tap check in. Keep this screen open on the reception tablet.</p></div></div>' +
      '<div class="cols"><div><div class="search">' + icon('search') + '<input id="deskQ" type="search" placeholder="Search name, ID or phone" autocomplete="off" aria-label="Search members" value="' + esc(deskQ) + '"></div>' +
        '<p class="fine" id="deskHint">' + (deskQ ? 'Matching members' : 'Regulars from the last two weeks') + '</p><div class="rows" id="deskList">' + deskList() + '</div></div>' +
      '<div><div class="card gate"><div class="card-h"><h3>Gate QR</h3><small>Print it for the entrance</small></div><div class="gate-qr">' + U.qrSvg('COMEBACK:CHECKIN:' + S.GYM.code, 'Gate QR for ' + S.GYM.name) + '</div><p class="fine">Members can also show their own pass from the member app.</p></div>' +
        '<div class="card"><div class="card-h"><h3>Today</h3><small id="feedSum">' + plural(st.todayLog.length, 'check-in') + ' · ' + st.live + ' inside now</small></div><ul class="feed" id="feed">' + feed(st) + '</ul></div></div></div>';
  }

  function memRows() {
    const q = memQ.trim().toLowerCase(), qd = q.replace(/\D/g, '');
    const list = S.state.members
      .filter((m) => (memF === 'all' || fx.status(m) === memF) && (!q || m.name.toLowerCase().includes(q) || m.id.toLowerCase().includes(q) || (qd.length > 2 && m.phone.replace(/\D/g, '').includes(qd))))
      .sort((a, b) => a.name.localeCompare(b.name));
    if (!list.length) return '<tr><td colspan="6">' + empty('No members match.') + '</td></tr>';
    return list.map((m) => '<tr><td data-l="Member"><button type="button" class="cell-m" data-act="profile" data-id="' + m.id + '" aria-label="Open ' + esc(m.name) + '’s profile">' + av(m) + '<div><b>' + esc(m.name) + '</b><small>' + m.id + ' · <span class="nowrap">' + esc(m.phone) + '</span></small></div></button></td>' +
      '<td data-l="Plan">' + esc(S.plan(m.plan).name) + '</td><td data-l="Ends" class="nowrap">' + U.date(m.expiry) + '</td><td data-l="Last visit" class="nowrap">' + rel(fx.last(m)) + '</td>' +
      '<td data-l="Streak" class="num">' + fx.streak(m) + '</td><td data-l="Status">' + tag(m) + '</td></tr>').join('');
  }
  function members(st) {
    const all = S.state.members;
    const counts = { all: all.length, active: 0, risk: 0, expiring: 0, paused: 0, expired: 0 };
    all.forEach((m) => { counts[fx.status(m)]++; });
    return '<div class="ph"><div><h1>Members</h1><p>' + all.length + ' on record, ' + st.active.length + ' with an active plan. Tap a name for the full profile.</p></div><div class="ph-act"><button type="button" class="btn primary" data-act="add">' + icon('plus') + 'Add member</button></div></div>' +
      '<div class="toolbar"><div class="search sm">' + icon('search') + '<input id="memQ" type="search" placeholder="Search members" aria-label="Search members" value="' + esc(memQ) + '"></div>' +
      '<div class="chips" role="group" aria-label="Status">' + ['all', 'active', 'risk', 'expiring', 'paused', 'expired'].map((f) => '<button type="button" class="chip' + (memF === f ? ' on' : '') + '" data-memf="' + f + '">' + (f === 'all' ? 'All' : STATUS[f]) + ' <span>' + counts[f] + '</span></button>').join('') + '</div></div>' +
      '<div class="card flush"><table class="tbl stack"><thead><tr><th>Member</th><th>Plan</th><th>Ends</th><th>Last visit</th><th class="num">Streak</th><th>Status</th></tr></thead><tbody id="memBody">' + memRows() + '</tbody></table></div>';
  }

  function addons(st) {
    const n = Math.max(1, st.active.length);
    const total = st.addons.reduce((s, x) => s + x.revenue, 0);
    return '<div class="ph"><div><h1>Add-ons</h1><p>' + money(total) + ' over the last six months from members you already had, ' + money(st.months[5].addon) + ' of it this month.</p></div></div>' +
      '<div class="grid3">' + st.addons.map((x, i) => {
        const pct = Math.round(x.users / n * 100);
        return '<article class="card glow addon" style="--i:' + i + '"><div class="art ' + x.a.cat + '">' + icon(x.a.icon) + '</div><h3>' + x.a.name + '</h3><p class="muted">' + x.a.blurb + '</p>' +
          '<dl class="addon-n"><div><dt>Price</dt><dd>' + money(x.a.price) + '<small>' + x.a.unit + '</small></dd></div><div><dt>Sold, 6 months</dt><dd>' + x.sold + '</dd></div><div><dt>Revenue</dt><dd>' + U.moneyShort(x.revenue) + '</dd></div></dl>' +
          '<div class="meter"><i style="--w:' + Math.max(2, pct) + '%"></i></div><small class="muted">' + pct + '% of active members use it now</small></article>';
      }).join('') + '</div>';
  }

  const VIEWS = { overview, red, renew, leads, desk, members, addons };

  /* ---------- painting ---------- */
  function side() {
    const st = S.stats();
    const badge = { red: st.red.filter((m) => fx.absent(m) >= 10 && !m.contacted).length, renew: st.due.length, leads: st.leadsDue.length };
    $('#oSide').innerHTML = '<div class="gym-id"><b>' + esc(S.GYM.name) + '</b><small>' + esc(S.GYM.area) + '</small></div>' +
      TABS.map(([id, label, ic]) => '<button type="button" class="tab' + (tab === id ? ' on' : '') + '" data-tab="' + id + '"' + (tab === id ? ' aria-current="page"' : '') + '>' + icon(ic) + '<span>' + label + '</span>' + (badge[id] ? '<i class="badge">' + badge[id] + '</i>' : '') + '</button>').join('') +
      '<button type="button" class="tab reset" data-act="reset">' + icon('refresh') + '<span>Reset demo data</span></button>';
  }

  function body(quiet) {
    const main = $('#oMain'), st = S.stats();
    if (chartRO) { chartRO.disconnect(); chartRO = null; }
    main.classList.toggle('quiet', !!quiet);
    main.innerHTML = '<div class="panel' + (quiet ? '' : ' swap') + '">' + VIEWS[tab](st) + '</div>';
    U.reveal(main);
    const c = $('#chkChart', main);
    if (c) chartRO = U.lineChart(c, st.daily, 'check-ins');
  }

  function refresh() { side(); body(true); }

  function go(t) {
    tab = t;
    U.setPref('otab', t);
    side();
    body(false);
    const top = sec.getBoundingClientRect().top + window.scrollY - 68;
    if (window.scrollY > top) window.scrollTo({ top, behavior: 'instant' });
  }

  /* ---------- actions ---------- */
  function renewModal(m) {
    U.modal('Renew ' + U.first(m.name),
      '<p class="muted">' + esc(m.name) + ' · ' + (fx.left(m) < 0 ? 'ended ' : 'ends ') + U.date(m.expiry) + '</p>' +
      '<div class="opts">' + S.PLANS.map((p) => '<label class="opt"><input type="radio" name="rp" value="' + p.id + '"' + (p.id === m.plan ? ' checked' : '') + '><div><b>' + p.name + '</b><small>' + plural(p.months, 'month') + (p.mrp > p.price ? ' · saves ' + money(p.mrp - p.price) : '') + '</small></div><span class="opt-p">' + money(p.price) + '</span></label>').join('') + '</div>' +
      '<div class="modal-actions"><button class="btn ghost" type="button" data-close>Cancel</button><button class="btn primary" type="button" id="rpGo">Record payment</button></div>' +
      '<p class="fine">Use this when the member pays at the desk by cash or UPI.</p>',
      (card, close) => {
        const go = $('#rpGo', card);
        const sel = () => $('input[name=rp]:checked', card).value;
        const upd = () => { go.textContent = 'Record ' + money(S.plan(sel()).price); };
        card.addEventListener('change', upd);
        upd();
        go.addEventListener('click', () => {
          S.renew(m.id, sel());
          close();
          refresh();
          U.toast(U.first(m.name) + ' renewed till ' + U.date(m.expiry, { day: 'numeric', month: 'short', year: 'numeric' }));
          U.confetti();
        });
      });
  }

  // pre = { name, phone } when an enquiry joins; onAdded(m) runs instead of opening the members tab.
  function addModal(pre, onAdded) {
    pre = pre || {};
    U.modal(pre.name ? 'Welcome ' + U.first(pre.name) + ' in' : 'Add member',
      '<form id="addF" class="form" novalidate><label class="lbl" for="aName">Full name</label><input id="aName" maxlength="60" autocomplete="off" value="' + esc(pre.name || '') + '">' +
      '<label class="lbl" for="aPhone">Phone</label><input id="aPhone" inputmode="tel" maxlength="16" autocomplete="off" placeholder="+91 98xxx xxxxx" value="' + esc(pre.phone || '') + '">' +
      '<label class="lbl" for="aPlan">Plan</label><select id="aPlan">' + S.PLANS.map((p) => '<option value="' + p.id + '">' + p.name + ' · ' + money(p.price) + '</option>').join('') + '</select>' +
      '<p class="err" id="aErr" role="alert" hidden></p>' +
      '<div class="modal-actions"><button class="btn ghost" type="button" data-close>Cancel</button><button class="btn primary" type="submit" id="aGo">Add member</button></div></form>',
      (card, close) => {
        const err = (t) => { const e = $('#aErr', card); e.textContent = t; e.hidden = false; };
        $('#addF', card).addEventListener('submit', (e) => {
          e.preventDefault();
          const name = $('#aName', card).value.trim().replace(/\s+/g, ' ');
          const phone = $('#aPhone', card).value.trim();
          if (name.length < 2) return err('Enter the member’s full name.');
          if (phone.replace(/\D/g, '').length < 10) return err('Enter a phone number with at least 10 digits.');
          const m = S.addMember(name, phone, $('#aPlan', card).value);
          close();
          if (onAdded) return onAdded(m);
          memQ = ''; memF = 'all';
          go('members');
          U.toast(name + ' added as ' + m.id);
        });
      });
  }

  function addLeadModal() {
    U.modal('Add enquiry',
      '<form id="lqF" class="form" novalidate><label class="lbl" for="lqName">Name</label><input id="lqName" maxlength="60" autocomplete="off">' +
      '<label class="lbl" for="lqPhone">Phone</label><input id="lqPhone" inputmode="tel" maxlength="16" autocomplete="off" placeholder="+91 98xxx xxxxx">' +
      '<div class="two"><div><label class="lbl" for="lqSrc">Came from</label><select id="lqSrc">' + S.SOURCES.map((s) => '<option>' + esc(s) + '</option>').join('') + '</select></div>' +
      '<div><label class="lbl" for="lqGoal">Looking for</label><select id="lqGoal">' + S.GOALS.map((g) => '<option>' + esc(g) + '</option>').join('') + '</select></div></div>' +
      '<p class="err" id="lqErr" role="alert" hidden></p>' +
      '<div class="modal-actions"><button class="btn ghost" type="button" data-close>Cancel</button><button class="btn primary" type="submit" id="lqGo">Add enquiry</button></div></form>',
      (card, close) => {
        const err = (t) => { const e = $('#lqErr', card); e.textContent = t; e.hidden = false; };
        $('#lqF', card).addEventListener('submit', (e) => {
          e.preventDefault();
          const name = $('#lqName', card).value.trim().replace(/\s+/g, ' ');
          const phone = $('#lqPhone', card).value.trim();
          if (name.length < 2) return err('Enter the person’s name.');
          if (phone.replace(/\D/g, '').length < 10) return err('Enter a phone number with at least 10 digits.');
          S.addLead(name, phone, $('#lqSrc', card).value, $('#lqGoal', card).value);
          close();
          leadF = 'due';
          go('leads');
          U.toast('Enquiry added. Reply today and book a trial.');
        });
      });
  }

  function trialModal(l) {
    const now = Date.now(), today = S.sod(now), HOURS = [7, 8, 17, 18, 19, 20];
    const days = [0, 1, 2, 3, 4, 5, 6].map((k) => S.addDays(today, k));
    const pick = (name, items) => '<div class="picks" role="radiogroup" aria-label="' + (name === 'td' ? 'Day' : 'Time') + '">' + items.map(([v, label, on]) => '<label class="pick"><input type="radio" name="' + name + '" value="' + v + '"' + (on ? ' checked' : '') + '><span>' + label + '</span></label>').join('') + '</div>';
    U.modal('Book a free trial',
      '<p class="muted">' + esc(l.name) + ' · ' + esc(l.goal) + '</p>' +
      '<span class="lbl">Day</span>' + pick('td', days.map((d, k) => [d, k === 0 ? 'Today' : k === 1 ? 'Tomorrow' : U.date(d, { weekday: 'short', day: 'numeric' }), k === 1])) +
      '<span class="lbl">Time</span>' + pick('th', HOURS.map((h) => [h, U.fmtHour(h), h === 19])) +
      '<div class="modal-actions"><button class="btn ghost" type="button" data-close>Cancel</button><button class="btn primary" type="button" id="tGo">Book trial</button></div>' +
      '<p class="fine">WhatsApp opens next with a confirmation for ' + esc(U.first(l.name)) + '.</p>',
      (card) => {
        const go = $('#tGo', card);
        const at = () => { const d = $('input[name=td]:checked', card), h = $('input[name=th]:checked:not(:disabled)', card); return d && h ? +d.value + h.value * 36e5 : null; };
        const sync = () => { // no slots in the past
          const d = +$('input[name=td]:checked', card).value;
          U.$$('input[name=th]', card).forEach((i) => { i.disabled = d + i.value * 36e5 <= now; });
          if (!$('input[name=th]:checked:not(:disabled)', card)) { const ok = $('input[name=th]:not(:disabled)', card); if (ok) ok.checked = true; }
          go.disabled = at() == null;
        };
        card.addEventListener('change', sync);
        sync();
        go.addEventListener('click', () => {
          const t = at();
          if (t == null) return;
          S.bookTrial(l.id, t);
          refresh();
          U.toast('Trial booked: ' + U.date(t, { weekday: 'short', day: 'numeric', month: 'short' }) + ', ' + hm(t));
          U.waModal(l, leadText(l), () => { S.leadContacted(l.id); refresh(); });
        });
      });
  }

  function profileModal(m) {
    const since = S.addDays(S.sod(Date.now()), -29), w = m.weights || [];
    const fact = (k, v) => '<div><dt>' + k + '</dt><dd>' + v + '</dd></div>';
    const delta = w.length > 1 ? Math.round((w[w.length - 1].kg - w[0].kg) * 10) / 10 : 0;
    const adds = m.addons.map((id) => (S.addon(id) || {}).name).filter(Boolean).join(', ') || 'None';
    U.modal(m.name,
      '<p class="muted">' + m.id + ' · <span class="nowrap">' + esc(m.phone) + '</span> · ' + tag(m) + '</p>' +
      '<dl class="facts">' +
        fact('Plan', esc(S.plan(m.plan).name)) + fact(fx.left(m) < 0 ? 'Ended' : 'Ends', U.date(m.expiry, { day: 'numeric', month: 'short', year: 'numeric' })) +
        fact('Last visit', rel(fx.last(m))) + fact('Visits, 30 days', m.visits.filter((t) => t >= since).length) +
        fact('Streak', fx.streak(m) + ' days <small>best ' + fx.best(m) + '</small>') + fact('Member since', U.date(m.joined, { month: 'short', year: 'numeric' })) +
        fact('Weight', w.length ? w[w.length - 1].kg + ' kg' + (delta ? ' <small>' + (delta > 0 ? '+' : '−') + Math.abs(delta) + ' kg</small>' : '') : 'Not logged') +
        fact('Pause days left', fx.pauseLeft(m) + ' of ' + S.PAUSE_DAYS) +
        (m.dob ? fact('Birthday', U.date(m.dob, { day: 'numeric', month: 'long' })) : '') + fact('Add-ons', esc(adds)) +
      '</dl>' +
      '<div class="modal-actions">' +
        (fx.paused(m) ? '<button class="btn ghost" type="button" data-p="resume">' + icon('play') + 'End pause</button>' : fx.left(m) >= 0 ? '<button class="btn ghost" type="button" data-p="pause">' + icon('pause') + 'Pause plan</button>' : '') +
        '<button class="btn ghost" type="button" data-p="wa">' + icon('chat') + 'WhatsApp</button><button class="btn primary" type="button" data-p="renew">Renew</button></div>',
      (card, close) => {
        card.addEventListener('click', (e) => {
          const b = e.target.closest('[data-p]');
          if (!b) return;
          const a = b.dataset.p;
          if (a === 'renew') renewModal(m);
          else if (a === 'pause') pauseFor(m);
          else if (a === 'wa') {
            const away = fx.absent(m) >= 7;
            U.waModal(m, fx.left(m) <= 7 ? remindText(m) : away ? nudgeText(m) : hiText(m), () => { if (away) S.setContacted(m.id, true); refresh(); });
          } else if (a === 'resume') {
            const n = S.resume(m.id);
            close();
            refresh();
            U.toast(U.first(m.name) + '’s pause ended' + (n ? '. ' + plural(n, 'unused day') + ' kept for later' : ''));
          }
        });
      });
  }

  function pauseFor(m) {
    U.pauseModal(m, false, (d) => { refresh(); U.toast(U.first(m.name) + '’s plan is paused for ' + d + ' days. It now ends ' + U.date(m.expiry)); });
  }

  function resetModal() {
    U.modal('Reset demo data?', '<p class="muted">This replaces every member, visit and payment with a fresh sample gym. Changes you made will be lost.</p><div class="modal-actions"><button class="btn ghost" type="button" data-close>Keep my changes</button><button class="btn red" type="button" id="rsGo">Reset</button></div>',
      (card, close) => {
        $('#rsGo', card).addEventListener('click', () => { S.reset(); close(); deskQ = ''; memQ = ''; refresh(); U.toast('Fresh sample gym loaded'); });
      });
  }

  function checkIn(m) {
    const res = S.checkIn(m.id);
    if (res.ok) {
      U.toast(m.name + ' checked in' + (res.resumed != null ? ' · pause ended' + (res.resumed ? ', ' + plural(res.resumed, 'day') + ' kept for later' : '') : res.streak > 1 ? ' · ' + res.streak + '-day streak' : ''));
      side();
      const st = S.stats();
      $('#deskList').innerHTML = deskList();
      $('#feed').innerHTML = feed(st);
      $('#feedSum').textContent = plural(st.todayLog.length, 'check-in') + ' · ' + st.live + ' inside now';
      const row = sec.querySelector('[data-row="' + m.id + '"]');
      if (row) row.classList.add('flash');
    } else if (res.why === 'already') U.toast(m.name + ' is already in today', 'warn');
    else if (res.why === 'expired') U.toast(U.first(m.name) + '’s plan ended on ' + U.date(m.expiry) + '. Renew first.', 'warn');
  }

  function onClick(e) {
    const b = e.target.closest('[data-tab],[data-act],[data-red],[data-renew],[data-memf],[data-leadf]');
    if (!b) return;
    if (b.dataset.tab) return go(b.dataset.tab);
    if (b.dataset.red) { redMin = +b.dataset.red; return body(true); }
    if (b.dataset.renew) { renewMode = b.dataset.renew; return body(true); }
    if (b.dataset.memf) { memF = b.dataset.memf; return body(true); }
    if (b.dataset.leadf) { leadF = b.dataset.leadf; return body(true); }
    const id = b.dataset.id, m = id ? S.member(id) : null, l = b.dataset.lid ? S.lead(b.dataset.lid) : null;
    switch (b.dataset.act) {
      case 'call': { const who = m || l; if (who) U.toast('Calling ' + who.name + ' · ' + who.phone); break; }
      case 'wa':
        U.waModal(m, nudgeText(m), () => { S.setContacted(id, true); refresh(); U.toast(U.first(m.name) + ' marked as contacted'); });
        break;
      case 'contacted':
        S.setContacted(id, !m.contacted);
        refresh();
        break;
      case 'remind':
        U.waModal(m, remindText(m), () => { S.setReminded(id); refresh(); U.toast('Reminder logged for ' + U.first(m.name)); });
        break;
      case 'renew': renewModal(m); break;
      case 'checkin': checkIn(m); break;
      case 'add': addModal(); break;
      case 'reset': resetModal(); break;
      case 'pause': pauseFor(m); break;
      case 'profile': profileModal(m); break;
      case 'bday':
        U.waModal(m, bdayText(m), () => { S.setWished(id); refresh(); U.toast('Birthday wish sent to ' + U.first(m.name)); });
        break;
      case 'addLead': addLeadModal(); break;
      case 'leadWa':
        U.waModal(l, leadText(l), () => { S.leadContacted(l.id); refresh(); U.toast('Reply logged for ' + U.first(l.name)); });
        break;
      case 'trial': trialModal(l); break;
      case 'convert':
        addModal({ name: l.name, phone: l.phone }, (nm) => { S.convertLead(l.id, nm.id); refresh(); U.toast(nm.name + ' joined as ' + nm.id); U.confetti(); });
        break;
      case 'lost': S.setLeadStage(l.id, 'lost'); refresh(); U.toast(U.first(l.name) + ' moved to not interested'); break;
      case 'reopen': S.setLeadStage(l.id, 'new'); refresh(); U.toast(U.first(l.name) + ' is back on today’s list'); break;
    }
  }

  function onInput(e) {
    const t = e.target;
    if (t.id === 'deskQ') { deskQ = t.value; $('#deskList').innerHTML = deskList(); $('#deskHint').textContent = deskQ ? 'Matching members' : 'Regulars from the last two weeks'; }
    else if (t.id === 'memQ') { memQ = t.value; $('#memBody').innerHTML = memRows(); }
    else if (t.id === 'hideDone') { hideDone = t.checked; body(true); }
  }

  function onKey(e) {
    if (e.key === 'Enter' && e.target.id === 'deskQ') {
      const rows = document.querySelectorAll('#deskList .row');
      const m = rows.length === 1 ? S.member(rows[0].dataset.row) : null;
      if (m) checkIn(m);
    }
  }

  function render(root) {
    tab = U.pref('otab', tab);
    if (!TABS.some((t) => t[0] === tab)) tab = 'overview';
    root.innerHTML = '<section class="app owner view"><aside class="side" id="oSide" aria-label="Dashboard sections"></aside><div class="main" id="oMain"></div></section>';
    sec = $('.owner', root);
    side();
    body(false);
    sec.addEventListener('click', onClick);
    sec.addEventListener('input', onInput);
    sec.addEventListener('keydown', onKey);
    return () => { if (chartRO) chartRO.disconnect(); chartRO = null; };
  }

  CB.owner = { render };
})();
