import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import type { ImagePickerAsset } from 'expo-image-picker';
import { assertPhotoPath, photoRelativePath } from '@/domain/photoPath';

export function photoUri(relativePath: string): string {
  assertPhotoPath(relativePath);
  return new File(Paths.document, relativePath).uri;
}
export function removePhoto(relativePath: string): void {
  const file = new File(photoUri(relativePath));
  if (file.exists) file.delete();
}
export function listStoredPhotoPaths(): string[] {
  const directory = new Directory(Paths.document, 'progress');
  if (!directory.exists) return [];
  // Never recurse or touch directories, picker originals, or arbitrary app files.
  return directory.list().filter((item): item is File => item instanceof File)
    .map((file) => `progress/${file.name}`);
}
export async function storePhoto(asset: ImagePickerAsset, id: string): Promise<string> {
  if (!asset.uri.startsWith('file://') && !asset.uri.startsWith('content://')) throw new Error('Only local images are supported');
  const relativePath = photoRelativePath(id);
  const directory = new Directory(Paths.document, 'progress');
  directory.create({ intermediates: true, idempotent: true });
  const context = ImageManipulator.manipulate(asset.uri);
  if (Math.max(asset.width, asset.height) > 1600) context.resize(asset.width >= asset.height ? { width: 1600 } : { height: 1600 });
  let temporary: File | null = null;
  let rendered: Awaited<ReturnType<typeof context.renderAsync>> | null = null;
  try {
    rendered = await context.renderAsync();
    const result = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: 0.85 });
    temporary = new File(result.uri);
    const destination = new File(photoUri(relativePath));
    await temporary.copy(destination);
    if (!destination.exists || !destination.size) throw new Error('Photo copy failed');
    return relativePath;
  } catch (error) {
    try { removePhoto(relativePath); } catch { /* Preserve the original failure. */ }
    throw error;
  } finally {
    try { if (temporary?.exists) temporary.delete(); } catch { /* OS can reclaim temporary cache files. */ }
    rendered?.release();
    context.release();
  }
}
