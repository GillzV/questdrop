import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Platform } from 'react-native';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import * as api from './api';
import type { GroupMeta, LatLng, Member, Profile, Quest, Reward } from './types';
import { kindOf } from './kinds';

type Toast = { text: string; at: number } | null;

type Store = {
  ready: boolean;
  error: string | null;
  uid: string | null;
  profile: Profile | null;
  code: string | null;
  meta: GroupMeta | null;
  members: Record<string, Member>;
  quests: Record<string, Quest>;
  rewards: Record<string, Reward>;
  myLoc: LatLng | null;
  toast: Toast;
  showToast: (t: string) => void;
  name: (id: string | null | undefined) => string;
  saveProfile: (p: Omit<Profile, 'groups' | 'last'>) => Promise<void>;
  createGroup: (name: string) => Promise<string>;
  joinGroup: (code: string) => Promise<string | null>; // returns error text
  switchGroup: (code: string) => Promise<void>;
  leaveGroup: () => Promise<void>;
  removeMember: (id: string) => Promise<void>;
  saveMe: (patch: Partial<Member>) => Promise<void>;
  addQuest: (q: Quest, rewardText?: string) => Promise<void>;
  updateQuest: (q: Quest) => Promise<void>;
  deleteQuest: (id: string) => Promise<void>;
  submitProof: (q: Quest, img: string, note: string) => Promise<void>;
  review: (q: Quest, ok: boolean, note?: string) => Promise<void>;
  addReward: (r: Reward) => Promise<void>;
  claimReward: (r: Reward) => Promise<void>;
  deleteReward: (id: string) => Promise<void>;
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

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uid, setUid] = useState<string | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const [meta, setMeta] = useState<GroupMeta | null>(null);
  const [members, setMembers] = useState<Record<string, Member>>({});
  const [quests, setQuests] = useState<Record<string, Quest>>({});
  const [rewards, setRewards] = useState<Record<string, Reward>>({});
  const [myLoc, setMyLoc] = useState<LatLng | null>(null);
  const [toast, setToast] = useState<Toast>(null);
  const unsub = useRef<null | (() => void)>(null);
  const pushToken = useRef<string | null>(null);

  const showToast = useCallback((text: string) => setToast({ text, at: Date.now() }), []);
  const fail = useCallback(() => showToast('Couldn’t save — check your connection'), [showToast]);

  const stopGroup = useCallback(() => {
    unsub.current?.();
    unsub.current = null;
    setCode(null); setMeta(null); setMembers({}); setQuests({}); setRewards({});
  }, []);

  const startGroup = useCallback((c: string, me: string) => {
    unsub.current?.();
    setCode(c); setMeta(null); setMembers({}); setQuests({}); setRewards({});
    unsub.current = api.subscribeGroup(
      c,
      (d) => {
        if (d.meta !== undefined) {
          if (d.meta && d.meta.banned?.includes(me)) { stopGroup(); showToast('You were removed from this group'); return; }
          setMeta(d.meta);
        }
        if (d.members) setMembers(d.members);
        if (d.quests) setQuests(d.quests);
        if (d.rewards) setRewards(d.rewards);
      },
      () => { stopGroup(); showToast('You no longer have access to that group'); },
    );
  }, [showToast, stopGroup]);

  // Boot: sign in, load profile, reopen last group.
  useEffect(() => {
    (async () => {
      try {
        const id = await api.ensureUser();
        setUid(id);
        const p = await api.getProfile(id);
        setProfile(p);
        if (p?.last) {
          const m = await api.findGroup(p.last).catch(() => null);
          if (m && !m.banned?.includes(id)) startGroup(p.last, id);
        }
      } catch (e) {
        setError('Can’t reach the server. Check your internet and the Firebase setup in src/firebaseConfig.ts.');
      }
      setReady(true);
    })();
    return () => unsub.current?.();
  }, [startGroup]);

  // GPS for real distances.
  useEffect(() => {
    let sub: Location.LocationSubscription | null = null;
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return;
      sub = await Location.watchPositionAsync({ accuracy: Location.Accuracy.Balanced, distanceInterval: 40 }, (l) =>
        setMyLoc({ latitude: l.coords.latitude, longitude: l.coords.longitude }));
    })().catch(() => {});
    return () => sub?.remove();
  }, []);

  // Register this phone for push once we're in a group.
  useEffect(() => {
    if (!code || !uid || !members[uid]) return;
    (async () => {
      if (!pushToken.current) pushToken.current = await getPushToken();
      const t = pushToken.current;
      if (t && members[uid].pushToken !== t) api.saveMember(code, { ...members[uid], pushToken: t }).catch(() => {});
    })();
  }, [code, uid, members]);

  const name = useCallback((id: string | null | undefined) => {
    if (!id) return 'Someone';
    if (id === 'any') return 'Anyone';
    if (id === uid) return 'You';
    return members[id]?.name || 'Someone';
  }, [members, uid]);

  const tokensFor = useCallback((ids: string[]) => ids.filter((i) => i !== uid).map((i) => members[i]?.pushToken), [members, uid]);
  const everyoneElse = useCallback(() => Object.keys(members).filter((i) => i !== uid), [members, uid]);

  const rememberGroup = useCallback(async (c: string, gname: string, p: Profile) => {
    const groups = [{ code: c, name: gname }, ...p.groups.filter((g) => g.code !== c)].slice(0, 12);
    const np = { ...p, groups, last: c };
    setProfile(np);
    await api.saveProfile(uid!, np).catch(() => {});
  }, [uid]);

  const newMember = useCallback((p: Profile): Member => ({
    id: uid!, name: p.name, color: p.color, photo: p.photo, house: null, pushToken: pushToken.current, joined: Date.now(),
  }), [uid]);

  const value: Store = useMemo(() => ({
    ready, error, uid, profile, code, meta, members, quests, rewards, myLoc, toast, showToast, name,

    async saveProfile(p) {
      const np: Profile = { groups: [], last: null, ...profile, ...p };
      setProfile(np);
      await api.saveProfile(uid!, np);
      if (code && members[uid!]) await api.saveMember(code, { ...members[uid!], name: p.name, color: p.color, photo: p.photo }).catch(fail);
    },

    async createGroup(gname) {
      const c = await api.createGroup(gname, newMember(profile!));
      await rememberGroup(c, gname, profile!);
      startGroup(c, uid!);
      return c;
    },

    async joinGroup(raw) {
      const c = api.normalizeCode(raw);
      if (c.length !== 6) return 'Enter all 6 characters.';
      const m = await api.findGroup(c).catch(() => null);
      if (!m) return 'No group with that code. Check it and try again.';
      if (m.banned?.includes(uid!)) return 'You were removed from this group.';
      try { await api.joinGroup(c, newMember(profile!)); } catch { return 'Couldn’t join. Try again.'; }
      await rememberGroup(c, m.name, profile!);
      startGroup(c, uid!);
      api.sendPush(Object.values(members).map((x) => x.pushToken), 'New member', `${profile!.name} joined ${m.name}`);
      return null;
    },

    async switchGroup(c) {
      const m = await api.findGroup(c).catch(() => null);
      if (!m || m.banned?.includes(uid!)) { showToast('That group isn’t available'); return; }
      await api.joinGroup(c, newMember(profile!)).catch(() => {});
      await rememberGroup(c, m.name, profile!);
      startGroup(c, uid!);
    },

    async leaveGroup() {
      if (!code) return;
      const c = code;
      stopGroup();
      await api.leaveGroup(c, uid!).catch(() => {});
      const np = { ...profile!, groups: profile!.groups.filter((g) => g.code !== c), last: null };
      setProfile(np);
      await api.saveProfile(uid!, np).catch(() => {});
    },

    async removeMember(id) { if (code) await api.removeMember(code, id).catch(fail); },

    async saveMe(patch) {
      if (!code || !members[uid!]) return;
      await api.saveMember(code, { ...members[uid!], ...patch }).catch(fail);
    },

    async addQuest(q, rewardText) {
      if (!code) return;
      await api.saveQuest(code, q).catch(fail);
      if (rewardText) {
        await api.saveReward(code, { id: api.rid(), text: rewardText, quests: [q.id], by: uid!, for: q.for, claimed: false, claimedBy: null, created: Date.now() }).catch(fail);
      }
      const to = q.for === 'any' ? everyoneElse() : [q.for];
      api.sendPush(tokensFor(to), 'New quest from ' + (profile?.name || 'someone'), q.title + (rewardText ? ' · Reward: ' + rewardText : ''));
    },

    async updateQuest(q) { if (code) await api.saveQuest(code, q).catch(fail); },
    async deleteQuest(id) { if (code) await api.deleteQuest(code, id).catch(fail); },

    async submitProof(q, img, note) {
      if (!code) return;
      await api.saveQuest(code, { ...q, status: 'submitted', proof: { by: uid!, img, note, at: Date.now() }, denied: null }).catch(fail);
      const to = q.by === uid ? everyoneElse() : [q.by];
      api.sendPush(tokensFor(to), `${profile?.name} finished a quest`, `${q.title} — tap to approve or deny`);
    },

    async review(q, ok, note) {
      if (!code || !q.proof) return;
      const who = q.proof.by;
      if (ok) await api.saveQuest(code, { ...q, status: 'done', reviewer: uid! }).catch(fail);
      else await api.saveQuest(code, { ...q, status: 'open', proof: null, denied: { by: uid!, note: note || '', at: Date.now() } }).catch(fail);
      api.sendPush(tokensFor([who]), ok ? 'Quest approved ✓' : 'Quest sent back', ok ? q.title : `${q.title}: ${note || 'try again'}`);
      if (ok) {
        Object.values(rewards).forEach((r) => {
          if (r.claimed || !r.quests.includes(q.id)) return;
          const all = r.quests.every((id) => id === q.id || quests[id]?.status === 'done');
          if (all) api.sendPush(tokensFor(r.for === 'any' ? everyoneElse() : [r.for]), 'Reward unlocked 🎉', r.text);
        });
      }
    },

    async addReward(r) {
      if (!code) return;
      await api.saveReward(code, r).catch(fail);
      api.sendPush(tokensFor(r.for === 'any' ? everyoneElse() : [r.for]), 'New reward up for grabs', r.text);
    },
    async claimReward(r) {
      if (!code) return;
      await api.saveReward(code, { ...r, claimed: true, claimedBy: uid! }).catch(fail);
      api.sendPush(tokensFor([r.by]), `${profile?.name} claimed a reward`, r.text);
    },
    async deleteReward(id) { if (code) await api.deleteReward(code, id).catch(fail); },
  }), [ready, error, uid, profile, code, meta, members, quests, rewards, myLoc, toast, showToast, name, fail, newMember, rememberGroup, startGroup, stopGroup, tokensFor, everyoneElse]);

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
