import { useEffect, useState, type JSX } from "react";
import { fetchOverallDailyVolumes } from "../lib/api/volumes";
import type { DailyVolume } from "../types/api/dailyVolume";
import { ChartCard } from "./charts/ChartCard";
import { TimeSeriesChart, type SeriesConfig } from "./charts/TimeSeriesChart";

/** All-transaction volume (USD), all venues. */
const ALL_VOLUME_SERIES: readonly SeriesConfig<DailyVolume>[] = [
  {
    id: "volume_usd",
    label: "USD",
    kind: "bar",
    accessor: (row: DailyVolume): number => row.volume_usd,
    color: "var(--pm-chart-1)",
  },
];

/** CLOB trade volume (USD), CLOB only. */
const CLOB_VOLUME_SERIES: readonly SeriesConfig<DailyVolume>[] = [
  {
    id: "clob_volume_usd",
    label: "USD",
    kind: "bar",
    accessor: (row: DailyVolume): number => row.clob_volume_usd,
    color: "var(--pm-chart-1)",
  },
];

/**
 * Dashboard island: loads daily volumes from /api/overall_daily_volumes and
 * renders the USD volume charts with loading and error states.
 *
 * @returns The dashboard element.
 */
export function VolumeDashboard(): JSX.Element {
  const [rows, setRows] = useState<readonly DailyVolume[] | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    fetchOverallDailyVolumes(controller.signal)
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
              : "Failed to load daily volumes.",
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
        <p className="font-semibold">Could not load daily volumes</p>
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
        Loading daily volumes…
      </p>
    );
  }

  if (rows.length === 0) {
    return (
      <p className="text-sm text-ink-muted">
        No daily volume rows available yet.
      </p>
    );
  }

  const time = (row: DailyVolume): Date =>
    new Date(`${row.metric_date}T00:00:00Z`);

  return (
    <div className="flex flex-col gap-8">
      <header>
        <h1 className="font-display text-2xl font-bold tracking-tight text-ink">
          Volumes
        </h1>
      </header>
      <div className="grid items-start gap-8 lg:grid-cols-2">
        <ChartCard
          title="All-transaction volume"
          description="Daily traded volume in USD, all venues"
          legend={[{ label: "USD", color: "var(--pm-chart-1)" }]}
        >
          <TimeSeriesChart data={rows} time={time} series={ALL_VOLUME_SERIES} />
        </ChartCard>
        <ChartCard
          title="CLOB trade volume"
          description="Daily traded volume in USD, CLOB only"
          legend={[{ label: "USD", color: "var(--pm-chart-1)" }]}
        >
          <TimeSeriesChart
            data={rows}
            time={time}
            series={CLOB_VOLUME_SERIES}
          />
        </ChartCard>
      </div>
    </div>
  );
}

export default VolumeDashboard;
