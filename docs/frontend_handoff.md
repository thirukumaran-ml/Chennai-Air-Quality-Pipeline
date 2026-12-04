# Frontend Technical Handoff (`frontend/`)

This document provides the complete technical specification, data contracts, build constraints, and redesign guardrails for the **Chennai Air Quality Observatory** Next.js dashboard in `frontend/`.

---

## 1. Application Overview & Tech Stack

### Framework & Library Versions (`frontend/package.json`)
| Package | Version | Role |
| :--- | :--- | :--- |
| `next` | `16.5.0` | App Router, Server Components, `<Suspense>` streaming |
| `react` / `react-dom` | `19.3.1` | UI rendering & React 19 concurrent features |
| `typescript` | `^5` | Strict static typing |
| `tailwindcss` | `4.3.3` | Utility-first CSS (`@import "tailwindcss";`, `@theme inline`) |
| `@tailwindcss/turbopack` | `4.3.3` | Tailwind CSS v4 loader |
| `recharts` | (installed latest) | Interactive charts (`ComposedChart`, `BarChart`, `Line`, `Area`, `Brush`, `ReferenceArea`) |
| `@supabase/supabase-js` | (installed latest) | Read-only PostgREST client for Gold tables |
| `lucide-react` | (installed latest) | Iconography |
| `eslint` / `eslint-config-next` | `^10` / `16.5.0` | Linting (`react-hooks/purity`, `set-state-in-effect`, `exhaustive-deps`) |

### Build & Runtime Constraints
1. **`cacheComponents: true` & `partialPrefetching: true` (`frontend/next.config.ts`):**
   - Next.js 16.5.0 enables `cacheComponents` by default in this scaffold, which **disallows** `export const dynamic = "force-dynamic"` in route segments.
   - Because `fetchDashboardData()` fetches live/uncached data from Supabase, `app/page.tsx` **must** wrap `<DashboardContent />` in `<Suspense fallback={<DashboardSkeleton />}>` and call `await connection()` from `next/server` before awaiting `fetchDashboardData()`.
2. **Webpack for `dev` and `build` (`frontend/package.json`):**
   - `"dev": "next dev --webpack"` and `"build": "next build --webpack"`.
   - On Windows, Turbopack child-process loopback sockets can hang (`○ Compiling / ...`) or fail with `connect EACCES 127.0.0.1:...`. Keep `--webpack` in both scripts so local development and Vercel builds are deterministic.
3. **Offline-Safe Typography (`frontend/app/layout.tsx`):**
   - `next/font/google` is intentionally omitted so builds do not fail when `fonts.googleapis.com` is unreachable. Font variables `--font-geist-sans` / `--font-geist-mono` fall back cleanly to system sans/mono stacks in `globals.css`.

---

## 2. Environment & Supabase Data Layer (`frontend/lib/`)

### Environment Variables (`frontend/.env.local`, `frontend/.env.local.example`)
- `NEXT_PUBLIC_SUPABASE_URL` — Supabase project URL (`https://sclftvxlrezyzwoscvhm.supabase.co`).
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` — Supabase publishable key (`sb_publishable_...`), with fallback support in `lib/supabase.ts` for `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
- **Guard (`isSupabaseConfigured()` in `frontend/lib/supabase.ts`):** Returns `false` if either variable is missing or still contains `<your-publishable-key>` / `<your-anon-key>`. When `false`, `fetchDashboardData()` returns empty arrays and a configuration notice without crashing SSR or `next build`.
- **Security:** Never place `SUPABASE_DB_URL` or service-role keys in `frontend/`. All frontend reads use public `SELECT` policies (RLS enabled + `GRANT SELECT ... TO anon, authenticated`).

### TypeScript Interfaces (`frontend/lib/types.ts`)
All 6 Supabase Gold tables are strictly typed:
- **`Station` (`stations`):** `location_id: number`, `station_name: string`, `city: string`
- **`HourlyAirQuality` (`hourly_air_quality`):** `location_id: number`, `station_name: string`, `hour_ts: string` (UTC ISO), `ts_ist: string`, `date_ist: string` (`YYYY-MM-DD`), `hour_ist: number`, `value: number | null`, `coverage_pct: number | null`, `is_observed: boolean`
- **`DailyAirQuality` (`daily_air_quality`):** `location_id: number`, `station_name: string`, `date_ist: string`, `avg_pm25: number | null`, `min_pm25: number | null`, `max_pm25: number | null`, `avg_coverage_pct: number | null`, `observed_hours: number`, `expected_hours: number`, `completeness_pct: number`
- **`MonthlyAirQuality` (`monthly_air_quality`):** `location_id: number`, `station_name: string`, `month_ist: string` (`YYYY-MM`), `avg_pm25: number | null`, `min_pm25: number | null`, `max_pm25: number | null`, `avg_coverage_pct: number | null`, `observed_hours: number`, `expected_hours: number`, `completeness_pct: number`
- **`StationSummary` (`station_summary`):** `location_id: number`, `station_name: string`, `avg_pm25: number | null`, `min_pm25: number | null`, `max_pm25: number | null`, `avg_coverage_pct: number | null`, `valid_observations: number`, `expected_hours: number`, `first_observed_ts: string | null`, `last_observed_ts: string | null`, `completeness_pct: number`
- **`DataQualityReport` (`data_quality_report`):** `location_id: number`, `station_name: string | null`, `date_ist: string`, `total_bronze_records: number`, `valid_silver_records: number`, `rejected_records: number`, `null_value_count: number`, `out_of_range_count: number`, `low_coverage_count: number`, `duplicate_count: number`, `avg_raw_coverage_pct: number | null`
- **`DashboardData`:** `{ stations, stationSummary, dailyAirQuality, hourlyAirQuality, monthlyAirQuality, dataQualityReport, isConfigured, error }`

### Pagination (`frontend/lib/queries.ts`)
- Supabase PostgREST enforces a default 1,000-row API response cap.
- `fetchAllHourlyAirQuality()` loops with `PAGE_SIZE = 1000` using `.order("hour_ts", { ascending: true }).order("location_id", { ascending: true }).range(from, from + PAGE_SIZE - 1)` until `batch.length < PAGE_SIZE`, retrieving all **11,660** rows of `hourly_air_quality` (and scaling cleanly as history grows toward ~80k rows).

---

## 3. Domain Rules & Visual Integrity Guardrails (Must Not Break)

1. **True Gap Rendering (`connectNulls={false}`):**
   - `hourly_air_quality` is a continuous `5 stations × 2,332 hours = 11,660` row spine where missing hours have `value = null` and `is_observed = false`.
   - Every Recharts `<Line>` and `<Area>` component in `TimeSeriesAnalytics.tsx` **must** keep `connectNulls={false}` so outages (such as **Kodungaiyur's ~19-day sensor outage** and **Arumbakkam's shorter history ending 2025-03-13**) render as true breaks rather than misleading interpolated lines.
2. **Timezone Safety (`Asia/Kolkata`):**
   - `date_ist` (`YYYY-MM-DD`) and `month_ist` (`YYYY-MM`) are precomputed in IST by PySpark; render them directly as plain strings without `new Date(date_ist)` conversions that could shift across browser timezones.
   - UTC timestamps (`hour_ts`, `first_observed_ts`, `last_observed_ts`) must always be formatted via `formatUtcToIst()` / `formatUtcToIstCompact()` in `lib/formatters.ts` using `timeZone: "Asia/Kolkata"`.
3. **Data Quality & Extreme Spike Context:**
   - **Reconciliation:** `7,833` Bronze records → `6,970` valid Silver records + `863` rejected (`859` with `coverage_pct < 75%`, `4` nulls, `0` out-of-range, `0` duplicates).
   - **Manali Spike:** `757.0 µg/m³` at **Manali (`#2586`)** on `2025-04-20 04:00 IST` (`351.0 → 757.0 → 273.0 µg/m³` at `100%` coverage while other stations stayed `12.0–30.0 µg/m³`) is preserved intentionally. Keep dynamic spike analysis framing it neutrally (e.g., *"consistent with a localized source"*).
4. **CPCB 24-Hour AQI Rule (`frontend/lib/aqi.ts`):**
   - CPCB PM2.5 breakpoints (`Good` 0–30, `Satisfactory` 31–60, `Moderate` 61–90, `Poor` 91–120, `Very Poor` 121–250, `Severe` > 250) apply **only to 24-hour / multi-day averages** (Daily view `ReferenceArea` bands and period-mean badges when `>= 24` observations), never to single hourly readings.

---

## 4. Current Component Architecture & State Flow

### Component Hierarchy
1. `app/layout.tsx` — Dark root shell (`bg-slate-950 text-slate-100`), imports `globals.css`.
2. `app/page.tsx` — `<Suspense fallback={<DashboardSkeleton />}>` → `<DashboardContent searchParams={searchParams} />`:
   - Calls `await connection()` and `Promise.all([fetchDashboardData(), searchParams])`.
   - Renders header with `"Data through <timestamp> IST"`, `"Supabase Connected"` / `"Configuration Needed"` pill, and `<AboutDataModal />`.
   - Displays inline error banner if `data.error`, and historical snapshot notice if `isObservationStale(latestObservedTs, 48)` is `true`.
3. `components/DashboardClient.tsx` (`"use client"`):
   - Holds `selectedStation` (`"ALL"` or station name), `startDate`, `endDate`; initialized from `initialStation`, `initialFrom`, `initialTo` (URL query params) and synced back via `window.history.replaceState`.
   - Computes data-derived presets (`Last 7 days`, `Last 30 days`, `All time`, `Peak Spike`, `Longest Outage`).
   - Derives `filteredHourly`, `filteredDaily`, `filteredMonthly`, `filteredQuality`, `filteredStations`, and dynamically recomputes `filteredStationSummary` scoped to each station's `[first_observed_ts, last_observed_ts]` reporting window.
   - Renders `<FilterBar />` (sticky) followed by:
     - `<OverviewKpis />` — 1/2/3-col grid (`tabular-nums`), CPCB badge on multi-hour mean.
     - `<StationComparison />` — `ComposedChart` (station-colored avg bars + amber peak markers, `Linear`/`Sqrt Scale` toggle) + sortable table.
     - `<TimeSeriesAnalytics />` — Auto-defaults to `hourly` for `<= 14` days and `daily` otherwise; daily gradient `<Area>` + CPCB `ReferenceArea` bands; hourly/monthly `<Line>`; click-to-toggle station pills; Recharts `<Brush>`.
     - `<ExtremeReadingAnalysis />` — Dynamic top-spike callout comparing same-hour peer stations; sortable table with `Top 12` / `Top 50` / `> 100 µg/m³` toggle.
     - `<DataQualityDashboard />` — Filtered Bronze-to-Silver funnel cards, stacked rejection `BarChart`, and scoped station completeness bars.

### Design Tokens & Station Palette
- **CSS Variables (`app/globals.css`):** `--bg-canvas: #060b14`, `--bg-surface: #0c1322`, `--bg-surface-elevated: #111b2e`, `--border-subtle: #1e293b`, `--border-strong: #334155`, `--accent-primary: #38bdf8`, `--radius-card: 0.75rem`, `--radius-control: 0.5rem`.
- **Station Colors (`lib/formatters.ts`):** `Manali: #38bdf8`, `Velachery: #34d399`, `Royapuram: #fbbf24`, `Kodungaiyur: #f472b6`, `Arumbakkam: #a78bfa`.
- **Shared Primitives (`components/ui/`):** `Card`, `SectionHeader`, `StationDot`, `ChartTooltip`, `EmptyState`, `Skeleton`, `AqiBadge`.

### Remaining UX / Polish Opportunities
- **Chart Zoom on Narrow Screens:** `<Brush>` labels can get tight at `375px`; consider hiding `<Brush>` below `sm:` or simplifying tick formatting on mobile.
- **Station Comparison Legend:** Add an explicit legend/tooltip note explaining that `Sqrt Scale` transforms bar heights while preserving true `µg/m³` values in tooltips and table cells.

---

## 5. Safe Redesign Protocol for the Next Agent

1. **Preserve `"use client"` & Server Boundaries:** Keep `app/page.tsx` as an async Server Component with `<Suspense>` + `await connection()`, and keep interactive state/Recharts inside `"use client"` components.
2. **Do Not Alter Data Contracts:** Leave `lib/types.ts`, `lib/supabase.ts`, and `lib/queries.ts` untouched unless adding new read-only columns. Never remove `connectNulls={false}` or `Asia/Kolkata` formatting.
3. **Keep React 19 / ESLint Rules Clean:** Never call `Date.now()` directly inside React component render bodies (`react-hooks/purity`) or `setState` synchronously inside `useEffect` (`react-hooks/set-state-in-effect`).
4. **Edit Incrementally:** Restyle one component or primitive (`components/ui/*`) at a time, preserving existing TypeScript prop interfaces.
5. **Verify After Every Step:** Run inside `frontend/`:
   ```powershell
   npx tsc --noEmit
   npm run lint
   npm run build
   ```
   *(If Windows sandbox throws transient `EPERM` on `mkdir .next/...`, rerun `npm run build`.)*

---

## 6. UI Refinement Changelog (`ui-refine` branch)

### Changed Files
- `frontend/app/globals.css` — Added CSS design tokens (`--bg-canvas`, `--bg-surface`, `--border-subtle`, `--accent-primary`, radii), `color-scheme: dark` on `html` and `input[type="date"]`, `.tabular-nums`, `:focus-visible` outlines, and `prefers-reduced-motion`.
- `frontend/app/page.tsx` — Moved `"Supabase Connected"` / `"Configuration Needed"` pill inline into `<header>` and tightened vertical spacing while keeping `<Suspense>` + `connection()` + `fetchDashboardData()` unchanged.
- `frontend/components/DashboardClient.tsx` — Made the filter bar `sticky top-0 z-30`, added station color dot beside the station `<select>`, passed `onResetFilters` to modules, and added `Last 7 days`, `Last 30 days`, and `All time` quick-range buttons.
- `frontend/components/OverviewKpis.tsx` — Updated KPI grid to `sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5`, applied `tabular-nums`, and prevented `"Latest Observed (IST)"` from wrapping at laptop widths.
- `frontend/components/StationComparison.tsx` — Added station-colored average bars + max markers (`ComposedChart`), `Linear` / `Sqrt Scale` toggle, `StationDot` rows, completeness definition tooltip (`valid hours / 2,332 hrs`), shared `ChartTooltip`, and sortable table headers.
- `frontend/components/TimeSeriesAnalytics.tsx` — Removed repeated `"µg/m³"` on Y-axis ticks (single Y-axis label), enforced `domain={[0, "auto"]}` with `type="monotone"`, added click-to-toggle station legend (`hiddenSeries`), shared `ChartTooltip`, `EmptyState` guard, and `role="tablist"`/`role="tab"` accessibility.
- `frontend/components/ExtremeReadingAnalysis.tsx` — Made the Manali `2025-04-20` plume callout conditional on `filteredHourly`, added `StationDot`, `EmptyState` guard, and sortable table headers.
- `frontend/components/DataQualityDashboard.tsx` — Added `EmptyState` guard, shared `ChartTooltip`, `StationDot` on completeness rows, completeness definition label (`2,332 hrs`), and omitted zero-everywhere rejection series (`Out of Range`, `Duplicate`) from the bar chart legend.

### New Components
- `frontend/components/ui/StationDot.tsx` — Reusable station color dot + name + optional `#location_id`.
- `frontend/components/ui/ChartTooltip.tsx` — Shared dark Recharts tooltip with station dots, units, and viewport-safe positioning.
- `frontend/components/ui/EmptyState.tsx` — Empty filter state with `"Reset filters"` button.

### Deferred Items (Not Implemented in `ui-refine`)
- URL query-param sync, `"Copy link"`, and `searchParams` handling.
- Stale-data detection / render-time age checks.
- `"About this data"` modal, Recharts `<Brush>`, CPCB `ReferenceArea` bands, and AQI badges.
- Recomputing `stationSummary` / completeness dynamically from filtered data, and automatic hourly/daily granularity switching.
- Data-derived presets (Peak Spike window, Longest Outage window).

### Gotchas Found
- **Deleted `.next` + `tsc --noEmit`:** In Next.js 16.5.0, `LayoutProps` in `app/layout.tsx` comes from `.next/types/`. Run `npx next typegen` before `npx tsc --noEmit` whenever `.next` has been cleared.
- **Windows Turbopack Dev Server:** `npm run dev` defaults to Turbopack, which can hang on `○ Compiling / ...` on Windows; use `npx next dev --webpack` (matching `"build": "next build --webpack"`).
- **Browser Extension Hydration Warnings:** `fdprocessedid="..."` diffs on `<button>`/`<select>` during dev hydration are injected by browser autofill/security extensions, not Next.js.
