import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useVideoPlayer, VideoView } from 'expo-video';
import { videoUri } from './photo';
import { Avatar, Btn, Field, Label, Lightbox, s } from './ui';
import { C, F } from './theme';
import { Icon } from './Icon';
import { fmtMi, fmtWhen, miles, questPlaceId, useStore } from './store';
import type { Quest } from './types';

export function whereText(q: Quest, st: ReturnType<typeof useStore>) {
  if (q.where === 'map') {
    const home = Object.values(st.places).find((p) => p.members.includes(st.uid || ''));
    const d = miles(st.myLoc || home || null, q.latitude != null ? { latitude: q.latitude, longitude: q.longitude! } : null);
    const dist = d != null ? fmtMi(d) + ' away' : 'On the map';
    return q.spot ? `${q.spot} · ${dist}` : dist;
  }
  if (q.where === 'house') {
    const p = st.places[questPlaceId(q, st.places) || ''];
    const r = p?.rooms?.find((x) => x.id === q.roomId);
    return (r ? r.name + ' · ' : '') + (p?.name || 'a place');
  }
  return 'Anywhere';
}

function Player({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (p) => { p.loop = false; });
  return <VideoView player={player} style={{ width: '100%', height: 240, backgroundColor: '#000', marginBottom: 8 }} nativeControls contentFit="contain" />;
}

/** Loads a proof video from the group (cached on the phone after the first time). */
export function VideoProof({ id }: { id: string }) {
  const st = useStore();
  const [uri, setUri] = useState<string | null>(null);
  const [state, setState] = useState<'idle' | 'loading' | 'error'>('idle');
  if (uri) return <Player uri={uri} />;
  return (
    <View style={{ height: 120, backgroundColor: '#000', alignItems: 'center', justifyContent: 'center', marginBottom: 8 }}>
      {state === 'loading' ? <ActivityIndicator color={C.pink} /> : (
        <Btn title={state === 'error' ? 'Couldn’t load — retry' : '▶ Play video'} kind="pink" onPress={async () => {
          setState('loading');
          const u = st.code ? await videoUri(st.code, id).catch(() => null) : null;
          if (u) setUri(u); else setState('error');
        }} />
      )}
    </View>
  );
}

export function QuestCard({ id, onClose, onComplete, onShowMap, onOpenHouse, inHouse }: {
  id: string | null; onClose: () => void; onComplete: (q: Quest) => void; onShowMap: (q: Quest) => void; onOpenHouse: (q: Quest) => void; inHouse: boolean;
}) {
  const st = useStore();
  const [denying, setDenying] = useState(false);
  const [why, setWhy] = useState('');
  const [sure, setSure] = useState(false);
  const [viewImg, setViewImg] = useState<string | null>(null);
  useEffect(() => { setDenying(false); setWhy(''); setSure(false); setViewImg(null); }, [id]);
  const q = id ? st.quests[id] : null;
  if (!q) return null;
  const by = st.members[q.by];
  const forMe = q.for === 'any' || q.for === st.uid;
  const fresh = q.status === 'open' && Date.now() - q.created < 864e5;
  const rws = Object.values(st.rewards).filter((r) => r.quests.includes(q.id));
  const img = q.proof?.img && q.proof.img.startsWith('data:image') ? q.proof.img : '';

  return (
    <View style={cs.wrap}>
      <ScrollView style={cs.card} contentContainerStyle={{ padding: 16 }}>
        {fresh ? <Text style={cs.tag}>NEW QUEST</Text> : null}
        <View style={cs.hd}>
          <Avatar square color={by?.color} photo={by?.photo} name={by?.name} size={44} />
          <Text style={cs.title}>{q.title.toUpperCase()}</Text>
        </View>
        <Text style={cs.apr}><Text style={{ color: C.pink }}>+♥ </Text>{q.by === st.uid ? 'You' : by?.name || 'Someone'} will appreciate this</Text>
        {q.details ? <Text style={cs.det}>{q.details}</Text> : null}
        {q.image && q.image.startsWith('data:image') ? (
          <Pressable onPress={() => setViewImg(q.image!)}>
            <Image source={{ uri: q.image }} style={{ width: '100%', height: 200, marginBottom: 8 }} resizeMode="cover" />
            <Text style={[s.mut, { marginTop: -6, marginBottom: 8 }]}>Tap to enlarge</Text>
          </Pressable>
        ) : null}
        {q.list && q.list.length ? (
          <View style={{ marginBottom: 8 }}>
            {q.list.map((it) => (
              <Pressable key={it.id} onPress={() => st.updateQuest({ ...q, list: q.list!.map((x) => (x.id === it.id ? { ...x, done: !x.done, doneAt: !x.done ? Date.now() : null, doneBy: !x.done ? st.uid! : null } : x)) })}
                style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 6 }}>
                <View style={{ width: 26, height: 26, borderWidth: 2, borderColor: C.pink, backgroundColor: it.done ? C.pink : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                  {it.done ? <Icon name="check" size={16} color={C.deep} stroke={3} /> : null}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[s.body, it.done && { color: C.mut, textDecorationLine: 'line-through' }]}>{it.text}</Text>
                  {it.done && it.doneAt ? <Text style={s.mut}>✓ {st.name(it.doneBy)} · {fmtWhen(it.doneAt)}</Text> : null}
                </View>
              </Pressable>
            ))}
            <Text style={s.mut}>{q.list.filter((x) => x.done).length}/{q.list.length} checked</Text>
          </View>
        ) : null}
        {q.denied && q.status === 'open' ? <Text style={cs.note}>Denied by {st.name(q.denied.by)}: {q.denied.note || 'No reason given'}</Text> : null}
        {q.status !== 'open' && q.proof ? (
          <View style={cs.proof}>
            {img ? <Pressable onPress={() => setViewImg(img)}><Image source={{ uri: img }} style={{ width: '100%', height: 220, marginBottom: 8 }} resizeMode="cover" /></Pressable> : null}
            {q.proof.video ? <VideoProof id={q.proof.video} /> : null}
            <Text style={s.body}><Text style={{ fontFamily: F.bodyB }}>{st.name(q.proof.by)}</Text> submitted{q.proof.note ? ': ' + q.proof.note : ''}</Text>
          </View>
        ) : null}
        {q.status === 'done' ? <View style={cs.rw}><Icon name="check" size={18} color={C.ok} /><Text style={[cs.rwT, { color: C.ok }]}>Approved by {st.name(q.reviewer)}</Text></View> : null}
        <View style={cs.meta}>
          <Text style={s.mut}>📍 {whereText(q, st)}</Text>
          <Text style={s.mut}>For: {st.name(q.for)}</Text>
          <Text style={s.mut}>Created {fmtWhen(q.created)} by {st.name(q.by)}</Text>
          {q.status === 'done' && q.doneAt ? <Text style={s.mut}>Completed {fmtWhen(q.doneAt)}{q.reviewer ? ' · approved by ' + st.name(q.reviewer) : ''}</Text>
            : q.status === 'submitted' && q.proof ? <Text style={s.mut}>Submitted {fmtWhen(q.proof.at)} by {st.name(q.proof.by)}</Text>
            : q.editedAt && q.editedAt > q.created + 1000 ? <Text style={s.mut}>Last updated {fmtWhen(q.editedAt)}</Text> : null}
        </View>
        {rws.map((r) => (
          <View key={r.id} style={cs.rw}><Icon name="star" size={18} color={C.pink} /><Text style={cs.rwT}>{r.text}{r.claimed ? ' — claimed' : ''}</Text></View>
        ))}
        {denying ? (
          <>
            <Label>Why deny?</Label>
            <Field value={why} onChangeText={setWhy} maxLength={120} placeholder="That was 20 minutes, not 60 😤" autoFocus />
            <Btn kind="bad" title="Send back" style={{ marginTop: 8 }} onPress={() => { st.review(q, false, why.trim()); st.showToast('Sent back'); }} />
          </>
        ) : null}
        <View style={cs.acts}>
          {q.status === 'open' && forMe ? <Btn kind="pink" title="Complete quest" style={cs.a} onPress={() => onComplete(q)} /> : null}
          {q.status === 'submitted' && q.proof?.by !== st.uid ? (
            <>
              <Btn kind="ok" title="Approve" style={cs.a} onPress={() => { st.review(q, true); st.showToast('Approved ✓'); }} />
              {!denying ? <Btn kind="bad" title="Deny" style={cs.a} onPress={() => setDenying(true)} /> : null}
            </>
          ) : null}
          {q.status === 'submitted' && q.proof?.by === st.uid ? <Text style={[s.body, { color: C.warn, padding: 10 }]}>Waiting for review</Text> : null}
          {q.where === 'map' ? <Btn title="Show on map" style={cs.a} onPress={() => onShowMap(q)} /> : null}
          {q.where === 'house' && !inHouse ? <Btn title="Open place" style={cs.a} onPress={() => onOpenHouse({ ...q, houseOf: questPlaceId(q, st.places) })} /> : null}
          {q.by === st.uid || st.meta?.owner === st.uid ? <Btn kind="bad" title={sure ? 'Tap again' : 'Delete'} style={cs.a} onPress={() => {
            if (!sure) { setSure(true); return; }
            st.deleteQuests([q.id]); onClose();
          }} /> : null}
        </View>
      </ScrollView>
      <Btn title="✕" onPress={onClose} style={cs.x} small />
      <Lightbox uri={viewImg} onClose={() => setViewImg(null)} />
    </View>
  );
}

const cs = StyleSheet.create({
  wrap: { position: 'absolute', left: 10, right: 10, bottom: 86, maxHeight: '72%', zIndex: 40, elevation: 30 },
  card: { backgroundColor: C.nav, borderTopWidth: 4, borderTopColor: C.pink },
  tag: { position: 'absolute', top: 0, right: 60, backgroundColor: C.pink, color: C.deep, fontFamily: F.cond, fontSize: 15, paddingHorizontal: 10, paddingVertical: 3 },
  hd: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14, marginBottom: 8, marginRight: 30 },
  title: { fontFamily: F.cond, fontSize: 28, lineHeight: 30, color: C.ink, flex: 1 },
  apr: { color: C.ink, fontFamily: F.body, fontSize: 17, marginVertical: 3 },
  det: { color: C.ink, fontFamily: F.body, fontSize: 17, marginTop: 3, marginBottom: 8 },
  note: { backgroundColor: '#3a2233', color: '#ffc2d6', padding: 10, marginVertical: 8, fontFamily: F.body, fontSize: 15 },
  proof: { backgroundColor: C.deep, padding: 10, marginVertical: 10 },
  meta: { borderTopWidth: 1, borderTopColor: C.line, paddingTop: 10, marginTop: 6, gap: 4 },
  rw: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.deep, padding: 10, marginTop: 8 },
  rwT: { color: C.pink, fontFamily: F.bodyB, fontSize: 15, flex: 1 },
  acts: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  a: { flexGrow: 1 },
  x: { position: 'absolute', top: 10, right: 10, width: 42, backgroundColor: C.deep, borderColor: C.deep },
});
