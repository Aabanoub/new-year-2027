# Midnight 2027 — Setup & Deployment Guide

Follow these steps to provision Supabase, configure environment variables, and deploy to Vercel.

---

## 1. Create Your Supabase Project & Run `supabase/schema.sql`

1. Sign in to [Supabase](https://supabase.com) and create a new project.
2. Open **SQL Editor** -> **New Query**.
3. Copy the entire contents of [`supabase/schema.sql`](./supabase/schema.sql) and run it.
   - This idempotently creates `site_config`, `gallery_items`, and `wishes`.
   - It enables Row Level Security (RLS) on all tables so private/locked data cannot be read directly via the anon key.
   - It creates the two public-read storage buckets (`audio` and `gallery`) and read policies.
4. *(Optional Verification)* In **Storage**, confirm both `audio` and `gallery` buckets appear as **Public**.
   - Note: Uploads go through authenticated `/admin` signed upload URLs (`createSignedUploadUrl`), bypassing Vercel's 4.5 MB request body limit for large songs and videos.

---

## 2. Configure Environment Variables

Copy `.env.local.example` to `.env.local` for local development:

```bash
cp .env.local.example .env.local
```

Fill in the four variables from **Supabase Dashboard -> Project Settings -> API**:

- `NEXT_PUBLIC_SUPABASE_URL` — Your Supabase Project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Your Supabase `anon` / publishable public key
- `SUPABASE_SERVICE_ROLE_KEY` — Your Supabase `service_role` secret key (**server-only**, never expose to browser)
- `ADMIN_PASSWORD` — Your chosen passcode to unlock `/admin`

---

## 3. Run Locally

```bash
npm install
npm run dev
```

- Public experience: `http://localhost:3000/`
- Admin studio: `http://localhost:3000/admin`
- Tip: Enable **Force Unlock / Preview Mode** inside `/admin` -> **General** to preview the midnight fireworks, letter, voice note, scratch card, gallery, and shooting star wish before Jan 1, 2027.

---

## 4. Deploy to Vercel

1. Push this repository to GitHub/GitLab/Bitbucket.
2. Import the project in [Vercel](https://vercel.com).
3. Add all 4 environment variables (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_PASSWORD`) in **Project Settings -> Environment Variables**.
4. Deploy!
5. Visit `https://your-app.vercel.app/admin` to upload your background music, personal voice note, secret scratch-card photo/message, and gallery photos/videos.
6. Remember to turn **Preview Mode** back **OFF** before sharing the link so the countdown lock is active until midnight!
