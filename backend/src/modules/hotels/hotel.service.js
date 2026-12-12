const crypto = require('crypto');
const ApiError = require('../../utils/ApiError');
const { uploadImage, deleteImage } = require('../../services/storage/storage.service');
const Hotel = require('./hotel.model');

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const buildSlug = (name) => {
  const base = String(name)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  const suffix = crypto.randomBytes(3).toString('hex');
  return `${base || 'hotel'}-${suffix}`;
};

const formatHotelPublic = (hotel) => ({
  id: hotel._id.toString(),
  name: hotel.name,
  slug: hotel.slug,
  description: hotel.description,
  category: hotel.category,
  address: hotel.address,
  location: hotel.location?.coordinates?.length === 2
    ? {
        longitude: hotel.location.coordinates[0],
        latitude: hotel.location.coordinates[1],
      }
    : null,
  contactNumber: hotel.contactNumber || null,
  email: hotel.email || null,
  starRating: hotel.starRating,
  amenities: hotel.amenities,
  facilities: hotel.facilities,
  images: hotel.images,
  imageAssets: hotel.imageAssets || [],
  policies: hotel.policies,
  averageRating: hotel.averageRating,
  totalReviews: hotel.totalReviews,
  createdAt: hotel.createdAt,
});

const formatHotelManaged = (hotel) => ({
  ...formatHotelPublic(hotel),
  ownerId: hotel.ownerId ? hotel.ownerId.toString() : null,
  approvalStatus: hotel.approvalStatus,
  approvedAt: hotel.approvedAt || null,
  rejectionReason: hotel.rejectionReason || null,
  isActive: hotel.isActive,
  updatedAt: hotel.updatedAt,
});

const buildLocationIfProvided = (latitude, longitude) => {
  const hasLat = latitude !== undefined;
  const hasLng = longitude !== undefined;
  if (!hasLat && !hasLng) return undefined;
  if (hasLat !== hasLng) {
    throw new ApiError(400, 'Both latitude and longitude must be provided together');
  }
  return {
    type: 'Point',
    coordinates: [Number(longitude), Number(latitude)],
  };
};

const assertOwnershipOrAdmin = (hotel, actor) => {
  if (actor.role === 'ADMIN') return;
  if (!hotel.ownerId || hotel.ownerId.toString() !== actor.id) {
    throw new ApiError(403, 'You are not authorized to manage this hotel');
  }
};

const createHotel = async (ownerId, payload) => {
  const location = buildLocationIfProvided(payload.latitude, payload.longitude);

  const hotelData = {
    ownerId,
    name: payload.name,
    slug: buildSlug(payload.name),
    description: payload.description,
    category: payload.category || 'LUXURY',
    address: payload.address,
    ...(location ? { location } : {}),
    contactNumber: payload.contactNumber,
    email: payload.email,
    starRating: Number(payload.starRating),
    amenities: payload.amenities || [],
    facilities: payload.facilities || [],
    images: payload.images || [],
    policies: payload.policies || {},
    approvalStatus: 'PENDING',
    isActive: true,
  };

  const hotel = await Hotel.create(hotelData);
  return formatHotelManaged(hotel);
};

const listPublicHotels = async (queryParams) => {
  const page = Math.max(parseInt(queryParams.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(queryParams.limit, 10) || 10, 1), 50);
  const skip = (page - 1) * limit;

  const filter = {
    approvalStatus: 'APPROVED',
    isActive: true,
  };

  if (queryParams.search) {
    const regex = new RegExp(escapeRegex(queryParams.search.trim()), 'i');
    filter.$or = [
      { name: regex },
      { 'address.city': regex },
      { 'address.country': regex },
    ];
  }

  if (queryParams.city) {
    filter['address.city'] = new RegExp(`^${escapeRegex(queryParams.city.trim())}$`, 'i');
  }

  if (queryParams.country) {
    filter['address.country'] = new RegExp(`^${escapeRegex(queryParams.country.trim())}$`, 'i');
  }

  if (queryParams.category) {
    filter.category = queryParams.category;
  }

  if (queryParams.minRating) {
    filter.starRating = { $gte: Number(queryParams.minRating) };
  }

  if (queryParams.amenities) {
    const requestedAmenities = String(queryParams.amenities)
      .split(',')
      .map((a) => a.trim())
      .filter(Boolean);
    if (requestedAmenities.length > 0) {
      filter.amenities = {
        $all: requestedAmenities.map((a) => new RegExp(`^${escapeRegex(a)}$`, 'i')),
      };
    }
  }

  const sortField = queryParams.sortBy || 'starRating';
  const sortOrder = queryParams.order === 'asc' ? 1 : -1;
  const sort = { [sortField]: sortOrder, createdAt: -1 };

  const [hotels, total] = await Promise.all([
    Hotel.find(filter).sort(sort).skip(skip).limit(limit),
    Hotel.countDocuments(filter),
  ]);

  return {
    items: hotels.map(formatHotelPublic),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
};

const listOwnerHotels = async (ownerId) => {
  const hotels = await Hotel.find({ ownerId }).sort({ createdAt: -1 });
  return hotels.map(formatHotelManaged);
};

const listAdminHotels = async (queryParams) => {
  const page = Math.max(parseInt(queryParams.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(queryParams.limit, 10) || 20, 1), 50);
  const skip = (page - 1) * limit;

  const filter = {};
  if (queryParams.approvalStatus) filter.approvalStatus = queryParams.approvalStatus;
  if (queryParams.isActive !== undefined) filter.isActive = queryParams.isActive === 'true';

  const [hotels, total] = await Promise.all([
    Hotel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Hotel.countDocuments(filter),
  ]);

  return {
    items: hotels.map(formatHotelManaged),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
};

const getHotelById = async (hotelId, actor = null) => {
  const hotel = await Hotel.findById(hotelId);
  if (!hotel) {
    throw new ApiError(404, 'Hotel not found');
  }

  const isPubliclyVisible = hotel.approvalStatus === 'APPROVED' && hotel.isActive;
  const isOwnerOrAdmin =
    actor &&
    (actor.role === 'ADMIN' || (hotel.ownerId && hotel.ownerId.toString() === actor.id));

  if (!isPubliclyVisible && !isOwnerOrAdmin) {
    throw new ApiError(404, 'Hotel not found');
  }

  return isOwnerOrAdmin ? formatHotelManaged(hotel) : formatHotelPublic(hotel);
};

const updateHotel = async (hotelId, actor, payload) => {
  const hotel = await Hotel.findById(hotelId);
  if (!hotel) {
    throw new ApiError(404, 'Hotel not found');
  }

  assertOwnershipOrAdmin(hotel, actor);

  const updatableFields = [
    'name',
    'description',
    'category',
    'contactNumber',
    'email',
    'starRating',
    'amenities',
    'facilities',
    'images',
  ];

  for (const field of updatableFields) {
    if (payload[field] !== undefined) {
      hotel[field] = payload[field];
    }
  }

  if (payload.address) {
    hotel.address = { ...hotel.address.toObject(), ...payload.address };
  }

  if (payload.policies) {
    hotel.policies = { ...hotel.policies.toObject(), ...payload.policies };
  }

  const location = buildLocationIfProvided(payload.latitude, payload.longitude);
  if (location) {
    hotel.location = location;
  }

  await hotel.save();
  return formatHotelManaged(hotel);
};

const deactivateHotel = async (hotelId, actor) => {
  const hotel = await Hotel.findById(hotelId);
  if (!hotel) {
    throw new ApiError(404, 'Hotel not found');
  }

  assertOwnershipOrAdmin(hotel, actor);

  hotel.isActive = false;
  await hotel.save();
  return formatHotelManaged(hotel);
};

const reviewHotelApproval = async (hotelId, adminId, { status, rejectionReason }) => {
  if (status === 'REJECTED' && !rejectionReason) {
    throw new ApiError(400, 'Rejection reason is required when rejecting a hotel');
  }

  const hotel = await Hotel.findById(hotelId);
  if (!hotel) {
    throw new ApiError(404, 'Hotel not found');
  }

  hotel.approvalStatus = status;
  hotel.approvedBy = adminId;
  hotel.approvedAt = new Date();
  hotel.rejectionReason = status === 'REJECTED' ? rejectionReason : undefined;

  await hotel.save();
  return formatHotelManaged(hotel);
};

const addHotelImages = async (hotelId, actor, files) => {
  if (!files || files.length === 0) {
    throw new ApiError(400, 'At least one image file is required');
  }

  const hotel = await Hotel.findById(hotelId);
  if (!hotel) {
    throw new ApiError(404, 'Hotel not found');
  }

  assertOwnershipOrAdmin(hotel, actor);

  const hotelFolder = `hotels/${hotel._id.toString()}`;
  const uploaded = await Promise.all(files.map((file) => uploadImage(file, hotelFolder)));
  const newUrls = uploaded.map((item) => item.url);
  const newAssets = uploaded.map((item) => ({
    url: item.url,
    publicId: item.publicId,
    provider: item.provider,
  }));

  hotel.images = [...hotel.images, ...newUrls];
  hotel.imageAssets = [...(hotel.imageAssets || []), ...newAssets];
  await hotel.save();

  return {
    uploaded,
    images: hotel.images,
    imageAssets: hotel.imageAssets,
  };
};

const replaceHotelImages = async (hotelId, actor, files, { targetPublicId, targetUrl } = {}) => {
  if (!files || files.length === 0) {
    throw new ApiError(400, 'At least one replacement image file is required');
  }

  const hotel = await Hotel.findById(hotelId);
  if (!hotel) {
    throw new ApiError(404, 'Hotel not found');
  }

  assertOwnershipOrAdmin(hotel, actor);

  const hotelFolder = `hotels/${hotel._id.toString()}`;
  const uploaded = await Promise.all(files.map((file) => uploadImage(file, hotelFolder)));
  const newAssets = uploaded.map((item) => ({
    url: item.url,
    publicId: item.publicId,
    provider: item.provider,
  }));

  const currentAssets = hotel.imageAssets || [];
  let assetsToDelete = [];

  if (targetPublicId || targetUrl) {
    const matchIndex = currentAssets.findIndex(
      (a) =>
        (targetPublicId && a.publicId === targetPublicId) ||
        (targetUrl && a.url === targetUrl)
    );
    if (matchIndex === -1) {
      // Roll back newly uploaded assets if target does not exist
      await Promise.allSettled(newAssets.map((a) => deleteImage(a.publicId, a.provider)));
      throw new ApiError(404, 'Target hotel image not found');
    }

    assetsToDelete = [currentAssets[matchIndex]];
    const updatedAssets = [
      ...currentAssets.slice(0, matchIndex),
      ...newAssets,
      ...currentAssets.slice(matchIndex + 1),
    ];
    hotel.imageAssets = updatedAssets;
    hotel.images = updatedAssets.map((a) => a.url);
  } else {
    assetsToDelete = [...currentAssets];
    hotel.imageAssets = newAssets;
    hotel.images = newAssets.map((a) => a.url);
  }

  await hotel.save();
  await Promise.allSettled(assetsToDelete.map((a) => deleteImage(a.publicId, a.provider)));

  return {
    uploaded,
    deletedCount: assetsToDelete.length,
    images: hotel.images,
    imageAssets: hotel.imageAssets,
  };
};

const deleteHotelImage = async (hotelId, actor, { publicId, url } = {}) => {
  if (!publicId && !url) {
    throw new ApiError(400, 'Either publicId or url is required to delete an image');
  }

  const hotel = await Hotel.findById(hotelId);
  if (!hotel) {
    throw new ApiError(404, 'Hotel not found');
  }

  assertOwnershipOrAdmin(hotel, actor);

  const currentAssets = hotel.imageAssets || [];
  const asset = currentAssets.find(
    (a) => (publicId && a.publicId === publicId) || (url && a.url === url)
  );

  if (!asset) {
    throw new ApiError(404, 'Hotel image not found');
  }

  await deleteImage(asset.publicId, asset.provider);

  hotel.imageAssets = currentAssets.filter(
    (a) => !(a.publicId === asset.publicId && a.url === asset.url)
  );
  hotel.images = hotel.images.filter((imgUrl) => imgUrl !== asset.url);
  await hotel.save();

  return {
    deleted: { publicId: asset.publicId, url: asset.url, provider: asset.provider },
    images: hotel.images,
    imageAssets: hotel.imageAssets,
  };
};

module.exports = {
  createHotel,
  listPublicHotels,
  listOwnerHotels,
  listAdminHotels,
  getHotelById,
  updateHotel,
  deactivateHotel,
  reviewHotelApproval,
  addHotelImages,
  replaceHotelImages,
  deleteHotelImage,
};
