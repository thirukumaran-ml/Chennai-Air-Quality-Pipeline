# Chennai Air Quality Data Engineering & Analytics Platform

An end-to-end **Medallion Lakehouse & Analytics Platform** that ingests, validates, aggregates, and visualizes hourly PM2.5 air quality measurements across five Chennai monitoring stations (**Manali**, **Velachery**, **Royapuram**, **Kodungaiyur**, and **Arumbakkam**) using historical **OpenAQ API** data.

---

## Architecture

```mermaid
flowchart LR
    A["OpenAQ API / Raw CSVs"] --> B["Python Daily Replay\n(ingest/replay_stream.py)"]
    B --> C["PySpark Structured Streaming\n(streaming/stream_job.py)"]
    C --> D["Bronze Parquet\n7,833 raw rows"]
    C --> E["Silver Parquet\n6,970 valid rows"]
    E --> F["Gold Batch Transformations\n(analytics/gold_transformations.py)"]
    D --> F
    F --> G["6 Compacted Gold Tables\n(data/gold/)"]
    G --> H["PostgreSQL Loader\n(database/load_gold.py)"]
    H --> I["Supabase PostgreSQL\n(RLS + Public Read)"]
    I --> J["Next.js + Recharts Dashboard\n(frontend/ on Vercel)"]
```

---

## Tech Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Ingestion** | Python, `requests`, OpenAQ API | Historical hourly PM2.5 fetch and UTC-day replay into `data/landing/` |
| **Streaming** | PySpark Structured Streaming | 1-day event-time watermark, deduplication, and Bronze/Silver Parquet sinks |
| **Batch Analytics** | PySpark (`.coalesce(1)`) | Continuous `station × hour` spine, daily/monthly/station KPIs, quality audit |
| **Database** | Supabase (PostgreSQL), `psycopg2-binary` | Atomic `TRUNCATE ... CASCADE` + bulk `execute_values` load with RLS |
| **Frontend** | Next.js 16 (App Router), TypeScript, Tailwind CSS, Recharts | Dark-themed analytics dashboard with paginated Supabase queries |
| **Testing** | `pytest`, `pandas` | Automated schema, boundary, timezone, and reconciliation checks |

---

## Key Analytical Findings

- **Bronze-to-Silver Reconciliation:** `7,833` raw Bronze records → `6,970` valid Silver records (`863` rejected: `859` with coverage `< 75%`, `4` nulls, `0` out-of-range, `0` duplicates; zero silent watermark drops).
- **Real Outage Visibility:** Continuous `2,332`-hour spine (`11,660` rows across 5 stations) preserves `NULL` values and `is_observed = false` during outages (e.g., Kodungaiyur's ~19-day outage and Arumbakkam's shorter reporting history ending `2025-03-13`). Frontend charts use `connectNulls={false}` to display true gaps.
- **Documented Extreme Plume:** **Manali (`2586`)** recorded a genuine 3-hour localized spike on `2025-04-20 04:00 IST` (`351.0 → 757.0 → 273.0 µg/m³` at `100%` coverage) while other stations remained low (`12.0–30.0 µg/m³`).

See [docs/data_dictionary.md](file:///c:/Projects/Air%20Quality%20Pipeline/docs/data_dictionary.md) and [docs/data_quality.md](file:///c:/Projects/Air%20Quality%20Pipeline/docs/data_quality.md) for full schemas and audit details.

---

## Local Setup & Execution Guide

### 1. Python Environment
```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```
Set `SUPABASE_DB_URL` in `.env` (PostgreSQL connection string).

### 2. Ingestion & Streaming (`ingest/` → `streaming/`)
```powershell
# Replay landing files and run Structured Streaming (Bronze + Silver)
.\.venv\Scripts\python.exe streaming\stream_job.py
.\.venv\Scripts\python.exe ingest\replay_stream.py
```

### 3. Gold Layer Batch Transformations (`analytics/`)
On Windows, ensure `HADOOP_HOME` (with `winutils.exe` / `hadoop.dll`) is configured:
```powershell
$env:HADOOP_HOME = "C:\hadoop"
$env:PATH = "C:\hadoop\bin;$env:PATH"
.\.venv\Scripts\python.exe analytics\gold_transformations.py
```

### 4. Load Gold Tables to Supabase (`database/`)
```powershell
.\.venv\Scripts\python.exe database\load_gold.py
```

### 5. Automated Tests (`tests/`)
```powershell
.\.venv\Scripts\python.exe -m pytest -v
```

### 6. Next.js Analytics Dashboard (`frontend/`)
Configure `frontend/.env.local` using [frontend/.env.local.example](file:///c:/Projects/Air%20Quality%20Pipeline/frontend/.env.local.example):
```env
NEXT_PUBLIC_SUPABASE_URL=https://sclftvxlrezyzwoscvhm.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<your-publishable-key>
```
Run locally:
```powershell
cd frontend
npm install
npm run build
npm run dev
```

---

## Vercel Deployment

1. Import the repository into Vercel and set the **Root Directory** to `frontend`.
2. Add environment variables in Vercel Project Settings:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
3. Deploy — `package.json` uses `"build": "next build --webpack"` for deterministic builds.
