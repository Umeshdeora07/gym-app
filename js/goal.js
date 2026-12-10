/* Gymzaro — the goal calculator, shared by the member's app and the gym's app.
   From age, height, weight and how much someone exercises, it estimates what they need each day for
   their goal (calories, protein, carbs, fat, water and steps), their BMI, and when they can reach their
   target weight at a pace they can keep. Calories use the Mifflin-St Jeor formula. */
(function () {
  'use strict';
  const CB = window.CB, S = CB.store, U = CB.ui;
  const { $, $$, esc, icon, plural, dateY } = U;

  const GOALS = [['lose', 'Lose weight'], ['gain', 'Build muscle'], ['fit', 'Stay fit']];
  const ACT = [['Little exercise', 1.2], ['1–3 days a week', 1.375], ['3–5 days a week', 1.55], ['6–7 days a week', 1.725]];
  // Kilograms a week for each pace: easy, steady, fast.
  const PACE = { lose: [0.25, 0.5, 0.75], gain: [0.1, 0.25, 0.4] };
  const PACE_NAME = ['Easy', 'Steady', 'Fast'];
  const KCAL_KG = 7700; // about the energy in 1 kg of body weight
  // BMI ranges for Asian adults (WHO): healthy is 18.5 to 22.9, overweight from 23, obese from 25.
  const BMI = { lo: 18.5, hi: 22.9 };
  const TRAIN = {
    lose: ['4–5 days a week', 'Strength training 3 days, cardio 2 days'],
    gain: ['4–5 days a week', 'Strength training, each muscle twice a week'],
    fit: ['3–4 days a week', 'A mix of strength training and cardio'],
  };
  const TIPS = {
    lose: ['Have protein in every meal: dal, paneer, curd, eggs, chicken or soya.', 'Cut sugary drinks, sweets and fried snacks first.', 'Weigh yourself once a week, on the same morning, before breakfast.', 'Sleep 7 to 8 hours. Poor sleep makes you hungrier.'],
    gain: ['Have protein in every meal: paneer, eggs, chicken, dal, curd or a whey shake.', 'Add a little weight or a few reps to your lifts every week.', 'Eat a meal with carbs and protein within two hours of training.', 'Sleep 7 to 8 hours. Muscles grow while you rest.'],
    fit: ['Fill half your plate with vegetables and dal.', 'Walk on rest days too.', 'Weigh yourself once a week to stay on track.', 'Sleep 7 to 8 hours and drink water through the day.'],
  };
  const NOTE = 'These are estimates for healthy adults. If you have a health condition, are pregnant or are under 18, check with a doctor first.';

  const r1 = (n) => Math.round(n * 10) / 10;
  const kg = (n) => r1(n).toFixed(1).replace(/\.0$/, '') + ' kg';
  const ftIn = (cm) => { const n = Math.round(cm / 2.54); return Math.floor(n / 12) + ' ft ' + (n % 12) + ' in'; };
  const healthy = (h) => { const m2 = (h / 100) * (h / 100); return [Math.ceil(BMI.lo * m2), Math.floor(BMI.hi * m2)]; };
  function bmiCat(b) {
    if (b < BMI.lo) return ['Underweight', 'ending'];
    if (b < 23) return ['Healthy', 'active'];
    if (b < 25) return ['Overweight', 'ending'];
    return ['Obese', 'away'];
  }

  /* ---------- the numbers ----------
     v: a goal plan (see S.cleanBody). now: the latest weight, if it has changed since the plan was made. */
  function calc(v, now) {
    const w = now || v.w, male = v.s !== 'f';
    const bmr = 10 * w + 6.25 * v.h - 5 * v.a + (male ? 5 : -161);
    const burn = bmr * ACT[v.d][1];
    const fit = v.g === 'fit';
    const togo = fit ? 0 : Math.max(0, r1(v.g === 'lose' ? w - v.t : v.t - w));
    const reached = !fit && togo < 0.1;
    let rate = fit || reached ? 0 : PACE[v.g][v.p];
    let kcal = burn + (v.g === 'lose' ? -1 : 1) * rate * KCAL_KG / 7;
    // Never plan below a safe minimum. To lose weight, the goal then takes longer (and with almost nothing less than
    // they burn, there's no date to promise); to build muscle, eating the minimum gets them there a little sooner.
    const floor = male ? 1500 : 1200;
    let low = false;
    if (kcal < floor && v.g === 'gain' && rate > 0) { kcal = floor; rate = Math.round((floor - burn) * 7 / KCAL_KG * 100) / 100; }
    else if (kcal < floor) {
      low = true; kcal = Math.min(burn, floor);
      rate = Math.round(Math.max(0, (burn - kcal) * 7 / KCAL_KG) * 100) / 100;
      if (rate < 0.05) rate = 0;
    }
    kcal = Math.round(kcal / 10) * 10;
    const protein = Math.round((v.g === 'lose' && !reached ? v.t : w) * (fit ? 1.2 : 1.6) / 5) * 5;
    const fat = Math.round(kcal * 0.25 / 9 / 5) * 5;
    const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4 / 5) * 5);
    const water = Math.min(5, Math.max(2, Math.round(w * 0.035 * 2) / 2));
    const m2 = (v.h / 100) * (v.h / 100), bmi = r1(w / m2);
    // (A tiny allowance, so that 10.5 kg at 0.7 kg a week is 15 weeks, not 16.)
    const weeks = rate > 0 && togo > 0 ? Math.ceil(togo / rate - 1e-9) : 0;
    return {
      w, kcal, burn: Math.round(burn / 10) * 10, protein, carbs, fat, water, bmi, cat: bmiCat(bmi), ok: healthy(v.h),
      rate, togo, reached, low, weeks, by: weeks ? S.addDays(S.sod(Date.now()), weeks * 7) : null,
      steps: v.g === 'lose' ? 10000 : v.g === 'gain' ? 7000 : 8000,
    };
  }

  // "Lose 8 kg", "Gain 4 kg", "Stay fit at 72 kg"
  function title(v) {
    if (v.g === 'fit') return 'Stay fit at ' + kg(v.w);
    return (v.g === 'lose' ? 'Lose ' : 'Gain ') + kg(Math.abs(v.w - v.t));
  }
  // "Weight loss: 84 → 76 kg"
  function line(v) {
    if (v.g === 'fit') return 'Stay fit at ' + kg(v.w);
    return (v.g === 'lose' ? 'Lose weight' : 'Build muscle') + ': ' + r1(v.w) + ' → ' + kg(v.t);
  }

  /* ---------- the form ---------- */
  const seg = (name, opts, val) => '<div class="seg" role="radiogroup">' + opts.map(([k, l]) => '<label><input type="radio" name="' + name + '" value="' + esc(k) + '"' + (String(k) === String(val) ? ' checked' : '') + '><span>' + esc(l) + '</span></label>').join('') + '</div>';
  function heights(h) {
    const opts = [];
    for (let n = 54; n <= 80; n++) opts.push(Math.round(n * 2.54));
    const pick = opts.reduce((a, c) => (Math.abs(c - h) < Math.abs(a - h) ? c : a), opts[0]);
    return opts.map((c) => '<option value="' + c + '"' + (c === pick ? ' selected' : '') + '>' + ftIn(c) + ' · ' + c + ' cm</option>').join('');
  }
  // o: { other: true } when the gym fills it in for someone; o.submit, o.cancel
  function form(id, v, o) {
    v = Object.assign({ g: 'lose', s: 'm', a: '', h: 168, w: '', t: '', d: 1, p: 1 }, v || {});
    o = o || {};
    const num = (n, val, ph, min, max, dec) => '<input name="' + n + '" type="number" inputmode="' + (dec ? 'decimal' : 'numeric') + '"' + (dec ? ' step="0.1"' : '') + ' min="' + min + '" max="' + max + '" value="' + esc(val == null ? '' : val) + '" placeholder="' + ph + '">';
    return '<form class="form goal-f" id="' + id + '" novalidate>' +
      '<div class="fld"><span>Goal</span>' + seg('g', GOALS, v.g) + '</div>' +
      '<div class="two"><div class="fld"><span>' + (o.other ? 'Sex' : 'I am') + '</span>' + seg('s', [['m', 'Male'], ['f', 'Female']], v.s) + '</div>' +
      '<label class="fld"><span>Age</span>' + num('a', v.a, 'Years', 14, 80) + '</label></div>' +
      '<label class="fld"><span>Height</span><select name="h">' + heights(+v.h || 168) + '</select></label>' +
      '<div class="two"><label class="fld"><span>Weight now (kg)</span>' + num('w', v.w, 'e.g. 72.5', 30, 250, true) + '</label>' +
      '<label class="fld" data-gf><span>Target weight (kg)</span>' + num('t', v.g === 'fit' ? '' : v.t, 'e.g. 68', 30, 250, true) + '</label></div>' +
      '<div class="fld"><span>Exercise ' + (o.other ? 'now' : 'I do now') + '</span>' + seg('d', ACT.map((x, i) => [i, x[0]]), v.d) + '</div>' +
      '<div class="fld" data-gf><span>Pace</span>' + seg('p', PACE_NAME.map((x, i) => [i, x]), v.p) + '<small class="g-hint" data-ghint></small></div>' +
      '<p class="err" role="alert" data-gerr></p>' +
      '<div class="modal-actions">' + (o.cancel ? '<button class="btn ghost" type="button" data-gcancel>Cancel</button>' : '') +
      '<button class="btn primary" type="submit">' + icon('target') + ' ' + esc(o.submit || 'Get my plan') + '</button></div></form>';
  }
  const picked = (f, n) => (f.querySelector('input[name=' + n + ']:checked') || {}).value;
  // Show the target and pace only for goals that change weight, and say what each pace means.
  function wire(f) {
    const upd = () => {
      const g = picked(f, 'g') || 'lose', p = +(picked(f, 'p') || 1);
      $$('[data-gf]', f).forEach((el) => { el.hidden = g === 'fit'; });
      const h = $('[data-ghint]', f);
      if (h && g !== 'fit') h.textContent = 'About ' + PACE[g][p] + ' kg a week. ' + ['Gentle and easy to keep.', 'The pace most people can keep.', 'Harder to keep. Best with a coach.'][p];
    };
    f.addEventListener('change', upd);
    // Hide an old error as soon as they change something.
    f.addEventListener('input', () => { const e = $('[data-gerr]', f); if (e) e.textContent = ''; });
    upd();
  }
  // Returns { v } with a goal plan, or { why, field } to show.
  function read(f) {
    const el = f.elements, num = (x) => parseFloat(String(x).replace(',', '.'));
    const v = { g: picked(f, 'g') || 'lose', s: picked(f, 's') || 'm', a: Math.round(num(el.a.value)), h: +el.h.value, w: r1(num(el.w.value)), t: r1(num(el.t.value)), d: +(picked(f, 'd') || 1), p: +(picked(f, 'p') || 1) };
    if (!(v.a >= 14 && v.a <= 80)) return { why: 'Please type an age between 14 and 80.', field: el.a };
    if (!(v.w >= 30 && v.w <= 250)) return { why: 'Please type the weight now in kg, for example 72.5.', field: el.w };
    if (v.g === 'fit') v.t = v.w;
    else {
      if (!(v.t >= 30 && v.t <= 250)) return { why: 'Please type the target weight in kg.', field: el.t };
      if (v.g === 'lose' && v.t >= v.w) return { why: 'To lose weight, the target must be below the weight now.', field: el.t };
      if (v.g === 'gain' && v.t <= v.w) return { why: 'To build muscle, the target must be above the weight now.', field: el.t };
      const lo = healthy(v.h)[0];
      if (v.g === 'lose' && v.t < lo) return { why: 'That’s below a healthy weight for this height. Choose ' + lo + ' kg or more.', field: el.t };
    }
    v.at = S.iso(Date.now());
    return { v };
  }
  function showErr(f, x) {
    const e = $('[data-gerr]', f);
    if (e) e.textContent = x.why;
    if (x.field) x.field.focus();
  }

  /* ---------- the results ---------- */
  const li = (ic, b, s) => '<li>' + icon(ic) + '<span><b>' + b + '</b><small>' + s + '</small></span></li>';
  // What to eat and do every day.
  function plan(v, r) {
    const tr = TRAIN[v.g], cals = r.protein * 4 + r.carbs * 4 + r.fat * 9 || 1;
    const pc = (x) => (x / cals * 100).toFixed(1) + '%';
    let why;
    if (v.g === 'fit' || r.reached) why = 'About what you burn, so your weight stays the same.';
    else if (v.g === 'gain') why = 'About ' + (r.kcal - r.burn).toLocaleString('en-IN') + ' more than you burn.';
    else if (r.rate <= 0) why = 'Eating less than this isn’t safe. To lose weight, move more: walk every day and train 4 to 5 days a week.';
    else why = 'About ' + (r.burn - r.kcal).toLocaleString('en-IN') + ' less than you burn.' + (!r.low ? '' : r.rate < PACE.lose[0] ?
      ' That’s the safe minimum, so the goal takes longer. To get there sooner, move more: walk every day and train 4 to 5 days a week.' :
      ' That’s the safe minimum, so the goal takes a little longer.');
    return '<div class="gr">' +
      '<div class="gr-k"><small>Eat every day</small><b><span data-up="' + r.kcal + '">' + r.kcal.toLocaleString('en-IN') + '</span><em>kcal</em></b><p>' + why + '</p></div>' +
      '<div class="gr-bar" aria-hidden="true"><i class="p" style="--w:' + pc(r.protein * 4) + '"></i><i class="c" style="--w:' + pc(r.carbs * 4) + '"></i><i class="f" style="--w:' + pc(r.fat * 9) + '"></i></div>' +
      '<div class="gr-m"><div><i class="p"></i><b>' + r.protein + ' g</b><small>Protein</small></div><div><i class="c"></i><b>' + r.carbs + ' g</b><small>Carbs</small></div><div><i class="f"></i><b>' + r.fat + ' g</b><small>Fat</small></div></div>' +
      '<ul class="gr-l">' +
        li('drop', 'Water', r.water + ' litres a day') +
        li('pulse', 'Walk', r.steps.toLocaleString('en-IN') + ' steps a day') +
        li('dumbbell', 'Train ' + tr[0], tr[1]) +
        (r.weeks ? li('calendar', 'Reach ' + kg(v.t), 'By about ' + dateY(r.by) + ', in ' + plural(r.weeks, 'week')) : '') +
      '</ul></div>';
  }
  // BMI on a scale from 15 to 35, with the healthy weight for their height.
  function bodyCard(v, r) {
    const at = Math.max(0, Math.min(100, (r.bmi - 15) / 20 * 100)).toFixed(1);
    return '<div class="gb"><div class="gb-h"><div><small>BMI</small><b>' + r.bmi.toFixed(1) + '</b></div><span class="tag ' + r.cat[1] + '">' + r.cat[0] + '</span></div>' +
      '<div class="gb-scale" role="img" aria-label="BMI ' + r.bmi.toFixed(1) + ', ' + r.cat[0] + '"><i class="u"></i><i class="h"></i><i class="o"></i><i class="b"></i><em style="--at:' + at + '%"></em></div>' +
      '<div class="gb-k"><span>18.5</span><span>23</span><span>25</span></div>' +
      '<p>Healthy weight for ' + ftIn(v.h) + ' (' + v.h + ' cm): <b>' + r.ok[0] + ' to ' + r.ok[1] + ' kg</b></p><small class="gb-n">Uses the BMI ranges for Asian adults.</small></div>';
  }
  const tips = (v) => '<ul class="g-tips">' + TIPS[v.g].map((t) => '<li>' + icon('check') + '<span>' + t + '</span></li>').join('') + '</ul>';

  // A plain-text plan for WhatsApp.
  function text(v, r) {
    const tr = TRAIN[v.g];
    const goal = v.g === 'fit' ? 'stay fit at ' + kg(v.w) : (v.g === 'lose' ? 'lose ' : 'gain ') + kg(Math.abs(v.w - v.t)) + ', from ' + kg(v.w) + ' to ' + kg(v.t) + (r.weeks ? ', by about ' + dateY(r.by) : '');
    return 'Goal: ' + goal + '.\n' +
      'Every day: ' + r.kcal.toLocaleString('en-IN') + ' kcal, ' + r.protein + ' g protein, ' + r.carbs + ' g carbs, ' + r.fat + ' g fat, ' + r.water + ' litres of water and ' + r.steps.toLocaleString('en-IN') + ' steps.\n' +
      'Training: ' + tr[0] + ', ' + tr[1].charAt(0).toLowerCase() + tr[1].slice(1) + '.';
  }

  // Count the big numbers up when a plan appears.
  function animate(root) {
    $$('[data-up]', root).forEach((el) => {
      const to = +el.dataset.up;
      U.tween(0, to, 900, (x) => { el.textContent = Math.round(x).toLocaleString('en-IN'); });
    });
  }

  CB.goal = { GOALS, ACT, PACE, NOTE, calc, title, line, form, wire, read, showErr, plan, bodyCard, tips, text, animate, kg, healthy };
})();
