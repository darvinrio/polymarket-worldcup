import type { JSX } from "react";
import type {
  WalletPnlBucket,
  WalletPnlPie,
  WalletPnlRanking,
  WalletPnlRow,
} from "../types/api/walletPnl";
import { ChartCard } from "./charts/ChartCard";
import { BucketHistogramChart } from "./charts/BucketHistogramChart";
import { PieChart, pieSliceColor } from "./charts/PieChart";
import { TraderRankingTable } from "./TraderRankingTable";

/** Props for the prop-driven PnL dashboard, prefetched at build time. */
export interface PnlDashboardProps {
  /** Signed power-of-10 buckets for the distribution histogram. */
  buckets: readonly WalletPnlBucket[];
  /** Coarse gain/loss bands for the donut pie. */
  pie: readonly WalletPnlPie[];
  /** Top and bottom traders by aggregate post-fee PnL. */
  ranking: WalletPnlRanking;
}

/**
 * Trader PnL page: statically renders buckets, pie bands, and the top /
 * bottom trader rankings from build-time props (fetched once in
 * `pnl.astro` frontmatter; the build fails if the backend is unreachable so
 * stale data never ships). Rendering is synchronous — no runtime fetch,
 * loading, or error states. Ranking rows link to each trader's
 * `/wallet/{address}` page.
 *
 * @param props - Build-time buckets, pie bands, and ranking.
 * @returns The trader PnL page element.
 */
export function PnlDashboard({
  buckets,
  pie,
  ranking,
}: PnlDashboardProps): JSX.Element {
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
          Trader PnL Distribution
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
              <BucketHistogramChart
                data={buckets}
                noun="Traders"
                count={(bucket) => bucket.trader_count}
                pct={(bucket) => bucket.trader_pct}
                low={(bucket) => bucket.pnl_post_fee_bucket_low}
                high={(bucket) => bucket.pnl_post_fee_bucket_high}
                sum={(bucket) => bucket.pnl_post_fee_sum}
              />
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
            <PieChart
              data={pie}
              noun="Traders"
              pieBucket={(band) => band.pie_bucket}
              count={(band) => band.trader_count}
              pct={(band) => band.trader_pct}
              sum={(band) => band.pnl_post_fee_sum}
            />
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
            description="Best post-fee PnL first · click a row to open its wallet page"
            traders={ranking.top}
            trader={(row: WalletPnlRow): string => row.trader}
            pnl={(row: WalletPnlRow): number => row.pnl}
            pnlPostFee={(row: WalletPnlRow): number => row.pnl_post_fee}
            positionCount={(row: WalletPnlRow): number => row.position_count}
          />
          <TraderRankingTable
            title="Bottom 10 wallets"
            description="Worst post-fee PnL first · click a row to open its wallet page"
            traders={ranking.bottom}
            trader={(row: WalletPnlRow): string => row.trader}
            pnl={(row: WalletPnlRow): number => row.pnl}
            pnlPostFee={(row: WalletPnlRow): number => row.pnl_post_fee}
            positionCount={(row: WalletPnlRow): number => row.position_count}
          />
        </div>
      </section>
    </div>
  );
}

export default PnlDashboard;
