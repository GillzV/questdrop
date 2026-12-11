import React, { useEffect, useState } from 'react';
import { Image, Pressable, Share, Switch, Text, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Btn, Chip, Field, Label, Sheet, Avatar, s } from './ui';
import { C, COLORS, F } from './theme';
import { Icon } from './Icon';
import { useStore } from './store';
import { KINDS, kindOf, ROOM_NAMES } from './kinds';
import { pickPhoto, pickVideo, PickedVideo } from './photo';
import { rid } from './api';
import type { ChecklistItem, Invite, PlaceKind, Quest, Reward, Room, Where } from './types';

/* ---------- profile ---------- */
export function ProfileDialog({ visible, first, onClose }: { visible: boolean; first?: boolean; onClose: () => void }) {
  const st = useStore();
  const [name, setName] = useState('');
  const [color, setColor] = useState(COLORS[0]);
  const [photo, setPhoto] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!visible) return;
    setName(st.profile?.name || ''); setColor(st.profile?.color || COLORS[0]); setPhoto(st.profile?.photo || ''); setErr('');
  }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = async () => {
    if (!name.trim()) { setErr('Enter your name.'); return; }
    setBusy(true);
    try { await st.saveProfile({ name: name.trim(), color, photo }); onClose(); } catch { setErr('Couldn’t save. Check your connection.'); }
    setBusy(false);
  };
  return (
    <Sheet visible={visible} onClose={onClose} locked={first} eyebrow="Quest Drop" title={first ? 'Who’s playing?' : 'Your profile'}
      lead={first ? 'Make your player card, then start or join a group.' : 'Shown to everyone in your groups.'}>
      <Label>Your name</Label>
      <Field value={name} onChangeText={setName} placeholder="Your name" maxLength={24} />
      <Label>Color</Label>
      <View style={s.row}>
        {COLORS.map((c) => (
          <Pressable key={c} onPress={() => setColor(c)} accessibilityLabel={'Color ' + c}
            style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c, borderWidth: 3, borderColor: c === color ? '#fff' : 'transparent' }} />
        ))}
      </View>
      <Label hint="optional">Your profile pic</Label>
      <View style={[s.row, { alignItems: 'center' }]}>
        <Avatar color={color} photo={photo} name={name} size={52} />
        <Btn title="Take photo" onPress={async () => { const p = await pickPhoto(true, 256, 0.7, true); if (p) setPhoto(p); }} />
        <Btn title="Choose &amp; crop" onPress={async () => { const p = await pickPhoto(false, 256, 0.7, true); if (p) setPhoto(p); }} />
        {photo ? <Btn title="Remove" kind="bad" onPress={() => setPhoto('')} /> : null}
      </View>
      {!first && st.code ? (
        <>
          <Label>Share location & drives</Label>
          <View style={[s.row, { alignItems: 'center', backgroundColor: C.nav, padding: 12, flexWrap: 'nowrap' }]}>
            <Text style={[s.body, { flex: 1, fontSize: 15 }]}>Live location, places you visit and drives are shared with this group, even with the app closed. Uses extra battery.</Text>
            <Switch value={st.tracking} trackColor={{ true: C.pink, false: C.line }} thumbColor="#fff"
              onValueChange={async (v) => { const e = await st.setSharing(v); if (e) setErr(e); else st.showToast(v ? 'Location sharing on' : 'Location sharing off'); }} />
          </View>
          {st.tracking ? (
            <>
              <Text style={[s.mut, { marginTop: 8 }]}>Not tracking drives when the app is closed? Android is putting it to sleep. Tap below and choose Allow / Don’t optimize / Unrestricted.</Text>
              <Btn title="Keep tracking in the background" style={{ marginTop: 8 }} onPress={() => st.fixBackground()} />
            </>
          ) : null}
        </>
      ) : null}
      {!first && st.code ? (
        <>
          <Label>Alerts</Label>
          <View style={[s.row, { alignItems: 'center', backgroundColor: C.nav, padding: 12, flexWrap: 'nowrap' }]}>
            <Text style={[s.body, { flex: 1, fontSize: 15 }]}>Allow “look at your phone” alerts from the group. These take over your screen with a loud sound to get your attention.</Text>
            <Switch value={!st.members[st.uid || '']?.alertsOff} trackColor={{ true: C.pink, false: C.line }} thumbColor="#fff"
              onValueChange={(v) => { st.setAlertsOff(!v); st.showToast(v ? 'Alerts on' : 'Alerts off'); }} />
          </View>
        </>
      ) : null}
      <Text style={s.err}>{err}</Text>
      <Btn title={first ? 'Next' : 'Save'} kind="pink" onPress={save} disabled={busy} />
    </Sheet>
  );
}

/* ---------- create / join ---------- */
export function StartDialog({ visible, onClose, locked }: { visible: boolean; onClose: () => void; locked?: boolean }) {
  const st = useStore();
  const [step, setStep] = useState<'menu' | 'create'>('menu');
  const [code, setCode] = useState('');
  const [gname, setGname] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (visible) { setStep('menu'); setCode(''); setErr(''); setGname(''); } }, [visible]);

  const join = async () => {
    setBusy(true); setErr('Checking…');
    const e = await st.joinGroup(code);
    setBusy(false);
    if (e) setErr(e); else { setErr(''); onClose(); st.showToast('You’re in!'); }
  };
  const create = async () => {
    if (!gname.trim()) { setErr('Give your group a name.'); return; }
    setBusy(true);
    try { await st.createGroup(gname.trim()); onClose(); st.showToast('Group created — tap its name to invite people'); }
    catch { setErr('Couldn’t create the group. Try again.'); }
    setBusy(false);
  };

  if (step === 'create') {
    return (
      <Sheet visible={visible} onClose={onClose} locked={locked} eyebrow="New group" title="Name your group">
        <Label>Group name</Label>
        <Field value={gname} onChangeText={setGname} placeholder="e.g. Gil & Jess" maxLength={28} autoFocus />
        <Text style={s.err}>{err}</Text>
        <Btn title="Create group" kind="pink" onPress={create} disabled={busy} />
        <Btn title="Back" onPress={() => { setStep('menu'); setErr(''); }} style={{ marginTop: 8 }} />
      </Sheet>
    );
  }
  return (
    <Sheet visible={visible} onClose={onClose} locked={locked} eyebrow="Your circle" title="Start or join"
      lead="Groups are private. To join, ask a member for an invite code — each code only works for 5 minutes.">
      <Btn title="Create a new group" kind="pink" onPress={() => { setStep('create'); setErr(''); }} style={{ marginTop: 8 }} />
      <Label>Have an invite code?</Label>
      <Field value={code} onChangeText={(t) => setCode(t.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
        placeholder="ABC123" autoCapitalize="characters" autoCorrect={false} maxLength={6}
        style={{ fontFamily: F.cond, fontSize: 34, letterSpacing: 10, textAlign: 'center', minHeight: 64 }} />
      <Text style={s.err}>{err}</Text>
      <Btn title="Join group" onPress={join} disabled={busy || code.length !== 6} />
      {st.profile?.groups?.length ? <Label>Your groups</Label> : null}
      {st.profile?.groups?.map((g) => (
        <Pressable key={g.code} style={row.item} onPress={async () => { await st.switchGroup(g.code); onClose(); }}>
          <View style={row.ic}><Icon name="key" color={C.pink} /></View>
          <View style={{ flex: 1 }}><Text style={row.t}>{g.name.toUpperCase()}</Text><Text style={s.mut}>{g.code === st.code ? 'Current group' : 'Tap to switch'}</Text></View>
        </Pressable>
      ))}
    </Sheet>
  );
}

/* ---------- group / invite ---------- */
export function GroupDialog({ visible, onClose, onStart }: { visible: boolean; onClose: () => void; onStart: () => void }) {
  const st = useStore();
  const [sure, setSure] = useState<string | null>(null);
  const [inv, setInv] = useState<Invite | null>(null);
  const [now, setNow] = useState(Date.now());
  useEffect(() => { if (!visible) { setInv(null); setSure(null); } }, [visible]);
  useEffect(() => {
    if (!inv) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [inv]);
  const left = inv ? Math.max(0, inv.expiresAt - now) : 0;
  const mmss = `${Math.floor(left / 60000)}:${String(Math.floor((left % 60000) / 1000)).padStart(2, '0')}`;
  const isOwner = st.meta?.owner === st.uid;
  const msg = inv ? `Join my group "${st.meta?.name || ''}" on Quest Drop. Code: ${inv.code} (works for 5 minutes)` : '';

  return (
    <Sheet visible={visible} onClose={onClose} eyebrow="Invite" title={st.meta?.name || 'Group'}
      lead="Make a code right before you share it. Each code works for 5 minutes, so nobody can guess their way in.">
      {inv && left > 0 ? (
        <>
          <Text style={{ fontFamily: F.cond, fontSize: 54, letterSpacing: 10, textAlign: 'center', color: C.pink, backgroundColor: C.nav, paddingTop: 14, marginTop: 10 }}>{inv.code}</Text>
          <Text style={[s.mut, { textAlign: 'center', backgroundColor: C.nav, paddingBottom: 12, marginBottom: 10 }]}>Expires in {mmss}</Text>
          <View style={s.row}>
            <Btn title="Share invite" kind="pink" style={{ flex: 1 }} onPress={() => Share.share({ message: msg })} />
            <Btn title="Copy" onPress={async () => { await Clipboard.setStringAsync(inv.code); st.showToast('Code copied'); }} />
          </View>
        </>
      ) : (
        <Btn title={inv ? 'Code expired — make a new one' : 'Make an invite code'} kind="pink" style={{ marginTop: 10 }}
          onPress={async () => setInv(await st.createInvite())} />
      )}
      <Label>{`Members (${Object.keys(st.members).length})`}</Label>
      {Object.values(st.members).map((m) => (
        <View key={m.id} style={[row.item, { borderLeftColor: m.color }]}>
          <Avatar color={m.color} photo={m.photo} name={m.name} size={34} />
          <Text style={[s.body, { flex: 1 }]}>{m.name}{m.id === st.meta?.owner ? ' · owner' : ''}{m.id === st.uid ? ' (you)' : ''}</Text>
          {isOwner && m.id !== st.uid ? (
            <View style={{ gap: 6, alignItems: 'flex-end' }}>
              <Btn small kind={(st.meta?.admins || []).includes(m.id) ? 'ok' : 'line'} title={(st.meta?.admins || []).includes(m.id) ? 'Admin ✓' : 'Make admin'}
                onPress={() => st.setAdmin(m.id, !(st.meta?.admins || []).includes(m.id))} />
              <Btn small kind="bad" title={sure === m.id ? 'Sure?' : 'Remove'} onPress={() => {
                if (sure !== m.id) { setSure(m.id); return; }
                st.removeMember(m.id); setSure(null); st.showToast(m.name + ' removed — they can’t rejoin');
              }} />
            </View>
          ) : (st.meta?.admins || []).includes(m.id) ? <Text style={s.mut}>admin</Text> : null}
        </View>
      ))}
      <View style={[s.row, { marginTop: 14 }]}>
        <Btn title="Switch / join group" style={{ flex: 1 }} onPress={onStart} />
        <Btn kind="bad" title={sure === 'leave' ? 'Tap again' : 'Leave'} onPress={async () => {
          if (sure !== 'leave') { setSure('leave'); return; }
          setSure(null); onClose(); await st.leaveGroup();
        }} />
      </View>
    </Sheet>
  );
}

/* ---------- new quest ---------- */
export type QuestPreset = { where?: Where; houseOf?: string | null; roomId?: string | null; latitude?: number; longitude?: number; spot?: string; kind?: string };
export function NewQuestDialog({ visible, onClose, preset, onPlace }: {
  visible: boolean; onClose: () => void; preset: QuestPreset; onPlace: (q: Quest, reward: string) => void;
}) {
  const st = useStore();
  const others = Object.values(st.members).filter((m) => m.id !== st.uid);
  const places = Object.values(st.places).sort((a, b) => Number(b.members.includes(st.uid || '')) - Number(a.members.includes(st.uid || '')));
  const [kind, setKind] = useState('cardio');
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [forId, setFor] = useState('any');
  const [where, setWhere] = useState<Where>('map');
  const [placeId, setPlaceId] = useState<string>('');
  const [roomId, setRoomId] = useState<string | null>(null);
  const [reward, setReward] = useState('');
  const [items, setItems] = useState<ChecklistItem[]>([]);
  const [itemText, setItemText] = useState('');
  const [image, setImage] = useState('');
  const [err, setErr] = useState('');
  useEffect(() => {
    if (!visible) return;
    // Start blank so there's nothing to delete. A preset (store pin / room) or a kind chip fills it.
    if (preset.spot) {
      const k = kindOf(preset.kind || 'errand');
      setKind(k[0]); setTitle((k[0] === 'errand' ? `Go to ${preset.spot}` : `${k[2]} — ${preset.spot}`).slice(0, 48)); setDetails('');
    } else { setKind('errand'); setTitle(''); setDetails(''); }
    setFor(others[0]?.id || 'any');
    setWhere(preset.where || 'map'); setPlaceId(preset.houseOf || places[0]?.id || '');
    setRoomId(preset.roomId ?? null); setReward(''); setItems([]); setItemText(''); setImage(''); setErr('');
  }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps

  const addItem = () => {
    const parts = itemText.split(/\n|,/).map((x) => x.trim()).filter(Boolean);
    if (!parts.length) return;
    setItems([...items, ...parts.map((t) => ({ id: rid(), text: t, done: false, by: st.uid! }))]);
    setItemText('');
  };
  const addImage = async (camera: boolean) => { const p = await pickPhoto(camera, 1000, 0.55); if (p) setImage(p); };

  const rooms = st.places[placeId]?.rooms || [];
  const go = () => {
    if (!title.trim()) { setErr('Give the quest a name.'); return; }
    if (where === 'house' && !placeId) { setErr('Add a place first (Places tab), or pick another option.'); return; }
    const q: Quest = {
      id: rid(), title: title.trim(), details: details.trim(), kind, where,
      latitude: where === 'map' && preset.latitude != null ? preset.latitude : null,
      longitude: where === 'map' && preset.longitude != null ? preset.longitude : null,
      spot: where === 'map' ? preset.spot || null : null,
      houseOf: where === 'house' ? placeId : null, roomId: where === 'house' ? roomId : null,
      list: items.length ? items : null, image: image || null,
      by: st.uid!, for: forId, status: 'open', proof: null, denied: null, reviewer: null, doneAt: null, created: Date.now(),
    };
    onPlace(q, reward.trim());
  };
  const atSpot = where === 'map' && preset.latitude != null;
  return (
    <Sheet visible={visible} onClose={onClose} eyebrow="Quest drop" title="New quest" lead={preset.spot ? `At ${preset.spot}` : 'Write the mission, drop a pin, and share it.'}>
      <Label>Quest</Label>
      <Field value={title} onChangeText={setTitle} maxLength={48} placeholder="What needs doing?" />
      <View style={[s.row, { marginTop: 8, gap: 6 }]}>
        {KINDS.map((k) => <Chip key={k[0]} label={k[2]} icon={k[1]} on={kind === k[0]} onPress={() => { setKind(k[0]); setTitle(k[2]); setDetails(k[3]); }} />)}
      </View>
      <Label hint="optional">Quest details</Label>
      <Field value={details} onChangeText={setDetails} multiline maxLength={240} placeholder="Any extra info" />

      <Label hint="optional">Checklist</Label>
      {items.map((it) => (
        <View key={it.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.nav, padding: 8, marginBottom: 4 }}>
          <Text style={[s.body, { flex: 1 }]}>• {it.text}</Text>
          <Pressable onPress={() => setItems(items.filter((x) => x.id !== it.id))} hitSlop={8} style={{ padding: 4 }}><Icon name="close" size={14} color={C.mut} /></Pressable>
        </View>
      ))}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Field value={itemText} onChangeText={setItemText} onSubmitEditing={addItem} blurOnSubmit={false} returnKeyType="done" placeholder="Add item (e.g. milk, eggs)" style={{ flex: 1 }} />
        <Btn title="Add" onPress={addItem} />
      </View>

      <Label hint="optional">Photo (e.g. a shopping list)</Label>
      {image ? (
        <View>
          <Image source={{ uri: image }} style={{ width: '100%', height: 180 }} resizeMode="cover" />
          <Btn title="Remove photo" kind="bad" small style={{ marginTop: 6 }} onPress={() => setImage('')} />
        </View>
      ) : (
        <View style={s.row}>
          <Btn title="Take photo" style={{ flex: 1 }} onPress={() => addImage(true)} />
          <Btn title="Choose photo" style={{ flex: 1 }} onPress={() => addImage(false)} />
        </View>
      )}
      <Label>Who’s it for?</Label>
      <View style={[s.row, { gap: 6 }]}>
        {others.map((m) => <Chip key={m.id} label={m.name} on={forId === m.id} onPress={() => setFor(m.id)} />)}
        <Chip label="Anyone" on={forId === 'any'} onPress={() => setFor('any')} />
        <Chip label="Me" on={forId === st.uid} onPress={() => setFor(st.uid!)} />
      </View>
      <Label>Where</Label>
      <View style={[s.row, { gap: 6 }]}>
        <Chip label={preset.spot ? preset.spot : 'Map pin'} icon="pin" on={where === 'map'} onPress={() => setWhere('map')} />
        <Chip label="A place" icon="house" on={where === 'house'} onPress={() => setWhere('house')} />
        <Chip label="Anywhere" on={where === 'none'} onPress={() => setWhere('none')} />
      </View>
      {where === 'house' && (places.length ? (
        <>
          <Label>Which place</Label>
          <View style={[s.row, { gap: 6 }]}>
            {places.map((p) => <Chip key={p.id} label={p.name} on={placeId === p.id} onPress={() => { setPlaceId(p.id); setRoomId(null); }} />)}
          </View>
          <Label>Room</Label>
          <View style={[s.row, { gap: 6 }]}>
            <Chip label="Whole place" on={!roomId} onPress={() => setRoomId(null)} />
            {rooms.map((r) => <Chip key={r.id} label={r.name} on={roomId === r.id} onPress={() => setRoomId(r.id)} />)}
          </View>
        </>
      ) : <Text style={s.err}>No places yet — add one from the Places tab.</Text>)}
      <Label hint="optional">Reward</Label>
      <Field value={reward} onChangeText={setReward} placeholder="e.g. Movie night, your pick" maxLength={60} />
      <Text style={s.err}>{err}</Text>
      <Btn title={atSpot ? `Create quest at ${preset.spot || 'this spot'}` : where === 'map' ? 'Drop pin on map' : 'Create quest'} kind="pink" onPress={go} />
    </Sheet>
  );
}

/* ---------- photo / video proof (quests and reward delivery) ---------- */
export function ProofSheet({ visible, title, eyebrow, lead, submitLabel, onSubmit, onClose }: {
  visible: boolean; title: string; eyebrow: string; lead: string; submitLabel: string;
  onSubmit: (img: string, video: PickedVideo | null, note: string) => Promise<void>; onClose: () => void;
}) {
  const [img, setImg] = useState('');
  const [video, setVideo] = useState<PickedVideo | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => { if (visible) { setImg(''); setVideo(null); setNote(''); setErr(''); } }, [visible]);
  const vid = async (camera: boolean) => {
    setErr('');
    try { const v = await pickVideo(camera); if (v) { setVideo(v); setImg(''); } } catch (e) { setErr((e as Error).message); }
  };
  return (
    <Sheet visible={visible} onClose={() => !busy && onClose()} eyebrow={eyebrow} title={title} lead={lead}>
      <Label hint="optional">Photo</Label>
      <View style={s.row}>
        <Btn title="Take photo" kind="pink" style={{ flex: 1 }} onPress={async () => { const p = await pickPhoto(true); if (p) { setImg(p); setVideo(null); } }} />
        <Btn title="Gallery" style={{ flex: 1 }} onPress={async () => { const p = await pickPhoto(false); if (p) { setImg(p); setVideo(null); } }} />
      </View>
      <Label hint="optional · up to 15 s">Video</Label>
      <View style={s.row}>
        <Btn title="Record video" style={{ flex: 1 }} onPress={() => vid(true)} />
        <Btn title="Pick video" style={{ flex: 1 }} onPress={() => vid(false)} />
      </View>
      {img ? <Image source={{ uri: img }} style={{ width: '100%', height: 220, marginTop: 10 }} resizeMode="cover" /> : null}
      {video ? <Text style={[s.body, { marginTop: 10, color: C.ok }]}>🎬 Video ready · {video.mb.toFixed(1)} MB{video.seconds ? ` · ${video.seconds}s` : ''}</Text> : null}
      <Label hint="optional">Note</Label>
      <Field value={note} onChangeText={setNote} multiline maxLength={200} placeholder="Ran 6.2 miles, felt great" />
      <Text style={s.err}>{err}</Text>
      <Btn title={busy ? (video ? 'Uploading video…' : 'Sending…') : submitLabel} kind="pink" disabled={busy} onPress={async () => {
        setBusy(true);
        try { await onSubmit(img, video, note.trim()); onClose(); } catch { setErr('Upload failed. Check your connection and try again.'); }
        setBusy(false);
      }} />
    </Sheet>
  );
}

/* ---------- reward ---------- */
export function RewardDialog({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const st = useStore();
  const others = Object.values(st.members).filter((m) => m.id !== st.uid);
  const open = Object.values(st.quests).filter((q) => q.status !== 'done').sort((a, b) => b.created - a.created);
  const [text, setText] = useState('');
  const [forId, setFor] = useState('any');
  const [picked, setPicked] = useState<string[]>([]);
  const [err, setErr] = useState('');
  useEffect(() => { if (visible) { setText(''); setFor(others[0]?.id || 'any'); setPicked([]); setErr(''); } }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Sheet visible={visible} onClose={onClose} eyebrow="Rewards" title="Set a reward"
      lead="Pick one or more quests. Whoever completes them can claim it, and you mark it given.">
      <Label>Reward</Label>
      <Field value={text} onChangeText={setText} placeholder="e.g. Breakfast in bed" maxLength={60} />
      <Label>For</Label>
      <View style={[s.row, { gap: 6 }]}>
        {others.map((m) => <Chip key={m.id} label={m.name} on={forId === m.id} onPress={() => setFor(m.id)} />)}
        <Chip label="Anyone" on={forId === 'any'} onPress={() => setFor('any')} />
      </View>
      <Label>Quests to complete</Label>
      {open.length ? open.map((q) => {
        const on = picked.includes(q.id);
        return (
          <View key={q.id} style={[row.item, { minHeight: 52 }]}>
            <Switch value={on} onValueChange={(v) => setPicked(v ? [...picked, q.id] : picked.filter((x) => x !== q.id))} trackColor={{ true: C.pink, false: C.line }} thumbColor="#fff" />
            <Text style={[s.body, { flex: 1 }]}>{q.title} <Text style={s.mut}>→ {st.name(q.for)}</Text></Text>
          </View>
        );
      }) : <Text style={s.err}>Create a quest first.</Text>}
      <Text style={s.err}>{err}</Text>
      <Btn title="Save reward" kind="pink" onPress={async () => {
        if (!text.trim() || !picked.length) { setErr('Type a reward and pick at least one quest.'); return; }
        const r: Reward = { id: rid(), text: text.trim(), quests: picked, by: st.uid!, for: forId, claimed: false, claimedBy: null, status: 'open', created: Date.now() };
        await st.addReward(r); onClose(); st.showToast('Reward set');
      }} />
    </Sheet>
  );
}

/* ---------- room ---------- */
export function RoomDialog({ room, isNew, onSave, onDelete, onClose }: {
  room: Room | null; isNew: boolean; onSave: (r: Room) => void; onDelete: (id: string) => void; onClose: () => void;
}) {
  const [n, setN] = useState('');
  useEffect(() => setN(room?.name || ''), [room?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!room) return null;
  return (
    <Sheet visible={!!room} onClose={onClose} eyebrow="Floor plan" title={isNew ? 'Name this room' : 'Edit room'}>
      <Label>Room name</Label>
      <Field value={n} onChangeText={setN} placeholder="Kitchen" maxLength={20} />
      <View style={[s.row, { marginTop: 8, gap: 6 }]}>{ROOM_NAMES.map((r) => <Chip key={r} label={r} on={n === r} onPress={() => setN(r)} />)}</View>
      <View style={[s.row, { marginTop: 16 }]}>
        <Btn title="Save room" kind="pink" style={{ flex: 1 }} onPress={() => onSave({ ...room, name: n.trim() || 'Room' })} />
        {isNew ? <Btn title="Cancel" onPress={onClose} /> : <Btn title="Delete" kind="bad" onPress={() => onDelete(room.id)} />}
      </View>
    </Sheet>
  );
}

/* ---------- new place ---------- */
export const PLACE_KINDS: [PlaceKind, string, string][] = [['home', 'Home', 'house'], ['work', 'Work', 'key'], ['gym', 'Gym', 'dumbbell'], ['school', 'School', 'list'], ['other', 'Other', 'pin']];
export function PlaceDialog({ visible, onClose, onNext }: { visible: boolean; onClose: () => void; onNext: (name: string, kind: PlaceKind, joinIt: boolean) => void }) {
  const [name, setName] = useState('');
  const [kind, setKind] = useState<PlaceKind>('home');
  const [joinIt, setJoin] = useState(true);
  useEffect(() => { if (visible) { setName(''); setKind('home'); setJoin(true); } }, [visible]);
  return (
    <Sheet visible={visible} onClose={onClose} eyebrow="Places" title="Add a place"
      lead="Homes, work, the gym — anywhere with a border. Others in the group can join it.">
      <Label>Type</Label>
      <View style={[s.row, { gap: 6 }]}>
        {PLACE_KINDS.map(([k, l, i]) => <Chip key={k} label={l} icon={i} on={kind === k} onPress={() => { setKind(k); if (!name || PLACE_KINDS.some((x) => x[1] === name)) setName(l); }} />)}
      </View>
      <Label>Name</Label>
      <Field value={name} onChangeText={setName} placeholder="e.g. Mom’s house" maxLength={24} />
      <View style={[s.row, { alignItems: 'center', marginTop: 14, flexWrap: 'nowrap' }]}>
        <Switch value={joinIt} onValueChange={setJoin} trackColor={{ true: C.pink, false: C.line }} thumbColor="#fff" />
        <Text style={[s.body, { flex: 1 }]}>I live / belong here</Text>
      </View>
      <Btn title="Next: tap it on the map" kind="pink" style={{ marginTop: 16 }} onPress={() => onNext(name.trim() || PLACE_KINDS.find((x) => x[0] === kind)![1], kind, joinIt)} />
    </Sheet>
  );
}

const row = {
  item: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 12, backgroundColor: C.nav, borderLeftWidth: 4, borderLeftColor: C.pink, padding: 10, marginBottom: 8, minHeight: 58 },
  ic: { width: 40, height: 40, backgroundColor: C.deep, alignItems: 'center' as const, justifyContent: 'center' as const },
  t: { fontFamily: F.condB, fontSize: 18, color: C.ink },
};
export { row as rowStyles };
