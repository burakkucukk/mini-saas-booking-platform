# Mini-SaaS — Appointment & Customer Management Platform

A full-stack, multi-tenant appointment and customer management platform for local service businesses — barbershops, beauty studios, dietitians, clinics and tailors. Business owners run bookings, staff schedules, galleries, analytics and billing from a dashboard; customers discover businesses on a map, book slots and manage their appointments in a self-service portal; a super admin oversees the whole platform.

[![Node.js](https://img.shields.io/badge/Node.js-20+-339933?logo=node.js&logoColor=white)](https://nodejs.org)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)](https://www.postgresql.org)
[![Tests](https://img.shields.io/badge/Jest-192%20tests-C21325?logo=jest&logoColor=white)](#running-tests--quality-checks)
[![CI](https://github.com/burakkucukk/mini-saas-booking-platform/actions/workflows/ci.yml/badge.svg)](.github/workflows/ci.yml)

**[Live Demo](https://mini-saas-booking-platform.onrender.com)** · **[Interactive API Docs (Swagger UI)](https://mini-saas-booking-platform.onrender.com/api/docs)**

> **Note:** The live demo runs on Render's free tier; the first request after inactivity may take 30–50 seconds to wake the service up.

---

## Screenshots

| Discovery & Landing | Public Booking Page & Gallery |
| :---: | :---: |
| ![Discovery Landing](docs/screenshots/landing.png) | ![Public Booking Page](docs/screenshots/booking-page.png) |

| Business Dashboard & Analytics | Customer Portal |
| :---: | :---: |
| ![Business Dashboard](docs/screenshots/business-dashboard.png) | ![Customer Portal](docs/screenshots/customer-portal.png) |

<details>
<summary>Super Admin Console</summary>
<br />

![Super Admin Panel](docs/screenshots/super-admin.png)

</details>

---

## Key Features

### Customers
* **Map-based discovery:** Browse businesses in a list or on a Leaflet + OpenStreetMap map; filter by category, sort by name, rating or distance.
* **Gallery:** Up to 6 photos per business, shown in a swipeable carousel with a lightbox.
* **Real-time slot booking:** 30-minute slot engine with multi-staff selection, including "Any Available" auto-assignment.
* **Conflict protection:** Atomic, transactional booking — a slot taken a moment earlier returns HTTP 409.
* **Cancel / reschedule:** Allowed up to 2 hours before the start time, enforced on the server.
* **Calendar export:** `.ics` file for every booking.
* **Waitlist:** On a fully booked day, opt in with "Notify me if a slot opens"; an in-app notification is sent when a booking that day is cancelled or moved. Manage entries in the customer portal.
* **Favorites, verified reviews, in-app notifications** and a customer portal at `/my-appointments`.
* **Authentication:** Email/password, optional Google OAuth 2.0 sign-in, and password reset / change.

### Business Owners
* **Analytics:** KPI summary and revenue / occupancy charts (Recharts), plus CSV export.
* **Staff & schedule:** Multiple staff members, working hours, and days off / blocked dates (`blocked_dates`), per business or per staff member.
* **Service catalog:** Services with duration and price; each appointment keeps a `price_snapshot`.
* **Gallery manager:** Multi-photo upload (max 6) with drag-and-drop reordering and cover selection.
* **Sharing:** Booking link with a QR code generated in the browser.
* **Subscription & billing:** Free (2 staff, 5 services) and Pro (unlimited, 990 TRY) plans, a simulated checkout flow and invoice history.

### Platform & Engineering
* **Super Admin panel** (`/super-admin`): platform-wide overview, businesses and plan management.
* **Bilingual UI (EN / TR):** `i18next` with a key-parity check (`npm run i18n:check`).
* **API:** OpenAPI 3.0.3 served as Swagger UI at `/api/docs`, plus a [Postman collection](docs/Mini-SaaS.postman_collection.json).
* **Security:** JWT, bcrypt, Helmet headers, rate limiting on auth, booking and upload endpoints, role-based access control.
* **Quality & delivery:** Jest API tests, GitHub Actions CI, Docker Compose and a Render Blueprint.

---

## Architecture & Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, Vite, Tailwind CSS, React Router, Recharts, Leaflet, `i18next` / `react-i18next`, Google Identity Services |
| **Backend** | Node.js, Express 5, layered **Controller → Service → Repository** architecture, JWT, bcrypt, Helmet, express-rate-limit, Multer, Swagger UI |
| **Database** | PostgreSQL (NeonDB in production): 15 tables created by 10 ordered SQL migrations in `server/db/migrations/`, plus a demo seed |
| **DevOps & QA** | Docker Compose, Render Blueprint (`render.yaml`), GitHub Actions CI, Jest (14 suites, 192 tests) |

---

## Live Demo Accounts

All pre-seeded demo accounts share the password **`Demo1234!`**:

| Role | Email | Details |
| :--- | :--- | :--- |
| **Business Owner (Pro)** | `barber@demo.com` | Classic Cuts Barbershop (`/book/classic-cuts`) |
| **Business Owner (Pro)** | `beauty@demo.com` | Luna Beauty Studio (`/book/luna-beauty`) |
| **Business Owner (Free)** | `dietitian@demo.com` | Balance Nutrition Clinic (`/book/balance-nutrition`) |
| **Business Owner (Free)** | `tailor@demo.com` | Webb Tailoring (`/book/webb-tailoring`) |
| **Business Owner (Free)** | `clinic@demo.com` | Bosphorus Clinic (`/book/bosphorus-clinic`) |
| **Customer** | `customer@demo.com` | Deniz Kaya — bookings, favorites and reviews (`/my-appointments`) |
| **Super Admin** | `admin@demo.com` | Platform administration (`/super-admin`) |

---

## Getting Started

### Requirements
* Node.js 20+
* PostgreSQL (local) **or** Docker

### Option A — Local setup

**Backend**
```bash
cd server
npm install
cp .env.example .env      # set DB_PASSWORD and JWT_SECRET
npm run db:setup          # creates the database, runs migrations, loads demo data
npm run dev               # http://localhost:5000  (health: /api/health, docs: /api/docs)
```

**Frontend** (in a second terminal)
```bash
cd client
npm install
npm run dev               # http://localhost:5173 (proxies /api to the backend)
```

Useful backend scripts: `npm run db:migrate`, `npm run db:seed`, and `npm run db:reset` (drops everything, re-migrates and re-seeds).

### Option B — Docker Compose

Starts PostgreSQL, the API (migrations and demo seed run on first boot via `AUTO_INIT_DB`) and the Nginx-served client:

```bash
docker compose up --build
```

Open **http://localhost:8080**. Optionally export `JWT_SECRET` and `GOOGLE_CLIENT_ID` before starting.

### Running Tests & Quality Checks

The Jest suites run against a real PostgreSQL database, so reset it first:

```bash
cd server
npm run db:reset
npm test -- --runInBand
```

```bash
cd client
npm run i18n:check        # EN / TR translation key parity
npm run build             # production build
```

### Environment Variables

**`server/.env`** (see `server/.env.example`)

| Variable | Purpose |
| :--- | :--- |
| `PORT`, `NODE_ENV` | Server port (default 5000) and environment |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | Local PostgreSQL connection |
| `DATABASE_URL` | Full connection string for managed Postgres (Render, Neon); overrides `DB_*` |
| `DATABASE_SSL` | TLS to Postgres; on by default in production |
| `JWT_SECRET`, `JWT_EXPIRES_IN` | Token signing secret and lifetime |
| `BCRYPT_SALT_ROUNDS` | Password hashing cost |
| `CLIENT_ORIGIN` | Allowed CORS origin of the client |
| `SERVE_CLIENT` | Serve the built `client/dist` from Express (single-service deploy) |
| `AUTO_INIT_DB` | Run migrations on boot; seed demo data only if no businesses exist |
| `GOOGLE_CLIENT_ID` | Google OAuth 2.0 client id (empty disables Google sign-in) |
| `TZ` | App time zone (`Europe/Istanbul`) |

**`client/.env`** (see `client/.env.example`)

| Variable | Purpose |
| :--- | :--- |
| `VITE_GOOGLE_CLIENT_ID` | Google client id; empty hides "Continue with Google" |

---

## Project Structure

```text
mini-saas/
├── client/                 # React + Vite SPA
│   ├── scripts/            #   i18n key-parity check
│   └── src/                #   pages, components, context, i18n, utils
├── server/                 # Express REST API
│   ├── db/                 #   migrations, migrator, seed
│   ├── src/                #   routes, controllers, services, repositories, middleware, docs
│   └── tests/              #   Jest API and unit tests
├── docs/                   # Screenshots and Postman collection
├── .github/workflows/      # CI pipeline
├── docker-compose.yml      # Local full stack
└── render.yaml             # Render Blueprint
```

---

## License

MIT
