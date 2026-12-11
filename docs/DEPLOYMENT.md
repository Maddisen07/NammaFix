# NammaFix Deployment Guide

This guide walks through deploying **NammaFix** using **MongoDB Atlas** (database), **Render** (Express API), **Vercel** (React + Vite SPA), and transactional email via **SMTP** or **HTTPS Email API (Resend / Brevo)**.

---

## 1. MongoDB Atlas (Database)
1. Log in to [MongoDB Atlas](https://cloud.mongodb.com/) and ensure your cluster is **Active**.
2. Under **Security -> Database Access**, create a database user with **Read and write to any database** permissions.
3. Under **Security -> Network Access**, click **Add IP Address -> Allow Access from Anywhere** (`0.0.0.0/0`) so Render's dynamic outbound IPs can connect.
4. Copy the `mongodb+srv://...` connection string and append `/nammafix` before `?retryWrites=true`.
5. Run the initial production admin seed (never requires demo data):
   ```bash
   cd server
   npm install
   npm run seed:admin
   ```
   *(Optional for evaluation/demo environments only: `npm run seed:demo`)*

---

## 2. Setting Up Email (OTP & Notifications)

NammaFix supports three email providers via `MAIL_PROVIDER` in `server/.env`:

> [!IMPORTANT]
> **Free Hosting Port Notice (Render / Vercel / PaaS)**: Many free hosting tiers (including Render's free tier or restricted cloud VMs) block or throttle outbound SMTP ports (`25`, `465`, `587`). If SMTP connections time out on your host, set `MAIL_PROVIDER=resend` or `MAIL_PROVIDER=brevo` — both use standard HTTPS (`443`), which is never blocked.

### Option A: Gmail App Password (`MAIL_PROVIDER=smtp` — great for local & VPS)
1. Enable **2-Step Verification** on your Google account.
2. Go to **Google Account -> Security -> App passwords** and generate an App Password for "Mail".
3. Set in `server/.env`:
   ```env
   MAIL_PROVIDER=smtp
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=587
   SMTP_USER=your.address@gmail.com
   SMTP_PASS=xxxx-xxxx-xxxx-xxxx
   MAIL_FROM=NammaFix <your.address@gmail.com>
   ```

### Option B: Resend HTTPS API (`MAIL_PROVIDER=resend` — recommended for Render)
1. Create a free account at [resend.com](https://resend.com/) and create an API key.
2. Verify a sender domain (or use Resend's onboarding test sender for sandbox recipients).
3. Set on Render / `server/.env`:
   ```env
   MAIL_PROVIDER=resend
   RESEND_API_KEY=re_xxxxxxxxx
   MAIL_FROM=NammaFix <no-reply@yourdomain.com>
   ```

### Option C: Brevo HTTPS API (`MAIL_PROVIDER=brevo`)
1. Create a free account at [brevo.com](https://www.brevo.com/) and copy your transactional v3 API key.
2. Verify your sender address in Brevo, then set:
   ```env
   MAIL_PROVIDER=brevo
   BREVO_API_KEY=xkeysib-xxxxxxxxx
   MAIL_FROM=NammaFix <verified@yourdomain.com>
   ```

---

## 3. Render (Backend API)
1. Push the repository to GitHub (excluding `.env`, which is gitignored).
2. In [Render](https://dashboard.render.com/), create a **Web Service**:
   - **Root Directory**: `server`
   - **Runtime**: `Node`
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
3. Configure **Environment Variables**:
   - `NODE_ENV`: `production`
   - `PORT`: `5000`
   - `MONGO_URI`: Your MongoDB Atlas connection string
   - `JWT_SECRET`: Random secret **at least 32 characters**
   - `OTP_SECRET`: Distinct random secret **at least 32 characters**
   - `CLIENT_URL`: Your Vercel production URL (no trailing slash)
   - `MAIL_PROVIDER`: `resend` or `brevo` (or `smtp`)
   - `MAIL_FROM` + `RESEND_API_KEY` / `BREVO_API_KEY` / `SMTP_*` *(Startup intentionally fails in `production` if mail credentials are missing)*
   - *(Optional)* `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
4. Verify `https://<your-render-service>.onrender.com/api/health` returns `db: "connected"` and `mailConfigured: true`.

> [!NOTE]
> Render's free tier sleeps after 15 minutes of inactivity; visit `/api/health` a couple minutes before a live presentation.

---

## 4. Vercel (Frontend SPA)
1. Import the repository in [Vercel](https://vercel.com/) with **Root Directory** `client` and **Framework Preset** `Vite`.
2. Add environment variable `VITE_API_URL=https://<your-render-service>.onrender.com/api`.
3. Deploy. [client/vercel.json](file:///c:/Users/maddi/Projects/NAMMAFIX/client/vercel.json) rewrites all client routes to `index.html`.
