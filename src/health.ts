// Health Connect (Android) step sync. Loaded defensively: in Expo Go or on a
// build without the native module, require() fails and we fall back to manual.
import { Platform } from 'react-native';

let HC: any = null;
try { HC = require('react-native-health-connect'); } catch { HC = null; }

export type StepSync = { ok: boolean; steps?: number; reason?: string };

const dayBounds = () => {
  const start = new Date(); start.setHours(0, 0, 0, 0);
  return { startTime: start.toISOString(), endTime: new Date().toISOString() };
};

export const healthAvailable = () => Platform.OS === 'android' && !!HC;

// Pull today's step total from Health Connect (Samsung Health, Fitbit, Google Fit,
// watches all feed into it). Requests permission the first time.
export async function syncTodaySteps(): Promise<StepSync> {
  if (Platform.OS !== 'android') return { ok: false, reason: 'Step sync works on Android via Health Connect.' };
  if (!HC) return { ok: false, reason: 'Rebuild the app to enable Health Connect sync.' };
  try {
    const status = await HC.getSdkStatus?.();
    // 3 = SDK available; 2 = provider update required; 1 = not installed.
    if (status != null && status !== 3) {
      return { ok: false, reason: 'Install/enable Health Connect on your phone, then sync your steps app into it.' };
    }
    const ready = await HC.initialize();
    if (!ready) return { ok: false, reason: 'Could not start Health Connect.' };
    await HC.requestPermission([{ accessType: 'read', recordType: 'Steps' }]);

    const range = { timeRangeFilter: { operator: 'between', ...dayBounds() } };
    // Prefer a single aggregate; fall back to summing records.
    let total: number | null = null;
    try {
      const agg = await HC.aggregateRecord({ recordType: 'Steps', timeRangeFilter: range.timeRangeFilter });
      const v = agg?.COUNT_TOTAL ?? agg?.count ?? agg?.result?.COUNT_TOTAL;
      if (typeof v === 'number') total = v;
    } catch { /* aggregate not available; sum records below */ }
    if (total == null) {
      const res = await HC.readRecords('Steps', range);
      const rows: any[] = res?.records ?? res?.result ?? (Array.isArray(res) ? res : []);
      total = rows.reduce((a, r) => a + (Number(r.count) || 0), 0);
    }
    return { ok: true, steps: Math.round(total || 0) };
  } catch (e: any) {
    return { ok: false, reason: 'Health Connect permission was denied or unavailable.' };
  }
}
