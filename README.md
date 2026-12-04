# Chennai Air Quality Data Engineering & Analytics Platform

An end-to-end medallion data pipeline and analytics dashboard that ingests, validates, aggregates, and visualizes hourly PM2.5 measurements from five Chennai monitoring stations using historical OpenAQ v3 data, PySpark, Supabase (PostgreSQL), and Next.js.

Built as a data engineering portfolio project demonstrating streaming ingestion, event-time watermarking, Bronze-to-Silver reconciliation, gap-preserving Gold time-series modeling, and a read-only web frontend.

---

## Live Demo & Screenshots

- **Deployment:** in progress (local Next.js build verified; Vercel deployment planned)

| Dashboard Overview | Station Comparison |
| :---: | :---: |
| ![Dashboard Overview](docs/images/dashboard-overview.png) | ![Station Comparison](docs/images/station-comparison.png) |

| Time-Series Analytics | Data Quality & Reconciliation |
| :---: | :---: |
| ![Time-Series Analytics](docs/images/time-series.png) | ![Data Quality](docs/images/data-quality.png) |

---

## Architecture

```mermaid
flowchart LR
    A["OpenAQ v3 API"] -->|"ingest/fetch_openaq.py"| B["Raw CSVs (data/raw/)"]
    B -->|"ingest/replay_stream.py"| C["Landing CSVs (data/landing/)"]
    C -->|"streaming/stream_job.py"| D["Bronze Parquet (data/bronze/)"]
    D -->|"1-day watermark + rules"| E["Silver Parquet (data/silver/)"]
    D -->|"analytics/gold_transformations.py"| F["Gold Parquet (data/gold/)"]
    E --> F
    F -->|"database/load_gold.py"| G["Supabase PostgreSQL (RLS)"]
    G -->|"frontend/lib/queries.ts"| H["Next.js Dashboard (frontend/)"]
    H -.->|"planned"| I["Vercel"]
```

---

## Tech Stack

| Layer | Technology | Version |
| :--- | :--- | :--- |
| Ingestion & Replay | Python, `requests`, `pandas`, `python-dotenv` | Python 3.12.7, `requests` 2.34.2, `pandas` 2.3.3 |
| Stream & Batch Processing | PySpark (`local[*]`), Hadoop `winutils` | `pyspark` 4.3.0, Java 17 |
| Database & Loader | Supabase (PostgreSQL), `psycopg2-binary` | `psycopg2-binary` 2.9.13 |
| Frontend | Next.js (App Router), React, TypeScript, Tailwind CSS | Next.js 16.5.0, React 19.3.1, Tailwind 4.3.3 |
| Charts & Icons | Recharts, `lucide-react`, `@supabase/supabase-js` | Recharts 3.11.3, `supabase-js` 2.120.0 |
| Testing | `pytest` | `pytest` 9.2.0 |

---

## Data Source & Stations

Historical hourly PM2.5 measurements are fetched from the **OpenAQ v3 API** (`/v3/sensors/{sensor_id}/hours`) for five CPCB monitoring stations in Chennai:

| Location ID | Station Name | City | Active Sensor ID (2025+) |
| :---: | :--- | :--- | :---: |
| `2586` | Manali | Chennai | `12235653` |
| `5655` | Velachery | Chennai | `12235531` |
| `11578` | Royapuram | Chennai | `12236299` |
| `11579` | Kodungaiyur | Chennai | `12236308` |
| `11581` | Arumbakkam | Chennai | `12236274` |

- **Known Source Gap:** In OpenAQ, the five legacy sensors (`14319`, `15136`, `39321`, `39326`, `39335`) stop in Oct 2022 and the newer sensors begin on **2025-02-18**.
- **Raw vs. Replayed Window:** `data/raw/*.csv` holds `2025-02-18` to `2026-12-02` UTC across the five active sensors. The current Bronze/Silver/Gold/Supabase snapshot covers the replayed window **`2025-02-18 19:30 UTC` to `2025-05-26 23:30 UTC`** (~3 months, `2,332` continuous hours).

---

## Pipeline Layers (Medallion Architecture)

1. **Bronze (`data/bronze/`):** Raw incoming CSV records with parsed UTC timestamp `ts` (`yyyy-MM-dd'T'HH:mm:ssX`) and `ingested_at` metadata (`7,833` rows).
2. **Silver (`data/silver/`):** Validated and deduplicated hourly observations (`6,970` rows) produced by `streaming/stream_job.py` using a `1 day` event-time watermark on `ts` and `dropDuplicates(["location_id", "ts"])`:
   - `value IS NOT NULL`
   - `value >= 0 AND value < 1000`
   - `coverage_pct >= 75`
   - **Timezones:** `ts` remains UTC; `ts_local` is converted to `Asia/Kolkata` (`IST`, UTC+05:30). `analytics/gold_transformations.py` pins `spark.sql.session.timeZone` to `UTC` to avoid `+11:00` double-shifts on Windows hosts.
3. **Gold (`data/gold/` -> Supabase PostgreSQL):** Six single-file compacted Parquet tables (`.coalesce(1)`):
   - `stations` (`5` rows, PK `location_id`)
   - `hourly_air_quality` (`11,660` rows, PK `(location_id, hour_ts)`, index on `date_ist`) — continuous `5 × 2,332` hour spine left-joined with Silver (`NULL` + `is_observed = false` when missing)
   - `daily_air_quality` (`490` rows, PK `(location_id, date_ist)`)
   - `monthly_air_quality` (`20` rows, PK `(location_id, month_ist)`)
   - `station_summary` (`5` rows, PK `location_id`)
   - `data_quality_report` (`365` rows, PK `(location_id, date_ist)`)

Full column definitions are in [docs/data_dictionary.md](docs/data_dictionary.md).

---

## Data Quality & Key Findings

- **Bronze-to-Silver Reconciliation:** `7,833` Bronze rows → `6,970` valid Silver rows + `863` rejected rows (`859` with `coverage_pct < 75%`, `4` nulls, `0` out-of-range, `0` duplicates, and zero silent watermark drops).
- **Station Summary & Coverage Gaps:**

| Station | Avg PM2.5 (µg/m³) | Max PM2.5 (µg/m³) | Valid Hours | Completeness (of 2,332h) |
| :--- | ---: | ---: | ---: | ---: |
| Arumbakkam (`11581`) | 34.55 | 97.0 | 443 | 19.00% (ends 2025-03-13 UTC) |
| Manali (`2586`) | 28.98 | 757.0 | 1,510 | 64.75% |
| Velachery (`5655`) | 28.28 | 210.0 | 1,667 | 71.48% |
| Royapuram (`11578`) | 24.75 | 130.0 | 1,865 | 79.97% |
| Kodungaiyur (`11579`) | 18.29 | 74.0 | 1,485 | 63.68% (~19-day outage) |

- **Largest Observed Reading:** Manali (`2586`) recorded `757.0 µg/m³` on `2025-04-20 04:00 IST` (`351.0 → 757.0 → 273.0 µg/m³` at `100%` coverage) while other active stations remained `12.0–30.0 µg/m³`, consistent with a localized source. Extreme readings are preserved rather than dropped.

See [docs/data_quality.md](docs/data_quality.md) for the full audit.

---

## Dashboard (`frontend/`)

Built with Next.js App Router (`frontend/app/page.tsx`) using `<Suspense>` + `connection()` to load all six Gold tables server-side. Because Supabase PostgREST caps responses at 1,000 rows, `frontend/lib/queries.ts` paginates `hourly_air_quality` in `.range()` chunks of 1,000 to fetch all `11,660` rows.

- **Modules:** Sticky Filter Bar (station select, IST date inputs, `Last 7 days` / `Last 30 days` / `All time`, Reset), Overview KPI Cards, Station Comparison (`ComposedChart` with `Linear` / `Sqrt Scale` toggle and sortable table), Time-Series Analytics (`Daily Trends`, `Hourly Spine`, `Monthly Comparison` with click-to-toggle station series), Extreme Reading Analysis (conditional Manali plume callout + sortable top-12 table), and Data Quality Dashboard (funnel cards, stacked rejection chart, completeness bars).
- **Time & Gap Handling:** `date_ist` and `month_ist` render as plain IST strings; UTC `hour_ts` formats explicitly with `timeZone: "Asia/Kolkata"`. All Recharts `<Line>` series set `connectNulls={false}` so outages render as visible breaks.

---

## Security

- **Database Access:** `database/schema.sql` enables Row Level Security (`ENABLE ROW LEVEL SECURITY`) on all six tables with read-only `FOR SELECT USING (true)` policies and `GRANT SELECT` to `anon` and `authenticated`.
- **Key Separation:** `frontend/` uses only the public `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`; write credentials (`SUPABASE_DB_URL`, `OPENAQ_API_KEY`) stay in local `.env` for the Python pipeline.
- **No Tracked Secrets:** `.env` and `frontend/.env.local` are excluded via `.gitignore` and verified untracked.

---

## Getting Started on Windows (PowerShell)

### Prerequisites
- Python 3.12+, Java 17 (required by PySpark 4.3), Node.js 20+ (verified on v26.13)
- Hadoop `winutils.exe` and `hadoop.dll` (e.g., `C:\hadoop\bin`) for Spark Parquet writes on Windows

### 1. Python Setup & Environment Variables
```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env
```
Populate `.env` using the variable names in `.env.example` (`OPENAQ_API_KEY`, `SUPABASE_DB_URL`).

### 2. Run the Pipeline (Exact Order)
```powershell
# Terminal 1: Start Spark Structured Streaming (Bronze + Silver)
$env:HADOOP_HOME = "C:\hadoop"
$env:PATH = "C:\hadoop\bin;$env:PATH"
.\.venv\Scripts\python.exe streaming\stream_job.py

# Terminal 2: Replay raw CSVs one UTC day at a time into data/landing/
.\.venv\Scripts\python.exe ingest\replay_stream.py

# After replay finishes and stream_job.py is stopped, run Gold batch transformations
.\.venv\Scripts\python.exe analytics\gold_transformations.py

# Load Gold Parquet tables into Supabase PostgreSQL
.\.venv\Scripts\python.exe database\load_gold.py

# Run automated validation tests
.\.venv\Scripts\python.exe -m pytest -v
```

### 3. Run the Frontend
```powershell
cd frontend
Copy-Item .env.local.example .env.local
# Populate NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.local
npm install
npx next dev --webpack
```

> **Troubleshooting (Windows):**
> - **`401` on OpenAQ / invalid Supabase DSN:** Check `.env` for duplicated key prefixes (e.g., `VAR=VAR=...`) or unstripped quotes; restart the shell or use `load_dotenv(override=True)`.
> - **`HADOOP_HOME` / `winutils.exe` error:** Set `$env:HADOOP_HOME = "C:\hadoop"` and prepend `C:\hadoop\bin` to `$env:PATH` in the active PowerShell session before running Spark.
> - **`pandas` compatibility:** Keep `pandas==2.3.3` (`<3.0`) as pinned in `requirements.txt` for PySpark 4.3 / PyArrow compatibility.
> - **Stale Spark checkpoints on rerun:** Clear `data/bronze/`, `data/silver/`, and `data/checkpoints/` together before re-running `stream_job.py` + `replay_stream.py`.
> - **Turbopack hanging on Windows:** Use `npx next dev --webpack` and `npm run build` (`next build --webpack`).

---

## Repository Structure

```text
├── analytics/          # Gold layer PySpark batch aggregations
├── config/             # OpenAQ API base URL, sensor map, date bounds
├── database/           # PostgreSQL DDL (RLS), loader, and analytical SQL queries
├── docs/               # Data dictionary, quality audit, frontend handoff
├── frontend/           # Next.js App Router + TypeScript + Recharts dashboard
├── ingest/             # OpenAQ v3 station discovery, fetch, and daily replay
├── notebooks/          # Exploratory Jupyter notebook
├── streaming/          # PySpark Structured Streaming Bronze/Silver job & checks
├── tests/              # Pytest suites for ingestion boundaries & Gold outputs
├── .env.example        # Root environment variable names
├── pytest.ini          # Restricts pytest discovery to tests/
└── requirements.txt    # Pinned Python dependencies
```

---

## Design Decisions & Limitations

- **Replayed Historical Data:** `replay_stream.py` replays downloaded CSVs rather than polling a live sensor feed; OpenAQ's hourly CPCB source also carries multi-hour upstream delays.
- **Dataset Scale:** The current snapshot is small (`7,833` Bronze rows / `~3` months); PySpark is used to demonstrate a scalable medallion design rather than because local memory is exhausted.
- **Known Gaps:** OpenAQ lacks `2022–2025` history between legacy and new sensors, Kodungaiyur has a ~19-day outage, and Arumbakkam ends on `2025-03-13` in the replayed window.
- **Scope:** ML forecasting, Airflow, and Kafka are intentionally out of scope.

---

## Roadmap (Planned)

- **Planned:** Replay the full `2025-02`–`2026-12` raw dataset (`~63k` rows) through Silver/Gold/Supabase.
- **Planned:** Automated hourly OpenAQ poller and scheduled incremental load.
- **Planned:** Production Vercel deployment and CI checks.

---

## Data Attribution & License

- **Data Attribution:** Contains air quality data sourced from the **Central Pollution Control Board (CPCB), Ministry of Environment, Forest and Climate Change, Government of India** (subject to GODL-India terms), accessed via **OpenAQ** (`openaq.org`). Measurements are unvalidated automated feeds provided as-is.
- **Repository License:** No `LICENSE` file is currently present; choose and add a license (e.g., MIT) before public distribution.

---

## Author

- **Name:** `<Your Name>`
- **LinkedIn:** `<Your LinkedIn URL>`
- **Email:** `<Your Email>`
