import { useEffect, useState, type JSX } from "react";
import {
  fetchTokenCandles,
  fetchTokenDetail,
  fetchTokenHourlyMetrics,
} from "../lib/api/token";
import type {
  TokenCandle,
  TokenDetail as TokenDetailData,
  TokenHourlyMetric,
} from "../types/api/token";
import { CandlestickChart, parseUtcTimestamp } from "./charts/CandlestickChart";
import { ChartCard } from "./charts/ChartCard";
import { TimeSeriesChart, type SeriesConfig } from "./charts/TimeSeriesChart";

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

/** Shared card shell, matching ChartCard / WalletDetail. */
const CARD_CLASSES =
  "flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-surface p-4 shadow-sm";

/** Chart card headings. */
const PRICE_TITLE = "5-minute price";

/** Section heading above the hourly activity charts. */
const ACTIVITY_HEADING = "Token activity";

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
 * Page body for the dedicated token page: fetches the token's market
 * metadata, its 5-minute OHLC candles, and its hourly activity metrics,
 * hydrating them independently. The page title is the market question plus
 * the token's outcome badge; the browser tab title is updated once metadata
 * lands. A 404 from the detail endpoint renders the empty state; any other
 * failure renders the amber error box. The candle and hourly slices render
 * their own loading/error/empty states so one failure never blanks the page.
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

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    setMetadata({ status: "loading" });
    setCandles({ status: "loading" });
    setHourly({ status: "loading" });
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
      <ActivitySection state={hourly} />
    </div>
  );
}

export default TokenDetail;
