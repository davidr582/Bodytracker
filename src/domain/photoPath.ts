export function photoRelativePath(id: string): string {
  if (!/^[a-zA-Z0-9-]+$/.test(id)) throw new Error('Invalid photo identifier');
  return `progress/${id}.jpg`;
}
export function assertPhotoPath(path: string): void {
  if (!/^progress\/[a-zA-Z0-9-]+\.jpg$/.test(path)) throw new Error('Invalid local photo path');
}
