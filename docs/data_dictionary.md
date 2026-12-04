# Data Dictionary

This document defines the schemas, primary keys, and column semantics across the Bronze, Silver, Gold (Parquet), and Supabase PostgreSQL layers of the **Chennai Air Quality Data Engineering & Analytics Platform**.

---

## 1. Bronze Layer (`data/bronze/`)

Raw ingested OpenAQ hourly PM2.5 measurements preserved with parsed UTC timestamps and ingestion metadata (`7,833` records).

| Column | Type | Description |
| :--- | :--- | :--- |
| `location_id` | `INT` | OpenAQ monitoring station ID (`2586`, `5655`, `11578`, `11579`, `11581`). |
| `sensor_id` | `INT` | OpenAQ physical sensor ID. |
| `ts_utc` | `STRING` | Raw ISO-8601 UTC timestamp string from CSV. |
| `value` | `DOUBLE` | Raw PM2.5 concentration (`µg/m³`). May be `NULL` or negative/extreme. |
| `coverage_pct` | `DOUBLE` | Hourly measurement coverage percentage (`0`–`100`). |
| `ts` | `TIMESTAMP` | Parsed UTC event timestamp (`yyyy-MM-dd'T'HH:mm:ssX`). |
| `ingested_at` | `TIMESTAMP` | Spark Structured Streaming ingestion timestamp. |

---

## 2. Silver Layer (`data/silver/`)

Validated, deduplicated hourly PM2.5 observations (`6,970` records) after removing `NULL` values, `value < 0` or `>= 1000`, `coverage_pct < 75`, and `(location_id, ts)` duplicates within a 1-day event-time watermark.

| Column | Type | Description |
| :--- | :--- | :--- |
| `location_id` | `INT` | OpenAQ monitoring station ID. |
| `ts` | `TIMESTAMP` | Validated UTC event timestamp. |
| `ts_local` | `TIMESTAMP` | Timestamp converted to `Asia/Kolkata` (IST, UTC+05:30). |
| `value` | `DOUBLE` | Validated PM2.5 concentration (`0 <= value < 1000` µg/m³). |
| `coverage_pct` | `DOUBLE` | Hourly coverage percentage (`>= 75.0`). |

---

## 3. Gold Layer (`data/gold/`) & Supabase PostgreSQL

All six Gold datasets are written as single-file compacted Parquet tables and loaded into Supabase PostgreSQL (`public` schema) with Row Level Security (`ENABLE ROW LEVEL SECURITY`) and read-only public access (`SELECT` granted to `anon` and `authenticated`).

### 3.1 `stations` (5 rows)
**Primary Key:** `(location_id)`

| Column | Parquet Type | PostgreSQL Type | Description |
| :--- | :--- | :--- | :--- |
| `location_id` | `INT` | `INTEGER` | Station ID (`2586`, `5655`, `11578`, `11579`, `11581`). |
| `station_name` | `STRING` | `TEXT` | Human-readable station name (`Manali`, `Velachery`, `Royapuram`, `Kodungaiyur`, `Arumbakkam`). |
| `city` | `STRING` | `TEXT` | City name (`Chennai`). |

### 3.2 `hourly_air_quality` (11,660 rows)
**Primary Key:** `(location_id, hour_ts)` · **Index:** `idx_hourly_air_quality_date_ist (date_ist)`  
Continuous `stations × hourly_spine` (2,332 hours × 5 stations) left-joined with Silver so missing observation windows preserve `NULL` values and `is_observed = false`.

| Column | Parquet Type | PostgreSQL Type | Description |
| :--- | :--- | :--- | :--- |
| `location_id` | `INT` | `INTEGER` | Station ID. |
| `station_name` | `STRING` | `TEXT` | Station name. |
| `hour_ts` | `TIMESTAMP` | `TIMESTAMPTZ` | Continuous UTC hourly timestamp. |
| `ts_ist` | `TIMESTAMP` | `TIMESTAMP WITHOUT TIME ZONE` | IST timestamp (`Asia/Kolkata`). |
| `date_ist` | `DATE` | `DATE` | Calendar date in IST (`YYYY-MM-DD`). |
| `hour_ist` | `INT` | `INTEGER` | Hour of day in IST (`0`–`23`). |
| `value` | `DOUBLE` | `DOUBLE PRECISION` | Observed PM2.5 (`µg/m³`), or `NULL` during outages/filtered hours. |
| `coverage_pct` | `DOUBLE` | `DOUBLE PRECISION` | Hourly coverage percentage, or `NULL` when unobserved. |
| `is_observed` | `BOOLEAN` | `BOOLEAN` | `true` if a valid Silver observation exists, `false` otherwise. |

### 3.3 `daily_air_quality` (490 rows)
**Primary Key:** `(location_id, date_ist)`

| Column | Parquet Type | PostgreSQL Type | Description |
| :--- | :--- | :--- | :--- |
| `location_id` | `INT` | `INTEGER` | Station ID. |
| `station_name` | `STRING` | `TEXT` | Station name. |
| `date_ist` | `DATE` | `DATE` | IST calendar date. |
| `avg_pm25` | `DOUBLE` | `DOUBLE PRECISION` | Mean observed PM2.5 rounded to 2 decimals. |
| `min_pm25` | `DOUBLE` | `DOUBLE PRECISION` | Minimum observed PM2.5. |
| `max_pm25` | `DOUBLE` | `DOUBLE PRECISION` | Maximum observed PM2.5. |
| `avg_coverage_pct` | `DOUBLE` | `DOUBLE PRECISION` | Mean hourly coverage percentage. |
| `observed_hours` | `BIGINT` | `BIGINT` | Count of observed hours on `date_ist`. |
| `expected_hours` | `BIGINT` | `BIGINT` | Total spine hours on `date_ist`. |
| `completeness_pct` | `DOUBLE` | `DOUBLE PRECISION` | `round((observed_hours / expected_hours) * 100, 2)`. |

### 3.4 `monthly_air_quality` (20 rows)
**Primary Key:** `(location_id, month_ist)`

| Column | Parquet Type | PostgreSQL Type | Description |
| :--- | :--- | :--- | :--- |
| `location_id` | `INT` | `INTEGER` | Station ID. |
| `station_name` | `STRING` | `TEXT` | Station name. |
| `month_ist` | `STRING` | `TEXT` | IST month (`yyyy-MM`). |
| `avg_pm25` | `DOUBLE` | `DOUBLE PRECISION` | Mean observed PM2.5 rounded to 2 decimals. |
| `min_pm25` | `DOUBLE` | `DOUBLE PRECISION` | Minimum observed PM2.5. |
| `max_pm25` | `DOUBLE` | `DOUBLE PRECISION` | Maximum observed PM2.5. |
| `avg_coverage_pct` | `DOUBLE` | `DOUBLE PRECISION` | Mean hourly coverage percentage. |
| `observed_hours` | `BIGINT` | `BIGINT` | Count of observed hours in `month_ist`. |
| `expected_hours` | `BIGINT` | `BIGINT` | Total spine hours in `month_ist`. |
| `completeness_pct` | `DOUBLE` | `DOUBLE PRECISION` | `round((observed_hours / expected_hours) * 100, 2)`. |

### 3.5 `station_summary` (5 rows)
**Primary Key:** `(location_id)`

| Column | Parquet Type | PostgreSQL Type | Description |
| :--- | :--- | :--- | :--- |
| `location_id` | `INT` | `INTEGER` | Station ID. |
| `station_name` | `STRING` | `TEXT` | Station name. |
| `avg_pm25` | `DOUBLE` | `DOUBLE PRECISION` | Overall mean PM2.5 (`µg/m³`). |
| `min_pm25` | `DOUBLE` | `DOUBLE PRECISION` | Overall minimum PM2.5 (`µg/m³`). |
| `max_pm25` | `DOUBLE` | `DOUBLE PRECISION` | Overall maximum PM2.5 (`µg/m³`). |
| `avg_coverage_pct` | `DOUBLE` | `DOUBLE PRECISION` | Overall mean hourly coverage percentage. |
| `valid_observations` | `BIGINT` | `BIGINT` | Total valid Silver observations. |
| `expected_hours` | `BIGINT` | `BIGINT` | Total continuous spine hours (`2,332`). |
| `first_observed_ts` | `TIMESTAMP` | `TIMESTAMPTZ` | Earliest valid UTC observation timestamp. |
| `last_observed_ts` | `TIMESTAMP` | `TIMESTAMPTZ` | Latest valid UTC observation timestamp. |
| `completeness_pct` | `DOUBLE` | `DOUBLE PRECISION` | `round((valid_observations / expected_hours) * 100, 2)`. |

### 3.6 `data_quality_report` (365 rows)
**Primary Key:** `(location_id, date_ist)`

| Column | Parquet Type | PostgreSQL Type | Description |
| :--- | :--- | :--- | :--- |
| `location_id` | `INT` | `INTEGER` | Station ID. |
| `station_name` | `STRING` | `TEXT` | Station name. |
| `date_ist` | `DATE` | `DATE` | IST calendar date. |
| `total_bronze_records` | `BIGINT` | `BIGINT` | Total raw Bronze records on `date_ist`. |
| `valid_silver_records` | `BIGINT` | `BIGINT` | Records passing all Silver quality rules. |
| `rejected_records` | `BIGINT` | `BIGINT` | Total rejected Bronze records. |
| `null_value_count` | `BIGINT` | `BIGINT` | Rejected due to `value IS NULL`. |
| `out_of_range_count` | `BIGINT` | `BIGINT` | Rejected due to `value < 0 OR value >= 1000`. |
| `low_coverage_count` | `BIGINT` | `BIGINT` | Rejected due to `coverage_pct < 75.0`. |
| `duplicate_count` | `BIGINT` | `BIGINT` | Rejected as duplicate `(location_id, ts)`. |
| `avg_raw_coverage_pct` | `DOUBLE` | `DOUBLE PRECISION` | Mean raw coverage percentage across Bronze rows. |
