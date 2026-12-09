import AsyncStorage from '@react-native-async-storage/async-storage';
import { initializeApp, getApps } from 'firebase/app';
import { initializeAuth, getAuth, signInAnonymously, onAuthStateChanged, Auth } from 'firebase/auth';
import {
  getFirestore, initializeFirestore, doc, getDoc, setDoc, deleteDoc, collection, onSnapshot, updateDoc, arrayUnion, Firestore,
} from 'firebase/firestore';
import { firebaseConfig } from './firebaseConfig';
import type { GroupMeta, Member, Profile, Quest, Reward } from './types';

// getReactNativePersistence only exists in Firebase's React Native build, which Metro picks automatically.
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { getReactNativePersistence } = require('firebase/auth') as { getReactNativePersistence: (s: unknown) => any };

let auth: Auth;
let db: Firestore;
function init() {
  if (db) return;
  const app = getApps()[0] || initializeApp(firebaseConfig);
  try {
    auth = initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) });
  } catch {
    auth = getAuth(app);
  }
  try {
    db = initializeFirestore(app, { experimentalAutoDetectLongPolling: true });
  } catch {
    db = getFirestore(app);
  }
}

/** Signs in anonymously once; the same id is kept on this phone across launches. */
export function ensureUser(): Promise<string> {
  init();
  return new Promise((resolve, reject) => {
    const off = onAuthStateChanged(auth, (u) => {
      if (u) {
        off();
        resolve(u.uid);
      }
    });
    if (!auth.currentUser) signInAnonymously(auth).catch((e) => { off(); reject(e); });
  });
}

/** Firestore rejects `undefined`; strip it. */
const clean = <T,>(o: T): T => JSON.parse(JSON.stringify(o, (_k, v) => (v === undefined ? null : v)));

export const rid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

// Invite codes: 6 characters, no look-alikes (0/O, 1/I/L).
const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const newCode = () => Array.from({ length: 6 }, () => ABC[Math.floor(Math.random() * ABC.length)]).join('');
export const normalizeCode = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);

/* ---------- profile (private to this user) ---------- */
export async function getProfile(uid: string): Promise<Profile | null> {
  const s = await getDoc(doc(db, 'users', uid));
  return s.exists() ? (s.data() as Profile) : null;
}
export const saveProfile = (uid: string, p: Profile) => setDoc(doc(db, 'users', uid), clean(p));

/* ---------- groups ---------- */
export async function findGroup(code: string): Promise<GroupMeta | null> {
  const s = await getDoc(doc(db, 'groups', code));
  return s.exists() ? (s.data() as GroupMeta) : null;
}

export async function createGroup(name: string, me: Member): Promise<string> {
  let code = newCode();
  for (let i = 0; i < 5 && (await findGroup(code)); i++) code = newCode();
  const meta: GroupMeta = { code, name, owner: me.id, banned: [], created: Date.now() };
  await setDoc(doc(db, 'groups', code), meta);
  await setDoc(doc(db, 'groups', code, 'members', me.id), clean(me));
  return code;
}

/** Joining = writing your own member doc. The security rules refuse it if you were removed. */
export async function joinGroup(code: string, me: Member) {
  const ref = doc(db, 'groups', code, 'members', me.id);
  const s = await getDoc(ref).catch(() => null);
  if (s && s.exists()) return; // already a member; keep house etc.
  await setDoc(ref, clean(me));
}

export const saveMember = (code: string, m: Member) => setDoc(doc(db, 'groups', code, 'members', m.id), clean(m));
export const leaveGroup = (code: string, uid: string) => deleteDoc(doc(db, 'groups', code, 'members', uid));
export async function removeMember(code: string, uid: string) {
  await updateDoc(doc(db, 'groups', code), { banned: arrayUnion(uid) });
  await deleteDoc(doc(db, 'groups', code, 'members', uid));
}

export const saveQuest = (code: string, q: Quest) => setDoc(doc(db, 'groups', code, 'quests', q.id), clean(q));
export const deleteQuest = (code: string, id: string) => deleteDoc(doc(db, 'groups', code, 'quests', id));
export const saveReward = (code: string, r: Reward) => setDoc(doc(db, 'groups', code, 'rewards', r.id), clean(r));
export const deleteReward = (code: string, id: string) => deleteDoc(doc(db, 'groups', code, 'rewards', id));

export type GroupData = { meta: GroupMeta | null; members: Record<string, Member>; quests: Record<string, Quest>; rewards: Record<string, Reward> };

/** Live-subscribes to everything in a group. Returns an unsubscribe function. */
export function subscribeGroup(code: string, onData: (d: Partial<GroupData>) => void, onError: (e: Error) => void) {
  const toMap = <T extends { id: string }>(docs: { data: () => unknown }[]) => {
    const m: Record<string, T> = {};
    docs.forEach((d) => { const v = d.data() as T; if (v && v.id) m[v.id] = v; });
    return m;
  };
  const offs = [
    onSnapshot(doc(db, 'groups', code), (s) => onData({ meta: s.exists() ? (s.data() as GroupMeta) : null }), onError),
    onSnapshot(collection(db, 'groups', code, 'members'), (s) => onData({ members: toMap<Member>(s.docs) }), onError),
    onSnapshot(collection(db, 'groups', code, 'quests'), (s) => onData({ quests: toMap<Quest>(s.docs) }), onError),
    onSnapshot(collection(db, 'groups', code, 'rewards'), (s) => onData({ rewards: toMap<Reward>(s.docs) }), onError),
  ];
  return () => offs.forEach((f) => f());
}

/* ---------- push notifications via Expo's push service (no server needed) ---------- */
export async function sendPush(tokens: (string | null | undefined)[], title: string, body: string) {
  const to = tokens.filter((t): t is string => !!t && t.startsWith('ExponentPushToken'));
  if (!to.length) return;
  try {
    await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify(to.map((t) => ({ to: t, title, body, sound: 'default', channelId: 'quests' }))),
    });
  } catch {
    // Notifications are best-effort.
  }
}
