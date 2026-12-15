// Suggested training programs by goal. Reasoning is summarized from the research
// consensus (links are PubMed searches that resolve to the relevant studies).
// Weights get seeded from your estimated 1RM where a %1RM is given.

export type SciRef = { claim: string; detail: string; url: string };
export type PlanLift = { name: string; sets: number; reps: string; pct?: number; rir?: string; rest: string };
export type PlanDay = { name: string; lifts: PlanLift[] };
export type Plan = {
  id: string; name: string; goal: string; level: string; daysPerWeek: number;
  blurb: string; how: string[]; days: PlanDay[]; science: SciRef[];
};

const S = {
  volume: { claim: 'More weekly sets → more muscle (to a point)', detail: 'Schoenfeld, Ogborn & Krieger meta-analysis: hypertrophy rises with weekly set volume, roughly 10+ hard sets per muscle/week for most people.', url: 'https://pubmed.ncbi.nlm.nih.gov/?term=Schoenfeld+Krieger+resistance+training+volume+dose-response+hypertrophy' },
  reps: { claim: 'Muscle grows across a wide rep range', detail: 'Taken close to failure, loads from ~30–85% of 1RM build similar muscle; heavier loads build more strength.', url: 'https://pubmed.ncbi.nlm.nih.gov/?term=Schoenfeld+load+hypertrophy+strength+meta-analysis' },
  strength: { claim: 'Heavy loads (low reps) maximize strength', detail: 'Strength gains favor higher intensities (~80–90% 1RM) with lower reps and full recovery between sets.', url: 'https://pubmed.ncbi.nlm.nih.gov/?term=load+intensity+maximal+strength+resistance+training' },
  rest: { claim: 'Rest 2–3 min on big lifts', detail: 'Schoenfeld et al.: longer rest (2–3 min) beat 1 min for both strength and muscle growth on compound lifts.', url: 'https://pubmed.ncbi.nlm.nih.gov/?term=Schoenfeld+rest+interval+hypertrophy+strength' },
  protein: { claim: 'Aim ~1.6 g protein per kg/day', detail: 'Morton et al. meta-analysis: protein intake around 1.6 g/kg/day maximizes resistance-training gains; more gives little extra.', url: 'https://pubmed.ncbi.nlm.nih.gov/?term=Morton+protein+supplementation+resistance+training+meta-analysis' },
  deficit: { claim: 'Lift in a deficit to keep muscle', detail: 'Longland et al.: in a calorie deficit, resistance training plus higher protein preserves (even builds) lean mass while losing fat.', url: 'https://pubmed.ncbi.nlm.nih.gov/?term=Longland+higher+protein+energy+deficit+lean+mass' },
  overload: { claim: 'Progressive overload drives it all', detail: 'Add reps or weight over time. When you hit the top of the rep range on all sets, bump the weight ~2.5–5%.', url: 'https://pubmed.ncbi.nlm.nih.gov/?term=progressive+overload+resistance+training+adaptation' },
};

export const PLANS: Plan[] = [
  {
    id: 'hypertrophy', name: 'Hypertrophy (muscle size)', goal: 'Build muscle', level: 'Beginner–Advanced', daysPerWeek: 4,
    blurb: 'Upper/Lower split, 4 days. Moderate weights, moderate-high reps, lots of quality volume — the classic muscle-growth recipe.',
    how: [
      'Train each lift 1–3 reps shy of failure (leave a little in the tank).',
      'Pick weights you can hit the listed reps with; when you reach the top of the range on every set, add ~5 lb next time.',
      'Rest ~2 min on big lifts, ~60–90 s on isolation.',
      'Eat at maintenance or a slight surplus, ~1.6 g protein/kg.',
    ],
    days: [
      { name: 'Upper A', lifts: [
        { name: 'Bench press', sets: 4, reps: '8–10', pct: 0.72, rir: '2 RIR', rest: '2 min' },
        { name: 'Shoulder press', sets: 3, reps: '10–12', pct: 0.68, rir: '2 RIR', rest: '90 s' },
        { name: 'Pull-ups', sets: 3, reps: 'AMRAP', rir: '1 RIR', rest: '90 s' },
        { name: 'Bicep curl', sets: 3, reps: '12–15', pct: 0.5, rir: '1 RIR', rest: '60 s' },
      ] },
      { name: 'Lower A', lifts: [
        { name: 'Squat', sets: 4, reps: '8–10', pct: 0.72, rir: '2 RIR', rest: '2–3 min' },
        { name: 'Deadlift', sets: 3, reps: '6–8', pct: 0.75, rir: '2 RIR', rest: '3 min' },
      ] },
      { name: 'Upper B', lifts: [
        { name: 'Incline bench', sets: 4, reps: '8–10', pct: 0.7, rir: '2 RIR', rest: '2 min' },
        { name: 'Push-ups', sets: 3, reps: 'AMRAP', rir: '1 RIR', rest: '60 s' },
        { name: 'Bicep curl', sets: 4, reps: '10–12', pct: 0.55, rir: '1 RIR', rest: '60 s' },
      ] },
      { name: 'Lower B', lifts: [
        { name: 'Deadlift', sets: 4, reps: '5', pct: 0.8, rir: '2 RIR', rest: '3 min' },
        { name: 'Squat', sets: 3, reps: '10–12', pct: 0.68, rir: '2 RIR', rest: '2 min' },
      ] },
    ],
    science: [S.volume, S.reps, S.rest, S.protein, S.overload],
  },
  {
    id: 'strength', name: 'Pure strength', goal: 'Get stronger', level: 'Novice–Advanced', daysPerWeek: 4,
    blurb: 'Heavy compound lifts, low reps, long rest. Built around the big lifts to move the most weight.',
    how: [
      'Heavy sets at 80–90% of your 1RM, 3–5 reps, stopping 1–2 reps short of failure.',
      'Rest fully — 3 min or more between heavy sets.',
      'Add ~5 lb (upper) / ~10 lb (lower) when all sets hit the top rep.',
      'Fuel it: eat at maintenance or a slight surplus.',
    ],
    days: [
      { name: 'Day 1', lifts: [
        { name: 'Squat', sets: 5, reps: '5', pct: 0.82, rir: '1–2 RIR', rest: '3 min' },
        { name: 'Bench press', sets: 5, reps: '5', pct: 0.82, rir: '1–2 RIR', rest: '3 min' },
      ] },
      { name: 'Day 2', lifts: [
        { name: 'Deadlift', sets: 4, reps: '3–4', pct: 0.87, rir: '1 RIR', rest: '3–4 min' },
        { name: 'Shoulder press', sets: 4, reps: '5', pct: 0.8, rir: '1–2 RIR', rest: '3 min' },
      ] },
      { name: 'Day 3', lifts: [
        { name: 'Bench press', sets: 4, reps: '3', pct: 0.88, rir: '1 RIR', rest: '3–4 min' },
        { name: 'Squat', sets: 3, reps: '5', pct: 0.8, rir: '2 RIR', rest: '3 min' },
      ] },
      { name: 'Day 4', lifts: [
        { name: 'Deadlift', sets: 3, reps: '5', pct: 0.8, rir: '2 RIR', rest: '3 min' },
        { name: 'Pull-ups', sets: 4, reps: '5–8', rir: '1 RIR', rest: '2 min' },
      ] },
    ],
    science: [S.strength, S.rest, S.overload, S.protein],
  },
  {
    id: 'bodybuilding', name: 'Bodybuilding (PPL)', goal: 'Shape & size', level: 'Intermediate–Advanced', daysPerWeek: 6,
    blurb: 'Push / Pull / Legs, run twice a week. High volume with isolation work to chase every muscle — the bodybuilder standard.',
    how: [
      'Compounds first, then isolation. 8–15 reps, 1–2 reps from failure.',
      'Chase a pump on isolation; keep compounds heavier.',
      '6 days is a lot — drop to PPL once (3 days) if recovery suffers.',
      'High protein (~1.6–2.2 g/kg) and enough calories to grow.',
    ],
    days: [
      { name: 'Push', lifts: [
        { name: 'Bench press', sets: 4, reps: '8–10', pct: 0.72, rir: '2 RIR', rest: '2 min' },
        { name: 'Incline bench', sets: 3, reps: '10–12', pct: 0.68, rir: '1 RIR', rest: '90 s' },
        { name: 'Shoulder press', sets: 3, reps: '10–12', pct: 0.68, rir: '1 RIR', rest: '90 s' },
        { name: 'Push-ups', sets: 2, reps: 'AMRAP', rir: '0–1 RIR', rest: '60 s' },
      ] },
      { name: 'Pull', lifts: [
        { name: 'Deadlift', sets: 3, reps: '6–8', pct: 0.75, rir: '2 RIR', rest: '3 min' },
        { name: 'Pull-ups', sets: 4, reps: 'AMRAP', rir: '1 RIR', rest: '2 min' },
        { name: 'Bicep curl', sets: 4, reps: '10–15', pct: 0.5, rir: '1 RIR', rest: '60 s' },
      ] },
      { name: 'Legs', lifts: [
        { name: 'Squat', sets: 4, reps: '8–12', pct: 0.7, rir: '2 RIR', rest: '2–3 min' },
      ] },
    ],
    science: [S.volume, S.reps, S.protein, S.overload],
  },
  {
    id: 'fatloss', name: 'Fat loss / recomp', goal: 'Lose fat, keep muscle', level: 'Any', daysPerWeek: 3,
    blurb: 'Full-body 3 days plus your steps/cardio. Keeps the muscle while the calorie deficit (set in the Weight tracker) strips fat.',
    how: [
      'The deficit does the fat loss — lifting keeps the muscle you already have. Set your plan in the Weight tracker.',
      'Keep weights heavy-ish (6–10 reps) so your body holds onto muscle in a deficit.',
      'Push protein high (~1.6–2.2 g/kg) — it protects muscle and keeps you full.',
      'Add your steps/cardio on top; log them so the Food tracker nets the burn.',
    ],
    days: [
      { name: 'Full body A', lifts: [
        { name: 'Squat', sets: 3, reps: '6–8', pct: 0.75, rir: '2 RIR', rest: '2–3 min' },
        { name: 'Bench press', sets: 3, reps: '6–8', pct: 0.75, rir: '2 RIR', rest: '2 min' },
        { name: 'Pull-ups', sets: 3, reps: 'AMRAP', rir: '1 RIR', rest: '90 s' },
      ] },
      { name: 'Full body B', lifts: [
        { name: 'Deadlift', sets: 3, reps: '5–6', pct: 0.78, rir: '2 RIR', rest: '3 min' },
        { name: 'Shoulder press', sets: 3, reps: '8–10', pct: 0.7, rir: '2 RIR', rest: '2 min' },
        { name: 'Push-ups', sets: 3, reps: 'AMRAP', rir: '1 RIR', rest: '60 s' },
      ] },
      { name: 'Full body C', lifts: [
        { name: 'Incline bench', sets: 3, reps: '8–10', pct: 0.7, rir: '2 RIR', rest: '2 min' },
        { name: 'Squat', sets: 3, reps: '8–10', pct: 0.68, rir: '2 RIR', rest: '2 min' },
        { name: 'Bicep curl', sets: 3, reps: '12–15', pct: 0.5, rir: '1 RIR', rest: '60 s' },
      ] },
    ],
    science: [S.deficit, S.protein, S.strength, S.overload],
  },
];
