/* Gymzaro — shared UI helpers: formatting, icons, toasts, dialogs, QR codes, motion. */
(function () {
  'use strict';
  const CB = window.CB;
  const S = CB.store;

  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ESC[c]);
  const money = (n) => '₹' + Math.round(n || 0).toLocaleString('en-IN');
  const moneyShort = (n) => (n >= 1e5 ? '₹' + (n / 1e5).toFixed(1).replace(/\.0$/, '') + 'L' : n >= 1e3 ? '₹' + (n / 1e3).toFixed(n >= 1e4 ? 0 : 1).replace(/\.0$/, '') + 'k' : money(n));
  // "4 Jan". A date in another year and more than 4 months away gets its year, so a yearly plan bought on
  // 15 Jan doesn't look like it ended yesterday: "Valid till 14 Jan 2028".
  const date = (t, o) => {
    const d = new Date(t), far = d.getFullYear() !== new Date().getFullYear() && Math.abs(d.getTime() - Date.now()) > 120 * 864e5;
    return d.toLocaleDateString('en-IN', o || (far ? { day: 'numeric', month: 'short', year: 'numeric' } : { day: 'numeric', month: 'short' }));
  };
  const dateY = (t) => date(t, { day: 'numeric', month: 'short', year: 'numeric' });
  const time = (t) => new Date(t).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
  // "06:30" → "6:30 am"
  const hm = (s) => { const x = /^(\d{1,2}):(\d{2})$/.exec(s || ''); if (!x) return ''; const h = +x[1]; return (h % 12 || 12) + ':' + x[2] + (h < 12 ? ' am' : ' pm'); };
  const FULL_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  // Minutes after midnight → "4:00 pm"; 12 at night reads "midnight".
  const clock = (m) => (m % 1440 === 0 ? 'midnight' : hm(S.fromMin(m)));
  /* Opening hours (from S.hoursLink or a member's link) as rows of [label, text]:
     [['Morning', '5:30 am to 11:00 am'], ['Evening', '4:00 pm to 10:30 pm'], ['Sunday', 'Morning only']] */
  function hoursRows(h) {
    if (!h || !S.hasHours(h)) return [];
    const off = h.su === 'off';
    if (h.h === '24') return off ? [['Mon to Sat', 'Open 24 hours'], ['Sunday', 'Closed']] : [['Every day', 'Open 24 hours']];
    const span = (a, b) => hm(a) + ' to ' + clock(S.toMin(b));
    const two = !!(h.o2 && h.c2);
    const rows = two ? [['Morning', span(h.o, h.c)], ['Evening', span(h.o2, h.c2)]] : [[off ? 'Mon to Sat' : 'Every day', span(h.o, h.c)]];
    if (off) rows.push(['Sunday', 'Closed']);
    else if (two && h.su === 'am') rows.push(['Sunday', 'Morning only']);
    return rows;
  }
  // The same on one line, for posters and messages.
  const hoursLine = (h) => hoursRows(h).map((r) => r[0] + ': ' + r[1]).join(' · ');
  // { on, text: "Open now · closes 11:00 am" | "Closed now · opens at 4:00 pm" | "… opens tomorrow at 5:30 am" }
  function openText(h, t) {
    const x = S.openInfo(h, t);
    if (!x) return null;
    if (x.on) return { on: true, text: x.all ? 'Open now · 24 hours' : 'Open now · closes ' + clock(x.until) };
    const day = x.days === 0 ? '' : x.days === 1 ? 'tomorrow' : FULL_DAYS[(new Date(t || Date.now()).getDay() + x.days) % 7];
    return { on: false, text: 'Closed now · opens ' + (x.at === 0 ? day : (day ? day + ' at ' : 'at ') + clock(x.at)) };
  }
  const initials = (n) => String(n || '?').trim().split(/\s+/).map((s) => s[0]).slice(0, 2).join('').toUpperCase();
  const first = (n) => String(n || '').trim().split(/\s+/)[0];
  const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
  const reduced = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  // "today", "tomorrow", "in 5 days", "3 days ago"
  function rel(t) {
    const d = S.diffDays(Date.now(), t);
    if (d === 0) return 'today';
    if (d === 1) return 'tomorrow';
    if (d === -1) return 'yesterday';
    return d > 0 ? 'in ' + d + ' days' : -d + ' days ago';
  }
  function ago(t) {
    const m = Math.round((Date.now() - t) / 6e4);
    if (m < 2) return 'just now';
    if (m < 60) return m + ' min ago';
    const h = Math.round(m / 60);
    if (h < 24 && S.sod(t) === S.sod(Date.now())) return plural(h, 'hour') + ' ago';
    return rel(t);
  }

  const pref = (k, d) => { try { const v = localStorage.getItem('gymzaro-pref-' + k); return v == null ? d : v; } catch (e) { return d; } };
  const setPref = (k, v) => { try { localStorage.setItem('gymzaro-pref-' + k, v); } catch (e) { /* ignore */ } };

  /* Icons: 24px stroke paths, drawn with currentColor. */
  const P = {
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    back: '<path d="M15 5l-7 7 7 7"/>',
    chev: '<path d="M9 5l7 7-7 7"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    phone: '<path d="M5 4h3.5l2 5-2.5 1.5a11 11 0 0 0 5.5 5.5l1.5-2.5 5 2V19a2 2 0 0 1-2 2A17 17 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
    chat: '<path d="M4 20l1.3-3.9A8.5 8.5 0 1 1 8.4 19z"/><path d="M9 10.5h6M9 13.5h4"/>',
    scan: '<path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M4 12h16"/>',
    qr: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h2v2h-2zM18 18h2v2h-2zM14 18v2M18 14h2"/>',
    flame: '<path d="M12 3c.8 3.2 5 5.4 5 10.2a5 5 0 0 1-10 .3c0-2 .9-3.4 2-4.5.2 1.8 1 2.8 2 3.2-.2-3.4.2-6.4 1-9.2z"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.6a3.5 3.5 0 0 1 0 6.8M18.5 14a6 6 0 0 1 3 6"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    rupee: '<path d="M6 4h12M6 8.5h12M6 4h3.5a4.5 4.5 0 0 1 0 9H6l8.5 7"/>',
    alert: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5v.01"/>',
    bell: '<path d="M6 9a6 6 0 1 1 12 0c0 6 2.5 8 2.5 8h-17S6 15 6 9z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/>',
    refresh: '<path d="M20 11.5A8 8 0 1 0 17.7 17M20 4.5v7h-7"/>',
    home: '<path d="M4 10.5 12 4l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5H15v-6H9v6H5.5A1.5 1.5 0 0 1 4 19z"/>',
    card: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3 10h18M7 15h4"/>',
    bag: '<path d="M5.5 8h13l-1 12.5h-11zM9 8V7a3 3 0 0 1 6 0v1"/>',
    crown: '<path d="M4 8l4 3.5L12 5l4 6.5L20 8l-1.8 10H5.8z"/>',
    dumbbell: '<path d="M6.5 7v10M3.5 9.5v5M17.5 7v10M20.5 9.5v5M6.5 12h11"/>',
    bowl: '<path d="M3.5 11.5h17a8.5 8.5 0 0 1-17 0z"/><path d="M9 8c0-1.8 1.6-1.8 1.6-3.6M13.5 8c0-1.8 1.6-1.8 1.6-3.6"/>',
    drop: '<path d="M12 3.5s6 6.4 6 10.8a6 6 0 0 1-12 0c0-4.4 6-10.8 6-10.8z"/>',
    star: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>',
    pulse: '<path d="M3 12h4l2.5-5 4.5 10 2.5-5H21"/>',
    copy: '<rect x="8.5" y="8.5" width="12" height="12" rx="2"/><path d="M15.5 8.5v-3a2 2 0 0 0-2-2h-8a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h3"/>',
    chart: '<path d="M4 4v16h16"/><path d="M8 14l3.5-4 3 3L20 7"/>',
    userPlus: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M18.5 8v6M15.5 11h6"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0"/>',
    gift: '<rect x="3.5" y="8.5" width="17" height="4" rx="1"/><path d="M5 12.5v8h14v-8M12 8.5v12M12 8.5C10.6 5 7 4.3 7 6.6c0 1.4 1.8 1.9 5 1.9zM12 8.5c1.4-3.5 5-4.2 5-1.9 0 1.4-1.8 1.9-5 1.9z"/>',
    cake: '<path d="M4 20.5h16M5.5 20.5V14a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v6.5"/><path d="M5.5 16c1.1.9 2.1.9 3.2 0s2.1-.9 3.3 0 2.1.9 3.3 0 2.1-.9 3.2 0M12 12V8.5"/><path d="M12 6.2c-.8-.8-.8-1.8 0-2.7.8.9.8 1.9 0 2.7z"/>',
    pause: '<rect x="6.5" y="5" width="3.5" height="14" rx="1"/><rect x="14" y="5" width="3.5" height="14" rx="1"/>',
    play: '<path d="M8 5.5v13l10.5-6.5z"/>',
    scale: '<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M7.5 10.5a6 6 0 0 1 9 0M12 11l1.6-2.2"/>',
    gear: '<path d="M4 6.5h9M17 6.5h3M4 12h3M11 12h9M4 17.5h11M19 17.5h1"/><circle cx="15" cy="6.5" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="17.5" r="2"/>',
    lock: '<rect x="5" y="11" width="14" height="9.5" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
    download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
    upload: '<path d="M12 16V5M7 10l5-5 5 5M5 20h14"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1"/><path d="M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/>',
    moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
    pin: '<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.5"/>',
    inbox: '<path d="M4 13l2.5-7.5h11L20 13v5.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5z"/><path d="M4 13h4.5l1.5 2.5h4l1.5-2.5H20"/>',
    eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
    out: '<path d="M14 4h6v6M20 4l-8.5 8.5M18 14v4.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H10"/>',
    share: '<circle cx="18" cy="5.5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="18.5" r="2.5"/><path d="M8.2 10.8l7.6-4.1M8.2 13.2l7.6 4.1"/>',
    undo: '<path d="M8.5 5.5 4 10l4.5 4.5"/><path d="M4 10h10a5 5 0 0 1 0 10h-3"/>',
    wallet: '<path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H18v3"/><rect x="4" y="8" width="16" height="11.5" rx="2"/><path d="M16 13.75h.01"/>',
    target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><path d="M12 12h.01"/>',
    camera: '<path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2.3l1.4-2h5.6l1.4 2h2.3A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z"/><circle cx="12" cy="13" r="3.5"/>',
    ruler: '<path d="M3.5 15.5 15.5 3.5l5 5-12 12z"/><path d="M7 12l2 2M10 9l2 2M13 6l2 2"/>',
    globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.6 3.7 5.4 3.7 8.5s-1.2 5.9-3.7 8.5c-2.5-2.6-3.7-5.4-3.7-8.5s1.2-5.9 3.7-8.5z"/>',
    print: '<path d="M7 9V4h10v5M7 17H5a1.5 1.5 0 0 1-1.5-1.5v-5A1.5 1.5 0 0 1 5 9h14a1.5 1.5 0 0 1 1.5 1.5v5A1.5 1.5 0 0 1 19 17h-2"/><path d="M7 14h10v6H7z"/>',
    map: '<path d="M9 4.5 3.5 6.5v13l5.5-2 6 2 5.5-2v-13l-5.5 2z"/><path d="M9 4.5v13M15 6.5v13"/>',
    receipt: '<path d="M6 3.5h12v17l-2.5-1.5-2 1.5-1.5-1.5-1.5 1.5-2-1.5L6 20.5z"/><path d="M9 8h6M9 11.5h6M9 15h3.5"/>',
    bank: '<path d="M3 9.5 12 4l9 5.5"/><path d="M5 10v7.5M9.5 10v7.5M14.5 10v7.5M19 10v7.5M3 20h18"/>',
  };
  const icon = (n, c) => '<svg class="ic' + (c ? ' ' + c : '') + '" viewBox="0 0 24 24" aria-hidden="true">' + (P[n] || '') + '</svg>';
  const CAT_ICON = { training: 'dumbbell', nutrition: 'bowl', recovery: 'drop', other: 'star' };

  /* Toasts. An optional action, e.g. { label: 'Undo', fn }, keeps it up a little longer. */
  function toast(msg, kind, action) {
    const box = $('#toasts');
    if (!box) return;
    const el = document.createElement('div');
    el.className = 'toast ' + (kind || 'ok');
    el.setAttribute('role', 'status');
    el.innerHTML = icon(kind === 'warn' ? 'alert' : 'check') + '<span></span>';
    el.querySelector('span').textContent = msg;
    const gone = () => { el.classList.add('out'); setTimeout(() => el.remove(), 400); };
    if (action) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'toast-act'; b.textContent = action.label;
      b.addEventListener('click', () => { action.fn(); gone(); });
      el.appendChild(b);
      el.classList.add('has-act');
    }
    box.appendChild(el);
    while (box.children.length > 3) box.firstChild.remove();
    setTimeout(gone, action ? action.ms || 6000 : 3200);
  }

  /* Dialog. mount(card, close) wires up the body. On touch screens the keyboard
     isn't opened automatically unless o.focus is true. o.onClose runs once when the dialog
     closes or another dialog takes its place (e.g. to turn the camera off). */
  let modalSeq = 0, lastFocus = null, onKey = null, closeCur = null, leaveCur = null;
  const finePointer = () => !!(window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches);
  function leave() {
    const f = leaveCur;
    leaveCur = null;
    if (f) { try { f(); } catch (e) { console.error(e); } }
  }
  function modal(title, body, mount, o) {
    o = o || {};
    leave();
    const box = $('#modal'), seq = ++modalSeq;
    if (!box.classList.contains('open')) lastFocus = document.activeElement;
    box.innerHTML = '<div class="modal-back" data-close></div><div class="modal-card' + (o.cls ? ' ' + o.cls : '') + '" role="dialog" aria-modal="true" aria-labelledby="modalTitle"><div class="modal-head"><h3 id="modalTitle"></h3><button class="icon-btn" type="button" data-close aria-label="Close">' + icon('x') + '</button></div><div class="modal-body">' + body + '</div></div>';
    $('#modalTitle', box).textContent = title;
    box.hidden = false;
    requestAnimationFrame(() => box.classList.add('open'));
    const close = () => {
      if (seq !== modalSeq) return;
      leave();
      box.classList.remove('open');
      document.removeEventListener('keydown', onKey);
      setTimeout(() => { if (seq === modalSeq) { box.hidden = true; box.innerHTML = ''; } }, 260);
      if (lastFocus && lastFocus.focus && document.contains(lastFocus)) lastFocus.focus();
      // Lets a screen show changes that arrived while the popup was open (owner login).
      setTimeout(() => { try { document.dispatchEvent(new CustomEvent('gymzaro-modal-closed')); } catch (e) { /* ignore */ } }, 0);
    };
    if (onKey) document.removeEventListener('keydown', onKey);
    onKey = (e) => { if (e.key === 'Escape') close(); };
    closeCur = close;
    document.addEventListener('keydown', onKey);
    $$('[data-close]', box).forEach((b) => b.addEventListener('click', close));
    const card = $('.modal-card', box);
    leaveCur = o.onClose || null;
    if (mount) mount(card, close);
    if (o.focus !== false && (o.focus || finePointer())) {
      const f = $('.modal-body [autofocus]', card) || $('.modal-body textarea, .modal-body input:not([type=radio]):not([type=checkbox]):not([type=hidden]), .modal-body select', card);
      if (f) setTimeout(() => f.focus(), 80);
    } else {
      setTimeout(() => { const h = $('#modalTitle', card); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } }, 80);
    }
    return close;
  }
  const modalOpen = () => { const b = $('#modal'); return !!(b && !b.hidden && b.classList.contains('open')); };
  // Close whatever dialog is open (used when moving to another view).
  const closeModal = () => { const b = $('#modal'); if (closeCur && b && !b.hidden) closeCur(); };

  function confirm(o) {
    modal(o.title, '<p class="muted">' + o.text + '</p><div class="modal-actions"><button class="btn ghost" type="button" data-close>' + esc(o.cancel || 'Cancel') + '</button><button class="btn ' + (o.danger ? 'red' : 'primary') + '" type="button" id="cfOk">' + esc(o.ok || 'OK') + '</button></div>',
      (card, close) => { $('#cfOk', card).addEventListener('click', () => { close(); o.onOk(); }); }, { focus: false });
  }

  function copy(text, what) {
    const fail = () => toast('Copy was blocked here. Select the text and copy it.', 'warn');
    try { navigator.clipboard.writeText(text).then(() => toast((what || 'Text') + ' copied'), fail); } catch (e) { fail(); }
  }

  // A page shown inside another page (such as a preview pane) usually can't start downloads.
  const canDownload = () => { try { return window.self === window.top; } catch (e) { return false; } };
  function download(name, text, type) {
    if (!canDownload()) return false;
    try {
      const url = URL.createObjectURL(new Blob([text], { type: type || 'text/plain' }));
      const a = document.createElement('a');
      a.href = url; a.download = name; a.rel = 'noopener';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      return true;
    } catch (e) { return false; }
  }
  function pickFile(accept, cb) {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = accept || '';
    inp.addEventListener('change', () => {
      const f = inp.files && inp.files[0];
      if (!f) return;
      const rd = new FileReader();
      rd.onload = () => cb(String(rd.result || ''), f.name);
      rd.onerror = () => toast('That file couldn’t be read', 'warn');
      rd.readAsText(f);
    });
    inp.click();
  }

  // Save a picture or other file the app made (for text, use download).
  function downloadBlob(name, blob) {
    if (!canDownload()) return false;
    try {
      const url = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = url; a.download = name; a.rel = 'noopener';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      return true;
    } catch (e) { return false; }
  }

  /* Installing Gymzaro like an app. Chrome and Edge offer it through a prompt the app can open; on an iPhone it's
     Share, then Add to Home Screen. Screens that offer it listen for 'gymzaro-installable'. */
  let installEv = null;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEv = e; document.dispatchEvent(new CustomEvent('gymzaro-installable')); });
  window.addEventListener('appinstalled', () => { installEv = null; toast('Gymzaro is on your home screen'); });
  const standalone = () => !!((window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone);
  const install = {
    can: () => !!installEv,
    installed: standalone,
    ios: () => /iphone|ipad|ipod/i.test(navigator.userAgent || '') && !standalone(),
    run() {
      if (!installEv) return Promise.resolve(false);
      const e = installEv;
      installEv = null;
      try { e.prompt(); } catch (err) { return Promise.resolve(false); }
      return e.userChoice.then((c) => c && c.outcome === 'accepted').catch(() => false);
    },
  };

  const waHref = (num, text) => 'https://wa.me/' + (num || '') + '?text=' + encodeURIComponent(text);
  /* WhatsApp: the message can be edited, then WhatsApp opens with it written.
     o: { title, who, phone, num (digits with country code, or '' to pick the chat), text, onSend, note, preview } */
  function msgModal(o) {
    modal(o.title || 'WhatsApp message',
      (o.who ? '<p class="muted">' + esc(o.who) + (o.phone ? ' · <span class="nowrap">' + esc(o.phone) + '</span>' : '') + '</p>' : '') +
      '<label class="lbl" for="waText">Message</label><textarea id="waText" rows="6"></textarea>' +
      '<div class="modal-actions"><button class="btn ghost" type="button" data-copy>' + icon('copy') + ' Copy</button>' +
      (o.preview ? '' : '<a class="btn wa" id="waGo" target="_blank" rel="noopener">' + icon('chat') + ' Open WhatsApp</a>') + '</div>' +
      '<p class="fine">' + esc(o.note || (o.num ? 'Opens WhatsApp with this message written. Press send.' : 'Opens WhatsApp with this message written. Choose the chat and press send.')) + '</p>',
      (card, close) => {
        const ta = $('#waText', card), go = $('#waGo', card);
        ta.value = o.text;
        const upd = () => { if (go) go.href = waHref(o.num, ta.value); };
        upd();
        ta.addEventListener('input', upd);
        $('[data-copy]', card).addEventListener('click', () => copy(ta.value, 'Message'));
        if (go) go.addEventListener('click', () => { if (o.onSend) o.onSend(); setTimeout(close, 60); });
      }, { focus: false });
  }

  /* Small trend line (weigh-ins). Scales evenly with its container. */
  function spark(vals, label) {
    if (vals.length < 2) return '';
    const W = 300, H = 70, PD = 7;
    const min = Math.min(...vals), max = Math.max(...vals), span = Math.max(0.5, max - min);
    const x = (i) => PD + i * (W - 2 * PD) / (vals.length - 1);
    const y = (v) => PD + (1 - (v - min) / span) * (H - 2 * PD);
    const line = vals.map((v, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1)).join('');
    const n = vals.length - 1;
    return '<svg class="spark" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(label) + '"><path class="sp-a" d="' + line + 'L' + x(n).toFixed(1) + ' ' + H + 'L' + x(0).toFixed(1) + ' ' + H + 'Z"/><path class="sp-l" d="' + line + '" pathLength="1"/><circle class="sp-p" cx="' + x(n).toFixed(1) + '" cy="' + y(vals[n]).toFixed(1) + '" r="4.5"/></svg>';
  }

  /* Motion helpers */
  function tween(a, b, ms, fn, done) {
    if (reduced() || ms <= 0) { fn(b); if (done) done(); return; }
    const t0 = performance.now();
    const step = (t) => {
      const p = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - p, 3);
      fn(a + (b - a) * e);
      if (p < 1) requestAnimationFrame(step); else if (done) done();
    };
    requestAnimationFrame(step);
  }
  function runCount(el) {
    const to = parseFloat(el.dataset.count) || 0, isMoney = el.dataset.fmt === 'money';
    tween(0, to, 1400, (v) => { el.textContent = isMoney ? money(v) : Math.round(v).toLocaleString('en-IN'); });
  }
  let revealObs = null;
  function reveal(root) {
    const els = $$('.rv, [data-count]', root);
    if (!('IntersectionObserver' in window)) { els.forEach((el) => el.classList.add('in')); return; }
    if (!revealObs) {
      revealObs = new IntersectionObserver((list) => list.forEach((en) => {
        if (!en.isIntersecting) return;
        const el = en.target;
        el.classList.add('in');
        if (el.dataset.count != null) runCount(el);
        revealObs.unobserve(el);
      }), { rootMargin: '0px 0px -6% 0px' });
    }
    els.forEach((el) => revealObs.observe(el));
  }
  function resetReveal() { if (revealObs) { revealObs.disconnect(); revealObs = null; } }

  function tilt(el, max) {
    if (reduced() || (window.matchMedia && matchMedia('(hover: none)').matches)) return;
    const host = el.parentElement;
    host.addEventListener('pointermove', (e) => {
      const r = host.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
      el.style.setProperty('--ry', (px * max).toFixed(2) + 'deg');
      el.style.setProperty('--rx', (-py * max).toFixed(2) + 'deg');
    });
    host.addEventListener('pointerleave', () => { el.style.setProperty('--ry', '0deg'); el.style.setProperty('--rx', '0deg'); });
  }

  // Cards with .glow get a soft light that follows the pointer.
  document.addEventListener('pointermove', (e) => {
    const el = e.target && e.target.closest ? e.target.closest('.glow') : null;
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', (e.clientX - r.left) + 'px');
    el.style.setProperty('--my', (e.clientY - r.top) + 'px');
  }, { passive: true });

  /* Confetti: one shared canvas and loop. */
  let parts = [], running = false;
  function confetti(x, y) {
    if (reduced()) return;
    const c = $('#confetti');
    if (!c) return;
    const ctx = c.getContext('2d'), dpr = Math.min(2, window.devicePixelRatio || 1);
    if (!running) { c.width = innerWidth * dpr; c.height = innerHeight * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
    const cx = x == null ? innerWidth / 2 : x, cy = y == null ? innerHeight / 3 : y;
    const cols = ['#d4ff3a', '#ff4136', '#ffffff', '#ffb020'];
    const t = performance.now();
    for (let i = 0; i < 90; i++) {
      const a = Math.random() * Math.PI * 2, v = 4 + Math.random() * 9;
      parts.push({ x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 6, s: 5 + Math.random() * 6, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.35, c: cols[i % 4], t });
    }
    if (!running) { running = true; requestAnimationFrame(loop); }
    function loop(now) {
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      parts = parts.filter((p) => now - p.t < 1900);
      parts.forEach((p) => {
        p.vy += 0.32; p.vx *= 0.985; p.x += p.vx; p.y += p.vy; p.r += p.vr;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - (now - p.t) / 1900);
        ctx.translate(p.x, p.y); ctx.rotate(p.r);
        ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
        ctx.restore();
      });
      if (parts.length) requestAnimationFrame(loop);
      else { running = false; ctx.clearRect(0, 0, innerWidth, innerHeight); }
    }
  }
  const burstAt = (el) => { if (!el) return; const r = el.getBoundingClientRect(); confetti(r.left + r.width / 2, r.top + r.height / 2); };

  /* QR code as crisp SVG (qrcode-generator, MIT). The text goes in as UTF-8 bytes, so a gym's own uploaded QR with
     letters beyond English comes out exactly as it was (plain English text is the same either way). */
  function qrSvg(text, label, level) {
    if (typeof window.qrcode !== 'function') return '<svg class="qr" viewBox="0 0 10 10"><rect width="10" height="10" fill="#fff"/></svg>';
    const q = window.qrcode(0, level || 'M');
    let bin = '';
    new TextEncoder().encode(String(text == null ? '' : text)).forEach((b) => { bin += String.fromCharCode(b); });
    q.addData(bin);
    q.make();
    const n = q.getModuleCount();
    let d = '';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += 'M' + x + ' ' + y + 'h1v1h-1z';
    return '<svg class="qr" viewBox="-2 -2 ' + (n + 4) + ' ' + (n + 4) + '" shape-rendering="crispEdges" role="img" aria-label="' + esc(label || 'QR code') + '"><rect x="-2" y="-2" width="' + (n + 4) + '" height="' + (n + 4) + '" fill="#fff"/><path d="' + d + '" fill="#0c0c0e"/></svg>';
  }

  /* Typing guards for every form: a phone field takes only numbers (and + - ( ) . and spaces),
     a PIN only digits, and an amount only digits, commas and a dot. Anything else doesn't appear, and the
     field gives a small shake so it's clear the key was ignored. */
  const KEEP = {
    tel: (v) => v.replace(/[^\d\s()+.-]/g, '').replace(/(?!^)\+/g, ''),
    pin: (v) => v.replace(/\D/g, ''),
    num: (v) => v.replace(/[^\d,.]/g, ''),
  };
  function guardKind(el) {
    if (!el || el.tagName !== 'INPUT') return '';
    if (el.type === 'tel') return 'tel';
    if (el.getAttribute('inputmode') !== 'numeric' || el.type === 'number') return '';
    return el.type === 'password' || el.maxLength === 4 ? 'pin' : 'num';
  }
  function nudge(el) {
    el.classList.remove('typed-wrong'); void el.offsetWidth; el.classList.add('typed-wrong');
    clearTimeout(el._tw); el._tw = setTimeout(() => el.classList.remove('typed-wrong'), 700);
  }
  document.addEventListener('input', (e) => {
    const el = e.target, kind = guardKind(el);
    if (!kind || e.isComposing) return;
    const v = el.value, out = KEEP[kind](v);
    if (out === v) return;
    const c = el.selectionStart == null ? v.length : el.selectionStart, at = KEEP[kind](v.slice(0, c)).length;
    el.value = out;
    try { el.setSelectionRange(at, at); } catch (err) { /* some inputs have no caret */ }
    nudge(el);
  }, true);

  // A big tick that draws itself, for "done" screens.
  const okMark = '<div class="ok-big"><svg viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="25"/><path d="M15 27l7 7 15-16"/></svg></div>';

  CB.ui = {
    okMark, FULL_DAYS, clock, hoursRows, hoursLine, openText, nudge,
    $, $$, esc, money, moneyShort, date, dateY, time, hm, rel, ago, initials, first, plural, reduced, pref, setPref,
    icon, CAT_ICON, toast, modal, modalOpen, closeModal, confirm, copy, canDownload, download, downloadBlob, pickFile, waHref, msgModal, spark, install,
    tween, reveal, resetReveal, tilt, confetti, burstAt, qrSvg,
  };
})();
