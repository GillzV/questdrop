// Meal / diet planner: fits meals to your protein / carb / fat targets using only
// foods you like. All macros are per 100 g (cooked where relevant).

export type Cat = 'protein' | 'carb' | 'veg' | 'fat';
export type PlanFood = {
  id: string;
  name: string;
  cat: Cat;
  cal: number; p: number; c: number; f: number; // per 100 g
  fiber?: number;
  each?: { g: number; label: string }; // countable items (eggs, slices, tbsp)
  max?: number; // max sensible grams in one meal
  liquid?: boolean; mlPerG?: number; // show volume in ml for liquids
  extra?: boolean; // pantry item (not shown as a pickable chip)
};

export const CATALOG: PlanFood[] = [
  // ---- proteins ----
  { id: 'chicken_breast', name: 'Chicken breast', cat: 'protein', cal: 165, p: 31, c: 0, f: 3.6, max: 300 },
  { id: 'chicken_thigh', name: 'Chicken thigh', cat: 'protein', cal: 209, p: 26, c: 0, f: 11, max: 300 },
  { id: 'ground_beef_937', name: 'Ground beef (93/7)', cat: 'protein', cal: 172, p: 26, c: 0, f: 7, max: 250 },
  { id: 'ground_beef', name: 'Ground beef (90/10)', cat: 'protein', cal: 184, p: 26, c: 0, f: 8, max: 250 },
  { id: 'ground_turkey', name: 'Ground turkey (93/7)', cat: 'protein', cal: 170, p: 22, c: 0, f: 9, max: 250 },
  { id: 'ground_beef_8515', name: 'Ground beef (85/15)', cat: 'protein', cal: 215, p: 26, c: 0, f: 13, max: 250 },
  { id: 'ground_beef_8020', name: 'Ground beef (80/20)', cat: 'protein', cal: 254, p: 26, c: 0, f: 17, max: 250 },
  { id: 'ground_pork', name: 'Ground pork', cat: 'protein', cal: 297, p: 26, c: 0, f: 21, max: 250 },
  { id: 'pork_sausage', name: 'Pork sausage', cat: 'protein', cal: 325, p: 19, c: 1, f: 27, max: 200 },
  { id: 'italian_sausage', name: 'Italian sausage', cat: 'protein', cal: 290, p: 16, c: 3, f: 24, max: 200 },
  { id: 'bacon', name: 'Bacon', cat: 'protein', cal: 541, p: 37, c: 1.4, f: 42, each: { g: 10, label: 'slice' }, max: 80 },
  { id: 'ribeye', name: 'Ribeye steak', cat: 'protein', cal: 291, p: 24, c: 0, f: 21, max: 250 },
  { id: 'sirloin', name: 'Sirloin steak', cat: 'protein', cal: 206, p: 29, c: 0, f: 9, max: 250 },
  { id: 'salmon', name: 'Salmon', cat: 'protein', cal: 206, p: 22, c: 0, f: 12, max: 250 },
  { id: 'tuna', name: 'Canned tuna', cat: 'protein', cal: 116, p: 26, c: 0, f: 0.8, max: 250 },
  { id: 'shrimp', name: 'Shrimp', cat: 'protein', cal: 99, p: 24, c: 0, f: 0.3, max: 250 },
  { id: 'cod', name: 'Cod', cat: 'protein', cal: 105, p: 23, c: 0, f: 0.9, max: 300 },
  { id: 'tilapia', name: 'Tilapia', cat: 'protein', cal: 128, p: 26, c: 0, f: 2.7, max: 300 },
  { id: 'pork_tenderloin', name: 'Pork tenderloin', cat: 'protein', cal: 143, p: 26, c: 0, f: 3.5, max: 250 },
  { id: 'turkey_breast', name: 'Turkey breast', cat: 'protein', cal: 135, p: 30, c: 0, f: 1, max: 250 },
  { id: 'eggs', name: 'Eggs', cat: 'protein', cal: 143, p: 13, c: 0.7, f: 9.5, each: { g: 50, label: 'large egg' }, max: 200 },
  { id: 'greek_yogurt', name: 'Greek yogurt (nonfat)', cat: 'protein', cal: 59, p: 10, c: 3.6, f: 0.4, max: 300 },
  { id: 'cottage', name: 'Cottage cheese (lowfat)', cat: 'protein', cal: 84, p: 11, c: 4.3, f: 2.3, max: 300 },
  { id: 'tofu', name: 'Firm tofu', cat: 'protein', cal: 144, p: 17, c: 2.8, f: 8, max: 300 },
  { id: 'edamame', name: 'Edamame', cat: 'protein', cal: 121, p: 12, c: 9, f: 5, fiber: 5, max: 250 },
  { id: 'whey', name: 'Whey protein', cat: 'protein', cal: 400, p: 80, c: 8, f: 6, each: { g: 30, label: 'scoop' }, max: 90 },
  // ---- carbs ----
  { id: 'white_rice', name: 'White rice (cooked)', cat: 'carb', cal: 130, p: 2.7, c: 28, f: 0.3, fiber: 0.4, max: 400 },
  { id: 'brown_rice', name: 'Brown rice (cooked)', cat: 'carb', cal: 123, p: 2.7, c: 26, f: 1, fiber: 1.6, max: 400 },
  { id: 'quinoa', name: 'Quinoa (cooked)', cat: 'carb', cal: 120, p: 4.4, c: 21, f: 1.9, fiber: 2.8, max: 350 },
  { id: 'potato', name: 'Potato', cat: 'carb', cal: 87, p: 1.9, c: 20, f: 0.1, fiber: 1.8, max: 500 },
  { id: 'sweet_potato', name: 'Sweet potato', cat: 'carb', cal: 90, p: 2, c: 21, f: 0.1, fiber: 3.3, max: 500 },
  { id: 'oats', name: 'Oats (dry)', cat: 'carb', cal: 379, p: 13, c: 67, f: 7, fiber: 10, each: { g: 40, label: '1/2 cup' }, max: 120 },
  { id: 'pasta', name: 'Pasta (cooked)', cat: 'carb', cal: 158, p: 6, c: 31, f: 0.9, fiber: 1.8, max: 400 },
  { id: 'rice_noodles', name: 'Rice noodles (cooked)', cat: 'carb', cal: 108, p: 0.9, c: 25, f: 0.2, fiber: 1, max: 400 },
  { id: 'egg_noodles', name: 'Egg noodles (cooked)', cat: 'carb', cal: 138, p: 4.5, c: 25, f: 2, fiber: 1.2, max: 400 },
  { id: 'udon', name: 'Udon noodles (cooked)', cat: 'carb', cal: 127, p: 4, c: 27, f: 0.2, fiber: 1.5, max: 400 },
  { id: 'soba', name: 'Soba noodles (cooked)', cat: 'carb', cal: 99, p: 5, c: 21, f: 0.1, fiber: 1.5, max: 400 },
  { id: 'ramen', name: 'Ramen noodles (dry)', cat: 'carb', cal: 450, p: 10, c: 65, f: 17, fiber: 2, each: { g: 85, label: 'block' }, max: 170 },
  { id: 'bread', name: 'Bread', cat: 'carb', cal: 265, p: 9, c: 49, f: 3.2, fiber: 2.7, each: { g: 30, label: 'slice' }, max: 150 },
  { id: 'tortilla', name: 'Flour tortilla', cat: 'carb', cal: 310, p: 8, c: 50, f: 8, fiber: 3, each: { g: 45, label: 'tortilla' }, max: 180 },
  { id: 'corn_tortilla', name: 'Corn tortilla', cat: 'carb', cal: 218, p: 5.7, c: 45, f: 2.8, fiber: 6, each: { g: 26, label: 'tortilla' }, max: 156 },
  { id: 'bagel', name: 'Bagel', cat: 'carb', cal: 250, p: 10, c: 48, f: 1.5, fiber: 2, each: { g: 95, label: 'bagel' }, max: 190 },
  { id: 'english_muffin', name: 'English muffin', cat: 'carb', cal: 227, p: 9, c: 44, f: 1.7, fiber: 3, each: { g: 57, label: 'muffin' }, max: 171 },
  { id: 'couscous', name: 'Couscous (cooked)', cat: 'carb', cal: 112, p: 3.8, c: 23, f: 0.2, fiber: 1.4, max: 350 },
  { id: 'banana', name: 'Banana', cat: 'carb', cal: 89, p: 1.1, c: 23, f: 0.3, fiber: 2.6, each: { g: 118, label: 'banana' }, max: 240 },
  { id: 'black_beans', name: 'Black beans', cat: 'carb', cal: 132, p: 8.9, c: 24, f: 0.5, fiber: 8.7, max: 300 },
  { id: 'pinto_beans', name: 'Pinto beans', cat: 'carb', cal: 143, p: 9, c: 26, f: 0.7, fiber: 9, max: 300 },
  { id: 'kidney_beans', name: 'Kidney beans', cat: 'carb', cal: 127, p: 8.7, c: 23, f: 0.5, fiber: 7.4, max: 300 },
  { id: 'chickpeas', name: 'Chickpeas', cat: 'carb', cal: 164, p: 8.9, c: 27, f: 2.6, fiber: 7.6, max: 300 },
  { id: 'refried_beans', name: 'Refried beans', cat: 'carb', cal: 90, p: 5, c: 15, f: 1.5, fiber: 5, max: 300 },
  { id: 'lentils', name: 'Lentils', cat: 'carb', cal: 116, p: 9, c: 20, f: 0.4, fiber: 8, max: 300 },
  { id: 'corn', name: 'Corn', cat: 'carb', cal: 86, p: 3.2, c: 19, f: 1.2, fiber: 2.7, max: 300 },
  { id: 'peas', name: 'Peas', cat: 'carb', cal: 81, p: 5.4, c: 14, f: 0.4, fiber: 5.7, max: 300 },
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
  { id: 'cilantro', name: 'Cilantro', cat: 'veg', cal: 23, p: 2.1, c: 3.7, f: 0.5, fiber: 2.8 },
  { id: 'napa_cabbage', name: 'Napa cabbage', cat: 'veg', cal: 16, p: 1.2, c: 3.2, f: 0.2, fiber: 1.2 },
  { id: 'cabbage', name: 'Cabbage', cat: 'veg', cal: 25, p: 1.3, c: 6, f: 0.1, fiber: 2.5 },
  { id: 'bok_choy', name: 'Bok choy', cat: 'veg', cal: 13, p: 1.5, c: 2.2, f: 0.2, fiber: 1 },
  { id: 'kale', name: 'Kale', cat: 'veg', cal: 35, p: 2.9, c: 4.4, f: 1.5, fiber: 4.1 },
  { id: 'lettuce', name: 'Lettuce', cat: 'veg', cal: 15, p: 1.4, c: 2.9, f: 0.2, fiber: 1.3 },
  { id: 'tomato', name: 'Tomato', cat: 'veg', cal: 18, p: 0.9, c: 3.9, f: 0.2, fiber: 1.2 },
  { id: 'cucumber', name: 'Cucumber', cat: 'veg', cal: 15, p: 0.7, c: 3.6, f: 0.1, fiber: 0.5 },
  { id: 'cauliflower', name: 'Cauliflower', cat: 'veg', cal: 25, p: 1.9, c: 5, f: 0.3, fiber: 2 },
  { id: 'mushrooms', name: 'Mushrooms', cat: 'veg', cal: 22, p: 3.1, c: 3.3, f: 0.3, fiber: 1 },
  { id: 'celery', name: 'Celery', cat: 'veg', cal: 16, p: 0.7, c: 3, f: 0.2, fiber: 1.6 },
  { id: 'snap_peas', name: 'Snap peas', cat: 'veg', cal: 42, p: 2.8, c: 7.5, f: 0.2, fiber: 2.6 },
  { id: 'jalapeno', name: 'Jalapeño', cat: 'veg', cal: 29, p: 0.9, c: 6.5, f: 0.4, fiber: 2.8 },
  { id: 'eggplant', name: 'Eggplant', cat: 'veg', cal: 25, p: 1, c: 6, f: 0.2, fiber: 3 },
  // ---- fats ----
  { id: 'olive_oil', name: 'Olive oil', cat: 'fat', cal: 884, p: 0, c: 0, f: 100, each: { g: 14, label: 'tbsp' }, max: 42, liquid: true, mlPerG: 1.08 },
  { id: 'butter', name: 'Butter', cat: 'fat', cal: 717, p: 0.9, c: 0.1, f: 81, each: { g: 14, label: 'tbsp' }, max: 42 },
  { id: 'avocado', name: 'Avocado', cat: 'fat', cal: 160, p: 2, c: 9, f: 15, fiber: 7, each: { g: 100, label: '1/2 avocado' }, max: 200 },
  { id: 'peanut_butter', name: 'Peanut butter', cat: 'fat', cal: 588, p: 25, c: 20, f: 50, fiber: 6, each: { g: 16, label: 'tbsp' }, max: 48 },
  { id: 'almonds', name: 'Almonds', cat: 'fat', cal: 579, p: 21, c: 22, f: 50, fiber: 12, each: { g: 28, label: 'oz' }, max: 56 },
  { id: 'cheddar', name: 'Cheddar cheese', cat: 'fat', cal: 403, p: 25, c: 1.3, f: 33, each: { g: 28, label: 'oz' }, max: 84 },
  { id: 'heavy_cream', name: 'Heavy cream', cat: 'fat', cal: 340, p: 2.8, c: 2.8, f: 36, each: { g: 15, label: 'tbsp' }, max: 45, liquid: true, mlPerG: 1.0 },
];

// Pantry extras (counted in macros, added by recipes; not pickable chips).
const EXTRAS: Record<string, PlanFood> = {
  marinara: { id: 'marinara', name: 'Marinara sauce', cat: 'veg', cal: 55, p: 1.3, c: 8, f: 2.3, fiber: 1.6, extra: true },
  salsa: { id: 'salsa', name: 'Salsa', cat: 'veg', cal: 36, p: 1.5, c: 7, f: 0.2, fiber: 2, extra: true },
  soy_sauce: { id: 'soy_sauce', name: 'Soy sauce', cat: 'veg', cal: 53, p: 8, c: 5, f: 0.1, extra: true, liquid: true, mlPerG: 0.95 },
  broth: { id: 'broth', name: 'Broth', cat: 'veg', cal: 7, p: 1, c: 0.5, f: 0.2, extra: true, liquid: true, mlPerG: 1.0 },
  teriyaki: { id: 'teriyaki', name: 'Teriyaki sauce', cat: 'veg', cal: 89, p: 3, c: 16, f: 0, extra: true, liquid: true, mlPerG: 0.9 },
  tomato_sauce: { id: 'tomato_sauce', name: 'Tomato sauce', cat: 'veg', cal: 32, p: 1.6, c: 7, f: 0.2, fiber: 1.5, extra: true },
};

export const DEFAULT_PICKS = ['chicken_breast', 'eggs', 'greek_yogurt', 'ground_beef_937', 'white_rice', 'oats', 'potato', 'black_beans', 'broccoli', 'spinach', 'onion', 'mixed_veg', 'olive_oil', 'avocado'];

export type Ingredient = { food: PlanFood; grams: number };
export type Recipe = {
  name: string; emoji: string;
  ingredients: Ingredient[];
  steps: string[];
  macros: { cal: number; p: number; c: number; f: number; fiber: number };
};

// strip "(cooked)" / "(93/7)" etc. for readable step text
const clean = (s: string) => s.replace(/\s*\([^)]*\)/g, '').toLowerCase();

type Names = { protein?: string; carb?: string; veg?: string; fat?: string; extra?: string };
type Template = {
  id: string; name: string; emoji: string;
  protein: string[]; // allowed (defining) proteins
  carb?: string[]; // allowed carbs
  vegGrams?: number; vegAllow?: string[];
  fat?: boolean; fatAllow?: string[];
  extras?: { id: string; grams: number }[];
  steps: (n: Names) => string[];
};

const TEMPLATES: Template[] = [
  {
    id: 'rice_bowl', name: 'Protein rice bowl', emoji: '🍚',
    protein: ['chicken_breast', 'chicken_thigh', 'sirloin', 'ribeye', 'salmon', 'shrimp', 'tofu', 'pork_tenderloin', 'tilapia', 'cod', 'tuna'],
    carb: ['white_rice', 'brown_rice', 'quinoa'], vegGrams: 120, fat: true, fatAllow: ['avocado', 'olive_oil', 'cheddar'],
    steps: (n) => [`Cook the ${n.carb}.`, `Season and cook the ${n.protein}, then slice.`, `Steam or sauté the ${n.veg}.`, `Build the bowl: ${n.carb} base, ${n.protein} and ${n.veg} on top${n.fat ? `, finish with the ${n.fat}` : ''}.`],
  },
  {
    id: 'scramble', name: 'Veggie scramble & toast', emoji: '🍳',
    protein: ['eggs', 'tofu', 'bacon', 'pork_sausage'], carb: ['bread', 'english_muffin', 'bagel'], vegGrams: 80, vegAllow: ['spinach', 'bell_pepper', 'onion', 'tomato', 'mushrooms'], fat: true, fatAllow: ['cheddar', 'butter'],
    steps: (n) => [`Heat a nonstick pan${n.fat ? ` with the ${n.fat}` : ''}.`, `Sauté the ${n.veg}, then add the ${n.protein} and scramble.`, n.carb ? `Toast the ${n.carb} and serve alongside.` : `Plate and season.`],
  },
  {
    id: 'yogurt_bowl', name: 'High-protein yogurt bowl', emoji: '🥣',
    protein: ['greek_yogurt', 'cottage', 'whey'], carb: ['oats', 'banana'], fat: true, fatAllow: ['peanut_butter', 'almonds'],
    steps: (n) => [`Spoon the ${n.protein} into a bowl.`, `Top with the ${n.carb}${n.fat ? ` and the ${n.fat}` : ''}.`, `Stir and enjoy.`],
  },
  {
    id: 'stir_fry', name: 'Veggie stir-fry', emoji: '🥘',
    protein: ['chicken_breast', 'chicken_thigh', 'sirloin', 'shrimp', 'tofu', 'pork_tenderloin', 'ground_beef_937'],
    carb: ['white_rice', 'brown_rice', 'rice_noodles', 'egg_noodles', 'udon'], vegGrams: 160, vegAllow: ['broccoli', 'bell_pepper', 'onion', 'napa_cabbage', 'bok_choy', 'snap_peas', 'mushrooms', 'carrots', 'cabbage'], fat: true, fatAllow: ['olive_oil'],
    extras: [{ id: 'soy_sauce', grams: 18 }],
    steps: (n) => [`Cook the ${n.carb}.`, `Get a pan hot${n.fat ? ` with the ${n.fat}` : ''}; stir-fry the ${n.protein} until browned.`, `Add the ${n.veg} and toss 2–3 min with the soy sauce.`, `Serve over the ${n.carb}.`],
  },
  {
    id: 'pasta', name: 'Pasta & meat sauce', emoji: '🍝',
    protein: ['ground_beef', 'ground_beef_937', 'ground_beef_8515', 'ground_beef_8020', 'ground_turkey', 'ground_pork', 'italian_sausage', 'chicken_breast'], carb: ['pasta'], vegGrams: 90, vegAllow: ['onion', 'bell_pepper', 'mushrooms'], fat: true, fatAllow: ['olive_oil', 'cheddar'],
    extras: [{ id: 'marinara', grams: 120 }],
    steps: (n) => [`Boil the ${n.carb}.`, `Brown the ${n.protein} with the ${n.veg}; stir in the marinara and simmer.`, `Toss the sauce with the ${n.carb}${n.fat ? ` and finish with the ${n.fat}` : ''}.`],
  },
  {
    id: 'burrito', name: 'Loaded burrito bowl', emoji: '🌯',
    protein: ['chicken_breast', 'ground_beef_937', 'ground_turkey', 'shrimp', 'tofu', 'sirloin'],
    carb: ['black_beans', 'pinto_beans', 'white_rice', 'brown_rice'], vegGrams: 100, vegAllow: ['bell_pepper', 'onion', 'tomato', 'lettuce', 'jalapeno'], fat: true, fatAllow: ['avocado', 'cheddar'],
    extras: [{ id: 'salsa', grams: 60 }],
    steps: (n) => [`Cook the ${n.carb} and the ${n.protein} with cumin, chili and garlic.`, `Sauté the ${n.veg}.`, `Layer everything, add the salsa${n.fat ? ` and the ${n.fat}` : ''}, and a squeeze of lime.`],
  },
  {
    id: 'baked', name: 'Baked protein & potato', emoji: '🥔',
    protein: ['chicken_breast', 'salmon', 'cod', 'tilapia', 'pork_tenderloin', 'sirloin', 'turkey_breast'],
    carb: ['potato', 'sweet_potato'], vegGrams: 150, vegAllow: ['broccoli', 'asparagus', 'green_beans', 'cauliflower', 'carrots'], fat: true, fatAllow: ['olive_oil', 'butter'],
    steps: (n) => [`Roast the ${n.carb} and ${n.veg}${n.fat ? ` tossed in the ${n.fat}` : ''} at 425°F / 220°C.`, `Season and bake or pan-cook the ${n.protein}.`, `Plate together.`],
  },
  {
    id: 'tuna_bowl', name: 'Tuna power bowl', emoji: '🐟',
    protein: ['tuna', 'salmon', 'shrimp', 'cod'], carb: ['white_rice', 'bread', 'quinoa'], vegGrams: 120, vegAllow: ['cucumber', 'lettuce', 'tomato', 'carrots', 'spinach'], fat: true, fatAllow: ['avocado', 'olive_oil'],
    steps: (n) => [`Prep the ${n.carb}.`, `Flake or cook the ${n.protein}; pile on the ${n.veg}.`, `Combine${n.fat ? ` with the ${n.fat}` : ''}; add lemon and pepper.`],
  },
  {
    id: 'pho', name: 'Pho-style noodle soup', emoji: '🍜',
    protein: ['sirloin', 'chicken_breast', 'tofu', 'shrimp'], carb: ['rice_noodles', 'udon'], vegGrams: 100, vegAllow: ['napa_cabbage', 'bok_choy', 'onion', 'cilantro', 'spinach'],
    extras: [{ id: 'broth', grams: 350 }, { id: 'soy_sauce', grams: 12 }],
    steps: (n) => [`Bring the broth to a simmer with ginger, onion and the soy sauce.`, `Cook the ${n.carb} and divide into a bowl.`, `Thinly slice the ${n.protein}; add it and the ${n.veg} to the hot broth, then pour over the noodles. Top with cilantro and lime.`],
  },
  {
    id: 'teriyaki', name: 'Teriyaki bowl', emoji: '🍱',
    protein: ['chicken_breast', 'salmon', 'tofu', 'shrimp', 'sirloin'], carb: ['white_rice', 'brown_rice'], vegGrams: 140, vegAllow: ['broccoli', 'carrots', 'napa_cabbage', 'snap_peas', 'bell_pepper'],
    extras: [{ id: 'teriyaki', grams: 30 }],
    steps: (n) => [`Cook the ${n.carb}.`, `Sear the ${n.protein}; glaze with the teriyaki sauce.`, `Steam the ${n.veg} and serve over the ${n.carb}.`],
  },
  {
    id: 'chili', name: 'Hearty bean chili', emoji: '🍲',
    protein: ['ground_beef_937', 'ground_beef', 'ground_beef_8515', 'ground_beef_8020', 'ground_turkey', 'ground_pork'], carb: ['pinto_beans', 'kidney_beans', 'black_beans'], vegGrams: 120, vegAllow: ['onion', 'bell_pepper', 'tomato', 'jalapeno'],
    extras: [{ id: 'tomato_sauce', grams: 150 }],
    steps: (n) => [`Brown the ${n.protein} with the ${n.veg}.`, `Add the ${n.carb}, the tomato sauce, cumin and chili powder.`, `Simmer 15–20 min until thick.`],
  },
  {
    id: 'wrap', name: 'Protein wrap', emoji: '🌮',
    protein: ['chicken_breast', 'turkey_breast', 'ground_turkey', 'tofu', 'tuna'], carb: ['tortilla', 'corn_tortilla'], vegGrams: 80, vegAllow: ['lettuce', 'tomato', 'onion', 'bell_pepper', 'spinach'], fat: true, fatAllow: ['cheddar', 'avocado'],
    steps: (n) => [`Warm the ${n.carb}.`, `Fill with the ${n.protein}, the ${n.veg}${n.fat ? ` and the ${n.fat}` : ''}.`, `Roll up tightly and slice.`],
  },
];

const round5 = (g: number) => Math.max(0, Math.round(g / 5) * 5);
const pfBy = (cat: Cat) => CATALOG.filter((x) => x.cat === cat);
const rot = <T,>(arr: T[], seed: number): T => arr[((seed % arr.length) + arr.length) % arr.length];

// Build ONE meal (recipe) to a protein/carb/fat target, using only liked foods.
export function buildOneMeal(target: { p: number; c: number; f: number }, likedIds: string[], seed: number): Recipe | null {
  const likedIn = (cat: Cat, allow?: string[]) => pfBy(cat).filter((x) => likedIds.includes(x.id) && (!allow || allow.includes(x.id)));
  const usable = TEMPLATES.filter((t) => likedIn('protein', t.protein).length > 0 && (!t.carb || likedIn('carb', t.carb).length > 0));
  let pool = usable;
  if (!pool.length) pool = TEMPLATES.filter((t) => likedIn('protein', t.protein).length > 0);
  if (!pool.length) return null;
  const t = rot(pool, seed);

  const protein = rot(likedIn('protein', t.protein), seed);
  const carb = t.carb ? (likedIn('carb', t.carb)[0] ? rot(likedIn('carb', t.carb), seed) : (likedIn('carb').length ? rot(likedIn('carb'), seed) : pfBy('carb').find((x) => t.carb!.includes(x.id)))) : undefined;
  const veg = t.vegGrams ? (likedIn('veg', t.vegAllow)[0] ? rot(likedIn('veg', t.vegAllow), seed) : (likedIn('veg').length ? rot(likedIn('veg'), seed) : pfBy('veg')[seed % pfBy('veg').length])) : undefined;
  const fat = t.fat ? (likedIn('fat', t.fatAllow)[0] ? rot(likedIn('fat', t.fatAllow), seed) : (likedIn('fat').length ? rot(likedIn('fat'), seed) : undefined)) : undefined;

  const ing: Ingredient[] = [];
  const cur = { p: 0, c: 0, f: 0 };
  const add = (food: PlanFood | undefined, grams: number) => {
    if (!food) return;
    grams = round5(Math.min(grams, food.max ?? 1e9));
    if (grams < 5) return;
    ing.push({ food, grams });
    const k = grams / 100; cur.p += food.p * k; cur.c += food.c * k; cur.f += food.f * k;
  };
  // pantry extras (fixed), then veg (fixed), protein, fat, carb
  (t.extras ?? []).forEach((e) => add(EXTRAS[e.id], e.grams));
  if (veg && t.vegGrams) add(veg, t.vegGrams);
  if (protein) add(protein, (target.p / protein.p) * 100);
  if (fat) { const need = target.f - cur.f; if (need > 0) add(fat, (need / fat.f) * 100); }
  if (carb) { const need = target.c - cur.c; if (need > 0) add(carb, (need / carb.c) * 100); }

  const macros = ing.reduce((a, it) => { const k = it.grams / 100; a.cal += it.food.cal * k; a.p += it.food.p * k; a.c += it.food.c * k; a.f += it.food.f * k; a.fiber += (it.food.fiber ?? 0) * k; return a; }, { cal: 0, p: 0, c: 0, f: 0, fiber: 0 });
  const names: Names = { protein: protein && clean(protein.name), carb: carb && clean(carb.name), veg: veg && clean(veg.name), fat: fat && clean(fat.name) };
  return { name: t.name, emoji: t.emoji, ingredients: ing, steps: t.steps(names), macros };
}

// Exact amount label: grams, ml for liquids, or count for eggs/slices/tbsp.
export function amount(it: Ingredient): string {
  const f = it.food;
  if (f.liquid) {
    const ml = Math.round(it.grams * (f.mlPerG ?? 1));
    if (f.each) { const nn = Math.max(1, Math.round(it.grams / f.each.g)); return `${nn} ${f.each.label}${nn > 1 ? 's' : ''} · ${ml} ml`; }
    return `${ml} ml`;
  }
  if (f.each) {
    const nn = Math.max(1, Math.round(it.grams / f.each.g));
    const lbl = nn > 1 ? (f.each.label.endsWith('s') ? f.each.label : f.each.label + 's') : f.each.label;
    return `${nn} ${lbl} (${nn * f.each.g} g)`;
  }
  return `${it.grams} g`;
}

// Nicer display name (drops the parenthetical note).
export const niceName = (f: PlanFood) => f.name.replace(/\s*\((cooked|dry|canned|nonfat|lowfat)\)/i, '');

export const catLabel: Record<Cat, string> = { protein: 'Protein', carb: 'Carbs', veg: 'Vegetables', fat: 'Fats & oils' };

/* ---------- curated high-protein recipe library (original recipes) ---------- */

export type LibRecipe = {
  id: string; name: string; emoji: string; minutes: number; tag: string;
  kcal: number; p: number; c: number; f: number; fiber: number;
  ingredients: string[]; steps: string[];
  rating?: string; // plain-words verdict so you know if it's worth making
  tiktok?: string; // search term → opens TikTok to watch it made
};

// Plain-words quality verdicts for the core library (so you know what's worth making).
export const LIB_RATING: Record<string, string> = {
  chx_rice_bowl: 'Reliable staple', salmon_quinoa: 'Restaurant-good', yogurt_bowl: 'Easy 5-min win',
  beef_broccoli: 'Crowd-pleaser', veg_scramble: 'Great breakfast', turkey_chili: 'Meal-prep hero',
  tuna_pasta: 'Quick & filling', shrimp_rice: 'Light but tasty', cottage_berry: 'Solid snack',
  protein_pancakes: 'Weekend treat', tofu_noodles: 'Best veggie pick', steak_sweet_potato: 'Hearty favorite',
  chx_burrito: 'Never disappoints', baked_cod: 'Clean & simple', overnight_oats: 'Set-and-forget',
  teriyaki_chx: 'Takeout at home', lentil_chx_soup: 'Cozy & cheap', turkey_wrap: 'Fast breakfast',
};

// Original recipes written for this app (not copied from any site). Macros are per serving, estimated.
export const RECIPE_LIBRARY: LibRecipe[] = [
  { id: 'chx_rice_bowl', name: 'Grilled chicken & rice bowl', emoji: '🍗', minutes: 25, tag: 'Lean', kcal: 525, p: 50, c: 58, f: 9,
    fiber: 4, ingredients: ['170 g chicken breast', '180 g cooked white rice', '120 g broccoli', '1 tsp olive oil', 'Garlic, salt, pepper'],
    steps: ['Season and grill or pan-sear the chicken, then slice.', 'Steam the broccoli.', 'Serve over rice with the oil and seasonings.'] },
  { id: 'salmon_quinoa', name: 'Salmon & quinoa plate', emoji: '🐟', minutes: 30, tag: 'Omega-3', kcal: 545, p: 42, c: 42, f: 22,
    fiber: 6, ingredients: ['170 g salmon fillet', '150 g cooked quinoa', '120 g asparagus', '1 tsp olive oil', 'Lemon, dill'],
    steps: ['Roast salmon at 400°F / 200°C for ~12 min.', 'Roast asparagus with the oil.', 'Plate over quinoa with lemon and dill.'] },
  { id: 'yogurt_bowl', name: 'Greek yogurt protein bowl', emoji: '🥣', minutes: 5, tag: 'Breakfast', kcal: 360, p: 32, c: 42, f: 7,
    fiber: 6, ingredients: ['250 g nonfat Greek yogurt', '1 scoop (30 g) whey (optional)', '1 banana', '15 g almonds', 'Cinnamon'],
    steps: ['Stir whey into the yogurt.', 'Top with sliced banana, almonds and cinnamon.'] },
  { id: 'beef_broccoli', name: 'Beef & broccoli stir-fry', emoji: '🥦', minutes: 20, tag: 'Asian', kcal: 485, p: 42, c: 38, f: 17,
    fiber: 5, ingredients: ['160 g sirloin, sliced', '160 g broccoli', '150 g cooked rice', '20 ml soy sauce', '1 tsp oil, garlic, ginger'],
    steps: ['Sear the beef hot and fast; set aside.', 'Stir-fry broccoli with garlic and ginger.', 'Return beef, add soy sauce, serve over rice.'] },
  { id: 'veg_scramble', name: 'Veggie egg scramble & toast', emoji: '🍳', minutes: 12, tag: 'Breakfast', kcal: 385, p: 30, c: 32, f: 15,
    fiber: 5, ingredients: ['3 large eggs + 2 egg whites', '2 slices bread', '60 g spinach', '40 g bell pepper', '20 g cheddar'],
    steps: ['Sauté spinach and pepper.', 'Add beaten eggs and scramble; fold in cheese.', 'Serve with toast.'] },
  { id: 'turkey_chili', name: 'Turkey & bean chili', emoji: '🍲', minutes: 35, tag: 'Meal prep', kcal: 455, p: 42, c: 46, f: 10,
    fiber: 13, ingredients: ['170 g ground turkey 93/7', '150 g pinto beans', '150 g tomato sauce', '80 g onion', 'Cumin, chili powder'],
    steps: ['Brown the turkey with onion.', 'Add beans, tomato sauce and spices.', 'Simmer 20 min until thick.'] },
  { id: 'tuna_pasta', name: 'Tuna pasta salad', emoji: '🥗', minutes: 15, tag: 'No-cook-ish', kcal: 470, p: 40, c: 52, f: 9,
    fiber: 5, ingredients: ['1 can (140 g) tuna in water', '180 g cooked pasta', '60 g sweetcorn', '50 g Greek yogurt', 'Lemon, herbs'],
    steps: ['Drain tuna and flake.', 'Toss pasta, tuna, corn and yogurt.', 'Finish with lemon and herbs.'] },
  { id: 'shrimp_rice', name: 'Garlic shrimp & rice', emoji: '🦐', minutes: 18, tag: 'Lean', kcal: 430, p: 40, c: 52, f: 6,
    fiber: 3, ingredients: ['200 g shrimp', '180 g cooked rice', '80 g peas', '1 tsp oil', 'Garlic, paprika, lemon'],
    steps: ['Sauté garlic in the oil.', 'Add shrimp and paprika; cook 3–4 min.', 'Stir through rice and peas, finish with lemon.'] },
  { id: 'cottage_berry', name: 'Cottage cheese & berry bowl', emoji: '🫐', minutes: 5, tag: 'Snack', kcal: 300, p: 30, c: 30, f: 6,
    fiber: 5, ingredients: ['250 g lowfat cottage cheese', '100 g mixed berries', '20 g oats', 'Honey (optional)'],
    steps: ['Spoon cottage cheese into a bowl.', 'Top with berries, oats and a drizzle of honey.'] },
  { id: 'protein_pancakes', name: 'Protein pancakes', emoji: '🥞', minutes: 15, tag: 'Breakfast', kcal: 420, p: 36, c: 46, f: 9,
    fiber: 6, ingredients: ['40 g oats', '1 scoop (30 g) whey', '2 eggs', '1 banana', 'Baking powder'],
    steps: ['Blend everything into a batter.', 'Cook small pancakes on a nonstick pan.', 'Stack and top with fruit.'] },
  { id: 'tofu_noodles', name: 'Tofu stir-fry noodles', emoji: '🍜', minutes: 20, tag: 'Vegetarian', kcal: 460, p: 30, c: 55, f: 14,
    fiber: 6, ingredients: ['200 g firm tofu', '150 g cooked rice noodles', '150 g mixed veg', '20 ml soy sauce', '1 tsp sesame oil'],
    steps: ['Pan-fry cubed tofu until golden.', 'Stir-fry veg; add noodles and soy sauce.', 'Toss with tofu and sesame oil.'] },
  { id: 'steak_sweet_potato', name: 'Steak & sweet potato', emoji: '🥩', minutes: 30, tag: 'Hearty', kcal: 560, p: 46, c: 45, f: 22,
    fiber: 7, ingredients: ['180 g sirloin steak', '250 g sweet potato', '120 g green beans', '1 tsp olive oil'],
    steps: ['Roast sweet potato wedges with the oil.', 'Sear steak to your liking; rest and slice.', 'Steam green beans and plate.'] },
  { id: 'chx_burrito', name: 'Chicken burrito bowl', emoji: '🌯', minutes: 25, tag: 'Tex-Mex', kcal: 550, p: 46, c: 56, f: 15,
    fiber: 11, ingredients: ['170 g chicken breast', '120 g black beans', '120 g cooked rice', '60 g salsa', '40 g avocado'],
    steps: ['Cook chicken with cumin and chili; slice.', 'Warm beans and rice.', 'Build the bowl, top with salsa and avocado.'] },
  { id: 'baked_cod', name: 'Baked cod & veggies', emoji: '🍋', minutes: 25, tag: 'Lean', kcal: 360, p: 40, c: 24, f: 11,
    fiber: 6, ingredients: ['200 g cod fillet', '150 g cauliflower', '120 g cherry tomatoes', '1 tsp olive oil', 'Lemon, garlic'],
    steps: ['Toss veg in the oil and roast at 425°F / 220°C.', 'Add cod for the last 12 min.', 'Finish with lemon and garlic.'] },
  { id: 'overnight_oats', name: 'Overnight oats with whey', emoji: '🌙', minutes: 5, tag: 'Breakfast', kcal: 440, p: 35, c: 55, f: 10,
    fiber: 8, ingredients: ['60 g oats', '1 scoop (30 g) whey', '200 ml milk', '1 tbsp peanut butter', 'Berries'],
    steps: ['Mix oats, whey and milk in a jar.', 'Swirl in peanut butter; chill overnight.', 'Top with berries in the morning.'] },
  { id: 'teriyaki_chx', name: 'Teriyaki chicken & rice', emoji: '🍱', minutes: 25, tag: 'Asian', kcal: 525, p: 46, c: 60, f: 10,
    fiber: 4, ingredients: ['180 g chicken breast', '180 g cooked rice', '140 g broccoli & carrots', '30 g teriyaki sauce'],
    steps: ['Sear chicken; glaze with teriyaki.', 'Steam the veg.', 'Serve over rice with extra sauce.'] },
  { id: 'lentil_chx_soup', name: 'Chicken & lentil soup', emoji: '🥘', minutes: 35, tag: 'Meal prep', kcal: 400, p: 38, c: 42, f: 8,
    fiber: 11, ingredients: ['150 g chicken breast', '150 g lentils', '80 g carrots', '80 g celery', '500 ml broth'],
    steps: ['Simmer lentils in broth with carrots and celery.', 'Add diced chicken; cook until done.', 'Season and serve.'] },
  { id: 'turkey_wrap', name: 'Turkey & egg breakfast wrap', emoji: '🌮', minutes: 12, tag: 'Breakfast', kcal: 430, p: 36, c: 36, f: 16,
    fiber: 5, ingredients: ['100 g ground turkey 93/7', '2 eggs', '1 flour tortilla', '30 g cheddar', '40 g spinach'],
    steps: ['Brown the turkey.', 'Scramble eggs with spinach.', 'Fill the tortilla with turkey, eggs and cheese; roll.'] },

  // ---- viral / TikTok high-protein (original steps; links open TikTok to watch it made) ----
  { id: 'cc_icecream', name: 'Cottage cheese ice cream', emoji: '🍦', minutes: 5, tag: 'Viral', rating: 'Viral for a reason', tiktok: 'cottage cheese ice cream', kcal: 250, p: 28, c: 22, f: 6,
    fiber: 1, ingredients: ['250 g cottage cheese', '1 scoop (30 g) whey or 2 tbsp honey', '1 tbsp peanut butter', 'Pinch of salt'],
    steps: ['Blend everything completely smooth.', 'Fold in any toppings (chocolate chips, fruit).', 'Freeze 3–4 hours, stirring once, until scoopable.'] },
  { id: 'baked_oats', name: 'Protein baked oats', emoji: '🧁', minutes: 30, tag: 'Viral', rating: 'Cake for breakfast', tiktok: 'protein baked oats', kcal: 390, p: 26, c: 50, f: 9,
    fiber: 6, ingredients: ['40 g oats', '1 scoop (30 g) whey', '1 egg', '1 banana', '1 tsp baking powder', '60 ml milk'],
    steps: ['Blend into a batter.', 'Pour into a greased ramekin.', 'Bake at 350°F / 180°C for 20–25 min until set.'] },
  { id: 'cc_flatbread', name: 'Cottage cheese flatbread', emoji: '🫓', minutes: 40, tag: 'Viral', rating: 'Easy, high protein', tiktok: 'cottage cheese flatbread', kcal: 220, p: 24, c: 8, f: 10,
    fiber: 1, ingredients: ['150 g cottage cheese', '1 egg', 'Garlic powder, salt', '15 g parmesan (optional)'],
    steps: ['Blend cottage cheese and egg smooth; season.', 'Spread thin on a lined tray.', 'Bake at 350°F / 180°C ~30 min until golden; use as a wrap or pizza base.'] },
  { id: 'dense_bean', name: 'Dense bean salad', emoji: '🫘', minutes: 15, tag: 'Viral', rating: 'Meal-prep hero', tiktok: 'dense bean salad', kcal: 410, p: 20, c: 46, f: 15,
    fiber: 16, ingredients: ['150 g chickpeas', '120 g black beans', '80 g bell pepper', '60 g cucumber', '40 g feta', '2 tbsp olive oil + lemon'],
    steps: ['Dice all the veg small.', 'Toss beans, veg and feta.', 'Dress with olive oil, lemon, salt; keeps 4 days.'] },
  { id: 'yogurt_bark', name: 'Greek yogurt bark', emoji: '🍫', minutes: 5, tag: 'Viral', rating: 'Great frozen snack', tiktok: 'greek yogurt bark', kcal: 180, p: 16, c: 20, f: 4,
    fiber: 2, ingredients: ['300 g Greek yogurt', '1 tbsp honey', '80 g berries', '15 g dark chocolate'],
    steps: ['Mix yogurt and honey; spread on a lined tray.', 'Scatter berries and chopped chocolate.', 'Freeze 3 hours; break into pieces.'] },
  { id: 'protein_cookiedough', name: 'Protein cookie dough', emoji: '🍪', minutes: 10, tag: 'Viral', rating: 'Dessert that counts', tiktok: 'protein cookie dough', kcal: 300, p: 22, c: 28, f: 12,
    fiber: 6, ingredients: ['120 g chickpeas', '2 tbsp peanut butter', '1 scoop (30 g) whey', '1 tbsp maple syrup', '15 g chocolate chips'],
    steps: ['Blend chickpeas, PB, whey and syrup smooth.', 'Stir in chocolate chips.', 'Chill 20 min and eat by the spoon.'] },
  { id: 'cc_alfredo', name: 'Cottage cheese chicken alfredo', emoji: '🍝', minutes: 25, tag: 'Viral', rating: 'Creamy, huge protein', tiktok: 'cottage cheese alfredo', kcal: 560, p: 55, c: 50, f: 14,
    fiber: 4, ingredients: ['170 g chicken breast', '200 g cottage cheese', '180 g cooked pasta', '20 g parmesan', 'Garlic, salt, pepper'],
    steps: ['Blend cottage cheese with garlic and parmesan into a smooth sauce.', 'Cook and slice the chicken.', 'Warm the sauce, toss with pasta and chicken (don’t boil it).'] },
  { id: 'egg_bites', name: 'Egg white veggie bites', emoji: '🧈', minutes: 25, tag: 'Viral', rating: 'Grab-and-go', tiktok: 'egg white bites', kcal: 160, p: 20, c: 5, f: 7,
    fiber: 1, ingredients: ['6 egg whites (or 180 ml carton)', '40 g spinach', '40 g bell pepper', '30 g cheddar'],
    steps: ['Whisk egg whites; stir in chopped veg and cheese.', 'Pour into a muffin tin.', 'Bake at 350°F / 180°C for 18–20 min.'] },
  { id: 'marry_me_chx', name: '“Marry Me” chicken', emoji: '🍗', minutes: 30, tag: 'Viral', rating: 'Rich, date-night', tiktok: 'marry me chicken', kcal: 520, p: 48, c: 12, f: 30,
    fiber: 2, ingredients: ['200 g chicken breast', '120 ml light cream', '30 g sun-dried tomatoes', '20 g parmesan', 'Garlic, basil, chili flakes'],
    steps: ['Sear seasoned chicken; set aside.', 'Simmer cream, parmesan, garlic and sun-dried tomatoes.', 'Return chicken, spoon over sauce, finish with basil.'] },

  // ---- lower-calorie, high-volume favorites ----
  { id: 'egg_roll_bowl', name: 'Egg roll in a bowl', emoji: '🥬', minutes: 20, tag: 'Low-cal', rating: 'Low-cal viral fav', tiktok: 'egg roll in a bowl', kcal: 330, p: 32, c: 14, f: 16,
    fiber: 4, ingredients: ['170 g ground turkey 93/7', '200 g coleslaw mix', '20 ml soy sauce', 'Garlic, ginger, 1 tsp sesame oil', 'Green onion'],
    steps: ['Brown the turkey with garlic and ginger.', 'Add the slaw and soy sauce; stir-fry until just wilted.', 'Finish with sesame oil and green onion.'] },
  { id: 'buffalo_wrap', name: 'Buffalo chicken wrap', emoji: '🌯', minutes: 15, tag: 'Low-cal', rating: 'Spicy & filling', tiktok: 'buffalo chicken wrap', kcal: 360, p: 38, c: 30, f: 10,
    fiber: 5, ingredients: ['150 g chicken breast', '1 light tortilla', '2 tbsp buffalo sauce', '40 g Greek yogurt (ranch base)', 'Lettuce, tomato'],
    steps: ['Cook and shred the chicken; toss in buffalo sauce.', 'Mix yogurt with a little ranch seasoning.', 'Wrap with lettuce and tomato; roll tight.'] },
  { id: 'bang_bang_shrimp', name: 'Bang bang shrimp bowl', emoji: '🦐', minutes: 20, tag: 'Low-cal', rating: 'Takeout vibes', tiktok: 'bang bang shrimp bowl', kcal: 420, p: 34, c: 50, f: 8,
    fiber: 3, ingredients: ['200 g shrimp', '150 g cooked rice', '100 g slaw', '30 g Greek yogurt + sriracha + honey', 'Lime'],
    steps: ['Pan-sear or air-fry the shrimp.', 'Whisk yogurt, sriracha and honey into bang-bang sauce.', 'Serve shrimp over rice and slaw; drizzle sauce, add lime.'] },
  { id: 'cauli_fried_rice', name: 'Chicken cauliflower fried rice', emoji: '🍚', minutes: 20, tag: 'Low-cal', rating: 'Low-carb volume', tiktok: 'cauliflower fried rice', kcal: 330, p: 35, c: 20, f: 10,
    fiber: 5, ingredients: ['150 g chicken breast', '250 g riced cauliflower', '1 egg', '80 g peas & carrots', '20 ml soy sauce'],
    steps: ['Scramble the egg; set aside.', 'Stir-fry chicken, then cauliflower and veg.', 'Add soy sauce and egg back; toss hot.'] },
  { id: 'greek_chx_bowl', name: 'Greek chicken bowl', emoji: '🥗', minutes: 25, tag: 'Lunch', rating: 'Fresh & light', kcal: 450, p: 45, c: 40, f: 12,
    fiber: 5, ingredients: ['170 g chicken breast', '150 g cooked rice', '80 g cucumber & tomato', '60 g tzatziki (Greek yogurt)', 'Oregano, lemon'],
    steps: ['Season chicken with oregano and lemon; grill and slice.', 'Build over rice with cucumber and tomato.', 'Top with tzatziki.'] },
  { id: 'turkey_lettuce_tacos', name: 'Turkey taco lettuce wraps', emoji: '🌮', minutes: 15, tag: 'Low-cal', rating: 'Low-cal taco night', kcal: 300, p: 30, c: 15, f: 14,
    fiber: 4, ingredients: ['170 g ground turkey 93/7', 'Taco seasoning', 'Butter lettuce leaves', '40 g salsa', '20 g cheddar'],
    steps: ['Brown the turkey with taco seasoning.', 'Spoon into lettuce cups.', 'Top with salsa and a little cheese.'] },
  { id: 'zucchini_lasagna', name: 'Zucchini lasagna', emoji: '🍆', minutes: 45, tag: 'Comfort', rating: 'Comfort, fewer carbs', kcal: 380, p: 38, c: 22, f: 16,
    fiber: 5, ingredients: ['170 g ground turkey or beef 93/7', '200 g zucchini, sliced', '150 g marinara', '150 g lowfat cottage cheese', '30 g mozzarella'],
    steps: ['Brown the meat; stir in marinara.', 'Layer zucchini slices, meat sauce and cottage cheese.', 'Top with mozzarella; bake at 375°F / 190°C ~30 min.'] },
  { id: 'caesar_wrap', name: 'Light chicken Caesar wrap', emoji: '🥬', minutes: 12, tag: 'Lunch', rating: 'Quick lunch', kcal: 390, p: 38, c: 30, f: 12,
    fiber: 4, ingredients: ['150 g chicken breast', '1 light tortilla', '60 g romaine', '30 g Greek-yogurt Caesar dressing', '10 g parmesan'],
    steps: ['Slice cooked chicken.', 'Toss romaine with yogurt Caesar and parmesan.', 'Wrap and roll.'] },
  { id: 'tuna_melt', name: 'Open-face tuna melt', emoji: '🫕', minutes: 12, tag: 'Low-cal', rating: 'Diner classic, lean', kcal: 320, p: 34, c: 24, f: 10,
    fiber: 4, ingredients: ['1 can (140 g) tuna', '40 g Greek yogurt', '2 slices bread', '25 g cheddar', 'Celery, mustard'],
    steps: ['Mix tuna with yogurt, mustard and diced celery.', 'Pile onto toast; top with cheese.', 'Broil 2–3 min until melted.'] },
  { id: 'spaghetti_squash', name: 'Spaghetti squash & meat sauce', emoji: '🎃', minutes: 45, tag: 'Low-cal', rating: 'Low-cal pasta sub', kcal: 350, p: 32, c: 28, f: 12,
    fiber: 6, ingredients: ['250 g spaghetti squash', '150 g ground turkey or beef 93/7', '150 g marinara', 'Garlic, basil'],
    steps: ['Roast squash halves at 400°F / 200°C ~35 min; scrape into strands.', 'Brown the meat with garlic; add marinara.', 'Spoon sauce over the squash strands.'] },
  { id: 'sheet_fajitas', name: 'Sheet-pan chicken fajitas', emoji: '🫑', minutes: 30, tag: 'Meal prep', rating: 'Easy meal prep', kcal: 400, p: 42, c: 30, f: 12,
    fiber: 6, ingredients: ['180 g chicken breast', '150 g peppers & onion', '2 corn tortillas', '1 tsp oil', 'Fajita seasoning, lime'],
    steps: ['Toss chicken strips and veg with oil and seasoning.', 'Roast on a sheet pan at 425°F / 220°C ~20 min.', 'Serve in warm tortillas with lime.'] },
  { id: 'berry_smoothie', name: 'Protein berry smoothie', emoji: '🥤', minutes: 5, tag: 'Breakfast', rating: 'Fast breakfast', kcal: 300, p: 35, c: 35, f: 3,
    fiber: 5, ingredients: ['1 scoop (30 g) whey', '150 g Greek yogurt', '100 g frozen berries', '1/2 banana', '200 ml water or milk'],
    steps: ['Add everything to a blender.', 'Blend until smooth; add ice to thicken.'] },
  { id: 'chickpea_tuna', name: 'Chickpea tuna salad', emoji: '🥗', minutes: 10, tag: 'Low-cal', rating: 'High fiber + protein', kcal: 360, p: 34, c: 34, f: 8,
    fiber: 10, ingredients: ['1 can (140 g) tuna', '120 g chickpeas', '50 g Greek yogurt', '40 g celery & onion', 'Lemon, dill'],
    steps: ['Flake tuna and lightly mash chickpeas.', 'Fold in yogurt, diced celery and onion.', 'Season with lemon and dill.'] },
  { id: 'salmon_rice_bowl', name: 'Air-fryer salmon rice bowl', emoji: '🍣', minutes: 20, tag: 'Viral', rating: 'TikTok classic', tiktok: 'salmon rice bowl', kcal: 470, p: 38, c: 48, f: 14,
    fiber: 3, ingredients: ['170 g salmon', '150 g cooked rice', '60 g cucumber', '30 g Greek yogurt + sriracha', 'Soy sauce, sesame'],
    steps: ['Air-fry salmon cubes 8–10 min; flake.', 'Mix yogurt and sriracha for the drizzle.', 'Top rice with salmon and cucumber; add sauce, soy and sesame.'] },
  { id: 'savory_oats', name: 'Savory protein oats', emoji: '🥣', minutes: 10, tag: 'Breakfast', rating: 'Unexpectedly good', kcal: 330, p: 28, c: 40, f: 6,
    fiber: 6, ingredients: ['40 g oats', '150 ml broth + 50 ml water', '3 egg whites', '20 g cheddar', 'Spinach, pepper'],
    steps: ['Cook oats in the broth.', 'Stir in egg whites until creamy.', 'Fold in spinach and cheese; season.'] },

  // ---- Ninja Creami protein ice creams (freeze 24h first; original steps) ----
  { id: 'creami_oreo', name: 'Oreo McFlurry protein ice cream', emoji: '🍦', minutes: 10, tag: 'Ninja Creami', rating: 'Viral Creami hit', tiktok: 'ninja creami oreo protein ice cream', kcal: 233, p: 23, c: 29, f: 2,
    fiber: 2, ingredients: ['400 g fat-free Fairlife milk', '40–45 g Lakanto (monk fruit) sweetener', '5 g (1 tsp) vanilla bean paste', 'Pinch of salt', '1 g (¼ tsp) xanthan gum', '5 Oreo Thins (filling removed)'],
    steps: ['Whisk the milk, sweetener, vanilla, salt and xanthan gum, then pour into a Creami pint.', 'Freeze flat 24 hours.', 'Spin on Lite Ice Cream; if crumbly, add a splash of milk and re-spin.', 'Make a hole, add crushed Oreo Thins, and run the Mix-In cycle.'] },
  { id: 'creami_vanilla', name: 'Vanilla protein ice cream (Creami)', emoji: '🍨', minutes: 10, tag: 'Ninja Creami', rating: 'Easy high-protein base', tiktok: 'ninja creami protein ice cream', kcal: 250, p: 35, c: 18, f: 3,
    fiber: 1, ingredients: ['400 g fat-free Fairlife milk', '1 scoop (30 g) vanilla whey or casein', '30 g monk-fruit sweetener', 'Pinch of salt', '1 g (¼ tsp) xanthan gum'],
    steps: ['Blend everything smooth and pour into a Creami pint.', 'Freeze flat 24 hours.', 'Spin on Lite Ice Cream; add a splash of milk and re-spin until creamy.'] },
  { id: 'creami_choc_pb', name: 'Chocolate PB protein ice cream (Creami)', emoji: '🍫', minutes: 10, tag: 'Ninja Creami', rating: 'Rich & creamy', tiktok: 'ninja creami chocolate protein', kcal: 300, p: 36, c: 22, f: 7,
    fiber: 3, ingredients: ['400 g fat-free Fairlife milk', '1 scoop (30 g) chocolate whey', '10 g cocoa powder', '30 g sweetener', '12 g PB2 (powdered peanut butter)', '1 g (¼ tsp) xanthan gum'],
    steps: ['Blend all the base ingredients and pour into a Creami pint.', 'Freeze flat 24 hours.', 'Spin on Lite Ice Cream; add a splash of milk and re-spin until smooth.'] },
  { id: 'creami_strawberry', name: 'Strawberry cheesecake ice cream (Creami)', emoji: '🍓', minutes: 10, tag: 'Ninja Creami', rating: 'Tastes indulgent', tiktok: 'ninja creami strawberry cheesecake protein', kcal: 270, p: 30, c: 24, f: 6,
    fiber: 2, ingredients: ['350 g fat-free Fairlife milk', '1 scoop (30 g) vanilla whey', '60 g light cream cheese', '80 g strawberries', '30 g sweetener', '1 g (¼ tsp) xanthan gum'],
    steps: ['Blend the base with the cream cheese until smooth; pour into a Creami pint.', 'Freeze flat 24 hours.', 'Spin on Lite Ice Cream; re-spin with a splash of milk.', 'Add chopped strawberries and run the Mix-In cycle.'] },
];

// Adapt a library recipe to the shared Recipe shape (for add-to-tracker / save).
export function libToRecipe(l: LibRecipe): Recipe {
  return { name: l.name, emoji: l.emoji, ingredients: [], steps: l.steps, macros: { cal: l.kcal, p: l.p, c: l.c, f: l.f, fiber: l.fiber } };
}

export const SWAPS: { from: string; to: string; why: string }[] = [
  { from: 'Sour cream or mayo', to: 'Plain Greek yogurt', why: 'same creamy, way more protein, less fat' },
  { from: 'Regular pasta', to: 'Chickpea or lentil pasta', why: 'about 2× the protein and more fiber' },
  { from: 'Oil for frying', to: 'Oil spray / nonstick pan', why: 'saves 100+ cal per tbsp' },
  { from: 'Ground beef 80/20', to: '90/10, 93/7 beef or ground turkey', why: 'same protein, much less fat' },
  { from: 'Ice cream', to: 'Greek yogurt + berries or protein ice cream', why: 'dessert feel, high protein' },
  { from: 'Mashed potato w/ butter + cream', to: 'Potato mashed with Greek yogurt', why: 'creamy and adds protein' },
  { from: 'Tortilla chips', to: 'Roasted chickpeas or edamame', why: 'crunchy, protein + fiber' },
  { from: 'Sugary cereal', to: 'Oats + whey + banana', why: 'steadier energy, high protein' },
  { from: 'Soda or juice', to: 'Diet soda / sparkling water', why: 'drops liquid sugar calories' },
  { from: 'Breaded fried chicken', to: 'Grilled or air-fried chicken', why: 'same protein, far less oil' },
  { from: 'Full-fat cheese', to: 'Part-skim / light cheese', why: 'keeps protein, trims fat calories' },
  { from: 'Half your rice', to: 'Swap for cauliflower rice', why: 'same volume, fewer carbs & cals' },
];
