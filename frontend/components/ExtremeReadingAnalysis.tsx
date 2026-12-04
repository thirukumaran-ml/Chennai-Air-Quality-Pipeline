"use client";

import { Flame } from "lucide-react";
import { StationDot } from "@/components/ui/StationDot";
import { formatNumber, formatUtcToIst } from "@/lib/formatters";
import type { HourlyAirQuality } from "@/lib/types";

interface ExtremeReadingAnalysisProps {
  filteredHourly: HourlyAirQuality[];
}

export function ExtremeReadingAnalysis({
  filteredHourly,
}: ExtremeReadingAnalysisProps) {
  const topSpikes = filteredHourly
    .filter((row) => row.is_observed && row.value !== null)
    .sort((a, b) => (b.value ?? 0) - (a.value ?? 0))
    .slice(0, 12);

  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900/80 p-5">
      <div className="mb-4 flex items-start gap-3">
        <div className="rounded-lg bg-amber-500/15 p-2 text-amber-400">
          <Flame className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-lg font-semibold text-slate-100">
            Extreme Reading Analysis
          </h2>
          <p className="text-xs text-slate-400">
            Observed high-concentration events preserved in the Silver/Gold
            layers for investigation rather than arbitrary deletion
          </p>
        </div>
      </div>

      <div className="mb-4 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-100">
        <span className="font-semibold text-amber-300">
          Documented Plume Event (2025-04-20 04:00 IST):
        </span>{" "}
        Manali (<code className="text-amber-200">#2586</code>) recorded a
        coherent 3-hour localized spike (
        <span className="font-mono">351.0 → 757.0 → 273.0 µg/m³</span> at{" "}
        <span className="font-mono">100%</span> hourly coverage) while other
        Chennai stations remained low (<span className="font-mono">12.0–30.0 µg/m³</span>).
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-800 text-xs uppercase tracking-wider text-slate-400">
              <th className="py-2 pr-3">Rank</th>
              <th className="py-2 px-3">Station</th>
              <th className="py-2 px-3">Timestamp (IST)</th>
              <th className="py-2 px-3 text-right">PM2.5 (µg/m³)</th>
              <th className="py-2 pl-3 text-right">Coverage</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {topSpikes.map((row, idx) => (
              <tr
                key={`${row.location_id}-${row.hour_ts}`}
                className="hover:bg-slate-800/40"
              >
                <td className="py-2 pr-3 font-mono text-xs text-slate-400">
                  #{idx + 1}
                </td>
                <td className="py-2 px-3">
                  <StationDot stationName={row.station_name} />
                </td>
                <td className="py-2 px-3 font-mono text-xs text-slate-300">
                  {formatUtcToIst(row.hour_ts)}
                </td>
                <td className="py-2 px-3 text-right font-semibold text-amber-300">
                  {formatNumber(row.value, 1)}
                </td>
                <td className="py-2 pl-3 text-right text-xs text-emerald-300">
                  {formatNumber(row.coverage_pct, 1)}%
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
