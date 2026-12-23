import { useEffect, useReducer } from 'react';

// A tiny app-wide signal: when a link is shared into the app, hold it here so the
// Recipes screen can open its importer. Not persisted — purely transient routing.
let pending: string | null = null;
const subs = new Set<() => void>();

export function setPendingShare(url: string | null) {
  pending = url;
  subs.forEach((f) => f());
}

export function usePendingShare(): [string | null, (u: string | null) => void] {
  const [, force] = useReducer((x) => x + 1, 0);
  useEffect(() => { const f = () => force(); subs.add(f); return () => { subs.delete(f); }; }, []);
  return [pending, setPendingShare];
}
