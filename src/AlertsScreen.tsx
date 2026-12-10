import React, { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Avatar, Btn, Card, Chip, Field, Label, Screen, Sheet, s } from './ui';
import { C, F } from './theme';
import { useStore } from './store';
import type { Member } from './types';

function MemberRow({ m, right }: { m: Member; right: React.ReactNode }) {
  const st = useStore();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.nav, borderLeftWidth: 4, borderLeftColor: m.color || C.pink, padding: 10, marginBottom: 6 }}>
      <Avatar color={m.color} photo={m.photo} name={m.name} size={38} />
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: F.condB, fontSize: 18, color: C.ink }}>{m.name.toUpperCase()}{st.meta?.owner === m.id ? ' · OWNER' : (st.meta?.admins || []).includes(m.id) ? ' · ADMIN' : ''}</Text>
        {m.alertsOff ? <Text style={s.mut}>alerts off</Text> : null}
      </View>
      {right}
    </View>
  );
}

/** Sheet to pick a target and fire the owner-only prank. Unlocked by the secret code. */
export function TrollSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const st = useStore();
  const [code, setCode] = useState('');
  const [ok, setOk] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => { if (visible) { setCode(''); setOk(false); setErr(''); } }, [visible]);
  const others = Object.values(st.members).filter((m) => m.id !== st.uid);
  const hasCode = !!st.profile?.trollCode;
  const fire = async (to: string) => {
    const e = await st.sendAlert(to, 'virus');
    onClose();
    st.showToast(e || 'Sent 😈');
  };
  return (
    <Sheet visible={visible} onClose={onClose} eyebrow="Secret" title={ok ? 'Pick your target' : 'Enter code'}>
      {!hasCode ? (
        <Text style={s.err}>Set a secret code first (Alerts → Set code).</Text>
      ) : !ok ? (
        <>
          <Field value={code} onChangeText={setCode} placeholder="Secret code" secureTextEntry autoFocus
            style={{ fontFamily: F.cond, fontSize: 28, letterSpacing: 6, textAlign: 'center' }} />
          <Text style={s.err}>{err}</Text>
          <Btn title="Unlock" kind="pink" onPress={() => { if (code === st.profile!.trollCode) setOk(true); else setErr('Wrong code.'); }} />
        </>
      ) : (
        <View style={[s.row, { gap: 6 }]}>
          {others.map((m) => (
            <Pressable key={m.id} onPress={() => fire(m.id)} disabled={m.alertsOff} style={[s.chip, { paddingLeft: 4, opacity: m.alertsOff ? 0.4 : 1 }]}>
              <Avatar color={m.color} photo={m.photo} name={m.name} size={28} />
              <Text style={s.chipT}>{m.name}</Text>
            </Pressable>
          ))}
        </View>
      )}
    </Sheet>
  );
}

const PING_PRESETS = ['Where are you?', 'Call me', 'Come downstairs', 'Answer your phone', 'Come here', 'Text me back', 'Are you okay?'];
function PingSheet({ to, onClose }: { to: string | null; onClose: () => void }) {
  const st = useStore();
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (to) setMsg(''); }, [to]);
  if (!to) return null;
  const m = st.members[to];
  const send = async () => {
    setBusy(true);
    const e = await st.sendAlert(to, 'ping', msg.trim());
    setBusy(false);
    onClose();
    st.showToast(e || 'Ping sent \ud83d\udce3');
  };
  return (
    <Sheet visible={!!to} onClose={onClose} eyebrow="Ping" title={'Ping ' + (m?.name || '')}>
      <Label hint="optional">Message</Label>
      <Field value={msg} onChangeText={setMsg} placeholder="Leave blank for just the alarm" maxLength={120} multiline />
      <View style={[s.row, { gap: 6, marginTop: 8 }]}>
        {PING_PRESETS.map((x) => <Chip key={x} label={x} on={msg === x} onPress={() => setMsg(x)} />)}
      </View>
      <Btn title={busy ? 'Sending\u2026' : '\ud83d\udce3 Send ping'} kind="pink" style={{ marginTop: 16 }} disabled={busy} onPress={send} />
    </Sheet>
  );
}

export function AlertsScreen({ onBack }: { onBack: () => void }) {
  const st = useStore();
  const isOwner = st.meta?.owner === st.uid;
  const [sent, setSent] = useState<string | null>(null);
  const [pingTo, setPingTo] = useState<string | null>(null);
  const [codeOpen, setCodeOpen] = useState(false);
  const [code, setCode] = useState('');
  const [troll, setTroll] = useState(false);
  const others = Object.values(st.members).filter((m) => m.id !== st.uid);

  const ping = async (to: string) => {
    const e = await st.sendAlert(to, 'ping');
    if (e) { st.showToast(e); return; }
    setSent(to); setTimeout(() => setSent(null), 2500);
    st.showToast('Ping sent 📣');
  };

  return (
    <Screen title="Alerts" onBack={onBack}>
      <Card>
        <Text style={s.body}>Send a loud “look at your phone” to anyone in the group. It takes over their screen with an alarm, even if the app is closed — unless they’ve turned alerts off.</Text>
      </Card>
      <Label>Send a ping</Label>
      {others.length ? others.map((m) => (
        <MemberRow key={m.id} m={m} right={
          m.alertsOff ? <Text style={s.mut}>off</Text>
            : <Btn small kind={sent === m.id ? 'ok' : 'pink'} title={sent === m.id ? 'Sent ✓' : '📣 Ping'} onPress={() => ping(m.id)} />
        } />
      )) : <Text style={s.mut}>Nobody else in the group yet.</Text>}

      {isOwner ? (
        <>
          <Label>Secret</Label>
          <Card>
            <Text style={s.body}>{st.profile?.trollCode ? 'Your secret code is set. Long-press the group name on the map, type it, and pick someone.' : 'Set a secret code, then long-press the group name on the map and type it to fire.'}</Text>
            <View style={[s.row, { marginTop: 10 }]}>
              <Btn small title={st.profile?.trollCode ? 'Change code' : 'Set code'} onPress={() => { setCode(''); setCodeOpen(true); }} />
              {st.profile?.trollCode ? <Btn small kind="pink" title="Use it now" onPress={() => setTroll(true)} /> : null}
            </View>
          </Card>
        </>
      ) : null}

      <Sheet visible={codeOpen} onClose={() => setCodeOpen(false)} eyebrow="Secret" title="Set secret code">
        <Field value={code} onChangeText={setCode} placeholder="e.g. 1234 or a word" autoFocus maxLength={20}
          style={{ fontFamily: F.cond, fontSize: 26, letterSpacing: 4, textAlign: 'center' }} />
        <Btn title="Save code" kind="pink" style={{ marginTop: 12 }} onPress={() => { if (code.trim().length >= 3) { st.setTrollCode(code.trim()); setCodeOpen(false); st.showToast('Secret code saved'); } else st.showToast('Use at least 3 characters'); }} />
      </Sheet>
      <PingSheet to={pingTo} onClose={() => setPingTo(null)} />
      <TrollSheet visible={troll} onClose={() => setTroll(false)} />
    </Screen>
  );
}
