import { useEffect, useState, type JSX } from "react";
import { CHART_SECTIONS } from "../config/dashboard";
import { fetchOverallDailyKpi, fetchOverallDailyOi } from "../lib/api/overall";
import { formatTooltipDate } from "../lib/format";
import type { DailyKpi } from "../types/api/dailyKpi";
import type { TokenOi } from "../types/api/openInterest";
import { ChartCard } from "./charts/ChartCard";
import { TimeSeriesChart, type SeriesConfig } from "./charts/TimeSeriesChart";

/** Series for the platform-wide open-interest area chart (all markets). */
const OPEN_INTEREST_SERIES: readonly SeriesConfig<TokenOi>[] = [
  {
    id: "oi",
    label: "Open interest",
    kind: "area",
    accessor: (row: TokenOi): number => row.oi,
    color: "var(--pm-chart-5)",
  },
];

/**
 * Dashboard island: loads daily KPIs from /api/overall_daily_kpi and renders the
 * configured chart sections (CLOB only on the left, all markets on the
 * right) with loading and error states. Below the two scope columns, an
 * independently hydrated slice renders the platform-wide open-interest
 * area chart with its own loading/error/empty states.
 *
 * @returns The dashboard element.
 */
export function KpiDashboard(): JSX.Element {
  const [rows, setRows] = useState<readonly DailyKpi[] | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [oiRows, setOiRows] = useState<readonly TokenOi[] | null>(null);
  const [oiErrorMessage, setOiErrorMessage] = useState<string | null>(null);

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

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    fetchOverallDailyOi(controller.signal)
      .then((data) => {
        if (!cancelled) {
          setOiRows(data);
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setOiErrorMessage(
            error instanceof Error
              ? error.message
              : "Failed to load open interest.",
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

  const first = rows[0];
  const last = rows[rows.length - 1];
  const rangeLabel =
    first && last
      ? `${formatTooltipDate(new Date(`${first.metric_date}T00:00:00Z`))} – ${formatTooltipDate(
          new Date(`${last.metric_date}T00:00:00Z`),
        )}`
      : "";

  return (
    <div className="flex flex-col gap-8">
      <header>
        <h1 className="font-display text-2xl font-bold tracking-tight text-ink">
          Daily KPIs
        </h1>
        <p className="mt-1 text-sm text-neutral-500">
          {rows.length} days · {rangeLabel}
        </p>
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
                  data={rows}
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
      <section className="flex min-w-0 flex-col gap-4">
        <h2 className="text-xs font-semibold tracking-wide text-ink-muted uppercase">
          Open interest
        </h2>
        {oiErrorMessage !== null ? (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-6 text-sm text-amber-900">
            <p className="font-semibold">Could not load open interest</p>
            <p className="mt-1">{oiErrorMessage}</p>
            <p className="mt-3 text-xs">
              Make sure the backend is running:{" "}
              <code className="rounded bg-amber-100 px-1 py-0.5">
                uv run litestar --app main:app run --reload
              </code>{" "}
              from{" "}
              <code className="rounded bg-amber-100 px-1 py-0.5">backend/</code>
              .
            </p>
          </div>
        ) : oiRows === null ? (
          <p className="animate-pulse text-sm text-ink-muted">
            Loading open interest…
          </p>
        ) : oiRows.length === 0 ? (
          <p className="text-sm text-ink-muted">
            No open interest rows available yet.
          </p>
        ) : (
          <ChartCard
            title="Open interest"
            description="Cumulative platform-wide open interest in shares"
            legend={[{ label: "Open interest", color: "var(--pm-chart-5)" }]}
          >
            <TimeSeriesChart
              data={oiRows}
              time={(row: TokenOi): Date =>
                new Date(`${row.metric_date}T00:00:00Z`)
              }
              series={OPEN_INTEREST_SERIES}
            />
          </ChartCard>
        )}
      </section>
    </div>
  );
}

export default KpiDashboard;
