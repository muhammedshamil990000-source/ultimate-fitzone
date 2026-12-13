# Ultimate Fit Zone

A full-stack fitness management SaaS-style application with **HTML + Tailwind CSS + vanilla JavaScript** on the frontend and **Node.js + Express + SQLite** (via **Sequelize**) on the backend. Features JWT authentication (bcrypt password hashing), role-based dashboards (**admin**, **owner**, **trainer**, **user**), e-commerce flows, Chart.js analytics, Multer uploads, and **Socket.IO** push notifications. **Currency:** amounts are in **INR** (Indian rupees, ₹) across the UI, seed data, and gym membership tiers.

## Repository layout

```
/backend          Express API (MVC), models, routes, services, middleware
/frontend         Static UI (Tailwind via CDN, Chart.js, Socket.IO client)
/docs/API.md     Endpoint reference
```

## Prerequisites

- Node.js 18+

## Quick start

You need **two processes**: the API on port **5000** and the frontend on port **5500** (or any static host). If the Cursor browser shows `ERR_CONNECTION_REFUSED` on `http://127.0.0.1:5500`, the frontend server is not running — start it with **`npm run serve`** from the project root, or use VS Code Live Server on the `frontend` folder.

1. **Clone / open the project.** The API uses a **SQLite** file (default: `backend/data/ufz.sqlite`), created automatically on first run.

2. **Backend environment**

   ```bash
   cd backend
   cp .env.example .env
   # Edit .env — set JWT_SECRET; optional SQLITE_PATH (default ./data/ufz.sqlite)
   npm install
   npm run seed
   npm run dev
   ```

   The API listens on port **5000** (default bind **0.0.0.0** so phones and other PCs on your LAN can reach it). Open `http://localhost:5000/api/health` to verify.

3. **Frontend (must be running for `http://127.0.0.1:5500` to work)**

   From the **repository root** (not `backend/`):

   ```bash
   npm run serve
   ```

   Then open **`http://127.0.0.1:5500/login.html`** in the browser (or Simple Browser in Cursor). Alternatives: VS Code Live Server on `frontend/`, or `npx serve frontend`.

   **Do not open HTML files directly from disk (`file://`)** — the browser has no hostname, so API calls would fail. The UI builds the API URL from the **same hostname** as the page (e.g. `http://10.0.0.5:5500` → API `http://10.0.0.5:5000`), so keep the API on port **5000** on that machine.

   Optional: if the API runs on another host, set `localStorage.setItem('ufz_api_host', '192.168.1.10')` in the browser console and reload.

4. **CORS** — In **development** (`NODE_ENV` not `production`), origins on **localhost**, **127.0.0.1**, and **private LAN IPs** (10.x, 192.168.x, 172.16–31.x) are allowed automatically. For production, set `CLIENT_URL` / `FRONTEND_URL` to your real site, or add `EXTRA_CORS_ORIGINS` (comma-separated) in `backend/.env`. Example for a single static origin:

   ```env
   CLIENT_URL=http://127.0.0.1:5500
   FRONTEND_URL=http://127.0.0.1:5500
   ```

## Demo accounts (after `npm run seed`)

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@ultimatefitzone.com | Admin123! |
| Gym owner | owner@ultimatefitzone.com | Owner123! |
| Trainer | trainer@ultimatefitzone.com | Trainer123! |
| Member | user@ultimatefitzone.com | User123! |

## Features implemented

- JWT login/register, forgot/reset password flow, email verification endpoint
- Member profile, Silver/Gold/Premium plan selection, trainer picker, BMI/progress logging, attendance check-in, schedules, workout plans
- Trainer client list, workout plans, schedules, messaging, progress view
- Owner gym profile, trainer onboarding, product CRUD + image upload URL, orders, memberships
- Admin user directory, gym owner bootstrap, analytics, audit log, platform settings
- Shop catalog, cart (localStorage), checkout API, mock payment route
- Socket.IO notifications + REST notification inbox

## Production notes

- Replace `POST /orders/:id/pay-mock` with a real payment provider (Stripe/PayPal) and webhooks.
- Configure **SMTP** in `.env` for transactional email.
- Use HTTPS, rotate `JWT_SECRET`, and restrict CORS to your deployed frontend origin.
- Build Tailwind with PostCSS/CLI instead of the CDN for production caching and purging.

## License

MIT — use freely for learning and commercial projects with attribution appreciated.
