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

// filler / connective words to drop so "um, add like about 500 grams of ground beef" still works
const FILLER = new Set([
  'um', 'uh', 'er', 'like', 'so', 'okay', 'ok', 'well', 'just', 'please', 'then', 'next', 'also',
  'add', 'log', 'put', 'track', 'ate', 'had', 'eat', 'eating', 'have', 'having', 'got', 'take',
  'i', 'me', 'my', 'some', 'the', 'is', 'was', 'be', 'gonna', 'going', 'to', 'for', 'about',
  'roughly', 'around', 'approximately', 'approx', 'that', 'this', 'with', 'plus', 'another',
]);

export function parseFoodList(input: string): ParsedItem[] {
  // normalize: commas / semicolons / "and" become hard separators; split a number
  // stuck to a unit ("500g") apart; everything lowercased, punctuation stripped.
  const SEP = '\u0001';
  const toks = input
    .toLowerCase()
    .replace(/\band\b/g, SEP)
    .replace(/[,;\n]+/g, SEP)
    .replace(/(\d)([a-z])/g, '$1 $2') // 500g -> 500 g
    .replace(/[^\w.\u0001]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  const items: ParsedItem[] = [];
  let nameWords: string[] = [];
  let amount: number | null = null;
  let unit = '';

  const flush = () => {
    const name = nameWords.filter((t) => !FILLER.has(t) && t !== 'of').join(' ').trim();
    if (name) {
      const isCount = !unit && COUNT_WORDS.some((w) => name.includes(w));
      let a = amount, u = unit;
      if (u === 'kg' && a != null) { a *= 1000; u = 'g'; }
      if (u === 'l' && a != null) { a *= 1000; u = 'ml'; }
      items.push({ query: name, amount: a ?? (isCount ? 1 : 100), unit: u, isCount });
    }
    nameWords = []; amount = null; unit = '';
  };

  for (const tok of toks) {
    if (tok === SEP) { flush(); continue; }
    const num = /^\d+(?:\.\d+)?$/.test(tok) ? parseFloat(tok) : WORD_NUM[tok];
    if (num != null && !(tok === 'a' || tok === 'an')) {
      if (amount != null) flush(); // a second number starts a new item
      amount = num; continue;
    }
    if (UNIT_SYNONYMS[tok]) {
      if (amount != null && !unit) { unit = UNIT_SYNONYMS[tok]; if (nameWords.length) flush(); }
      continue;
    }
    if (FILLER.has(tok)) continue;
    // a name word; if we already have a complete name+amount, this begins the next item
    if (amount != null && nameWords.length) flush();
    nameWords.push(tok);
  }
  flush();
  return items;
}
