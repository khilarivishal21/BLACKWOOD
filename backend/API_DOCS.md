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
