import type { Quest, Trip, Workout } from './types';

export const PRESET_EXERCISES: [string, string[]][] = [
  ['Chest', ['Bench press', 'Incline bench press', 'Dumbbell bench press', 'Incline dumbbell press', 'Chest fly', 'Push-up', 'Dip']],
  ['Back', ['Deadlift', 'Pull-up', 'Chin-up', 'Lat pulldown', 'Barbell row', 'Dumbbell row', 'Seated cable row']],
  ['Legs', ['Squat', 'Front squat', 'Leg press', 'Romanian deadlift', 'Lunge', 'Leg extension', 'Leg curl', 'Calf raise', 'Hip thrust']],
  ['Shoulders', ['Overhead press', 'Dumbbell shoulder press', 'Lateral raise', 'Rear delt fly', 'Shrug']],
  ['Arms', ['Barbell curl', 'Dumbbell curl', 'Hammer curl', 'Tricep pushdown', 'Skull crusher', 'Overhead tricep extension']],
  ['Core', ['Plank (seconds)', 'Crunch', 'Hanging leg raise', 'Cable crunch', 'Russian twist']],
];

const KG = 2.20462;
export const toUnit = (w: number, from: 'lb' | 'kg', to: 'lb' | 'kg') => (from === to ? w : from === 'kg' ? w * KG : w / KG);
export const weekStart = (d = new Date()) => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x.getTime(); }; // Monday

export type Row = { id: string; value: number; label: string };

export function prBoard(ws: Workout[], exercise: string, unit: 'lb' | 'kg'): Row[] {
  const best: Record<string, { w: number; reps: number }> = {};
  ws.forEach((w) => w.sets.forEach((s) => {
    if (s.exercise !== exercise || s.reps <= 0) return;
    const v = toUnit(s.weight, w.unit, unit);
    if (!best[w.by] || v > best[w.by].w) best[w.by] = { w: v, reps: s.reps };
  }));
  return Object.entries(best).map(([id, b]) => ({ id, value: b.w, label: `${Math.round(b.w)} ${unit} × ${b.reps}` })).sort((a, b) => b.value - a.value);
}

export function volumeBoard(ws: Workout[], unit: 'lb' | 'kg', since = weekStart()): Row[] {
  const t: Record<string, number> = {};
  ws.filter((w) => w.at >= since).forEach((w) => w.sets.forEach((s) => { t[w.by] = (t[w.by] || 0) + toUnit(s.weight, w.unit, unit) * s.reps; }));
  return Object.entries(t).map(([id, v]) => ({ id, value: v, label: `${Math.round(v).toLocaleString()} ${unit}` })).sort((a, b) => b.value - a.value);
}

export function countBoard(ws: Workout[], since = weekStart()): Row[] {
  const t: Record<string, number> = {};
  ws.filter((w) => w.at >= since).forEach((w) => { t[w.by] = (t[w.by] || 0) + 1; });
  return Object.entries(t).map(([id, v]) => ({ id, value: v, label: `${v} workout${v === 1 ? '' : 's'}` })).sort((a, b) => b.value - a.value);
}

export function topSpeedBoard(trips: Trip[], since = 0): Row[] {
  const t: Record<string, number> = {};
  trips.filter((x) => x.startAt >= since).forEach((x) => { t[x.by] = Math.max(t[x.by] || 0, x.maxMph); });
  return Object.entries(t).map(([id, v]) => ({ id, value: v, label: `${Math.round(v)} mph` })).sort((a, b) => b.value - a.value);
}

export function milesBoard(trips: Trip[], since = weekStart()): Row[] {
  const t: Record<string, number> = {};
  trips.filter((x) => x.startAt >= since).forEach((x) => { t[x.by] = (t[x.by] || 0) + x.miles; });
  return Object.entries(t).map(([id, v]) => ({ id, value: v, label: `${v.toFixed(1)} mi` })).sort((a, b) => b.value - a.value);
}

export function questBoard(qs: Quest[], since = weekStart()): Row[] {
  const t: Record<string, number> = {};
  qs.filter((q) => q.status === 'done' && q.proof && (q.doneAt || q.created) >= since).forEach((q) => { t[q.proof!.by] = (t[q.proof!.by] || 0) + 1; });
  return Object.entries(t).map(([id, v]) => ({ id, value: v, label: `${v} quest${v === 1 ? '' : 's'}` })).sort((a, b) => b.value - a.value);
}
