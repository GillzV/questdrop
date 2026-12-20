import React, { useMemo, useState } from 'react';
import { Pressable, Text, View, Linking } from 'react-native';
import Svg, { Circle, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { useStore, today } from './store';
import { C, F } from './theme';
import { WeightEntry, FoodEntry } from './types';
import { rid as apiRid } from './api';
import { Btn, Card, Chip, Field, Label, Screen, Segmented, Sheet, s } from './ui';
import { CATALOG, DEFAULT_PICKS, buildOneMeal, amount, niceName, catLabel, Cat, SWAPS, Recipe, RECIPE_LIBRARY, LIB_RATING, libToRecipe } from './mealplan';

const GREENL = C.ok; // progress accent, on-theme

/* ---------- unit + math helpers (weights are stored in lb) ---------- */
const LB_PER_KG = 2.2046226218;
const toDisp = (lb: number, unit: 'lb' | 'kg') => (unit === 'kg' ? lb / LB_PER_KG : lb);
const toLb = (v: number, unit: 'lb' | 'kg') => (unit === 'kg' ? v * LB_PER_KG : v);
const fmt = (n: number, dp = 1) => (Math.round(n * 10 ** dp) / 10 ** dp).toLocaleString(undefined, { minimumFractionDigits: dp, maximumFractionDigits: dp });

function bmiCategory(bmi: number): [string, string] {
  if (bmi < 18.5) return ['Underweight', C.warn];
  if (bmi < 25) return ['Healthy', C.ok];
  if (bmi < 30) return ['Overweight', C.warn];
  if (bmi < 35) return ['Obese', C.bad];
  return ['Severely obese', C.bad];
}

const dateLong = (t: number) => new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }).toUpperCase();
const dateShort = (t: number) => new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
const projFmt = (d: Date) => d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });

// Least-squares slope of weight over time → lb/week (negative = losing). Needs 2+ weigh-ins
// spanning at least ~1.5 days (so a morning→evening pair on different days still counts).
function weeklyRate(entries: WeightEntry[]): number | null {
  if (entries.length < 2) return null;
  const pts = [...entries].sort((a, b) => a.at - b.at);
  const spanDays = (pts[pts.length - 1].at - pts[0].at) / 864e5;
  if (spanDays < 1.5) return null;
  const xs = pts.map((e) => (e.at - pts[0].at) / 864e5); // days
  const ys = pts.map((e) => e.lb);
  const n = xs.length;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0, den = 0;
  for (let i = 0; i < n; i++) { num += (xs[i] - mx) * (ys[i] - my); den += (xs[i] - mx) ** 2; }
  if (den === 0) return null;
  return (num / den) * 7; // lb/day → lb/week
}

export function WeightScreen({ onBack }: { onBack: () => void }) {
  const st = useStore();
  const p = st.profile;
  const unit: 'lb' | 'kg' = p?.unit === 'kg' ? 'kg' : 'lb';
  const U = unit;

  const [logOpen, setLogOpen] = useState(false);
  const [setupOpen, setSetupOpen] = useState(false);
  const [tab, setTab] = useState<'overview' | 'progress'>('overview');
  const [mealOpen, setMealOpen] = useState(false);

  // Entries, newest first (how the API returns them).
  const entries = useMemo<WeightEntry[]>(() => Object.values(st.weights).sort((a, b) => b.at - a.at), [st.weights]);
  const currentLb = entries[0]?.lb ?? null;
  const startLb = p?.startWeight ?? entries[entries.length - 1]?.lb ?? null;
  const goalLb = p?.goalWeight ?? null;

  const downLb = startLb != null && currentLb != null ? startLb - currentLb : null; // + = lost
  const toGoLb = goalLb != null && currentLb != null ? currentLb - goalLb : null; // + = still to lose
  const pctToGoal =
    startLb != null && goalLb != null && currentLb != null && startLb !== goalLb
      ? Math.max(0, Math.min(100, ((startLb - currentLb) / (startLb - goalLb)) * 100))
      : null;

  // BMI / BMR need height (and birth year + sex for BMR). Use the latest weigh-in,
  // or fall back to the starting weight so they work right after you fill Setup.
  const calcLb = currentLb ?? startLb;
  const inches = p?.heightIn ?? null;
  const bmi = calcLb != null && inches ? (703 * calcLb) / (inches * inches) : null;
  const age = p?.birthYear ? new Date().getFullYear() - p.birthYear : null;
  let bmr: number | null = null;
  if (calcLb != null && inches && age && p?.sex) {
    const kg = calcLb / LB_PER_KG;
    const cm = inches * 2.54;
    bmr = 10 * kg + 6.25 * cm - 5 * age + (p.sex === 'm' ? 5 : -161);
  }
  // BMR is from CURRENT weight, so maintenance + targets recompute as you lose — no manual reset, less plateau.
  // Activity here is your BASELINE lifestyle only; steps and workouts are counted as
  // calories burned in the Food tracker, so they're not also baked in here (no double count).
  const activity = p?.activity && p.activity > 0 ? p.activity : 1.375;
  const maintain = bmr != null ? bmr * activity : null;

  // Your real pace: least-squares slope over weigh-ins → lb/week (negative = losing).
  const pace = weeklyRate(entries);

  // Projected goal date at a given weekly LOSS rate (lb/week, positive = losing).
  const projDate = (lossPerWeek: number | null) => {
    if (!lossPerWeek || lossPerWeek <= 0 || toGoLb == null || toGoLb <= 0) return null;
    return new Date(Date.now() + (toGoLb / lossPerWeek) * 7 * 864e5);
  };

  // A deficit plan: target calories (floored for safety) and the rate it actually yields.
  const FLOOR = p?.sex === 'f' ? 1200 : 1500;
  const plan = (lbPerWeek: number) => {
    if (maintain == null) return null;
    const wanted = maintain - (lbPerWeek * 3500) / 7;
    const target = Math.max(FLOOR, Math.round(wanted / 10) * 10);
    const realLoss = ((maintain - target) * 7) / 3500; // lb/week after any floor
    return { target, realLoss, date: projDate(realLoss), floored: target > wanted + 5 };
  };
  const plan1 = plan(1), plan2 = plan(2);
  // Custom "visualize" plan — any calorie target, NO safety floor.
  const customCal = p?.customCal ?? null;
  const customRate = maintain != null && customCal != null ? ((maintain - customCal) * 7) / 3500 : null; // lb/week, can be huge or negative
  const customDate = projDate(customRate);
  const activeRate = p?.planRate ?? (customCal != null ? customRate : null); // for the on-track tracker
  const paceDate = projDate(pace != null ? -pace : null); // pace negative when losing

  // Macro targets (shared by Progress tab + meal planner), driven by the nutrition goal.
  const goalDef = GOALS.find((g) => g.id === (p?.dietGoal ?? 'cut')) ?? GOALS[1];
  let macroCalTop: number | null = null;
  if (maintain != null) {
    if (goalDef.kind === 'deficit') {
      // For a cut, honor the precise Overview weight-loss plan if one is picked; else maintenance × factor.
      const planCal = p?.planRate ? plan(p.planRate)?.target ?? null : customCal ?? null;
      macroCalTop = planCal ?? Math.max(FLOOR, Math.round((maintain * goalDef.factor) / 10) * 10);
    } else {
      macroCalTop = Math.round((maintain * goalDef.factor) / 10) * 10;
    }
  }
  const refLbTop = goalLb ?? currentLb ?? null;
  const macrosTop = macroCalTop != null && refLbTop != null ? macroPlan(macroCalTop, refLbTop, goalDef.p, goalDef.f) : null;

  // What you've eaten so far TODAY (for "fit calories left" mode). This is pure food —
  // it ignores exercise, so the planner works off your pre-exercise calorie target.
  const eatenToday = useMemo(() => {
    const dayKey = today();
    const mult = (f: any) => (f.amount != null ? 1 : f.servings || 1);
    return Object.values(st.food).filter((f: any) => f.day === dayKey).reduce(
      (a, f: any) => ({ cal: a.cal + f.calories * mult(f), p: a.p + f.protein * mult(f), c: a.c + f.carbs * mult(f), f: a.f + f.fat * mult(f) }),
      { cal: 0, p: 0, c: 0, f: 0 },
    );
  }, [st.food]);

  if (mealOpen) {
    return (
      <MealPlanScreen
        onBack={() => setMealOpen(false)}
        target={macrosTop}
        cal={macroCalTop}
        picks={p?.mealPicks ?? DEFAULT_PICKS}
        mealCount={p?.mealCount ?? 3}
        eaten={eatenToday}
        onSavePicks={(ids) => st.saveProfile({ mealPicks: ids })}
        onSaveCount={(n) => st.saveProfile({ mealCount: n })}
        onAddMeal={(r, i) => {
          const m: FoodEntry['meal'] = (['breakfast', 'lunch', 'dinner', 'snack', 'snack', 'snack'][i] as FoodEntry['meal']) ?? 'snack';
          const e: FoodEntry = {
            id: apiRid(), day: today(), meal: m, name: r.name,
            calories: Math.round(r.macros.cal), protein: Math.round(r.macros.p), carbs: Math.round(r.macros.c), fat: Math.round(r.macros.f),
            servings: 1, amount: 1, unit: 'serving', barcode: null, at: Date.now(), fiber: Math.round(r.macros.fiber),
          };
          st.addFood(e);
          st.showToast(`Added “${r.name}” to today`);
        }}
        onSaveRecipe={(r) => {
          st.saveMyFood({ id: apiRid(), name: r.name, per: 'serving', cal: Math.round(r.macros.cal), p: Math.round(r.macros.p), c: Math.round(r.macros.c), f: Math.round(r.macros.f), gramsPerServing: null, barcode: null, fiber: Math.round(r.macros.fiber) } as any);
          st.showToast(`Saved “${r.name}” to My Foods`);
        }}
      />
    );
  }

  return (
    <Screen
      title="Weight"
      onBack={onBack}
      right={
        <Pressable onPress={() => setSetupOpen(true)} style={{ paddingHorizontal: 12, height: 44, justifyContent: 'center' }}>
          <Text style={{ color: C.pink, fontSize: 16, fontWeight: '700' }}>Setup</Text>
        </Pressable>
      }
    >
      {/* ---- tab toggle ---- */}
      <View style={{ marginBottom: 12 }}>
        <Segmented
          value={tab}
          options={[['overview', 'Overview'], ['progress', 'Progress']]}
          onChange={setTab}
        />
      </View>

      {tab === 'progress' ? (
        <ProgressTab
          entries={entries}
          unit={U}
          currentLb={currentLb}
          goalLb={goalLb}
          macroCal={macroCalTop}
          macros={macrosTop}
          goal={goalDef}
          onSetGoal={(id) => st.saveProfile({ dietGoal: id })}
          onLog={() => setLogOpen(true)}
          onBuildMeals={macrosTop ? () => setMealOpen(true) : null}
        />
      ) : (
      <>
      {/* ---- hero stat card (app dark theme) ---- */}
      <View style={{ backgroundColor: C.nav, borderTopWidth: 3, borderTopColor: C.pink, padding: 14, marginBottom: 12 }}>
        <Text style={{ fontFamily: F.condB, fontSize: 13, color: C.mut, letterSpacing: 1 }}>
          {entries[0] ? dateLong(entries[0].at) : dateLong(Date.now())}
        </Text>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 6 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: F.cond, fontSize: 22, color: C.ink }}>DOWN SO FAR</Text>
            <Text style={s.mut}>
              {startLb != null ? `Started at ${fmt(toDisp(startLb, U), 1)} ${U}` : 'Set a starting weight'}
            </Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={{ fontFamily: F.cond, fontSize: 46, lineHeight: 48, color: downLb != null ? C.ok : C.mut }}>
              {downLb != null ? fmt(Math.abs(toDisp(downLb, U)), 1) : '—'}
              <Text style={{ fontFamily: F.condB, fontSize: 20, color: C.mut }}> {U}</Text>
            </Text>
            {downLb != null && U === 'lb' ? (
              <Text style={s.mut}>{fmt(Math.abs(downLb) / LB_PER_KG, 1)} kg</Text>
            ) : null}
          </View>
        </View>
        <View style={{ height: 1, backgroundColor: C.line, marginVertical: 12 }} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <HeroStat label="Current" value={currentLb != null ? `${fmt(toDisp(currentLb, U), 1)} ${U}` : '—'} />
          <HeroStat label="Goal" value={goalLb != null ? `${fmt(toDisp(goalLb, U), 1)} ${U}` : 'Not set'} align="center" />
          <HeroStat label="To go" value={toGoLb != null ? `${fmt(Math.abs(toDisp(toGoLb, U)), 1)} ${U}` : '—'} align="right" />
        </View>
      </View>

      {/* ---- goal progress bar ---- */}
      {pctToGoal != null ? (
        <Card style={{ borderLeftColor: GREENL }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
            <Text style={s.body}>Progress to goal</Text>
            <Text style={[s.body, { color: GREENL, fontWeight: '700' }]}>{Math.round(pctToGoal)}%</Text>
          </View>
          <View style={{ height: 10, backgroundColor: C.deep, borderRadius: 6, overflow: 'hidden' }}>
            <View style={{ width: `${pctToGoal}%`, height: 10, backgroundColor: GREENL }} />
          </View>
        </Card>
      ) : null}

      {/* ---- estimated BMI / BMR ---- */}
      {(() => {
        const need: string[] = [];
        if (calcLb == null) need.push('weight');
        if (!inches) need.push('height');
        const needBmr = [...need];
        if (!age) needBmr.push('birth year');
        if (!p?.sex) needBmr.push('sex');
        const miss = (arr: string[]) => `Add ${arr.join(', ')} in Setup`;
        return (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <MetricCard
              title="Estimated BMI"
              value={bmi != null ? fmt(bmi, 1) : '—'}
              sub={bmi != null ? bmiCategory(bmi)[0] : miss(need)}
              color={bmi != null ? bmiCategory(bmi)[1] : C.mut}
            />
            <MetricCard
              title="Estimated BMR"
              value={bmr != null ? `${Math.round(bmr)}` : '—'}
              sub={bmr != null ? 'cal/day at rest' : miss(needBmr)}
              color={C.pink}
            />
          </View>
        );
      })()}
      {maintain != null ? (
        <Card>
          <Text style={s.body}>
            Maintenance now: <Text style={{ color: C.ink, fontWeight: '700' }}>~{Math.round(maintain)} cal/day</Text> (before steps/workouts).
            This recalculates from your current weight at every weigh-in, so your targets drop as you do — that's what keeps the loss going instead of stalling.
            Steps and workouts you log add calories back in the Food tracker. Estimates, not medical advice.
          </Text>
        </Card>
      ) : null}

      {/* ---- deficit plans + projected goal date ---- */}
      {maintain != null && goalLb != null && toGoLb != null && toGoLb > 0 ? (
        <>
          <Label hint="tap to pick">Goal plan</Label>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <PlanCard rate={1} data={plan1} unit={U} picked={p?.planRate === 1} onPick={() => st.saveProfile({ planRate: p?.planRate === 1 ? null : 1, customCal: null })} />
            <PlanCard rate={2} data={plan2} unit={U} picked={p?.planRate === 2} onPick={() => st.saveProfile({ planRate: p?.planRate === 2 ? null : 2, customCal: null })} />
          </View>
          <CustomPlanCard
            cal={customCal} rate={customRate} date={customDate} unit={U} maintain={maintain}
            onSet={(v) => st.saveProfile({ customCal: v, planRate: null })}
            onClear={() => st.saveProfile({ customCal: null })}
          />

          {/* on-track tracker vs your real pace */}
          <Card style={{ borderLeftColor: GREENL }}>
            <Text style={s.sec}>YOUR PACE</Text>
            {pace == null ? (
              <Text style={s.body}>Log at least two weigh-ins a few days apart and I'll track your real weekly pace here.</Text>
            ) : pace >= 0 ? (
              <Text style={s.body}>You're up <Text style={{ color: C.bad, fontWeight: '700' }}>{fmt(toDisp(pace, U), 1)} {U}/wk</Text> lately. Stick to a plan's calorie target to start dropping.</Text>
            ) : (
              <>
                <Text style={s.body}>
                  Losing <Text style={{ color: C.ok, fontWeight: '700' }}>{fmt(toDisp(-pace, U), 1)} {U}/wk</Text>
                  {paceDate ? <> · goal around <Text style={{ color: C.ink, fontWeight: '700' }}>{projFmt(paceDate)}</Text></> : null}
                </Text>
                {activeRate && activeRate > 0 ? (() => {
                  const target = activeRate;
                  const actual = -pace;
                  const onTrack = actual >= target * 0.9;
                  const ahead = actual >= target * 1.1;
                  const targetCal = p?.planRate ? plan(p.planRate)?.target : customCal;
                  return (
                    <Text style={[s.body, { marginTop: 6, color: onTrack ? C.ok : C.warn, fontWeight: '700' }]}>
                      {ahead ? '▲ Ahead of' : onTrack ? '✓ On track for' : '▼ Behind'} your {fmt(toDisp(target, U), 1)} {U}/wk plan
                      {!onTrack && targetCal ? ` — aim for ~${Math.round(targetCal)} cal/day` : ''}
                    </Text>
                  );
                })() : <Text style={[s.mut, { marginTop: 4 }]}>Pick a plan above to see if you're on track.</Text>}
              </>
            )}
          </Card>
        </>
      ) : maintain != null && goalLb == null ? (
        <Card style={{ borderLeftColor: C.warn }}><Text style={s.body}>Set a goal weight in Setup to get calorie plans and a projected goal date.</Text></Card>
      ) : null}

      {/* ---- trend chart ---- */}
      {entries.length >= 2 ? <TrendChart entries={entries} unit={U} goalLb={goalLb} /> : null}

      <Btn title="＋  Log today's weight" kind="pink" onPress={() => setLogOpen(true)} style={{ marginTop: 4, marginBottom: 12 }} />

      {/* ---- history ---- */}
      {entries.length ? (
        <>
          <Label>History</Label>
          {entries.map((e, i) => {
            const prev = entries[i + 1];
            const diff = prev ? e.lb - prev.lb : 0;
            return (
              <View key={e.id} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: C.nav, padding: 12, marginBottom: 6 }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: C.ink, fontWeight: '700', fontSize: 16 }}>
                    {fmt(toDisp(e.lb, U), 1)} {U}
                    {prev ? (
                      <Text style={{ color: diff < 0 ? C.ok : diff > 0 ? C.bad : C.mut, fontWeight: '600' }}>
                        {'   '}
                        {diff === 0 ? '±0' : (diff < 0 ? '▼ ' : '▲ ') + fmt(Math.abs(toDisp(diff, U)), 1)}
                      </Text>
                    ) : null}
                  </Text>
                  <Text style={s.mut}>
                    {dateShort(e.at)}
                    {e.note ? ` · ${e.note}` : ''}
                  </Text>
                </View>
                <Pressable onPress={() => st.deleteWeight(e.id)} hitSlop={10} style={{ padding: 8 }}>
                  <Text style={{ color: C.bad, fontWeight: '700' }}>Delete</Text>
                </Pressable>
              </View>
            );
          })}
        </>
      ) : (
        <Card>
          <Text style={s.body}>No weigh-ins yet. Tap “Log today's weight” to start — your first entry sets your starting weight (you can change it in Setup).</Text>
        </Card>
      )}
      </>
      )}

      <LogSheet visible={logOpen} onClose={() => setLogOpen(false)} unit={U} last={currentLb} />
      <SetupSheet visible={setupOpen} onClose={() => setSetupOpen(false)} />
    </Screen>
  );
}

/* ---------- Progress tab: period summaries, breakdown, macro targets ---------- */

// Change from the earliest weigh-in inside a rolling window up to `now`.
function changeOver(entries: WeightEntry[], days: number): { change: number; from: number; span: number } | null {
  if (!entries.length) return null;
  const now = entries[0].at; // newest entry time
  const cur = entries[0].lb;
  const cutoff = now - days * 864e5;
  const inWin = entries.filter((e) => e.at >= cutoff); // newest-first
  if (inWin.length < 2) return null;
  const base = inWin[inWin.length - 1]; // oldest inside window
  const span = (now - base.at) / 864e5;
  if (span < 0.5) return null;
  return { change: cur - base.lb, from: base.lb, span };
}

// Bucket entries by day / week (Mon start) / month; newest-first list of {label, lb, at}.
function buckets(entries: WeightEntry[], mode: 'day' | 'week' | 'month') {
  const key = (t: number) => {
    const d = new Date(t);
    if (mode === 'day') return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    if (mode === 'month') return `${d.getFullYear()}-${d.getMonth()}`;
    const day = (d.getDay() + 6) % 7; // 0 = Monday
    const mon = new Date(d); mon.setDate(d.getDate() - day); mon.setHours(0, 0, 0, 0);
    return `w${mon.getFullYear()}-${mon.getMonth()}-${mon.getDate()}`;
  };
  const label = (t: number) => {
    const d = new Date(t);
    if (mode === 'month') return d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
    if (mode === 'week') {
      const day = (d.getDay() + 6) % 7;
      const mon = new Date(d); mon.setDate(d.getDate() - day);
      const sun = new Date(mon); sun.setDate(mon.getDate() + 6);
      return `${mon.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}–${sun.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
    }
    return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
  };
  // entries are newest-first; take the LATEST weigh-in in each bucket as its weight.
  const seen = new Map<string, { label: string; lb: number; at: number }>();
  for (const e of entries) {
    const k = key(e.at);
    if (!seen.has(k)) seen.set(k, { label: label(e.at), lb: e.lb, at: e.at });
  }
  return [...seen.values()].sort((a, b) => b.at - a.at);
}

// Science-based macro targets. Protein & fat are anchored to GOAL weight (or current
// if no goal) so they aren't inflated by body fat; carbs fill the rest. The per-lb
// protein/fat rates come from the chosen nutrition goal (works the same for any sex).
function macroPlan(targetCal: number, refLb: number, pPerLb = 0.9, fPerLb = 0.35) {
  const proteinG = Math.round(refLb * pPerLb);
  let fatG = Math.round(refLb * fPerLb);
  let carbCal = targetCal - proteinG * 4 - fatG * 9;
  if (carbCal < 0) { fatG = Math.max(Math.round((targetCal - proteinG * 4) / 9), 20); carbCal = targetCal - proteinG * 4 - fatG * 9; }
  const carbG = Math.max(0, Math.round(carbCal / 4));
  return { proteinG, carbG, fatG };
}

// Nutrition goals — each sets calories relative to maintenance and its own protein/fat rates.
type GoalDef = { id: string; label: string; factor: number; p: number; f: number; kind: 'deficit' | 'maintain' | 'surplus'; note: string };
const GOALS: GoalDef[] = [
  { id: 'cut2', label: 'Aggressive cut', factor: 0.72, p: 1.0, f: 0.3, kind: 'deficit', note: 'Fastest fat loss (~28% under maintenance). Hardest to stick to; keep protein high so you lose fat, not muscle.' },
  { id: 'cut', label: 'Lose fat, keep muscle', factor: 0.80, p: 0.9, f: 0.35, kind: 'deficit', note: 'Steady fat loss (~20% under maintenance) while protecting muscle. The balanced default.' },
  { id: 'recomp', label: 'Body recomp', factor: 1.0, p: 1.0, f: 0.3, kind: 'maintain', note: 'Eat at maintenance, train hard, very high protein — slowly lose fat and gain muscle at once. Great for newer lifters or higher body fat.' },
  { id: 'maintain', label: 'Maintain', factor: 1.0, p: 0.8, f: 0.35, kind: 'maintain', note: 'Hold your weight with balanced macros.' },
  { id: 'leanbulk', label: 'Lean bulk', factor: 1.10, p: 0.8, f: 0.3, kind: 'surplus', note: 'Small surplus (~10% over maintenance) to build muscle with minimal fat gain.' },
  { id: 'bulk', label: 'Bulk', factor: 1.20, p: 0.8, f: 0.3, kind: 'surplus', note: 'Bigger surplus (~20% over) for faster muscle and strength — expect some fat gain.' },
];

function ProgressTab({ entries, unit, currentLb, goalLb, macroCal, macros, goal, onSetGoal, onLog, onBuildMeals }: {
  entries: WeightEntry[]; unit: 'lb' | 'kg'; currentLb: number | null; goalLb: number | null; macroCal: number | null; macros: { proteinG: number; carbG: number; fatG: number } | null; goal: GoalDef; onSetGoal: (id: string) => void; onLog: () => void; onBuildMeals: (() => void) | null;
}) {
  const [mode, setMode] = useState<'day' | 'week' | 'month'>('week');
  const U = unit;
  const periods: [number, string][] = [[14, '14 days'], [30, '30 days'], [90, '90 days']];
  const list = useMemo(() => buckets(entries, mode), [entries, mode]);

  if (entries.length < 2) {
    return (
      <>
        <Card><Text style={s.body}>Log a few weigh-ins and your 14, 30 and 90-day progress, a daily/weekly/monthly breakdown, and macro targets will show up here.</Text></Card>
        <Btn title="＋  Log today's weight" kind="pink" onPress={onLog} style={{ marginTop: 8 }} />
      </>
    );
  }

  return (
    <>
      {/* period summary cards */}
      <Label>Progress</Label>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {periods.map(([d, lbl]) => {
          const r = changeOver(entries, d);
          const lost = r ? -r.change : null; // + = lost
          const perWk = r && r.span >= 1 ? (-r.change / r.span) * 7 : null;
          return (
            <View key={d} style={{ flex: 1, backgroundColor: C.nav, borderTopWidth: 3, borderTopColor: C.pink, padding: 12 }}>
              <Text style={{ fontFamily: F.condB, fontSize: 12, color: C.mut, letterSpacing: 1 }}>{lbl.toUpperCase()}</Text>
              {r == null ? (
                <Text style={[s.mut, { marginTop: 6 }]}>Not enough data</Text>
              ) : (
                <>
                  <Text style={{ fontFamily: F.cond, fontSize: 28, lineHeight: 30, marginTop: 4, color: lost! > 0 ? C.ok : lost! < 0 ? C.bad : C.mut }}>
                    {lost! > 0 ? '▼' : lost! < 0 ? '▲' : '±'}{fmt(Math.abs(toDisp(lost!, U)), 1)}
                    <Text style={{ fontFamily: F.condB, fontSize: 13, color: C.mut }}> {U}</Text>
                  </Text>
                  <Text style={s.mut}>{perWk != null ? `${fmt(Math.abs(toDisp(perWk, U)), 1)} ${U}/wk` : `over ${Math.round(r.span)}d`}</Text>
                </>
              )}
            </View>
          );
        })}
      </View>

      {/* breakdown list with day / week / month toggle */}
      <Label hint="your choice">Breakdown</Label>
      <Segmented value={mode} options={[['day', 'Daily'], ['week', 'Weekly'], ['month', 'Monthly']]} onChange={setMode} />
      <View style={{ marginTop: 8 }}>
        {list.map((b, i) => {
          const prev = list[i + 1];
          const diff = prev ? b.lb - prev.lb : null; // vs older bucket
          return (
            <View key={b.at} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: C.nav, padding: 12, marginBottom: 6 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: C.ink, fontWeight: '700', fontSize: 16 }}>{fmt(toDisp(b.lb, U), 1)} {U}</Text>
                <Text style={s.mut}>{b.label}</Text>
              </View>
              {diff != null ? (
                <Text style={{ color: diff < 0 ? C.ok : diff > 0 ? C.bad : C.mut, fontWeight: '700', fontSize: 15 }}>
                  {diff === 0 ? '±0' : (diff < 0 ? '▼ ' : '▲ ') + fmt(Math.abs(toDisp(diff, U)), 1) + ' ' + U}
                </Text>
              ) : <Text style={s.mut}>start</Text>}
            </View>
          );
        })}
      </View>

      {/* nutrition goal picker */}
      <Label hint="tap to switch">Nutrition goal</Label>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {GOALS.map((g) => (
          <Chip key={g.id} label={g.label} on={goal.id === g.id} onPress={() => onSetGoal(g.id)} />
        ))}
      </View>
      <Text style={[s.mut, { marginTop: 6 }]}>{goal.note}</Text>

      {/* science-based macro targets */}
      <Label>Suggested macros</Label>
      {macros == null ? (
        <Card style={{ borderLeftColor: C.warn }}>
          <Text style={s.body}>Add your height, birth year and sex in Setup (and a goal weight) so I can estimate your maintenance calories — then your protein / carb / fat targets for the {goal.label.toLowerCase()} goal appear here.</Text>
        </Card>
      ) : (
        <Card style={{ borderLeftColor: GREENL }}>
          <Text style={s.sec}>{goal.label.toUpperCase()} · ~{Math.round(macroCal!)} CAL/DAY · {goal.kind === 'deficit' ? 'DEFICIT' : goal.kind === 'surplus' ? 'SURPLUS' : 'MAINTENANCE'}</Text>
          <MacroRow label="Protein" g={macros.proteinG} cal={macros.proteinG * 4} tot={macroCal!} color={C.ok} />
          <MacroRow label="Carbs" g={macros.carbG} cal={macros.carbG * 4} tot={macroCal!} color={C.warn} />
          <MacroRow label="Fat" g={macros.fatG} cal={macros.fatG * 9} tot={macroCal!} color="#8ec5ff" />
          <Text style={[s.mut, { marginTop: 10 }]}>
            Protein ~{goal.p} g and fat ~{goal.f} g per lb of your goal weight; carbs fill the rest of the calorie target. Anchoring to goal weight (not current) keeps the protein target sensible at any body-fat level, and the same math works for any sex — calories come from your own maintenance estimate. Estimates, not medical advice.
          </Text>
          <MicroTargets cal={macroCal!} />
          {onBuildMeals ? (
            <Btn title="🍽  Build meals that fit these macros" kind="line" onPress={onBuildMeals} style={{ marginTop: 14 }} />
          ) : null}
        </Card>
      )}

      <Btn title="＋  Log today's weight" kind="pink" onPress={onLog} style={{ marginTop: 12, marginBottom: 12 }} />
    </>
  );
}

// Suggested daily micronutrient targets (adult general reference; same as the Food tracker).
const MICRO_TARGETS: { label: string; target: string; note?: string }[] = [
  { label: 'Fiber', target: '', note: '14 g per 1,000 cal' }, // filled from calories
  { label: 'Sodium', target: '≤ 2,300 mg', note: 'limit' },
  { label: 'Added sugar', target: '≤ 36 g', note: 'limit (lower is better on a cut)' },
  { label: 'Potassium', target: '3,400 mg' },
  { label: 'Calcium', target: '1,000 mg' },
  { label: 'Iron', target: '18 mg' },
  { label: 'Vitamin C', target: '90 mg' },
  { label: 'Vitamin D', target: '20 mcg' },
];
function MicroTargets({ cal }: { cal: number }) {
  const [open, setOpen] = useState(false);
  const fiberG = Math.round((cal / 1000) * 14);
  return (
    <View style={{ marginTop: 12 }}>
      <Pressable onPress={() => setOpen((v) => !v)} hitSlop={8}>
        <Text style={{ color: C.pink, fontFamily: F.bodyB, fontSize: 15 }}>{open ? '▴ Hide micronutrient targets' : '▾ Suggested micronutrients'}</Text>
      </Pressable>
      {open ? (
        <View style={{ marginTop: 10, borderTopWidth: 1, borderTopColor: C.line, paddingTop: 6 }}>
          {MICRO_TARGETS.map((m) => {
            const val = m.label === 'Fiber' ? `${fiberG} g` : m.target;
            return (
              <View key={m.label} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 7, borderBottomWidth: 1, borderBottomColor: C.line }}>
                <View style={{ flex: 1 }}>
                  <Text style={[s.body, { fontWeight: '700' }]}>{m.label}</Text>
                  {m.note ? <Text style={s.mut}>{m.note}</Text> : null}
                </View>
                <Text style={{ color: C.ink, fontFamily: F.condB, fontSize: 18 }}>{val}</Text>
              </View>
            );
          })}
          <Text style={[s.mut, { marginTop: 8 }]}>General adult reference values. Needs vary with age, sex and health — not medical advice. Track your daily intake against these in the Food tab.</Text>
        </View>
      ) : null}
    </View>
  );
}

function MacroRow({ label, g, cal, tot, color }: { label: string; g: number; cal: number; tot: number; color: string }) {
  const pct = tot > 0 ? Math.round((cal / tot) * 100) : 0;
  return (
    <View style={{ marginTop: 10 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
        <Text style={[s.body, { fontWeight: '700' }]}>{label}</Text>
        <Text style={s.body}><Text style={{ color, fontWeight: '700' }}>{g} g</Text> <Text style={s.mut}>· {cal} cal · {pct}%</Text></Text>
      </View>
      <View style={{ height: 8, backgroundColor: C.deep, borderRadius: 5, overflow: 'hidden' }}>
        <View style={{ width: `${Math.min(100, pct)}%`, height: 8, backgroundColor: color }} />
      </View>
    </View>
  );
}

/* ---------- Meal / diet planner ---------- */
const MACRO_COL: Record<Cat, string> = { protein: C.ok, carb: C.warn, fat: '#8ec5ff', veg: '#7fd8a6' };

function RecipeLibraryView({ onAdd, onSave }: { onAdd: (r: Recipe, i: number) => void; onSave: (r: Recipe) => void }) {
  const [tag, setTag] = useState<string>('All');
  const [order, setOrder] = useState<number[]>(() => RECIPE_LIBRARY.map((_, i) => i));
  const tags = ['All', ...Array.from(new Set(RECIPE_LIBRARY.map((r) => r.tag)))];
  const shuffle = () => setOrder((prev) => [...prev].sort(() => Math.random() - 0.5));
  const list = order.map((i) => RECIPE_LIBRARY[i]).filter((r) => tag === 'All' || r.tag === tag);
  const mealIdxByTime = () => { const h = new Date().getHours(); return h < 11 ? 0 : h < 16 ? 1 : h < 21 ? 2 : 3; };

  return (
    <>
      <Text style={[s.mut, { marginBottom: 8 }]}>High-protein recipes built into the app — scroll or shuffle. Ingredients and macros are included; steps are written for this app. Not medical advice.</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
        {tags.map((t) => <Chip key={t} label={t} on={tag === t} onPress={() => setTag(t)} />)}
      </View>
      <Btn title="🔀  Shuffle recipes" kind="pink" onPress={shuffle} style={{ marginBottom: 10 }} />

      {list.map((r) => {
        const rating = r.rating ?? LIB_RATING[r.id] ?? 'Solid pick';
        return (
          <View key={r.id} style={{ backgroundColor: C.nav, marginBottom: 10, borderLeftWidth: 3, borderLeftColor: C.pink }}>
            {/* illustrated header (no scraped photos) */}
            <View style={{ backgroundColor: C.deep, paddingVertical: 16, alignItems: 'center' }}>
              <Text style={{ fontSize: 44 }}>{r.emoji}</Text>
            </View>
            <View style={{ padding: 14 }}>
              <Text style={{ color: C.ink, fontFamily: F.cond, fontSize: 22 }}>{r.name}</Text>
              <Text style={{ color: C.pink, fontFamily: F.bodyB, fontSize: 14, marginTop: 2 }}>★ {rating}</Text>
              <Text style={[s.mut, { marginTop: 2 }]}>{r.tag} · {r.minutes} min · {r.kcal} cal · P{r.p} · C{r.c} · F{r.f} · fiber {r.fiber}g</Text>

              <Text style={{ color: C.ink, fontFamily: F.condB, fontSize: 13, letterSpacing: 1, marginTop: 10, marginBottom: 4 }}>INGREDIENTS</Text>
              {r.ingredients.map((ing, j) => <Text key={j} style={s.body}>• {ing}</Text>)}

              <Text style={{ color: C.ink, fontFamily: F.condB, fontSize: 13, letterSpacing: 1, marginTop: 10, marginBottom: 4 }}>STEPS</Text>
              {r.steps.map((st2, j) => <Text key={j} style={[s.mut, { marginBottom: 3 }]}>{j + 1}. {st2}</Text>)}

              {r.tiktok ? (
                <Pressable onPress={() => Linking.openURL(`https://www.tiktok.com/search?q=${encodeURIComponent(r.tiktok!)}`)} style={{ marginTop: 10 }}>
                  <Text style={{ color: '#8ec5ff', fontFamily: F.bodyB, fontSize: 15 }}>▶ Watch it made on TikTok</Text>
                </Pressable>
              ) : null}

              <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                <Btn title="＋ Add to today" kind="pink" small onPress={() => onAdd(libToRecipe(r), mealIdxByTime())} style={{ flex: 1 }} />
                <Btn title="♥ Save" kind="line" small onPress={() => onSave(libToRecipe(r))} style={{ flex: 1 }} />
              </View>
            </View>
          </View>
        );
      })}
    </>
  );
}

function MealPlanScreen({ onBack, target, cal, picks, mealCount, eaten, onSavePicks, onSaveCount, onAddMeal, onSaveRecipe }: {
  onBack: () => void;
  target: { proteinG: number; carbG: number; fatG: number } | null;
  cal: number | null;
  picks: string[];
  mealCount: number;
  eaten: { cal: number; p: number; c: number; f: number };
  onSavePicks: (ids: string[]) => void;
  onSaveCount: (n: number) => void;
  onAddMeal: (r: Recipe, i: number) => void;
  onSaveRecipe: (r: Recipe) => void;
}) {
  const [sel, setSel] = useState<string[]>(picks);
  const [nMeals, setNMeals] = useState(Math.max(1, Math.min(6, mealCount || 3)));
  const [seeds, setSeeds] = useState<number[]>(() => Array.from({ length: 6 }, (_, i) => i));
  const [swapsOpen, setSwapsOpen] = useState(false);
  const [mode, setMode] = useState<'day' | 'left'>('day');

  const toggle = (id: string) => {
    const next = sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id];
    setSel(next);
    onSavePicks(next);
  };
  const setCount = (n: number) => { setNMeals(n); onSaveCount(n); };
  const regenAll = () => setSeeds((prev) => prev.map(() => Math.floor(Math.random() * 100000)));
  const regenOne = (i: number) => setSeeds((prev) => prev.map((v, j) => (j === i ? v + 1 + Math.floor(Math.random() * 7) : v)));

  const dayTgt = target ? { p: target.proteinG, c: target.carbG, f: target.fatG } : null;
  // "Fit calories left" uses your pre-exercise target minus what you've already eaten today.
  const leftTgt = dayTgt ? { p: Math.max(0, Math.round(dayTgt.p - eaten.p)), c: Math.max(0, Math.round(dayTgt.c - eaten.c)), f: Math.max(0, Math.round(dayTgt.f - eaten.f)) } : null;
  const leftCal = cal != null ? Math.max(0, Math.round(cal - eaten.cal)) : null;
  const tgt = mode === 'left' ? leftTgt : dayTgt;
  const useCal = mode === 'left' ? leftCal : cal;
  // In "left" mode, default to one upcoming meal; in day mode, the chosen count.
  const splitN = mode === 'left' ? Math.min(nMeals, 2) : nMeals;
  // Build each meal independently so one can be re-rolled without touching the others.
  const plan = useMemo(() => {
    if (!tgt || tgt.p + tgt.c + tgt.f <= 0) return null;
    const per = { p: tgt.p / splitN, c: tgt.c / splitN, f: tgt.f / splitN };
    const meals = Array.from({ length: splitN }, (_, i) => buildOneMeal(per, sel, seeds[i] ?? i)).filter(Boolean) as Recipe[];
    if (!meals.length) return null;
    const totals = meals.reduce((a, m) => ({ cal: a.cal + m.macros.cal, p: a.p + m.macros.p, c: a.c + m.macros.c, f: a.f + m.macros.f, fiber: a.fiber + m.macros.fiber }), { cal: 0, p: 0, c: 0, f: 0, fiber: 0 });
    return { meals, totals };
  }, [tgt?.p, tgt?.c, tgt?.f, sel, splitN, seeds]);
  const cats: Cat[] = ['protein', 'carb', 'veg', 'fat'];
  const [view, setView] = useState<'planner' | 'library'>('planner');

  return (
    <Screen title="Meal plan" onBack={onBack}>
      {/* planner vs recipe library */}
      <View style={{ marginBottom: 10 }}>
        <Segmented value={view} options={[['planner', 'Macro planner'], ['library', 'Recipe library']]} onChange={setView} />
      </View>

      {view === 'library' ? (
        <RecipeLibraryView onAdd={onAddMeal} onSave={onSaveRecipe} />
      ) : dayTgt == null ? (
        <Card style={{ borderLeftColor: C.warn }}>
          <Text style={s.body}>Set a goal weight and pick a calorie plan in the Weight → Overview tab first. Then I can build meals that hit your protein, carb and fat targets. (The Recipe library above works without a target.)</Text>
        </Card>
      ) : (
        <>
          {/* mode toggle */}
          <Segmented value={mode} options={[['day', 'Full day'], ['left', 'Fit calories left']]} onChange={setMode} />

          <Card style={{ borderLeftColor: C.pink, marginTop: 10 }}>
            {mode === 'left' ? (
              <>
                <Text style={s.sec}>CALORIES LEFT TODAY · ~{Math.round(useCal ?? 0)} CAL</Text>
                <Text style={s.mut}>Eaten {Math.round(eaten.cal)} of {Math.round(cal!)} (before exercise). Macros left:</Text>
                <Text style={[s.body, { marginTop: 4 }]}>
                  <Text style={{ color: C.ok, fontWeight: '700' }}>{tgt!.p}g protein</Text> · <Text style={{ color: C.warn, fontWeight: '700' }}>{tgt!.c}g carbs</Text> · <Text style={{ color: '#8ec5ff', fontWeight: '700' }}>{tgt!.f}g fat</Text>
                </Text>
              </>
            ) : (
              <>
                <Text style={s.sec}>YOUR TARGET · ~{Math.round(cal!)} CAL</Text>
                <Text style={s.body}>
                  <Text style={{ color: C.ok, fontWeight: '700' }}>{dayTgt.p}g protein</Text> · <Text style={{ color: C.warn, fontWeight: '700' }}>{dayTgt.c}g carbs</Text> · <Text style={{ color: '#8ec5ff', fontWeight: '700' }}>{dayTgt.f}g fat</Text>
                </Text>
              </>
            )}
          </Card>

          {/* meals per day */}
          <Label>{mode === 'left' ? 'Meals left to eat' : 'Meals per day'}</Label>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {[1, 2, 3, 4, 5].map((n) => (
              <Pressable key={n} onPress={() => setCount(n)} style={{ flex: 1, height: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: nMeals === n ? C.pink : C.nav, borderWidth: 1, borderColor: nMeals === n ? C.pink : C.line }}>
                <Text style={{ color: nMeals === n ? C.deep : C.ink, fontFamily: F.condB, fontSize: 18 }}>{n}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={[s.mut, { marginTop: 6 }]}>
            {mode === 'left'
              ? `Fits what's left into your next ${splitN} meal${splitN > 1 ? 's' : ''}. Log food in the Food tab and come back — suggestions shrink as your day fills up.`
              : `Your macros are split across ${nMeals} meal${nMeals > 1 ? 's' : ''} a day — same daily total, bigger or smaller plates.`}
          </Text>

          {/* preference pickers */}
          <Label hint="tap to include — avoids the rest">Foods you like</Label>
          {cats.map((cat) => (
            <View key={cat} style={{ marginBottom: 8 }}>
              <Text style={{ color: MACRO_COL[cat], fontFamily: F.condB, fontSize: 13, letterSpacing: 1, marginBottom: 6 }}>{catLabel[cat].toUpperCase()}</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {CATALOG.filter((f) => f.cat === cat).map((f) => (
                  <Chip key={f.id} label={f.name} on={sel.includes(f.id)} onPress={() => toggle(f.id)} />
                ))}
              </View>
            </View>
          ))}

          <Btn title="🔀  Generate recipes" kind="pink" onPress={regenAll} style={{ marginTop: 10 }} />

          {/* recipes */}
          {plan && plan.meals.length ? (
            <>
              <Label>{mode === 'left' ? (splitN > 1 ? `Your next ${splitN} meals` : 'Your next meal') : `Your ${nMeals}-meal day`}</Label>
              {plan.meals.map((m, i) => (
                <View key={i} style={{ backgroundColor: C.nav, padding: 14, marginBottom: 8, borderLeftWidth: 3, borderLeftColor: C.pink }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 2 }}>
                    <Text style={{ color: C.ink, fontFamily: F.cond, fontSize: 22, flex: 1 }}>{m.emoji} {m.name}</Text>
                    <Pressable onPress={() => regenOne(i)} hitSlop={8} style={{ paddingHorizontal: 8, paddingVertical: 2 }}>
                      <Text style={{ color: C.pink, fontFamily: F.bodyB, fontSize: 14 }}>🔄 Swap</Text>
                    </Pressable>
                  </View>
                  <Text style={[s.mut, { marginBottom: 8 }]}>Meal {i + 1} · {Math.round(m.macros.cal)} cal · P{Math.round(m.macros.p)} · C{Math.round(m.macros.c)} · F{Math.round(m.macros.f)}</Text>
                  {m.ingredients.map((it) => (
                    <View key={it.food.id} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 }}>
                      <Text style={[s.body, { flex: 1 }]}>• {niceName(it.food)}</Text>
                      <Text style={{ color: C.ink, fontFamily: F.bodyB, fontSize: 15 }}>{amount(it)}</Text>
                    </View>
                  ))}
                  <View style={{ height: 1, backgroundColor: C.line, marginVertical: 8 }} />
                  {m.steps.map((st2, j) => (
                    <Text key={j} style={[s.mut, { marginBottom: 3 }]}>{j + 1}. {st2}</Text>
                  ))}
                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                    <Btn title="＋ Add to today" kind="pink" small onPress={() => onAddMeal(m, i)} style={{ flex: 1 }} />
                    <Btn title="♥ Save" kind="line" small onPress={() => onSaveRecipe(m)} style={{ flex: 1 }} />
                  </View>
                </View>
              ))}

              {/* totals vs target */}
              <Card style={{ borderLeftColor: GREENL }}>
                <Text style={s.sec}>{mode === 'left' ? 'FITS INTO CALORIES LEFT' : 'DAY TOTAL vs TARGET'}</Text>
                <FitRow label="Calories" v={plan.totals.cal} t={useCal!} unit="" />
                <FitRow label="Protein" v={plan.totals.p} t={tgt!.p} unit="g" color={C.ok} />
                <FitRow label="Carbs" v={plan.totals.c} t={tgt!.c} unit="g" color={C.warn} />
                <FitRow label="Fat" v={plan.totals.f} t={tgt!.f} unit="g" color="#8ec5ff" />
                <Text style={[s.mut, { marginTop: 8 }]}>Fiber ≈ {Math.round(plan.totals.fiber)} g. Amounts are rounded, so totals land close to — not exactly on — target. Tweak a food or regenerate to shift the mix. Not medical advice.</Text>
              </Card>

              {/* high-protein swaps */}
              <Pressable onPress={() => setSwapsOpen((v) => !v)} hitSlop={8} style={{ marginTop: 14 }}>
                <Text style={{ color: C.pink, fontFamily: F.bodyB, fontSize: 15 }}>{swapsOpen ? '▴ Hide healthy swaps' : '▾ Healthy high-protein swaps'}</Text>
              </Pressable>
              {swapsOpen ? (
                <View style={{ marginTop: 8, marginBottom: 12 }}>
                  {SWAPS.map((sw, i) => (
                    <View key={i} style={{ backgroundColor: C.nav, padding: 10, marginBottom: 4 }}>
                      <Text style={s.body}><Text style={s.mut}>{sw.from}</Text>  →  <Text style={{ color: C.ok, fontWeight: '700' }}>{sw.to}</Text></Text>
                      <Text style={s.mut}>{sw.why}</Text>
                    </View>
                  ))}
                </View>
              ) : null}
            </>
          ) : mode === 'left' && (useCal ?? 0) < 120 ? (
            <Card style={{ borderLeftColor: GREENL }}><Text style={s.body}>You're basically at your calorie budget for today ({Math.round(eaten.cal)} of {Math.round(cal!)} eaten, before exercise). If you're still hungry, keep it to a light high-protein snack like Greek yogurt or a little lean protein.</Text></Card>
          ) : (
            <Card style={{ borderLeftColor: C.warn }}><Text style={s.body}>Pick at least one protein and one carb above, then generate.</Text></Card>
          )}
        </>
      )}
    </Screen>
  );
}

function FitRow({ label, v, t, unit, color }: { label: string; v: number; t: number; unit: string; color?: string }) {
  const diff = Math.round(v - t);
  const close = Math.abs(diff) <= Math.max(5, t * 0.08);
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 }}>
      <Text style={[s.body, { color: color ?? C.ink, fontWeight: '700' }]}>{label}</Text>
      <Text style={s.body}>
        {Math.round(v)}{unit} <Text style={s.mut}>/ {Math.round(t)}{unit}</Text>{'  '}
        <Text style={{ color: close ? C.ok : C.warn, fontWeight: '700' }}>{diff === 0 ? '✓' : (diff > 0 ? '+' : '') + diff + unit}</Text>
      </Text>
    </View>
  );
}

function HeroStat({ label, value, align = 'left' }: { label: string; value: string; align?: 'left' | 'center' | 'right' }) {
  return (
    <View style={{ alignItems: align === 'center' ? 'center' : align === 'right' ? 'flex-end' : 'flex-start' }}>
      <Text style={{ color: C.mut, fontSize: 11, fontFamily: F.condB, letterSpacing: 1 }}>{label.toUpperCase()}</Text>
      <Text style={{ color: C.ink, fontSize: 18, fontFamily: F.condB, marginTop: 2 }}>{value}</Text>
    </View>
  );
}

function CustomPlanCard({ cal, rate, date, unit, maintain, onSet, onClear }: {
  cal: number | null; rate: number | null; date: Date | null; unit: 'lb' | 'kg'; maintain: number | null;
  onSet: (v: number) => void; onClear: () => void;
}) {
  const [editing, setEditing] = useState(cal == null);
  const [v, setV] = useState(cal != null ? String(cal) : '');
  React.useEffect(() => { setV(cal != null ? String(cal) : ''); setEditing(cal == null); }, [cal]);
  const picked = cal != null;
  const gaining = rate != null && rate < 0;
  return (
    <View style={{ backgroundColor: C.nav, borderWidth: 2, borderColor: picked ? C.pink : C.line, padding: 12, marginBottom: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Text style={{ color: picked ? C.pink : C.mut, fontSize: 11, fontFamily: F.condB, letterSpacing: 1, flex: 1 }}>CUSTOM — VISUALIZE (NO SAFETY FLOOR){picked ? '  ✓' : ''}</Text>
        {picked ? <Pressable onPress={onClear}><Text style={{ color: C.mut, fontFamily: F.condB }}>CLEAR</Text></Pressable> : null}
      </View>
      {editing ? (
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 8, alignItems: 'center' }}>
          <Field value={v} onChangeText={setV} keyboardType="number-pad" placeholder="e.g. 900" style={{ flex: 1 }} />
          <Text style={s.mut}>cal/day</Text>
          <Btn title="Set" kind="pink" onPress={() => { const n = parseInt(v.replace(/[^0-9]/g, ''), 10); if (!isNaN(n) && n > 0) onSet(n); }} />
        </View>
      ) : (
        <Pressable onPress={() => setEditing(true)} style={{ marginTop: 6 }}>
          <Text style={{ color: C.ink, fontSize: 26, fontFamily: F.cond }}>{cal}<Text style={{ fontSize: 13, color: C.mut }}> cal/day  ·  tap to change</Text></Text>
          {rate != null ? (
            <Text style={[s.mut, { marginTop: 2 }]}>
              {gaining
                ? <>that's a surplus → gaining ~{fmt(Math.abs(toDisp(rate, unit)), 1)} {unit}/wk</>
                : <>≈ {fmt(toDisp(rate, unit), 1)} {unit}/wk{date ? ` · goal ~${projFmt(date)}` : ''}</>}
            </Text>
          ) : null}
          {!gaining && maintain != null && cal != null && cal < (p4Floor()) ? <Text style={{ color: C.bad, fontSize: 11, marginTop: 2 }}>⚠ very low — visualization only, not a safe intake</Text> : null}
        </Pressable>
      )}
    </View>
  );
}
const p4Floor = () => 1200;

function PlanCard({ rate, data, unit, picked, onPick }: {
  rate: number; data: { target: number; realLoss: number; date: Date | null; floored: boolean } | null; unit: 'lb' | 'kg'; picked: boolean; onPick: () => void;
}) {
  return (
    <Pressable onPress={onPick} style={{ flex: 1, backgroundColor: C.nav, borderWidth: 2, borderColor: picked ? C.pink : C.line, padding: 12, marginBottom: 10 }}>
      <Text style={{ color: picked ? C.pink : C.mut, fontSize: 11, fontFamily: F.condB, letterSpacing: 1 }}>
        {fmt(toDisp(rate, unit), unit === 'kg' ? 1 : 0)} {unit}/WEEK{picked ? '  ✓' : ''}
      </Text>
      <Text style={{ color: C.ink, fontSize: 26, fontFamily: F.cond, marginTop: 2 }}>{data ? data.target : '—'}<Text style={{ fontSize: 13, color: C.mut }}> cal/day</Text></Text>
      <Text style={[s.mut, { marginTop: 2 }]}>{data?.date ? `Goal ~${projFmt(data.date)}` : '—'}</Text>
      {data?.floored ? <Text style={{ color: C.warn, fontSize: 11, marginTop: 2 }}>floored for safety</Text> : null}
    </Pressable>
  );
}

function MetricCard({ title, value, sub, color }: { title: string; value: string; sub: string; color: string }) {
  return (
    <View style={{ flex: 1, backgroundColor: C.nav, borderLeftWidth: 4, borderLeftColor: color, padding: 12, marginBottom: 10 }}>
      <Text style={{ color: C.mut, fontSize: 11, fontWeight: '800', letterSpacing: 1 }}>{title.toUpperCase()}</Text>
      <Text style={{ color: C.ink, fontSize: 28, fontWeight: '900', marginTop: 2 }}>{value}</Text>
      <Text style={{ color, fontSize: 12, fontWeight: '600', marginTop: 2 }}>{sub}</Text>
    </View>
  );
}

/* ---------- simple weight-over-time line chart ---------- */
function TrendChart({ entries, unit, goalLb }: { entries: WeightEntry[]; unit: 'lb' | 'kg'; goalLb: number | null }) {
  const W = 320;
  const H = 140;
  const padL = 8;
  const padR = 8;
  const padT = 12;
  const padB = 12;
  // oldest -> newest for left-to-right plotting
  const pts = [...entries].reverse();
  const vals = pts.map((e) => toDisp(e.lb, unit));
  const times = pts.map((e) => e.at);
  let lo = Math.min(...vals, ...(goalLb != null ? [toDisp(goalLb, unit)] : []));
  let hi = Math.max(...vals, ...(goalLb != null ? [toDisp(goalLb, unit)] : []));
  if (lo === hi) { lo -= 1; hi += 1; }
  const pad = (hi - lo) * 0.1;
  lo -= pad; hi += pad;
  const t0 = times[0];
  const t1 = times[times.length - 1] || t0 + 1;
  const x = (t: number) => padL + ((t - t0) / (t1 - t0 || 1)) * (W - padL - padR);
  const y = (v: number) => padT + (1 - (v - lo) / (hi - lo)) * (H - padT - padB);
  const poly = pts.map((e, i) => `${x(times[i])},${y(vals[i])}`).join(' ');

  return (
    <Card style={{ borderLeftColor: GREENL }}>
      <Label>Trend</Label>
      <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`}>
        {goalLb != null ? (
          <>
            <Line x1={padL} y1={y(toDisp(goalLb, unit))} x2={W - padR} y2={y(toDisp(goalLb, unit))} stroke={GREENL} strokeWidth={1} strokeDasharray="4 4" />
            <SvgText x={W - padR} y={y(toDisp(goalLb, unit)) - 3} fill={GREENL} fontSize={9} textAnchor="end">goal</SvgText>
          </>
        ) : null}
        <Polyline points={poly} fill="none" stroke={C.pink} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
        {pts.map((e, i) => (
          <Circle key={e.id} cx={x(times[i])} cy={y(vals[i])} r={i === pts.length - 1 ? 4 : 2.5} fill={i === pts.length - 1 ? C.pink : C.ink} />
        ))}
      </Svg>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={s.mut}>{dateShort(t0)}</Text>
        <Text style={s.mut}>{dateShort(t1)}</Text>
      </View>
    </Card>
  );
}

/* ---------- log a weigh-in ---------- */
function LogSheet({ visible, onClose, unit, last }: { visible: boolean; onClose: () => void; unit: 'lb' | 'kg'; last: number | null }) {
  const st = useStore();
  const [v, setV] = useState('');
  const [note, setNote] = useState('');
  React.useEffect(() => { if (visible) { setV(last != null ? String(Math.round(toDisp(last, unit) * 10) / 10) : ''); setNote(''); } }, [visible]);

  const save = async () => {
    const n = parseFloat(v.replace(',', '.'));
    if (isNaN(n) || n <= 0) return;
    await st.addWeight(toLb(n, unit), note.trim() || undefined);
    onClose();
  };

  return (
    <Sheet visible={visible} onClose={onClose} eyebrow="Weigh-in" title="Log your weight">
      <Label>{`Weight (${unit})`}</Label>
      <Field value={v} onChangeText={setV} keyboardType="decimal-pad" placeholder={unit === 'kg' ? 'e.g. 92.5' : 'e.g. 204.0'} autoFocus />
      <Label>Note (optional)</Label>
      <Field value={note} onChangeText={setNote} placeholder="morning, after gym…" />
      <Btn title="Save weigh-in" kind="pink" onPress={save} style={{ marginTop: 12 }} />
    </Sheet>
  );
}

/* ---------- setup: start, goal, height, year, sex, unit ---------- */
function SetupSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const st = useStore();
  const p = st.profile;
  const unit: 'lb' | 'kg' = p?.unit === 'kg' ? 'kg' : 'lb';
  const [unitSel, setUnitSel] = useState<'lb' | 'kg'>(unit);
  const [start, setStart] = useState('');
  const [goal, setGoal] = useState('');
  const [ft, setFt] = useState('');
  const [inch, setInch] = useState('');
  const [cm, setCm] = useState('');
  const [year, setYear] = useState('');
  const [sex, setSex] = useState<'m' | 'f' | ''>('');
  const [hide, setHide] = useState(false);
  const [act, setAct] = useState('1.375');

  React.useEffect(() => {
    if (!visible || !p) return;
    const u: 'lb' | 'kg' = p.unit === 'kg' ? 'kg' : 'lb';
    setUnitSel(u);
    setHide(!!p.hideWeight);
    setAct(String(p.activity ?? 1.375));
    setStart(p.startWeight != null ? String(Math.round(toDisp(p.startWeight, u) * 10) / 10) : '');
    setGoal(p.goalWeight != null ? String(Math.round(toDisp(p.goalWeight, u) * 10) / 10) : '');
    if (p.heightIn) {
      setFt(String(Math.floor(p.heightIn / 12)));
      setInch(String(Math.round(p.heightIn % 12)));
      setCm(String(Math.round(p.heightIn * 2.54)));
    } else { setFt(''); setInch(''); setCm(''); }
    setYear(p.birthYear ? String(p.birthYear) : '');
    setSex(p.sex === 'm' || p.sex === 'f' ? p.sex : '');
  }, [visible]);

  const save = async () => {
    const num = (x: string) => { const n = parseFloat(x.replace(',', '.')); return isNaN(n) ? null : n; };
    const sLb = num(start); const gLb = num(goal);
    let heightIn: number | null = null;
    if (unitSel === 'kg') { const c = num(cm); if (c) heightIn = c / 2.54; }
    else { const f = num(ft) || 0; const ii = num(inch) || 0; if (f || ii) heightIn = f * 12 + ii; }
    const yr = num(year);
    await st.saveProfile({
      unit: unitSel,
      startWeight: sLb != null ? toLb(sLb, unitSel) : null,
      goalWeight: gLb != null ? toLb(gLb, unitSel) : null,
      heightIn,
      birthYear: yr != null && yr > 1900 && yr < new Date().getFullYear() ? Math.round(yr) : null,
      sex: sex || null,
      hideWeight: hide,
      activity: parseFloat(act) > 0 ? parseFloat(act) : 1.375,
    });
    onClose();
  };

  return (
    <Sheet visible={visible} onClose={onClose} eyebrow="Weight" title="Setup" lead="Used for your totals, BMI and BMR. All private to you.">
      <Label>Units</Label>
      <Segmented value={unitSel} options={[['lb', 'Pounds'], ['kg', 'Kilograms']]} onChange={setUnitSel} />

      <Label>{`Starting weight (${unitSel})`}</Label>
      <Field value={start} onChangeText={setStart} keyboardType="decimal-pad" placeholder="where you began" />

      <Label>{`Goal weight (${unitSel})`}</Label>
      <Field value={goal} onChangeText={setGoal} keyboardType="decimal-pad" placeholder="target" />

      <Label hint="for BMI & BMR">Height</Label>
      {unitSel === 'kg' ? (
        <Field value={cm} onChangeText={setCm} keyboardType="decimal-pad" placeholder="cm" />
      ) : (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}><Field value={ft} onChangeText={setFt} keyboardType="number-pad" placeholder="feet" /></View>
          <View style={{ flex: 1 }}><Field value={inch} onChangeText={setInch} keyboardType="number-pad" placeholder="inches" /></View>
        </View>
      )}

      <Label hint="for BMR">Birth year</Label>
      <Field value={year} onChangeText={setYear} keyboardType="number-pad" placeholder="e.g. 1990" />

      <Label hint="for BMR">Sex</Label>
      <Segmented value={sex || 'm'} options={[['m', 'Male'], ['f', 'Female']]} onChange={setSex} />

      <Label hint="baseline before steps/workouts">Activity level</Label>
      <Segmented value={act === '0' ? '1.375' : act} options={[['1.2', 'Low'], ['1.375', 'Light'], ['1.55', 'Moderate'], ['1.725', 'High']]} onChange={setAct} />
      <Text style={[s.mut, { marginTop: 4 }]}>Your everyday baseline: Low = desk job, Light = some walking, Moderate = on your feet a lot, High = very active job. Steps and workouts are added on top automatically.</Text>

      <Pressable onPress={() => setHide((v) => !v)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.nav, padding: 12, marginTop: 14 }}>
        <View style={{ width: 46, height: 28, borderRadius: 14, padding: 3, backgroundColor: hide ? C.bad : C.deep, justifyContent: 'center' }}>
          <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: '#fff', alignSelf: hide ? 'flex-end' : 'flex-start' }} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: C.ink, fontWeight: '700' }}>Hide my weight from leaderboards</Text>
          <Text style={s.mut}>By default the group sees your weight, loss and per-pound lifts. Turn this on to keep your weight private — you won't appear on the weight or strength-to-weight boards.</Text>
        </View>
      </Pressable>

      <Btn title="Save" kind="pink" onPress={save} style={{ marginTop: 14 }} />
    </Sheet>
  );
}
