"use client";

import { useMemo, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ChartTooltip } from "@/components/ui/ChartTooltip";
import { EmptyState } from "@/components/ui/EmptyState";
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
  onResetFilters?: () => void;
}

export function TimeSeriesAnalytics({
  dailyData,
  hourlyData,
  monthlyData,
  selectedStation,
  onResetFilters,
}: TimeSeriesAnalyticsProps) {
  const [view, setView] = useState<TimeView>("daily");
  const [hiddenSeries, setHiddenSeries] = useState<Record<string, boolean>>({});

  const activeStations =
    selectedStation === "ALL" ? STATION_ORDER : [selectedStation];

  const toggleSeries = (station: string) => {
    setHiddenSeries((prev) => ({
      ...prev,
      [station]: !prev[station],
    }));
  };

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
    <section className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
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

        <div
          className="inline-flex self-start rounded-lg border border-slate-800 bg-slate-950 p-1 sm:self-auto"
          role="tablist"
          aria-label="Time-series granularity"
        >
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
              role="tab"
              aria-selected={view === tab.id}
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

      {/* Click-to-toggle Legend */}
      <div
        className="mb-3 flex flex-wrap items-center gap-2"
        role="group"
        aria-label="Toggle station lines"
      >
        {activeStations.map((station) => {
          const isHidden = Boolean(hiddenSeries[station]);
          const color = STATION_COLORS[station] ?? "#38bdf8";
          return (
            <button
              key={station}
              type="button"
              aria-pressed={!isHidden}
              onClick={() => toggleSeries(station)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-opacity ${
                isHidden
                  ? "border-slate-800 bg-slate-950 text-slate-500 opacity-55"
                  : "border-slate-700 bg-slate-950 text-slate-200 hover:border-slate-600"
              }`}
            >
              <span
                aria-hidden="true"
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: color }}
              />
              <span>{station}</span>
            </button>
          );
        })}
      </div>

      {chartRows.length === 0 ? (
        <EmptyState onReset={onResetFilters} />
      ) : (
        <div
          className="h-72 w-full sm:h-80"
          role="img"
          aria-label={`PM2.5 ${view} time-series chart`}
        >
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={chartRows}
              margin={{ top: 10, right: 20, left: 4, bottom: 8 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#1e293b"
                strokeOpacity={0.7}
                vertical={false}
              />
              <XAxis
                dataKey="label"
                stroke="#64748b"
                axisLine={false}
                tickLine={false}
                tick={{ fill: "#94a3b8", fontSize: 11 }}
                minTickGap={36}
              />
              <YAxis
                stroke="#64748b"
                axisLine={false}
                tickLine={false}
                domain={[0, "auto"]}
                tick={{ fill: "#94a3b8", fontSize: 11 }}
                label={{
                  value: "µg/m³",
                  angle: -90,
                  position: "insideLeft",
                  fill: "#94a3b8",
                  fontSize: 11,
                }}
              />
              <Tooltip
                allowEscapeViewBox={{ x: false, y: true }}
                content={<ChartTooltip decimals={view === "hourly" ? 1 : 2} />}
              />
              {activeStations.map((station) => {
                if (hiddenSeries[station]) return null;
                return (
                  <Line
                    key={station}
                    type="monotone"
                    dataKey={station}
                    name={station}
                    stroke={STATION_COLORS[station] ?? "#38bdf8"}
                    strokeWidth={view === "hourly" ? 1.5 : 2}
                    dot={view === "monthly"}
                    connectNulls={false}
                    isAnimationActive={false}
                  />
                );
              })}
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
