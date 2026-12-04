import { getSupabaseClient, isSupabaseConfigured } from "./supabase";
import type {
  DailyAirQuality,
  DashboardData,
  DataQualityReport,
  HourlyAirQuality,
  MonthlyAirQuality,
  Station,
  StationSummary,
} from "./types";

const PAGE_SIZE = 1000;

async function fetchAllHourlyAirQuality(): Promise<HourlyAirQuality[]> {
  const supabase = getSupabaseClient();
  const rows: HourlyAirQuality[] = [];
  let from = 0;

  while (true) {
    const to = from + PAGE_SIZE - 1;
    const { data, error } = await supabase
      .from("hourly_air_quality")
      .select("*")
      .order("hour_ts", { ascending: true })
      .order("location_id", { ascending: true })
      .range(from, to);

    if (error) {
      throw new Error(`Failed to fetch hourly_air_quality: ${error.message}`);
    }

    const batch = (data ?? []) as HourlyAirQuality[];
    rows.push(...batch);

    if (batch.length < PAGE_SIZE) {
      break;
    }
    from += PAGE_SIZE;
  }

  return rows;
}

export async function fetchDashboardData(): Promise<DashboardData> {
  if (!isSupabaseConfigured()) {
    return {
      stations: [],
      stationSummary: [],
      dailyAirQuality: [],
      hourlyAirQuality: [],
      monthlyAirQuality: [],
      dataQualityReport: [],
      isConfigured: false,
      error:
        "Supabase publishable key is not configured. Set NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in frontend/.env.local.",
    };
  }

  try {
    const supabase = getSupabaseClient();

    const [
      stationsRes,
      summaryRes,
      dailyRes,
      monthlyRes,
      qualityRes,
      hourlyRows,
    ] = await Promise.all([
      supabase.from("stations").select("*").order("location_id", { ascending: true }),
      supabase
        .from("station_summary")
        .select("*")
        .order("avg_pm25", { ascending: false }),
      supabase
        .from("daily_air_quality")
        .select("*")
        .order("date_ist", { ascending: true })
        .order("location_id", { ascending: true }),
      supabase
        .from("monthly_air_quality")
        .select("*")
        .order("month_ist", { ascending: true })
        .order("location_id", { ascending: true }),
      supabase
        .from("data_quality_report")
        .select("*")
        .order("date_ist", { ascending: true })
        .order("location_id", { ascending: true }),
      fetchAllHourlyAirQuality(),
    ]);

    for (const res of [stationsRes, summaryRes, dailyRes, monthlyRes, qualityRes]) {
      if (res.error) {
        throw new Error(res.error.message);
      }
    }

    return {
      stations: (stationsRes.data ?? []) as Station[],
      stationSummary: (summaryRes.data ?? []) as StationSummary[],
      dailyAirQuality: (dailyRes.data ?? []) as DailyAirQuality[],
      hourlyAirQuality: hourlyRows,
      monthlyAirQuality: (monthlyRes.data ?? []) as MonthlyAirQuality[],
      dataQualityReport: (qualityRes.data ?? []) as DataQualityReport[],
      isConfigured: true,
      error: null,
    };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unknown error loading Supabase data.";
    return {
      stations: [],
      stationSummary: [],
      dailyAirQuality: [],
      hourlyAirQuality: [],
      monthlyAirQuality: [],
      dataQualityReport: [],
      isConfigured: true,
      error: message,
    };
  }
}
