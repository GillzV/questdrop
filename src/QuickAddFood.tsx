import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Btn, Chip, Field, Label, Sheet, Stepper, s } from './ui';
import { C, F } from './theme';
import { useStore, today } from './store';
import { rid, searchFoods } from './api';
import { FoodBase, scale, searchGeneric, unitsFor, defaultUnit } from './foods';
import { FoodEntry } from './types';
import { parseFoodList } from './parsefood';
import { MicButton } from './MicButton';

type Match = { id: string; query: string; base: FoodBase | null; amount: number; unit: string };

// pick the unit that best fits the matched food and the spoken unit
function resolveUnit(base: FoodBase, parsed: string, isCount: boolean): string {
  const avail = unitsFor(base);
  if (parsed && avail.includes(parsed)) return parsed;
  if ((isCount || !parsed) && avail.includes('serving')) return 'serving';
  return avail.includes(parsed) ? parsed : defaultUnit(base);
}

export function QuickAddFood({ visible, day, onClose }: { visible: boolean; day: string; onClose: () => void }) {
  const st = useStore();
  const [text, setText] = useState('');
  const [matches, setMatches] = useState<Match[] | null>(null);
  const [busy, setBusy] = useState(false);

  React.useEffect(() => { if (visible) { setText(''); setMatches(null); } }, [visible]);

  const parse = async () => {
    const parsed = parseFoodList(text);
    if (!parsed.length) return;
    setBusy(true);
    const savedList = Object.values(st.savedFoods);
    const out: Match[] = [];
    for (const it of parsed) {
      const saved = savedList.find((f: any) => f.name.toLowerCase().includes(it.query));
      let base: FoodBase | null = saved ? { name: saved.name, per: saved.per, cal: saved.cal, p: saved.p, c: saved.c, f: saved.f, gramsPerServing: saved.gramsPerServing, barcode: saved.barcode } : (searchGeneric(it.query)[0] ?? null);
      if (!base) {
        try { const h = (await searchFoods(it.query, st.profile?.usdaKey))[0]; if (h) base = { name: h.name, per: h.per, cal: h.cal, p: h.p, c: h.c, f: h.f, gramsPerServing: h.gramsPerServing, barcode: h.barcode }; } catch { /* offline */ }
      }
      const unit = base ? resolveUnit(base, it.unit, it.isCount) : it.unit || 'g';
      out.push({ id: rid(), query: it.query, base, amount: it.amount, unit });
    }
    setMatches(out);
    setBusy(false);
  };

  const set = (id: string, patch: Partial<Match>) => setMatches((m) => m!.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  const matched = (matches ?? []).filter((m) => m.base);

  const addAll = () => {
    const h = new Date().getHours();
    const meal: FoodEntry['meal'] = h < 11 ? 'breakfast' : h < 16 ? 'lunch' : h < 21 ? 'dinner' : 'snack';
    for (const m of matched) {
      const t = scale(m.base!, m.amount || 0, m.unit);
      st.addFood({ id: rid(), day, meal, name: m.base!.name, calories: t.calories, protein: t.protein, carbs: t.carbs, fat: t.fat, servings: 1, amount: m.amount, unit: m.unit, barcode: null, at: Date.now(), fiber: (t as any).fiber } as FoodEntry);
    }
    st.showToast(`Added ${matched.length} item${matched.length > 1 ? 's' : ''}`);
    onClose();
  };

  return (
    <Sheet visible={visible} onClose={onClose} eyebrow="Quick add" title="Say or type a list" lead="List everything at once — each item logs separately. Tap the mic and just talk; filler words are fine.">
      <View style={{ marginBottom: 10 }}>
        <MicButton label="🎤  Hold a convo — tap to talk" sub="Say: “ground beef 500 grams, pasta 454 grams, three eggs”" onPhrase={(t) => setText((prev) => (prev ? prev.trim() + ', ' : '') + t)} />
      </View>
      <Field value={text} onChangeText={setText} multiline placeholder={'ground beef 500 g\npasta 454 g\n3 eggs\ngreat value rice 1 cup'} style={{ minHeight: 110 }} />
      <Btn title={busy ? 'Matching…' : '✨  Parse list'} kind="pink" onPress={parse} disabled={busy || !text.trim()} style={{ marginTop: 10 }} />

      {matches ? (
        <>
          <Label>{`${matched.length} of ${matches.length} matched`}</Label>
          {matches.map((m) => (
            <View key={m.id} style={{ backgroundColor: C.nav, padding: 10, marginBottom: 6, borderLeftWidth: 3, borderLeftColor: m.base ? C.pink : C.bad }}>
              {m.base ? (
                <>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Text style={[s.body, { flex: 1, fontWeight: '700' }]}>{m.base.name}</Text>
                    <Pressable onPress={() => setMatches((mm) => mm!.filter((x) => x.id !== m.id))} hitSlop={8}><Text style={{ color: C.bad, fontFamily: F.bodyB }}>Remove</Text></Pressable>
                  </View>
                  <Text style={s.mut}>heard: “{m.query}”</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 }}>
                    <Stepper value={m.amount} onChange={(n) => set(m.id, { amount: n })} step={m.unit === 'g' || m.unit === 'ml' ? 10 : 1} />
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, flex: 1 }}>
                      {unitsFor(m.base).map((u) => <Chip key={u} label={u} on={m.unit === u} onPress={() => set(m.id, { unit: u })} />)}
                    </View>
                  </View>
                  {(() => { const t = scale(m.base!, m.amount || 0, m.unit); return <Text style={[s.mut, { marginTop: 4 }]}>{t.calories} cal · P{t.protein} · C{t.carbs} · F{t.fat}</Text>; })()}
                </>
              ) : (
                <Text style={s.body}>Couldn’t match “{m.query}” — add it from the normal search/scan instead.</Text>
              )}
            </View>
          ))}
          <Btn title={`＋  Add ${matched.length} to ${day === today() ? 'today' : 'log'}`} kind="pink" onPress={addAll} disabled={!matched.length} style={{ marginTop: 6 }} />
        </>
      ) : null}
    </Sheet>
  );
}
