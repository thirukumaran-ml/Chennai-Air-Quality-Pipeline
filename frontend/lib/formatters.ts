export const STATION_COLORS: Record<string, string> = {
  Manali: "#38bdf8",
  Velachery: "#34d399",
  Royapuram: "#fbbf24",
  Kodungaiyur: "#f472b6",
  Arumbakkam: "#a78bfa",
};

export const STATION_ORDER = [
  "Manali",
  "Velachery",
  "Royapuram",
  "Kodungaiyur",
  "Arumbakkam",
];

export function formatUtcToIst(isoTs: string | null): string {
  if (!isoTs) return "—";
  const date = new Date(isoTs);
  if (Number.isNaN(date.getTime())) return isoTs;
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date) + " IST";
}

export function formatNumber(val: number | null | undefined, digits = 1): string {
  if (val === null || val === undefined || Number.isNaN(val)) return "—";
  return val.toFixed(digits);
}
