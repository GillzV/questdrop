import React, { useRef, useState } from 'react';
import { Pressable, Text } from 'react-native';
import { C, F } from './theme';
import { s } from './ui';
import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from 'expo-speech-recognition';

// Reusable tap-to-talk button. Calls onPhrase(text) as each spoken phrase finalizes.
export function MicButton({ onPhrase, label, sub }: { onPhrase: (text: string) => void; label?: string; sub?: string }) {
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const [err, setErr] = useState('');
  const on = useRef(false);

  useSpeechRecognitionEvent('result', (e: any) => {
    if (!on.current) return;
    const t = e.results?.[0]?.transcript ?? '';
    if (!t) return;
    if (e.isFinal) { onPhrase(t); setInterim(''); } else setInterim(t);
  });
  useSpeechRecognitionEvent('end', () => { if (on.current) { on.current = false; setListening(false); setInterim(''); } });
  useSpeechRecognitionEvent('error', (e: any) => { if (on.current) { on.current = false; setListening(false); setInterim(''); setErr(e?.message || 'Mic stopped — try again or type.'); } });

  const toggle = async () => {
    if (listening) { try { ExpoSpeechRecognitionModule.stop(); } catch {} on.current = false; setListening(false); return; }
    setErr('');
    try {
      const perm = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if (!perm.granted) { setErr('Microphone permission is needed to talk. You can still type.'); return; }
      on.current = true; setListening(true); setInterim('');
      ExpoSpeechRecognitionModule.start({ lang: 'en-US', interimResults: true, continuous: true, addsPunctuation: true });
    } catch { setErr('Voice input isn’t available on this build — type instead.'); on.current = false; setListening(false); }
  };

  return (
    <>
      <Pressable onPress={toggle} style={{ backgroundColor: listening ? C.bad : C.nav, borderWidth: 1, borderColor: listening ? C.bad : C.line, paddingVertical: 13, alignItems: 'center' }}>
        <Text style={{ color: C.ink, fontFamily: F.condB, fontSize: 17 }}>{listening ? '●  Listening… tap to stop' : (label || '🎤  Tap to talk')}</Text>
        {listening && sub ? <Text style={[s.mut, { marginTop: 2 }]}>{sub}</Text> : null}
      </Pressable>
      {interim ? <Text style={[s.mut, { marginTop: 6, fontStyle: 'italic' }]}>“{interim}”…</Text> : null}
      {err ? <Text style={[s.mut, { marginTop: 6, color: C.bad }]}>{err}</Text> : null}
    </>
  );
}
