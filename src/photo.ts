import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

/**
 * Takes or picks a photo and shrinks it to a small JPEG data URI.
 * Photos are stored inside Firestore documents (max 1 MB each), so no paid Firebase Storage is needed.
 */
export async function pickPhoto(camera: boolean, max = 640, quality = 0.55): Promise<string | null> {
  if (camera) {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return null;
  }
  const opts: ImagePicker.ImagePickerOptions = { quality: 0.8, mediaTypes: ['images'] };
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
