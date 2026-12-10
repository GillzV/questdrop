import React, { useState } from 'react';
import { Pressable, Switch, Text, TextInput, View } from 'react-native';
import { Btn, Card, Chip, Field, Label, Screen, s } from './ui';
import { C, F } from './theme';
import { Icon } from './Icon';
import { useStore } from './store';
import { rid } from './api';
import type { Checklist } from './types';

const TEMPLATES: [string, string[]][] = [
  ['Groceries', ['Milk', 'Eggs', 'Bread', 'Chicken', 'Rice', 'Fruit', 'Vegetables']],
  ['Packing', ['Charger', 'Toothbrush', 'Clothes', 'Shoes', 'ID / wallet']],
  ['Cleaning', ['Dishes', 'Vacuum', 'Laundry', 'Take out trash', 'Wipe counters']],
  ['Blank', []],
];

function ListView({ list, onBack }: { list: Checklist; onBack: () => void }) {
  const st = useStore();
  const [text, setText] = useState('');
  const [sure, setSure] = useState(false);
  const save = (items: Checklist['items']) => st.saveList({ ...list, items });
  const add = () => {
    const t = text.trim();
    if (!t) return;
    save([...list.items, ...t.split(/\n|,/).map((x) => x.trim()).filter(Boolean).map((x) => ({ id: rid(), text: x, done: false, by: st.uid! }))]);
    setText('');
  };
  const todo = list.items.filter((i) => !i.done), done = list.items.filter((i) => i.done);
  const row = (i: Checklist['items'][number]) => (
    <View key={i.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.nav, padding: 10, marginBottom: 6, minHeight: 52 }}>
      <Pressable onPress={() => save(list.items.map((x) => (x.id === i.id ? { ...x, done: !x.done } : x)))} accessibilityLabel={i.done ? 'Uncheck' : 'Check'}
        style={{ width: 30, height: 30, borderWidth: 2, borderColor: C.pink, backgroundColor: i.done ? C.pink : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
        {i.done ? <Icon name="check" size={18} color={C.deep} stroke={3} /> : null}
      </Pressable>
      <Text style={[s.body, { flex: 1 }, i.done && { color: C.mut, textDecorationLine: 'line-through' }]}>{i.text}</Text>
      <Pressable onPress={() => save(list.items.filter((x) => x.id !== i.id))} style={{ padding: 8 }} accessibilityLabel="Remove item"><Icon name="close" size={16} color={C.mut} /></Pressable>
    </View>
  );
  return (
    <Screen title={list.title} onBack={onBack} right={<Text style={s.mut}>{list.private ? 'Just you' : 'Shared'}</Text>}>
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
        <TextInput value={text} onChangeText={setText} onSubmitEditing={add} placeholder="Add item (or several, comma separated)" placeholderTextColor="#6f76a0"
          style={[s.input, { flex: 1 }]} returnKeyType="done" blurOnSubmit={false} />
        <Btn title="Add" kind="pink" onPress={add} />
      </View>
      {todo.map(row)}
      {!list.items.length ? <Text style={[s.mut, { textAlign: 'center', padding: 16 }]}>Empty list. Add something above.</Text> : null}
      {done.length ? <><Text style={s.sec}>DONE ({done.length})</Text>{done.map(row)}</> : null}
      <View style={[s.row, { marginTop: 16 }]}>
        {done.length ? <Btn title="Clear done" onPress={() => save(todo)} /> : null}
        {done.length ? <Btn title="Uncheck all" onPress={() => save(list.items.map((x) => ({ ...x, done: false })))} /> : null}
        {list.createdBy === st.uid || st.meta?.owner === st.uid ? (
          <Btn kind="bad" title={sure ? 'Tap again' : 'Delete list'} onPress={() => { if (!sure) { setSure(true); return; } st.deleteList(list.id); onBack(); }} />
        ) : null}
      </View>
    </Screen>
  );
}

export function ListsScreen({ onBack }: { onBack: () => void }) {
  const st = useStore();
  const [open, setOpen] = useState<string | null>(null);
  const [making, setMaking] = useState(false);
  const [title, setTitle] = useState('');
  const [tpl, setTpl] = useState(0);
  const [priv, setPriv] = useState(false);
  const lists = Object.values(st.lists).sort((a, b) => b.created - a.created);
  if (open && st.lists[open]) return <ListView list={st.lists[open]} onBack={() => setOpen(null)} />;

  return (
    <Screen title="Checklists" onBack={onBack}>
      {making ? (
        <Card>
          <Label>Start from</Label>
          <View style={[s.row, { gap: 6 }]}>{TEMPLATES.map(([n], i) => <Chip key={n} label={n} on={tpl === i} onPress={() => { setTpl(i); if (!title || TEMPLATES.some((t) => t[0] === title)) setTitle(n === 'Blank' ? '' : n); }} />)}</View>
          <Label>Name</Label>
          <Field value={title} onChangeText={setTitle} placeholder="e.g. Costco run" maxLength={30} />
          <View style={[s.row, { alignItems: 'center', marginTop: 12, flexWrap: 'nowrap' }]}>
            <Switch value={priv} onValueChange={setPriv} trackColor={{ true: C.pink, false: C.line }} thumbColor="#fff" />
            <Text style={[s.body, { flex: 1 }]}>{priv ? 'Just me — private' : 'Shared with the group — anyone can check items off'}</Text>
          </View>
          <View style={[s.row, { marginTop: 12 }]}>
            <Btn title="Create" kind="pink" style={{ flex: 1 }} onPress={async () => {
              const l: Checklist = { id: rid(), title: title.trim() || 'List', items: TEMPLATES[tpl][1].map((t) => ({ id: rid(), text: t, done: false, by: st.uid! })), private: priv, createdBy: st.uid!, created: Date.now() };
              await st.saveList(l); setMaking(false); setTitle(''); setOpen(l.id);
            }} />
            <Btn title="Cancel" onPress={() => setMaking(false)} />
          </View>
        </Card>
      ) : <Btn title="+ New checklist" kind="pink" onPress={() => setMaking(true)} style={{ marginBottom: 12 }} />}
      {lists.map((l) => {
        const d = l.items.filter((i) => i.done).length;
        return (
          <Pressable key={l.id} onPress={() => setOpen(l.id)} style={{ backgroundColor: C.nav, borderLeftWidth: 4, borderLeftColor: C.pink, padding: 12, marginBottom: 8 }}>
            <Text style={{ fontFamily: F.condB, fontSize: 20, color: C.ink }}>{l.title.toUpperCase()}</Text>
            <Text style={s.mut}>{d}/{l.items.length} done · {l.private ? 'just you' : 'shared'} · by {st.name(l.createdBy)}</Text>
            <View style={{ height: 6, backgroundColor: C.deep, marginTop: 8 }}><View style={{ height: 6, width: `${l.items.length ? (d / l.items.length) * 100 : 0}%`, backgroundColor: C.pink }} /></View>
          </Pressable>
        );
      })}
      {!lists.length && !making ? <Text style={[s.mut, { textAlign: 'center', padding: 20 }]}>No checklists yet. Grocery lists, packing lists, chores — share them or keep them private.</Text> : null}
    </Screen>
  );
}
