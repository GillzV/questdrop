/**
 * Life360-style background tracking.
 * Runs as an Android foreground service (a small ongoing notification) so it keeps working with the app closed.
 * - Shares your live location with your active group in near real time (every ~6 s while driving, ~15 s walking, ~60 s still).
 * - Detects drives automatically: starts above 12 mph, ends after 4 minutes without moving.
 * - Logs places you stay at for 5+ minutes (matched to your Places when inside their border).
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import * as Battery from 'expo-battery';
import * as IntentLauncher from 'expo-intent-launcher';
import { Platform } from 'react-native';
import * as api from './api';
import type { LatLng, Place, TrackPoint, Trip, Visit } from './types';

export const TASK = 'questdrop-location';
const CFG = 'qd.track.cfg';
const STATE = 'qd.track.state';

type Cfg = { uid: string; gid: string; places: Pick<Place, 'id' | 'latitude' | 'longitude' | 'border'>[]; pausedUntil?: number | null };
type State = {
  trip: { startAt: number; points: TrackPoint[]; miles: number; maxMph: number; marks: { mph: number; t: number }[]; lastMoveAt: number } | null;
  stay: { lat: number; lng: number; since: number; visitId: string | null } | null;
  lastLiveAt: number;
  last: TrackPoint | null;
};

export const SPEED_MARKS = [25, 45, 65, 80, 100];
const M_PER_MI = 1609.34;

export function meters(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371000, r = Math.PI / 180;
  const dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function inPolygon(p: LatLng, poly: LatLng[]) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.latitude > p.latitude) !== (b.latitude > p.latitude)
      && p.longitude < ((b.longitude - a.longitude) * (p.latitude - a.latitude)) / (b.latitude - a.latitude) + a.longitude) inside = !inside;
  }
  return inside;
}

export function matchPlace(p: LatLng, places: Cfg['places']) {
  for (const pl of places) {
    if (pl.border && pl.border.length > 2 ? inPolygon(p, pl.border) : meters({ lat: p.latitude, lng: p.longitude }, { lat: pl.latitude, lng: pl.longitude }) < 120) return pl.id;
  }
  return null;
}

function downsample(pts: TrackPoint[], max = 400) {
  if (pts.length <= max) return pts;
  const step = pts.length / max;
  const out: TrackPoint[] = [];
  for (let i = 0; i < max; i++) out.push(pts[Math.floor(i * step)]);
  out[out.length - 1] = pts[pts.length - 1];
  return out;
}

async function load<T>(k: string, d: T): Promise<T> {
  try { const v = await AsyncStorage.getItem(k); return v ? (JSON.parse(v) as T) : d; } catch { return d; }
}

async function handle(locs: Location.LocationObject[]) {
  const cfg = await load<Cfg | null>(CFG, null);
  if (!cfg) return;
  const st = await load<State>(STATE, { trip: null, stay: null, lastLiveAt: 0, last: null });
  await api.ensureUser();

  for (const l of locs.sort((a, b) => a.timestamp - b.timestamp)) {
    const t = l.timestamp;
    const pt: TrackPoint = { lat: l.coords.latitude, lng: l.coords.longitude, t, mph: 0 };
    const acc = l.coords.accuracy || 0;
    let mph = l.coords.speed != null && l.coords.speed >= 0 ? l.coords.speed * 2.23694 : -1;
    if (mph < 0 && st.last && t > st.last.t) mph = (meters(st.last, pt) / ((t - st.last.t) / 1000)) * 2.23694;
    if (acc > 80) mph = Math.min(mph, st.last?.mph ?? 0); // ignore noisy fixes
    pt.mph = Math.max(0, Math.round(mph * 10) / 10);

    /* ---- paused: keep sharing live location, but record no drives or visits ---- */
    if (cfg.pausedUntil && t < cfg.pausedUntil) {
      if (st.stay?.visitId) {
        const v = await closeVisit(st.stay.visitId, cfg, t);
        api.put(cfg.gid, 'visits', { id: st.stay.visitId, ...v } as Visit).catch(() => {});
      }
      st.trip = null; st.stay = null;
    } else {

    /* ---- drives ---- */
    if (!st.trip && pt.mph >= 12) {
      st.trip = { startAt: t, points: [pt], miles: 0, maxMph: pt.mph, marks: [], lastMoveAt: t };
      if (st.stay?.visitId) api.put(cfg.gid, 'visits', { id: st.stay.visitId, ...(await closeVisit(st.stay.visitId, cfg, t)) } as Visit).catch(() => {});
      st.stay = null;
    } else if (st.trip) {
      const prev = st.trip.points[st.trip.points.length - 1];
      const d = meters(prev, pt);
      if (d < 2000 || t - prev.t > 60000) st.trip.miles += d / M_PER_MI; // skip GPS jumps
      if (t - prev.t >= 4000) st.trip.points.push(pt);
      if (pt.mph > st.trip.maxMph && pt.mph < 160) st.trip.maxMph = pt.mph;
      for (const m of SPEED_MARKS) if (pt.mph >= m && !st.trip.marks.some((x) => x.mph === m)) st.trip.marks.push({ mph: m, t });
      if (pt.mph >= 5) st.trip.lastMoveAt = t;
      if (t - st.trip.lastMoveAt > 4 * 60000) {
        const tr = st.trip;
        st.trip = null;
        if (tr.miles >= 0.3) {
          const hours = Math.max(1 / 60, (tr.lastMoveAt - tr.startAt) / 3600000);
          const trip: Trip = {
            id: api.rid(), by: cfg.uid, startAt: tr.startAt, endAt: tr.lastMoveAt,
            miles: Math.round(tr.miles * 100) / 100, maxMph: Math.round(tr.maxMph), avgMph: Math.round(tr.miles / hours),
            points: downsample(tr.points), marks: tr.marks,
          };
          api.put(cfg.gid, 'trips', trip).catch(() => {});
        }
      }
    }

    /* ---- places you stayed at ---- */
    // You only "leave" a spot when a drive starts (handled above) or you move
    // well away on a trustworthy fix. GPS drift while sitting still is ignored,
    // so one stay stays one entry (and keeps counting its hours) instead of
    // spawning a new "HOME" every few hours.
    if (!st.trip) {
      const movedAway = st.stay && meters(st.stay, pt) > 200 && acc > 0 && acc <= 75;
      if (!st.stay || movedAway) {
        if (st.stay?.visitId) {
          const v = await closeVisit(st.stay.visitId, cfg, t);
          api.put(cfg.gid, 'visits', { id: st.stay.visitId, ...v } as Visit).catch(() => {});
        }
        st.stay = { lat: pt.lat, lng: pt.lng, since: t, visitId: null };
      } else if (!st.stay.visitId && t - st.stay.since >= 5 * 60000) {
        const id = api.rid();
        const v: Visit = { id, by: cfg.uid, latitude: st.stay.lat, longitude: st.stay.lng, placeId: matchPlace({ latitude: st.stay.lat, longitude: st.stay.lng }, cfg.places), arrivedAt: st.stay.since, leftAt: null };
        st.stay.visitId = id;
        await AsyncStorage.setItem('qd.visit.' + id, JSON.stringify(v));
        api.put(cfg.gid, 'visits', v).catch(() => {});
      }
    }

    }

    /* ---- live location ---- */
    // Push the live dot while moving so others see it travel; 15s driving balances
    // smoothness against battery (the viewer side glides between these points).
    const every = st.trip ? 15000 : (pt.mph >= 2 ? 15000 : 60000);
    if (t - st.lastLiveAt >= every) {
      st.lastLiveAt = t;
      let battery: number | null = null;
      try { battery = Math.round((await Battery.getBatteryLevelAsync()) * 100); } catch { /* ignore */ }
      api.put(cfg.gid, 'live', { id: cfg.uid, latitude: pt.lat, longitude: pt.lng, mph: Math.round(pt.mph), at: t, battery, driving: !!st.trip }).catch(() => {});
    }
    st.last = pt;
  }
  await AsyncStorage.setItem(STATE, JSON.stringify(st));
}

async function closeVisit(id: string, _cfg: Cfg, t: number): Promise<Omit<Visit, 'id'>> {
  const v = await load<Visit | null>('qd.visit.' + id, null);
  await AsyncStorage.removeItem('qd.visit.' + id);
  if (!v) return { by: _cfg.uid, latitude: 0, longitude: 0, placeId: null, arrivedAt: t, leftAt: t };
  const { id: _i, ...rest } = v;
  return { ...rest, leftAt: t };
}

// Must be defined at the top level so Android can wake it with the app closed.
TaskManager.defineTask(TASK, async ({ data, error }) => {
  if (error) return;
  const locs = (data as { locations?: Location.LocationObject[] } | undefined)?.locations;
  if (locs?.length) await handle(locs).catch(() => {});
});

export async function setTrackConfig(cfg: Cfg) {
  await AsyncStorage.setItem(CFG, JSON.stringify(cfg));
}

export async function isTracking() {
  try { return await Location.hasStartedLocationUpdatesAsync(TASK); } catch { return false; }
}

/** Asks for "Allow all the time" location and starts the background service. Returns an error message or null. */
export async function startTracking(cfg: Cfg): Promise<string | null> {
  // Check what's already granted first. Re-requesting in the same session can return empty and
  // make the toggle snap back off, so only prompt when we actually don't have permission yet.
  let fg = await Location.getForegroundPermissionsAsync();
  if (!fg.granted && fg.canAskAgain) fg = await Location.requestForegroundPermissionsAsync();
  if (!fg.granted) return 'Location permission is needed. Turn it on for Quest Drop in your phone settings.';
  let bg = await Location.getBackgroundPermissionsAsync();
  if (!bg.granted && bg.canAskAgain) bg = await Location.requestBackgroundPermissionsAsync();
  if (!bg.granted) return 'Choose “Allow all the time” for Location (in Settings → Quest Drop → Permissions) so it works with the app closed.';
  await setTrackConfig(cfg);
  // Write your location right away so the group sees you immediately (don't wait to move).
  try {
    const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    await handle([loc]);
  } catch { /* GPS not ready yet; the service will catch up */ }
  if (await isTracking()) return null;
  await Location.startLocationUpdatesAsync(TASK, {
    accuracy: Location.Accuracy.High,
    distanceInterval: 8,
    timeInterval: 5000,
    // No deferredUpdatesInterval: deferring lets Android batch fixes and deliver
    // them in bursts after the fact, which is why the dot "jumped" after a drive
    // instead of moving live. Omitting it keeps updates flowing in near real time.
    pausesUpdatesAutomatically: false,
    activityType: Location.ActivityType.AutomotiveNavigation,
    showsBackgroundLocationIndicator: false,
    foregroundService: {
      notificationTitle: 'Quest Drop is sharing your location',
      notificationBody: 'With your group. Turn off in your profile.',
      notificationColor: '#f49ac1',
    },
  });
  return null;
}

export async function stopTracking() {
  if (await isTracking()) await Location.stopLocationUpdatesAsync(TASK);
  await AsyncStorage.multiRemove([STATE]);
}

/** Opens Android's battery screen so the user can let Quest Drop run in the background (unrestricted). */
export async function askIgnoreBatteryOptimization() {
  if (Platform.OS !== 'android') return;
  try {
    await IntentLauncher.startActivityAsync('android.settings.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS', { data: 'package:com.questdrop.app' });
  } catch {
    try { await IntentLauncher.startActivityAsync('android.settings.IGNORE_BATTERY_OPTIMIZATION_SETTINGS'); }
    catch { await IntentLauncher.startActivityAsync('android.settings.APPLICATION_DETAILS_SETTINGS', { data: 'package:com.questdrop.app' }); }
  }
}
