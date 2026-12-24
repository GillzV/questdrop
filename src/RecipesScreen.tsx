import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Image, Linking, Pressable, Text, View } from 'react-native';
import { usePendingShare } from './shareState';
import { addPendingBuild, removePendingBuild, usePendingBuilds } from './buildState';
import { Btn, Card, Chip, Field, Label, Screen, Segmented, Sheet, Stepper, s } from './ui';
import { C, F } from './theme';
import { useStore, today } from './store';
import { rid, searchFoods, lookupBarcode, fetchLinkText, fetchWebRecipe, FoodHit } from './api';
import { extractRecipe, extractRecipeFromImage } from './gemini';
import { pickPhoto } from './photo';
import { transformIngredients, UnitSystem } from './recipescale';
import { Checklist } from './types';

// Build a grocery list (Checklist) from a recipe's ingredients and save it to the Lists hub.
function addToGrocery(st: ReturnType<typeof useStore>, r: UserRecipe) {
  const items = r.ingredients.map((t) => ({ id: rid(), text: t, done: false, by: st.uid!, doneAt: null, doneBy: null }));
  if (!items.length) { st.showToast('No ingredients to add'); return; }
  const list: Checklist = { id: rid(), title: `🛒 ${r.name}`, items, private: false, createdBy: st.uid!, created: Date.now() };
  st.saveList(list);
  st.showToast(`Grocery list made — ${items.length} items`);
}
import { FoodBase, scale, searchGeneric, unitsFor, defaultUnit, amountLabel } from './foods';
import { Scanner } from './FoodScreen';
import { FoodEntry, UserRecipe, RecipeItem } from './types';
import { RECIPE_LIBRARY, LIB_RATING, LibRecipe } from './mealplan';
import { parseFoodList } from './parsefood';
import { MicButton } from './MicButton';

const hitToBase = (h: FoodHit): FoodBase => ({ name: h.name, per: h.per, cal: h.cal, p: h.p, c: h.c, f: h.f, gramsPerServing: h.gramsPerServing, barcode: h.barcode });
const hitMicros = (h: FoodHit) => ({ fiber: h.fiber, sugar: h.sugar, sodium: h.sodium, potassium: h.potassium, calcium: h.calcium, iron: h.iron, vitC: h.vitC, vitD: h.vitD });
const itemToBase = (i: RecipeItem): FoodBase => ({ name: i.name, per: i.per, cal: i.cal, p: i.p, c: i.c, f: i.f, gramsPerServing: i.gramsPerServing, barcode: null });
type Row = { id: string; base: FoodBase; amount: number; unit: string };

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
  const [tab, setTab] = useState<'library' | 'mine' | 'shared'>('library');
  const mine = st.profile?.myRecipes ?? [];
  const [pendingShare] = usePendingShare();
  useEffect(() => { if (pendingShare) setTab('mine'); }, [pendingShare]);

  const sharedCount = Object.keys(st.groupRecipes).length;
  return (
    <Screen title="Recipes" onBack={onBack}>
      <View style={{ marginBottom: 10 }}>
        <Segmented value={tab} options={[['library', 'Library'], ['mine', `Mine${mine.length ? ` (${mine.length})` : ''}`], ['shared', `Shared${sharedCount ? ` (${sharedCount})` : ''}`]]} onChange={setTab} />
      </View>
      {tab === 'library' ? <Library st={st} /> : tab === 'mine' ? <MyRecipes st={st} recipes={mine} /> : <SharedRecipes st={st} />}
    </Screen>
  );
}

/* ---------------- recipes shared with the group ---------------- */
function SharedRecipes({ st }: { st: ReturnType<typeof useStore> }) {
  const recipes = Object.values(st.groupRecipes) as (UserRecipe & { by?: string })[];
  const [detail, setDetail] = useState<(UserRecipe & { by?: string }) | null>(null);
  const [folder, setFolder] = useState('All');
  const folders = ['All', ...Array.from(new Set(recipes.map((r) => r.folder).filter(Boolean) as string[]))];
  const shown = recipes.filter((r) => folder === 'All' || r.folder === folder);
  const nameOf = (uid?: string) => (uid && (st.members as any)[uid]?.name) || 'someone';
  const live = detail ? (st.groupRecipes as any)[detail.id] ?? null : null;

  const saveToMine = (r: UserRecipe) => {
    const mine = st.profile?.myRecipes ?? [];
    const copy = { ...r, id: rid(), by: undefined } as UserRecipe;
    st.saveProfile({ myRecipes: [...mine, copy] });
    st.showToast(`Saved “${r.name}” to your recipes`);
  };

  if (!recipes.length) return <Card><Text style={s.body}>No shared recipes yet. In “Mine”, open a recipe and tap 👥 Share to group — everyone in your group will see it here.</Text></Card>;
  return (
    <>
      {folders.length > 1 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
          {folders.map((f) => <Chip key={f} label={f === 'All' ? 'All' : '📁 ' + f} on={folder === f} onPress={() => setFolder(f)} />)}
        </View>
      ) : null}
      {shown.map((r) => (
        <Pressable key={r.id} onPress={() => setDetail(r)} style={{ backgroundColor: C.nav, marginBottom: 10, borderLeftWidth: 3, borderLeftColor: '#8ec5ff' }}>
          {r.image ? <Image source={{ uri: r.image }} style={{ width: '100%', height: 150 }} resizeMode="cover" /> : null}
          <View style={{ padding: 14, flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: C.ink, fontFamily: F.cond, fontSize: 22 }}>{r.emoji ? r.emoji + ' ' : ''}{r.name}</Text>
              <Text style={s.mut}>by {nameOf(r.by)}{r.folder ? ` · 📁 ${r.folder}` : ''}{r.kcal != null ? ` · ${r.kcal} cal` : ''}</Text>
            </View>
            <Text style={{ color: C.mut, fontSize: 22 }}>›</Text>
          </View>
        </Pressable>
      ))}
      {live ? (
        <RecipeDetail
          recipe={live}
          sharedBy={nameOf(live.by)}
          onClose={() => setDetail(null)}
          onToday={(m, label) => addToToday(st, label, m)}
          onGrocery={() => addToGrocery(st, live)}
          onSaveToMine={() => { saveToMine(live); }}
          onUnshare={live.by === st.uid ? () => { st.unshareRecipe(live.id); setDetail(null); } : undefined}
        />
      ) : null}
    </>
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

  const [menuOpen, setMenuOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importUrl, setImportUrl] = useState<string | undefined>(undefined);
  const [autoPhoto, setAutoPhoto] = useState(false);
  const [pendingShare, setPendingShare] = usePendingShare();
  useEffect(() => { if (pendingShare) { setImportUrl(pendingShare); setAutoPhoto(false); setImportOpen(true); setPendingShare(null); } }, [pendingShare]);

  const pick = (mode: 'scratch' | 'link' | 'web' | 'photo' | 'text') => {
    setMenuOpen(false);
    if (mode === 'scratch') { setEditing(null); setEditOpen(true); return; }
    setImportUrl(undefined); setAutoPhoto(mode === 'photo'); setImportOpen(true);
  };

  const [detail, setDetail] = useState<UserRecipe | null>(null);
  const [folder, setFolder] = useState('All');
  const folders = ['All', ...Array.from(new Set(recipes.map((r) => r.folder).filter(Boolean) as string[]))];
  const shown = recipes.filter((r) => folder === 'All' || r.folder === folder);
  const pendingBuilds = usePendingBuilds();
  // keep the open detail in sync with edits
  const live = detail ? recipes.find((r) => r.id === detail.id) ?? null : null;

  return (
    <>
      <Btn title="＋  Add a recipe" kind="pink" onPress={() => setMenuOpen(true)} style={{ marginBottom: 10 }} />
      <AddRecipeMenu visible={menuOpen} onClose={() => setMenuOpen(false)} onPick={pick} />

      {folders.length > 1 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
          {folders.map((f) => <Chip key={f} label={f === 'All' ? 'All' : '📁 ' + f} on={folder === f} onPress={() => setFolder(f)} />)}
        </View>
      ) : null}

      {pendingBuilds.map((b) => (
        <View key={b.id} style={{ backgroundColor: C.nav, marginBottom: 10, borderLeftWidth: 3, borderLeftColor: C.pink, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <ActivityIndicator color={C.pink} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: C.ink, fontFamily: F.cond, fontSize: 20 }}>{b.label}</Text>
            <Text style={s.mut}>Keep the app open — this takes a few seconds</Text>
          </View>
        </View>
      ))}

      {!recipes.length && !pendingBuilds.length ? (
        <Card><Text style={s.body}>No recipes yet. Tap “Add a recipe” to import one from a link, the web, a photo, or write your own.</Text></Card>
      ) : shown.map((r) => (
        <Pressable key={r.id} onPress={() => setDetail(r)} style={{ backgroundColor: C.nav, marginBottom: 10, borderLeftWidth: 3, borderLeftColor: C.pink }}>
          {r.image ? <Image source={{ uri: r.image }} style={{ width: '100%', height: 150 }} resizeMode="cover" /> : null}
          <View style={{ padding: 14, flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: C.ink, fontFamily: F.cond, fontSize: 22 }}>{r.emoji ? r.emoji + ' ' : ''}{r.name}</Text>
              <Text style={s.mut}>
                {r.folder ? `📁 ${r.folder} · ` : ''}{r.ingredients.length} ingredients{r.kcal != null ? ` · ${r.kcal} cal · P${r.p ?? 0}` : ''}
              </Text>
            </View>
            <Text style={{ color: C.mut, fontSize: 22 }}>›</Text>
          </View>
        </Pressable>
      ))}

      {live ? (
        <RecipeDetail
          recipe={live}
          shared={!!(st.groupRecipes as any)[live.id]}
          onClose={() => setDetail(null)}
          onEdit={() => { setEditing(live); setEditOpen(true); setDetail(null); }}
          onDelete={() => { remove(live.id); setDetail(null); }}
          onToday={(m, label) => addToToday(st, label, m)}
          onGrocery={() => addToGrocery(st, live)}
          onShare={() => { if ((st.groupRecipes as any)[live.id]) { st.showToast('Already shared'); } else { st.shareRecipe(live); st.showToast('Shared with your group'); } }}
        />
      ) : null}

      <RecipeEditor visible={editOpen} initial={editing} folders={folders.filter((f) => f !== 'All')} onClose={() => setEditOpen(false)} onSave={(r) => { save(r); setEditOpen(false); st.showToast('Recipe saved'); }} />
      <ImportSheet visible={importOpen} initialUrl={importUrl} autoPhoto={autoPhoto} onClose={() => setImportOpen(false)} onSaved={(r) => { save(r); setImportOpen(false); st.showToast(`Saved “${r.name}”`); }} />
    </>
  );
}

// Full recipe view with servings scaling + unit conversion.
function RecipeDetail({ recipe, onClose, onEdit, onDelete, onToday, onGrocery, onShare, shared, onUnshare, onSaveToMine, sharedBy }: {
  recipe: UserRecipe; onClose: () => void; onEdit?: () => void; onDelete?: () => void; onToday: (m: { cal: number; p: number; c: number; f: number }, label: string) => void; onGrocery: () => void;
  onShare?: () => void; shared?: boolean; onUnshare?: () => void; onSaveToMine?: () => void; sharedBy?: string;
}) {
  const base = Math.max(1, recipe.servings ?? 1);
  const [serv, setServ] = useState(base);
  const [sys, setSys] = useState<UnitSystem>('original');
  const factor = serv / base;
  const ingredients = useMemo(() => transformIngredients(recipe.ingredients, factor, sys), [recipe.ingredients, factor, sys]);

  // Logging by weight: total macros ÷ total weight × grams eaten.
  const whole = { cal: (recipe.kcal ?? 0) * base, p: (recipe.p ?? 0) * base, c: (recipe.c ?? 0) * base, f: (recipe.f ?? 0) * base };
  const [grams, setGrams] = useState('');
  const g = Math.max(0, parseFloat(grams.replace(',', '.')) || 0);
  const byWeight = recipe.totalGrams && recipe.totalGrams > 0 ? {
    cal: Math.round((whole.cal * g) / recipe.totalGrams),
    p: Math.round((whole.p * g) / recipe.totalGrams),
    c: Math.round((whole.c * g) / recipe.totalGrams),
    f: Math.round((whole.f * g) / recipe.totalGrams),
  } : null;

  return (
    <Sheet visible onClose={onClose} title={recipe.name}>
      {recipe.image ? <Image source={{ uri: recipe.image }} style={{ width: '100%', height: 190, marginBottom: 10 }} resizeMode="cover" /> : null}
      {sharedBy ? <Text style={[s.mut, { marginBottom: 4 }]}>Shared by {sharedBy}{recipe.folder ? ` · 📁 ${recipe.folder}` : ''}</Text> : null}
      {recipe.kcal != null ? <Text style={[s.mut, { marginBottom: 8 }]}>Per serving: {recipe.kcal} cal · P{recipe.p ?? 0} · C{recipe.c ?? 0} · F{recipe.f ?? 0}</Text> : null}

      {/* scale + convert */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
        <Text style={[s.body, { fontWeight: '700' }]}>Servings</Text>
        <Stepper value={serv} onChange={(n) => setServ(Math.max(1, n))} min={1} />
      </View>
      <Segmented value={sys} options={[['original', 'Original'], ['us', 'US'], ['metric', 'Metric']]} onChange={setSys} />

      <Text style={{ color: C.ink, fontFamily: F.condB, fontSize: 13, letterSpacing: 1, marginTop: 14, marginBottom: 4 }}>INGREDIENTS{serv !== base ? ` · ${serv} servings` : ''}</Text>
      {ingredients.map((x, j) => <Text key={j} style={s.body}>• {x}</Text>)}

      {recipe.steps.length ? <>
        <Text style={{ color: C.ink, fontFamily: F.condB, fontSize: 13, letterSpacing: 1, marginTop: 14, marginBottom: 4 }}>DIRECTIONS</Text>
        {recipe.steps.map((x, j) => <Text key={j} style={[s.mut, { marginBottom: 4 }]}>{j + 1}. {x}</Text>)}
      </> : null}

      {recipe.source ? (
        <Pressable onPress={() => Linking.openURL(recipe.source!)} style={{ marginTop: 12 }}>
          <Text style={{ color: '#8ec5ff', fontFamily: F.bodyB, fontSize: 15 }}>▶ Watch the original video</Text>
        </Pressable>
      ) : null}

      {recipe.kcal != null && recipe.totalGrams ? (
        <View style={{ backgroundColor: C.nav, padding: 12, marginTop: 14 }}>
          <Text style={{ color: C.ink, fontFamily: F.condB, fontSize: 13, letterSpacing: 1, marginBottom: 6 }}>LOG BY WEIGHT</Text>
          <Text style={[s.mut, { marginBottom: 8 }]}>Whole recipe is {recipe.totalGrams} g · {Math.round(whole.cal)} cal · P{Math.round(whole.p)} · C{Math.round(whole.c)} · F{Math.round(whole.f)}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ flex: 1 }}><Field value={grams} onChangeText={setGrams} keyboardType="numeric" placeholder="grams eaten, e.g. 400" /></View>
            <Text style={s.body}>g</Text>
          </View>
          {byWeight && g > 0 ? (
            <>
              <Text style={[s.body, { marginTop: 8 }]}>{byWeight.cal} cal · <Text style={{ color: C.ok, fontWeight: '700' }}>P{byWeight.p}</Text> · <Text style={{ color: C.warn, fontWeight: '700' }}>C{byWeight.c}</Text> · <Text style={{ color: '#8ec5ff', fontWeight: '700' }}>F{byWeight.f}</Text></Text>
              <Btn title={`＋ Add ${g}g to today`} kind="pink" small onPress={() => onToday(byWeight, `${recipe.name} (${g}g)`)} style={{ marginTop: 8 }} />
            </>
          ) : null}
        </View>
      ) : null}

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
        {recipe.kcal != null ? <Btn title="＋ Today (1 serving)" kind="pink" small onPress={() => onToday({ cal: recipe.kcal!, p: recipe.p ?? 0, c: recipe.c ?? 0, f: recipe.f ?? 0 }, recipe.name)} /> : null}
        <Btn title="🛒 Grocery list" small onPress={onGrocery} />
        {onSaveToMine ? <Btn title="♥ Save to mine" kind="pink" small onPress={onSaveToMine} /> : null}
        {onShare ? <Btn title={shared ? '👥 Shared ✓' : '👥 Share to group'} small onPress={onShare} /> : null}
        {onUnshare ? <Btn title="Unshare" kind="line" small onPress={onUnshare} /> : null}
        {onEdit ? <Btn title="Edit" small onPress={onEdit} /> : null}
        {onDelete ? <Btn title="Delete" kind="line" small onPress={onDelete} /> : null}
      </View>
      <Text style={[s.mut, { marginTop: 8 }]}>Scaling multiplies amounts; macros shown are per single serving. Conversions are approximate.</Text>
    </Sheet>
  );
}

// "Add a recipe" chooser — all the ways to add one, like a recipe app's add menu.
function AddRecipeMenu({ visible, onClose, onPick }: { visible: boolean; onClose: () => void; onPick: (m: 'scratch' | 'link' | 'web' | 'photo' | 'text') => void }) {
  const tiles: { m: 'scratch' | 'link' | 'web' | 'photo' | 'text'; emoji: string; label: string; sub: string }[] = [
    { m: 'link', emoji: '🔗', label: 'From a link', sub: 'TikTok, Reel, YouTube' },
    { m: 'web', emoji: '🌐', label: 'From the web', sub: 'any recipe website' },
    { m: 'photo', emoji: '🖼', label: 'From a photo', sub: 'screenshot or recipe card' },
    { m: 'text', emoji: '📝', label: 'From text', sub: 'paste a caption' },
    { m: 'scratch', emoji: '✏️', label: 'Write your own', sub: 'ingredients + steps' },
  ];
  return (
    <Sheet visible={visible} onClose={onClose} title="Add a recipe" lead="Save a recipe any way you like — most build it for you automatically.">
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {tiles.map((t) => (
          <Pressable key={t.m} onPress={() => onPick(t.m)} style={{ width: '47%', backgroundColor: C.nav, padding: 16, borderWidth: 1, borderColor: C.line, alignItems: 'center' }}>
            <Text style={{ fontSize: 34 }}>{t.emoji}</Text>
            <Text style={{ color: C.ink, fontFamily: F.condB, fontSize: 16, marginTop: 6, textAlign: 'center' }}>{t.label}</Text>
            <Text style={[s.mut, { textAlign: 'center', marginTop: 2 }]}>{t.sub}</Text>
          </Pressable>
        ))}
      </View>
    </Sheet>
  );
}

// Import a recipe from a video link (TikTok/IG/YouTube) — pulls the caption, AI structures it.
function ImportSheet({ visible, initialUrl, autoPhoto, onClose, onSaved }: { visible: boolean; initialUrl?: string; autoPhoto?: boolean; onClose: () => void; onSaved: (r: UserRecipe) => void }) {
  const st = useStore();
  const [url, setUrl] = useState('');
  const [caption, setCaption] = useState('');
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const [preview, setPreview] = useState<UserRecipe | null>(null);
  const [estimated, setEstimated] = useState(false);
  const [thumb, setThumb] = useState<string | undefined>(undefined);

  const key = st.profile?.geminiKey || process.env.EXPO_PUBLIC_GEMINI_KEY;

  const fetchCaption = async (u?: string) => {
    const link = (u ?? url).trim();
    if (!link) return;
    setBusy('fetch'); setErr('');
    const isSocial = /tiktok|instagram|facebook|youtube|youtu\.be|fb\.watch/i.test(link);
    // Recipe website → read its structured data directly (no AI key needed).
    if (!isSocial) {
      const web = await fetchWebRecipe(link);
      if (web && web.ingredients.length) {
        setBusy(''); setEstimated(web.cal == null);
        setPreview({ id: rid(), name: web.name, ingredients: web.ingredients, steps: web.steps, kcal: web.cal, p: web.p, c: web.c, f: web.f, servings: web.servings ?? 1, image: web.image, source: link });
        return;
      }
    }
    // Social post → pull the caption for the AI to structure.
    const r = await fetchLinkText(link);
    setBusy('');
    if (r) { setCaption((prev) => (prev ? prev + '\n' : '') + r.text); if (r.thumbnail) setThumb(r.thumbnail); }
    else setErr('Couldn’t read that link automatically — open the post, copy its caption, and paste it below.');
  };

  // On open: reset, and if a link was shared in, prefill it and auto-fetch its caption.
  React.useEffect(() => {
    if (!visible) return;
    setCaption(''); setErr(''); setPreview(null); setBusy(''); setThumb(undefined);
    setUrl(initialUrl ?? '');
    if (initialUrl) fetchCaption(initialUrl);
    else if (autoPhoto) fromPhoto(false);
  }, [visible, initialUrl]);

  // Build the recipe with AI in the BACKGROUND: close the sheet right away so the user can
  // browse the app, then save it to My Recipes and toast when it's ready.
  const buildInBackground = (input: string, isImage: boolean, img?: string, srcUrl?: string) => {
    const model = st.profile?.geminiModel ?? 'balanced';
    const buildId = rid();
    onClose();
    addPendingBuild({ id: buildId, label: isImage ? 'Reading photo…' : 'Building recipe…' });
    st.showToast('Building recipe… I’ll save it when it’s ready');
    (async () => {
      const res = isImage
        ? await extractRecipeFromImage(input, key!, model)
        : await extractRecipe(input, key!, model);
      removePendingBuild(buildId);
      if ('error' in res) { st.showToast(res.error); return; }
      const r = res.recipe;
      onSaved({ id: rid(), name: r.name, ingredients: r.ingredients, steps: r.steps, kcal: r.cal, p: r.p, c: r.c, f: r.f, servings: r.servings, image: img, source: srcUrl });
    })();
  };

  const parse = () => {
    const text = caption.trim();
    if (!text) { setErr('Fetch a link or paste the recipe caption first.'); return; }
    if (!key) { setErr('Add your Gemini key in the Food tab (⚙︎ keys) to use AI recipe import.'); return; }
    buildInBackground(text, false, thumb, url.trim() || undefined);
  };

  // Import from a photo or screenshot (recipe card, handwritten note, screenshot of a post).
  const fromPhoto = async (camera: boolean) => {
    if (!key) { setErr('Add your Gemini key in the Food tab (⚙︎ keys) to use AI recipe import.'); return; }
    const uri = await pickPhoto(camera, 1280, 0.7);
    if (!uri) return;
    buildInBackground(uri, true);
  };

  return (
    <Sheet visible={visible} onClose={onClose} eyebrow="Import" title="Recipe from a video link" lead="Paste a TikTok/Reel/YouTube link — I’ll read the caption where the recipe usually is and build it. Many videos only have the recipe in the description.">
      <Label>Video link</Label>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}><Field value={url} onChangeText={setUrl} placeholder="https://www.tiktok.com/…" autoCapitalize="none" /></View>
        <Btn title={busy === 'fetch' ? '…' : 'Fetch'} kind="pink" small onPress={() => fetchCaption()} disabled={!!busy || !url.trim()} />
      </View>

      <Label hint="auto-filled from the link, or paste it yourself">Recipe caption / text</Label>
      <Field value={caption} onChangeText={setCaption} multiline placeholder={'Paste the video’s caption here if the link can’t be read…'} style={{ minHeight: 120 }} />
      {err ? <Text style={[s.mut, { color: C.bad, marginTop: 4 }]}>{err}</Text> : null}
      <Btn title={busy === 'parse' ? 'Reading recipe…' : '✨  Build recipe with AI'} kind="pink" onPress={parse} disabled={!!busy || !caption.trim()} style={{ marginTop: 10 }} />

      <Label hint="AI reads the text in the image">Or import a photo / screenshot</Label>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Btn title="🖼  Screenshot" onPress={() => fromPhoto(false)} disabled={!!busy} style={{ flex: 1 }} />
        <Btn title="📷  Photo" onPress={() => fromPhoto(true)} disabled={!!busy} style={{ flex: 1 }} />
      </View>

      {preview ? (
        <View style={{ marginTop: 14, backgroundColor: C.nav, borderLeftWidth: 3, borderLeftColor: C.ok }}>
          {preview.image ? <Image source={{ uri: preview.image }} style={{ width: '100%', height: 170 }} resizeMode="cover" /> : null}
          <View style={{ padding: 14 }}>
          <Text style={{ color: C.ink, fontFamily: F.cond, fontSize: 22 }}>{preview.name}</Text>
          <Text style={[s.mut, { marginTop: 2 }]}>Makes {preview.servings} · per serving: {preview.kcal} cal · P{preview.p} · C{preview.c} · F{preview.f} {estimated ? '(AI estimate)' : '(from the post)'}</Text>
          <Text style={{ color: C.ink, fontFamily: F.condB, fontSize: 13, letterSpacing: 1, marginTop: 10, marginBottom: 4 }}>INGREDIENTS</Text>
          {preview.ingredients.map((x, j) => <Text key={j} style={s.body}>• {x}</Text>)}
          <Text style={{ color: C.ink, fontFamily: F.condB, fontSize: 13, letterSpacing: 1, marginTop: 10, marginBottom: 4 }}>STEPS</Text>
          {preview.steps.map((x, j) => <Text key={j} style={[s.mut, { marginBottom: 3 }]}>{j + 1}. {x}</Text>)}
          {preview.source ? (
            <Pressable onPress={() => Linking.openURL(preview.source!)} style={{ marginTop: 10 }}>
              <Text style={{ color: '#8ec5ff', fontFamily: F.bodyB, fontSize: 15 }}>▶ Watch the original video</Text>
            </Pressable>
          ) : null}
          <Btn title="♥  Save to my recipes" kind="pink" onPress={() => onSaved(preview)} style={{ marginTop: 12 }} />
          <Text style={[s.mut, { marginTop: 6 }]}>Saved with the link so you can rewatch it. You can edit amounts, steps or macros afterward. {estimated ? 'Macros are an AI guess — adjust if you have the real numbers.' : ''}</Text>
          </View>
        </View>
      ) : null}
    </Sheet>
  );
}

function RecipeEditor({ visible, initial, folders = [], onClose, onSave }: { visible: boolean; initial: UserRecipe | null; folders?: string[]; onClose: () => void; onSave: (r: UserRecipe) => void }) {
  const st = useStore();
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState('');
  const [folder, setFolder] = useState('');
  const [steps, setSteps] = useState('');
  const [servings, setServings] = useState(1);
  const [totalGrams, setTotalGrams] = useState('');
  const [rows, setRows] = useState<Row[]>([]);
  const [q, setQ] = useState('');
  const [online, setOnline] = useState<FoodHit[]>([]);
  const [scan, setScan] = useState(false);
  const [err, setErr] = useState('');

  React.useEffect(() => {
    if (!visible) { setScan(false); return; }
    setName(initial?.name ?? ''); setEmoji(initial?.emoji ?? ''); setSteps((initial?.steps ?? []).join('\n'));
    setFolder(initial?.folder ?? '');
    setServings(initial?.servings ?? 1);
    setTotalGrams(initial?.totalGrams ? String(initial.totalGrams) : '');
    setRows((initial?.items ?? []).map((i) => ({ id: rid(), base: itemToBase(i), amount: i.amount, unit: i.unit })));
    setQ(''); setOnline([]); setErr('');
  }, [visible, initial]);

  // debounce online food search
  React.useEffect(() => {
    if (q.trim().length < 2) { setOnline([]); return; }
    const t = setTimeout(async () => { try { setOnline(await searchFoods(q.trim(), st.profile?.usdaKey)); } catch { /* offline */ } }, 450);
    return () => clearTimeout(t);
  }, [q]);

  const addBase = (b: FoodBase, amount?: number, unit?: string) => { setRows((r) => [...r, { id: rid(), base: b, amount: amount ?? (b.per === '100g' ? 100 : 1), unit: unit ?? defaultUnit(b) }]); setQ(''); setOnline([]); setErr(''); };

  // Voice: speak a list of ingredients → match each and add as rows with amounts.
  const addSpoken = async (text: string) => {
    for (const it of parseFoodList(text)) {
      const saved = Object.values(st.savedFoods).find((f: any) => f.name.toLowerCase().includes(it.query));
      let base: FoodBase | null = saved ? { name: saved.name, per: saved.per, cal: saved.cal, p: saved.p, c: saved.c, f: saved.f, gramsPerServing: saved.gramsPerServing, barcode: saved.barcode } : (searchGeneric(it.query)[0] ?? null);
      if (!base) { try { const h = (await searchFoods(it.query, st.profile?.usdaKey))[0]; if (h) base = hitToBase(h); } catch {} }
      if (base) {
        const avail = unitsFor(base);
        const unit = it.unit && avail.includes(it.unit) ? it.unit : (it.isCount && avail.includes('serving') ? 'serving' : defaultUnit(base));
        addBase(base, it.amount, unit);
      } else setErr(`Couldn’t match “${it.query}” — search for it below.`);
    }
  };
  const onCode = async (code: string) => {
    setScan(false);
    const known = Object.values(st.savedFoods).find((f: any) => f.barcode === code);
    if (known) { addBase({ name: known.name, per: known.per, cal: known.cal, p: known.p, c: known.c, f: known.f, gramsPerServing: known.gramsPerServing, barcode: known.barcode }); return; }
    try {
      const h = await lookupBarcode(code);
      if (h) {
        addBase(hitToBase(h));
        // Cache to the on-device database so it's searchable by name next time.
        st.saveMyFood({ id: rid(), name: h.name, per: h.per, cal: h.cal, p: h.p, c: h.c, f: h.f, gramsPerServing: h.gramsPerServing, barcode: h.barcode, ...hitMicros(h) });
      } else setErr('Barcode not found — search by name instead.');
    } catch { setErr('Lookup failed — search by name instead.'); }
  };

  const results = useMemo(() => {
    if (q.trim().length < 1) return [] as FoodBase[];
    const saved = Object.values(st.savedFoods).filter((f: any) => f.name.toLowerCase().includes(q.toLowerCase())).map((f: any) => ({ name: f.name, per: f.per, cal: f.cal, p: f.p, c: f.c, f: f.f, gramsPerServing: f.gramsPerServing, barcode: f.barcode } as FoodBase));
    return [...saved, ...searchGeneric(q), ...online.map(hitToBase)].slice(0, 12);
  }, [q, online, st.savedFoods]);

  const total = rows.reduce((a, r) => { const t = scale(r.base, r.amount || 0, r.unit); a.cal += t.calories; a.p += t.protein; a.c += t.carbs; a.f += t.fat; return a; }, { cal: 0, p: 0, c: 0, f: 0 });
  const per = (n: number) => Math.round(n / Math.max(1, servings));

  const submit = () => {
    if (!name.trim()) { setErr('Give your recipe a name.'); return; }
    const items: RecipeItem[] = rows.map((r) => ({ name: r.base.name, per: r.base.per, cal: r.base.cal, p: r.base.p, c: r.base.c, f: r.base.f, gramsPerServing: r.base.gramsPerServing ?? null, amount: r.amount, unit: r.unit }));
    const ingredients = rows.map((r) => `${amountLabel(r.amount, r.unit)} ${r.base.name}`);
    onSave({
      id: initial?.id ?? rid(), name: name.trim(), emoji: emoji.trim() || undefined,
      ingredients, steps: steps.split('\n').map((l) => l.trim()).filter(Boolean),
      kcal: rows.length ? per(total.cal) : initial?.kcal, p: rows.length ? per(total.p) : initial?.p, c: rows.length ? per(total.c) : initial?.c, f: rows.length ? per(total.f) : initial?.f,
      servings, items, folder: folder.trim() || undefined,
      totalGrams: totalGrams.trim() ? Math.round(parseFloat(totalGrams.replace(',', '.'))) || undefined : undefined,
      image: initial?.image, source: initial?.source,
    });
  };

  return (
    <>
    <Sheet visible={visible} onClose={onClose} title={initial ? 'Edit recipe' : 'New recipe'} lead="Search or scan each ingredient — macros fill in automatically and split across your servings.">
      <Label>Name</Label>
      <Field value={name} onChangeText={setName} placeholder="e.g. Chicken burrito bowl" />
      <Label>Emoji (optional)</Label>
      <Field value={emoji} onChangeText={setEmoji} placeholder="🌯" maxLength={4} />
      <Label hint="group recipes together">Folder (optional)</Label>
      <Field value={folder} onChangeText={setFolder} placeholder="e.g. Dinner ideas" />
      {folders.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
          {folders.map((f) => <Chip key={f} label={'📁 ' + f} on={folder === f} onPress={() => setFolder(folder === f ? '' : f)} />)}
        </View>
      ) : null}

      <Label hint="say, search or scan">Ingredients</Label>
      <View style={{ marginBottom: 8 }}>
        <MicButton label="🎤  Speak ingredients" sub="Say: “chicken breast 170 grams, rice 1 cup, salsa 60 grams”" onPhrase={addSpoken} />
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}><Field value={q} onChangeText={setQ} placeholder="Search: ground beef, Ragu, pasta…" /></View>
        <Pressable onPress={() => setScan(true)} style={{ width: 48, backgroundColor: C.nav, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: C.line }}>
          <Text style={{ fontSize: 20 }}>📷</Text>
        </Pressable>
      </View>
      {err ? <Text style={[s.mut, { color: C.bad, marginTop: 4 }]}>{err}</Text> : null}
      {results.map((b, i) => (
        <Pressable key={b.name + i} onPress={() => addBase(b)} style={{ paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: C.line }}>
          <Text style={s.body}>{b.name}</Text>
          <Text style={s.mut}>{b.cal} cal · P{b.p} C{b.c} F{b.f} / {b.per === '100g' ? '100 g' : 'serving'}</Text>
        </Pressable>
      ))}

      {/* added ingredients with amount + live macros */}
      {rows.map((r) => {
        const t = scale(r.base, r.amount || 0, r.unit);
        return (
          <View key={r.id} style={{ backgroundColor: C.nav, padding: 10, marginTop: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Text style={[s.body, { flex: 1, fontWeight: '700' }]}>{r.base.name}</Text>
              <Pressable onPress={() => setRows((rs) => rs.filter((x) => x.id !== r.id))} hitSlop={8}><Text style={{ color: C.bad, fontFamily: F.bodyB }}>Remove</Text></Pressable>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 }}>
              <Stepper value={r.amount} onChange={(n) => setRows((rs) => rs.map((x) => (x.id === r.id ? { ...x, amount: n } : x)))} step={r.unit === 'g' || r.unit === 'ml' ? 10 : 1} />
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, flex: 1 }}>
                {unitsFor(r.base).map((u) => <Chip key={u} label={u} on={r.unit === u} onPress={() => setRows((rs) => rs.map((x) => (x.id === r.id ? { ...x, unit: u } : x)))} />)}
              </View>
            </View>
            <Text style={[s.mut, { marginTop: 4 }]}>{t.calories} cal · P{t.protein} · C{t.carbs} · F{t.fat}</Text>
          </View>
        );
      })}

      {/* servings + auto totals */}
      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 14 }}>
        <Text style={[s.body, { flex: 1, fontWeight: '700' }]}>Servings this makes</Text>
        <Stepper value={servings} onChange={setServings} min={1} />
      </View>
      <Label hint="optional — log by grams eaten instead of by serving (great for banana bread, casseroles, anything by the slice)">Total cooked weight (g)</Label>
      <Field value={totalGrams} onChangeText={setTotalGrams} keyboardType="numeric" placeholder="weigh the whole thing — e.g. 850" />
      {rows.length ? (
        <Card style={{ borderLeftColor: C.ok, marginTop: 10 }}>
          <Text style={s.sec}>PER SERVING (AUTO)</Text>
          <Text style={[s.body, { fontSize: 16 }]}>{per(total.cal)} cal · <Text style={{ color: C.ok, fontWeight: '700' }}>P{per(total.p)}</Text> · <Text style={{ color: C.warn, fontWeight: '700' }}>C{per(total.c)}</Text> · <Text style={{ color: '#8ec5ff', fontWeight: '700' }}>F{per(total.f)}</Text></Text>
          <Text style={s.mut}>Whole recipe: {Math.round(total.cal)} cal · P{Math.round(total.p)} · C{Math.round(total.c)} · F{Math.round(total.f)}</Text>
        </Card>
      ) : <Text style={[s.mut, { marginTop: 8 }]}>Add ingredients above and the macros calculate themselves.</Text>}

      <Label hint="one per line">Steps</Label>
      <Field value={steps} onChangeText={setSteps} placeholder={'Cook the beef\nBoil the pasta\nStir in the sauce'} multiline />

      <Btn title={initial ? 'Save changes' : 'Create recipe'} kind="pink" onPress={submit} style={{ marginTop: 14 }} />
    </Sheet>
    {/* Scanner rendered as a sibling (not nested in the Sheet modal) so the camera surface isn't hidden behind it on Android. */}
    <Scanner visible={scan} onClose={() => setScan(false)} onCode={onCode} />
    </>
  );
}
