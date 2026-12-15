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

async function stepsGranted(): Promise<boolean> {
  try {
    const g = await HC.getGrantedPermissions();
    return Array.isArray(g) && g.some((p: any) => p?.recordType === 'Steps' && p?.accessType === 'read');
  } catch { return false; }
}

// Pull today's step total from Health Connect (Samsung Health, Fitbit, Google Fit,
// watches all feed into it). Pass request=false for silent auto-sync: it only reads
// if permission is already granted and never pops a dialog (safe to call on screen open).
export async function syncTodaySteps(request = true): Promise<StepSync> {
  if (Platform.OS !== 'android') return { ok: false, reason: 'Step sync works on Android via Health Connect.' };
  if (!HC) return { ok: false, reason: 'Rebuild the app to enable Health Connect sync.' };
  try {
    const status = await HC.getSdkStatus?.();
    // 3 = SDK available; otherwise not installed / needs update.
    if (status != null && status !== 3) {
      return { ok: false, reason: 'Install or enable Health Connect on your phone, then let your steps app sync into it.' };
    }
    await HC.initialize();

    if (!(await stepsGranted())) {
      if (!request) return { ok: false, reason: 'not_granted' }; // silent: don't prompt on auto-sync
      await HC.requestPermission([{ accessType: 'read', recordType: 'Steps' }]);
      if (!(await stepsGranted())) return { ok: false, reason: 'Steps permission wasn’t granted in Health Connect.' };
    }

    const tf = { operator: 'between', ...dayBounds() };
    // Aggregate gives the de-duplicated total across every source for the day.
    let total: number | null = null;
    try {
      const agg = await HC.aggregateRecord({ recordType: 'Steps', timeRangeFilter: tf });
      const v = agg?.COUNT_TOTAL ?? agg?.count ?? agg?.result?.COUNT_TOTAL;
      if (typeof v === 'number') total = v;
    } catch { /* fall back to reading + summing all pages */ }
    if (total == null) {
      total = 0;
      let pageToken: string | undefined;
      let guard = 0;
      do {
        const res: any = await HC.readRecords('Steps', { timeRangeFilter: tf, pageSize: 1000, pageToken });
        const rows: any[] = res?.records ?? res?.result ?? (Array.isArray(res) ? res : []);
        total += rows.reduce((a, r) => a + (Number(r.count) || 0), 0);
        pageToken = res?.pageToken;
      } while (pageToken && ++guard < 20);
    }
    return { ok: true, steps: Math.round(total || 0) };
  } catch {
    return { ok: false, reason: 'Couldn’t read from Health Connect right now.' };
  }
}
