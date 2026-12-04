"use client";

import { Activity, AlertTriangle, Clock, Database, Radio } from "lucide-react";
import { formatNumber, formatUtcToIst } from "@/lib/formatters";
import type { HourlyAirQuality, Station, StationSummary } from "@/lib/types";

interface OverviewKpisProps {
  stations: Station[];
  filteredHourly: HourlyAirQuality[];
  stationSummary: StationSummary[];
}

export function OverviewKpis({
  stations,
  filteredHourly,
  stationSummary,
}: OverviewKpisProps) {
  const observed = filteredHourly.filter(
    (row) => row.is_observed && row.value !== null
  );

  const avgPm25 =
    observed.length > 0
      ? observed.reduce((acc, row) => acc + (row.value ?? 0), 0) / observed.length
      : null;

  let maxRow: HourlyAirQuality | null = null;
  for (const row of observed) {
    if (!maxRow || (row.value ?? -Infinity) > (maxRow.value ?? -Infinity)) {
      maxRow = row;
    }
  }

  let latestTs: string | null = null;
  for (const row of observed) {
    if (!latestTs || row.hour_ts > latestTs) {
      latestTs = row.hour_ts;
    }
  }
  if (!latestTs && stationSummary.length > 0) {
    latestTs = stationSummary.reduce<string | null>((acc, s) => {
      if (!s.last_observed_ts) return acc;
      return !acc || s.last_observed_ts > acc ? s.last_observed_ts : acc;
    }, null);
  }

  const cards = [
    {
      label: "Monitoring Stations",
      value: String(stations.length),
      sub: "Chennai CPCB / OpenAQ network",
      icon: Radio,
      accent: "text-sky-400",
    },
    {
      label: "Average PM2.5",
      value: `${formatNumber(avgPm25, 2)} µg/m³`,
      sub: "Observed hourly mean (filtered)",
      icon: Activity,
      accent: "text-emerald-400",
    },
    {
      label: "Peak Observed PM2.5",
      value: `${formatNumber(maxRow?.value ?? null, 1)} µg/m³`,
      sub: maxRow ? `${maxRow.station_name} (${maxRow.date_ist})` : "No observations",
      icon: AlertTriangle,
      accent: "text-amber-400",
    },
    {
      label: "Valid Silver Observations",
      value: observed.length.toLocaleString("en-IN"),
      sub: `of ${filteredHourly.length.toLocaleString("en-IN")} spine hours`,
      icon: Database,
      accent: "text-violet-400",
    },
    {
      label: "Latest Observed (IST)",
      value: latestTs ? formatUtcToIst(latestTs) : "—",
      sub: "Explicit Asia/Kolkata conversion",
      icon: Clock,
      accent: "text-pink-400",
    },
  ];

  return (
    <section
      aria-label="Overview key performance indicators"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5"
    >
      {cards.map((card) => {
        const Icon = card.icon;
        const isTimestamp = card.label === "Latest Observed (IST)";
        return (
          <div
            key={card.label}
            className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-sm transition-colors duration-150 hover:border-[var(--border-strong)]"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
                {card.label}
              </span>
              <Icon className={`h-4 w-4 ${card.accent}`} aria-hidden="true" />
            </div>
            <div
              className={`tabular-nums mt-2 font-semibold text-slate-100 ${
                isTimestamp ? "text-base whitespace-nowrap" : "text-xl"
              }`}
            >
              {card.value}
            </div>
            <div className="mt-1 text-xs text-slate-400">{card.sub}</div>
          </div>
        );
      })}
    </section>
  );
}
