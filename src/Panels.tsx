import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Btn, s } from './ui';
import { C, F } from './theme';
import { Icon } from './Icon';
import { questIcon, useStore } from './store';
import { whereText } from './QuestCard';
import type { Quest, Reward } from './types';

export type Tab = 'party' | 'mine' | 'house' | 'rewards' | 'review';
export const TABS: [Tab, string, string][] = [['party', 'list', 'Party'], ['mine', 'user', 'Mine'], ['house', 'house', 'House'], ['rewards', 'star', 'Rewards'], ['review', 'check', 'Review']];

const byNew = <T extends { created: number }>(a: T[]) => a.sort((x, y) => y.created - x.created);

function Item({ q, onPress }: { q: Quest; onPress: () => void }) {
  const st = useStore();
  const stl = q.status === 'done' ? ['Done', C.ok] : q.status === 'submitted' ? ['Review', C.warn] : ['Open', C.mut];
  return (
    <Pressable style={ps.item} onPress={onPress}>
      <View style={ps.ic}><Icon name={questIcon(q)} color={C.pink} /></View>
      <View style={{ flex: 1 }}>
        <Text style={ps.t} numberOfLines={1}>{q.title.toUpperCase()}</Text>
        <Text style={s.mut} numberOfLines={1}>{st.name(q.by)} → {st.name(q.for)} · {whereText(q, st)}</Text>
      </View>
      <Text style={[ps.st, { color: stl[1] }]}>{stl[0].toUpperCase()}</Text>
    </Pressable>
  );
}

function RewardCard({ r }: { r: Reward }) {
  const st = useStore();
  const [sure, setSure] = useState(false);
  const qs = r.quests.map((id) => st.quests[id]).filter(Boolean) as Quest[];
  const n = qs.filter((q) => q.status === 'done').length;
  const all = qs.length > 0 && n === qs.length;
  const canClaim = all && !r.claimed && (r.for === st.uid || (r.for === 'any' && r.by !== st.uid));
  return (
    <View style={ps.rcard}>
      <Text style={[ps.t, { fontSize: 20, paddingRight: 100 }]}>{r.text.toUpperCase()}</Text>
      <Text style={s.mut}>For {st.name(r.for)} · set by {st.name(r.by)}</Text>
      <View style={ps.bar}><View style={[ps.fill, { width: `${qs.length ? (n / qs.length) * 100 : 0}%` }]} /></View>
      <Text style={s.mut}>{n}/{qs.length} quests approved</Text>
      {qs.map((q) => <Text key={q.id} style={[s.body, { fontSize: 15, marginTop: 2 }]}>{q.status === 'done' ? '✓ ' : '• '}{q.title}</Text>)}
      {r.claimed ? <Text style={ps.claimed}>CLAIMED</Text> : null}
      <View style={[s.row, { marginTop: 10 }]}>
        {canClaim ? <Btn kind="pink" title="Claim reward" style={{ flex: 1 }} onPress={() => { st.claimReward(r); st.showToast('Reward claimed! 🎉'); }} /> : null}
        {r.by === st.uid && !r.claimed ? <Btn kind="bad" small title={sure ? 'Tap again' : 'Delete'} onPress={() => { if (!sure) { setSure(true); return; } st.deleteReward(r.id); }} /> : null}
      </View>
    </View>
  );
}

const Empty = ({ title, text, children }: { title?: string; text: string; children?: React.ReactNode }) => (
  <View style={{ alignItems: 'center', padding: 18 }}>
    {title ? <Text style={[ps.t, { fontSize: 22, marginBottom: 4 }]}>{title.toUpperCase()}</Text> : null}
    <Text style={[s.mut, { textAlign: 'center', fontSize: 15 }]}>{text}</Text>
    {children ? <View style={{ marginTop: 12 }}>{children}</View> : null}
  </View>
);

export function Panel({ tab, onOpen, onNew, onNewReward, onSetHouse, onOpenHouse }: {
  tab: Tab; onOpen: (q: Quest) => void; onNew: () => void; onNewReward: () => void; onSetHouse: () => void; onOpenHouse: (id: string) => void;
}) {
  const st = useStore();
  const Q = Object.values(st.quests);
  const newBtn = <Btn title="+ New quest" kind="pink" onPress={onNew} style={{ marginBottom: 12 }} />;
  let body: React.ReactNode = null;

  if (tab === 'party') {
    const open = byNew(Q.filter((q) => q.status !== 'done'));
    const done = byNew(Q.filter((q) => q.status === 'done')).slice(0, 15);
    body = (<>{newBtn}
      {open.length ? <><Text style={s.sec}>ACTIVE QUESTS</Text>{open.map((q) => <Item key={q.id} q={q} onPress={() => onOpen(q)} />)}</>
        : <Empty title="No quests yet" text="Drop the first one — a workout, a coffee run, anything." />}
      {done.length ? <><Text style={s.sec}>COMPLETED</Text>{done.map((q) => <Item key={q.id} q={q} onPress={() => onOpen(q)} />)}</> : null}
    </>);
  }
  if (tab === 'mine') {
    const todo = byNew(Q.filter((q) => (q.for === 'any' || q.for === st.uid) && q.status !== 'done'));
    const posted = byNew(Q.filter((q) => q.by === st.uid));
    body = (<>{newBtn}
      <Text style={s.sec}>FOR YOU</Text>
      {todo.length ? todo.map((q) => <Item key={q.id} q={q} onPress={() => onOpen(q)} />) : <Empty text="Nothing assigned to you right now." />}
      <Text style={s.sec}>YOU POSTED</Text>
      {posted.length ? posted.map((q) => <Item key={q.id} q={q} onPress={() => onOpen(q)} />) : <Empty text="Quests you create show up here." />}
    </>);
  }
  if (tab === 'house') {
    const mine = st.members[st.uid || '']?.house;
    const groups: Record<string, Quest[]> = {};
    Q.filter((q) => q.where === 'house' && q.houseOf).forEach((q) => (groups[q.houseOf!] = groups[q.houseOf!] || []).push(q));
    body = (<>
      {mine ? (
        <View style={[s.row, { marginBottom: 12 }]}>
          <Btn title="Open my house" kind="pink" style={{ flex: 1 }} onPress={() => onOpenHouse(st.uid!)} />
          <Btn title="Move" onPress={onSetHouse} />
        </View>
      ) : (
        <Empty title="Set your house" text="Tap it on the map, then trace your property border to get a floor plan for chores.">
          <Btn title="Set my house" kind="pink" onPress={onSetHouse} />
        </Empty>
      )}
      {Object.keys(groups).map((o) => (
        <View key={o}>
          <Text style={s.sec}>{(o === st.uid ? 'Your house' : st.name(o) + '’s house').toUpperCase()}</Text>
          {byNew(groups[o]).map((q) => <Item key={q.id} q={q} onPress={() => onOpen(q)} />)}
        </View>
      ))}
      {Object.values(st.members).filter((m) => m.id !== st.uid && m.house).map((m) => (
        <Pressable key={m.id} style={ps.item} onPress={() => onOpenHouse(m.id)}>
          <View style={ps.ic}><Icon name="house" color={C.pink} /></View>
          <View style={{ flex: 1 }}><Text style={ps.t}>{m.name.toUpperCase()}’S HOUSE</Text><Text style={s.mut}>Open their house plan</Text></View>
        </Pressable>
      ))}
    </>);
  }
  if (tab === 'rewards') {
    const R = byNew(Object.values(st.rewards));
    body = (<>
      <Btn title="+ Set a reward" kind="pink" onPress={onNewReward} style={{ marginBottom: 12 }} />
      {R.length ? R.map((r) => <RewardCard key={r.id} r={r} />) : <Empty title="No rewards yet" text="Pick one or more quests and type what the winner gets." />}
    </>);
  }
  if (tab === 'review') {
    const r = Q.filter((q) => q.status === 'submitted' && q.proof && q.proof.by !== st.uid);
    body = r.length ? <><Text style={s.sec}>WAITING ON YOUR CALL</Text>{r.map((q) => <Item key={q.id} q={q} onPress={() => onOpen(q)} />)}</>
      : <Empty title="All caught up" text="When someone submits a quest, you approve or deny it here." />;
  }
  return <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 14, paddingBottom: 24 }}>{body}</ScrollView>;
}

export const ps = StyleSheet.create({
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.nav, borderLeftWidth: 4, borderLeftColor: C.pink, padding: 10, marginBottom: 8, minHeight: 60 },
  ic: { width: 40, height: 40, backgroundColor: C.deep, alignItems: 'center', justifyContent: 'center' },
  t: { fontFamily: F.condB, fontSize: 18, color: C.ink },
  st: { fontFamily: F.condB, fontSize: 13, backgroundColor: C.deep, paddingHorizontal: 8, paddingVertical: 3 },
  rcard: { backgroundColor: C.nav, borderLeftWidth: 4, borderLeftColor: C.pink, padding: 12, marginBottom: 8 },
  bar: { height: 8, backgroundColor: C.deep, marginTop: 8, marginBottom: 4 },
  fill: { height: '100%', backgroundColor: C.pink },
  claimed: { position: 'absolute', right: 14, top: 18, borderWidth: 3, borderColor: C.pink, color: C.pink, fontFamily: F.cond, fontSize: 24, paddingHorizontal: 8, transform: [{ rotate: '-12deg' }] },
});
