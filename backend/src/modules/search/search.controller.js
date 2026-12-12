const ApiResponse = require('../../utils/ApiResponse');
const asyncHandler = require('../../utils/asyncHandler');
const availabilityService = require('../../services/availability/availability.service');
const searchService = require('./search.service');

const searchHotels = asyncHandler(async (req, res) => {
  const result = await searchService.searchHotels(req.query);
  res.status(200).json(new ApiResponse(200, 'Hotels retrieved successfully', result));
});

const getSearchHotelDetails = asyncHandler(async (req, res) => {
  const result = await searchService.getSearchHotelDetails(req.params.hotelId, req.query);
  res.status(200).json(new ApiResponse(200, 'Hotel details and availability retrieved', result));
});

const checkAvailability = asyncHandler(async (req, res) => {
  const result = await availabilityService.getHotelAvailability(req.query);
  res.status(200).json(new ApiResponse(200, 'Availability checked successfully', result));
});

const getSearchFilters = asyncHandler(async (_req, res) => {
  const filters = await searchService.getSearchFilters();
  res.status(200).json(new ApiResponse(200, 'Search filters retrieved', filters));
});

const getPopularDestinations = asyncHandler(async (_req, res) => {
  const destinations = await searchService.getPopularDestinations();
  res
    .status(200)
    .json(new ApiResponse(200, 'Popular destinations retrieved', { items: destinations }));
});

const getSuggestions = asyncHandler(async (req, res) => {
  const suggestions = await searchService.getSuggestions(req.query.q);
  res.status(200).json(new ApiResponse(200, 'Suggestions retrieved', suggestions));
});

module.exports = {
  searchHotels,
  getSearchHotelDetails,
  checkAvailability,
  getSearchFilters,
  getPopularDestinations,
  getSuggestions,
};
