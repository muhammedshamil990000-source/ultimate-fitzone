# Ultimate Fit Zone — HTTP API

Base URL: `http://localhost:5000/api` (configurable via `PORT` and deployment host).

All authenticated routes expect header: `Authorization: Bearer <JWT>` unless noted.

## Auth

| Method | Path | Description |
|--------|------|-------------|
| POST | `/auth/register` | Register member (`email`, `password`, `firstName`, `lastName`, `phone?`) |
| POST | `/auth/login` | Login |
| GET | `/auth/me` | Current user profile (protected) |
| POST | `/auth/forgot-password` | Issue password reset token (email if SMTP configured) |
| POST | `/auth/reset-password` | `email`, `token`, `password` |
| GET | `/auth/verify-email` | `email`, `token` query params |

## Public

| Method | Path | Description |
|--------|------|-------------|
| GET | `/public/trainers` | List active trainers (`search`, `gymId` optional) |
| GET | `/products` | Product catalog (`category`, `search`, `gymId`, `page`, `limit`) |
| GET | `/products/:id` | Product detail |

## User (role: `user`)

| Method | Path | Body / notes |
|--------|------|----------------|
| PATCH | `/users/profile` | `firstName`, `lastName`, `phone`, `avatar` |
| POST | `/users/avatar` | `multipart/form-data` field `file` |
| POST | `/users/fitness-plan` | `{ fitnessPlan: silver|gold|premium|none }` |
| POST | `/users/trainer` | `{ trainerId }` |
| GET/POST | `/users/progress` | Log metrics (`weightKg`, `heightCm`, `bodyFatPercent`) |
| GET | `/users/attendance` | History |
| POST | `/users/attendance/check-in` | Daily check-in |
| GET | `/users/schedules` | Upcoming sessions |
| GET | `/users/workout-plans` | Assigned plans |
| POST | `/users/messages` | `{ body }` to assigned trainer |

## Trainer (role: `trainer`)

| GET | `/trainers/clients` | Assigned members |
| POST | `/trainers/workout-plans` | Create plan |
| PUT | `/trainers/workout-plans` | Update (`planId`, `userId`, optional fields) |
| POST | `/trainers/schedules` | Schedule session |
| GET | `/trainers/schedules` | Upcoming |
| GET | `/trainers/clients/:userId/progress` | Progress entries |
| POST | `/trainers/messages` | Message a client |

## Owner (role: `owner`)

| PATCH | `/owners/gym` | Update gym + tier pricing |
| GET/POST | `/owners/trainers` | List / invite trainer account |
| GET/POST | `/owners/products` | Inventory CRUD (`productId` for update) |
| POST | `/owners/products/image` | Upload image → URL |
| DELETE | `/owners/products/:id` | Soft delete |
| GET | `/owners/orders` | Orders for gym |
| PATCH | `/owners/orders/:id` | Update fulfillment status |
| GET | `/owners/memberships` | Members linked to gym |

## Admin (role: `admin`)

| GET | `/admin/users` | Paginated user directory (`role`, `search`) |
| PATCH | `/admin/users/:id` | `role`, `isActive`, `fitnessPlan` |
| POST | `/admin/owners` | Bootstrap gym owner + gym |
| GET | `/admin/gyms` | All gyms |
| GET | `/admin/analytics` | Aggregated KPIs |
| GET | `/admin/activity` | Audit log |
| GET/PUT | `/admin/settings` | Platform key/value settings |
| GET | `/admin/reports/summary` | Rolling 30-day counts |

## Orders (role: `user`)

| POST | `/orders` | Checkout `{ items: [{ productId, quantity }], shippingAddress?, paymentReference? }` |
| GET | `/orders` | Order history |
| GET | `/orders/:id` | Detail |
| POST | `/orders/:id/pay-mock` | Demo payment capture (replace with PSP webhooks) |

## Dashboards

| GET | `/dashboard/user` | Member snapshot |
| GET | `/dashboard/trainer` | Trainer snapshot |
| GET | `/dashboard/owner` | Owner revenue snapshot |
| GET | `/dashboard/admin` | Global snapshot |

## Notifications (all authenticated roles)

| GET | `/notifications` | `page`, `limit`, `unread=true` |
| PATCH | `/notifications/:id/read` | Mark read |
| POST | `/notifications/read-all` | Mark all read |
| GET | `/notifications/messages/inbox` | Trainer ↔ member threads |

## Realtime

Socket.IO server shares origin with API. Client connects with:

```javascript
const socket = io('http://localhost:5000', { auth: { token: '<JWT>' } });
socket.on('notification', (payload) => { ... });
```

## Errors

JSON shape: `{ success: false, message, details? }` with appropriate HTTP status.
