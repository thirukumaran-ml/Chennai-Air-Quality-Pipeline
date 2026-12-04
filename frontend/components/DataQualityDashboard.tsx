"use client";

import { useMemo } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ShieldCheck } from "lucide-react";
import { ChartTooltip } from "@/components/ui/ChartTooltip";
import { EmptyState } from "@/components/ui/EmptyState";
import { StationDot } from "@/components/ui/StationDot";
import { formatNumber } from "@/lib/formatters";
import type { DataQualityReport, StationSummary } from "@/lib/types";

interface DataQualityDashboardProps {
  qualityReport: DataQualityReport[];
  stationSummary: StationSummary[];
  onResetFilters?: () => void;
}

export function DataQualityDashboard({
  qualityReport,
  stationSummary,
  onResetFilters,
}: DataQualityDashboardProps) {
  const totals = useMemo(() => {
    return qualityReport.reduce(
      (acc, row) => {
        acc.bronze += row.total_bronze_records;
        acc.silver += row.valid_silver_records;
        acc.rejected += row.rejected_records;
        acc.nulls += row.null_value_count;
        acc.oor += row.out_of_range_count;
        acc.lowCov += row.low_coverage_count;
        acc.dup += row.duplicate_count;
        return acc;
      },
      {
        bronze: 0,
        silver: 0,
        rejected: 0,
        nulls: 0,
        oor: 0,
        lowCov: 0,
        dup: 0,
      }
    );
  }, [qualityReport]);

  const byStation = useMemo(() => {
    const map = new Map<
      string,
      {
        station_name: string;
        null_value_count: number;
        low_coverage_count: number;
        out_of_range_count: number;
        duplicate_count: number;
        valid_silver_records: number;
      }
    >();

    for (const row of qualityReport) {
      const name = row.station_name ?? `Station ${row.location_id}`;
      let entry = map.get(name);
      if (!entry) {
        entry = {
          station_name: name,
          null_value_count: 0,
          low_coverage_count: 0,
          out_of_range_count: 0,
          duplicate_count: 0,
          valid_silver_records: 0,
        };
        map.set(name, entry);
      }
      entry.null_value_count += row.null_value_count;
      entry.low_coverage_count += row.low_coverage_count;
      entry.out_of_range_count += row.out_of_range_count;
      entry.duplicate_count += row.duplicate_count;
      entry.valid_silver_records += row.valid_silver_records;
    }

    return Array.from(map.values());
  }, [qualityReport]);

  const passRate =
    totals.bronze > 0 ? (totals.silver / totals.bronze) * 100 : 0;

  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900/80 p-5">
      <div className="mb-4 flex items-start gap-3">
        <div className="rounded-lg bg-emerald-500/15 p-2 text-emerald-400">
          <ShieldCheck className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-lg font-semibold text-slate-100">
            Data Quality & Reconciliation Dashboard
          </h2>
          <p className="text-xs text-slate-400">
            Bronze-to-Silver audit reconciliation with mutually exclusive rule
            classification
          </p>
        </div>
      </div>

      {qualityReport.length === 0 ? (
        <EmptyState onReset={onResetFilters} />
      ) : (
        <>
          {/* Funnel Summary */}
          <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
              <div className="text-xs text-slate-400">Bronze Records</div>
              <div className="tabular-nums mt-1 text-lg font-semibold text-slate-100">
                {totals.bronze.toLocaleString("en-IN")}
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
              <div className="text-xs text-slate-400">Valid Silver</div>
              <div className="tabular-nums mt-1 text-lg font-semibold text-emerald-400">
                {totals.silver.toLocaleString("en-IN")}
              </div>
              <div className="tabular-nums text-[11px] text-slate-400">
                {formatNumber(passRate, 1)}% pass rate
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
              <div className="text-xs text-slate-400">Rejected Total</div>
              <div className="tabular-nums mt-1 text-lg font-semibold text-rose-400">
                {totals.rejected.toLocaleString("en-IN")}
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
              <div className="text-xs text-slate-400">Coverage &lt; 75%</div>
              <div className="tabular-nums mt-1 text-lg font-semibold text-amber-400">
                {totals.lowCov.toLocaleString("en-IN")}
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
              <div className="text-xs text-slate-400">Null Values</div>
              <div className="tabular-nums mt-1 text-lg font-semibold text-sky-400">
                {totals.nulls.toLocaleString("en-IN")}
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
              <div className="text-xs text-slate-400">OOR / Duplicates</div>
              <div className="tabular-nums mt-1 text-lg font-semibold text-slate-300">
                {totals.oor} / {totals.dup}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Stacked rejection breakdown */}
            <div>
              <h3 className="mb-2 text-sm font-medium text-slate-200">
                Rejected Records by Station &amp; Rule
              </h3>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={byStation}
                    margin={{ top: 8, right: 16, left: 0, bottom: 8 }}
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
                    />
                    <Tooltip
                      allowEscapeViewBox={{ x: false, y: true }}
                      content={<ChartTooltip unit="rows" decimals={0} />}
                    />
                    <Legend wrapperStyle={{ fontSize: "12px", color: "#cbd5e1" }} />
                    {totals.lowCov > 0 ? (
                      <Bar
                        dataKey="low_coverage_count"
                        stackId="rej"
                        name="Coverage < 75%"
                        fill="#f59e0b"
                      />
                    ) : null}
                    {totals.nulls > 0 ? (
                      <Bar
                        dataKey="null_value_count"
                        stackId="rej"
                        name="Null Value"
                        fill="#38bdf8"
                      />
                    ) : null}
                    {totals.oor > 0 ? (
                      <Bar
                        dataKey="out_of_range_count"
                        stackId="rej"
                        name="Out of Range"
                        fill="#f43f5e"
                      />
                    ) : null}
                    {totals.dup > 0 ? (
                      <Bar
                        dataKey="duplicate_count"
                        stackId="rej"
                        name="Duplicate"
                        fill="#a78bfa"
                      />
                    ) : null}
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Station Completeness Comparison */}
            <div>
              <h3
                className="mb-1 text-sm font-medium text-slate-200"
                title="Completeness = valid hours / hours in the full period (2,332 hrs)."
              >
                Station Completeness vs. Full Period
              </h3>
              <p className="mb-3 text-[11px] text-slate-400">
                Measured as valid hours / hours in the full period (2,332 hrs).
              </p>
              <div className="space-y-3">
                {stationSummary.map((s) => (
                  <div key={s.location_id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <StationDot stationName={s.station_name} />
                      <span className="tabular-nums text-slate-400">
                        {s.valid_observations.toLocaleString("en-IN")} /{" "}
                        {s.expected_hours.toLocaleString("en-IN")} hrs (
                        <span className="font-semibold text-emerald-300">
                          {formatNumber(s.completeness_pct, 2)}%
                        </span>
                        )
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full rounded-full bg-sky-400"
                        style={{
                          width: `${Math.min(100, Math.max(0, s.completeness_pct))}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
