import React, { useMemo, useRef, useState } from 'react';
import { PanResponder, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { G, Path, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { Btn, Chip, Sheet, s } from './ui';
import { C, F } from './theme';
import { IC, Icon } from './Icon';
import { questIcon, questPlaceId, useStore } from './store';
import { RoomDialog } from './Dialogs';
import { rid } from './api';
import type { Place, Quest, Room } from './types';

const VW = 1000, VH = 700;

/** Turns the map border (lat/lng) into floor-plan coordinates so the plan matches the real lot shape. */
function outline(h: Place | null | undefined): [number, number][] {
  const def: [number, number][] = [[150, 110], [850, 110], [850, 400], [620, 400], [620, 610], [150, 610]];
  if (!h?.border || h.border.length < 3) return def;
  const k = Math.cos((h.latitude * Math.PI) / 180);
  const pts = h.border.map((p) => [p.longitude * k, -p.latitude]);
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys), bw = Math.max(...xs) - x0 || 1, bh = Math.max(...ys) - y0 || 1;
  const sc = Math.min(860 / bw, 580 / bh);
  return pts.map(([x, y]) => [500 + (x - x0 - bw / 2) * sc, 350 + (y - y0 - bh / 2) * sc]);
}

export function PlaceScreen({ placeId, onClose, onOpenQuest, onNewTask }: {
  placeId: string; onClose: () => void; onOpenQuest: (q: Quest) => void; onNewTask: (roomId: string | null) => void;
}) {
  const st = useStore();
  const ins = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const place = st.places[placeId] || null;
  const house = place;
  const mine = !!place && (place.members.includes(st.uid || '') || place.createdBy === st.uid);
  const [tilt, setTilt] = useState(true);
  const [edit, setEdit] = useState(false);
  const [draw, setDraw] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  const [roomEdit, setRoomEdit] = useState<{ room: Room; isNew: boolean } | null>(null);
  const [roomView, setRoomView] = useState<Room | null>(null);

  const pw = width - 16, ph = (pw * VH) / VW, sc = VW / pw;
  const rooms = house?.rooms || [];
  const poly = useMemo(() => outline(house), [house]);
  const pts = poly.map((p) => p.join(',')).join(' ');
  const cx = poly.reduce((a, p) => a + p[0], 0) / poly.length, cy = poly.reduce((a, p) => a + p[1], 0) / poly.length;
  const tasks = Object.values(st.quests).filter((q) => q.where === 'house' && questPlaceId(q, st.places) === placeId && q.status !== 'done');

  const saveRooms = (next: Room[]) => { if (place) st.savePlace({ ...place, rooms: next }); };

  // Drawing rooms in edit mode (flat view only).
  const drawRef = useRef(draw); drawRef.current = draw;
  const roomsRef = useRef(rooms); roomsRef.current = rooms;
  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: (e) => { const x = e.nativeEvent.locationX * sc, y = e.nativeEvent.locationY * sc; setDraw({ x0: x, y0: y, x1: x, y1: y }); },
    onPanResponderMove: (_e, g) => setDraw((d) => (d ? { ...d, x1: d.x0 + g.dx * sc, y1: d.y0 + g.dy * sc } : d)),
    onPanResponderRelease: () => {
      const d = drawRef.current; setDraw(null);
      if (!d) return;
      const w = Math.abs(d.x1 - d.x0), h = Math.abs(d.y1 - d.y0);
      if (w > 40 && h > 40) {
        setRoomEdit({ isNew: true, room: { id: rid(), name: '', x: Math.round(Math.min(d.x0, d.x1)), y: Math.round(Math.min(d.y0, d.y1)), w: Math.round(w), h: Math.round(h) } });
      } else {
        const hit = [...roomsRef.current].reverse().find((r) => d.x0 >= r.x && d.x0 <= r.x + r.w && d.y0 >= r.y && d.y0 <= r.y + r.h);
        if (hit) setRoomEdit({ isNew: false, room: hit });
      }
    },
  }), [sc]);

  const counts: Record<string, number> = {};
  const pinPos = (q: Quest) => {
    const r = rooms.find((x) => x.id === q.roomId);
    const k = q.roomId || '_';
    const i = (counts[k] = (counts[k] || 0) + 1) - 1;
    const bx = r ? r.x + r.w / 2 : cx, by = r ? r.y + r.h / 2 - 26 : cy;
    return [bx + ((i % 4) - 1.5) * 56, by - Math.floor(i / 4) * 60];
  };

  const is3D = tilt && !edit;
  const plan = (
    <Svg width={pw} height={ph} viewBox={`0 0 ${VW} ${VH}`}>
      <Polygon points={pts} fill="#0e1122" transform="translate(0 26)" />
      <Polygon points={pts} fill="#3a4064" transform="translate(0 13)" />
      <Polygon points={pts} fill="#c9ccd8" stroke="#eef0f6" strokeWidth={12} strokeLinejoin="round" />
      {rooms.map((r) => (
        <G key={r.id} onPress={!edit && !is3D ? () => setRoomView(r) : undefined}>
          <Rect x={r.x} y={r.y} width={r.w} height={r.h} fill="#b4b9cb" stroke="#fff" strokeWidth={7} />
          <SvgText x={r.x + r.w / 2} y={r.y + r.h / 2 + 10} textAnchor="middle" fontSize={30} fontWeight="800" fill="#3a4064">{r.name.toUpperCase()}</SvgText>
        </G>
      ))}
      {tasks.map((q) => {
        const [x, y] = pinPos(q);
        return (
          <G key={q.id} transform={`translate(${x} ${y})`} onPress={!edit ? () => onOpenQuest(q) : undefined}>
            <Path d="M0 2C-9-12-22-20-22-36a22 22 0 1144 0C22-20 9-12 0 2z" fill="#262b47" stroke="#fff" strokeWidth={3} />
            <G transform="translate(-12 -48)">
              <Path d={IC[questIcon(q)]} stroke={q.status === 'submitted' ? C.warn : C.pink} strokeWidth={2.6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
            </G>
          </G>
        );
      })}
      {draw ? <Rect x={Math.min(draw.x0, draw.x1)} y={Math.min(draw.y0, draw.y1)} width={Math.abs(draw.x1 - draw.x0)} height={Math.abs(draw.y1 - draw.y0)} fill="#f49ac155" stroke={C.pinkd} strokeWidth={5} strokeDasharray="12 8" /> : null}
    </Svg>
  );

  const roomTasks = roomView ? tasks.filter((q) => q.roomId === roomView.id) : [];

  return (
    <View style={[hs.wrap, { paddingTop: ins.top + 10 }]}>
      <View style={hs.bar}>
        <Text style={hs.h} numberOfLines={1}>{(place?.name || 'Place').toUpperCase()}</Text>
        <Pressable onPress={onClose} style={hs.x} accessibilityLabel="Close house"><Icon name="close" /></Pressable>
      </View>
      <View style={[s.row, { paddingHorizontal: 12, marginBottom: 6 }]}>
        <Btn small title={tilt ? '3D view' : 'Flat view'} onPress={() => setTilt(!tilt)} style={tilt ? { borderColor: C.pink } : undefined} />
        {mine && house ? <Btn small title={edit ? 'Done editing' : 'Edit rooms'} onPress={() => setEdit(!edit)} style={edit ? { borderColor: C.pink } : undefined} /> : null}
        {house ? <Btn small kind="pink" title="+ Task" onPress={() => onNewTask(null)} /> : null}
      </View>
      {!house ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 }}><Text style={s.mut}>This place was deleted.</Text></View>
      ) : (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <View
            {...(edit ? pan.panHandlers : {})}
            pointerEvents={is3D ? 'none' : 'auto'}
            style={{ width: pw, height: ph, transform: is3D ? [{ perspective: 1100 }, { rotateX: '54deg' }, { rotateZ: '-30deg' }, { scale: 0.95 }] : [] }}>
            {plan}
          </View>
        </View>
      )}
      {house && (
        <View style={{ paddingHorizontal: 12, paddingBottom: ins.bottom + 12 }}>
          <Text style={[s.mut, { textAlign: 'center', marginBottom: 8 }]}>
            {edit ? 'Drag inside the plan to draw a room. Tap a room to rename or delete it.'
              : is3D ? 'Tap a room below, or switch to flat view to tap pins.' : 'Tap a room to see or add its tasks. Tap a pin to open a task.'}
          </Text>
          {!edit && rooms.length ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {rooms.map((r) => <Chip key={r.id} label={`${r.name} (${tasks.filter((q) => q.roomId === r.id).length})`} onPress={() => setRoomView(r)} />)}
            </ScrollView>
          ) : null}
          {!rooms.length && mine && !edit ? <Btn title="Draw your first room" kind="pink" onPress={() => { setEdit(true); }} /> : null}
        </View>
      )}

      <RoomDialog room={roomEdit?.room || null} isNew={!!roomEdit?.isNew} onClose={() => setRoomEdit(null)}
        onSave={(r) => { saveRooms([...rooms.filter((x) => x.id !== r.id), r]); setRoomEdit(null); }}
        onDelete={(id) => { saveRooms(rooms.filter((x) => x.id !== id)); setRoomEdit(null); }} />

      <Sheet visible={!!roomView} onClose={() => setRoomView(null)} eyebrow={place?.name || 'Place'} title={roomView?.name || ''}>
        {roomTasks.length ? roomTasks.map((q) => (
          <Pressable key={q.id} style={hs.item} onPress={() => { setRoomView(null); onOpenQuest(q); }}>
            <Icon name={questIcon(q)} color={C.pink} />
            <Text style={[s.body, { flex: 1 }]}>{q.title}</Text>
            <Text style={s.mut}>{st.name(q.for)}</Text>
          </Pressable>
        )) : <Text style={s.lead}>No tasks in this room.</Text>}
        <Btn title={`+ Add task in ${roomView?.name || 'room'}`} kind="pink" style={{ marginTop: 10 }} onPress={() => { const id = roomView!.id; setRoomView(null); onNewTask(id); }} />
      </Sheet>
    </View>
  );
}

const hs = StyleSheet.create({
  wrap: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#1d2240', zIndex: 30, elevation: 25 },
  bar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingBottom: 8 },
  h: { flex: 1, fontFamily: F.cond, fontSize: 28, color: C.ink },
  x: { width: 44, height: 44, backgroundColor: C.deep, alignItems: 'center', justifyContent: 'center' },
  item: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.nav, borderLeftWidth: 4, borderLeftColor: C.pink, padding: 12, marginBottom: 8 },
});
