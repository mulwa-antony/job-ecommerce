import { uploadImageApi } from './api.ts';

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_CLIENT_BYTES = 5 * 1024 * 1024;

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read the selected image file.'));
      }
    };
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.readAsDataURL(file);
  });
}

export async function uploadProductImageFile(token: string, file: File): Promise<string> {
  if (!ALLOWED_TYPES.has(file.type)) {
    throw new Error('Choose a JPEG, PNG, or WebP image file.');
  }
  if (file.size <= 0 || file.size > MAX_CLIENT_BYTES) {
    throw new Error('Image must be 5 MB or smaller.');
  }
  const dataUrl = await readFileAsDataUrl(file);
  const { imageUrl } = await uploadImageApi(token, dataUrl);
  return imageUrl;
}
