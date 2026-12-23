import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import * as api from './api';
import * as tracking from './tracking';
import { uploadVideo, PickedVideo } from './photo';
import type {
  Alert, AlertKind, Checklist, Exercise, FoodEntry, GroupMeta, Invite, LatLng, Live, Member, Place, Profile, Quest, Reward, SavedFood, StepDay, Trip, UserRecipe, Visit, WeightEntry, Workout,
} from './types';
import { kindOf } from './kinds';

type Toast = { text: string; at: number } | null;
type Map_<T> = Record<string, T>;

export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

type Store = {
  ready: boolean; error: string | null; uid: string | null; profile: Profile | null;
  code: string | null; meta: GroupMeta | null;
  members: Map_<Member>; quests: Map_<Quest>; rewards: Map_<Reward>; places: Map_<Place>;
  lists: Map_<Checklist>; workouts: Map_<Workout>; trips: Map_<Trip>; visits: Map_<Visit>; live: Map_<Live>;
  food: Map_<FoodEntry>; savedFoods: Map_<SavedFood>; groupFoods: Map_<SavedFood>; groupRecipes: Map_<UserRecipe>;
  weights: Map_<WeightEntry>;
  exercise: Map_<Exercise>;
  steps: Map_<StepDay>;
  myLoc: LatLng | null; tracking: boolean; seenAt: number; toast: Toast;
  showToast: (t: string) => void;
  name: (id: string | null | undefined) => string;
  saveProfile: (p: Partial<Profile>) => Promise<void>;
  createGroup: (name: string) => Promise<string>;
  createInvite: () => Promise<Invite | null>;
  joinGroup: (code: string) => Promise<string | null>;
  switchGroup: (gid: string) => Promise<void>;
  leaveGroup: () => Promise<void>;
  removeMember: (id: string) => Promise<void>;
  saveMe: (patch: Partial<Member>) => Promise<void>;
  markSeen: () => void;
  addQuest: (q: Quest, rewardText?: string) => Promise<void>;
  updateQuest: (q: Quest) => Promise<void>;
  deleteQuests: (ids: string[]) => Promise<number>;
  submitProof: (q: Quest, img: string, video: PickedVideo | null, note: string) => Promise<void>;
  review: (q: Quest, ok: boolean, note?: string) => Promise<void>;
  addReward: (r: Reward) => Promise<void>;
  claimReward: (r: Reward) => Promise<void>;
  deliverReward: (r: Reward, img: string, video: PickedVideo | null, note: string) => Promise<void>;
  deleteRewards: (ids: string[]) => Promise<void>;
  savePlace: (p: Place) => Promise<void>;
  deletePlace: (id: string) => Promise<void>;
  joinPlace: (id: string, join: boolean) => Promise<void>;
  saveList: (l: Checklist) => Promise<void>;
  deleteList: (id: string) => Promise<void>;
  saveWorkout: (w: Workout) => Promise<void>;
  deleteWorkout: (id: string) => Promise<void>;
  addFood: (f: FoodEntry, savedBase?: SavedFood | null) => Promise<void>;
  saveGroupFood: (b: SavedFood) => Promise<void>;
  shareRecipe: (r: UserRecipe) => Promise<void>;
  unshareRecipe: (id: string) => Promise<void>;
  saveMyFood: (b: SavedFood) => Promise<void>;
  deleteGroupFood: (id: string) => Promise<void>;
  deleteFood: (id: string) => Promise<void>;
  deleteSavedFood: (id: string) => Promise<void>;
  addWeight: (lb: number, note?: string) => Promise<void>;
  deleteWeight: (id: string) => Promise<void>;
  addExercise: (e: Omit<Exercise, 'id' | 'at'>) => Promise<void>;
  deleteExercise: (id: string) => Promise<void>;
  setSteps: (day: string, count: number, source?: string) => Promise<void>;
  isAdmin: boolean;
  incomingAlert: Alert | null;
  clearAlert: () => void;
  sendAlert: (to: string, kind: AlertKind, msg?: string) => Promise<string | null>;
  setAdmin: (id: string, on: boolean) => Promise<void>;
  setAlertsOff: (off: boolean) => Promise<void>;
  setTrollCode: (code: string) => Promise<void>;
  setSharing: (on: boolean) => Promise<string | null>;
  fixBackground: () => Promise<void>;
  pausedUntil: number;
  pauseHistory: (ms: number | null) => Promise<void>; // null = resume, Infinity = until resumed
  saveHistory: (col: 'trips' | 'visits', id: string, name: string | null) => Promise<void>; // null name = unsave
  deleteHistory: (col: 'trips' | 'visits', id: string) => Promise<void>;
  wipeHistory: (includeSaved: boolean) => Promise<number>;
  wipeRange: (from: number, to: number, includeSaved: boolean) => Promise<number>;
  labelSpot: (lat: number, lng: number, name: string, kind: Place['kind']) => Promise<void>;
};

const Ctx = createContext<Store>(null as unknown as Store);
export const useStore = () => useContext(Ctx);

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

async function getPushToken(): Promise<string | null> {
  try {
    if (!Device.isDevice) return null;
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('quests', { name: 'Quests', importance: Notifications.AndroidImportance.HIGH, lightColor: '#f49ac1' });
      await Notifications.setNotificationChannelAsync('ping', { name: 'Look at your phone', importance: Notifications.AndroidImportance.MAX, sound: 'ding.wav', lightColor: '#f49ac1', vibrationPattern: [0, 400, 200, 400], bypassDnd: true });
      await Notifications.setNotificationChannelAsync('alert', { name: 'Urgent alerts', importance: Notifications.AndroidImportance.MAX, sound: 'alarm.wav', lightColor: '#ff0000', vibrationPattern: [0, 600, 200, 600], bypassDnd: true });
    }
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status;
    if (status !== 'granted') return null;
    const projectId = (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId;
    if (!projectId) return null;
    return (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  } catch {
    return null;
  }
}

/** People who completed (and got approved for) every quest a reward needs. */
export function rewardCompleters(r: Reward, quests: Map_<Quest>) {
  const qs = r.quests.map((id) => quests[id]).filter(Boolean);
  if (!qs.length || qs.some((q) => q.status !== 'done')) return [];
  const sets = qs.map((q) => q.proof?.by).filter(Boolean) as string[];
  return [...new Set(sets)];
}
export const rewardStatus = (r: Reward) => r.status || (r.claimed ? 'claimed' : 'open');

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uid, setUid] = useState<string | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const [meta, setMeta] = useState<GroupMeta | null>(null);
  const [members, setMembers] = useState<Map_<Member>>({});
  const [quests, setQuests] = useState<Map_<Quest>>({});
  const [rewards, setRewards] = useState<Map_<Reward>>({});
  const [places, setPlaces] = useState<Map_<Place>>({});
  const [pubLists, setPubLists] = useState<Map_<Checklist>>({});
  const [myLists, setMyLists] = useState<Map_<Checklist>>({});
  const [workouts, setWorkouts] = useState<Map_<Workout>>({});
  const [recentTrips, setTrips] = useState<Map_<Trip>>({});
  const [recentVisits, setVisits] = useState<Map_<Visit>>({});
  const [savedTrips, setSavedTrips] = useState<Map_<Trip>>({});
  const [savedVisits, setSavedVisits] = useState<Map_<Visit>>({});
  const [live, setLive] = useState<Map_<Live>>({});
  const [food, setFood] = useState<Map_<FoodEntry>>({});
  const [savedFoods, setSavedFoods] = useState<Map_<SavedFood>>({});
  const [groupFoods, setGroupFoods] = useState<Map_<SavedFood>>({});
  const [groupRecipes, setGroupRecipes] = useState<Map_<UserRecipe>>({});
  const [weights, setWeights] = useState<Map_<WeightEntry>>({});
  const [exercise, setExercise] = useState<Map_<Exercise>>({});
  const [steps, setSteps] = useState<Map_<StepDay>>({});
  const [myLoc, setMyLoc] = useState<LatLng | null>(null);
  const [isTracking, setIsTracking] = useState(false);
  const [incomingAlert, setIncomingAlert] = useState<Alert | null>(null);
  const shownAlerts = useRef<Set<string>>(new Set());
  const [seenAt, setSeenAt] = useState(Date.now());
  const [toast, setToast] = useState<Toast>(null);
  const unsub = useRef<null | (() => void)>(null);
  const pushToken = useRef<string | null>(null);
  const migrated = useRef(false);
  const isTrackingRef = useRef(false); const codeRef = useRef<string | null>(null); const uidRef = useRef<string | null>(null);
  useEffect(() => { isTrackingRef.current = isTracking; }, [isTracking]);
  useEffect(() => { codeRef.current = code; }, [code]);
  useEffect(() => { uidRef.current = uid; }, [uid]);

  const showToast = useCallback((text: string) => setToast({ text, at: Date.now() }), []);
  const fail = useCallback(() => showToast('Couldn’t save — check your connection'), [showToast]);
  const lists = useMemo(() => ({ ...pubLists, ...myLists }), [pubLists, myLists]);
  const trips = useMemo(() => ({ ...recentTrips, ...savedTrips }), [recentTrips, savedTrips]);
  const visits = useMemo(() => ({ ...recentVisits, ...savedVisits }), [recentVisits, savedVisits]);
  const BIG = 8.64e15;
  const pausedUntil = profile?.historyPausedUntil && profile.historyPausedUntil > Date.now() ? profile.historyPausedUntil : 0;
  const isAdmin = !!(meta && uid && (meta.owner === uid || (meta.admins || []).includes(uid)));

  const clearGroup = () => {
    setMeta(null); setMembers({}); setQuests({}); setRewards({}); setPlaces({}); setPubLists({}); setMyLists({});
    setWorkouts({}); setTrips({}); setVisits({}); setSavedTrips({}); setSavedVisits({}); setLive({}); setGroupFoods({}); setGroupRecipes({});
  };
  const stopGroup = useCallback(() => {
    unsub.current?.(); unsub.current = null; setCode(null); clearGroup();
  }, []);

  const startGroup = useCallback((gid: string, me: string) => {
    unsub.current?.();
    setCode(gid); clearGroup(); migrated.current = false;
    AsyncStorage.getItem('qd.seen.' + gid).then((v) => setSeenAt(v ? Number(v) : 0)).catch(() => {});
    unsub.current = api.subscribeGroup(gid, me, {
      meta: (m) => {
        if (m && m.banned?.includes(me)) { stopGroup(); showToast('You were removed from this group'); return; }
        setMeta(m);
      },
      members: setMembers, quests: setQuests, rewards: setRewards, places: setPlaces, lists: setPubLists, myLists: setMyLists,
      workouts: setWorkouts, trips: setTrips, visits: setVisits, savedTrips: setSavedTrips, savedVisits: setSavedVisits, live: setLive,
      groupFoods: (rows) => setGroupFoods(rows as Map_<SavedFood>),
      groupRecipes: (rows) => setGroupRecipes(rows as Map_<UserRecipe>),
      alerts: (rows) => {
        const now = Date.now();
        const fresh = Object.values(rows as Record<string, Alert>)
          .filter((a) => a && a.to === me && now - a.at < 45000 && !shownAlerts.current.has(a.id))
          .sort((x, y) => y.at - x.at)[0];
        if (fresh) {
          shownAlerts.current.add(fresh.id);
          setIncomingAlert(fresh);
          api.del(gid, 'alerts', fresh.id).catch(() => {});
        }
      },
    }, () => { stopGroup(); showToast('You no longer have access to that group'); });
  }, [showToast, stopGroup]);

  // Boot: sign in, load profile, reopen last group.
  useEffect(() => {
    (async () => {
      try {
        const id = await api.ensureUser();
        setUid(id);
        const p = await api.getProfile(id);
        setProfile(p);
        if (p?.last && (await api.isMember(p.last, id))) startGroup(p.last, id);
        setIsTracking(await tracking.isTracking());
      } catch {
        setError('Can’t reach the server. Check your internet connection.');
      }
      setReady(true);
    })();
    return () => unsub.current?.();
  }, [startGroup]);

  // Food log (private).
  useEffect(() => {
    if (!uid) return;
    const since = new Date(); since.setDate(since.getDate() - 30);
    return api.subscribeFood(uid, today(since), setFood, setSavedFoods);
  }, [uid]);

  // Weight log (private).
  useEffect(() => {
    if (!uid) { setWeights({}); return; }
    return api.subscribeWeights(uid, (rows) => setWeights(rows as Map_<WeightEntry>));
  }, [uid]);

  // Exercise log (private).
  useEffect(() => {
    if (!uid) { setExercise({}); return; }
    const since = new Date(); since.setDate(since.getDate() - 30);
    return api.subscribeExercise(uid, today(since), (rows) => setExercise(rows as Map_<Exercise>));
  }, [uid]);

  // Daily steps (private).
  useEffect(() => {
    if (!uid) { setSteps({}); return; }
    const since = new Date(); since.setDate(since.getDate() - 30);
    return api.subscribeSteps(uid, today(since), (rows) => setSteps(rows as Map_<StepDay>));
  }, [uid]);

  // GPS while the app is open (for distances).
  useEffect(() => {
    let sub: Location.LocationSubscription | null = null;
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return;
      sub = await Location.watchPositionAsync({ accuracy: Location.Accuracy.Balanced, distanceInterval: 40, timeInterval: 30000 }, (l) => {
        setMyLoc({ latitude: l.coords.latitude, longitude: l.coords.longitude });
        // Heartbeat: while the app is open and sharing is on, keep the live doc fresh even if the phone is still.
        if (isTrackingRef.current && codeRef.current && uidRef.current) {
          api.put(codeRef.current, 'live', { id: uidRef.current, latitude: l.coords.latitude, longitude: l.coords.longitude, mph: Math.max(0, Math.round((l.coords.speed || 0) * 2.23694)), at: Date.now(), battery: null, driving: false }).catch(() => {});
        }
      });
    })().catch(() => {});
    return () => sub?.remove();
  }, []);

  // Keep the background tracker pointed at the current group and its places.
  useEffect(() => {
    if (!uid || !code) return;
    tracking.setTrackConfig({ uid, gid: code, pausedUntil, places: Object.values(places).map((p) => ({ id: p.id, latitude: p.latitude, longitude: p.longitude, border: p.border })) }).catch(() => {});
  }, [uid, code, places, pausedUntil]);

  // Auto-delete your own unsaved location history older than 14 days (at most once a day per group).
  useEffect(() => {
    if (!uid || !code) return;
    const key = 'qd.cleanup.' + code;
    (async () => {
      const last = Number((await AsyncStorage.getItem(key)) || 0);
      if (Date.now() - last < 864e5) return;
      await api.deleteMyHistory(code, uid, { to: Date.now() - api.HISTORY_DAYS * 864e5 });
      await AsyncStorage.setItem(key, String(Date.now()));
    })().catch(() => {});
  }, [uid, code]);

  // Register for push once in a group.
  useEffect(() => {
    if (!code || !uid || !members[uid]) return;
    (async () => {
      if (!pushToken.current) pushToken.current = await getPushToken();
      const t = pushToken.current;
      if (t && members[uid].pushToken !== t) api.saveMember(code, { ...members[uid], pushToken: t }).catch(() => {});
    })();
  }, [code, uid, members]);

  // One-time move of the old single "house" into Places.
  useEffect(() => {
    if (!code || !uid || migrated.current) return;
    const me = members[uid];
    if (!me) return;
    migrated.current = true;
    if (!me.house) return;
    const pid = 'home-' + uid;
    const p: Place = { id: pid, name: 'Home', kind: 'home', latitude: me.house.latitude, longitude: me.house.longitude, border: me.house.border, rooms: me.house.rooms || [], members: [uid], createdBy: uid, created: Date.now() };
    (async () => {
      await api.put(code, 'places', p);
      for (const q of Object.values(quests)) if (q.houseOf === uid) await api.put(code, 'quests', { ...q, houseOf: pid }).catch(() => {});
      await api.saveMember(code, { ...me, house: null });
    })().catch(() => { migrated.current = false; });
  }, [code, uid, members, quests]);

  const name = useCallback((id: string | null | undefined) => {
    if (!id) return 'Someone';
    if (id === 'any') return 'Anyone';
    if (id === uid) return 'You';
    return members[id]?.name || 'Someone';
  }, [members, uid]);

  const tokensFor = useCallback((ids: string[]) => ids.filter((i) => i !== uid).map((i) => members[i]?.pushToken), [members, uid]);
  const everyoneElse = useCallback(() => Object.keys(members).filter((i) => i !== uid), [members, uid]);

  const saveProfileRaw = useCallback(async (np: Profile) => { setProfile(np); await api.saveProfile(uid!, np); }, [uid]);
  const rememberGroup = useCallback(async (gid: string, gname: string, p: Profile) => {
    const groups = [{ code: gid, name: gname }, ...(p.groups || []).filter((g) => g.code !== gid)].slice(0, 12);
    await saveProfileRaw({ ...p, groups, last: gid }).catch(() => {});
  }, [saveProfileRaw]);

  const newMember = useCallback((p: Profile): Member => ({
    id: uid!, name: p.name, color: p.color, photo: p.photo, house: null, pushToken: pushToken.current, joined: Date.now(), invite: null,
  }), [uid]);

  const value: Store = useMemo(() => ({
    ready, error, uid, profile, code, meta, members, quests, rewards, places, lists, workouts, trips, visits, live, food, savedFoods, groupFoods, groupRecipes, weights, exercise, steps,
    myLoc, tracking: isTracking, seenAt, toast, showToast, name,

    async saveProfile(p) {
      const np: Profile = { name: '', color: '#f49ac1', photo: '', groups: [], last: null, ...profile, ...p };
      await saveProfileRaw(np);
      if (code && members[uid!] && (p.name !== undefined || p.color !== undefined || p.photo !== undefined)) {
        await api.saveMember(code, { ...members[uid!], name: np.name, color: np.color, photo: np.photo }).catch(fail);
      }
      // Publish or withdraw weight for the leaderboards when weight settings change.
      if ((p.hideWeight !== undefined || p.startWeight !== undefined) && code && members[uid!]) {
        const latest = Object.values(weights).sort((a, b) => b.at - a.at)[0];
        const share = !np.hideWeight;
        const bodyLb = share ? (latest?.lb ?? np.startWeight ?? null) : null;
        const startLb = share ? (np.startWeight ?? latest?.lb ?? null) : null;
        await api.saveMember(code, { ...members[uid!], bodyLb, startLb }).catch(() => {});
      }
    },

    async createGroup(gname) {
      const gid = await api.createGroup(gname, newMember(profile!));
      await rememberGroup(gid, gname, profile!);
      startGroup(gid, uid!);
      return gid;
    },

    async createInvite() {
      if (!code || !meta) return null;
      try { return await api.createInvite(code, meta.name, uid!); } catch { showToast('Couldn’t make a code. Try again.'); return null; }
    },

    async joinGroup(raw) {
      const c = api.normalizeCode(raw);
      if (c.length !== 6) return 'Enter all 6 characters.';
      const inv = await api.getInvite(c).catch(() => null);
      if (!inv) return 'That code doesn’t exist. Ask for a new one.';
      if (inv.expiresAt < Date.now()) return 'That code expired (codes last 5 minutes). Ask for a new one.';
      try { await api.joinWithInvite(inv, newMember(profile!)); } catch { return 'Couldn’t join. You may have been removed, or the code just expired.'; }
      await rememberGroup(inv.groupId, inv.groupName, profile!);
      startGroup(inv.groupId, uid!);
      return null;
    },

    async switchGroup(gid) {
      if (!(await api.isMember(gid, uid!))) { showToast('You’re not in that group anymore'); return; }
      const m = await api.getGroup(gid).catch(() => null);
      await rememberGroup(gid, m?.name || 'Group', profile!);
      startGroup(gid, uid!);
    },

    async leaveGroup() {
      if (!code) return;
      const c = code;
      stopGroup();
      await api.leaveGroup(c, uid!).catch(() => {});
      await saveProfileRaw({ ...profile!, groups: (profile!.groups || []).filter((g) => g.code !== c), last: null }).catch(() => {});
    },

    async removeMember(id) { if (code) await api.removeMember(code, id).catch(fail); },
    async saveMe(patch) { if (code && members[uid!]) await api.saveMember(code, { ...members[uid!], ...patch }).catch(fail); },

    markSeen() {
      const t = Date.now(); setSeenAt(t);
      if (code) AsyncStorage.setItem('qd.seen.' + code, String(t)).catch(() => {});
    },

    async addQuest(q, rewardText) {
      if (!code) return;
      await api.put(code, 'quests', q).catch(fail);
      if (rewardText) await api.put(code, 'rewards', { id: api.rid(), text: rewardText, quests: [q.id], by: uid!, for: q.for, claimed: false, claimedBy: null, status: 'open', created: Date.now() } as Reward).catch(fail);
      const to = q.for === 'any' ? everyoneElse() : [q.for];
      api.sendPush(tokensFor(to), 'New quest from ' + (profile?.name || 'someone'), q.title + (rewardText ? ' · Reward: ' + rewardText : ''));
    },

    async updateQuest(q) { if (code) await api.put(code, 'quests', { ...q, editedAt: Date.now() }).catch(fail); },

    async deleteQuests(ids) {
      if (!code) return 0;
      const owner = meta?.owner === uid;
      const ok = ids.filter((id) => quests[id] && (quests[id].by === uid || owner));
      for (const id of ok) if (quests[id].proof?.video) api.deleteMedia(code, quests[id].proof!.video!).catch(() => {});
      await api.delMany(code, 'quests', ok).catch(fail);
      return ok.length;
    },

    async submitProof(q, img, video, note) {
      if (!code) return;
      let vid: string | null = null;
      if (video) vid = await uploadVideo(code, video, uid!);
      const proof = { by: uid!, img, video: vid, note, at: Date.now() };
      // You made this quest yourself → nobody needs to approve it; mark it done.
      const selfMade = q.by === uid;
      await api.put(code, 'quests', { ...q, status: selfMade ? 'done' : 'submitted', proof, reviewer: selfMade ? uid! : null, doneAt: selfMade ? Date.now() : null, denied: null, editedAt: Date.now() }).catch(fail);
      if (selfMade) api.sendPush(tokensFor(everyoneElse()), 'Quest completed', `${profile?.name} completed “${q.title}”`);
      else api.sendPush(tokensFor([q.by]), `${profile?.name} finished a quest`, `${q.title} — tap to approve or deny`);
    },

    async review(q, ok, note) {
      if (!code || !q.proof) return;
      const who = q.proof.by;
      if (ok) {
        await api.put(code, 'quests', { ...q, status: 'done', reviewer: uid!, doneAt: Date.now(), editedAt: Date.now() }).catch(fail);
        api.sendPush(tokensFor([who]), 'Quest approved ✓', q.title);
        api.sendPush(tokensFor(everyoneElse().filter((i) => i !== who)), 'Quest completed', `${name(who)} completed “${q.title}”`);
        Object.values(rewards).forEach((r) => {
          if (rewardStatus(r) !== 'open' || !r.quests.includes(q.id)) return;
          const all = r.quests.every((id) => id === q.id || quests[id]?.status === 'done');
          if (all) api.sendPush(tokensFor([who]), 'Reward unlocked 🎉', `${r.text} — open Rewards to claim it`);
        });
      } else {
        if (q.proof.video) api.deleteMedia(code, q.proof.video).catch(() => {});
        await api.put(code, 'quests', { ...q, status: 'open', proof: null, denied: { by: uid!, note: note || '', at: Date.now() }, editedAt: Date.now() }).catch(fail);
        api.sendPush(tokensFor([who]), 'Quest sent back', `${q.title}: ${note || 'try again'}`);
      }
    },

    async addReward(r) {
      if (!code) return;
      await api.put(code, 'rewards', { ...r, status: 'open' }).catch(fail);
      api.sendPush(tokensFor(r.for === 'any' ? everyoneElse() : [r.for]), 'New reward up for grabs', r.text);
    },
    async claimReward(r) {
      if (!code) return;
      await api.put(code, 'rewards', { ...r, status: 'claimed', claimed: true, claimedBy: uid!, claimedAt: Date.now() }).catch(fail);
      api.sendPush(tokensFor([r.by]), `${profile?.name} claimed a reward`, `${r.text} — mark it given when you’ve delivered it`);
    },
    async deliverReward(r, img, video, note) {
      if (!code) return;
      let vid: string | null = null;
      if (video) vid = await uploadVideo(code, video, uid!);
      await api.put(code, 'rewards', { ...r, status: 'delivered', delivery: { img, video: vid, note, at: Date.now() } }).catch(fail);
      if (r.claimedBy) api.sendPush(tokensFor([r.claimedBy]), 'Reward delivered 🎁', r.text);
    },
    async deleteRewards(ids) {
      if (!code) return;
      for (const id of ids) {
        const v = rewards[id]?.delivery?.video;
        if (v) api.deleteMedia(code, v).catch(() => {});
        await api.del(code, 'rewards', id).catch(fail);
      }
    },

    async savePlace(p) { if (code) await api.put(code, 'places', p).catch(fail); },
    async deletePlace(id) { if (code) await api.del(code, 'places', id).catch(fail); },
    async joinPlace(id, join) {
      if (!code) return;
      await (join ? api.joinPlace(code, id, uid!) : api.leavePlace(code, id, uid!)).catch(fail);
    },

    async saveList(l) { if (code) await api.put(code, 'lists', l).catch(fail); },
    async deleteList(id) { if (code) await api.del(code, 'lists', id).catch(fail); },

    async saveWorkout(w) { if (code) await api.put(code, 'workouts', w).catch(fail); },
    async deleteWorkout(id) { if (code) await api.del(code, 'workouts', id).catch(fail); },

    async addFood(f, savedBase) {
      await api.putFood(uid!, 'food', f).catch(fail);
      if (savedBase) await api.putFood(uid!, 'foods', savedBase).catch(() => {});
    },
    async deleteFood(id) { await api.delFood(uid!, 'food', id).catch(fail); },
    async deleteSavedFood(id) { await api.delFood(uid!, 'foods', id).catch(fail); },

    async addWeight(lb, note) {
      if (!uid) return;
      const e: WeightEntry = { id: String(Date.now()), at: Date.now(), lb, ...(note ? { note } : {}) };
      await api.putWeight(uid, e).catch(fail);
      // Capture the starting weight from the very first log if you never set one.
      if (profile && (profile.startWeight == null) && Object.keys(weights).length === 0) {
        await saveProfileRaw({ ...profile, startWeight: lb }).catch(() => {});
      }
      // Publish current + starting weight for the leaderboards (unless hidden).
      if (profile && !profile.hideWeight && code && members[uid]) {
        const startLb = profile.startWeight ?? (Object.keys(weights).length === 0 ? lb : members[uid].startLb ?? lb);
        await api.saveMember(code, { ...members[uid], bodyLb: lb, startLb }).catch(() => {});
      }
    },
    async deleteWeight(id) { if (uid) await api.delWeight(uid, id).catch(fail); },
    async addExercise(e) {
      if (!uid) return;
      await api.putExercise(uid, { id: String(Date.now()), at: Date.now(), ...e }).catch(fail);
    },
    async deleteExercise(id) { if (uid) await api.delExercise(uid, id).catch(fail); },
    async setSteps(day, count, source = 'manual') {
      if (!uid) return;
      await api.putSteps(uid, { id: day, day, count: Math.max(0, Math.round(count)), source, at: Date.now() }).catch(fail);
    },
    async saveGroupFood(b) { if (code) await api.put(code, 'foods', { ...b, by: uid! }).catch(fail); },
    async shareRecipe(r) { if (code) await api.put(code, 'recipes', { ...r, by: uid! }).catch(fail); },
    async unshareRecipe(id) { if (code) await api.del(code, 'recipes', id).catch(fail); },
    async saveMyFood(b) { if (uid) await api.putFood(uid, 'foods', b).catch(fail); },
    async deleteGroupFood(id) { if (code) await api.del(code, 'foods', id).catch(fail); },

    isAdmin,
    incomingAlert,
    clearAlert: () => setIncomingAlert(null),
    async sendAlert(to, kind, msg) {
      if (!code) return 'Join a group first.';
      const target = members[to];
      if (!target) return 'Can\u2019t find that person.';
      if (target.alertsOff) return target.name + ' has alerts turned off.';
      if (kind === 'virus' && meta?.owner !== uid) return 'Only the group owner can do that.';
      if (kind === 'ping' && !isAdmin) return 'Admins only.';
      const text = (msg || '').trim().slice(0, 120);
      try {
        await api.sendAlert(code, { id: api.rid(), to, by: uid!, kind, at: Date.now(), msg: text || null });
      } catch { return 'Couldn\u2019t send (they may have alerts off).'; }
      api.sendPush([target.pushToken], kind === 'virus' ? '\u26a0 SYSTEM ALERT' : ('\ud83d\udc40 ' + (profile?.name || 'Someone') + ' needs you'),
        kind === 'virus' ? 'Threat detected on this device' : (text || 'LOOK AT YOUR PHONE \u2014 tap to open'), kind === 'virus' ? 'alert' : 'ping');
      return null;
    },
    async setAdmin(id, on) {
      if (!code || !meta || meta.owner !== uid) return;
      const admins = new Set(meta.admins || []);
      if (on) admins.add(id); else admins.delete(id);
      await api.setAdmins(code, [...admins]).catch(fail);
    },
    async setAlertsOff(off) {
      if (code && members[uid!]) await api.saveMember(code, { ...members[uid!], alertsOff: off }).catch(fail);
    },
    async setTrollCode(c) { await saveProfileRaw({ ...profile!, trollCode: c }).catch(fail); },
    async fixBackground() { await tracking.askIgnoreBatteryOptimization(); },
    async setSharing(on) {
      if (!code) return 'Join a group first.';
      setIsTracking(on); // optimistic so the switch doesn't snap back while permissions resolve
      if (on) {
        const err = await tracking.startTracking({ uid: uid!, gid: code, pausedUntil, places: Object.values(places).map((p) => ({ id: p.id, latitude: p.latitude, longitude: p.longitude, border: p.border })) });
        if (err) { setIsTracking(false); return err; }
      } else {
        await tracking.stopTracking();
        await api.del(code, 'live', uid!).catch(() => {});
      }
      setIsTracking(on);
      await saveProfileRaw({ ...profile!, shareLocation: on }).catch(() => {});
      return null;
    },

    pausedUntil,
    async pauseHistory(ms) {
      const until = ms == null ? 0 : ms === Infinity ? BIG : Date.now() + ms;
      await saveProfileRaw({ ...profile!, historyPausedUntil: until }).catch(fail);
    },
    async saveHistory(col, id, nm) {
      if (!code) return;
      const item = col === 'trips' ? trips[id] : visits[id];
      if (!item || item.by !== uid) return;
      await api.put(code, col, { ...item, saved: nm != null, savedName: nm }).catch(fail);
    },
    async deleteHistory(col, id) { if (code) await api.del(code, col, id).catch(fail); },
    async wipeHistory(includeSaved) {
      if (!code) return 0;
      try { return await api.deleteMyHistory(code, uid!, { includeSaved }); } catch { fail(); return 0; }
    },
    async wipeRange(from, to, includeSaved) {
      if (!code) return 0;
      try { return await api.deleteMyHistory(code, uid!, { from, to, includeSaved }); } catch { fail(); return 0; }
    },
    async labelSpot(lat, lng, nm, kind) {
      if (!code) return;
      const p: Place = { id: api.rid(), name: nm, kind, latitude: lat, longitude: lng, border: null, rooms: [], members: [], createdBy: uid!, created: Date.now() };
      await api.put(code, 'places', p).catch(fail);
    },
  }), [ready, error, uid, profile, code, meta, members, quests, rewards, places, lists, workouts, trips, visits, live, food, savedFoods, groupFoods, groupRecipes, weights, exercise, steps,
    myLoc, isTracking, incomingAlert, isAdmin, seenAt, toast, showToast, name, fail, pausedUntil, newMember, rememberGroup, startGroup, stopGroup, tokensFor, everyoneElse, saveProfileRaw]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/* ---------- helpers ---------- */
export function miles(a: LatLng | null | undefined, b: LatLng | null | undefined) {
  if (!a || !b) return null;
  const R = 3958.8, toR = Math.PI / 180;
  const dLat = (b.latitude - a.latitude) * toR, dLon = (b.longitude - a.longitude) * toR;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.latitude * toR) * Math.cos(b.latitude * toR) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
export const fmtMi = (m: number | null) => (m == null ? '' : m < 10 ? m.toFixed(2) + ' mi' : Math.round(m) + ' mi');
export function questIcon(q: Quest) { return kindOf(q.kind)[1]; }
export const fmtTime = (t: number) => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
export const fmtDay = (t: number) => new Date(t).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
export const fmtWhen = (t: number) => `${new Date(t).toLocaleDateString([], { month: 'short', day: 'numeric' })}, ${fmtTime(t)}`;
/** Place id for a quest (handles quests made before houses became Places). */
export function questPlaceId(q: Quest, places: Map_<Place>) {
  if (!q.houseOf) return null;
  if (places[q.houseOf]) return q.houseOf;
  return places['home-' + q.houseOf] ? 'home-' + q.houseOf : q.houseOf;
}
/** Name of the place a coordinate is in (inside a border, or within ~120 m of a labeled spot). */
export function placeAt(lat: number, lng: number, places: Map_<Place>) {
  const id = tracking.matchPlace({ latitude: lat, longitude: lng }, Object.values(places));
  return id ? places[id] : null;
}
export function myHomePlace(places: Map_<Place>, uid: string | null) {
  const mine = Object.values(places).filter((p) => uid && p.members.includes(uid));
  return mine.find((p) => p.kind === 'home') || mine[0] || null;
}
