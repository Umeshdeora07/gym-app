/* Gymzaro — bills as PDF files.
   Two kinds: the gym's receipt for a member's payment, and Gymzaro's receipt for a gym's Gymzaro plan.
   Each is drawn on an A4 canvas, then saved as a one-page PDF made right here (no outside library), so it works
   offline too. The PDF also carries the bill's words as hidden text, so it can be searched and copied from.
   The gym shares it from the phone's share menu (WhatsApp, then the member's chat), or downloads it.
   No GST: a bill only shows GST when the business has a GST number. */
(function () {
  'use strict';
  const CB = window.CB, S = CB.store, U = CB.ui, C = CB.config || {};
  const { $, esc, icon, money, dateY, plural } = U;

  /* ---------- what goes on a bill ----------
     { no, date, from: { name, lines, logo }, to: { name, lines }, side: { lbl, title, lines },
       items: [{ name, sub, period, amt }], total, due (or null), pay: [[label, value]], valid: { lbl, date } or null,
       note: [[text, bold]], made, file, who } */
  const tidy = (a) => a.map((x) => String(x == null ? '' : x).trim()).filter(Boolean);
  const site = () => { const h = location.host; return !h || /^(localhost|[\d.]+)(:\d+)?$/.test(h) ? 'gymzaro.netlify.app' : h; };

  // A member's payment, and any paid with it.
  function forPayment(pid) {
    const r = S.billFor(pid);
    if (!r) return null;
    const pays = r.pays, p0 = pays[0], last = pays[pays.length - 1], g = S.state.gym, m = S.member(p0.mid);
    const months = (p) => { const pl = S.plan(p.item); return pl ? pl.months : 0; };
    const bal = (p) => /^Balance: /.test(p.label);
    const sub = (p) => (bal(p) ? 'Balance payment' : p.kind === 'plan' ? 'Gym membership' + (months(p) ? ', ' + plural(months(p), 'month') : '') : p.kind === 'addon' ? 'Extra' : '');
    const plan = pays.find((p) => p.kind === 'plan' && !bal(p));
    const ended = pays.find((p) => p.to);
    const notes = tidy(pays.map((p) => p.note));
    return {
      no: r.no, date: p0.t,
      from: { name: g.name || 'Gym', lines: tidy([g.area, g.phone ? 'Phone ' + g.phone : '']) },
      to: { name: (m && m.name) || p0.name || 'Member', lines: tidy([p0.mid ? 'Member ID ' + p0.mid : '', m && m.phone ? 'Phone ' + m.phone : '']) },
      side: plan
        ? { lbl: 'Plan', title: (S.plan(plan.item) || {}).name || plan.label.replace(/ plan$/, ''), lines: tidy([months(plan) ? plural(months(plan), 'month') : '', plan.from ? 'From ' + dateY(plan.from) : '']) }
        : pays.length > 1
          ? { lbl: 'Paid for', title: pays.every(bal) ? 'Balance payment' : plural(pays.length, 'item'), lines: [pays.map((p) => p.label.replace(/^Balance: /, '')).join(', ')] }
          : { lbl: 'Paid for', title: p0.label, lines: tidy([sub(p0)]) },
      items: pays.map((p) => ({ name: p.label, sub: sub(p), period: p.from && p.to ? dateY(p.from) + ' to ' + dateY(p.to) : '', amt: p.amount })),
      total: pays.reduce((n, p) => n + p.amount, 0),
      due: typeof last.due === 'number' ? last.due : null,
      pay: [['Paid by', Array.from(new Set(pays.map((p) => S.METHODS[p.method] || p.method))).join(', ')], ['Paid on', dateY(last.t)]].concat(notes.length ? [['Note', notes.join('; ')]] : []),
      valid: ended ? { lbl: 'Your plan is valid till', date: dateY(ended.to) } : null,
      note: [['Thank you for training with us!', 1], [' Show this receipt at the front desk if you’re asked about your payment.']],
      made: 'Made with Gymzaro',
      file: 'Receipt ' + r.no + ' ' + (g.name || 'Gym'),
      who: m ? U.first(m.name) : '',
    };
  }

  /* Gymzaro's bill for a gym, from what the admin page saved when it confirmed the payment:
     x: { no, t: when confirmed, pt: when the gym said it paid, amt, mo, ref, from, to, n: gym, a: area, p: phone },
     code: the gym's plan code (its first 6 letters show). */
  function forGymzaro(x, code) {
    const mail = (C.support && C.support.email) || '';
    return {
      no: x.no, date: x.t,
      from: { name: 'Gymzaro', lines: ['Simple gym software for India', site() + (mail ? ' · ' + mail : '')], logo: true },
      to: { name: x.n || 'Your gym', lines: tidy([x.a, x.p ? 'Phone ' + x.p : '']) },
      side: { lbl: 'Gymzaro plan', title: 'Plan code ' + String(code || '').slice(0, 6), lines: ['One gym', plural(x.mo, 'month')] },
      items: [{ name: 'Gymzaro plan', sub: 'Gym software for one gym, ' + plural(x.mo, 'month'), period: x.from && x.to ? dateY(x.from) + ' to ' + dateY(x.to) : '', amt: x.amt }],
      total: x.amt, due: 0,
      pay: [['Paid by', 'UPI'], ['Paid on', dateY(x.pt || x.t)], ['UPI reference', x.ref || '—']],
      valid: x.to ? { lbl: 'Your Gymzaro plan is paid until', date: dateY(x.to) } : null,
      note: [['Thank you for using Gymzaro!', 1], [mail ? ' Questions about this bill? Email ' + mail + ' with your plan code.' : ' Questions about this bill? Message us with your plan code.']],
      made: site(),
      file: 'Gymzaro bill ' + x.no,
      who: '',
    };
  }

  /* ---------- amounts in words, the Indian way (lakh, crore) ---------- */
  const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const two = (n) => (n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? '-' + ONES[n % 10] : ''));
  const three = (n) => tidy([n >= 100 ? ONES[Math.floor(n / 100)] + ' Hundred' : '', two(n % 100)]).join(' ');
  function inWords(n) {
    n = Math.floor(Math.abs(n));
    if (!n) return 'Zero';
    const cr = Math.floor(n / 1e7), lk = Math.floor(n / 1e5) % 100, th = Math.floor(n / 1e3) % 100;
    return tidy([cr ? inWords(cr) + ' Crore' : '', lk ? two(lk) + ' Lakh' : '', th ? two(th) + ' Thousand' : '', three(n % 1000)]).join(' ');
  }
  const words = (n) => 'Rupees ' + inWords(Math.round(n || 0)) + ' only';
  const rs = (n) => money(n) + '.00';

  /* ---------- drawing (in points: an A4 page is 595 × 842) ---------- */
  const W = 595.28, H = 841.89, MM = 72 / 25.4;
  const INK = '#15161a', SOFT = '#3f4350', MUTE = '#6b7080', LINE = '#e3e5ea', DARK = '#17171b', LIME = '#d4ff3a', GREEN = '#15803d';
  const FD = "Archivo, 'Arial Narrow', Arial, sans-serif", FB = "Inter, system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif";

  function draw(ctx, b) {
    const texts = [];
    const fnt = (F) => F[0] + ' ' + F[1] + 'px ' + F[2];
    const width = (s, F, ls) => { ctx.font = fnt(F); return ctx.measureText(s).width + (ls || 0) * Math.max(0, Array.from(s).length - 1); };
    // Text whose line box starts at top and is L tall. o: { c: colour, a: 'right' | 'center', ls: letter spacing, up: capitals }
    function line(s, x, top, L, F, o) {
      o = o || {};
      s = String(s == null ? '' : s);
      if (o.up) s = s.toUpperCase();
      if (!s) return 0;
      const ls = o.ls || 0, w = width(s, F, ls), y = top + L / 2 + F[1] * 0.35;
      const x0 = o.a === 'right' ? x - w : o.a === 'center' ? x - w / 2 : x;
      ctx.font = fnt(F);
      ctx.fillStyle = o.c || INK;
      if (ls) { let cx = x0; Array.from(s).forEach((ch) => { ctx.fillText(ch, cx, y); cx += ctx.measureText(ch).width + ls; }); }
      else ctx.fillText(s, x0, y);
      texts.push({ s, x: x0, y, size: F[1], w });
      return w;
    }
    // The longest start of s that fits in max, with … when cut.
    function fit(s, F, max) {
      s = String(s || '');
      if (width(s, F) <= max) return s;
      let a = Array.from(s);
      while (a.length > 1 && width(a.join('') + '…', F) > max) a.pop();
      return a.join('').trimEnd() + '…';
    }
    // Lines of text in max wide. parts: [[text, F, colour]], so a bold start can run into plain words.
    function wrap(parts, max) {
      const out = [];
      let cur = [], w = 0;
      parts.forEach(([t, F, c]) => {
        String(t).split(/(\s+)/).filter((x) => x).forEach((tok) => {
          const tw = width(tok, F), sp = /^\s+$/.test(tok);
          if (sp && !cur.length) return;
          if (!sp && w + tw > max && cur.length) { out.push(cur); cur = []; w = 0; }
          if (!sp && tw > max) tok = fit(tok, F, max);
          cur.push([tok, F, c]); w += width(tok, F);
        });
      });
      if (cur.length) out.push(cur);
      return out.map((l) => { while (l.length && /^\s+$/.test(l[l.length - 1][0])) l.pop(); return l; });
    }
    function runs(l, x, top, L) { let cx = x; l.forEach(([t, F, c]) => { cx += /^\s+$/.test(t) ? width(t, F) : line(t, cx, top, L, F, { c }); }); }
    function rr(x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    }
    const box = (x, y, w, h, r, fill, stroke, lw) => { rr(x, y, w, h, r); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 0.8; ctx.stroke(); } };
    const rule = (x0, x1, y, lw, c) => { ctx.fillStyle = c; ctx.fillRect(x0, y, x1 - x0, lw); };
    // Gymzaro's mark, s points wide.
    function mark(x, y, s) {
      ctx.save();
      ctx.translate(x, y); ctx.scale(s / 34, s / 34);
      box(0.5, 0.5, 33, 33, 9.5, DARK, 'rgba(255,255,255,.14)', 1);
      ctx.beginPath(); ctx.moveTo(11.2, 11.5); ctx.lineTo(22.8, 11.5); ctx.lineTo(11.2, 22.5); ctx.lineTo(22.8, 22.5);
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke();
      box(7.3, 7.3, 3.4, 8.4, 1.7, LIME); box(23.3, 18.3, 3.4, 8.4, 1.7, LIME);
      ctx.restore();
    }

    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, W, H);
    ctx.textBaseline = 'alphabetic';
    const X0 = 15 * MM, X1 = W - 15 * MM, CW = X1 - X0;
    let y = 14 * MM;

    /* The dark band: who the bill is from, and its number and date. */
    const PX = 9 * MM, PY = 8 * MM, F_REC = [800, 21, FD], F_DT = [400, 9.5, FB], F_DD = [600, 9.5, FB], RL = 9.5 * 1.45;
    const rows = [['Receipt no.', b.no], ['Date', dateY(b.date)]];
    const ddW = Math.max(...rows.map((r) => width(r[1], F_DD))), dtW = Math.max(...rows.map((r) => width(r[0], F_DT)));
    const rightW = Math.max(width('RECEIPT', F_REC, 0.6), dtW + 4 * MM + ddW);
    const rightH = 21 + 3.5 * MM + rows.length * RL + (rows.length - 1) * 1.2 * MM;
    const tile = 16 * MM, gap = 4.5 * MM, textMax = CW - 2 * PX - rightW - 8 * MM - tile - gap;
    // A long name gets smaller, then goes onto two lines.
    let ns = 18;
    while (ns > 13 && width(b.from.name, [800, ns, FD]) > textMax) ns -= 0.5;
    const F_NAME = [800, ns, FD], nameL = ns * 1.1, fl = b.from.lines.slice(0, 2);
    const names = width(b.from.name, F_NAME) > textMax ? wrap([[b.from.name, F_NAME, '#fff']], textMax).slice(0, 2).map((l) => l.map((x) => x[0]).join('')) : [b.from.name];
    const leftTextH = nameL * names.length + (fl.length ? 1.2 * MM + fl.length * 9 * 1.5 : 0), leftH = Math.max(tile, leftTextH);
    const headH = Math.max(leftH, rightH) + 2 * PY, top = y + PY;
    box(X0, y, CW, headH, 5 * MM, DARK);
    const tileY = top + (leftH - tile) / 2;
    if (b.from.logo) mark(X0 + PX, tileY, tile);
    else {
      box(X0 + PX, tileY, tile, tile, 4 * MM, LIME);
      line(initialsOf(b.from.name), X0 + PX + tile / 2, tileY, tile, [800, 17, FD], { a: 'center', c: DARK });
    }
    let ty = top + (leftH - leftTextH) / 2;
    const tx = X0 + PX + tile + gap;
    names.forEach((s, i) => { line(fit(i ? s + (names.join(' ').length < b.from.name.length ? '…' : '') : s, F_NAME, textMax), tx, ty, nameL, F_NAME, { c: '#fff' }); ty += nameL; });
    ty += 1.2 * MM;
    fl.forEach((s) => { line(fit(s, [400, 9, FB], textMax), tx, ty, 13.5, [400, 9, FB], { c: '#b9bdc7' }); ty += 13.5; });
    const RX = X1 - PX;
    line('RECEIPT', RX, top, 21, F_REC, { a: 'right', c: LIME, ls: 0.6 });
    let ry = top + 21 + 3.5 * MM;
    rows.forEach((r) => {
      line(r[0], RX - ddW - 4 * MM, ry, RL, F_DT, { a: 'right', c: '#b9bdc7' });
      line(r[1], RX, ry, RL, F_DD, { a: 'right', c: '#fff' });
      ry += RL + 1.2 * MM;
    });
    y += headH + 10 * MM;

    /* Who paid, and what for. */
    const colW = (CW - 4 * MM - 10 * MM) / 2, F_LBL = [600, 8, FB], LL = 8 * 1.45, F_WHO = [700, 12.5, FB], F_TXT = [400, 10.5, FB], TL = 10.5 * 1.45;
    const party = (p, x, lbl) => {
      let py = y;
      line(lbl, x, py, LL, F_LBL, { c: MUTE, ls: 1.1, up: true }); py += LL + 2 * MM;
      line(fit(p.name || p.title, F_WHO, colW), x, py, 12.5 * 1.45, F_WHO); py += 12.5 * 1.45 + 0.8 * MM;
      (p.lines || []).slice(0, 3).forEach((s) => { line(fit(s, F_TXT, colW), x, py, TL, F_TXT, { c: SOFT }); py += TL; });
      return py - y;
    };
    const ph = Math.max(party(b.to, X0 + 2 * MM, 'Received from'), party(b.side, X0 + 2 * MM + colW + 10 * MM, b.side.lbl));
    y += ph + 8 * MM;

    /* The items. */
    const c1 = X0 + 3 * MM, c2 = X0 + 0.42 * CW, c3 = X1 - 3 * MM, F_TH = [600, 8, FB];
    line('Item', c1, y, LL, F_TH, { c: MUTE, ls: 1, up: true });
    line('Period', c2, y, LL, F_TH, { c: MUTE, ls: 1, up: true });
    line('Amount', c3, y, LL, F_TH, { c: MUTE, ls: 1, up: true, a: 'right' });
    y += LL + 3 * MM;
    rule(X0, X1, y, 1.6, INK);
    y += 1.6;
    const F_ITEM = [600, 10.5, FB], F_SUB = [400, 9, FB];
    b.items.slice(0, 6).forEach((it) => {
      let iy = y + 4.5 * MM;
      const nameLines = wrap([[it.name, F_ITEM, INK]], c2 - c1 - 6 * MM).slice(0, 2);
      nameLines.forEach((l) => { runs(l, c1, iy, TL); iy += TL; });
      if (it.sub) { iy += 0.6 * MM; line(fit(it.sub, F_SUB, c2 - c1 - 6 * MM), c1, iy, 13, F_SUB, { c: MUTE }); iy += 13; }
      line(it.period ? fit(it.period, F_TXT, c3 - c2 - 30 * MM) : '—', c2, y + 4.5 * MM, TL, F_TXT, { c: it.period ? INK : MUTE });
      line(rs(it.amt), c3, y + 4.5 * MM, TL, F_TXT, { a: 'right' });
      y = iy + 4.5 * MM;
      rule(X0, X1, y, 0.8, LINE);
      y += 0.8;
    });

    /* The total, also in words. */
    y += 5 * MM;
    const tw = 72 * MM, tx0 = c3 - tw;
    let wy = y;
    line('Amount in words', c1, wy, 9.5 * 1.45, [400, 9.5, FB], { c: SOFT }); wy += 9.5 * 1.45 + 0.8 * MM;
    wrap([[words(b.total), F_ITEM, INK]], Math.min(85 * MM, tx0 - c1 - 8 * MM)).slice(0, 3).forEach((l) => { runs(l, c1, wy, TL); wy += TL; });
    let sy = y;
    line('Subtotal', tx0, sy, TL, F_TXT, { c: SOFT });
    line(rs(b.total), c3, sy, TL, F_ITEM, { a: 'right' });
    sy += TL + 2 * MM + 1 * MM;
    rule(tx0, c3, sy, 1.6, INK);
    sy += 1.6 + 3 * MM;
    const F_TOT = [800, 15, FD];
    line('Total paid', tx0, sy, 16.5, F_TOT);
    line(rs(b.total), c3, sy, 16.5, F_TOT, { a: 'right' });
    sy += 16.5;
    if (b.due != null) {
      sy += 2.5 * MM;
      line('Balance due', tx0, sy, 13.8, [400, 9.5, FB], { c: MUTE });
      line(rs(b.due), c3, sy, 13.8, [600, 9.5, FB], { a: 'right' });
      sy += 13.8;
    }
    y = Math.max(wy, sy);

    /* Paid: how and when. */
    y += 10 * MM;
    const F_ST = [800, 17, FD], stW = width('PAID', F_ST, 3) + 2 * 4.6 * MM, stH = 17 + 4.4 * MM;
    const cols = b.pay.slice(0, 3).map(([k, v]) => ({ k, v: String(v || '—') }));
    const dlX = X0 + 7 * MM + stW + 9 * MM + 4, dlMax = X1 - 7 * MM - dlX, cg = 8 * MM;
    let cw = cols.map((c) => Math.max(width(c.k.toUpperCase(), F_LBL, 1), width(c.v, F_ITEM)));
    const room = dlMax - cg * (cols.length - 1);
    if (cw.reduce((n, w) => n + w, 0) > room) {
      const fixed = cw.slice(0, -1).reduce((n, w) => n + w, 0);
      cw[cw.length - 1] = Math.max(40, room - fixed);
    }
    const dlH = LL + 1 * MM + TL, payH = Math.max(stH + 8, dlH) + 12 * MM;
    box(X0, y, CW, payH, 4 * MM, null, LINE, 0.8);
    ctx.save();
    ctx.translate(X0 + 7 * MM + stW / 2, y + payH / 2);
    ctx.rotate(-7 * Math.PI / 180);
    box(-stW / 2, -stH / 2, stW, stH, 2 * MM, null, GREEN, 2.4);
    ctx.restore();
    // The stamp's word is drawn turned; its hidden text is kept level.
    ctx.save();
    ctx.translate(X0 + 7 * MM + stW / 2, y + payH / 2);
    ctx.rotate(-7 * Math.PI / 180);
    const n0 = texts.length;
    line('PAID', 0, -stH / 2 + 0.2 * MM, stH, F_ST, { a: 'center', c: GREEN, ls: 3 });
    ctx.restore();
    texts.length = n0;
    texts.push({ s: 'PAID', x: X0 + 7 * MM + 4.6 * MM, y: y + payH / 2 + 6, size: 17, w: width('PAID', F_ST, 3) });
    let cx = dlX;
    const dy = y + (payH - dlH) / 2;
    cols.forEach((c, i) => {
      line(c.k, cx, dy, LL, F_LBL, { c: MUTE, ls: 1, up: true });
      line(fit(c.v, F_ITEM, cw[i]), cx, dy + LL + 1 * MM, TL, F_ITEM);
      cx += cw[i] + cg;
    });
    y += payH;

    /* Valid till. */
    if (b.valid) {
      y += 6 * MM;
      const vh = 15.4 + 11 * MM;
      box(X0, y, CW, vh, 4 * MM, '#f3ffd1', '#dcf38a', 0.8);
      line(b.valid.lbl, X0 + 7 * MM, y + 5.5 * MM, 15.4, F_TXT, { c: SOFT });
      line(b.valid.date, X1 - 7 * MM, y + 5.5 * MM, 15.4, [800, 14, FD], { a: 'right' });
      y += vh;
    }

    /* Thank you. */
    y += 8 * MM;
    const footTop = H - 12 * MM - 5 * MM - 6 * MM;
    wrap(b.note.map(([t, bold]) => [t, bold ? [700, 10.5, FB] : F_TXT, bold ? INK : SOFT]), CW - 4 * MM).slice(0, 3).forEach((l) => {
      if (y + TL < footTop - 4) runs(l, X0 + 2 * MM, y, TL);
      y += TL;
    });

    /* The foot of the page. */
    rule(X0, X1, footTop, 0.8, LINE);
    const fy = footTop + 6 * MM, F_FOOT = [400, 8.5, FB];
    line('This receipt is made by computer and needs no signature.', X0, fy, 5 * MM, F_FOOT, { c: MUTE });
    const mw = width(b.made, F_FOOT);
    line(b.made, X1, fy, 5 * MM, F_FOOT, { c: MUTE, a: 'right' });
    mark(X1 - mw - 2 * MM - 5 * MM, fy, 5 * MM);
    return texts;
  }
  // "SF" for Shakti Fitness: the first letters of the first two words.
  function initialsOf(name) {
    const w = String(name || '').replace(/['’]/g, '').split(/[^A-Za-z0-9ऀ-ॿ]+/).filter(Boolean);
    const s = w.length > 1 ? w[0][0] + w[1][0] : (w[0] || 'G').slice(0, 2);
    return s.toUpperCase();
  }

  /* ---------- the PDF file ----------
     One page: the drawing as a picture, with the words on top as hidden text (Helvetica, so no font is needed). */
  const HELV = (function () {
    const w = '278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584'.split(',').map(Number);
    return (s) => Array.from(s).reduce((n, ch) => { const c = ch.charCodeAt(0); return n + (c >= 32 && c <= 126 ? w[c - 32] : 556); }, 0);
  })();
  const WIN = { '₹': 'Rs.', '’': '\x92', '‘': '\x91', '“': '\x93', '”': '\x94', '–': '\x96', '—': '\x97', '•': '\x95', '…': '\x85', '€': '\x80' };
  // Text in the PDF's own letters (WinAnsi); anything it can't show becomes ?.
  function winAnsi(s) {
    let o = '';
    Array.from(String(s)).forEach((ch) => {
      const c = ch.codePointAt(0);
      o += WIN[ch] || ((c >= 32 && c < 127) || (c >= 160 && c <= 255) ? ch : '?');
    });
    return o;
  }
  const bytes = (s) => { const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i) & 255; return u; };
  const num = (n) => String(Math.round(n * 100) / 100);
  const pdfStr = (s) => '(' + winAnsi(s).replace(/[\\()]/g, '\\$&') + ')';
  function pdfDate(t) {
    const d = new Date(t), p = (n) => String(n).padStart(2, '0');
    return 'D:' + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds());
  }
  // jpeg: the picture's bytes; pw, ph: its size in pixels; texts: the words and where they are (from draw).
  function pdf(jpeg, pw, ph, texts, title) {
    const parts = [], offs = [];
    let len = 0;
    const add = (x) => { const u = typeof x === 'string' ? bytes(x) : x; parts.push(u); len += u.length; };
    const obj = (n, body, stream) => {
      offs[n] = len;
      add(n + ' 0 obj\n' + body + '\n');
      if (stream) { add('stream\n'); add(stream); add('\nendstream\n'); }
      add('endobj\n');
    };
    let cs = 'q ' + num(W) + ' 0 0 ' + num(H) + ' 0 0 cm /Im1 Do Q\nBT 3 Tr\n';
    texts.forEach((t) => {
      const s = winAnsi(t.s);
      if (!s.trim()) return;
      const hw = HELV(s) * t.size / 1000, tz = hw > 0 ? Math.max(20, Math.min(400, 100 * t.w / hw)) : 100;
      cs += '/F1 ' + num(t.size) + ' Tf ' + num(tz) + ' Tz 1 0 0 1 ' + num(t.x) + ' ' + num(H - t.y) + ' Tm ' + pdfStr(t.s) + ' Tj\n';
    });
    cs += 'ET\n';
    add('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
    obj(3, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + num(W) + ' ' + num(H) + '] /Resources << /XObject << /Im1 4 0 R >> /Font << /F1 6 0 R >> >> /Contents 5 0 R >>');
    obj(4, '<< /Type /XObject /Subtype /Image /Width ' + pw + ' /Height ' + ph + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jpeg.length + ' >>', jpeg);
    const csb = bytes(cs);
    obj(5, '<< /Length ' + csb.length + ' >>', csb);
    obj(6, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    obj(7, '<< /Title ' + pdfStr(title) + ' /Producer (Gymzaro) /CreationDate (' + pdfDate(Date.now()) + ') >>');
    const xref = len;
    add('xref\n0 8\n0000000000 65535 f \n' + offs.slice(1).map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join(''));
    add('trailer\n<< /Size 8 /Root 1 0 R /Info 7 0 R >>\nstartxref\n' + xref + '\n%%EOF\n');
    return new Blob(parts, { type: 'application/pdf' });
  }

  // The bill's fonts are the app's own. Offline, before they were ever loaded, the phone's own fonts are used.
  function fonts() {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    const want = ['800 20px Archivo', '400 12px Inter', '600 12px Inter', '700 12px Inter'].map((f) => document.fonts.load(f).catch(() => null));
    return Promise.race([Promise.all(want), new Promise((r) => setTimeout(r, 2500))]);
  }
  const SCALE = 2.5; // pixels per point: sharp when zoomed in, small enough to send
  // Makes the PDF: { blob, file name, jpeg (a picture of it, for the preview) }.
  async function make(b) {
    await fonts();
    const cv = document.createElement('canvas');
    cv.width = Math.round(W * SCALE); cv.height = Math.round(H * SCALE);
    const ctx = cv.getContext('2d');
    ctx.scale(SCALE, SCALE);
    const texts = draw(ctx, b);
    const jpeg = await new Promise((res, rej) => cv.toBlob((x) => (x ? res(x) : rej(new Error('canvas'))), 'image/jpeg', 0.9));
    const jb = new Uint8Array(await jpeg.arrayBuffer());
    const name = (b.file || 'Receipt ' + b.no).replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) + '.pdf';
    return { blob: pdf(jb, cv.width, cv.height, texts, 'Receipt ' + b.no), name, jpeg };
  }

  /* ---------- sharing it ----------
     Making the file takes a moment, so it opens a preview first; pressing Share there opens the phone's share menu
     straight away (phones only open it right after a tap). o: { back }. */
  function show(b, o) {
    o = o || {};
    if (!b) { U.toast('That payment isn’t there any more', 'warn'); return; }
    U.modal('Bill ' + b.no, '<div class="bill-prev" id="blPrev"><p class="muted c">Making the bill…</p></div><p class="fine c" id="blHint"></p><div class="modal-actions" id="blActs"></div>', (card, close) => {
      const done = () => { if (o.back) o.back(); else close(); };
      make(b).then((r) => {
        if (!card.isConnected) return;
        const file = typeof File === 'function' ? new File([r.blob], r.name, { type: 'application/pdf' }) : null;
        let share = false;
        try { share = !!(file && navigator.share && navigator.canShare && navigator.canShare({ files: [file] })); } catch (e) { share = false; }
        const url = URL.createObjectURL(r.jpeg);
        $('#blPrev', card).innerHTML = '<img alt="The bill: receipt ' + esc(b.no) + ', ' + esc(rs(b.total)) + '">';
        const img = $('#blPrev img', card);
        img.onload = img.onerror = () => URL.revokeObjectURL(url);
        img.src = url;
        $('#blHint', card).textContent = share ? 'Press Share, choose WhatsApp, then ' + (b.who ? b.who + '’s chat' : 'the chat') + '.' : 'Download the PDF, then attach it in a WhatsApp chat, or print it.';
        $('#blActs', card).innerHTML = '<button class="btn ghost" type="button" id="blDone">Done</button>' +
          (share ? '<button class="btn ghost" type="button" id="blDl">' + icon('download') + ' Download</button><button class="btn wa" type="button" id="blShare">' + icon('share') + ' Share bill</button>'
            : '<button class="btn primary" type="button" id="blDl">' + icon('download') + ' Download PDF</button>');
        const dl = () => {
          if (U.downloadBlob(r.name, r.blob)) U.toast('Bill saved: ' + r.name);
          else U.toast('Open Gymzaro in its own tab to download the bill', 'warn');
        };
        $('#blDone', card).addEventListener('click', done);
        $('#blDl', card).addEventListener('click', dl);
        const sb = $('#blShare', card);
        if (sb) sb.addEventListener('click', () => {
          navigator.share({ files: [file], title: 'Receipt ' + b.no }).then(() => U.toast('Bill shared'), (e) => {
            if (e && e.name === 'AbortError') return;
            dl();
          });
        });
      }, () => {
        if (!card.isConnected) return;
        $('#blPrev', card).innerHTML = '<p class="muted c">The bill couldn’t be made on this device. Try again, or use another browser.</p>';
        $('#blActs', card).innerHTML = '<button class="btn ghost" type="button" id="blDone">Done</button>';
        $('#blDone', card).addEventListener('click', done);
      });
    }, { focus: false, cls: 'bill-modal' });
  }

  CB.bill = {
    forPayment, forGymzaro, words, make, show,
    member: (pid, o) => show(forPayment(pid), o),
    gymzaro: (x, code, o) => show(forGymzaro(x, code), o),
  };
})();
