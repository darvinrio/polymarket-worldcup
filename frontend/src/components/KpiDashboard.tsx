import { useEffect, useState, type JSX } from "react";
import { CHART_SECTIONS } from "../config/dashboard";
import { fetchOverallDailyKpi } from "../lib/api/overall";
import { formatTooltipDate } from "../lib/format";
import type { DailyKpi } from "../types/api/dailyKpi";
import {
  DateRangeToggle,
  filterByHistoryMode,
  type HistoryMode,
} from "./DateRangeToggle";
import { ChartCard } from "./charts/ChartCard";
import { TimeSeriesChart } from "./charts/TimeSeriesChart";

/**
 * Dashboard island: loads daily KPIs from /api/overall_daily_kpi and renders the
 * configured chart sections (CLOB only on the left, all markets on the
 * right) with loading and error states.
 *
 * @returns The dashboard element.
 */
export function KpiDashboard(): JSX.Element {
  const [rows, setRows] = useState<readonly DailyKpi[] | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [historyMode, setHistoryMode] = useState<HistoryMode>("recent");

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    fetchOverallDailyKpi(controller.signal)
      .then((data) => {
        if (!cancelled) {
          setRows(data);
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setErrorMessage(
            error instanceof Error
              ? error.message
              : "Failed to load daily KPIs.",
          );
        }
      });
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, []);

  if (errorMessage !== null) {
    return (
      <div className="rounded-xl border border-amber-300 bg-amber-50 p-6 text-sm text-amber-900">
        <p className="font-semibold">Could not load daily KPIs</p>
        <p className="mt-1">{errorMessage}</p>
        <p className="mt-3 text-xs">
          Make sure the backend is running:{" "}
          <code className="rounded bg-amber-100 px-1 py-0.5">
            uv run litestar --app main:app run --reload
          </code>{" "}
          from{" "}
          <code className="rounded bg-amber-100 px-1 py-0.5">backend/</code>.
        </p>
      </div>
    );
  }

  if (rows === null) {
    return (
      <p className="animate-pulse text-sm text-ink-muted">
        Loading daily KPIs…
      </p>
    );
  }

  if (rows.length === 0) {
    return (
      <p className="text-sm text-ink-muted">No daily KPI rows available yet.</p>
    );
  }

  const visibleRows = filterByHistoryMode(rows, historyMode);

  const first = visibleRows[0];
  const last = visibleRows[visibleRows.length - 1];
  const rangeLabel =
    first && last
      ? `${formatTooltipDate(new Date(`${first.metric_date}T00:00:00Z`))} – ${formatTooltipDate(
          new Date(`${last.metric_date}T00:00:00Z`),
        )}`
      : "";

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink">
            Daily KPIs
          </h1>
          <p className="mt-1 text-sm text-neutral-500">
            {visibleRows.length} days · {rangeLabel}
          </p>
        </div>
        <DateRangeToggle mode={historyMode} onChange={setHistoryMode} />
      </header>
      <div className="grid items-start gap-8 lg:grid-cols-2">
        {CHART_SECTIONS.map((section) => (
          <section key={section.id} className="flex min-w-0 flex-col gap-4">
            <h2 className="text-xs font-semibold tracking-wide text-ink-muted uppercase">
              {section.heading}
            </h2>
            {section.charts.map((chart) => (
              <ChartCard
                key={chart.id}
                title={chart.title}
                description={chart.description}
                legend={chart.series.map((series) => ({
                  label: series.label,
                  color: series.color,
                }))}
              >
                <TimeSeriesChart
                  data={visibleRows}
                  time={(row: DailyKpi): Date =>
                    new Date(`${row.metric_date}T00:00:00Z`)
                  }
                  series={chart.series}
                />
              </ChartCard>
            ))}
          </section>
        ))}
      </div>
    </div>
  );
}

export default KpiDashboard;
