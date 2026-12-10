import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { File, Paths } from 'expo-file-system';
import * as api from './api';

/**
 * Takes or picks a photo and shrinks it to a small JPEG data URI.
 * Photos are stored inside Firestore documents, so no paid Firebase Storage is needed.
 */
export async function pickPhoto(camera: boolean, max = 640, quality = 0.55, edit = false): Promise<string | null> {
  if (camera) {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return null;
  }
  const opts: ImagePicker.ImagePickerOptions = { quality: 0.8, mediaTypes: ['images'], allowsEditing: edit, aspect: [1, 1] };
  const r = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
  if (r.canceled || !r.assets?.[0]) return null;
  const a = r.assets[0];
  const ctx = ImageManipulator.manipulate(a.uri);
  if ((a.width || 0) >= (a.height || 0)) ctx.resize({ width: Math.min(max, a.width || max) });
  else ctx.resize({ height: Math.min(max, a.height || max) });
  const img = await ctx.renderAsync();
  const out = await img.saveAsync({ compress: quality, format: SaveFormat.JPEG, base64: true });
  return out.base64 ? 'data:image/jpeg;base64,' + out.base64 : null;
}

export const MAX_VIDEO_MB = 8;
export type PickedVideo = { uri: string; mb: number; seconds: number };

/** Records or picks a short video (up to 20 s). Returns null if cancelled; throws if too big. */
export async function pickVideo(camera: boolean): Promise<PickedVideo | null> {
  if (camera) {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return null;
  }
  const opts: ImagePicker.ImagePickerOptions = {
    mediaTypes: ['videos'], videoMaxDuration: 20, quality: 0.5,
    videoQuality: ImagePicker.UIImagePickerControllerQualityType.Low,
  };
  const r = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
  if (r.canceled || !r.assets?.[0]) return null;
  const a = r.assets[0];
  const f = new File(a.uri);
  const mb = (f.size || a.fileSize || 0) / 1024 / 1024;
  if (mb > MAX_VIDEO_MB) throw new Error(`That video is ${mb.toFixed(1)} MB. Keep it under ${MAX_VIDEO_MB} MB (about 15 seconds).`);
  return { uri: a.uri, mb, seconds: Math.round((a.duration || 0) / 1000) };
}

/** Uploads a picked video into the group and returns its media id. */
export async function uploadVideo(gid: string, v: PickedVideo, by: string): Promise<string> {
  const b64 = await new File(v.uri).base64();
  return api.uploadMedia(gid, b64, 'video/mp4', by);
}

/** Downloads a video into the phone's cache (once) and returns a playable file URI. */
export async function videoUri(gid: string, id: string): Promise<string | null> {
  const f = new File(Paths.cache, `qd-${id}.mp4`);
  if (f.exists && f.size > 0) return f.uri;
  const m = await api.downloadMedia(gid, id);
  if (!m) return null;
  if (!f.exists) f.create({ overwrite: true });
  await f.write(m.base64, { encoding: 'base64' });
  return f.uri;
}
