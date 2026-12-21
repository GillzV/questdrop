import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Modal, Pressable, Switch, Text, View } from 'react-native';
import { CameraView, useCameraPermissions, BarcodeScanningResult } from 'expo-camera';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Btn, Card, Chip, Field, Label, Screen, Segmented, Sheet, Stepper, s } from './ui';
import { C, F } from './theme';
import { Icon } from './Icon';
import { today, useStore } from './store';
import { lookupBarcode, searchFoods, FoodHit, rid } from './api';
import { amountLabel, defaultUnit, FoodBase, scale, searchGeneric, unitsFor } from './foods';
import { burnKcal, minutesFor, searchActivities, stepsBurnKcal } from './activities';
import { healthAvailable, syncTodaySteps } from './health';
import { workoutBurnKcal } from './strength';
import { scanMeal, ScannedItem } from './gemini';
import { QuickAddFood } from './QuickAddFood';
import { pickPhoto } from './photo';
import type { FoodEntry, SavedFood } from './types';

const MEALS: [FoodEntry['meal'], string][] = [['breakfast', 'Breakfast'], ['lunch', 'Lunch'], ['dinner', 'Dinner'], ['snack', 'Snacks']];
const guessMeal = (): FoodEntry['meal'] => { const h = new Date().getHours(); return h < 11 ? 'breakfast' : h < 16 ? 'lunch' : h < 21 ? 'dinner' : 'snack'; };
const num = (t: string) => { const n = parseFloat(t.replace(',', '.')); return isNaN(n) ? 0 : n; };
const MICROS = ['fiber', 'sugar', 'sodium', 'potassium', 'calcium', 'iron', 'vitC', 'vitD'] as const;
const pickMicros = (o: any) => { const r: any = {}; for (const k of MICROS) if (o[k] != null) r[k] = o[k]; return r; };
const savedToBase = (f: SavedFood): FoodBase => ({ name: f.name, per: f.per, cal: f.cal, p: f.p, c: f.c, f: f.f, gramsPerServing: f.gramsPerServing, barcode: f.barcode, ...pickMicros(f) });
const hitToBase = (h: FoodHit): FoodBase => ({ name: h.name, per: h.per, cal: h.cal, p: h.p, c: h.c, f: h.f, gramsPerServing: h.gramsPerServing, barcode: h.barcode, ...pickMicros(h) });

export function Scanner({ visible, onClose, onCode }: { visible: boolean; onClose: () => void; onCode: (c: string) => void }) {
  const [perm, request] = useCameraPermissions();
  const ins = useSafeAreaInsets();
  const done = useRef(false);
  const tally = useRef<Record<string, number>>({});
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [locking, setLocking] = useState(false);
  useEffect(() => {
    if (visible) { done.current = false; tally.current = {}; setLocking(false); }
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [visible]);
  const onScan = ({ data }: BarcodeScanningResult) => {
    if (done.current || !/^[0-9]{8,14}$/.test(data)) return; // ignore junk/partial reads
    tally.current[data] = (tally.current[data] || 0) + 1;
    if (!timer.current) {
      setLocking(true);
      // Watch for ~0.8s, then take the barcode seen most often (steadier, more accurate).
      timer.current = setTimeout(() => {
        done.current = true;
        const best = Object.entries(tally.current).sort((a, b) => b[1] - a[1])[0];
        if (best) onCode(best[0]);
      }, 800);
    }
  };
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: '#000' }}>
        {perm?.granted ? (
          <CameraView style={{ flex: 1 }} facing="back" barcodeScannerSettings={{ barcodeTypes: ['ean13', 'upc_a', 'ean8', 'upc_e'] }}
            onBarcodeScanned={onScan} />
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
        <View pointerEvents="none" style={{ position: 'absolute', top: '38%', left: '12%', right: '12%', height: 140, borderWidth: 3, borderColor: locking ? C.ok : C.pink }} />
        <Text pointerEvents="none" style={{ position: 'absolute', top: '58%', left: 0, right: 0, textAlign: 'center', color: '#fff', fontFamily: F.bodyB, fontSize: 16 }}>{locking ? 'Hold steady…' : 'Line up the barcode'}</Text>
      </View>
    </Modal>
  );
}

function StepsRow({ day, burn }: { day: string; burn: number }) {
  const st = useStore();
  const rec = (st.steps as any)[day];
  const current = rec?.count ?? null;
  const [editing, setEditing] = useState(false);
  const [v, setV] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => { if (editing) setV(current != null ? String(current) : ''); }, [editing]);
  const save = () => { const n = parseInt(v.replace(/[^0-9]/g, ''), 10); st.setSteps(day, isNaN(n) ? 0 : n); setEditing(false); };
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const isToday = day === `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

  const doSync = async (manual: boolean) => {
    if (manual) { setSyncing(true); setMsg(null); }
    const r = await syncTodaySteps(manual); // auto-sync never prompts for permission
    if (manual) setSyncing(false);
    if (r.ok) { const v = r.steps || 0; if (manual || v > (current || 0)) st.setSteps(day, v, 'health_connect'); }
    else if (manual && r.reason !== 'not_granted') setMsg(r.reason || 'Could not sync.');
  };

  // Auto-sync today's steps from Health Connect on open and whenever the app returns to foreground.
  useEffect(() => {
    if (!healthAvailable() || !isToday) return;
    doSync(false);
    const subn = AppState.addEventListener('change', (st2) => { if (st2 === 'active') doSync(false); });
    return () => subn.remove();
  }, [isToday]);

  return (
    <View style={{ marginTop: 14 }}>
      <Text style={s.sec}>STEPS{burn ? ` · ${burn} CAL` : ''}</Text>
      {editing ? (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Field value={v} onChangeText={setV} keyboardType="number-pad" placeholder="e.g. 8000" autoFocus style={{ flex: 1 }} />
          <Btn title="Save" kind="pink" onPress={save} />
        </View>
      ) : (
        <Pressable onPress={() => setEditing(true)} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: C.nav, padding: 12 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: F.cond, fontSize: 24, color: current != null ? C.ink : C.mut }}>
              {current != null ? current.toLocaleString() : 'Tap to add'}<Text style={{ fontSize: 13, color: C.mut }}>{current != null ? ' steps' : ''}</Text>
            </Text>
            <Text style={s.mut}>{rec?.source === 'health_connect' ? 'auto from Health Connect' : 'tap to edit'}{burn ? ` · ≈ ${burn} cal burned` : ''}</Text>
          </View>
          <Text style={{ color: C.pink, fontFamily: F.condB }}>{current != null ? 'Edit' : 'Add'}</Text>
        </Pressable>
      )}
      {healthAvailable() && isToday ? (
        <Btn small title={syncing ? 'Syncing…' : '⟳ Sync now'} onPress={() => doSync(true)} disabled={syncing} style={{ marginTop: 6 }} />
      ) : null}
      {msg ? <Text style={[s.mut, { marginTop: 4, color: C.warn }]}>{msg}</Text> : null}
    </View>
  );
}

function LogExercise({ visible, day, onClose }: { visible: boolean; day: string; onClose: () => void }) {
  const st = useStore();
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<{ name: string; met: number } | null>(null);
  const [minutes, setMinutes] = useState(30);
  useEffect(() => { if (visible) { setQ(''); setPicked(null); setMinutes(30); } }, [visible]);

  // Current bodyweight for the burn estimate: latest weigh-in, else starting weight.
  const latest = Object.values(st.weights).sort((a, b) => b.at - a.at)[0];
  const weightLb = latest?.lb ?? st.profile?.startWeight ?? null;

  const kcal = picked && weightLb ? burnKcal(picked.met, minutes, weightLb) : 0;
  const list = searchActivities(q).slice(0, 14);

  const save = async () => {
    if (!picked || !weightLb || minutes <= 0) return;
    await st.addExercise({ day, name: picked.name, minutes, met: picked.met, kcal });
    onClose();
  };

  return (
    <Sheet visible={visible} onClose={onClose} eyebrow="Exercise" title="Log a workout">
      {!weightLb ? (
        <Card style={{ borderLeftColor: C.warn }}><Text style={s.body}>Log your weight first (Weight tracker) — calorie burn is based on your bodyweight.</Text></Card>
      ) : null}
      {!picked ? (
        <>
          <Label>Activity</Label>
          <Field value={q} onChangeText={setQ} placeholder="walk, run, cycling, weights…" autoFocus />
          <View style={{ marginTop: 8 }}>
            {list.map((a) => (
              <Pressable key={a.name} onPress={() => setPicked(a)} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: C.nav, borderLeftWidth: 4, borderLeftColor: a.cardio ? C.ok : C.pink, padding: 10, marginBottom: 6 }}>
                <Text style={[s.body, { flex: 1 }]}>{a.name}</Text>
                <Text style={s.mut}>{weightLb ? `${burnKcal(a.met, 30, weightLb)} cal / 30 min` : ''}</Text>
              </Pressable>
            ))}
          </View>
        </>
      ) : (
        <>
          <Text style={{ fontFamily: F.cond, fontSize: 22, color: C.ink }}>{picked.name.toUpperCase()}</Text>
          <Pressable onPress={() => setPicked(null)}><Text style={[s.mut, { color: C.pink, marginBottom: 10 }]}>‹ change activity</Text></Pressable>
          <Label>Minutes</Label>
          <Stepper value={minutes} onChange={(n) => setMinutes(Math.max(1, Math.round(n)))} step={5} min={1} width={80} />
          <View style={{ backgroundColor: C.nav, borderLeftWidth: 4, borderLeftColor: C.ok, padding: 12, marginTop: 12 }}>
            <Text style={{ fontFamily: F.cond, fontSize: 36, color: C.ok, lineHeight: 38 }}>{kcal}<Text style={{ fontSize: 16, color: C.mut }}> cal burned</Text></Text>
            {weightLb ? (
              <Text style={[s.mut, { marginTop: 4 }]}>
                To burn 300 cal: ~{minutesFor(picked.met, 300, weightLb)} min · 500 cal: ~{minutesFor(picked.met, 500, weightLb)} min
              </Text>
            ) : null}
          </View>
          <Btn title="Add to today" kind="pink" onPress={save} disabled={!weightLb} style={{ marginTop: 12 }} />
        </>
      )}
    </Sheet>
  );
}

type Ingredient = { id: string; base: FoodBase; amount: number; unit: string };
function RecipeBuilder({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const st = useStore();
  const [name, setName] = useState('');
  const [items, setItems] = useState<Ingredient[]>([]);
  const [servings, setServings] = useState(1);
  const [q, setQ] = useState('');
  const [share, setShare] = useState(false);
  const [manual, setManual] = useState(false);
  const [mName, setMName] = useState('');
  const [mMac, setMMac] = useState({ cal: '', p: '', c: '', f: '' });
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (visible) { setName(''); setItems([]); setServings(1); setQ(''); setShare(false); setManual(false); setMName(''); setMMac({ cal: '', p: '', c: '', f: '' }); } }, [visible]);

  const addBase = (b: FoodBase) => { setItems((r) => [...r, { id: rid(), base: b, amount: defaultUnit(b) === 'serving' ? 1 : 100, unit: defaultUnit(b) }]); setQ(''); };
  const results = q.trim()
    ? [...Object.values(st.savedFoods).filter((f) => f.name.toLowerCase().includes(q.toLowerCase())).map(savedToBase), ...searchGeneric(q)].slice(0, 10)
    : [];

  // Total across ingredients, then per serving.
  const total = items.reduce((a, it) => {
    const t = scale(it.base, it.amount, it.unit);
    const k = (x?: number) => x || 0;
    return { cal: a.cal + k(t.calories), p: a.p + k(t.protein), c: a.c + k(t.carbs), f: a.f + k(t.fat), fiber: a.fiber + k(t.fiber), sugar: a.sugar + k(t.sugar), sodium: a.sodium + k(t.sodium) };
  }, { cal: 0, p: 0, c: 0, f: 0, fiber: 0, sugar: 0, sodium: 0 });
  const per = (v: number) => Math.round(v / Math.max(1, servings));

  const save = async () => {
    if (!name.trim() || !items.length) return;
    setSaving(true);
    const micro: any = {};
    if (total.fiber) micro.fiber = per(total.fiber);
    if (total.sugar) micro.sugar = per(total.sugar);
    if (total.sodium) micro.sodium = per(total.sodium);
    const sf: SavedFood = { id: 'recipe-' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 50) + '-' + rid().slice(0, 4), name: name.trim(), per: 'serving', cal: per(total.cal), p: per(total.p), c: per(total.c), f: per(total.f), gramsPerServing: null, barcode: null, ...micro };
    await st.saveMyFood(sf);
    if (share) await st.saveGroupFood(sf);
    setSaving(false);
    st.showToast(share ? 'Recipe saved & shared' : 'Recipe saved to your foods');
    onClose();
  };

  return (
    <Sheet visible={visible} onClose={onClose} eyebrow="Recipe" title="Build a recipe" lead="Add ingredients — it totals the macros, then saves as one food you can log anytime.">
      <Label>Recipe name</Label>
      <Field value={name} onChangeText={setName} placeholder="e.g. My protein shake" />

      <Label>Ingredients</Label>
      {items.map((it) => {
        const t = scale(it.base, it.amount, it.unit);
        return (
          <View key={it.id} style={{ backgroundColor: C.nav, padding: 10, marginBottom: 6 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Text style={[s.body, { flex: 1 }]}>{it.base.name}</Text>
              <Text style={s.mut}>{t.calories} cal</Text>
              <Pressable onPress={() => setItems((r) => r.filter((x) => x.id !== it.id))} style={{ padding: 6, marginLeft: 6 }}><Icon name="close" size={16} color={C.mut} /></Pressable>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 }}>
              <Stepper value={it.amount} step={it.unit === 'g' || it.unit === 'ml' ? 10 : 0.5} min={0} width={64} onChange={(n) => setItems((r) => r.map((x) => (x.id === it.id ? { ...x, amount: n } : x)))} />
              <View style={{ flexDirection: 'row', gap: 4, flex: 1, flexWrap: 'wrap' }}>
                {unitsFor(it.base).map((u) => <Chip key={u} label={u} on={it.unit === u} onPress={() => setItems((r) => r.map((x) => (x.id === it.id ? { ...x, unit: u } : x)))} />)}
              </View>
            </View>
          </View>
        );
      })}

      {/* add an ingredient by search */}
      <Field value={q} onChangeText={setQ} placeholder="Search an ingredient to add…" />
      {results.map((b, i) => (
        <Pressable key={i} onPress={() => addBase(b)} style={{ flexDirection: 'row', backgroundColor: C.nav, padding: 10, marginTop: 6 }}>
          <Text style={[s.body, { flex: 1 }]}>{b.name}</Text>
          <Text style={s.mut}>{b.cal} cal/{b.per === '100g' ? '100g' : 'serving'}</Text>
        </Pressable>
      ))}

      <Pressable onPress={() => setManual((v) => !v)}><Text style={[s.mut, { color: C.pink, marginTop: 8 }]}>{manual ? '▴ Close' : '＋ Add a custom ingredient (your own macros)'}</Text></Pressable>
      {manual ? (
        <View style={{ marginTop: 8 }}>
          <Field value={mName} onChangeText={setMName} placeholder="Ingredient name" />
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
            {(['cal', 'p', 'c', 'f'] as const).map((k) => (
              <View key={k} style={{ flex: 1 }}>
                <Text style={[s.mut, { fontSize: 11 }]}>{k === 'cal' ? 'Cal' : k.toUpperCase()}</Text>
                <Field value={mMac[k]} onChangeText={(t) => setMMac({ ...mMac, [k]: t.replace(/[^0-9.]/g, '') })} keyboardType="decimal-pad" placeholder="0" style={{ textAlign: 'center' }} />
              </View>
            ))}
          </View>
          <Btn small title="Add ingredient" style={{ marginTop: 6, alignSelf: 'flex-start' }} onPress={() => {
            const n = (x: string) => Math.round(parseFloat(x) || 0);
            if (!mName.trim()) return;
            addBase({ name: mName.trim(), per: 'serving', cal: n(mMac.cal), p: n(mMac.p), c: n(mMac.c), f: n(mMac.f), gramsPerServing: null });
            setMName(''); setMMac({ cal: '', p: '', c: '', f: '' }); setManual(false);
          }} />
        </View>
      ) : null}

      {/* totals */}
      {items.length ? (
        <View style={{ backgroundColor: C.deep, padding: 12, marginTop: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text style={[s.body, { flex: 1 }]}>Makes</Text>
            <Stepper value={servings} step={1} min={1} width={60} onChange={(n) => setServings(Math.max(1, Math.round(n)))} />
            <Text style={[s.mut, { marginLeft: 8 }]}>serving{servings === 1 ? '' : 's'}</Text>
          </View>
          <Text style={{ fontFamily: F.cond, fontSize: 24, color: C.ink, marginTop: 8 }}>{per(total.cal)} cal<Text style={{ fontSize: 13, color: C.mut }}> per serving</Text></Text>
          <Text style={s.mut}>P {per(total.p)} · C {per(total.c)} · F {per(total.f)}{total.fiber ? ` · Fiber ${per(total.fiber)}` : ''} · whole recipe {Math.round(total.cal)} cal</Text>
        </View>
      ) : null}

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12 }}>
        <Switch value={share} onValueChange={setShare} trackColor={{ true: C.pink, false: C.line }} thumbColor="#fff" />
        <Text style={s.body}>Share with the group too</Text>
      </View>
      <Btn title={saving ? 'Saving…' : 'Save recipe'} kind="pink" disabled={saving || !name.trim() || !items.length} style={{ marginTop: 10 }} onPress={save} />
      <Text style={[s.mut, { marginTop: 6 }]}>Saved recipes show up in search under your foods — add them to any meal like a normal food.</Text>
    </Sheet>
  );
}

function ScanReview({ items, meal, day, onClose }: { items: ScannedItem[] | null; meal: FoodEntry['meal']; day: string; onClose: (added: boolean) => void }) {
  const st = useStore();
  const [rows, setRows] = useState<ScannedItem[]>([]);
  useEffect(() => { if (items) setRows(items.map((x) => ({ ...x }))); }, [items]);

  const setAmt = (i: number, next: number) => setRows((r) => r.map((x, j) => {
    if (j !== i) return x;
    const f = x.amount > 0 ? next / x.amount : 1; // scale macros with the serving
    const sc = (v: number | undefined) => (v != null ? Math.round(v * f) : undefined);
    return { ...x, amount: next, cal: Math.round(x.cal * f), p: Math.round(x.p * f), c: Math.round(x.c * f), f: Math.round(x.f * f), fiber: sc(x.fiber), sugar: sc(x.sugar), sodium: sc(x.sodium) };
  }));
  const setField = (i: number, k: keyof ScannedItem, v: any) => setRows((r) => r.map((x, j) => (j === i ? { ...x, [k]: v } : x)));

  const addAll = async () => {
    for (const x of rows) {
      const e: FoodEntry = { id: rid(), day, meal, name: x.name, calories: x.cal, protein: x.p, carbs: x.c, fat: x.f, servings: 1, amount: x.amount, unit: x.unit, barcode: null, at: Date.now(), ...pickMicros(x) };
      await st.addFood(e, null);
    }
    st.showToast(`Added ${rows.length} item${rows.length === 1 ? '' : 's'}`);
    onClose(true);
  };

  const total = rows.reduce((a, x) => a + x.cal, 0);
  return (
    <Sheet visible={!!items} onClose={() => onClose(false)} eyebrow="AI scan" title="Review & adjust" lead="Estimates from the photo — tweak the amounts and macros, then add.">
      {rows.map((x, i) => (
        <View key={i} style={{ backgroundColor: C.nav, padding: 10, marginBottom: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Field value={x.name} onChangeText={(t) => setField(i, 'name', t)} style={{ flex: 1 }} />
            <Pressable onPress={() => setRows((r) => r.filter((_, j) => j !== i))} style={{ padding: 6 }}><Icon name="close" size={16} color={C.mut} /></Pressable>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 }}>
            <Stepper value={x.amount} step={x.unit === 'g' ? 10 : 0.5} min={0} onChange={(n) => setAmt(i, n)} width={64} />
            <View style={{ flexDirection: 'row', gap: 4, flex: 1, flexWrap: 'wrap' }}>
              {(['g', 'oz', 'cup', 'piece', 'serving'] as const).map((u) => <Chip key={u} label={u} on={x.unit === u} onPress={() => setField(i, 'unit', u)} />)}
            </View>
          </View>
          <View style={{ flexDirection: 'row', gap: 6, marginTop: 6 }}>
            {(['cal', 'p', 'c', 'f'] as const).map((k) => (
              <View key={k} style={{ flex: 1 }}>
                <Text style={[s.mut, { fontSize: 11 }]}>{k === 'cal' ? 'Cal' : k.toUpperCase()}</Text>
                <Field value={String(x[k])} onChangeText={(t) => setField(i, k, Math.max(0, parseInt(t.replace(/[^0-9]/g, ''), 10) || 0))} keyboardType="number-pad" style={{ textAlign: 'center', paddingHorizontal: 2 }} />
              </View>
            ))}
          </View>
        </View>
      ))}
      {rows.length ? <Btn title={`Add ${rows.length} item${rows.length === 1 ? '' : 's'} · ${total} cal`} kind="pink" onPress={addAll} style={{ marginTop: 6 }} /> : <Text style={s.mut}>Nothing to add.</Text>}
    </Sheet>
  );
}

function KeyEditor({ label, placeholder, help, value, onSave }: { label: string; placeholder: string; help: string; value: string | null | undefined; onSave: (v: string | null) => void }) {
  const [open, setOpen] = useState(false);
  const [key, setKey] = useState('');
  useEffect(() => { setKey(value || ''); }, [open, value]);
  const has = !!value;
  return (
    <View style={{ marginTop: 10 }}>
      <Pressable onPress={() => setOpen((v) => !v)}>
        <Text style={[s.mut, { color: C.pink }]}>{has ? `✓ ${label} added` : `+ ${label}`} {open ? '▴' : '▾'}</Text>
      </Pressable>
      {open ? (
        <View style={{ marginTop: 8 }}>
          <Text style={s.mut}>{help}</Text>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
            <Field value={key} onChangeText={setKey} placeholder={placeholder} autoCapitalize="none" autoCorrect={false} style={{ flex: 1 }} />
            <Btn title="Save" kind="pink" onPress={() => { onSave(key.trim() || null); setOpen(false); }} />
          </View>
        </View>
      ) : null}
    </View>
  );
}

function DataKeyRow() {
  const st = useStore();
  return (
    <View style={{ marginTop: 14 }}>
      <KeyEditor label="USDA data key for more foods" placeholder="USDA API key" value={st.profile?.usdaKey}
        help="Free, instant key from fdc.nal.usda.gov/api-key-signup.html — paste it here for USDA's full food database (generic + US brands) in search."
        onSave={(v) => st.saveProfile({ usdaKey: v })} />
      {process.env.EXPO_PUBLIC_GEMINI_KEY ? <Text style={[s.mut, { marginTop: 10, color: C.ok }]}>✓ Meal scan is ready (shared key). Add your own key below only if you want your own separate daily limit.</Text> : null}
      <KeyEditor label="Gemini key for AI meal photo scan" placeholder="Gemini API key" value={st.profile?.geminiKey}
        help="Free key from aistudio.google.com/apikey — paste it to scan a photo of your meal and auto-estimate the foods & macros. Resets daily, never expires."
        onSave={(v) => st.saveProfile({ geminiKey: v })} />
      {st.profile?.geminiKey || process.env.EXPO_PUBLIC_GEMINI_KEY ? (
        <View style={{ marginTop: 8 }}>
          <Text style={[s.mut, { marginBottom: 4 }]}>Scan model</Text>
          <Segmented value={st.profile?.geminiModel || 'balanced'}
            options={[['fast', 'Most scans'], ['balanced', 'Balanced'], ['best', 'Best quality']]}
            onChange={(v) => st.saveProfile({ geminiModel: v as 'fast' | 'balanced' | 'best' })} />
          <Text style={[s.mut, { marginTop: 4 }]}>“Most scans” = highest free daily limit (lighter model). “Best quality” = most accurate but fewer scans/day. Balanced is the sweet spot.</Text>
        </View>
      ) : null}
    </View>
  );
}

function AddFood({ visible, day, onClose }: { visible: boolean; day: string; onClose: () => void }) {
  const st = useStore();
  const [meal, setMeal] = useState<FoodEntry['meal']>('lunch');
  const [q, setQ] = useState('');
  const [online, setOnline] = useState<FoodHit[]>([]);
  const [searching, setSearching] = useState(false);
  const [base, setBase] = useState<FoodBase | null>(null);
  const [amount, setAmount] = useState(1);
  const [unit, setUnit] = useState('serving');
  const [save, setSave] = useState(true);
  const [shareGroup, setShareGroup] = useState(false);
  const [manual, setManual] = useState<ManualMacros>({ cal: '', p: '', c: '', f: '', fiber: '', sugar: '', sodium: '' });
  const [scan, setScan] = useState(false);
  const [err, setErr] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiErr, setAiErr] = useState('');
  const [scanned, setScanned] = useState<ScannedItem[] | null>(null);
  const [recipe, setRecipe] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const runMealScan = async () => {
    setAiErr('');
    // A shared key baked in at build time (Expo env var) works for everyone; a
    // personal key in Settings overrides it and uses that person's own daily limit.
    const key = st.profile?.geminiKey || process.env.EXPO_PUBLIC_GEMINI_KEY || '';
    if (!key) { setAiErr('Add a free Gemini key (below) to use AI meal scan.'); return; }
    const uri = await pickPhoto(true, 1024, 0.6);
    if (!uri) return; // cancelled the camera
    setAiBusy(true);
    try {
      const r = await scanMeal(uri, key, st.profile?.geminiModel || 'balanced');
      if ('error' in r) setAiErr(r.error);
      else if (!r.items.length) setAiErr('No food detected — try a clearer, closer photo.');
      else setScanned(r.items);
    } catch {
      setAiErr('Scan failed — try again.');
    } finally {
      setAiBusy(false);
    }
  };

  useEffect(() => {
    if (!visible) return;
    setMeal(guessMeal()); setQ(''); setOnline([]); setBase(null); setAmount(1); setUnit('serving'); setSave(true); setShareGroup(false); setManual({ cal: '', p: '', c: '', f: '', fiber: '', sugar: '', sodium: '' }); setErr('');
  }, [visible]);

  // Debounced online database search while typing.
  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    if (base || q.trim().length < 3) { setOnline([]); return; }
    timer.current = setTimeout(async () => {
      setSearching(true);
      try { setOnline(await searchFoods(q.trim(), st.profile?.usdaKey)); } catch { /* offline */ }
      setSearching(false);
    }, 450);
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [q, base]);

  const pick = (b: FoodBase) => { setBase(b); setUnit(defaultUnit(b)); setAmount(1); setErr(''); };
  const savedMatches = Object.values(st.savedFoods).filter((f) => !q || f.name.toLowerCase().includes(q.toLowerCase())).slice(0, 8);
  const generic = searchGeneric(q);
  const groupMatches = Object.values(st.groupFoods).filter((f) => !q || f.name.toLowerCase().includes(q.toLowerCase())).slice(0, 8);

  const onCode = async (code: string) => {
    setScan(false); setSearching(true); setErr('');
    const known = Object.values(st.savedFoods).find((f) => f.barcode === code);
    if (known) { pick(savedToBase(known)); setSearching(false); return; }
    try {
      const h = await lookupBarcode(code);
      if (h) {
        pick(hitToBase(h));
        // Cache to the on-device database so it's searchable by name next time.
        st.saveMyFood({ id: rid(), name: h.name, per: h.per, cal: h.cal, p: h.p, c: h.c, f: h.f, gramsPerServing: h.gramsPerServing, barcode: h.barcode, ...pickMicros(h) });
      } else setErr('Not in the database. Type it in below and it’ll be saved.');
    }
    catch { setErr('Couldn’t look it up (no internet?).'); }
    setSearching(false);
  };

  const totals = base ? scale(base, amount || 0, unit) : { calories: Math.round(num(manual.cal)), protein: Math.round(num(manual.p)), carbs: Math.round(num(manual.c)), fat: Math.round(num(manual.f)) };

  const add = async () => {
    let b = base;
    let amt = amount, un = unit;
    if (!b) {
      if (!q.trim()) { setErr('Search for a food, scan it, or type a name.'); return; }
      if (!num(manual.cal)) { setErr('Enter the calories (or pick a food above).'); return; }
      b = { name: q.trim(), per: 'serving', cal: Math.round(num(manual.cal)), p: Math.round(num(manual.p)), c: Math.round(num(manual.c)), f: Math.round(num(manual.f)), gramsPerServing: null, barcode: null,
        ...(num(manual.fiber) ? { fiber: num(manual.fiber) } : {}), ...(num(manual.sugar) ? { sugar: num(manual.sugar) } : {}), ...(num(manual.sodium) ? { sodium: num(manual.sodium) } : {}) };
      amt = amount || 1; un = 'serving';
    }
    const t = scale(b, amt || 0, un);
    const entry: FoodEntry = { id: rid(), day, meal, name: b.name, calories: t.calories, protein: t.protein, carbs: t.carbs, fat: t.fat, servings: 1, amount: amt, unit: un, barcode: b.barcode || null, at: Date.now(), ...pickMicros(t) };
    const baseSave: SavedFood = { id: b.barcode || b.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 60) || rid(), name: b.name, per: b.per, cal: b.cal, p: b.p, c: b.c, f: b.f, gramsPerServing: b.gramsPerServing ?? null, barcode: b.barcode || null, ...pickMicros(b) };
    await st.addFood(entry, save ? baseSave : null);
    if (shareGroup) await st.saveGroupFood(baseSave);
    onClose(); st.showToast(shareGroup ? 'Added & shared with group' : 'Added');
  };

  return (
    <Sheet visible={visible} onClose={onClose} eyebrow="Food" title="Add food">
      <Label>Meal</Label>
      <View style={[s.row, { gap: 6 }]}>{MEALS.map(([k, l]) => <Chip key={k} label={l} on={meal === k} onPress={() => setMeal(k)} />)}</View>

      {!base ? (
        <>
          <Label>Search foods</Label>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Field value={q} onChangeText={setQ} placeholder="e.g. chicken breast, banana…" style={{ flex: 1 }} />
            <Btn title="Barcode" kind="pink" onPress={() => setScan(true)} />
          </View>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
            <Btn title={aiBusy ? 'Scanning…' : '📷 Scan meal (AI)'} disabled={aiBusy} style={{ flex: 1 }} onPress={runMealScan} />
            <Btn title="🍲 Recipe" style={{ flex: 1 }} onPress={() => setRecipe(true)} />
          </View>
          {aiErr ? <Text style={[s.err, { marginTop: 4 }]}>{aiErr}</Text> : null}
          {searching ? <ActivityIndicator color={C.pink} style={{ marginTop: 10 }} /> : null}
          {savedMatches.length ? <Text style={s.sec}>YOUR FOODS</Text> : null}
          {savedMatches.map((f) => <ResultRow key={'s' + f.id} name={f.name} sub={`${f.cal} cal / ${f.per === '100g' ? '100g' : 'serving'}`} onPress={() => pick(savedToBase(f))} onDelete={() => st.deleteSavedFood(f.id)} />)}
          {groupMatches.length ? <Text style={s.sec}>GROUP FOODS</Text> : null}
          {groupMatches.map((f) => <ResultRow key={'gr' + f.id} name={f.name} sub={`${f.cal} cal / ${f.per === '100g' ? '100g' : 'serving'} · shared`} onPress={() => pick(savedToBase(f))} onDelete={f.by === st.uid || st.meta?.owner === st.uid ? () => st.deleteGroupFood(f.id) : undefined} />)}
          {generic.length ? <Text style={s.sec}>COMMON & FAST FOOD</Text> : null}
          {generic.map((b, i) => <ResultRow key={'g' + i} name={b.name} sub={`${b.cal} cal / ${b.per === '100g' ? '100g' : 'serving'}`} onPress={() => pick(b)} />)}
          {online.length ? <Text style={s.sec}>DATABASE</Text> : null}
          {online.map((h, i) => <ResultRow key={'o' + i} name={h.name} sub={`${h.cal} cal / ${h.per === '100g' ? '100g' : 'serving'}`} onPress={() => pick(hitToBase(h))} />)}
          {q.trim() && !searching && !savedMatches.length && !generic.length && !online.length ? (
            <View style={{ marginTop: 10 }}>
              <Text style={[s.mut, { marginBottom: 8 }]}>No match — enter it by hand (per serving):</Text>
              <ManualFields manual={manual} setManual={setManual} />
              <Label>Servings</Label>
              <Stepper value={amount} step={0.5} min={0.25} onChange={setAmount} />
            </View>
          ) : null}
        </>
      ) : (
        <>
          <View style={[s.row, { alignItems: 'center', marginTop: 10 }]}>
            <Text style={[ps_t]}>{base.name.toUpperCase()}</Text>
            <Btn small title="Change" onPress={() => { setBase(null); }} />
          </View>
          <Label>Amount</Label>
          <View style={[s.row, { alignItems: 'center', gap: 10 }]}>
            <Stepper value={amount} step={unit === 'g' ? 10 : unit === 'oz' ? 0.5 : 0.5} min={0} onChange={setAmount} width={70} />
            <View style={{ flex: 1 }}>
              <View style={[s.row, { gap: 6 }]}>{unitsFor(base).map((u) => <Chip key={u} label={u} on={unit === u} onPress={() => setUnit(u)} />)}</View>
            </View>
          </View>
          <View style={{ backgroundColor: C.deep, padding: 12, marginTop: 12 }}>
            <Text style={{ fontFamily: F.cond, fontSize: 36, color: C.pink }}>{totals.calories} <Text style={{ fontSize: 18, color: C.mut }}>cal</Text></Text>
            <Text style={s.mut}>Protein {totals.protein}g · Carbs {totals.carbs}g · Fat {totals.fat}g</Text>
            <Text style={[s.mut, { marginTop: 2 }]}>{amountLabel(amount || 0, unit)}{(unit === 'cup' || unit === 'tbsp' || unit === 'tsp') ? ' (approx)' : ''}</Text>
          </View>
        </>
      )}

      <View style={[s.row, { alignItems: 'center', marginTop: 14, flexWrap: 'nowrap' }]}>
        <Switch value={save} onValueChange={setSave} trackColor={{ true: C.pink, false: C.line }} thumbColor="#fff" />
        <Text style={[s.body, { flex: 1 }]}>Save to My foods (just you)</Text>
      </View>
      <View style={[s.row, { alignItems: 'center', marginTop: 8, flexWrap: 'nowrap' }]}>
        <Switch value={shareGroup} onValueChange={setShareGroup} trackColor={{ true: C.pink, false: C.line }} thumbColor="#fff" />
        <Text style={[s.body, { flex: 1 }]}>Share as a group common food (everyone can use it)</Text>
      </View>
      <Text style={s.err}>{err}</Text>
      <Btn title={`Add ${totals.calories} cal`} kind="pink" onPress={add} />
      <Scanner visible={scan} onClose={() => setScan(false)} onCode={onCode} />
      <ScanReview items={scanned} meal={meal} day={day} onClose={(added) => { setScanned(null); if (added) onClose(); }} />
      <RecipeBuilder visible={recipe} onClose={() => setRecipe(false)} />
    </Sheet>
  );
}

const ps_t = { fontFamily: F.condB, fontSize: 20, color: C.ink, flex: 1 } as const;
function ResultRow({ name, sub, onPress, onDelete }: { name: string; sub: string; onPress: () => void; onDelete?: () => void }) {
  return (
    <Pressable onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: C.nav, borderLeftWidth: 4, borderLeftColor: C.pink, padding: 10, marginBottom: 6 }}>
      <View style={{ flex: 1 }}><Text style={{ fontFamily: F.bodyB, fontSize: 15, color: C.ink }}>{name}</Text><Text style={s.mut}>{sub}</Text></View>
      {onDelete ? <Pressable onPress={onDelete} hitSlop={8} style={{ padding: 6 }}><Icon name="close" size={16} color={C.mut} /></Pressable> : <Icon name="plus" size={18} color={C.pink} />}
    </Pressable>
  );
}
type ManualMacros = { cal: string; p: string; c: string; f: string; fiber: string; sugar: string; sodium: string };
function ManualFields({ manual, setManual }: { manual: ManualMacros; setManual: (m: any) => void }) {
  const [more, setMore] = useState(false);
  const cell = (k: keyof ManualMacros, l: string) => (
    <View key={k} style={{ flex: 1 }}>
      <Text style={[s.mut, { marginBottom: 4 }]}>{l}</Text>
      <Field value={manual[k]} onChangeText={(t) => setManual({ ...manual, [k]: t.replace(/[^0-9.]/g, '') })} keyboardType="decimal-pad" placeholder="0" style={{ textAlign: 'center', paddingHorizontal: 4 }} />
    </View>
  );
  return (
    <>
      <View style={{ flexDirection: 'row', gap: 8 }}>{cell('cal', 'Calories')}{cell('p', 'Protein')}{cell('c', 'Carbs')}{cell('f', 'Fat')}</View>
      <Pressable onPress={() => setMore((v) => !v)}><Text style={[s.mut, { color: C.pink, marginTop: 6 }]}>{more ? '▴ Fewer' : '▾ Fiber, sugar, sodium (optional)'}</Text></Pressable>
      {more ? <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>{cell('fiber', 'Fiber g')}{cell('sugar', 'Sugar g')}{cell('sodium', 'Sodium mg')}</View> : null}
    </>
  );
}

const EMPTY_NUT = { fiber: 0, sugar: 0, sodium: 0, potassium: 0, calcium: 0, iron: 0, vitC: 0, vitD: 0 };
// Daily micronutrient targets (adult general reference; limits for sodium/sugar).
const MICRO_ROWS: { key: keyof typeof EMPTY_NUT; label: string; unit: string; goal: number; limit?: boolean }[] = [
  { key: 'sodium', label: 'Sodium', unit: 'mg', goal: 2300, limit: true },
  { key: 'sugar', label: 'Sugar', unit: 'g', goal: 50, limit: true },
  { key: 'potassium', label: 'Potassium', unit: 'mg', goal: 3400 },
  { key: 'calcium', label: 'Calcium', unit: 'mg', goal: 1000 },
  { key: 'iron', label: 'Iron', unit: 'mg', goal: 18 },
  { key: 'vitC', label: 'Vitamin C', unit: 'mg', goal: 90 },
  { key: 'vitD', label: 'Vitamin D', unit: 'mcg', goal: 20 },
];
function NutrientPanel({ nut }: { nut: typeof EMPTY_NUT }) {
  const [open, setOpen] = useState(false);
  const anyData = MICRO_ROWS.some((r) => nut[r.key] > 0);
  return (
    <View style={{ marginTop: 10 }}>
      <Pressable onPress={() => setOpen((v) => !v)}><Text style={[s.mut, { color: C.pink }]}>{open ? '▴ Hide nutrients' : '▾ Sodium, sugar & vitamins'}</Text></Pressable>
      {open ? (
        <View style={{ marginTop: 6 }}>
          {MICRO_ROWS.map((r) => {
            const v = Math.round(nut[r.key] * 10) / 10;
            const pct = Math.min(100, (v / r.goal) * 100);
            const over = r.limit && v > r.goal;
            return (
              <View key={r.key} style={{ marginBottom: 6 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={s.body}>{r.label}</Text>
                  <Text style={[s.mut, over ? { color: C.bad } : null]}>{v}{r.unit} / {r.limit ? '≤' : ''}{r.goal}{r.unit}</Text>
                </View>
                <View style={{ height: 5, backgroundColor: C.deep, marginTop: 3 }}><View style={{ height: 5, width: `${pct}%`, backgroundColor: over ? C.bad : r.limit ? C.warn : C.ok }} /></View>
              </View>
            );
          })}
          <Text style={[s.mut, { marginTop: 2 }]}>{anyData ? 'Fills from barcode scans, USDA data and AI meal scans. Common-list foods may not include every micro.' : 'Vitamins & minerals fill in when you scan barcodes, add a USDA key, or use AI meal scan — most common-list foods only carry macros.'}</Text>
        </View>
      ) : null}
    </View>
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
  const [quick, setQuick] = useState(false);
  const [goalEdit, setGoalEdit] = useState(false);
  const [goalText, setGoalText] = useState('');
  const date = new Date(); date.setDate(date.getDate() + offset);
  const day = today(date);
  const entries = Object.values(st.food).filter((f) => f.day === day).sort((a, b) => a.at - b.at);
  const mult = (f: FoodEntry) => f.amount != null ? 1 : (f.servings || 1); // new entries store final totals; old ones used servings
  const tot = entries.reduce((a, f) => ({ cal: a.cal + f.calories * mult(f), p: a.p + f.protein * mult(f), c: a.c + f.carbs * mult(f), f: a.f + f.fat * mult(f) }), { cal: 0, p: 0, c: 0, f: 0 });
  // Sum extended nutrients (entries that have them).
  const micro = (k: keyof FoodEntry) => entries.reduce((a, f) => a + ((f[k] as number) || 0) * mult(f), 0);
  const nut = { fiber: micro('fiber'), sugar: micro('sugar'), sodium: micro('sodium'), potassium: micro('potassium'), calcium: micro('calcium'), iron: micro('iron'), vitC: micro('vitC'), vitD: micro('vitD') };
  const goal = st.profile?.calorieGoal || 2000;
  const exDay = Object.values(st.exercise).filter((e) => e.day === day).sort((a, b) => a.at - b.at);
  const exBurn = exDay.reduce((a, e) => a + e.kcal, 0);
  const stepsCount = (st.steps as any)[day]?.count ?? 0;
  const bw = Object.values(st.weights).sort((a, b) => b.at - a.at)[0]?.lb ?? st.profile?.startWeight ?? null;
  const stepBurn = bw && stepsCount ? stepsBurnKcal(stepsCount, bw) : 0;
  const workoutBurn = bw ? Object.values(st.workouts).filter((w) => w.by === st.uid && today(new Date(w.at)) === day).reduce((a, w) => a + workoutBurnKcal(w.sets, bw), 0) : 0;
  const burned = exBurn + stepBurn + workoutBurn;
  const left = goal - tot.cal + burned; // total you can still eat
  const baseLeft = goal - tot.cal;      // left on your base goal
  const allow = goal + burned;          // total allowance incl. earned calories
  const [exOpen, setExOpen] = useState(false);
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
            <Text style={{ fontFamily: F.cond, fontSize: 44, color: baseLeft >= 0 ? C.ink : C.bad, lineHeight: 46 }}>{Math.round(Math.abs(baseLeft)).toLocaleString()}</Text>
            <Text style={s.mut}>
              {baseLeft >= 0 ? 'calories left' : 'over'}
              {burned ? <Text style={{ color: C.warn, fontFamily: F.bodyB }}>  +{Math.round(burned).toLocaleString()} steps/workouts</Text> : null}
            </Text>
            <Text style={s.mut}>{Math.round(tot.cal).toLocaleString()} eaten{burned ? ` · ${Math.round(left).toLocaleString()} total left` : ''}</Text>
          </View>
          <Pressable onPress={() => { setGoalText(String(goal)); setGoalEdit(true); }}><Text style={[s.mut, { color: C.pink }]}>Goal {goal} ✎</Text></Pressable>
        </View>
        {/* bar: deep base, yellow = earned activity room, pink = eaten */}
        <View style={{ height: 10, backgroundColor: C.deep, marginVertical: 10, overflow: 'hidden' }}>
          {burned ? <View style={{ position: 'absolute', left: `${(goal / allow) * 100}%`, width: `${(burned / allow) * 100}%`, top: 0, bottom: 0, backgroundColor: C.warn }} /> : null}
          <View style={{ height: 10, width: `${Math.min(100, (tot.cal / allow) * 100)}%`, backgroundColor: baseLeft >= 0 ? C.pink : C.bad }} />
        </View>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Bar label="Protein" v={tot.p} goal={Math.round((goal * 0.3) / 4)} color={C.ok} />
          <Bar label="Carbs" v={tot.c} goal={Math.round((goal * 0.4) / 4)} color={C.warn} />
          <Bar label="Fat" v={tot.f} goal={Math.round((goal * 0.3) / 9)} color="#8ec5ff" />
          <Bar label="Fiber" v={Math.round(nut.fiber)} goal={st.profile?.sex === 'f' ? 25 : 38} color="#b388ff" />
        </View>
        <NutrientPanel nut={nut} />
        {goalEdit ? (
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
            <Field value={goalText} onChangeText={setGoalText} keyboardType="number-pad" style={{ flex: 1 }} />
            <Btn title="Save" kind="pink" onPress={() => { const g = Math.round(num(goalText)); if (g > 0) st.saveProfile({ calorieGoal: g }); setGoalEdit(false); }} />
          </View>
        ) : null}
      </Card>
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 6 }}>
        <Btn title="+ Add food" kind="pink" onPress={() => setAdding(true)} style={{ flex: 1 }} />
        <Btn title="🎤 Quick add" onPress={() => setQuick(true)} style={{ flex: 1 }} />
      </View>
      {MEALS.map(([k, l]) => {
        const xs = entries.filter((f) => f.meal === k);
        const cal = xs.reduce((a, f) => a + f.calories * mult(f), 0);
        return (
          <View key={k}>
            <Text style={s.sec}>{l.toUpperCase()}{xs.length ? ` · ${Math.round(cal)} CAL` : ''}</Text>
            {xs.map((f) => (
              <View key={f.id} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: C.nav, padding: 10, marginBottom: 6 }}>
                <View style={{ flex: 1 }}>
                  <Text style={s.body}>{f.name}{f.amount != null ? ` · ${amountLabel(f.amount, f.unit || 'serving')}` : f.servings !== 1 ? ` × ${f.servings}` : ''}</Text>
                  <Text style={s.mut}>{Math.round(f.calories * mult(f))} cal · P {Math.round(f.protein * mult(f))} · C {Math.round(f.carbs * mult(f))} · F {Math.round(f.fat * mult(f))}</Text>
                </View>
                <Pressable onPress={() => st.deleteFood(f.id)} style={{ padding: 8 }} accessibilityLabel={'Remove ' + f.name}><Icon name="close" size={16} color={C.mut} /></Pressable>
              </View>
            ))}
          </View>
        );
      })}
      <StepsRow day={day} burn={stepBurn} />

      <Text style={s.sec}>EXERCISE{exBurn ? ` · ${Math.round(exBurn)} CAL BURNED` : ''}</Text>
      {exDay.map((e) => (
        <View key={e.id} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: C.nav, padding: 10, marginBottom: 6 }}>
          <View style={{ flex: 1 }}>
            <Text style={s.body}>{e.name} · {e.minutes} min</Text>
            <Text style={[s.mut, { color: C.ok }]}>−{e.kcal} cal</Text>
          </View>
          <Pressable onPress={() => st.deleteExercise(e.id)} style={{ padding: 8 }} accessibilityLabel={'Remove ' + e.name}><Icon name="close" size={16} color={C.mut} /></Pressable>
        </View>
      ))}
      <Btn title="+ Log exercise" onPress={() => setExOpen(true)} style={{ marginTop: 2, marginBottom: 6 }} />

      <DataKeyRow />
      <Text style={[s.mut, { marginTop: 10 }]}>Your food log is private — only you can see it. Search uses Open Food Facts (US), plus USDA FoodData Central when a key is added. Exercise calories are estimates based on your weight.</Text>
      <AddFood visible={adding} day={day} onClose={() => setAdding(false)} />
      <QuickAddFood visible={quick} day={day} onClose={() => setQuick(false)} />
      <LogExercise visible={exOpen} day={day} onClose={() => setExOpen(false)} />
    </Screen>
  );
}
