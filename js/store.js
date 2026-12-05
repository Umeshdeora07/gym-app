/* Comeback — demo data store.
   Generates a believable sample gym and keeps it in this browser (localStorage).
   The sample is regenerated once a day so dates like "18 days absent" stay fresh.
   To go live, replace this file with calls to your backend (see README). */
(function () {
  'use strict';
  const CB = (window.CB = window.CB || {});
  const KEY = 'comeback-demo-v2';
  const DAY = 864e5;
  const MIN = 6e4;

  CB.config = {
    // true = WhatsApp buttons open the member's own chat (needs real phone numbers).
    // false = WhatsApp opens with the message ready and you pick the chat.
    waDirect: false,
  };

  const GYM = { name: 'Iron Temple Gym', area: 'Andheri West, Mumbai', code: 'IRONTEMPLE' };

  const PLANS = [
    { id: 'm1', name: 'Monthly', months: 1, price: 1200, mrp: 1200 },
    { id: 'm3', name: 'Quarterly', months: 3, price: 3300, mrp: 3600 },
    { id: 'm6', name: 'Half-yearly', months: 6, price: 6000, mrp: 7200 },
    { id: 'm12', name: 'Annual', months: 12, price: 10800, mrp: 14400 },
  ];

  const ADDONS = [
    { id: 'pt', cat: 'training', name: 'Personal training', blurb: '12 one-on-one sessions a month with a certified coach', price: 3999, unit: '/month', icon: 'dumbbell' },
    { id: 'hiit', cat: 'training', name: 'HIIT group pass', blurb: 'Unlimited 45-minute evening HIIT classes', price: 999, unit: '/month', icon: 'zap' },
    { id: 'diet', cat: 'nutrition', name: 'Diet plan', blurb: 'A meal plan from our nutritionist, updated every month', price: 1499, unit: '/month', icon: 'bowl' },
    { id: 'whey', cat: 'nutrition', name: 'Whey protein, 1 kg', blurb: 'Collect at the front desk. Chocolate or unflavoured', price: 2499, unit: '', icon: 'jar' },
    { id: 'physio', cat: 'recovery', name: 'Physio session', blurb: '45 minutes of mobility work and injury care', price: 799, unit: '/session', icon: 'pulse' },
    { id: 'sauna', cat: 'recovery', name: 'Steam & sauna', blurb: 'Unlimited steam and sauna after your workout', price: 599, unit: '/month', icon: 'drop' },
  ];

  const SOURCES = ['Walk-in', 'Instagram', 'Google', 'Referral', 'Website'];
  const GOALS = ['Weight loss', 'Muscle gain', 'General fitness', 'Personal training', 'Yoga & mobility'];
  const PAUSE_DAYS = 30; // how many days a member may pause their plan each year

  const FIRST = ['Rohit', 'Sandeep', 'Prakash', 'Amit', 'Vikram', 'Deepak', 'Neha', 'Priya', 'Karan', 'Arjun', 'Sneha', 'Rahul', 'Pooja', 'Ankit', 'Kavya', 'Manish', 'Ishaan', 'Riya', 'Siddharth', 'Tanvi', 'Harsh', 'Meera', 'Yash', 'Nikhil', 'Aditi', 'Varun', 'Simran', 'Kunal', 'Divya', 'Rakesh', 'Anjali', 'Gaurav', 'Shreya', 'Mohit', 'Ritika', 'Abhishek', 'Nisha', 'Saurabh', 'Payal', 'Vivek', 'Jatin', 'Komal', 'Tarun', 'Sakshi', 'Aman', 'Lavanya', 'Farhan', 'Zoya', 'Imran', 'Sana'];
  const LAST = ['Sharma', 'Kumar', 'Singh', 'Gupta', 'Verma', 'Patel', 'Reddy', 'Iyer', 'Nair', 'Joshi', 'Khan', 'Bose', 'Das', 'Chauhan', 'Malhotra', 'Kapoor', 'Rao', 'Yadav', 'Mishra', 'Shaikh', 'Pillai', 'Desai'];

  const sod = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const addDays = (t, n) => { const d = new Date(t); d.setDate(d.getDate() + n); return d.getTime(); };
  const addMonths = (t, n) => { const d = new Date(t); d.setMonth(d.getMonth() + n); return d.getTime(); };
  const diffDays = (a, b) => Math.round((sod(b) - sod(a)) / DAY);
  const dayKey = (t) => { const d = new Date(t); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };

  function rng(a) {
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function seed() {
    const r = rng(7331);
    const int = (a, b) => a + Math.floor(r() * (b - a + 1));
    const pick = (arr) => arr[Math.floor(r() * arr.length)];
    const now = Date.now();
    const today = sod(now);
    // Morning (5:30–10:00), midday (11:00–16:30) or evening (17:00–21:30) visit on a given day.
    const slot = (day) => { const x = r(); return day + (x < 0.38 ? int(330, 600) : x < 0.5 ? int(660, 990) : int(1020, 1290)) * MIN; };

    const groups = [].concat(Array(60).fill('regular'), Array(18).fill('risk'), Array(10).fill('expiring'), Array(8).fill('expired'));
    for (let i = groups.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const x = groups[i]; groups[i] = groups[j]; groups[j] = x; }
    groups.unshift('me');

    const members = [];
    const payments = [];
    const used = new Set();
    let pid = 5001;
    const pay = (m, kind, ref, label, amount, ts) => payments.push({ id: 'R' + pid++, member: m.id, kind, ref, label, amount, ts: Math.min(ts, now) });

    groups.forEach((g, i) => {
      let name = 'Aarav Mehta';
      if (g !== 'me') { do { name = pick(FIRST) + ' ' + pick(LAST); } while (used.has(name)); }
      used.add(name);
      const w = r();
      const plan = g === 'me' ? PLANS[1] : PLANS[w < 0.35 ? 0 : w < 0.7 ? 1 : w < 0.88 ? 2 : 3];
      const span = plan.months * 30;
      let expiry, last;
      if (g === 'me') { expiry = addDays(today, 5); last = addDays(today, -1); }
      else if (g === 'regular') { expiry = addDays(today, int(9, Math.max(9, span - 2))); last = addDays(today, -pick([0, 0, 0, 1, 1, 2, 3])); }
      else if (g === 'risk') { expiry = addDays(today, int(8, Math.max(8, span - 3))); last = addDays(today, -int(7, 26)); }
      else if (g === 'expiring') { expiry = addDays(today, int(0, 7)); last = addDays(today, -int(0, 3)); }
      else { expiry = addDays(today, -int(1, 12)); last = addDays(expiry, -int(1, 6)); }

      let lastT = slot(last);
      if (last === today && lastT > now) { last = addDays(today, -1); lastT = slot(last); }

      const start = addMonths(expiry, -plan.months);
      let joined = g === 'me' ? addDays(today, -210) : addDays(start, -int(0, 420));
      joined = Math.min(joined, addDays(last, -int(14, 60)));

      const m = {
        id: 'M' + (1001 + i), name,
        phone: '+91 9' + int(1000, 9999) + ' ' + int(10000, 99999),
        plan: plan.id, joined, start, expiry,
        visits: [], addons: [], contacted: null, reminded: null,
      };

      const from = Math.max(sod(joined), addDays(today, -80));
      if (g === 'me') {
        for (let d = from; d < addDays(today, -18); d = addDays(d, 1)) if (r() < 0.55) m.visits.push(slot(d));
        for (let k = 17; k >= 1; k--) m.visits.push(slot(addDays(today, -k)));
      } else {
        const p = g === 'regular' ? 0.4 + r() * 0.4 : 0.3 + r() * 0.35;
        for (let d = from; d < last; d = addDays(d, 1)) if (r() < p) m.visits.push(slot(d));
        m.visits.push(lastT);
      }
      m.visits.sort((a, b) => a - b);

      // Plan payments going back through earlier renewals (last ~13 months).
      for (let s = start, k = 0; s >= joined && s > addDays(today, -400) && k < 12; s = addMonths(s, -plan.months), k++) {
        pay(m, 'plan', plan.id, plan.name + ' plan', plan.price, s + int(7, 20) * 36e5);
      }

      if (g !== 'me' && r() < 0.38) {
        const n = r() < 0.7 ? 1 : 2;
        for (let k = 0; k < n; k++) {
          const a = pick(ADDONS);
          if (m.addons.includes(a.id)) continue;
          m.addons.push(a.id);
          const firstBuy = Math.min(addDays(today, -1), addDays(Math.max(joined, addDays(today, -170)), int(0, 40)));
          const times = a.unit === '/month' ? Math.max(1, Math.min(6, Math.floor((now - firstBuy) / (30 * DAY)) + 1)) : 1;
          for (let q = 0; q < times; q++) pay(m, 'addon', a.id, a.name, a.price, addDays(firstBuy, q * 30) + int(8, 20) * 36e5);
        }
      }
      members.push(m);
    });

    /* Everything below is drawn after the core sample, so adding it didn't change the members above. */
    const nameUsed = new Set(members.map((m) => m.name));
    const usedF = new Set(), usedL = new Set();
    const newName = () => { // new names, with no first or last name repeated among them
      for (let k = 0; k < 400; k++) {
        const f = pick(FIRST), l = pick(LAST), n = f + ' ' + l;
        if (nameUsed.has(n) || (k < 300 && (usedF.has(f) || usedL.has(l)))) continue;
        nameUsed.add(n); usedF.add(f); usedL.add(l);
        return n;
      }
      return 'Guest ' + int(100, 999);
    };
    const newPhone = () => '+91 9' + int(1000, 9999) + ' ' + int(10000, 99999);
    const regulars = members.filter((m, i) => groups[i] === 'regular');

    // Five members who joined in the last month; one of them already drifted off after week one.
    [2, 6, 11, 19, 27].forEach((ago, k) => {
      const p = PLANS[k === 2 ? 1 : 0], joined = addDays(today, -ago);
      const m = { id: 'M' + (1001 + members.length), name: newName(), phone: newPhone(), plan: p.id, joined, start: joined, expiry: addMonths(joined, p.months), visits: [], addons: [], contacted: null, reminded: null };
      const stopAt = k === 3 ? addDays(joined, 6) : today;
      for (let d = joined; d < stopAt; d = addDays(d, 1)) if (d === joined || r() < 0.62) m.visits.push(slot(d));
      if (k !== 3 && !m.visits.some((t) => t >= addDays(today, -2))) m.visits.push(slot(addDays(today, -1)));
      m.visits.sort((a, b) => a - b);
      pay(m, 'plan', p.id, p.name + ' plan', p.price, joined + int(8, 12) * 36e5);
      members.push(m);
    });

    // Birthdays, weigh-ins and plan pauses.
    members.forEach((m) => {
      m.dob = new Date(new Date(today).getFullYear() - int(19, 44), int(0, 11), int(1, 28)).getTime();
      m.wished = null; m.frozen = null; m.pauseUsed = 0;
      const me = m.id === 'M1001', lose = me || r() < 0.65;
      let kg = me ? 84.2 : lose ? 68 + r() * 30 : 52 + r() * 18;
      const perWeek = me ? -0.5 : lose ? -(0.2 + r() * 0.45) : 0.08 + r() * 0.2;
      m.goalKg = me ? 74 : Math.round(lose ? kg - 5 - r() * 7 : kg + 3 + r() * 4);
      m.weights = [];
      const lastSeen = m.visits.length ? sod(m.visits[m.visits.length - 1]) : today;
      for (let t = Math.max(sod(m.joined), addDays(today, -120)); t <= Math.min(lastSeen, addDays(today, -1)); ) {
        m.weights.push({ t: t + int(6, 9) * 36e5, kg: Math.round(kg * 10) / 10 });
        const step = int(6, 10);
        t = addDays(t, step);
        kg += perWeek * step / 7 + (r() - 0.5) * 0.5;
      }
    });
    const live = members.filter((m) => m.id !== 'M1001' && diffDays(today, m.expiry) >= 0);
    [0, 2, 5].forEach((ahead) => {
      const m = live.splice(int(0, live.length - 1), 1)[0], d = new Date(addDays(today, ahead));
      m.dob = new Date(d.getFullYear() - int(21, 38), d.getMonth(), d.getDate()).getTime();
    });
    members.filter((m, i) => groups[i] === 'risk').slice(0, 3).forEach((m) => {
      const until = addDays(today, int(3, 10));
      const from = Math.max(addDays(sod(m.visits[m.visits.length - 1]), 1), addDays(until, -PAUSE_DAYS));
      m.frozen = { from, until };
      m.pauseUsed = diffDays(from, until);
      m.expiry = addDays(m.expiry, m.pauseUsed);
    });

    // Enquiries: the newest members came in as leads; the rest are still open or went cold.
    const leads = [];
    let lid = 101;
    const lead = (o) => leads.push(Object.assign({ id: 'L' + lid++, contacted: null, trialAt: null, member: null, by: null }, o));
    const at = (day, hour) => day + hour * 36e5;
    members.filter((m) => m.id !== 'M1001' && diffDays(m.joined, today) <= 45).forEach((m) => {
      const source = pick(SOURCES), created = at(addDays(m.joined, -int(2, 6)), int(9, 20));
      lead({ name: m.name, phone: m.phone, source, goal: pick(GOALS), created, stage: 'joined', trialAt: at(addDays(sod(created), 1), pick([7, 18, 19])), followUp: m.joined, member: m.id, by: source === 'Referral' ? pick(regulars).id : null });
    });
    [0, 0, 1, 2, 4].forEach((ago, k) => {
      const created = Math.min(now - 20 * MIN, at(addDays(today, -ago), int(8, 21)));
      lead({ name: newName(), phone: newPhone(), source: k === 1 ? 'Referral' : pick(SOURCES), goal: pick(GOALS), created, stage: 'new', followUp: ago ? addDays(sod(created), 1) : today, by: k === 1 ? 'M1001' : null });
    });
    [[-2, 19], [0, 19], [1, 7], [3, 18]].forEach(([day, hour], k) => {
      const trialAt = at(addDays(today, day), hour), created = at(addDays(today, day - int(1, 4)), int(9, 20));
      lead({ name: newName(), phone: newPhone(), source: k === 2 ? 'Referral' : pick(SOURCES), goal: pick(GOALS), created: Math.min(created, now - 60 * MIN), stage: 'trial', trialAt, followUp: day < 0 ? addDays(today, -1) : sod(trialAt), contacted: at(sod(created), 21), by: k === 2 ? 'M1001' : null });
    });
    [12, 19, 27, 38].forEach((ago) => {
      lead({ name: newName(), phone: newPhone(), source: pick(SOURCES), goal: pick(GOALS), created: at(addDays(today, -ago), int(9, 20)), stage: 'lost', followUp: addDays(today, -ago + 4), contacted: at(addDays(today, -ago + 2), 11) });
    });
    leads.forEach((l) => { if (l.source === 'Referral' && !l.by) l.by = pick(regulars).id; });
    leads.sort((a, b) => b.created - a.created);

    return { v: 2, day: dayKey(now), me: 'M1001', next: 1001 + members.length, pid, lid, members, payments, leads };
  }

  function persist(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* storage blocked: keep working in memory */ } }
  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) { const s = JSON.parse(raw); if (s && s.v === 2 && s.day === dayKey(Date.now()) && Array.isArray(s.members) && Array.isArray(s.leads)) return s; }
    } catch (e) { /* fall through to a fresh sample */ }
    const s = seed();
    persist(s);
    return s;
  }

  let S = load();
  const save = () => persist(S);

  const plan = (id) => PLANS.find((p) => p.id === id) || PLANS[0];
  const addon = (id) => ADDONS.find((a) => a.id === id);
  const member = (id) => S.members.find((m) => m.id === id);
  const lead = (id) => S.leads.find((l) => l.id === id);

  const fx = {
    last: (m) => (m.visits.length ? m.visits[m.visits.length - 1] : null),
    inToday: (m) => { const l = fx.last(m); return l != null && sod(l) === sod(Date.now()); },
    // Days since the last visit. Time spent on a pause doesn't count as absence.
    absent(m) {
      const l = fx.last(m);
      let from = l == null ? m.joined : l;
      if (m.frozen) from = Math.max(from, Math.min(m.frozen.until, Date.now()));
      return Math.max(0, diffDays(from, Date.now()));
    },
    left: (m) => diffDays(Date.now(), m.expiry),
    paused: (m) => { const d = sod(Date.now()); return !!(m.frozen && d >= m.frozen.from && d < m.frozen.until); },
    pauseLeft: (m) => Math.max(0, PAUSE_DAYS - (m.pauseUsed || 0)),
    nextBday(m) {
      if (!m.dob) return null;
      const b = new Date(m.dob), t = sod(Date.now()), y = new Date(t).getFullYear();
      const n = new Date(y, b.getMonth(), b.getDate()).getTime();
      return n >= t ? n : new Date(y + 1, b.getMonth(), b.getDate()).getTime();
    },
    turning: (m) => new Date(fx.nextBday(m)).getFullYear() - new Date(m.dob).getFullYear(),
    refCode: (m) => (m.name.split(' ')[0].replace(/[^A-Za-z]/g, '').toUpperCase().slice(0, 6) || 'GYM') + m.id.slice(-2),
    status(m) {
      const l = fx.left(m);
      if (l < 0) return 'expired';
      if (fx.paused(m)) return 'paused';
      if (l <= 7) return 'expiring';
      if (fx.absent(m) >= 7) return 'risk';
      return 'active';
    },
    streak(m) {
      const days = new Set(m.visits.map(sod));
      let d = sod(Date.now());
      if (!days.has(d)) d = addDays(d, -1);
      let n = 0;
      while (days.has(d)) { n++; d = addDays(d, -1); }
      return n;
    },
    best(m) {
      const days = Array.from(new Set(m.visits.map(sod))).sort((a, b) => a - b);
      let best = 0, run = 0, prev = null;
      days.forEach((d) => { run = prev != null && diffDays(prev, d) === 1 ? run + 1 : 1; best = Math.max(best, run); prev = d; });
      return best;
    },
    monthly: (m) => plan(m.plan).price / plan(m.plan).months,
  };

  function stats() {
    const now = Date.now();
    const today = sod(now);
    const ms = S.members;
    const active = ms.filter((m) => fx.left(m) >= 0);
    const paused = active.filter(fx.paused);
    const red = active.filter((m) => !fx.paused(m) && fx.absent(m) >= 7).sort((a, b) => fx.absent(b) - fx.absent(a));
    const due = active.filter((m) => !fx.paused(m) && fx.left(m) <= 7).sort((a, b) => fx.left(a) - fx.left(b));
    const bdays = active.filter((m) => m.dob).map((m) => ({ m, t: fx.nextBday(m) })).filter((x) => diffDays(today, x.t) <= 6).sort((a, b) => a.t - b.t);

    // Enquiries: who needs a reply today, and how the last 30 days converted.
    const open = (l) => l.stage === 'new' || l.stage === 'trial';
    const leadsDue = S.leads.filter((l) => open(l) && l.followUp <= today).sort((a, b) => a.followUp - b.followUp || a.created - b.created);
    const leads30 = S.leads.filter((l) => l.created >= addDays(today, -30));
    const funnel = { all: leads30.length, trial: leads30.filter((l) => l.trialAt || l.stage === 'joined').length, joined: leads30.filter((l) => l.stage === 'joined').length };
    const expired = ms.filter((m) => { const l = fx.left(m); return l < 0 && l >= -45; }).sort((a, b) => fx.left(b) - fx.left(a));

    // The last 30 full days (ending yesterday), so a half-finished today doesn't look like a crash.
    const daily = [];
    for (let i = 30; i >= 1; i--) daily.push({ t: addDays(today, -i), n: 0 });
    const at = new Map(daily.map((d, i) => [d.t, i]));
    const hours = new Array(24).fill(0);
    const todayLog = [];
    ms.forEach((m) => m.visits.forEach((t) => {
      const d = sod(t);
      if (d === today) { todayLog.push({ m, t }); return; }
      const k = at.get(d);
      if (k == null) return;
      daily[k].n++;
      hours[new Date(t).getHours()]++;
    }));
    todayLog.sort((a, b) => b.t - a.t);
    const hourAvg = hours.map((h) => h / 30);
    const live = todayLog.filter((x) => now - x.t < 90 * MIN).length;
    const total30 = daily.reduce((s, d) => s + d.n, 0);
    const avgDaily = Math.round(total30 / 30);

    const d0 = new Date(today);
    const months = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(d0.getFullYear(), d0.getMonth() - i, 1);
      months.push({ k: d.getFullYear() * 12 + d.getMonth(), label: d.toLocaleDateString('en-IN', { month: 'short' }), plan: 0, addon: 0 });
    }
    const sixAgo = new Date(d0.getFullYear(), d0.getMonth() - 5, 1).getTime();
    const agg = {};
    ADDONS.forEach((a) => { agg[a.id] = { a, revenue: 0, sold: 0 }; });
    S.payments.forEach((p) => {
      const d = new Date(p.ts), k = d.getFullYear() * 12 + d.getMonth();
      const mo = months.find((x) => x.k === k);
      if (mo) mo[p.kind] += p.amount;
      if (p.kind === 'addon' && p.ts >= sixAgo && agg[p.ref]) { agg[p.ref].revenue += p.amount; agg[p.ref].sold++; }
    });
    const addons = ADDONS.map((a) => Object.assign(agg[a.id], { users: active.filter((m) => m.addons.includes(a.id)).length }));
    const thisMonth = months[5].plan + months[5].addon;
    const lastMonth = months[4].plan + months[4].addon;
    const newThisMonth = ms.filter((m) => { const d = new Date(m.joined); return d.getMonth() === d0.getMonth() && d.getFullYear() === d0.getFullYear(); }).length;

    return { now, today, active, paused, red, due, expired, bdays, leadsDue, leads30, funnel, daily, hourAvg, todayLog, live, total30, avgDaily, months, addons, thisMonth, lastMonth, newThisMonth };
  }

  function addPayment(m, kind, ref, label, amount) {
    const p = { id: 'R' + (S.pid = (S.pid || 9000) + 1), member: m.id, kind, ref, label, amount, ts: Date.now() };
    S.payments.push(p);
    return p;
  }

  function checkIn(id) {
    const m = member(id);
    if (!m) return { ok: false, why: 'missing' };
    if (fx.left(m) < 0) return { ok: false, why: 'expired', m };
    if (fx.inToday(m)) return { ok: false, why: 'already', m };
    const resumed = fx.paused(m) ? resume(id) : null;
    m.visits.push(Date.now());
    m.contacted = null;
    save();
    return { ok: true, m, streak: fx.streak(m), resumed };
  }

  function renew(id, planId) {
    const m = member(id), p = plan(planId);
    const base = fx.left(m) < 0 ? sod(Date.now()) : m.expiry;
    m.start = base;
    m.expiry = addMonths(base, p.months);
    m.plan = p.id;
    m.reminded = null;
    const receipt = addPayment(m, 'plan', p.id, p.name + ' plan', p.price);
    save();
    return receipt;
  }

  function buy(id, ids) {
    const m = member(id);
    let last = null;
    ids.forEach((aid) => {
      const a = addon(aid);
      if (!a) return;
      if (!m.addons.includes(aid)) m.addons.push(aid);
      last = addPayment(m, 'addon', aid, a.name, a.price);
    });
    save();
    return last;
  }

  function setContacted(id, on) { const m = member(id); if (m) { m.contacted = on ? Date.now() : null; save(); } }
  function setReminded(id) { const m = member(id); if (m) { m.reminded = Date.now(); save(); } }

  /* Pausing moves the end date by the same number of days. Resuming early gives unused days back. */
  function pause(id, days) {
    const m = member(id);
    if (!m || fx.left(m) < 0 || fx.paused(m) || days < 1 || days > fx.pauseLeft(m)) return null;
    const from = sod(Date.now());
    m.frozen = { from, until: addDays(from, days) };
    m.pauseUsed = (m.pauseUsed || 0) + days;
    m.expiry = addDays(m.expiry, days);
    m.contacted = null;
    save();
    return m;
  }
  function resume(id) {
    const m = member(id);
    if (!m || !fx.paused(m)) return 0;
    const today = sod(Date.now()), unused = Math.max(0, diffDays(today, m.frozen.until));
    m.expiry = addDays(m.expiry, -unused);
    m.pauseUsed = Math.max(0, (m.pauseUsed || 0) - unused);
    m.frozen = { from: m.frozen.from, until: today };
    save();
    return unused;
  }

  function logWeight(id, kg, goal) {
    const m = member(id), today = sod(Date.now());
    if (goal) m.goalKg = Math.round(goal * 10) / 10;
    m.weights = (m.weights || []).filter((w) => sod(w.t) !== today);
    m.weights.push({ t: Date.now(), kg: Math.round(kg * 10) / 10 });
    save();
  }
  function setWished(id) { const m = member(id); if (m) { m.wished = Date.now(); save(); } }

  /* Enquiries */
  function addLead(name, phone, source, goal) {
    const l = { id: 'L' + (S.lid = (S.lid || 500) + 1), name, phone, source, goal, created: Date.now(), stage: 'new', followUp: sod(Date.now()), contacted: null, trialAt: null, member: null, by: null };
    S.leads.unshift(l);
    save();
    return l;
  }
  function leadContacted(id) { const l = lead(id); if (l) { l.contacted = Date.now(); l.followUp = addDays(sod(Date.now()), 2); save(); } }
  function bookTrial(id, ts) { const l = lead(id); if (l) { l.stage = 'trial'; l.trialAt = ts; l.followUp = sod(ts); save(); } }
  function setLeadStage(id, stage) { const l = lead(id); if (l) { l.stage = stage; if (stage === 'new') l.followUp = sod(Date.now()); save(); } }
  function convertLead(id, memberId) { const l = lead(id); if (l) { l.stage = 'joined'; l.member = memberId; save(); } }

  function addMember(name, phone, planId) {
    const p = plan(planId), today = sod(Date.now());
    const m = { id: 'M' + S.next++, name, phone, plan: p.id, joined: today, start: today, expiry: addMonths(today, p.months), visits: [], addons: [], contacted: null, reminded: null, dob: null, wished: null, frozen: null, pauseUsed: 0, goalKg: null, weights: [] };
    S.members.push(m);
    addPayment(m, 'plan', p.id, p.name + ' plan', p.price);
    save();
    return m;
  }

  function reset() { S = seed(); save(); }

  CB.store = {
    GYM, PLANS, ADDONS, SOURCES, GOALS, PAUSE_DAYS, fx, plan, addon, member, lead, stats,
    checkIn, renew, buy, setContacted, setReminded, addMember, reset,
    pause, resume, logWeight, setWished, addLead, leadContacted, bookTrial, setLeadStage, convertLead,
    me: () => member(S.me) || S.members[0],
    setMe(id) { if (member(id)) { S.me = id; save(); } },
    get state() { return S; },
    sod, addDays, addMonths, diffDays,
  };
})();
