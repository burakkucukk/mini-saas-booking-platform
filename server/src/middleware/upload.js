const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const AppError = require('../utils/AppError');

const UPLOADS_DIR = path.join(__dirname, '..', '..', 'uploads', 'covers');
const MAX_BYTES = 3 * 1024 * 1024;
const MAX_GALLERY_PHOTOS = 6;
const EXTENSIONS = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };

fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const storage = multer.diskStorage({
    destination: UPLOADS_DIR,
    // Random name + extension derived from the checked MIME type; the client file name is never used.
    filename: (req, file, cb) => cb(null, `${crypto.randomUUID()}${EXTENSIONS[file.mimetype]}`),
  });

const fileFilter = (field) => (req, file, cb) => {
  if (EXTENSIONS[file.mimetype]) return cb(null, true);
  cb(new AppError(400, 'INVALID_FILE_TYPE', 'Only JPEG, PNG or WebP images are allowed.', { [field]: 'Unsupported file type.' }));
};

const upload = multer({ storage, limits: { fileSize: MAX_BYTES, files: 1 }, fileFilter: fileFilter('cover') }).single('cover');
const uploadMany = multer({ storage, limits: { fileSize: MAX_BYTES, files: MAX_GALLERY_PHOTOS }, fileFilter: fileFilter('photos') }).array('photos', MAX_GALLERY_PHOTOS);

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

/** Gallery upload: 1..6 images in the "photos" field. Too many files in one request is a gallery-limit error. */
function uploadPhotos(req, res, next) {
  uploadMany(req, res, (err) => {
    if (!err) return next();
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(new AppError(400, 'FILE_TOO_LARGE', 'Each image must be 3 MB or smaller.', { photos: 'Image must be 3 MB or smaller.' }));
      }
      if (err.code === 'LIMIT_UNEXPECTED_FILE' || err.code === 'LIMIT_FILE_COUNT') {
        return next(new AppError(400, 'GALLERY_LIMIT_REACHED', `A gallery can hold at most ${MAX_GALLERY_PHOTOS} photos.`));
      }
      return next(new AppError(400, 'INVALID_UPLOAD', 'Upload images using the "photos" field.', { photos: 'Invalid upload.' }));
    }
    next(err);
  });
}

module.exports = { uploadCover, uploadPhotos, UPLOADS_DIR, MAX_GALLERY_PHOTOS };
