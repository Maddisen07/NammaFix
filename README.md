# NammaFix – Citizen Grievance Redressal Portal (Bengaluru)

A hardened MERN-stack civic grievance reporting, OTP verification, and resolution tracking portal built for Bengaluru residents, ward officials, and municipal administrators.

> **Academic Project Disclaimer**: NammaFix is an academic project and is not an official service of any government body.

---

## Features by Role

- **Citizen**
  - Register with **6-digit email OTP verification** (`POST /api/auth/register` -> `/verify-email`), password policy enforcement (minimum 8 chars with letters and numbers), and Forgot/Reset/Change Password flows.
  - Lodge civic complaints across 6 categories (`Pothole`, `Garbage`, `Streetlight`, `Water`, `Drainage`, `Other`) and 15 mandatory Bengaluru wards, with optional image upload (Cloudinary with magic-byte validation) or `imageUrl` fallback and optional geolocation pin.
  - Upvote neighbour complaints (`"Me too"`), track chronological status history + animated progress stepper, print complaint receipts, and submit 1–5 resolution ratings.
- **Ward Official**
  - View a ward-scoped queue (backend forces `ward = req.user.ward`), filter/sort by status/category/upvotes, and advance workflow statuses (`Assigned` -> `In Progress` -> `Resolved`/`Rejected`) with required remarks and automated citizen email notifications.
- **Municipal Admin**
  - View MongoDB-aggregated citywide analytics, ward performance report cards, and Recharts visualizations.
  - Assign complaints to active ward officials (with automated assignment email alerts).
  - Create/remove ward officials, deactivate/reactivate user accounts (`PATCH /api/admin/users/:id/status`), and inspect paginated **System Audit Logs** (`GET /api/admin/audit-logs`).
- **Accessibility & Government Portal UI**
  - Top utility bar (`Skip to main content`, `A-/A/A+` font scaler, persistent High Contrast mode, `EN / ಕನ್ನಡ` toggle), flat tricolour stripe, breadcrumbs, pausable updates strip, accessible FAQ accordion, multi-column policy footer, and strict `prefers-reduced-motion` support.

---

## Tech Stack

- **Frontend**: React 18, Vite, React Router v6, Axios, Recharts, Plain CSS (`Noto Sans`, `Noto Sans Kannada`, `Noto Serif`, `Roboto Mono`)
- **Backend**: Node.js, Express.js, Mongoose, MongoDB Atlas, `nodemailer` / Resend / Brevo
- **Security**: `helmet`, `cors`, `hpp`, `compression`, tiered `express-rate-limit`, recursive NoSQL injection sanitizer, `bcryptjs` (cost 12), `jsonwebtoken` (1d), `crypto.randomInt` + HMAC-SHA256 OTPs, magic-byte upload guard, `AuditLog`, startup env validator
- **Testing**: `jest`, `supertest`, `mongodb-memory-server`

---

## Architecture

```mermaid
flowchart LR
  Browser["React SPA (Vite + Router v6)"] -->|Axios + Bearer JWT| API["Express API (/api/*)"]
  API -->|helmet, cors, hpp, rate-limit, sanitize| Routes["Public / Auth+OTP / Complaints / Admin"]
  Routes -->|Mongoose ODM| Atlas[("MongoDB Atlas")]
  Routes -->|sendMail| Mail["SMTP / Resend / Brevo (or Dev Console)"]
  Routes -->|Multer + Magic Bytes| Cloud["Cloudinary (or imageUrl fallback)"]
```

---

## Folder Structure

```text
nammafix/
├── .gitignore
├── README.md
├── docs/ (PROJECT_SPEC.md, SECURITY.md, DEPLOYMENT.md, TEST_REPORT.md, NammaFix.postman_collection.json)
├── server/
│   ├── app.js, server.js, jest.config.js, .env.example
│   ├── config/ (env.js, db.js, cloudinary.js)
│   ├── models/ (User.js, Otp.js, Complaint.js, AuditLog.js)
│   ├── routes/ (publicRoutes.js, authRoutes.js, complaintRoutes.js, adminRoutes.js)
│   ├── controllers/ (publicController.js, authController.js, complaintController.js, adminController.js)
│   ├── middleware/ (authMiddleware.js, errorMiddleware.js, sanitizeMiddleware.js, uploadMiddleware.js)
│   ├── utils/ (AppError.js, asyncHandler.js, apiResponse.js, auditLogger.js, constants.js, mailer.js, otpService.js, passwordPolicy.js)
│   ├── seed/ (seedAdmin.js, seed.js)
│   └── tests/ (api.test.js)
└── client/
    ├── index.html, package.json, vercel.json, vite.config.js, public/favicon.svg
    └── src/ (App.jsx, index.css, api/, context/, routes/, utils/, components/, pages/)
```

---

## Local Setup & Run Instructions

### Prerequisites
- Node.js v20+ and npm
- MongoDB Atlas connection string

### 1. Configure Backend Environment
```bash
cd server
cp .env.example .env
```
Fill in `MONGO_URI`, `JWT_SECRET` (>= 32 chars), `OTP_SECRET` (>= 32 chars), and `CLIENT_URL=http://localhost:5173`.

### 2. Install, Seed & Start Backend
```bash
cd server
npm install
npm run seed:admin   # Creates/verifies only the first admin from ADMIN_EMAIL / ADMIN_PASSWORD
npm run seed:demo    # Optional: loads sample officials, citizens & 15 Bengaluru complaints
npm run dev
```
> **Windows TLS Note**: If behind a TLS inspection proxy on Windows, set `$env:NODE_OPTIONS="--use-system-ca"`.

### 3. Run Automated Backend Tests
```bash
cd server
npm test
```

### 4. Install & Start Frontend
```bash
cd client
npm install
npm run dev
```
Open **http://localhost:5173/** (API runs on **http://localhost:5000**).

---

## Setting Up Email

In `NODE_ENV=development`, if email credentials are omitted, NammaFix activates a **development console fallback** and prints OTP codes clearly in the backend terminal. In `NODE_ENV=production`, server startup refuses to boot without valid mail configuration and OTPs are never logged.

Choose one provider via `MAIL_PROVIDER` (`smtp` | `resend` | `brevo`):

1. **Gmail SMTP (`MAIL_PROVIDER=smtp`)**: Enable Google 2FA, create an **App Password**, then set `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=587`, `SMTP_USER`, `SMTP_PASS`, and `MAIL_FROM`.
2. **Resend HTTPS API (`MAIL_PROVIDER=resend`)**: Create an API key at Resend and set `RESEND_API_KEY` + `MAIL_FROM`. **Recommended on Render free tier** because Render and some cloud hosts block outbound SMTP ports (`25`/`465`/`587`), whereas HTTPS (`443`) works reliably.
3. **Brevo HTTPS API (`MAIL_PROVIDER=brevo`)**: Copy your Brevo v3 API key and set `BREVO_API_KEY` + `MAIL_FROM`.

---

## Environment Variables

### Server (`server/.env`)
| Variable | Required | Example | Purpose |
|---|---|---|---|
| `NODE_ENV` | Yes | `development` / `production` | Controls dev OTP console fallback vs strict production startup & error masking |
| `PORT` | No | `5000` | Express server port |
| `CLIENT_URL` | Yes | `http://localhost:5173` | Allowed CORS origin |
| `MONGO_URI` | Yes | `mongodb+srv://...` | MongoDB Atlas connection string |
| `JWT_SECRET` | Yes | `>= 32 chars random` | Signs 1-day JWTs |
| `OTP_SECRET` | Yes | `>= 32 chars random` | HMAC-SHA256 secret for hashing 6-digit OTPs |
| `MAIL_PROVIDER` | Prod Yes | `smtp` \| `resend` \| `brevo` | Email transport backend |
| `MAIL_FROM` | Prod Yes | `NammaFix <no-reply@...>` | Sender identity |
| `SMTP_HOST` / `PORT` / `USER` / `PASS` | If `smtp` | `smtp.gmail.com`, `587` | SMTP credentials |
| `RESEND_API_KEY` | If `resend` | `re_...` | Resend HTTPS API key |
| `BREVO_API_KEY` | If `brevo` | `xkeysib-...` | Brevo HTTPS API key |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | For `seed:admin` | `admin@nammafix.com` / `Admin@123` | First production admin credentials |
| `CLOUDINARY_CLOUD_NAME` / `API_KEY` / `API_SECRET` | Optional | *(blank)* | Image upload storage (falls back to `imageUrl`) |

### Client (`client/.env` — optional locally)
| Variable | Required | Example | Purpose |
|---|---|---|---|
| `VITE_API_URL` | Production | `https://api.example.com/api` | Axios base URL |

---

## Demo Credentials (`npm run seed:demo`)

All seeded accounts are pre-verified (`isEmailVerified: true`) and active:

| Role | Email | Password | Ward / Scope |
|---|---|---|---|
| **Admin** | `admin@nammafix.com` | `Admin@123` | All 15 Bengaluru wards |
| **Official** | `official.koramangala@nammafix.com` | `Official@123` | Koramangala |
| **Official** | `official.indiranagar@nammafix.com` | `Official@123` | Indiranagar |
| **Citizen** | `citizen1@nammafix.com` | `Citizen@123` | Koramangala |
| **Citizen** | `citizen2@nammafix.com` | `Citizen@123` | Jayanagar |

---

## API Endpoint List

- `GET /api/health` — Database connectivity, Cloudinary & email configuration flags
- `GET /api/public/stats` — Aggregate metrics (`totalReported`, `totalResolved`, `avgDaysToFix`)
- `POST /api/auth/register` — Citizen signup (`role` forced `'citizen'`, sends OTP)
- `POST /api/auth/verify-email` — Verify 6-digit OTP & return JWT
- `POST /api/auth/resend-otp` — Resend OTP (60s cooldown, 5/hr cap)
- `POST /api/auth/login` — Login (`EMAIL_NOT_VERIFIED`, 5-fail lockout, JWT)
- `POST /api/auth/forgot-password` & `POST /api/auth/reset-password` — OTP password reset
- `POST /api/auth/change-password` — Authenticated password update (invalidates old tokens)
- `GET /api/auth/me` — Authenticated user profile
- `POST /api/complaints` — Create complaint (`citizen` only, mandatory ward, magic-byte upload check)
- `GET /api/complaints/mine` & `GET /api/complaints/community` — Citizen complaints & anonymous ward issues
- `POST /api/complaints/:id/upvote` & `PATCH /api/complaints/:id/feedback` — Upvotes & resolution ratings
- `GET /api/complaints`, `GET /api/complaints/:id`, `PATCH /api/complaints/:id/status`, `PATCH /api/complaints/:id/assign` — Lifecycle & dispatch endpoints
- `POST /api/admin/officials`, `DELETE /api/admin/officials/:id`, `GET /api/admin/users`, `PATCH /api/admin/users/:id/status`, `GET /api/admin/audit-logs`, `GET /api/admin/analytics` — Admin management, audit trail & analytics

---

## Known Limitations
- **Image Upload without Cloudinary**: Direct file uploads require Cloudinary keys; otherwise the form falls back to `imageUrl`.
- **Render Free Tier Sleep**: Free Render web services spin down after inactivity; open `/api/health` before demos (see [docs/DEPLOYMENT.md](file:///c:/Users/maddi/Projects/NAMMAFIX/docs/DEPLOYMENT.md)).
