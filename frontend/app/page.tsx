import { Suspense } from "react";
import { connection } from "next/server";
import { Wind } from "lucide-react";
import { DashboardClient } from "@/components/DashboardClient";
import { fetchDashboardData } from "@/lib/queries";

async function DashboardContent() {
  await connection();
  const data = await fetchDashboardData();

  return (
    <>
      <div className="mb-6 flex items-center justify-end">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${
            data.isConfigured && !data.error
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
              : "border-amber-500/30 bg-amber-500/10 text-amber-300"
          }`}
        >
          <span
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

      {data.error ? (
        <div className="mb-6 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-100">
          <p className="font-semibold text-amber-300">
            Supabase Data Load Notice
          </p>
          <p className="mt-1 text-xs text-amber-200/90">{data.error}</p>
        </div>
      ) : null}

      <DashboardClient data={data} />
    </>
  );
}

export default function HomePage() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800/80 bg-slate-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400">
              <Wind className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-slate-100">
                Chennai Air Quality Analytics Platform
              </h1>
              <p className="text-xs text-slate-400">
                OpenAQ PM2.5 Medallion Pipeline (Bronze → Silver → Gold →
                Supabase)
              </p>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <Suspense
          fallback={
            <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-8 text-center text-sm text-slate-400">
              Loading Chennai Air Quality datasets from Supabase...
            </div>
          }
        >
          <DashboardContent />
        </Suspense>
      </main>
    </div>
  );
}
