SELECT
    location_id,
    station_name,
    month_ist,
    avg_pm25,
    min_pm25,
    max_pm25,
    avg_coverage_pct,
    observed_hours,
    expected_hours,
    completeness_pct
FROM monthly_air_quality
ORDER BY month_ist ASC, avg_pm25 DESC;
