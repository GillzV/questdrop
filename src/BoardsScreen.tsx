import React, { useState } from 'react';
import { Text } from 'react-native';
import { Screen, Segmented, s } from './ui';
import { useStore } from './store';
import { currentWeightBoard, questBoard, weightLossBoard, weightLossPctBoard } from './boards';
import { Leaderboard } from './Leaderboard';
import { GymBoards } from './GymScreen';
import { DriveBoards } from './DrivesScreen';

function WeightBoards() {
  const st = useStore();
  const unit = st.profile?.unit === 'kg' ? 'kg' : 'lb';
  const anyShared = Object.values(st.members).some((m) => m.bodyLb != null);
  const hint = st.profile?.hideWeight
    ? 'Your weight is hidden. Turn it back on in the Weight tracker’s Setup to join.'
    : 'Log a weigh-in in the Weight tracker to appear here.';
  return (
    <>
      <Leaderboard title="Most weight lost" rows={weightLossBoard(st.members, unit)} empty={hint} />
      <Leaderboard title="% of body weight lost" rows={weightLossPctBoard(st.members)} empty={hint} />
      <Leaderboard title="Current weight" rows={currentWeightBoard(st.members, unit)} empty={hint} />
      {!anyShared ? null : <Text style={[s.mut, { marginTop: 2 }]}>Anyone can hide their weight from these boards in the Weight tracker’s Setup.</Text>}
    </>
  );
}

export function BoardsScreen({ onBack }: { onBack: () => void }) {
  const st = useStore();
  const [tab, setTab] = useState<'quests' | 'gym' | 'weight' | 'drives'>('quests');
  const qs = Object.values(st.quests);
  return (
    <Screen title="Leaderboards" onBack={onBack}>
      <Segmented value={tab} options={[['quests', 'Quests'], ['gym', 'Gym'], ['weight', 'Weight'], ['drives', 'Drives']]} onChange={setTab} />
      {tab === 'quests' ? (
        <>
          <Leaderboard title="Quests completed this week" rows={questBoard(qs)} empty="No approved quests this week yet." />
          <Leaderboard title="Quests completed — all time" rows={questBoard(qs, 0)} empty="No approved quests yet." />
        </>
      ) : tab === 'gym' ? <GymBoards /> : tab === 'weight' ? <WeightBoards /> : <DriveBoards />}
    </Screen>
  );
}
