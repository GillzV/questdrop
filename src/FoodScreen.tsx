import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, Switch, Text, View } from 'react-native';
import { CameraView, useCameraPermissions, BarcodeScanningResult } from 'expo-camera';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Btn, Card, Chip, Field, Label, Screen, Sheet, Stepper, s } from './ui';
import { C, F } from './theme';
import { Icon } from './Icon';
import { today, useStore } from './store';
import { lookupBarcode, rid } from './api';
import type { FoodEntry, SavedFood } from './types';

const MEALS: [FoodEntry['meal'], string][] = [['breakfast', 'Breakfast'], ['lunch', 'Lunch'], ['dinner', 'Dinner'], ['snack', 'Snacks']];
const guessMeal = (): FoodEntry['meal'] => { const h = new Date().getHours(); return h < 11 ? 'breakfast' : h < 16 ? 'lunch' : h < 21 ? 'dinner' : 'snack'; };
const num = (t: string) => { const n = parseFloat(t.replace(',', '.')); return isNaN(n) ? 0 : n; };

function Scanner({ visible, onClose, onCode }: { visible: boolean; onClose: () => void; onCode: (c: string) => void }) {
  const [perm, request] = useCameraPermissions();
  const ins = useSafeAreaInsets();
  const done = useRef(false);
  useEffect(() => { if (visible) done.current = false; }, [visible]);
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: '#000' }}>
        {perm?.granted ? (
          <CameraView style={{ flex: 1 }} facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['ean13', 'upc_a', 'ean8', 'upc_e'] }}
            onBarcodeScanned={({ data }: BarcodeScanningResult) => { if (done.current) return; done.current = true; onCode(data); }} />
        ) : (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
            <Text style={[s.body, { textAlign: 'center', marginBottom: 14 }]}>Camera access is needed to scan barcodes.</Text>
            <Btn title="Allow camera" kind="pink" onPress={request} />
          </View>
        )}
        <View style={{ position: 'absolute', top: ins.top + 16, left: 16, right: 16, flexDirection: 'row', alignItems: 'center' }}>
          <Text style={{ flex: 1, fontFamily: F.cond, fontSize: 24, color: '#fff' }}>SCAN A BARCODE</Text>
          <Pressable onPress={onClose} style={{ width: 44, height: 44, backgroundColor: C.nav, alignItems: 'center', justifyContent: 'center' }} accessibilityLabel="Close scanner"><Icon name="close" /></Pressable>
        </View>
        <View pointerEvents="none" style={{ position: 'absolute', top: '38%', left: '12%', right: '12%', height: 140, borderWidth: 3, borderColor: C.pink }} />
      </View>
    </Modal>
  );
}

type Draft = { meal: FoodEntry['meal']; name: string; calories: string; protein: string; carbs: string; fat: string; servings: number; barcode: string | null; save: boolean; basis: string };
const blank = (): Draft => ({ meal: guessMeal(), name: '', calories: '', protein: '', carbs: '', fat: '', servings: 1, barcode: null, save: true, basis: '' });

function AddFood({ visible, day, onClose }: { visible: boolean; day: string; onClose: () => void }) {
  const st = useStore();
  const [d, setD] = useState<Draft>(blank());
  const [scan, setScan] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [sure, setSure] = useState<string | null>(null);
  useEffect(() => { if (visible) { setD(blank()); setErr(''); } }, [visible]);
  const set = (p: Partial<Draft>) => setD((x) => ({ ...x, ...p }));
  const fromSaved = (f: SavedFood) => set({ name: f.name, calories: String(f.calories), protein: String(f.protein), carbs: String(f.carbs), fat: String(f.fat), barcode: f.barcode, save: false, basis: '' });
  const saved = Object.values(st.savedFoods).sort((a, b) => a.name.localeCompare(b.name));
  const filtered = d.name ? saved.filter((f) => f.name.toLowerCase().includes(d.name.toLowerCase())) : saved;

  const onCode = async (code: string) => {
    setScan(false); setBusy(true); setErr('');
    const known = saved.find((f) => f.barcode === code);
    if (known) { fromSaved(known); setBusy(false); return; }
    try {
      const p = await lookupBarcode(code);
      if (p) set({ name: p.name, calories: String(p.calories), protein: String(p.protein), carbs: String(p.carbs), fat: String(p.fat), barcode: code, basis: p.basis, save: true });
      else { set({ barcode: code }); setErr('Not in the food database. Type the label info and it’ll be saved for next time.'); }
    } catch { set({ barcode: code }); setErr('Couldn’t look it up (no internet?). Type it in manually.'); }
    setBusy(false);
  };

  return (
    <Sheet visible={visible} onClose={onClose} eyebrow="Food" title="Add food">
      <View style={s.row}>
        <Btn title="Scan barcode" kind="pink" style={{ flex: 1 }} onPress={() => setScan(true)} />
      </View>
      {busy ? <ActivityIndicator color={C.pink} style={{ marginTop: 10 }} /> : null}
      <Label>Meal</Label>
      <View style={[s.row, { gap: 6 }]}>{MEALS.map(([k, l]) => <Chip key={k} label={l} on={d.meal === k} onPress={() => set({ meal: k })} />)}</View>
      <Label>Food</Label>
      <Field value={d.name} onChangeText={(t) => set({ name: t })} placeholder="e.g. Greek yogurt" maxLength={60} />
      {filtered.length && !d.calories ? (
        <View style={[s.row, { gap: 6, marginTop: 8 }]}>
          {filtered.slice(0, 12).map((f) => (
            <Pressable key={f.id} onPress={() => fromSaved(f)} onLongPress={() => setSure(f.id)} style={[s.chip, sure === f.id && { borderColor: C.bad }]}>
              <Text style={s.chipT}>{f.name} · {f.calories}</Text>
              {sure === f.id ? <Pressable onPress={() => { st.deleteSavedFood(f.id); setSure(null); }}><Icon name="close" size={14} color={C.bad} /></Pressable> : null}
            </Pressable>
          ))}
        </View>
      ) : null}
      {d.basis ? <Text style={[s.mut, { marginTop: 6 }]}>Nutrition {d.basis}</Text> : null}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {([['calories', 'Calories'], ['protein', 'Protein g'], ['carbs', 'Carbs g'], ['fat', 'Fat g']] as [keyof Draft, string][]).map(([k, l]) => (
          <View key={k} style={{ flex: 1 }}>
            <Label>{l}</Label>
            <Field value={String(d[k])} onChangeText={(t) => set({ [k]: t.replace(/[^0-9.,]/g, '') } as Partial<Draft>)} keyboardType="decimal-pad" placeholder="0" style={{ textAlign: 'center', paddingHorizontal: 4 }} />
          </View>
        ))}
      </View>
      <Label>Servings</Label>
      <Stepper value={d.servings} step={0.5} min={0.25} onChange={(v) => set({ servings: v })} />
      <View style={[s.row, { alignItems: 'center', marginTop: 12, flexWrap: 'nowrap' }]}>
        <Switch value={d.save} onValueChange={(v) => set({ save: v })} trackColor={{ true: C.pink, false: C.line }} thumbColor="#fff" />
        <Text style={[s.body, { flex: 1 }]}>Save to My foods for quick adding</Text>
      </View>
      <Text style={s.err}>{err}</Text>
      <Btn title={`Add ${Math.round(num(d.calories) * d.servings)} cal`} kind="pink" onPress={async () => {
        if (!d.name.trim()) { setErr('Name the food.'); return; }
        const f: FoodEntry = {
          id: rid(), day, meal: d.meal, name: d.name.trim(), calories: Math.round(num(d.calories)), protein: Math.round(num(d.protein)),
          carbs: Math.round(num(d.carbs)), fat: Math.round(num(d.fat)), servings: d.servings, barcode: d.barcode, at: Date.now(),
        };
        await st.addFood(f, d.save); onClose(); st.showToast('Added');
      }} />
      <Scanner visible={scan} onClose={() => setScan(false)} onCode={onCode} />
    </Sheet>
  );
}

function Bar({ label, v, goal, color }: { label: string; v: number; goal: number; color: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={s.mut}>{label}</Text>
      <Text style={{ fontFamily: F.condB, fontSize: 20, color: C.ink }}>{Math.round(v)}<Text style={s.mut}> / {goal}g</Text></Text>
      <View style={{ height: 6, backgroundColor: C.deep, marginTop: 4 }}><View style={{ height: 6, width: `${Math.min(100, (v / goal) * 100)}%`, backgroundColor: color }} /></View>
    </View>
  );
}

export function FoodScreen({ onBack }: { onBack: () => void }) {
  const st = useStore();
  const [offset, setOffset] = useState(0);
  const [adding, setAdding] = useState(false);
  const [goalEdit, setGoalEdit] = useState(false);
  const [goalText, setGoalText] = useState('');
  const date = new Date(); date.setDate(date.getDate() + offset);
  const day = today(date);
  const entries = Object.values(st.food).filter((f) => f.day === day).sort((a, b) => a.at - b.at);
  const tot = entries.reduce((a, f) => ({ cal: a.cal + f.calories * f.servings, p: a.p + f.protein * f.servings, c: a.c + f.carbs * f.servings, f: a.f + f.fat * f.servings }), { cal: 0, p: 0, c: 0, f: 0 });
  const goal = st.profile?.calorieGoal || 2000;
  const left = goal - tot.cal;
  return (
    <Screen title="Food tracker" onBack={onBack}>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10 }}>
        <Btn small title="‹" onPress={() => setOffset(offset - 1)} />
        <Text style={{ flex: 1, textAlign: 'center', fontFamily: F.cond, fontSize: 20, color: C.ink }}>
          {offset === 0 ? 'TODAY' : offset === -1 ? 'YESTERDAY' : date.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }).toUpperCase()}
        </Text>
        <Btn small title="›" disabled={offset >= 0} onPress={() => setOffset(offset + 1)} />
      </View>
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: F.cond, fontSize: 44, color: left >= 0 ? C.ink : C.bad, lineHeight: 46 }}>{Math.round(Math.abs(left)).toLocaleString()}</Text>
            <Text style={s.mut}>{left >= 0 ? 'calories left' : 'calories over'} · {Math.round(tot.cal).toLocaleString()} eaten</Text>
          </View>
          <Pressable onPress={() => { setGoalText(String(goal)); setGoalEdit(true); }}><Text style={[s.mut, { color: C.pink }]}>Goal {goal} ✎</Text></Pressable>
        </View>
        <View style={{ height: 10, backgroundColor: C.deep, marginVertical: 10 }}><View style={{ height: 10, width: `${Math.min(100, (tot.cal / goal) * 100)}%`, backgroundColor: left >= 0 ? C.pink : C.bad }} /></View>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Bar label="Protein" v={tot.p} goal={Math.round((goal * 0.3) / 4)} color={C.ok} />
          <Bar label="Carbs" v={tot.c} goal={Math.round((goal * 0.4) / 4)} color={C.warn} />
          <Bar label="Fat" v={tot.f} goal={Math.round((goal * 0.3) / 9)} color="#8ec5ff" />
        </View>
        {goalEdit ? (
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
            <Field value={goalText} onChangeText={setGoalText} keyboardType="number-pad" style={{ flex: 1 }} />
            <Btn title="Save" kind="pink" onPress={() => { const g = Math.round(num(goalText)); if (g > 0) st.saveProfile({ calorieGoal: g }); setGoalEdit(false); }} />
          </View>
        ) : null}
      </Card>
      <Btn title="+ Add food" kind="pink" onPress={() => setAdding(true)} style={{ marginBottom: 6 }} />
      {MEALS.map(([k, l]) => {
        const xs = entries.filter((f) => f.meal === k);
        const cal = xs.reduce((a, f) => a + f.calories * f.servings, 0);
        return (
          <View key={k}>
            <Text style={s.sec}>{l.toUpperCase()}{xs.length ? ` · ${Math.round(cal)} CAL` : ''}</Text>
            {xs.map((f) => (
              <View key={f.id} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: C.nav, padding: 10, marginBottom: 6 }}>
                <View style={{ flex: 1 }}>
                  <Text style={s.body}>{f.name}{f.servings !== 1 ? ` × ${f.servings}` : ''}</Text>
                  <Text style={s.mut}>{Math.round(f.calories * f.servings)} cal · P {Math.round(f.protein * f.servings)} · C {Math.round(f.carbs * f.servings)} · F {Math.round(f.fat * f.servings)}</Text>
                </View>
                <Pressable onPress={() => st.deleteFood(f.id)} style={{ padding: 8 }} accessibilityLabel={'Remove ' + f.name}><Icon name="close" size={16} color={C.mut} /></Pressable>
              </View>
            ))}
          </View>
        );
      })}
      <Text style={[s.mut, { marginTop: 14 }]}>Your food log is private — only you can see it. Barcode data from Open Food Facts.</Text>
      <AddFood visible={adding} day={day} onClose={() => setAdding(false)} />
    </Screen>
  );
}
