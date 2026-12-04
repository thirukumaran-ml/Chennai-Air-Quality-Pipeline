"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { StationDot } from "@/components/ui/StationDot";
import { STATION_COLORS, formatNumber } from "@/lib/formatters";
import type { StationSummary } from "@/lib/types";

interface StationComparisonProps {
  stationSummary: StationSummary[];
  selectedStation: string;
}

export function StationComparison({
  stationSummary,
  selectedStation,
}: StationComparisonProps) {
  const rows =
    selectedStation === "ALL"
      ? stationSummary
      : stationSummary.filter((s) => s.station_name === selectedStation);

  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900/80 p-5">
      <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-100">
            Station Comparison
          </h2>
          <p className="text-xs text-slate-400">
            Overall Silver-layer PM2.5 averages, peaks, observation counts, and
            spine completeness
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={rows}
              margin={{ top: 10, right: 16, left: 0, bottom: 8 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis
                dataKey="station_name"
                stroke="#94a3b8"
                tick={{ fill: "#cbd5e1", fontSize: 12 }}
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
              <Bar
                dataKey="avg_pm25"
                name="Avg PM2.5 (µg/m³)"
                radius={[4, 4, 0, 0]}
              >
                {rows.map((entry) => (
                  <Cell
                    key={entry.location_id}
                    fill={STATION_COLORS[entry.station_name] ?? "#38bdf8"}
                  />
                ))}
              </Bar>
              <Bar
                dataKey="max_pm25"
                name="Max PM2.5 (µg/m³)"
                fill="#f59e0b"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-800 text-xs uppercase tracking-wider text-slate-400">
                <th className="py-2 pr-3">Station</th>
                <th className="py-2 px-3 text-right">Avg PM2.5</th>
                <th className="py-2 px-3 text-right">Max PM2.5</th>
                <th className="py-2 px-3 text-right">Valid Obs</th>
                <th className="py-2 pl-3 text-right">Completeness</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {rows.map((s) => (
                <tr key={s.location_id} className="hover:bg-slate-800/40">
                  <td className="py-2.5 pr-3">
                    <StationDot
                      stationName={s.station_name}
                      locationId={s.location_id}
                    />
                  </td>
                  <td className="py-2.5 px-3 text-right text-sky-300">
                    {formatNumber(s.avg_pm25, 2)}
                  </td>
                  <td className="py-2.5 px-3 text-right text-amber-300">
                    {formatNumber(s.max_pm25, 1)}
                  </td>
                  <td className="py-2.5 px-3 text-right text-slate-300">
                    {s.valid_observations.toLocaleString("en-IN")}
                  </td>
                  <td className="py-2.5 pl-3 text-right">
                    <span className="inline-flex items-center rounded-full bg-slate-800 px-2 py-0.5 text-xs font-medium text-emerald-300">
                      {formatNumber(s.completeness_pct, 2)}%
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
