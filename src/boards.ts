import type { Member, Quest, Trip, Workout } from './types';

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

// Best single-rep-adjusted lift per member for one exercise, in lb (for ratios).
function bestLiftLb(ws: Workout[]): Record<string, Record<string, number>> {
  // by -> exercise -> best weight in lb
  const best: Record<string, Record<string, number>> = {};
  ws.forEach((w) => w.sets.forEach((s) => {
    if (s.reps <= 0 || s.weight <= 0) return;
    const lb = toUnit(s.weight, w.unit, 'lb');
    best[w.by] ||= {};
    if (!best[w.by][s.exercise] || lb > best[w.by][s.exercise]) best[w.by][s.exercise] = lb;
  }));
  return best;
}

// Strength-per-pound for ONE exercise: best lift ÷ current bodyweight.
export function relativeBoard(ws: Workout[], members: Record<string, Member>, exercise: string): Row[] {
  const best = bestLiftLb(ws);
  const rows: Row[] = [];
  Object.entries(best).forEach(([id, byEx]) => {
    const liftLb = byEx[exercise];
    const bw = members[id]?.bodyLb;
    if (!liftLb || !bw || bw <= 0) return;
    const ratio = liftLb / bw;
    rows.push({ id, value: ratio, label: `${ratio.toFixed(2)}× BW  ·  ${Math.round(liftLb)}@${Math.round(bw)}` });
  });
  return rows.sort((a, b) => b.value - a.value);
}

// Classic "pound-for-pound": (best bench + squat + deadlift) ÷ bodyweight.
const BIG3 = ['Bench press', 'Squat', 'Deadlift'];
export function poundForPoundBoard(ws: Workout[], members: Record<string, Member>): Row[] {
  const best = bestLiftLb(ws);
  const rows: Row[] = [];
  Object.entries(best).forEach(([id, byEx]) => {
    const bw = members[id]?.bodyLb;
    if (!bw || bw <= 0) return;
    const total = BIG3.reduce((sum, e) => sum + (byEx[e] || 0), 0);
    if (total <= 0) return;
    const have = BIG3.filter((e) => byEx[e]).length;
    rows.push({ id, value: total / bw, label: `${(total / bw).toFixed(2)}× BW  ·  ${Math.round(total)} lb${have < 3 ? ` (${have}/3)` : ''}` });
  });
  return rows.sort((a, b) => b.value - a.value);
}

/* ---------- consistency streaks ---------- */
const dayKey = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; };
const prevWeek = (wkMs: number) => weekStart(new Date(wkMs - 4 * 864e5)); // safely step to the previous Monday

// Current run of consecutive calendar days with at least one workout (today or yesterday counts as live).
export function dayStreakBoard(ws: Workout[]): Row[] {
  const days: Record<string, Set<string>> = {};
  ws.forEach((w) => { (days[w.by] ||= new Set()).add(dayKey(w.at)); });
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const rows: Row[] = [];
  Object.entries(days).forEach(([id, set]) => {
    const has = (d: Date) => set.has(`${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`);
    const d = new Date(today);
    if (!has(d)) d.setDate(d.getDate() - 1); // haven't trained yet today — don't break the streak
    let streak = 0;
    while (has(d)) { streak++; d.setDate(d.getDate() - 1); }
    if (streak > 0) rows.push({ id, value: streak, label: `${streak} day${streak === 1 ? '' : 's'} 🔥` });
  });
  return rows.sort((a, b) => b.value - a.value);
}

// Current run of consecutive weeks that each had 5+ workout days.
export function weekStreakBoard(ws: Workout[]): Row[] {
  const weeks: Record<string, Record<number, Set<string>>> = {};
  ws.forEach((w) => { const wk = weekStart(new Date(w.at)); (((weeks[w.by] ||= {})[wk]) ||= new Set()).add(dayKey(w.at)); });
  const cur = weekStart();
  const rows: Row[] = [];
  Object.entries(weeks).forEach(([id, byWeek]) => {
    const full = (k: number) => (byWeek[k]?.size || 0) >= 5;
    let wk = cur;
    if (!full(wk)) wk = prevWeek(wk); // this week not finished — don't break the streak yet
    let streak = 0;
    while (full(wk)) { streak++; wk = prevWeek(wk); }
    if (streak > 0) rows.push({ id, value: streak, label: `${streak} week${streak === 1 ? '' : 's'} 🔥` });
  });
  return rows.sort((a, b) => b.value - a.value);
}

/* ---------- weight-loss boards (use shared bodyLb + startLb) ---------- */
export function weightLossBoard(members: Record<string, Member>, unit: 'lb' | 'kg'): Row[] {
  const rows: Row[] = [];
  Object.values(members).forEach((m) => {
    if (m.startLb == null || m.bodyLb == null) return;
    const lostLb = m.startLb - m.bodyLb;
    const disp = toUnit(Math.abs(lostLb), 'lb', unit);
    rows.push({ id: m.id, value: lostLb, label: `${lostLb >= 0 ? '▼' : '▲'} ${disp.toFixed(1)} ${unit}` });
  });
  return rows.sort((a, b) => b.value - a.value);
}

export function weightLossPctBoard(members: Record<string, Member>): Row[] {
  const rows: Row[] = [];
  Object.values(members).forEach((m) => {
    if (m.startLb == null || m.bodyLb == null || m.startLb <= 0) return;
    const pct = ((m.startLb - m.bodyLb) / m.startLb) * 100;
    rows.push({ id: m.id, value: pct, label: `${pct >= 0 ? '▼' : '▲'} ${Math.abs(pct).toFixed(1)}%` });
  });
  return rows.sort((a, b) => b.value - a.value);
}

export function currentWeightBoard(members: Record<string, Member>, unit: 'lb' | 'kg'): Row[] {
  const rows: Row[] = [];
  Object.values(members).forEach((m) => {
    if (m.bodyLb == null) return;
    rows.push({ id: m.id, value: m.bodyLb, label: `${toUnit(m.bodyLb, 'lb', unit).toFixed(1)} ${unit}` });
  });
  return rows.sort((a, b) => b.value - a.value); // heaviest first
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
