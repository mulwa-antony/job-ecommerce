import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { StoreError } from './storeLogic.ts';

export const UPLOADS_DIR = path.resolve(process.cwd(), 'data', 'uploads');
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB
export const SAFE_UPLOAD_FILENAME = /^[a-f0-9-]{36}\.(jpg|png|webp)$/;

export interface ValidatedUpload {
  buffer: Buffer;
  ext: 'jpg' | 'png' | 'webp';
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
}

function detectImageFormat(buffer: Buffer): { ext: 'jpg' | 'png' | 'webp'; mimeType: 'image/jpeg' | 'image/png' | 'image/webp' } | null {
  if (buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: 'jpg', mimeType: 'image/jpeg' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { ext: 'png', mimeType: 'image/png' };
  }

  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: 'webp', mimeType: 'image/webp' };
  }

  return null;
}

export function parseAndValidateImageUpload(dataUrl: unknown): ValidatedUpload {
  if (typeof dataUrl !== 'string') {
    throw new StoreError('Select a JPEG, PNG, or WebP image file.', 400);
  }

  const match = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=\s]+)$/.exec(dataUrl.trim());
  if (!match) {
    throw new StoreError('Only JPEG, PNG, and WebP image uploads are supported.', 400);
  }

  const base64Body = match[2].replace(/\s+/g, '');
  if (!base64Body) {
    throw new StoreError('Uploaded image data is empty.', 400);
  }

  // Quick length guard before decoding to Buffer
  const estimatedBytes = Math.floor((base64Body.length * 3) / 4);
  if (estimatedBytes > MAX_UPLOAD_BYTES + 1024) {
    throw new StoreError('Image must be 5 MB or smaller.', 413);
  }

  const buffer = Buffer.from(base64Body, 'base64');
  if (buffer.length === 0) {
    throw new StoreError('Uploaded image data is invalid.', 400);
  }
  if (buffer.length > MAX_UPLOAD_BYTES) {
    throw new StoreError('Image must be 5 MB or smaller.', 413);
  }

  const detected = detectImageFormat(buffer);
  if (!detected) {
    throw new StoreError('File content is not a valid JPEG, PNG, or WebP image.', 400);
  }

  return { buffer, ext: detected.ext, mimeType: detected.mimeType };
}

export function saveUploadedImage(upload: ValidatedUpload): string {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  const filename = `${crypto.randomUUID()}.${upload.ext}`;
  const targetPath = path.resolve(UPLOADS_DIR, filename);
  if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
    throw new StoreError('Invalid upload destination.', 400);
  }
  fs.writeFileSync(targetPath, upload.buffer);
  return `/uploads/${filename}`;
}

export function resolveUploadedImagePath(filename: string): { filePath: string; mimeType: string } | null {
  if (!SAFE_UPLOAD_FILENAME.test(filename)) {
    return null;
  }
  const filePath = path.resolve(UPLOADS_DIR, filename);
  if (!filePath.startsWith(UPLOADS_DIR + path.sep)) {
    return null;
  }
  if (!fs.existsSync(filePath)) {
    return null;
  }
  const ext = path.extname(filename).toLowerCase();
  const mimeType =
    ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
  return { filePath, mimeType };
}
