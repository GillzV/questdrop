import React, { useEffect, useRef, useState } from 'react';
import { Animated, Modal, Pressable, Text, Vibration, View } from 'react-native';
import { useAudioPlayer, setAudioModeAsync } from 'expo-audio';
import { useStore } from './store';
import { C, F } from './theme';
import { Btn } from './ui';

const ALARM = require('../assets/alarm.wav');
const DING = require('../assets/ding.wav');

/** The full-screen takeover. Keyed by alert id so each alert mounts fresh (sound restarts). */
function Overlay({ kind, by, msg, onDone }: { kind: 'virus' | 'ping'; by: string; msg?: string | null; onDone: () => void }) {
  const st = useStore();
  const player = useAudioPlayer(kind === 'virus' ? ALARM : DING);
  const flash = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
    player.loop = true;
    player.volume = 1;
    player.play();
    Vibration.vibrate(kind === 'virus' ? [0, 700, 250, 700, 250] : [0, 400, 300], true);
    const anim = Animated.loop(Animated.sequence([
      Animated.timing(flash, { toValue: 1, duration: kind === 'virus' ? 260 : 600, useNativeDriver: false }),
      Animated.timing(flash, { toValue: 0, duration: kind === 'virus' ? 260 : 600, useNativeDriver: false }),
    ]));
    anim.start();
    const stop = () => { try { player.pause(); } catch { /* */ } Vibration.cancel(); anim.stop(); };
    // Virus auto-dismisses after 5s; ping waits for tap but gives up after 40s.
    const t = setTimeout(() => { stop(); onDone(); }, kind === 'virus' ? 5000 : 40000);
    return () => { clearTimeout(t); stop(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (kind === 'virus') {
    const bg = flash.interpolate({ inputRange: [0, 1], outputRange: ['#8a0000', '#e60000'] });
    return (
      <Animated.View style={{ flex: 1, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <Text style={{ fontSize: 72 }}>⚠️</Text>
        <Text style={{ fontFamily: F.cond, fontSize: 52, color: '#fff', textAlign: 'center', lineHeight: 54 }}>SYSTEM ALERT</Text>
        <Text style={{ fontFamily: F.cond, fontSize: 40, color: '#fff', textAlign: 'center', marginTop: 10 }}>YOU HAVE A VIRUS</Text>
        <Text style={{ fontFamily: F.body, fontSize: 17, color: '#ffd', textAlign: 'center', marginTop: 14 }}>Threat detected on this device.{'\n'}Do not turn off your phone.</Text>
        <Text style={{ fontFamily: F.body, fontSize: 13, color: '#ffb', marginTop: 24, letterSpacing: 2 }}>SCANNING…</Text>
      </Animated.View>
    );
  }
  const bg = flash.interpolate({ inputRange: [0, 1], outputRange: [C.nav, C.pink] });
  return (
    <Animated.View style={{ flex: 1, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <Text style={{ fontSize: 80 }}>👀</Text>
      <Text style={{ fontFamily: F.cond, fontSize: 52, color: '#fff', textAlign: 'center', lineHeight: 54 }}>LOOK AT{'\n'}YOUR PHONE</Text>
      <Text style={{ fontFamily: F.cond, fontSize: 30, color: '#fff', textAlign: 'center', marginTop: 14 }}>{(msg || (st.name(by) + ' needs you right now')).toUpperCase()}</Text>
      {msg ? <Text style={{ fontFamily: F.bodyB, fontSize: 16, color: C.deep, textAlign: 'center', marginTop: 8 }}>from {st.name(by)}</Text> : null}
      <Btn title="OK, I see it" kind="pink" style={{ marginTop: 28, minWidth: 200, backgroundColor: '#fff', borderColor: '#fff' }} onPress={onDone} />
    </Animated.View>
  );
}

export function AlertOverlay() {
  const st = useStore();
  const a = st.incomingAlert;
  return (
    <Modal visible={!!a} animationType="fade" transparent={false} statusBarTranslucent onRequestClose={() => { if (a?.kind !== 'virus') st.clearAlert(); }}>
      {a ? <Overlay key={a.id} kind={a.kind} by={a.by} msg={a.msg} onDone={st.clearAlert} /> : <View />}
    </Modal>
  );
}
