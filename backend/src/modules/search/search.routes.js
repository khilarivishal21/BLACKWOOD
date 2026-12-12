const express = require('express');
const validateRequest = require('../../middleware/validateRequest');
const { searchRateLimiter } = require('../../middleware/rateLimiter');
const searchController = require('./search.controller');
const {
  searchHotelsValidation,
  searchHotelDetailValidation,
  searchAvailabilityValidation,
  suggestionsValidation,
} = require('./search.validation');

const router = express.Router();

router.use(searchRateLimiter);

router.get('/hotels', searchHotelsValidation, validateRequest, searchController.searchHotels);

router.get(
  '/hotels/:hotelId',
  searchHotelDetailValidation,
  validateRequest,
  searchController.getSearchHotelDetails
);

router.get(
  '/availability',
  searchAvailabilityValidation,
  validateRequest,
  searchController.checkAvailability
);

router.get('/filters', searchController.getSearchFilters);

router.get('/popular-destinations', searchController.getPopularDestinations);

router.get(
  '/suggestions',
  suggestionsValidation,
  validateRequest,
  searchController.getSuggestions
);

module.exports = router;
