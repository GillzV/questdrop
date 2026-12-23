import { useEffect, useReducer } from 'react';

// App-wide list of recipes currently being built by AI in the background, so the
// Recipes "Mine" tab can show a "Building…" placeholder card while it processes.
// Not persisted — if the app is fully closed, in-flight builds are lost.
export type PendingBuild = { id: string; label: string };
let pending: PendingBuild[] = [];
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

export function addPendingBuild(b: PendingBuild) { pending = [...pending, b]; emit(); }
export function removePendingBuild(id: string) { pending = pending.filter((p) => p.id !== id); emit(); }

export function usePendingBuilds(): PendingBuild[] {
  const [, force] = useReducer((x) => x + 1, 0);
  useEffect(() => { const f = () => force(); subs.add(f); return () => { subs.delete(f); }; }, []);
  return pending;
}
