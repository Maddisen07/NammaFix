# NammaFix Test Report

**Updated**: 2026-12-11  
**Environment**: Local Express API (`http://localhost:5000`) + Vite React Client (`http://localhost:5173`) + MongoDB Atlas  
**Verification Basis**:
1. Automated Jest + Supertest + `mongodb-memory-server` integration suite (`npm --prefix server test`): **11 / 11 Passed** (`14.695 s`).
2. Live backend verification against MongoDB Atlas + dev terminal OTP fallback (`http://localhost:5000/api`): **Passed**.
3. Production client bundle (`npm --prefix client run build`): **Passed** (`740` modules built in `2.69 s`).
4. Browser UI verification for Parts 1–4 (`http://localhost:5173/`): Interrupted by user browser takeover before completing the scripted Playwright walkthrough; servers remain live on `http://localhost:5000` and `http://localhost:5173` for interactive testing.

---

## Summary
- **Server Automated Test Suite (`npm --prefix server test`)**: **11 / 11 Passed** (`1` suite, mocked mailer)
- **Live MongoDB Atlas & Dev OTP Verification**: **Passed**
- **Seed Scripts (`npm run seed:admin` + `npm run seed:demo`)**: **Passed** (idempotent)
- **Client Production Build (`npm --prefix client run build`)**: **Passed** (`740` modules, `2.69 s`)
- **Production Mode `validateEnv()` Verification**: **Passed** (throws on missing mail credentials when `NODE_ENV=production`)

---

## Automated Jest + Supertest Cases (`server/tests/api.test.js`)

| ID | Description | Expected Result | Actual Result | Pass/Fail |
|---|---|---|---|---|
| JT-01 | `GET /api/health` DB & feature flags | `200` with `db: 'connected'` | `200`, `db: 'connected'` (`39 ms`) | Pass |
| JT-02 | `validateEnv()` in `NODE_ENV=production` | Throws when mail config missing | Throws `/Environment validation failed/i` (`11 ms`) | Pass |
| JT-03 | Citizen register security | Rejects weak password (`400`), forces `citizen`, ignores `role: 'admin'`, hashes OTP, returns no JWT, `409` duplicate | Verified (`282 ms`) | Pass |
| JT-04 | Unverified login blocked vs OTP verified | `403 EMAIL_NOT_VERIFIED` before verify; `200` + JWT + welcome email after verify | Verified (`623 ms`) | Pass |
| JT-05 | OTP errors, 5-attempt lockout, expiration | Decrements attempts, invalidates at 5 failures (`OTP_MAX_ATTEMPTS`), rejects expired (`OTP_EXPIRED`) | Verified (`310 ms`) | Pass |
| JT-06 | OTP resend cooldown & hourly limit | `200` generic for unknown email, `429` within 60s, `429 OTP_HOURLY_LIMIT` on 6th/hr | Verified (`235 ms`) | Pass |
| JT-07 | Login lockout & generic error | Identical `401` on unknown vs wrong password; `423 ACCOUNT_LOCKED` after 5 fails | Verified (`1207 ms`) | Pass |
| JT-08 | Forgot/reset & change password token invalidation | Old JWT rejected (`401`) after `reset-password` and `change-password` via `passwordChangedAt` | Verified (`3489 ms`) | Pass |
| JT-09 | Protected routes 401/403 RBAC matrix | `401` missing token; `403` citizen->admin/staff and official->admin | Verified (`2061 ms`) | Pass |
| JT-10 | Full complaint lifecycle, upload magic bytes, upvotes, feedback, mail, audit logs | Spoofed PNG `400`, ward required `400`, cross-ward `403`, lifecycle + emails + `AuditLog` + `1–5` feedback + anonymized community/stats | Verified (`2159 ms`) | Pass |
| JT-11 | User deactivation & self-lock prevention | Admin cannot deactivate self (`400`); deactivating citizen rejects existing JWT (`401`) & blocks login (`403`) | Verified (`2012 ms`) | Pass |

---

## Live API + Dev OTP Fallback Run (`http://localhost:5000/api`)

| Check | Endpoint(s) | Observed Result | Pass/Fail |
|---|---|---|---|
| Live Health & Stats | `GET /api/health`, `GET /api/public/stats` | `200` (`db: 'connected'`, `totalReported: 31`, `totalResolved: 12`, `avgDaysToFix: 0.3`) | Pass |
| Register & Unverified Login | `POST /api/auth/register`, `POST /api/auth/login` | `201` (`{ email }`, no token), `403 EMAIL_NOT_VERIFIED`, dev console OTP printed in `server` output | Pass |
| Wrong OTP & Cooldown | `POST /api/auth/verify-email`, `POST /api/auth/resend-otp` | `400` (`attemptsRemaining: 4`), `429 OTP_COOLDOWN` | Pass |
| OTP Verify & `/me` | `POST /api/auth/verify-email`, `GET /api/auth/me` | `200` (`isEmailVerified: true`, `role: 'citizen'`, 0 password/hash leaks), `/me` `200` | Pass |
| Forgot/Reset Password & Token Check | `POST /api/auth/forgot-password`, `POST /api/auth/reset-password`, `GET /api/auth/me` | `200` / `200`, old token rejected with `401` | Pass |
| 5-Fail Account Lockout | `POST /api/auth/login` x6 | Locked with `423 ACCOUNT_LOCKED` on 6th attempt even with valid password | Pass |
| Live Audit Logs | `GET /api/admin/audit-logs?limit=5` | `200`, returned recent `LOGIN_SUCCESS` and lifecycle audit entries | Pass |
