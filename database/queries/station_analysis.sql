SELECT
    location_id,
    station_name,
    avg_pm25,
    min_pm25,
    max_pm25,
    avg_coverage_pct,
    valid_observations,
    expected_hours,
    completeness_pct,
    first_observed_ts,
    last_observed_ts
FROM station_summary
ORDER BY avg_pm25 DESC;
