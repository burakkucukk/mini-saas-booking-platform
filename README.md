# Mini-SaaS — Appointment & Customer Management Platform

A full-stack, multi-tenant cloud platform for local service businesses (barbershops, beauty studios, dietitians, clinics, and tailors) to manage bookings, staff schedules, galleries, and customers — paired with a self-service customer portal and a super-admin console.

**[Live Demo](https://mini-saas-booking-platform.onrender.com)** · **[API Documentation (Swagger UI)](https://mini-saas-booking-platform.onrender.com/api/docs)**

> **Note:** The live demo runs on Render's free tier; the first request after inactivity may take 30–50 seconds to wake up.

---

## Screenshots

| Discovery & Landing | Public Booking Page & Gallery |
| :---: | :---: |
| ![Discovery Landing](docs/screenshots/landing.jpg) | ![Public Booking Page](docs/screenshots/booking-page.png) |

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
* **Business Discovery:** Browse and filter local businesses by category with cover photos and multi-photo galleries (swipeable carousel & lightbox).
* **Real-Time Slot Booking:** 30-minute slot availability engine with multi-staff selection ("Any Available" auto-assignment), atomic conflict prevention, and `.ics` calendar export.
* **Customer Portal (`/my-appointments`):** Manage upcoming/past bookings, reschedule within business policy rules, save favorite businesses, leave verified reviews, and track in-app notifications.
* **Authentication:** Email/password registration and optional **Google Sign-In (OAuth 2.0)** with password reset/change flows.

### Business Owners
* **Dashboard & Analytics:** Interactive Chart.js revenue/appointment visualizations, KPI summaries, and CSV export.
* **Staff & Schedule Management:** Multi-staff profiles, working hours, days off / blocked dates, and service catalog management.
* **Gallery Manager:** Multi-photo upload with drag-and-drop reordering and cover image selection.
* **Subscription & Billing:** Free vs. Pro plan limits, simulated Pro checkout flow, and invoice history.

### Platform & Engineering
* **Super Admin Panel (`/super-admin`):** Platform-wide visibility and management across businesses and subscription plans.
* **Bilingual UI (EN / TR):** Instant English and Turkish localization across the entire app and notifications.
* **API & Security:** OpenAPI/Swagger docs at `/api/docs`, Postman collection, JWT + bcrypt authentication, Helmet security headers, Jest test suite, GitHub Actions CI, Docker Compose, and Render Blueprint support.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React (Vite), Tailwind CSS, Chart.js, Google Identity Services |
| **Backend** | Node.js, Express, JWT, bcrypt, Helmet, Swagger UI (OpenAPI) |
| **Database** | PostgreSQL (NeonDB in production) with SQL migrations & demo seeding |
| **DevOps & Quality** | Docker Compose, Render Blueprint (`render.yaml`), GitHub Actions CI, Jest |

---

## Live Demo Accounts

All pre-seeded demo accounts share the password **`Demo1234!`**:

| Role | Email | Details / Route |
| :--- | :--- | :--- |
| **Business Owner (Pro)** | `barber@demo.com` | Classic Cuts Barbershop (`/book/classic-cuts`) |
| **Business Owner (Pro)** | `beauty@demo.com` | Luna Beauty Studio |
| **Business Owner (Free)** | `dietitian@demo.com` | Balance Nutrition Clinic (`/book/balance-nutrition`) |
| **Business Owners (Free)** | `tailor@demo.com`, `clinic@demo.com` | Additional demo businesses |
| **Customer** | `customer@demo.com` | Deniz Kaya — bookings, favorites & reviews (`/my-appointments`) |
| **Super Admin** | `admin@demo.com` | Platform administration panel (`/super-admin`) |

---

## Getting Started (Local Development)

### Requirements
* Node.js 20+
* PostgreSQL running locally (or Docker)

### 1. Backend
```bash
cd server
npm install
cp .env.example .env      # Set DB_PASSWORD and JWT_SECRET
npm run db:setup          # Creates database, runs migrations, loads demo data
npm run dev               # http://localhost:5000 (Health: /api/health, Docs: /api/docs)