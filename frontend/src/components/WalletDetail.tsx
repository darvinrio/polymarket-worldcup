import { useEffect, useRef, useState, type JSX } from "react";
import type { ImageMetadata } from "astro";
import etherscanDark from "../assets/logos/etherscan-dark.svg";
import etherscanLight from "../assets/logos/etherscan-light.svg";
import polymarketDark from "../assets/logos/polymarket-dark.svg";
import polymarketLight from "../assets/logos/polymarket-light.svg";
import {
  fetchWalletPositions,
  fetchWalletSummary,
} from "../lib/api/walletDetail";
import {
  fetchWalletPositionBuckets,
  fetchWalletPositionPie,
} from "../lib/api/walletPosition";
import { fetchWalletProfile } from "../lib/api/walletProfile";
import { ChartCard } from "./charts/ChartCard";
import { BucketHistogramChart } from "./charts/BucketHistogramChart";
import { PieChart, pieSliceColor } from "./charts/PieChart";
import { CashflowSummaryCard } from "./WalletSummaryCard";
import {
  POSITIONS_HEADING,
  WalletPositionsTable,
} from "./WalletPositionsTable";
import { WalletTreemapCard } from "./WalletTreemapCard";
import type {
  WalletPositionBucket,
  WalletPositionPie,
} from "../types/api/walletPosition";
import {
  type WalletPosition,
  type WalletSummary,
} from "../types/api/walletDetail";
import type { WalletProfile } from "../types/api/walletProfile";

/**
 * Fetch state of the wallet page's four independent slices: the aggregate
 * summary row, the light distribution charts (buckets + pie), the heavy
 * per-position list that hydrates last, and the optional public profile.
 */
type WalletState = {
  /** Summary slice: drives the cashflow summary card and missing state. */
  summary:
    | { status: "loading" }
    | { status: "loaded"; payload: WalletSummary }
    | { status: "missing" }
    | { status: "error"; message: string };
  /** Distribution slice: light, drives the histogram + pie section. */
  distribution:
    | { status: "loading" }
    | {
        status: "loaded";
        buckets: WalletPositionBucket[];
        pie: WalletPositionPie[];
      }
    | { status: "error"; message: string };
  /** Positions slice: heavy, hydrates last; drives treemap + table. */
  positions:
    | { status: "loading" }
    | { status: "loaded"; positions: WalletPosition[] }
    | { status: "error"; message: string };
  /**
   * Profile slice: the trader's public Gamma name. Failures mean "no
   * profile" (null) rather than an error, so the address stays the label.
   * The loading state is tracked so the name line can reserve its height
   * instead of shifting the card when the response lands.
   */
  profile:
    { status: "loading" } | { status: "loaded"; profile: WalletProfile | null };
};

/** Shared card shell, matching ChartCard / TraderRankingTable. */
const CARD_CLASSES =
  "flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-surface p-4 shadow-sm";

/** Duration of the "Copied" feedback before the copy button reverts (ms). */
const COPY_FEEDBACK_MS = 1500;

/** External links shown in the address card, keyed by brand. */
const EXTERNAL_LINKS: readonly {
  /** Accessible + visible link text. */
  label: string;
  /** Builds the target URL from the lowercased wallet address. */
  href: (address: string) => string;
  /** Light-theme icon (svg URL import). */
  iconLight: ImageMetadata;
  /** Dark-theme icon (svg URL import). */
  iconDark: ImageMetadata;
}[] = [
  {
    label: "Polymarket",
    href: (address) => `https://polymarket.com/profile/${address}`,
    iconLight: polymarketLight,
    iconDark: polymarketDark,
  },
  {
    label: "Polygonscan",
    href: (address) => `https://polygonscan.com/address/${address}`,
    iconLight: etherscanLight,
    iconDark: etherscanDark,
  },
];

/**
 * Returns the first value that is non-null and non-blank after trimming.
 *
 * @param values - Candidate labels in display order.
 * @returns The first usable label, or null when none is usable.
 */
function firstNonBlank(...values: (string | null)[]): string | null {
  for (const value of values) {
    if (value !== null && value.trim() !== "") {
      return value.trim();
    }
  }
  return null;
}

/** Props for the WalletDetail island. */
export interface WalletDetailProps {
  /** Wallet address (hex) taken from the `/wallet/[wallet]` route param. */
  wallet: string;
}

/**
 * Renders one icon-only external link in the address card: the brand icon
 * (theme-swapped via two `<img>` variants) with the label as a hover
 * tooltip via `title`.
 *
 * @param props - Label (tooltip + accessible name), URL, and the light/dark
 *   icon image metadata.
 * @returns The external link element.
 */
function ExternalLink({
  label,
  href,
  iconLight,
  iconDark,
}: {
  label: string;
  href: string;
  iconLight: ImageMetadata;
  iconDark: ImageMetadata;
}): JSX.Element {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      aria-label={label}
      title={label}
      className="inline-flex items-center justify-center rounded-md p-1 text-ink-muted transition-colors duration-200 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      <img
        src={iconLight.src}
        alt=""
        width={16}
        height={16}
        className="size-4 dark:hidden"
      />
      <img
        src={iconDark.src}
        alt=""
        width={16}
        height={16}
        className="hidden size-4 dark:block"
      />
    </a>
  );
}

/**
 * Page body for the dedicated wallet page: fetches the trader's combined
 * aggregate row, the light per-position PnL buckets and pie bands, and the
 * heavy per-position tuples, each hydrating independently. Shows a cashflow
 * summary card (IN/OUT sunburst + cashflow table), a position distribution
 * section (histogram + pie) that renders as soon as the light slice lands,
 * then the PnL treemap and positions table once the heavy positions slice
 * arrives. A 404 from the detail endpoint (no resolved positions) renders
 * the empty state; any other failure renders the amber error box.
 *
 * @param props - Wallet address from the route param.
 * @returns The wallet detail element.
 */
export function WalletDetail({ wallet }: WalletDetailProps): JSX.Element {
  const [state, setState] = useState<WalletState>({
    summary: { status: "loading" },
    distribution: { status: "loading" },
    positions: { status: "loading" },
    profile: { status: "loading" },
  });
  const [copied, setCopied] = useState(false);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // The backend queries by lowercased address; the URL segment may be mixed case.
  const trader = wallet.toLowerCase();
  // Display order: public name, then pseudonym, then the address itself.
  const profile =
    state.profile.status === "loaded" ? state.profile.profile : null;
  const displayName =
    firstNonBlank(profile?.name ?? null, profile?.pseudonym ?? null) ?? trader;
  const profileLoading = state.profile.status === "loading";

  /**
   * Copies the full address to the clipboard and shows transient
   * "Copied" feedback that reverts after COPY_FEEDBACK_MS.
   *
   * @returns Nothing; state updates drive the feedback label.
   */
  function handleCopy(): void {
    navigator.clipboard
      .writeText(trader)
      .then(() => {
        setCopied(true);
        if (copyTimer.current !== null) {
          clearTimeout(copyTimer.current);
        }
        copyTimer.current = setTimeout(
          () => setCopied(false),
          COPY_FEEDBACK_MS,
        );
      })
      .catch(() => {
        // Clipboard unavailable/denied: no feedback, address stays visible.
      });
  }

  useEffect(() => {
    return () => {
      if (copyTimer.current !== null) {
        clearTimeout(copyTimer.current);
      }
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    setState({
      summary: { status: "loading" },
      distribution: { status: "loading" },
      positions: { status: "loading" },
      profile: { status: "loading" },
    });
    const message = (error: unknown, fallback: string): string =>
      error instanceof Error ? error.message : fallback;
    // Summary chain: 404 → "missing", which aborts the rest of the page.
    fetchWalletSummary(trader, controller.signal)
      .then((payload) => {
        if (cancelled) {
          return;
        }
        if (payload === null) {
          setState((prev) => ({ ...prev, summary: { status: "missing" } }));
          controller.abort();
        } else {
          setState((prev) => ({
            ...prev,
            summary: { status: "loaded", payload },
          }));
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setState((prev) => ({
            ...prev,
            summary: {
              status: "error",
              message: message(error, "Failed to load trader summary."),
            },
          }));
        }
      });
    // Distribution chain: buckets + pie hydrate as one light slice,
    // independently of the heavy positions payload.
    Promise.all([
      fetchWalletPositionBuckets(trader, controller.signal),
      fetchWalletPositionPie(trader, controller.signal),
    ])
      .then(([buckets, pie]) => {
        if (!cancelled) {
          setState((prev) => ({
            ...prev,
            distribution: { status: "loaded", buckets, pie },
          }));
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setState((prev) => ({
            ...prev,
            distribution: {
              status: "error",
              message: message(error, "Failed to load position distribution."),
            },
          }));
        }
      });
    // Positions chain: heavy payload, hydrates last and independently of
    // the distribution charts.
    fetchWalletPositions(trader, controller.signal)
      .then((positions) => {
        if (!cancelled) {
          setState((prev) => ({
            ...prev,
            positions: { status: "loaded", positions },
          }));
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setState((prev) => ({
            ...prev,
            positions: {
              status: "error",
              message: message(error, "Failed to load positions."),
            },
          }));
        }
      });
    // Profile chain: independent of the PnL slices; any failure resolves to
    // null, so a missing profile never affects the rest of the page.
    fetchWalletProfile(trader, controller.signal)
      .then((payload) => {
        if (!cancelled) {
          setState((prev) => ({
            ...prev,
            profile: { status: "loaded", profile: payload },
          }));
        }
      })
      .catch(() => {
        if (!cancelled) {
          setState((prev) => ({
            ...prev,
            profile: { status: "loaded", profile: null },
          }));
        }
      });
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [wallet]);

  return (
    <div className="flex flex-col gap-4">
      <section className={CARD_CLASSES}>
        <span className="text-xs font-semibold tracking-wide text-ink-muted uppercase">
          Wallet address
        </span>
        <p
          className="truncate font-display text-2xl leading-tight font-bold tracking-tight text-ink"
          aria-busy={profileLoading}
        >
          {/* Invisible copy of the address reserves the line height while the
              profile loads, so the name appearing causes no layout shift. */}
          <span className={profileLoading ? "invisible" : undefined}>
            {displayName}
          </span>
        </p>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <span className="font-mono text-sm break-all text-ink-muted">
            {trader}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center justify-center rounded-md p-1 text-ink-muted transition-colors duration-200 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              aria-label={
                copied ? "Address copied" : `Copy wallet address ${trader}`
              }
              title={copied ? "Copied" : "Copy address"}
            >
              {copied ? (
                <svg
                  className="size-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M20 6 9 17l-5-5"></path>
                </svg>
              ) : (
                <svg
                  className="size-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <rect width="14" height="14" x="8" y="8" rx="2" ry="2"></rect>
                  <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"></path>
                </svg>
              )}
            </button>
            {EXTERNAL_LINKS.map((link) => (
              <ExternalLink
                key={link.label}
                label={link.label}
                href={link.href(trader)}
                iconLight={link.iconLight}
                iconDark={link.iconDark}
              />
            ))}
          </div>
        </div>
      </section>
      {state.summary.status === "loading" ? (
        <section className={CARD_CLASSES}>
          <p className="animate-pulse text-sm text-ink-muted">Loading stats…</p>
        </section>
      ) : state.summary.status === "loaded" ? (
        <CashflowSummaryCard user={state.summary.payload} />
      ) : state.summary.status === "missing" ? (
        <section className={CARD_CLASSES}>
          <p className="text-sm text-ink-muted">
            No trader found for {trader}.
          </p>
        </section>
      ) : (
        <section className={CARD_CLASSES}>
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
            <p className="font-semibold">Could not load trader summary</p>
            <p className="mt-1">{state.summary.message}</p>
          </div>
        </section>
      )}
      {state.summary.status === "missing" ? null : (
        <>
          <DistributionSection state={state.distribution} />
          <PositionsSection state={state.positions} />
        </>
      )}
    </div>
  );
}

/**
 * Position distribution section: PnL histogram + pie bands, hydrated from
 * the light buckets/pie slice independently of the heavy positions payload.
 * Shows a pulse placeholder while loading and an amber error box on
 * failure; renders nothing when both payloads come back empty.
 *
 * @param props - Distribution slice state.
 * @returns The distribution section element.
 */
function DistributionSection({
  state,
}: {
  state: WalletState["distribution"];
}): JSX.Element {
  if (state.status === "loading") {
    return (
      <section className={CARD_CLASSES}>
        <h2 className="text-xs font-semibold tracking-wide text-ink-muted uppercase">
          Position distribution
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
          Position distribution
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
    <section>
      <h2 className="text-xs font-semibold tracking-wide text-ink-muted uppercase">
        Position distribution
      </h2>
      <div className="mt-4 grid gap-8 lg:grid-cols-3">
        <div className="min-w-0 lg:col-span-2">
          <ChartCard
            className="h-full"
            title="Position PnL distribution"
            description="Positions per post-fee PnL bucket (bars, left axis) vs cumulative share (step line, right axis)"
            legend={[
              { label: "Positions", color: "var(--pm-chart-1)" },
              { label: "Cumulative %", color: "var(--pm-chart-2)" },
            ]}
          >
            <BucketHistogramChart
              data={state.buckets}
              noun="Positions"
              count={(bucket) => bucket.position_count}
              pct={(bucket) => bucket.position_pct}
              low={(bucket) => bucket.pnl_post_fee_bucket_low}
              high={(bucket) => bucket.pnl_post_fee_bucket_high}
              sum={(bucket) => bucket.pnl_post_fee_sum}
            />
          </ChartCard>
        </div>
        <ChartCard
          className="h-full"
          title="Position PnL bands"
          description="Positions per coarse gain/loss band"
          legend={state.pie.map((band, index) => ({
            label: band.pie_bucket,
            color: pieSliceColor(index),
          }))}
        >
          <PieChart
            data={state.pie}
            noun="Positions"
            pieBucket={(band) => band.pie_bucket}
            count={(band) => band.position_count}
            pct={(band) => band.position_pct}
            sum={(band) => band.pnl_post_fee_sum}
          />
        </ChartCard>
      </div>
    </section>
  );
}

/**
 * Lower page section: positions PnL treemap and positions table, hydrated
 * from the heavy positions slice independently of the distribution charts
 * (positions settles last). Shows a pulse placeholder while loading and an
 * amber error box on failure (the distribution section stays visible).
 *
 * @param props - Positions slice state.
 * @returns The positions section element.
 */
function PositionsSection({
  state,
}: {
  state: WalletState["positions"];
}): JSX.Element {
  return state.status === "loading" ? (
    <section className={CARD_CLASSES}>
      <h2 className="text-sm font-semibold text-ink">{POSITIONS_HEADING}</h2>
      <p className="animate-pulse text-sm text-ink-muted">Loading positions…</p>
    </section>
  ) : state.status === "error" ? (
    <section className={CARD_CLASSES}>
      <h2 className="text-sm font-semibold text-ink">{POSITIONS_HEADING}</h2>
      <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
        <p className="font-semibold">Could not load positions</p>
        <p className="mt-1">{state.message}</p>
      </div>
    </section>
  ) : (
    <>
      <WalletTreemapCard positions={state.positions} />
      <WalletPositionsTable positions={state.positions} />
    </>
  );
}

export default WalletDetail;
