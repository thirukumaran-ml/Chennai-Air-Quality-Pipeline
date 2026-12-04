"use client";

import { useMemo, useState } from "react";
import { Filter, RotateCcw } from "lucide-react";
import { STATION_COLORS } from "@/lib/formatters";
import { DataQualityDashboard } from "@/components/DataQualityDashboard";
import { ExtremeReadingAnalysis } from "@/components/ExtremeReadingAnalysis";
import { OverviewKpis } from "@/components/OverviewKpis";
import { StationComparison } from "@/components/StationComparison";
import { TimeSeriesAnalytics } from "@/components/TimeSeriesAnalytics";
import type { DashboardData } from "@/lib/types";

interface DashboardClientProps {
  data: DashboardData;
}

function shiftIsoDate(isoDate: string, deltaDays: number): string {
  const ms = Date.parse(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(ms)) return isoDate;
  return new Date(ms + deltaDays * 86_400_000).toISOString().slice(0, 10);
}

function clampIsoDate(date: string, min: string, max: string): string {
  if (min && date < min) return min;
  if (max && date > max) return max;
  return date;
}

export function DashboardClient({ data }: DashboardClientProps) {
  const dateBounds = useMemo(() => {
    const dates = data.dailyAirQuality.map((d) => d.date_ist).sort();
    return {
      minDate: dates[0] ?? "",
      maxDate: dates[dates.length - 1] ?? "",
    };
  }, [data.dailyAirQuality]);

  const [selectedStation, setSelectedStation] = useState<string>("ALL");
  const [startDate, setStartDate] = useState<string>(dateBounds.minDate);
  const [endDate, setEndDate] = useState<string>(dateBounds.maxDate);

  const filteredHourly = useMemo(() => {
    return data.hourlyAirQuality.filter((row) => {
      if (selectedStation !== "ALL" && row.station_name !== selectedStation) {
        return false;
      }
      if (startDate && row.date_ist < startDate) return false;
      if (endDate && row.date_ist > endDate) return false;
      return true;
    });
  }, [data.hourlyAirQuality, selectedStation, startDate, endDate]);

  const filteredDaily = useMemo(() => {
    return data.dailyAirQuality.filter((row) => {
      if (selectedStation !== "ALL" && row.station_name !== selectedStation) {
        return false;
      }
      if (startDate && row.date_ist < startDate) return false;
      if (endDate && row.date_ist > endDate) return false;
      return true;
    });
  }, [data.dailyAirQuality, selectedStation, startDate, endDate]);

  const filteredMonthly = useMemo(() => {
    const startMonth = startDate ? startDate.slice(0, 7) : "";
    const endMonth = endDate ? endDate.slice(0, 7) : "";
    return data.monthlyAirQuality.filter((row) => {
      if (selectedStation !== "ALL" && row.station_name !== selectedStation) {
        return false;
      }
      if (startMonth && row.month_ist < startMonth) return false;
      if (endMonth && row.month_ist > endMonth) return false;
      return true;
    });
  }, [data.monthlyAirQuality, selectedStation, startDate, endDate]);

  const filteredQuality = useMemo(() => {
    return data.dataQualityReport.filter((row) => {
      if (selectedStation !== "ALL" && row.station_name !== selectedStation) {
        return false;
      }
      if (startDate && row.date_ist < startDate) return false;
      if (endDate && row.date_ist > endDate) return false;
      return true;
    });
  }, [data.dataQualityReport, selectedStation, startDate, endDate]);

  const filteredStations =
    selectedStation === "ALL"
      ? data.stations
      : data.stations.filter((s) => s.station_name === selectedStation);

  const resetFilters = () => {
    setSelectedStation("ALL");
    setStartDate(dateBounds.minDate);
    setEndDate(dateBounds.maxDate);
  };

  const applyLastDays = (days: number) => {
    if (!dateBounds.minDate || !dateBounds.maxDate) return;
    const nextStart = clampIsoDate(
      shiftIsoDate(dateBounds.maxDate, -(days - 1)),
      dateBounds.minDate,
      dateBounds.maxDate
    );
    setStartDate(nextStart);
    setEndDate(dateBounds.maxDate);
  };

  const isLast7 =
    Boolean(dateBounds.maxDate) &&
    endDate === dateBounds.maxDate &&
    startDate ===
      clampIsoDate(
        shiftIsoDate(dateBounds.maxDate, -6),
        dateBounds.minDate,
        dateBounds.maxDate
      );
  const isLast30 =
    Boolean(dateBounds.maxDate) &&
    endDate === dateBounds.maxDate &&
    startDate ===
      clampIsoDate(
        shiftIsoDate(dateBounds.maxDate, -29),
        dateBounds.minDate,
        dateBounds.maxDate
      );
  const isAllTime =
    startDate === dateBounds.minDate && endDate === dateBounds.maxDate;

  return (
    <div className="space-y-6">
      {/* Interactive Sticky Filter Bar */}
      <section
        aria-label="Dashboard filters"
        className="sticky top-0 z-30 flex flex-col gap-3 rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/95 p-4 shadow-md backdrop-blur sm:flex-row sm:items-end sm:justify-between"
      >
        <div className="flex flex-wrap items-end gap-4">
          <div>
            <label
              htmlFor="station-filter"
              className="mb-1 flex items-center gap-1.5 text-xs font-medium text-slate-400"
            >
              <Filter className="h-3.5 w-3.5 text-sky-400" />
              Station
            </label>
            <div className="relative flex items-center">
              {selectedStation !== "ALL" ? (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-2.5 h-2.5 w-2.5 rounded-full ring-1 ring-white/20"
                  style={{
                    backgroundColor:
                      STATION_COLORS[selectedStation] ?? "#38bdf8",
                  }}
                />
              ) : null}
              <select
                id="station-filter"
                value={selectedStation}
                onChange={(e) => setSelectedStation(e.target.value)}
                className={`rounded-lg border border-slate-700 bg-slate-950 py-1.5 pr-3 text-sm text-slate-100 focus:border-sky-500 focus:outline-none ${
                  selectedStation !== "ALL" ? "pl-7" : "pl-3"
                }`}
              >
                <option value="ALL">All Chennai Stations (5)</option>
                {data.stations.map((s) => (
                  <option key={s.location_id} value={s.station_name}>
                    {s.station_name} (#{s.location_id})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="start-date"
              className="mb-1 block text-xs font-medium text-slate-400"
            >
              Start Date (IST)
            </label>
            <input
              id="start-date"
              type="date"
              value={startDate}
              min={dateBounds.minDate}
              max={endDate || dateBounds.maxDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-slate-100 focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="end-date"
              className="mb-1 block text-xs font-medium text-slate-400"
            >
              End Date (IST)
            </label>
            <input
              id="end-date"
              type="date"
              value={endDate}
              min={startDate || dateBounds.minDate}
              max={dateBounds.maxDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-slate-100 focus:border-sky-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <div
            className="inline-flex items-center gap-1"
            role="group"
            aria-label="Quick date range presets"
          >
            <button
              type="button"
              onClick={() => applyLastDays(7)}
              aria-pressed={isLast7}
              className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                isLast7
                  ? "border-sky-500/50 bg-sky-500/15 text-sky-300"
                  : "border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-600 hover:text-white"
              }`}
            >
              Last 7 days
            </button>
            <button
              type="button"
              onClick={() => applyLastDays(30)}
              aria-pressed={isLast30}
              className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                isLast30
                  ? "border-sky-500/50 bg-sky-500/15 text-sky-300"
                  : "border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-600 hover:text-white"
              }`}
            >
              Last 30 days
            </button>
            <button
              type="button"
              onClick={() => {
                setStartDate(dateBounds.minDate);
                setEndDate(dateBounds.maxDate);
              }}
              aria-pressed={isAllTime}
              className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                isAllTime
                  ? "border-sky-500/50 bg-sky-500/15 text-sky-300"
                  : "border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-600 hover:text-white"
              }`}
            >
              All time
            </button>
          </div>

          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-slate-600 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset Filters
          </button>
        </div>
      </section>

      {/* 1. Overview KPIs */}
      <OverviewKpis
        stations={filteredStations}
        filteredHourly={filteredHourly}
        stationSummary={data.stationSummary}
      />

      {/* 2. Station Comparison */}
      <StationComparison
        stationSummary={data.stationSummary}
        selectedStation={selectedStation}
      />

      {/* 3. Time-Series Analytics */}
      <TimeSeriesAnalytics
        dailyData={filteredDaily}
        hourlyData={filteredHourly}
        monthlyData={filteredMonthly}
        selectedStation={selectedStation}
        onResetFilters={resetFilters}
      />

      {/* 4. Extreme Reading Analysis */}
      <ExtremeReadingAnalysis
        filteredHourly={filteredHourly}
        onResetFilters={resetFilters}
      />

      {/* 5. Data Quality Dashboard */}
      <DataQualityDashboard
        qualityReport={filteredQuality}
        stationSummary={data.stationSummary}
        onResetFilters={resetFilters}
      />
    </div>
  );
}
