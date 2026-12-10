import React, { useState } from 'react';
import { Screen, Segmented } from './ui';
import { useStore } from './store';
import { questBoard } from './boards';
import { Leaderboard } from './Leaderboard';
import { GymBoards } from './GymScreen';
import { DriveBoards } from './DrivesScreen';

export function BoardsScreen({ onBack }: { onBack: () => void }) {
  const st = useStore();
  const [tab, setTab] = useState<'quests' | 'gym' | 'drives'>('quests');
  const qs = Object.values(st.quests);
  return (
    <Screen title="Leaderboards" onBack={onBack}>
      <Segmented value={tab} options={[['quests', 'Quests'], ['gym', 'Gym'], ['drives', 'Drives']]} onChange={setTab} />
      {tab === 'quests' ? (
        <>
          <Leaderboard title="Quests completed this week" rows={questBoard(qs)} empty="No approved quests this week yet." />
          <Leaderboard title="Quests completed — all time" rows={questBoard(qs, 0)} empty="No approved quests yet." />
        </>
      ) : tab === 'gym' ? <GymBoards /> : <DriveBoards />}
    </Screen>
  );
}
