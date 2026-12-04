import { STATION_COLORS } from "@/lib/formatters";

interface StationDotProps {
  stationName: string;
  locationId?: number;
}

export function StationDot({ stationName, locationId }: StationDotProps) {
  const color = STATION_COLORS[stationName] ?? "#38bdf8";

  return (
    <span className="inline-flex items-center gap-2">
      <span
        aria-hidden="true"
        className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-white/15"
        style={{ backgroundColor: color }}
      />
      <span className="font-medium text-slate-100">{stationName}</span>
      {locationId !== undefined ? (
        <span className="font-mono text-xs text-slate-400">#{locationId}</span>
      ) : null}
    </span>
  );
}
