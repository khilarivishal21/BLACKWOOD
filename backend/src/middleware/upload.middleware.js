const multer = require('multer');
const ApiError = require('../utils/ApiError');
const { ALLOWED_MIME_TYPES, MAX_FILE_SIZE_BYTES } = require('../services/storage/storage.service');

const storage = multer.memoryStorage();

const fileFilter = (_req, file, cb) => {
  if (!ALLOWED_MIME_TYPES[file.mimetype]) {
    return cb(new ApiError(400, 'Unsupported image format. Allowed: JPEG, PNG, WEBP'));
  }
  return cb(null, true);
};

const uploadHotelImages = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: 5,
  },
}).array('images', 5);

module.exports = {
  uploadHotelImages,
};
