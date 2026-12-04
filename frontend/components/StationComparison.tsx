"use client";

import { useMemo, useState } from "react";
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ChartTooltip } from "@/components/ui/ChartTooltip";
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
  const [scaleMode, setScaleMode] = useState<"linear" | "sqrt">("linear");

  const rows = useMemo(
    () =>
      selectedStation === "ALL"
        ? stationSummary
        : stationSummary.filter((s) => s.station_name === selectedStation),
    [stationSummary, selectedStation]
  );

  const chartData = useMemo(
    () =>
      rows.map((row) => ({
        ...row,
        avg_plot:
          row.avg_pm25 !== null
            ? scaleMode === "sqrt"
              ? Math.sqrt(Math.max(0, row.avg_pm25))
              : row.avg_pm25
            : null,
        max_plot:
          row.max_pm25 !== null
            ? scaleMode === "sqrt"
              ? Math.sqrt(Math.max(0, row.max_pm25))
              : row.max_pm25
            : null,
      })),
    [rows, scaleMode]
  );

  return (
    <section className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-100">
            Station Comparison
          </h2>
          <p className="text-xs text-slate-400">
            Overall Silver-layer PM2.5 averages (bars), peak hourly readings
            (markers), and spine completeness
          </p>
        </div>

        <div
          className="inline-flex self-start rounded-lg border border-slate-800 bg-slate-950 p-0.5 sm:self-auto"
          role="group"
          aria-label="Station comparison Y-axis scale"
        >
          <button
            type="button"
            onClick={() => setScaleMode("linear")}
            aria-pressed={scaleMode === "linear"}
            className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
              scaleMode === "linear"
                ? "bg-sky-500/20 text-sky-300"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            Linear
          </button>
          <button
            type="button"
            onClick={() => setScaleMode("sqrt")}
            aria-pressed={scaleMode === "sqrt"}
            className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
              scaleMode === "sqrt"
                ? "bg-sky-500/20 text-sky-300"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            Sqrt Scale
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={chartData}
              margin={{ top: 10, right: 16, left: 4, bottom: 8 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#1e293b"
                strokeOpacity={0.7}
                vertical={false}
              />
              <XAxis
                dataKey="station_name"
                stroke="#64748b"
                axisLine={false}
                tickLine={false}
                tick={{ fill: "#cbd5e1", fontSize: 12 }}
              />
              <YAxis
                stroke="#64748b"
                axisLine={false}
                tickLine={false}
                tick={{ fill: "#94a3b8", fontSize: 11 }}
                tickFormatter={(v: number) =>
                  scaleMode === "sqrt" ? String(Math.round(v * v)) : String(v)
                }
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
                content={
                  <ChartTooltip
                    valueFormatter={(_val, item) => {
                      const row = item.payload as StationSummary | undefined;
                      if (!row) return "—";
                      if (item.dataKey === "avg_plot") {
                        return `${formatNumber(row.avg_pm25, 2)} µg/m³`;
                      }
                      return `${formatNumber(row.max_pm25, 1)} µg/m³`;
                    }}
                  />
                }
              />
              <Bar
                dataKey="avg_plot"
                name="Avg PM2.5"
                radius={[4, 4, 0, 0]}
                maxBarSize={44}
              >
                {chartData.map((entry) => (
                  <Cell
                    key={entry.location_id}
                    fill={STATION_COLORS[entry.station_name] ?? "#38bdf8"}
                    fillOpacity={0.85}
                  />
                ))}
              </Bar>
              <Line
                type="monotone"
                dataKey="max_plot"
                name="Max PM2.5"
                stroke="none"
                isAnimationActive={false}
                dot={{
                  r: 5,
                  fill: "#f59e0b",
                  stroke: "#060b14",
                  strokeWidth: 1.5,
                }}
                activeDot={{
                  r: 6,
                  fill: "#fbbf24",
                  stroke: "#ffffff",
                  strokeWidth: 1.5,
                }}
              />
            </ComposedChart>
          </ResponsiveContainer>
          <div className="mt-1 flex items-center justify-center gap-4 text-[11px] text-slate-400">
            <span>Bars: Station Avg PM2.5</span>
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 rounded-full bg-amber-400"
              />
              Markers: Max PM2.5
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-800 text-xs uppercase tracking-wider text-slate-400">
                <th className="py-2 pr-3">Station</th>
                <th className="py-2 px-3 text-right">Avg PM2.5</th>
                <th className="py-2 px-3 text-right">Max PM2.5</th>
                <th className="py-2 px-3 text-right">Valid Obs</th>
                <th
                  className="py-2 pl-3 text-right"
                  title="Completeness = valid hours / hours in the full period (2,332 hrs)."
                >
                  Completeness
                </th>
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
                  <td className="tabular-nums py-2.5 px-3 text-right text-sky-300">
                    {formatNumber(s.avg_pm25, 2)}
                  </td>
                  <td className="tabular-nums py-2.5 px-3 text-right text-amber-300">
                    {formatNumber(s.max_pm25, 1)}
                  </td>
                  <td className="tabular-nums py-2.5 px-3 text-right text-slate-300">
                    {s.valid_observations.toLocaleString("en-IN")}
                  </td>
                  <td className="tabular-nums py-2.5 pl-3 text-right">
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
