SELECT
    location_id,
    station_name,
    date_ist,
    avg_pm25,
    min_pm25,
    max_pm25,
    avg_coverage_pct,
    observed_hours,
    expected_hours,
    completeness_pct
FROM daily_air_quality
ORDER BY date_ist ASC, location_id ASC;
