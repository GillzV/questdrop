import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Avatar, Btn, Card, Screen, s } from './ui';
import { C, F } from './theme';
import { fmtTime, useStore } from './store';
import { RouteMap } from './RouteMap';
import type { Trip, Visit } from './types';

type Ev = { kind: 'visit'; t: number; v: Visit } | { kind: 'trip'; t: number; trip: Trip };

export function HistoryScreen({ onBack }: { onBack: () => void }) {
  const st = useStore();
  const [who, setWho] = useState<string>(st.uid || '');
  const [offset, setOffset] = useState(0);
  const d0 = new Date(); d0.setHours(0, 0, 0, 0); d0.setDate(d0.getDate() + offset);
  const start = d0.getTime(), end = start + 864e5;
  const visits = Object.values(st.visits).filter((v) => v.by === who && v.arrivedAt < end && (v.leftAt || Date.now()) >= start);
  const trips = Object.values(st.trips).filter((t) => t.by === who && t.startAt < end && t.endAt >= start);
  const evs: Ev[] = [...visits.map((v) => ({ kind: 'visit' as const, t: v.arrivedAt, v })), ...trips.map((trip) => ({ kind: 'trip' as const, t: trip.startAt, trip }))].sort((a, b) => b.t - a.t);
  const live = st.live[who];
  const placeName = (v: Visit) => (v.placeId && st.places[v.placeId]?.name) || 'Somewhere new';

  return (
    <Screen title="Location history" onBack={onBack}>
      <View style={[s.row, { gap: 6, marginBottom: 10 }]}>
        {Object.values(st.members).map((m) => (
          <Pressable key={m.id} onPress={() => setWho(m.id)} style={[s.chip, who === m.id && s.chipOn, { paddingLeft: 4 }]}>
            <Avatar color={m.color} photo={m.photo} name={m.name} size={28} />
            <Text style={s.chipT}>{m.id === st.uid ? 'Me' : m.name}</Text>
          </Pressable>
        ))}
      </View>
      {live ? (
        <Card>
          <Text style={s.body}>Last seen {fmtTime(live.at)}{live.driving ? ` · driving ${live.mph} mph` : ''}{live.battery != null ? ` · battery ${live.battery}%` : ''}</Text>
        </Card>
      ) : <Card style={{ borderLeftColor: C.warn }}><Text style={s.body}>{who === st.uid ? 'You’re' : st.name(who) + ' is'} not sharing location. It’s turned on per person in the profile screen.</Text></Card>}
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10 }}>
        <Btn small title="‹" disabled={offset <= -13} onPress={() => setOffset(offset - 1)} />
        <Text style={{ flex: 1, textAlign: 'center', fontFamily: F.cond, fontSize: 20, color: C.ink }}>
          {offset === 0 ? 'TODAY' : offset === -1 ? 'YESTERDAY' : d0.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }).toUpperCase()}
        </Text>
        <Btn small title="›" disabled={offset >= 0} onPress={() => setOffset(offset + 1)} />
      </View>
      <RouteMap routes={trips.map((t) => t.points)} dots={visits.map((v) => ({ lat: v.latitude, lng: v.longitude }))} height={240} />
      {!evs.length ? <Text style={[s.mut, { textAlign: 'center', padding: 16 }]}>Nothing recorded this day. Places show up after staying 5+ minutes.</Text> : null}
      {evs.map((e, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: 10, marginBottom: 6 }}>
          <View style={{ width: 64, alignItems: 'flex-end', paddingTop: 10 }}><Text style={s.mut}>{fmtTime(e.t)}</Text></View>
          <View style={{ flex: 1, backgroundColor: C.nav, borderLeftWidth: 4, borderLeftColor: e.kind === 'trip' ? C.warn : C.pink, padding: 10 }}>
            {e.kind === 'visit' ? (
              <>
                <Text style={{ fontFamily: F.condB, fontSize: 18, color: C.ink }}>📍 {placeName(e.v).toUpperCase()}</Text>
                <Text style={s.mut}>{fmtTime(e.v.arrivedAt)} – {e.v.leftAt ? fmtTime(e.v.leftAt) : 'now'}</Text>
              </>
            ) : (
              <>
                <Text style={{ fontFamily: F.condB, fontSize: 18, color: C.ink }}>🚗 DROVE {e.trip.miles.toFixed(1)} MI</Text>
                <Text style={s.mut}>{fmtTime(e.trip.startAt)} – {fmtTime(e.trip.endAt)} · top {e.trip.maxMph} mph</Text>
              </>
            )}
          </View>
        </View>
      ))}
      <Text style={[s.mut, { marginTop: 10 }]}>History is kept for 14 days (drives for 60).</Text>
    </Screen>
  );
}
