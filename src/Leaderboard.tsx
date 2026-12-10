import React from 'react';
import { Text, View } from 'react-native';
import { Avatar, s } from './ui';
import { C, F } from './theme';
import { useStore } from './store';
import type { Row } from './boards';

const MEDAL = ['#ffd36b', '#d7dbe8', '#e0a070'];

export function Leaderboard({ title, rows, empty }: { title: string; rows: Row[]; empty: string }) {
  const st = useStore();
  return (
    <View style={{ backgroundColor: C.nav, borderTopWidth: 3, borderTopColor: C.pink, padding: 12, marginBottom: 12 }}>
      <Text style={{ fontFamily: F.cond, fontSize: 20, color: C.ink, marginBottom: 8 }}>{title.toUpperCase()}</Text>
      {rows.length ? rows.map((r, i) => {
        const m = st.members[r.id];
        return (
          <View key={r.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
            <Text style={{ width: 26, fontFamily: F.cond, fontSize: 20, color: MEDAL[i] || C.mut, textAlign: 'center' }}>{i + 1}</Text>
            <Avatar color={m?.color} photo={m?.photo} name={m?.name} size={32} />
            <Text style={[s.body, { flex: 1 }, r.id === st.uid && { color: C.pink, fontFamily: F.bodyB }]} numberOfLines={1}>{st.name(r.id)}</Text>
            <Text style={{ fontFamily: F.condB, fontSize: 18, color: C.ink }}>{r.label}</Text>
          </View>
        );
      }) : <Text style={s.mut}>{empty}</Text>}
    </View>
  );
}
