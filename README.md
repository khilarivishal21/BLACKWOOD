# BLACKWOOD

Single-property hotel booking and management system built with the MERN stack using a modular monolithic architecture.

## Overview

BLACKWOOD is a full-stack web application for managing a single luxury hotel property with two room categories (`DELUXE` and `PREMIUM`). It separates public guest browsing and reservations from front-desk reception operations and administrative management, backed by transactional room availability, JWT authentication, and Razorpay Test Mode payments.

## Features

### Customer
- Browse hotel overview, facilities, testimonials, and room categories (`DELUXE` and `PREMIUM`).
- Filter rooms by check-in date, check-out date, guest count, and category.
- View room galleries, amenities, capacity, and real-time date availability.
- Register, sign in, update profile/password, and reset forgotten passwords.
- Create room reservations with a 15-minute payment hold and double-booking prevention.
- Complete payments via Razorpay Checkout (Test Mode), view booking confirmations, and print receipts.
- View booking history, payment history, and cancel eligible reservations.

### Receptionist
- Dedicated front-desk login (`/receptionist/login`) and dashboard (`/receptionist/dashboard`).
- View operational metrics: today's arrivals, today's departures, available rooms, occupied rooms, and upcoming reservations.
- Search reservations by booking reference or customer name.
- Register walk-in customers and create walk-in bookings on their behalf.
- Assign rooms, process check-ins (`OCCUPIED`), and process check-outs (`CLEANING`).
- Update operational room status (`AVAILABLE`, `OCCUPIED`, `CLEANING`, `MAINTENANCE`).
- View payment statuses, record authorized offline desk payments, and print booking receipts.

### Admin
- Dedicated admin login (`/admin/login`) and dashboard (`/admin/dashboard`).
- View property KPIs (users, rooms, bookings, revenue, pending approvals, active/cancelled bookings) and Recharts revenue/booking charts.
- Add, edit, and soft-delete `DELUXE` and `PREMIUM` rooms, pricing, capacity, amenities, and images.
- Create, edit, and activate/deactivate `RECEPTIONIST` accounts.
- View and manage customer accounts, all reservations, payment records, and refunds.
- Moderate customer reviews and configure dynamic platform settings (`taxRate`, `pendingHoldMinutes`, `maintenanceMode`).

## Technology Stack

- **Frontend:** React 19, Vite, Tailwind CSS v4, React Router DOM, Axios, React Hook Form, Lucide React, Recharts
- **Backend:** Node.js, Express 5, express-validator, Helmet, CORS, Morgan, cookie-parser
- **Database & Caching:** MongoDB (Mongoose ODM with ACID transactions), Redis (`redis` and `rate-limit-redis` with in-memory fallback)
- **Authentication:** JWT (`jsonwebtoken` access + refresh token rotation), `bcryptjs`
- **Payment Gateway:** Razorpay Node SDK (`razorpay`) and Razorpay Checkout (Test Mode)
- **File Storage & Docs:** Cloudinary (`cloudinary`), Multer, Swagger (`swagger-jsdoc`, `swagger-ui-express`)

## Project Structure

```text
BLACKWOOD/
├── backend/
│   ├── src/
│   │   ├── config/          # Environment, MongoDB, Redis, Swagger, and Cloudinary setup
│   │   ├── middleware/      # JWT auth, RBAC, rate limiting, validation, sanitization, uploads
│   │   ├── modules/         # auth, users, hotels, rooms, bookings, payments, reviews, search, reception, admin
│   │   ├── scripts/         # Development database seeder (seed.js)
│   │   ├── services/        # Availability engine, Redis/memory cache, Razorpay, storage
│   │   ├── utils/           # ApiError, ApiResponse, asyncHandler, JWT helpers, transaction retry
│   │   ├── app.js           # Express app configuration and route mounting
│   │   └── server.js        # Server startup, expiry sweep, and graceful shutdown
│   ├── tests/               # Node test runner unit and integration test suites
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── assets/          # Static image assets
│   │   ├── components/      # Reusable UI components (cards, search bar, modals, badges, banners)
│   │   ├── context/         # AuthContext (session state, login, logout, back-navigation cleanup)
│   │   ├── data/            # Property profile, facilities, and testimonials
│   │   ├── hooks/           # useAuth hook
│   │   ├── layouts/         # MainLayout, ReceptionLayout, AdminLayout
│   │   ├── pages/           # Customer, Receptionist (/receptionist/*), and Admin (/admin/*) pages
│   │   ├── routes/          # ProtectedRoute with role-based and logout guards
│   │   ├── services/        # Axios client and API service modules
│   │   └── utils/           # Formatters, Razorpay loader, role redirect helper
│   ├── .env.example
│   ├── vercel.json          # SPA rewrite rules for Vercel
│   └── package.json
├── render.yaml              # Render deployment blueprint for backend
└── README.md
```

## Installation and Setup

### Prerequisites
- Node.js 20+ and npm
- MongoDB Atlas replica-set cluster (or local MongoDB replica set for ACID transactions)
- Razorpay Test Mode API keys (for payment checkout testing)
- Optional: Redis URL and Cloudinary credentials

### 1. Clone the Repository
```bash
git clone <repository-url>
cd BLACKWOOD
```

### 2. Backend Setup
```bash
cd backend
npm install
cp .env.example .env
# Update backend/.env with your MongoDB URI, JWT secrets, and Razorpay Test Mode keys
npm run dev
```

### 3. Frontend Setup
```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

The backend runs on `http://localhost:5000` and the frontend dev server runs on `http://localhost:5173`.

## Environment Variables

### Backend (`backend/.env`)
```env
NODE_ENV=development
PORT=5000
MONGO_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/blackwood
CLIENT_URL=http://localhost:5173

JWT_SECRET=replace_with_secure_random_secret
JWT_EXPIRES_IN=7d
JWT_ACCESS_SECRET=replace_with_secure_access_secret
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_SECRET=replace_with_secure_refresh_secret
JWT_REFRESH_EXPIRES_IN=7d
PASSWORD_RESET_EXPIRES_MINUTES=15

STORAGE_PROVIDER=local
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=

RAZORPAY_KEY_ID=rzp_test_xxxxxxxxxxxxxx
RAZORPAY_KEY_SECRET=replace_with_test_key_secret
RAZORPAY_WEBHOOK_SECRET=replace_with_webhook_secret

REDIS_URL=
SEARCH_CACHE_TTL_SECONDS=300
```

### Frontend (`frontend/.env`)
```env
VITE_API_URL=http://localhost:5000/api/v1
```

## Application Access

- **Customer Website:** `http://localhost:5173/` (Customer login at `/login`, registration at `/register`)
- **Receptionist Portal:** `http://localhost:5173/receptionist/login`
- **Admin Portal:** `http://localhost:5173/admin/login`

### Initial Admin and Sample Data Setup
Public registration (`/api/v1/auth/register`) only creates `CUSTOMER` accounts and blocks `ADMIN` or `RECEPTIONIST` registration. Receptionist accounts are created by an Admin from `/admin/receptionists` (`POST /api/v1/admin/receptionists`).

For local development, run the idempotent database seeder to create the flagship hotel record, 15 rooms (`10` `DELUXE` and `5` `PREMIUM`), 5 `CUSTOMER` accounts, 1 `RECEPTIONIST` account, and 1 `ADMIN` account:

```bash
cd backend
npm run seed
```

The seeder refuses to run when `NODE_ENV=production`. To remove only the sample records created by the seeder:

```bash
npm run seed:clear
```

## API Overview

Interactive Swagger/OpenAPI documentation is served at `/api-docs` (JSON spec at `/api-docs.json`).

| Route Group | Base Path | Purpose |
| --- | --- | --- |
| Health | `/api/v1/health` | API, MongoDB, and Redis health checks (`/health/redis`) |
| Auth | `/api/v1/auth` | Customer registration, unified and role-specific login, token refresh, logout, password reset |
| Users | `/api/v1/users` | Authenticated profile retrieval, profile update, password change |
| Rooms | `/api/v1/rooms` | Public room listing with date/category/guest filtering and room details |
| Bookings | `/api/v1/bookings` | Availability check, transactional booking creation, history, confirmation, cancellation |
| Payments | `/api/v1/payments` | Razorpay Test Mode order creation, HMAC SHA256 verification, webhooks, refunds |
| Reception | `/api/v1/reception` | Front-desk KPIs, walk-in bookings, customer registration, check-in/out, room status, receipts |
| Admin | `/api/v1/admin` | Overview analytics, room CRUD, receptionist management, user status, payments, settings |
| Reviews | `/api/v1/reviews` | Guest reviews, rating summaries, reporting, and admin moderation |

## Database Models

- **User** (`backend/src/modules/users/user.model.js`): Stores user credentials (`bcryptjs` hashed password), contact details, `role` (`CUSTOMER`, `RECEPTIONIST`, `ADMIN`), active status, and hashed refresh tokens.
- **Hotel** (`backend/src/modules/hotels/hotel.model.js`): Stores the flagship BLACKWOOD property details, address, policies, and rating aggregates.
- **Room** (`backend/src/modules/rooms/room.model.js`): Stores room number, `type` (`DELUXE`, `PREMIUM`), rate, occupancy, amenities, images, operational `status` (`AVAILABLE`, `OCCUPIED`, `CLEANING`, `MAINTENANCE`, `INACTIVE`), and `bookingLockVersion` for transaction serialization.
- **Booking** (`backend/src/modules/bookings/booking.model.js`): Stores `bookingReference`, customer/room/hotel references, UTC check-in/check-out dates, pricing snapshots, `status`, `paymentStatus`, `idempotencyKey`, hold `expiresAt`, and `auditLogs`.
- **Payment** (`backend/src/modules/payments/payment.model.js`): Stores booking/user references, amount, payment method, status, Razorpay order/payment IDs, `transactionId`, refund records, and processed webhook event IDs.
- **Review** (`backend/src/modules/reviews/review.model.js`): Stores verified stay ratings, comments, moderation status, and report tracking.
- **PlatformSetting** (`backend/src/modules/admin/settings.model.js`): Stores dynamic `taxRate`, `pendingHoldMinutes`, and `maintenanceMode`.

## Testing

### Backend Tests
Run unit tests:
```bash
cd backend
npm test
```

Run additional unit, RBAC, seeder, and integration suites against MongoDB Atlas (run integration suites sequentially):
```bash
cd backend
node --test tests/reception.rbac.unit.test.js tests/seed.validation.test.js
node --test --test-concurrency=1 tests/auth.integration.test.js tests/payments.integration.test.js tests/bugfix.integration.test.js tests/bookings.integration.test.js
```

### Frontend Lint and Build
```bash
cd frontend
npm run lint
npm run build
```

## Screenshots

- `[Customer Homepage](./screenshots/home.png)` — Hero section, booking search, and featured rooms
- `[Rooms & Availability](./screenshots/rooms.png)` — Deluxe and Premium room filtering
- `[Razorpay Checkout & Confirmation](./screenshots/booking-confirmation.png)` — Confirmed reservation and printable receipt
- `[Receptionist Dashboard](./screenshots/receptionist-dashboard.png)` — Front-desk overview and check-in/check-out desk
- `[Admin Dashboard](./screenshots/admin-dashboard.png)` — Property analytics, room management, and staff controls

## Future Improvements (Planned)

- Automated email notifications for booking confirmations, cancellations, and password resets.
- Automated end-to-end browser tests (Playwright/Cypress) covering full Customer, Receptionist, and Admin workflows.
- Multi-currency display conversion for international guests.

## Author

- **Author:** `[Your Name]`
- **GitHub:** `[Your GitHub Profile URL]`
- **Email:** `[Your Contact Email]`
