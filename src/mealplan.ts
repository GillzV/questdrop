// Meal / diet planner: fits a day of eating to your protein / carb / fat targets
// using only foods you like. All macros are per 100 g (cooked where relevant).

export type Cat = 'protein' | 'carb' | 'veg' | 'fat';
export type PlanFood = {
  id: string;
  name: string;
  cat: Cat;
  cal: number; p: number; c: number; f: number; // per 100 g
  fiber?: number; // per 100 g
  each?: { g: number; label: string }; // for countable items (eggs, slices, tbsp)
  min?: number; // min sensible grams in a day
  max?: number; // max sensible grams in a day
  liquid?: boolean; mlPerG?: number; // show volume in ml for liquids
};

export const CATALOG: PlanFood[] = [
  // ---- proteins ----
  { id: 'chicken_breast', name: 'Chicken breast', cat: 'protein', cal: 165, p: 31, c: 0, f: 3.6, max: 300 },
  { id: 'chicken_thigh', name: 'Chicken thigh', cat: 'protein', cal: 209, p: 26, c: 0, f: 11, max: 300 },
  { id: 'ground_beef_937', name: 'Ground beef (93/7)', cat: 'protein', cal: 172, p: 26, c: 0, f: 7, max: 250 },
  { id: 'ground_beef', name: 'Ground beef (90/10)', cat: 'protein', cal: 184, p: 26, c: 0, f: 8, max: 250 },
  { id: 'ground_turkey', name: 'Ground turkey (93/7)', cat: 'protein', cal: 170, p: 22, c: 0, f: 9, max: 250 },
  { id: 'cod', name: 'Cod', cat: 'protein', cal: 105, p: 23, c: 0, f: 0.9, max: 300 },
  { id: 'tilapia', name: 'Tilapia', cat: 'protein', cal: 128, p: 26, c: 0, f: 2.7, max: 300 },
  { id: 'sirloin', name: 'Sirloin steak', cat: 'protein', cal: 206, p: 29, c: 0, f: 9, max: 250 },
  { id: 'salmon', name: 'Salmon', cat: 'protein', cal: 206, p: 22, c: 0, f: 12, max: 250 },
  { id: 'tuna', name: 'Canned tuna', cat: 'protein', cal: 116, p: 26, c: 0, f: 0.8, max: 250 },
  { id: 'shrimp', name: 'Shrimp', cat: 'protein', cal: 99, p: 24, c: 0, f: 0.3, max: 250 },
  { id: 'eggs', name: 'Eggs', cat: 'protein', cal: 143, p: 13, c: 0.7, f: 9.5, each: { g: 50, label: 'large egg' }, max: 200 },
  { id: 'greek_yogurt', name: 'Greek yogurt (nonfat)', cat: 'protein', cal: 59, p: 10, c: 3.6, f: 0.4, max: 300 },
  { id: 'cottage', name: 'Cottage cheese (lowfat)', cat: 'protein', cal: 84, p: 11, c: 4.3, f: 2.3, max: 300 },
  { id: 'tofu', name: 'Firm tofu', cat: 'protein', cal: 144, p: 17, c: 2.8, f: 8, max: 300 },
  { id: 'pork_tenderloin', name: 'Pork tenderloin', cat: 'protein', cal: 143, p: 26, c: 0, f: 3.5, max: 250 },
  { id: 'turkey_breast', name: 'Turkey breast', cat: 'protein', cal: 135, p: 30, c: 0, f: 1, max: 250 },
  { id: 'whey', name: 'Whey protein', cat: 'protein', cal: 400, p: 80, c: 8, f: 6, each: { g: 30, label: 'scoop' }, max: 90 },
  // ---- carbs ----
  { id: 'white_rice', name: 'White rice (cooked)', cat: 'carb', cal: 130, p: 2.7, c: 28, f: 0.3, fiber: 0.4, max: 400 },
  { id: 'brown_rice', name: 'Brown rice (cooked)', cat: 'carb', cal: 123, p: 2.7, c: 26, f: 1, fiber: 1.6, max: 400 },
  { id: 'potato', name: 'Potato', cat: 'carb', cal: 87, p: 1.9, c: 20, f: 0.1, fiber: 1.8, max: 500 },
  { id: 'sweet_potato', name: 'Sweet potato', cat: 'carb', cal: 90, p: 2, c: 21, f: 0.1, fiber: 3.3, max: 500 },
  { id: 'oats', name: 'Oats (dry)', cat: 'carb', cal: 379, p: 13, c: 67, f: 7, fiber: 10, each: { g: 40, label: '1/2 cup' }, max: 120 },
  { id: 'pasta', name: 'Pasta (cooked)', cat: 'carb', cal: 158, p: 6, c: 31, f: 0.9, fiber: 1.8, max: 400 },
  { id: 'bread', name: 'Bread', cat: 'carb', cal: 265, p: 9, c: 49, f: 3.2, fiber: 2.7, each: { g: 30, label: 'slice' }, max: 150 },
  { id: 'tortilla', name: 'Flour tortilla', cat: 'carb', cal: 310, p: 8, c: 50, f: 8, fiber: 3, each: { g: 45, label: 'tortilla' }, max: 180 },
  { id: 'banana', name: 'Banana', cat: 'carb', cal: 89, p: 1.1, c: 23, f: 0.3, fiber: 2.6, each: { g: 118, label: 'banana' }, max: 240 },
  { id: 'black_beans', name: 'Black beans', cat: 'carb', cal: 132, p: 8.9, c: 24, f: 0.5, fiber: 8.7, max: 300 },
  { id: 'quinoa', name: 'Quinoa (cooked)', cat: 'carb', cal: 120, p: 4.4, c: 21, f: 1.9, fiber: 2.8, max: 300 },
  // ---- vegetables ----
  { id: 'broccoli', name: 'Broccoli', cat: 'veg', cal: 34, p: 2.8, c: 7, f: 0.4, fiber: 2.6 },
  { id: 'spinach', name: 'Spinach', cat: 'veg', cal: 23, p: 2.9, c: 3.6, f: 0.4, fiber: 2.2 },
  { id: 'green_beans', name: 'Green beans', cat: 'veg', cal: 31, p: 1.8, c: 7, f: 0.1, fiber: 2.7 },
  { id: 'bell_pepper', name: 'Bell pepper', cat: 'veg', cal: 31, p: 1, c: 6, f: 0.3, fiber: 2.1 },
  { id: 'onion', name: 'Onion', cat: 'veg', cal: 40, p: 1.1, c: 9, f: 0.1, fiber: 1.7 },
  { id: 'carrots', name: 'Carrots', cat: 'veg', cal: 41, p: 0.9, c: 10, f: 0.2, fiber: 2.8 },
  { id: 'mixed_veg', name: 'Mixed vegetables', cat: 'veg', cal: 72, p: 3.3, c: 13, f: 0.5, fiber: 4 },
  { id: 'asparagus', name: 'Asparagus', cat: 'veg', cal: 20, p: 2.2, c: 3.9, f: 0.1, fiber: 2.1 },
  { id: 'zucchini', name: 'Zucchini', cat: 'veg', cal: 17, p: 1.2, c: 3.1, f: 0.3, fiber: 1 },
  // ---- fats ----
  { id: 'olive_oil', name: 'Olive oil', cat: 'fat', cal: 884, p: 0, c: 0, f: 100, each: { g: 14, label: 'tbsp' }, max: 56, liquid: true, mlPerG: 1.08 },
  { id: 'butter', name: 'Butter', cat: 'fat', cal: 717, p: 0.9, c: 0.1, f: 81, each: { g: 14, label: 'tbsp' }, max: 56 },
  { id: 'avocado', name: 'Avocado', cat: 'fat', cal: 160, p: 2, c: 9, f: 15, fiber: 7, each: { g: 100, label: '1/2 avocado' }, max: 200 },
  { id: 'peanut_butter', name: 'Peanut butter', cat: 'fat', cal: 588, p: 25, c: 20, f: 50, fiber: 6, each: { g: 16, label: 'tbsp' }, max: 64 },
  { id: 'almonds', name: 'Almonds', cat: 'fat', cal: 579, p: 21, c: 22, f: 50, fiber: 12, each: { g: 28, label: 'oz' }, max: 84 },
  { id: 'cheddar', name: 'Cheddar cheese', cat: 'fat', cal: 403, p: 25, c: 1.3, f: 33, each: { g: 28, label: 'oz' }, max: 84 },
  { id: 'heavy_cream', name: 'Heavy cream', cat: 'fat', cal: 340, p: 2.8, c: 2.8, f: 36, each: { g: 15, label: 'tbsp' }, max: 60, liquid: true, mlPerG: 1.0 },
];

export const DEFAULT_PICKS = ['chicken_breast', 'eggs', 'greek_yogurt', 'white_rice', 'oats', 'potato', 'broccoli', 'spinach', 'mixed_veg', 'olive_oil', 'avocado'];

export type Item = { food: PlanFood; grams: number };
export type Day = {
  items: Item[];
  totals: { cal: number; p: number; c: number; f: number; fiber: number };
};

const round5 = (g: number) => Math.max(0, Math.round(g / 5) * 5);

// Fit a day to protein/carb/fat grams using the liked foods. Order matters:
// veg first (fixed, for micros), then protein, then fat, then carbs fill the rest.
export function buildDay(
  target: { p: number; c: number; f: number },
  likedIds: string[],
  shuffle = 0,
): Day {
  const liked = (cat: Cat) => {
    const arr = CATALOG.filter((x) => x.cat === cat && likedIds.includes(x.id));
    const base = arr.length ? arr : CATALOG.filter((x) => x.cat === cat).slice(0, 2);
    // rotate by `shuffle` for variety on regenerate
    return base.map((_, i) => base[(i + shuffle) % base.length]);
  };
  const items: Item[] = [];
  const add = (food: PlanFood, grams: number) => {
    grams = round5(Math.min(grams, food.max ?? 1e9));
    if (grams >= 5) items.push({ food, grams });
  };
  const tot = () => items.reduce((a, it) => {
    const k = it.grams / 100;
    a.p += it.food.p * k; a.c += it.food.c * k; a.f += it.food.f * k;
    a.cal += it.food.cal * k; a.fiber += (it.food.fiber ?? 0) * k;
    return a;
  }, { cal: 0, p: 0, c: 0, f: 0, fiber: 0 });

  // 1) vegetables — two servings of ~150 g for fiber & micronutrients
  const vegs = liked('veg').slice(0, 2);
  vegs.forEach((v) => add(v, 150));

  // 2) protein — split the remaining protein need across chosen proteins
  const prots = liked('protein').slice(0, 2);
  let needP = target.p - tot().p;
  if (prots.length && needP > 0) {
    const per = needP / prots.length;
    prots.forEach((pf) => add(pf, (per / pf.p) * 100));
  }

  // 3) fat — fill remaining fat with chosen fats (protein already added some)
  const fats = liked('fat').slice(0, 2);
  let needF = target.f - tot().f;
  if (fats.length && needF > 0) {
    const per = needF / fats.length;
    fats.forEach((ff) => add(ff, (per / ff.f) * 100));
  }

  // 4) carbs — fill remaining carbs with chosen carbs
  const carbs = liked('carb').slice(0, 2);
  let needC = target.c - tot().c;
  if (carbs.length && needC > 0) {
    const per = needC / carbs.length;
    carbs.forEach((cf) => add(cf, (per / cf.c) * 100));
  }

  // order for display: protein, carb, fat, veg
  const order: Cat[] = ['protein', 'carb', 'fat', 'veg'];
  items.sort((a, b) => order.indexOf(a.food.cat) - order.indexOf(b.food.cat));
  return { items, totals: tot() };
}

// Portion label: "180 g" or "3 large eggs (150 g)" for countable foods.
export function portion(it: Item): string {
  const e = it.food.each;
  if (e) {
    const n = Math.max(1, Math.round(it.grams / e.g));
    const plural = n > 1 ? (e.label.endsWith('s') ? e.label : e.label + 's') : e.label;
    return `${n} ${plural} (${n * e.g} g)`;
  }
  return `${it.grams} g`;
}

export const catLabel: Record<Cat, string> = { protein: 'Protein', carb: 'Carbs', veg: 'Vegetables', fat: 'Fats & oils' };

/* ---------- recipes: real meals with exact amounts ---------- */

export type Ingredient = { food: PlanFood; grams: number };
export type Recipe = {
  name: string; emoji: string;
  ingredients: Ingredient[];
  steps: string[];
  macros: { cal: number; p: number; c: number; f: number; fiber: number };
};

type Slot = { role: Cat; grams?: number; optional?: boolean };
type Names = Partial<Record<Cat, string>>;
type Template = {
  id: string; name: string; emoji: string;
  slots: Slot[];
  prefer?: Partial<Record<Cat, string[]>>;
  steps: (n: Names) => string[];
};

// Recipe templates. Non-optional slots must be fillable from the liked foods.
const TEMPLATES: Template[] = [
  {
    id: 'rice_bowl', name: 'Protein rice bowl', emoji: '🍚',
    slots: [{ role: 'protein' }, { role: 'carb' }, { role: 'veg', grams: 120 }, { role: 'fat', optional: true }],
    prefer: { carb: ['white_rice', 'brown_rice', 'quinoa'], fat: ['avocado', 'olive_oil'] },
    steps: (n) => [
      `Cook the ${n.carb?.toLowerCase()} and keep warm.`,
      `Season and pan-sear the ${n.protein?.toLowerCase()} until cooked through, then slice.`,
      `Steam or sauté the ${n.veg?.toLowerCase()}.`,
      `Build the bowl: ${n.carb?.toLowerCase()} base, ${n.protein?.toLowerCase()} and ${n.veg?.toLowerCase()} on top${n.fat ? `, finish with the ${n.fat.toLowerCase()}` : ''}.`,
    ],
  },
  {
    id: 'scramble', name: 'Savory scramble & toast', emoji: '🍳',
    slots: [{ role: 'protein' }, { role: 'carb', optional: true }, { role: 'veg', grams: 80 }, { role: 'fat', optional: true }],
    prefer: { protein: ['eggs', 'tofu'], carb: ['bread'], veg: ['spinach', 'bell_pepper', 'onion'], fat: ['cheddar', 'butter'] },
    steps: (n) => [
      `Heat a nonstick pan${n.fat ? ` with the ${n.fat.toLowerCase()}` : ''}.`,
      `Sauté the ${n.veg?.toLowerCase()} for a minute, then add the ${n.protein?.toLowerCase()} and scramble.`,
      n.carb ? `Toast the ${n.carb.toLowerCase()} and serve alongside.` : `Plate and season to taste.`,
    ],
  },
  {
    id: 'yogurt_bowl', name: 'High-protein yogurt bowl', emoji: '🥣',
    slots: [{ role: 'protein' }, { role: 'carb' }, { role: 'fat', optional: true }],
    prefer: { protein: ['greek_yogurt', 'cottage', 'whey'], carb: ['oats', 'banana'], fat: ['peanut_butter', 'almonds'] },
    steps: (n) => [
      `Spoon the ${n.protein?.toLowerCase()} into a bowl.`,
      `Top with the ${n.carb?.toLowerCase()}${n.fat ? ` and the ${n.fat.toLowerCase()}` : ''}.`,
      `Stir and enjoy — great for breakfast or a snack.`,
    ],
  },
  {
    id: 'stir_fry', name: 'Quick stir-fry', emoji: '🥘',
    slots: [{ role: 'protein' }, { role: 'carb' }, { role: 'veg', grams: 150 }, { role: 'fat', optional: true }],
    prefer: { carb: ['white_rice', 'brown_rice'], veg: ['broccoli', 'bell_pepper', 'onion', 'mixed_veg'], fat: ['olive_oil'] },
    steps: (n) => [
      `Cook the ${n.carb?.toLowerCase()}.`,
      `Get a pan hot${n.fat ? ` with the ${n.fat.toLowerCase()}` : ''}; stir-fry the ${n.protein?.toLowerCase()} until browned.`,
      `Add the ${n.veg?.toLowerCase()} and toss 2–3 min. Serve over the ${n.carb?.toLowerCase()} with soy sauce or chili to taste.`,
    ],
  },
  {
    id: 'pasta', name: 'Pasta & meat sauce', emoji: '🍝',
    slots: [{ role: 'protein' }, { role: 'carb' }, { role: 'veg', grams: 100 }, { role: 'fat', optional: true }],
    prefer: { protein: ['ground_beef', 'chicken_breast'], carb: ['pasta'], veg: ['onion', 'bell_pepper'], fat: ['olive_oil', 'cheddar'] },
    steps: (n) => [
      `Boil the ${n.carb?.toLowerCase()}.`,
      `Brown the ${n.protein?.toLowerCase()} with the ${n.veg?.toLowerCase()}; add canned tomato/marinara.`,
      `Toss with the pasta${n.fat ? ` and finish with the ${n.fat.toLowerCase()}` : ''}.`,
    ],
  },
  {
    id: 'burrito', name: 'Loaded burrito bowl', emoji: '🌯',
    slots: [{ role: 'protein' }, { role: 'carb' }, { role: 'veg', grams: 100 }, { role: 'fat', optional: true }],
    prefer: { carb: ['black_beans', 'white_rice', 'tortilla'], veg: ['bell_pepper', 'onion'], fat: ['avocado', 'cheddar'] },
    steps: (n) => [
      `Cook the ${n.carb?.toLowerCase()} and the ${n.protein?.toLowerCase()} with cumin, chili and garlic.`,
      `Sauté the ${n.veg?.toLowerCase()}.`,
      `Layer everything${n.fat ? ` and top with the ${n.fat.toLowerCase()}` : ''}. Add salsa and lime.`,
    ],
  },
  {
    id: 'baked', name: 'Baked protein & potato', emoji: '🥔',
    slots: [{ role: 'protein' }, { role: 'carb' }, { role: 'veg', grams: 150 }, { role: 'fat', optional: true }],
    prefer: { carb: ['potato', 'sweet_potato'], veg: ['broccoli', 'asparagus', 'green_beans'], fat: ['olive_oil', 'butter'] },
    steps: (n) => [
      `Roast the ${n.carb?.toLowerCase()} and ${n.veg?.toLowerCase()}${n.fat ? ` tossed in the ${n.fat.toLowerCase()}` : ''} at 425°F / 220°C.`,
      `Season and bake or pan-cook the ${n.protein?.toLowerCase()}.`,
      `Plate together and season.`,
    ],
  },
  {
    id: 'tuna_bowl', name: 'Tuna power bowl', emoji: '🐟',
    slots: [{ role: 'protein' }, { role: 'carb' }, { role: 'veg', grams: 120 }, { role: 'fat', optional: true }],
    prefer: { protein: ['tuna', 'salmon', 'shrimp'], carb: ['white_rice', 'bread', 'quinoa'], fat: ['avocado', 'olive_oil'] },
    steps: (n) => [
      `Prep the ${n.carb?.toLowerCase()}.`,
      `Flake or cook the ${n.protein?.toLowerCase()}; pile on the ${n.veg?.toLowerCase()}.`,
      `Combine${n.fat ? ` with the ${n.fat.toLowerCase()}` : ''}; a squeeze of lemon and pepper finishes it.`,
    ],
  },
];

const round5s = (g: number) => Math.max(0, Math.round(g / 5) * 5);

// Build N meals (recipes) whose totals fit the daily protein/carb/fat target.
export function buildMeals(
  target: { p: number; c: number; f: number },
  likedIds: string[],
  nMeals: number,
  shuffle = 0,
): { meals: Recipe[]; totals: { cal: number; p: number; c: number; f: number; fiber: number } } {
  const n = Math.max(1, Math.min(6, Math.round(nMeals)));
  const per = { p: target.p / n, c: target.c / n, f: target.f / n };
  const likedBy = (cat: Cat) => {
    const l = CATALOG.filter((x) => x.cat === cat && likedIds.includes(x.id));
    return l.length ? l : CATALOG.filter((x) => x.cat === cat);
  };
  const usable = TEMPLATES.filter((t) => t.slots.every((sl) => sl.optional || CATALOG.some((x) => x.cat === sl.role && likedIds.includes(x.id)) || CATALOG.some((x) => x.cat === sl.role)));
  const pool = usable.length ? usable : TEMPLATES;

  const meals: Recipe[] = [];
  for (let i = 0; i < n; i++) {
    const t = pool[(i + shuffle) % pool.length];
    const pick = (cat: Cat) => {
      const list = likedBy(cat);
      const pref = (t.prefer?.[cat] ?? []).map((id) => list.find((x) => x.id === id)).filter(Boolean) as PlanFood[];
      const rest = list.filter((x) => !pref.includes(x));
      const ordered = pref.length ? [...pref, ...rest] : list;
      return ordered[(i + shuffle) % ordered.length];
    };
    const ing: Ingredient[] = [];
    const cur = { p: 0, c: 0, f: 0 };
    const names: Names = {};
    const addF = (food: PlanFood, grams: number) => {
      grams = round5s(Math.min(grams, (food.max ?? 1e9)));
      if (grams < 5) return;
      ing.push({ food, grams });
      const k = grams / 100; cur.p += food.p * k; cur.c += food.c * k; cur.f += food.f * k;
    };
    // veg (fixed) first
    const vegSlot = t.slots.find((s) => s.role === 'veg');
    if (vegSlot) { const v = pick('veg'); if (v) { names.veg = v.name; addF(v, vegSlot.grams ?? 120); } }
    // protein
    if (t.slots.some((s) => s.role === 'protein')) { const pf = pick('protein'); if (pf) { names.protein = pf.name; addF(pf, (per.p / pf.p) * 100); } }
    // fat
    const fatSlot = t.slots.find((s) => s.role === 'fat');
    if (fatSlot) { const ff = pick('fat'); const need = per.f - cur.f; if (ff && (need > 0 || !fatSlot.optional)) { names.fat = ff.name; addF(ff, (Math.max(need, fatSlot.optional ? 0 : 5) / ff.f) * 100); } }
    // carb
    const carbSlot = t.slots.find((s) => s.role === 'carb');
    if (carbSlot) { const cf = pick('carb'); const need = per.c - cur.c; if (cf && (need > 0 || !carbSlot.optional)) { names.carb = cf.name; addF(cf, (Math.max(need, carbSlot.optional ? 0 : 5) / cf.c) * 100); } }

    const macros = ing.reduce((a, it) => { const k = it.grams / 100; a.cal += it.food.cal * k; a.p += it.food.p * k; a.c += it.food.c * k; a.f += it.food.f * k; a.fiber += (it.food.fiber ?? 0) * k; return a; }, { cal: 0, p: 0, c: 0, f: 0, fiber: 0 });
    meals.push({ name: t.name, emoji: t.emoji, ingredients: ing, steps: t.steps(names), macros });
  }
  const totals = meals.reduce((a, m) => ({ cal: a.cal + m.macros.cal, p: a.p + m.macros.p, c: a.c + m.macros.c, f: a.f + m.macros.f, fiber: a.fiber + m.macros.fiber }), { cal: 0, p: 0, c: 0, f: 0, fiber: 0 });
  return { meals, totals };
}

// Exact amount label: grams, ml for liquids, or count for eggs/slices/tbsp.
export function amount(it: Ingredient): string {
  const f = it.food;
  if (f.liquid) {
    const ml = Math.round(it.grams * (f.mlPerG ?? 1));
    if (f.each) { const nn = Math.max(1, Math.round(it.grams / f.each.g)); return `${nn} ${f.each.label}${nn > 1 ? 's' : ''} · ${ml} ml`; }
    return `${ml} ml (${it.grams} g)`;
  }
  if (f.each) {
    const nn = Math.max(1, Math.round(it.grams / f.each.g));
    const lbl = nn > 1 ? (f.each.label.endsWith('s') ? f.each.label : f.each.label + 's') : f.each.label;
    return `${nn} ${lbl} (${nn * f.each.g} g)`;
  }
  return `${it.grams} g`;
}

// Healthy high-protein / lower-cal swaps.
export const SWAPS: { from: string; to: string; why: string }[] = [
  { from: 'Sour cream or mayo', to: 'Plain Greek yogurt', why: 'same creamy, way more protein, less fat' },
  { from: 'Regular pasta', to: 'Chickpea or lentil pasta', why: 'about 2× the protein and more fiber' },
  { from: 'Oil for frying', to: 'Oil spray / nonstick pan', why: 'saves 100+ cal per tbsp' },
  { from: 'Ground beef 80/20', to: '90/10 beef or ground turkey', why: 'same protein, much less fat' },
  { from: 'Ice cream', to: 'Greek yogurt + berries or protein ice cream', why: 'dessert feel, high protein' },
  { from: 'Mashed potato w/ butter + cream', to: 'Potato mashed with Greek yogurt', why: 'creamy and adds protein' },
  { from: 'Tortilla chips', to: 'Roasted chickpeas or edamame', why: 'crunchy, protein + fiber' },
  { from: 'Sugary cereal', to: 'Oats + whey + banana', why: 'steadier energy, high protein' },
  { from: 'Soda or juice', to: 'Diet soda / sparkling water', why: 'drops liquid sugar calories' },
  { from: 'Breaded fried chicken', to: 'Grilled or air-fried chicken', why: 'same protein, far less oil' },
  { from: 'Full-fat cheese', to: 'Part-skim / light cheese', why: 'keeps protein, trims fat calories' },
  { from: 'Half your rice', to: 'Swap for cauliflower rice', why: 'same volume, fewer carbs & cals' },
];
