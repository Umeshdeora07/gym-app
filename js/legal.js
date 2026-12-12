/* Gymzaro — the privacy policy and terms pages (privacy.html, terms.html). They are plain pages that read the same
   without this file. It only swaps in Gymzaro's support email and the Gymzaro plan's free days and prices from
   js/config.js, so the pages always say what the app does. */
(function () {
  'use strict';
  const C = (window.CB && window.CB.config) || {};
  const all = (sel) => Array.prototype.slice.call(document.querySelectorAll(sel));
  const set = (k, text) => all('[data-gz="' + k + '"]').forEach((el) => { el.textContent = text; });

  // The support email, checked the same way as on the website (js/home.js).
  const mail = String((C.support || {}).email || '').trim();
  if (/^[^\s@<>"'&?#]+@[^\s@<>"'&?#]+\.[a-z]{2,}$/i.test(mail)) {
    all('[data-mail]').forEach((a) => {
      a.textContent = mail;
      a.href = 'mailto:' + mail + '?subject=' + encodeURIComponent(a.getAttribute('data-mail') || 'Gymzaro');
    });
  }
  all('[data-year]').forEach((el) => { el.textContent = String(new Date().getFullYear()); });

  // The Gymzaro plan, worked out the same way as js/plan.js: 1, 3, 6 or 12 months, and a deal only when it's lower.
  const B = C.billing || {};
  const num = (v, d) => (v === '' || v == null || !isFinite(+v) ? d : Math.max(0, Math.round(+v)));
  const price = Math.max(1, num(B.price, 999));
  const cost = (mo) => { const full = price * mo, v = B.deals && typeof B.deals === 'object' ? num(B.deals[mo], 0) : 0; return v > 0 && v < full ? v : full; };
  const deals = [1, 3, 6, 12].filter((mo) => cost(mo) < price * mo);
  const money = (n) => '₹' + n.toLocaleString('en-IN');
  const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
  const free = num(B.trialDays, 7), remind = num(B.remindDays, 2);

  set('price', money(price) + ' a month');
  const words = deals.map((mo) => money(cost(mo)) + ' for ' + plural(mo, 'month'));
  set('deals', words.length ? ', or less when you pay ahead: ' + (words.length < 2 ? words[0] : words.slice(0, -1).join(', ') + ' or ' + words[words.length - 1]) : '');
  set('free', plural(free, 'day'));
  set('remind', plural(remind, 'day'));
  if (!free) all('[data-gz-if="free"]').forEach((el) => { el.hidden = true; });
})();
