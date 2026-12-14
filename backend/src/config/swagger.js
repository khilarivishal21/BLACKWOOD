const swaggerJsdoc = require('swagger-jsdoc');
const env = require('./env');
const {
  USER_ROLES,
  HOTEL_CATEGORIES,
  HOTEL_APPROVAL_STATUSES,
  ROOM_TYPES,
  ROOM_STATUSES,
  BOOKING_STATUSES,
  PAYMENT_METHODS,
  SUPPORTED_CURRENCIES,
} = require('../utils/constants');

const jsonRef = (schemaName) => ({
  content: {
    'application/json': {
      schema: { $ref: `#/components/schemas/${schemaName}` },
    },
  },
});

const errorResponses = {
  400: { description: 'Validation or bad request error', ...jsonRef('ErrorResponse') },
  401: { description: 'Missing, invalid, or expired JWT token', ...jsonRef('ErrorResponse') },
  403: { description: 'Insufficient role or ownership permissions', ...jsonRef('ErrorResponse') },
  404: { description: 'Resource not found', ...jsonRef('ErrorResponse') },
  409: { description: 'Conflict (duplicate record, overlap, or expired hold)', ...jsonRef('ErrorResponse') },
};

const swaggerDefinition = {
  openapi: '3.0.3',
  info: {
    title: 'BLACKWOOD Hotel Reservation Platform',
    version: '1.0.0',
    description:
      'Luxury Stays. Seamless Reservations. RESTful API documentation for the BLACKWOOD modular monolithic backend.\n\n' +
      '**Roles:** `USER` (default customer), `HOTEL_OWNER` (manages own properties & rooms), `ADMIN` (platform approvals & oversight).',
  },
  servers: [
    {
      url: `http://localhost:${env.port}/api/v1`,
      description: 'Development Server',
    },
    {
      url: process.env.PRODUCTION_API_URL || 'https://api.blackwood.example/api/v1',
      description: 'Production Server',
    },
  ],
  tags: [
    { name: 'Health', description: 'Service and MongoDB Atlas health status' },
    { name: 'Authentication', description: 'Registration, login, JWT refresh rotation, logout, and password recovery' },
    { name: 'Users', description: 'Authenticated user profile and password management' },
    { name: 'Hotels', description: 'Public discovery, owner management, admin approval, and image lifecycle' },
    { name: 'Rooms', description: 'Hotel-scoped room inventory, status transitions, and room images' },
    { name: 'Bookings', description: 'Availability checks, transactional reservations, confirmation, and cancellation' },
    { name: 'Payments', description: 'Razorpay order creation, signature verification, webhooks, and refunds' },
    { name: 'Reviews', description: 'Verified stay reviews, rating aggregation, and admin moderation' },
    { name: 'Search & Availability', description: 'Public hotel discovery, real-time date availability, filters, and suggestions' },
    { name: 'Admin', description: 'Platform overview, analytics, user/hotel/payment/review administration' },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Paste your JWT accessToken obtained from /auth/login or /auth/register.',
      },
    },
    schemas: {
      ErrorDetail: {
        type: 'object',
        properties: {
          field: { type: 'string', example: 'email' },
          message: { type: 'string', example: 'Valid email is required' },
        },
      },
      ErrorResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false },
          statusCode: { type: 'integer', example: 400 },
          message: { type: 'string', example: 'Validation failed' },
          errors: { type: 'array', items: { $ref: '#/components/schemas/ErrorDetail' } },
        },
      },
      SuccessMessage: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          statusCode: { type: 'integer', example: 200 },
          message: { type: 'string' },
        },
      },
      Pagination: {
        type: 'object',
        properties: {
          page: { type: 'integer', example: 1 },
          limit: { type: 'integer', example: 10 },
          total: { type: 'integer', example: 25 },
          totalPages: { type: 'integer', example: 3 },
        },
      },
      User: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          fullName: { type: 'string', example: 'Aria Sterling' },
          email: { type: 'string', format: 'email', example: 'aria@blackwood.com' },
          phone: { type: 'string', nullable: true, example: '+91 9820011223' },
          role: { type: 'string', enum: USER_ROLES, example: 'USER' },
          isActive: { type: 'boolean', example: true },
          lastLoginAt: { type: 'string', format: 'date-time', nullable: true },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },
      AuthResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          statusCode: { type: 'integer', example: 200 },
          message: { type: 'string', example: 'Login successful' },
          data: {
            type: 'object',
            properties: {
              user: { $ref: '#/components/schemas/User' },
              accessToken: { type: 'string' },
              refreshToken: { type: 'string' },
            },
          },
        },
      },
      Address: {
        type: 'object',
        required: ['street', 'city', 'country'],
        properties: {
          street: { type: 'string', example: '10 Marine Drive' },
          city: { type: 'string', example: 'Mumbai' },
          state: { type: 'string', example: 'Maharashtra' },
          country: { type: 'string', example: 'India' },
          postalCode: { type: 'string', example: '400001' },
        },
      },
      ImageAsset: {
        type: 'object',
        properties: {
          url: { type: 'string', example: 'https://res.cloudinary.com/demo/image/upload/v1/suite.jpg' },
          publicId: { type: 'string', example: 'blackwood/hotels/675abc/suite' },
          provider: { type: 'string', enum: ['local', 'cloudinary'] },
        },
      },
      Hotel: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          name: { type: 'string', example: 'The Blackwood Aurelia' },
          slug: { type: 'string', example: 'the-blackwood-aurelia-a1b2c3' },
          description: { type: 'string' },
          category: { type: 'string', enum: HOTEL_CATEGORIES },
          address: { $ref: '#/components/schemas/Address' },
          starRating: { type: 'integer', minimum: 1, maximum: 5, example: 5 },
          amenities: { type: 'array', items: { type: 'string' } },
          facilities: { type: 'array', items: { type: 'string' } },
          images: { type: 'array', items: { type: 'string' } },
          imageAssets: { type: 'array', items: { $ref: '#/components/schemas/ImageAsset' } },
          averageRating: { type: 'number', example: 4.9 },
          totalReviews: { type: 'integer', example: 42 },
          approvalStatus: { type: 'string', enum: HOTEL_APPROVAL_STATUSES },
          isActive: { type: 'boolean' },
        },
      },
      Room: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          hotelId: { type: 'string' },
          roomNumber: { type: 'string', example: 'PH-101' },
          title: { type: 'string', example: 'Presidential Penthouse Suite' },
          type: { type: 'string', enum: ROOM_TYPES, example: 'SUITE' },
          description: { type: 'string' },
          pricePerNight: { type: 'number', example: 850 },
          currency: { type: 'string', enum: SUPPORTED_CURRENCIES, example: 'USD' },
          maxOccupancy: { type: 'integer', example: 4 },
          bedCount: { type: 'integer', example: 1 },
          bedType: { type: 'string', example: 'King' },
          bedConfiguration: { type: 'string', example: '1 King Bed' },
          amenities: { type: 'array', items: { type: 'string' } },
          images: { type: 'array', items: { type: 'string' } },
          imageAssets: { type: 'array', items: { $ref: '#/components/schemas/ImageAsset' } },
          status: { type: 'string', enum: ROOM_STATUSES, example: 'AVAILABLE' },
          isActive: { type: 'boolean', example: true },
        },
      },
      Booking: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          bookingReference: { type: 'string', example: 'BW-20261212-5E14518C' },
          userId: { type: 'string' },
          hotelId: { type: 'string' },
          roomId: { type: 'string' },
          checkInDate: { type: 'string', format: 'date-time' },
          checkOutDate: { type: 'string', format: 'date-time' },
          nights: { type: 'integer', example: 2 },
          guestsCount: { type: 'integer', example: 2 },
          pricePerNightSnapshot: { type: 'number', example: 500 },
          taxAmount: { type: 'number', example: 120 },
          totalAmount: { type: 'number', example: 1120 },
          currency: { type: 'string', enum: SUPPORTED_CURRENCIES, example: 'USD' },
          status: { type: 'string', enum: BOOKING_STATUSES, example: 'PENDING' },
          expiresAt: { type: 'string', format: 'date-time', nullable: true },
          expiredAt: { type: 'string', format: 'date-time', nullable: true },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },
    },
  },
  paths: {
    '/health': {
      get: {
        tags: ['Health'],
        summary: 'API and database health check',
        responses: {
          200: {
            description: 'Service operational',
            content: {
              'application/json': {
                example: {
                  success: true,
                  statusCode: 200,
                  message: 'BLACKWOOD API is operational',
                  data: {
                    service: 'BLACKWOOD API',
                    status: 'ok',
                    environment: 'development',
                    database: 'connected',
                  },
                },
              },
            },
          },
        },
      },
    },
    '/auth/register': {
      post: {
        tags: ['Authentication'],
        summary: 'Register a new user (default role: USER)',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['fullName', 'email', 'password'],
                properties: {
                  fullName: { type: 'string', example: 'Vikram Oberoi' },
                  email: { type: 'string', format: 'email', example: 'vikram@blackwood.com' },
                  phone: { type: 'string', example: '+91 9820011223' },
                  password: { type: 'string', example: 'Password123' },
                },
              },
            },
          },
        },
        responses: {
          201: { description: 'User registered', ...jsonRef('AuthResponse') },
          400: errorResponses[400],
          409: errorResponses[409],
        },
      },
    },
    '/auth/login': {
      post: {
        tags: ['Authentication'],
        summary: 'Authenticate with email and password',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                  email: { type: 'string', format: 'email', example: 'vikram@blackwood.com' },
                  password: { type: 'string', example: 'Password123' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Authenticated', ...jsonRef('AuthResponse') },
          401: errorResponses[401],
          403: errorResponses[403],
        },
      },
    },
    '/auth/refresh': {
      post: {
        tags: ['Authentication'],
        summary: 'Rotate refresh token and issue new access token',
        requestBody: {
          required: false,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: { refreshToken: { type: 'string' } },
              },
            },
          },
        },
        responses: {
          200: { description: 'Token refreshed', ...jsonRef('AuthResponse') },
          401: errorResponses[401],
        },
      },
    },
    '/auth/logout': {
      post: {
        tags: ['Authentication'],
        summary: 'Revoke refresh token and clear cookie',
        responses: { 200: { description: 'Logged out', ...jsonRef('SuccessMessage') } },
      },
    },
    '/auth/forgot-password': {
      post: {
        tags: ['Authentication'],
        summary: 'Request password reset token',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email'],
                properties: { email: { type: 'string', format: 'email' } },
              },
            },
          },
        },
        responses: { 200: { description: 'Generic confirmation', ...jsonRef('SuccessMessage') } },
      },
    },
    '/auth/reset-password': {
      post: {
        tags: ['Authentication'],
        summary: 'Reset password using recovery token',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['token', 'newPassword'],
                properties: {
                  token: { type: 'string' },
                  newPassword: { type: 'string', example: 'NewPassword456' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Password reset', ...jsonRef('SuccessMessage') },
          400: errorResponses[400],
        },
      },
    },
    '/users/me': {
      get: {
        tags: ['Users'],
        summary: 'Get current authenticated user profile',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Profile fetched' }, 401: errorResponses[401] },
      },
      patch: {
        tags: ['Users'],
        summary: 'Update fullName or phone (protected fields rejected)',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  fullName: { type: 'string', example: 'Aria Blackwood' },
                  phone: { type: 'string', example: '+44 20 7946 0958' },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'Profile updated' }, 400: errorResponses[400], 401: errorResponses[401] },
      },
    },
    '/users/me/password': {
      patch: {
        tags: ['Users'],
        summary: 'Change authenticated user password',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['currentPassword', 'newPassword'],
                properties: {
                  currentPassword: { type: 'string' },
                  newPassword: { type: 'string' },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'Password changed' }, 400: errorResponses[400], 401: errorResponses[401] },
      },
    },
    '/hotels': {
      get: {
        tags: ['Hotels'],
        summary: 'Search and filter approved active hotels (Public)',
        parameters: [
          { name: 'search', in: 'query', schema: { type: 'string' } },
          { name: 'city', in: 'query', schema: { type: 'string' } },
          { name: 'country', in: 'query', schema: { type: 'string' } },
          { name: 'category', in: 'query', schema: { type: 'string', enum: HOTEL_CATEGORIES } },
          { name: 'amenities', in: 'query', schema: { type: 'string' }, description: 'Comma-separated amenities' },
          { name: 'minRating', in: 'query', schema: { type: 'number', minimum: 1, maximum: 5 } },
          { name: 'sortBy', in: 'query', schema: { type: 'string', enum: ['starRating', 'averageRating', 'createdAt', 'name'] } },
          { name: 'order', in: 'query', schema: { type: 'string', enum: ['asc', 'desc'] } },
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 10 } },
        ],
        responses: { 200: { description: 'Paginated approved hotels' } },
      },
      post: {
        tags: ['Hotels'],
        summary: 'Register a new hotel (Role: HOTEL_OWNER)',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['name', 'description', 'address', 'starRating'],
                properties: {
                  name: { type: 'string', example: 'The Blackwood Aurelia' },
                  description: { type: 'string', example: 'Ultra-luxury waterfront sanctuary with bespoke butler service.' },
                  category: { type: 'string', enum: HOTEL_CATEGORIES },
                  address: { $ref: '#/components/schemas/Address' },
                  latitude: { type: 'number', example: 18.9432 },
                  longitude: { type: 'number', example: 72.8235 },
                  starRating: { type: 'integer', example: 5 },
                  amenities: { type: 'array', items: { type: 'string' } },
                },
              },
            },
          },
        },
        responses: { 201: { description: 'Hotel registered (PENDING)' }, 400: errorResponses[400], 403: errorResponses[403] },
      },
    },
    '/hotels/owner/me': {
      get: {
        tags: ['Hotels'],
        summary: 'List hotels owned by current user (Role: HOTEL_OWNER)',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Owner portfolio' }, 403: errorResponses[403] },
      },
    },
    '/hotels/admin/all': {
      get: {
        tags: ['Hotels'],
        summary: 'List all hotels across all statuses (Role: ADMIN)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'approvalStatus', in: 'query', schema: { type: 'string', enum: HOTEL_APPROVAL_STATUSES } },
          { name: 'isActive', in: 'query', schema: { type: 'boolean' } },
          { name: 'page', in: 'query', schema: { type: 'integer' } },
          { name: 'limit', in: 'query', schema: { type: 'integer' } },
        ],
        responses: { 200: { description: 'All hotels' }, 403: errorResponses[403] },
      },
    },
    '/hotels/{id}': {
      get: {
        tags: ['Hotels'],
        summary: 'Get hotel by ID (Public if approved & active; Owner/Admin otherwise)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Hotel details' }, 404: errorResponses[404] },
      },
      patch: {
        tags: ['Hotels'],
        summary: 'Update hotel (Role: owning HOTEL_OWNER or ADMIN)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Hotel updated' }, 403: errorResponses[403], 404: errorResponses[404] },
      },
      delete: {
        tags: ['Hotels'],
        summary: 'Soft-deactivate hotel (Role: owning HOTEL_OWNER or ADMIN)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Hotel deactivated' }, 403: errorResponses[403], 404: errorResponses[404] },
      },
    },
    '/hotels/{id}/approval': {
      patch: {
        tags: ['Hotels'],
        summary: 'Approve or reject a hotel (Role: ADMIN)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['status'],
                properties: {
                  status: { type: 'string', enum: ['APPROVED', 'REJECTED'] },
                  rejectionReason: { type: 'string' },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'Approval status updated' }, 403: errorResponses[403], 404: errorResponses[404] },
      },
    },
    '/hotels/{id}/images': {
      post: {
        tags: ['Hotels'],
        summary: 'Upload up to 5 hotel images (Role: owning HOTEL_OWNER or ADMIN)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                properties: { images: { type: 'array', items: { type: 'string', format: 'binary' } } },
              },
            },
          },
        },
        responses: { 200: { description: 'Images uploaded' }, 400: errorResponses[400], 403: errorResponses[403] },
      },
      put: {
        tags: ['Hotels'],
        summary: 'Replace hotel image(s) (Role: owning HOTEL_OWNER or ADMIN)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Images replaced' }, 403: errorResponses[403], 404: errorResponses[404] },
      },
      delete: {
        tags: ['Hotels'],
        summary: 'Delete a hotel image by publicId or url (Role: owning HOTEL_OWNER or ADMIN)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: { publicId: { type: 'string' }, url: { type: 'string' } },
              },
            },
          },
        },
        responses: { 200: { description: 'Image deleted' }, 403: errorResponses[403], 404: errorResponses[404] },
      },
    },
    '/hotels/{hotelId}/rooms': {
      get: {
        tags: ['Rooms'],
        summary: 'List and filter rooms for a hotel',
        parameters: [
          { name: 'hotelId', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'search', in: 'query', schema: { type: 'string' } },
          { name: 'type', in: 'query', schema: { type: 'string', enum: ROOM_TYPES } },
          { name: 'status', in: 'query', schema: { type: 'string', enum: ROOM_STATUSES } },
          { name: 'minPrice', in: 'query', schema: { type: 'number' } },
          { name: 'maxPrice', in: 'query', schema: { type: 'number' } },
          { name: 'amenities', in: 'query', schema: { type: 'string' } },
          { name: 'sortBy', in: 'query', schema: { type: 'string', enum: ['pricePerNight', 'createdAt', 'roomNumber'] } },
          { name: 'order', in: 'query', schema: { type: 'string', enum: ['asc', 'desc'] } },
          { name: 'page', in: 'query', schema: { type: 'integer' } },
          { name: 'limit', in: 'query', schema: { type: 'integer' } },
        ],
        responses: { 200: { description: 'Paginated rooms' }, 404: errorResponses[404] },
      },
      post: {
        tags: ['Rooms'],
        summary: 'Create a room in a hotel (Role: owning HOTEL_OWNER or ADMIN)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'hotelId', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['roomNumber', 'type', 'description', 'pricePerNight', 'maxOccupancy'],
                properties: {
                  roomNumber: { type: 'string', example: '101-A' },
                  type: { type: 'string', enum: ROOM_TYPES, example: 'SUITE' },
                  description: { type: 'string', example: 'Signature suite with private plunge pool.' },
                  pricePerNight: { type: 'number', example: 750 },
                  maxOccupancy: { type: 'integer', example: 4 },
                  bedCount: { type: 'integer', example: 1 },
                  bedType: { type: 'string', example: 'King' },
                  amenities: { type: 'array', items: { type: 'string' } },
                },
              },
            },
          },
        },
        responses: { 201: { description: 'Room created' }, 403: errorResponses[403], 409: errorResponses[409] },
      },
    },
    '/hotels/{hotelId}/rooms/{roomId}': {
      get: {
        tags: ['Rooms'],
        summary: 'Get room details scoped to hotel',
        parameters: [
          { name: 'hotelId', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'roomId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: { 200: { description: 'Room details' }, 404: errorResponses[404] },
      },
      patch: {
        tags: ['Rooms'],
        summary: 'Update room details (Role: owning HOTEL_OWNER or ADMIN)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'hotelId', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'roomId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: { 200: { description: 'Room updated' }, 403: errorResponses[403], 404: errorResponses[404] },
      },
      delete: {
        tags: ['Rooms'],
        summary: 'Soft-deactivate room (blocked if active bookings exist)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'hotelId', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'roomId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: { 200: { description: 'Room deactivated' }, 403: errorResponses[403], 409: errorResponses[409] },
      },
    },
    '/hotels/{hotelId}/rooms/{roomId}/status': {
      patch: {
        tags: ['Rooms'],
        summary: 'Update room status (AVAILABLE | MAINTENANCE | INACTIVE)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'hotelId', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'roomId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['status'],
                properties: { status: { type: 'string', enum: ROOM_STATUSES } },
              },
            },
          },
        },
        responses: { 200: { description: 'Status updated' }, 403: errorResponses[403], 409: errorResponses[409] },
      },
    },
    '/hotels/{hotelId}/rooms/{roomId}/images': {
      post: {
        tags: ['Rooms'],
        summary: 'Upload room images (Role: owning HOTEL_OWNER or ADMIN)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'hotelId', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'roomId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: { 200: { description: 'Room images uploaded' }, 403: errorResponses[403] },
      },
      delete: {
        tags: ['Rooms'],
        summary: 'Delete room image by publicId or url (Role: owning HOTEL_OWNER or ADMIN)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'hotelId', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'roomId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: { 200: { description: 'Room image deleted' }, 403: errorResponses[403], 404: errorResponses[404] },
      },
    },
    '/bookings/availability': {
      get: {
        tags: ['Bookings'],
        summary: 'Check half-open [checkInDate, checkOutDate) room availability (Public)',
        parameters: [
          { name: 'roomId', in: 'query', required: true, schema: { type: 'string' } },
          { name: 'hotelId', in: 'query', schema: { type: 'string' } },
          { name: 'checkInDate', in: 'query', required: true, schema: { type: 'string', format: 'date', example: '2026-12-24' } },
          { name: 'checkOutDate', in: 'query', required: true, schema: { type: 'string', format: 'date', example: '2026-12-26' } },
        ],
        responses: { 200: { description: 'Availability and server-computed pricing' }, 400: errorResponses[400], 404: errorResponses[404] },
      },
    },
    '/bookings': {
      post: {
        tags: ['Bookings'],
        summary: 'Create a pending booking with 15-minute hold inside ACID transaction',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'Idempotency-Key', in: 'header', required: false, schema: { type: 'string' } },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['hotelId', 'roomId', 'checkInDate', 'checkOutDate', 'guestsCount'],
                properties: {
                  hotelId: { type: 'string' },
                  roomId: { type: 'string' },
                  checkInDate: { type: 'string', format: 'date', example: '2026-12-24' },
                  checkOutDate: { type: 'string', format: 'date', example: '2026-12-26' },
                  guestsCount: { type: 'integer', example: 2 },
                  specialRequests: { type: 'string' },
                },
              },
            },
          },
        },
        responses: {
          201: { description: 'Booking created with 15-minute hold' },
          200: { description: 'Idempotent replay returning existing booking' },
          400: errorResponses[400],
          409: errorResponses[409],
        },
      },
    },
    '/bookings/my': {
      get: {
        tags: ['Bookings'],
        summary: 'Get authenticated user bookings',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'status', in: 'query', schema: { type: 'string', enum: BOOKING_STATUSES } },
          { name: 'page', in: 'query', schema: { type: 'integer' } },
          { name: 'limit', in: 'query', schema: { type: 'integer' } },
        ],
        responses: { 200: { description: 'Paginated bookings' }, 401: errorResponses[401] },
      },
    },
    '/bookings/history': {
      get: {
        tags: ['Bookings'],
        summary: 'Get authenticated user booking history',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'status', in: 'query', schema: { type: 'string', enum: BOOKING_STATUSES } },
          { name: 'page', in: 'query', schema: { type: 'integer' } },
          { name: 'limit', in: 'query', schema: { type: 'integer' } },
        ],
        responses: { 200: { description: 'Paginated booking history' }, 401: errorResponses[401] },
      },
    },
    '/bookings/admin/all': {
      get: {
        tags: ['Bookings'],
        summary: 'List all platform bookings (Role: ADMIN)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'status', in: 'query', schema: { type: 'string', enum: BOOKING_STATUSES } },
          { name: 'hotelId', in: 'query', schema: { type: 'string' } },
          { name: 'page', in: 'query', schema: { type: 'integer' } },
          { name: 'limit', in: 'query', schema: { type: 'integer' } },
        ],
        responses: { 200: { description: 'All bookings with audit logs' }, 403: errorResponses[403] },
      },
    },
    '/bookings/hotel/{hotelId}': {
      get: {
        tags: ['Bookings'],
        summary: 'List bookings for a hotel (Role: owning HOTEL_OWNER or ADMIN)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'hotelId', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'status', in: 'query', schema: { type: 'string', enum: BOOKING_STATUSES } },
          { name: 'page', in: 'query', schema: { type: 'integer' } },
          { name: 'limit', in: 'query', schema: { type: 'integer' } },
        ],
        responses: { 200: { description: 'Hotel bookings' }, 403: errorResponses[403], 404: errorResponses[404] },
      },
    },
    '/bookings/reference/{reference}': {
      get: {
        tags: ['Bookings'],
        summary: 'Get booking by bookingReference (Owner, Hotel Owner, or ADMIN)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'reference', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Booking fetched' }, 403: errorResponses[403], 404: errorResponses[404] },
      },
    },
    '/bookings/{id}': {
      get: {
        tags: ['Bookings'],
        summary: 'Get booking by ID (Owner, Hotel Owner, or ADMIN)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Booking fetched' }, 403: errorResponses[403], 404: errorResponses[404] },
      },
    },
    '/bookings/{id}/status': {
      get: {
        tags: ['Bookings'],
        summary: 'Get booking status and expiration details',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Booking status fetched' }, 403: errorResponses[403], 404: errorResponses[404] },
      },
    },
    '/bookings/{id}/confirm': {
      patch: {
        tags: ['Bookings'],
        summary: 'Confirm a non-expired PENDING booking',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Booking confirmed' }, 403: errorResponses[403], 409: errorResponses[409] },
      },
    },
    '/bookings/{id}/cancel': {
      patch: {
        tags: ['Bookings'],
        summary: 'Cancel an eligible PENDING or CONFIRMED booking',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: { reason: { type: 'string', example: 'Change of travel plans' } },
              },
            },
          },
        },
        responses: { 200: { description: 'Booking cancelled' }, 403: errorResponses[403], 409: errorResponses[409] },
      },
    },
    '/bookings/{id}/admin-override': {
      patch: {
        tags: ['Bookings'],
        summary: 'Administrative booking status override with audit log (Role: ADMIN)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['status', 'reason'],
                properties: {
                  status: { type: 'string', enum: ['CONFIRMED', 'CANCELLED', 'EXPIRED'] },
                  reason: { type: 'string', example: 'Manual dispute resolution' },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'Override applied with audit log' }, 403: errorResponses[403], 404: errorResponses[404] },
      },
    },
    '/payments/create-order': {
      post: {
        tags: ['Payments'],
        summary: 'Create a Razorpay payment order for a PENDING booking',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'Idempotency-Key', in: 'header', required: false, schema: { type: 'string' } },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['bookingId'],
                properties: {
                  bookingId: { type: 'string' },
                  method: { type: 'string', enum: PAYMENT_METHODS, example: 'card' },
                },
              },
            },
          },
        },
        responses: { 201: { description: 'Order created' }, 200: { description: 'Idempotent replay' }, 409: errorResponses[409] },
      },
    },
    '/payments/verify': {
      post: {
        tags: ['Payments'],
        summary: 'Verify Razorpay payment signature and confirm booking inside transaction',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['razorpayOrderId', 'razorpayPaymentId', 'razorpaySignature'],
                properties: {
                  razorpayOrderId: { type: 'string' },
                  razorpayPaymentId: { type: 'string' },
                  razorpaySignature: { type: 'string' },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'Payment verified and booking confirmed' }, 400: errorResponses[400], 409: errorResponses[409] },
      },
    },
    '/payments/webhook': {
      post: {
        tags: ['Payments'],
        summary: 'Razorpay webhook receiver (HMAC-SHA256 signature verified & deduplicated)',
        responses: { 200: { description: 'Webhook processed' }, 401: errorResponses[401] },
      },
    },
    '/payments/my-payments': {
      get: {
        tags: ['Payments'],
        summary: 'Get authenticated user payment history',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer' } },
          { name: 'limit', in: 'query', schema: { type: 'integer' } },
        ],
        responses: { 200: { description: 'Paginated payments' }, 401: errorResponses[401] },
      },
    },
    '/payments/{id}': {
      get: {
        tags: ['Payments'],
        summary: 'Get payment details (Owner, Hotel Owner, or ADMIN)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Payment details' }, 403: errorResponses[403], 404: errorResponses[404] },
      },
    },
    '/payments/{id}/refund': {
      post: {
        tags: ['Payments'],
        summary: 'Initiate partial or full refund (Role: ADMIN or owning HOTEL_OWNER)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  amount: { type: 'number', example: 500 },
                  reason: { type: 'string', example: 'Guest cancellation refund' },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'Refund processed' }, 403: errorResponses[403], 409: errorResponses[409] },
      },
      get: {
        tags: ['Payments'],
        summary: 'Get refund status and history for a payment',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Refund status' }, 403: errorResponses[403], 404: errorResponses[404] },
      },
    },
    '/reviews': {
      post: {
        tags: ['Reviews'],
        summary: 'Submit a hotel review for a completed stay (default status: PENDING)',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['bookingId', 'rating', 'comment'],
                properties: {
                  bookingId: { type: 'string' },
                  rating: { type: 'integer', minimum: 1, maximum: 5, example: 5 },
                  title: { type: 'string', example: 'Unforgettable stay' },
                  comment: { type: 'string', example: 'Impeccable butler service and serene ocean views.' },
                },
              },
            },
          },
        },
        responses: { 201: { description: 'Review submitted (PENDING)' }, 403: errorResponses[403], 409: errorResponses[409] },
      },
    },
    '/reviews/my-reviews': {
      get: {
        tags: ['Reviews'],
        summary: 'Get authenticated user reviews',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer' } },
          { name: 'limit', in: 'query', schema: { type: 'integer' } },
        ],
        responses: { 200: { description: 'Paginated user reviews' }, 401: errorResponses[401] },
      },
    },
    '/reviews/hotel/{hotelId}': {
      get: {
        tags: ['Reviews'],
        summary: 'Get approved reviews for a hotel (Public)',
        parameters: [
          { name: 'hotelId', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'sortBy', in: 'query', schema: { type: 'string', enum: ['newest', 'oldest', 'highest_rating'] } },
          { name: 'page', in: 'query', schema: { type: 'integer' } },
          { name: 'limit', in: 'query', schema: { type: 'integer' } },
        ],
        responses: { 200: { description: 'Paginated approved reviews' }, 404: errorResponses[404] },
      },
    },
    '/reviews/hotel/{hotelId}/summary': {
      get: {
        tags: ['Reviews'],
        summary: 'Get hotel average rating, total count, and 1-5 star distribution',
        parameters: [{ name: 'hotelId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Rating summary' }, 404: errorResponses[404] },
      },
    },
    '/reviews/admin/pending': {
      get: {
        tags: ['Reviews'],
        summary: 'List pending reviews for moderation (Role: ADMIN)',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Pending reviews' }, 403: errorResponses[403] },
      },
    },
    '/reviews/admin/{id}/moderate': {
      patch: {
        tags: ['Reviews'],
        summary: 'Approve or reject a review and recalculate hotel rating (Role: ADMIN)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['status'],
                properties: {
                  status: { type: 'string', enum: ['APPROVED', 'REJECTED'] },
                  reason: { type: 'string' },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'Review moderated' }, 403: errorResponses[403], 404: errorResponses[404] },
      },
    },
    '/reviews/{id}': {
      get: {
        tags: ['Reviews'],
        summary: 'Get single review (Public if APPROVED; Author/Admin otherwise)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Review details' }, 404: errorResponses[404] },
      },
      patch: {
        tags: ['Reviews'],
        summary: 'Update own review and recalculate hotel rating',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Review updated' }, 403: errorResponses[403], 404: errorResponses[404] },
      },
      delete: {
        tags: ['Reviews'],
        summary: 'Delete review (Author or ADMIN) and recalculate hotel rating',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Review deleted' }, 403: errorResponses[403], 404: errorResponses[404] },
      },
    },
    '/reviews/{id}/report': {
      post: {
        tags: ['Reviews'],
        summary: 'Report an approved review for moderation',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Review reported' }, 409: errorResponses[409] },
      },
    },
    '/search/hotels': {
      get: {
        tags: ['Search & Availability'],
        summary: 'Search hotels with real-time date availability, filtering, sorting, and pagination',
        parameters: [
          { name: 'city', in: 'query', schema: { type: 'string' } },
          { name: 'q', in: 'query', schema: { type: 'string' } },
          { name: 'location', in: 'query', schema: { type: 'string' } },
          { name: 'category', in: 'query', schema: { type: 'string', enum: HOTEL_CATEGORIES } },
          { name: 'amenities', in: 'query', schema: { type: 'string' } },
          { name: 'roomType', in: 'query', schema: { type: 'string', enum: ROOM_TYPES } },
          { name: 'minPrice', in: 'query', schema: { type: 'number' } },
          { name: 'maxPrice', in: 'query', schema: { type: 'number' } },
          { name: 'rating', in: 'query', schema: { type: 'number', minimum: 1, maximum: 5 } },
          { name: 'checkIn', in: 'query', schema: { type: 'string', format: 'date' } },
          { name: 'checkOut', in: 'query', schema: { type: 'string', format: 'date' } },
          { name: 'adults', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'children', in: 'query', schema: { type: 'integer', default: 0 } },
          { name: 'rooms', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'sort', in: 'query', schema: { type: 'string', enum: ['price_asc', 'price_desc', 'rating', 'popular', 'newest', 'recommended'] } },
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 10 } },
        ],
        responses: { 200: { description: 'Structured hotel search results' }, 400: errorResponses[400] },
      },
    },
    '/search/hotels/{hotelId}': {
      get: {
        tags: ['Search & Availability'],
        summary: 'Get hotel details and real-time room availability breakdown',
        parameters: [
          { name: 'hotelId', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'checkIn', in: 'query', schema: { type: 'string', format: 'date' } },
          { name: 'checkOut', in: 'query', schema: { type: 'string', format: 'date' } },
        ],
        responses: { 200: { description: 'Hotel and availability details' }, 404: errorResponses[404] },
      },
    },
    '/search/availability': {
      get: {
        tags: ['Search & Availability'],
        summary: 'Check hotel room availability and quantities for [checkIn, checkOut)',
        parameters: [
          { name: 'hotelId', in: 'query', required: true, schema: { type: 'string' } },
          { name: 'checkIn', in: 'query', required: true, schema: { type: 'string', format: 'date' } },
          { name: 'checkOut', in: 'query', required: true, schema: { type: 'string', format: 'date' } },
          { name: 'adults', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'children', in: 'query', schema: { type: 'integer', default: 0 } },
          { name: 'rooms', in: 'query', schema: { type: 'integer', default: 1 } },
        ],
        responses: { 200: { description: 'Room availability breakdown' }, 400: errorResponses[400], 404: errorResponses[404] },
      },
    },
    '/search/filters': {
      get: {
        tags: ['Search & Availability'],
        summary: 'Get cached search filter metadata (categories, roomTypes, cities, amenities, priceRange)',
        responses: { 200: { description: 'Filter metadata' } },
      },
    },
    '/search/popular-destinations': {
      get: {
        tags: ['Search & Availability'],
        summary: 'Get top destinations aggregated from approved active hotels',
        responses: { 200: { description: 'Popular destinations' } },
      },
    },
    '/search/suggestions': {
      get: {
        tags: ['Search & Availability'],
        summary: 'Get autocomplete suggestions for cities and hotels',
        parameters: [{ name: 'q', in: 'query', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Matching cities and hotels' }, 400: errorResponses[400] },
      },
    },
    '/admin/overview': {
      get: {
        tags: ['Admin'],
        summary: 'Platform KPIs and chart analytics (Role: ADMIN)',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Overview and analytics' }, 403: errorResponses[403] },
      },
    },
    '/admin/users': {
      get: {
        tags: ['Admin'],
        summary: 'List/search/filter registered users (Role: ADMIN)',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Paginated users' }, 403: errorResponses[403] },
      },
    },
    '/admin/users/{id}/status': {
      patch: {
        tags: ['Admin'],
        summary: 'Activate or deactivate a user account (Role: ADMIN)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'User status updated' }, 403: errorResponses[403] },
      },
    },
    '/admin/hotels/{id}/status': {
      patch: {
        tags: ['Admin'],
        summary: 'Activate or deactivate a hotel (Role: ADMIN)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Hotel status updated' }, 403: errorResponses[403] },
      },
    },
    '/admin/payments': {
      get: {
        tags: ['Admin'],
        summary: 'Monitor all platform payment transactions (Role: ADMIN)',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Paginated payments' }, 403: errorResponses[403] },
      },
    },
    '/admin/reviews': {
      get: {
        tags: ['Admin'],
        summary: 'List all platform reviews across moderation statuses (Role: ADMIN)',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Paginated reviews' }, 403: errorResponses[403] },
      },
    },
    '/admin/settings': {
      get: {
        tags: ['Admin'],
        summary: 'Get persistent platform configuration (Role: ADMIN)',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Platform settings' }, 403: errorResponses[403] },
      },
      patch: {
        tags: ['Admin'],
        summary: 'Update persistent platform configuration (Role: ADMIN)',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Settings updated' }, 403: errorResponses[403] },
      },
    },
  },
};

const swaggerSpec = swaggerJsdoc({
  definition: swaggerDefinition,
  apis: [],
});

module.exports = swaggerSpec;
