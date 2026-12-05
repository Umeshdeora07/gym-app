/* Comeback — shared UI helpers: formatting, icons, toasts, dialogs, charts, motion. */
(function () {
  'use strict';
  const CB = window.CB;
  const S = CB.store;

  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ESC[c]);
  const money = (n) => '₹' + Math.round(n).toLocaleString('en-IN');
  const moneyShort = (n) => (n >= 1e5 ? '₹' + (n / 1e5).toFixed(1).replace(/\.0$/, '') + 'L' : n >= 1e3 ? '₹' + Math.round(n / 1e3) + 'k' : money(n));
  const date = (t, o) => new Date(t).toLocaleDateString('en-IN', o || { day: 'numeric', month: 'short' });
  const time = (t) => new Date(t).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
  const fmtHour = (h) => (h % 12 || 12) + (h < 12 ? ' am' : ' pm');
  const initials = (n) => n.trim().split(/\s+/).map((s) => s[0]).slice(0, 2).join('').toUpperCase();
  const first = (n) => n.trim().split(/\s+/)[0];
  const short = (n) => { const p = n.trim().split(/\s+/); return p.length > 1 ? p[0] + ' ' + p[p.length - 1][0] + '.' : p[0]; };
  const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
  const reduced = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

  const pref = (k, d) => { try { const v = localStorage.getItem('comeback-pref-' + k); return v == null ? d : v; } catch (e) { return d; } };
  const setPref = (k, v) => { try { localStorage.setItem('comeback-pref-' + k, v); } catch (e) { /* ignore */ } };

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
    grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>',
    alert: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5v.01"/>',
    bell: '<path d="M6 9a6 6 0 1 1 12 0c0 6 2.5 8 2.5 8h-17S6 15 6 9z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/>',
    home: '<path d="M4 10.5 12 4l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5H15v-6H9v6H5.5A1.5 1.5 0 0 1 4 19z"/>',
    card: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3 10h18M7 15h4"/>',
    bag: '<path d="M5.5 8h13l-1 12.5h-11zM9 8V7a3 3 0 0 1 6 0v1"/>',
    trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3.5 4M16 6h3a3 3 0 0 1-3.5 4M12 13v3.5M8.5 20.5h7l-.8-4h-5.4z"/>',
    crown: '<path d="M4 8l4 3.5L12 5l4 6.5L20 8l-1.8 10H5.8z"/>',
    dumbbell: '<path d="M6.5 7v10M3.5 9.5v5M17.5 7v10M20.5 9.5v5M6.5 12h11"/>',
    bowl: '<path d="M3.5 11.5h17a8.5 8.5 0 0 1-17 0z"/><path d="M9 8c0-1.8 1.6-1.8 1.6-3.6M13.5 8c0-1.8 1.6-1.8 1.6-3.6"/>',
    jar: '<path d="M8 3.5h8v3H8z"/><path d="M7 6.5h10l1 3V19a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V9.5z"/><path d="M6 12.5h12"/>',
    pulse: '<path d="M3 12h4l2.5-5 4.5 10 2.5-5H21"/>',
    drop: '<path d="M12 3.5s6 6.4 6 10.8a6 6 0 0 1-12 0c0-4.4 6-10.8 6-10.8z"/>',
    zap: '<path d="M13 2.5 4.5 13.5H11L10 21.5l8.5-11H12z"/>',
    refresh: '<path d="M20 11.5A8 8 0 1 0 17.7 17M20 4.5v7h-7"/>',
    copy: '<rect x="8.5" y="8.5" width="12" height="12" rx="2"/><path d="M15.5 8.5v-3a2 2 0 0 0-2-2h-8a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h3"/>',
    filter: '<path d="M4 5h16l-6 7.5V19l-4-2v-4.5z"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h10"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
    moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
    star: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>',
    gauge: '<path d="M4 17a8 8 0 1 1 16 0"/><path d="M12 17l4-5.5"/>',
    chart: '<path d="M4 4v16h16"/><path d="M8 14l3.5-4 3 3L20 7"/>',
    userPlus: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M18.5 8v6M15.5 11h6"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0"/>',
    gift: '<rect x="3.5" y="8.5" width="17" height="4" rx="1"/><path d="M5 12.5v8h14v-8M12 8.5v12M12 8.5C10.6 5 7 4.3 7 6.6c0 1.4 1.8 1.9 5 1.9zM12 8.5c1.4-3.5 5-4.2 5-1.9 0 1.4-1.8 1.9-5 1.9z"/>',
    cake: '<path d="M4 20.5h16M5.5 20.5V14a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v6.5"/><path d="M5.5 16c1.1.9 2.1.9 3.2 0s2.1-.9 3.3 0 2.1.9 3.3 0 2.1-.9 3.2 0M12 12V8.5"/><path d="M12 6.2c-.8-.8-.8-1.8 0-2.7.8.9.8 1.9 0 2.7z"/>',
    pause: '<rect x="6.5" y="5" width="3.5" height="14" rx="1"/><rect x="14" y="5" width="3.5" height="14" rx="1"/>',
    play: '<path d="M8 5.5v13l10.5-6.5z"/>',
    scale: '<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M7.5 10.5a6 6 0 0 1 9 0M12 11l1.6-2.2"/>',
  };
  const icon = (n, c) => '<svg class="ic' + (c ? ' ' + c : '') + '" viewBox="0 0 24 24" aria-hidden="true">' + (P[n] || '') + '</svg>';

  /* Toasts */
  function toast(msg, kind) {
    const box = $('#toasts');
    if (!box) return;
    const el = document.createElement('div');
    el.className = 'toast ' + (kind || 'ok');
    el.innerHTML = icon(kind === 'warn' ? 'alert' : 'check') + '<span></span>';
    el.querySelector('span').textContent = msg;
    box.appendChild(el);
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 400); }, 3200);
  }

  /* Dialog. mount(card, close) wires up the body. */
  let modalSeq = 0, lastFocus = null, onKey = null;
  function modal(title, body, mount) {
    const box = $('#modal'), seq = ++modalSeq;
    lastFocus = document.activeElement;
    box.innerHTML = '<div class="modal-back" data-close></div><div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="modalTitle"><div class="modal-head"><h3 id="modalTitle"></h3><button class="icon-btn" type="button" data-close aria-label="Close">' + icon('x') + '</button></div><div class="modal-body">' + body + '</div></div>';
    $('#modalTitle', box).textContent = title;
    box.hidden = false;
    requestAnimationFrame(() => box.classList.add('open'));
    const close = () => {
      if (seq !== modalSeq) return;
      box.classList.remove('open');
      document.removeEventListener('keydown', onKey);
      setTimeout(() => { if (seq === modalSeq) { box.hidden = true; box.innerHTML = ''; } }, 260);
      if (lastFocus && lastFocus.focus && document.contains(lastFocus)) lastFocus.focus();
    };
    if (onKey) document.removeEventListener('keydown', onKey);
    onKey = (e) => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    $$('[data-close]', box).forEach((b) => b.addEventListener('click', close));
    const card = $('.modal-card', box);
    if (mount) mount(card, close);
    const f = $('.modal-body textarea, .modal-body input:not([type=radio]), .modal-body select', card) || $('.modal-body input:checked', card);
    if (f) setTimeout(() => f.focus(), 80);
    return close;
  }

  function copy(text) {
    const fail = () => toast('Copy was blocked here. Select the text and copy it.', 'warn');
    try { navigator.clipboard.writeText(text).then(() => toast('Copied'), fail); } catch (e) { fail(); }
  }

  /* WhatsApp: message is editable, then opens WhatsApp ready to send. */
  function waModal(m, text, onSend) {
    const name = esc(first(m.name));
    modal('Message ' + first(m.name),
      '<p class="muted">' + esc(m.name) + ' · <span class="nowrap">' + esc(m.phone) + '</span></p>' +
      '<label class="lbl" for="waText">Message</label><textarea id="waText" rows="6"></textarea>' +
      '<div class="modal-actions"><button class="btn ghost" type="button" data-copy>' + icon('copy') + ' Copy</button>' +
      '<a class="btn wa" id="waGo" target="_blank" rel="noopener">' + icon('chat') + ' Open WhatsApp</a></div>' +
      '<p class="fine">Opens WhatsApp with this message written. Choose ' + name + '\'s chat and press send.</p>',
      (card, close) => {
        const ta = $('#waText', card), go = $('#waGo', card);
        const num = CB.config.waDirect ? m.phone.replace(/\D/g, '') : '';
        ta.value = text;
        const upd = () => { go.href = 'https://wa.me/' + num + '?text=' + encodeURIComponent(ta.value); };
        upd();
        ta.addEventListener('input', upd);
        $('[data-copy]', card).addEventListener('click', () => copy(ta.value));
        go.addEventListener('click', () => { if (onSend) onSend(); setTimeout(close, 60); });
      });
  }

  /* Pause a plan. Shared by the owner dashboard (self = false) and the member app (self = true). */
  function pauseModal(m, self, onDone) {
    const left = S.fx.pauseLeft(m);
    const opts = [7, 14, 21, 30].filter((d) => d <= left);
    if (!opts.length) { toast((self ? 'You’ve' : first(m.name) + ' has') + ' used all ' + S.PAUSE_DAYS + ' pause days this year', 'warn'); return; }
    const d0 = opts.indexOf(14) >= 0 ? 14 : opts[0];
    modal(self ? 'Pause your plan' : 'Pause ' + first(m.name) + '’s plan',
      '<p class="muted">' + (self ? 'Travelling or unwell? Pause instead of losing days.' : 'For a member who’s travelling, unwell or busy with exams.') + ' The plan’s end date moves by the same number of days' + (self ? '.' : ', and they stay off the red list while they’re away.') + '</p>' +
      '<div class="picks" role="radiogroup" aria-label="Pause length">' + opts.map((d) => '<label class="pick"><input type="radio" name="pz" value="' + d + '"' + (d === d0 ? ' checked' : '') + '><span>' + d + ' days</span></label>').join('') + '</div>' +
      '<div class="m-card sum"><div><span>Back on</span><span id="pzBack"></span></div><div><span>Plan now ends</span><span id="pzEnd"></span></div><div><span>Pause days left this year</span><span id="pzLeft"></span></div></div>' +
      '<div class="modal-actions"><button class="btn ghost" type="button" data-close>Cancel</button><button class="btn primary" type="button" id="pzGo"></button></div>' +
      '<p class="fine">' + (self ? 'Check in any time to end the pause early. Unused days stay in your allowance.' : 'Checking in ends the pause early. Unused days go back into their allowance.') + '</p>',
      (card, close) => {
        const go = $('#pzGo', card);
        const days = () => +$('input[name=pz]:checked', card).value;
        const upd = () => {
          const d = days();
          $('#pzBack', card).textContent = date(S.addDays(S.sod(Date.now()), d), { weekday: 'short', day: 'numeric', month: 'short' });
          $('#pzEnd', card).innerHTML = '<s>' + date(m.expiry) + '</s>' + date(S.addDays(m.expiry, d), { day: 'numeric', month: 'short', year: 'numeric' });
          $('#pzLeft', card).textContent = (left - d) + ' of ' + S.PAUSE_DAYS;
          go.textContent = 'Pause for ' + d + ' days';
        };
        card.addEventListener('change', upd);
        upd();
        go.addEventListener('click', () => { const d = days(); if (S.pause(m.id, d)) { close(); onDone(d); } });
      });
  }

  /* Small trend line (weigh-ins). Scales evenly with its container. */
  function spark(vals, label) {
    if (vals.length < 2) return '';
    const W = 300, H = 70, P = 7;
    const min = Math.min(...vals), max = Math.max(...vals), span = Math.max(0.5, max - min);
    const x = (i) => P + i * (W - 2 * P) / (vals.length - 1);
    const y = (v) => P + (1 - (v - min) / span) * (H - 2 * P);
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
    for (let i = 0; i < 110; i++) {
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

  /* QR code as crisp SVG (qrcode-generator, MIT). */
  function qrSvg(text, label) {
    if (typeof window.qrcode !== 'function') return '<svg class="qr" viewBox="0 0 10 10"><rect width="10" height="10" fill="#fff"/></svg>';
    const q = window.qrcode(0, 'M');
    q.addData(text);
    q.make();
    const n = q.getModuleCount();
    let d = '';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += 'M' + x + ' ' + y + 'h1v1h-1z';
    return '<svg class="qr" viewBox="-2 -2 ' + (n + 4) + ' ' + (n + 4) + '" shape-rendering="crispEdges" role="img" aria-label="' + esc(label || 'QR code') + '"><rect x="-2" y="-2" width="' + (n + 4) + '" height="' + (n + 4) + '" fill="#fff"/><path d="' + d + '" fill="#0c0c0e"/></svg>';
  }

  /* Typical check-ins by hour, 5 am – 11 pm, current hour lit. */
  function hourBars(avg) {
    const hrs = [];
    for (let h = 5; h <= 23; h++) hrs.push(h);
    const max = Math.max(0.1, ...hrs.map((h) => avg[h]));
    const nowH = new Date().getHours();
    const pos = (h) => (((h - 5) + 0.5) / hrs.length * 100).toFixed(1) + '%';
    return '<div class="hbars">' + hrs.map((h, i) => '<span class="' + (h === nowH ? 'now' : '') + '" style="--h:' + Math.max(5, avg[h] / max * 100).toFixed(1) + '%;--i:' + i + '" title="' + fmtHour(h) + ': about ' + Math.round(avg[h]) + ' check-ins"></span>').join('') + '</div>' +
      '<div class="hb-x"><span style="left:0;transform:none">5 am</span><span style="left:' + pos(12) + '">Noon</span><span style="left:' + pos(18) + '">6 pm</span><span style="right:0;left:auto;transform:none">11 pm</span></div>';
  }
  function crowdWord(live, avg) {
    const peak = Math.max(1, ...avg);
    const r = live / peak;
    return live === 0 ? 'Empty right now' : r < 0.35 ? 'Quiet right now' : r < 0.75 ? 'Moderately busy' : 'Packed';
  }

  /* Line chart with hover readout, drawn at real pixel size. */
  function niceStep(v) { const p = Math.pow(10, Math.floor(Math.log10(Math.max(1, v)))), f = v / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; }
  function lineChart(box, data, unit) {
    const draw = () => {
      const W = box.clientWidth, H = box.clientHeight;
      if (!W || !H) return;
      const small = W < 520, L = small ? 30 : 38, R = 12, T = 14, B = 28;
      const max = Math.max(4, ...data.map((d) => d.n));
      const step = niceStep(max / 4), top = Math.ceil(max / step) * step;
      const x = (i) => L + (i * (W - L - R)) / (data.length - 1);
      const y = (v) => T + (1 - v / top) * (H - T - B);
      let grid = '';
      for (let v = 0; v <= top; v += step) grid += '<line class="gl" x1="' + L + '" x2="' + (W - R) + '" y1="' + y(v) + '" y2="' + y(v) + '"/><text x="' + (L - 8) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + v + '</text>';
      data.forEach((d, i) => {
        const fromEnd = data.length - 1 - i;
        if (fromEnd % 7 === 0 && !(small && fromEnd === 21)) grid += '<text x="' + x(i) + '" y="' + (H - 7) + '" text-anchor="' + (fromEnd === 0 ? 'end' : 'middle') + '">' + (fromEnd === 0 && S.diffDays(d.t, Date.now()) === 1 ? 'Yesterday' : date(d.t)) + '</text>';
      });
      const pts = data.map((d, i) => [x(i), y(d.n)]);
      const line = 'M' + pts.map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L');
      const area = line + 'L' + x(data.length - 1) + ' ' + y(0) + 'L' + x(0) + ' ' + y(0) + 'Z';
      const lp = pts[pts.length - 1];
      box.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Line chart of daily ' + unit + '"><defs><linearGradient id="lgA" x1="0" x2="0" y1="0" y2="1"><stop offset="0" style="stop-color:#d4ff3a;stop-opacity:.28"/><stop offset="1" style="stop-color:#d4ff3a;stop-opacity:0"/></linearGradient></defs>' + grid +
        '<path class="area" d="' + area + '" fill="url(#lgA)"/><path class="ln" d="' + line + '" pathLength="1"/><circle class="pt" cx="' + lp[0] + '" cy="' + lp[1] + '" r="4.5"/>' +
        '<line class="cur" x1="0" x2="0" y1="' + T + '" y2="' + (H - B) + '"/><circle class="hov" r="5" cx="-20" cy="-20"/></svg><div class="tip"></div>';
      const svg = $('svg', box), tip = $('.tip', box), cur = $('.cur', box), hov = $('.hov', box);
      svg.addEventListener('pointermove', (e) => {
        const r = svg.getBoundingClientRect();
        const i = Math.max(0, Math.min(data.length - 1, Math.round(((e.clientX - r.left) - L) / ((W - L - R) / (data.length - 1)))));
        const px = x(i), py = y(data[i].n);
        cur.setAttribute('x1', px); cur.setAttribute('x2', px); cur.style.opacity = 1;
        hov.setAttribute('cx', px); hov.setAttribute('cy', py);
        tip.textContent = date(data[i].t, { weekday: 'short', day: 'numeric', month: 'short' }) + ' · ' + data[i].n + ' ' + unit;
        tip.style.left = Math.max(80, Math.min(W - 80, px)) + 'px';
        tip.style.top = py + 'px';
        tip.style.opacity = 1;
      });
      svg.addEventListener('pointerleave', () => { tip.style.opacity = 0; cur.style.opacity = 0; hov.setAttribute('cx', -20); });
    };
    const ro = new ResizeObserver(draw);
    ro.observe(box);
    return ro;
  }

  CB.ui = {
    $, $$, esc, money, moneyShort, date, time, fmtHour, initials, first, short, plural, reduced, pref, setPref,
    icon, toast, modal, copy, waModal, pauseModal, spark, tween, reveal, resetReveal, tilt, confetti, burstAt, qrSvg, hourBars, crowdWord, lineChart,
  };
})();
