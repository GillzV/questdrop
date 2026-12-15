import React, { useEffect, useReducer, useRef, useState } from 'react';
import { Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { Marker } from '@maplibre/maplibre-react-native';
import { Avatar, Btn, Sheet, s } from './ui';
import { C, F } from './theme';
import { fmtTime, placeAt, useStore } from './store';
import { NameSheet } from './LabelSheet';
import type { Member } from './types';

export type Person = { id: string; m: Member; lat: number; lng: number; at: number; mph: number; battery: number | null; driving: boolean };
export type Cluster = { lat: number; lng: number; people: Person[] };

/** Life360-style smoothing: glides each person's dot from its old spot to the new
 *  one over the gap between updates, so it moves continuously instead of jumping. */
type Tween = { fromLat: number; fromLng: number; toLat: number; toLng: number; start: number; dur: number; key: string; lastAt: number };
export function useSmoothedPeople(people: Person[]): Person[] {
  const anim = useRef<Map<string, Tween>>(new Map());
  const raf = useRef<number | null>(null);
  const lastTick = useRef(0);
  const [, tick] = useReducer((x) => x + 1, 0);

  const curPos = (a: Tween, now: number) => {
    const prog = a.dur > 0 ? Math.min(1, (now - a.start) / a.dur) : 1;
    return { lat: a.fromLat + (a.toLat - a.fromLat) * prog, lng: a.fromLng + (a.toLng - a.fromLng) * prog };
  };

  useEffect(() => {
    const now = Date.now();
    const m = anim.current;
    const ids = new Set<string>();
    for (const p of people) {
      ids.add(p.id);
      const key = `${p.lat.toFixed(6)},${p.lng.toFixed(6)}`;
      const cur = m.get(p.id);
      if (!cur) { m.set(p.id, { fromLat: p.lat, fromLng: p.lng, toLat: p.lat, toLng: p.lng, start: now, dur: 0, key, lastAt: now }); }
      else if (cur.key !== key) {
        const { lat, lng } = curPos(cur, now);
        const gap = Math.min(16000, Math.max(1200, now - cur.lastAt)); // glide over the real update gap
        m.set(p.id, { fromLat: lat, fromLng: lng, toLat: p.lat, toLng: p.lng, start: now, dur: gap, key, lastAt: now });
      }
    }
    for (const id of [...m.keys()]) if (!ids.has(id)) m.delete(id);

    if (raf.current == null) {
      const step = () => {
        const now2 = Date.now();
        let active = false;
        anim.current.forEach((a) => { if (a.dur > 0 && now2 - a.start < a.dur) active = true; });
        if (now2 - lastTick.current >= 55) { lastTick.current = now2; tick(); } // ~18fps re-render, smooth enough
        raf.current = active ? requestAnimationFrame(step) : null;
      };
      raf.current = requestAnimationFrame(step);
    }
  }, [people]);

  useEffect(() => () => { if (raf.current != null) cancelAnimationFrame(raf.current); }, []);

  const now = Date.now();
  return people.map((p) => {
    const a = anim.current.get(p.id);
    if (!a || a.dur === 0) return p;
    return { ...p, ...curPos(a, now) };
  });
}

/** Groups people who would overlap on screen at this zoom level (like Life360). */
export function clusterPeople(people: Person[], zoom: number, px = 56): Cluster[] {
  const out: Cluster[] = [];
  for (const p of people) {
    const mpp = (156543.03 * Math.cos((p.lat * Math.PI) / 180)) / 2 ** zoom; // meters per screen point
    const hit = out.find((c) => {
      const dy = (c.lat - p.lat) * 111320, dx = (c.lng - p.lng) * 111320 * Math.cos((p.lat * Math.PI) / 180);
      return Math.hypot(dx, dy) / mpp < px;
    });
    if (hit) {
      hit.people.push(p);
      hit.lat = hit.people.reduce((a, x) => a + x.lat, 0) / hit.people.length;
      hit.lng = hit.people.reduce((a, x) => a + x.lng, 0) / hit.people.length;
    } else out.push({ lat: p.lat, lng: p.lng, people: [p] });
  }
  return out;
}

const ago = (t: number) => { const m = Math.round((Date.now() - t) / 60000); return m < 2 ? 'now' : m < 60 ? `${m}m ago` : m < 1440 ? `${Math.round(m / 60)}h ago` : `${Math.round(m / 1440)}d ago`; };

export function ClusterPin({ c, onPress }: { c: Cluster; onPress: () => void }) {
  const st = useStore();
  const n = c.people.length;
  const place = placeAt(c.lat, c.lng, st.places);
  const one = c.people[0];
  const label = n === 1
    ? (one.driving ? `🚗 ${one.mph} mph` : place ? place.name : ago(one.at)) + (one.battery != null ? ` · ${one.battery}%` : '')
    : place ? `${n} at ${place.name}` : `${n} people`;
  const shown = c.people.slice(0, 3);
  const size = 40;
  const w = size + (shown.length - 1) * 22;
  return (
    <Marker lngLat={[c.lng, c.lat]} anchor="center" onPress={onPress}>
      <View style={{ alignItems: 'center', width: Math.max(130, w + 20), height: 104, justifyContent: 'center' }}>
        <View style={{ width: w + 8, height: size + 8, flexDirection: 'row' }}>
          {shown.map((p, i) => (
            <View key={p.id} style={{ position: 'absolute', left: i * 22, borderRadius: (size + 8) / 2, borderWidth: 3, borderColor: p.m.color || C.pink, padding: 1, backgroundColor: '#fff' }}>
              <Avatar color={p.m.color} photo={p.m.photo} name={p.m.name} size={size} />
            </View>
          ))}
          {n > 3 ? <Text style={{ position: 'absolute', right: -8, top: -6, backgroundColor: C.pink, color: C.deep, fontFamily: F.condB, fontSize: 13, paddingHorizontal: 6, borderRadius: 10, overflow: 'hidden' }}>+{n - 3}</Text> : null}
        </View>
        <Text numberOfLines={1} style={{ fontFamily: F.condB, fontSize: 13, color: '#fff', backgroundColor: C.nav, paddingHorizontal: 6, marginTop: 3 }}>{label}</Text>
      </View>
    </Marker>
  );
}

export function openDirections(lat: number, lng: number) {
  Linking.openURL(`google.navigation:q=${lat},${lng}`).catch(() =>
    Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`).catch(() => {}));
}

/** Bottom sheet for one person: where they are, directions, label the spot. */
export function PersonSheet({ person, onClose, onShow, onHistory }: { person: Person | null; onClose: () => void; onShow: (p: Person) => void; onHistory: (id: string) => void }) {
  const st = useStore();
  const [labeling, setLabeling] = useState(false);
  if (!person) return null;
  const place = placeAt(person.lat, person.lng, st.places);
  const me = person.id === st.uid;
  return (
    <>
      <Sheet visible={!!person && !labeling} onClose={onClose} eyebrow={me ? 'You' : 'Location'} title={person.m.name}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 8 }}>
          <Avatar color={person.m.color} photo={person.m.photo} name={person.m.name} size={56} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: F.cond, fontSize: 24, color: C.ink }}>{person.driving ? `DRIVING · ${person.mph} MPH` : place ? `AT ${place.name.toUpperCase()}` : 'UNLABELED SPOT'}</Text>
            <Text style={s.mut}>Updated {fmtTime(person.at)} ({ago(person.at)}){person.battery != null ? ` · battery ${person.battery}%` : ''}</Text>
          </View>
        </View>
        <View style={[s.row, { marginTop: 8 }]}>
          {!me ? <Btn kind="pink" title="Directions" style={{ flex: 1 }} onPress={() => openDirections(person.lat, person.lng)} /> : null}
          <Btn title="Show on map" style={{ flex: 1 }} onPress={() => { onShow(person); onClose(); }} />
        </View>
        <View style={[s.row, { marginTop: 8 }]}>
          {!place ? <Btn title="Label this spot" style={{ flex: 1 }} onPress={() => setLabeling(true)} /> : null}
          <Btn title="History" style={{ flex: 1 }} onPress={() => { onHistory(person.id); onClose(); }} />
        </View>
        {place ? <Text style={[s.mut, { marginTop: 10 }]}>“{place.name}” is a place in your group. Edit or delete it in the Places tab.</Text> : null}
      </Sheet>
      <NameSheet visible={labeling} withKind eyebrow="Label" title={`Label ${me ? 'your' : person.m.name + '’s'} spot`} button="Save label"
        lead="Name this location (like “Gym” or “Mom’s house”). It shows for everyone when someone is here."
        onSave={(n, k) => { st.labelSpot(person.lat, person.lng, n, k); setLabeling(false); onClose(); st.showToast(`Labeled “${n}”`); }}
        onClose={() => setLabeling(false)} />
    </>
  );
}

/** List of people in a merged bubble (when already zoomed all the way in). */
export function PeopleList({ cluster, onPick, onClose }: { cluster: Cluster | null; onPick: (p: Person) => void; onClose: () => void }) {
  const st = useStore();
  if (!cluster) return null;
  const place = placeAt(cluster.lat, cluster.lng, st.places);
  return (
    <Sheet visible={!!cluster} onClose={onClose} eyebrow="Here" title={place ? place.name : `${cluster.people.length} people`}>
      {cluster.people.map((p) => (
        <Pressable key={p.id} onPress={() => onPick(p)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.nav, padding: 10, marginBottom: 6, borderLeftWidth: 4, borderLeftColor: p.m.color || C.pink }}>
          <Avatar color={p.m.color} photo={p.m.photo} name={p.m.name} size={40} />
          <View style={{ flex: 1 }}>
            <Text style={s.body}>{p.id === st.uid ? 'You' : p.m.name}</Text>
            <Text style={s.mut}>{p.driving ? `Driving ${p.mph} mph` : ago(p.at)}{p.battery != null ? ` · ${p.battery}%` : ''}</Text>
          </View>
        </Pressable>
      ))}
    </Sheet>
  );
}

/** Row of everyone's faces under the top bar. Tap to fly to them; tap again for details. */
export function PeopleStrip({ people, selected, onTap }: { people: Person[]; selected: string | null; onTap: (id: string) => void }) {
  const st = useStore();
  const members = Object.values(st.members).sort((a, b) => (a.id === st.uid ? -1 : b.id === st.uid ? 1 : a.name.localeCompare(b.name)));
  if (members.length < 1) return null;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 12 }}>
      {members.map((m) => {
        const p = people.find((x) => x.id === m.id);
        const place = p ? placeAt(p.lat, p.lng, st.places) : null;
        const status = !p ? 'Not sharing' : p.driving ? `${p.mph} mph` : place ? place.name : ago(p.at);
        const on = selected === m.id;
        return (
          <Pressable key={m.id} onPress={() => onTap(m.id)} accessibilityLabel={`Find ${m.name}`}
            style={{ alignItems: 'center', width: 70, paddingVertical: 6, backgroundColor: on ? C.pink : C.nav, opacity: p ? 1 : 0.55, elevation: 6 }}>
            <View style={{ borderRadius: 24, borderWidth: 2, borderColor: on ? C.deep : m.color || C.pink, padding: 1 }}>
              <Avatar color={m.color} photo={m.photo} name={m.name} size={38} />
            </View>
            <Text numberOfLines={1} style={{ fontFamily: F.condB, fontSize: 13, color: on ? C.deep : C.ink, marginTop: 2 }}>{m.id === st.uid ? 'ME' : m.name.toUpperCase()}</Text>
            <Text numberOfLines={1} style={{ fontFamily: F.body, fontSize: 11, color: on ? C.deep : C.mut }}>{status}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
