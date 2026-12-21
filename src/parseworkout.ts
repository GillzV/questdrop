// Parse spoken/typed workout text into sets.
// Handles: "bench press 3 sets of 10 at 185", "squat 5 by 5 at 225",
// "deadlift 225 for 5", "curls 3x12 at 30", "pull ups 3 sets of 8".

export type ParsedSet = { exercise: string; weight: number; reps: number; count: number };

const WORD_NUM: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20 };
const STOP = new Set(['sets', 'set', 'of', 'at', 'for', 'reps', 'rep', 'by', 'x', 'times', 'with', 'pounds', 'pound', 'lbs', 'lb', 'kg', 'kilos', 'kilo', 'i', 'did', 'then', 'and', 'add', 'um', 'uh', 'like', 'weight', 'to', 'the']);

const toNum = (t: string): number | null => (/^\d+(?:\.\d+)?$/.test(t) ? parseFloat(t) : (WORD_NUM[t] ?? null));

export function parseWorkout(input: string): ParsedSet[] {
  const chunks = input.toLowerCase()
    .replace(/\band\b/g, ',')
    .replace(/(\d)\s*(?:x|by)\s*(\d)/g, '$1 x $2') // 3x10 / 3 by 10 -> 3 x 10
    .split(/[\n,;]+/).map((c) => c.trim()).filter(Boolean);

  const out: ParsedSet[] = [];
  for (const chunk of chunks) {
    const raw = chunk.replace(/[^\w.\s]/g, ' ').split(/\s+/).filter(Boolean);
    // name = leading words up to the first number
    const nameWords: string[] = [];
    let i = 0;
    for (; i < raw.length; i++) { if (toNum(raw[i]) != null && !(raw[i] === 'a' || raw[i] === 'an')) break; nameWords.push(raw[i]); }
    const exercise = nameWords.filter((w) => !STOP.has(w)).join(' ').trim();
    if (!exercise) continue;

    // collect numbers with the keyword that precedes/follows them
    const nums: { n: number; ctx: string }[] = [];
    for (let j = i; j < raw.length; j++) {
      const n = toNum(raw[j]);
      if (n == null) continue;
      const before = raw[j - 1] || '';
      const after = raw[j + 1] || '';
      let ctx = '';
      if (/^set/.test(before) || /^set/.test(after) || before === 'x' || after === 'x' || after === 'by' || before === 'by') ctx = 'sets';
      else if (/^rep/.test(after) || before === 'of' || before === 'for') ctx = 'reps';
      else if (before === 'at' || before === 'with' || /^(pound|lb|kg)/.test(after)) ctx = 'weight';
      nums.push({ n, ctx });
    }
    if (!nums.length) { out.push({ exercise, weight: 0, reps: 10, count: 1 }); continue; }

    let count = 1, reps = 10, weight = 0;
    const byCtx = (c: string) => nums.find((x) => x.ctx === c)?.n;
    const plainNums = nums.filter((x) => !x.ctx).map((x) => x.n);
    count = byCtx('sets') ?? (nums.length >= 2 ? nums[0].n : 1);
    reps = byCtx('reps') ?? (nums.length >= 2 ? nums[1].n : nums[0].n);
    weight = byCtx('weight') ?? (nums.length >= 3 ? nums[2].n : (byCtx('sets') == null && byCtx('reps') == null ? 0 : (plainNums[2] ?? 0)));
    // "deadlift 225 for 5" → one number before 'for' is weight, after is reps
    if (nums.length === 2 && byCtx('reps') != null && byCtx('sets') == null && byCtx('weight') == null) { weight = nums.find((x) => !x.ctx)?.n ?? 0; count = 1; }
    out.push({ exercise, weight: Math.max(0, weight), reps: Math.max(1, Math.round(reps)), count: Math.max(1, Math.round(count)) });
  }
  return out;
}
