import { useCallback, useEffect, useState, type JSX } from "react";
import {
  fetchUserPnlBuckets,
  fetchUserPnlPie,
  fetchUserPnlRanking,
} from "../lib/api/userPnl";
import type {
  UserPnlBucket,
  UserPnlPie,
  UserPnlRanking,
} from "../types/api/userPnl";
import { ChartCard } from "./charts/ChartCard";
import { BucketHistogramChart } from "./charts/BucketHistogramChart";
import { PieChart, pieSliceColor } from "./charts/PieChart";
import { TraderDrillPanel } from "./TraderDrillPanel";
import { TraderRankingTable } from "./TraderRankingTable";

/** All PnL payloads the island loads in parallel. */
interface PnlData {
  /** Signed power-of-10 buckets for the distribution histogram. */
  buckets: UserPnlBucket[];
  /** Coarse gain/loss bands for the donut pie. */
  pie: UserPnlPie[];
  /** Top and bottom traders by aggregate post-fee PnL. */
  ranking: UserPnlRanking;
}

/**
 * PnL island: loads buckets, pie bands, and the trader ranking from the
 * backend in parallel and renders the distribution chart, pie, and top /
 * bottom ranking tables with loading, error, and empty states. Clicking a
 * ranking row opens the drill-in panel below the rankings.
 *
 * @returns The trader PnL page element.
 */
export function PnlDashboard(): JSX.Element {
  const [data, setData] = useState<PnlData | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [selectedTrader, setSelectedTrader] = useState<string | null>(null);

  /**
   * Clears the drill-in selection, closing the detail panel (close button
   * and Escape route here). Stable identity so panel effects don't resubscribe.
   *
   * @returns Nothing; clears the selection as a side effect.
   */
  const handleCloseDrill = useCallback((): void => {
    setSelectedTrader(null);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    Promise.all([
      fetchUserPnlBuckets(controller.signal),
      fetchUserPnlPie(controller.signal),
      fetchUserPnlRanking(controller.signal),
    ])
      .then(([buckets, pie, ranking]) => {
        if (!cancelled) {
          setData({ buckets, pie, ranking });
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setErrorMessage(
            error instanceof Error
              ? error.message
              : "Failed to load trader PnL.",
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
        <p className="font-semibold">Could not load trader PnL</p>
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

  if (data === null) {
    return (
      <p className="animate-pulse text-sm text-ink-muted">
        Loading trader PnL…
      </p>
    );
  }

  const { buckets, pie, ranking } = data;
  if (
    buckets.length === 0 &&
    pie.length === 0 &&
    ranking.top.length === 0 &&
    ranking.bottom.length === 0
  ) {
    return (
      <p className="text-sm text-ink-muted">
        No trader PnL rows available yet.
      </p>
    );
  }

  const totalTraders = buckets.reduce(
    (sum, bucket) => sum + bucket.trader_count,
    0,
  );

  return (
    <div className="flex flex-col gap-8">
      <header>
        <h1 className="font-display text-2xl font-bold tracking-tight text-ink">
          Trader PnL
        </h1>
        <p className="mt-1 text-sm text-neutral-500">
          Post-fee profit and loss across {totalTraders} traders with resolved
          positions
        </p>
      </header>
      <section className="flex flex-col gap-4">
        <h2 className="text-xs font-semibold tracking-wide text-ink-muted uppercase">
          Distribution
        </h2>
        <div className="grid gap-8 lg:grid-cols-3">
          <div className="min-w-0 lg:col-span-2">
            <ChartCard
              className="h-full"
              title="PnL distribution"
              description="Traders per post-fee PnL bucket (bars, left axis) vs cumulative share (step line, right axis)"
              legend={[
                { label: "Traders", color: "var(--pm-chart-1)" },
                { label: "Cumulative %", color: "var(--pm-chart-2)" },
              ]}
            >
              <BucketHistogramChart data={buckets} />
            </ChartCard>
          </div>
          <ChartCard
            className="h-full"
            title="Trader PnL bands"
            description="Traders per coarse gain/loss band"
            legend={pie.map((band, index) => ({
              label: band.pie_bucket,
              color: pieSliceColor(index),
            }))}
          >
            <PieChart data={pie} />
          </ChartCard>
        </div>
      </section>
      <section className="flex flex-col gap-4">
        <h2 className="text-xs font-semibold tracking-wide text-ink-muted uppercase">
          Rankings
        </h2>
        <div className="grid items-start gap-8 lg:grid-cols-2">
          <TraderRankingTable
            title="Top 10 wallets"
            description="Best post-fee PnL first · click a row to drill in"
            traders={ranking.top}
            selectedTrader={selectedTrader}
            onSelectTrader={setSelectedTrader}
          />
          <TraderRankingTable
            title="Bottom 10 wallets"
            description="Worst post-fee PnL first · click a row to drill in"
            traders={ranking.bottom}
            selectedTrader={selectedTrader}
            onSelectTrader={setSelectedTrader}
          />
        </div>
      </section>
      {selectedTrader !== null ? (
        <TraderDrillPanel trader={selectedTrader} onClose={handleCloseDrill} />
      ) : null}
    </div>
  );
}

export default PnlDashboard;
