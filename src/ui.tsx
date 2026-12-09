import React, { useEffect, useRef } from 'react';
import {
  Animated, Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, TextInputProps, View, ViewStyle,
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
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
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
