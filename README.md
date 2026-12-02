# Mini-SaaS — Appointment & Customer Management Platform

Cloud-based appointment and customer management for small businesses (barbers, dietitians, clinics).
Stack: React (Vite) + Tailwind CSS + Chart.js, Node.js + Express, PostgreSQL, JWT + bcrypt.

## Getting started

Requirements: Node.js 20+, PostgreSQL running locally.

```bash
# 1. Backend
cd server
npm install
cp .env.example .env      # then set DB_PASSWORD and JWT_SECRET
npm run db:setup          # creates the database, runs migrations, loads demo data
npm run dev               # http://localhost:5000  (health check: /api/health)

# 2. Frontend (new terminal)
cd client
npm install
npm run dev               # http://localhost:5173
```

Or, after `npm install` in the repo root, start both with one command: `npm run dev`.
Google sign-in for customers is optional: set `GOOGLE_CLIENT_ID` in `server/.env` and `VITE_GOOGLE_CLIENT_ID` in `client/.env`.

### Database scripts (`server/`)

| Script | What it does |
|---|---|
| `npm run db:create` | Creates the database if missing |
| `npm run db:migrate` | Applies pending SQL files in `db/migrations` |
| `npm run db:seed` | Wipes and reloads demo data |
| `npm run db:reset` | Drops all tables, re-migrates, re-seeds |
| `npm run db:setup` | create + migrate + seed |

### Demo accounts (password `Demo1234!`)

- `barber@demo.com` — Classic Cuts Barbershop (`/book/classic-cuts`)
- `dietitian@demo.com` — Balance Nutrition Clinic (`/book/balance-nutrition`)
- `customer@demo.com` — Deniz Kaya, a customer with bookings, favorites and reviews (`/my-appointments`)

