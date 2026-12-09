const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const AppError = require('../utils/AppError');

const UPLOADS_DIR = path.join(__dirname, '..', '..', 'uploads', 'covers');
const MAX_BYTES = 3 * 1024 * 1024;
const EXTENSIONS = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };

fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOADS_DIR,
    // Random name + extension derived from the checked MIME type; the client file name is never used.
    filename: (req, file, cb) => cb(null, `${crypto.randomUUID()}${EXTENSIONS[file.mimetype]}`),
  }),
  limits: { fileSize: MAX_BYTES, files: 1 },
  fileFilter: (req, file, cb) => {
    if (EXTENSIONS[file.mimetype]) return cb(null, true);
    cb(new AppError(400, 'INVALID_FILE_TYPE', 'Only JPEG, PNG or WebP images are allowed.', { cover: 'Unsupported file type.' }));
  },
}).single('cover');

/** Runs multer and maps its errors to clean 400 responses. */
function uploadCover(req, res, next) {
  upload(req, res, (err) => {
    if (!err) return next();
    if (err instanceof multer.MulterError) {
      const tooBig = err.code === 'LIMIT_FILE_SIZE';
      const message = tooBig ? 'Image must be 3 MB or smaller.' : 'Upload a single image using the "cover" field.';
      return next(new AppError(400, tooBig ? 'FILE_TOO_LARGE' : 'INVALID_UPLOAD', message, { cover: message }));
    }
    next(err);
  });
}

module.exports = { uploadCover, UPLOADS_DIR };
