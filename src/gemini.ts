// AI meal scan via Google Gemini (user supplies a free API key). Sends a food photo,
// gets back estimated items + macros. Estimates are rough — the user adjusts them.

export type ScannedItem = { name: string; amount: number; unit: string; cal: number; p: number; c: number; f: number; fiber?: number; sugar?: number; sodium?: number };

const PROMPT =
  'You are a nutrition estimator. Look at this photo of food and identify each distinct food or drink item. ' +
  'For each item, estimate the portion visible and its nutrition. Return amounts for the portion shown (not per 100g). ' +
  'unit must be one of: g, oz, cup, tbsp, piece, serving. Be realistic. If unsure, give your best estimate.';

const SCHEMA = {
  type: 'ARRAY',
  items: {
    type: 'OBJECT',
    properties: {
      name: { type: 'STRING' }, amount: { type: 'NUMBER' }, unit: { type: 'STRING' },
      calories: { type: 'NUMBER' }, protein_g: { type: 'NUMBER' }, carbs_g: { type: 'NUMBER' }, fat_g: { type: 'NUMBER' },
      fiber_g: { type: 'NUMBER' }, sugar_g: { type: 'NUMBER' }, sodium_mg: { type: 'NUMBER' },
    },
    required: ['name', 'amount', 'unit', 'calories', 'protein_g', 'carbs_g', 'fat_g'],
  },
};

// Model names change; use "-latest" aliases first, with dated fallbacks on 404.
const FAST = ['gemini-flash-lite-latest', 'gemini-2.5-flash-lite', 'gemini-2.0-flash-lite'];
const BAL = ['gemini-flash-latest', 'gemini-2.5-flash', 'gemini-2.0-flash'];
const BEST = ['gemini-pro-latest', 'gemini-2.5-pro'];
export type ScanPref = 'fast' | 'balanced' | 'best';
function modelsFor(pref: ScanPref): string[] {
  if (pref === 'fast') return [...FAST, ...BAL];        // most scans/day, decent accuracy
  if (pref === 'best') return [...BEST, ...BAL];         // best accuracy, fewer scans/day
  return [...BAL, ...FAST];                              // balanced (default)
}

function reason(status: number, body: string): string {
  if (status === 400 && /API key not valid|API_KEY_INVALID/i.test(body)) return 'That Gemini key isn’t valid — double-check it.';
  if (status === 403) return 'Gemini key isn’t authorized (enable the Generative Language API for it).';
  if (status === 429) return 'Hit today’s free Gemini limit — try again later.';
  return `Gemini error (${status}).`;
}

// ---- extract a structured recipe from caption/description text ----
export type ExtractedRecipe = {
  name: string; servings: number;
  ingredients: string[]; steps: string[];
  cal: number; p: number; c: number; f: number;
  estimated: boolean; // true if macros were AI-guessed, false if the text stated them
};

const RECIPE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    name: { type: 'STRING' },
    servings: { type: 'NUMBER' },
    ingredients: { type: 'ARRAY', items: { type: 'STRING' } }, // each like "500 g ground beef"
    steps: { type: 'ARRAY', items: { type: 'STRING' } },
    calories_per_serving: { type: 'NUMBER' }, protein_g: { type: 'NUMBER' }, carbs_g: { type: 'NUMBER' }, fat_g: { type: 'NUMBER' },
    macros_were_stated: { type: 'BOOLEAN' },
    is_recipe: { type: 'BOOLEAN' },
  },
  required: ['name', 'servings', 'ingredients', 'steps', 'calories_per_serving', 'protein_g', 'carbs_g', 'fat_g', 'macros_were_stated', 'is_recipe'],
};

async function runRecipeGen(parts: any[], key: string, pref: ScanPref, noneMsg: string): Promise<{ recipe: ExtractedRecipe } | { error: string }> {
  const body = JSON.stringify({ contents: [{ parts }], generationConfig: { responseMimeType: 'application/json', responseSchema: RECIPE_SCHEMA, temperature: 0.3 } });
  let lastErr = 'Couldn’t reach Gemini.';
  const sleep = (ms: number) => new Promise((res) => setTimeout(res, ms));
  for (const model of modelsFor(pref)) {
    for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 45000);
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`,
        { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, signal: ctrl.signal }).finally(() => clearTimeout(timer));
      if (r.status === 404) break;
      if (!r.ok) {
        lastErr = reason(r.status, await r.text().catch(() => ''));
        if (r.status === 429 || r.status === 400 || r.status === 403) return { error: lastErr };
        // 500/503 = Gemini briefly overloaded — wait and retry the same model
        if ((r.status === 503 || r.status === 500) && attempt < 2) { await sleep(800 * (attempt + 1)); continue; }
        break;
      }
      const j = await r.json();
      const out: string = (j?.candidates?.[0]?.content?.parts || []).map((p: any) => p.text || '').join('');
      const x = JSON.parse(out);
      if (!x?.is_recipe || !x?.name) return { error: noneMsg };
      return {
        recipe: {
          name: String(x.name).slice(0, 80),
          servings: Math.max(1, Math.round(Number(x.servings) || 1)),
          ingredients: (Array.isArray(x.ingredients) ? x.ingredients : []).map((s: any) => String(s)).filter(Boolean),
          steps: (Array.isArray(x.steps) ? x.steps : []).map((s: any) => String(s)).filter(Boolean),
          cal: Math.max(0, Math.round(Number(x.calories_per_serving) || 0)),
          p: Math.max(0, Math.round(Number(x.protein_g) || 0)),
          c: Math.max(0, Math.round(Number(x.carbs_g) || 0)),
          f: Math.max(0, Math.round(Number(x.fat_g) || 0)),
          estimated: !x.macros_were_stated,
        },
      };
    } catch (e: any) {
      if (e?.name === 'AbortError') return { error: 'Timed out — check your connection and try again.' };
      lastErr = 'Network or response error reading Gemini.';
      if (attempt < 2) { await sleep(500); continue; }
      break;
    }
    }
  }
  return { error: lastErr };
}

export async function extractRecipe(text: string, key: string, pref: ScanPref = 'balanced'): Promise<{ recipe: ExtractedRecipe } | { error: string }> {
  if (!text.trim()) return { error: 'No text to read.' };
  const prompt =
    'The text below is a social-media caption/description for a cooking video. Extract the recipe. ' +
    'Give the dish name, number of servings, an ingredients list with quantities (each as one string like "500 g ground beef"), ' +
    'and clear numbered cooking steps. For nutrition, give PER-SERVING calories, protein, carbs and fat. ' +
    'If the text explicitly states the macros/calories, use those exact numbers and set macros_were_stated true. ' +
    'Otherwise estimate them from the ingredients and set macros_were_stated false. ' +
    'If the text is not a food recipe, set is_recipe false. Text:\n\n' + text.slice(0, 6000);
  return runRecipeGen([{ text: prompt }], key, pref, 'No recipe found in that link’s caption. Paste the recipe text instead.');
}

// Read a recipe from a PHOTO or SCREENSHOT (recipe card, handwritten note, screenshot of a post).
export async function extractRecipeFromImage(dataUri: string, key: string, pref: ScanPref = 'balanced'): Promise<{ recipe: ExtractedRecipe } | { error: string }> {
  const m = dataUri.match(/^data:(image\/[\w.+-]+);base64,(.+)$/s);
  if (!m) return { error: 'Couldn’t read that image.' };
  const [, mime, b64] = m;
  const prompt =
    'This image is a recipe — a screenshot of a post, a photo of a recipe card, or a handwritten note. ' +
    'Read ALL the text in it and extract the recipe: dish name, number of servings, an ingredients list with quantities ' +
    '(each as one string), and clear numbered cooking steps. For nutrition, give PER-SERVING calories, protein, carbs and fat. ' +
    'If the image states the macros/calories, use those exact numbers and set macros_were_stated true; otherwise estimate and set false. ' +
    'If the image is not a food recipe, set is_recipe false.';
  return runRecipeGen([{ text: prompt }, { inline_data: { mime_type: mime, data: b64 } }], key, pref, 'Couldn’t find a recipe in that image — try a clearer, straight-on photo.');
}

export async function scanMeal(dataUri: string, key: string, pref: ScanPref = 'balanced'): Promise<{ items: ScannedItem[] } | { error: string }> {
  const m = dataUri.match(/^data:(image\/[\w.+-]+);base64,(.+)$/s);
  if (!m) return { error: 'Couldn’t read that photo.' };
  const [, mime, b64] = m;
  const body = JSON.stringify({
    contents: [{ parts: [{ text: PROMPT }, { inline_data: { mime_type: mime, data: b64 } }] }],
    generationConfig: { responseMimeType: 'application/json', responseSchema: SCHEMA, temperature: 0.2 },
  });
  let lastErr = 'Couldn’t reach Gemini.';
  for (const model of modelsFor(pref)) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 45000); // don't hang forever
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`,
        { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, signal: ctrl.signal }).finally(() => clearTimeout(timer));
      if (r.status === 404) continue; // model renamed/removed — try the next
      if (!r.ok) { lastErr = reason(r.status, await r.text().catch(() => '')); if (r.status === 429 || r.status === 400 || r.status === 403) return { error: lastErr }; continue; }
      const j = await r.json();
      const text: string = (j?.candidates?.[0]?.content?.parts || []).map((p: any) => p.text || '').join('');
      const raw = JSON.parse(text);
      if (!Array.isArray(raw) || !raw.length) return { error: 'No food found in that photo — try a clearer shot.' };
      const items: ScannedItem[] = raw.map((x: any) => ({
        name: String(x.name || 'Food').slice(0, 60),
        amount: Math.max(0.1, Number(x.amount) || 1),
        unit: ['g', 'oz', 'cup', 'tbsp', 'piece', 'serving'].includes(x.unit) ? x.unit : 'serving',
        cal: Math.max(0, Math.round(Number(x.calories) || 0)),
        p: Math.max(0, Math.round(Number(x.protein_g) || 0)),
        c: Math.max(0, Math.round(Number(x.carbs_g) || 0)),
        f: Math.max(0, Math.round(Number(x.fat_g) || 0)),
        fiber: x.fiber_g != null ? Math.max(0, Math.round(Number(x.fiber_g))) : undefined,
        sugar: x.sugar_g != null ? Math.max(0, Math.round(Number(x.sugar_g))) : undefined,
        sodium: x.sodium_mg != null ? Math.max(0, Math.round(Number(x.sodium_mg))) : undefined,
      }));
      return { items };
    } catch (e: any) {
      if (e?.name === 'AbortError') return { error: 'Scan timed out — check your connection and try again.' };
      lastErr = 'Network or response error reading Gemini.';
    }
  }
  return { error: lastErr };
}
