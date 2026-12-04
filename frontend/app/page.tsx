import { Suspense } from "react";
import { connection } from "next/server";
import { Wind } from "lucide-react";
import { DashboardClient } from "@/components/DashboardClient";
import { fetchDashboardData } from "@/lib/queries";

async function DashboardContent() {
  await connection();
  const data = await fetchDashboardData();

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <header className="border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-sky-500/20 bg-sky-500/10 text-sky-400">
              <Wind className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-lg font-semibold tracking-tight text-slate-100 sm:text-xl">
                Chennai Air Quality Analytics Platform
              </h1>
              <p className="text-xs text-slate-400">
                OpenAQ PM2.5 Medallion Pipeline (Bronze → Silver → Gold →
                Supabase)
              </p>
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 self-start rounded-full border px-2.5 py-1 text-xs font-medium sm:self-auto ${
              data.isConfigured && !data.error
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                : "border-amber-500/30 bg-amber-500/10 text-amber-300"
            }`}
          >
            <span
              aria-hidden="true"
              className={`h-1.5 w-1.5 rounded-full ${
                data.isConfigured && !data.error
                  ? "bg-emerald-400"
                  : "bg-amber-400"
              }`}
            />
            {data.isConfigured && !data.error
              ? "Supabase Connected"
              : "Configuration Needed"}
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:px-8">
        {data.error ? (
          <div
            role="alert"
            className="mb-5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-100"
          >
            <p className="font-semibold text-amber-300">
              Supabase Data Load Notice
            </p>
            <p className="mt-1 text-xs text-amber-200/90">{data.error}</p>
          </div>
        ) : null}

        <DashboardClient data={data} />
      </main>
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[var(--bg-canvas)] px-4 py-8 text-[var(--text-primary)] sm:px-6 lg:px-8">
          <div className="mx-auto max-w-7xl rounded-xl border border-slate-800 bg-slate-900/60 p-8 text-center text-sm text-slate-400">
            Loading Chennai Air Quality datasets from Supabase...
          </div>
        </div>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}
