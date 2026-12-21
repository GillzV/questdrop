import React, { useMemo, useState } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';
import { Btn, Card, Chip, Field, Label, Screen, Segmented, Sheet, s } from './ui';
import { C, F } from './theme';
import { useStore, today } from './store';
import { rid } from './api';
import { FoodEntry, UserRecipe } from './types';
import { RECIPE_LIBRARY, LIB_RATING, LibRecipe } from './mealplan';

// Log a recipe's macros into today's food tracker (meal slot picked by time of day).
function addToToday(st: ReturnType<typeof useStore>, name: string, m: { cal: number; p: number; c: number; f: number; fiber?: number }) {
  const h = new Date().getHours();
  const meal: FoodEntry['meal'] = h < 11 ? 'breakfast' : h < 16 ? 'lunch' : h < 21 ? 'dinner' : 'snack';
  st.addFood({
    id: rid(), day: today(), meal, name, calories: Math.round(m.cal), protein: Math.round(m.p), carbs: Math.round(m.c), fat: Math.round(m.f),
    servings: 1, amount: 1, unit: 'serving', barcode: null, at: Date.now(), fiber: Math.round(m.fiber ?? 0),
  } as FoodEntry);
  st.showToast(`Added “${name}” to today`);
}

export function RecipesScreen({ onBack }: { onBack: () => void }) {
  const st = useStore();
  const [tab, setTab] = useState<'library' | 'mine'>('library');
  const mine = st.profile?.myRecipes ?? [];

  return (
    <Screen title="Recipes" onBack={onBack}>
      <View style={{ marginBottom: 10 }}>
        <Segmented value={tab} options={[['library', 'Library'], ['mine', `My recipes${mine.length ? ` (${mine.length})` : ''}`]]} onChange={setTab} />
      </View>
      {tab === 'library' ? <Library st={st} /> : <MyRecipes st={st} recipes={mine} />}
    </Screen>
  );
}

/* ---------------- built-in high-protein library ---------------- */
function Library({ st }: { st: ReturnType<typeof useStore> }) {
  const [tag, setTag] = useState('All');
  const [order, setOrder] = useState<number[]>(() => RECIPE_LIBRARY.map((_, i) => i));
  const tags = ['All', ...Array.from(new Set(RECIPE_LIBRARY.map((r) => r.tag)))];
  const list = order.map((i) => RECIPE_LIBRARY[i]).filter((r) => tag === 'All' || r.tag === tag);

  return (
    <>
      <Text style={[s.mut, { marginBottom: 8 }]}>High-protein recipes built into the app. Ingredients and macros included; steps written for this app. Not medical advice.</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
        {tags.map((t) => <Chip key={t} label={t} on={tag === t} onPress={() => setTag(t)} />)}
      </View>
      <Btn title="🔀  Shuffle recipes" kind="pink" onPress={() => setOrder((p) => [...p].sort(() => Math.random() - 0.5))} style={{ marginBottom: 10 }} />
      {list.map((r) => <LibCard key={r.id} r={r} st={st} />)}
    </>
  );
}

function LibCard({ r, st }: { r: LibRecipe; st: ReturnType<typeof useStore> }) {
  const rating = r.rating ?? LIB_RATING[r.id] ?? 'Solid pick';
  return (
    <View style={{ backgroundColor: C.nav, marginBottom: 10, borderLeftWidth: 3, borderLeftColor: C.pink }}>
      <View style={{ backgroundColor: C.deep, paddingVertical: 16, alignItems: 'center' }}><Text style={{ fontSize: 44 }}>{r.emoji}</Text></View>
      <View style={{ padding: 14 }}>
        <Text style={{ color: C.ink, fontFamily: F.cond, fontSize: 22 }}>{r.name}</Text>
        <Text style={{ color: C.pink, fontFamily: F.bodyB, fontSize: 14, marginTop: 2 }}>★ {rating}</Text>
        <Text style={[s.mut, { marginTop: 2 }]}>{r.tag} · {r.minutes} min · {r.kcal} cal · P{r.p} · C{r.c} · F{r.f} · fiber {r.fiber}g</Text>
        <Text style={{ color: C.ink, fontFamily: F.condB, fontSize: 13, letterSpacing: 1, marginTop: 10, marginBottom: 4 }}>INGREDIENTS</Text>
        {r.ingredients.map((ing, j) => <Text key={j} style={s.body}>• {ing}</Text>)}
        <Text style={{ color: C.ink, fontFamily: F.condB, fontSize: 13, letterSpacing: 1, marginTop: 10, marginBottom: 4 }}>STEPS</Text>
        {r.steps.map((x, j) => <Text key={j} style={[s.mut, { marginBottom: 3 }]}>{j + 1}. {x}</Text>)}
        {r.tiktok ? (
          <Pressable onPress={() => Linking.openURL(`https://www.tiktok.com/search?q=${encodeURIComponent(r.tiktok!)}`)} style={{ marginTop: 10 }}>
            <Text style={{ color: '#8ec5ff', fontFamily: F.bodyB, fontSize: 15 }}>▶ Watch it made on TikTok</Text>
          </Pressable>
        ) : null}
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
          <Btn title="＋ Add to today" kind="pink" small onPress={() => addToToday(st, r.name, { cal: r.kcal, p: r.p, c: r.c, f: r.f, fiber: r.fiber })} style={{ flex: 1 }} />
          <Btn title="♥ Save" kind="line" small onPress={() => { st.saveMyFood({ id: rid(), name: r.name, per: 'serving', cal: r.kcal, p: r.p, c: r.c, f: r.f, gramsPerServing: null, barcode: null, fiber: r.fiber } as any); st.showToast(`Saved “${r.name}” to My Foods`); }} style={{ flex: 1 }} />
        </View>
      </View>
    </View>
  );
}

/* ---------------- user-created recipes ---------------- */
function MyRecipes({ st, recipes }: { st: ReturnType<typeof useStore>; recipes: UserRecipe[] }) {
  const [editOpen, setEditOpen] = useState(false);
  const [editing, setEditing] = useState<UserRecipe | null>(null);

  const save = (r: UserRecipe) => {
    const next = recipes.some((x) => x.id === r.id) ? recipes.map((x) => (x.id === r.id ? r : x)) : [...recipes, r];
    st.saveProfile({ myRecipes: next });
  };
  const remove = (id: string) => st.saveProfile({ myRecipes: recipes.filter((x) => x.id !== id) });

  return (
    <>
      <Btn title="＋  New recipe" kind="pink" onPress={() => { setEditing(null); setEditOpen(true); }} style={{ marginBottom: 10 }} />
      {!recipes.length ? (
        <Card><Text style={s.body}>No recipes yet. Tap “New recipe” to add your own with ingredients, steps and macros — then log it to your day in one tap.</Text></Card>
      ) : recipes.map((r) => (
        <View key={r.id} style={{ backgroundColor: C.nav, marginBottom: 10, borderLeftWidth: 3, borderLeftColor: C.pink, padding: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text style={{ color: C.ink, fontFamily: F.cond, fontSize: 22, flex: 1 }}>{r.emoji ? r.emoji + ' ' : ''}{r.name}</Text>
            <Pressable onPress={() => { setEditing(r); setEditOpen(true); }} hitSlop={8}><Text style={{ color: C.pink, fontFamily: F.bodyB }}>Edit</Text></Pressable>
          </View>
          {r.kcal != null ? <Text style={[s.mut, { marginTop: 2 }]}>{r.kcal} cal · P{r.p ?? 0} · C{r.c ?? 0} · F{r.f ?? 0}</Text> : null}
          {r.ingredients.length ? <>
            <Text style={{ color: C.ink, fontFamily: F.condB, fontSize: 13, letterSpacing: 1, marginTop: 10, marginBottom: 4 }}>INGREDIENTS</Text>
            {r.ingredients.map((ing, j) => <Text key={j} style={s.body}>• {ing}</Text>)}
          </> : null}
          {r.steps.length ? <>
            <Text style={{ color: C.ink, fontFamily: F.condB, fontSize: 13, letterSpacing: 1, marginTop: 10, marginBottom: 4 }}>STEPS</Text>
            {r.steps.map((x, j) => <Text key={j} style={[s.mut, { marginBottom: 3 }]}>{j + 1}. {x}</Text>)}
          </> : null}
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
            {r.kcal != null ? <Btn title="＋ Add to today" kind="pink" small onPress={() => addToToday(st, r.name, { cal: r.kcal!, p: r.p ?? 0, c: r.c ?? 0, f: r.f ?? 0 })} style={{ flex: 1 }} /> : null}
            <Btn title="Delete" kind="line" small onPress={() => remove(r.id)} style={{ flex: r.kcal != null ? 0.6 : 1 }} />
          </View>
        </View>
      ))}
      <RecipeEditor visible={editOpen} initial={editing} onClose={() => setEditOpen(false)} onSave={(r) => { save(r); setEditOpen(false); st.showToast('Recipe saved'); }} />
    </>
  );
}

function RecipeEditor({ visible, initial, onClose, onSave }: { visible: boolean; initial: UserRecipe | null; onClose: () => void; onSave: (r: UserRecipe) => void }) {
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState('');
  const [ing, setIng] = useState('');
  const [steps, setSteps] = useState('');
  const [cal, setCal] = useState(''); const [p, setP] = useState(''); const [c, setC] = useState(''); const [f, setF] = useState('');

  // Reset fields whenever the sheet opens for a new/edited recipe.
  React.useEffect(() => {
    if (!visible) return;
    setName(initial?.name ?? ''); setEmoji(initial?.emoji ?? '');
    setIng((initial?.ingredients ?? []).join('\n')); setSteps((initial?.steps ?? []).join('\n'));
    setCal(initial?.kcal?.toString() ?? ''); setP(initial?.p?.toString() ?? ''); setC(initial?.c?.toString() ?? ''); setF(initial?.f?.toString() ?? '');
  }, [visible, initial]);

  const num = (x: string) => { const n = parseFloat(x); return isNaN(n) ? undefined : Math.round(n); };
  const lines = (x: string) => x.split('\n').map((l) => l.trim()).filter(Boolean);

  const submit = () => {
    if (!name.trim()) return;
    onSave({
      id: initial?.id ?? rid(), name: name.trim(), emoji: emoji.trim() || undefined,
      ingredients: lines(ing), steps: lines(steps),
      kcal: num(cal), p: num(p), c: num(c), f: num(f),
    });
  };

  return (
    <Sheet visible={visible} onClose={onClose} title={initial ? 'Edit recipe' : 'New recipe'}>
      <Label>Name</Label>
      <Field value={name} onChangeText={setName} placeholder="e.g. Chicken burrito bowl" />
      <Label>Emoji (optional)</Label>
      <Field value={emoji} onChangeText={setEmoji} placeholder="🌯" maxLength={4} />
      <Label hint="one per line">Ingredients</Label>
      <Field value={ing} onChangeText={setIng} placeholder={'170 g chicken breast\n120 g rice\n60 g salsa'} multiline />
      <Label hint="one per line">Steps</Label>
      <Field value={steps} onChangeText={setSteps} placeholder={'Cook the chicken\nWarm the rice\nAssemble and top with salsa'} multiline />
      <Label hint="optional — lets you log it to your day">Macros per serving</Label>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}><Field value={cal} onChangeText={setCal} placeholder="cal" keyboardType="decimal-pad" /></View>
        <View style={{ flex: 1 }}><Field value={p} onChangeText={setP} placeholder="P (g)" keyboardType="decimal-pad" /></View>
        <View style={{ flex: 1 }}><Field value={c} onChangeText={setC} placeholder="C (g)" keyboardType="decimal-pad" /></View>
        <View style={{ flex: 1 }}><Field value={f} onChangeText={setF} placeholder="F (g)" keyboardType="decimal-pad" /></View>
      </View>
      <Btn title={initial ? 'Save changes' : 'Create recipe'} kind="pink" onPress={submit} style={{ marginTop: 14 }} />
    </Sheet>
  );
}
