import { useEffect, useState, type JSX } from "react";
import {
  DateRangeToggle,
  filterByHistoryMode,
  type HistoryMode,
} from "./DateRangeToggle";
import { fetchOverallDailyVolumes } from "../lib/api/volumes";
import { formatTooltipDate, formatUsdCompact } from "../lib/format";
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

/** CLOB full-order (taker) volume (USD), stacked buy/sell components. */
const CLOB_FULL_ORDER_SERIES: readonly SeriesConfig<DailyVolume>[] = [
  {
    id: "clob_full_order_buy_volume_usd",
    label: "Buy",
    kind: "stacked-bar",
    accessor: (row: DailyVolume): number => row.clob_full_order_buy_volume_usd,
    color: "var(--pm-chart-2)",
  },
  {
    id: "clob_full_order_sell_volume_usd",
    label: "Sell",
    kind: "stacked-bar",
    accessor: (row: DailyVolume): number => row.clob_full_order_sell_volume_usd,
    color: "var(--pm-chart-3)",
  },
];

/** CLOB extended volume (USD), stacked full-order / split-buy / merge-sell components. */
const CLOB_EXTENDED_SERIES: readonly SeriesConfig<DailyVolume>[] = [
  {
    id: "clob_full_order_volume_usd",
    label: "Full order",
    kind: "stacked-bar",
    accessor: (row: DailyVolume): number => row.clob_full_order_volume_usd,
    color: "var(--pm-chart-1)",
  },
  {
    id: "clob_split_buy_volume_usd",
    label: "Split buy",
    kind: "stacked-bar",
    accessor: (row: DailyVolume): number => row.clob_split_buy_volume_usd,
    color: "var(--pm-chart-2)",
  },
  {
    id: "clob_merge_sell_volume_usd",
    label: "Merge sell",
    kind: "stacked-bar",
    accessor: (row: DailyVolume): number => row.clob_merge_sell_volume_usd,
    color: "var(--pm-chart-3)",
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
  const [historyMode, setHistoryMode] = useState<HistoryMode>("recent");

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
            Volumes
          </h1>
          <p className="mt-1 text-sm text-neutral-500">
            {visibleRows.length} days · {rangeLabel}
          </p>
        </div>
        <DateRangeToggle mode={historyMode} onChange={setHistoryMode} />
      </header>
      <div className="grid items-start gap-8 lg:grid-cols-2">
        <ChartCard
          title="All-transaction volume"
          description="Daily traded volume in USD, all venues"
          legend={[{ label: "USD", color: "var(--pm-chart-1)" }]}
        >
          <TimeSeriesChart
            data={visibleRows}
            time={time}
            series={ALL_VOLUME_SERIES}
            yTickFormatter={formatUsdCompact}
          />
        </ChartCard>
        <ChartCard
          title="CLOB trade volume"
          description="Daily traded volume in USD, CLOB only"
          legend={[{ label: "USD", color: "var(--pm-chart-1)" }]}
        >
          <TimeSeriesChart
            data={visibleRows}
            time={time}
            series={CLOB_VOLUME_SERIES}
            yTickFormatter={formatUsdCompact}
          />
        </ChartCard>
        <ChartCard
          title="CLOB full-order (taker) volume"
          description="Daily CLOB full-order volume in USD, stacked by side"
          legend={[
            { label: "Buy", color: "var(--pm-chart-2)" },
            { label: "Sell", color: "var(--pm-chart-3)" },
          ]}
        >
          <TimeSeriesChart
            data={visibleRows}
            time={time}
            series={CLOB_FULL_ORDER_SERIES}
            tooltipValueFormatter={formatUsdCompact}
            yTickFormatter={formatUsdCompact}
            totalAccessor={(row: DailyVolume): number =>
              row.clob_full_order_volume_usd
            }
          />
        </ChartCard>
        <ChartCard
          title="CLOB extended volume"
          description="Daily CLOB extended volume in USD, stacked by flow"
          legend={[
            { label: "Full order", color: "var(--pm-chart-1)" },
            { label: "Split buy", color: "var(--pm-chart-2)" },
            { label: "Merge sell", color: "var(--pm-chart-3)" },
          ]}
        >
          <TimeSeriesChart
            data={visibleRows}
            time={time}
            series={CLOB_EXTENDED_SERIES}
            tooltipValueFormatter={formatUsdCompact}
            yTickFormatter={formatUsdCompact}
            totalAccessor={(row: DailyVolume): number =>
              row.clob_extended_volume_usd
            }
          />
        </ChartCard>
      </div>
    </div>
  );
}

export default VolumeDashboard;
