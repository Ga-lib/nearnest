import sharp from 'sharp';
import { HttpError } from './http.js';

// Re-encodes every upload. This checks the real file type, strips EXIF data
// (which can hold GPS position) and keeps the database small.
export async function compressPhoto(buffer) {
  try {
    const image = sharp(buffer, { limitInputPixels: 30_000_000 });
    const { format } = await image.metadata();
    if (!['jpeg', 'png', 'webp'].includes(format)) throw new Error('type');
    return await image.rotate().resize({ width: 1280, height: 1280, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 72 }).toBuffer();
  } catch {
    throw new HttpError(400, 'Upload a JPEG, PNG or WebP photo');
  }
}
