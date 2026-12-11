# NammaFix – Smart Civic Complaint System
## Project Specification & Architecture Document

---

## 1. Overview
**NammaFix** is a MERN-stack civic grievance reporting and resolution tracking portal built for Bengaluru residents, ward officials, and municipal administrators across 15 Bengaluru wards. Citizens register with OTP email verification, report issues across 6 categories with mandatory ward selection, upvote neighbour complaints, track chronological status history timelines, and rate completed fixes.

> Academic Disclaimer: NammaFix is an academic college assessment project and is not an official service of any government body.

---

## 2. Tech Stack
- **Frontend**: React 18 (Vite), React Router v6, Axios, Recharts, Plain CSS (`Noto Sans`, `Noto Sans Kannada`, `Noto Serif`, `Roboto Mono`)
- **Backend**: Node.js, Express.js, Mongoose, MongoDB Atlas
- **Authentication**: JSON Web Tokens (`jsonwebtoken`, 1-day expiry) via `Authorization: Bearer <token>` header; `bcryptjs` (cost factor 12); `crypto.randomInt` + HMAC-SHA256 6-digit OTP verification
- **Email Transport**: Unified `sendMail()` supporting `smtp` (`nodemailer`), `resend` (HTTPS API), and `brevo` (HTTPS API), with development console fallback when unconfigured (`NODE_ENV=development`)
- **Security & Middleware**: `helmet`, `cors` (restricted to `CLIENT_URL`), `hpp`, `compression`, tiered `express-rate-limit`, recursive NoSQL injection sanitizer, `express.json({ limit: '100kb' })`, `morgan`, `express-validator`, `multer` (5 MB + magic-bytes check), `AuditLog`, startup `validateEnv()`
- **Testing**: `jest`, `supertest`, `mongodb-memory-server`
- **Client Storage Policy**: `localStorage` stores JWT `nammafix_token`, basic `nammafix_user`, and accessibility display preferences (`nammafix_text_size`, `nammafix_high_contrast`, `nammafix_lang`).

---

## 3. Folder Structure
```text
nammafix/
├── .gitignore
├── README.md
├── docs/
│   ├── PROJECT_SPEC.md
│   ├── SECURITY.md
│   ├── DEPLOYMENT.md
│   ├── TEST_REPORT.md
│   └── NammaFix.postman_collection.json
├── server/
│   ├── .env.example
│   ├── .env                  (gitignored)
│   ├── app.js
│   ├── server.js
│   ├── jest.config.js
│   ├── package.json
│   ├── config/
│   │   ├── env.js
│   │   ├── db.js
│   │   └── cloudinary.js
│   ├── models/
│   │   ├── User.js
│   │   ├── Otp.js
│   │   ├── Complaint.js
│   │   └── AuditLog.js
│   ├── routes/
│   │   ├── publicRoutes.js
│   │   ├── authRoutes.js
│   │   ├── complaintRoutes.js
│   │   └── adminRoutes.js
│   ├── controllers/
│   │   ├── publicController.js
│   │   ├── authController.js
│   │   ├── complaintController.js
│   │   └── adminController.js
│   ├── middleware/
│   │   ├── authMiddleware.js
│   │   ├── errorMiddleware.js
│   │   ├── sanitizeMiddleware.js
│   │   └── uploadMiddleware.js
│   ├── utils/
│   │   ├── AppError.js
│   │   ├── asyncHandler.js
│   │   ├── apiResponse.js
│   │   ├── auditLogger.js
│   │   ├── constants.js
│   │   ├── mailer.js
│   │   ├── otpService.js
│   │   └── passwordPolicy.js
│   ├── seed/
│   │   ├── seedAdmin.js
│   │   └── seed.js
│   └── tests/
│       └── api.test.js
└── client/
    ├── index.html
    ├── package.json
    ├── vercel.json
    ├── vite.config.js
    ├── public/
    │   └── favicon.svg
    └── src/
        ├── main.jsx
        ├── App.jsx
        ├── index.css
        ├── api/
        │   └── axios.js
        ├── context/
        │   ├── AccessibilityContext.jsx
        │   ├── AuthContext.jsx
        │   └── ToastContext.jsx
        ├── routes/
        │   └── ProtectedRoute.jsx
        ├── utils/
        │   ├── constants.js
        │   ├── i18n.js
        │   └── passwordPolicy.js
        ├── components/
        │   ├── Breadcrumbs.jsx
        │   ├── CategoryIcon.jsx
        │   ├── CountUp.jsx
        │   ├── EmptyState.jsx
        │   ├── ErrorMessage.jsx
        │   ├── Loader.jsx
        │   ├── NammaFixLogo.jsx
        │   ├── Navbar.jsx
        │   ├── OtpInput.jsx
        │   ├── PasswordStrengthMeter.jsx
        │   ├── StatusBadge.jsx
        │   └── SuccessCheckmark.jsx
        └── pages/
            ├── Landing.jsx
            ├── Login.jsx
            ├── Register.jsx
            ├── VerifyEmail.jsx
            ├── ForgotPassword.jsx
            ├── ResetPassword.jsx
            ├── ChangePassword.jsx
            ├── CitizenDashboard.jsx
            ├── CommunityIssues.jsx
            ├── NewComplaint.jsx
            ├── ComplaintDetail.jsx
            ├── OfficialDashboard.jsx
            ├── AdminDashboard.jsx
            ├── ManageOfficials.jsx
            ├── AuditLogs.jsx
            ├── PolicyPage.jsx
            └── NotFound.jsx
```

---

## 4. Naming Conventions
- **Variables, functions, JSON payload fields**: `camelCase`
- **React components & Mongoose models**: `PascalCase`
- **API & Frontend route paths**: `kebab-case`
- **CSS class names**: `kebab-case`

---

## 5. API Response Format
### Success
```json
{
  "success": true,
  "message": "Descriptive success message",
  "data": {}
}
```
### Error
```json
{
  "success": false,
  "message": "Descriptive error message",
  "data": null
}
```
Auth responses requiring client branching (such as unverified email login or account lock) include `code` (for example `EMAIL_NOT_VERIFIED`, `ACCOUNT_LOCKED`, `OTP_EXPIRED`, `OTP_MAX_ATTEMPTS`).

---

## 6. Database Schemas

### 6.1 Shared Constants
Defined in `server/utils/constants.js` and mirrored in `client/src/utils/constants.js`:
- **Roles**: `['citizen', 'official', 'admin']`
- **Categories**: `['Pothole', 'Garbage', 'Streetlight', 'Water', 'Drainage', 'Other']`
- **Statuses**: `['Pending', 'Assigned', 'In Progress', 'Resolved', 'Rejected']`
- **Priorities**: `['Low', 'Medium', 'High']`
- **Bengaluru Wards (15)**: `Koramangala`, `Indiranagar`, `Jayanagar`, `Whitefield`, `Malleshwaram`, `HSR Layout`, `BTM Layout`, `Yelahanka`, `Rajajinagar`, `Basavanagudi`, `Hebbal`, `Marathahalli`, `JP Nagar`, `Banashankari`, `KR Puram`.

### 6.2 `User` Schema
`name`, `email` (unique, lowercase), `password` (`minlength: 8`, bcrypt cost 12, `select: false`), `role`, `ward`, `department`, `isEmailVerified`, `isActive` (default `true`), `failedLoginAttempts` (`select: false`), `lockUntil` (`select: false`), `passwordChangedAt` (`select: false`), `lastLoginAt`, `otpSendTimestamps` (`select: false`), `createdAt`.

### 6.3 `Otp` Schema
`userId` (ref `User`), `email` (lowercase), `purpose` (`'verify_email' | 'reset_password'`), `codeHash` (HMAC-SHA256), `expiresAt` (TTL `expireAfterSeconds: 0`), `attempts` (max 5), `invalidated`, `lastSentAt`, `createdAt`.

### 6.4 `Complaint` Schema
`title`, `description`, `category`, `ward` (required), `address`, `location {lat, lng}`, `imageUrl`, `status`, `priority`, `createdBy` (indexed), `assignedTo` (indexed), `upvotes`, `rating` (1–5), `feedback`, `feedbackAt`, `history [{ status, remark, updatedBy, at }]`, `timestamps`. Indexed on `createdAt`, `(status, createdAt)`, `(ward, createdAt)`, `category`, `(assignedTo, createdAt)`, `(createdBy, createdAt)`.

### 6.5 `AuditLog` Schema
`actor` (ref `User`, nullable), `actorEmail`, `action` (indexed), `target`, `metadata`, `ip`, `timestamp` (indexed `-1`).

---

## 7. API Contract
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/health` | Public | Database connectivity, Cloudinary & mail provider flags |
| `GET` | `/api/public/stats` | Public | Read-only aggregate metrics (`totalReported`, `totalResolved`, `avgDaysToFix`) |
| `POST` | `/api/auth/register` | Public (Strict limit) | Register citizen (`isEmailVerified=false`), issue 6-digit OTP; returns `{ email }` only |
| `POST` | `/api/auth/verify-email` | Public (Strict limit) | Verify 6-digit OTP, activate account, send welcome email, return JWT |
| `POST` | `/api/auth/resend-otp` | Public (Strict limit) | Resend OTP respecting 60s cooldown & 5/hr cap; generic response |
| `POST` | `/api/auth/login` | Public (Rate-limited) | Login (`403 EMAIL_NOT_VERIFIED` if unverified; 15m lock after 5 bad passwords) |
| `POST` | `/api/auth/forgot-password` | Public (Strict limit) | Issue `reset_password` OTP if active account exists; generic response |
| `POST` | `/api/auth/reset-password` | Public (Strict limit) | Verify OTP, set new password, update `passwordChangedAt` |
| `POST` | `/api/auth/change-password` | Protected | Authenticated password update; invalidates older JWTs |
| `GET` | `/api/auth/me` | Protected | Return sanitized current user profile |
| `POST` | `/api/complaints` | `citizen` | Submit complaint (`multipart/form-data` magic-bytes verified or JSON) |
| `GET` | `/api/complaints/mine` | `citizen` | Paginated citizen complaints (`lean()`) |
| `GET` | `/api/complaints/community` | `citizen` | Ward community issues without personal identifiers |
| `POST` | `/api/complaints/:id/upvote` | `citizen` | Toggle `"Me too"` upvote on another citizen's complaint |
| `PATCH` | `/api/complaints/:id/feedback` | `citizen` (owner) | Submit 1–5 resolution rating once when `Resolved` |
| `GET` | `/api/complaints` | `official`, `admin` | Official: forced ward filter; Admin: all wards with filters & pagination |
| `GET` | `/api/complaints/:id` | Owner, Ward/Assigned Official, Admin | Full complaint details with populated history |
| `PATCH` | `/api/complaints/:id/status` | `official`, `admin` | Transition status, write AuditLog, send non-blocking email |
| `PATCH` | `/api/complaints/:id/assign` | `admin` | Assign active official, update priority, write AuditLog, notify by email |
| `POST` | `/api/admin/officials` | `admin` | Create verified ward official, write AuditLog |
| `DELETE` | `/api/admin/officials/:id` | `admin` | Remove official, unassign open complaints, write AuditLog |
| `GET` | `/api/admin/users` | `admin` | Paginated user listing (`?role=&page=&limit=`) |
| `PATCH` | `/api/admin/users/:id/status` | `admin` | Deactivate/reactivate another user (cannot deactivate self) |
| `GET` | `/api/admin/audit-logs` | `admin` | Paginated audit trail (`?action=&page=&limit=`) |
| `GET` | `/api/admin/analytics` | `admin` | MongoDB `$facet` aggregation analytics & ward report card |

---

## 8. UI Design System (GIGW-Inspired Government Portal)
- **Colours**: Primary Navy `#0B3C6F`, Footer Navy `#082A4D`, Link Blue `#0B5CAD`, Saffron Accent `#E8710A`, Green `#1B7F3B` (stripe green `#138808`), Background `#FFFFFF`, Soft Surface `#F2F6FA`, Border `#CBD5E1`, Body Ink `#1A2433`, Muted `#4A5668`.
- **Status Badges (Text + Colour)**: `Pending` `#B45309` on `#FFFBEB`, `Assigned` `#0B5CAD` on `#EFF6FF`, `In Progress` `#6B4E00` on `#FFF4D6`, `Resolved` `#1B7F3B` on `#ECFDF5`, `Rejected` `#B3261E` on `#FEF2F2`.
- **Fonts**: `Noto Sans` + `Noto Sans Kannada` (body, UI, Kannada), `Noto Serif` (page titles), `Roboto Mono` (IDs, OTP boxes, timestamps).
- **Accessibility & Motion**: Top utility bar (`Skip to main content`, `A-/A/A+`, High Contrast toggle, `EN / ಕನ್ನಡ` toggle), breadcrumbs, subtle 150–400ms transitions with strict `@media (prefers-reduced-motion: reduce)` support.
