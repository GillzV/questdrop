import React, { useEffect, useRef, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Avatar, Btn, Chip, s } from './ui';
import { C, F } from './theme';
import { Icon } from './Icon';
import { fmtDay, fmtWhen, questIcon, questPlaceId, rewardCompleters, rewardStatus, useStore } from './store';
import { whereText, VideoProof } from './QuestCard';
import { PLACE_KINDS } from './Dialogs';
import type { Place, Quest, Reward } from './types';

export type Tab = 'all' | 'mine' | 'places' | 'rewards' | 'more';
export const TABS: [Tab, string, string][] = [['all', 'list', 'All'], ['mine', 'user', 'Mine'], ['places', 'house', 'Places'], ['rewards', 'star', 'Rewards'], ['more', 'plus', 'More']];
export type HubScreen = 'lists' | 'gym' | 'food' | 'weight' | 'drives' | 'history' | 'boards' | 'alerts' | 'recipes';

const byNew = <T extends { created: number }>(a: T[]) => a.sort((x, y) => y.created - x.created);

function Item({ q, onPress, isNew, select }: { q: Quest; onPress: () => void; isNew?: boolean; select?: { on: boolean; can: boolean } }) {
  const st = useStore();
  const stl = q.status === 'done' ? ['Done', C.ok] : q.status === 'submitted' ? ['Review', C.warn] : ['Open', C.mut];
  return (
    <Pressable style={[ps.item, select?.on && { backgroundColor: '#3a2a48' }, select && !select.can && { opacity: 0.4 }]} onPress={onPress}>
      {select ? (
        <View style={[ps.check, select.on && { backgroundColor: C.pink }]}>{select.on ? <Icon name="check" size={16} color={C.deep} stroke={3} /> : null}</View>
      ) : <View style={ps.ic}><Icon name={questIcon(q)} color={C.pink} /></View>}
      <View style={{ flex: 1 }}>
        <Text style={ps.t} numberOfLines={1}>{isNew ? <Text style={{ color: C.pink }}>! </Text> : null}{q.title.toUpperCase()}</Text>
        <Text style={s.mut} numberOfLines={1}>{st.name(q.by)} → {st.name(q.for)} · {whereText(q, st)}</Text>
        <Text style={[s.mut, { fontSize: 12 }]} numberOfLines={1}>{q.status === 'done' && q.doneAt ? 'Done ' + fmtWhen(q.doneAt) : 'Created ' + fmtWhen(q.created)}</Text>
      </View>
      <Text style={[ps.st, { color: stl[1] }]}>{stl[0].toUpperCase()}</Text>
    </Pressable>
  );
}

const Empty = ({ title, text, children }: { title?: string; text: string; children?: React.ReactNode }) => (
  <View style={{ alignItems: 'center', padding: 18 }}>
    {title ? <Text style={[ps.t, { fontSize: 22, marginBottom: 4 }]}>{title.toUpperCase()}</Text> : null}
    <Text style={[s.mut, { textAlign: 'center', fontSize: 15 }]}>{text}</Text>
    {children ? <View style={{ marginTop: 12 }}>{children}</View> : null}
  </View>
);

/* ---------- All ---------- */
function AllTab({ onOpen, onNew }: { onOpen: (q: Quest) => void; onNew: () => void }) {
  const st = useStore();
  const seenAtOpen = useRef(st.seenAt).current; // keep the "!" marks visible while this tab is open
  const [hide, setHide] = useState(false);
  const [sel, setSel] = useState<string[] | null>(null);
  const [cleanup, setCleanup] = useState(false);
  const [sure, setSure] = useState<number | null>(null);
  useEffect(() => { AsyncStorage.getItem('qd.hideDone').then((v) => setHide(v === '1')).catch(() => {}); st.markSeen(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const toggleHide = () => { const v = !hide; setHide(v); AsyncStorage.setItem('qd.hideDone', v ? '1' : '0').catch(() => {}); };

  const Q = Object.values(st.quests);
  const canDel = (q: Quest) => q.by === st.uid || st.meta?.owner === st.uid;
  const open = byNew(Q.filter((q) => q.status !== 'done'));
  const done = byNew(Q.filter((q) => q.status === 'done'));
  const tap = (q: Quest) => {
    if (!sel) { onOpen(q); return; }
    if (!canDel(q)) return;
    setSel(sel.includes(q.id) ? sel.filter((x) => x !== q.id) : [...sel, q.id]);
  };
  const delOlder = async (days: number) => {
    if (sure !== days) { setSure(days); return; }
    const cut = Date.now() - days * 864e5;
    const ids = done.filter((q) => (q.doneAt || q.created) < cut).map((q) => q.id);
    const n = await st.deleteQuests(ids);
    st.showToast(n ? `Deleted ${n} completed quest${n === 1 ? '' : 's'}` : 'Nothing that old to delete');
    setSure(null); setCleanup(false);
  };
  const shown = [...open, ...(hide ? [] : done)];

  return (
    <>
      {sel ? (
        <View style={[s.row, { marginBottom: 12 }]}>
          <Btn small title={sel.length === shown.filter(canDel).length ? 'Select none' : 'Select all'}
            onPress={() => setSel(sel.length === shown.filter(canDel).length ? [] : shown.filter(canDel).map((q) => q.id))} />
          <Btn small kind="bad" title={`Delete (${sel.length})`} disabled={!sel.length} onPress={async () => {
            const n = await st.deleteQuests(sel); st.showToast(`Deleted ${n} quest${n === 1 ? '' : 's'}`); setSel(null);
          }} />
          <Btn small title="Cancel" onPress={() => setSel(null)} />
        </View>
      ) : (
        <>
          <Btn title="+ New quest" kind="pink" onPress={onNew} style={{ marginBottom: 8 }} />
          <View style={[s.row, { marginBottom: 8, gap: 6 }]}>
            <Chip label={hide ? 'Show completed' : 'Hide completed'} on={hide} onPress={toggleHide} />
            <Chip label="Select" onPress={() => setSel([])} />
            <Chip label="Clean up" on={cleanup} onPress={() => { setCleanup(!cleanup); setSure(null); }} />
          </View>
          {cleanup ? (
            <View style={[ps.card, { marginBottom: 10 }]}>
              <Text style={[s.body, { marginBottom: 8 }]}>Delete completed quests older than:</Text>
              <View style={[s.row, { gap: 6 }]}>
                {[[7, '1 week'], [30, '1 month'], [90, '3 months'], [0, 'All completed']].map(([d, l]) => (
                  <Btn key={d} small kind="bad" title={sure === d ? 'Tap again' : String(l)} onPress={() => delOlder(Number(d))} />
                ))}
              </View>
              <Text style={[s.mut, { marginTop: 6 }]}>Only quests you created{st.meta?.owner === st.uid ? ' (or any, as owner)' : ''} are deleted.</Text>
            </View>
          ) : null}
        </>
      )}
      {open.length ? <><Text style={s.sec}>ACTIVE QUESTS</Text>{open.map((q) => (
        <Item key={q.id} q={q} onPress={() => tap(q)} isNew={q.created > seenAtOpen && q.by !== st.uid} select={sel ? { on: sel.includes(q.id), can: canDel(q) } : undefined} />
      ))}</> : <Empty title="No quests yet" text="Drop the first one — a workout, a coffee run, anything." />}
      {!hide && done.length ? <><Text style={s.sec}>COMPLETED</Text>{done.map((q) => (
        <Item key={q.id} q={q} onPress={() => tap(q)} select={sel ? { on: sel.includes(q.id), can: canDel(q) } : undefined} />
      ))}</> : null}
      {hide && done.length ? <Text style={[s.mut, { textAlign: 'center', marginTop: 10 }]}>{done.length} completed hidden</Text> : null}
    </>
  );
}

/* ---------- Rewards ---------- */
function RewardCard({ r, onDeliver }: { r: Reward; onDeliver: (r: Reward) => void }) {
  const st = useStore();
  const [sure, setSure] = useState(false);
  const qs = r.quests.map((id) => st.quests[id]).filter(Boolean) as Quest[];
  const n = qs.filter((q) => q.status === 'done').length;
  const status = rewardStatus(r);
  const completers = rewardCompleters(r, st.quests);
  const canClaim = status === 'open' && completers.includes(st.uid || '') && (r.for === 'any' || r.for === st.uid || completers.includes(st.uid || ''));
  const img = r.delivery?.img?.startsWith('data:image') ? r.delivery.img : '';
  const canDelete = r.by === st.uid || r.claimedBy === st.uid || st.meta?.owner === st.uid;
  return (
    <View style={ps.card}>
      <Text style={[ps.t, { fontSize: 20, paddingRight: 110 }]}>{r.text.toUpperCase()}</Text>
      <Text style={s.mut}>For {st.name(r.for)} · from {st.name(r.by)}</Text>
      <View style={ps.bar}><View style={[ps.fill, { width: `${qs.length ? (n / qs.length) * 100 : 0}%` }]} /></View>
      <Text style={s.mut}>{n}/{qs.length} quests approved</Text>
      {qs.map((q) => <Text key={q.id} style={[s.body, { fontSize: 15, marginTop: 2 }]}>{q.status === 'done' ? '✓ ' : '• '}{q.title}{q.status === 'done' && q.proof ? <Text style={s.mut}> — {st.name(q.proof.by)}</Text> : null}</Text>)}
      {status === 'claimed' ? <Text style={[s.body, { color: C.warn, marginTop: 8 }]}>Claimed by {st.name(r.claimedBy)} — waiting for {st.name(r.by)} to give it</Text> : null}
      {status === 'delivered' && r.delivery ? (
        <View style={{ backgroundColor: C.deep, padding: 10, marginTop: 8 }}>
          {img ? <Image source={{ uri: img }} style={{ width: '100%', height: 180, marginBottom: 6 }} resizeMode="cover" /> : null}
          {r.delivery.video ? <VideoProof id={r.delivery.video} /> : null}
          <Text style={s.body}>Given {fmtDay(r.delivery.at)}{r.delivery.note ? ': ' + r.delivery.note : ''}</Text>
        </View>
      ) : null}
      {status !== 'open' ? <Text style={[ps.stamp, status === 'delivered' && { borderColor: C.ok, color: C.ok }]}>{status === 'delivered' ? 'GIVEN' : 'CLAIMED'}</Text> : null}
      <View style={[s.row, { marginTop: 10 }]}>
        {canClaim ? <Btn kind="pink" title="Claim reward" style={{ flex: 1 }} onPress={() => { st.claimReward(r); st.showToast('Claimed! ' + st.name(r.by) + ' was notified'); }} /> : null}
        {status === 'claimed' && r.by === st.uid ? <Btn kind="ok" title="Mark as given" style={{ flex: 1 }} onPress={() => onDeliver(r)} /> : null}
        {canDelete && (status === 'delivered' || r.by === st.uid) ? <Btn kind="bad" small title={sure ? 'Tap again' : 'Delete'} onPress={() => { if (!sure) { setSure(true); return; } st.deleteRewards([r.id]); }} /> : null}
      </View>
    </View>
  );
}

function RewardsTab({ onNewReward, onDeliver }: { onNewReward: () => void; onDeliver: (r: Reward) => void }) {
  const st = useStore();
  const [sure, setSure] = useState(false);
  const R = byNew(Object.values(st.rewards));
  const me = st.uid || '';
  const ready = R.filter((r) => rewardStatus(r) === 'open' && rewardCompleters(r, st.quests).includes(me));
  const toGive = R.filter((r) => rewardStatus(r) === 'claimed' && r.by === me);
  const pending = R.filter((r) => rewardStatus(r) === 'claimed' && r.by !== me);
  const progress = R.filter((r) => rewardStatus(r) === 'open' && !ready.includes(r));
  const given = R.filter((r) => rewardStatus(r) === 'delivered');
  const sec = (t: string, list: Reward[]) => list.length ? <><Text style={s.sec}>{t}</Text>{list.map((r) => <RewardCard key={r.id} r={r} onDeliver={onDeliver} />)}</> : null;
  const deletableGiven = given.filter((r) => r.by === me || r.claimedBy === me || st.meta?.owner === me);
  return (
    <>
      <Btn title="+ Set a reward" kind="pink" onPress={onNewReward} style={{ marginBottom: 12 }} />
      {!R.length ? <Empty title="No rewards yet" text="Pick one or more quests and type what the winner gets." /> : null}
      {sec('READY TO CLAIM', ready)}
      {sec('YOU NEED TO GIVE THESE', toGive)}
      {sec('PENDING — CLAIMED, NOT GIVEN YET', pending)}
      {sec('IN PROGRESS', progress)}
      {sec('GIVEN', given)}
      {deletableGiven.length > 1 ? <Btn kind="bad" title={sure ? 'Tap again to clear' : `Clear ${deletableGiven.length} given rewards`} onPress={() => {
        if (!sure) { setSure(true); return; }
        st.deleteRewards(deletableGiven.map((r) => r.id)); setSure(false);
      }} /> : null}
    </>
  );
}

/* ---------- Places ---------- */
function PlacesTab({ onAdd, onOpenPlace, onShowPlace }: { onAdd: () => void; onOpenPlace: (id: string) => void; onShowPlace: (p: Place) => void }) {
  const st = useStore();
  const [sure, setSure] = useState<string | null>(null);
  const P = Object.values(st.places).sort((a, b) => Number(b.members.includes(st.uid || '')) - Number(a.members.includes(st.uid || '')) || a.name.localeCompare(b.name));
  return (
    <>
      <Btn title="+ Add a place" kind="pink" onPress={onAdd} style={{ marginBottom: 12 }} />
      {!P.length ? <Empty title="No places yet" text="Add your home, work, the gym… Trace the border on the map, draw rooms, and drop chores inside." /> : null}
      {P.map((p) => {
        const joined = p.members.includes(st.uid || '');
        const tasks = Object.values(st.quests).filter((q) => q.where === 'house' && questPlaceId(q, st.places) === p.id && q.status !== 'done').length;
        const icon = PLACE_KINDS.find((k) => k[0] === p.kind)?.[2] || 'pin';
        return (
          <View key={p.id} style={ps.card}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={ps.ic}><Icon name={icon} color={C.pink} /></View>
              <View style={{ flex: 1 }}>
                <Text style={ps.t}>{p.name.toUpperCase()}</Text>
                <Text style={s.mut}>{tasks} open task{tasks === 1 ? '' : 's'} · {p.rooms.length} room{p.rooms.length === 1 ? '' : 's'}</Text>
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
              {p.members.length ? p.members.map((id) => (
                <View key={id} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.deep, paddingRight: 8 }}>
                  <Avatar color={st.members[id]?.color} photo={st.members[id]?.photo} name={st.members[id]?.name} size={26} square />
                  <Text style={[s.mut, { color: C.ink }]}>{st.name(id)}</Text>
                </View>
              )) : <Text style={s.mut}>Nobody has joined yet</Text>}
            </View>
            <View style={[s.row, { marginTop: 10 }]}>
              <Btn small kind="pink" title="Open plan" onPress={() => onOpenPlace(p.id)} />
              <Btn small title="On map" onPress={() => onShowPlace(p)} />
              <Btn small title={joined ? 'Leave' : 'Join'} onPress={() => st.joinPlace(p.id, !joined)} />
              {p.createdBy === st.uid || st.meta?.owner === st.uid ? (
                <Btn small kind="bad" title={sure === p.id ? 'Tap again' : 'Delete'} onPress={() => { if (sure !== p.id) { setSure(p.id); return; } st.deletePlace(p.id); setSure(null); }} />
              ) : null}
            </View>
          </View>
        );
      })}
    </>
  );
}

/* ---------- More ---------- */
const HUB: [HubScreen, string, string, string][] = [
  ['lists', 'list', 'Checklists', 'Grocery lists, packing, anything'],
  ['gym', 'dumbbell', 'Gym tracker', 'Log sets, PRs and leaderboards'],
  ['food', 'fork', 'Food tracker', 'Calories, macros, barcode scan'],
  ['recipes', 'cup', 'Recipes', 'High-protein library + your own'],
  ['weight', 'heart', 'Weight tracker', 'Progress, BMI, BMR estimates'],
  ['drives', 'car', 'Drives & speed', 'Trips, speed timeline, top speeds'],
  ['history', 'pin', 'Location history', 'Where everyone has been'],
  ['boards', 'star', 'Leaderboards', 'Gym, drives and quests'],
];
function MoreTab({ onScreen }: { onScreen: (h: HubScreen) => void }) {
  const st = useStore();
  const tiles = st.isAdmin ? [...HUB, ['alerts', 'camera', 'Alerts', 'Ping anyone to their phone'] as [HubScreen, string, string, string]] : HUB;
  return (
    <>
      {!st.tracking ? (
        <View style={[ps.card, { borderLeftColor: C.warn }]}>
          <Text style={s.body}>Location sharing is off. Turn it on in your profile (tap your picture) to track drives and history.</Text>
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {tiles.map(([k, icon, t, sub]) => (
          <Pressable key={k} style={ps.tile} onPress={() => onScreen(k)}>
            <Icon name={icon} size={28} color={C.pink} />
            <Text style={[ps.t, { marginTop: 8 }]}>{t.toUpperCase()}</Text>
            <Text style={s.mut}>{sub}</Text>
          </Pressable>
        ))}
      </View>
    </>
  );
}

export function Panel({ tab, onOpen, onNew, onNewReward, onDeliver, onAddPlace, onOpenPlace, onShowPlace, onScreen }: {
  tab: Tab; onOpen: (q: Quest) => void; onNew: () => void; onNewReward: () => void; onDeliver: (r: Reward) => void;
  onAddPlace: () => void; onOpenPlace: (id: string) => void; onShowPlace: (p: Place) => void; onScreen: (h: HubScreen) => void;
}) {
  const st = useStore();
  const Q = Object.values(st.quests);
  let body: React.ReactNode = null;
  if (tab === 'all') body = <AllTab onOpen={onOpen} onNew={onNew} />;
  if (tab === 'mine') {
    const review = Q.filter((q) => q.status === 'submitted' && q.proof && q.proof.by !== st.uid);
    const todo = byNew(Q.filter((q) => (q.for === 'any' || q.for === st.uid) && q.status === 'open'));
    const waiting = byNew(Q.filter((q) => q.status === 'submitted' && q.proof?.by === st.uid));
    const posted = byNew(Q.filter((q) => q.by === st.uid && q.status !== 'done'));
    body = (<>
      <Btn title="+ New quest" kind="pink" onPress={onNew} style={{ marginBottom: 12 }} />
      {review.length ? <><Text style={[s.sec, { color: C.warn }]}>NEEDS YOUR APPROVAL</Text>{review.map((q) => <Item key={q.id} q={q} onPress={() => onOpen(q)} />)}</> : null}
      <Text style={s.sec}>FOR YOU</Text>
      {todo.length ? todo.map((q) => <Item key={q.id} q={q} onPress={() => onOpen(q)} />) : <Empty text="Nothing assigned to you right now." />}
      {waiting.length ? <><Text style={s.sec}>WAITING FOR REVIEW</Text>{waiting.map((q) => <Item key={q.id} q={q} onPress={() => onOpen(q)} />)}</> : null}
      <Text style={s.sec}>YOU POSTED</Text>
      {posted.length ? posted.map((q) => <Item key={q.id} q={q} onPress={() => onOpen(q)} />) : <Empty text="Active quests you create show up here." />}
    </>);
  }
  if (tab === 'places') body = <PlacesTab onAdd={onAddPlace} onOpenPlace={onOpenPlace} onShowPlace={onShowPlace} />;
  if (tab === 'rewards') body = <RewardsTab onNewReward={onNewReward} onDeliver={onDeliver} />;
  if (tab === 'more') body = <MoreTab onScreen={onScreen} />;
  return <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 14, paddingBottom: 24 }}>{body}</ScrollView>;
}

export const ps = StyleSheet.create({
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.nav, borderLeftWidth: 4, borderLeftColor: C.pink, padding: 10, marginBottom: 8, minHeight: 60 },
  ic: { width: 40, height: 40, backgroundColor: C.deep, alignItems: 'center', justifyContent: 'center' },
  check: { width: 30, height: 30, borderWidth: 2, borderColor: C.pink, alignItems: 'center', justifyContent: 'center', margin: 5 },
  t: { fontFamily: F.condB, fontSize: 18, color: C.ink },
  st: { fontFamily: F.condB, fontSize: 13, backgroundColor: C.deep, paddingHorizontal: 8, paddingVertical: 3 },
  card: { backgroundColor: C.nav, borderLeftWidth: 4, borderLeftColor: C.pink, padding: 12, marginBottom: 8 },
  bar: { height: 8, backgroundColor: C.deep, marginTop: 8, marginBottom: 4 },
  fill: { height: '100%', backgroundColor: C.pink },
  stamp: { position: 'absolute', right: 14, top: 18, borderWidth: 3, borderColor: C.pink, color: C.pink, fontFamily: F.cond, fontSize: 22, paddingHorizontal: 8, transform: [{ rotate: '-12deg' }] },
  tile: { width: '48.5%', backgroundColor: C.nav, borderTopWidth: 3, borderTopColor: C.pink, padding: 14, minHeight: 120 },
});
