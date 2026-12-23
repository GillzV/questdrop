import React, { useEffect, useRef, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';
import { Map, MapRef, Camera, CameraRef, Marker, GeoJSONSource, Layer } from '@maplibre/maplibre-react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Avatar, Btn, Toast, s } from './ui';
import { C, F } from './theme';
import { MAP_STYLE } from './mapStyle';
import { IC, Icon } from './Icon';
import { fmtMi, miles, myHomePlace, questIcon, rewardCompleters, rewardStatus, useStore } from './store';
import { HubScreen, Panel, TABS, Tab } from './Panels';
import { QuestCard } from './QuestCard';
import { PlaceScreen } from './PlaceScreen';
import { GroupDialog, NewQuestDialog, PLACE_KINDS, PlaceDialog, ProfileDialog, ProofSheet, QuestPreset, RewardDialog, StartDialog } from './Dialogs';
import { ListsScreen } from './ListsScreen';
import { GymScreen } from './GymScreen';
import { FoodScreen } from './FoodScreen';
import { RecipesScreen } from './RecipesScreen';
import { usePendingShare } from './shareState';
import { WeightScreen } from './WeightScreen';
import { DrivesScreen } from './DrivesScreen';
import { HistoryScreen } from './HistoryScreen';
import { BoardsScreen } from './BoardsScreen';
import { AlertsScreen, TrollSheet } from './AlertsScreen';
import { rid } from './api';
import { ClusterPin, Cluster, clusterPeople, PeopleList, PeopleStrip, Person, PersonSheet, useSmoothedPeople } from './People';
import { Poi, PoiSheet, SearchSheet } from './Poi';
import { kindForPoi } from './kinds';
import type { LatLng, Place, PlaceKind, Quest, Reward } from './types';

type Mode = null | 'quest' | 'placeSet' | 'border';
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

function PlacePin({ p, onPress }: { p: Place; onPress: () => void }) {
  const icon = PLACE_KINDS.find((k) => k[0] === p.kind)?.[2] || 'pin';
  return (
    <Marker lngLat={ll(p)} anchor="center" onPress={onPress}>
      <View style={{ alignItems: 'center', width: 120, height: 96 }}>
        <View style={{ height: 22 }} />
        <Svg width={52} height={52} viewBox="-26 -26 52 52">
          <Rect x={-17} y={-17} width={34} height={34} rx={6} fill="#262b47" stroke={C.pink} strokeWidth={3} transform="rotate(45)" />
          <G transform="translate(-10 -10) scale(.84)"><Path d={IC[icon]} stroke="#fff" strokeWidth={2.4} fill="none" strokeLinejoin="round" strokeLinecap="round" /></G>
        </Svg>
        <Text style={ms.dist} numberOfLines={1}>{p.name.toUpperCase()}</Text>
      </View>
    </Marker>
  );
}

export function MapScreen() {
  const st = useStore();
  const ins = useSafeAreaInsets();
  const cam = useRef<CameraRef>(null);
  const mapRef = useRef<MapRef>(null);
  const markerTap = useRef(0);
  const [tab, setTab] = useState<Tab | null>(null);
  const [card, setCard] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>(null);
  const [pending, setPending] = useState<{ q: Quest; reward: string } | null>(null);
  const [newPlace, setNewPlace] = useState<{ name: string; kind: PlaceKind; joinIt: boolean; pt: LatLng | null } | null>(null);
  const [draft, setDraft] = useState<LatLng[]>([]);
  const [placeOpen, setPlaceOpen] = useState<string | null>(null);
  const [hub, setHub] = useState<HubScreen | null>(null);
  const [pendingShare] = usePendingShare();
  useEffect(() => { if (pendingShare) setHub('recipes'); }, [pendingShare]);
  const [dlg, setDlg] = useState<null | 'profile' | 'start' | 'group' | 'newq' | 'reward' | 'place'>(null);
  const [preset, setPreset] = useState<QuestPreset>({});
  const [proofQ, setProofQ] = useState<Quest | null>(null);
  const [deliverR, setDeliverR] = useState<Reward | null>(null);
  const [zoom, setZoom] = useState(3);
  const [bounds, setBounds] = useState<[number, number, number, number]>([-125, 24, -66, 50]);
  const [poi, setPoi] = useState<Poi | null>(null);
  const [search, setSearch] = useState(false);
  const [person, setPerson] = useState<Person | null>(null);
  const [crowd, setCrowd] = useState<Cluster | null>(null);
  const [historyWho, setHistoryWho] = useState<string | null>(null);
  const [found, setFound] = useState<string | null>(null);
  const [troll, setTroll] = useState(false);
  const centered = useRef(false);
  const me = st.members[st.uid || ''];
  const home = myHomePlace(st.places, st.uid);
  const origin = st.myLoc || home;

  useEffect(() => {
    if (centered.current) return;
    const t = home || st.myLoc;
    if (t) { centered.current = true; fly(t, 14.5); }
  }, [st.myLoc, home]); // eslint-disable-line react-hooks/exhaustive-deps

  const fly = (p: LatLng, zoom = 15.5) => cam.current?.flyTo({ center: ll(p), zoom, duration: 600 });
  const closeAll = () => { setTab(null); setCard(null); setPlaceOpen(null); setHub(null); };

  // Android back button: step back one layer instead of closing the app.
  // (Open dialogs/sheets are Modals and close themselves via onRequestClose first.)
  useEffect(() => {
    const onBack = () => {
      if (hub) { setHub(null); setHistoryWho(null); return true; }
      if (placeOpen) { setPlaceOpen(null); return true; }
      if (card) { setCard(null); return true; }
      if (mode) { setMode(null); setDraft([]); setNewPlace(null); setPending(null); return true; }
      if (tab) { setTab(null); return true; }
      return false; // on the map itself, let Android background the app as usual
    };
    const sub = BackHandler.addEventListener('hardwareBackPress', onBack);
    return () => sub.remove();
  }, [hub, placeOpen, card, mode, tab]);

  /** Store/business under the finger, if any. */
  const poiAt = async (pt: [number, number]): Promise<Poi | null> => {
    if (zoom < 15 || !mapRef.current) return null;
    try {
      const fs = await mapRef.current.queryRenderedFeatures([[pt[0] - 14, pt[1] - 14], [pt[0] + 14, pt[1] + 14]], { layers: ['poi-dot', 'poi-label'] });
      const f = fs.find((x) => x.properties?.name && x.geometry.type === 'Point');
      if (!f) return null;
      const [lng, lat] = (f.geometry as GeoJSON.Point).coordinates;
      return { name: String(f.properties!.name), cls: String(f.properties!.class || ''), subclass: String(f.properties!.subclass || ''), lat, lng };
    } catch { return null; }
  };
  const questAtPoi = (p: Poi) => {
    setPoi(null); setSearch(false);
    setPreset({ where: 'map', latitude: p.lat, longitude: p.lng, spot: p.name, kind: kindForPoi(p.cls, p.subclass) });
    setDlg('newq');
  };

  const onMapPress = async (lngLat: [number, number], point: [number, number]) => {
    if (Date.now() - markerTap.current < 400) return;
    const c: LatLng = { latitude: lngLat[1], longitude: lngLat[0] };
    if (mode === 'quest' && pending) {
      const hit = await poiAt(point); // snap the pin to a store if you tapped one
      const q = { ...pending.q, latitude: hit ? hit.lat : c.latitude, longitude: hit ? hit.lng : c.longitude, spot: hit ? hit.name : null };
      st.addQuest(q, pending.reward); setPending(null); setMode(null); setCard(q.id); st.showToast('Quest dropped'); return;
    }
    if (mode === 'placeSet' && newPlace) { setNewPlace({ ...newPlace, pt: c }); setDraft([]); setMode('border'); return; }
    if (mode === 'border') { setDraft((d) => [...d, c]); return; }
    if (card) { setCard(null); return; }
    const hit = await poiAt(point);
    if (hit) setPoi(hit);
  };
  const savePlace = (border: LatLng[] | null) => {
    if (!newPlace?.pt) return;
    const p: Place = {
      id: rid(), name: newPlace.name, kind: newPlace.kind, latitude: newPlace.pt.latitude, longitude: newPlace.pt.longitude,
      border, rooms: [], members: newPlace.joinIt ? [st.uid!] : [], createdBy: st.uid!, created: Date.now(),
    };
    st.savePlace(p); setMode(null); setDraft([]); setNewPlace(null);
    st.showToast(`${p.name} saved — open it to draw rooms`);
  };
  const openQuest = (q: Quest) => {
    setCard(q.id);
    if (q.where === 'map' && q.latitude != null && !placeOpen) { setTab(null); fly({ latitude: q.latitude, longitude: q.longitude! }); }
  };
  const newQuest = (p: QuestPreset = {}) => { setPreset(placeOpen ? { where: 'house', houseOf: placeOpen, ...p } : p); setDlg('newq'); };

  const Q = Object.values(st.quests);
  const newCount = Q.filter((q) => q.created > st.seenAt && q.by !== st.uid).length;
  const reviewCount = Q.filter((q) => q.status === 'submitted' && q.proof && q.proof.by !== st.uid).length;
  const rewardCount = Object.values(st.rewards).filter((r) =>
    (rewardStatus(r) === 'open' && rewardCompleters(r, st.quests).includes(st.uid || '')) || (rewardStatus(r) === 'claimed' && r.by === st.uid)).length;
  const badge = (k: Tab) => (k === 'all' && newCount ? '!' : k === 'mine' && reviewCount ? String(reviewCount) : k === 'rewards' && rewardCount ? String(rewardCount) : '');
  const mapQuests = Q.filter((q) => q.where === 'map' && q.status !== 'done' && q.latitude != null);
  const n = Object.keys(st.members).length;
  const ring = (pts: LatLng[]) => { const r = pts.map(ll); return [...r, r[0]]; };
  const borders: GeoJSON.FeatureCollection = {
    type: 'FeatureCollection',
    features: Object.values(st.places).filter((p) => p.border && p.border.length > 2)
      .map((p) => ({ type: 'Feature', properties: { id: p.id }, geometry: { type: 'Polygon', coordinates: [ring(p.border!)] } })),
  };
  const draftGeo: GeoJSON.FeatureCollection = {
    type: 'FeatureCollection',
    features: mode !== 'border' ? [] : [
      ...draft.map((p) => ({ type: 'Feature' as const, properties: {}, geometry: { type: 'Point' as const, coordinates: ll(p) } })),
      ...(draft.length > 2 ? [{ type: 'Feature' as const, properties: {}, geometry: { type: 'Polygon' as const, coordinates: [ring(draft)] } }]
        : draft.length === 2 ? [{ type: 'Feature' as const, properties: {}, geometry: { type: 'LineString' as const, coordinates: draft.map(ll) } }] : []),
    ],
  };
  const people: Person[] = [];
  Object.values(st.live).forEach((l) => {
    const m = st.members[l.id];
    if (!m || l.id === st.uid || Date.now() - l.at > 1000 * 60 * 60 * 24 * 3) return;
    people.push({ id: l.id, m, lat: l.latitude, lng: l.longitude, at: l.at, mph: l.mph, battery: l.battery, driving: l.driving });
  });
  if (me && st.myLoc) {
    const mine = st.live[st.uid || ''];
    people.unshift({ id: me.id, m: me, lat: st.myLoc.latitude, lng: st.myLoc.longitude, at: Date.now(), mph: mine?.mph || 0, battery: mine?.battery ?? null, driving: !!mine?.driving });
  }
  const smoothPeople = useSmoothedPeople(people);
  const clusters = clusterPeople(smoothPeople, zoom);
  const tapCluster = (c: Cluster) => {
    markerTap.current = Date.now();
    if (mode) return;
    if (c.people.length === 1) { setPerson(c.people[0]); return; }
    if (zoom < 18) cam.current?.flyTo({ center: [c.lng, c.lat], zoom: Math.min(19, Math.max(zoom + 3, 17)), duration: 500 });
    else setCrowd(c);
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Map style={StyleSheet.absoluteFill} mapStyle={MAP_STYLE} logo={false} compass={false}
        attributionPosition={{ bottom: ins.bottom + 78, left: 8 }} ref={mapRef} onPress={(e) => onMapPress(e.nativeEvent.lngLat, e.nativeEvent.point)}
        onRegionWillChange={(e) => { if (e.nativeEvent.userInteraction && found) setFound(null); }}
        onRegionDidChange={(e) => { const z = Math.round(e.nativeEvent.zoom * 2) / 2; if (z !== zoom) setZoom(z); setBounds(e.nativeEvent.bounds); }}>
        <Camera ref={cam} initialViewState={{ center: [-98.35, 39.5], zoom: 3 }} />
        <GeoJSONSource id="borders" data={borders}>
          <Layer type="fill" id="borders-fill" paint={{ 'fill-color': '#f49ac1', 'fill-opacity': 0.22 }} />
          <Layer type="line" id="borders-line" paint={{ 'line-color': C.pinkd, 'line-width': 3, 'line-dasharray': [3, 2] }} />
        </GeoJSONSource>
        <GeoJSONSource id="draft" data={draftGeo}>
          <Layer type="fill" id="draft-fill" filter={['==', ['geometry-type'], 'Polygon']} paint={{ 'fill-color': '#f49ac1', 'fill-opacity': 0.3 }} />
          <Layer type="line" id="draft-line" filter={['!=', ['geometry-type'], 'Point']} paint={{ 'line-color': C.pinkd, 'line-width': 4 }} />
          <Layer type="circle" id="draft-pts" filter={['==', ['geometry-type'], 'Point']} paint={{ 'circle-radius': 7, 'circle-color': '#ffffff', 'circle-stroke-color': C.pinkd, 'circle-stroke-width': 3 }} />
        </GeoJSONSource>
        {Object.values(st.places).map((p) => (
          <PlacePin key={'p' + p.id} p={p} onPress={() => { markerTap.current = Date.now(); if (!mode) { setCard(null); setPlaceOpen(p.id); } }} />
        ))}
        {mapQuests.map((q) => (
          <QuestPin key={q.id} q={q} dist={fmtMi(miles(origin, { latitude: q.latitude!, longitude: q.longitude! }))}
            onPress={() => { markerTap.current = Date.now(); if (!mode) setCard(q.id); }} />
        ))}
        {clusters.map((c) => <ClusterPin key={'c' + c.people.map((p) => p.id).join('-')} c={c} onPress={() => tapCluster(c)} />)}
        {mode === 'border' && newPlace?.pt ? (
          <Marker lngLat={ll(newPlace.pt)} anchor="center"><View style={ms.homeDot}><Icon name="house" size={16} /></View></Marker>
        ) : null}
      </Map>

      <View style={[ms.top, { paddingTop: ins.top + 10 }]}>
        <Pressable style={ms.gpill} onPress={() => setDlg('group')} onLongPress={() => { if (st.meta?.owner === st.uid) setTroll(true); }} delayLongPress={600} accessibilityLabel="Group and invites">
          <View style={ms.sq}><Text style={ms.sqT}>{(st.meta?.name || 'Q')[0].toUpperCase()}</Text></View>
          <View style={{ flex: 1 }}>
            <Text style={ms.gName} numberOfLines={1}>{(st.meta?.name || 'Group').toUpperCase()}</Text>
            <Text style={s.mut} numberOfLines={1}>{n} member{n === 1 ? '' : 's'} · tap to invite{st.tracking ? ' · 📍 sharing' : ''}</Text>
          </View>
        </Pressable>
        <Pressable onPress={() => setDlg('profile')} accessibilityLabel="Your profile">
          <Avatar color={me?.color || st.profile?.color} photo={me?.photo || st.profile?.photo} name={me?.name || st.profile?.name} size={46} />
        </Pressable>
      </View>

      {!mode && !placeOpen && !hub ? (
        <View style={{ position: 'absolute', left: 0, right: 0, top: ins.top + 72, zIndex: 19 }}>
          <PeopleStrip people={people} selected={found} onTap={(id) => {
            const p = people.find((x) => x.id === id);
            if (!p) { st.showToast(`${st.members[id]?.name || 'They'} aren’t sharing location`); return; }
            setTab(null); setCard(null);
            if (found === id) { setPerson(p); return; } // second tap: details
            setFound(id);
            cam.current?.flyTo({ center: [p.lng, p.lat], zoom: Math.max(zoom, 18.5), duration: 700 });
          }} />
        </View>
      ) : null}

      {mode ? (
        <View style={[ms.banner, { top: ins.top + 82 }]}>
          <Text style={[s.body, { fontFamily: F.bodyB, marginBottom: 10 }]}>
            {mode === 'quest' ? `Tap the map to drop “${pending?.q.title}”. Zoom in and tap a store to pin it there.`
              : mode === 'placeSet' ? `Tap where “${newPlace?.name}” is on the map.`
                : `Now tap the corners of its border (${draft.length} so far). The shape becomes its floor plan.`}
          </Text>
          <View style={s.row}>
            {mode === 'border' ? (
              <>
                <Btn small title="Undo" onPress={() => setDraft((d) => d.slice(0, -1))} />
                <Btn small title="No border" onPress={() => savePlace(null)} />
                <Btn small kind="pink" title="Save place" onPress={() => { if (draft.length && draft.length < 3) { st.showToast('Tap at least 3 corners, or No border'); return; } savePlace(draft.length ? draft : null); }} />
              </>
            ) : <Btn small title="Cancel" onPress={() => { setMode(null); setPending(null); setNewPlace(null); }} />}
          </View>
        </View>
      ) : null}

      <View style={[ms.fabs, { bottom: tab ? '54%' : ins.bottom + 86 }]}>
        <Pressable style={ms.fab} onPress={() => setSearch(true)} accessibilityLabel="Find a store or place"><Icon name="search" size={24} /></Pressable>
        <Pressable style={ms.fab} onPress={() => st.myLoc ? fly(st.myLoc) : st.showToast('Turn on location to see where you are')} accessibilityLabel="My location"><Icon name="locate" size={24} /></Pressable>
        <Pressable style={ms.fab} onPress={() => { if (home) fly(home, 17); else { closeAll(); setDlg('place'); } }} accessibilityLabel="My home"><Icon name="house" size={24} /></Pressable>
        <Pressable style={[ms.fab, ms.fabBig]} onPress={() => newQuest()} accessibilityLabel="New quest"><Icon name="plus" size={30} color={C.deep} stroke={3} /></Pressable>
      </View>

      <View style={[ms.sheet, { height: tab ? '52%' : ins.bottom + 70 }]}>
        {tab ? (
          <View style={{ flex: 1 }}>
            <Panel tab={tab} onOpen={openQuest} onNew={() => newQuest()} onNewReward={() => setDlg('reward')} onDeliver={setDeliverR}
              onAddPlace={() => setDlg('place')} onOpenPlace={(id) => { setTab(null); setPlaceOpen(id); }}
              onShowPlace={(p) => { setTab(null); fly(p, 17); }} onScreen={(h) => { setTab(null); setHub(h); }} />
          </View>
        ) : null}
        <View style={[ms.nav, { paddingBottom: ins.bottom }]}>
          {TABS.map(([k, icon, label]) => {
            const b = badge(k);
            return (
              <Pressable key={k} style={ms.tab} onPress={() => { setCard(null); setTab(tab === k ? null : k); }}>
                <Icon name={icon} size={24} color={tab === k ? C.pink : C.mut} />
                <Text style={[ms.tabT, tab === k && { color: C.pink }]}>{label.toUpperCase()}</Text>
                {b ? <Text style={ms.badge}>{b}</Text> : null}
              </Pressable>
            );
          })}
        </View>
      </View>

      {placeOpen ? (
        <PlaceScreen placeId={placeOpen} onClose={() => setPlaceOpen(null)} onOpenQuest={(q) => setCard(q.id)}
          onNewTask={(roomId) => { setPreset({ where: 'house', houseOf: placeOpen, roomId }); setDlg('newq'); }} />
      ) : null}
      {hub === 'lists' ? <ListsScreen onBack={() => setHub(null)} /> : null}
      {hub === 'gym' ? <GymScreen onBack={() => setHub(null)} /> : null}
      {hub === 'food' ? <FoodScreen onBack={() => setHub(null)} /> : null}
      {hub === 'recipes' ? <RecipesScreen onBack={() => setHub(null)} /> : null}
      {hub === 'weight' ? <WeightScreen onBack={() => setHub(null)} /> : null}
      {hub === 'drives' ? <DrivesScreen onBack={() => setHub(null)} /> : null}
      {hub === 'history' ? <HistoryScreen key={historyWho || 'me'} initialWho={historyWho} onBack={() => { setHub(null); setHistoryWho(null); }} /> : null}
      {hub === 'boards' ? <BoardsScreen onBack={() => setHub(null)} /> : null}
      {hub === 'alerts' ? <AlertsScreen onBack={() => setHub(null)} /> : null}

      <QuestCard id={card} inHouse={!!placeOpen} onClose={() => setCard(null)} onComplete={(q) => setProofQ(q)}
        onShowMap={(q) => { setPlaceOpen(null); setHub(null); setTab(null); fly({ latitude: q.latitude!, longitude: q.longitude! }); }}
        onOpenHouse={(q) => { setTab(null); setPlaceOpen(q.houseOf); }} />

      <PersonSheet person={person} onClose={() => setPerson(null)} onShow={(p) => fly({ latitude: p.lat, longitude: p.lng }, 17)}
        onHistory={(id) => { setHistoryWho(id); setHub('history'); }} />
      <PeopleList cluster={crowd} onClose={() => setCrowd(null)} onPick={(p) => { setCrowd(null); setPerson(p); }} />
      <TrollSheet visible={troll} onClose={() => setTroll(false)} />
      <PoiSheet poi={poi} onClose={() => setPoi(null)} onQuest={questAtPoi} />
      <SearchSheet visible={search} bounds={bounds} onClose={() => setSearch(false)}
        onPick={(p) => { setSearch(false); fly({ latitude: p.lat, longitude: p.lng }, 17); setPoi(p); }} />
      <Toast />

      <ProfileDialog visible={dlg === 'profile'} onClose={() => setDlg(null)} />
      <StartDialog visible={dlg === 'start'} onClose={() => setDlg(null)} />
      <GroupDialog visible={dlg === 'group'} onClose={() => setDlg(null)} onStart={() => setDlg('start')} />
      <RewardDialog visible={dlg === 'reward'} onClose={() => setDlg(null)} />
      <PlaceDialog visible={dlg === 'place'} onClose={() => setDlg(null)} onNext={(name, kind, joinIt) => {
        setDlg(null); closeAll(); setNewPlace({ name, kind, joinIt, pt: null }); setMode('placeSet');
      }} />
      <NewQuestDialog visible={dlg === 'newq'} preset={preset} onClose={() => setDlg(null)}
        onPlace={(q, reward) => {
          setDlg(null);
          if (q.where === 'map' && q.latitude != null) { st.addQuest(q, reward); closeAll(); setCard(q.id); st.showToast(`Quest dropped at ${q.spot || 'this spot'}`); }
          else if (q.where === 'map') { setPending({ q, reward }); closeAll(); setMode('quest'); }
          else { st.addQuest(q, reward); setCard(q.id); st.showToast('Quest created'); }
        }} />
      <ProofSheet visible={!!proofQ} eyebrow="Submit quest" title={proofQ?.title || ''} submitLabel={proofQ && proofQ.by === st.uid ? 'Mark done' : 'Submit for review'}
        lead={proofQ && proofQ.by === st.uid ? 'This is your own quest, so it’ll be marked done right away — proof is optional.' : `Add a photo or short video as proof, or just submit. ${proofQ ? st.name(proofQ.by) : 'The creator'} will approve or deny it.`}
        onSubmit={async (img, video, note) => { const self = proofQ!.by === st.uid; await st.submitProof(proofQ!, img, video, note); st.showToast(self ? 'Quest completed ✓' : 'Submitted — waiting for review'); }}
        onClose={() => setProofQ(null)} />
      <ProofSheet visible={!!deliverR} eyebrow="Give reward" title={deliverR?.text || ''} submitLabel="Mark as given"
        lead={`Optional: add a photo or video showing you gave it to ${st.name(deliverR?.claimedBy)}.`}
        onSubmit={async (img, video, note) => { await st.deliverReward(deliverR!, img, video, note); st.showToast('Reward marked as given 🎁'); }}
        onClose={() => setDeliverR(null)} />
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
  liveT: { fontFamily: F.condB, fontSize: 13, color: '#fff', backgroundColor: C.nav, paddingHorizontal: 6, marginTop: 3 },
  homeDot: { width: 32, height: 32, borderRadius: 16, backgroundColor: C.nav, borderWidth: 3, borderColor: C.pink, alignItems: 'center', justifyContent: 'center' },
});
