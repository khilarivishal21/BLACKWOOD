const ApiError = require('../../utils/ApiError');
const env = require('../../config/env');
const { HOTEL_CATEGORIES, ROOM_TYPES } = require('../../utils/constants');
const availabilityService = require('../../services/availability/availability.service');
const cacheService = require('../../services/cache/cache.service');
const Hotel = require('../hotels/hotel.model');
const Room = require('../rooms/room.model');

const CACHE_TTL_SECONDS = env.searchCacheTtlSeconds || 300;

const escapeRegex = (text) => String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const formatHotelSearchResult = (hotel, avail) => ({
  id: hotel._id.toString(),
  name: hotel.name,
  slug: hotel.slug,
  description: hotel.description,
  city: hotel.address?.city || null,
  country: hotel.address?.country || null,
  address: hotel.address,
  location:
    hotel.location?.coordinates?.length === 2
      ? {
          longitude: hotel.location.coordinates[0],
          latitude: hotel.location.coordinates[1],
        }
      : null,
  images: hotel.images || [],
  category: hotel.category,
  starRating: hotel.starRating,
  amenities: hotel.amenities || [],
  averageRating: hotel.averageRating || 0,
  totalReviews: hotel.totalReviews || 0,
  availableRoomTypes: avail.availableRoomTypes,
  roomCapacity: avail.totalCapacity,
  availableQuantity: avail.availableQuantity,
  minAvailablePrice: avail.minAvailablePrice,
  maxAvailablePrice: avail.maxAvailablePrice,
});

const sortSearchResults = (items, sortOption = 'recommended') => {
  const copy = [...items];
  switch (sortOption) {
    case 'price_asc':
      return copy.sort((a, b) => (a.minAvailablePrice ?? Infinity) - (b.minAvailablePrice ?? Infinity));
    case 'price_desc':
      return copy.sort((a, b) => (b.minAvailablePrice ?? 0) - (a.minAvailablePrice ?? 0));
    case 'rating':
      return copy.sort(
        (a, b) =>
          b.averageRating - a.averageRating ||
          b.starRating - a.starRating ||
          b.totalReviews - a.totalReviews
      );
    case 'popular':
      return copy.sort(
        (a, b) => b.totalReviews - a.totalReviews || b.averageRating - a.averageRating
      );
    case 'newest':
      return copy.sort((a, b) => new Date(b._createdAt) - new Date(a._createdAt));
    case 'recommended':
    default: {
      const score = (item) =>
        item.averageRating * 2 + item.starRating + Math.min(item.totalReviews, 50) * 0.05;
      return copy.sort((a, b) => score(b) - score(a));
    }
  }
};

const searchHotels = async (queryParams) => {
  const page = Math.max(parseInt(queryParams.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(queryParams.limit, 10) || 10, 1), 50);
  const adults = parseInt(queryParams.adults, 10) || 1;
  const children = parseInt(queryParams.children, 10) || 0;
  const requiredRooms = parseInt(queryParams.rooms, 10) || 1;
  const totalGuests = adults + children;

  let dates = null;
  if (queryParams.checkIn && queryParams.checkOut) {
    dates = availabilityService.parseAvailabilityDates(
      queryParams.checkIn,
      queryParams.checkOut
    );
  }

  const hotelFilter = {
    approvalStatus: 'APPROVED',
    isActive: true,
  };

  if (queryParams.city) {
    hotelFilter['address.city'] = new RegExp(
      `^${escapeRegex(queryParams.city.trim())}$`,
      'i'
    );
  }

  const textQuery = (queryParams.q || queryParams.search || '').trim();
  if (textQuery) {
    const regex = new RegExp(escapeRegex(textQuery), 'i');
    hotelFilter.$or = [
      { name: regex },
      { 'address.city': regex },
      { 'address.country': regex },
      { description: regex },
    ];
  }

  if (queryParams.location) {
    const locRegex = new RegExp(escapeRegex(queryParams.location.trim()), 'i');
    hotelFilter.$and = hotelFilter.$and || [];
    hotelFilter.$and.push({
      $or: [
        { 'address.city': locRegex },
        { 'address.state': locRegex },
        { 'address.country': locRegex },
      ],
    });
  }

  if (queryParams.category) {
    hotelFilter.category = queryParams.category;
  }

  if (queryParams.starRating) {
    hotelFilter.starRating = { $gte: Number(queryParams.starRating) };
  }

  if (queryParams.rating) {
    const minRating = Number(queryParams.rating);
    hotelFilter.$and = hotelFilter.$and || [];
    hotelFilter.$and.push({
      $or: [
        { averageRating: { $gte: minRating } },
        { totalReviews: 0, starRating: { $gte: minRating } },
      ],
    });
  }

  if (queryParams.amenities) {
    const requested = String(queryParams.amenities)
      .split(',')
      .map((a) => a.trim())
      .filter(Boolean);
    if (requested.length > 0) {
      hotelFilter.amenities = {
        $all: requested.map((a) => new RegExp(`^${escapeRegex(a)}$`, 'i')),
      };
    }
  }

  // Query 1: Fetch matching approved & active hotels with projection (no private owner data)
  const hotels = await Hotel.find(hotelFilter).select(
    '_id name slug description category address location images starRating amenities averageRating totalReviews createdAt'
  );

  if (hotels.length === 0) {
    return {
      items: [],
      pagination: { page, limit, total: 0, totalPages: 1 },
    };
  }

  const hotelIds = hotels.map((h) => h._id);

  // Query 2: Fetch all matching active rooms across candidate hotels (no N+1!)
  const roomFilter = {
    hotelId: { $in: hotelIds },
    isActive: true,
  };
  if (queryParams.roomType) {
    roomFilter.type = queryParams.roomType;
  }
  if (queryParams.minPrice !== undefined || queryParams.maxPrice !== undefined) {
    roomFilter.pricePerNight = {};
    if (queryParams.minPrice !== undefined) {
      roomFilter.pricePerNight.$gte = Number(queryParams.minPrice);
    }
    if (queryParams.maxPrice !== undefined) {
      roomFilter.pricePerNight.$lte = Number(queryParams.maxPrice);
    }
  }

  const allRooms = await Room.find(roomFilter).select(
    '_id hotelId type pricePerNight maxOccupancy'
  );

  // Query 3: Fetch all conflicting roomIds in one batch query when dates are provided
  let unavailableSet = new Set();
  if (dates && allRooms.length > 0) {
    unavailableSet = await availabilityService.getUnavailableRoomIdSet({
      roomIds: allRooms.map((r) => r._id),
      checkInDate: dates.checkInDate,
      checkOutDate: dates.checkOutDate,
    });
  }

  const roomsByHotel = new Map();
  for (const room of allRooms) {
    const hId = room.hotelId.toString();
    if (!roomsByHotel.has(hId)) roomsByHotel.set(hId, []);
    roomsByHotel.get(hId).push(room);
  }

  const enriched = [];
  for (const hotel of hotels) {
    const hotelRooms = roomsByHotel.get(hotel._id.toString()) || [];
    if (hotelRooms.length === 0) continue;

    const avail = availabilityService.evaluateRoomsAvailability(
      hotelRooms,
      unavailableSet,
      { requiredRooms, totalGuests }
    );

    if (!avail.isBookable) continue;

    const formatted = formatHotelSearchResult(hotel, avail);
    formatted._createdAt = hotel.createdAt;
    enriched.push(formatted);
  }

  const sorted = sortSearchResults(enriched, queryParams.sort).map(
    ({ _createdAt, ...rest }) => rest
  );

  const total = sorted.length;
  const start = (page - 1) * limit;
  const pagedItems = sorted.slice(start, start + limit);

  return {
    items: pagedItems,
    ...(dates
      ? {
          searchWindow: {
            checkInDate: dates.checkInDate,
            checkOutDate: dates.checkOutDate,
            nights: dates.nights,
          },
        }
      : {}),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
};

const getSearchHotelDetails = async (hotelId, queryParams) => {
  const hotel = await Hotel.findOne({
    _id: hotelId,
    approvalStatus: 'APPROVED',
    isActive: true,
  }).select(
    '_id name slug description category address location contactNumber email starRating amenities facilities images policies averageRating totalReviews'
  );

  if (!hotel) {
    throw new ApiError(404, 'Hotel not found or unavailable');
  }

  let availability = null;
  if (queryParams.checkIn && queryParams.checkOut) {
    availability = await availabilityService.getHotelAvailability({
      hotelId,
      checkIn: queryParams.checkIn,
      checkOut: queryParams.checkOut,
      adults: queryParams.adults || 1,
      children: queryParams.children || 0,
      rooms: queryParams.rooms || 1,
    });
  } else {
    const activeRooms = await Room.find({ hotelId: hotel._id, isActive: true }).select(
      '_id roomNumber title type pricePerNight currency maxOccupancy bedConfiguration amenities images'
    );
    const evalRes = availabilityService.evaluateRoomsAvailability(activeRooms, new Set(), {
      requiredRooms: Number(queryParams.rooms) || 1,
      totalGuests: (Number(queryParams.adults) || 1) + (Number(queryParams.children) || 0),
    });
    availability = {
      available: evalRes.isBookable,
      availableQuantity: evalRes.availableQuantity,
      minAvailablePrice: evalRes.minAvailablePrice,
      maxAvailablePrice: evalRes.maxAvailablePrice,
      availableRoomTypes: evalRes.availableRoomTypes,
      unavailableRoomTypes: evalRes.unavailableRoomTypes,
      rooms: activeRooms.map((r) => ({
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
  }

  return {
    hotel: {
      id: hotel._id.toString(),
      name: hotel.name,
      slug: hotel.slug,
      description: hotel.description,
      category: hotel.category,
      address: hotel.address,
      location:
        hotel.location?.coordinates?.length === 2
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
      policies: hotel.policies,
      averageRating: hotel.averageRating,
      totalReviews: hotel.totalReviews,
    },
    availability,
  };
};

const getSearchFilters = async () => {
  const cached = await cacheService.getJson('search:filters');
  if (cached) return cached;

  const [hotelAgg, priceAgg] = await Promise.all([
    Hotel.aggregate([
      { $match: { approvalStatus: 'APPROVED', isActive: true } },
      {
        $group: {
          _id: null,
          cities: { $addToSet: '$address.city' },
          amenitiesList: { $push: '$amenities' },
        },
      },
    ]),
    Room.aggregate([
      { $match: { isActive: true } },
      {
        $group: {
          _id: null,
          minPrice: { $min: '$pricePerNight' },
          maxPrice: { $max: '$pricePerNight' },
        },
      },
    ]),
  ]);

  const amenitiesSet = new Set();
  for (const arr of hotelAgg[0]?.amenitiesList || []) {
    for (const item of arr || []) amenitiesSet.add(item);
  }

  const result = {
    categories: HOTEL_CATEGORIES,
    roomTypes: ROOM_TYPES.filter((t) => t === t.toUpperCase()),
    cities: (hotelAgg[0]?.cities || []).sort(),
    amenities: Array.from(amenitiesSet).sort(),
    priceRange: {
      min: priceAgg[0]?.minPrice ?? 0,
      max: priceAgg[0]?.maxPrice ?? 0,
    },
  };

  await cacheService.setJson('search:filters', result, CACHE_TTL_SECONDS);
  return result;
};

const getPopularDestinations = async () => {
  const cached = await cacheService.getJson('search:popular_destinations');
  if (cached) return cached;

  const destinations = await Hotel.aggregate([
    { $match: { approvalStatus: 'APPROVED', isActive: true } },
    {
      $group: {
        _id: { city: '$address.city', country: '$address.country' },
        hotelCount: { $sum: 1 },
        avgRating: { $avg: '$averageRating' },
        maxStarRating: { $max: '$starRating' },
        sampleImage: { $first: { $arrayElemAt: ['$images', 0] } },
      },
    },
    { $sort: { hotelCount: -1, avgRating: -1 } },
    { $limit: 10 },
    {
      $project: {
        _id: 0,
        city: '$_id.city',
        country: '$_id.country',
        hotelCount: 1,
        avgRating: { $round: ['$avgRating', 2] },
        maxStarRating: 1,
        sampleImage: 1,
      },
    },
  ]);

  await cacheService.setJson('search:popular_destinations', destinations, CACHE_TTL_SECONDS);
  return destinations;
};

const getSuggestions = async (q) => {
  const regex = new RegExp(escapeRegex(q.trim()), 'i');
  const hotels = await Hotel.find({
    approvalStatus: 'APPROVED',
    isActive: true,
    $or: [{ name: regex }, { 'address.city': regex }, { 'address.country': regex }],
  })
    .select('_id name address.city address.country category')
    .limit(10);

  const citySet = new Set();
  const cities = [];
  const hotelMatches = [];

  for (const h of hotels) {
    hotelMatches.push({
      id: h._id.toString(),
      name: h.name,
      city: h.address?.city,
      country: h.address?.country,
      category: h.category,
    });
    if (h.address?.city && regex.test(h.address.city) && !citySet.has(h.address.city)) {
      citySet.add(h.address.city);
      cities.push({ city: h.address.city, country: h.address.country });
    }
  }

  return { cities, hotels: hotelMatches };
};

module.exports = {
  searchHotels,
  getSearchHotelDetails,
  getSearchFilters,
  getPopularDestinations,
  getSuggestions,
  clearStaticCache: async () => {
    cacheService.clearMemoryCache();
    await cacheService.del('search:filters');
    await cacheService.del('search:popular_destinations');
  },
};
