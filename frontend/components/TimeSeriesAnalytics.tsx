"use client";

import { useMemo, useState } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { STATION_COLORS, STATION_ORDER, formatUtcToIst } from "@/lib/formatters";
import type {
  DailyAirQuality,
  HourlyAirQuality,
  MonthlyAirQuality,
} from "@/lib/types";

type TimeView = "daily" | "hourly" | "monthly";

interface TimeSeriesAnalyticsProps {
  dailyData: DailyAirQuality[];
  hourlyData: HourlyAirQuality[];
  monthlyData: MonthlyAirQuality[];
  selectedStation: string;
}

export function TimeSeriesAnalytics({
  dailyData,
  hourlyData,
  monthlyData,
  selectedStation,
}: TimeSeriesAnalyticsProps) {
  const [view, setView] = useState<TimeView>("daily");

  const activeStations =
    selectedStation === "ALL" ? STATION_ORDER : [selectedStation];

  const chartRows = useMemo(() => {
    if (view === "daily") {
      const byDate = new Map<string, Record<string, string | number | null>>();
      for (const row of dailyData) {
        let entry = byDate.get(row.date_ist);
        if (!entry) {
          entry = { label: row.date_ist };
          byDate.set(row.date_ist, entry);
        }
        entry[row.station_name] = row.avg_pm25;
      }
      return Array.from(byDate.values());
    }

    if (view === "monthly") {
      const byMonth = new Map<string, Record<string, string | number | null>>();
      for (const row of monthlyData) {
        let entry = byMonth.get(row.month_ist);
        if (!entry) {
          entry = { label: row.month_ist };
          byMonth.set(row.month_ist, entry);
        }
        entry[row.station_name] = row.avg_pm25;
      }
      return Array.from(byMonth.values());
    }

    // Hourly spine: format hour_ts explicitly in Asia/Kolkata
    const byHour = new Map<string, Record<string, string | number | null>>();
    for (const row of hourlyData) {
      let entry = byHour.get(row.hour_ts);
      if (!entry) {
        entry = {
          label: formatUtcToIst(row.hour_ts),
          rawTs: row.hour_ts,
        };
        byHour.set(row.hour_ts, entry);
      }
      entry[row.station_name] = row.is_observed ? row.value : null;
    }
    return Array.from(byHour.values());
  }, [view, dailyData, hourlyData, monthlyData]);

  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900/80 p-5">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-100">
            Time-Series Analytics
          </h2>
          <p className="text-xs text-slate-400">
            {view === "hourly"
              ? "Continuous hourly spine (connectNulls=false preserves real outage gaps like Kodungaiyur's 19-day outage)"
              : view === "daily"
                ? "Daily IST averages (date_ist) with connectNulls=false for outage visibility"
                : "Monthly IST averages (month_ist) across monitoring stations"}
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-slate-800 bg-slate-950 p-1">
          {(
            [
              { id: "daily", label: "Daily Trends" },
              { id: "hourly", label: "Hourly Spine" },
              { id: "monthly", label: "Monthly Comparison" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setView(tab.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                view === tab.id
                  ? "bg-sky-500/20 text-sky-300"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="h-80 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={chartRows}
            margin={{ top: 10, right: 20, left: 0, bottom: 8 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
            <XAxis
              dataKey="label"
              stroke="#94a3b8"
              tick={{ fill: "#cbd5e1", fontSize: 11 }}
              minTickGap={32}
            />
            <YAxis
              stroke="#94a3b8"
              tick={{ fill: "#cbd5e1", fontSize: 12 }}
              unit=" µg/m³"
            />
            <Tooltip
              contentStyle={{
                backgroundColor: "#0f172a",
                borderColor: "#334155",
                color: "#f1f5f9",
                borderRadius: "0.5rem",
              }}
            />
            <Legend wrapperStyle={{ fontSize: "12px", color: "#cbd5e1" }} />
            {activeStations.map((station) => (
              <Line
                key={station}
                type="monotone"
                dataKey={station}
                name={station}
                stroke={STATION_COLORS[station] ?? "#38bdf8"}
                strokeWidth={view === "hourly" ? 1.5 : 2}
                dot={view === "monthly"}
                connectNulls={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
