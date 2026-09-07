import { useEffect, useState, type JSX } from "react";
import { fetchTokenCandles, fetchTokenDetail } from "../lib/api/token";
import type {
  TokenCandle,
  TokenDetail as TokenDetailData,
} from "../types/api/token";
import { CandlestickChart } from "./charts/CandlestickChart";
import { ChartCard } from "./charts/ChartCard";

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

/** Shared card shell, matching ChartCard / WalletDetail. */
const CARD_CLASSES =
  "flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-surface p-4 shadow-sm";

/** Chart card headings. */
const PRICE_TITLE = "5-minute price";

/** Props for the TokenDetail island. */
export interface TokenDetailProps {
  /** Polymarket token id taken from the `/token/[token_id]` route param. */
  tokenId: string;
}

/**
 * Page body for the dedicated token page: fetches the token's market
 * metadata and its 5-minute OHLC candles, hydrating them independently.
 * The page title is the market question plus the token's outcome badge;
 * the browser tab title is updated once metadata lands. A 404 from the
 * detail endpoint renders the empty state; any other failure renders the
 * amber error box.
 *
 * @param props - Token id from the route param.
 * @returns The token detail element.
 */
export function TokenDetail({ tokenId }: TokenDetailProps): JSX.Element {
  const [metadata, setMetadata] = useState<MetadataState>({
    status: "loading",
  });
  const [candles, setCandles] = useState<CandlesState>({ status: "loading" });

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    setMetadata({ status: "loading" });
    setCandles({ status: "loading" });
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
    </div>
  );
}

export default TokenDetail;
