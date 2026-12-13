import multer from 'multer';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';

// Vercel's deployed function filesystem is read-only except for /tmp.
// This is temporary storage for smoke testing; production uploads should use
// persistent object storage such as Cloudinary or Vercel Blob.
const uploadDir = path.join('/tmp', 'vendo-uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const mimeByExtension = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
};

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => cb(null, `${crypto.randomUUID()}${mimeByExtension[path.extname(file.originalname).toLowerCase()] ? path.extname(file.originalname).toLowerCase() : '.bin'}`),
});

const fileFilter = (req, file, cb) => {
  const extension = path.extname(file.originalname).toLowerCase();
  if (!mimeByExtension[extension] || mimeByExtension[extension] !== file.mimetype) {
    return cb(new Error('Only valid JPEG, PNG, WEBP, or GIF images are allowed'));
  }
  return cb(null, true);
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024, files: 3, fields: 30, parts: 35 },
});

export default upload;
