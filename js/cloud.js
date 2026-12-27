/* Gymzaro — Gymzaro online: carries members' QR check-ins to their gym's phone, and keeps each gym's Gymzaro plan.
   It talks to Firebase (Google's database for apps) with plain web requests, so no extra code is loaded.
   What it keeps online:
     gyms/{gym ID}                     the gym's name, the key printed in its QR and which account owns it
     gyms/{gym ID}/members/{member ID} one secret code per member, so only real members can check in
     gyms/{gym ID}/checkins/{ID_day}   a check-in, until the gym's phone picks it up and deletes it
     pages/{gym ID}                    the gym's page (its plans, prices, timings and WhatsApp number, as in its page
                                       link), so a new person who scans the check-in QR sees it; anyone can read it
     billing/{plan code}               the gym's Gymzaro plan: its name, area, WhatsApp number, how many members it
                                       has, and how long it has paid for (see js/plan.js)
     pays/{ID}                         a gym's "I've paid" note, until Gymzaro's admin has checked it
     owners/{account}/…                with owner login only: the gym's own data (members, payments and the rest),
                                       which only the owner's account can read (see js/sync.js)
   Without owner login, members' names, phone numbers, plans and payments never leave the gym's device.
   Who may read or write what is set by the rules in firestore.rules. */
(function () {
  'use strict';
  const CB = window.CB, C = CB.config;
  // Gymzaro's admin page keeps its sign-in apart from the gym app's (it sets CB.authKey).
  const AUTH_KEY = CB.authKey || 'gymzaro-auth-v1';

  const fb = () => C.firebase || {};
  // Is Gymzaro online set up (js/config.js filled in)?
  const ready = () => !!(fb().apiKey && fb().projectId);
  const key = () => encodeURIComponent(fb().apiKey);
  const root = () => 'projects/' + fb().projectId + '/databases/(default)/documents';
  const docName = (path) => root() + '/' + path;
  const docUrl = (path) => C.dbUrl + '/' + docName(path);

  /* Errors carry .code: 'offline' (no internet), 'signedOut', or what the service said, such as
     PERMISSION_DENIED, ALREADY_EXISTS, NOT_FOUND, EMAIL_EXISTS or INVALID_LOGIN_CREDENTIALS. */
  function fail(code, status) {
    const e = new Error(code);
    e.code = code;
    e.status = status || 0;
    return e;
  }
  // How long a request may take: a minute, and more for a big save (at least 20 KB a second), even on a weak signal.
  const WAIT = 60e3, PER_BYTE = 1 / 20;
  async function call(url, opts) {
    // A request that hangs (the signal dropped) is given up after that, like no internet, and tried again later.
    const ctl = typeof AbortController === 'function' ? new AbortController() : null;
    const len = opts && typeof opts.body === 'string' ? opts.body.length : 0;
    const tm = ctl ? setTimeout(() => ctl.abort(), WAIT + len * PER_BYTE) : 0;
    let res, body = null;
    try {
      try { res = await fetch(url, Object.assign({ cache: 'no-store' }, opts, ctl ? { signal: ctl.signal } : null)); } catch (e) { throw fail('offline'); }
      try { body = await res.json(); } catch (e) { if (ctl && ctl.signal.aborted) throw fail('offline'); body = null; }
    } finally { clearTimeout(tm); }
    if (!res.ok) {
      const er = (body && body.error) || {}, msg = String(er.message || ''), first = msg.split(/[\s:]/)[0];
      // The sign-in service puts its reason in the message ("WEAK_PASSWORD : Password should be…"); the database in status.
      let code = /^[A-Z]+_[A-Z_]+$/.test(first) ? first : er.status || 'HTTP_' + res.status;
      // Set-up mistakes, told apart so the gym app can say what to fix.
      if (/API key not valid/i.test(msg)) code = 'BAD_KEY';
      else if (/database \S+ does not exist|has not been used in project/i.test(msg)) code = 'NO_DATABASE';
      throw fail(code, res.status);
    }
    return body;
  }
  const json = (method, data) => ({ method, headers: { 'Content-Type': 'application/json' }, body: data == null ? undefined : JSON.stringify(data) });

  /* ---------- the gym owner's account ----------
     Kept on this device only, never in a backup. A new phone signs in again with the same email and password. */
  function session() {
    try {
      const s = JSON.parse(localStorage.getItem(AUTH_KEY));
      return s && s.p === fb().projectId && s.rt ? s : null;
    } catch (e) { return null; }
  }
  function keepSession(s) {
    try { if (s) localStorage.setItem(AUTH_KEY, JSON.stringify(s)); else localStorage.removeItem(AUTH_KEY); } catch (e) { /* ignore */ }
  }
  // Sign in, or make a new account when create is true.
  async function signIn(email, password, create) {
    const r = await call(C.authUrl + '/accounts:' + (create ? 'signUp' : 'signInWithPassword') + '?key=' + key(), json('POST', { email, password, returnSecureToken: true }));
    const s = { p: fb().projectId, uid: r.localId, email: r.email || email, id: r.idToken, rt: r.refreshToken, exp: Date.now() + (Number(r.expiresIn) || 3600) * 1000 };
    keepSession(s);
    return s;
  }
  const signOut = () => keepSession(null);
  // Sends a "reset your password" email.
  const resetPassword = (email) => call(C.authUrl + '/accounts:sendOobCode?key=' + key(), json('POST', { requestType: 'PASSWORD_RESET', email }));

  // A sign-in pass lasts an hour; a fresh one is fetched when it's nearly used up.
  let renewing = null;
  async function token(force) {
    const s = session();
    if (!s) throw fail('signedOut');
    if (!force && s.exp - 120000 > Date.now()) return s.id;
    if (!renewing) {
      renewing = call(C.tokenUrl + '/token?key=' + key(), { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(s.rt) })
        .then((r) => {
          const n = Object.assign({}, s, { id: r.id_token, rt: r.refresh_token || s.rt, exp: Date.now() + (Number(r.expires_in) || 3600) * 1000 });
          keepSession(n);
          return n.id;
        }, (e) => {
          // The account was removed, its password changed or the sign-in was cancelled: sign in again.
          if (e.status === 400 || e.status === 401 || e.status === 403) { keepSession(null); throw fail('signedOut'); }
          throw e;
        })
        .finally(() => { renewing = null; });
    }
    return renewing;
  }

  /* ---------- the database ---------- */
  async function db(method, url, data, signed) {
    const go = async (force) => {
      const o = json(method, data);
      if (signed) o.headers.Authorization = 'Bearer ' + (await token(force));
      return call(url + (url.indexOf('?') >= 0 ? '&' : '?') + 'key=' + key(), o);
    };
    try { return await go(false); } catch (e) {
      if (signed && e.code === 'UNAUTHENTICATED') return go(true);
      throw e;
    }
  }
  const commit = (writes, signed) => db('POST', C.dbUrl + '/' + root() + ':commit', { writes }, signed);
  function fields(o) {
    const f = {};
    Object.keys(o).forEach((k) => { f[k] = typeof o[k] === 'number' ? { integerValue: String(Math.round(o[k])) } : { stringValue: String(o[k]) }; });
    return f;
  }
  // Times come with up to 9 digits after the second; some browsers only read 3.
  const when = (s) => Date.parse(String(s || '').replace(/(\.\d{3})\d+/, '$1'));
  function plain(doc) {
    const o = {}, f = (doc && doc.fields) || {};
    Object.keys(f).forEach((k) => {
      const v = f[k];
      o[k] = 'stringValue' in v ? v.stringValue : 'integerValue' in v ? Number(v.integerValue) : 'timestampValue' in v ? when(v.timestampValue) : 'doubleValue' in v ? v.doubleValue : null;
    });
    return o;
  }
  const writeNew = (path, data, stamp) => ({ update: { name: docName(path), fields: fields(data) }, currentDocument: { exists: false }, updateTransforms: [{ fieldPath: stamp, setToServerValue: 'REQUEST_TIME' }] });

  /* ---------- the gym's side ---------- */
  /* Makes the gym's online record for its QR (qr: { id, key }). Resolves to 'made', or 'ours' when this account
     already has it (made on another phone, or before a backup was restored). Rejects with code 'taken' when
     another account owns it. */
  async function claimGym(qr, name) {
    const s = session();
    if (!s) throw fail('signedOut');
    name = String(name || '').slice(0, 60);
    let o = null;
    try { o = plain(await db('GET', docUrl('gyms/' + qr.id), null, true)); } catch (e) { if (e.code !== 'NOT_FOUND') throw e; }
    if (!o) {
      try {
        await commit([writeNew('gyms/' + qr.id, { owner: s.uid, key: qr.key, name }, 'made')], true);
        return 'made';
      } catch (e) {
        // Someone else made it a moment ago.
        if (e.code === 'ALREADY_EXISTS' || e.code === 'FAILED_PRECONDITION') throw fail('taken');
        throw e;
      }
    }
    if (o.owner !== s.uid) throw fail('taken');
    if (o.key !== qr.key || o.name !== name) await setGym(qr, name);
    return 'ours';
  }
  // A new QR key (the old QR stops working) or a new gym name.
  const setGym = (qr, name) => db('PATCH', docUrl('gyms/' + qr.id) + '?updateMask.fieldPaths=key&updateMask.fieldPaths=name', { fields: fields({ key: qr.key, name: String(name || '').slice(0, 60) }) }, true);
  // Members' secret codes: list is [{ id, s }]. At most 200 in one go.
  async function putMembers(gid, list) {
    for (let i = 0; i < list.length; i += 200) {
      await commit(list.slice(i, i + 200).map((x) => ({ update: { name: docName('gyms/' + gid + '/members/' + x.id), fields: fields({ s: x.s }) } })), true);
    }
  }
  async function dropMembers(gid, ids) {
    for (let i = 0; i < ids.length; i += 200) await commit(ids.slice(i, i + 200).map((id) => ({ delete: docName('gyms/' + gid + '/members/' + id) })), true);
  }
  // Check-ins waiting for the gym: [{ m, s, c, t, name }], where t is when each reached Gymzaro online.
  async function inbox(gid) {
    const r = await db('GET', docUrl('gyms/' + gid + '/checkins') + '?pageSize=300', null, true);
    return ((r && r.documents) || []).map((d) => Object.assign(plain(d), { name: d.name }));
  }
  async function clear(names) {
    for (let i = 0; i < names.length; i += 200) await commit(names.slice(i, i + 200).map((n) => ({ delete: n })), true);
  }
  // The gym's page (code: the text of its page link). Only the gym's own account can write it.
  const pagePut = (gid, code) => commit([{ update: { name: docName('pages/' + gid), fields: fields({ d: code }) },
    updateTransforms: [{ fieldPath: 't', setToServerValue: 'REQUEST_TIME' }] }], true);

  /* ---------- the member's side ----------
     o: { gid, key (from the gym's QR), m (member ID), s (their secret code), day ('YYYYMMDD'), c }.
     c is when they scanned, for a check-in that waited on the phone for a signal; 0 means now.
     Resolves to the time Gymzaro online took it. One check-in per member per day. */
  async function checkIn(o) {
    const r = await commit([writeNew('gyms/' + o.gid + '/checkins/' + o.m + '_' + o.day, { m: o.m, s: o.s, k: o.key, day: o.day, c: Math.max(0, Math.round(o.c || 0)) }, 't')], false);
    return when(r && r.commitTime) || Date.now();
  }

  // A new person scanned a gym's check-in QR: the gym's page, by the QR ID in it. '' when the gym keeps none online.
  async function pageGet(gid) {
    try { return String(plain(await db('GET', docUrl('pages/' + gid), null, false)).d || ''); } catch (e) { if (e.code === 'NOT_FOUND') return ''; throw e; }
  }

  /* ---------- the gym's Gymzaro plan (js/plan.js) ----------
     billing/{plan code}: the gym's name (n), area (a), WhatsApp number (p), member count (c) and when its plan began
     on its phone (st); made is when the record was made, and s when the gym's app last looked in. Only Gymzaro's
     admin sets paid (the plan runs until then) and no (when the admin turned down a payment note).
     None of this needs the gym to sign in: the plan code is a long random code only the gym's phone knows. */
  async function billGet(code) {
    try { return plain(await db('GET', docUrl('billing/' + code), null, false)); } catch (e) { if (e.code === 'NOT_FOUND') return null; throw e; }
  }
  // Each resolves to the time Gymzaro online took it, which also tells the phone the right time.
  async function billMake(code, info) {
    const w = writeNew('billing/' + code, info, 'made');
    w.updateTransforms.push({ fieldPath: 's', setToServerValue: 'REQUEST_TIME' });
    const r = await commit([w], false);
    return when(r && r.commitTime) || 0;
  }
  async function billInfo(code, info) {
    const r = await commit([{ update: { name: docName('billing/' + code), fields: fields(info) }, updateMask: { fieldPaths: Object.keys(info) }, currentDocument: { exists: true }, updateTransforms: [{ fieldPath: 's', setToServerValue: 'REQUEST_TIME' }] }], false);
    return when(r && r.commitTime) || 0;
  }
  // "I've paid": o is { g: plan code, amt, mo: months, ref: the UPI reference or '', n: the gym's name }.
  const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  function newId() {
    const a = new Uint8Array(20);
    crypto.getRandomValues(a);
    return Array.from(a, (x) => ABC[x % ABC.length]).join('');
  }
  async function payNote(o) {
    const r = await commit([writeNew('pays/' + newId(), o, 't')], false);
    return when(r && r.commitTime) || 0;
  }

  /* ---------- Gymzaro's admin page (admin.html) ----------
     Only accounts listed as admin in firestore.rules can do these. */
  // Every record in billing or pays: [{ id, ...fields }].
  async function adminList(col) {
    const out = [];
    let next = '';
    do {
      const r = await db('GET', docUrl(col) + '?pageSize=300' + (next ? '&pageToken=' + encodeURIComponent(next) : ''), null, true);
      ((r && r.documents) || []).forEach((d) => out.push(Object.assign(plain(d), { id: String(d.name).split('/').pop() })));
      next = (r && r.nextPageToken) || '';
    } while (next && out.length < 10000);
    return out;
  }
  // Sets paid or no on a gym's plan (o: { paid } or { no }), and removes the payment note it was for (pay: its ID).
  function adminSet(code, o, pay) {
    const w = [{ update: { name: docName('billing/' + code), fields: fields(o) }, updateMask: { fieldPaths: Object.keys(o) }, currentDocument: { exists: true } }];
    if (pay) w.push({ delete: docName('pays/' + pay) });
    return commit(w, true);
  }
  const adminDrop = (path) => commit([{ delete: docName(path) }], true);

  /* ---------- owner login: the gym's data, kept online under the owner's account (js/sync.js) ----------
     owners/{account}               n (how many times it changed), parts (JSON: { part: its fingerprint }), dev (the
                                    phone that changed it last), t (when), v (the format), gym (name), mem (members)
     owners/{account}/parts/{part}  d (the part's records, JSON) and h (its fingerprint)
     Only the account itself can read or change them (firestore.rules). */
  // The list of parts, or null when nothing is online for this account. ut is Firestore's updateTime for it.
  async function ownHead(uid) {
    let d;
    try { d = await db('GET', docUrl('owners/' + uid), null, true); } catch (e) { if (e.code === 'NOT_FOUND') return null; throw e; }
    return Object.assign(plain(d), { ut: String(d.updateTime || '') });
  }
  // Some parts: { part: { d, h } or null }. A few at a time.
  async function ownParts(uid, keys) {
    const out = {};
    for (let i = 0; i < keys.length; i += 6) {
      await Promise.all(keys.slice(i, i + 6).map(async (k) => {
        try { out[k] = plain(await db('GET', docUrl('owners/' + uid + '/parts/' + k), null, true)); } catch (e) { if (e.code !== 'NOT_FOUND') throw e; out[k] = null; }
      }));
    }
    return out;
  }
  /* Saves changed parts (put: { part: { d, h } }), removes empty ones (drop: [part]) and the new list (head), all at
     once, and only if the list is still the one this phone last saw (ut, its updateTime; '' when there was none).
     If another phone saved first, it's refused (FAILED_PRECONDITION, ALREADY_EXISTS or NOT_FOUND) and nothing changes.
     Resolves to { ut: the list's new updateTime, at: when Gymzaro online took it }. */
  async function ownSave(uid, put, drop, head, ut) {
    const w = Object.keys(put).map((k) => ({ update: { name: docName('owners/' + uid + '/parts/' + k), fields: fields(put[k]) } }));
    drop.forEach((k) => w.push({ delete: docName('owners/' + uid + '/parts/' + k) }));
    w.push({ update: { name: docName('owners/' + uid), fields: fields(head) }, currentDocument: ut ? { updateTime: ut } : { exists: false }, updateTransforms: [{ fieldPath: 't', setToServerValue: 'REQUEST_TIME' }] });
    const r = await commit(w, true), res = (r && r.writeResults) || [];
    return { ut: String((res[res.length - 1] || {}).updateTime || ''), at: when(r && r.commitTime) || 0 };
  }
  // Removes everything this account keeps online: its parts first, then the list.
  async function ownDrop(uid, parts) {
    for (let i = 0; i < parts.length; i += 200) await commit(parts.slice(i, i + 200).map((k) => ({ delete: docName('owners/' + uid + '/parts/' + k) })), true);
    await commit([{ delete: docName('owners/' + uid) }], true);
  }

  CB.cloud = { ready, session, signIn, signOut, resetPassword, claimGym, setGym, putMembers, dropMembers, inbox, clear, pagePut, checkIn, pageGet,
    billGet, billMake, billInfo, payNote, adminList, adminSet, adminDrop, ownHead, ownParts, ownSave, ownDrop };
})();
