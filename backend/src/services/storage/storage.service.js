const fs = require('fs/promises');
const path = require('path');
const crypto = require('crypto');
const cloudinary = require('cloudinary').v2;
const env = require('../../config/env');
const ApiError = require('../../utils/ApiError');

const ALLOWED_MIME_TYPES = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

let customCloudinaryClient = null;

const setCloudinaryClient = (client) => {
  customCloudinaryClient = client;
};

const resetCloudinaryClient = () => {
  customCloudinaryClient = null;
};

const getProvider = () => (process.env.STORAGE_PROVIDER || env.storageProvider || 'local').toLowerCase();

const getConfiguredCloudinary = () => {
  if (customCloudinaryClient) {
    return customCloudinaryClient;
  }

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    throw new ApiError(
      500,
      'Cloudinary credentials (CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET) are not configured'
    );
  }

  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
    secure: true,
  });

  return cloudinary;
};

const sanitizeFolder = (folder = 'hotels') =>
  String(folder)
    .replace(/[^a-zA-Z0-9/_-]/g, '')
    .replace(/^\/+|\/+$/g, '') || 'hotels';

const validateImageFile = (file) => {
  if (!file || !file.buffer) {
    throw new ApiError(400, 'Image file is required');
  }
  if (!ALLOWED_MIME_TYPES[file.mimetype]) {
    throw new ApiError(400, 'Unsupported image format. Allowed: JPEG, PNG, WEBP');
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    throw new ApiError(400, 'Image size exceeds the 5 MB limit');
  }
};

const uploadToCloudinary = async (file, folder) => {
  const client = getConfiguredCloudinary();
  const safeFolder = `blackwood/${sanitizeFolder(folder)}`;

  return new Promise((resolve, reject) => {
    const stream = client.uploader.upload_stream(
      {
        folder: safeFolder,
        resource_type: 'image',
        allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
      },
      (error, result) => {
        if (error || !result?.secure_url || !result?.public_id) {
          return reject(
            new ApiError(502, `Cloudinary upload failed: ${error?.message || 'Invalid response'}`)
          );
        }
        return resolve({
          url: result.secure_url,
          publicId: result.public_id,
          provider: 'cloudinary',
          size: file.size,
          mimetype: file.mimetype,
        });
      }
    );

    stream.end(file.buffer);
  });
};

const uploadToLocal = async (file, folder) => {
  const safeFolder = sanitizeFolder(folder);
  const ext = ALLOWED_MIME_TYPES[file.mimetype];
  const filename = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
  const uploadsRoot = path.resolve(__dirname, '../../../uploads');
  const targetDir = path.resolve(uploadsRoot, safeFolder);

  if (!targetDir.startsWith(uploadsRoot)) {
    throw new ApiError(400, 'Invalid storage folder path');
  }

  await fs.mkdir(targetDir, { recursive: true });
  await fs.writeFile(path.join(targetDir, filename), file.buffer);

  return {
    url: `/uploads/${safeFolder}/${filename}`,
    publicId: `${safeFolder}/${filename}`,
    provider: 'local',
    size: file.size,
    mimetype: file.mimetype,
  };
};

/**
 * Storage abstraction supporting 'local' and 'cloudinary'.
 * Never stores large binary buffers in MongoDB.
 */
const uploadImage = async (file, folder = 'hotels') => {
  validateImageFile(file);
  const provider = getProvider();

  if (provider === 'cloudinary') {
    return uploadToCloudinary(file, folder);
  }
  if (provider === 'local') {
    return uploadToLocal(file, folder);
  }

  throw new ApiError(500, `Unsupported STORAGE_PROVIDER: ${provider}`);
};

const deleteImage = async (publicId, providerOverride) => {
  if (!publicId) {
    throw new ApiError(400, 'Image publicId is required for deletion');
  }

  const provider = (providerOverride || getProvider()).toLowerCase();

  if (provider === 'cloudinary') {
    const client = getConfiguredCloudinary();
    const res = await client.uploader.destroy(publicId, { resource_type: 'image' });
    if (res?.result !== 'ok' && res?.result !== 'not found') {
      throw new ApiError(502, `Cloudinary deletion failed: ${res?.result || 'Unknown error'}`);
    }
    return { deleted: true, publicId, provider: 'cloudinary' };
  }

  if (provider === 'local') {
    const uploadsRoot = path.resolve(__dirname, '../../../uploads');
    const cleanId = String(publicId).replace(/^\/+uploads\/+/, '');
    const targetPath = path.resolve(uploadsRoot, cleanId);

    if (!targetPath.startsWith(uploadsRoot)) {
      throw new ApiError(400, 'Invalid image path');
    }

    await fs.unlink(targetPath).catch((err) => {
      if (err.code !== 'ENOENT') throw err;
    });
    return { deleted: true, publicId: cleanId, provider: 'local' };
  }

  throw new ApiError(500, `Unsupported STORAGE_PROVIDER: ${provider}`);
};

module.exports = {
  uploadImage,
  deleteImage,
  validateImageFile,
  setCloudinaryClient,
  resetCloudinaryClient,
  ALLOWED_MIME_TYPES,
  MAX_FILE_SIZE_BYTES,
};
