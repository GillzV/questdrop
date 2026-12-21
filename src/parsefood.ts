// Parse a freeform spoken/typed food list into separate {query, amount, unit} items.
// e.g. "ground beef 500 grams, pasta 454 g and 3 eggs" → 3 items.

export type ParsedItem = { query: string; amount: number; unit: string; isCount: boolean };

const UNIT_SYNONYMS: Record<string, string> = {
  g: 'g', gram: 'g', grams: 'g', gr: 'g',
  kg: 'kg', kilogram: 'kg', kilograms: 'kg', kilo: 'kg', kilos: 'kg',
  lb: 'lb', lbs: 'lb', pound: 'lb', pounds: 'lb',
  oz: 'oz', ounce: 'oz', ounces: 'oz',
  ml: 'ml', milliliter: 'ml', milliliters: 'ml', millilitre: 'ml', millilitres: 'ml',
  l: 'l', liter: 'l', liters: 'l', litre: 'l', litres: 'l',
  cup: 'cup', cups: 'cup', tbsp: 'tbsp', tablespoon: 'tbsp', tablespoons: 'tbsp',
  tsp: 'tsp', teaspoon: 'tsp', teaspoons: 'tsp',
  serving: 'serving', servings: 'serving', scoop: 'serving', scoops: 'serving',
};
// words that imply a whole-item count rather than a measured unit
const COUNT_WORDS = ['egg', 'eggs', 'piece', 'pieces', 'slice', 'slices', 'banana', 'bananas', 'apple', 'apples', 'whole'];

// turn words like "three" into 3 (small set, enough for speech)
const WORD_NUM: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, half: 0.5 };

export function parseFoodList(input: string): ParsedItem[] {
  // split on newlines, commas, semicolons, and the word "and"
  const chunks = input
    .replace(/\band\b/gi, ',')
    .split(/[\n,;]+/)
    .map((c) => c.trim())
    .filter(Boolean);

  const items: ParsedItem[] = [];
  for (const raw of chunks) {
    let chunk = raw.toLowerCase().replace(/[=:]/g, ' ');
    // find a number: digits (1.5, 1,5) or a number word
    let amount: number | null = null;
    let unit = '';
    // digit + optional unit, anywhere in the chunk
    const m = chunk.match(/(\d+(?:[.,]\d+)?)\s*([a-z]+)?/);
    if (m) {
      amount = parseFloat(m[1].replace(',', '.'));
      const u = m[2] && UNIT_SYNONYMS[m[2]];
      if (u) unit = u;
    } else {
      // leading number word e.g. "three eggs"
      const w = chunk.split(/\s+/).find((t) => WORD_NUM[t] != null);
      if (w) amount = WORD_NUM[w];
    }

    // strip the number + unit + number-word tokens to leave the food name
    let name = chunk
      .replace(/\d+(?:[.,]\d+)?/g, ' ')
      .split(/\s+/)
      .filter((t) => t && !UNIT_SYNONYMS[t] && WORD_NUM[t] == null && t !== 'of')
      .join(' ')
      .trim();
    if (!name) continue;

    const isCount = !unit && COUNT_WORDS.some((w) => name.includes(w));
    // kg / l → base units
    if (unit === 'kg' && amount != null) { amount *= 1000; unit = 'g'; }
    if (unit === 'l' && amount != null) { amount *= 1000; unit = 'ml'; }

    items.push({ query: name, amount: amount ?? (isCount ? 1 : 100), unit, isCount });
  }
  return items;
}
