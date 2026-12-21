import React, { useEffect, useMemo, useState } from 'react';
import { Image, Linking, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Btn, Card, Chip, Field, Label, Lightbox, Screen, Segmented, Sheet, Stepper, s } from './ui';
import { C, F } from './theme';
import { Icon } from './Icon';
import { fmtDay, fmtTime, useStore } from './store';
import { rid } from './api';
import { countBoard, dayStreakBoard, PRESET_EXERCISES, poundForPoundBoard, prBoard, relativeBoard, toUnit, volumeBoard, weekStreakBoard } from './boards';
import { Leaderboard } from './Leaderboard';
import { pickPhoto } from './photo';
import { est1RMForLift, matchLift, strengthForSets, workoutBurnKcal } from './strength';
import { Plan, PLANS, PlanLift } from './plans';
import type { Workout, WorkoutSet } from './types';
import { MicButton } from './MicButton';
import { parseWorkout } from './parseworkout';

const DRAFT = 'qd.gym.draft';

const levelColor = (lvl: string) =>
  lvl === 'Elite' || lvl === 'Advanced' ? C.pink : lvl === 'Intermediate' ? C.ok : lvl === 'Novice' ? C.warn : C.mut;

// Shows where a lift ranks: level + percentiles by weight, age, both, and world.
function StrengthLine({ exercise, sets, unit }: { exercise: string; sets: WorkoutSet[]; unit: 'lb' | 'kg' }) {
  const st = useStore();
  const p = st.profile;
  if (!matchLift(exercise)) return null;
  const bodyLb = Object.values(st.weights).sort((a, b) => b.at - a.at)[0]?.lb ?? p?.startWeight ?? null;
  const age = p?.birthYear ? new Date().getFullYear() - p.birthYear : null;
  const stat = strengthForSets(exercise, sets, unit, bodyLb, age, p?.sex ?? null);
  if (!stat) return <Text style={[s.mut, { marginTop: 6 }]}>Add your weight, age & sex in Weight → Setup to see your strength level.</Text>;
  return (
    <View style={{ backgroundColor: C.deep, padding: 8, marginTop: 8 }}>
      <Text style={{ fontFamily: F.condB, fontSize: 15, color: levelColor(stat.level) }}>
        {stat.level.toUpperCase()}<Text style={[s.mut, { fontFamily: F.body }]}>  ·  {stat.metric}</Text>
      </Text>
      <Text style={[s.mut, { marginTop: 3 }]}>
        Percentile — weight <Text style={{ color: C.ink }}>{stat.byWeight}</Text> · age <Text style={{ color: C.ink }}>{stat.byAge}</Text> · both <Text style={{ color: C.ink }}>{stat.byBoth}</Text> · world <Text style={{ color: C.ink }}>{stat.world}</Text>
      </Text>
    </View>
  );
}

function ExercisePicker({ visible, onClose, onPick }: { visible: boolean; onClose: () => void; onPick: (n: string) => void }) {
  const st = useStore();
  const [q, setQ] = useState('');
  const custom = st.profile?.customExercises || [];
  const all: [string, string[]][] = [...(custom.length ? [['Mine', custom] as [string, string[]]] : []), ...PRESET_EXERCISES];
  const f = q.trim().toLowerCase();
  const exists = all.some(([, l]) => l.some((x) => x.toLowerCase() === f));
  return (
    <Sheet visible={visible} onClose={onClose} eyebrow="Gym" title="Add exercise">
      <Field value={q} onChangeText={setQ} placeholder="Search or type a new one" autoFocus />
      {f && !exists ? (
        <Btn kind="pink" title={`+ Save “${q.trim()}” as my exercise`} style={{ marginTop: 8 }} onPress={async () => {
          await st.saveProfile({ customExercises: [...custom, q.trim()] }); onPick(q.trim()); setQ('');
        }} />
      ) : null}
      {all.map(([grp, list]) => {
        const items = list.filter((x) => !f || x.toLowerCase().includes(f));
        if (!items.length) return null;
        return (
          <View key={grp}>
            <Label>{grp}</Label>
            <View style={[s.row, { gap: 6 }]}>{items.map((x) => <Chip key={x} label={x} onPress={() => { onPick(x); setQ(''); }} />)}</View>
          </View>
        );
      })}
    </Sheet>
  );
}

function LogTab({ edit, onDoneEdit }: { edit?: Workout | null; onDoneEdit?: () => void }) {
  const st = useStore();
  const unit = st.profile?.unit || 'lb';
  const [sets, setSets] = useState<WorkoutSet[]>([]);
  const [note, setNote] = useState('');
  const [pick, setPick] = useState(false);
  const [started, setStarted] = useState<number | null>(null);
  const [img, setImg] = useState('');
  const [pr, setPr] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [editId, setEditId] = useState<string | null>(null);
  const [editAt, setEditAt] = useState<number | null>(null);
  useEffect(() => {
    AsyncStorage.getItem(DRAFT).then((v) => { if (v) { const d = JSON.parse(v); setSets(d.sets || []); setNote(d.note || ''); setStarted(d.started || null); } }).catch(() => {});
  }, []);
  // Load a past workout for editing (weights converted to the current unit).
  useEffect(() => {
    if (!edit) return;
    setEditId(edit.id); setEditAt(edit.at);
    setSets(edit.sets.map((x) => ({ ...x, weight: Math.round(toUnit(x.weight, edit.unit, unit) * 10) / 10 })));
    setNote(edit.note || ''); setPr(!!edit.pr); setImg(edit.img || ''); setStarted(edit.at); setErr('');
  }, [edit]);
  const cancelEdit = () => {
    setEditId(null); setEditAt(null); setPr(false); setImg(''); setErr('');
    AsyncStorage.getItem(DRAFT).then((v) => { const d = v ? JSON.parse(v) : {}; setSets(d.sets || []); setNote(d.note || ''); setStarted(d.started || null); }).catch(() => { setSets([]); setNote(''); setStarted(null); });
    onDoneEdit?.();
  };
  // Persist the in-progress NEW workout as a draft — but never while editing an old one.
  useEffect(() => { if (!editId) AsyncStorage.setItem(DRAFT, JSON.stringify({ sets, note, started })).catch(() => {}); }, [sets, note, started, editId]);

  // Last time you did each exercise, to prefill weight/reps.
  const last = useMemo(() => {
    const m: Record<string, WorkoutSet> = {};
    Object.values(st.workouts).filter((w) => w.by === st.uid).sort((a, b) => a.at - b.at)
      .forEach((w) => w.sets.forEach((x) => { m[x.exercise] = { ...x, weight: Math.round(toUnit(x.weight, w.unit, unit)) }; }));
    return m;
  }, [st.workouts, st.uid, unit]);

  const exercises = [...new Set(sets.map((x) => x.exercise))];
  const add = (ex: string) => {
    setPick(false);
    if (!started) setStarted(Date.now());
    setSets([...sets, last[ex] ? { ...last[ex] } : { exercise: ex, weight: 45, reps: 10 }]);
  };
  const upd = (i: number, p: Partial<WorkoutSet>) => setSets(sets.map((x, j) => (j === i ? { ...x, ...p } : x)));

  // Voice: speak exercises + sets → append them (weights assumed in your current unit).
  const addSpokenSets = (text: string) => {
    const parsed = parseWorkout(text);
    if (!parsed.length) return;
    const toAdd: WorkoutSet[] = [];
    for (const p of parsed) for (let k = 0; k < p.count; k++) toAdd.push({ exercise: p.exercise, weight: p.weight, reps: p.reps });
    setSets((prev) => [...prev, ...toAdd]);
    if (!started) setStarted(Date.now());
  };
  const volume = sets.reduce((a, x) => a + x.weight * x.reps, 0);

  return (
    <>
      {editId ? (
        <View style={{ backgroundColor: C.nav, borderLeftWidth: 3, borderLeftColor: C.pink, padding: 10, marginBottom: 10, flexDirection: 'row', alignItems: 'center' }}>
          <Text style={[s.body, { flex: 1, color: C.pink, fontFamily: F.condB }]}>EDITING {editAt ? fmtDay(editAt).toUpperCase() : ''} — add sets or change values, then save</Text>
          <Btn small title="Cancel" onPress={cancelEdit} />
        </View>
      ) : null}
      <View style={[s.row, { alignItems: 'center', marginBottom: 10 }]}>
        <Text style={[s.mut, { flex: 1 }]}>{started ? `${editId ? 'Workout' : 'Started'} ${fmtTime(started)} · ${sets.length} sets · ${Math.round(volume).toLocaleString()} ${unit}` : 'Add an exercise to start a workout.'}</Text>
        <Segmented value={unit} options={[['lb', 'lb'], ['kg', 'kg']]} onChange={(u) => st.saveProfile({ unit: u })} />
      </View>
      {exercises.map((ex) => (
        <Card key={ex}>
          <Text style={{ fontFamily: F.condB, fontSize: 20, color: C.ink, marginBottom: 6 }}>{ex.toUpperCase()}</Text>
          {sets.map((x, i) => x.exercise !== ex ? null : (
            <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6, flexWrap: 'wrap' }}>
              <Text style={[s.mut, { width: 22 }]}>{sets.slice(0, i + 1).filter((y) => y.exercise === ex).length}</Text>
              <Stepper value={x.weight} step={5} onChange={(v) => upd(i, { weight: v })} />
              <Text style={s.mut}>{unit} ×</Text>
              <Stepper value={x.reps} step={1} width={48} onChange={(v) => upd(i, { reps: Math.round(v) })} />
              <Pressable onPress={() => setSets(sets.filter((_, j) => j !== i))} style={{ padding: 8 }} accessibilityLabel="Remove set"><Icon name="close" size={16} color={C.mut} /></Pressable>
            </View>
          ))}
          <Btn small title="+ Set" onPress={() => { const prev = [...sets].reverse().find((y) => y.exercise === ex)!; setSets([...sets, { ...prev }]); }} />
          <StrengthLine exercise={ex} sets={sets} unit={unit} />
        </Card>
      ))}
      <View style={{ marginBottom: 10 }}>
        <MicButton label="🎤  Speak your sets" sub="Say: “bench press 3 sets of 10 at 185, squats 5 by 5 at 225”" onPhrase={addSpokenSets} />
      </View>
      <Btn title="+ Add exercise" kind={sets.length ? 'line' : 'pink'} onPress={() => setPick(true)} style={{ marginBottom: 10 }} />
      {sets.length ? (
        <>
          <Field value={note} onChangeText={setNote} placeholder="Note (optional) — e.g. push day, felt strong" maxLength={120} />

          <View style={[s.row, { marginTop: 10, alignItems: 'center' }]}>
            <Chip label={pr ? '🏆 PR attempt' : 'Mark as PR'} on={pr} onPress={() => setPr(!pr)} />
            <Btn small title={img ? 'Photo ✓' : '+ Photo'} onPress={async () => { const p = await pickPhoto(true); if (p) setImg(p); }} />
            {img ? <Btn small kind="bad" title="Remove" onPress={() => setImg('')} /> : null}
          </View>
          {img ? <Image source={{ uri: img }} style={{ width: '100%', height: 180, marginTop: 8 }} resizeMode="cover" /> : null}
          {err ? <Text style={s.err}>{err}</Text> : null}

          <View style={[s.row, { marginTop: 10 }]}>
            <Btn title={busy ? 'Saving…' : editId ? 'Save changes' : 'Finish & save workout'} kind="pink" disabled={busy} style={{ flex: 1 }} onPress={async () => {
              setBusy(true); setErr('');
              const w: Workout = { id: editId || rid(), by: st.uid!, at: editAt || started || Date.now(), unit, sets: sets.filter((x) => x.reps > 0), note: note.trim(), ...(img ? { img } : {}), ...(pr ? { pr: true } : {}) };
              try {
                await st.saveWorkout(w);
                if (editId) { st.showToast('Workout updated ✓'); cancelEdit(); }
                else { setSets([]); setNote(''); setStarted(null); setImg(''); setPr(false); st.showToast(pr ? 'PR logged 🏆' : 'Workout saved 💪'); }
              } catch { setErr('Save failed — check your connection and try again.'); }
              setBusy(false);
            }} />
            <Btn kind="bad" title={editId ? 'Cancel' : 'Discard'} disabled={busy} onPress={() => (editId ? cancelEdit() : (setSets([]), setNote(''), setStarted(null), setImg(''), setPr(false)))} />
          </View>
        </>
      ) : null}
      <ExercisePicker visible={pick} onClose={() => setPick(false)} onPick={add} />
    </>
  );
}

function HistoryTab({ onEdit }: { onEdit?: (w: Workout) => void }) {
  const st = useStore();
  const [who, setWho] = useState<'me' | 'all'>('me');
  const [sure, setSure] = useState<string | null>(null);
  const [viewImg, setViewImg] = useState<string | null>(null);
  const myBodyLb = Object.values(st.weights).sort((a, b) => b.at - a.at)[0]?.lb ?? st.profile?.startWeight ?? null;
  const ws = Object.values(st.workouts).filter((w) => who === 'all' || w.by === st.uid).sort((a, b) => b.at - a.at);
  return (
    <>
      <Segmented value={who} options={[['me', 'Mine'], ['all', 'Everyone']]} onChange={setWho} />
      {!ws.length ? <Text style={[s.mut, { textAlign: 'center', padding: 20 }]}>No workouts in the last 60 days.</Text> : null}
      {ws.map((w) => {
        const ex = [...new Set(w.sets.map((x) => x.exercise))];
        const vol = w.sets.reduce((a, x) => a + x.weight * x.reps, 0);
        return (
          <Card key={w.id}>
            <Text style={{ fontFamily: F.condB, fontSize: 18, color: C.ink }}>{w.pr ? '🏆 ' : ''}{fmtDay(w.at).toUpperCase()} · {st.name(w.by).toUpperCase()}{w.pr ? ' · PR' : ''}</Text>
            <Text style={s.mut}>{w.sets.length} sets · {Math.round(vol).toLocaleString()} {w.unit}{(() => { const b = w.by === st.uid ? workoutBurnKcal(w.sets, myBodyLb) : 0; return b ? ` · ≈ ${b} cal burned` : ''; })()}{w.note ? ' · ' + w.note : ''}</Text>
            {ex.map((e) => {
              const xs = w.sets.filter((x) => x.exercise === e);
              return (
                <View key={e}>
                  <Text style={[s.body, { fontSize: 15, marginTop: 3 }]}>{e}: <Text style={s.mut}>{xs.map((x) => `${x.weight}×${x.reps}`).join(', ')}</Text></Text>
                  {w.by === st.uid ? <StrengthLine exercise={e} sets={w.sets} unit={w.unit} /> : null}
                </View>
              );
            })}
            {w.img ? <Pressable onPress={() => setViewImg(w.img!)} style={{ marginTop: 8 }}><Image source={{ uri: w.img }} style={{ width: '100%', height: 200 }} resizeMode="cover" /></Pressable> : null}
            {w.by === st.uid ? (
              <View style={[s.row, { gap: 6, marginTop: 8 }]}>
                <Btn small title="Edit / add sets" onPress={() => onEdit?.(w)} />
                <Btn small kind="bad" title={sure === w.id ? 'Tap again' : 'Delete'}
                  onPress={() => { if (sure !== w.id) { setSure(w.id); return; } st.deleteWorkout(w.id); }} />
              </View>
            ) : null}
          </Card>
        );
      })}
      <Lightbox uri={viewImg} onClose={() => setViewImg(null)} />
    </>
  );
}

export function GymBoards() {
  const st = useStore();
  const unit = st.profile?.unit || 'lb';
  const ws = Object.values(st.workouts);
  const done = [...new Set(ws.flatMap((w) => w.sets.map((x) => x.exercise)))];
  const [ex, setEx] = useState<string | null>(null);
  const [mode, setMode] = useState<'total' | 'perlb'>('total');
  const pick = ex && done.includes(ex) ? ex : done.includes('Bench press') ? 'Bench press' : done[0];
  const anyShared = Object.values(st.members).some((m) => m.bodyLb);
  return (
    <>
      <Leaderboard title="Workouts this week" rows={countBoard(ws)} empty="No workouts logged this week yet." />
      <Leaderboard title="Weight lifted this week" rows={volumeBoard(ws, unit)} empty="Weight × reps, added up. Log a workout to get on the board." />

      <Text style={s.sec}>CONSISTENCY</Text>
      <Leaderboard title="Day streak (days in a row)" rows={dayStreakBoard(ws)} empty="Train on back-to-back days to start a streak." />
      <Leaderboard title="Week streak (weeks of 5+ days)" rows={weekStreakBoard(ws)} empty="Hit 5 workout days in a week, then keep it going." />

      <Text style={s.sec}>STRONGEST LIFT</Text>
      <Segmented value={mode} options={[['total', 'Total weight'], ['perlb', 'Per pound']]} onChange={setMode} />
      {done.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, marginBottom: 10 }}>
          {done.map((e) => <Chip key={e} label={e} on={pick === e} onPress={() => setEx(e)} />)}
        </ScrollView>
      ) : null}
      {!pick ? (
        <Text style={s.mut}>Log a lift to see the board.</Text>
      ) : mode === 'total' ? (
        <Leaderboard title={pick} rows={prBoard(ws, pick, unit)} empty="" />
      ) : (
        <Leaderboard
          title={`${pick} — per pound`}
          rows={relativeBoard(ws, st.members, pick)}
          empty="Log this lift and a weigh-in (in the Weight tracker) to appear. Weight is shared unless you hide it in Setup."
        />
      )}

      <Text style={s.sec}>POUND-FOR-POUND (BIG 3)</Text>
      <Leaderboard
        title="Bench + Squat + Deadlift ÷ bodyweight"
        rows={poundForPoundBoard(ws, st.members)}
        empty={anyShared ? 'Log a bench, squat or deadlift to appear here.' : 'Log the big lifts and a weigh-in to appear. Weight is shared unless you hide it in Setup.'}
      />
    </>
  );
}

function ExercisesTab() {
  const st = useStore();
  const [n, setN] = useState('');
  const custom = st.profile?.customExercises || [];
  return (
    <>
      <Text style={[s.mut, { marginBottom: 10 }]}>Your own exercises show at the top of the picker.</Text>
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
        <TextInput value={n} onChangeText={setN} placeholder="e.g. Smith machine squat" placeholderTextColor="#6f76a0" style={[s.input, { flex: 1 }]} />
        <Btn title="Add" kind="pink" onPress={async () => { if (!n.trim() || custom.includes(n.trim())) return; await st.saveProfile({ customExercises: [...custom, n.trim()] }); setN(''); }} />
      </View>
      {custom.map((c) => (
        <View key={c} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: C.nav, padding: 12, marginBottom: 6 }}>
          <Text style={[s.body, { flex: 1 }]}>{c}</Text>
          <Pressable onPress={() => st.saveProfile({ customExercises: custom.filter((x) => x !== c) })} style={{ padding: 6 }} accessibilityLabel={'Remove ' + c}><Icon name="close" size={16} color={C.bad} /></Pressable>
        </View>
      ))}
      {!custom.length ? <Text style={[s.mut, { textAlign: 'center', padding: 10 }]}>No custom exercises yet.</Text> : null}
    </>
  );
}

function PlanLiftRow({ lift }: { lift: PlanLift }) {
  const st = useStore();
  const unit = st.profile?.unit || 'lb';
  const oneRM = est1RMForLift(lift.name, Object.values(st.workouts), st.uid!);
  let suggest = '';
  if (lift.pct && oneRM) {
    const lb = oneRM * lift.pct;
    const val = unit === 'kg' ? lb / 2.2046226218 : lb;
    suggest = `≈ ${Math.round(val / 5) * 5} ${unit}`;
  } else if (lift.pct) {
    suggest = `${Math.round(lift.pct * 100)}% 1RM`; // no history yet
  } else {
    suggest = 'bodyweight';
  }
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 5, borderBottomWidth: 1, borderBottomColor: C.line }}>
      <Text style={[s.body, { flex: 1 }]}>{lift.name}</Text>
      <Text style={[s.mut, { width: 92, textAlign: 'right' }]}>{lift.sets}×{lift.reps}</Text>
      <Text style={{ width: 86, textAlign: 'right', color: C.pink, fontFamily: F.condB }}>{suggest}</Text>
    </View>
  );
}

function PlanCard({ plan }: { plan: Plan }) {
  const [open, setOpen] = useState(false);
  return (
    <Card>
      <Pressable onPress={() => setOpen(!open)}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Text style={{ fontFamily: F.condB, fontSize: 20, color: C.ink, flex: 1 }}>{plan.name.toUpperCase()}</Text>
          <Text style={{ color: C.pink, fontFamily: F.condB }}>{open ? 'HIDE' : 'VIEW'}</Text>
        </View>
        <Text style={[s.mut, { marginTop: 2 }]}>{plan.goal} · {plan.daysPerWeek}×/week · {plan.level}</Text>
        <Text style={[s.body, { marginTop: 6 }]}>{plan.blurb}</Text>
      </Pressable>
      {open ? (
        <View style={{ marginTop: 10 }}>
          <Text style={s.sec}>HOW IT WORKS</Text>
          {plan.how.map((h, i) => <Text key={i} style={[s.body, { marginBottom: 4 }]}>• {h}</Text>)}

          {plan.days.map((d) => (
            <View key={d.name} style={{ marginTop: 10 }}>
              <Text style={{ fontFamily: F.condB, fontSize: 16, color: C.ink, marginBottom: 2 }}>{d.name.toUpperCase()}</Text>
              {d.lifts.map((l, i) => <PlanLiftRow key={i} lift={l} />)}
            </View>
          ))}
          <Text style={[s.mut, { marginTop: 6 }]}>Weights are seeded from your estimated 1RM as you log those lifts; until then you'll see the %1RM to aim for. RIR = reps in reserve (how many you leave in the tank).</Text>

          <Text style={[s.sec, { marginTop: 12 }]}>THE SCIENCE</Text>
          {plan.science.map((r, i) => (
            <View key={i} style={{ backgroundColor: C.deep, padding: 10, marginBottom: 6 }}>
              <Text style={{ color: C.ink, fontFamily: F.bodyB }}>{r.claim}</Text>
              <Text style={[s.mut, { marginTop: 2 }]}>{r.detail}</Text>
              <Pressable onPress={() => Linking.openURL(r.url)}><Text style={{ color: C.pink, marginTop: 4 }}>Read the research ›</Text></Pressable>
            </View>
          ))}
          <Text style={[s.mut, { marginTop: 4 }]}>General training guidance, not medical advice. Ease into new lifts and prioritize good form.</Text>
        </View>
      ) : null}
    </Card>
  );
}

function PlansTab() {
  return (
    <>
      <Text style={[s.mut, { marginBottom: 10 }]}>Pick a goal. Each plan shows the split, sets/reps, suggested weights from your stats, and the research behind it.</Text>
      {PLANS.map((p) => <PlanCard key={p.id} plan={p} />)}
    </>
  );
}

export function GymScreen({ onBack }: { onBack: () => void }) {
  const [tab, setTab] = useState<'log' | 'history' | 'plans' | 'boards' | 'ex'>('log');
  const [edit, setEdit] = useState<Workout | null>(null);
  return (
    <Screen title="Gym tracker" onBack={onBack}>
      <Segmented value={tab} options={[['log', 'Log'], ['history', 'History'], ['plans', 'Plans'], ['boards', 'Board'], ['ex', 'Exercises']]} onChange={setTab} />
      {tab === 'log' ? <LogTab edit={edit} onDoneEdit={() => setEdit(null)} />
        : tab === 'history' ? <HistoryTab onEdit={(w) => { setEdit(w); setTab('log'); }} />
        : tab === 'plans' ? <PlansTab /> : tab === 'boards' ? <GymBoards /> : <ExercisesTab />}
    </Screen>
  );
}
