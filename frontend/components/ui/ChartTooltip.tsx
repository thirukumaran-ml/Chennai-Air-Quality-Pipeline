"use client";

import { STATION_COLORS } from "@/lib/formatters";

interface TooltipPayloadItem {
  name?: string;
  value?: number | string | null;
  color?: string;
  dataKey?: string | number;
  payload?: Record<string, unknown>;
}

interface ChartTooltipProps {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  label?: string;
  unit?: string;
  decimals?: number;
  valueFormatter?: (value: number, item: TooltipPayloadItem) => string;
}

export function ChartTooltip({
  active,
  payload,
  label,
  unit = "µg/m³",
  decimals = 2,
  valueFormatter,
}: ChartTooltipProps) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  const visibleItems = payload.filter(
    (item) => item.value !== null && item.value !== undefined
  );

  if (visibleItems.length === 0) {
    return null;
  }

  return (
    <div className="max-w-[260px] rounded-lg border border-slate-700/90 bg-slate-950/95 px-3 py-2.5 text-xs shadow-lg backdrop-blur">
      {label ? (
        <div className="mb-1.5 border-b border-slate-800 pb-1 font-medium text-slate-200">
          {label}
        </div>
      ) : null}
      <div className="space-y-1">
        {visibleItems.map((item, idx) => {
          const name = String(item.name ?? item.dataKey ?? "Value");
          const rawNum =
            typeof item.value === "number" ? item.value : Number(item.value);
          const dotColor = item.color ?? STATION_COLORS[name] ?? "#38bdf8";
          const formatted =
            !Number.isNaN(rawNum) && valueFormatter
              ? valueFormatter(rawNum, item)
              : !Number.isNaN(rawNum)
                ? `${rawNum.toFixed(decimals)}${unit ? ` ${unit}` : ""}`
                : String(item.value);

          return (
            <div
              key={`${name}-${idx}`}
              className="flex items-center justify-between gap-4"
            >
              <span className="inline-flex items-center gap-1.5 text-slate-300">
                <span
                  aria-hidden="true"
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: dotColor }}
                />
                <span className="truncate">{name}</span>
              </span>
              <span className="tabular-nums font-medium text-slate-100">
                {formatted}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
