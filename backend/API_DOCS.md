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

### `GET /bookings/my` (`Authenticated`)
Returns paginated booking history for the authenticated user (`?status=&page=&limit=`).

### `GET /bookings/reference/:reference` (`Authenticated`)
Returns a booking by `bookingReference` (booking owner, hotel owner, or `ADMIN`).

### `GET /bookings/:id` (`Authenticated`)
Returns a booking by ID (booking owner, hotel owner, or `ADMIN`).

### `PATCH /bookings/:id/confirm` (`Authenticated`)
Confirms a valid, non-expired `pending` booking and marks its pending payment as `paid`. Rejects expired holds with `409 Conflict`.

### `PATCH /bookings/:id/cancel` (`Authenticated`)
Cancels an eligible (`pending` or `confirmed`) booking, releases inventory, and refunds any `paid` payment.
