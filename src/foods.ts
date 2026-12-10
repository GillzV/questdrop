// Food database + unit math for the tracker.
// A "base" holds macros either per 100 g or per serving; the UI scales it by an amount + unit.

export type FoodBase = {
  name: string;
  per: '100g' | 'serving';
  cal: number; p: number; c: number; f: number;
  gramsPerServing?: number | null;
  brand?: string | null;
  barcode?: string | null;
};

export const UNIT_G: Record<string, number> = { g: 1, oz: 28.3495, lb: 453.592, cup: 240, tbsp: 15, tsp: 5, ml: 1 };
export const unitsFor = (b: FoodBase): string[] =>
  b.per === '100g'
    ? ['oz', 'g', 'lb', 'cup', 'tbsp', ...(b.gramsPerServing ? ['serving'] : [])]
    : ['serving', ...(b.gramsPerServing ? ['oz', 'g'] : [])];
export const defaultUnit = (b: FoodBase) => (b.per === '100g' ? 'oz' : 'serving');

/** Scales a base food to an amount + unit → final totals. */
export function scale(b: FoodBase, amount: number, unit: string) {
  let factor: number;
  if (unit === 'serving') {
    factor = b.per === 'serving' ? amount : (amount * (b.gramsPerServing || 100)) / 100;
  } else {
    const grams = amount * (UNIT_G[unit] || 1);
    factor = b.per === '100g' ? grams / 100 : grams / (b.gramsPerServing || 100);
  }
  const r = (n: number) => Math.round(n * factor);
  return { calories: r(b.cal), protein: r(b.p), carbs: r(b.c), fat: r(b.f) };
}

export const amountLabel = (amount: number, unit: string) => `${+amount.toFixed(unit === 'g' || unit === 'ml' ? 0 : 2)} ${unit}${amount !== 1 && (unit === 'serving' || unit === 'cup') ? 's' : ''}`;

// Common generic foods (per 100 g unless noted) — the "quick" offline database, like MyFitnessPal generics.
export const GENERIC: FoodBase[] = [
  { name: 'Chicken breast, cooked', per: '100g', cal: 165, p: 31, c: 0, f: 3.6 },
  { name: 'Chicken thigh, cooked', per: '100g', cal: 209, p: 26, c: 0, f: 11 },
  { name: 'Ground beef 85/15, cooked', per: '100g', cal: 250, p: 26, c: 0, f: 15 },
  { name: 'Steak, sirloin, cooked', per: '100g', cal: 206, p: 29, c: 0, f: 9 },
  { name: 'Pork chop, cooked', per: '100g', cal: 231, p: 26, c: 0, f: 13 },
  { name: 'Bacon, cooked', per: '100g', cal: 541, p: 37, c: 1.4, f: 42 },
  { name: 'Salmon, cooked', per: '100g', cal: 206, p: 22, c: 0, f: 13 },
  { name: 'Tuna, canned in water', per: '100g', cal: 116, p: 26, c: 0, f: 1 },
  { name: 'Shrimp, cooked', per: '100g', cal: 99, p: 24, c: 0.2, f: 0.3 },
  { name: 'Egg, large', per: 'serving', cal: 72, p: 6.3, c: 0.4, f: 4.8, gramsPerServing: 50 },
  { name: 'Egg white, large', per: 'serving', cal: 17, p: 3.6, c: 0.2, f: 0.1, gramsPerServing: 33 },
  { name: 'White rice, cooked', per: '100g', cal: 130, p: 2.7, c: 28, f: 0.3 },
  { name: 'Brown rice, cooked', per: '100g', cal: 112, p: 2.6, c: 24, f: 0.9 },
  { name: 'Pasta, cooked', per: '100g', cal: 157, p: 5.8, c: 31, f: 0.9 },
  { name: 'Bread, white', per: 'serving', cal: 75, p: 2.6, c: 14, f: 1, gramsPerServing: 28 },
  { name: 'Bread, whole wheat', per: 'serving', cal: 81, p: 4, c: 14, f: 1.1, gramsPerServing: 32 },
  { name: 'Oatmeal, cooked', per: '100g', cal: 71, p: 2.5, c: 12, f: 1.5 },
  { name: 'Potato, baked', per: '100g', cal: 93, p: 2.5, c: 21, f: 0.1 },
  { name: 'Sweet potato, cooked', per: '100g', cal: 90, p: 2, c: 21, f: 0.1 },
  { name: 'Tortilla, flour', per: 'serving', cal: 140, p: 4, c: 24, f: 3.5, gramsPerServing: 45 },
  { name: 'Black beans, cooked', per: '100g', cal: 132, p: 8.9, c: 24, f: 0.5 },
  { name: 'Avocado', per: '100g', cal: 160, p: 2, c: 9, f: 15 },
  { name: 'Banana', per: 'serving', cal: 105, p: 1.3, c: 27, f: 0.4, gramsPerServing: 118 },
  { name: 'Apple', per: 'serving', cal: 95, p: 0.5, c: 25, f: 0.3, gramsPerServing: 182 },
  { name: 'Blueberries', per: '100g', cal: 57, p: 0.7, c: 14, f: 0.3 },
  { name: 'Strawberries', per: '100g', cal: 32, p: 0.7, c: 7.7, f: 0.3 },
  { name: 'Broccoli, cooked', per: '100g', cal: 35, p: 2.4, c: 7, f: 0.4 },
  { name: 'Mixed greens / salad', per: '100g', cal: 20, p: 1.8, c: 3.3, f: 0.3 },
  { name: 'Milk, 2%', per: 'serving', cal: 122, p: 8, c: 12, f: 4.8, gramsPerServing: 244 },
  { name: 'Greek yogurt, plain nonfat', per: '100g', cal: 59, p: 10, c: 3.6, f: 0.4 },
  { name: 'Cheddar cheese', per: '100g', cal: 403, p: 25, c: 1.3, f: 33 },
  { name: 'Butter', per: '100g', cal: 717, p: 0.9, c: 0.1, f: 81 },
  { name: 'Olive oil', per: 'serving', cal: 119, p: 0, c: 0, f: 14, gramsPerServing: 14 },
  { name: 'Peanut butter', per: 'serving', cal: 188, p: 8, c: 6, f: 16, gramsPerServing: 32 },
  { name: 'Almonds', per: '100g', cal: 579, p: 21, c: 22, f: 50 },
  { name: 'Protein powder (whey)', per: 'serving', cal: 120, p: 24, c: 3, f: 1.5, gramsPerServing: 31 },
  { name: 'Protein bar', per: 'serving', cal: 200, p: 20, c: 22, f: 7, gramsPerServing: 60 },
  { name: 'Cheese pizza, slice', per: 'serving', cal: 285, p: 12, c: 36, f: 10, gramsPerServing: 107 },
  { name: 'Hamburger', per: 'serving', cal: 354, p: 20, c: 29, f: 17, gramsPerServing: 150 },
  { name: 'French fries', per: '100g', cal: 312, p: 3.4, c: 41, f: 15 },
  { name: 'Coffee, black', per: 'serving', cal: 2, p: 0.3, c: 0, f: 0, gramsPerServing: 240 },
  { name: 'Orange juice', per: 'serving', cal: 112, p: 1.7, c: 26, f: 0.5, gramsPerServing: 248 },
  { name: 'Soda, cola', per: 'serving', cal: 140, p: 0, c: 39, f: 0, gramsPerServing: 355 },
  { name: 'Beer', per: 'serving', cal: 153, p: 1.6, c: 13, f: 0, gramsPerServing: 355 },
];

export const searchGeneric = (q: string) => {
  const f = q.trim().toLowerCase();
  if (!f) return [];
  return GENERIC.filter((x) => x.name.toLowerCase().includes(f)).slice(0, 8);
};
