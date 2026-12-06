# Vercel Deployment Guide (`frontend/`)

This guide covers deploying the **Chennai Air Quality Observatory** Next.js frontend (`frontend/`) to Vercel.

---

## 1. Prerequisites

1. **GitHub Repository Pushed:** Ensure your target branch (`main`) has the latest commits, including `frontend/postcss.config.mjs` and `@tailwindcss/postcss` in `frontend/package.json`.
2. **Supabase Database Ready:**
   - All 6 Gold tables (`stations`, `hourly_air_quality`, `daily_air_quality`, `monthly_air_quality`, `station_summary`, `data_quality_report`) are loaded via `database/load_gold.py`.
   - Row Level Security (`ENABLE ROW LEVEL SECURITY`) is enabled on all 6 tables with `FOR SELECT USING (true)` policies and `GRANT SELECT ... TO anon, authenticated` (see `database/schema.sql`).

---

## 2. Vercel Project Import & Build Settings

When importing the GitHub repository into Vercel, Vercel may detect both `frontend` (Next.js) and the leftover Python `app/` folder (Flask).

1. Select **Import single project** for **`frontend`** (do **not** import `app`).
2. Configure **Project Settings → General**:
   - **Root Directory:** `frontend` *(required — do not use a root `vercel.json`)*
   - **Framework Preset:** `Next.js`
   - **Build Command:** Default (`npm run build`, which runs `next build --webpack`)
   - **Install Command:** Default (`npm install` / `npm ci`)
   - **Output Directory:** Default (`.next`)
   - **Node.js Version:** `20.x` or `22.x` (`frontend/package.json` specifies `"engines": { "node": ">=20" }`)

---

## 3. Environment Variables

Add **only** these two public variables under **Settings → Environment Variables** for **Production**, **Preview**, and **Development**:

| Name | Purpose |
| :--- | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase read-only publishable key (`sb_publishable_...`) |

> **Security Warning:**
> **NEVER** add `SUPABASE_DB_URL`, Supabase service-role keys, or `OPENAQ_API_KEY` to Vercel. Those belong strictly in your local `.env` for the Python pipeline.
> If any of those variables were imported by mistake, delete them from **every** environment (Production, Preview, Development) and trigger a fresh redeploy.

**Important:** `NEXT_PUBLIC_*` variables are inlined at build time. Always click **Deployments → Redeploy** after adding, editing, or deleting environment variables.

---

## 4. Deployment Protection

- **Production:** Under **Settings → Deployment Protection**, ensure **Vercel Authentication** / **Password Protection** is **disabled** (set to Public) so recruiters and visitors can open your production domain without logging in.
- **Preview URLs:** Branch/PR preview deployments (`*-*.vercel.app`) may remain protected by Vercel Authentication if desired; always share the **Production** domain for portfolio links.

---

## 5. Branch Settings

- **Production Branch:** `main` (under **Settings → Git**).
- Pushing commits to `main` triggers an automatic production build and deployment; pushes to feature branches (e.g., `ui-refine`) create Preview deployments.

---

## 6. Post-Deploy Verification Checklist

Open the deployed **Production** URL and verify:
- [ ] Page renders with the dark slate theme (`#060b14`), Geist/sans typography, and properly sized icons (no giant unstyled SVGs or serif fallback).
- [ ] Header pill displays **`Supabase Connected`** (green dot).
- [ ] KPI cards, Station Comparison (`Linear` / `Sqrt Scale`), Time-Series (`Daily Trends` / `Hourly Spine` / `Monthly Comparison` with Kodungaiyur's outage gap visible), Extreme Reading Analysis, and Data Quality Dashboard all render with data.
- [ ] Interactive filters (station select, IST date inputs, `Last 7 days` / `Last 30 days` / `All time`, `Reset Filters`) work without errors.
- [ ] Browser DevTools **Console** shows zero runtime errors (test in Incognito if an autofill extension injects `fdprocessedid`).
- [ ] Mobile viewport (`375px` width) has no horizontal page overflow.

---

## 7. Troubleshooting

| Symptom | Cause | Fix |
| :--- | :--- | :--- |
| **Plain unstyled HTML, giant icons, serif font** | `next build --webpack` ran without `postcss.config.mjs` / `@tailwindcss/postcss` | Ensure `frontend/postcss.config.mjs` and `@tailwindcss/postcss` are committed and pushed, then redeploy. |
| **`Configuration Needed` pill on header** | Missing or placeholder `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Set both variables in Vercel for Production/Preview and **Redeploy**. |
| **Empty charts or `permission denied`** | Supabase RLS `SELECT` policy or `anon` `GRANT SELECT` missing | Re-run `database/schema.sql` grants (`GRANT SELECT ... TO anon, authenticated`) and verify RLS policies. |
| **Stale data** | New Gold data was not loaded to Supabase | Re-run `analytics/gold_transformations.py` and `database/load_gold.py` locally. |
| **Linux build fails with `Module not found`** | Import path casing differs from filename on Linux (case-sensitive) | Match exact filename casing in imports and verify with `git ls-files frontend`. |
| **Build fails as Python / Flask app** | Root Directory left empty instead of `frontend` | Set **Root Directory** to `frontend` in **Settings → General** and redeploy. |
| **Env variable changes not taking effect** | Vercel served an older build before the env change | Trigger **Deployments → Redeploy** after updating any `NEXT_PUBLIC_*` variable. |

---

## 8. Rollback

If a deployment introduces a regression:
1. Open **Vercel Dashboard → Deployments**.
2. Locate the last known-good **Production** deployment.
3. Click **`...` → Promote to Production** (or **Redeploy**) to restore it immediately without waiting for a new code push.
