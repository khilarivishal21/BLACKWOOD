const ApiError = require('../../utils/ApiError');
const { ACTIVE_BOOKING_STATUSES } = require('../../utils/constants');
const { normalizeToUTCMidnight, calculateNights } = require('../../utils/validators');
const Hotel = require('../../modules/hotels/hotel.model');
const Room = require('../../modules/rooms/room.model');
const Booking = require('../../modules/bookings/booking.model');

const parseAvailabilityDates = (checkInInput, checkOutInput) => {
  const checkInDate = normalizeToUTCMidnight(checkInInput);
  const checkOutDate = normalizeToUTCMidnight(checkOutInput);

  if (!checkInDate || !checkOutDate) {
    throw new ApiError(400, 'Invalid checkIn or checkOut date');
  }

  const todayUTC = normalizeToUTCMidnight(new Date());
  if (checkInDate < todayUTC) {
    throw new ApiError(400, 'Check-in date cannot be in the past');
  }

  if (checkOutDate <= checkInDate) {
    throw new ApiError(400, 'Check-out date must be after check-in date');
  }

  const nights = calculateNights(checkInDate, checkOutDate);
  if (nights < 1) {
    throw new ApiError(400, 'Stay must be at least 1 night');
  }

  return { checkInDate, checkOutDate, nights };
};

const buildActiveOverlapQuery = ({ roomIds, checkInDate, checkOutDate, now = new Date() }) => ({
  roomId: Array.isArray(roomIds) ? { $in: roomIds } : roomIds,
  status: { $in: ACTIVE_BOOKING_STATUSES },
  checkInDate: { $lt: checkOutDate },
  checkOutDate: { $gt: checkInDate },
  $or: [
    { status: { $nin: ['PENDING', 'pending'] } },
    { expiresAt: { $gt: now } },
  ],
});

const getUnavailableRoomIdSet = async ({ roomIds, checkInDate, checkOutDate }) => {
  if (!roomIds || roomIds.length === 0) {
    return new Set();
  }
  const bookedIds = await Booking.distinct(
    'roomId',
    buildActiveOverlapQuery({ roomIds, checkInDate, checkOutDate })
  );
  return new Set(bookedIds.map((id) => id.toString()));
};

/**
 * Evaluates room availability & capacity for a list of rooms within a hotel.
 * Note: Search/availability results are advisory; booking creation re-validates inside an ACID transaction.
 */
const evaluateRoomsAvailability = (
  rooms,
  unavailableRoomIds,
  { requiredRooms = 1, totalGuests = 1 } = {}
) => {
  const availableRooms = [];
  const typeSummaryMap = new Map();

  for (const room of rooms) {
    const idStr = room._id.toString();
    const isAvailable = !unavailableRoomIds.has(idStr);

    if (!typeSummaryMap.has(room.type)) {
      typeSummaryMap.set(room.type, {
        type: room.type,
        totalQuantity: 0,
        availableQuantity: 0,
        unavailableQuantity: 0,
        maxOccupancy: room.maxOccupancy,
        minPrice: room.pricePerNight,
        maxPrice: room.pricePerNight,
      });
    }

    const summary = typeSummaryMap.get(room.type);
    summary.totalQuantity += 1;
    summary.maxOccupancy = Math.max(summary.maxOccupancy, room.maxOccupancy);
    summary.minPrice = Math.min(summary.minPrice, room.pricePerNight);
    summary.maxPrice = Math.max(summary.maxPrice, room.pricePerNight);

    if (isAvailable) {
      summary.availableQuantity += 1;
      availableRooms.push(room);
    } else {
      summary.unavailableQuantity += 1;
    }
  }

  // Check if at least `requiredRooms` can accommodate `totalGuests`
  const sortedByOccupancy = [...availableRooms].sort(
    (a, b) => b.maxOccupancy - a.maxOccupancy
  );
  const topRoomsCapacity = sortedByOccupancy
    .slice(0, requiredRooms)
    .reduce((sum, r) => sum + r.maxOccupancy, 0);
  const totalAvailableCapacity = availableRooms.reduce((sum, r) => sum + r.maxOccupancy, 0);

  const hasEnoughRooms = availableRooms.length >= requiredRooms;
  const hasEnoughCapacity = topRoomsCapacity >= totalGuests;

  const prices = availableRooms.map((r) => r.pricePerNight);
  const minAvailablePrice = prices.length > 0 ? Math.min(...prices) : null;
  const maxAvailablePrice = prices.length > 0 ? Math.max(...prices) : null;

  const allRoomTypes = Array.from(typeSummaryMap.values());
  const availableRoomTypes = allRoomTypes.filter((t) => t.availableQuantity > 0);
  const unavailableRoomTypes = allRoomTypes
    .filter((t) => t.availableQuantity === 0)
    .map((t) => t.type);

  return {
    isBookable: hasEnoughRooms && hasEnoughCapacity,
    availableRooms,
    availableQuantity: availableRooms.length,
    totalCapacity: totalAvailableCapacity,
    minAvailablePrice,
    maxAvailablePrice,
    availableRoomTypes,
    unavailableRoomTypes,
  };
};

const getHotelAvailability = async ({
  hotelId,
  roomId,
  checkIn,
  checkOut,
  adults = 1,
  children = 0,
  rooms = 1,
  roomType,
  minPrice,
  maxPrice,
}) => {
  const dates = parseAvailabilityDates(checkIn, checkOut);
  const totalGuests = Number(adults) + Number(children);
  const requiredRooms = Number(rooms);

  const hotel = await Hotel.findOne({
    _id: hotelId,
    approvalStatus: 'APPROVED',
    isActive: true,
  }).select('_id name slug address category starRating averageRating totalReviews');

  if (!hotel) {
    throw new ApiError(404, 'Hotel not found or unavailable');
  }

  const roomFilter = { hotelId: hotel._id, isActive: true };
  if (roomId) roomFilter._id = roomId;
  if (roomType) roomFilter.type = roomType;
  if (minPrice !== undefined || maxPrice !== undefined) {
    roomFilter.pricePerNight = {};
    if (minPrice !== undefined) roomFilter.pricePerNight.$gte = Number(minPrice);
    if (maxPrice !== undefined) roomFilter.pricePerNight.$lte = Number(maxPrice);
  }

  const hotelRooms = await Room.find(roomFilter).select(
    '_id roomNumber title type pricePerNight currency maxOccupancy bedConfiguration amenities images'
  );

  const unavailableSet = await getUnavailableRoomIdSet({
    roomIds: hotelRooms.map((r) => r._id),
    checkInDate: dates.checkInDate,
    checkOutDate: dates.checkOutDate,
  });

  const evaluation = evaluateRoomsAvailability(hotelRooms, unavailableSet, {
    requiredRooms,
    totalGuests,
  });

  return {
    hotelId: hotel._id.toString(),
    hotelName: hotel.name,
    checkInDate: dates.checkInDate,
    checkOutDate: dates.checkOutDate,
    nights: dates.nights,
    requestedGuests: totalGuests,
    requestedRooms: requiredRooms,
    available: evaluation.isBookable,
    availableQuantity: evaluation.availableQuantity,
    minAvailablePrice: evaluation.minAvailablePrice,
    maxAvailablePrice: evaluation.maxAvailablePrice,
    availableRoomTypes: evaluation.availableRoomTypes,
    unavailableRoomTypes: evaluation.unavailableRoomTypes,
    rooms: evaluation.availableRooms.map((r) => ({
      id: r._id.toString(),
      roomNumber: r.roomNumber,
      title: r.title,
      type: r.type,
      pricePerNight: r.pricePerNight,
      currency: r.currency,
      maxOccupancy: r.maxOccupancy,
      bedConfiguration: r.bedConfiguration,
      amenities: r.amenities,
      images: r.images,
    })),
  };
};

module.exports = {
  parseAvailabilityDates,
  buildActiveOverlapQuery,
  getUnavailableRoomIdSet,
  evaluateRoomsAvailability,
  getHotelAvailability,
};
