// Scale recipe ingredient lines by a servings factor and optionally convert the units
// between US and metric. Lines without a leading quantity (e.g. "Salt to taste") pass through.

export type UnitSystem = 'original' | 'metric' | 'us';

const UNIT: Record<string, string> = {
  cup: 'cup', cups: 'cup', tbsp: 'tbsp', tablespoon: 'tbsp', tablespoons: 'tbsp',
  tsp: 'tsp', teaspoon: 'tsp', teaspoons: 'tsp', oz: 'oz', ounce: 'oz', ounces: 'oz',
  lb: 'lb', lbs: 'lb', pound: 'lb', pounds: 'lb', g: 'g', gram: 'g', grams: 'g',
  kg: 'kg', kilogram: 'kg', kilograms: 'kg', ml: 'ml', l: 'l', liter: 'l', liters: 'l', litre: 'l', litres: 'l',
};

const FRACTIONS: [number, string][] = [[0.125, '⅛'], [0.25, '¼'], [0.333, '⅓'], [0.375, '⅜'], [0.5, '½'], [0.625, '⅝'], [0.667, '⅔'], [0.75, '¾'], [0.875, '⅞']];

function fmtQty(n: number): string {
  if (n <= 0) return '0';
  if (n >= 10) return String(Math.round(n)); // big numbers: whole
  const whole = Math.floor(n);
  const frac = n - whole;
  for (const [v, g] of FRACTIONS) if (Math.abs(frac - v) < 0.04) return (whole ? whole + ' ' : '') + g;
  const r = Math.round(n * 100) / 100;
  return String(r);
}

// parse a leading quantity: "1 1/2", "3/4", "1.5", "2"
function parseQty(s: string): { qty: number; rest: string } | null {
  const mixed = s.match(/^\s*(\d+)\s+(\d+)\/(\d+)\s+(.*)$/);
  if (mixed) return { qty: +mixed[1] + +mixed[2] / +mixed[3], rest: mixed[4] };
  const frac = s.match(/^\s*(\d+)\/(\d+)\s+(.*)$/);
  if (frac) return { qty: +frac[1] / +frac[2], rest: frac[3] };
  const dec = s.match(/^\s*(\d*\.?\d+)\s+(.*)$/);
  if (dec) return { qty: parseFloat(dec[1]), rest: dec[2] };
  return null;
}

export function transformIngredient(line: string, factor: number, system: UnitSystem): string {
  const p = parseQty(line);
  if (!p) return line; // no quantity to scale/convert
  let qty = p.qty * factor;
  // split optional unit off the rest
  const um = p.rest.match(/^([a-zA-Z.]+)\s+(.*)$/);
  let unit = ''; let item = p.rest;
  if (um) { const u = UNIT[um[1].toLowerCase().replace(/\.$/, '')]; if (u) { unit = u; item = um[2]; } }

  if (system === 'metric' && unit) {
    if (unit === 'cup') { qty *= 236.6; unit = 'ml'; }
    else if (unit === 'tbsp') { qty *= 14.8; unit = 'ml'; }
    else if (unit === 'tsp') { qty *= 4.9; unit = 'ml'; }
    else if (unit === 'oz') { qty *= 28.35; unit = 'g'; }
    else if (unit === 'lb') { qty *= 453.6; unit = 'g'; }
    if (unit === 'ml' || unit === 'g') qty = Math.round(qty); // whole metric units
  } else if (system === 'us' && unit) {
    if (unit === 'g') { if (qty >= 28) { qty /= 28.35; unit = 'oz'; } }
    else if (unit === 'kg') { qty *= 2.205; unit = 'lb'; }
    else if (unit === 'ml') { if (qty >= 236) { qty /= 236.6; unit = 'cup'; } else if (qty >= 15) { qty /= 14.8; unit = 'tbsp'; } else { qty /= 4.9; unit = 'tsp'; } }
    else if (unit === 'l') { qty *= 4.227; unit = 'cup'; }
  }
  return `${fmtQty(qty)}${unit ? ' ' + unit : ''} ${item}`.trim();
}

export function transformIngredients(lines: string[], factor: number, system: UnitSystem): string[] {
  return lines.map((l) => transformIngredient(l, factor, system));
}
