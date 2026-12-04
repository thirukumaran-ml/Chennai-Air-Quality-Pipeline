export interface Station {
  location_id: number;
  station_name: string;
  city: string;
}

export interface HourlyAirQuality {
  location_id: number;
  station_name: string;
  hour_ts: string;
  ts_ist: string;
  date_ist: string;
  hour_ist: number;
  value: number | null;
  coverage_pct: number | null;
  is_observed: boolean;
}

export interface DailyAirQuality {
  location_id: number;
  station_name: string;
  date_ist: string;
  avg_pm25: number | null;
  min_pm25: number | null;
  max_pm25: number | null;
  avg_coverage_pct: number | null;
  observed_hours: number;
  expected_hours: number;
  completeness_pct: number;
}

export interface MonthlyAirQuality {
  location_id: number;
  station_name: string;
  month_ist: string;
  avg_pm25: number | null;
  min_pm25: number | null;
  max_pm25: number | null;
  avg_coverage_pct: number | null;
  observed_hours: number;
  expected_hours: number;
  completeness_pct: number;
}

export interface StationSummary {
  location_id: number;
  station_name: string;
  avg_pm25: number | null;
  min_pm25: number | null;
  max_pm25: number | null;
  avg_coverage_pct: number | null;
  valid_observations: number;
  expected_hours: number;
  first_observed_ts: string | null;
  last_observed_ts: string | null;
  completeness_pct: number;
}

export interface DataQualityReport {
  location_id: number;
  station_name: string | null;
  date_ist: string;
  total_bronze_records: number;
  valid_silver_records: number;
  rejected_records: number;
  null_value_count: number;
  out_of_range_count: number;
  low_coverage_count: number;
  duplicate_count: number;
  avg_raw_coverage_pct: number | null;
}

export interface DashboardData {
  stations: Station[];
  stationSummary: StationSummary[];
  dailyAirQuality: DailyAirQuality[];
  hourlyAirQuality: HourlyAirQuality[];
  monthlyAirQuality: MonthlyAirQuality[];
  dataQualityReport: DataQualityReport[];
  isConfigured: boolean;
  error: string | null;
}
