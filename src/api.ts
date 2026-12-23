import AsyncStorage from '@react-native-async-storage/async-storage';
import { initializeApp, getApps } from 'firebase/app';
import { initializeAuth, getAuth, signInAnonymously, onAuthStateChanged, Auth } from 'firebase/auth';
import {
  getFirestore, initializeFirestore, doc, getDoc, getDocs, setDoc, deleteDoc, collection, onSnapshot, updateDoc,
  arrayUnion, arrayRemove, query, where, orderBy, limit, writeBatch, Firestore, DocumentData,
} from 'firebase/firestore';
import { firebaseConfig } from './firebaseConfig';
import type { GroupMeta, Invite, Member, Profile } from './types';

// getReactNativePersistence only exists in Firebase's React Native build, which Metro picks automatically.
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { getReactNativePersistence } = require('firebase/auth') as { getReactNativePersistence: (s: unknown) => any };

let auth: Auth;
let db: Firestore;
function init() {
  if (db) return;
  const app = getApps()[0] || initializeApp(firebaseConfig);
  try { auth = initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) }); } catch { auth = getAuth(app); }
  // Force long-polling: the default streaming transport silently fails to sync writes on some
  // Android devices and networks (changes show locally but never reach other phones).
  try { db = initializeFirestore(app, { experimentalForceLongPolling: true }); } catch { db = getFirestore(app); }
}

/** Signs in anonymously once; the same id is kept on this phone across launches. */
export function ensureUser(): Promise<string> {
  init();
  return new Promise((resolve, reject) => {
    const off = onAuthStateChanged(auth, (u) => { if (u) { off(); resolve(u.uid); } });
    if (!auth.currentUser) signInAnonymously(auth).catch((e) => { off(); reject(e); });
  });
}

/** Firestore rejects `undefined`; strip it. */
export const clean = <T,>(o: T): T => JSON.parse(JSON.stringify(o, (_k, v) => (v === undefined ? null : v)));
export const rid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const longId = () => Array.from({ length: 20 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)]).join('');

// Invite codes: 6 characters, no look-alikes (0/O, 1/I/L). Each one works for 5 minutes.
const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const newCode = () => Array.from({ length: 6 }, () => ABC[Math.floor(Math.random() * ABC.length)]).join('');
export const normalizeCode = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
export const INVITE_MS = 5 * 60 * 1000;

/* ---------- profile (private) ---------- */
export async function getProfile(uid: string): Promise<Profile | null> {
  const s = await getDoc(doc(db, 'users', uid));
  return s.exists() ? (s.data() as Profile) : null;
}
export const saveProfile = (uid: string, p: Profile) => setDoc(doc(db, 'users', uid), clean(p));

/* ---------- groups ---------- */
export async function getGroup(gid: string): Promise<GroupMeta | null> {
  const s = await getDoc(doc(db, 'groups', gid));
  return s.exists() ? (s.data() as GroupMeta) : null;
}

export async function createGroup(name: string, me: Member): Promise<string> {
  const gid = longId();
  const meta: GroupMeta = { code: gid, name, owner: me.id, banned: [], created: Date.now() };
  await setDoc(doc(db, 'groups', gid), meta);
  await setDoc(doc(db, 'groups', gid, 'members', me.id), clean({ ...me, invite: null }));
  return gid;
}

/** Makes a fresh 6-character code that works for 5 minutes. */
export async function createInvite(gid: string, groupName: string, uid: string): Promise<Invite> {
  for (let i = 0; i < 6; i++) {
    const code = newCode();
    const old = await getDoc(doc(db, 'invites', code)).catch(() => null);
    if (old && old.exists() && (old.data() as Invite).expiresAt > Date.now()) continue;
    const inv: Invite = { code, groupId: gid, groupName, createdBy: uid, expiresAt: Date.now() + INVITE_MS };
    await setDoc(doc(db, 'invites', code), inv);
    return inv;
  }
  throw new Error('Could not make a code');
}

export async function getInvite(code: string): Promise<Invite | null> {
  const s = await getDoc(doc(db, 'invites', code));
  return s.exists() ? (s.data() as Invite) : null;
}

/** Joining = writing your own member doc with a valid, unexpired invite. The rules check it. */
export async function joinWithInvite(inv: Invite, me: Member) {
  await setDoc(doc(db, 'groups', inv.groupId, 'members', me.id), clean({ ...me, invite: inv.code }));
}

export async function isMember(gid: string, uid: string) {
  const s = await getDoc(doc(db, 'groups', gid, 'members', uid)).catch(() => null);
  return !!(s && s.exists());
}

export const saveMember = (gid: string, m: Member) => setDoc(doc(db, 'groups', gid, 'members', m.id), clean(m));
export const leaveGroup = (gid: string, uid: string) => deleteDoc(doc(db, 'groups', gid, 'members', uid));
export async function removeMember(gid: string, uid: string) {
  await updateDoc(doc(db, 'groups', gid), { banned: arrayUnion(uid) });
  await deleteDoc(doc(db, 'groups', gid, 'members', uid));
}

/* ---------- generic group collections ---------- */
export type Col = 'quests' | 'rewards' | 'places' | 'lists' | 'workouts' | 'trips' | 'visits' | 'live' | 'alerts' | 'foods' | 'recipes';
export const put = <T extends { id: string }>(gid: string, col: Col, o: T) => setDoc(doc(db, 'groups', gid, col, o.id), clean(o));
export const del = (gid: string, col: Col, id: string) => deleteDoc(doc(db, 'groups', gid, col, id));
export async function delMany(gid: string, col: Col, ids: string[]) {
  for (let i = 0; i < ids.length; i += 400) {
    const b = writeBatch(db);
    ids.slice(i, i + 400).forEach((id) => b.delete(doc(db, 'groups', gid, col, id)));
    await b.commit();
  }
}
export const setAdmins = (gid: string, admins: string[]) => updateDoc(doc(db, 'groups', gid), { admins });
export const sendAlert = (gid: string, a: { id: string; to: string; by: string; kind: string; at: number; msg?: string | null }) => setDoc(doc(db, 'groups', gid, 'alerts', a.id), a);
export const joinPlace = (gid: string, pid: string, uid: string) => updateDoc(doc(db, 'groups', gid, 'places', pid), { members: arrayUnion(uid) });
export const leavePlace = (gid: string, pid: string, uid: string) => updateDoc(doc(db, 'groups', gid, 'places', pid), { members: arrayRemove(uid) });

type Listener = (rows: Record<string, any>) => void;
const toMap = (docs: { data: () => DocumentData }[]) => {
  const m: Record<string, any> = {};
  docs.forEach((d) => { const v = d.data(); if (v && v.id) m[v.id] = v; });
  return m;
};

/** Live-subscribes to everything in a group. Returns an unsubscribe function. */
export const HISTORY_DAYS = 14;
export function subscribeGroup(gid: string, uid: string, on: { meta: (m: GroupMeta | null) => void } & Partial<Record<Col | 'myLists' | 'savedTrips' | 'savedVisits' | 'groupFoods' | 'groupRecipes', Listener>> & { members: Listener; alerts?: Listener }, onError: (e: Error) => void) {
  const g = (c: string) => collection(db, 'groups', gid, c);
  const since = Date.now() - 1000 * 60 * 60 * 24 * 60; // last 60 days of history
  const offs = [
    onSnapshot(doc(db, 'groups', gid), (s) => on.meta(s.exists() ? (s.data() as GroupMeta) : null), onError),
    onSnapshot(g('members'), (s) => on.members(toMap(s.docs)), onError),
  ];
  const sub = (key: Col | 'myLists' | 'savedTrips' | 'savedVisits' | 'groupFoods' | 'groupRecipes', q: ReturnType<typeof query> | ReturnType<typeof collection>) => {
    const f = on[key];
    if (f) offs.push(onSnapshot(q as any, (s: any) => f(toMap(s.docs)), () => {}));
  };
  sub('quests', g('quests'));
  sub('rewards', g('rewards'));
  sub('places', g('places'));
  sub('lists', query(g('lists'), where('private', '==', false)));
  sub('myLists', query(g('lists'), where('createdBy', '==', uid)));
  sub('workouts', query(g('workouts'), where('at', '>=', since)));
  const hist = Date.now() - HISTORY_DAYS * 864e5;
  sub('trips', query(g('trips'), where('startAt', '>=', hist)));
  sub('visits', query(g('visits'), where('arrivedAt', '>=', hist)));
  sub('savedTrips', query(g('trips'), where('saved', '==', true)));
  sub('savedVisits', query(g('visits'), where('saved', '==', true)));
  sub('live', g('live'));
  sub('groupFoods', g('foods'));
  sub('groupRecipes', g('recipes'));
  offs.push(onSnapshot(query(g('alerts'), where('to', '==', uid), where('at', '>=', Date.now() - 60000)), (sn) => { (on as any).alerts?.(toMap((sn as any).docs)); }, () => {}));
  return () => offs.forEach((f) => f());
}

/** Deletes your own drives and visits in a time range (ms). Saved ones are kept unless includeSaved. */
export async function deleteMyHistory(gid: string, uid: string, opts: { from?: number; to?: number; includeSaved?: boolean }) {
  const from = opts.from ?? 0, to = opts.to ?? Number.MAX_SAFE_INTEGER;
  let n = 0;
  for (const [col, tField] of [['trips', 'startAt'], ['visits', 'arrivedAt']] as const) {
    const snap = await getDocs(query(collection(db, 'groups', gid, col), where('by', '==', uid)));
    const ids = snap.docs.map((d) => d.data())
      .filter((d: any) => (opts.includeSaved || !d.saved) && d[tField] >= from && d[tField] < to)
      .map((d: any) => d.id as string);
    await delMany(gid, col, ids);
    n += ids.length;
  }
  return n;
}

/** Searches stores/places within `radiusMi` of a center point (free OpenStreetMap Nominatim), nearest first. */
export async function searchPlaces(q: string, center: [number, number], radiusMi = 20) {
  const [clng, clat] = center;
  const dLat = radiusMi / 69;
  const dLng = radiusMi / (69 * Math.max(0.2, Math.cos((clat * Math.PI) / 180)));
  const w = clng - dLng, e = clng + dLng, n = clat + dLat, s = clat - dLat;
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=30&q=${encodeURIComponent(q)}&viewbox=${w},${n},${e},${s}&bounded=1`;
  const r = await fetch(url, { headers: { 'User-Agent': 'QuestDrop/1.2 (Android app; personal use)', 'Accept-Language': 'en' } });
  const j = (await r.json()) as { lat: string; lon: string; name: string; display_name: string; category: string; type: string }[];
  const mi = (lat: number, lng: number) => {
    const R = 3958.8, tr = Math.PI / 180;
    const a = Math.sin(((lat - clat) * tr) / 2) ** 2 + Math.cos(clat * tr) * Math.cos(lat * tr) * Math.sin(((lng - clng) * tr) / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(a));
  };
  return j.map((x) => ({ name: x.name || x.display_name.split(',')[0], address: x.display_name.split(',').slice(1, 3).join(',').trim(), lat: Number(x.lat), lng: Number(x.lon), cls: x.category, subclass: x.type, _mi: mi(Number(x.lat), Number(x.lon)) }))
    .filter((x) => x._mi <= radiusMi + 1)
    .sort((a, b) => a._mi - b._mi);
}

/* ---------- media (photos/videos) stored in Firestore chunks: free, no paid Storage needed ---------- */
const CHUNK = 700_000; // characters of base64 per document (docs max ~1 MB)
export async function uploadMedia(gid: string, base64: string, mime: string, by: string): Promise<string> {
  const id = rid();
  const n = Math.ceil(base64.length / CHUNK);
  await setDoc(doc(db, 'groups', gid, 'media', id), { id, mime, n, by, size: base64.length, at: Date.now() });
  for (let i = 0; i < n; i++) {
    await setDoc(doc(db, 'groups', gid, 'media', id, 'chunks', String(i)), { i, d: base64.slice(i * CHUNK, (i + 1) * CHUNK) });
  }
  return id;
}
export async function downloadMedia(gid: string, id: string): Promise<{ mime: string; base64: string } | null> {
  const m = await getDoc(doc(db, 'groups', gid, 'media', id));
  if (!m.exists()) return null;
  const meta = m.data() as { mime: string; n: number };
  const parts: string[] = [];
  for (let i = 0; i < meta.n; i++) {
    const c = await getDoc(doc(db, 'groups', gid, 'media', id, 'chunks', String(i)));
    if (!c.exists()) return null;
    parts.push((c.data() as { d: string }).d);
  }
  return { mime: meta.mime, base64: parts.join('') };
}
export async function deleteMedia(gid: string, id: string) {
  const m = await getDoc(doc(db, 'groups', gid, 'media', id)).catch(() => null);
  if (!m || !m.exists()) return;
  const n = (m.data() as { n: number }).n;
  for (let i = 0; i < n; i++) await deleteDoc(doc(db, 'groups', gid, 'media', id, 'chunks', String(i))).catch(() => {});
  await deleteDoc(doc(db, 'groups', gid, 'media', id)).catch(() => {});
}

/* ---------- personal food log (private to you) ---------- */
export const putFood = <T extends { id: string }>(uid: string, col: 'food' | 'foods', o: T) => setDoc(doc(db, 'users', uid, col, o.id), clean(o));
export const delFood = (uid: string, col: 'food' | 'foods', id: string) => deleteDoc(doc(db, 'users', uid, col, id));
export function subscribeFood(uid: string, sinceDay: string, onEntries: Listener, onSaved: Listener) {
  const a = onSnapshot(query(collection(db, 'users', uid, 'food'), where('day', '>=', sinceDay)), (s) => onEntries(toMap(s.docs)), () => {});
  const b = onSnapshot(query(collection(db, 'users', uid, 'foods'), orderBy('name'), limit(200)), (s) => onSaved(toMap(s.docs)), () => {});
  return () => { a(); b(); };
}

/* ---------- personal weight log (private to you) ---------- */
export const putWeight = (uid: string, o: { id: string }) => setDoc(doc(db, 'users', uid, 'weights', o.id), clean(o));
export const delWeight = (uid: string, id: string) => deleteDoc(doc(db, 'users', uid, 'weights', id));
export function subscribeWeights(uid: string, onRows: Listener) {
  return onSnapshot(query(collection(db, 'users', uid, 'weights'), orderBy('at', 'desc'), limit(500)), (s) => onRows(toMap(s.docs)), () => {});
}

/* ---------- personal exercise log (private to you) ---------- */
export const putExercise = <T extends { id: string }>(uid: string, o: T) => setDoc(doc(db, 'users', uid, 'exercise', o.id), clean(o));
export const delExercise = (uid: string, id: string) => deleteDoc(doc(db, 'users', uid, 'exercise', id));
export function subscribeExercise(uid: string, sinceDay: string, onRows: Listener) {
  return onSnapshot(query(collection(db, 'users', uid, 'exercise'), where('day', '>=', sinceDay)), (s) => onRows(toMap(s.docs)), () => {});
}

/* ---------- daily steps (private to you) ---------- */
export const putSteps = <T extends { id: string }>(uid: string, o: T) => setDoc(doc(db, 'users', uid, 'steps', o.id), clean(o));
export function subscribeSteps(uid: string, sinceDay: string, onRows: Listener) {
  return onSnapshot(query(collection(db, 'users', uid, 'steps'), where('day', '>=', sinceDay)), (s) => onRows(toMap(s.docs)), () => {});
}

export type FoodHit = { name: string; per: '100g' | 'serving'; cal: number; p: number; c: number; f: number; gramsPerServing: number | null; barcode: string | null; brand: string | null;
  fiber?: number; sugar?: number; sodium?: number; potassium?: number; calcium?: number; iron?: number; vitC?: number; vitD?: number };

function toBase(p: any, barcode: string | null): FoodHit | null {
  const n = p?.nutriments || {};
  const servingG = Number(String(p?.serving_quantity ?? '').replace(/[^0-9.]/g, '')) || null;
  const per100 = n['energy-kcal_100g'] != null;
  const num = (k: string, suffix: string) => Math.round(Number(n[k + suffix]) || 0);
  const per: '100g' | 'serving' = per100 ? '100g' : 'serving';
  const suffix = per100 ? '_100g' : '_serving';
  const cal = num('energy-kcal', suffix);
  if (!cal && !n['energy-kcal' + suffix]) return null;
  const opt = (k: string, mult = 1) => { const v = Number(n[k + suffix]); return isNaN(v) ? undefined : Math.round(v * mult * 10) / 10; };
  return {
    name: [p.brands?.split(',')[0], p.product_name].filter(Boolean).join(' ').trim() || 'Food',
    per, cal, p: num('proteins', suffix), c: num('carbohydrates', suffix), f: num('fat', suffix),
    gramsPerServing: servingG, barcode, brand: p.brands?.split(',')[0] || null,
    fiber: opt('fiber'), sugar: opt('sugars'), sodium: opt('sodium', 1000), // OFF sodium is grams → mg
  };
}

/** Looks a barcode up in the free Open Food Facts database. */
// Pull the caption/description text from a recipe-video link (TikTok, IG, YouTube, etc.).
// The app can't watch the video — this reads the post's text, where creators put the recipe.
const BROWSER_UA = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36';
const decodeHtml = (s: string) => s
  .replace(/&#(\d+);/g, (_, d) => String.fromCharCode(+d))
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))
  .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ');

// Our Cloudflare Worker that fetches links server-side (gets past TikTok/IG bot-blocking
// of direct phone requests). Returns { ok, text, image, title, source }.
const RECIPE_WORKER = 'https://qd-recipe-fetch.questdrop.workers.dev';

export async function fetchLinkText(url: string): Promise<{ text: string; source: string; thumbnail?: string } | null> {
  // 0) Server-side fetch via our Worker — resolves short links and reads the caption/recipe
  //    from a real server, which TikTok/IG allow where they block a direct request from the app.
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 20000);
    const r = await fetch(`${RECIPE_WORKER}/?url=${encodeURIComponent(url)}`, { signal: ctrl.signal }).finally(() => clearTimeout(t));
    if (r.ok) {
      const j: any = await r.json();
      if (j && j.ok && j.text && String(j.text).trim().length > 15) {
        return { text: String(j.text), source: j.source || 'link', thumbnail: j.image || undefined };
      }
    }
  } catch { /* fall through to on-device methods below */ }

  // 1) Read the page HTML and pull Open Graph tags — the caption lives in og:description.
  //    Following the redirect also resolves short links (tiktok.com/t/…, vm.tiktok.com).
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 15000);
    const r = await fetch(url, { headers: { 'User-Agent': BROWSER_UA, Accept: 'text/html' }, redirect: 'follow', signal: ctrl.signal }).finally(() => clearTimeout(t));
    if (r.ok) {
      const html = await r.text();
      const meta = (prop: string): string | undefined => {
        const a = html.match(new RegExp('<meta[^>]+(?:property|name)=["\']' + prop + '["\'][^>]+content=["\']([^"\']*)["\']', 'i'));
        const b = a || html.match(new RegExp('<meta[^>]+content=["\']([^"\']*)["\'][^>]+(?:property|name)=["\']' + prop + '["\']', 'i'));
        return b ? decodeHtml(b[1]) : undefined;
      };
      const desc = meta('og:description');
      const title = meta('og:title');
      const image = meta('og:image');
      if (desc && desc.trim().length > 15) {
        return { text: [title, desc].filter(Boolean).join('\n'), source: 'link', thumbnail: image };
      }
    }
  } catch { /* fall through to oembed */ }

  // 2) Fallback: oEmbed / noEmbed JSON.
  const tryJson = async (u: string) => {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 12000);
      const r = await fetch(u, { headers: { 'User-Agent': BROWSER_UA, Accept: 'application/json' }, signal: ctrl.signal }).finally(() => clearTimeout(t));
      if (!r.ok) return null;
      return await r.json();
    } catch { return null; }
  };
  if (/tiktok\.com/i.test(url)) {
    const j = await tryJson(`https://www.tiktok.com/oembed?url=${encodeURIComponent(url)}`);
    if (j && (j.title || j.author_name)) return { text: [j.title, j.author_name && `by ${j.author_name}`].filter(Boolean).join('\n'), source: 'TikTok', thumbnail: j.thumbnail_url };
  }
  const n = await tryJson(`https://noembed.com/embed?url=${encodeURIComponent(url)}`);
  if (n && !n.error && (n.title || n.description)) return { text: [n.title, n.description, n.author_name].filter(Boolean).join('\n'), source: n.provider_name || 'link', thumbnail: n.thumbnail_url };
  return null;
}

// Import a recipe from a regular recipe website by reading its structured data (JSON-LD
// schema.org/Recipe) — reliable and needs no AI key. Returns null if the page has none.
export type WebRecipe = { name: string; ingredients: string[]; steps: string[]; image?: string; servings?: number; cal?: number; p?: number; c?: number; f?: number };
export async function fetchWebRecipe(url: string): Promise<WebRecipe | null> {
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 15000);
    const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'text/html' }, signal: ctrl.signal }).finally(() => clearTimeout(t));
    if (!r.ok) return null;
    const html = await r.text();
    const blocks = [...html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]);
    const pickImage = (img: any): string | undefined => {
      if (!img) return undefined;
      if (typeof img === 'string') return img;
      if (Array.isArray(img)) return pickImage(img[0]);
      return img.url || undefined;
    };
    const toSteps = (ri: any): string[] => {
      if (!ri) return [];
      if (typeof ri === 'string') return ri.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
      if (Array.isArray(ri)) return ri.flatMap((x: any) => (typeof x === 'string' ? [x] : x['@type'] === 'HowToSection' && x.itemListElement ? toSteps(x.itemListElement) : [x.text || x.name || ''])).map((s: any) => String(s).trim()).filter(Boolean);
      return [];
    };
    const num = (s: any): number | undefined => { if (s == null) return undefined; const m = String(s).match(/[\d.]+/); return m ? Math.round(parseFloat(m[0])) : undefined; };
    const yieldNum = (y: any): number | undefined => { if (!y) return undefined; if (Array.isArray(y)) y = y[0]; const m = String(y).match(/\d+/); return m ? parseInt(m[0], 10) : undefined; };
    const findRecipe = (data: any): any => {
      const arr = Array.isArray(data) ? data : data['@graph'] ? data['@graph'] : [data];
      for (const node of arr) { const t2 = node?.['@type']; if (t2 === 'Recipe' || (Array.isArray(t2) && t2.includes('Recipe'))) return node; }
      return null;
    };
    for (const b of blocks) {
      let data: any; try { data = JSON.parse(b.trim()); } catch { continue; }
      const rec = findRecipe(data);
      if (!rec) continue;
      const n = rec.nutrition || {};
      return {
        name: String(rec.name || 'Imported recipe').slice(0, 80),
        ingredients: (rec.recipeIngredient || rec.ingredients || []).map((s: any) => String(s).trim()).filter(Boolean),
        steps: toSteps(rec.recipeInstructions),
        image: pickImage(rec.image),
        servings: yieldNum(rec.recipeYield),
        cal: num(n.calories), p: num(n.proteinContent), c: num(n.carbohydrateContent), f: num(n.fatContent),
      };
    }
    return null;
  } catch { return null; }
}

export async function lookupBarcode(code: string): Promise<FoodHit | null> {
  const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=product_name,brands,nutriments,serving_quantity`, { headers: { 'User-Agent': 'QuestDrop/1.3 (Android app)' } });
  const j = await r.json();
  if (j.status !== 1 || !j.product) return null;
  return toBase(j.product, code);
}

/** Text-searches the Open Food Facts database (branded/packaged foods), like MyFitnessPal. */
// Open Food Facts, filtered to US products in English and sorted by popularity so
// mainstream US brands (Great Value, etc.) surface instead of random foreign items.
async function searchOFF(q: string): Promise<FoodHit[]> {
  const url = `https://us.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=20&lc=en&sort_by=unique_scans_n&fields=product_name,brands,nutriments,serving_quantity,code`;
  const r = await fetch(url, { headers: { 'User-Agent': 'QuestDrop/1.5 (Android app; personal use)' } });
  const j = await r.json();
  const out: FoodHit[] = [];
  for (const p of (j.products || [])) { const b = toBase(p, p.code || null); if (b && b.name !== 'Food') out.push(b); }
  return out;
}

// USDA FoodData Central — real USDA label data for generic + US branded foods.
// Only queried when the user supplies a free key (data.gov); DEMO_KEY is too rate-limited.
async function searchUSDA(q: string, key: string): Promise<FoodHit[]> {
  const url = `https://api.nal.usda.gov/fdc/v1/foods/search?api_key=${encodeURIComponent(key)}&query=${encodeURIComponent(q)}&pageSize=15&dataType=${encodeURIComponent('Branded,Foundation,SR Legacy')}`;
  const r = await fetch(url);
  if (!r.ok) return [];
  const j = await r.json();
  const out: FoodHit[] = [];
  for (const f of (j.foods || [])) {
    const label = f.labelNutrients;
    const nut = (id: number) => { const n = (f.foodNutrients || []).find((x: any) => x.nutrientId === id); return n ? Math.round(Number(n.value) || 0) : 0; };
    const nutO = (id: number, dp = 0) => { const n = (f.foodNutrients || []).find((x: any) => x.nutrientId === id); if (!n || n.value == null) return undefined; return dp ? Math.round(Number(n.value) * 10) / 10 : Math.round(Number(n.value)); };
    const lab = (k: string) => (label?.[k]?.value != null ? Math.round(Number(label[k].value) * 10) / 10 : undefined);
    let hit: FoodHit | null = null;
    if (label && label.calories?.value != null) {
      // Branded: label values are per serving.
      const g = f.servingSizeUnit && /^(g|ml)$/i.test(f.servingSizeUnit) ? Number(f.servingSize) || null : null;
      hit = { name: [f.brandOwner || f.brandName, f.description].filter(Boolean).join(' ').trim(), per: 'serving',
        cal: Math.round(label.calories.value), p: Math.round(label.protein?.value || 0), c: Math.round(label.carbohydrates?.value || 0), f: Math.round(label.fat?.value || 0),
        gramsPerServing: g, barcode: f.gtinUpc || null, brand: f.brandOwner || f.brandName || null,
        fiber: lab('fiber'), sugar: lab('sugars'), sodium: lab('sodium'), potassium: lab('potassium'), calcium: lab('calcium'), iron: lab('iron') };
    } else {
      // Foundation / SR Legacy: per 100g (1008 kcal, 1003 protein, 1005 carbs, 1004 fat).
      const cal = nut(1008); if (!cal) continue;
      hit = { name: f.description || 'Food', per: '100g', cal, p: nut(1003), c: nut(1005), f: nut(1004), gramsPerServing: null, barcode: f.gtinUpc || null, brand: f.brandOwner || null,
        fiber: nutO(1079, 1), sugar: nutO(2000, 1), sodium: nutO(1093), potassium: nutO(1092), calcium: nutO(1087), iron: nutO(1089, 1), vitC: nutO(1162, 1), vitD: nutO(1114, 1) };
    }
    if (hit && hit.cal) out.push(hit);
  }
  return out;
}

export async function searchFoods(q: string, usdaKey?: string | null): Promise<FoodHit[]> {
  const jobs: Promise<FoodHit[]>[] = [searchOFF(q)];
  if (usdaKey && usdaKey.trim()) jobs.push(searchUSDA(q, usdaKey.trim()));
  const results = await Promise.allSettled(jobs);
  const merged: FoodHit[] = [];
  const seen = new Set<string>();
  // USDA first when present (more reliable US data), then OFF.
  for (const res of results.reverse()) {
    if (res.status !== 'fulfilled') continue;
    for (const h of res.value) {
      const key = h.name.toLowerCase().replace(/\s+/g, ' ').trim();
      if (!key || seen.has(key)) continue;
      seen.add(key); merged.push(h);
    }
  }
  return merged.slice(0, 30);
}

/* ---------- push notifications via Expo's push service (no server needed) ---------- */
export async function sendPush(tokens: (string | null | undefined)[], title: string, body: string, channelId = 'quests') {
  const to = [...new Set(tokens.filter((t): t is string => !!t && t.startsWith('ExponentPushToken')))];
  if (!to.length) return;
  try {
    await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify(to.map((t) => ({ to: t, title, body, sound: 'default', channelId, priority: 'high' }))),
    });
  } catch { /* best effort */ }
}

export { getDocs };
