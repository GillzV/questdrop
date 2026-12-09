import React, { useEffect, useState } from 'react';
import { Image, Pressable, Share, Switch, Text, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Btn, Chip, Field, Label, Sheet, Avatar, s } from './ui';
import { C, COLORS, F } from './theme';
import { Icon } from './Icon';
import { useStore } from './store';
import { KINDS, kindOf, ROOM_NAMES } from './kinds';
import { pickPhoto } from './photo';
import { rid } from './api';
import type { Quest, Reward, Room, Where } from './types';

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
        <Btn title="Choose photo" onPress={async () => { const p = await pickPhoto(false, 128, 0.7); if (p) setPhoto(p); }} />
        {photo ? <Btn title="Remove" kind="bad" onPress={() => setPhoto('')} /> : null}
      </View>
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
    try { const c = await st.createGroup(gname.trim()); onClose(); st.showToast('Group created — code ' + c); }
    catch { setErr('Couldn’t create the group. Try again.'); }
    setBusy(false);
  };

  if (step === 'create') {
    return (
      <Sheet visible={visible} onClose={onClose} locked={locked} eyebrow="New group" title="Name your group">
        <Label>Group name</Label>
        <Field value={gname} onChangeText={setGname} placeholder="e.g. Gil & Jess" maxLength={28} autoFocus />
        <Text style={s.err}>{err}</Text>
        <Btn title="Create & get code" kind="pink" onPress={create} disabled={busy} />
        <Btn title="Back" onPress={() => { setStep('menu'); setErr(''); }} style={{ marginTop: 8 }} />
      </Sheet>
    );
  }
  return (
    <Sheet visible={visible} onClose={onClose} locked={locked} eyebrow="Your circle" title="Start or join"
      lead="Groups are private. Nobody gets in without the 6-character invite code.">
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
          <View style={{ flex: 1 }}><Text style={row.t}>{g.name.toUpperCase()}</Text><Text style={s.mut}>Code {g.code}{g.code === st.code ? ' · current' : ''}</Text></View>
        </Pressable>
      ))}
    </Sheet>
  );
}

/* ---------- group / invite ---------- */
export function GroupDialog({ visible, onClose, onStart }: { visible: boolean; onClose: () => void; onStart: () => void }) {
  const st = useStore();
  const [sure, setSure] = useState<string | null>(null);
  const isOwner = st.meta?.owner === st.uid;
  const msg = `Join my group "${st.meta?.name || ''}" on Quest Drop. Invite code: ${st.code}`;
  return (
    <Sheet visible={visible} onClose={() => { setSure(null); onClose(); }} eyebrow="Invite code" title={st.meta?.name || 'Group'}
      lead="Share this code. Only people who enter it can join.">
      <Text style={{ fontFamily: F.cond, fontSize: 54, letterSpacing: 10, textAlign: 'center', color: C.pink, backgroundColor: C.nav, paddingVertical: 14, marginVertical: 10 }}>{st.code}</Text>
      <View style={s.row}>
        <Btn title="Share invite" kind="pink" style={{ flex: 1 }} onPress={() => Share.share({ message: msg })} />
        <Btn title="Copy" onPress={async () => { await Clipboard.setStringAsync(st.code || ''); st.showToast('Code copied'); }} />
      </View>
      <Label>{`Members (${Object.keys(st.members).length})`}</Label>
      {Object.values(st.members).map((m) => (
        <View key={m.id} style={[row.item, { borderLeftColor: m.color }]}>
          <Avatar color={m.color} photo={m.photo} name={m.name} size={34} />
          <Text style={[s.body, { flex: 1 }]}>{m.name}{m.id === st.meta?.owner ? ' · owner' : ''}{m.id === st.uid ? ' (you)' : ''}</Text>
          {isOwner && m.id !== st.uid ? (
            <Btn small kind="bad" title={sure === m.id ? 'Sure?' : 'Remove'} onPress={() => {
              if (sure !== m.id) { setSure(m.id); return; }
              st.removeMember(m.id); setSure(null); st.showToast(m.name + ' removed — they can’t rejoin');
            }} />
          ) : null}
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
export type QuestPreset = { where?: Where; houseOf?: string; roomId?: string | null };
export function NewQuestDialog({ visible, onClose, preset, onPlace }: {
  visible: boolean; onClose: () => void; preset: QuestPreset; onPlace: (q: Quest, reward: string) => void;
}) {
  const st = useStore();
  const others = Object.values(st.members).filter((m) => m.id !== st.uid);
  const houses = Object.values(st.members).filter((m) => m.house);
  const [kind, setKind] = useState('cardio');
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [forId, setFor] = useState('any');
  const [where, setWhere] = useState<Where>('map');
  const [houseOf, setHouseOf] = useState<string>('');
  const [roomId, setRoomId] = useState<string | null>(null);
  const [reward, setReward] = useState('');
  const [err, setErr] = useState('');
  useEffect(() => {
    if (!visible) return;
    const k = kindOf('cardio');
    setKind(k[0]); setTitle(k[2]); setDetails(k[3]); setFor(others[0]?.id || 'any');
    setWhere(preset.where || 'map'); setHouseOf(preset.houseOf || (houses.find((h) => h.id === st.uid) || houses[0])?.id || '');
    setRoomId(preset.roomId ?? null); setReward(''); setErr('');
  }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps

  const rooms = st.members[houseOf]?.house?.rooms || [];
  const go = () => {
    if (!title.trim()) { setErr('Give the quest a name.'); return; }
    if (where === 'house' && !houseOf) { setErr('No house set yet — set yours from the House tab, or pick another place.'); return; }
    const q: Quest = {
      id: rid(), title: title.trim(), details: details.trim(), kind, where, latitude: null, longitude: null,
      houseOf: where === 'house' ? houseOf : null, roomId: where === 'house' ? roomId : null,
      by: st.uid!, for: forId, status: 'open', proof: null, denied: null, reviewer: null, created: Date.now(),
    };
    onPlace(q, reward.trim());
  };
  return (
    <Sheet visible={visible} onClose={onClose} eyebrow="Quest drop" title="New quest" lead="Write the mission, drop a pin, and share it.">
      <Label>Quest</Label>
      <Field value={title} onChangeText={setTitle} maxLength={48} />
      <View style={[s.row, { marginTop: 8, gap: 6 }]}>
        {KINDS.map((k) => (
          <Chip key={k[0]} label={k[2]} icon={k[1]} on={kind === k[0]} onPress={() => { setKind(k[0]); setTitle(k[2]); setDetails(k[3]); }} />
        ))}
      </View>
      <Label>Quest details</Label>
      <Field value={details} onChangeText={setDetails} multiline maxLength={240} />
      <Label>Who’s it for?</Label>
      <View style={[s.row, { gap: 6 }]}>
        {others.map((m) => <Chip key={m.id} label={m.name} on={forId === m.id} onPress={() => setFor(m.id)} />)}
        <Chip label="Anyone" on={forId === 'any'} onPress={() => setFor('any')} />
        <Chip label="Me" on={forId === st.uid} onPress={() => setFor(st.uid!)} />
      </View>
      <Label>Where</Label>
      <View style={[s.row, { gap: 6 }]}>
        <Chip label="Map pin" icon="pin" on={where === 'map'} onPress={() => setWhere('map')} />
        <Chip label="House" icon="house" on={where === 'house'} onPress={() => setWhere('house')} />
        <Chip label="Anywhere" on={where === 'none'} onPress={() => setWhere('none')} />
      </View>
      {where === 'house' && (houses.length ? (
        <>
          <Label>Whose house</Label>
          <View style={[s.row, { gap: 6 }]}>
            {houses.map((h) => <Chip key={h.id} label={h.id === st.uid ? 'My house' : h.name + '’s house'} on={houseOf === h.id} onPress={() => { setHouseOf(h.id); setRoomId(null); }} />)}
          </View>
          <Label>Room</Label>
          <View style={[s.row, { gap: 6 }]}>
            <Chip label="Whole house" on={!roomId} onPress={() => setRoomId(null)} />
            {rooms.map((r) => <Chip key={r.id} label={r.name} on={roomId === r.id} onPress={() => setRoomId(r.id)} />)}
          </View>
        </>
      ) : <Text style={s.err}>No one has set a house yet — set yours from the House tab.</Text>)}
      <Label hint="optional">Reward</Label>
      <Field value={reward} onChangeText={setReward} placeholder="e.g. Movie night, your pick" maxLength={60} />
      <Text style={s.err}>{err}</Text>
      <Btn title={where === 'map' ? 'Drop pin on map' : 'Create quest'} kind="pink" onPress={go} />
    </Sheet>
  );
}

/* ---------- proof ---------- */
export function ProofDialog({ quest, onClose }: { quest: Quest | null; onClose: () => void }) {
  const st = useStore();
  const [img, setImg] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { setImg(''); setNote(''); }, [quest?.id]);
  if (!quest) return null;
  const reviewer = quest.by === st.uid ? 'Someone else in the group' : st.name(quest.by);
  return (
    <Sheet visible={!!quest} onClose={onClose} eyebrow="Submit quest" title={quest.title}
      lead={`Add a photo as proof, or just submit. ${reviewer} will approve or deny it.`}>
      <Label hint="optional">Proof photo</Label>
      <View style={s.row}>
        <Btn title="Take photo" kind="pink" style={{ flex: 1 }} onPress={async () => { const p = await pickPhoto(true); if (p) setImg(p); }} />
        <Btn title="From gallery" style={{ flex: 1 }} onPress={async () => { const p = await pickPhoto(false); if (p) setImg(p); }} />
      </View>
      {img ? <Image source={{ uri: img }} style={{ width: '100%', height: 220, marginTop: 10 }} resizeMode="cover" /> : null}
      <Label hint="optional">Note</Label>
      <Field value={note} onChangeText={setNote} multiline maxLength={200} placeholder="Ran 6.2 miles, felt great" />
      <Btn title="Submit for review" kind="pink" style={{ marginTop: 16 }} disabled={busy} onPress={async () => {
        setBusy(true); await st.submitProof(quest, img, note.trim()); setBusy(false); onClose(); st.showToast('Submitted — waiting for review');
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
      lead="Pick one or more quests. Once they’re all approved, the reward can be claimed.">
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
        const r: Reward = { id: rid(), text: text.trim(), quests: picked, by: st.uid!, for: forId, claimed: false, claimedBy: null, created: Date.now() };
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
    <Sheet visible={!!room} onClose={onClose} eyebrow="House plan" title={isNew ? 'Name this room' : 'Edit room'}>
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

const row = {
  item: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 12, backgroundColor: C.nav, borderLeftWidth: 4, borderLeftColor: C.pink, padding: 10, marginBottom: 8, minHeight: 58 },
  ic: { width: 40, height: 40, backgroundColor: C.deep, alignItems: 'center' as const, justifyContent: 'center' as const },
  t: { fontFamily: F.condB, fontSize: 18, color: C.ink },
};
export { row as rowStyles };
