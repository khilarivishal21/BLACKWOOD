# BLACKWOOD API Documentation

Base URL: `/api/v1`

---

## Health Check

### `GET /health`
Returns service and MongoDB Atlas connection status.

---

## Authentication (`/auth`)

All `/auth` endpoints are rate-limited (`strictAuthRateLimiter` on register, login, forgot-password, reset-password; `authRateLimiter` on refresh, logout).

### `POST /auth/register`
Registers a new customer with default role `USER`.

- **Body:** `{ fullName, email, phone?, password }` (password: min 8 chars, uppercase, lowercase, number)
- **Responses:**
  - `201 Created`: `{ user, accessToken, refreshToken }` + `HttpOnly` `refreshToken` cookie
  - `400 Bad Request`: Validation errors
  - `409 Conflict`: Email already registered

### `POST /auth/login`
Authenticates an existing user and issues access + refresh tokens.

- **Body:** `{ email, password }`
- **Responses:**
  - `200 OK`: `{ user, accessToken, refreshToken }` + `HttpOnly` `refreshToken` cookie
  - `401 Unauthorized`: Invalid credentials
  - `403 Forbidden`: Account deactivated

### `POST /auth/refresh`
Rotates a valid refresh token and issues a new access + refresh token pair. Reusing an already-rotated token revokes all active refresh tokens for the user.

- **Input:** `refreshToken` from `HttpOnly` cookie or JSON body `{ refreshToken }`
- **Responses:**
  - `200 OK`: `{ user, accessToken, refreshToken }`
  - `401 Unauthorized`: Missing, invalid, expired, or reused refresh token

### `POST /auth/logout`
Revokes the current refresh token and clears the `refreshToken` cookie.

- **Input:** `refreshToken` cookie or JSON body `{ refreshToken }`
- **Responses:** `200 OK`

### `POST /auth/forgot-password`
Initiates password recovery without disclosing whether the email exists.

- **Body:** `{ email }`
- **Responses:** `200 OK`

### `POST /auth/reset-password`
Resets password using a valid recovery token and revokes all active refresh tokens.

- **Body:** `{ token, newPassword }`
- **Responses:**
  - `200 OK`
  - `400 Bad Request`: Invalid or expired reset token

---

## User Profile (`/users`)

Requires `Authorization: Bearer <accessToken>`.

### `GET /users/me`
Returns the authenticated user's profile (excluding sensitive fields).

### `PATCH /users/me`
Updates `fullName` and/or `phone`. Protected fields (`role`, `isActive`, `password`, `email`) are rejected with `400`.

### `PATCH /users/me/password`
Changes the authenticated user's password and revokes active refresh tokens.

- **Body:** `{ currentPassword, newPassword }`
- **Responses:** `200 OK` | `400 Bad Request` | `401 Unauthorized`

---

## Roles (`USER_ROLES`)
- `USER` (default)
- `HOTEL_OWNER`
- `ADMIN`

---

## Hotel Management (`/hotels`)

### `GET /hotels` (Public)
Lists `APPROVED` and `isActive: true` hotels with search, filtering, sorting, and pagination.

- **Query Params:** `search`, `city`, `country`, `category` (`LUXURY`, `BOUTIQUE`, `RESORT`, `HERITAGE`, `BUSINESS`, `VILLA`), `amenities` (comma-separated), `minRating` (`1`–`5`), `sortBy` (`starRating`, `averageRating`, `createdAt`, `name`), `order` (`asc`, `desc`), `page`, `limit` (`1`–`50`).
- **Response (`200 OK`):** `{ items: [...], pagination: { page, limit, total, totalPages } }`

### `GET /hotels/:id`
Returns hotel details. Publicly accessible when `APPROVED` and active; `PENDING`/`REJECTED`/inactive hotels are only visible to the owning `HOTEL_OWNER` or `ADMIN`.

### `POST /hotels` (`HOTEL_OWNER`)
Registers a new hotel (`approvalStatus: 'PENDING'`, `ownerId` derived from authenticated JWT).

- **Body:** `{ name, description, category?, address: { street, city, state?, country, postalCode? }, latitude?, longitude?, contactNumber?, email?, starRating, amenities?, facilities?, images?, policies?: { checkInTime, checkOutTime } }`
- **Responses:** `201 Created` | `400 Bad Request` | `403 Forbidden`

### `GET /hotels/owner/me` (`HOTEL_OWNER`)
Lists all hotels owned by the authenticated `HOTEL_OWNER`.

### `GET /hotels/admin/all` (`ADMIN`)
Lists all hotels across all owners and approval statuses (`?approvalStatus=&isActive=&page=&limit=`).

### `PATCH /hotels/:id` (`HOTEL_OWNER` [owner only] | `ADMIN`)
Updates hotel details. Protected fields (`ownerId`, `approvalStatus`, `approvedBy`, `approvedAt`, `rejectionReason`, `averageRating`, `totalReviews`) are rejected with `400`.

### `DELETE /hotels/:id` (`HOTEL_OWNER` [owner only] | `ADMIN`)
Soft-deactivates the hotel (`isActive: false`).

### `PATCH /hotels/:id/approval` (`ADMIN`)
Approves or rejects a hotel.

- **Body:** `{ status: 'APPROVED' | 'REJECTED', rejectionReason? }` (`rejectionReason` required when `REJECTED`)

### `POST /hotels/:id/images` (`HOTEL_OWNER` [owner only] | `ADMIN`)
Uploads up to 5 images (`multipart/form-data`, field `images`, JPEG/PNG/WEBP, max 5 MB each) to `blackwood/hotels/<hotelId>` (Cloudinary) or `/uploads/hotels/<hotelId>/` (local), saving `url` in `images` and `{ url, publicId, provider }` in `imageAssets`.

### `PUT /hotels/:id/images` (`HOTEL_OWNER` [owner only] | `ADMIN`)
Replaces a specific image (`targetPublicId` or `targetUrl` in form-data) or replaces all hotel images, deleting the replaced assets from storage.

### `DELETE /hotels/:id/images` (`HOTEL_OWNER` [owner only] | `ADMIN`)
Deletes a specific image by `{ publicId }` or `{ url }` (body or query) from storage and removes it from `images` and `imageAssets`.

---

## Room Management (`/hotels/:hotelId/rooms`)

### `GET /hotels/:hotelId/rooms` (Public / Owner-aware)
Lists rooms for a hotel. Public callers see only `AVAILABLE` rooms of `APPROVED` & active hotels; owning `HOTEL_OWNER` or `ADMIN` can view all statuses.

- **Query Params:** `search`, `roomNumber`, `type` (`STANDARD`, `DELUXE`, `SUITE`, `EXECUTIVE`), `status` (`AVAILABLE`, `MAINTENANCE`, `INACTIVE`), `minPrice`, `maxPrice`, `amenities` (comma-separated), `sortBy` (`pricePerNight`, `createdAt`, `roomNumber`), `order` (`asc`, `desc`), `page`, `limit`.

### `GET /hotels/:hotelId/rooms/:roomId` (Public / Owner-aware)
Returns room details scoped strictly to `:hotelId` (cross-hotel requests return `404`).

### `POST /hotels/:hotelId/rooms` (`HOTEL_OWNER` [owner only] | `ADMIN`)
Creates a room under the hotel. Rejects duplicate `roomNumber` within the same hotel with `409 Conflict`.

### `PATCH /hotels/:hotelId/rooms/:roomId` (`HOTEL_OWNER` [owner only] | `ADMIN`)
Updates room details (blocks `hotelId` and `bookingLockVersion` modifications).

### `PATCH /hotels/:hotelId/rooms/:roomId/status` (`HOTEL_OWNER` [owner only] | `ADMIN`)
Transitions room status (`AVAILABLE` | `MAINTENANCE` | `INACTIVE`). Deactivation is blocked (`409`) if active bookings exist.

### `DELETE /hotels/:hotelId/rooms/:roomId` (`HOTEL_OWNER` [owner only] | `ADMIN`)
Soft-deactivates the room (`status: 'INACTIVE'`, `isActive: false`), blocked (`409`) if active bookings exist.

### `POST /hotels/:hotelId/rooms/:roomId/images` & `DELETE /hotels/:hotelId/rooms/:roomId/images`
Uploads or deletes room images via the storage abstraction (`hotels/<hotelId>/rooms/<roomId>`).

---

## Booking Engine (`/bookings`)

### `GET /bookings/availability` (Public)
Checks half-open `[checkInDate, checkOutDate)` availability for a room and returns server-computed pricing.

- **Query Params:** `roomId` (required), `hotelId` (optional), `checkInDate` (ISO-8601), `checkOutDate` (ISO-8601)
- **Response (`200 OK`):** `{ available, hotelId, roomId, checkInDate, checkOutDate, nights, pricePerNight, currency, subtotal, taxAmount, totalAmount }`

### `POST /bookings` (`Authenticated`)
Creates a `pending` booking with a 15-minute `expiresAt` hold inside a MongoDB ACID transaction (`Room.bookingLockVersion` lock + overlap check). Supports `Idempotency-Key` header or `idempotencyKey` body field.

- **Body:** `{ hotelId, roomId, checkInDate, checkOutDate, guestsCount, guestDetails?: { fullName?, email?, phone? }, specialRequests?, paymentMethod?, idempotencyKey? }`
- **Responses:** `201 Created` (or `200 OK` with `replayed: true` on idempotent replay) | `400 Bad Request` | `409 Conflict`

### `GET /bookings/my` & `GET /bookings/history` (`Authenticated`)
Returns paginated booking history for the authenticated user (`?status=&page=&limit=`).

### `GET /bookings/hotel/:hotelId` (`HOTEL_OWNER` [own hotel] | `ADMIN`)
Returns paginated bookings for the specified hotel.

### `GET /bookings/admin/all` (`ADMIN`)
Returns paginated bookings across all hotels with audit logs (`?status=&hotelId=&page=&limit=`).

### `GET /bookings/reference/:reference` (`Authenticated`)
Returns a booking by `bookingReference` (booking owner, hotel owner, or `ADMIN`).

### `GET /bookings/:id` (`Authenticated`)
Returns a booking by ID (booking owner, hotel owner, or `ADMIN`).

### `GET /bookings/:id/status` (`Authenticated`)
Returns booking status and expiration/cancellation timestamps (`PENDING`, `CONFIRMED`, `CANCELLED`, `EXPIRED`).

### `PATCH /bookings/:id/confirm` (`Authenticated`)
Confirms a valid, non-expired `PENDING` booking. Rejects expired holds with `409 Conflict`.

### `PATCH /bookings/:id/cancel` (`Authenticated`)
Cancels an eligible (`PENDING` or `CONFIRMED`) booking and releases inventory. Rejects `EXPIRED` or already `CANCELLED` bookings with `409 Conflict`.

### `PATCH /bookings/:id/admin-override` (`ADMIN`)
Overrides booking status (`CONFIRMED`, `CANCELLED`, `EXPIRED`) with a mandatory `reason` recorded in `auditLogs`.

---

## Payment Management & Razorpay Integration (`/payments`)

**Environment Variables Required:** `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` (configured in `backend/.env`).

### `POST /payments/create-order` (`Authenticated`)
Creates a Razorpay order for a `PENDING`/`CONFIRMED` booking using server-computed `booking.totalAmount`. Supports `Idempotency-Key`.

### `POST /payments/verify` (`Authenticated`)
Verifies Razorpay HMAC-SHA256 signature (`orderId|paymentId`), marks payment `PAID`, and confirms `PENDING` booking inside an ACID transaction. Late payments for `EXPIRED`/`CANCELLED` bookings are flagged `REFUND_PENDING` and return `409`.

### `POST /payments/webhook` (Public, Signature-Verified)
Processes Razorpay webhook events (`payment.captured`, `payment.failed`, `refund.processed`) using `x-razorpay-signature` and `x-razorpay-event-id` deduplication.

### `GET /payments/my-payments` (`Authenticated`)
Returns paginated payment history for the authenticated user.

### `GET /payments/:id` (`Authenticated`)
Returns payment details (payment owner, hotel owner, or `ADMIN`).

### `POST /payments/:id/refund` (`ADMIN` | owning `HOTEL_OWNER`)
Processes partial or full refund via Razorpay and synchronizes `Payment` (`PARTIALLY_REFUNDED` / `REFUNDED`) and `Booking` (`CANCELLED` on full refund).

### `GET /payments/:id/refund` (`Authenticated`)
Returns refund status and refund history for the payment.

---

## Reviews & Ratings (`/reviews`)

**Database Indexes:** `{ bookingId: 1 }` (unique), `{ hotelId: 1, status: 1, isVisible: 1, createdAt: -1 }`, `{ hotelId: 1, status: 1, isVisible: 1, rating: -1 }`, `{ userId: 1, createdAt: -1 }`, `{ status: 1, createdAt: -1 }`.

### `POST /reviews` (`Authenticated`)
Submits a review (`PENDING` moderation) for a completed booking (`CHECKED_OUT`, or `CONFIRMED` past `checkOutDate`). Rejects pending/cancelled/incomplete bookings (`409`), duplicate booking reviews (`409`), and hotel owners reviewing their own properties (`403`).

### `GET /reviews/hotel/:hotelId` (Public)
Lists `APPROVED` & visible reviews for a hotel with pagination (`page`, `limit`) and sorting (`sortBy=newest|oldest|highest_rating`).

### `GET /reviews/hotel/:hotelId/summary` (Public)
Returns `averageRating`, `totalReviews`, and 1–5 star `distribution` computed via MongoDB aggregation.

### `GET /reviews/my-reviews` (`Authenticated`)
Returns paginated reviews authored by the logged-in user.

### `GET /reviews/:id` (Public / Author-Admin)
Returns a single review (public if `APPROVED`; author or `ADMIN` otherwise).

### `PATCH /reviews/:id` (`Authenticated`, Author only)
Updates rating, title, or comment and recalculates hotel ratings if `APPROVED`.

### `DELETE /reviews/:id` (`Authenticated`, Author or `ADMIN`)
Deletes a review and recalculates hotel ratings inside a transaction.

### `GET /reviews/admin/pending` (`ADMIN`)
Lists reviews awaiting moderation (`PENDING`).

### `PATCH /reviews/admin/:id/moderate` (`ADMIN`)
Approves (`APPROVED`) or rejects (`REJECTED` with `reason`) a review and recalculates `Hotel.averageRating` & `Hotel.totalReviews`.

---

## Search & Availability (`/search`)

Public endpoints protected by `searchRateLimiter` (120 requests / 15 min) and NoSQL-safe input validation.

### `GET /search/hotels`
Searches `APPROVED` & active hotels with real-time `[checkIn, checkOut)` room availability, guest capacity (`adults + children`), room quantity (`rooms`), multi-filter support (`city`, `q`, `location`, `category`, `amenities`, `roomType`, `minPrice`, `maxPrice`, `rating`, `starRating`), sorting (`price_asc`, `price_desc`, `rating`, `popular`, `newest`, `recommended`), and pagination (`page`, `limit <= 50`).

### `GET /search/hotels/:hotelId`
Returns public hotel details alongside real-time room availability breakdown.

### `GET /search/availability`
Evaluates available rooms, available quantities per room type, and unavailable room types for `hotelId` and `[checkIn, checkOut)`. Search results are advisory; `POST /bookings` always re-validates inside an ACID transaction.

### `GET /search/filters`
Returns cached (5-min TTL) filter metadata (`categories`, `roomTypes`, `cities`, `amenities`, `priceRange`).

### `GET /search/popular-destinations`
Returns cached (5-min TTL) top destinations aggregated from approved active hotels.

### `GET /search/suggestions?q=...`
Returns matching city and hotel autocomplete suggestions.
