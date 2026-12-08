/* Gymzaro — workout plans, badges and a sample Indian diet, used by the member's app and the gym's app.
   Workout plans are ready-made: a trainer picks one for a member, or members pick one themselves.
   The diet is a sample day of common Indian food, sized to the calories and protein from the goal calculator. */
(function () {
  'use strict';
  const CB = window.CB, S = CB.store;

  /* ---------- workout plans ----------
     Each day is a list of [exercise, sets × reps or time]. The days take turns, whatever day of the week it is. */
  const PLANS = [
    { id: 'b3', name: 'Beginner full body', per: 3, g: 'fit', lvl: 'New to the gym', about: 'Learn the main moves with light weights. Two workouts that take turns.', days: [
      { n: 'Full body A', ex: [['Treadmill walk', '10 min'], ['Leg press', '3 × 12'], ['Chest press machine', '3 × 12'], ['Lat pulldown', '3 × 12'], ['Shoulder press machine', '3 × 12'], ['Plank', '3 × 30 sec'], ['Cycling', '10 min']] },
      { n: 'Full body B', ex: [['Cycling', '10 min'], ['Goblet squat', '3 × 10'], ['Seated row', '3 × 12'], ['Incline dumbbell press', '3 × 10'], ['Leg curl machine', '3 × 12'], ['Dumbbell curl', '2 × 12'], ['Crunches', '3 × 15']] },
    ] },
    { id: 'f4', name: 'Fat loss', per: 4, g: 'lose', lvl: 'Any level', about: 'Strength training to keep your muscle, and cardio to burn more.', days: [
      { n: 'Lower body and cardio', ex: [['Squats', '4 × 12'], ['Leg press', '3 × 15'], ['Walking lunges', '3 × 12 each leg'], ['Leg curl machine', '3 × 12'], ['Calf raises', '3 × 15'], ['Incline treadmill walk', '20 min']] },
      { n: 'Upper body and cardio', ex: [['Lat pulldown', '4 × 12'], ['Dumbbell bench press', '3 × 12'], ['Seated row', '3 × 12'], ['Shoulder press', '3 × 12'], ['Tricep pushdown', '3 × 15'], ['Cross trainer', '20 min']] },
      { n: 'Full body circuit', ex: [['Kettlebell swings', '3 × 15'], ['Push-ups', '3 × 10'], ['Goblet squat', '3 × 12'], ['Dumbbell row', '3 × 12 each arm'], ['Mountain climbers', '3 × 30 sec'], ['Plank', '3 × 40 sec']] },
      { n: 'Cardio and core', ex: [['Cycling: 1 min fast, 1 min slow', '20 min'], ['Rowing machine', '10 min'], ['Leg raises', '3 × 12'], ['Russian twists', '3 × 20'], ['Plank', '3 × 45 sec']] },
    ] },
    { id: 'm4', name: 'Muscle gain: upper and lower', per: 4, g: 'gain', lvl: 'Trained for 2 months or more', about: 'Each muscle twice a week. Add a little weight every week.', days: [
      { n: 'Upper body A', ex: [['Bench press', '4 × 8'], ['Bent-over row', '4 × 8'], ['Shoulder press', '3 × 10'], ['Lat pulldown', '3 × 10'], ['Bicep curl', '3 × 12'], ['Tricep pushdown', '3 × 12']] },
      { n: 'Lower body A', ex: [['Squats', '4 × 8'], ['Romanian deadlift', '3 × 10'], ['Leg press', '3 × 12'], ['Leg curl machine', '3 × 12'], ['Calf raises', '4 × 15'], ['Plank', '3 × 45 sec']] },
      { n: 'Upper body B', ex: [['Incline dumbbell press', '4 × 10'], ['Pull-ups (or assisted)', '4 × 6–8'], ['Seated row', '3 × 10'], ['Lateral raises', '3 × 15'], ['Hammer curl', '3 × 12'], ['Overhead tricep extension', '3 × 12']] },
      { n: 'Lower body B', ex: [['Deadlift', '4 × 6'], ['Bulgarian split squat', '3 × 10 each leg'], ['Leg extension', '3 × 15'], ['Hip thrust', '3 × 12'], ['Calf raises', '4 × 15'], ['Hanging knee raises', '3 × 12']] },
    ] },
    { id: 's5', name: 'Muscle gain: 5-day split', per: 5, g: 'gain', lvl: 'Trained for 6 months or more', about: 'One muscle group a day, with more sets for each.', days: [
      { n: 'Chest', ex: [['Bench press', '4 × 8'], ['Incline dumbbell press', '4 × 10'], ['Chest fly machine', '3 × 12'], ['Dips', '3 × 10'], ['Push-ups', '2 × as many as you can']] },
      { n: 'Back', ex: [['Deadlift', '4 × 6'], ['Lat pulldown', '4 × 10'], ['Bent-over row', '4 × 10'], ['Seated row', '3 × 12'], ['Face pulls', '3 × 15']] },
      { n: 'Legs', ex: [['Squats', '4 × 8'], ['Leg press', '4 × 12'], ['Romanian deadlift', '3 × 10'], ['Leg curl machine', '3 × 12'], ['Calf raises', '4 × 15']] },
      { n: 'Shoulders', ex: [['Shoulder press', '4 × 8'], ['Lateral raises', '4 × 15'], ['Rear delt fly', '3 × 15'], ['Upright row', '3 × 12'], ['Shrugs', '3 × 15']] },
      { n: 'Arms and core', ex: [['Barbell curl', '4 × 10'], ['Close-grip bench press', '4 × 10'], ['Hammer curl', '3 × 12'], ['Tricep pushdown', '3 × 12'], ['Hanging leg raises', '3 × 12'], ['Plank', '3 × 60 sec']] },
    ] },
    { id: 'fit3', name: 'Stay fit', per: 3, g: 'fit', lvl: 'Any level', about: 'Strength and cardio to stay strong, active and healthy.', days: [
      { n: 'Strength', ex: [['Goblet squat', '3 × 12'], ['Push-ups', '3 × 10'], ['Lat pulldown', '3 × 12'], ['Dumbbell shoulder press', '3 × 12'], ['Plank', '3 × 40 sec'], ['Treadmill', '15 min']] },
      { n: 'Cardio', ex: [['Brisk walk or jog', '25 min'], ['Cycling', '10 min'], ['Stretching', '10 min']] },
      { n: 'Strength and core', ex: [['Leg press', '3 × 12'], ['Seated row', '3 × 12'], ['Dumbbell bench press', '3 × 12'], ['Walking lunges', '3 × 10 each leg'], ['Side plank', '3 × 30 sec each side'], ['Cross trainer', '15 min']] },
    ] },
    { id: 'home3', name: 'Home workout', per: 3, g: 'fit', lvl: 'No equipment', about: 'For days you can’t come to the gym. You only need a mat.', days: [
      { n: 'Home day 1', ex: [['Bodyweight squats', '3 × 15'], ['Push-ups (on knees if needed)', '3 × 10'], ['Glute bridge', '3 × 15'], ['Plank', '3 × 30 sec'], ['Jumping jacks', '3 × 30 sec']] },
      { n: 'Home day 2', ex: [['Lunges', '3 × 10 each leg'], ['Pike push-ups', '3 × 8'], ['Superman hold', '3 × 20 sec'], ['Mountain climbers', '3 × 30 sec'], ['Crunches', '3 × 15']] },
      { n: 'Home day 3', ex: [['Burpees', '3 × 8'], ['Wall sit', '3 × 30 sec'], ['Tricep dips on a chair', '3 × 10'], ['Leg raises', '3 × 12'], ['High knees', '3 × 30 sec'], ['Stretching', '10 min']] },
    ] },
  ];
  const plan = (id) => PLANS.find((p) => p.id === id) || null;
  const planLine = (p) => p.name + ' · ' + p.per + ' days a week';

  /* ---------- the workout log and badges ----------
     log: [{ t, d, p }] — when, which day of the plan, which plan. Weeks start on Monday. */
  const weekOf = (t) => { const d = S.sod(t), day = (new Date(d).getDay() + 6) % 7; return S.addDays(d, -day); };
  function weekDays(log) {
    const from = weekOf(Date.now()), done = new Set(log.map((x) => S.sod(x.t)));
    return [0, 1, 2, 3, 4, 5, 6].map((i) => { const t = S.addDays(from, i); return { t, on: done.has(t), today: t === S.sod(Date.now()), future: t > S.sod(Date.now()) }; });
  }
  function counts(log) {
    const per = {};
    log.forEach((x) => { const k = weekOf(x.t); per[k] = (per[k] || 0) + 1; });
    const keys = Object.keys(per).map(Number).sort((a, b) => a - b);
    // The longest run of weeks with 2 or more workouts, and the run up to now.
    let best = 0, run = 0, prev = null;
    keys.forEach((k) => {
      if (per[k] >= 2) { run = prev != null && S.diffDays(prev, k) === 7 && per[prev] >= 2 ? run + 1 : 1; best = Math.max(best, run); } else run = 0;
      prev = k;
    });
    let now = 0, k = weekOf(Date.now());
    if ((per[k] || 0) < 2) k = S.addDays(k, -7);
    while ((per[k] || 0) >= 2) { now++; k = S.addDays(k, -7); }
    return { n: log.length, week: per[weekOf(Date.now())] || 0, most: keys.length ? Math.max.apply(null, keys.map((x) => per[x])) : 0, weeks: best, streak: now };
  }
  // [id, name, how to earn it, icon, test]
  const BADGES = [
    ['first', 'First workout', 'Log your first workout.', 'check', (x) => x.n >= 1],
    ['five', '5 workouts', 'Log 5 workouts.', 'flame', (x) => x.n >= 5],
    ['week3', '3 in a week', 'Work out 3 times in one week.', 'calendar', (x) => x.most >= 3],
    ['ten', '10 workouts', 'Log 10 workouts.', 'dumbbell', (x) => x.n >= 10],
    ['weeks4', '4 weeks strong', 'Work out at least twice a week, 4 weeks in a row.', 'pulse', (x) => x.weeks >= 4],
    ['visits50', '50 gym visits', 'Check in at the gym 50 times.', 'scan', (x) => x.visits >= 50],
    ['twenty5', '25 workouts', 'Log 25 workouts.', 'star', (x) => x.n >= 25],
    ['goal', 'Goal reached', 'Reach the target weight in your goal.', 'target', (x) => x.goal],
  ];
  function badges(log, visits, goal) {
    const c = Object.assign(counts(log), { visits: visits || 0, goal: !!goal });
    return BADGES.map((b) => ({ id: b[0], name: b[1], how: b[2], icon: b[3], on: !!b[4](c) }));
  }

  /* ---------- a sample day of Indian food ----------
     [one, more than one, kcal, protein in g, step, most in one meal]. A name starting with "g " is weighed:
     its amount is in portions of 100 g. */
  const FOOD = {
    roti: ['roti', 'rotis', 120, 3.5, 1, 4],
    rice: ['katori rice', 'katoris rice', 200, 4, 0.5, 2.5],
    poha: ['plate poha with peanuts', 'plates poha with peanuts', 270, 6, 0.5, 2],
    bread: ['slice brown bread', 'slices brown bread', 75, 3, 1, 4],
    chilla: ['besan chilla', 'besan chillas', 130, 6.5, 1, 4],
    dal: ['katori dal', 'katoris dal', 150, 9, 0.5, 2],
    soya: ['katori soya chunks sabzi', 'katoris soya chunks sabzi', 160, 16, 0.5, 2],
    paneer: ['g paneer bhurji or tikka', '', 290, 18, 0.5, 2],
    sprouts: ['bowl sprouts chaat', 'bowls sprouts chaat', 110, 7, 0.5, 2],
    chana: ['handful roasted chana', 'handfuls roasted chana', 110, 6, 0.5, 2],
    egg: ['boiled egg', 'boiled eggs', 75, 6.5, 1, 4],
    chicken: ['g chicken, grilled or curry', '', 190, 27, 0.5, 2.5],
    curd: ['katori curd', 'katoris curd', 90, 5, 0.5, 2],
    milk: ['glass milk', 'glasses milk', 150, 8, 0.5, 2],
    sabzi: ['katori sabzi', 'katoris sabzi', 100, 3, 0.5, 2],
    salad: ['plate salad', 'plates salad', 30, 1, 1, 2],
    fruit: ['fruit', 'fruits', 90, 1, 1, 3],
    chaas: ['glass chaas (buttermilk)', 'glasses chaas (buttermilk)', 40, 2, 1, 2],
    tea: ['cup tea, little sugar', 'cups tea, little sugar', 40, 1, 1, 2],
    peanuts: ['handful peanuts', 'handfuls peanuts', 170, 7.5, 0.5, 2],
  };
  // Meals for each diet: [food, amount, role]. Roles: p = protein foods, sized to the protein target;
  // c = roti, rice, bread and poha, sized to the calories; f = the same every day.
  const MEALS = {
    v: [['Breakfast', [['chilla', 2, 'p'], ['curd', 1, 'f'], ['tea', 1, 'f']]],
      ['Lunch', [['roti', 2, 'c'], ['rice', 0.5, 'c'], ['dal', 1, 'p'], ['soya', 1, 'p'], ['salad', 1, 'f']]],
      ['Evening', [['chana', 1, 'p'], ['fruit', 1, 'f']]],
      ['Dinner', [['roti', 2, 'c'], ['paneer', 1, 'p'], ['sabzi', 1, 'f']]]],
    e: [['Breakfast', [['egg', 3, 'p'], ['bread', 2, 'c'], ['tea', 1, 'f']]],
      ['Lunch', [['roti', 2, 'c'], ['rice', 0.5, 'c'], ['dal', 1, 'p'], ['sabzi', 1, 'f'], ['salad', 1, 'f']]],
      ['Evening', [['sprouts', 1, 'p'], ['fruit', 1, 'f']]],
      ['Dinner', [['roti', 2, 'c'], ['paneer', 1, 'p'], ['sabzi', 1, 'f'], ['curd', 1, 'f']]]],
    n: [['Breakfast', [['egg', 3, 'p'], ['poha', 1, 'c'], ['tea', 1, 'f']]],
      ['Lunch', [['rice', 1, 'c'], ['roti', 1, 'c'], ['chicken', 1.5, 'p'], ['salad', 1, 'f'], ['chaas', 1, 'f']]],
      ['Evening', [['chana', 1, 'p'], ['fruit', 1, 'f']]],
      ['Dinner', [['roti', 2, 'c'], ['dal', 1, 'p'], ['sabzi', 1, 'f'], ['curd', 1, 'f']]]],
  };
  const DIETS = [['v', 'Veg'], ['e', 'Egg'], ['n', 'Non-veg']];
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  /* goal: 'lose' | 'gain' | 'fit'. Returns { meals: [{ name, items: [text] }], kcal, protein, short }, where
     short is how much protein the day still misses (for low-calorie veg plans, say). */
  function diet(type, kcal, protein, goal) {
    const meals = (MEALS[type] || MEALS.v).map(([name, items]) => ({ name, items: items.map(([k, q, r]) => ({ k, q, r })) }));
    if (goal === 'gain') {
      meals[2].items.push({ k: 'peanuts', q: 1, r: 'f' });
      meals.push({ name: 'Before bed', items: [{ k: 'milk', q: 1, r: 'f' }] });
    }
    const all = [].concat.apply([], meals.map((m) => m.items));
    const F = (x) => FOOD[x.k];
    const sum = (role, i) => all.filter((x) => x.r === role).reduce((n, x) => n + F(x)[i] * x.q, 0);
    const Kf = sum('f', 2), Kc = sum('c', 2), Kp = sum('p', 2), Pf = sum('f', 3), Pc = sum('c', 3), Pp = sum('p', 3);
    // Protein foods at least a normal portion, more to reach the protein target, as far as the calories allow.
    // Then roti and rice fill the calories.
    let fc = 1, fp = 1;
    for (let i = 0; i < 6; i++) {
      fp = clamp((protein - Pf - Pc * fc) / Pp, 1, 2.2);
      fp = Math.min(fp, Math.max(0.6, (kcal - Kf - Kc * 0.4) / Kp));
      fc = clamp((kcal - Kf - Kp * fp) / Kc, 0.4, 2.4);
    }
    all.forEach((x) => {
      const f = x.r === 'p' ? fp : x.r === 'c' ? fc : 1, st = F(x)[4];
      x.q = clamp(Math.round(x.q * f / st) * st, st, F(x)[5]);
    });
    // Rounding adds or takes a little: even it out with roti and rice first.
    const total = (i) => all.reduce((n, x) => n + F(x)[i] * x.q, 0);
    const eff = (x) => F(x)[3] / F(x)[2];
    for (let i = 0; i < 20; i++) {
      const tk = total(2);
      let x = null;
      if (tk > kcal + 80) {
        x = all.filter((y) => y.r === 'c' && y.q > F(y)[4]).sort((a, b) => F(b)[2] * b.q - F(a)[2] * a.q)[0] ||
          all.filter((y) => y.r === 'p' && y.q > F(y)[4]).sort((a, b) => eff(a) - eff(b))[0];
        if (x) x.q -= F(x)[4];
      } else if (tk < kcal - 120) {
        x = all.filter((y) => y.r === 'c' && y.q + F(y)[4] <= F(y)[5]).sort((a, b) => F(a)[2] * a.q - F(b)[2] * b.q)[0] ||
          all.filter((y) => y.r === 'p' && y.q + F(y)[4] <= F(y)[5]).sort((a, b) => eff(b) - eff(a))[0];
        if (x) x.q += F(x)[4];
      }
      if (!x) break;
    }
    const p = Math.round(total(3));
    return {
      meals: meals.map((m) => ({ name: m.name, items: m.items.map((x) => amount(x.k, x.q)) })),
      kcal: Math.round(total(2) / 10) * 10, protein: p, short: protein - p >= 10 ? protein - p : 0,
    };
  }
  const half = (q) => { const w = Math.floor(q), h = q - w >= 0.5; return (w ? w : '') + (h ? '½' : '') || '0'; };
  // "2 rotis", "1½ katoris dal", "½ katori rice", "150 g paneer bhurji or tikka"
  function amount(k, q) {
    const f = FOOD[k];
    if (f[0].startsWith('g ')) return Math.round(q * 100) + ' ' + f[0];
    return half(q) + ' ' + (q > 1 ? f[1] : f[0]);
  }

  CB.train = { PLANS, plan, planLine, weekDays, counts, badges, BADGES, DIETS, diet, weekOf };
})();
