import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { Btn, Chip, Field, Label, Sheet, s } from './ui';
import { PLACE_KINDS } from './Dialogs';
import type { PlaceKind } from './types';

/** Asks for a name (and optionally a place type). Used to save drives/spots and to label locations. */
export function NameSheet({ visible, title, eyebrow, lead, initial, withKind, button, onSave, onClose }: {
  visible: boolean; title: string; eyebrow: string; lead?: string; initial?: string; withKind?: boolean; button: string;
  onSave: (name: string, kind: PlaceKind) => void; onClose: () => void;
}) {
  const [name, setName] = useState('');
  const [kind, setKind] = useState<PlaceKind>('other');
  useEffect(() => { if (visible) { setName(initial || ''); setKind('other'); } }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Sheet visible={visible} onClose={onClose} eyebrow={eyebrow} title={title} lead={lead}>
      {withKind ? (
        <>
          <Label>Type</Label>
          <View style={[s.row, { gap: 6 }]}>
            {PLACE_KINDS.map(([k, l, i]) => <Chip key={k} label={l} icon={i} on={kind === k} onPress={() => { setKind(k); if (!name || PLACE_KINDS.some((x) => x[1] === name)) setName(l); }} />)}
          </View>
        </>
      ) : null}
      <Label>Name</Label>
      <Field value={name} onChangeText={setName} placeholder={withKind ? 'e.g. My gym' : 'e.g. Sunset drive'} maxLength={30} autoFocus />
      {withKind ? <Text style={[s.mut, { marginTop: 6 }]}>This becomes a place for the whole group. Visits there will show this name.</Text> : null}
      <Btn title={button} kind="pink" style={{ marginTop: 14 }} onPress={() => { if (name.trim()) onSave(name.trim(), kind); }} />
    </Sheet>
  );
}
