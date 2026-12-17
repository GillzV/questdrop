// Food database + unit math for the tracker.
// A "base" holds macros either per 100 g or per serving; the UI scales it by an amount + unit.

export type FoodBase = {
  name: string;
  per: '100g' | 'serving';
  cal: number; p: number; c: number; f: number;
  gramsPerServing?: number | null;
  brand?: string | null;
  barcode?: string | null;
  // Optional extended nutrients, on the same 'per' basis as the macros.
  fiber?: number; sugar?: number; sodium?: number; potassium?: number; calcium?: number; iron?: number; vitC?: number; vitD?: number;
};

export type Nutrients = { calories: number; protein: number; carbs: number; fat: number;
  fiber?: number; sugar?: number; sodium?: number; potassium?: number; calcium?: number; iron?: number; vitC?: number; vitD?: number };

export const UNIT_G: Record<string, number> = { g: 1, oz: 28.3495, lb: 453.592, cup: 240, tbsp: 15, tsp: 5, ml: 1 };
export const unitsFor = (b: FoodBase): string[] =>
  b.per === '100g'
    ? ['oz', 'g', 'ml', 'lb', 'cup', 'tbsp', 'tsp', ...(b.gramsPerServing ? ['serving'] : [])]
    : ['serving', ...(b.gramsPerServing ? ['oz', 'g', 'ml'] : [])];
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
  const out: Nutrients = { calories: r(b.cal), protein: r(b.p), carbs: r(b.c), fat: r(b.f) };
  const m = (k: keyof Nutrients, src: number | undefined, dp = 0) => { if (src != null) out[k] = dp ? Math.round(src * factor * 10) / 10 : Math.round(src * factor); };
  m('fiber', b.fiber); m('sugar', b.sugar); m('sodium', b.sodium); m('potassium', b.potassium);
  m('calcium', b.calcium); m('iron', b.iron, 1); m('vitC', b.vitC); m('vitD', b.vitD, 1);
  return out;
}

export const amountLabel = (amount: number, unit: string) => `${+amount.toFixed(unit === 'g' || unit === 'ml' ? 0 : 2)} ${unit}${amount !== 1 && (unit === 'serving' || unit === 'cup') ? 's' : ''}`;

// Common generic foods (per 100 g unless noted) — the "quick" offline database, like MyFitnessPal generics.
export const GENERIC: FoodBase[] = [
  { name: 'Chicken breast, cooked', per: '100g', cal: 165, p: 31, c: 0, f: 3.6 },
  { name: 'Chicken thigh, cooked', per: '100g', cal: 209, p: 26, c: 0, f: 11 },
  { name: 'Ground beef 93/7 lean, cooked', per: '100g', cal: 172, p: 27, c: 0, f: 10 },
  { name: 'Ground beef 90/10 lean, cooked', per: '100g', cal: 196, p: 26, c: 0, f: 10 },
  { name: 'Ground beef 85/15, cooked', per: '100g', cal: 250, p: 26, c: 0, f: 15 },
  { name: 'Ground beef 80/20, cooked', per: '100g', cal: 272, p: 26, c: 0, f: 18 },
  { name: 'Ground turkey 93/7, cooked', per: '100g', cal: 176, p: 27, c: 0, f: 7 },
  { name: 'Steak, sirloin, cooked', per: '100g', cal: 206, p: 29, c: 0, f: 9 },
  { name: 'Pork chop, cooked', per: '100g', cal: 231, p: 26, c: 0, f: 13 },
  { name: 'Bacon, cooked', per: '100g', cal: 541, p: 37, c: 1.4, f: 42 },
  { name: 'Salmon, cooked', per: '100g', cal: 206, p: 22, c: 0, f: 13 },
  { name: 'Tuna, canned in water', per: '100g', cal: 116, p: 26, c: 0, f: 1 },
  { name: 'Shrimp, cooked', per: '100g', cal: 99, p: 24, c: 0.2, f: 0.3 },
  { name: 'Egg, large', per: 'serving', cal: 72, p: 6.3, c: 0.4, f: 4.8, gramsPerServing: 50 },
  { name: 'Egg white, large', per: 'serving', cal: 17, p: 3.6, c: 0.2, f: 0.1, gramsPerServing: 33 },
  { name: 'White rice, long grain, cooked', per: '100g', cal: 130, p: 2.7, c: 28, f: 0.3 },
  { name: 'White rice, cooked', per: '100g', cal: 130, p: 2.7, c: 28, f: 0.3 },
  { name: 'Jasmine rice, cooked', per: '100g', cal: 129, p: 2.7, c: 28, f: 0.2 },
  { name: 'Basmati rice, cooked', per: '100g', cal: 121, p: 3.5, c: 25, f: 0.4 },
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
  { name: 'Squirt (12 oz can)', per: 'serving', cal: 140, p: 0, c: 39, f: 0, gramsPerServing: 355 },
  { name: 'Squirt Zero Sugar (12 oz can)', per: 'serving', cal: 5, p: 0, c: 0, f: 0, gramsPerServing: 355 },
  { name: 'Coca-Cola (12 oz can)', per: 'serving', cal: 140, p: 0, c: 39, f: 0, gramsPerServing: 355 },
  { name: 'Coca-Cola Zero Sugar (12 oz can)', per: 'serving', cal: 0, p: 0, c: 0, f: 0, gramsPerServing: 355 },
  { name: 'Diet Coke (12 oz can)', per: 'serving', cal: 0, p: 0, c: 0, f: 0, gramsPerServing: 355 },
  { name: 'Sprite (12 oz can)', per: 'serving', cal: 140, p: 0, c: 38, f: 0, gramsPerServing: 355 },
  { name: 'Sprite Zero (12 oz can)', per: 'serving', cal: 5, p: 0, c: 0, f: 0, gramsPerServing: 355 },
  { name: 'Dr Pepper (12 oz can)', per: 'serving', cal: 150, p: 0, c: 40, f: 0, gramsPerServing: 355 },
  { name: 'Diet Dr Pepper (12 oz can)', per: 'serving', cal: 0, p: 0, c: 0, f: 0, gramsPerServing: 355 },
  { name: 'Mountain Dew (12 oz can)', per: 'serving', cal: 170, p: 0, c: 46, f: 0, gramsPerServing: 355 },
  { name: 'Pepsi (12 oz can)', per: 'serving', cal: 150, p: 0, c: 41, f: 0, gramsPerServing: 355 },
  { name: 'Gatorade (20 oz bottle)', per: 'serving', cal: 140, p: 0, c: 36, f: 0, gramsPerServing: 591 },
  { name: 'Powerade (20 oz bottle)', per: 'serving', cal: 130, p: 0, c: 35, f: 0, gramsPerServing: 591 },
  { name: 'Red Bull (8.4 oz can)', per: 'serving', cal: 110, p: 1, c: 28, f: 0, gramsPerServing: 250 },
  { name: 'Red Bull Sugarfree (8.4 oz can)', per: 'serving', cal: 10, p: 0, c: 3, f: 0, gramsPerServing: 250 },
  { name: 'Monster Energy (16 oz can)', per: 'serving', cal: 210, p: 0, c: 54, f: 0, gramsPerServing: 473 },
  { name: 'Arizona Green Tea (16 oz)', per: 'serving', cal: 140, p: 0, c: 35, f: 0, gramsPerServing: 473 },
  { name: 'Water', per: 'serving', cal: 0, p: 0, c: 0, f: 0, gramsPerServing: 355 },

  /* ---- expanded common foods (standard values; exact branded packages: use Scan) ---- */
  // Proteins & seafood
  { name: 'Chicken breast, raw', per: '100g', cal: 120, p: 23, c: 0, f: 2.6 },
  { name: 'Chicken wings, cooked', per: '100g', cal: 290, p: 27, c: 0, f: 19 },
  { name: 'Rotisserie chicken', per: '100g', cal: 190, p: 25, c: 0, f: 10 },
  { name: 'Ground chicken, cooked', per: '100g', cal: 189, p: 24, c: 0, f: 10 },
  { name: 'Ground beef 93/7 lean, raw', per: '100g', cal: 152, p: 21, c: 0, f: 7 },
  { name: 'Ribeye steak, cooked', per: '100g', cal: 291, p: 24, c: 0, f: 21 },
  { name: 'Pork tenderloin, cooked', per: '100g', cal: 143, p: 26, c: 0, f: 3.5 },
  { name: 'Pork sausage, cooked', per: '100g', cal: 325, p: 19, c: 1, f: 27 },
  { name: 'Italian sausage, cooked', per: '100g', cal: 344, p: 19, c: 4, f: 28 },
  { name: 'Hot dog, beef', per: 'serving', cal: 155, p: 5.5, c: 2, f: 14, gramsPerServing: 52 },
  { name: 'Turkey breast, deli sliced', per: '100g', cal: 104, p: 17, c: 4, f: 1.7 },
  { name: 'Ham, deli sliced', per: '100g', cal: 120, p: 18, c: 2, f: 4 },
  { name: 'Tilapia, cooked', per: '100g', cal: 128, p: 26, c: 0, f: 2.7 },
  { name: 'Cod, cooked', per: '100g', cal: 105, p: 23, c: 0, f: 0.9 },
  { name: 'Tuna, canned in oil', per: '100g', cal: 198, p: 29, c: 0, f: 8 },
  { name: 'Eggs, scrambled', per: '100g', cal: 149, p: 10, c: 1.6, f: 11 },
  { name: 'Tofu, firm', per: '100g', cal: 144, p: 15, c: 3.5, f: 8.7 },
  // Dairy
  { name: 'Milk, whole', per: 'serving', cal: 149, p: 7.7, c: 12, f: 8, gramsPerServing: 244 },
  { name: 'Milk, skim', per: 'serving', cal: 83, p: 8, c: 12, f: 0.2, gramsPerServing: 244 },
  { name: 'Almond milk, unsweetened', per: 'serving', cal: 30, p: 1, c: 1, f: 2.5, gramsPerServing: 240 },
  { name: 'Oat milk', per: 'serving', cal: 120, p: 3, c: 16, f: 5, gramsPerServing: 240 },
  { name: 'Greek yogurt, whole plain', per: '100g', cal: 97, p: 9, c: 3.6, f: 5 },
  { name: 'Cottage cheese', per: '100g', cal: 98, p: 11, c: 3.4, f: 4.3 },
  { name: 'Mozzarella cheese', per: '100g', cal: 280, p: 22, c: 2.2, f: 17 },
  { name: 'Parmesan cheese', per: '100g', cal: 431, p: 38, c: 4, f: 29 },
  { name: 'American cheese slice', per: 'serving', cal: 60, p: 3, c: 1, f: 5, gramsPerServing: 19 },
  { name: 'String cheese', per: 'serving', cal: 80, p: 7, c: 1, f: 6, gramsPerServing: 28 },
  { name: 'Cream cheese', per: '100g', cal: 342, p: 6, c: 4, f: 34 },
  { name: 'Sour cream', per: '100g', cal: 198, p: 2.4, c: 4.6, f: 19 },
  { name: 'Heavy cream', per: '100g', cal: 340, p: 2.8, c: 2.8, f: 36, sugar: 2.9 },
  { name: 'Half and half', per: '100g', cal: 131, p: 3.1, c: 4.3, f: 11, sugar: 4.3 },
  { name: 'Light cream', per: '100g', cal: 195, p: 2.7, c: 3.7, f: 19 },
  { name: 'Coffee creamer, liquid', per: '100g', cal: 135, p: 1, c: 14, f: 8 },
  { name: 'Evaporated milk', per: '100g', cal: 135, p: 6.8, c: 10, f: 7.6 },
  { name: 'Coconut milk, canned', per: '100g', cal: 230, p: 2.3, c: 6, f: 24 },
  // Grains & carbs
  { name: 'Quinoa, cooked', per: '100g', cal: 120, p: 4.4, c: 21, f: 1.9 },
  { name: 'Couscous, cooked', per: '100g', cal: 112, p: 3.8, c: 23, f: 0.2 },
  { name: 'Bagel, plain', per: 'serving', cal: 245, p: 10, c: 48, f: 1.5, gramsPerServing: 95 },
  { name: 'English muffin', per: 'serving', cal: 134, p: 4.4, c: 26, f: 1, gramsPerServing: 57 },
  { name: 'Pancake', per: 'serving', cal: 90, p: 2, c: 11, f: 4, gramsPerServing: 38 },
  { name: 'Corn tortilla', per: 'serving', cal: 50, p: 1.4, c: 10.7, f: 0.7, gramsPerServing: 26 },
  { name: 'Cereal, corn flakes', per: '100g', cal: 357, p: 7, c: 84, f: 0.9 },
  { name: 'Granola', per: '100g', cal: 471, p: 10, c: 64, f: 20 },
  { name: 'Ramen noodles, 1 pack', per: 'serving', cal: 380, p: 8, c: 52, f: 14, gramsPerServing: 85 },
  { name: 'Mashed potatoes', per: '100g', cal: 113, p: 1.9, c: 17, f: 4.2 },
  { name: 'Mac and cheese', per: '100g', cal: 164, p: 7, c: 20, f: 6 },
  // Legumes & vegetables
  { name: 'Chickpeas, cooked', per: '100g', cal: 164, p: 8.9, c: 27, f: 2.6 },
  { name: 'Lentils, cooked', per: '100g', cal: 116, p: 9, c: 20, f: 0.4 },
  { name: 'Pinto beans, cooked', per: '100g', cal: 143, p: 9, c: 26, f: 0.7 },
  { name: 'Kidney beans, cooked', per: '100g', cal: 127, p: 8.7, c: 23, f: 0.5 },
  { name: 'Refried beans', per: '100g', cal: 90, p: 5, c: 15, f: 1.5 },
  { name: 'Edamame', per: '100g', cal: 121, p: 12, c: 9, f: 5 },
  { name: 'Green beans, cooked', per: '100g', cal: 35, p: 1.9, c: 7.9, f: 0.2 },
  { name: 'Carrots, raw', per: '100g', cal: 41, p: 0.9, c: 10, f: 0.2 },
  { name: 'Spinach, raw', per: '100g', cal: 23, p: 2.9, c: 3.6, f: 0.4 },
  { name: 'Tomato', per: '100g', cal: 18, p: 0.9, c: 3.9, f: 0.2 },
  { name: 'Cucumber', per: '100g', cal: 15, p: 0.7, c: 3.6, f: 0.1 },
  { name: 'Bell pepper', per: '100g', cal: 31, p: 1, c: 6, f: 0.3 },
  { name: 'Onion', per: '100g', cal: 40, p: 1.1, c: 9, f: 0.1 },
  { name: 'Zucchini, cooked', per: '100g', cal: 17, p: 1.2, c: 3.1, f: 0.3 },
  { name: 'Cauliflower, cooked', per: '100g', cal: 23, p: 1.8, c: 4, f: 0.5 },
  { name: 'Asparagus, cooked', per: '100g', cal: 22, p: 2.4, c: 4.1, f: 0.2 },
  { name: 'Mushrooms', per: '100g', cal: 22, p: 3.1, c: 3.3, f: 0.3 },
  { name: 'Romaine lettuce', per: '100g', cal: 17, p: 1.2, c: 3.3, f: 0.3 },
  { name: 'Cabbage', per: '100g', cal: 25, p: 1.3, c: 6, f: 0.1 },
  { name: 'Peas, cooked', per: '100g', cal: 84, p: 5.4, c: 16, f: 0.2 },
  { name: 'Corn, cooked', per: '100g', cal: 96, p: 3.4, c: 21, f: 1.5, fiber: 2.4 },
  // More vegetables (raw unless noted) — with fiber
  { name: 'Yellow onion', per: '100g', cal: 40, p: 1.1, c: 9.3, f: 0.1, fiber: 1.7, sugar: 4.2 },
  { name: 'Red onion', per: '100g', cal: 40, p: 1.1, c: 9.3, f: 0.1, fiber: 1.7, sugar: 4.2 },
  { name: 'White onion', per: '100g', cal: 40, p: 1.1, c: 9.3, f: 0.1, fiber: 1.7, sugar: 4.2 },
  { name: 'Green onion / scallion', per: '100g', cal: 32, p: 1.8, c: 7.3, f: 0.2, fiber: 2.6 },
  { name: 'Shallot', per: '100g', cal: 72, p: 2.5, c: 17, f: 0.1, fiber: 3.2 },
  { name: 'Garlic', per: '100g', cal: 149, p: 6.4, c: 33, f: 0.5, fiber: 2.1 },
  { name: 'Serrano pepper', per: '100g', cal: 32, p: 1.7, c: 6.7, f: 0.4, fiber: 3.7 },
  { name: 'Jalapeño pepper', per: '100g', cal: 29, p: 0.9, c: 6.5, f: 0.4, fiber: 2.8 },
  { name: 'Poblano pepper', per: '100g', cal: 20, p: 0.9, c: 4.6, f: 0.2, fiber: 1.6 },
  { name: 'Habanero pepper', per: '100g', cal: 40, p: 1.8, c: 8, f: 0.4, fiber: 1.5 },
  { name: 'Banana pepper', per: '100g', cal: 27, p: 1.7, c: 5.4, f: 0.4, fiber: 3.4 },
  { name: 'Green bell pepper', per: '100g', cal: 20, p: 0.9, c: 4.6, f: 0.2, fiber: 1.7 },
  { name: 'Broccoli, cooked', per: '100g', cal: 35, p: 2.4, c: 7.2, f: 0.4, fiber: 3.3 },
  { name: 'Broccoli, raw', per: '100g', cal: 34, p: 2.8, c: 6.6, f: 0.4, fiber: 2.6 },
  { name: 'Kale', per: '100g', cal: 49, p: 4.3, c: 8.8, f: 0.9, fiber: 3.6 },
  { name: 'Arugula', per: '100g', cal: 25, p: 2.6, c: 3.7, f: 0.7, fiber: 1.6 },
  { name: 'Iceberg lettuce', per: '100g', cal: 14, p: 0.9, c: 3, f: 0.1, fiber: 1.2 },
  { name: 'Sweet potato, cooked', per: '100g', cal: 90, p: 2, c: 21, f: 0.1, fiber: 3.3 },
  { name: 'Russet potato, baked', per: '100g', cal: 93, p: 2.5, c: 21, f: 0.1, fiber: 2.2 },
  { name: 'Red potato, cooked', per: '100g', cal: 89, p: 2.3, c: 20, f: 0.2, fiber: 1.8 },
  { name: 'Butternut squash, cooked', per: '100g', cal: 40, p: 0.9, c: 10, f: 0.1, fiber: 2.8 },
  { name: 'Eggplant, cooked', per: '100g', cal: 35, p: 0.8, c: 8.7, f: 0.2, fiber: 2.5 },
  { name: 'Brussels sprouts, cooked', per: '100g', cal: 36, p: 2.6, c: 7.1, f: 0.5, fiber: 2.6 },
  { name: 'Radish', per: '100g', cal: 16, p: 0.7, c: 3.4, f: 0.1, fiber: 1.6 },
  { name: 'Beet, cooked', per: '100g', cal: 44, p: 1.7, c: 10, f: 0.2, fiber: 2 },
  { name: 'Turnip, cooked', per: '100g', cal: 22, p: 0.7, c: 5.1, f: 0.1, fiber: 2 },
  { name: 'Leek', per: '100g', cal: 61, p: 1.5, c: 14, f: 0.3, fiber: 1.8 },
  { name: 'Bok choy, cooked', per: '100g', cal: 12, p: 1.6, c: 1.8, f: 0.2, fiber: 1 },
  { name: 'Cilantro', per: '100g', cal: 23, p: 2.1, c: 3.7, f: 0.5, fiber: 2.8 },
  { name: 'Parsley', per: '100g', cal: 36, p: 3, c: 6.3, f: 0.8, fiber: 3.3 },
  { name: 'Portobello mushroom, cooked', per: '100g', cal: 29, p: 3.3, c: 4.4, f: 0.6, fiber: 2.2 },
  { name: 'Snap peas', per: '100g', cal: 42, p: 2.8, c: 7.5, f: 0.2, fiber: 2.6 },
  { name: 'Snow peas', per: '100g', cal: 42, p: 2.8, c: 7.5, f: 0.2, fiber: 2.6 },
  { name: 'Artichoke, cooked', per: '100g', cal: 53, p: 2.9, c: 12, f: 0.3, fiber: 5.7 },
  { name: 'Okra, cooked', per: '100g', cal: 22, p: 1.9, c: 4.5, f: 0.2, fiber: 3.2 },
  { name: 'Pumpkin, cooked', per: '100g', cal: 20, p: 0.7, c: 4.9, f: 0.1, fiber: 1.1 },
  { name: 'Spaghetti squash, cooked', per: '100g', cal: 27, p: 0.6, c: 6.5, f: 0.3, fiber: 1.4 },
  { name: 'Swiss chard, cooked', per: '100g', cal: 20, p: 1.9, c: 4.1, f: 0.1, fiber: 2.1 },
  { name: 'Collard greens, cooked', per: '100g', cal: 33, p: 2.7, c: 5.7, f: 0.7, fiber: 4 },
  { name: 'Red cabbage', per: '100g', cal: 31, p: 1.4, c: 7.4, f: 0.2, fiber: 2.1 },
  { name: 'Tomatillo', per: '100g', cal: 32, p: 1, c: 5.8, f: 1, fiber: 1.9 },
  { name: 'Avocado', per: '100g', cal: 160, p: 2, c: 8.5, f: 15, fiber: 6.7 },
  { name: 'Sweet corn kernels', per: '100g', cal: 86, p: 3.2, c: 19, f: 1.2, fiber: 2.7 },
  // Fruits
  { name: 'Orange', per: 'serving', cal: 62, p: 1.2, c: 15, f: 0.2, gramsPerServing: 131 },
  { name: 'Grapes', per: '100g', cal: 69, p: 0.7, c: 18, f: 0.2 },
  { name: 'Watermelon', per: '100g', cal: 30, p: 0.6, c: 7.6, f: 0.2 },
  { name: 'Pineapple', per: '100g', cal: 50, p: 0.5, c: 13, f: 0.1 },
  { name: 'Mango', per: '100g', cal: 60, p: 0.8, c: 15, f: 0.4 },
  { name: 'Peach', per: 'serving', cal: 59, p: 1.4, c: 14, f: 0.4, gramsPerServing: 150 },
  { name: 'Pear', per: 'serving', cal: 101, p: 0.6, c: 27, f: 0.2, gramsPerServing: 178 },
  { name: 'Raspberries', per: '100g', cal: 52, p: 1.2, c: 12, f: 0.7 },
  { name: 'Cherries', per: '100g', cal: 63, p: 1.1, c: 16, f: 0.2 },
  { name: 'Kiwi', per: '100g', cal: 61, p: 1.1, c: 15, f: 0.5 },
  { name: 'Cantaloupe', per: '100g', cal: 34, p: 0.8, c: 8, f: 0.2 },
  { name: 'Grapefruit', per: 'serving', cal: 52, p: 0.9, c: 13, f: 0.2, gramsPerServing: 123 },
  { name: 'Raisins', per: '100g', cal: 299, p: 3.1, c: 79, f: 0.5 },
  // Nuts, seeds & fats
  { name: 'Walnuts', per: '100g', cal: 654, p: 15, c: 14, f: 65 },
  { name: 'Cashews', per: '100g', cal: 553, p: 18, c: 30, f: 44 },
  { name: 'Peanuts', per: '100g', cal: 567, p: 26, c: 16, f: 49 },
  { name: 'Pistachios', per: '100g', cal: 560, p: 20, c: 28, f: 45 },
  { name: 'Chia seeds', per: '100g', cal: 486, p: 17, c: 42, f: 31 },
  { name: 'Almond butter', per: 'serving', cal: 98, p: 3.4, c: 3, f: 9, gramsPerServing: 16 },
  { name: 'Mayonnaise', per: 'serving', cal: 94, p: 0, c: 0, f: 10, gramsPerServing: 13 },
  { name: 'Coconut oil', per: 'serving', cal: 121, p: 0, c: 0, f: 14, gramsPerServing: 14 },
  // Cooking oils (per 100g; ~884 cal, all fat). Use tbsp/tsp/ml for normal amounts.
  { name: 'Vegetable oil', per: '100g', cal: 884, p: 0, c: 0, f: 100 },
  { name: 'Canola oil', per: '100g', cal: 884, p: 0, c: 0, f: 100 },
  { name: 'Olive oil, extra virgin', per: '100g', cal: 884, p: 0, c: 0, f: 100 },
  { name: 'Sesame oil', per: '100g', cal: 884, p: 0, c: 0, f: 100 },
  { name: 'Avocado oil', per: '100g', cal: 884, p: 0, c: 0, f: 100 },
  { name: 'Peanut oil', per: '100g', cal: 884, p: 0, c: 0, f: 100 },
  { name: 'Corn oil', per: '100g', cal: 884, p: 0, c: 0, f: 100 },
  { name: 'Sunflower oil', per: '100g', cal: 884, p: 0, c: 0, f: 100 },
  { name: 'Coconut oil (jar)', per: '100g', cal: 862, p: 0, c: 0, f: 100 },
  // Snacks & sweets
  { name: 'Potato chips', per: 'serving', cal: 160, p: 2, c: 15, f: 10, gramsPerServing: 28 },
  { name: 'Tortilla chips', per: 'serving', cal: 140, p: 2, c: 19, f: 7, gramsPerServing: 28 },
  { name: 'Popcorn, air-popped', per: 'serving', cal: 90, p: 3, c: 18, f: 1, gramsPerServing: 24 },
  { name: 'Pretzels', per: 'serving', cal: 110, p: 2.6, c: 23, f: 1, gramsPerServing: 30 },
  { name: 'Oreo cookies (3)', per: 'serving', cal: 160, p: 1, c: 25, f: 7, gramsPerServing: 34 },
  { name: 'Chocolate chip cookie', per: 'serving', cal: 160, p: 1.6, c: 21, f: 8, gramsPerServing: 35 },
  { name: 'Ice cream, vanilla', per: 'serving', cal: 137, p: 2.3, c: 16, f: 7, gramsPerServing: 66 },
  // Cakes & baked desserts (per 100g — use oz/g or set the slice weight)
  { name: 'Carrot cake with frosting', per: '100g', cal: 415, p: 4.1, c: 52, f: 21, sugar: 37, fiber: 1.3 },
  { name: 'Chocolate cake with frosting', per: '100g', cal: 371, p: 4, c: 53, f: 16, sugar: 40, fiber: 1.8 },
  { name: 'Yellow/vanilla cake with frosting', per: '100g', cal: 390, p: 3.5, c: 58, f: 16, sugar: 42, fiber: 0.8 },
  { name: 'Red velvet cake', per: '100g', cal: 400, p: 3.8, c: 54, f: 19, sugar: 40, fiber: 1 },
  { name: 'Cheesecake', per: '100g', cal: 321, p: 5.5, c: 26, f: 22, sugar: 22, fiber: 0.4 },
  { name: 'Pound cake', per: '100g', cal: 389, p: 5.3, c: 53, f: 17, sugar: 30, fiber: 0.7 },
  { name: 'Banana bread', per: '100g', cal: 326, p: 4.3, c: 54, f: 11, sugar: 28, fiber: 1.5 },
  { name: 'Brownie', per: '100g', cal: 466, p: 6, c: 64, f: 22, sugar: 44, fiber: 2.5 },
  { name: 'Blueberry muffin', per: '100g', cal: 377, p: 5, c: 54, f: 15, sugar: 28, fiber: 1.5 },
  { name: 'Cinnamon roll with icing', per: '100g', cal: 340, p: 5, c: 52, f: 13, sugar: 24, fiber: 1.5 },
  { name: 'Glazed donut', per: 'serving', cal: 269, p: 4, c: 31, f: 15, sugar: 12, fiber: 1, gramsPerServing: 60 },
  { name: 'Apple pie', per: '100g', cal: 237, p: 1.9, c: 34, f: 11, sugar: 18, fiber: 1.5 },
  { name: 'Pumpkin pie', per: '100g', cal: 243, p: 4.5, c: 33, f: 11, sugar: 20, fiber: 1.8 },
  { name: 'Dark chocolate', per: '100g', cal: 598, p: 7.8, c: 46, f: 43 },
  { name: 'Beef jerky', per: 'serving', cal: 116, p: 9.4, c: 3, f: 7, gramsPerServing: 28 },
  { name: 'Hummus', per: 'serving', cal: 70, p: 2, c: 4, f: 5, gramsPerServing: 30 },
  { name: 'Rice cake', per: 'serving', cal: 35, p: 0.7, c: 7.3, f: 0.3, gramsPerServing: 9 },
  { name: 'Granola bar', per: 'serving', cal: 120, p: 2, c: 20, f: 4, gramsPerServing: 35 },
  // Condiments
  { name: 'Ketchup', per: 'serving', cal: 17, p: 0.2, c: 4.5, f: 0, gramsPerServing: 17 },
  { name: 'Ranch dressing', per: 'serving', cal: 73, p: 0.4, c: 1, f: 7.6, gramsPerServing: 15 },
  { name: 'BBQ sauce', per: 'serving', cal: 29, p: 0, c: 7, f: 0, gramsPerServing: 17 },
  { name: 'Salsa', per: 'serving', cal: 10, p: 0.5, c: 2, f: 0, gramsPerServing: 30 },
  { name: 'Guacamole', per: 'serving', cal: 45, p: 0.6, c: 3, f: 4, gramsPerServing: 30 },
  { name: 'Honey', per: 'serving', cal: 64, p: 0, c: 17, f: 0, gramsPerServing: 21 },
  { name: 'Marinara sauce', per: '100g', cal: 51, p: 1.6, c: 9, f: 1.2 },
  // Common meals
  { name: 'Bean & cheese burrito', per: 'serving', cal: 380, p: 14, c: 55, f: 11, gramsPerServing: 198 },
  { name: 'Beef taco', per: 'serving', cal: 170, p: 8, c: 13, f: 9, gramsPerServing: 80 },
  { name: 'California sushi roll', per: 'serving', cal: 255, p: 9, c: 38, f: 7, gramsPerServing: 170 },
  { name: 'Fried rice', per: '100g', cal: 163, p: 4, c: 24, f: 5.5 },
  { name: 'Spaghetti with meat sauce', per: '100g', cal: 130, p: 6, c: 17, f: 4 },
  { name: 'Chicken noodle soup', per: '100g', cal: 36, p: 2, c: 4, f: 1 },
  { name: 'PB&J sandwich', per: 'serving', cal: 378, p: 12, c: 48, f: 16, gramsPerServing: 130 },
  { name: 'Grilled cheese sandwich', per: 'serving', cal: 400, p: 13, c: 33, f: 24, gramsPerServing: 120 },
  // Chorizo & Mexican plates
  { name: 'Chorizo, pork, cooked', per: '100g', cal: 455, p: 24, c: 2, f: 38 },
  { name: 'Soy chorizo (soyrizo), cooked', per: '100g', cal: 232, p: 14, c: 11, f: 14 },
  { name: 'Chorizo con huevo', per: '100g', cal: 215, p: 13, c: 2, f: 17 },
  { name: 'Chorizo con papas', per: '100g', cal: 180, p: 7, c: 13, f: 11 },
  { name: 'Chorizo & egg breakfast burrito', per: 'serving', cal: 480, p: 20, c: 40, f: 27, gramsPerServing: 230 },
  { name: 'Chilaquiles with eggs', per: '100g', cal: 175, p: 7, c: 15, f: 10 },
  { name: 'Carne asada, cooked', per: '100g', cal: 220, p: 27, c: 2, f: 11 },
  { name: 'Al pastor, cooked', per: '100g', cal: 230, p: 20, c: 4, f: 15 },
  { name: 'Carnitas, cooked', per: '100g', cal: 230, p: 23, c: 1, f: 15 },
  // More drinks
  { name: 'Lemonade', per: 'serving', cal: 99, p: 0.2, c: 26, f: 0, gramsPerServing: 248 },
  { name: 'Sweet iced tea', per: 'serving', cal: 90, p: 0, c: 23, f: 0, gramsPerServing: 355 },
  { name: 'Latte, whole milk', per: 'serving', cal: 120, p: 6, c: 10, f: 6, gramsPerServing: 240 },
  { name: 'Protein shake, premade', per: 'serving', cal: 160, p: 30, c: 5, f: 3, gramsPerServing: 325 },
  { name: 'Wine, red', per: 'serving', cal: 125, p: 0, c: 4, f: 0, gramsPerServing: 148 },
  { name: 'Wine, white', per: 'serving', cal: 121, p: 0, c: 4, f: 0, gramsPerServing: 148 },
  { name: 'White Claw (12 oz)', per: 'serving', cal: 100, p: 0, c: 2, f: 0, gramsPerServing: 355 },
  { name: 'Whiskey (1.5 oz)', per: 'serving', cal: 97, p: 0, c: 0, f: 0, gramsPerServing: 44 },
  { name: 'Vodka (1.5 oz)', per: 'serving', cal: 97, p: 0, c: 0, f: 0, gramsPerServing: 44 },
  { name: 'Celsius energy drink', per: 'serving', cal: 10, p: 0, c: 2, f: 0, gramsPerServing: 355 },

  /* ---- store-brand staples (generic values; scan the package for exact label) ---- */
  { name: 'Great Value 2% Milk', per: 'serving', cal: 122, p: 8, c: 12, f: 4.8, gramsPerServing: 244 },
  { name: 'Great Value Whole Milk', per: 'serving', cal: 149, p: 7.7, c: 12, f: 8, gramsPerServing: 244 },
  { name: 'Great Value White Bread', per: 'serving', cal: 75, p: 2.6, c: 14, f: 1, gramsPerServing: 28 },
  { name: 'Great Value Large Eggs', per: 'serving', cal: 72, p: 6.3, c: 0.4, f: 4.8, gramsPerServing: 50 },
  { name: 'Great Value Greek Yogurt, plain nonfat', per: '100g', cal: 59, p: 10, c: 3.6, f: 0.4 },
  { name: 'Great Value Shredded Cheddar', per: '100g', cal: 403, p: 25, c: 1.3, f: 33 },
  { name: 'Great Value Creamy Peanut Butter', per: 'serving', cal: 190, p: 7, c: 7, f: 16, gramsPerServing: 32 },
  { name: 'Great Value Orange Juice', per: 'serving', cal: 110, p: 2, c: 26, f: 0, gramsPerServing: 248 },
  { name: 'Great Value Chicken Breast', per: '100g', cal: 120, p: 23, c: 0, f: 2.6 },
  { name: 'Great Value White Rice, cooked', per: '100g', cal: 130, p: 2.7, c: 28, f: 0.3 },
  { name: 'Great Value Black Beans', per: '100g', cal: 90, p: 6, c: 15, f: 0.5 },
  { name: 'Great Value Tortilla Chips', per: 'serving', cal: 140, p: 2, c: 19, f: 7, gramsPerServing: 28 },
  { name: 'Great Value Whole Wheat Bread', per: 'serving', cal: 69, p: 4, c: 12, f: 1, gramsPerServing: 28 },
  { name: 'Great Value Pepperoni Pizza', per: 'serving', cal: 360, p: 14, c: 36, f: 17, gramsPerServing: 123 },
  { name: 'Great Value Spaghetti, dry', per: '100g', cal: 357, p: 12, c: 75, f: 1.5 },
  { name: 'Great Value Marinara Sauce', per: '100g', cal: 51, p: 1.6, c: 9, f: 1.2 },
  { name: 'Great Value Cola (12 oz can)', per: 'serving', cal: 140, p: 0, c: 39, f: 0, gramsPerServing: 355 },
  { name: 'Marketside Rotisserie Chicken', per: '100g', cal: 190, p: 25, c: 0, f: 10 },
  { name: 'Marketside Caesar Salad Kit', per: 'serving', cal: 190, p: 5, c: 11, f: 15, gramsPerServing: 100 },
  { name: 'Marketside Guacamole', per: 'serving', cal: 45, p: 0.6, c: 3, f: 4, gramsPerServing: 30 },
  { name: 'Marketside Cheese Pizza', per: 'serving', cal: 285, p: 12, c: 36, f: 10, gramsPerServing: 107 },
  { name: 'Marketside Garlic Bread', per: 'serving', cal: 170, p: 4, c: 20, f: 8, gramsPerServing: 50 },
  { name: 'Freshness Guaranteed Rotisserie Chicken', per: '100g', cal: 190, p: 25, c: 0, f: 10 },
  { name: 'Freshness Guaranteed Mac & Cheese', per: '100g', cal: 180, p: 7, c: 20, f: 8 },
  { name: 'Freshness Guaranteed Chocolate Chip Cookies', per: 'serving', cal: 160, p: 1.6, c: 21, f: 8, gramsPerServing: 35 },
  { name: "Sam's Choice Thick Cut Bacon, cooked", per: '100g', cal: 541, p: 37, c: 1.4, f: 42 },
  { name: 'Clear American Sparkling Water', per: 'serving', cal: 0, p: 0, c: 0, f: 0, gramsPerServing: 355 },
  { name: 'Bettergoods Protein Bar', per: 'serving', cal: 200, p: 20, c: 22, f: 7, gramsPerServing: 60 },
  { name: 'Signature Select 2% Milk', per: 'serving', cal: 122, p: 8, c: 12, f: 4.8, gramsPerServing: 244 },
  { name: 'Signature Select Large Eggs', per: 'serving', cal: 72, p: 6.3, c: 0.4, f: 4.8, gramsPerServing: 50 },
  { name: 'O Organics Greek Yogurt, plain', per: '100g', cal: 59, p: 10, c: 3.6, f: 0.4 },
  { name: 'Lucerne 2% Milk', per: 'serving', cal: 122, p: 8, c: 12, f: 4.8, gramsPerServing: 244 },
  { name: 'Kroger 2% Milk', per: 'serving', cal: 122, p: 8, c: 12, f: 4.8, gramsPerServing: 244 },
  { name: 'Kroger Large Eggs', per: 'serving', cal: 72, p: 6.3, c: 0.4, f: 4.8, gramsPerServing: 50 },
  { name: 'Simple Truth Chicken Breast', per: '100g', cal: 120, p: 23, c: 0, f: 2.6 },
  { name: 'Friendly Farms 2% Milk (Aldi)', per: 'serving', cal: 122, p: 8, c: 12, f: 4.8, gramsPerServing: 244 },
  { name: 'Friendly Farms Greek Yogurt, plain nonfat (Aldi)', per: '100g', cal: 59, p: 10, c: 3.6, f: 0.4 },
  { name: 'Goldhen Large Eggs (Aldi)', per: 'serving', cal: 72, p: 6.3, c: 0.4, f: 4.8, gramsPerServing: 50 },
  { name: 'Never Any! Chicken Breast (Aldi)', per: '100g', cal: 120, p: 23, c: 0, f: 2.6 },
  { name: 'Simply Nature Ground Beef 93/7 (Aldi)', per: '100g', cal: 152, p: 21, c: 0, f: 7 },
  { name: "L'oven Fresh White Bread (Aldi)", per: 'serving', cal: 75, p: 2.6, c: 14, f: 1, gramsPerServing: 28 },
];

export const searchGeneric = (q: string) => {
  const f = q.trim().toLowerCase();
  if (!f) return [];
  // Split into words; drop pure punctuation. "Core" words are the letter-words
  // that carry meaning ("ground", "beef", "cooked"); numbers/slashes ("93", "/",
  // "7") only boost ranking so typing extra detail never hides a good match.
  const words = f.split(/[\s,/]+/).filter(Boolean);
  const core = words.filter((w) => /[a-z]{3,}/.test(w));
  const need = Math.max(1, Math.ceil(core.length / 2)); // match at least half the real words
  const score = (x: FoodBase) => {
    const n = x.name.toLowerCase();
    const coreHits = core.filter((w) => n.includes(w)).length;
    if (core.length && coreHits < need) return 0;
    return words.filter((w) => n.includes(w)).length; // full score includes numbers like 93/7
  };
  const rank = (list: FoodBase[]) => list.map((x) => ({ x, s: score(x) })).filter((o) => o.s > 0);
  // Fast-food matches first when the query names a chain, then common foods.
  const all = [...rank(FASTFOOD), ...rank(GENERIC)].sort((a, b) => b.s - a.s);
  return all.map((o) => o.x).slice(0, 12);
};

// California / SoCal fast-food menu items (per item). Published nutrition, approximate — chains tweak recipes.
export const FASTFOOD: FoodBase[] = [
  // In-N-Out
  { name: 'In-N-Out Double-Double', per: 'serving', cal: 670, p: 37, c: 39, f: 41 },
  { name: 'In-N-Out Cheeseburger', per: 'serving', cal: 480, p: 22, c: 39, f: 27 },
  { name: 'In-N-Out Hamburger', per: 'serving', cal: 390, p: 16, c: 39, f: 19 },
  { name: 'In-N-Out Double-Double Protein Style', per: 'serving', cal: 520, p: 33, c: 11, f: 39 },
  { name: 'In-N-Out French Fries', per: 'serving', cal: 395, p: 7, c: 54, f: 18 },
  { name: 'In-N-Out Animal Style Fries', per: 'serving', cal: 750, p: 20, c: 54, f: 54 },
  { name: 'In-N-Out Chocolate Shake', per: 'serving', cal: 590, p: 9, c: 83, f: 25 },
  // McDonald's
  { name: "McDonald's Big Mac", per: 'serving', cal: 563, p: 26, c: 46, f: 33 },
  { name: "McDonald's Quarter Pounder w/ Cheese", per: 'serving', cal: 520, p: 30, c: 42, f: 26 },
  { name: "McDonald's Double Quarter Pounder", per: 'serving', cal: 740, p: 48, c: 43, f: 42 },
  { name: "McDonald's Cheeseburger", per: 'serving', cal: 300, p: 15, c: 32, f: 13 },
  { name: "McDonald's McChicken", per: 'serving', cal: 400, p: 14, c: 39, f: 21 },
  { name: "McDonald's McNuggets (10 pc)", per: 'serving', cal: 410, p: 23, c: 24, f: 24 },
  { name: "McDonald's McNuggets (6 pc)", per: 'serving', cal: 250, p: 14, c: 15, f: 15 },
  { name: "McDonald's Filet-O-Fish", per: 'serving', cal: 390, p: 16, c: 39, f: 19 },
  { name: "McDonald's Medium Fries", per: 'serving', cal: 320, p: 5, c: 43, f: 15 },
  { name: "McDonald's Large Fries", per: 'serving', cal: 480, p: 7, c: 66, f: 23 },
  { name: "McDonald's Egg McMuffin", per: 'serving', cal: 310, p: 17, c: 30, f: 13 },
  { name: "McDonald's Sausage McMuffin w/ Egg", per: 'serving', cal: 480, p: 20, c: 30, f: 31 },
  { name: "McDonald's Hash Brown", per: 'serving', cal: 140, p: 2, c: 15, f: 8 },
  { name: "McDonald's Vanilla Cone", per: 'serving', cal: 200, p: 5, c: 32, f: 5 },
  { name: "McDonald's McFlurry Oreo", per: 'serving', cal: 480, p: 11, c: 74, f: 16 },
  // Jack in the Box
  { name: 'Jack in the Box Jumbo Jack', per: 'serving', cal: 530, p: 24, c: 41, f: 30 },
  { name: 'Jack in the Box Jumbo Jack w/ Cheese', per: 'serving', cal: 600, p: 28, c: 42, f: 36 },
  { name: 'Jack in the Box Sourdough Jack', per: 'serving', cal: 710, p: 27, c: 36, f: 51 },
  { name: 'Jack in the Box Ultimate Cheeseburger', per: 'serving', cal: 930, p: 47, c: 53, f: 60 },
  { name: 'Jack in the Box Curly Fries (medium)', per: 'serving', cal: 400, p: 6, c: 45, f: 23 },
  { name: 'Jack in the Box Tacos (2)', per: 'serving', cal: 340, p: 10, c: 30, f: 20 },
  { name: 'Jack in the Box Chicken Sandwich', per: 'serving', cal: 400, p: 14, c: 38, f: 21 },
  // Taco Bell
  { name: 'Taco Bell Crunchy Taco', per: 'serving', cal: 170, p: 8, c: 13, f: 10 },
  { name: 'Taco Bell Crunchy Taco Supreme', per: 'serving', cal: 190, p: 8, c: 15, f: 11 },
  { name: 'Taco Bell Crunchwrap Supreme', per: 'serving', cal: 530, p: 16, c: 71, f: 21 },
  { name: 'Taco Bell Bean Burrito', per: 'serving', cal: 350, p: 13, c: 54, f: 9 },
  { name: 'Taco Bell Cheesy Gordita Crunch', per: 'serving', cal: 500, p: 20, c: 41, f: 28 },
  { name: 'Taco Bell Chalupa Supreme (Chicken)', per: 'serving', cal: 350, p: 13, c: 29, f: 19 },
  { name: 'Taco Bell Quesadilla (Chicken)', per: 'serving', cal: 510, p: 26, c: 38, f: 28 },
  { name: 'Taco Bell Nachos BellGrande', per: 'serving', cal: 740, p: 16, c: 82, f: 38 },
  { name: 'Taco Bell Soft Taco', per: 'serving', cal: 180, p: 9, c: 18, f: 8 },
  // Del Taco
  { name: 'Del Taco Del Taco', per: 'serving', cal: 160, p: 7, c: 11, f: 9 },
  { name: 'Del Taco Double Del Cheeseburger', per: 'serving', cal: 560, p: 27, c: 35, f: 35 },
  { name: 'Del Taco Epic Cali Bacon Burrito', per: 'serving', cal: 780, p: 33, c: 62, f: 44 },
  { name: 'Del Taco Crispy Chicken Taco', per: 'serving', cal: 270, p: 10, c: 22, f: 15 },
  { name: 'Del Taco Carne Asada Fries', per: 'serving', cal: 760, p: 28, c: 56, f: 46 },
  // Carl's Jr
  { name: "Carl's Jr Famous Star w/ Cheese", per: 'serving', cal: 670, p: 25, c: 50, f: 39 },
  { name: "Carl's Jr Western Bacon Cheeseburger", per: 'serving', cal: 720, p: 31, c: 69, f: 34 },
  { name: "Carl's Jr Charbroiled Chicken Club", per: 'serving', cal: 550, p: 36, c: 42, f: 26 },
  { name: "Carl's Jr Double Western Bacon Cheeseburger", per: 'serving', cal: 980, p: 50, c: 70, f: 53 },
  // Chipotle (typical builds)
  { name: 'Chipotle Chicken Burrito Bowl (rice, beans, cheese, salsa)', per: 'serving', cal: 700, p: 45, c: 66, f: 24 },
  { name: 'Chipotle Chicken (4 oz)', per: 'serving', cal: 180, p: 32, c: 0, f: 7 },
  { name: 'Chipotle Steak (4 oz)', per: 'serving', cal: 150, p: 21, c: 1, f: 6 },
  { name: 'Chipotle Carnitas (4 oz)', per: 'serving', cal: 210, p: 23, c: 0, f: 12 },
  { name: 'Chipotle White Rice (4 oz)', per: 'serving', cal: 210, p: 4, c: 40, f: 4 },
  { name: 'Chipotle Black Beans (4 oz)', per: 'serving', cal: 130, p: 8, c: 22, f: 2 },
  { name: 'Chipotle Guacamole (4 oz)', per: 'serving', cal: 230, p: 2, c: 8, f: 22 },
  { name: 'Chipotle Chips', per: 'serving', cal: 540, p: 7, c: 73, f: 25 },
  // Panda Express
  { name: 'Panda Express Orange Chicken', per: 'serving', cal: 490, p: 25, c: 51, f: 23 },
  { name: 'Panda Express Beijing Beef', per: 'serving', cal: 480, p: 14, c: 46, f: 27 },
  { name: 'Panda Express Broccoli Beef', per: 'serving', cal: 150, p: 9, c: 13, f: 7 },
  { name: 'Panda Express Kung Pao Chicken', per: 'serving', cal: 290, p: 16, c: 14, f: 19 },
  { name: 'Panda Express Chow Mein', per: 'serving', cal: 510, p: 13, c: 80, f: 20 },
  { name: 'Panda Express Fried Rice', per: 'serving', cal: 520, p: 11, c: 85, f: 16 },
  { name: 'Panda Express White Steamed Rice', per: 'serving', cal: 380, p: 7, c: 87, f: 0 },
  { name: 'Panda Express Honey Walnut Shrimp', per: 'serving', cal: 360, p: 13, c: 35, f: 19 },
  // El Pollo Loco
  { name: 'El Pollo Loco Chicken Breast', per: 'serving', cal: 220, p: 36, c: 0, f: 8 },
  { name: 'El Pollo Loco Leg & Thigh (2 pc)', per: 'serving', cal: 360, p: 34, c: 0, f: 24 },
  { name: 'El Pollo Loco Chicken Avocado Burrito', per: 'serving', cal: 710, p: 40, c: 60, f: 33 },
  { name: 'El Pollo Loco Double Chicken Bowl', per: 'serving', cal: 480, p: 60, c: 40, f: 9 },
  // Chick-fil-A
  { name: 'Chick-fil-A Chicken Sandwich', per: 'serving', cal: 440, p: 29, c: 40, f: 19 },
  { name: 'Chick-fil-A Spicy Deluxe Sandwich', per: 'serving', cal: 550, p: 34, c: 44, f: 26 },
  { name: 'Chick-fil-A Nuggets (8 pc)', per: 'serving', cal: 250, p: 27, c: 11, f: 11 },
  { name: 'Chick-fil-A Waffle Fries (medium)', per: 'serving', cal: 420, p: 5, c: 45, f: 24 },
  { name: 'Chick-fil-A Grilled Chicken Sandwich', per: 'serving', cal: 390, p: 28, c: 44, f: 12 },
  // Wendy's
  { name: "Wendy's Dave's Single", per: 'serving', cal: 570, p: 30, c: 39, f: 34 },
  { name: "Wendy's Baconator", per: 'serving', cal: 950, p: 56, c: 40, f: 62 },
  { name: "Wendy's Jr Bacon Cheeseburger", per: 'serving', cal: 380, p: 20, c: 26, f: 22 },
  { name: "Wendy's Spicy Chicken Sandwich", per: 'serving', cal: 500, p: 29, c: 49, f: 21 },
  { name: "Wendy's Nuggets (10 pc)", per: 'serving', cal: 420, p: 22, c: 24, f: 27 },
  { name: "Wendy's Fries (medium)", per: 'serving', cal: 420, p: 5, c: 56, f: 20 },
  // Burger King
  { name: 'Burger King Whopper', per: 'serving', cal: 657, p: 28, c: 49, f: 40 },
  { name: 'Burger King Bacon King', per: 'serving', cal: 1150, p: 61, c: 49, f: 79 },
  { name: 'Burger King Chicken Fries (9 pc)', per: 'serving', cal: 280, p: 14, c: 19, f: 17 },
  { name: 'Burger King Original Chicken Sandwich', per: 'serving', cal: 660, p: 28, c: 48, f: 40 },
  // Raising Cane's
  { name: "Raising Cane's Chicken Fingers (3)", per: 'serving', cal: 450, p: 33, c: 24, f: 24 },
  { name: "Raising Cane's Box Combo", per: 'serving', cal: 1190, p: 48, c: 98, f: 65 },
  { name: "Raising Cane's Cane's Sauce", per: 'serving', cal: 190, p: 1, c: 4, f: 19 },
  // Five Guys
  { name: 'Five Guys Hamburger', per: 'serving', cal: 700, p: 39, c: 39, f: 43 },
  { name: 'Five Guys Little Hamburger', per: 'serving', cal: 480, p: 23, c: 39, f: 26 },
  { name: 'Five Guys Fries (regular)', per: 'serving', cal: 953, p: 15, c: 131, f: 41 },
  // Popeyes / KFC
  { name: 'Popeyes Chicken Sandwich', per: 'serving', cal: 700, p: 28, c: 50, f: 42 },
  { name: 'KFC Original Recipe Breast', per: 'serving', cal: 390, p: 39, c: 11, f: 21 },
  { name: 'KFC Famous Bowl', per: 'serving', cal: 710, p: 26, c: 80, f: 32 },
  // Starbucks (grande)
  { name: 'Starbucks Caffè Latte (grande, 2%)', per: 'serving', cal: 190, p: 13, c: 19, f: 7 },
  { name: 'Starbucks Caramel Macchiato (grande)', per: 'serving', cal: 250, p: 10, c: 35, f: 7 },
  { name: 'Starbucks Vanilla Latte (grande)', per: 'serving', cal: 250, p: 12, c: 35, f: 6 },
  { name: 'Starbucks Caffè Mocha (grande)', per: 'serving', cal: 370, p: 14, c: 44, f: 16 },
  { name: 'Starbucks Caramel Frappuccino (grande)', per: 'serving', cal: 380, p: 5, c: 61, f: 15 },
  { name: 'Starbucks Pink Drink (grande)', per: 'serving', cal: 140, p: 1, c: 27, f: 3 },
  { name: 'Starbucks Pike Place Brewed Coffee (grande)', per: 'serving', cal: 5, p: 1, c: 0, f: 0 },
  { name: 'Starbucks Cold Brew (grande, black)', per: 'serving', cal: 5, p: 0, c: 0, f: 0 },
  // Subway (6 inch)
  { name: 'Subway 6" Turkey Breast', per: 'serving', cal: 280, p: 18, c: 40, f: 4 },
  { name: 'Subway 6" Italian B.M.T.', per: 'serving', cal: 390, p: 19, c: 41, f: 17 },
  { name: 'Subway 6" Meatball Marinara', per: 'serving', cal: 480, p: 21, c: 58, f: 18 },
  { name: 'Subway 6" Oven Roasted Chicken', per: 'serving', cal: 320, p: 24, c: 41, f: 6 },
];
