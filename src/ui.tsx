import React, { useEffect, useRef, useState } from 'react';
import {
  Animated, Image, KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, TextInputProps, View, ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, COLORS, F } from './theme';
import { Icon } from './Icon';
import { useStore } from './store';

export function Btn({ title, onPress, kind = 'line', style, disabled, small }: {
  title: string; onPress: () => void; kind?: 'pink' | 'line' | 'ok' | 'bad'; style?: ViewStyle; disabled?: boolean; small?: boolean;
}) {
  const bg = kind === 'pink' ? C.pink : kind === 'ok' ? C.ok : 'transparent';
  const bc = kind === 'pink' ? C.pink : kind === 'ok' ? C.ok : kind === 'bad' ? C.bad : C.line;
  const fg = kind === 'pink' || kind === 'ok' ? C.deep : kind === 'bad' ? C.bad : C.ink;
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button"
      style={({ pressed }) => [s.btn, small && { minHeight: 38, paddingHorizontal: 12 }, { backgroundColor: bg, borderColor: bc, opacity: disabled ? 0.5 : pressed ? 0.75 : 1 }, style]}>
      <Text style={[s.btnT, small && { fontSize: 15 }, { color: fg }]}>{title}</Text>
    </Pressable>
  );
}

export const Label = ({ children, hint }: { children: string; hint?: string }) => (
  <Text style={s.label}>{children.toUpperCase()}{hint ? <Text style={s.labelHint}>  {hint}</Text> : null}</Text>
);

export const Field = (p: TextInputProps) => (
  <TextInput placeholderTextColor="#6f76a0" selectionColor={C.pink} {...p} style={[s.input, p.multiline && { minHeight: 84, textAlignVertical: 'top' }, p.style]} />
);

export function Chip({ label, icon, on, onPress }: { label: string; icon?: string; on?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[s.chip, on && s.chipOn]}>
      {icon ? <Icon name={icon} size={16} color={C.pink} /> : null}
      <Text style={s.chipT}>{label}</Text>
    </Pressable>
  );
}

export function Avatar({ color, photo, name, size = 44, square }: { color?: string; photo?: string; name?: string; size?: number; square?: boolean }) {
  const bg = color && COLORS.includes(color) ? color : C.pink;
  const r = square ? 0 : size / 2;
  if (photo && photo.startsWith('data:image')) {
    return <Image source={{ uri: photo }} style={{ width: size, height: size, borderRadius: r, borderWidth: square ? 0 : 3, borderColor: '#fff' }} />;
  }
  return (
    <View style={{ width: size, height: size, borderRadius: r, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', borderWidth: square ? 0 : 3, borderColor: '#fff' }}>
      <Text style={{ fontFamily: F.cond, fontSize: size * 0.5, color: C.deep }}>{(name || '?')[0].toUpperCase()}</Text>
    </View>
  );
}

/** Bottom sheet dialog in the "QUEST DROP" form style. */
export function Sheet({ visible, onClose, eyebrow, title, lead, children, locked }: {
  visible: boolean; onClose: () => void; eyebrow?: string; title: string; lead?: string; children: React.ReactNode; locked?: boolean;
}) {
  const ins = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={() => { if (!locked) onClose(); }} statusBarTranslucent>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <Pressable style={s.backdrop} onPress={() => { if (!locked) onClose(); }} />
        <View style={[s.sheet, { paddingBottom: ins.bottom + 18 }]}>
          {!locked && (
            <Pressable onPress={onClose} style={s.x} accessibilityLabel="Close"><Icon name="close" size={20} /></Pressable>
          )}
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 18, paddingTop: 16 }}>
            {eyebrow ? <Text style={s.eyebrow}>{eyebrow.toUpperCase()}</Text> : null}
            <Text style={s.h2}>{title.toUpperCase()}</Text>
            {lead ? <Text style={s.lead}>{lead}</Text> : null}
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
      {/* Toast also rendered here so confirmations show ABOVE the open sheet, not behind it */}
      <Toast />
    </Modal>
  );
}

export function Toast() {
  const { toast } = useStore();
  const op = useRef(new Animated.Value(0)).current;
  const ins = useSafeAreaInsets();
  useEffect(() => {
    if (!toast) return;
    op.setValue(0);
    Animated.sequence([
      Animated.timing(op, { toValue: 1, duration: 160, useNativeDriver: true }),
      Animated.delay(2300),
      Animated.timing(op, { toValue: 0, duration: 250, useNativeDriver: true }),
    ]).start();
  }, [toast, op]);
  if (!toast) return null;
  return (
    <Animated.View pointerEvents="none" style={[s.toast, { top: ins.top + 76, opacity: op }]}>
      <Text style={s.toastT}>{toast.text}</Text>
    </Animated.View>
  );
}

export const s = StyleSheet.create({
  btn: { minHeight: 46, paddingHorizontal: 16, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  btnT: { fontFamily: F.condB, fontSize: 17, letterSpacing: 0.4, textTransform: 'uppercase' },
  label: { fontFamily: F.cond, fontSize: 15, letterSpacing: 1, color: '#dfe2f5', marginTop: 16, marginBottom: 6 },
  labelHint: { fontFamily: F.bodyB, fontSize: 13, letterSpacing: 0, color: C.mut },
  input: { minHeight: 48, backgroundColor: C.nav, borderWidth: 1, borderColor: C.line, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16, color: C.ink, fontFamily: F.body },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 10, backgroundColor: C.nav, borderWidth: 1, borderColor: C.line },
  chipOn: { borderColor: C.pink, backgroundColor: '#3a2a48' },
  chipT: { color: C.ink, fontFamily: F.bodyM, fontSize: 15 },
  backdrop: { flex: 1, backgroundColor: '#0b0d18cc' },
  sheet: { maxHeight: '92%', backgroundColor: C.nav2, borderTopWidth: 4, borderTopColor: C.pink },
  x: { position: 'absolute', right: 12, top: 12, width: 40, height: 40, backgroundColor: C.deep, alignItems: 'center', justifyContent: 'center', zIndex: 2 },
  eyebrow: { fontFamily: F.cond, fontSize: 14, letterSpacing: 1.2, color: C.mut },
  h2: { fontFamily: F.cond, fontSize: 34, lineHeight: 36, color: C.ink, marginTop: 2, marginRight: 44 },
  lead: { color: C.mut, fontFamily: F.body, fontSize: 16, marginTop: 4, marginBottom: 6 },
  err: { color: C.bad, fontFamily: F.body, fontSize: 15, marginTop: 8, minHeight: 20 },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  toast: { position: 'absolute', alignSelf: 'center', backgroundColor: '#fff', paddingHorizontal: 16, paddingVertical: 10, maxWidth: '90%', zIndex: 100, elevation: 20 },
  toastT: { color: C.deep, fontFamily: F.bodyB, fontSize: 15, textAlign: 'center' },
  sec: { fontFamily: F.cond, fontSize: 16, color: C.mut, marginTop: 16, marginBottom: 8 },
  body: { color: C.ink, fontFamily: F.body, fontSize: 16 },
  mut: { color: C.mut, fontFamily: F.body, fontSize: 14 },
});

/** Full-screen page with a title bar and back button. */
export function Screen({ title, onBack, right, children, scroll = true }: {
  title: string; onBack: () => void; right?: React.ReactNode; children: React.ReactNode; scroll?: boolean;
}) {
  const ins = useSafeAreaInsets();
  return (
    <View style={[s2.screen, { paddingTop: ins.top + 8 }]}>
      <View style={s2.screenBar}>
        <Pressable onPress={onBack} style={s2.back} accessibilityLabel="Back"><Text style={s2.backT}>‹</Text></Pressable>
        <Text style={s2.screenTitle} numberOfLines={1}>{title.toUpperCase()}</Text>
        {right}
      </View>
      {scroll ? (
        <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
          <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" contentContainerStyle={{ padding: 14, paddingBottom: ins.bottom + 30 }}>{children}</ScrollView>
        </KeyboardAvoidingView>
      ) : <View style={{ flex: 1, paddingBottom: ins.bottom }}>{children}</View>}
    </View>
  );
}

export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <View style={s2.seg}>
      {options.map(([k, l]) => (
        <Pressable key={k} onPress={() => onChange(k)} style={[s2.segB, value === k && s2.segOn]}>
          <Text style={[s2.segT, value === k && { color: C.deep }]}>{l.toUpperCase()}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function Stepper({ value, onChange, step = 1, min = 0, width = 64 }: { value: number; onChange: (n: number) => void; step?: number; min?: number; width?: number }) {
  // Keep a local text buffer so you can type decimals ("2.5") without the "." being
  // eaten mid-entry. Only resync the text when the value changes from outside (buttons).
  const [txt, setTxt] = useState(String(value));
  useEffect(() => { if (parseFloat(txt.replace(',', '.')) !== value) setTxt(String(value)); }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <View style={s2.stepper}>
      <Pressable style={s2.stepB} onPress={() => onChange(Math.max(min, Math.round((value - step) * 100) / 100))} accessibilityLabel="Decrease"><Text style={s2.stepT}>−</Text></Pressable>
      <TextInput keyboardType="decimal-pad" value={txt} onChangeText={(t) => { setTxt(t); const n = parseFloat(t.replace(',', '.')); if (!isNaN(n)) onChange(n); }}
        style={[s2.stepIn, { width }]} selectTextOnFocus />
      <Pressable style={s2.stepB} onPress={() => onChange(Math.round((value + step) * 100) / 100)} accessibilityLabel="Increase"><Text style={s2.stepT}>+</Text></Pressable>
    </View>
  );
}

export const Card = ({ children, style }: { children: React.ReactNode; style?: ViewStyle }) => <View style={[s2.card, style]}>{children}</View>;

const s2 = StyleSheet.create({
  screen: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: C.bg, zIndex: 35, elevation: 28 },
  screenBar: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingBottom: 8, borderBottomWidth: 3, borderBottomColor: C.pink },
  back: { width: 44, height: 44, backgroundColor: C.nav, alignItems: 'center', justifyContent: 'center' },
  backT: { color: C.ink, fontSize: 30, lineHeight: 32, fontFamily: F.condB },
  screenTitle: { flex: 1, fontFamily: F.cond, fontSize: 26, color: C.ink },
  seg: { flexDirection: 'row', backgroundColor: C.nav, padding: 3, gap: 3, marginBottom: 12 },
  segB: { flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: C.pink },
  segT: { fontFamily: F.condB, fontSize: 15, color: C.mut },
  stepper: { flexDirection: 'row', alignItems: 'center' },
  stepB: { width: 40, height: 44, backgroundColor: C.deep, alignItems: 'center', justifyContent: 'center' },
  stepT: { color: C.pink, fontSize: 24, fontFamily: F.condB },
  stepIn: { height: 44, backgroundColor: C.nav, color: C.ink, textAlign: 'center', fontFamily: F.condB, fontSize: 20, borderWidth: 1, borderColor: C.line },
  card: { backgroundColor: C.nav, borderLeftWidth: 4, borderLeftColor: C.pink, padding: 12, marginBottom: 10 },
});

/** Tap-to-enlarge image viewer. */
export function Lightbox({ uri, onClose }: { uri: string | null; onClose: () => void }) {
  return (
    <Modal visible={!!uri} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable onPress={onClose} style={{ flex: 1, backgroundColor: '#000000ee', alignItems: 'center', justifyContent: 'center' }}>
        {uri ? <Image source={{ uri }} style={{ width: '96%', height: '82%' }} resizeMode="contain" /> : null}
        <Text style={{ color: '#fff', marginTop: 14, fontFamily: F.bodyB }}>Tap anywhere to close</Text>
      </Pressable>
    </Modal>
  );
}
