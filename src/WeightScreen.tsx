import React, { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Circle, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { useStore } from './store';
import { C } from './theme';
import { WeightEntry } from './types';
import { Btn, Card, Field, Label, Screen, Segmented, Sheet, s } from './ui';

const GREEN = '#1f6b47';
const GREENL = '#2e9c67';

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

export function WeightScreen({ onBack }: { onBack: () => void }) {
  const st = useStore();
  const p = st.profile;
  const unit: 'lb' | 'kg' = p?.unit === 'kg' ? 'kg' : 'lb';
  const U = unit;

  const [logOpen, setLogOpen] = useState(false);
  const [setupOpen, setSetupOpen] = useState(false);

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

  // BMI / BMR need height (and birth year + sex for BMR).
  const inches = p?.heightIn ?? null;
  const bmi = currentLb != null && inches ? (703 * currentLb) / (inches * inches) : null;
  const age = p?.birthYear ? new Date().getFullYear() - p.birthYear : null;
  let bmr: number | null = null;
  if (currentLb != null && inches && age && p?.sex) {
    const kg = currentLb / LB_PER_KG;
    const cm = inches * 2.54;
    bmr = 10 * kg + 6.25 * cm - 5 * age + (p.sex === 'm' ? 5 : -161);
  }
  const maintain = bmr != null ? bmr * 1.2 : null; // sedentary estimate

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
      {/* ---- hero stat card (styled like the progress overlay) ---- */}
      <View style={{ borderRadius: 14, overflow: 'hidden', marginBottom: 12, borderWidth: 1, borderColor: C.line }}>
        <View style={{ backgroundColor: GREEN, paddingVertical: 10, alignItems: 'center' }}>
          <Text style={{ color: '#fff', fontWeight: '800', letterSpacing: 1 }}>
            {entries[0] ? dateLong(entries[0].at) : dateLong(Date.now())}
          </Text>
        </View>
        <View style={{ backgroundColor: '#f6f4ec', padding: 16 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <View>
              <Text style={{ color: '#2b3a33', fontWeight: '800', fontSize: 16, letterSpacing: 1 }}>DOWN SO FAR</Text>
              <Text style={{ color: '#6b7a72', marginTop: 2 }}>
                {startLb != null ? `Started at ${fmt(toDisp(startLb, U), 1)} ${U}` : 'Set a starting weight'}
              </Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={{ color: GREEN, fontWeight: '900', fontSize: 44, lineHeight: 46 }}>
                {downLb != null ? fmt(Math.abs(toDisp(downLb, U)), 1) : '—'}
                <Text style={{ fontSize: 20, fontWeight: '800' }}> {U}</Text>
              </Text>
              {downLb != null && U === 'lb' ? (
                <Text style={{ color: '#6b7a72' }}>{fmt(Math.abs(downLb) / LB_PER_KG, 1)} kg</Text>
              ) : null}
            </View>
          </View>
          <View style={{ height: 1, backgroundColor: '#d9d4c4', marginVertical: 12 }} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <HeroStat label="Current" value={currentLb != null ? `${fmt(toDisp(currentLb, U), 1)} ${U}` : '—'} />
            <HeroStat label="Goal" value={goalLb != null ? `${fmt(toDisp(goalLb, U), 1)} ${U}` : 'Not set'} />
            <HeroStat label="To go" value={toGoLb != null ? `${fmt(Math.abs(toDisp(toGoLb, U)), 1)} ${U}` : '—'} />
          </View>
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
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <MetricCard
          title="Estimated BMI"
          value={bmi != null ? fmt(bmi, 1) : '—'}
          sub={bmi != null ? bmiCategory(bmi)[0] : 'Add your height in Setup'}
          color={bmi != null ? bmiCategory(bmi)[1] : C.mut}
        />
        <MetricCard
          title="Estimated BMR"
          value={bmr != null ? `${Math.round(bmr)}` : '—'}
          sub={bmr != null ? 'cal/day at rest' : 'Needs height, year, sex'}
          color={C.pink}
        />
      </View>
      {maintain != null ? (
        <Card>
          <Text style={s.body}>
            Rough maintenance: <Text style={{ color: C.ink, fontWeight: '700' }}>~{Math.round(maintain)} cal/day</Text> if not very active.
            Eating under that is a deficit. These are estimates, not medical advice.
          </Text>
        </Card>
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

      <LogSheet visible={logOpen} onClose={() => setLogOpen(false)} unit={U} last={currentLb} />
      <SetupSheet visible={setupOpen} onClose={() => setSetupOpen(false)} />
    </Screen>
  );
}

function HeroStat({ label, value }: { label: string; value: string }) {
  return (
    <View>
      <Text style={{ color: '#8a9890', fontSize: 11, fontWeight: '800', letterSpacing: 1 }}>{label.toUpperCase()}</Text>
      <Text style={{ color: '#2b3a33', fontSize: 18, fontWeight: '800', marginTop: 2 }}>{value}</Text>
    </View>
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

  React.useEffect(() => {
    if (!visible || !p) return;
    const u: 'lb' | 'kg' = p.unit === 'kg' ? 'kg' : 'lb';
    setUnitSel(u);
    setHide(!!p.hideWeight);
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
