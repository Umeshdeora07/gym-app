/* Gymzaro — owner login: the gym's data, kept online with the owner's login (Gymzaro online, js/cloud.js).
   Nothing is lost if a phone is lost or reset, and the owner's phone, the desk's phone and a laptop can share one gym.

   How it's kept. The data is cut into records: the gym's details, rules, messages and counters, each plan, extra,
   class, member, payment, enquiry and expense, and each member's visits in a month. Records are kept in parts, one
   online document each, so a change only sends the parts it touched:
     g            the gym's details, rules, messages, plans, extras and classes
     m20, m21…    members, 50 to a part by their number (M1000–M1049 in m20)
     v20261210…   check-ins in a month (by Indian time, so every phone puts a visit in the same part), of 100
                  members to a part (M1000–M1099 in v…10)
     p20261202…   payments in a month, 500 to a part by their number (R1000–R1499 in p…02)
     e0, e1…      enquiries, 200 to a part;  x2026…  expenses, a year to a part
   Small parts keep each save small (a check-in sends one part) and every part far below Firestore's 1 MiB.
   owners/{account} lists the parts with a fingerprint (hash) of each, and counts the changes.

   Each phone keeps a note of the online copy it last saw (S.state.sync: a fingerprint and a change time for every
   record), so it can tell what changed on this phone and what changed online since then:
     - changed only here: it's sent;  changed only online: it comes here;
     - changed in both places: the later change wins, except that a change always beats a deletion (so nothing is
       lost by accident), check-ins are added together and the counters keep the higher number;
     - two phones added different members (or payments, enquiries…) with the same number at the same moment: the one
       made on this phone takes the next free number, and the owner is told, as that member's app link changes.
   A phone only saves when its copy is up to date: owners/{account} must not have changed since it last saw it
   (Firestore's updateTime). If another phone saved first, this phone fetches that, combines the two and tries again.

   Never sent, so each phone keeps its own: the PIN, backup dates, the phone's QR check-in sign-in and its own notes
   on the Gymzaro plan (only the plan code, its start and a waiting payment note are shared). */
(function () {
  'use strict';
  const CB = window.CB, S = CB.store, Q = CB.cloud;
  const VER = 1;                      // the format of the online copy
  const MAX_BYTES = 950000;           // in one part (Firestore keeps up to 1 MiB in a document)
  const FAST = 60e3, SLOW = 4 * 60e3; // how often to look for changes: when another phone is busy, and otherwise
  const CONFLICT = ['FAILED_PRECONDITION', 'ALREADY_EXISTS', 'NOT_FOUND', 'ABORTED'];

  /* ---------- fingerprints (cyrb53) ---------- */
  function hash(str) {
    let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (let i = 0; i < str.length; i++) {
      const c = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 2654435761);
      h2 = Math.imul(h2 ^ c, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
  }
  const fail = (code) => { const e = new Error(code); e.code = code; return e; };
  const clone = (o) => JSON.parse(JSON.stringify(o));
  let skew = 0;                        // Gymzaro online's clock minus this phone's
  const now = () => Date.now() + skew;
  const secs = (t) => Math.floor(t / 1000);

  /* ---------- records ---------- */
  const IST = 5.5 * 36e5;
  const monthOf = (t) => { const d = new Date(+t + IST); return isNaN(d) ? 0 : d.getUTCFullYear() * 100 + d.getUTCMonth() + 1; };
  const numOf = (id) => +(/(\d+)$/.exec(String(id)) || [])[1] || 0;
  // Two digits for the block of n numbers an ID is in (they go round after 100 blocks: parts only get bigger).
  const block = (id, n) => String(Math.floor(numOf(id) / n) % 100).padStart(2, '0');
  // A record's kind and ID from its key: 'm:M1005' → ['m', 'M1005'].
  const kindOf = (k) => k.slice(0, k.indexOf(':'));
  const idOf = (k) => k.slice(k.indexOf(':') + 1);
  const LISTS = { m: 'members', p: 'payments', e: 'leads', x: 'expenses', cl: 'classes', pl: 'plans', ad: 'addons' };
  // Two records with the same number are the same record (not two made at once) when these match.
  const SAME = {
    m: (a, b) => a.sk === b.sk,
    p: (a, b) => a.t === b.t && a.mid === b.mid && a.amount === b.amount,
    e: (a, b) => a.t === b.t,
    x: (a, b) => a.t === b.t,
    cl: (a, b) => a.name === b.name,
    pl: (a, b) => a.name === b.name,
    ad: (a, b) => a.name === b.name,
  };

  // The gym's data as records: Map of key → { p: part, v: value, h: fingerprint }.
  function records(st) {
    const out = new Map();
    const put = (k, p, v) => { if (v != null) out.set(k, { p, v }); };
    put('g:gym', 'g', st.gym); put('g:rules', 'g', st.rules); put('g:msgs', 'g', st.msgs); put('g:seq', 'g', st.seq); put('g:qr', 'g', st.qr);
    put('g:info', 'g', { created: +st.created || 0, ci: st.online ? +st.online.since || 1 : 0 });
    const pl = S.planGet();
    if (pl) put('g:plan', 'g', { code: pl.code, start: +pl.start || 0, sent: pl.sent || null, first: pl.first || null });
    st.plans.forEach((x) => put('pl:' + x.id, 'g', x));
    st.addons.forEach((x) => put('ad:' + x.id, 'g', x));
    st.classes.forEach((x) => put('cl:' + x.id, 'g', x));
    st.members.forEach((m) => {
      const r = Object.assign({}, m);
      delete r.visits;
      put('m:' + m.id, 'm' + Math.floor(numOf(m.id) / 50), r);
      const by = {}, blk = block(m.id, 100);
      (m.visits || []).forEach((t) => { const k = monthOf(t); (by[k] = by[k] || []).push(t); });
      Object.keys(by).forEach((k) => put('v:' + m.id + ':' + k, 'v' + k + blk, by[k]));
    });
    st.payments.forEach((x) => put('p:' + x.id, 'p' + monthOf(x.t) + block(x.id, 500), x));
    st.leads.forEach((x) => put('e:' + x.id, 'e' + Math.floor(numOf(x.id) / 200), x));
    st.expenses.forEach((x) => put('x:' + x.id, 'x' + Math.floor(monthOf(x.t) / 100), x));
    out.forEach((r) => { r.h = hash(JSON.stringify(r.v)); });
    return out;
  }

  /* ---------- this phone's note of the online copy (S.state.sync) ----------
     { uid, email, dev: this phone's own code, n: the online copy's change count, ut: its updateTime when last seen,
       parts: { part: fingerprint }, recs: { part: { key: 'fingerprint.time' } } (time: when the record last changed,
       in seconds, base 36), dirty: { key: when it changed on this phone, in seconds }, at: when it was last all
       online, fresh: the online copy is to replace this phone's (just signed in), replace: this phone's is to replace
       the online copy, off: 'gone' when the online copy was deleted from another phone } */
  const sy = () => S.state.sync || null;
  function flat(y) {
    const B = new Map();
    Object.keys(y.recs || {}).forEach((p) => {
      const o = y.recs[p] || {};
      Object.keys(o).forEach((k) => {
        const v = String(o[k]), i = v.indexOf('.');
        B.set(k, { p, h: i < 0 ? v : v.slice(0, i), u: i < 0 ? 0 : parseInt(v.slice(i + 1), 36) || 0 });
      });
    });
    return B;
  }
  const mark = (h, u) => h + '.' + Math.max(0, u || 0).toString(36);

  /* ---------- combining ---------- */
  function maxSeq(a, b) {
    const o = Object.assign({}, a);
    Object.keys(b || {}).forEach((k) => { o[k] = Math.max(+o[k] || 0, +b[k] || 0); });
    return o;
  }
  // Check-ins from both phones, one a day (the earlier one).
  function unionVisits(a, b) {
    const by = new Map();
    (a || []).concat(b || []).forEach((t) => { const d = S.sod(t); if (!by.has(d) || t < by.get(d)) by.set(d, t); });
    return [...by.values()].sort((x, y) => x - y);
  }
  // Every ID in use, by kind, here and online: { m: Set, p: Set… }.
  function idsInUse(maps) {
    const out = {};
    maps.forEach((mp) => mp.forEach((_, k) => { const kind = kindOf(k); if (LISTS[kind]) (out[kind] = out[kind] || new Set()).add(idOf(k)); }));
    return out;
  }
  // This phone's records that clash get the next free numbers, and everything that named them follows.
  function renameClashes(st, clashes, used) {
    const moved = [];
    clashes.forEach((k) => {
      const kind = kindOf(k), id = idOf(k), list = st[LISTS[kind]] || [];
      const rec = list.find((x) => x.id === id);
      if (!rec) return;
      const pre = (/^\D*/.exec(id) || [''])[0], set = used[kind] || (used[kind] = new Set());
      let n = 0;
      set.forEach((x) => { if (x.indexOf(pre) === 0) n = Math.max(n, numOf(x)); });
      const nid = pre + (n + 1);
      set.add(nid);
      rec.id = nid;
      if (kind === 'm') {
        rec.so = '';   // its QR check-in code goes online again, under the new number
        st.payments.forEach((p) => { if (p.mid === id) p.mid = nid; });
        st.leads.forEach((l) => { if (l.mid === id) l.mid = nid; if (l.ref === id) l.ref = nid; });
        st.members.forEach((m) => {
          if (m !== rec && m.ref === id) m.ref = nid;
          (m.refs || []).forEach((r) => { if (r.id === id) r.id = nid; });
        });
        moved.push({ name: rec.name, from: id, to: nid });
      } else if (kind === 'p') st.payments.forEach((p) => { if (p.grp === id) p.grp = nid; });
      else if (kind === 'pl') {
        st.members.forEach((m) => { if (m.plan === id) m.plan = nid; });
        st.payments.forEach((p) => { if (p.kind === 'plan' && p.item === id) p.item = nid; });
      } else if (kind === 'ad') {
        st.members.forEach((m) => { m.addons = (m.addons || []).map((a) => (a === id ? nid : a)); });
        st.payments.forEach((p) => { if (p.kind === 'addon' && p.item === id) p.item = nid; });
      }
    });
    return moved;
  }
  /* Puts records into the gym's data. set: Map of key → value; del: Set of keys. Members keep their object (so
     nothing that holds one loses it), lists keep their order, and new records go at the end. */
  function applyTo(st, set, del, y, soClear, fresh) {
    const mems = new Map(st.members.map((m) => [m.id, m]));
    const into = (o, v) => { Object.keys(o).forEach((k) => { delete o[k]; }); return Object.assign(o, clone(v)); };
    set.forEach((v, k) => {
      if (kindOf(k) !== 'm') return;
      const id = idOf(k), m = mems.get(id);
      if (m) { const vis = m.visits; into(m, v); m.visits = vis; } else { const n = Object.assign(clone(v), { visits: [] }); st.members.push(n); mems.set(id, n); }
    });
    del.forEach((k) => { if (kindOf(k) === 'm') { const id = idOf(k); st.members = st.members.filter((x) => x.id !== id); mems.delete(id); } });
    const visits = (k, v) => {
      const p = k.split(':'), m = mems.get(p[1]), mo = +p[2];
      if (m) m.visits = (m.visits || []).filter((t) => monthOf(t) !== mo).concat(v || []).sort((a, b) => a - b);
    };
    set.forEach((v, k) => { if (kindOf(k) === 'v') visits(k, v); });
    del.forEach((k) => { if (kindOf(k) === 'v') visits(k, null); });
    set.forEach((v, k) => {
      const kind = kindOf(k), ln = kind !== 'm' && LISTS[kind];
      if (!ln) return;
      const id = idOf(k), o = st[ln].find((x) => x.id === id);
      if (o) into(o, v); else st[ln].push(clone(v));
    });
    del.forEach((k) => {
      const kind = kindOf(k), ln = kind !== 'm' && LISTS[kind];
      if (ln) { const id = idOf(k); st[ln] = st[ln].filter((x) => x.id !== id); }
    });
    set.forEach((v, k) => {
      if (k === 'g:gym') { st.gym = clone(v); st.setup = true; }
      else if (k === 'g:rules') st.rules = clone(v);
      else if (k === 'g:msgs') st.msgs = clone(v);
      else if (k === 'g:seq') st.seq = fresh ? clone(v) : maxSeq(st.seq, v);   // a phone that has just signed in takes the gym's
      else if (k === 'g:qr') st.qr = clone(v);
      else if (k === 'g:info') {
        if (v.created) st.created = v.created;
        /* QR check-in as the online copy has it: on with this login (turned on on another phone: this phone gets
           check-ins too), or off (a gym without it replaced the online copy). */
        if (v.ci && y && y.uid) {
          if (!st.online || st.online.uid !== y.uid) st.online = { email: y.email, uid: y.uid, since: v.ci, last: 0, kp: 0, del: [] };
          else st.online.since = v.ci;
        } else if (!v.ci) st.online = null;
      } else if (k === 'g:plan') {
        const p = S.planGet();
        if (!p || p.code !== v.code) S.planPut({ code: v.code, start: v.start || Date.now(), sent: v.sent || null, first: v.first || null });
        else S.planPut(Object.assign(p, { start: v.start || p.start, sent: v.sent || null, first: v.first || null }));
      }
    });
    // Members whose number another phone also used: their check-in codes go online again.
    (soClear || []).forEach((id) => { const m = mems.get(id); if (m) m.so = ''; });
  }

  /* Combines what came from online (R: Map of key → { p, u, v, h }, from the parts in touched) with this phone's
     data, by the rules at the top. fresh: the online copy replaces this phone's (a phone that just signed in). */
  let renamed = [];
  // Whether Gymzaro plan a began before plan b (by its code when they began at the same moment, so every phone agrees).
  const firstPlan = (a, b) => ((a.start || 0) - (b.start || 0) || (a.code < b.code ? -1 : a.code > b.code ? 1 : 0)) < 0;
  function merge(R, touched, fresh, back) {
    const y = sy();
    let L = records(S.state);
    const B = flat(y), set = new Map(), del = new Set(), soClear = [];
    if (fresh) {
      R.forEach((r, k) => set.set(k, r.v));
      L.forEach((_, k) => { if (!R.has(k) && k !== 'g:plan') del.add(k); });
    } else {
      // Different records with the same number, made on two phones at once.
      const clashes = [];
      R.forEach((r, k) => {
        const l = L.get(k), same = SAME[kindOf(k)];
        if (!B.has(k) && l && same && l.h !== r.h && !same(l.v, r.v)) clashes.push(k);
      });
      if (clashes.length) {
        const used = idsInUse([L, R, B]);
        let moved = [];
        S.syncApply((st) => { moved = renameClashes(st, clashes, used); });
        moved.forEach((x) => soClear.push(x.from));
        renamed = renamed.concat(moved);
        L = records(S.state);
      }
      const dirty = y.dirty || {}, t = secs(now());
      const keys = new Set([...L.keys(), ...R.keys()]);
      B.forEach((b, k) => { if (touched.has(b.p)) keys.add(k); });
      // The member a record belongs to: its own record and its check-ins.
      const whose = (k) => { const c = kindOf(k); return c === 'm' ? idOf(k) : c === 'v' ? k.split(':')[1] : ''; };
      /* A member deleted on another phone but changed here (their details or a check-in) stays here, with all their
         check-ins, and goes online again. */
      const keep = new Set();
      L.forEach((l, k) => {
        const id = whose(k), bm = id && B.get('m:' + id);
        if (!bm || R.has('m:' + id) || !touched.has(bm.p)) return;   // the member wasn't deleted online
        const b = B.get(k);
        if (!b || b.h !== l.h) keep.add(id);
      });
      keys.forEach((k) => {
        const b = B.get(k), l = L.get(k), r = R.get(k);
        if (!r && !(b && touched.has(b.p))) return;          // not changed online
        const lCh = b ? !l || l.h !== b.h : !!l;
        const rCh = b ? !r || r.h !== b.h : !!r;
        // The check-ins of a member who comes back (deleted here, changed on another phone).
        if (kindOf(k) === 'v' && back && back.has(k.split(':')[1])) { if (r) set.set(k, l ? unionVisits(l.v, r.v) : r.v); return; }
        if (!r && l && keep.has(whose(k))) return;           // see keep, above
        if (!rCh) return;                                    // only this phone changed it
        /* Two different Gymzaro plans (a phone's own gym replaced the online copy, say): the one that began first
           stays, on every phone, so paid months aren't lost and the free days don't start again. */
        if (k === 'g:plan' && l && r && l.v.code !== r.v.code) { if (firstPlan(r.v, l.v)) set.set(k, r.v); return; }
        if (!lCh) { if (r) set.set(k, r.v); else if (l && k !== 'g:plan') del.add(k); return; }
        // Changed in both places.
        if (l && r && l.h === r.h) return;
        if (!l) { set.set(k, r.v); return; }                 // deleted here, changed online: the change stays
        if (!r) return;                                      // changed here, deleted online: the change stays
        if (k === 'g:seq') { set.set(k, maxSeq(l.v, r.v)); return; }
        if (k === 'g:plan') { if ((r.u || 0) > (dirty[k] || t)) set.set(k, r.v); return; }
        if (kindOf(k) === 'v') { set.set(k, unionVisits(l.v, r.v)); return; }
        if ((r.u || 0) > (dirty[k] || t)) set.set(k, r.v);
      });
    }
    if (set.size || del.size || soClear.length) S.syncApply((st) => applyTo(st, set, del, sy(), soClear, fresh));
    return set.size + del.size;
  }

  /* ---------- fetching and sending ---------- */
  let lastOther = 0;   // when another phone last changed the online copy
  function noteHead(head, y) { if (head && head.dev && y && head.dev !== y.dev && head.t) lastOther = Math.max(lastOther, head.t); }

  // Fetches what changed online and combines it here. Resolves to true when something came.
  async function pull() {
    const y = sy();
    const head = await Q.ownHead(y.uid);
    if (!head) {
      if (y.fresh) throw fail('empty');
      if (y.ut) { const y2 = sy(); y2.off = 'gone'; quiet(() => S.syncSave()); throw fail('gone'); }
      return false;    // nothing online yet: the first save makes it
    }
    if ((+head.v || 1) > VER) throw fail('newer');
    noteHead(head, y);
    if (head.ut === y.ut && !y.fresh) return false;
    let remote;
    try { remote = JSON.parse(head.parts || '{}') || {}; } catch (e) { throw fail('broken'); }
    const known = y.parts || {};
    const want = Object.keys(remote).filter((p) => remote[p] !== known[p] || y.fresh);
    const touched = new Set(want.concat(Object.keys(known).filter((p) => !(p in remote))));
    const R = new Map(), back = new Set();
    const read = async (list) => {
      const docs = list.length ? await Q.ownParts(y.uid, list) : {};
      for (const p of list) {
        const d = docs[p];
        // It changed again while being read: the next try gets it whole.
        if (!d || d.h !== remote[p]) throw fail('moving');
        let o;
        try { o = JSON.parse(d.d); } catch (e) { throw fail('broken'); }
        Object.keys(o).forEach((k) => { const x = o[k] || []; R.set(k, { p, u: +x[0] || 0, v: x[1], h: hash(JSON.stringify(x[1])) }); });
        touched.add(p);
      }
    };
    if (!y.replace) {
      await read(want);
      // A member deleted on this phone but changed on another comes back, with their check-ins: those are fetched too.
      if (!y.fresh) {
        const B = flat(y), L = records(S.state), more = new Set();
        R.forEach((r, k) => { if (kindOf(k) === 'm' && B.has(k) && !L.has(k) && B.get(k).h !== r.h) back.add(idOf(k)); });
        B.forEach((b, k) => { if (kindOf(k) === 'v' && back.has(k.split(':')[1]) && !touched.has(b.p) && remote[b.p]) more.add(b.p); });
        if (more.size) await read([...more]);
      }
    }
    const y1 = sy();
    if (!y1 || y1.uid !== y.uid) throw fail('stale');
    // While this phone is replacing the online copy, nothing comes from it: only its list is noted.
    const n = y1.replace ? 0 : quiet(() => merge(R, touched, !!y1.fresh, back));
    const y2 = sy();
    if (!y2 || y2.uid !== y.uid) throw fail('stale');
    y2.recs = y2.recs || {};
    touched.forEach((p) => { delete y2.recs[p]; });
    R.forEach((r, k) => { (y2.recs[r.p] = y2.recs[r.p] || {})[k] = mark(r.h, r.u); });
    y2.parts = remote; y2.n = +head.n || 0; y2.ut = head.ut;
    delete y2.fresh;
    quiet(() => S.syncSave());
    if (n || y1.fresh) changed = true;
    return !!n;
  }

  /* Sends what changed on this phone. Resolves to 'same' (nothing to send), 'sent', or 'conflict' when another
     phone saved first. */
  const BATCH = 4e6;   // bytes sent at most in one save (Firestore takes 10 MiB): a big gym's first save goes in a few
  async function push() {
    const y = sy(), L = records(S.state), B = flat(y), all = !!y.replace, e0 = edits;
    const parts = new Set(), changes = new Set(), t = secs(now());
    let moved = false;   // a record moved to another part (a payment's date changed month, say)
    L.forEach((l, k) => {
      const b = B.get(k);
      if (all || !b || b.h !== l.h || b.p !== l.p) { changes.add(k); parts.add(l.p); if (b && b.p !== l.p) { parts.add(b.p); moved = true; } }
    });
    B.forEach((b, k) => { if (!L.has(k)) { changes.add(k); parts.add(b.p); } });
    if (all) Object.keys(y.parts || {}).forEach((p) => parts.add(p));
    // When each change was made (as near as this phone knows), for choosing the later of two changes.
    y.dirty = y.dirty || {};
    let note = false;
    Object.keys(y.dirty).forEach((k) => { if (!changes.has(k)) { delete y.dirty[k]; note = true; } });
    changes.forEach((k) => { if (!y.dirty[k]) { y.dirty[k] = t; note = true; } });
    if (note) quiet(() => S.syncSave());
    if (!parts.size && y.ut) {
      // Nothing to send: everything here is online (a phone that has just signed in learns it here).
      if (!y.at) { y.at = Date.now(); quiet(() => S.syncSave()); }
      if (edits === e0) waiting = false;
      return 'same';
    }
    const out = [], byPart = new Map(), enc = new TextEncoder();   // out: [part, { d, h } or null when empty, its records' notes, bytes]
    L.forEach((l, k) => { if (parts.has(l.p)) { if (!byPart.has(l.p)) byPart.set(l.p, []); byPart.get(l.p).push(k); } });
    parts.forEach((p) => {
      const keys = byPart.get(p) || [], o = {}, rec = {};
      if (!keys.length) { out.push([p, null, null, 0]); return; }
      keys.forEach((k) => {
        const l = L.get(k), u = changes.has(k) ? y.dirty[k] : (B.get(k) || {}).u || 0;
        o[k] = [u, l.v]; rec[k] = mark(l.h, u);
      });
      const d = JSON.stringify(o), bytes = enc.encode(d).length;
      if (bytes > MAX_BYTES) throw fail('tooBig');
      out.push([p, { d, h: hash(d) }, rec, bytes]);
    });
    /* In batches, each a whole save: the online copy is complete after each one, with some of the changes in it.
       Only without moved records, which must leave one part and reach the other in the same save. At most 400
       parts a save (Firestore takes 500 writes in one). */
    const batches = [[]];
    let size = 0;
    out.forEach((x) => {
      const last = batches[batches.length - 1];
      if (!moved && last.length && (size + x[3] > BATCH || last.length >= 400)) { batches.push([]); size = 0; }
      batches[batches.length - 1].push(x); size += x[3];
    });
    let ut = y.ut || '', count = +y.n || 0;
    const list = Object.assign({}, y.parts || {});
    for (const b of batches) {
      const put = {}, drop = [];
      b.forEach(([p, doc]) => { if (doc) { put[p] = doc; list[p] = doc.h; } else { if (list[p]) drop.push(p); delete list[p]; } });
      const g = S.state.gym || {};
      const head = { n: count + 1, parts: JSON.stringify(list), dev: y.dev, v: VER, gym: String(g.name || '').slice(0, 60), mem: S.state.members.length };
      let res;
      try { res = await Q.ownSave(y.uid, put, drop, head, ut); } catch (e) {
        if (CONFLICT.includes(e.code)) return 'conflict';
        throw e;
      }
      if (res.at) skew = res.at - Date.now();
      ut = res.ut; count = head.n;
      const y2 = sy();
      if (!y2 || y2.uid !== y.uid) return 'sent';
      y2.recs = y2.recs || {};
      y2.dirty = y2.dirty || {};
      b.forEach(([p, doc, rec]) => {
        Object.keys(y2.recs[p] || {}).forEach((k) => { if (changes.has(k)) delete y2.dirty[k]; });
        if (doc) { y2.recs[p] = rec; Object.keys(rec).forEach((k) => { delete y2.dirty[k]; }); } else delete y2.recs[p];
      });
      y2.parts = Object.assign({}, list); y2.n = head.n; y2.ut = ut;
      quiet(() => S.syncSave());
    }
    const y3 = sy();
    if (!y3 || y3.uid !== y.uid) return 'sent';
    y3.at = Date.now();
    delete y3.replace;
    quiet(() => S.syncSave());
    if (edits === e0) waiting = false;
    return 'sent';
  }

  async function round(why) {
    const y0 = sy();
    if (!y0) return;
    // A change made here goes straight out; only if another phone saved first is the online copy fetched.
    let fetched = why === 'push' && !!y0.ut && !y0.fresh;
    for (let i = 0; i < 4; i++) {
      if (!fetched) { await pull(); fetched = true; }
      if (!on()) return;
      const r = await push();
      if (r !== 'conflict') return;
      fetched = false;
    }
    throw fail('busy');
  }

  /* ---------- when it runs ---------- */
  let busy = null, again = '', timer = 0, soonT = 0, lastErr = null, started = false, waiting = false, changed = false, hush = 0, edits = 0;
  // The app's own saves while combining don't count as changes made by the owner.
  function quiet(fn) { hush++; try { return fn(); } finally { hush--; } }
  function on() {
    const y = sy(), s = Q.session();
    return !!(y && y.uid && !y.off && Q.ready() && !S.state.example && (S.state.setup || y.fresh) && s && s.uid === y.uid);
  }
  const withLock = (fn) => (navigator.locks && navigator.locks.request ? navigator.locks.request('gymzaro-sync', fn) : fn());
  function emit() {
    const d = { changed, renamed: renamed.slice() };
    changed = false; renamed = [];
    try { document.dispatchEvent(new CustomEvent('gymzaro-sync', { detail: d })); } catch (e) { /* ignore */ }
  }
  function run(why) {
    if (!on()) { emit(); return Promise.resolve(); }
    if (busy) { if (!again || why !== 'poll') again = why; return busy; }
    clearTimeout(soonT); clearTimeout(timer);
    busy = withLock(() => round(why)).then(() => { lastErr = null; }, (e) => {
      lastErr = e;
      if (e && !['offline', 'moving', 'stale'].includes(e.code)) console.warn('Gymzaro online (login):', e.code || e);
    }).then(() => {
      busy = null;
      emit();
      if (again && on()) { const w = again; again = ''; run(w); } else { again = ''; schedule(); }
    });
    emit();
    return busy;
  }
  function schedule() {
    clearTimeout(timer);
    if (!started || !on()) return;
    const c = lastErr && lastErr.code;
    const wait = c === 'moving' || c === 'stale' || c === 'busy' ? 5e3 : c === 'PERMISSION_DENIED' || c === 'newer' || c === 'tooBig' ? 10 * 60e3
      : waiting ? 30e3 : now() - lastOther < 30 * 60e3 ? FAST : SLOW;
    timer = setTimeout(() => { if (document.hidden) schedule(); else run(waiting ? 'push' : 'poll'); }, wait);
  }
  // A change was saved on this phone: send it soon (a few changes in a row go together).
  function soon() { clearTimeout(soonT); soonT = setTimeout(() => run('push'), 2500); }
  function onSaved() { if (hush || !on()) return; edits++; waiting = true; soon(); emit(); }
  function onVis() { if (!on()) return; if (document.hidden) { if (waiting) run('push'); } else run('poll'); }
  const onBack = () => { if (on()) run('poll'); };
  const onHide = () => { if (on() && waiting) run('push'); };
  // The gym's app calls start() when it opens, and the function it returns when it closes.
  function start() {
    if (!started) {
      started = true;
      window.addEventListener('gymzaro-saved', onSaved);
      document.addEventListener('visibilitychange', onVis);
      window.addEventListener('online', onBack);
      window.addEventListener('pagehide', onHide);
    }
    if (on()) run('poll');
    return stop;
  }
  function stop() {
    if (!started) return;
    started = false;
    clearTimeout(timer); clearTimeout(soonT);
    window.removeEventListener('gymzaro-saved', onSaved);
    document.removeEventListener('visibilitychange', onVis);
    window.removeEventListener('online', onBack);
    window.removeEventListener('pagehide', onHide);
    if (on() && waiting) run('push');
  }

  /* ---------- for the gym's app ---------- */
  /* Where it stands: { st, email, at, code }. st: 'none' (no owner login here: Gymzaro online isn't set up, or the
     example gym), 'off', 'signedOut', 'gone' (the online copy was deleted from another phone), 'busy', 'err'
     (code says why), 'wait' (changes waiting to go online) or 'ok'. */
  function info() {
    const y = sy();
    if (!Q.ready() || S.state.example) return { st: 'none' };
    if (!y || !y.uid) return { st: 'off' };
    const o = { email: y.email || '', at: y.at || 0 }, s = Q.session();
    if (y.off) return Object.assign(o, { st: y.off });
    if (!s || s.uid !== y.uid) return Object.assign(o, { st: 'signedOut' });
    if (busy) return Object.assign(o, { st: 'busy' });
    if (lastErr && !['stale', 'moving', 'busy'].includes(lastErr.code)) return Object.assign(o, { st: 'err', code: lastErr.code });
    return Object.assign(o, { st: waiting || !y.at ? 'wait' : 'ok' });
  }
  const isOn = () => !!(sy() && sy().uid);
  // What this login keeps online (owners/{account}), or null. Needs a signed-in account.
  async function peek() {
    const s = Q.session();
    if (!s) throw fail('signedOut');
    const h = await Q.ownHead(s.uid);
    if (h && (+h.v || 1) > VER) throw fail('newer');
    return h;
  }
  /* Starts owner login on this phone, with the account that's signed in. mode: 'push' (this phone's gym goes online;
     nothing is online yet), 'adopt' (the online gym comes to this phone, replacing what's here) or 'replace' (this
     phone's gym replaces the online one; head is what peek() gave). Resolves once the first round is done. */
  function enable(mode, head) {
    const s = Q.session();
    if (!s) return Promise.reject(fail('signedOut'));
    const y = { uid: s.uid, email: s.email || '', dev: S.rand(10), n: 0, ut: '', parts: {}, recs: {}, dirty: {}, at: 0 };
    if (mode === 'adopt') y.fresh = 1;
    if (mode === 'replace' && head) {
      y.replace = 1; y.ut = head.ut; y.n = +head.n || 0;
      try { y.parts = JSON.parse(head.parts || '{}') || {}; } catch (e) { y.parts = {}; }
    }
    lastErr = null; waiting = mode !== 'adopt';
    quiet(() => S.syncSet(y));
    return run('first').then(() => { if (lastErr) throw lastErr; });
  }
  // Sends anything waiting now. Resolves to true when everything is online.
  async function flush() {
    if (!on()) return false;
    await run(waiting ? 'push' : 'poll');
    if (busy) await busy;
    const i = info();
    return i.st === 'ok';
  }
  // This phone's data replaces the online copy (after a backup is restored here).
  function replaceOnline() {
    const y = sy();
    if (!y) return Promise.resolve();
    y.replace = 1; delete y.fresh;
    quiet(() => S.syncSave());
    waiting = true; edits++;
    return run('push');
  }
  // Starts again after the online copy was deleted from another phone: this phone's copy goes online.
  function restart() {
    const y = sy();
    if (!y) return Promise.resolve();
    return enable('push');
  }
  // Deletes everything this login keeps online. This phone keeps its data, and stops saving online.
  async function dropOnline() {
    const y = sy(), s = Q.session();
    if (!y || !s || s.uid !== y.uid) throw fail('signedOut');
    const head = await Q.ownHead(y.uid);
    let parts = Object.keys(y.parts || {});
    if (head) { try { parts = Object.keys(JSON.parse(head.parts || '{}') || {}); } catch (e) { /* use the ones known here */ } }
    await Q.ownDrop(y.uid, parts);
    lastErr = null; waiting = false;
    quiet(() => S.syncSet(null));
    emit();
  }
  // This phone stops saving online (signing out, or starting again): its note of the online copy goes.
  function forget() { clearTimeout(timer); clearTimeout(soonT); lastErr = null; waiting = false; quiet(() => S.syncSet(null)); }

  CB.sync = { on, isOn, info, start, stop, run, flush, peek, enable, restart, replaceOnline, dropOnline, forget, records, hash, monthOf };
})();
