/* Gymzaro — the gym's data, kept on this device.
   Gym details, plans and prices, members, check-ins, payments and enquiries are saved in this
   browser's storage. Settings → Backup writes them to a file that can be restored on another device.
   With owner login, js/sync.js also keeps a copy online that several phones and laptops share. */
(function () {
  'use strict';
  const CB = (window.CB = window.CB || {});

  /* Gymzaro was called Gymora until December 2026. Anything this browser saved under the old name (the gym, the
     member's app and photos, the online sign-in, screen settings) moves to the new name here, before anything reads
     it. The old copy is removed only once the new one is saved; if both exist, the old one is left alone. */
  ['localStorage', 'sessionStorage'].forEach((name) => {
    try {
      const st = window[name], old = [];
      for (let i = 0; i < st.length; i++) { const k = st.key(i); if (k && k.indexOf('gymora-') === 0) old.push(k); }
      old.forEach((k) => {
        const nk = 'gymzaro-' + k.slice(7), v = st.getItem(k);
        if (v == null || st.getItem(nk) != null) return;
        try { st.setItem(nk, v); } catch (e) {
          // A full phone may not fit two copies: free the old one, and put it back if the new one still won't fit.
          st.removeItem(k);
          try { st.setItem(nk, v); } catch (e2) { try { st.setItem(k, v); } catch (e3) { /* nothing more to try */ } return; }
        }
        st.removeItem(k);
      });
    } catch (e) { /* this browser blocks storage: nothing to move */ }
  });

  CB.brand = {
    name: 'Gymzaro',
    // The logo: a Z with a weight plate at each end, white and lime on a dark tile (thin light edge so it shows on dark screens).
    mark: '<svg class="logo-mark" viewBox="0 0 34 34" aria-hidden="true"><rect x=".5" y=".5" width="33" height="33" rx="9.5" fill="#17171b" stroke="#fff" stroke-opacity=".14"/><path d="M11.2 11.5H22.8L11.2 22.5H22.8" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><rect x="7.3" y="7.3" width="3.4" height="8.4" rx="1.7" fill="#d4ff3a"/><rect x="23.3" y="18.3" width="3.4" height="8.4" rx="1.7" fill="#d4ff3a"/></svg>',
  };

  const KEY = 'gymzaro-v1';
  const DAY = 864e5, MIN = 6e4;

  /* ---------- what a new gym starts with; every value can be changed in Settings ---------- */
  const DEFAULT_PLANS = [
    { id: 'p1', name: 'Monthly', months: 1, price: 1200, active: true },
    { id: 'p2', name: 'Quarterly', months: 3, price: 3300, active: true },
    { id: 'p3', name: 'Half-yearly', months: 6, price: 6000, active: true },
    { id: 'p4', name: 'Annual', months: 12, price: 10800, active: true },
  ];
  // Extras start switched off: the owner turns on only what their gym sells.
  const DEFAULT_ADDONS = [
    { id: 'a1', cat: 'training', name: 'Personal training', blurb: '12 one-on-one sessions a month with a coach', price: 3999, unit: 'month', active: false },
    { id: 'a2', cat: 'training', name: 'Group classes', blurb: 'Unlimited HIIT, Zumba and yoga classes', price: 999, unit: 'month', active: false },
    { id: 'a3', cat: 'nutrition', name: 'Diet plan', blurb: 'A meal plan from our nutritionist, updated monthly', price: 1499, unit: 'month', active: false },
    { id: 'a4', cat: 'nutrition', name: 'Whey protein, 1 kg', blurb: 'Collect it at the front desk', price: 2499, unit: 'once', active: false },
    { id: 'a5', cat: 'recovery', name: 'Physio session', blurb: '45 minutes of mobility work and injury care', price: 799, unit: 'session', active: false },
    { id: 'a6', cat: 'recovery', name: 'Steam and sauna', blurb: 'Unlimited steam and sauna after workouts', price: 599, unit: 'month', active: false },
  ];
  // referDays: free days for a member whose friend joins; friendDays: free days for that friend.
  // trials: whether the gym offers a free trial workout. Off until the owner switches it on.
  const DEFAULT_RULES = { awayDays: 10, renewDays: 7, pauseDays: 30, memberPause: true, referDays: 7, friendDays: 7, trials: false };
  // {name} is the member's first name. The owner can rewrite any of these in Settings.
  const DEFAULT_MSGS = {
    missed: 'Hi {name}, this is {gym}. We haven’t seen you for {days} days. All okay? Your plan is active till {date}. See you at the gym soon!',
    renew: 'Hi {name}, your {plan} plan at {gym} ends on {date}. Renew to keep training without a break. See prices and pay here: {link}',
    welcome: 'Hi {name}, welcome to {gym}! Your {plan} plan is active till {date}. Open your Gymzaro app to check in and see your plan: {link}',
    pass: 'Hi {name}, here’s your {gym} member app, to check in and see your plan dates and prices: {link}',
    receipt: 'Hi {name}, we received {amount} for {item} at {gym}. Your plan is active till {date}. Thank you! Open your updated app: {link}',
    bday: 'Happy birthday, {name}! Everyone at {gym} wishes you a great year ahead. Bring a friend for a free workout this week, on us.',
    enquiry: 'Hi {name}, thanks for asking about {gym}. Come for a free trial workout any day this week. Plans start at {price}. What time suits you?',
    trial: 'Hi {name}, your free trial at {gym} is booked for {time}. Wear sports shoes and bring a water bottle. See you!',
    refer: 'Thank you, {name}! Your friend {friend} just joined {gym}. We’ve added {free} free days to your plan. It’s now valid till {date}. Open your updated app: {link}',
    due: 'Hi {name}, {due} is still to pay for {item} at {gym}. You can pay at the desk, or by UPI in your app: {link}',
    winback: 'Hi {name}, we miss you at {gym}! It’s been a while since your plan ended. Come for a free workout this week, on us, and restart from {price}. Shall we keep a spot for you?',
    review: 'Hi {name}, thank you for training with us at {gym}! If you like the gym, could you leave us a quick Google review? It really helps: {review}',
    ptnew: 'Hi {name}, you’ve finished your {sessions} training sessions with {coach}. Great work! Shall we book your next pack so you keep going?',
  };
  // The same messages for a gym that doesn't offer free trials: nothing promises a free workout.
  const NO_TRIAL_MSGS = {
    bday: 'Happy birthday, {name}! Everyone at {gym} wishes you a healthy and happy year ahead.',
    enquiry: 'Hi {name}, thanks for asking about {gym}. Plans start at {price}. Come and see the gym any time during our opening hours, or reply here with any questions.',
    winback: 'Hi {name}, we miss you at {gym}! It’s been a while since your plan ended. Restart from {price} and get back on track. Shall we keep a spot for you?',
  };
  const CATS = { training: 'Training', nutrition: 'Nutrition', recovery: 'Recovery', other: 'Other' };
  // What the gym spends money on.
  const EXP_CATS = { rent: 'Rent', salary: 'Salaries', trainer: 'Trainer pay', power: 'Electricity and water', equipment: 'Equipment', repair: 'Repairs and cleaning', marketing: 'Marketing', other: 'Other' };
  // Days of the week as JavaScript counts them (0 is Sunday), listed from Monday.
  const WEEK = [1, 2, 3, 4, 5, 6, 0];
  const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const UNITS = { month: '/month', session: '/session', once: '' };
  const METHODS = { cash: 'Cash', upi: 'UPI', card: 'Card', bank: 'Bank transfer' };
  const SOURCES = ['Walk-in', 'Phone call', 'Instagram', 'Google', 'Friend', 'Other'];
  const GOALS = ['Weight loss', 'Muscle gain', 'General fitness', 'Strength', 'Yoga & mobility', 'Sports'];

  /* ---------- dates and phone numbers ---------- */
  const pad = (n) => (n < 10 ? '0' : '') + n;
  const sod = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const addDays = (t, n) => { const d = new Date(t); d.setDate(d.getDate() + n); return d.getTime(); };
  const daysIn = (y, m) => new Date(y, m + 1, 0).getDate();
  const addMonths = (t, n) => {
    const d = new Date(t), day = d.getDate();
    d.setDate(1); d.setMonth(d.getMonth() + n);
    d.setDate(Math.min(day, daysIn(d.getFullYear(), d.getMonth())));
    return d.getTime();
  };
  // A plan's last valid day: a 1-month plan from 5 Dec runs till 4 Jan. When the last month is too short to have the
  // start's date, the plan runs to the end of that month: from 31 Jan, till 28 Feb (29 Feb in a leap year).
  const endFor = (start, months) => {
    const s = sod(start), e = addMonths(s, months);
    return new Date(e).getDate() < new Date(s).getDate() ? e : addDays(e, -1);
  };
  const diffDays = (a, b) => Math.round((sod(b) - sod(a)) / DAY);
  const iso = (t) => { const d = new Date(t); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  const fromIso = (s) => { const x = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(s || '').trim()); return x ? new Date(+x[1], +x[2] - 1, +x[3]).getTime() : null; };
  const hhmm = (t) => { const d = new Date(t); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
  const digits = (s) => String(s == null ? '' : s).replace(/\D/g, '');
  /* Phone numbers. An Indian mobile number has 10 digits and starts with 6, 7, 8 or 9; +91, 91 or 0 in front is fine.
     A number from another country starts with + and its country code. Letters and other signs are never allowed. */
  function phoneInfo(p) {
    const raw = String(p == null ? '' : p).trim();
    if (!raw) return { ok: false, why: 'empty' };
    if (/[^\d\s()+.-]/.test(raw) || raw.lastIndexOf('+') > 0) return { ok: false, why: 'chars' };
    let d = digits(raw), plus = raw[0] === '+';
    if (!plus && d.length > 11 && d.slice(0, 2) === '00') { plus = true; d = d.slice(2); }
    if (plus && d.slice(0, 2) !== '91') return d.length >= 8 && d.length <= 15 ? { ok: true, num: d, show: raw[0] === '+' ? raw.replace(/\s+/g, ' ') : '+' + d } : { ok: false, why: 'abroad' };
    if (plus || (d.length === 12 && d.slice(0, 2) === '91')) d = d.slice(2);
    else if (d.length === 11 && d[0] === '0') d = d.slice(1);
    if (d.length !== 10) return { ok: false, why: 'length' };
    if (!/^[6-9]/.test(d)) return { ok: false, why: 'start' };
    if (/^(\d)\1+$/.test(d)) return { ok: false, why: 'fake' };
    return { ok: true, num: '91' + d, show: d.slice(0, 5) + ' ' + d.slice(5) };
  }
  const PHONE_WHY = {
    empty: 'Please type the mobile number.',
    chars: 'Use numbers only in the mobile number.',
    length: 'A mobile number has 10 digits. Please check it.',
    start: 'A mobile number starts with 6, 7, 8 or 9. Please check it.',
    fake: 'That doesn’t look like a real mobile number. Please check it.',
    abroad: 'That number isn’t complete. A number from outside India needs + and the country code.',
  };
  const validPhone = (p) => phoneInfo(p).ok;
  // What's wrong with a phone number, in words, or '' if it's fine.
  const phoneProblem = (p) => { const x = phoneInfo(p); return x.ok ? '' : PHONE_WHY[x.why]; };
  // A good number in one tidy form ("98765 43210"). Anything else is kept as it was typed.
  const cleanPhone = (p) => { const x = phoneInfo(p); return x.ok ? x.show : String(p == null ? '' : p).trim(); };
  // WhatsApp and phone links want the country code: 91 for India.
  function waNum(phone) { const x = phoneInfo(phone); return x.ok ? x.num : ''; }

  /* Names. A person's name is made of letters, with spaces, dots, hyphens or apostrophes; never numbers.
     Other names (the gym, a plan, a class) just need some letters. o: { person, optional, empty: message when empty } */
  function nameProblem(s, o) {
    o = o || {};
    const v = String(s == null ? '' : s).trim();
    if (!v) return o.optional ? '' : o.empty || 'Please type the name.';
    if (o.person && /\d/.test(v)) return 'A name can’t have numbers in it. Please type it in letters.';
    if (o.person && /[^\p{L}\p{M}\s.'’-]/u.test(v)) return 'Please type the name in letters only.';
    if ((v.match(/\p{L}/gu) || []).length < (o.person ? 2 : 1)) return o.person ? 'Please type the full name.' : 'Please type the name in letters.';
    return '';
  }
  // "rahul  sharma" becomes "Rahul Sharma". Capitals someone typed stay as they are.
  const tidyName = (s) => String(s == null ? '' : s).trim().replace(/\s+/g, ' ').replace(/(^|[\s.'’-])(\p{Ll})/gu, (m, a, b) => a + b.toUpperCase());
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const int = (v) => { const n = Math.round(Number(String(v == null ? '' : v).replace(/[,\s₹]/g, ''))); return isFinite(n) ? n : NaN; };
  // A random code of letters and digits, for the gym's QR and members' secret codes. Look-alikes (0 O 1 l I) are left out.
  const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789', CUT = 256 - (256 % ABC.length);
  function rand(n) {
    let out = '';
    while (out.length < n) {
      const a = new Uint8Array(n * 2);
      try { crypto.getRandomValues(a); } catch (e) { for (let i = 0; i < a.length; i++) a[i] = Math.floor(Math.random() * 256); }
      // The top few byte values are skipped, so every letter is equally likely.
      for (let i = 0; i < a.length && out.length < n; i++) if (a[i] < CUT) out += ABC[a[i] % ABC.length];
    }
    return out;
  }
  // The day as eight digits, like 20261208.
  const dayKey = (t) => { const d = new Date(t); return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()); };

  /* A goal plan from the goal calculator:
     { g: 'lose' | 'gain' | 'fit', s: 'm' | 'f', a: age, h: height in cm, w: weight then, t: target weight,
       d: how active (0–3), p: pace (0–2), at: the day it was set }. Anything else gives null. */
  function cleanBody(v) {
    if (!v || typeof v !== 'object') return null;
    const n = (x, lo, hi, dp) => { const k = Number(x); if (x === '' || x == null || !isFinite(k) || k < lo || k > hi) return null; const f = Math.pow(10, dp || 0); return Math.round(k * f) / f; };
    const b = { g: ['lose', 'gain', 'fit'].includes(v.g) ? v.g : 'fit', s: v.s === 'f' ? 'f' : 'm', a: n(v.a, 14, 90), h: n(v.h, 100, 230), w: n(v.w, 25, 300, 1), t: n(v.t, 25, 300, 1), d: n(v.d, 0, 3), p: n(v.p, 0, 2), at: fromIso(v.at) != null ? String(v.at) : iso(Date.now()) };
    if (b.a == null || b.h == null || b.w == null || b.d == null) return null;
    if (b.p == null) b.p = 1;
    if (b.g === 'fit' || b.t == null) b.t = b.w;
    return b;
  }
  // A pack of personal training sessions: n sessions with a coach for a price; share is the coach's % of it.
  function cleanPT(k) {
    if (!k || typeof k !== 'object') return null;
    const n = Math.min(100, Math.max(1, int(k.n) || 0));
    if (!(int(k.n) >= 1)) return null;
    return { n, used: (Array.isArray(k.used) ? k.used : []).filter((t) => isFinite(t) && t > 0).slice(0, n), coach: String(k.coach || '').trim().slice(0, 30), price: Math.max(0, int(k.price) || 0), share: Math.min(100, Math.max(0, int(k.share) || 0)), t: +k.t || Date.now(), seen: !!k.seen };
  }
  function cleanClass(c) {
    if (!c || typeof c !== 'object' || !String(c.name || '').trim()) return null;
    const days = (Array.isArray(c.days) ? c.days : []).map(Number).filter((d, i, a) => d >= 0 && d <= 6 && a.indexOf(d) === i);
    const time = /^\d{1,2}:\d{2}$/.test(c.time || '') ? c.time.padStart(5, '0') : '07:00';
    return { id: String(c.id || ''), name: String(c.name).trim().slice(0, 30), days, time, mins: Math.min(240, Math.max(10, int(c.mins) || 60)), coach: String(c.coach || '').trim().slice(0, 30) };
  }

  /* The gym's own UPI QR, as the owner uploaded it (a photo or screenshot of the QR from PhonePe, Google Pay, Paytm
     or their bank). Gymzaro keeps the exact text inside it, so members get the very same QR; it never makes a QR
     from a typed UPI ID. A UPI QR holds a link like upi://pay?pa=name@bank&pn=Name; a Bharat QR holds 000201…6304XXXX.
     Returns { text, id (the UPI ID in it, if any), name (the name in it), fixed (an amount it asks for, else 0) },
     or null for a QR that isn't a way to pay. */
  const QR_MAX = 600, VPA_RE = /^[\w.\-]{2,}@[A-Za-z][\w]{1,}$/;
  function payQrInfo(text) {
    const t = typeof text === 'string' ? text.trim() : '';
    if (!t || t.length > QR_MAX || /[\u0000-\u001f]/.test(t)) return null;
    const u = /^upi:\/\/pay\?(.*)$/i.exec(t);
    if (u) {
      const q = {};
      u[1].split('&').forEach((kv) => {
        const i = kv.indexOf('=');
        if (i < 1) return;
        const v = kv.slice(i + 1).replace(/\+/g, ' ');
        let d = v;
        try { d = decodeURIComponent(v); } catch (e) { d = v; }
        q[kv.slice(0, i).toLowerCase()] = d.trim();
      });
      if (!VPA_RE.test(q.pa || '')) return null;
      const am = parseFloat(q.am || '');
      return { text: t, id: q.pa, name: (q.pn || '').replace(/\s+/g, ' ').slice(0, 60), fixed: am > 0 ? am : 0 };
    }
    // Bharat QR: two-digit tag, two-digit length, value. Tags 26 to 51 hold how to pay (the UPI ID is one of their
    // parts), 54 a fixed amount and 59 the shop's name. One with no UPI ID in it can't be paid from a UPI app.
    if (/^000201/.test(t) && /6304[0-9A-Fa-f]{4}$/.test(t)) {
      const tlv = (s) => {
        const o = {};
        for (let i = 0; i < s.length;) {
          const tag = s.substr(i, 2), len = s.substr(i + 2, 2);
          if (!/^\d\d$/.test(tag) || !/^\d\d$/.test(len) || i + 4 + +len > s.length) return null;
          o[tag] = s.substr(i + 4, +len);
          i += 4 + +len;
        }
        return o;
      };
      const tags = tlv(t);
      if (!tags) return null;
      let id = '';
      for (let n = 26; n <= 51 && !id; n++) {
        const part = tags[String(n)] ? tlv(tags[String(n)]) : null;
        if (part) id = Object.keys(part).map((k) => part[k]).find((v) => VPA_RE.test(v)) || '';
      }
      if (!id) return null;
      const am = parseFloat(tags['54'] || '');
      return { text: t, id, name: (tags['59'] || '').replace(/\s+/g, ' ').trim().slice(0, 60), fixed: am > 0 ? am : 0 };
    }
    return null;
  }
  // The uploaded QR's text when members can use it (any QR for a fixed amount is left out), else ''.
  const payQrText = (text) => { const i = payQrInfo(text); return i && !i.fixed ? i.text : ''; };

  /* How members pay the gym: which ways they see in their app (a UPI app, the gym's own QR, bank transfer, the
     desk), the QR's text and the bank details and desk note. The UPI ID itself is gym.upi. The QR is shown only once
     the owner has uploaded theirs: before, Gymzaro made one from the UPI ID, so gyms from then start with it off. */
  const IFSC_RE = /^[A-Z]{4}0[A-Z0-9]{6}$/;
  function cleanPay(p) {
    p = p && typeof p === 'object' ? p : {};
    const on = (v, d) => (v == null ? d : !!v);
    const qrText = payQrText(p.qrText);
    return {
      upi: on(p.upi, true), qr: on(p.qr, true) && !!qrText, qrText, bank: on(p.bank, false), desk: on(p.desk, true),
      holder: String(p.holder || '').trim().replace(/\s+/g, ' ').slice(0, 60),
      account: digits(p.account).slice(0, 20),
      ifsc: String(p.ifsc || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 11),
      bankName: String(p.bankName || '').trim().replace(/\s+/g, ' ').slice(0, 40),
      deskNote: String(p.deskNote || '').trim().replace(/\s+/g, ' ').slice(0, 120),
    };
  }
  // The ways members actually see: a way that needs the UPI ID or the bank details is left out without them.
  function payWays(g) {
    g = g || S.gym;
    const p = g.pay || cleanPay(), bankOk = !!(p.holder && p.account.length >= 6 && IFSC_RE.test(p.ifsc));
    return { upi: !!(p.upi && g.upi), qr: !!(p.qr && payQrText(p.qrText)), bank: !!(p.bank && bankOk), desk: !!p.desk, bankOk };
  }

  /* ---------- state ---------- */
  function blank() {
    return {
      v: 1, setup: false, example: false, created: Date.now(), pin: '', backupAt: null,
      gym: { name: '', area: '', phone: '', upi: '', hrs: 'one', open: '06:00', close: '22:00', open2: '', close2: '', sun: 'same', code: '', review: '', pay: cleanPay() },
      plans: clone(DEFAULT_PLANS), addons: clone(DEFAULT_ADDONS), rules: clone(DEFAULT_RULES), msgs: {},
      members: [], payments: [], leads: [], expenses: [], classes: [],
      seq: { m: 1001, r: 1, e: 1, p: 5, a: 7, x: 1, c: 1, b: 1 },
      // The gym's check-in QR: an ID and a key, made at setup. online: QR check-in is turned on (see qrOn).
      qr: null, online: null,
    };
  }
  const newQr = () => ({ id: rand(20), key: rand(12) });
  const goodCode = (v, lo) => typeof v === 'string' && v.length >= lo && v.length <= 40 && /^[A-Za-z0-9]+$/.test(v);

  // Fill in anything an older save or a hand-edited backup is missing.
  // madeCodes is set when it makes a new random code (the gym's code, its QR, a member's secret), which must then be
  // saved straight away: made again on the next opening, they wouldn't match a printed QR or links already sent.
  let madeCodes = false;
  function upgrade(s) {
    const b = blank();
    s.gym = Object.assign(b.gym, s.gym || {});
    if (!['one', 'two', '24'].includes(s.gym.hrs)) s.gym.hrs = 'one';
    if (!['same', 'am', 'off'].includes(s.gym.sun)) s.gym.sun = 'same';
    s.gym.pay = cleanPay(s.gym.pay);
    s.rules = Object.assign(b.rules, s.rules || {});
    s.msgs = s.msgs && typeof s.msgs === 'object' ? s.msgs : {};
    // Messages the owner changed may still name the app by its old name.
    Object.keys(s.msgs).forEach((k) => { if (typeof s.msgs[k] === 'string') s.msgs[k] = s.msgs[k].replace(/\bGymora\b/g, 'Gymzaro'); });
    ['plans', 'addons', 'members', 'payments', 'leads', 'expenses', 'classes'].forEach((k) => { if (!Array.isArray(s[k])) s[k] = k === 'plans' || k === 'addons' ? b[k] : []; });
    s.members.forEach((m) => {
      ['visits', 'addons'].forEach((k) => { if (!Array.isArray(m[k])) m[k] = []; });
      if (m.added == null) m.added = m.joined || m.start || Date.now();
      if (!m.planName) { const p = s.plans.find((x) => x.id === m.plan); m.planName = p ? p.name : 'Plan'; }
      ['dob', 'goal', 'notes', 'phone', 'ref', 'wo'].forEach((k) => { if (m[k] == null) m[k] = ''; });
      m.phone = cleanPhone(m.phone);
      if (!Array.isArray(m.refs)) m.refs = [];
      m.bonus = +m.bonus || 0;
      m.body = cleanBody(m.body);
      // Money still to collect, oldest first: { t, amt, kind: 'plan' | 'addon', label }.
      m.dues = (Array.isArray(m.dues) ? m.dues : []).filter((d) => d && int(d.amt) > 0).map((d) => ({ t: +d.t || Date.now(), amt: int(d.amt), kind: d.kind === 'addon' ? 'addon' : 'plan', label: String(d.label || 'Plan') }));
      m.pt = cleanPT(m.pt);
      m.ptLog = (Array.isArray(m.ptLog) ? m.ptLog : []).map(cleanPT).filter(Boolean);
      ['wb', 'asked', 'dueAsked'].forEach((k) => { if (m[k] == null) m[k] = null; });
      // sk: the member's secret code for QR check-in, in their app link. so: the gym QR ID it was last sent online for.
      if (!goodCode(m.sk, 12)) { m.sk = rand(16); madeCodes = true; }
      if (typeof m.so !== 'string') m.so = '';
    });
    s.leads.forEach((l) => { if (l.ref == null) l.ref = ''; l.phone = cleanPhone(l.phone || ''); l.body = cleanBody(l.body); });
    s.gym.phone = cleanPhone(s.gym.phone);
    s.expenses = s.expenses.filter((x) => x && x.id && isFinite(x.t)).map((x) => ({ id: x.id, t: +x.t, cat: EXP_CATS[x.cat] ? x.cat : 'other', amount: Math.max(0, int(x.amount) || 0), method: METHODS[x.method] ? x.method : 'cash', note: String(x.note || '') }));
    s.classes = s.classes.map(cleanClass).filter((c) => c && c.id);
    const num = (arr, re) => arr.reduce((mx, x) => { const n = +(re.exec(x.id || '') || [])[1]; return n > mx ? n : mx; }, 0);
    s.seq = Object.assign({}, b.seq, s.seq || {});
    s.seq.m = Math.max(s.seq.m, num(s.members, /^M(\d+)$/) + 1);
    s.seq.r = Math.max(s.seq.r, num(s.payments, /^R(\d+)$/) + 1);
    s.seq.e = Math.max(s.seq.e, num(s.leads, /^E(\d+)$/) + 1);
    s.seq.p = Math.max(s.seq.p, num(s.plans, /^p(\d+)$/) + 1);
    s.seq.a = Math.max(s.seq.a, num(s.addons, /^a(\d+)$/) + 1);
    s.seq.x = Math.max(s.seq.x, num(s.expenses, /^X(\d+)$/) + 1);
    s.seq.c = Math.max(s.seq.c, num(s.classes, /^c(\d+)$/) + 1);
    // Bill numbers only count up, so a restored backup never gives a number that was already used.
    s.seq.b = Math.max(+s.seq.b || 1, s.payments.reduce((mx, p) => { const n = +(/-(\d+)$/.exec(p.bn || '') || [])[1]; return n > mx ? n : mx; }, 0) + 1);
    if (s.setup && !s.gym.code) { s.gym.code = makeCode(s.gym.name); madeCodes = true; }
    if (!s.qr || !goodCode(s.qr.id, 12) || !goodCode(s.qr.key, 8)) { s.qr = s.setup ? newQr() : null; if (s.qr) madeCodes = true; }
    const on = s.online;
    s.online = on && typeof on === 'object' && on.uid ? { email: String(on.email || ''), uid: String(on.uid), since: +on.since || Date.now(), last: +on.last || 0, kp: on.kp ? 1 : 0, del: (Array.isArray(on.del) ? on.del : []).filter((x) => typeof x === 'string').slice(-500) } : null;
    s.v = 1;
    return s;
  }
  const looksLikeState = (s) => !!(s && typeof s === 'object' && s.gym && Array.isArray(s.members) && Array.isArray(s.plans));

  /* Saving. storageOk is false when the last save failed: storageWhy is then 'full' (this browser's storage for
     Gymzaro has no more room) or 'off' (a private window, or storage switched off). savedChars is how big the saved
     data is: browsers keep about 5 million characters for a site, which a busy gym reaches after some years. */
  let storageOk = true, storageWhy = '', savedChars = 0;
  const FULL_AT = 1e6;   // a "no room" error with less saved than this means storage is off, not full
  function read() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        savedChars = raw.length;
        const s = JSON.parse(raw);
        if (looksLikeState(s)) {
          madeCodes = false;
          const u = upgrade(s);
          if (madeCodes) { try { localStorage.setItem(KEY, JSON.stringify(u)); } catch (e) { /* saved with the next change */ } }
          return u;
        }
      }
    } catch (e) { storageOk = false; storageWhy = 'off'; }
    return blank();
  }
  let S = read();
  function save() {
    let json = '';
    try {
      json = JSON.stringify(S);
      localStorage.setItem(KEY, json);
      savedChars = json.length; storageOk = true; storageWhy = '';
    } catch (e) {
      const quota = !!e && (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED' || e.code === 22 || e.code === 1014);
      storageOk = false; storageWhy = quota && json.length >= FULL_AT ? 'full' : 'off';
    }
    // The gym's app shows a warning at the top when saving fails or the data grows big.
    try { window.dispatchEvent(new Event('gymzaro-saved')); } catch (e) { /* ignore */ }
  }
  // Ask the browser not to clear this site's storage when space runs low.
  function keep() { try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) { /* ignore */ } }

  // Another tab of the app changed the data: reload it and tell the open screens.
  const subs = new Set();
  const subscribe = (fn) => { subs.add(fn); return () => subs.delete(fn); };
  const emit = () => subs.forEach((fn) => { try { fn(); } catch (e) { console.error(e); } });
  window.addEventListener('storage', (e) => { if (e.key === KEY) { S = read(); emit(); } });

  /* ---------- lookups ---------- */
  const byMonths = (a, b) => a.months - b.months || a.price - b.price;
  const plan = (id) => S.plans.find((p) => p.id === id);
  const plans = (all) => S.plans.filter((p) => all || p.active).sort(byMonths);
  const addon = (id) => S.addons.find((a) => a.id === id);
  const addons = (all) => S.addons.filter((a) => all || a.active);
  const member = (id) => S.members.find((m) => m.id === id);
  const lead = (id) => S.leads.find((l) => l.id === id);
  const payment = (id) => S.payments.find((p) => p.id === id);
  // A message's own default, which depends on whether the gym offers free trials.
  const defMsg = (k) => (!S.rules.trials && NO_TRIAL_MSGS[k]) || DEFAULT_MSGS[k];
  const msg = (k) => (S.msgs[k] != null && S.msgs[k] !== '' ? S.msgs[k] : defMsg(k));

  // Savings on longer plans, measured against the monthly plan.
  function perMonthBase(list) {
    const pl = (list || plans()).filter((p) => p.price > 0);
    const m1 = pl.find((p) => p.months === 1);
    return m1 ? m1.price : 0;
  }
  const saving = (p, base) => { const b = base == null ? perMonthBase() : base; return b ? Math.max(0, b * p.months - p.price) : 0; };
  const lowestPrice = () => { const pl = plans().filter((p) => p.price > 0); return pl.length ? Math.min.apply(null, pl.map((p) => p.price)) : 0; };

  function search(q, list) {
    q = String(q || '').trim().toLowerCase();
    if (!q) return [];
    const d = digits(q);
    const hits = (list || S.members).filter((m) => m.name.toLowerCase().includes(q) || (d.length >= 3 && digits(m.phone).includes(d)) || m.id.toLowerCase() === q || (d && m.id === 'M' + d));
    const starts = (m) => (m.name.toLowerCase().startsWith(q) ? 0 : 1);
    return hits.sort((a, b) => starts(a) - starts(b) || a.name.localeCompare(b.name));
  }

  /* ---------- facts about one member ---------- */
  const fx = {
    last: (m) => (m.visits.length ? m.visits[m.visits.length - 1] : null),
    inToday: (m) => { const l = fx.last(m); return l != null && sod(l) === sod(Date.now()); },
    // Days since the last visit, counted from when they were added here. A pause doesn't count.
    absent(m) {
      const l = fx.last(m);
      let from = Math.max(l == null ? 0 : l, m.added || 0);
      if (m.frozen) from = Math.max(from, Math.min(m.frozen.until, Date.now()));
      return Math.max(0, diffDays(from, Date.now()));
    },
    left: (m) => diffDays(Date.now(), m.expiry),
    paused: (m) => { const d = sod(Date.now()); return !!(m.frozen && d >= m.frozen.from && d < m.frozen.until); },
    pauseUsed: (m) => (m.pauseYear === new Date().getFullYear() ? m.pauseUsed || 0 : 0),
    pauseLeft: (m) => Math.max(0, S.rules.pauseDays - fx.pauseUsed(m)),
    calledRecently: (m) => !!(m.contacted && diffDays(m.contacted, Date.now()) < 7),
    remindedRecently: (m) => !!(m.reminded && diffDays(m.reminded, Date.now()) < 3),
    nextBday(m) {
      const b = fromIso(m.dob);
      if (b == null) return null;
      const bd = new Date(b), t = sod(Date.now()), y = new Date(t).getFullYear();
      const n = new Date(y, bd.getMonth(), bd.getDate()).getTime();
      return n >= t ? n : new Date(y + 1, bd.getMonth(), bd.getDate()).getTime();
    },
    turning: (m) => new Date(fx.nextBday(m)).getFullYear() - new Date(fromIso(m.dob)).getFullYear(),
    status(m) {
      const l = fx.left(m);
      if (l < 0) return 'expired';
      if (fx.paused(m)) return 'paused';
      if (l <= S.rules.renewDays) return 'ending';
      if (fx.absent(m) >= S.rules.awayDays) return 'away';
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
    visitsSince: (m, days) => { const from = addDays(sod(Date.now()), -days + 1); return m.visits.filter((t) => t >= from).length; },
    visitsThisMonth: (m) => { const d = new Date(), from = new Date(d.getFullYear(), d.getMonth(), 1).getTime(); return m.visits.filter((t) => t >= from).length; },
    renewStart: (m) => (fx.left(m) >= 0 ? addDays(m.expiry, 1) : sod(Date.now())),
    // Money still to collect, and what it's for ("Quarterly plan, Personal training").
    due: (m) => m.dues.reduce((n, d) => n + d.amt, 0),
    dueFor: (m) => m.dues.map((d) => d.label).filter((l, i, a) => a.indexOf(l) === i).join(', '),
    askedDueRecently: (m) => !!(m.dueAsked && diffDays(m.dueAsked, Date.now()) < 3),
    ptLeft: (m) => (m.pt ? Math.max(0, m.pt.n - m.pt.used.length) : 0),
    ptToday: (m) => !!(m.pt && m.pt.used.some((t) => sod(t) === sod(Date.now()))),
  };

  /* ---------- the day's numbers and lists ---------- */
  function stats(st) {
    st = st || S;
    const R = st.rules, now = Date.now(), today = sod(now);
    const ms = st.members;
    const live = ms.filter((m) => fx.left(m) >= 0);
    const paused = live.filter(fx.paused);
    const away = live.filter((m) => !fx.paused(m) && fx.absent(m) >= R.awayDays).sort((a, b) => fx.absent(b) - fx.absent(a));
    const ending = ms.filter((m) => { const l = fx.left(m); return !fx.paused(m) && l <= R.renewDays && l >= -30; }).sort((a, b) => a.expiry - b.expiry);
    const todayLog = [];
    let total30 = 0;
    const from30 = addDays(today, -30);
    ms.forEach((m) => m.visits.forEach((t) => {
      if (sod(t) === today) todayLog.push({ m, t });
      else if (t >= from30) total30++;
    }));
    todayLog.sort((a, b) => b.t - a.t);
    const newLeads = st.leads.filter((l) => l.stage === 'new').sort((a, b) => b.t - a.t);
    const trialsToday = st.leads.filter((l) => l.stage === 'trial' && l.trialAt && sod(l.trialAt) === today).sort((a, b) => a.trialAt - b.trialAt);
    const bdays = live.filter((m) => m.dob).map((m) => ({ m, t: fx.nextBday(m) })).filter((x) => x.t != null && diffDays(today, x.t) <= 6).sort((a, b) => a.t - b.t);
    const counts = { all: ms.length, active: 0, ending: 0, expired: 0, away: 0, paused: 0 };
    ms.forEach((m) => { counts[fx.status(m)]++; });
    const d = new Date(today);
    // Money to collect, biggest first.
    const dues = ms.filter((m) => fx.due(m) > 0).sort((a, b) => fx.due(b) - fx.due(a));
    // Members whose plan ended 1 to 6 months ago: worth inviting back.
    const winback = ms.filter((m) => { const l = fx.left(m); return l < -30 && l >= -180 && !(m.wb && diffDays(m.wb, now) < 60); }).sort((a, b) => b.expiry - a.expiry);
    // Training packs used up in the last month, so the next pack can be offered.
    const ptDone = ms.filter((m) => m.pt && m.pt.used.length && fx.ptLeft(m) === 0 && !m.pt.seen && diffDays(m.pt.used[m.pt.used.length - 1], now) <= 30);
    // Happy regulars to ask for a Google review: here 8+ times in 30 days, members for a month or more.
    const toReview = st.gym.review ? live.filter((m) => !m.asked && !fx.paused(m) && fx.visitsSince(m, 30) >= 8 && diffDays(m.joined, now) >= 30)
      .sort((a, b) => fx.visitsSince(b, 30) - fx.visitsSince(a, 30)) : [];
    // The most regular members over the last 30 days.
    const top = ms.map((m) => ({ m, n: fx.visitsSince(m, 30) })).filter((x) => x.n >= 4).sort((a, b) => b.n - a.n || a.m.name.localeCompare(b.m.name)).slice(0, 5);
    return {
      now, today, live, paused, away, ending, todayLog, total30, newLeads, trialsToday, bdays, counts,
      toCall: away.filter((m) => !fx.calledRecently(m)),
      toRemind: ending.filter((m) => !fx.remindedRecently(m)),
      toReply: newLeads.filter((l) => !l.contacted || diffDays(l.contacted, now) >= 2),
      toWish: bdays.filter((x) => x.m.wished !== new Date(x.t).getFullYear()),
      dues, dueTotal: dues.reduce((n, m) => n + fx.due(m), 0), toCollect: dues.filter((m) => !fx.askedDueRecently(m)),
      winback, ptDone, toReview, top,
      month: moneyFor(st, d.getFullYear(), d.getMonth()),
    };
  }

  /* ---------- money ---------- */
  function moneyFor(st, y, mo) {
    st = st || S;
    const from = new Date(y, mo, 1).getTime(), to = new Date(y, mo + 1, 1).getTime();
    const list = st.payments.filter((p) => p.t >= from && p.t < to).sort((a, b) => b.t - a.t);
    const by = { cash: 0, upi: 0, card: 0, bank: 0 }, kinds = { plan: 0, addon: 0, other: 0 };
    let total = 0;
    list.forEach((p) => { total += p.amount; by[p.method] = (by[p.method] || 0) + p.amount; kinds[p.kind] = (kinds[p.kind] || 0) + p.amount; });
    // What the gym spent, and what's left: money in minus expenses.
    const exList = (st.expenses || []).filter((x) => x.t >= from && x.t < to).sort((a, b) => b.t - a.t);
    const cats = {};
    let spent = 0;
    exList.forEach((x) => { spent += x.amount; cats[x.cat] = (cats[x.cat] || 0) + x.amount; });
    return { y, m: mo, from, total, count: list.length, by, kinds, list, spent, cats, exList, profit: total - spent, pt: ptShare(st, from, to) };
  }
  // Each coach's share of the training sessions done between two times: { Ravi: { n: 14, amt: 2800 } }.
  function ptShare(st, from, to) {
    const out = {};
    st.members.forEach((m) => [m.pt].concat(m.ptLog || []).forEach((k) => {
      if (!k || !k.n || !k.used) return;
      const per = k.price / k.n * (k.share || 0) / 100;
      k.used.forEach((t) => {
        if (t < from || t >= to) return;
        const c = k.coach || 'Trainer', o = out[c] || (out[c] = { n: 0, amt: 0 });
        o.n++; o.amt += per;
      });
    }));
    Object.keys(out).forEach((c) => { out[c].amt = Math.round(out[c].amt); });
    return out;
  }
  function monthsBack(st, y, mo, n) {
    const out = [];
    for (let i = n - 1; i >= 0; i--) {
      const d = new Date(y, mo - i, 1), x = moneyFor(st, d.getFullYear(), d.getMonth());
      out.push({ y: d.getFullYear(), m: d.getMonth(), label: d.toLocaleDateString('en-IN', { month: 'short' }), total: x.total, plan: x.kinds.plan, addon: x.kinds.addon + x.kinds.other, spent: x.spent });
    }
    return out;
  }
  // A month as a cash book: money in and money out, oldest first.
  function csv(y, mo) {
    const d = moneyFor(S, y, mo);
    const q = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const rows = [['Date', 'Time', 'Name', 'Member ID', 'For', 'Paid by', 'Money in (Rs)', 'Money out (Rs)', 'Note']];
    const all = d.list.map((p) => ({ t: p.t, r: [iso(p.t), hhmm(p.t), p.name, p.mid, p.label, METHODS[p.method] || p.method, p.amount, '', p.note] }))
      .concat(d.exList.map((x) => ({ t: x.t, r: [iso(x.t), hhmm(x.t), '', '', EXP_CATS[x.cat] || x.cat, METHODS[x.method] || x.method, '', x.amount, x.note] })))
      .sort((a, b) => a.t - b.t);
    all.forEach((x) => rows.push(x.r));
    rows.push([], ['', '', '', '', 'Total', '', d.total, d.spent, ''], ['', '', '', '', 'Left after expenses', '', d.profit, '', '']);
    return rows.map((r) => r.map(q).join(',')).join('\r\n');
  }

  /* ---------- members ---------- */
  function addPayment(o) {
    const m = o.mid ? member(o.mid) : null;
    const p = {
      id: 'R' + S.seq.r++, t: o.t || Date.now(), mid: o.mid || '', name: m ? m.name : o.name || '',
      kind: o.kind || 'other', item: o.item || '', label: String(o.label || 'Payment').trim(),
      amount: Math.max(0, int(o.amount) || 0), method: METHODS[o.method] ? o.method : 'cash', note: String(o.note || '').trim(),
    };
    // For the bill: the dates a plan payment covers.
    if (o.from && o.to) { p.from = o.from; p.to = o.to; }
    S.payments.push(p);
    return p;
  }
  // For the bill: what the member still has to pay, once this payment is in.
  const dueAfter = (pay, m) => { if (pay && m) pay.due = fx.due(m); };
  /* A bill's number, given the first time a bill is made for a payment: letters from the gym's name and a number
     that counts up (SF-0001, SF-0002…). Payments made together (one collection of dues) share one bill.
     Returns { no, pays }, or null. */
  function billPrefix() {
    const w = String(S.gym.name || '').replace(/['’]/g, '').split(/[^A-Za-z0-9]+/).filter(Boolean);
    return ((w.length > 1 ? w.slice(0, 3).map((x) => x[0]).join('') : (w[0] || '').slice(0, 3)) || 'GYM').toUpperCase();
  }
  function billFor(id) {
    const p = payment(id);
    if (!p) return null;
    if (!p.bn) {
      const bn = billPrefix() + '-' + String(S.seq.b++).padStart(4, '0');
      S.payments.forEach((x) => { if (x === p || (p.grp && x.grp === p.grp && !x.bn)) x.bn = bn; });
      save();
    }
    return { no: p.bn, pays: S.payments.filter((x) => x.bn === p.bn).sort((a, b) => a.t - b.t || (+a.id.slice(1) || 0) - (+b.id.slice(1) || 0)) };
  }
  // A payment dated today keeps the time; an earlier date is filed at noon that day.
  const payTime = (day) => (day == null || sod(day) === sod(Date.now()) ? Date.now() : sod(day) + 12 * 36e5);
  // Part of a price left to pay later.
  function addDue(m, amt, kind, label) {
    amt = Math.max(0, int(amt) || 0);
    if (!amt) return;
    m.dues.push({ t: Date.now(), amt, kind: kind === 'addon' ? 'addon' : 'plan', label: String(label || 'Plan') });
    m.dueAsked = null;
  }

  // o.ref: the member who referred them. With the reward on, both get free days (Settings → Refer a friend).
  function addMember(o) {
    const p = plan(o.planId) || plans()[0];
    const start = o.start != null ? sod(o.start) : sod(Date.now());
    const by = o.ref ? member(o.ref) : null, R = S.rules;
    const l = o.leadId ? lead(o.leadId) : null;
    const m = {
      id: 'M' + S.seq.m++, name: tidyName(o.name), phone: cleanPhone(o.phone),
      plan: p.id, planName: p.name, joined: Math.min(start, sod(Date.now())), added: Date.now(),
      start, expiry: endFor(start, p.months), visits: [],
      dob: o.dob || '', goal: o.goal || '', notes: String(o.notes || '').trim(),
      contacted: null, reminded: null, wished: null, frozen: null, pauseUsed: 0, pauseYear: 0, addons: [],
      ref: by ? by.id : '', refs: [], bonus: 0, body: cleanBody(o.body) || (l && l.body) || null,
      dues: [], pt: null, ptLog: [], wo: '', wb: null, asked: null, dueAsked: null, sk: rand(16), so: '',
    };
    if (by && R.friendDays > 0) { m.bonus = R.friendDays; m.expiry = addDays(m.expiry, R.friendDays); }
    S.members.push(m);
    let pay = null, reward = null;
    if (o.pay) {
      pay = addPayment({ mid: m.id, kind: 'plan', item: p.id, label: p.name + ' plan', amount: o.amount, method: o.method, note: o.note, t: payTime(o.payDay), from: m.start, to: m.expiry });
      if (o.due > 0) addDue(m, o.due, 'plan', p.name + ' plan');
      dueAfter(pay, m);
    }
    if (l) { l.stage = 'joined'; l.mid = m.id; }
    if (by) {
      const days = Math.max(0, R.referDays);
      // An ended plan gets its free days from today, so the reward is never lost.
      if (days) by.expiry = addDays(fx.left(by) >= 0 ? by.expiry : addDays(sod(Date.now()), -1), days);
      by.refs.push({ id: m.id, t: Date.now(), d: days });
      reward = { m: by, days, bonus: m.bonus };
    }
    save(); keep();
    return { m, pay, reward };
  }
  function updateMember(id, o) {
    const m = member(id);
    if (!m) return null;
    ['name', 'phone', 'dob', 'goal', 'notes'].forEach((k) => { if (o[k] != null) m[k] = String(o[k]).trim(); });
    if (o.name != null) m.name = tidyName(m.name);
    if (o.phone != null) m.phone = cleanPhone(m.phone);
    if (o.planId && plan(o.planId)) { m.plan = o.planId; m.planName = plan(o.planId).name; }
    if (o.start != null) m.start = sod(o.start);
    if (o.expiry != null) m.expiry = sod(o.expiry);
    save();
    return m;
  }
  function deleteMember(id) {
    const m = member(id);
    S.members = S.members.filter((x) => x.id !== id);
    // Their secret code is removed from Gymzaro online too, so they can't check in any more.
    if (m && m.so && S.online && !S.online.del.includes(id)) S.online.del.push(id);
    save();
  }
  // Save a goal plan on a member; their goal in the profile follows it.
  const GOAL_OF = { lose: ['Weight loss'], gain: ['Muscle gain', 'Strength'], fit: ['General fitness', 'Yoga & mobility', 'Sports'] };
  function setBody(id, v) {
    const m = member(id), b = cleanBody(v);
    if (!m || !b) return null;
    b.at = iso(Date.now());
    m.body = b;
    if (!GOAL_OF[b.g].includes(m.goal)) m.goal = GOAL_OF[b.g][0];
    save();
    return b;
  }
  function setLeadBody(id, v) {
    const l = lead(id), b = cleanBody(v);
    if (!l || !b) return null;
    b.at = iso(Date.now());
    l.body = b;
    save();
    return b;
  }

  function checkIn(id, force) {
    const m = member(id);
    if (!m) return { ok: false, why: 'missing' };
    if (fx.inToday(m)) return { ok: false, why: 'already', m };
    if (fx.left(m) < 0 && !force) return { ok: false, why: 'expired', m };
    const resumed = fx.paused(m) ? resume(id) : null;
    m.visits.push(Date.now());
    m.contacted = null;
    save();
    return { ok: true, m, resumed, week: fx.visitsSince(m, 7) };
  }
  function undoCheckIn(id) {
    const m = member(id);
    if (!m || !fx.inToday(m)) return false;
    m.visits.pop();
    save();
    return true;
  }

  // o: { planId, start, amount, method, note, day, due }
  function renew(id, o) {
    const m = member(id), p = plan(o.planId);
    if (!m || !p) return null;
    const start = o.start != null ? sod(o.start) : fx.renewStart(m);
    m.plan = p.id; m.planName = p.name; m.start = start; m.expiry = endFor(start, p.months);
    m.reminded = null; m.wb = null;
    const pay = addPayment({ mid: m.id, kind: 'plan', item: p.id, label: p.name + ' plan', amount: o.amount, method: o.method, note: o.note, t: payTime(o.day), from: m.start, to: m.expiry });
    if (o.due > 0) addDue(m, o.due, 'plan', p.name + ' plan');
    dueAfter(pay, m);
    save();
    return pay;
  }
  function sell(id, addonId, o) {
    const m = member(id), a = addon(addonId);
    if (!m || !a) return null;
    if (!m.addons.includes(a.id)) m.addons.push(a.id);
    const pay = addPayment({ mid: m.id, kind: 'addon', item: a.id, label: a.name, amount: o.amount, method: o.method, note: o.note, t: payTime(o.day) });
    if (o.due > 0) addDue(m, o.due, 'addon', a.name);
    dueAfter(pay, m);
    save();
    return pay;
  }
  /* Collecting money still to pay. It clears the oldest amounts first, and each part is saved as a payment
     for what it was owed on ("Balance: Quarterly plan"), so Money shows it under the right type. */
  function collectDue(id, o) {
    const m = member(id);
    if (!m) return null;
    let left = Math.min(fx.due(m), Math.max(0, int(o.amount) || 0));
    const t = payTime(o.day), pays = [];
    while (left > 0 && m.dues.length) {
      const d = m.dues[0], take = Math.min(left, d.amt);
      pays.push(addPayment({ mid: id, kind: d.kind, label: 'Balance: ' + d.label, amount: take, method: o.method, note: o.note, t }));
      d.amt -= take; left -= take;
      if (d.amt <= 0) m.dues.shift();
    }
    pays.forEach((p) => { dueAfter(p, m); if (pays.length > 1) p.grp = pays[0].id; });
    m.dueAsked = null;
    save();
    return { pays, total: pays.reduce((n, p) => n + p.amount, 0), left: fx.due(m) };
  }
  function clearDue(id) { const m = member(id); if (m) { m.dues = []; m.dueAsked = null; save(); } }
  function setDueAsked(id, on) { const m = member(id); if (m) { m.dueAsked = on === false ? null : Date.now(); save(); } }

  /* ---------- personal training packs ----------
     o: { n, coach, price, share, pay, amount, method, note, day, due }. A new pack moves the old one to the history,
     where its sessions still count towards the coach's share. */
  function startPT(id, o) {
    const m = member(id);
    if (!m) return null;
    if (m.pt) { m.ptLog.unshift(m.pt); m.ptLog = m.ptLog.slice(0, 12); }
    m.pt = cleanPT({ n: o.n, coach: tidyName(o.coach), price: o.price, share: o.share, used: [], t: Date.now() });
    let pay = null;
    if (o.pay) {
      const a = S.addons.find((x) => x.cat === 'training' && /personal|pt\b/i.test(x.name));
      pay = addPayment({ mid: id, kind: 'addon', item: a ? a.id : '', label: 'Personal training, ' + m.pt.n + ' sessions', amount: o.amount, method: o.method, note: o.note, t: payTime(o.day) });
      if (o.due > 0) addDue(m, o.due, 'addon', 'Personal training');
      dueAfter(pay, m);
    }
    save(); keep();
    return { m, pay };
  }
  // A session done today. Returns the sessions left, or null.
  function ptSession(id) {
    const m = member(id);
    if (!m || !m.pt || fx.ptLeft(m) <= 0) return null;
    m.pt.used.push(Date.now());
    save();
    return fx.ptLeft(m);
  }
  function undoPtSession(id) {
    const m = member(id);
    if (!m || !m.pt || !m.pt.used.length) return false;
    m.pt.used.pop(); m.pt.seen = false;
    save();
    return true;
  }
  function ptSeen(id, on) { const m = member(id); if (m && m.pt) { m.pt.seen = on !== false; save(); } }
  // Stop a pack early: what's done stays in the history.
  function endPT(id) {
    const m = member(id);
    if (!m || !m.pt) return;
    if (m.pt.used.length) { m.ptLog.unshift(m.pt); m.ptLog = m.ptLog.slice(0, 12); }
    m.pt = null;
    save();
  }
  // Coach names used before, for suggestions.
  function coaches() {
    const n = {};
    S.members.forEach((m) => [m.pt].concat(m.ptLog).forEach((k) => { if (k && k.coach) n[k.coach] = (n[k.coach] || 0) + 1; }));
    S.classes.forEach((c) => { if (c.coach) n[c.coach] = (n[c.coach] || 0) + 1; });
    return Object.keys(n).sort((a, b) => n[b] - n[a] || a.localeCompare(b));
  }
  // The trainer's usual share and price, from their last pack.
  function lastPT(coach) {
    let best = null;
    S.members.forEach((m) => [m.pt].concat(m.ptLog).forEach((k) => { if (k && (!coach || k.coach === coach) && (!best || k.t > best.t)) best = k; }));
    return best;
  }

  /* ---------- workout plans, win-back and reviews ---------- */
  function setWorkout(id, wo) { const m = member(id); if (m) { m.wo = String(wo || ''); save(); } }
  function setWinback(id, on) { const m = member(id); if (m) { m.wb = on === false ? null : Date.now(); save(); } }
  function setAsked(id, on) { const m = member(id); if (m) { m.asked = on === false ? null : Date.now(); save(); } }

  /* ---------- expenses ---------- */
  const expense = (id) => S.expenses.find((x) => x.id === id);
  // o: { id, cat, amount, method, note, day }
  function saveExpense(o) {
    let x = o.id && expense(o.id);
    if (!x) { x = { id: 'X' + S.seq.x++, t: payTime(o.day) }; S.expenses.push(x); }
    else if (o.day != null && sod(o.day) !== sod(x.t)) x.t = payTime(o.day);
    x.cat = EXP_CATS[o.cat] ? o.cat : 'other';
    x.amount = Math.max(0, int(o.amount) || 0);
    x.method = METHODS[o.method] ? o.method : 'cash';
    x.note = String(o.note || '').trim();
    save(); keep();
    return x;
  }
  function deleteExpense(id) { S.expenses = S.expenses.filter((x) => x.id !== id); save(); }

  /* ---------- class timetable ---------- */
  const klass = (id) => S.classes.find((c) => c.id === id);
  const byTime = (a, b) => a.time.localeCompare(b.time) || a.name.localeCompare(b.name);
  const classesOn = (day, list) => (list || S.classes).filter((c) => c.days.includes(day)).sort(byTime);
  function saveClass(o) {
    const c = cleanClass(Object.assign({}, o, { id: o.id || 'c' + S.seq.c, name: String(o.name || '').trim().replace(/\s+/g, ' '), coach: tidyName(o.coach) }));
    if (!c) return null;
    const i = S.classes.findIndex((x) => x.id === c.id);
    if (i >= 0) S.classes[i] = c; else { S.classes.push(c); S.seq.c++; }
    save();
    return c;
  }
  function deleteClass(id) { S.classes = S.classes.filter((c) => c.id !== id); save(); }
  function otherPayment(id, o) {
    const pay = addPayment({ mid: id, kind: 'other', label: o.label, amount: o.amount, method: o.method, note: o.note, t: payTime(o.day) });
    dueAfter(pay, member(id));
    save();
    return pay;
  }
  function updatePayment(id, o) {
    const p = payment(id);
    if (!p) return null;
    if (o.amount != null) p.amount = Math.max(0, int(o.amount) || 0);
    if (o.method && METHODS[o.method]) p.method = o.method;
    if (o.label != null && String(o.label).trim()) p.label = String(o.label).trim();
    if (o.note != null) p.note = String(o.note).trim();
    if (o.day != null && sod(o.day) !== sod(p.t)) p.t = payTime(o.day);
    save();
    return p;
  }
  function deletePayment(id) { S.payments = S.payments.filter((p) => p.id !== id); save(); }

  function setContacted(id, on) { const m = member(id); if (m) { m.contacted = on ? Date.now() : null; save(); } }
  function setReminded(id, on) { const m = member(id); if (m) { m.reminded = on === false ? null : Date.now(); save(); } }
  function setWished(id, year) { const m = member(id); if (m) { m.wished = year; save(); } }

  /* Pausing moves the end date by the same number of days. Ending early gives unused days back. */
  function pause(id, days) {
    const m = member(id);
    if (!m || fx.left(m) < 0 || fx.paused(m) || days < 1 || days > fx.pauseLeft(m)) return null;
    const from = sod(Date.now()), y = new Date().getFullYear();
    if (m.pauseYear !== y) { m.pauseYear = y; m.pauseUsed = 0; }
    m.frozen = { from, until: addDays(from, days) };
    m.pauseUsed += days;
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

  /* ---------- enquiries ---------- */
  function addLead(o) {
    const l = { id: 'E' + S.seq.e++, name: tidyName(o.name), phone: cleanPhone(o.phone), source: o.source || 'Walk-in', note: String(o.note || '').trim(), t: Date.now(), stage: 'new', contacted: null, trialAt: null, mid: null, ref: o.ref && member(o.ref) ? o.ref : '', body: null };
    S.leads.unshift(l);
    save(); keep();
    return l;
  }
  function updateLead(id, o) {
    const l = lead(id);
    if (!l) return null;
    ['name', 'phone', 'source', 'note'].forEach((k) => { if (o[k] != null) l[k] = String(o[k]).trim(); });
    if (o.name != null) l.name = tidyName(l.name);
    if (o.phone != null) l.phone = cleanPhone(l.phone);
    if (o.ref != null) l.ref = o.ref && member(o.ref) ? o.ref : '';
    save();
    return l;
  }
  function leadContacted(id) { const l = lead(id); if (l) { l.contacted = Date.now(); save(); } }
  function bookTrial(id, ts) { const l = lead(id); if (l) { l.stage = 'trial'; l.trialAt = ts; save(); } }
  function setLeadStage(id, stage) { const l = lead(id); if (l) { l.stage = stage; if (stage === 'new') l.trialAt = null; save(); } }
  function deleteLead(id) { S.leads = S.leads.filter((l) => l.id !== id); save(); }

  /* ---------- setup and settings ---------- */
  function makeCode(name) {
    const base = String(name || 'GYM').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8) || 'GYM';
    return base + Math.floor(10 + Math.random() * 90);
  }
  // o: { gym: {name, area, phone, upi, hrs, open, close, open2, close2, sun}, plans: [...], pin }
  function setup(o) {
    const s = blank();
    Object.assign(s.gym, o.gym || {});
    s.gym.name = String(s.gym.name || '').trim().replace(/\s+/g, ' ');
    s.gym.phone = cleanPhone(s.gym.phone);
    s.gym.code = makeCode(s.gym.name);
    if (Array.isArray(o.plans) && o.plans.length) {
      s.plans = o.plans.map((p, i) => ({ id: 'p' + (i + 1), name: String(p.name).trim(), months: Math.max(1, int(p.months) || 1), price: Math.max(0, int(p.price) || 0), active: p.active !== false }));
      s.seq.p = s.plans.length + 1;
    }
    s.pin = o.pin || '';
    s.rules.trials = !!o.trials;
    s.qr = newQr();
    s.setup = true;
    S = s;
    save(); keep();
  }
  // o: { upi, pay: { upi, qr, bank, desk, holder, account, ifsc, bankName, deskNote } }
  function savePay(o) {
    if (o.upi != null) S.gym.upi = String(o.upi).trim();
    S.gym.pay = cleanPay(Object.assign({}, S.gym.pay, o.pay || {}));
    save();
  }
  function saveGym(o) {
    ['name', 'area', 'phone', 'upi', 'hrs', 'open', 'close', 'open2', 'close2', 'sun', 'review'].forEach((k) => { if (o[k] != null) S.gym[k] = String(o[k]).trim(); });
    S.gym.name = S.gym.name.replace(/\s+/g, ' ');
    S.gym.phone = cleanPhone(S.gym.phone);
    if (!S.gym.code) S.gym.code = makeCode(S.gym.name);
    save();
  }
  function savePlan(o) {
    let p = o.id && plan(o.id);
    if (!p) { p = { id: 'p' + S.seq.p++, active: true }; S.plans.push(p); }
    p.name = String(o.name).trim();
    p.months = Math.min(36, Math.max(1, int(o.months) || 1));
    p.price = Math.max(0, int(o.price) || 0);
    if (o.active != null) p.active = !!o.active;
    // Members on this plan show its new name.
    S.members.forEach((m) => { if (m.plan === p.id) m.planName = p.name; });
    save();
    return p;
  }
  function deletePlan(id) { S.plans = S.plans.filter((p) => p.id !== id); save(); }
  function setPlanActive(id, on) { const p = plan(id); if (p) { p.active = !!on; save(); } }
  function saveAddon(o) {
    let a = o.id && addon(o.id);
    if (!a) { a = { id: 'a' + S.seq.a++, active: true }; S.addons.push(a); }
    a.name = String(o.name).trim();
    a.cat = CATS[o.cat] ? o.cat : 'other';
    a.unit = UNITS[o.unit] != null ? o.unit : 'once';
    a.price = Math.max(0, int(o.price) || 0);
    a.blurb = String(o.blurb || '').trim();
    if (o.active != null) a.active = !!o.active;
    save();
    return a;
  }
  function deleteAddon(id) { S.addons = S.addons.filter((a) => a.id !== id); save(); }
  function setAddonActive(id, on) { const a = addon(id); if (a) { a.active = !!on; save(); } }
  // Only the rules given are changed; an empty box keeps the old value.
  function saveRules(o) {
    const lim = (k, lo, hi) => {
      if (o[k] == null || String(o[k]).trim() === '') return;
      const n = int(o[k]);
      if (isFinite(n)) S.rules[k] = Math.min(hi, Math.max(lo, n));
    };
    lim('awayDays', 3, 60); lim('renewDays', 1, 30); lim('pauseDays', 0, 120); lim('referDays', 0, 60); lim('friendDays', 0, 60);
    if (o.memberPause != null) S.rules.memberPause = !!o.memberPause;
    if (o.trials != null) S.rules.trials = !!o.trials;
    save();
  }
  function saveMsg(k, text) {
    if (!DEFAULT_MSGS[k]) return;
    if (text == null || String(text).trim() === '' || String(text).trim() === defMsg(k)) delete S.msgs[k];
    else S.msgs[k] = String(text).trim();
    save();
  }
  function setPin(pin) { S.pin = pin || ''; save(); }

  /* ---------- the gym's Gymzaro plan ----------
     Kept apart from the gym's data (see js/plan.js), so "Start again" keeps it, and copied into backups, so a
     restored backup on a new phone or laptop keeps the same plan. */
  const PLAN_KEY = 'gymzaro-plan-v1';
  function planGet() {
    try { const o = JSON.parse(localStorage.getItem(PLAN_KEY)); return o && typeof o === 'object' && goodCode(o.code, 20) ? o : null; } catch (e) { return null; }
  }
  function planPut(o) {
    let ok = true;
    try { if (o) localStorage.setItem(PLAN_KEY, JSON.stringify(o)); else localStorage.removeItem(PLAN_KEY); } catch (e) { ok = false; }
    // Owner login keeps part of the plan online too (js/sync.js), so it hears of the change.
    try { window.dispatchEvent(new Event('gymzaro-saved')); } catch (e) { /* ignore */ }
    return ok;
  }

  /* ---------- owner login (js/sync.js) ----------
     S.sync is this phone's note of the gym's online copy. It's saved with the data, in the same write, so the two
     always match; it's left out of backups. sync.js changes the data only through syncApply. */
  function syncApply(fn) {
    fn(S);
    madeCodes = false;
    S = upgrade(S);
    save();
  }
  function syncSet(o) { if (o) S.sync = o; else delete S.sync; save(); }
  const syncSave = () => save();

  /* ---------- backup ---------- */
  function markBackup() { S.backupAt = Date.now(); save(); }
  function exportData() {
    const data = Object.assign({}, S);
    delete data.sync;
    const o = { app: 'Gymzaro', saved: new Date().toISOString(), data };
    const plan = S.example ? null : planGet();
    if (plan) o.plan = plan;
    return JSON.stringify(o);
  }
  // What's in a backup file, before it's restored: { ok, name, members, saved } or { ok: false, why }.
  function checkBackup(text) {
    let o = null;
    try { o = JSON.parse(text); } catch (e) { /* not a backup */ }
    const s = o && o.data ? o.data : o;
    if (!looksLikeState(s)) return { ok: false, why: 'This file isn’t a Gymzaro backup.' };
    const t = Date.parse(o.saved || '');
    return { ok: true, name: String(s.gym.name || '').trim(), members: s.members.length, saved: isNaN(t) ? null : t };
  }
  /* With owner login on, keepSync keeps this phone's note of the online copy, so the restored data then replaces
     the online copy as well (only what differs is sent). */
  function importData(text, keepSync) {
    let o;
    try { o = JSON.parse(text); } catch (e) { return { ok: false, why: 'This file isn’t a Gymzaro backup.' }; }
    const s = o && o.data ? o.data : o;
    if (!looksLikeState(s)) return { ok: false, why: 'This file isn’t a Gymzaro backup.' };
    const sy = S.sync;
    S = upgrade(s);
    if (keepSync && sy) S.sync = sy; else delete S.sync;
    S.setup = true;
    // The file is itself a backup, so its date is this gym's last backup.
    const at = Date.parse((o && o.saved) || '');
    if (!isNaN(at) && at <= Date.now() + 864e5 && !(S.backupAt > at)) S.backupAt = at;
    if (!S.gym.code) S.gym.code = makeCode(S.gym.name);
    if (!S.qr) S.qr = newQr();
    // The backup's Gymzaro plan comes with it. A backup made before there was one keeps this device's.
    if (o && o.plan && typeof o.plan === 'object' && goodCode(o.plan.code, 20)) planPut(o.plan);
    save(); keep();
    return { ok: true, members: S.members.length };
  }
  function wipe() {
    S = blank();
    try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
  }

  /* ---------- opening hours ----------
     A gym opens once a day (open to close), or in the morning and again in the evening (open–close and open2–close2),
     or 24 hours (hrs '24'). On Sunday it keeps the same timings, opens only in the morning (sun 'am') or is closed (sun 'off').
     Links carry the timings in short: o, c, o2, c2, h ('24') and su ('am' or 'off'). */
  function hoursLink(g) {
    if (g.hrs === '24') return g.sun === 'off' ? { h: '24', su: 'off' } : { h: '24' };
    const o = { o: g.open, c: g.close };
    if (g.hrs === 'two' && g.open2 && g.close2) { o.o2 = g.open2; o.c2 = g.close2; }
    if (g.sun === 'off' || (g.sun === 'am' && o.o2)) o.su = g.sun;
    return o;
  }
  const gymHours = () => hoursLink(S.gym);
  const toMin = (s) => { const x = /^(\d{1,2}):(\d{2})$/.exec(s || ''); return x && +x[1] < 24 && +x[2] < 60 ? +x[1] * 60 + +x[2] : null; };
  const fromMin = (m) => pad(Math.floor(m / 60) % 24) + ':' + pad(m % 60);
  // When the gym is open on a day of the week (0 is Sunday), as [from, to] in minutes after midnight.
  // A time that ends after midnight has a "to" above 1440.
  function slots(h, day) {
    if (!h || (h.su === 'off' && day === 0)) return [];
    if (h.h === '24') return [[0, 1440]];
    const out = [], add = (a, b) => { if (a != null && b != null && a !== b) out.push([a, b < a ? b + 1440 : b]); };
    add(toMin(h.o), toMin(h.c));
    if (!(h.su === 'am' && day === 0)) add(toMin(h.o2), toMin(h.c2));
    return out;
  }
  const hasHours = (h) => [0, 1, 2, 3, 4, 5, 6].some((d) => slots(h, d).length > 0);
  // Is the gym open at this minute of this day? A late-night time from the day before counts too.
  const openAt = (h, day, min) => slots(h, day).some((s) => min >= s[0] && min < s[1]) || slots(h, (day + 6) % 7).some((s) => s[1] > 1440 && min + 1440 < s[1]);
  // Open right now? { on, until, all } while open, or { on: false, at, days } for the next opening (days from today).
  function openInfo(h, t) {
    if (!hasHours(h)) return null;
    const d = new Date(t || Date.now()), day = d.getDay(), n = d.getHours() * 60 + d.getMinutes();
    for (const s of slots(h, (day + 6) % 7)) if (s[1] > 1440 && n + 1440 < s[1]) return { on: true, until: s[1] - 1440 };
    const today = slots(h, day);
    for (const s of today) if (n >= s[0] && n < s[1]) return { on: true, until: s[1] % 1440, all: h.h === '24' && slots(h, (day + 1) % 7).length > 0 };
    for (const s of today) if (s[0] > n) return { on: false, at: s[0], days: 0 };
    for (let k = 1; k <= 7; k++) { const sl = slots(h, (day + k) % 7); if (sl.length) return { on: false, at: sl[0][0], days: k }; }
    return null;
  }

  /* ---------- the member's link ----------
     Without an online database, the member's app gets what it needs from their personal link:
     gym details, prices and their own plan dates, packed into the part of the address after #.
     The gym sends a fresh link (for example with the receipt) whenever the plan changes. */
  const appUrl = () => String(location.href).split('#')[0];
  // Classes in a short form: [name, days as bits (1 is Sunday, 2 Monday…), 'HH:MM', minutes, coach].
  const packClasses = () => S.classes.slice().sort(byTime).map((c) => [c.name, c.days.reduce((b, x) => b | (1 << x), 0), c.time, c.mins, c.coach]);
  /* How to pay, for the member's link: u (the UPI ID, when a UPI app is shown), qr (the text of the gym's own QR,
     when the QR is shown), pm [UPI app, QR, bank, desk] as 1 or 0, bk [name, account, IFSC, bank] when bank
     transfer is shown, and dn, the note for the desk. */
  function payLink(g) {
    if (S.example) return { pm: [0, 0, 0, 1] };
    const w = payWays(g), p = g.pay, o = { pm: [w.upi, w.qr, w.bank, w.desk].map(Number) };
    if (w.upi) o.u = g.upi;
    if (w.qr) o.qr = payQrText(p.qrText);
    if (w.bank) o.bk = [p.holder, p.account, p.ifsc, p.bankName];
    if (w.desk && p.deskNote) o.dn = p.deskNote;
    return o;
  }
  function passData(id) {
    const m = member(id);
    if (!m) return null;
    const g = S.gym;
    const d = {
      v: 1, x: S.example ? 1 : 0, t: iso(Date.now()),
      g: Object.assign({ n: g.name, a: g.area, p: waNum(g.phone), u: '', k: g.code }, hoursLink(g), payLink(g)),
      // k: their secret code, which lets their app check them in by scanning the gym's QR.
      m: { i: m.id, n: m.name, p: m.planName, s: iso(m.start), e: iso(m.expiry), z: fx.paused(m) ? iso(m.frozen.until) : '', k: m.sk || '' },
      p: plans().filter((p) => p.price > 0).map((p) => [p.name, p.months, p.price]),
      a: addons().map((a) => [a.name, a.price, a.unit, a.cat, a.blurb || '']),
      z: S.rules.memberPause ? fx.pauseLeft(m) : 0,
      // Visits this month and in all.
      vt: [fx.visitsThisMonth(m), m.visits.length],
    };
    // The goal plan the gym made for them, and the refer-a-friend reward with their own referrals so far.
    if (m.body) d.q = m.body;
    const R = S.rules;
    if (R.referDays > 0 || R.friendDays > 0) d.r = [R.referDays, R.friendDays, m.refs.length, m.refs.reduce((n, x) => n + (x.d || 0), 0)];
    // Money still to pay, training sessions left, the workout plan their trainer chose, classes and the review link.
    const due = fx.due(m);
    if (due > 0) d.du = [due, fx.dueFor(m).slice(0, 40)];
    if (m.pt) d.pt = [fx.ptLeft(m), m.pt.n, m.pt.coach];
    if (m.wo) d.wo = m.wo;
    if (S.classes.length) d.cl = packClasses();
    if (g.review) d.rv = g.review;
    if (S.rules.trials) d.tr = 1;
    // Keep the link a sensible length: drop the extras' descriptions, then the class coaches, then the classes.
    if (encode(d).length > 1800) d.a.forEach((a) => { a[4] = ''; });
    if (d.cl && encode(d).length > 1800) d.cl.forEach((c) => { c[4] = ''; });
    if (d.cl && encode(d).length > 2000) delete d.cl;
    return d;
  }
  // The gym's own page (#gym=…): prices, timings and classes for anyone, with a way to ask about joining.
  // tr: 1 when the gym offers free trials, so the page asks people to book one.
  function pageData() {
    const g = S.gym;
    const d = {
      v: 1, x: S.example ? 1 : 0, t: iso(Date.now()),
      g: Object.assign({ n: g.name, a: g.area, p: waNum(g.phone), k: g.code }, hoursLink(g)),
      p: plans().filter((p) => p.price > 0).map((p) => [p.name, p.months, p.price]),
      a: addons().map((a) => [a.name, a.price, a.unit, a.cat, a.blurb || '']),
      cl: packClasses(),
      f: S.rules.friendDays,
    };
    if (S.rules.trials) d.tr = 1;
    if (encode(d).length > 1400) d.a.forEach((a) => { a[4] = ''; });
    return d;
  }
  const pageLink = () => appUrl() + '#gym=' + encode(pageData());
  // The gym's page as its phone keeps it online for new people who scan the check-in QR (js/cloud.js), and a short
  // sign of what's in it, apart from its date, to tell when it has changed.
  const pageCode = () => encode(pageData());
  function pageSig() {
    const s = JSON.stringify(Object.assign(pageData(), { t: '' }));
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(36) + '.' + s.length;
  }
  function encode(o) {
    const bytes = new TextEncoder().encode(JSON.stringify(o));
    let bin = '';
    bytes.forEach((b) => { bin += String.fromCharCode(b); });
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function unpack(str) {
    try {
      let b = String(str || '').replace(/-/g, '+').replace(/_/g, '/');
      while (b.length % 4) b += '=';
      const bin = atob(b), bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return JSON.parse(new TextDecoder().decode(bytes));
    } catch (e) { return null; }
  }
  /* Anyone can edit a link, so everything read from one is turned back into the expected kind of value:
     text stays text, numbers become numbers and web links must start with http. */
  const lstr = (v, n) => (v == null || typeof v === 'object' ? '' : String(v)).slice(0, n || 120);
  const lnum = (v, lo, hi) => { const x = Math.round(Number(v)); return isFinite(x) ? Math.min(hi, Math.max(lo, x)) : lo; };
  const larr = (v, n) => (Array.isArray(v) ? v.filter(Array.isArray).slice(0, n) : []);
  const lhm = (v) => (/^\d{1,2}:\d{2}$/.test(String(v || '')) ? String(v) : '');
  function tidyLink(o) {
    const g = o.g && typeof o.g === 'object' ? o.g : {};
    const d = {
      v: 1, x: o.x ? 1 : 0, t: lstr(o.t, 10),
      g: { n: lstr(g.n, 60) || 'Your gym', a: lstr(g.a, 80), p: lstr(g.p, 16).replace(/\D/g, ''), u: lstr(g.u, 60), o: lhm(g.o), c: lhm(g.c), o2: lhm(g.o2), c2: lhm(g.c2), h: g.h === '24' ? '24' : '', su: g.su === 'am' || g.su === 'off' ? g.su : '', k: lstr(g.k, 24) },
      p: larr(o.p, 12).map((p) => [lstr(p[0], 40), lnum(p[1], 1, 60), lnum(p[2], 0, 1e7)]),
      a: larr(o.a, 30).map((a) => [lstr(a[0], 40), lnum(a[1], 0, 1e7), lstr(a[2], 12), lstr(a[3], 12), lstr(a[4], 120)]),
    };
    // How to pay the gym. Links from before these choices have no pm: they showed a UPI app and QR, or else the desk.
    if (Array.isArray(g.pm)) d.g.pm = [0, 1, 2, 3].map((i) => (g.pm[i] ? 1 : 0));
    if (Array.isArray(g.bk)) {
      const bk = [lstr(g.bk[0], 60), lstr(g.bk[1], 20).replace(/\D/g, ''), lstr(g.bk[2], 11).toUpperCase().replace(/[^A-Z0-9]/g, ''), lstr(g.bk[3], 40)];
      if (bk[0] && bk[1].length >= 6 && IFSC_RE.test(bk[2])) d.g.bk = bk;
    }
    if (g.dn) d.g.dn = lstr(g.dn, 120);
    // The gym's own UPI QR, exactly as it was uploaded (a QR that isn't a way to pay, or asks a fixed amount, is dropped).
    const qr = payQrText(g.qr);
    if (qr) d.g.qr = qr;
    if (o.cl != null) d.cl = larr(o.cl, 40).map((c) => [lstr(c[0], 40), lnum(c[1], 0, 127), lhm(c[2]) || '00:00', lnum(c[3], 5, 300), lstr(c[4], 40)]).filter((c) => c[0] && c[1]);
    if (o.f != null) d.f = lnum(o.f, 0, 365);
    if (o.tr) d.tr = 1;
    if (o.m && typeof o.m === 'object') {
      const m = o.m;
      d.m = { i: lstr(m.i, 16), n: lstr(m.n, 60), p: lstr(m.p, 40), s: lstr(m.s, 10), e: lstr(m.e, 10), z: lstr(m.z, 10), k: /^[A-Za-z0-9]{12,40}$/.test(lstr(m.k, 40)) ? lstr(m.k, 40) : '' };
      d.z = lnum(o.z, 0, 365);
      d.vt = Array.isArray(o.vt) ? [lnum(o.vt[0], 0, 1e5), lnum(o.vt[1], 0, 1e5)] : [0, 0];
      if (o.q) d.q = o.q;
      if (Array.isArray(o.r)) d.r = [0, 1, 2, 3].map((i) => lnum(o.r[i], 0, 1e4));
      if (Array.isArray(o.du) && lnum(o.du[0], 0, 1e7) > 0) d.du = [lnum(o.du[0], 0, 1e7), lstr(o.du[1], 40)];
      if (Array.isArray(o.pt) && lnum(o.pt[1], 0, 100) > 0) d.pt = [lnum(o.pt[0], 0, 100), lnum(o.pt[1], 0, 100), lstr(o.pt[2], 40)];
      if (o.wo) d.wo = lstr(o.wo, 8);
      const rv = lstr(o.rv, 300);
      if (/^https?:\/\/[^\s"'<>]+$/i.test(rv)) d.rv = rv;
    }
    return d;
  }
  // A member's link, or null if it's broken.
  function decode(str) {
    const o = unpack(str);
    return o && o.v === 1 && o.g && o.m && Array.isArray(o.p) ? tidyLink(o) : null;
  }
  // A gym page link, or null.
  function decodePage(str) {
    const o = unpack(str);
    return o && o.v === 1 && o.g && !o.m && Array.isArray(o.p) ? tidyLink(o) : null;
  }
  const passLink = (id) => { const d = passData(id); return d ? appUrl() + '#pass=' + encode(d) : ''; };
  // What the member's QR pass holds: opening it on the gym's device checks them in.
  const checkinUrl = (code, id) => appUrl() + '#in=' + code + '.' + id;

  /* ---------- QR check-in ----------
     Each gym has its own check-in QR, made at setup. It holds a web address ending in #ci=CODE.ID.KEY: the gym's
     code, its QR ID and a key. Members scan it with their app, which sends the check-in to Gymzaro online with
     their own secret code, and the gym's phone picks it up (see js/cloud.js). */
  const ciLink = (st) => { st = st || S; return st.qr ? appUrl() + '#ci=' + st.gym.code + '.' + st.qr.id + '.' + st.qr.key : ''; };
  // What a scanned code says: { code, gid, key } for a gym's check-in QR, else null.
  function parseCi(text) {
    const x = /(?:^|[#?&])ci=([A-Z0-9]{2,24})\.([A-Za-z0-9]{12,40})\.([A-Za-z0-9]{8,40})(?![A-Za-z0-9])/.exec(String(text || '').trim());
    return x ? { code: x[1], gid: x[2], key: x[3] } : null;
  }
  // QR check-in is turned on with the gym owner's Gymzaro online account.
  function qrOn(o) {
    S.online = { email: String(o.email || ''), uid: String(o.uid || ''), since: Date.now(), last: 0, kp: 0, del: [] };
    save();
  }
  function qrOff() { S.online = null; save(); }
  // A new key: the printed QR stops working and a new one must be printed. fresh: a new QR ID as well,
  // for when another account already has this one.
  function newQrKey(fresh) {
    if (fresh || !S.qr) S.qr = newQr(); else S.qr.key = rand(12);
    if (S.online) S.online.kp = 1;
    save();
  }
  // Members whose secret code isn't online yet for this QR: [{ id, s }].
  const qrUploads = () => (S.qr ? S.members.filter((m) => m.so !== S.qr.id).map((m) => ({ id: m.id, s: m.sk })) : []);
  function qrUploaded(ids, gid) { S.members.forEach((m) => { if (ids.includes(m.id)) m.so = gid; }); save(); }
  function qrDeleted(ids) { if (S.online) { S.online.del = S.online.del.filter((x) => !ids.includes(x)); save(); } }
  function qrSynced(o) { if (S.online) { Object.assign(S.online, o); save(); } }
  /* Check-ins picked up from Gymzaro online: [{ m: member ID, s: their secret code, c: when they scanned if it
     waited on their phone for a signal, else 0, t: when it reached Gymzaro online }]. One visit a day counts;
     a check-in whose code doesn't match is ignored. Returns the members checked in: [{ m, at }]. */
  function qrCheckins(list) {
    const out = [];
    list.slice().sort((a, b) => (a.c || a.t) - (b.c || b.t)).forEach((x) => {
      const m = member(x.m);
      if (!m || !(x.t > 0) || !m.sk || x.s !== m.sk) return;
      // One that waited on the phone counts from when they scanned, if that time is believable.
      const at = x.c > 0 && x.c <= x.t + 5 * MIN && x.c >= x.t - 20 * 36e5 ? x.c : x.t;
      if (m.visits.some((v) => sod(v) === sod(at))) return;
      m.visits.push(at);
      m.visits.sort((a, b) => a - b);
      if (sod(at) === sod(Date.now())) {
        if (fx.paused(m)) resume(m.id);
        m.contacted = null;
      }
      out.push({ m, at });
    });
    if (out.length) save();
    return out;
  }
  function upiLink(upi, gymName, amount, note) {
    return 'upi://pay?pa=' + encodeURIComponent(upi) + '&pn=' + encodeURIComponent(gymName || 'Gym') +
      '&am=' + (Math.round(amount) || 0).toFixed(2) + '&cu=INR&tn=' + encodeURIComponent(String(note || '').slice(0, 60));
  }

  /* ---------- messages ---------- */
  function fill(k, vars, text) {
    return String(text != null ? text : msg(k)).replace(/\{(\w+)\}/g, (all, key) => (vars[key] != null && vars[key] !== '' ? vars[key] : all));
  }

  /* ---------- an example gym ----------
     Used for the pictures on the website, and as an optional gym to try things in.
     The same names every day, with dates that move with today. Never mixed with real data. */
  const FIRST = ['Rohit', 'Sandeep', 'Prakash', 'Amit', 'Vikram', 'Deepak', 'Neha', 'Priya', 'Karan', 'Arjun', 'Sneha', 'Rahul', 'Pooja', 'Ankit', 'Kavya', 'Manish', 'Ishaan', 'Riya', 'Siddharth', 'Tanvi', 'Harsh', 'Meera', 'Yash', 'Nikhil', 'Aditi', 'Varun', 'Simran', 'Kunal', 'Divya', 'Rakesh', 'Anjali', 'Gaurav', 'Shreya', 'Mohit', 'Ritika', 'Abhishek', 'Nisha', 'Saurabh', 'Payal', 'Vivek', 'Jatin', 'Komal', 'Tarun', 'Sakshi', 'Aman', 'Lavanya', 'Farhan', 'Zoya', 'Imran', 'Sana'];
  const LAST = ['Sharma', 'Kumar', 'Singh', 'Gupta', 'Verma', 'Patel', 'Reddy', 'Iyer', 'Nair', 'Joshi', 'Khan', 'Bose', 'Das', 'Chauhan', 'Malhotra', 'Kapoor', 'Rao', 'Yadav', 'Mishra', 'Shaikh', 'Pillai', 'Desai'];
  function rng(a) {
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function buildExample() {
    const r = rng(7331);
    const rnd = (a, b) => a + Math.floor(r() * (b - a + 1));
    const pick = (arr) => arr[Math.floor(r() * arr.length)];
    const now = Date.now(), today = sod(now);
    // The example gym opens 5:30 to 11 am and 4 to 10:30 pm, and only in the morning on Sunday.
    // Visits: morning (5:30–10:00), late afternoon (4:00–4:50 pm) or evening (5:00–9:30 pm).
    const slot = (day) => { const x = r(), sun = new Date(day).getDay() === 0; return day + (x < 0.38 || sun ? rnd(330, 600) : x < 0.5 ? rnd(960, 1010) : rnd(1020, 1290)) * MIN; };
    const how = () => { const x = r(); return x < 0.52 ? 'upi' : x < 0.86 ? 'cash' : x < 0.95 ? 'card' : 'bank'; };
    const phone = () => '9' + rnd(1000, 9999) + ' ' + rnd(10000, 99999);
    const st = blank();
    Object.assign(st, { setup: true, example: true });
    // The example's QR can never check anyone in: the example gym can't turn QR check-in on.
    st.qr = { id: 'IronTempleExampleGym', key: 'ExampleOnly' };
    st.gym = { name: 'Iron Temple Gym', area: 'Andheri West, Mumbai', phone: '', upi: '', hrs: 'two', open: '05:30', close: '11:00', open2: '16:00', close2: '22:30', sun: 'am', code: 'IRONTEMPLE', review: '', pay: cleanPay() };
    st.addons.forEach((a) => { a.active = true; });
    const P = st.plans, A = st.addons;
    const members = [], payments = [], used = new Set();
    let rid = 1;
    const pay = (m, kind, item, label, amount, t) => payments.push({ id: 'R' + rid++, t: Math.min(t, now - MIN), mid: m.id, name: m.name, kind, item, label, amount, method: how(), note: '' });
    const mk = (id, name, p, joined, start, expiry) => ({ id, name, phone: phone(), plan: p.id, planName: p.name, joined, added: joined, start, expiry, visits: [], dob: '', goal: pick(GOALS), notes: '', contacted: null, reminded: null, wished: null, frozen: null, pauseUsed: 0, pauseYear: 0, addons: [], ref: '', refs: [], bonus: 0, body: null, dues: [], pt: null, ptLog: [], wo: '', wb: null, asked: null, dueAsked: null, sk: 'ExampleCode' + id, so: '' });

    const groups = [].concat(Array(60).fill('regular'), Array(18).fill('away'), Array(10).fill('ending'), Array(8).fill('expired'));
    for (let i = groups.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const x = groups[i]; groups[i] = groups[j]; groups[j] = x; }
    groups.unshift('me');
    groups.forEach((g, i) => {
      let name = 'Aarav Mehta';
      if (g !== 'me') { do { name = pick(FIRST) + ' ' + pick(LAST); } while (used.has(name)); }
      used.add(name);
      const w = r();
      const p = g === 'me' ? P[1] : P[w < 0.35 ? 0 : w < 0.7 ? 1 : w < 0.88 ? 2 : 3];
      const span = p.months * 30;
      let expiry, last;
      if (g === 'me') { expiry = addDays(today, 5); last = addDays(today, -1); }
      else if (g === 'regular') { expiry = addDays(today, rnd(9, Math.max(9, span - 2))); last = addDays(today, -pick([0, 0, 0, 1, 1, 2, 3])); }
      else if (g === 'away') { expiry = addDays(today, rnd(8, Math.max(8, span - 3))); last = addDays(today, -rnd(10, 26)); }
      else if (g === 'ending') { expiry = addDays(today, rnd(0, 6)); last = addDays(today, -rnd(0, 3)); }
      else { expiry = addDays(today, -rnd(1, 12)); last = addDays(expiry, -rnd(1, 6)); }
      let lastT = slot(last);
      if (last === today && lastT > now) { last = addDays(today, -1); lastT = slot(last); }
      const start = addMonths(addDays(expiry, 1), -p.months);
      let joined = g === 'me' ? addDays(today, -210) : addDays(start, -rnd(0, 420));
      joined = Math.min(joined, addDays(last, -rnd(14, 60)));
      const m = mk('M' + (1001 + i), name, p, joined, start, expiry);
      const from = Math.max(sod(joined), addDays(today, -80));
      if (g === 'me') {
        for (let d = from; d < addDays(today, -18); d = addDays(d, 1)) if (r() < 0.55) m.visits.push(slot(d));
        for (let k = 17; k >= 1; k--) m.visits.push(slot(addDays(today, -k)));
      } else {
        const pr = g === 'regular' ? 0.4 + r() * 0.4 : 0.3 + r() * 0.35;
        for (let d = from; d < last; d = addDays(d, 1)) if (r() < pr) m.visits.push(slot(d));
        m.visits.push(lastT);
      }
      m.visits.sort((a, b) => a - b);
      for (let s = start, k = 0; s >= joined && s > addDays(today, -400) && k < 12; s = addMonths(s, -p.months), k++) {
        pay(m, 'plan', p.id, p.name + ' plan', p.price, s + rnd(7, 20) * 36e5);
        Object.assign(payments[payments.length - 1], { from: s, to: endFor(s, p.months) });
      }
      if (g !== 'me' && r() < 0.38) {
        const n = r() < 0.7 ? 1 : 2;
        for (let k = 0; k < n; k++) {
          const a = pick(A);
          if (m.addons.includes(a.id)) continue;
          m.addons.push(a.id);
          const firstBuy = Math.min(addDays(today, -1), addDays(Math.max(joined, addDays(today, -170)), rnd(0, 40)));
          const times = a.unit === 'month' ? Math.max(1, Math.min(6, Math.floor((now - firstBuy) / (30 * DAY)) + 1)) : 1;
          for (let q = 0; q < times; q++) pay(m, 'addon', a.id, a.name, a.price, addDays(firstBuy, q * 30) + rnd(8, 20) * 36e5);
        }
      }
      members.push(m);
    });

    const nameUsed = new Set(members.map((m) => m.name)), usedF = new Set(), usedL = new Set();
    const newName = () => {
      for (let k = 0; k < 400; k++) {
        const f = pick(FIRST), l = pick(LAST), n = f + ' ' + l;
        if (nameUsed.has(n) || (k < 300 && (usedF.has(f) || usedL.has(l)))) continue;
        nameUsed.add(n); usedF.add(f); usedL.add(l);
        return n;
      }
      return 'Guest ' + rnd(100, 999);
    };
    // Five members who joined in the last month; one stopped coming after the first week.
    [2, 6, 11, 19, 27].forEach((ago, k) => {
      const p = P[k === 2 ? 1 : 0], joined = addDays(today, -ago);
      const m = mk('M' + (1001 + members.length), newName(), p, joined, joined, endFor(joined, p.months));
      const stopAt = k === 3 ? addDays(joined, 6) : today;
      for (let d = joined; d < stopAt; d = addDays(d, 1)) if (d === joined || r() < 0.62) m.visits.push(slot(d));
      if (k !== 3 && !m.visits.some((t) => t >= addDays(today, -2))) m.visits.push(slot(addDays(today, -1)));
      m.visits = m.visits.filter((t) => t < now).sort((a, b) => a - b);
      pay(m, 'plan', p.id, p.name + ' plan', p.price, joined + rnd(8, 12) * 36e5);
      members.push(m);
    });
    // Birthdays (three this week) and three members on a pause.
    members.forEach((m) => { m.dob = iso(new Date(new Date(today).getFullYear() - rnd(19, 44), rnd(0, 11), rnd(1, 28)).getTime()); });
    const live = members.filter((m) => m.id !== 'M1001' && diffDays(today, m.expiry) >= 0);
    [0, 2, 5].forEach((ahead) => {
      const m = live.splice(rnd(0, live.length - 1), 1)[0], d = new Date(addDays(today, ahead));
      m.dob = iso(new Date(d.getFullYear() - rnd(21, 38), d.getMonth(), d.getDate()).getTime());
    });
    members.filter((m, i) => groups[i] === 'away').slice(0, 3).forEach((m) => {
      const until = addDays(today, rnd(3, 10));
      const from = Math.max(addDays(sod(m.visits[m.visits.length - 1]), 1), addDays(until, -30));
      m.frozen = { from, until };
      m.pauseUsed = diffDays(from, until); m.pauseYear = new Date(from).getFullYear();
      m.expiry = addDays(m.expiry, m.pauseUsed);
    });
    // Aarav's goal plan, made eight weeks ago.
    const aarav = members[0];
    aarav.goal = 'Weight loss';
    aarav.body = { g: 'lose', s: 'm', a: Math.max(18, new Date(today).getFullYear() - new Date(fromIso(aarav.dob)).getFullYear()), h: 175, w: 84, t: 76, d: 2, p: 1, at: iso(addDays(today, -56)) };
    // Two of the new members came through friends: both sides got their free days.
    const fresh = members.slice(-5);
    [[fresh[1], aarav], [fresh[4], members.find((m) => m.id !== 'M1001' && diffDays(today, m.expiry) > 20 && !m.frozen)]].forEach(([m, by]) => {
      m.ref = by.id; m.bonus = 7; m.expiry = addDays(m.expiry, 7);
      by.refs.push({ id: m.id, t: m.joined + 11 * 36e5, d: 7 });
    });

    // Enquiries: the newest members came in as enquiries; others are open or went cold.
    const leads = [];
    let eid = 1;
    const at = (day, hour) => day + hour * 36e5;
    const ld = (o) => leads.push(Object.assign({ id: 'E' + eid++, note: '', contacted: null, trialAt: null, mid: null, ref: '', body: null }, o));
    members.filter((m) => m.id !== 'M1001' && diffDays(m.joined, today) <= 45).forEach((m) => {
      const t = at(addDays(m.joined, -rnd(2, 6)), rnd(9, 20)), src = pick(SOURCES);
      const tday = addDays(sod(t), 1), th = pick([7, 18, 19]);
      ld({ name: m.name, phone: m.phone, source: m.ref ? 'Friend' : src, ref: m.ref, t, stage: 'joined', contacted: t + 36e5, trialAt: at(tday, new Date(tday).getDay() === 0 ? 7 : th), mid: m.id });
    });
    [0, 0, 1, 2, 4].forEach((ago, k) => {
      const src = pick(SOURCES);
      ld({ name: newName(), phone: phone(), source: k === 2 ? 'Friend' : src, ref: k === 2 ? 'M1001' : '', t: Math.min(now - 20 * MIN, at(addDays(today, -ago), rnd(8, 21))), stage: 'new', note: k === 1 ? 'Wants evening batch' : '' });
    });
    [[0, 19], [0, 7], [1, 18], [3, 7]].forEach(([day, hour]) => {
      // Sunday is morning only, so a Sunday trial is booked for 9 am.
      const tday = addDays(today, day), trialAt = at(tday, new Date(tday).getDay() === 0 && hour > 12 ? 9 : hour);
      ld({ name: newName(), phone: phone(), source: pick(SOURCES), t: Math.min(at(addDays(today, day - rnd(1, 4)), rnd(9, 20)), now - 60 * MIN), stage: 'trial', trialAt, contacted: now - 2 * DAY });
    });
    [12, 19, 27, 38].forEach((ago) => {
      ld({ name: newName(), phone: phone(), source: pick(SOURCES), t: at(addDays(today, -ago), rnd(9, 20)), stage: 'lost', contacted: at(addDays(today, -ago + 2), 11) });
    });
    // Free trials are off until the owner switches them on, so the trial bookings become enquiries
    // that were replied to yesterday.
    if (!st.rules.trials) leads.forEach((l) => { if (l.stage === 'trial') { l.stage = 'new'; l.contacted = now - DAY; } l.trialAt = null; });
    leads.sort((a, b) => b.t - a.t);

    /* Added later: a class timetable, a review link, members who left months ago, money still to collect,
       personal training packs, workout plans and the gym's expenses. These use their own random numbers,
       so everything above stays the same. */
    const r2 = rng(4242), rn2 = (a, b) => a + Math.floor(r2() * (b - a + 1)), pick2 = (arr) => arr[Math.floor(r2() * arr.length)];
    st.gym.review = 'https://g.page/r/iron-temple-example/review';
    st.classes = [
      { id: 'c1', name: 'HIIT', days: [1, 3, 5], time: '07:00', mins: 45, coach: 'Ravi' },
      { id: 'c2', name: 'Yoga', days: [2, 4, 6], time: '06:30', mins: 60, coach: 'Neha' },
      { id: 'c3', name: 'Zumba', days: [1, 3, 5], time: '19:00', mins: 45, coach: 'Neha' },
      { id: 'c4', name: 'Functional training', days: [6, 0], time: '08:00', mins: 60, coach: 'Ravi' },
    ];
    // Six members whose plans ended one to six months ago.
    [36, 52, 75, 98, 130, 165].forEach((ago, k) => {
      const p = P[k % 3 === 2 ? 1 : 0], expiry = addDays(today, -ago), start = addMonths(addDays(expiry, 1), -p.months);
      const joined = addMonths(start, -rn2(2, 14)), stop = addDays(expiry, -rn2(2, 9));
      const m = mk('M' + (1001 + members.length), newName(), p, joined, start, expiry);
      m.dob = iso(new Date(new Date(today).getFullYear() - rn2(20, 40), rn2(0, 11), rn2(1, 28)).getTime());
      for (let d = Math.max(joined, addDays(today, -400)); d < stop; d = addDays(d, 1)) if (r2() < 0.45) m.visits.push(slot(d));
      for (let s = start, q = 0; s >= joined && q < 8; s = addMonths(s, -p.months), q++) pay(m, 'plan', p.id, p.name + ' plan', p.price, s + rn2(7, 20) * 36e5);
      members.push(m);
    });
    // Training sessions happen on days the member came in.
    const after = (m, from, n) => m.visits.filter((t) => t >= from && t + 50 * MIN < now).slice(0, n).map((t) => t + 50 * MIN);
    const busy = members.filter((m) => m.id !== 'M1001' && !m.frozen && diffDays(today, m.expiry) > 25 && fx.visitsSince(m, 30) >= 10);
    // Aarav: a pack of 12 with Ravi, 7 done, and an earlier pack he finished.
    const pt = (m, n, coach, price, startAgo, done) => {
      const from = addDays(today, -startAgo);
      const used = after(m, from, done);
      pay(m, 'addon', 'a1', 'Personal training, ' + n + ' sessions', price, from + 11 * 36e5);
      return { n, used, coach, price, share: 40, t: from + 11 * 36e5, seen: false };
    };
    aarav.ptLog = [pt(aarav, 12, 'Ravi', 6000, 70, 12)];
    aarav.pt = pt(aarav, 12, 'Ravi', 6000, 26, 7);
    aarav.wo = 'f4';
    const ptA = busy[3], ptB = busy[9], ptC = busy[15];
    if (ptA) { ptA.pt = pt(ptA, 8, 'Neha', 3600, 30, 8); ptA.wo = 'fit3'; }
    if (ptB) { ptB.pt = pt(ptB, 16, 'Ravi', 7200, 17, 6); ptB.wo = 'm4'; }
    if (ptC) { ptC.pt = pt(ptC, 12, 'Neha', 5400, 34, 10); }
    // Money still to collect: two part payments on plans, and one on a training pack.
    const owe = (m, kind, label, amt) => {
      const p = payments.filter((x) => x.mid === m.id && x.kind === kind && (kind === 'plan' || x.label.startsWith('Personal training'))).sort((a, b) => b.t - a.t)[0];
      if (!p || p.amount <= amt) return;
      p.amount -= amt; p.note = 'Part payment';
      m.dues.push({ t: p.t, amt, kind, label });
    };
    owe(fresh[0], 'plan', fresh[0].planName + ' plan', 600);
    fresh[0].wo = 'b3';
    const late = busy.find((m) => m.plan === 'p2' && m !== ptA && m !== ptB && m !== ptC);
    if (late) owe(late, 'plan', 'Quarterly plan', 1000);
    if (ptB) owe(ptB, 'addon', 'Personal training', 1500);
    // Expenses for this month and the six before it. Trainers are paid their share of last month's sessions.
    const exps = [];
    let xid = 1;
    const spend = (t, cat, amount, note) => { if (t <= now) exps.push({ id: 'X' + xid++, t: Math.min(t, now - 30 * MIN), cat, amount, method: cat === 'rent' || cat === 'salary' ? 'bank' : r2() < 0.6 ? 'upi' : 'cash', note: note || '' }); };
    for (let i = 6; i >= 0; i--) {
      const d0 = new Date(new Date(today).getFullYear(), new Date(today).getMonth() - i, 1).getTime(), at = (day, h) => addDays(d0, day - 1) + (h || 11) * 36e5;
      spend(at(1), 'rent', 40000, 'Gym hall');
      spend(at(1, 12), 'salary', 32000, 'Front desk, cleaner and two floor trainers');
      spend(at(rn2(8, 12)), 'power', 7000 + rn2(0, 30) * 100, 'Electricity bill');
      spend(at(rn2(14, 20)), 'repair', 1500 + rn2(0, 15) * 100, pick2(['Cleaning supplies', 'AC service', 'Treadmill belt fixed', 'Plumbing']));
      if (i % 2 === 0) spend(at(rn2(3, 9)), 'marketing', 2000 + rn2(0, 6) * 500, pick2(['Instagram ads', 'Pamphlets', 'Banner at the gate']));
      if (i === 3) spend(at(16), 'equipment', 18500, 'Two new benches');
      const prev = new Date(d0); prev.setMonth(prev.getMonth() - 1);
      const share = ptShare({ members }, prev.getTime(), d0);
      Object.keys(share).forEach((c) => spend(at(2, 10), 'trainer', share[c].amt, c + ', ' + share[c].n + (share[c].n === 1 ? ' session' : ' sessions')));
    }

    st.members = members; st.payments = payments.sort((a, b) => a.t - b.t); st.leads = leads; st.expenses = exps;
    st.seq = { m: 1001 + members.length, r: rid, e: eid, p: 5, a: 7, x: xid, c: 5 };
    return st;
  }
  let exCache = null;
  function example() {
    const d = iso(Date.now());
    if (!exCache || exCache.day !== d) exCache = { day: d, st: buildExample() };
    return exCache.st;
  }
  function loadExample() { S = buildExample(); save(); }
  // The example member's app and the example gym's page, shown from the website. Saved data isn't touched.
  function examplePass() {
    const keep = S;
    S = example();
    try { return passData('M1001'); } finally { S = keep; }
  }
  function examplePage() {
    const keep = S;
    S = example();
    try { return pageData(); } finally { S = keep; }
  }

  CB.store = {
    get state() { return S; },
    get storageOk() { return storageOk; },
    get storageWhy() { return storageWhy; },
    get savedChars() { return savedChars; },
    DEFAULT_MSGS, CATS, UNITS, METHODS, SOURCES, GOALS, EXP_CATS, WEEK, DAY_NAMES,
    plan, plans, addon, addons, member, lead, payment, msg, defMsg, saving, perMonthBase, lowestPrice, search,
    fx, stats, moneyFor: (y, m) => moneyFor(S, y, m), monthsBack: (y, m, n) => monthsBack(S, y, m, n), csv,
    addMember, updateMember, deleteMember, checkIn, undoCheckIn, renew, sell, otherPayment, updatePayment, deletePayment, billFor,
    collectDue, clearDue, setDueAsked,
    startPT, ptSession, undoPtSession, ptSeen, endPT, coaches, lastPT,
    setWorkout, setWinback, setAsked,
    expense, saveExpense, deleteExpense, klass, classesOn, saveClass, deleteClass,
    setContacted, setReminded, setWished, pause, resume,
    addLead, updateLead, leadContacted, bookTrial, setLeadStage, deleteLead,
    setup, saveGym, savePlan, deletePlan, setPlanActive, saveAddon, deleteAddon, setAddonActive, saveRules, saveMsg, setPin,
    cleanBody, setBody, setLeadBody,
    exportData, markBackup, checkBackup, importData, wipe, planGet, planPut, example, loadExample, examplePass, examplePage, subscribe,
    syncApply, syncSet, syncSave,
    passData, passLink, pageData, pageLink, pageCode, pageSig, encode, decode, decodePage, checkinUrl, upiLink, fill, appUrl, savePay, payWays, cleanPay, IFSC_RE, payQrInfo, payQrText,
    ciLink, parseCi, qrOn, qrOff, newQrKey, qrUploads, qrUploaded, qrDeleted, qrSynced, qrCheckins, rand, dayKey,
    sod, addDays, addMonths, endFor, diffDays, iso, fromIso, digits, waNum, validPhone, int,
    phoneInfo, phoneProblem, cleanPhone, nameProblem, tidyName,
    hoursLink, gymHours, toMin, fromMin, slots, hasHours, openAt, openInfo,
  };
})();
