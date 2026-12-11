# NammaFix Security & Authorization Matrix

## 1. Security Controls Implemented
- **Startup Environment Validation (`server/config/env.js`)**: Fails fast at boot if `MONGO_URI`, `JWT_SECRET` (>= 32 chars), `OTP_SECRET` (>= 32 chars), `CLIENT_URL`, or production `MAIL_PROVIDER` credentials are missing/invalid.
- **HTTP Headers & Transport Hardening (`server/app.js`)**: `helmet`, `hpp` (HTTP Parameter Pollution guard), `compression`, `app.set('trust proxy', 1)`, and `cors` strictly pinned to `CLIENT_URL`.
- **Tiered Rate Limiting**: Global `/api` limit (`300` req / 15 min), `/api/auth` limit (`50` req / 15 min), and strict OTP route limit (`25` req / 15 min) via `express-rate-limit`.
- **NoSQL Injection Sanitization (`server/middleware/sanitizeMiddleware.js`)**: Recursively removes `$`-prefixed and dotted keys from `req.body`, `req.query`, and `req.params`.
- **Body Size Limit**: `express.json({ limit: '100kb' })` and `express.urlencoded({ extended: true, limit: '100kb' })`.
- **Password Policy & Hashing**: Minimum 8 characters containing at least one letter and one number; `bcryptjs` cost factor **12**; `password` uses `select: false` and is stripped from all API responses.
- **JWT & Session Invalidation (`server/middleware/authMiddleware.js`)**: 1-day JWT expiry; `protect` rejects inactive users (`isActive === false`) and any token issued before `passwordChangedAt`.
- **OTP Email Verification & Brute-Force Protection (`server/utils/otpService.js`)**:
  - 6-digit OTP generated with `crypto.randomInt`.
  - Only HMAC-SHA256 (`OTP_SECRET`) hash stored (`Otp` TTL index deletes expired docs at `expiresAt`).
  - Constant-time comparison (`crypto.timingSafeEqual`).
  - 10-minute expiry, max 5 wrong attempts before invalidation, 60-second resend cooldown, max 5 sends/hour/email, and issuing a new OTP invalidates older ones.
  - Development fallback logs OTP to terminal ONLY when `NODE_ENV=development` and mail credentials are absent; never logs OTPs in `production`.
- **Account Lockout & Anti-Enumeration**: 5 failed login attempts lock the account for 15 minutes (`423 ACCOUNT_LOCKED`). Unknown emails and wrong passwords return identical generic `401` errors; `/resend-otp` and `/forgot-password` return generic `200` messages for unknown addresses.
- **Upload Hardening (`server/middleware/uploadMiddleware.js`, `server/config/cloudinary.js`)**: 5 MB size cap, MIME allow-list, **magic-byte signature inspection** (`JPEG`, `PNG`, `GIF`, `WEBP`), and randomized `crypto.randomUUID()` Cloudinary public IDs.
- **Error Handling & Audit Trail**: `AppError` + `errorHandler` maps Mongoose `CastError`, `ValidationError`, `11000`, `MulterError`, and JWT errors without leaking stack traces in production; `AuditLog` records login outcomes, OTP verification, password changes, official management, user deactivation, complaint assignment, and status updates.

---

## 2. Route-by-Route Authorization Table

| Method | Endpoint | Auth (`protect`) | Role Check (`allowRoles`) | Ownership / Scope / Validation Rules |
|---|---|---|---|---|
| `GET` | `/api/health` | Public | None | Reports DB connectivity, `cloudinaryEnabled`, `mailConfigured`, `mailProvider` |
| `GET` | `/api/public/stats` | Public | None | Read-only aggregate counts only; zero PII |
| `POST` | `/api/auth/register` | Public (OTP limiter) | None | Forces `role: 'citizen'`, `isEmailVerified: false`, sends OTP, returns `{ email }` only |
| `POST` | `/api/auth/verify-email` | Public (OTP limiter) | None | Constant-time OTP check, max 5 attempts, marks verified, returns 1d JWT |
| `POST` | `/api/auth/resend-otp` | Public (OTP limiter) | None | Enforces 60s cooldown & 5/hr limit; generic reply avoids user enumeration |
| `POST` | `/api/auth/login` | Public (Auth limiter) | None | Blocks unverified (`403 EMAIL_NOT_VERIFIED`), inactive (`403`), locked (`423` after 5 fails) |
| `POST` | `/api/auth/forgot-password` | Public (OTP limiter) | None | Issues `reset_password` OTP; generic `200` reply |
| `POST` | `/api/auth/reset-password` | Public (OTP limiter) | None | Verifies OTP, enforces strong password, updates `passwordChangedAt` |
| `POST` | `/api/auth/change-password` | Required (`401`) | Any active role | Checks `currentPassword`, updates `passwordChangedAt`, returns fresh JWT |
| `GET` | `/api/auth/me` | Required (`401`) | Any active role | Rejects inactive users & pre-`passwordChangedAt` tokens; returns safe profile |
| `POST` | `/api/complaints` | Required (`401`) | `citizen` (`403` others) | Validates fields & mandatory `ward`, MIME + magic-bytes check (5 MB) |
| `GET` | `/api/complaints/mine` | Required (`401`) | `citizen` (`403` others) | Filters strictly by `createdBy: req.user._id`, paginated (`lean()`) |
| `GET` | `/api/complaints/community` | Required (`401`) | `citizen` (`403` others) | Excludes own complaints; omits reporter names, emails, and addresses |
| `POST` | `/api/complaints/:id/upvote` | Required (`401`) | `citizen` (`403` others) | Rejects upvoting own complaint (`400`); toggles user ID in `upvotes` |
| `PATCH` | `/api/complaints/:id/feedback` | Required (`401`) | `citizen` (`403` others) | Owner only (`403` otherwise); requires `Resolved` (`400`), once only |
| `GET` | `/api/complaints` | Required (`401`) | `official`, `admin` (`403` citizen) | `official` forced to own `ward`; `admin` all wards, max `limit=50`, `lean()` |
| `GET` | `/api/complaints/:id` | Required (`401`) | Authenticated | Owner, same-ward/assigned `official`, or `admin` (`403` otherwise) |
| `PATCH` | `/api/complaints/:id/status` | Required (`401`) | `official`, `admin` (`403` citizen) | `official` own `ward` only (`403`); remark required on `Resolved`/`Rejected`; AuditLog + non-blocking email |
| `PATCH` | `/api/complaints/:id/assign` | Required (`401`) | `admin` (`403` others) | Verifies active `official`, blocks terminal states, AuditLog + non-blocking emails |
| `POST` | `/api/admin/officials` | Required (`401`) | `admin` (`403` others) | Creates verified official (`409` duplicate email), AuditLog |
| `DELETE` | `/api/admin/officials/:id` | Required (`401`) | `admin` (`403` others) | Unassigns open complaints, deletes official, AuditLog |
| `GET` | `/api/admin/users` | Required (`401`) | `admin` (`403` others) | Paginated (`limit <= 50`), optional `?role=`, strips passwords/locks |
| `PATCH` | `/api/admin/users/:id/status` | Required (`401`) | `admin` (`403` others) | Deactivate/reactivate user; rejects self-deactivation (`400`), AuditLog |
| `GET` | `/api/admin/audit-logs` | Required (`401`) | `admin` (`403` others) | Paginated audit trail with optional `?action=` filter (`lean()`) |
| `GET` | `/api/admin/analytics` | Required (`401`) | `admin` (`403` others) | MongoDB `$facet` aggregation for dashboard charts & ward report card |
