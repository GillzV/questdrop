import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Circle, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { Btn, Card, Screen, Segmented, s } from './ui';
import { C, F } from './theme';
import { fmtDay, fmtTime, useStore } from './store';
import { milesBoard, topSpeedBoard, weekStart } from './boards';
import { Leaderboard } from './Leaderboard';
import { RouteMap } from './RouteMap';
import { NameSheet } from './LabelSheet';
import type { Trip } from './types';
import { del } from './api';

const dur = (ms: number) => { const m = Math.round(ms / 60000); return m < 60 ? `${m} min` : `${Math.floor(m / 60)}h ${m % 60}m`; };
const since = (ms: number) => { const sec = Math.round(ms / 1000); return sec < 60 ? `${sec}s` : `${Math.floor(sec / 60)}m ${sec % 60}s`; };

function SpeedChart({ t }: { t: Trip }) {
  const [w, setW] = useState(0);
  const H = 180, padL = 34, padB = 22, padT = 10;
  const pts = t.points;
  if (pts.length < 2) return null;
  const t0 = pts[0].t, t1 = pts[pts.length - 1].t || t0 + 1;
  const top = Math.max(30, Math.ceil(t.maxMph / 20) * 20);
  const x = (tt: number) => padL + ((tt - t0) / (t1 - t0)) * (w - padL - 8);
  const y = (mph: number) => padT + (1 - mph / top) * (H - padT - padB);
  const ticks = [0, top / 2, top];
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ backgroundColor: C.nav, marginBottom: 12, paddingVertical: 8 }}>
      {w > 0 ? (
        <Svg width={w} height={H}>
          {ticks.map((v) => (
            <React.Fragment key={v}>
              <Line x1={padL} x2={w - 8} y1={y(v)} y2={y(v)} stroke={C.line} strokeWidth={1} />
              <SvgText x={padL - 6} y={y(v) + 4} fontSize={11} fill={C.mut} textAnchor="end">{Math.round(v)}</SvgText>
            </React.Fragment>
          ))}
          <Polyline points={pts.map((p) => `${x(p.t)},${y(p.mph)}`).join(' ')} fill="none" stroke={C.pink} strokeWidth={2.5} strokeLinejoin="round" />
          {t.marks.map((m) => <Circle key={m.mph} cx={x(m.t)} cy={y(m.mph)} r={5} fill={C.warn} stroke="#fff" strokeWidth={2} />)}
          <SvgText x={padL} y={H - 4} fontSize={11} fill={C.mut}>{fmtTime(t0)}</SvgText>
          <SvgText x={w - 8} y={H - 4} fontSize={11} fill={C.mut} textAnchor="end">{fmtTime(t1)}</SvgText>
        </Svg>
      ) : <View style={{ height: H }} />}
    </View>
  );
}

export function TripView({ t, onBack }: { t: Trip; onBack: () => void }) {
  const st = useStore();
  const [sure, setSure] = useState(false);
  const [naming, setNaming] = useState(false);
  const [selMph, setSelMph] = useState<number | null>(null);
  const ptAt = (time: number) => t.points.reduce((best, p) => (Math.abs(p.t - time) < Math.abs(best.t - time) ? p : best), t.points[0]);
  const hi = selMph != null && t.points.length
    ? (() => { const m = t.marks.find((x) => x.mph === selMph); if (!m) return []; const p = ptAt(m.t); return [{ lat: p.lat, lng: p.lng, label: selMph + ' mph' }]; })()
    : [];
  return (
    <Screen title={t.savedName || `${st.name(t.by)} · ${fmtDay(t.startAt)}`} onBack={onBack}>
      <RouteMap routes={[t.points]} dots={t.points.length ? [t.points[0], t.points[t.points.length - 1]] : []} highlights={hi} bySpeed />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: -4, marginBottom: 12 }}>
        <Text style={s.mut}>Slow</Text>
        <View style={{ flex: 1, flexDirection: 'row', height: 10, overflow: 'hidden', borderRadius: 5 }}>
          {['#4f9a47', '#93c98c', '#ffd36b', '#ff9f7a', '#e8649f', '#ff2d2d'].map((c) => <View key={c} style={{ flex: 1, backgroundColor: c }} />)}
        </View>
        <Text style={s.mut}>Fast</Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
        {[[t.miles.toFixed(1), 'miles'], [String(t.maxMph), 'top mph'], [String(t.avgMph), 'avg mph'], [dur(t.endAt - t.startAt), 'time']].map(([v, l]) => (
          <View key={l} style={{ flex: 1, backgroundColor: C.nav, padding: 10, alignItems: 'center' }}>
            <Text style={{ fontFamily: F.cond, fontSize: 24, color: C.ink }}>{v}</Text>
            <Text style={s.mut}>{l}</Text>
          </View>
        ))}
      </View>
      <Text style={s.sec}>SPEED OVER TIME</Text>
      <SpeedChart t={t} />
      <Text style={s.sec}>SPEED MILESTONES</Text>
      {t.marks.length ? t.marks.sort((a, b) => a.mph - b.mph).map((m) => (
        <Pressable key={m.mph} onPress={() => setSelMph(selMph === m.mph ? null : m.mph)}
          style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: selMph === m.mph ? '#3a2a48' : C.nav, borderLeftWidth: 4, borderLeftColor: selMph === m.mph ? C.warn : 'transparent', padding: 10, marginBottom: 6 }}>
          <Text style={{ fontFamily: F.cond, fontSize: 22, color: C.warn, width: 90 }}>{m.mph} MPH</Text>
          <Text style={[s.body, { flex: 1 }]}>first hit at {fmtTime(m.t)}</Text>
          <Text style={s.mut}>{selMph === m.mph ? 'shown \u2191' : 'tap to map'}</Text>
        </Pressable>
      )) : <Text style={s.mut}>Stayed under 25 mph.</Text>}
      <Text style={[s.mut, { marginTop: 8 }]}>{fmtTime(t.startAt)} → {fmtTime(t.endAt)}. GPS speeds can be off by a few mph.</Text>
      {t.by === st.uid ? (
        <Btn kind={t.saved ? 'line' : 'pink'} title={t.saved ? '★ Saved — tap to unsave' : '☆ Save this drive'} style={{ marginTop: 12 }}
          onPress={() => (t.saved ? st.saveHistory('trips', t.id, null) : setNaming(true))} />
      ) : null}
      <NameSheet visible={naming} eyebrow="Save" title="Save this drive" lead="Saved drives stay until you delete them (others are removed after 14 days)." button="Save"
        onSave={(n) => { st.saveHistory('trips', t.id, n); setNaming(false); st.showToast('Drive saved ★'); }} onClose={() => setNaming(false)} />
      {t.by === st.uid ? <Btn kind="bad" title={sure ? 'Tap again' : 'Delete this drive'} style={{ marginTop: 12 }} onPress={() => { if (!sure) { setSure(true); return; } del(st.code!, 'trips', t.id).catch(() => {}); st.showToast('Drive deleted'); onBack(); }} /> : null}
    </Screen>
  );
}

function dayGroups(trips: Trip[]) {
  const today0 = new Date(); today0.setHours(0, 0, 0, 0);
  const keyOf = (t: number) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const label = (k: number) => { const diff = Math.round((today0.getTime() - k) / 864e5); return diff === 0 ? 'TODAY' : diff === 1 ? 'YESTERDAY' : new Date(k).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }).toUpperCase(); };
  const map = new Map<number, Trip[]>();
  trips.forEach((t) => { const k = keyOf(t.startAt); if (!map.has(k)) map.set(k, []); map.get(k)!.push(t); });
  return [...map.entries()].sort((a, b) => b[0] - a[0]).map(([k, ts]) => ({ key: String(k), label: label(k), trips: ts }));
}

export function DriveBoards() {
  const st = useStore();
  const trips = Object.values(st.trips);
  return (
    <>
      <Leaderboard title="Top speed this week" rows={topSpeedBoard(trips, weekStart())} empty="No drives this week yet." />
      <Leaderboard title="Top speed — last 14 days + saved" rows={topSpeedBoard(trips)} empty="No drives recorded yet." />
      <Leaderboard title="Miles driven this week" rows={milesBoard(trips)} empty="No drives this week yet." />
    </>
  );
}

export function DrivesScreen({ onBack }: { onBack: () => void }) {
  const st = useStore();
  const [tab, setTab] = useState<'trips' | 'boards'>('trips');
  const [who, setWho] = useState<string>('all');
  const [open, setOpen] = useState<string | null>(null);
  if (open && st.trips[open]) return <TripView t={st.trips[open]} onBack={() => setOpen(null)} />;
  const trips = Object.values(st.trips).filter((t) => who === 'all' || t.by === who).sort((a, b) => b.startAt - a.startAt);
  return (
    <Screen title="Drives & speed" onBack={onBack}>
      <Segmented value={tab} options={[['trips', 'Drives'], ['boards', 'Leaderboard']]} onChange={setTab} />
      {!st.tracking ? <Card style={{ borderLeftColor: C.warn }}><Text style={s.body}>Turn on location sharing in your profile to record your drives automatically.</Text></Card> : null}
      {tab === 'boards' ? (
        <>
          <DriveBoards />
          <Text style={s.mut}>Drive safe — speeds are recorded from GPS, and nobody wins a ticket.</Text>
        </>
      ) : (
        <>
          <View style={[s.row, { gap: 6, marginBottom: 10 }]}>
            {[['all', 'Everyone'], ...Object.values(st.members).map((m) => [m.id, m.id === st.uid ? 'Me' : m.name])].map(([id, l]) => (
              <Pressable key={id} onPress={() => setWho(id)} style={[s.chip, who === id && s.chipOn]}><Text style={s.chipT}>{l}</Text></Pressable>
            ))}
          </View>
          {trips.length ? (
            <RouteMap routes={trips.map((t) => t.points)} bySpeed height={240}
              markers={trips.filter((t) => t.points.length).map((t) => ({ lat: t.points[0].lat, lng: t.points[0].lng, label: fmtTime(t.startAt), onPress: () => setOpen(t.id) }))} />
          ) : <Text style={[s.mut, { textAlign: 'center', padding: 20 }]}>No drives yet. Drives start automatically above 12 mph and end after 4 minutes stopped.</Text>}
          {trips.length ? <Text style={[s.mut, { marginBottom: 10 }]}>Tap a dot or a drive below to open it.</Text> : null}
          {dayGroups(trips).map((g) => (
            <View key={g.key}>
              <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 8 }}>
                <Text style={s.sec}>{g.label}</Text>
                <Text style={[s.mut, { marginLeft: 'auto' }]}>{g.trips.length} drive{g.trips.length === 1 ? '' : 's'} · {g.trips.reduce((a, t) => a + t.miles, 0).toFixed(1)} mi</Text>
              </View>
              {g.trips.map((t) => (
                <Pressable key={t.id} onPress={() => setOpen(t.id)} style={{ backgroundColor: C.nav, borderLeftWidth: 4, borderLeftColor: st.members[t.by]?.color || C.pink, padding: 12, marginBottom: 8 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Text style={{ flex: 1, fontFamily: F.condB, fontSize: 18, color: C.ink }}>{t.saved ? '★ ' : ''}{(t.savedName || `${fmtTime(t.startAt)} → ${fmtTime(t.endAt)}`).toUpperCase()}{who === 'all' ? ` · ${st.name(t.by).toUpperCase()}` : ''}</Text>
                    <Text style={{ fontFamily: F.cond, fontSize: 20, color: C.pink }}>{t.maxMph} MPH</Text>
                  </View>
                  <Text style={s.mut}>{t.miles.toFixed(1)} mi · avg {t.avgMph} mph · {Math.max(1, Math.round((t.endAt - t.startAt) / 60000))} min</Text>
                </Pressable>
              ))}
            </View>
          ))}
        </>
      )}
    </Screen>
  );
}
