# Data Quality & Investigation Report

## 1. Silver Filtering Rules & Priority Order

Every Bronze record (`7,833` total) is evaluated against mutually exclusive quality rules in strict priority order in [gold_transformations.py](file:///c:/Projects/Air%20Quality%20Pipeline/analytics/gold_transformations.py) (matching the streaming filter logic in [stream_job.py](file:///c:/Projects/Air%20Quality%20Pipeline/streaming/stream_job.py)):

1. **`null_value`**: `value IS NULL`
2. **`out_of_range`**: `value < 0 OR value >= 1000`
3. **`low_coverage`**: `coverage_pct < 75.0`
4. **`duplicate`**: `row_number() OVER (PARTITION BY location_id, ts ORDER BY ts) > 1`
5. **`valid`**: Passes all checks above

---

## 2. Bronze-to-Silver Reconciliation

| Metric | Count | Share of Bronze |
| :--- | ---: | ---: |
| **Total Bronze Records** | **7,833** | 100.00% |
| **Valid Silver Records** | **6,970** | 88.98% |
| **Total Rejected Records** | **863** | 11.02% |
| — `low_coverage` (`coverage_pct < 75%`) | 859 | 10.97% |
| — `null_value` (`value IS NULL`) | 4 | 0.05% |
| — `out_of_range` (`< 0` or `>= 1000`) | 0 | 0.00% |
| — `duplicate` | 0 | 0.00% |

Zero records were silently dropped by the 1-day event-time watermark (`7,833 - 863 = 6,970`).

---

## 3. Station Availability & Outage Findings

Across the continuous 2,332-hour spine (`2025-02-18 20:30 UTC` to `2025-05-26 23:30 UTC`), station completeness varies significantly due to real-world sensor outages and reporting windows:

| Station | ID | Valid Observations | Completeness | Notes |
| :--- | :---: | ---: | ---: | :--- |
| **Royapuram** | `11578` | 1,865 | 79.97% | Highest continuity across the full window. |
| **Velachery** | `5655` | 1,667 | 71.48% | Consistent reporting through `2025-05-25`. |
| **Manali** | `2586` | 1,510 | 64.75% | Industrial corridor; includes the Apr 20 plume event. |
| **Kodungaiyur** | `11579` | 1,485 | 63.68% | Experienced a ~19-day continuous sensor outage. |
| **Arumbakkam** | `11581` | 443 | 19.00% | Shorter reporting history ending `2025-03-13 09:30 UTC`. |

To prevent misleading interpolated lines across outages, `hourly_air_quality` stores explicit `NULL` values with `is_observed = false`, and the Next.js Recharts visualizations render with `connectNulls={false}`.

---

## 4. Extreme Reading Investigation (`757.0 µg/m³` at Manali)

- **Event:** `2025-04-20 04:00 IST` (`2025-04-19 22:30 UTC`) at **Manali (`2586`)**.
- **Trajectory:** Coherent 3-hour localized plume (`351.0 → 757.0 → 273.0 µg/m³`), each recorded at `100%` hourly coverage.
- **Spatial Context:** Other active Chennai stations remained low (`12.0–30.0 µg/m³`) during the same window.
- **Decision:** Preserved in Silver and Gold layers rather than arbitrarily dropped, and surfaced in the dashboard's **Extreme Reading Analysis** module for environmental investigation.

---

## 5. Timezone Integrity

Windows hosts running in local IST (`UTC+05:30`) can cause Spark's `from_utc_timestamp(..., "Asia/Kolkata")` to double-shift timestamps (`+11:00`) if `spark.sql.session.timeZone` defaults to the OS timezone. Both [gold_transformations.py](file:///c:/Projects/Air%20Quality%20Pipeline/analytics/gold_transformations.py) and PostgreSQL ingestion explicitly pin session timezone to `UTC` and store `hour_ts` as `TIMESTAMPTZ` and `ts_ist` as `TIMESTAMP WITHOUT TIME ZONE` (`ts_ist - hour_ts == +05:30` verified across all 11,660 rows).
