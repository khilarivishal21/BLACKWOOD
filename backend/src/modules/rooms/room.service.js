const ApiError = require('../../utils/ApiError');
const { ACTIVE_BOOKING_STATUSES } = require('../../utils/constants');
const { uploadImage, deleteImage } = require('../../services/storage/storage.service');
const Hotel = require('../hotels/hotel.model');
const Booking = require('../bookings/booking.model');
const Room = require('./room.model');

const ALLOWED_ROOM_TRANSITIONS = {
  AVAILABLE: ['MAINTENANCE', 'INACTIVE'],
  MAINTENANCE: ['AVAILABLE', 'INACTIVE'],
  INACTIVE: ['AVAILABLE', 'MAINTENANCE'],
};

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const formatRoom = (room) => ({
  id: room._id.toString(),
  hotelId: room.hotelId.toString(),
  roomNumber: room.roomNumber,
  title: room.title,
  type: room.type,
  description: room.description,
  pricePerNight: room.pricePerNight,
  currency: room.currency,
  maxOccupancy: room.maxOccupancy,
  bedCount: room.bedCount,
  bedType: room.bedType,
  bedConfiguration: room.bedConfiguration,
  sizeSqFt: room.sizeSqFt || null,
  amenities: room.amenities,
  images: room.images,
  imageAssets: room.imageAssets || [],
  status: room.status,
  isActive: room.isActive,
  createdAt: room.createdAt,
  updatedAt: room.updatedAt,
});

const loadHotelAndAuthorize = async (hotelId, actor) => {
  const hotel = await Hotel.findById(hotelId);
  if (!hotel) {
    throw new ApiError(404, 'Hotel not found');
  }
  if (actor.role !== 'ADMIN' && (!hotel.ownerId || hotel.ownerId.toString() !== actor.id)) {
    throw new ApiError(403, 'You are not authorized to manage rooms for this hotel');
  }
  return hotel;
};

const hasActiveBookings = async (roomId) => {
  const now = new Date();
  const active = await Booking.exists({
    roomId,
    status: { $in: ACTIVE_BOOKING_STATUSES },
    $or: [{ status: { $ne: 'pending' } }, { expiresAt: { $gt: now } }],
  });
  return Boolean(active);
};

const createRoom = async (hotelId, actor, payload) => {
  await loadHotelAndAuthorize(hotelId, actor);

  const normalizedRoomNumber = String(payload.roomNumber).trim().toUpperCase();
  const duplicate = await Room.findOne({ hotelId, roomNumber: normalizedRoomNumber });
  if (duplicate) {
    throw new ApiError(409, `Room number '${normalizedRoomNumber}' already exists in this hotel`);
  }

  const status = payload.status || 'AVAILABLE';
  const bedCount = payload.bedCount !== undefined ? Number(payload.bedCount) : 1;
  const bedType = payload.bedType || 'King';

  const room = await Room.create({
    hotelId,
    roomNumber: normalizedRoomNumber,
    title: payload.title || `${payload.type} ${normalizedRoomNumber}`,
    type: payload.type,
    description: payload.description,
    pricePerNight: Number(payload.pricePerNight),
    currency: payload.currency || 'USD',
    maxOccupancy: Number(payload.maxOccupancy),
    bedCount,
    bedType,
    bedConfiguration:
      payload.bedConfiguration || `${bedCount} ${bedType} Bed${bedCount > 1 ? 's' : ''}`,
    sizeSqFt: payload.sizeSqFt !== undefined ? Number(payload.sizeSqFt) : undefined,
    amenities: payload.amenities || [],
    images: payload.images || [],
    status,
    isActive: status === 'AVAILABLE',
  });

  return formatRoom(room);
};

const listHotelRooms = async (hotelId, queryParams, actor = null) => {
  const hotel = await Hotel.findById(hotelId);
  if (!hotel) {
    throw new ApiError(404, 'Hotel not found');
  }

  const isOwnerOrAdmin =
    actor &&
    (actor.role === 'ADMIN' || (hotel.ownerId && hotel.ownerId.toString() === actor.id));

  if (!isOwnerOrAdmin && !(hotel.approvalStatus === 'APPROVED' && hotel.isActive)) {
    throw new ApiError(404, 'Hotel not found');
  }

  const page = Math.max(parseInt(queryParams.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(queryParams.limit, 10) || 10, 1), 50);
  const skip = (page - 1) * limit;

  const filter = { hotelId };

  if (!isOwnerOrAdmin) {
    filter.status = 'AVAILABLE';
    filter.isActive = true;
  } else if (queryParams.status) {
    filter.status = queryParams.status;
  }

  if (queryParams.search) {
    const regex = new RegExp(escapeRegex(queryParams.search.trim()), 'i');
    filter.$or = [{ roomNumber: regex }, { title: regex }];
  }

  if (queryParams.roomNumber) {
    filter.roomNumber = new RegExp(`^${escapeRegex(queryParams.roomNumber.trim())}$`, 'i');
  }

  if (queryParams.type) {
    filter.type = queryParams.type;
  }

  if (queryParams.minPrice !== undefined || queryParams.maxPrice !== undefined) {
    filter.pricePerNight = {};
    if (queryParams.minPrice !== undefined) {
      filter.pricePerNight.$gte = Number(queryParams.minPrice);
    }
    if (queryParams.maxPrice !== undefined) {
      filter.pricePerNight.$lte = Number(queryParams.maxPrice);
    }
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

  const sortField = queryParams.sortBy || 'pricePerNight';
  const sortOrder = queryParams.order === 'desc' ? -1 : 1;
  const sort = { [sortField]: sortOrder, createdAt: -1 };

  const [rooms, total] = await Promise.all([
    Room.find(filter).sort(sort).skip(skip).limit(limit),
    Room.countDocuments(filter),
  ]);

  return {
    items: rooms.map(formatRoom),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
};

const getRoomById = async (hotelId, roomId, actor = null) => {
  const hotel = await Hotel.findById(hotelId);
  if (!hotel) {
    throw new ApiError(404, 'Hotel not found');
  }

  const room = await Room.findOne({ _id: roomId, hotelId });
  if (!room) {
    throw new ApiError(404, 'Room not found in this hotel');
  }

  const isOwnerOrAdmin =
    actor &&
    (actor.role === 'ADMIN' || (hotel.ownerId && hotel.ownerId.toString() === actor.id));

  if (
    !isOwnerOrAdmin &&
    !(hotel.approvalStatus === 'APPROVED' && hotel.isActive && room.status === 'AVAILABLE' && room.isActive)
  ) {
    throw new ApiError(404, 'Room not found');
  }

  return formatRoom(room);
};

const updateRoom = async (hotelId, roomId, actor, payload) => {
  await loadHotelAndAuthorize(hotelId, actor);

  const room = await Room.findOne({ _id: roomId, hotelId });
  if (!room) {
    throw new ApiError(404, 'Room not found in this hotel');
  }

  if (payload.roomNumber !== undefined) {
    const normalized = String(payload.roomNumber).trim().toUpperCase();
    if (normalized !== room.roomNumber) {
      const exists = await Room.findOne({ hotelId, roomNumber: normalized });
      if (exists) {
        throw new ApiError(409, `Room number '${normalized}' already exists in this hotel`);
      }
      room.roomNumber = normalized;
    }
  }

  const updatableFields = [
    'title',
    'type',
    'description',
    'pricePerNight',
    'currency',
    'maxOccupancy',
    'bedCount',
    'bedType',
    'bedConfiguration',
    'sizeSqFt',
    'amenities',
    'images',
  ];

  for (const field of updatableFields) {
    if (payload[field] !== undefined) {
      room[field] = payload[field];
    }
  }

  await room.save();
  return formatRoom(room);
};

const updateRoomStatus = async (hotelId, roomId, actor, nextStatus) => {
  await loadHotelAndAuthorize(hotelId, actor);

  const room = await Room.findOne({ _id: roomId, hotelId });
  if (!room) {
    throw new ApiError(404, 'Room not found in this hotel');
  }

  if (room.status === nextStatus) {
    throw new ApiError(400, `Room is already in '${nextStatus}' status`);
  }

  if (!ALLOWED_ROOM_TRANSITIONS[room.status]?.includes(nextStatus)) {
    throw new ApiError(409, `Cannot transition room from '${room.status}' to '${nextStatus}'`);
  }

  if (nextStatus === 'INACTIVE' && (await hasActiveBookings(room._id))) {
    throw new ApiError(409, 'Cannot deactivate room while active bookings exist');
  }

  room.status = nextStatus;
  room.isActive = nextStatus === 'AVAILABLE';
  await room.save();
  return formatRoom(room);
};

const deactivateRoom = async (hotelId, roomId, actor) => {
  await loadHotelAndAuthorize(hotelId, actor);

  const room = await Room.findOne({ _id: roomId, hotelId });
  if (!room) {
    throw new ApiError(404, 'Room not found in this hotel');
  }

  if (await hasActiveBookings(room._id)) {
    throw new ApiError(409, 'Cannot deactivate room while active bookings exist');
  }

  room.status = 'INACTIVE';
  room.isActive = false;
  await room.save();
  return formatRoom(room);
};

const addRoomImages = async (hotelId, roomId, actor, files) => {
  if (!files || files.length === 0) {
    throw new ApiError(400, 'At least one image file is required');
  }

  await loadHotelAndAuthorize(hotelId, actor);

  const room = await Room.findOne({ _id: roomId, hotelId });
  if (!room) {
    throw new ApiError(404, 'Room not found in this hotel');
  }

  const folder = `hotels/${hotelId}/rooms/${room._id.toString()}`;
  const uploaded = await Promise.all(files.map((file) => uploadImage(file, folder)));
  const newUrls = uploaded.map((item) => item.url);
  const newAssets = uploaded.map((item) => ({
    url: item.url,
    publicId: item.publicId,
    provider: item.provider,
  }));

  room.images = [...room.images, ...newUrls];
  room.imageAssets = [...(room.imageAssets || []), ...newAssets];
  await room.save();

  return {
    uploaded,
    images: room.images,
    imageAssets: room.imageAssets,
  };
};

const deleteRoomImage = async (hotelId, roomId, actor, { publicId, url } = {}) => {
  if (!publicId && !url) {
    throw new ApiError(400, 'Either publicId or url is required to delete an image');
  }

  await loadHotelAndAuthorize(hotelId, actor);

  const room = await Room.findOne({ _id: roomId, hotelId });
  if (!room) {
    throw new ApiError(404, 'Room not found in this hotel');
  }

  const currentAssets = room.imageAssets || [];
  const asset = currentAssets.find(
    (a) => (publicId && a.publicId === publicId) || (url && a.url === url)
  );

  if (!asset) {
    throw new ApiError(404, 'Room image not found');
  }

  await deleteImage(asset.publicId, asset.provider);

  room.imageAssets = currentAssets.filter(
    (a) => !(a.publicId === asset.publicId && a.url === asset.url)
  );
  room.images = room.images.filter((imgUrl) => imgUrl !== asset.url);
  await room.save();

  return {
    deleted: { publicId: asset.publicId, url: asset.url, provider: asset.provider },
    images: room.images,
    imageAssets: room.imageAssets,
  };
};

module.exports = {
  createRoom,
  listHotelRooms,
  getRoomById,
  updateRoom,
  updateRoomStatus,
  deactivateRoom,
  addRoomImages,
  deleteRoomImage,
  ALLOWED_ROOM_TRANSITIONS,
};
