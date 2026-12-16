// Strength standards for the core lifts. These are ESTIMATES built from widely-used
// strength-standard norms (bodyweight-ratio benchmarks for weighted lifts, max-rep
// benchmarks for bodyweight moves), adjusted for age (16–30) and sex. Not a medical
// or scientific dataset — a fun gauge of where your lifts sit.

import type { WorkoutSet } from './types';

const LB_PER_KG = 2.2046226218;
const LEVELS = ['Untrained', 'Beginner', 'Novice', 'Intermediate', 'Advanced', 'Elite'];
const PCTS = [10, 30, 50, 75, 92];        // percentile among people who train, at each threshold
const WORLD = [55, 70, 85, 95, 99];       // percentile vs the general population

// Male 1RM thresholds as a multiple of bodyweight: [Beginner, Novice, Intermediate, Advanced, Elite]
const RATIO: Record<string, number[]> = {
  bench: [0.5, 0.75, 1.0, 1.5, 2.0],
  incline: [0.4, 0.6, 0.85, 1.25, 1.65],
  squat: [0.75, 1.25, 1.5, 2.0, 2.5],
  deadlift: [1.0, 1.5, 2.0, 2.5, 3.0],
  shoulder: [0.35, 0.55, 0.8, 1.1, 1.4],
  curl: [0.2, 0.3, 0.45, 0.65, 0.9],
};
// Male max-reps thresholds for bodyweight moves (best single set).
const REPS: Record<string, number[]> = {
  pullup: [1, 5, 10, 15, 22],
  pushup: [10, 25, 40, 55, 75],
};
const AVG_BW = { m: 185, f: 150 }; // rough adult bodyweight, for the age-only comparison

export function matchLift(name: string): string | null {
  const n = name.toLowerCase();
  if (n.includes('incline')) return 'incline';
  if (n.includes('bench')) return 'bench';
  if (n.includes('squat')) return 'squat';
  if (n.includes('dead')) return 'deadlift';
  if (n.includes('shoulder') || n.includes('overhead') || n.includes('ohp') || n.includes('military') || n.includes('press') && !n.includes('bench')) return 'shoulder';
  if (n.includes('curl')) return 'curl';
  if (n.includes('pull') || n.includes('chin')) return 'pullup';
  if (n.includes('push')) return 'pushup';
  return null;
}

export const STRENGTH_LIFTS = ['Deadlift', 'Squat', 'Bench press', 'Incline bench', 'Shoulder press', 'Bicep curl', 'Pull-ups', 'Push-ups'];

// Expected strength vs peak (late 20s) for ages 16–30.
function ageFactor(age: number | null): number {
  if (age == null) return 1;
  if (age >= 24) return 1;
  if (age <= 16) return 0.86;
  return 0.86 + ((age - 16) * (1 - 0.86)) / (24 - 16);
}

function pctOf(value: number, thr: number[], scale: number[]): number {
  if (value <= 0) return 0;
  if (value <= thr[0]) return Math.round((scale[0] * value) / thr[0]);
  for (let i = 1; i < thr.length; i++) {
    if (value <= thr[i]) {
      const f = (value - thr[i - 1]) / (thr[i] - thr[i - 1]);
      return Math.round(scale[i - 1] + f * (scale[i] - scale[i - 1]));
    }
  }
  const over = Math.min(1, (value - thr[thr.length - 1]) / (thr[thr.length - 1] * 0.3));
  return Math.round(Math.min(99, scale[scale.length - 1] + over * (99 - scale[scale.length - 1])));
}

function levelOf(value: number, thr: number[]): string {
  let lvl = 0;
  for (let i = 0; i < thr.length; i++) if (value >= thr[i]) lvl = i + 1;
  return LEVELS[lvl];
}

// Best estimated 1RM (lb) for a lift across the user's recent workouts, or null.
export function est1RMForLift(exercise: string, workouts: { by: string; unit: 'lb' | 'kg'; sets: WorkoutSet[] }[], uid: string): number | null {
  const key = matchLift(exercise);
  if (!key || key === 'pullup' || key === 'pushup') return null;
  let best = 0;
  for (const w of workouts) {
    if (w.by !== uid) continue;
    for (const x of w.sets) {
      if (matchLift(x.exercise) !== key || x.reps <= 0 || x.weight <= 0) continue;
      const lb = w.unit === 'kg' ? x.weight * LB_PER_KG : x.weight;
      const oneRM = lb * (1 + Math.min(x.reps, 12) / 30);
      if (oneRM > best) best = oneRM;
    }
  }
  return best > 0 ? best : null;
}

// Estimated calories burned by a lifting session, from bodyweight + the work done
// (sets and reps drive the time; a resistance-training MET sets the rate).
export function workoutBurnKcal(sets: WorkoutSet[], bodyLb: number | null): number {
  if (!bodyLb) return 0;
  const done = sets.filter((x) => x.reps > 0);
  if (!done.length) return 0;
  const kg = bodyLb / LB_PER_KG;
  const totalReps = done.reduce((a, x) => a + x.reps, 0);
  const workSec = totalReps * 3.5;     // ~3.5 s per rep under tension
  const restSec = done.length * 75;    // ~75 s rest between sets
  const minutes = Math.min(150, (workSec + restSec) / 60);
  const MET = 5.0;                      // vigorous resistance training
  return Math.round((MET * kg * minutes) / 60);
}

export type StrengthStats = {
  level: string; metric: string;
  byWeight: number; byAge: number; byBoth: number; world: number;
};

/** Compute strength standing for one lift from the sets logged for it. */
export function strengthForSets(
  exercise: string, sets: WorkoutSet[], unit: 'lb' | 'kg',
  bodyLb: number | null, age: number | null, sex: 'm' | 'f' | null,
): StrengthStats | null {
  const key = matchLift(exercise);
  if (!key) return null;
  const mine = sets.filter((x) => x.exercise === exercise && x.reps > 0);
  if (!mine.length) return null;
  const af = ageFactor(age);
  const s: 'm' | 'f' = sex === 'f' ? 'f' : 'm';

  if (key === 'pullup' || key === 'pushup') {
    let thr = REPS[key];
    if (s === 'f') thr = thr.map((t) => Math.max(1, Math.round(t * 0.6)));
    const reps = Math.max(...mine.map((x) => x.reps));
    return {
      level: levelOf(reps, thr), metric: `${reps} reps`,
      byWeight: pctOf(reps, thr, PCTS),                 // bodyweight move → already weight-relative
      byAge: pctOf(reps, thr.map((t) => t * af), PCTS),
      byBoth: pctOf(reps, thr.map((t) => t * af), PCTS),
      world: pctOf(reps, thr, WORLD),
    };
  }

  // Weighted lift: best estimated 1RM (Epley), reps capped for accuracy.
  const toLb = (w: number) => (unit === 'kg' ? w * LB_PER_KG : w);
  const best1RM = Math.max(...mine.map((x) => toLb(x.weight) * (1 + Math.min(x.reps, 12) / 30)));
  if (!bodyLb) return null;
  const ratio = best1RM / bodyLb;
  let thr = RATIO[key];
  if (s === 'f') thr = thr.map((t) => t * 0.62);
  const absThr = thr.map((t) => t * AVG_BW[s]); // absolute lb, for age-only comparison
  return {
    level: levelOf(ratio, thr),
    metric: `~${Math.round(best1RM)} lb 1RM · ${ratio.toFixed(2)}× bodyweight`,
    byWeight: pctOf(ratio, thr, PCTS),
    byAge: pctOf(best1RM, absThr.map((t) => t * af), PCTS),
    byBoth: pctOf(ratio, thr.map((t) => t * af), PCTS),
    world: pctOf(ratio, thr, WORLD),
  };
}
