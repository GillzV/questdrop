import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Avatar, Btn, Card, Screen, Segmented, s } from './ui';
import { C, F } from './theme';
import { fmtDay, fmtTime, placeAt, useStore } from './store';
import { RouteMap } from './RouteMap';
import { NameSheet } from './LabelSheet';
import { TripView } from './DrivesScreen';
import type { Trip, Visit } from './types';

type Ev = { kind: 'visit'; t: number; v: Visit; endAt: number | null; ids: string[] } | { kind: 'trip'; t: number; trip: Trip };

const nearM = (a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }) => {
  const dLat = (a.latitude - b.latitude) * 111139;
  const dLng = (a.longitude - b.longitude) * 111139 * Math.cos((a.latitude * Math.PI) / 180);
  return Math.hypot(dLat, dLng);
};
const samePlace = (a: Visit, b: Visit) => (a.placeId && b.placeId ? a.placeId === b.placeId : nearM(a, b) < 160);
const durLabel = (ms: number) => {
  const m = Math.max(1, Math.round(ms / 60000));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60), mm = m % 60;
  return mm ? `${h}h ${mm}m` : `${h} hour${h === 1 ? '' : 's'}`;
};

/** Pause / resume / wipe controls for your own history. */
function MyControls() {
  const st = useStore();
  const [sure, setSure] = useState<string | null>(null);
  const paused = st.pausedUntil > Date.now();
  const forever = st.pausedUntil > Date.now() + 1000 * 60 * 60 * 24 * 365;
  return (
    <Card style={paused ? { borderLeftColor: C.warn } : undefined}>
      <Text style={{ fontFamily: F.condB, fontSize: 18, color: C.ink }}>{paused ? '⏸ HISTORY PAUSED' : '● RECORDING YOUR HISTORY'}</Text>
      <Text style={[s.mut, { marginBottom: 8 }]}>
        {paused ? (forever ? 'Until you resume. ' : `Until ${fmtTime(st.pausedUntil)}${new Date(st.pausedUntil).getDate() !== new Date().getDate() ? ' tomorrow' : ''}. `) + 'Your live location is still shared; drives and visits aren’t saved.'
          : `Drives and places are kept ${14} days, then deleted automatically. Saved ones are kept.`}
      </Text>
      <View style={[s.row, { gap: 6 }]}>
        {paused ? <Btn small kind="pink" title="Resume" onPress={() => st.pauseHistory(null)} /> : (
          <>
            <Btn small title="Pause 1 hr" onPress={() => st.pauseHistory(3600000)} />
            <Btn small title="Pause 8 hr" onPress={() => st.pauseHistory(8 * 3600000)} />
            <Btn small title="Until I resume" onPress={() => st.pauseHistory(Infinity)} />
          </>
        )}
      </View>
      <View style={[s.row, { gap: 6, marginTop: 8 }]}>
        <Btn small kind="bad" title={sure === 'keep' ? 'Tap again' : 'Wipe my history'} onPress={async () => {
          if (sure !== 'keep') { setSure('keep'); return; }
          const n = await st.wipeHistory(false); setSure(null); st.showToast(`Deleted ${n} item${n === 1 ? '' : 's'} (saved ones kept)`);
        }} />
        <Btn small kind="bad" title={sure === 'all' ? 'Tap again' : 'Wipe everything incl. saved'} onPress={async () => {
          if (sure !== 'all') { setSure('all'); return; }
          const n = await st.wipeHistory(true); setSure(null); st.showToast(`Deleted ${n} item${n === 1 ? '' : 's'}`);
        }} />
      </View>
    </Card>
  );
}

export function HistoryScreen({ onBack, initialWho }: { onBack: () => void; initialWho?: string | null }) {
  const st = useStore();
  const [who, setWho] = useState<string>(initialWho || st.uid || '');
  const [tab, setTab] = useState<'day' | 'saved'>('day');
  const [offset, setOffset] = useState(0);
  const [saving, setSaving] = useState<{ col: 'trips' | 'visits'; id: string; initial: string } | null>(null);
  const [label, setLabel] = useState<{ lat: number; lng: number } | null>(null);
  const [trip, setTrip] = useState<string | null>(null);
  const [sure, setSure] = useState<string | null>(null);
  if (trip && st.trips[trip]) return <TripView t={st.trips[trip]} onBack={() => setTrip(null)} />;

  const d0 = new Date(); d0.setHours(0, 0, 0, 0); d0.setDate(d0.getDate() + offset);
  const start = d0.getTime(), end = start + 864e5;
  const visits = Object.values(st.visits).filter((v) => v.by === who && v.arrivedAt < end && (v.leftAt || Date.now()) >= start);
  const trips = Object.values(st.trips).filter((t) => t.by === who && t.startAt < end && t.endAt >= start);

  // Build one chronological timeline, then collapse repeated stays at the same
  // place (with no drive between them) into a single visit that shows total time.
  type Raw = { kind: 'visit'; v: Visit } | { kind: 'trip'; trip: Trip };
  const raw: Raw[] = [
    ...visits.map((v) => ({ kind: 'visit' as const, v })),
    ...trips.map((t) => ({ kind: 'trip' as const, trip: t })),
  ].sort((a, b) => (a.kind === 'visit' ? a.v.arrivedAt : a.trip.startAt) - (b.kind === 'visit' ? b.v.arrivedAt : b.trip.startAt));
  const startOf = (r: Raw) => (r.kind === 'visit' ? r.v.arrivedAt : r.trip.startAt);

  const asc: Ev[] = [];
  for (let i = 0; i < raw.length; i++) {
    const r = raw[i];
    if (r.kind === 'trip') { asc.push({ kind: 'trip', t: r.trip.startAt, trip: r.trip }); continue; }
    const v = r.v;
    const next = raw[i + 1];
    const endAt = v.leftAt ?? (next ? startOf(next) : null); // null = still there → "now"
    const last = asc[asc.length - 1];
    if (last && last.kind === 'visit' && samePlace(last.v, v)) {
      last.endAt = endAt; last.ids.push(v.id);
      if (v.saved && !last.v.saved) last.v = v; // keep a saved copy as the representative
    } else {
      asc.push({ kind: 'visit', t: v.arrivedAt, v, endAt, ids: [v.id] });
    }
  }
  const evs: Ev[] = asc.reverse();
  const savedV = Object.values(st.visits).filter((v) => v.saved && v.by === who).sort((a, b) => b.arrivedAt - a.arrivedAt);
  const savedT = Object.values(st.trips).filter((t) => t.saved && t.by === who).sort((a, b) => b.startAt - a.startAt);
  const live = st.live[who];
  const mine = who === st.uid;
  const placeName = (v: Visit) => (v.placeId && st.places[v.placeId]?.name) || placeAt(v.latitude, v.longitude, st.places)?.name || 'Unlabeled spot';
  const del = (col: 'trips' | 'visits', id: string, ids?: string[]) => {
    if (sure !== id) { setSure(id); return; }
    (ids && ids.length ? ids : [id]).forEach((x) => st.deleteHistory(col, x));
    setSure(null);
  };

  const actions = (col: 'trips' | 'visits', item: Trip | Visit, initial: string, ids?: string[]) => (
    <View style={[s.row, { gap: 6, marginTop: 8 }]}>
      {col === 'trips' ? <Btn small title="View" onPress={() => setTrip(item.id)} /> : null}
      {col === 'visits' && !placeAt((item as Visit).latitude, (item as Visit).longitude, st.places) ? (
        <Btn small title="Label spot" onPress={() => setLabel({ lat: (item as Visit).latitude, lng: (item as Visit).longitude })} />
      ) : null}
      {mine ? (
        <>
          <Btn small kind={item.saved ? 'line' : 'pink'} title={item.saved ? '★ Unsave' : '☆ Save'}
            onPress={() => (item.saved ? st.saveHistory(col, item.id, null) : setSaving({ col, id: item.id, initial }))} />
          <Btn small kind="bad" title={sure === item.id ? 'Tap again' : 'Delete'} onPress={() => del(col, item.id, ids)} />
        </>
      ) : null}
    </View>
  );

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
      {mine ? <MyControls /> : live ? (
        <Card><Text style={s.body}>Last seen {fmtTime(live.at)}{live.driving ? ` · driving ${live.mph} mph` : ''}{live.battery != null ? ` · battery ${live.battery}%` : ''}</Text></Card>
      ) : <Card style={{ borderLeftColor: C.warn }}><Text style={s.body}>{st.name(who)} isn’t sharing location.</Text></Card>}
      {mine && !st.tracking ? <Card style={{ borderLeftColor: C.warn }}><Text style={s.body}>Location sharing is off — turn it on in your profile.</Text></Card> : null}

      <Segmented value={tab} options={[['day', 'Timeline'], ['saved', `Saved (${savedV.length + savedT.length})`]]} onChange={setTab} />

      {tab === 'day' ? (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10 }}>
            <Btn small title="‹" disabled={offset <= -13} onPress={() => setOffset(offset - 1)} />
            <Text style={{ flex: 1, textAlign: 'center', fontFamily: F.cond, fontSize: 20, color: C.ink }}>
              {offset === 0 ? 'TODAY' : offset === -1 ? 'YESTERDAY' : d0.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }).toUpperCase()}
            </Text>
            <Btn small title="›" disabled={offset >= 0} onPress={() => setOffset(offset + 1)} />
          </View>
          <RouteMap routes={trips.map((t) => t.points)} dots={visits.map((v) => ({ lat: v.latitude, lng: v.longitude }))} height={240} />
          {mine && evs.length ? (
            <View style={[s.row, { gap: 6, marginBottom: 10 }]}>
              <Btn small kind="bad" title={sure === 'day' ? 'Tap again to delete' : 'Delete this day'} onPress={async () => {
                if (sure !== 'day') { setSure('day'); return; }
                const n = await st.wipeRange(start, end, false); setSure(null);
                st.showToast(`Deleted ${n} item${n === 1 ? '' : 's'} from this day (saved ones kept)`);
              }} />
              <Btn small kind="bad" title={sure === 'dayall' ? 'Tap again' : 'Delete day incl. saved'} onPress={async () => {
                if (sure !== 'dayall') { setSure('dayall'); return; }
                const n = await st.wipeRange(start, end, true); setSure(null);
                st.showToast(`Deleted ${n} item${n === 1 ? '' : 's'} from this day`);
              }} />
            </View>
          ) : null}
          {!evs.length ? <Text style={[s.mut, { textAlign: 'center', padding: 16 }]}>Nothing recorded this day. Places show up after staying 5+ minutes.</Text> : null}
          {evs.map((e, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: 10, marginBottom: 6 }}>
              <View style={{ width: 64, alignItems: 'flex-end', paddingTop: 10 }}><Text style={s.mut}>{fmtTime(e.t)}</Text></View>
              <View style={{ flex: 1, backgroundColor: C.nav, borderLeftWidth: 4, borderLeftColor: e.kind === 'trip' ? C.warn : C.pink, padding: 10 }}>
                {e.kind === 'visit' ? (
                  <>
                    <Text style={{ fontFamily: F.condB, fontSize: 18, color: C.ink }}>📍 {(e.v.savedName || placeName(e.v)).toUpperCase()}{e.v.saved ? ' ★' : ''}</Text>
                    <Text style={s.mut}>{fmtTime(e.v.arrivedAt)} – {e.endAt ? fmtTime(e.endAt) : 'now'} · {durLabel((e.endAt ?? Date.now()) - e.v.arrivedAt)}{e.endAt ? '' : ' so far'}</Text>
                    {actions('visits', e.v, placeName(e.v) === 'Unlabeled spot' ? '' : placeName(e.v), e.ids)}
                  </>
                ) : (
                  <>
                    <Text style={{ fontFamily: F.condB, fontSize: 18, color: C.ink }}>🚗 {(e.trip.savedName || `Drove ${e.trip.miles.toFixed(1)} mi`).toUpperCase()}{e.trip.saved ? ' ★' : ''}</Text>
                    <Text style={s.mut}>{fmtTime(e.trip.startAt)} – {fmtTime(e.trip.endAt)} · {e.trip.miles.toFixed(1)} mi · top {e.trip.maxMph} mph</Text>
                    {actions('trips', e.trip, '')}
                  </>
                )}
              </View>
            </View>
          ))}
        </>
      ) : (
        <>
          <Text style={s.sec}>SAVED DRIVES</Text>
          {savedT.length ? savedT.map((t) => (
            <Card key={t.id}>
              <Text style={{ fontFamily: F.condB, fontSize: 18, color: C.ink }}>★ {(t.savedName || 'Drive').toUpperCase()}</Text>
              <Text style={s.mut}>{fmtDay(t.startAt)} · {fmtTime(t.startAt)} · {t.miles.toFixed(1)} mi · top {t.maxMph} mph</Text>
              {actions('trips', t, t.savedName || '')}
            </Card>
          )) : <Text style={s.mut}>No saved drives. Tap ☆ Save on a drive to keep it past 14 days.</Text>}
          <Text style={s.sec}>SAVED PLACES</Text>
          {savedV.length ? savedV.map((v) => (
            <Card key={v.id}>
              <Text style={{ fontFamily: F.condB, fontSize: 18, color: C.ink }}>★ {(v.savedName || placeName(v)).toUpperCase()}</Text>
              <Text style={s.mut}>{fmtDay(v.arrivedAt)} · {fmtTime(v.arrivedAt)} – {v.leftAt ? fmtTime(v.leftAt) : 'now'}</Text>
              {actions('visits', v, v.savedName || '')}
            </Card>
          )) : <Text style={s.mut}>No saved places yet.</Text>}
        </>
      )}

      <NameSheet visible={!!saving} eyebrow="Save" title={saving?.col === 'trips' ? 'Save this drive' : 'Save this visit'} initial={saving?.initial}
        lead="Saved items stay until you delete them." button="Save"
        onSave={(n) => { if (saving) st.saveHistory(saving.col, saving.id, n); setSaving(null); st.showToast('Saved ★'); }} onClose={() => setSaving(null)} />
      <NameSheet visible={!!label} withKind eyebrow="Label" title="Label this spot" button="Save label"
        onSave={(n, k) => { if (label) st.labelSpot(label.lat, label.lng, n, k); setLabel(null); st.showToast(`Labeled “${n}”`); }} onClose={() => setLabel(null)} />
    </Screen>
  );
}
