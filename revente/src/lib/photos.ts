/** Réduit une photo (max 1000 px, JPEG) pour limiter la place et la data mobile. */
export async function compressPhoto(file: File, maxSide = 1000, quality = 0.72): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  return canvas.toDataURL('image/jpeg', quality);
}

export const isLocalPhoto = (src: string) => src.startsWith('data:');

export async function dataUrlToBlob(src: string): Promise<Blob> {
  return (await fetch(src)).blob();
}
