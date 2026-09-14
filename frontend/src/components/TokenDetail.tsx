import { useEffect, useState, type JSX } from "react";
import {
  fetchTokenCandles,
  fetchTokenDetail,
  fetchTokenHourlyMetrics,
  fetchTokenOi,
  fetchTokenTraderPnlBuckets,
  fetchTokenTraderPnlPie,
  fetchTokenTraderRanking,
} from "../lib/api/token";
import type { TokenOi } from "../types/api/openInterest";
import type {
  TokenCandle,
  TokenDetail as TokenDetailData,
  TokenHourlyMetric,
  TokenTraderRanking,
  TokenTraderRankRow,
} from "../types/api/token";
import type { WalletPnlBucket, WalletPnlPie } from "../types/api/walletPnl";
import { BucketHistogramChart } from "./charts/BucketHistogramChart";
import { CandlestickChart, parseUtcTimestamp } from "./charts/CandlestickChart";
import { ChartCard } from "./charts/ChartCard";
import { PieChart, pieSliceColor } from "./charts/PieChart";
import { TimeSeriesChart, type SeriesConfig } from "./charts/TimeSeriesChart";
import { TraderRankingTable } from "./TraderRankingTable";

/** Fetch state of the token's market metadata. */
type MetadataState =
  | { status: "loading" }
  | { status: "loaded"; detail: TokenDetailData }
  | { status: "missing" }
  | { status: "error"; message: string };

/** Fetch state of the token's 5-minute candles. */
type CandlesState =
  | { status: "loading" }
  | { status: "loaded"; candles: TokenCandle[] }
  | { status: "error"; message: string };

/** Fetch state of the token's hourly activity metrics. */
type HourlyState =
  | { status: "loading" }
  | { status: "loaded"; metrics: TokenHourlyMetric[] }
  | { status: "error"; message: string };

/** Fetch state of the token's trader PnL distribution (buckets + pie). */
type DistributionState =
  | { status: "loading" }
  | { status: "loaded"; buckets: WalletPnlBucket[]; pie: WalletPnlPie[] }
  | { status: "error"; message: string };

/** Fetch state of the token's top/bottom trader ranking. */
type RankingState =
  | { status: "loading" }
  | { status: "loaded"; ranking: TokenTraderRanking }
  | { status: "error"; message: string };

/** Fetch state of the token's daily open interest. */
type OiState =
  | { status: "loading" }
  | { status: "loaded"; rows: TokenOi[] }
  | { status: "error"; message: string };

/** Shared card shell, matching ChartCard / WalletDetail. */
const CARD_CLASSES =
  "flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-surface p-4 shadow-sm";

/** Chart card headings. */
const PRICE_TITLE = "5-minute price";
const OI_TITLE = "Open interest";

/** Section heading above the hourly activity charts. */
const ACTIVITY_HEADING = "Token activity";

/** Section heading above the trader PnL distribution charts. */
const DISTRIBUTION_HEADING = "Trader distribution";

/** Section heading above the top/bottom trader ranking tables. */
const RANKING_HEADING = "Rankings";

/** Palette hues reused from the shared chart tokens (see dashboard.ts). */
const COLORS = {
  newTraders: "var(--pm-chart-1)",
  activeTraders: "var(--pm-chart-3)",
  volume: "var(--pm-chart-1)",
} as const;

/** Series for the trader-activity chart: new-trader bars under an active-trader line. */
const TRADER_ACTIVITY_SERIES: readonly SeriesConfig<TokenHourlyMetric>[] = [
  {
    id: "new_traders",
    label: "New traders",
    kind: "bar",
    accessor: (row: TokenHourlyMetric): number => row.new_traders,
    color: COLORS.newTraders,
  },
  {
    id: "active_traders",
    label: "Active traders",
    kind: "line",
    accessor: (row: TokenHourlyMetric): number => row.active_traders,
    color: COLORS.activeTraders,
  },
];

/** Series for the hourly shares-notional volume chart. */
const VOLUME_SHARES_SERIES: readonly SeriesConfig<TokenHourlyMetric>[] = [
  {
    id: "volume_shares_notional",
    label: "Shares notional",
    kind: "bar",
    accessor: (row: TokenHourlyMetric): number => row.volume_shares_notional,
    color: COLORS.volume,
  },
];

/** Series for the hourly USD volume chart. */
const VOLUME_USD_SERIES: readonly SeriesConfig<TokenHourlyMetric>[] = [
  {
    id: "volume_usd",
    label: "USD",
    kind: "bar",
    accessor: (row: TokenHourlyMetric): number => row.volume_usd,
    color: COLORS.volume,
  },
];

/** Extracts the UTC hour a token hourly row is plotted at. */
const hourlyTime = (row: TokenHourlyMetric): Date =>
  parseUtcTimestamp(row.bucket_start);

/** Series for the token's daily open-interest area chart. */
const OPEN_INTEREST_SERIES: readonly SeriesConfig<TokenOi>[] = [
  {
    id: "oi",
    label: "Open interest",
    kind: "area",
    accessor: (row: TokenOi): number => row.oi,
    color: "var(--pm-chart-5)",
  },
];

/** Extracts the UTC day a token OI row is plotted at. */
const oiTime = (row: TokenOi): Date => new Date(`${row.metric_date}T00:00:00Z`);

/** Props for the TokenDetail island. */
export interface TokenDetailProps {
  /** Polymarket token id taken from the `/token/[token_id]` route param. */
  tokenId: string;
}

/**
 * Token activity section: hourly trader activity plus both volume charts,
 * hydrated from the hourly-metrics slice independently of the candles. The
 * section renders its own pulse placeholder, amber error box, and empty
 * state so a failure or a quiet token never breaks the page.
 *
 * @param props - Hourly activity slice state.
 * @returns The token activity section element.
 */
function ActivitySection({ state }: { state: HourlyState }): JSX.Element {
  if (state.status === "loading") {
    return (
      <section className={CARD_CLASSES}>
        <h2 className="text-xs font-semibold tracking-wide text-ink-muted uppercase">
          {ACTIVITY_HEADING}
        </h2>
        <p className="animate-pulse text-sm text-ink-muted">
          Loading activity…
        </p>
      </section>
    );
  }
  if (state.status === "error") {
    return (
      <section className={CARD_CLASSES}>
        <h2 className="text-xs font-semibold tracking-wide text-ink-muted uppercase">
          {ACTIVITY_HEADING}
        </h2>
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-semibold">Could not load hourly activity</p>
          <p className="mt-1">{state.message}</p>
        </div>
      </section>
    );
  }
  if (state.metrics.length === 0) {
    return (
      <section className={CARD_CLASSES}>
        <h2 className="text-xs font-semibold tracking-wide text-ink-muted uppercase">
          {ACTIVITY_HEADING}
        </h2>
        <p className="text-sm text-ink-muted">
          No hourly activity for this token.
        </p>
      </section>
    );
  }
  return (
    <section className="flex min-w-0 flex-col gap-4">
      <h2 className="text-xs font-semibold tracking-wide text-ink-muted uppercase">
        {ACTIVITY_HEADING}
      </h2>
      <div className="grid gap-4 lg:grid-cols-3">
        <ChartCard
          className="h-full"
          title="Trader activity"
          description="Active traders per hour (line) vs first-time traders (bars)"
          legend={[
            { label: "New traders", color: COLORS.newTraders },
            { label: "Active traders", color: COLORS.activeTraders },
          ]}
        >
          <TimeSeriesChart
            data={state.metrics}
            series={TRADER_ACTIVITY_SERIES}
            time={hourlyTime}
          />
        </ChartCard>
        <ChartCard
          className="h-full"
          title="Volume — shares notional"
          description="Hourly traded volume in shares notional"
          legend={[{ label: "Shares notional", color: COLORS.volume }]}
        >
          <TimeSeriesChart
            data={state.metrics}
            series={VOLUME_SHARES_SERIES}
            time={hourlyTime}
          />
        </ChartCard>
        <ChartCard
          className="h-full"
          title="Volume — USD"
          description="Hourly traded volume in USD"
          legend={[{ label: "USD", color: COLORS.volume }]}
        >
          <TimeSeriesChart
            data={state.metrics}
            series={VOLUME_USD_SERIES}
            time={hourlyTime}
          />
        </ChartCard>
      </div>
    </section>
  );
}

/**
 * Trader distribution section: post-fee PnL histogram + coarse bands pie,
 * hydrated from the buckets/pie slice independently of the hourly and candle
 * payloads. Shows a pulse placeholder while loading and an amber error box
 * on failure; renders nothing when both payloads come back empty.
 *
 * @param props - Distribution slice state.
 * @returns The trader distribution section element.
 */
function DistributionSection({
  state,
}: {
  state: DistributionState;
}): JSX.Element {
  if (state.status === "loading") {
    return (
      <section className={CARD_CLASSES}>
        <h2 className="text-xs font-semibold tracking-wide text-ink-muted uppercase">
          {DISTRIBUTION_HEADING}
        </h2>
        <p className="animate-pulse text-sm text-ink-muted">
          Loading distribution…
        </p>
      </section>
    );
  }
  if (state.status === "error") {
    return (
      <section className={CARD_CLASSES}>
        <h2 className="text-xs font-semibold tracking-wide text-ink-muted uppercase">
          {DISTRIBUTION_HEADING}
        </h2>
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-semibold">Could not load distribution</p>
          <p className="mt-1">{state.message}</p>
        </div>
      </section>
    );
  }
  if (state.buckets.length === 0 && state.pie.length === 0) {
    return <></>;
  }
  return (
    <section className="flex min-w-0 flex-col gap-4">
      <h2 className="text-xs font-semibold tracking-wide text-ink-muted uppercase">
        {DISTRIBUTION_HEADING}
      </h2>
      <div className="grid gap-8 lg:grid-cols-3">
        <div className="min-w-0 lg:col-span-2">
          <ChartCard
            className="h-full"
            title="Trader PnL distribution"
            description="Traders per post-fee PnL bucket on this token (bars, left axis) vs cumulative share (step line, right axis)"
            legend={[
              { label: "Traders", color: "var(--pm-chart-1)" },
              { label: "Cumulative %", color: "var(--pm-chart-2)" },
            ]}
          >
            <BucketHistogramChart
              data={state.buckets}
              noun="Traders"
              count={(bucket: WalletPnlBucket): number => bucket.trader_count}
              pct={(bucket: WalletPnlBucket): number => bucket.trader_pct}
              low={(bucket: WalletPnlBucket): number =>
                bucket.pnl_post_fee_bucket_low
              }
              high={(bucket: WalletPnlBucket): number =>
                bucket.pnl_post_fee_bucket_high
              }
              sum={(bucket: WalletPnlBucket): number => bucket.pnl_post_fee_sum}
            />
          </ChartCard>
        </div>
        <ChartCard
          className="h-full"
          title="Trader PnL bands"
          description="Traders per coarse gain/loss band on this token"
          legend={state.pie.map((band: WalletPnlPie, index: number) => ({
            label: band.pie_bucket,
            color: pieSliceColor(index),
          }))}
        >
          <PieChart
            data={state.pie}
            noun="Traders"
            pieBucket={(band: WalletPnlPie): string => band.pie_bucket}
            count={(band: WalletPnlPie): number => band.trader_count}
            pct={(band: WalletPnlPie): number => band.trader_pct}
            sum={(band: WalletPnlPie): number => band.pnl_post_fee_sum}
          />
        </ChartCard>
      </div>
    </section>
  );
}

/**
 * Rankings section: top and bottom 10 traders by post-fee PnL restricted to
 * this token, hydrated from the ranking slice independently of the other
 * payloads. Tables render side by side (Positions column hidden — each
 * trader holds exactly one position per token); rows link to wallet pages.
 * Shows a pulse placeholder while loading and an amber error box on
 * failure; renders nothing when both rankings come back empty.
 *
 * @param props - Ranking slice state.
 * @returns The rankings section element.
 */
function RankingSection({ state }: { state: RankingState }): JSX.Element {
  if (state.status === "loading") {
    return (
      <section className={CARD_CLASSES}>
        <h2 className="text-xs font-semibold tracking-wide text-ink-muted uppercase">
          {RANKING_HEADING}
        </h2>
        <p className="animate-pulse text-sm text-ink-muted">
          Loading rankings…
        </p>
      </section>
    );
  }
  if (state.status === "error") {
    return (
      <section className={CARD_CLASSES}>
        <h2 className="text-xs font-semibold tracking-wide text-ink-muted uppercase">
          {RANKING_HEADING}
        </h2>
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-semibold">Could not load rankings</p>
          <p className="mt-1">{state.message}</p>
        </div>
      </section>
    );
  }
  if (state.ranking.top.length === 0 && state.ranking.bottom.length === 0) {
    return <></>;
  }
  return (
    <section className="flex min-w-0 flex-col gap-4">
      <h2 className="text-xs font-semibold tracking-wide text-ink-muted uppercase">
        {RANKING_HEADING}
      </h2>
      <div className="grid items-start gap-8 lg:grid-cols-2">
        <TraderRankingTable
          title="Top 10 traders on this market"
          description="Best post-fee PnL first · click a row to open its wallet page"
          traders={state.ranking.top}
          trader={(row: TokenTraderRankRow): string => row.trader}
          pnl={(row: TokenTraderRankRow): number => row.pnl}
          pnlPostFee={(row: TokenTraderRankRow): number => row.pnl_post_fee}
        />
        <TraderRankingTable
          title="Bottom 10 traders on this market"
          description="Worst post-fee PnL first · click a row to open its wallet page"
          traders={state.ranking.bottom}
          trader={(row: TokenTraderRankRow): string => row.trader}
          pnl={(row: TokenTraderRankRow): number => row.pnl}
          pnlPostFee={(row: TokenTraderRankRow): number => row.pnl_post_fee}
        />
      </div>
    </section>
  );
}

/**
 * Page body for the dedicated token page: fetches the token's market
 * metadata, its 5-minute OHLC candles, its hourly activity metrics, its
 * trader PnL distribution, and its top/bottom trader ranking, hydrating
 * them independently. The page title is the market question plus the
 * token's outcome badge; the browser tab title is updated once metadata
 * lands. A 404 from the detail endpoint renders the empty state; any other
 * failure renders the amber error box. Every data slice renders its own
 * loading/error/empty states so one failure never blanks the page.
 *
 * @param props - Token id from the route param.
 * @returns The token detail element.
 */
export function TokenDetail({ tokenId }: TokenDetailProps): JSX.Element {
  const [metadata, setMetadata] = useState<MetadataState>({
    status: "loading",
  });
  const [candles, setCandles] = useState<CandlesState>({ status: "loading" });
  const [hourly, setHourly] = useState<HourlyState>({ status: "loading" });
  const [distribution, setDistribution] = useState<DistributionState>({
    status: "loading",
  });
  const [ranking, setRanking] = useState<RankingState>({ status: "loading" });
  const [oi, setOi] = useState<OiState>({ status: "loading" });

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    setMetadata({ status: "loading" });
    setCandles({ status: "loading" });
    setHourly({ status: "loading" });
    setDistribution({ status: "loading" });
    setRanking({ status: "loading" });
    setOi({ status: "loading" });
    const message = (error: unknown, fallback: string): string =>
      error instanceof Error ? error.message : fallback;
    // Metadata chain: 404 → "missing", which aborts the candles request.
    fetchTokenDetail(tokenId, controller.signal)
      .then((detail) => {
        if (cancelled) {
          return;
        }
        if (detail === null) {
          setMetadata({ status: "missing" });
          controller.abort();
        } else {
          setMetadata({ status: "loaded", detail });
          const outcome = detail.token.token_outcome;
          document.title = `${detail.token.question}${outcome ? ` · ${outcome}` : ""} · Polymarket Explorer`;
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setMetadata({
            status: "error",
            message: message(error, "Failed to load token metadata."),
          });
        }
      });
    // Candles chain: hydrates independently once metadata confirms the token.
    fetchTokenCandles(tokenId, controller.signal)
      .then((payload) => {
        if (!cancelled) {
          setCandles({ status: "loaded", candles: payload });
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setCandles({
            status: "error",
            message: message(error, "Failed to load price candles."),
          });
        }
      });
    // Hourly activity chain: hydrates independently on the shared controller,
    // so a metadata 404 aborts it like the candles request.
    fetchTokenHourlyMetrics(tokenId, controller.signal)
      .then((payload) => {
        if (!cancelled) {
          setHourly({ status: "loaded", metrics: payload });
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setHourly({
            status: "error",
            message: message(error, "Failed to load hourly activity."),
          });
        }
      });
    // Distribution chain: buckets + pie hydrate as one light slice,
    // independently of the hourly and candle payloads.
    Promise.all([
      fetchTokenTraderPnlBuckets(tokenId, controller.signal),
      fetchTokenTraderPnlPie(tokenId, controller.signal),
    ])
      .then(([buckets, pie]) => {
        if (!cancelled) {
          setDistribution({ status: "loaded", buckets, pie });
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setDistribution({
            status: "error",
            message: message(error, "Failed to load trader distribution."),
          });
        }
      });
    // Ranking chain: top/bottom tables hydrate as one slice, independently
    // of the other payloads.
    fetchTokenTraderRanking(tokenId, controller.signal)
      .then((payload) => {
        if (!cancelled) {
          setRanking({ status: "loaded", ranking: payload });
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setRanking({
            status: "error",
            message: message(error, "Failed to load trader rankings."),
          });
        }
      });
    // OI chain: hydrates independently on the shared controller, so a
    // metadata 404 aborts it like the other requests.
    fetchTokenOi(tokenId, controller.signal)
      .then((payload) => {
        if (!cancelled) {
          setOi({ status: "loaded", rows: payload });
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setOi({
            status: "error",
            message: message(error, "Failed to load open interest."),
          });
        }
      });
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [tokenId]);

  if (metadata.status === "loading") {
    return (
      <div className="flex flex-col gap-4">
        <section className={CARD_CLASSES}>
          <p className="animate-pulse text-sm text-ink-muted">Loading token…</p>
        </section>
      </div>
    );
  }
  if (metadata.status === "missing") {
    return (
      <div className="flex flex-col gap-4">
        <section className={CARD_CLASSES}>
          <p className="text-sm text-ink-muted">
            No token found for {tokenId}.
          </p>
        </section>
      </div>
    );
  }
  if (metadata.status === "error") {
    return (
      <div className="flex flex-col gap-4">
        <section className={CARD_CLASSES}>
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
            <p className="font-semibold">Could not load token</p>
            <p className="mt-1">{metadata.message}</p>
          </div>
        </section>
      </div>
    );
  }

  const { token } = metadata.detail;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-display text-2xl font-bold tracking-tight text-ink">
          {token.question}
        </h1>
        {token.token_outcome ? (
          <span className="rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold tracking-wide text-accent uppercase">
            {token.token_outcome}
          </span>
        ) : null}
      </div>
      {candles.status === "loading" ? (
        <ChartCard
          title={PRICE_TITLE}
          description="OHLC per 5-minute bucket (USDC per share)"
        >
          <p className="animate-pulse py-24 text-center text-sm text-ink-muted">
            Loading candles…
          </p>
        </ChartCard>
      ) : candles.status === "error" ? (
        <ChartCard
          title={PRICE_TITLE}
          description="OHLC per 5-minute bucket (USDC per share)"
        >
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
            <p className="font-semibold">Could not load price candles</p>
            <p className="mt-1">{candles.message}</p>
          </div>
        </ChartCard>
      ) : candles.candles.length === 0 ? (
        <ChartCard
          title={PRICE_TITLE}
          description="OHLC per 5-minute bucket (USDC per share)"
        >
          <p className="py-24 text-center text-sm text-ink-muted">
            No 5-minute price data for this token.
          </p>
        </ChartCard>
      ) : (
        <ChartCard
          title={PRICE_TITLE}
          description="OHLC per 5-minute bucket (USDC per share)"
          legend={[
            { label: "Up", color: "var(--pm-chart-up)" },
            { label: "Down", color: "var(--pm-chart-down)" },
          ]}
        >
          <CandlestickChart data={candles.candles} />
        </ChartCard>
      )}
      {oi.status === "loading" ? (
        <ChartCard
          title={OI_TITLE}
          description="Cumulative open interest in shares (end of day)"
        >
          <p className="animate-pulse py-24 text-center text-sm text-ink-muted">
            Loading open interest…
          </p>
        </ChartCard>
      ) : oi.status === "error" ? (
        <ChartCard
          title={OI_TITLE}
          description="Cumulative open interest in shares (end of day)"
        >
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
            <p className="font-semibold">Could not load open interest</p>
            <p className="mt-1">{oi.message}</p>
          </div>
        </ChartCard>
      ) : oi.rows.length === 0 ? (
        <ChartCard
          title={OI_TITLE}
          description="Cumulative open interest in shares (end of day)"
        >
          <p className="py-24 text-center text-sm text-ink-muted">
            No open interest events for this token.
          </p>
        </ChartCard>
      ) : (
        <ChartCard
          title={OI_TITLE}
          description="Cumulative open interest in shares (end of day)"
          legend={[{ label: "Open interest", color: "var(--pm-chart-5)" }]}
        >
          <TimeSeriesChart
            data={oi.rows}
            time={oiTime}
            series={OPEN_INTEREST_SERIES}
          />
        </ChartCard>
      )}
      <ActivitySection state={hourly} />
      <DistributionSection state={distribution} />
      <RankingSection state={ranking} />
    </div>
  );
}

export default TokenDetail;
