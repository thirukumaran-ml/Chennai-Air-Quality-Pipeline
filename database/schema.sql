CREATE TABLE IF NOT EXISTS stations (
    location_id INTEGER PRIMARY KEY,
    station_name TEXT NOT NULL,
    city TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS hourly_air_quality (
    location_id INTEGER NOT NULL,
    station_name TEXT NOT NULL,
    hour_ts TIMESTAMPTZ NOT NULL,
    ts_ist TIMESTAMP WITHOUT TIME ZONE NOT NULL,
    date_ist DATE NOT NULL,
    hour_ist INTEGER NOT NULL,
    value DOUBLE PRECISION,
    coverage_pct DOUBLE PRECISION,
    is_observed BOOLEAN NOT NULL,
    PRIMARY KEY (location_id, hour_ts)
);

CREATE INDEX IF NOT EXISTS idx_hourly_air_quality_date_ist
    ON hourly_air_quality (date_ist);

CREATE TABLE IF NOT EXISTS daily_air_quality (
    location_id INTEGER NOT NULL,
    station_name TEXT NOT NULL,
    date_ist DATE NOT NULL,
    avg_pm25 DOUBLE PRECISION,
    min_pm25 DOUBLE PRECISION,
    max_pm25 DOUBLE PRECISION,
    avg_coverage_pct DOUBLE PRECISION,
    observed_hours BIGINT NOT NULL,
    expected_hours BIGINT NOT NULL,
    completeness_pct DOUBLE PRECISION NOT NULL,
    PRIMARY KEY (location_id, date_ist)
);

CREATE TABLE IF NOT EXISTS monthly_air_quality (
    location_id INTEGER NOT NULL,
    station_name TEXT NOT NULL,
    month_ist TEXT NOT NULL,
    avg_pm25 DOUBLE PRECISION,
    min_pm25 DOUBLE PRECISION,
    max_pm25 DOUBLE PRECISION,
    avg_coverage_pct DOUBLE PRECISION,
    observed_hours BIGINT NOT NULL,
    expected_hours BIGINT NOT NULL,
    completeness_pct DOUBLE PRECISION NOT NULL,
    PRIMARY KEY (location_id, month_ist)
);

CREATE TABLE IF NOT EXISTS station_summary (
    location_id INTEGER PRIMARY KEY,
    station_name TEXT NOT NULL,
    avg_pm25 DOUBLE PRECISION,
    min_pm25 DOUBLE PRECISION,
    max_pm25 DOUBLE PRECISION,
    avg_coverage_pct DOUBLE PRECISION,
    valid_observations BIGINT NOT NULL,
    expected_hours BIGINT NOT NULL,
    first_observed_ts TIMESTAMPTZ,
    last_observed_ts TIMESTAMPTZ,
    completeness_pct DOUBLE PRECISION NOT NULL
);

CREATE TABLE IF NOT EXISTS data_quality_report (
    location_id INTEGER NOT NULL,
    station_name TEXT,
    date_ist DATE NOT NULL,
    total_bronze_records BIGINT NOT NULL,
    valid_silver_records BIGINT NOT NULL,
    rejected_records BIGINT NOT NULL,
    null_value_count BIGINT NOT NULL,
    out_of_range_count BIGINT NOT NULL,
    low_coverage_count BIGINT NOT NULL,
    duplicate_count BIGINT NOT NULL,
    avg_raw_coverage_pct DOUBLE PRECISION,
    PRIMARY KEY (location_id, date_ist)
);

ALTER TABLE stations ENABLE ROW LEVEL SECURITY;
ALTER TABLE hourly_air_quality ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_air_quality ENABLE ROW LEVEL SECURITY;
ALTER TABLE monthly_air_quality ENABLE ROW LEVEL SECURITY;
ALTER TABLE station_summary ENABLE ROW LEVEL SECURITY;
ALTER TABLE data_quality_report ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
    tbl TEXT;
BEGIN
    FOREACH tbl IN ARRAY ARRAY[
        'stations',
        'hourly_air_quality',
        'daily_air_quality',
        'monthly_air_quality',
        'station_summary',
        'data_quality_report'
    ]
    LOOP
        IF NOT EXISTS (
            SELECT 1
            FROM pg_policies
            WHERE schemaname = 'public'
              AND tablename = tbl
              AND policyname = 'Public read access'
        ) THEN
            EXECUTE format(
                'CREATE POLICY "Public read access" ON %I FOR SELECT USING (true);',
                tbl
            );
        END IF;
    END LOOP;
END $$;

GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON stations, hourly_air_quality, daily_air_quality, monthly_air_quality, station_summary, data_quality_report TO anon, authenticated;
