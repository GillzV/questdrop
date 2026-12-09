import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Map, Camera, CameraRef, Marker, GeoJSONSource, Layer, NativeUserLocation } from '@maplibre/maplibre-react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Avatar, Btn, Toast, s } from './ui';
import { C, F } from './theme';
import { MAP_STYLE } from './mapStyle';
import { IC, Icon } from './Icon';
import { fmtMi, miles, questIcon, useStore } from './store';
import { Panel, TABS, Tab } from './Panels';
import { QuestCard } from './QuestCard';
import { HouseScreen } from './HouseScreen';
import { GroupDialog, NewQuestDialog, ProfileDialog, ProofDialog, QuestPreset, RewardDialog, StartDialog } from './Dialogs';
import type { LatLng, Member, Quest } from './types';

type Mode = null | 'place' | 'house' | 'border';

const ll = (p: LatLng): [number, number] => [p.longitude, p.latitude];

// Marker views are centered on the coordinate, so each pin puts its tip in the middle of its box.
function QuestPin({ q, dist, onPress }: { q: Quest; dist: string; onPress: () => void }) {
  const sub = q.status === 'submitted';
  return (
    <Marker lngLat={[q.longitude!, q.latitude!]} anchor="center" onPress={onPress}>
      <View style={{ alignItems: 'center', width: 90, height: 132 }}>
        <Svg width={64} height={66} viewBox="-42 -80 84 86">
          <Circle cy={-38} r={36} fill="none" stroke="#fff" strokeWidth={5} strokeDasharray="160 66" strokeLinecap="round" transform="rotate(-60 0 -38)" />
          <Path d="M0 2C-9-12-25-20-25-38a25 25 0 1150 0C25-20 9-12 0 2z" fill="#262b47" stroke="#fff" strokeWidth={2} />
          <G transform="translate(-12 -50)"><Path d={IC[questIcon(q)]} stroke={C.pink} strokeWidth={2.4} fill="none" strokeLinecap="round" strokeLinejoin="round" /></G>
          <Path transform="translate(24 -66) scale(.75)" d="M0 8s-9-5.5-9-11.5a5 5 0 019-2.5 5 5 0 019 2.5C9 2.5 0 8 0 8z" fill={sub ? C.warn : C.pink} stroke="#fff" strokeWidth={2.5} />
        </Svg>
        {dist ? <Text style={ms.dist}>{dist}</Text> : null}
      </View>
    </Marker>
  );
}

function HousePin({ m, onPress }: { m: Member; onPress: () => void }) {
  return (
    <Marker lngLat={ll(m.house!)} anchor="center" onPress={onPress}>
      <View style={{ alignItems: 'center', width: 110, height: 96 }}>
        <View style={{ height: 22 }} />
        <Svg width={52} height={52} viewBox="-26 -26 52 52">
          <Rect x={-17} y={-17} width={34} height={34} rx={6} fill="#262b47" stroke={m.color || C.pink} strokeWidth={3} transform="rotate(45)" />
          <G transform="translate(-10 -10) scale(.84)"><Path d={IC.house} stroke="#fff" strokeWidth={2.4} fill="none" strokeLinejoin="round" /></G>
        </Svg>
        <Text style={ms.dist} numberOfLines={1}>{m.name.toUpperCase()}</Text>
      </View>
    </Marker>
  );
}

export function MapScreen() {
  const st = useStore();
  const ins = useSafeAreaInsets();
  const cam = useRef<CameraRef>(null);
  const markerTap = useRef(0);
  const [tab, setTab] = useState<Tab | null>(null);
  const [card, setCard] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>(null);
  const [pending, setPending] = useState<{ q: Quest; reward: string } | null>(null);
  const [housePt, setHousePt] = useState<LatLng | null>(null);
  const [draft, setDraft] = useState<LatLng[]>([]);
  const [houseOf, setHouseOf] = useState<string | null>(null);
  const [dlg, setDlg] = useState<null | 'profile' | 'start' | 'group' | 'newq' | 'reward'>(null);
  const [preset, setPreset] = useState<QuestPreset>({});
  const [proofQ, setProofQ] = useState<Quest | null>(null);
  const centered = useRef(false);
  const me = st.members[st.uid || ''];
  const origin = st.myLoc || me?.house || null;

  // First time we know where you are, fly there.
  useEffect(() => {
    if (centered.current) return;
    const t = me?.house || st.myLoc;
    if (t) { centered.current = true; fly(t, 14.5); }
  }, [st.myLoc, me?.house]); // eslint-disable-line react-hooks/exhaustive-deps

  const fly = (p: LatLng, zoom = 15.5) => cam.current?.flyTo({ center: ll(p), zoom, duration: 600 });

  const closeAll = () => { setTab(null); setCard(null); setHouseOf(null); };
  const onMapPress = (lngLat: [number, number]) => {
    if (Date.now() - markerTap.current < 400) return; // a marker tap, not the map
    const c: LatLng = { latitude: lngLat[1], longitude: lngLat[0] };
    if (mode === 'place' && pending) {
      const q = { ...pending.q, latitude: c.latitude, longitude: c.longitude };
      st.addQuest(q, pending.reward); setPending(null); setMode(null); setCard(q.id); st.showToast('Quest dropped'); return;
    }
    if (mode === 'house') { setHousePt(c); setDraft([]); setMode('border'); return; }
    if (mode === 'border') { setDraft((d) => [...d, c]); return; }
    if (card) setCard(null);
  };
  const saveHouse = (border: LatLng[] | null) => {
    if (!housePt) return;
    st.saveMe({ house: { latitude: housePt.latitude, longitude: housePt.longitude, border, rooms: me?.house?.rooms || [] } });
    setMode(null); setDraft([]); st.showToast('House saved — open it to add rooms');
  };
  const startSetHouse = () => { closeAll(); setMode('house'); };
  const openQuest = (q: Quest) => {
    setCard(q.id);
    if (q.where === 'map' && q.latitude != null && !houseOf) { setTab(null); fly({ latitude: q.latitude, longitude: q.longitude! }); }
  };
  const newQuest = (p: QuestPreset = {}) => { setPreset(houseOf ? { where: 'house', houseOf, ...p } : p); setDlg('newq'); };

  const reviewCount = Object.values(st.quests).filter((q) => q.status === 'submitted' && q.proof && q.proof.by !== st.uid).length;
  const mapQuests = Object.values(st.quests).filter((q) => q.where === 'map' && q.status !== 'done' && q.latitude != null);
  const n = Object.keys(st.members).length;
  const ring = (pts: LatLng[]) => { const r = pts.map(ll); return [...r, r[0]]; };
  const borders: GeoJSON.FeatureCollection = {
    type: 'FeatureCollection',
    features: Object.values(st.members).filter((m) => m.house?.border && m.house.border.length > 2)
      .map((m) => ({ type: 'Feature', properties: { id: m.id }, geometry: { type: 'Polygon', coordinates: [ring(m.house!.border!)] } })),
  };
  const draftGeo: GeoJSON.FeatureCollection = {
    type: 'FeatureCollection',
    features: mode !== 'border' ? [] : [
      ...draft.map((p) => ({ type: 'Feature' as const, properties: {}, geometry: { type: 'Point' as const, coordinates: ll(p) } })),
      ...(draft.length > 2 ? [{ type: 'Feature' as const, properties: {}, geometry: { type: 'Polygon' as const, coordinates: [ring(draft)] } }]
        : draft.length === 2 ? [{ type: 'Feature' as const, properties: {}, geometry: { type: 'LineString' as const, coordinates: draft.map(ll) } }] : []),
    ],
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Map
        style={StyleSheet.absoluteFill}
        mapStyle={MAP_STYLE}
        logo={false}
        compass={false}
        attributionPosition={{ bottom: ins.bottom + 78, left: 8 }}
        onPress={(e) => onMapPress(e.nativeEvent.lngLat)}
      >
        <Camera ref={cam} initialViewState={{ center: [-98.35, 39.5], zoom: 3 }} />
        <NativeUserLocation />
        <GeoJSONSource id="borders" data={borders}>
          <Layer type="fill" id="borders-fill" paint={{ 'fill-color': '#f49ac1', 'fill-opacity': 0.22 }} />
          <Layer type="line" id="borders-line" paint={{ 'line-color': C.pinkd, 'line-width': 3, 'line-dasharray': [3, 2] }} />
        </GeoJSONSource>
        <GeoJSONSource id="draft" data={draftGeo}>
          <Layer type="fill" id="draft-fill" filter={['==', ['geometry-type'], 'Polygon']} paint={{ 'fill-color': '#f49ac1', 'fill-opacity': 0.3 }} />
          <Layer type="line" id="draft-line" filter={['!=', ['geometry-type'], 'Point']} paint={{ 'line-color': C.pinkd, 'line-width': 4 }} />
          <Layer type="circle" id="draft-pts" filter={['==', ['geometry-type'], 'Point']} paint={{ 'circle-radius': 7, 'circle-color': '#ffffff', 'circle-stroke-color': C.pinkd, 'circle-stroke-width': 3 }} />
        </GeoJSONSource>
        {Object.values(st.members).filter((m) => m.house).map((m) => (
          <HousePin key={'h' + m.id} m={m} onPress={() => { markerTap.current = Date.now(); if (!mode) { setCard(null); setHouseOf(m.id); } }} />
        ))}
        {mapQuests.map((q) => (
          <QuestPin key={q.id} q={q} dist={fmtMi(miles(origin, { latitude: q.latitude!, longitude: q.longitude! }))}
            onPress={() => { markerTap.current = Date.now(); if (!mode) setCard(q.id); }} />
        ))}
        {mode === 'border' && housePt ? (
          <Marker lngLat={ll(housePt)} anchor="center"><View style={ms.homeDot}><Icon name="house" size={16} /></View></Marker>
        ) : null}
      </Map>

      {/* top bar */}
      <View style={[ms.top, { paddingTop: ins.top + 10 }]}>
        <Pressable style={ms.gpill} onPress={() => setDlg('group')} accessibilityLabel="Group and invite code">
          <View style={ms.sq}><Text style={ms.sqT}>{(st.meta?.name || 'Q')[0].toUpperCase()}</Text></View>
          <View style={{ flex: 1 }}>
            <Text style={ms.gName} numberOfLines={1}>{(st.meta?.name || 'Group').toUpperCase()}</Text>
            <Text style={s.mut} numberOfLines={1}>{n} member{n === 1 ? '' : 's'} · code {st.code} · tap to invite</Text>
          </View>
        </Pressable>
        <Pressable onPress={() => setDlg('profile')} accessibilityLabel="Your profile">
          <Avatar color={me?.color || st.profile?.color} photo={me?.photo || st.profile?.photo} name={me?.name || st.profile?.name} size={46} />
        </Pressable>
      </View>

      {/* mode banner */}
      {mode ? (
        <View style={[ms.banner, { top: ins.top + 82 }]}>
          <Text style={[s.body, { fontFamily: F.bodyB, marginBottom: 10 }]}>
            {mode === 'place' ? `Tap the map to drop “${pending?.q.title}”.`
              : mode === 'house' ? 'Tap your house on the map.'
                : `Now tap the corners of your property border (${draft.length} so far). This shapes your house plan.`}
          </Text>
          <View style={s.row}>
            {mode === 'border' ? (
              <>
                <Btn small title="Undo" onPress={() => setDraft((d) => d.slice(0, -1))} />
                <Btn small title="Skip" onPress={() => saveHouse(null)} />
                <Btn small kind="pink" title="Save house" onPress={() => { if (draft.length && draft.length < 3) { st.showToast('Tap at least 3 corners, or Skip'); return; } saveHouse(draft.length ? draft : null); }} />
              </>
            ) : <Btn small title="Cancel" onPress={() => { setMode(null); setPending(null); }} />}
          </View>
        </View>
      ) : null}

      {/* floating buttons */}
      <View style={[ms.fabs, { bottom: tab ? '54%' : ins.bottom + 86 }]}>
        <Pressable style={ms.fab} onPress={() => st.myLoc ? fly(st.myLoc) : st.showToast('Turn on location to see where you are')} accessibilityLabel="My location"><Icon name="locate" size={24} /></Pressable>
        <Pressable style={ms.fab} onPress={() => me?.house ? fly(me.house, 17) : startSetHouse()} accessibilityLabel="My house"><Icon name="house" size={24} /></Pressable>
        <Pressable style={[ms.fab, ms.fabBig]} onPress={() => newQuest()} accessibilityLabel="New quest"><Icon name="plus" size={30} color={C.deep} stroke={3} /></Pressable>
      </View>

      {/* bottom sheet + nav */}
      <View style={[ms.sheet, { height: tab ? '52%' : ins.bottom + 70 }]}>
        {tab ? (
          <View style={{ flex: 1 }}>
            <Panel tab={tab} onOpen={openQuest} onNew={() => newQuest()} onNewReward={() => setDlg('reward')} onSetHouse={startSetHouse} onOpenHouse={(id) => { setTab(null); setHouseOf(id); }} />
          </View>
        ) : null}
        <View style={[ms.nav, { paddingBottom: ins.bottom }]}>
          {TABS.map(([k, icon, label]) => (
            <Pressable key={k} style={ms.tab} onPress={() => { setCard(null); setTab(tab === k ? null : k); }}>
              <Icon name={icon} size={24} color={tab === k ? C.pink : C.mut} />
              <Text style={[ms.tabT, tab === k && { color: C.pink }]}>{label.toUpperCase()}</Text>
              {k === 'review' && reviewCount ? <Text style={ms.badge}>{reviewCount}</Text> : null}
            </Pressable>
          ))}
        </View>
      </View>

      {houseOf ? (
        <HouseScreen ownerId={houseOf} onClose={() => setHouseOf(null)} onOpenQuest={(q) => setCard(q.id)}
          onNewTask={(roomId) => { setPreset({ where: 'house', houseOf, roomId }); setDlg('newq'); }} />
      ) : null}

      <QuestCard id={card} inHouse={!!houseOf} onClose={() => setCard(null)} onComplete={(q) => setProofQ(q)}
        onShowMap={(q) => { setHouseOf(null); setTab(null); fly({ latitude: q.latitude!, longitude: q.longitude! }); }}
        onOpenHouse={(q) => { setTab(null); setHouseOf(q.houseOf); }} />

      <Toast />

      <ProfileDialog visible={dlg === 'profile'} onClose={() => setDlg(null)} />
      <StartDialog visible={dlg === 'start'} onClose={() => setDlg(null)} />
      <GroupDialog visible={dlg === 'group'} onClose={() => setDlg(null)} onStart={() => setDlg('start')} />
      <RewardDialog visible={dlg === 'reward'} onClose={() => setDlg(null)} />
      <NewQuestDialog visible={dlg === 'newq'} preset={preset} onClose={() => setDlg(null)}
        onPlace={(q, reward) => {
          setDlg(null);
          if (q.where === 'map') { setPending({ q, reward }); setHouseOf(null); setTab(null); setCard(null); setMode('place'); }
          else { st.addQuest(q, reward); setCard(q.id); st.showToast('Quest created'); }
        }} />
      <ProofDialog quest={proofQ} onClose={() => setProofQ(null)} />
    </View>
  );
}

const ms = StyleSheet.create({
  top: { position: 'absolute', left: 0, right: 0, top: 0, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingBottom: 10, zIndex: 20 },
  gpill: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.nav, borderTopWidth: 3, borderTopColor: C.pink, paddingHorizontal: 12, paddingVertical: 8, minHeight: 52, elevation: 8 },
  sq: { width: 32, height: 32, backgroundColor: C.pink, alignItems: 'center', justifyContent: 'center' },
  sqT: { fontFamily: F.cond, fontSize: 19, color: C.nav },
  gName: { fontFamily: F.cond, fontSize: 20, color: C.ink },
  banner: { position: 'absolute', left: 12, right: 12, backgroundColor: C.nav, borderTopWidth: 3, borderTopColor: C.pink, padding: 14, zIndex: 25, elevation: 12 },
  fabs: { position: 'absolute', right: 12, gap: 10, zIndex: 15 },
  fab: { width: 52, height: 52, borderRadius: 14, backgroundColor: C.nav, alignItems: 'center', justifyContent: 'center', elevation: 8 },
  fabBig: { width: 64, height: 64, borderRadius: 18, backgroundColor: C.pink },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: C.nav2, zIndex: 18, elevation: 16 },
  nav: { flexDirection: 'row', backgroundColor: C.nav, borderTopWidth: 3, borderTopColor: C.pink },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 66, gap: 2 },
  tabT: { fontFamily: F.condB, fontSize: 14, color: C.mut },
  badge: { position: 'absolute', top: 8, left: '56%', backgroundColor: C.pink, color: C.deep, fontFamily: F.condB, fontSize: 12, minWidth: 20, textAlign: 'center', borderRadius: 10, overflow: 'hidden', paddingHorizontal: 5 },
  dist: { fontFamily: F.cond, fontSize: 17, color: C.deep, textShadowColor: '#fff', textShadowRadius: 4, textShadowOffset: { width: 0, height: 0 } },
  homeDot: { width: 32, height: 32, borderRadius: 16, backgroundColor: C.nav, borderWidth: 3, borderColor: C.pink, alignItems: 'center', justifyContent: 'center' },
});
