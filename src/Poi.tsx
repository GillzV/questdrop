import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { Btn, Field, Sheet, s } from './ui';
import { C, F } from './theme';
import { Icon } from './Icon';
import { searchPlaces } from './api';
import { openDirections } from './People';
import { fmtMi, miles, useStore } from './store';

export type Poi = { name: string; cls: string; subclass: string; lat: number; lng: number; address?: string };

const pretty = (p: Poi) => (p.subclass && p.subclass !== p.cls ? p.subclass : p.cls).replace(/_/g, ' ');

/** Sheet for a store/business tapped on the map. */
export function PoiSheet({ poi, onClose, onQuest }: { poi: Poi | null; onClose: () => void; onQuest: (p: Poi) => void }) {
  const st = useStore();
  if (!poi) return null;
  const d = miles(st.myLoc, { latitude: poi.lat, longitude: poi.lng });
  const here = Object.values(st.quests).filter((q) => q.status !== 'done' && q.latitude != null && (miles({ latitude: q.latitude, longitude: q.longitude! }, { latitude: poi.lat, longitude: poi.lng }) || 1) < 0.05);
  return (
    <Sheet visible={!!poi} onClose={onClose} eyebrow={pretty(poi)} title={poi.name}
      lead={[poi.address, d != null ? fmtMi(d) + ' away' : ''].filter(Boolean).join(' · ') || undefined}>
      {here.length ? <Text style={[s.body, { color: C.pink, marginVertical: 6 }]}>{here.length} active quest{here.length === 1 ? '' : 's'} here</Text> : null}
      <View style={[s.row, { marginTop: 8 }]}>
        <Btn kind="pink" title="+ Quest here" style={{ flex: 1 }} onPress={() => onQuest(poi)} />
        <Btn title="Directions" style={{ flex: 1 }} onPress={() => openDirections(poi.lat, poi.lng)} />
      </View>
    </Sheet>
  );
}

/** Search stores and places near the current map view. */
export function SearchSheet({ visible, bounds, onClose, onPick }: {
  visible: boolean; bounds: [number, number, number, number]; onClose: () => void; onPick: (p: Poi) => void;
}) {
  const st = useStore();
  const [q, setQ] = useState('');
  const [radius, setRadius] = useState(20);
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<Poi[] | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => { if (visible) { setRes(null); setErr(''); } }, [visible]);
  const go = async (text = q) => {
    if (!text.trim()) return;
    setBusy(true); setErr('');
    try {
      // Search a radius around you (or the map center), nearest first - not just the visible box.
      const [w, s_, e, n] = bounds;
      const center: [number, number] = st.myLoc ? [st.myLoc.longitude, st.myLoc.latitude] : [(w + e) / 2, (s_ + n) / 2];
      const r = await searchPlaces(text.trim(), center, radius);
      setRes(r);
      if (!r.length) setErr('No "' + text.trim() + '" found within ' + radius + ' miles. Try a bigger range or another name.');
    } catch { setErr('Search didn’t work — check your internet.'); }
    setBusy(false);
  };
  return (
    <Sheet visible={visible} onClose={onClose} eyebrow="Map" title="Find a place" lead="Searches the area you’re looking at on the map.">
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Field value={q} onChangeText={setQ} placeholder="Starbucks, Walmart, Target…" onSubmitEditing={() => go()} returnKeyType="search" autoFocus style={{ flex: 1 }} />
        <Btn title="Go" kind="pink" onPress={() => go()} />
      </View>
      <View style={[s.row, { gap: 6, marginTop: 8 }]}>
        {['Starbucks', 'Walmart', 'Target', 'Costco', 'Gas station', 'Grocery', 'Gym', 'Pharmacy'].map((x) => (
          <Pressable key={x} style={s.chip} onPress={() => { setQ(x); go(x); }}><Text style={s.chipT}>{x}</Text></Pressable>
        ))}
      </View>
      <Text style={[s.mut, { marginTop: 12, marginBottom: 4 }]}>Search range</Text>
      <View style={[s.row, { gap: 6, alignItems: 'center' }]}>
        {[5, 20, 50, 100].map((r) => (
          <Pressable key={r} style={[s.chip, radius === r && s.chipOn]} onPress={() => { setRadius(r); if (res) go(); }}>
            <Text style={s.chipT}>{r} mi</Text>
          </Pressable>
        ))}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Field value={String(radius)} onChangeText={(t) => { const n = Math.min(500, Math.max(1, parseInt(t.replace(/[^0-9]/g, '') || '0', 10))); setRadius(n || 1); }}
            keyboardType="number-pad" style={{ width: 64, textAlign: 'center' }} />
          <Text style={s.chipT}>mi</Text>
        </View>
      </View>
      {busy ? <ActivityIndicator color={C.pink} style={{ marginTop: 14 }} /> : null}
      <Text style={s.err}>{err}</Text>
      {res?.map((p, i) => {
        const d = miles(st.myLoc, { latitude: p.lat, longitude: p.lng });
        return (
          <Pressable key={i} onPress={() => onPick(p)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.nav, borderLeftWidth: 4, borderLeftColor: C.pink, padding: 10, marginBottom: 6 }}>
            <Icon name="pin" color={C.pink} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: F.condB, fontSize: 18, color: C.ink }} numberOfLines={1}>{p.name.toUpperCase()}</Text>
              <Text style={s.mut} numberOfLines={1}>{[p.address, d != null ? fmtMi(d) : ''].filter(Boolean).join(' · ')}</Text>
            </View>
          </Pressable>
        );
      })}
      <Text style={[s.mut, { marginTop: 8 }]}>Search by OpenStreetMap Nominatim.</Text>
    </Sheet>
  );
}
