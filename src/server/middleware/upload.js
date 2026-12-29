// Secure image uploads: size limit, content check (not just the file name), random file names.
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { HttpError } from '../utils/helpers.js';

export const uploadRoot = () => path.resolve(process.env.UPLOAD_DIR || 'uploads');

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 3 * 1024 * 1024, files: 1, fields: 20 } });

export const imageField = (name) => upload.single(name);

// Look at the first bytes of the file to learn what it really is
function imageType(buffer) {
  if (buffer.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'jpg';
  if (buffer.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))) return 'png';
  if (buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  return null;
}

// Returns the saved file name, or null when nothing was uploaded
export function saveImage(file, folder) {
  if (!file) return null;
  const type = imageType(file.buffer);
  if (!type) throw new HttpError(400, 'Only JPG, PNG or WEBP images are allowed');
  const directory = path.join(uploadRoot(), folder);
  fs.mkdirSync(directory, { recursive: true });
  const name = `${crypto.randomUUID()}.${type}`;
  fs.writeFileSync(path.join(directory, name), file.buffer);
  return name;
}

export function deleteImage(name, folder) {
  if (name) fs.rm(path.join(uploadRoot(), folder, path.basename(name)), { force: true }, () => {});
}
