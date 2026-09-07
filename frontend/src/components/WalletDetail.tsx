import { useEffect, useRef, useState, type JSX, type ReactNode } from "react";
import type { ImageMetadata } from "astro";
import etherscanDark from "../assets/logos/etherscan-dark.svg";
import etherscanLight from "../assets/logos/etherscan-light.svg";
import polymarketDark from "../assets/logos/polymarket-dark.svg";
import polymarketLight from "../assets/logos/polymarket-light.svg";
import { fetchWalletDetail } from "../lib/api/walletDetail";
import {
  fetchWalletPositionBuckets,
  fetchWalletPositionPie,
} from "../lib/api/walletPosition";
import { ChartCard } from "./charts/ChartCard";
import { BucketHistogramChart } from "./charts/BucketHistogramChart";
import { PieChart, pieSliceColor } from "./charts/PieChart";
import { SunburstChart } from "./charts/SunburstChart";
import type {
  WalletPositionBucket,
  WalletPositionPie,
} from "../types/api/walletPosition";
import {
  PNL_POST_FEE,
  POSITION_KEY,
  QUESTION,
  TOKEN_ID,
  TOKEN_OUTCOME,
  USD_FEE,
  USD_INVESTED,
  USD_ON_RESOLUTION,
  USD_REALIZED,
  type WalletDetailPayload,
  type WalletPosition,
  type WalletSummary,
} from "../types/api/walletDetail";
import {
  formatSignedUsdCompact,
  formatUsdCompact,
  pnlPostFeeColor,
} from "../lib/format";

/** Shared card shell, matching ChartCard / TraderRankingTable. */
const CARD_CLASSES =
  "flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-surface p-4 shadow-sm";

/** Header of the positions card, shown above the table (or its state notice). */
const POSITIONS_HEADING = "Resolved positions, ordered by post-fee PnL";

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

/** Props for the WalletDetail island. */
export interface WalletDetailProps {
  /** Wallet address (hex) taken from the `/wallet/[wallet]` route param. */
  wallet: string;
}

/** Possible render states of the wallet detail page. */
type WalletState =
  | { status: "loading" }
  | {
      status: "loaded";
      payload: WalletDetailPayload;
      buckets: WalletPositionBucket[];
      pie: WalletPositionPie[];
    }
  | { status: "missing" }
  | { status: "error"; message: string };

/** Column definition for the positions table. */
interface PositionColumn {
  /** Uppercase micro-label in the table header. */
  label: string;
  /** Renders one cell of the column for a position row. */
  render: (row: WalletPosition) => JSX.Element;
}

/** One preformatted stat in the aggregate summary card. */
interface SummaryStat {
  /** Uppercase micro-label of the stat. */
  label: string;
  /** Preformatted value (signed/unsigned currency or a count). */
  value: string;
}

/** One labeled cluster of stats in the aggregate summary card. */
interface SummaryStatGroup {
  /** Uppercase micro-label heading of the group. */
  label: string;
  /** Stats of the group, in display order. */
  stats: readonly SummaryStat[];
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
 * Renders one aggregate stat: an uppercase micro-label over a tabular,
 * prominent value.
 *
 * @param label - Stat name, e.g. "PnL post-fee".
 * @param value - Preformatted stat value.
 * @returns The stat element.
 */
function Stat({ label, value }: { label: string; value: string }): JSX.Element {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs font-semibold tracking-wide text-ink-muted uppercase">
        {label}
      </dt>
      <dd className="text-lg font-semibold text-ink tabular-nums">{value}</dd>
    </div>
  );
}

/**
 * Renders one labeled cluster of aggregate stats: an uppercase micro-label
 * heading over a wrapping row of {@link Stat} definition terms.
 *
 * @param props - Group heading and the Stat children to render.
 * @returns The stat group element.
 */
function StatGroup({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}): JSX.Element {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <span className="text-xs font-semibold tracking-wide text-ink-muted uppercase">
        {label}
      </span>
      <dl className="flex flex-wrap gap-x-10 gap-y-3">{children}</dl>
    </div>
  );
}

/**
 * Builds the grouped summary stats shown in the aggregate card from the
 * trader's WalletSummary row. USD notionals use the compact form via
 * `formatUsdCompact`; PnL fields use the compact signed form; counts render
 * as plain integers.
 *
 * @param user - Validated aggregate row for the trader.
 * @returns Stat groups in display order: PnL & flows, trading activity,
 *   corporate actions.
 */
function buildSummaryGroups(user: WalletSummary): readonly SummaryStatGroup[] {
  return [
    {
      label: "PnL & flows",
      stats: [
        { label: "PnL", value: formatSignedUsdCompact(user.pnl) },
        {
          label: "PnL post-fee",
          value: formatSignedUsdCompact(user.pnl_post_fee),
        },
        { label: "Positions", value: String(user.position_count) },
        { label: "Invested", value: formatUsdCompact(user.usd_invested) },
        { label: "Realized", value: formatUsdCompact(user.usd_realized) },
        { label: "Payout", value: formatUsdCompact(user.usd_on_resolution) },
        { label: "Fees", value: formatUsdCompact(user.usd_fee) },
      ],
    },
    {
      label: "Trading activity",
      stats: [
        { label: "Market buys", value: String(user.buy_market_fills) },
        {
          label: "Market buys USD",
          value: formatUsdCompact(user.buy_market_fills_usd),
        },
        { label: "Market sells", value: String(user.sell_market_fills) },
        {
          label: "Market sells USD",
          value: formatUsdCompact(user.sell_market_fills_usd),
        },
        { label: "Limit buys", value: String(user.buy_limit_fills) },
        {
          label: "Limit buys USD",
          value: formatUsdCompact(user.buy_limit_fills_usd),
        },
        { label: "Limit sells", value: String(user.sell_limit_fills) },
        {
          label: "Limit sells USD",
          value: formatUsdCompact(user.sell_limit_fills_usd),
        },
      ],
    },
    {
      label: "Corporate actions",
      stats: [
        { label: "Splits", value: String(user.split_count) },
        { label: "Splits USD", value: formatUsdCompact(user.split_count_usd) },
        { label: "Merges", value: String(user.merge_count) },
        { label: "Merges USD", value: formatUsdCompact(user.merge_count_usd) },
        { label: "Converts", value: String(user.convert_count) },
        {
          label: "Converts USD",
          value: formatUsdCompact(user.convert_count_usd),
        },
        { label: "Transfers", value: String(user.transfer_count) },
        {
          label: "Transfers USD",
          value: formatUsdCompact(user.transfer_count_usd),
        },
      ],
    },
  ];
}

/** Semantic fill colors for the cashflow tree, from the shared chart palette. */
const CASHFLOW_IN_COLOR = "var(--pm-chart-3)";
const CASHFLOW_OUT_COLOR = "var(--pm-chart-4)";
const GAIN_COLOR = "var(--pm-chart-2)";
const LOSS_COLOR = "var(--pm-chart-1)";

/**
 * One node of the wallet cashflow tree — the single source of truth feeding
 * both the sunburst chart and the cashflow table.
 */
interface CashflowNode {
  /** Display label, e.g. "Invested" or "Market buys". */
  label: string;
  /** USD notional sizing the node's arc; parents carry their subtotal. */
  usd: number;
  /** Transaction count, or null when the node has none (Fee, Payout, PnL). */
  count: number | null;
  /** CSS fill color (a `--pm-chart-*` token reference). */
  color: string;
  /** Child nodes in fixed display order; empty for leaves. */
  children: readonly CashflowNode[];
}

/**
 * Sums the non-null counts of the given nodes; null when none of the nodes
 * carries a count.
 *
 * @param nodes - Nodes whose counts to aggregate.
 * @returns Aggregate count, or null when no node has one.
 */
function sumNodeCounts(nodes: readonly CashflowNode[]): number | null {
  let total: number | null = null;
  for (const node of nodes) {
    if (node.count !== null) {
      total = (total ?? 0) + node.count;
    }
  }
  return total;
}

/**
 * Builds the IN/OUT cashflow tree from the trader's WalletSummary row — the
 * single source of truth feeding both the sunburst chart and the cashflow
 * table. Warehouse USD identities make the halves balance exactly
 * (invested + fee + pnl_post_fee = realized + payout), so a post-fee gain
 * appends a green PnL segment to IN and a loss a red one to OUT (zero PnL
 * adds none), keeping both halves at 50% of the inner ring. Zero-USD nodes
 * stay in the tree for the table; the chart hides them itself.
 *
 * @param user - Validated aggregate row for the trader.
 * @returns The two half nodes (IN, OUT) with their child trees, in fixed
 *   display order.
 */
function buildCashflowTree(user: WalletSummary): readonly CashflowNode[] {
  const pnl = user.pnl_post_fee;

  const inChildren: CashflowNode[] = [
    {
      label: "Invested",
      usd: user.usd_invested,
      count: user.split_count + user.buy_market_fills + user.buy_limit_fills,
      color: CASHFLOW_IN_COLOR,
      children: [
        {
          label: "Splits",
          usd: user.split_count_usd,
          count: user.split_count,
          color: CASHFLOW_IN_COLOR,
          children: [],
        },
        {
          label: "Market buys",
          usd: user.buy_market_fills_usd,
          count: user.buy_market_fills,
          color: CASHFLOW_IN_COLOR,
          children: [],
        },
        {
          label: "Limit buys",
          usd: user.buy_limit_fills_usd,
          count: user.buy_limit_fills,
          color: CASHFLOW_IN_COLOR,
          children: [],
        },
      ],
    },
    {
      label: "Fee",
      usd: user.usd_fee,
      count: null,
      color: CASHFLOW_IN_COLOR,
      children: [],
    },
  ];
  if (pnl > 0) {
    inChildren.push({
      label: "PnL post-fee",
      usd: pnl,
      count: null,
      color: GAIN_COLOR,
      children: [],
    });
  }

  const outChildren: CashflowNode[] = [
    {
      label: "Realized",
      usd: user.usd_realized,
      count:
        user.merge_count +
        user.sell_market_fills +
        user.sell_limit_fills +
        user.convert_count,
      color: CASHFLOW_OUT_COLOR,
      children: [
        {
          label: "Merges",
          usd: user.merge_count_usd,
          count: user.merge_count,
          color: CASHFLOW_OUT_COLOR,
          children: [],
        },
        {
          label: "Market sells",
          usd: user.sell_market_fills_usd,
          count: user.sell_market_fills,
          color: CASHFLOW_OUT_COLOR,
          children: [],
        },
        {
          label: "Limit sells",
          usd: user.sell_limit_fills_usd,
          count: user.sell_limit_fills,
          color: CASHFLOW_OUT_COLOR,
          children: [],
        },
        {
          label: "Converts",
          usd: user.convert_count_usd,
          count: user.convert_count,
          color: CASHFLOW_OUT_COLOR,
          children: [],
        },
      ],
    },
    {
      label: "Payout",
      usd: user.usd_on_resolution,
      count: null,
      color: CASHFLOW_OUT_COLOR,
      children: [],
    },
  ];
  if (pnl < 0) {
    outChildren.push({
      label: "PnL post-fee",
      usd: Math.abs(pnl),
      count: null,
      color: LOSS_COLOR,
      children: [],
    });
  }

  return [
    {
      label: "IN",
      usd: user.usd_invested + user.usd_fee + (pnl > 0 ? pnl : 0),
      count: sumNodeCounts(inChildren),
      color: CASHFLOW_IN_COLOR,
      children: inChildren,
    },
    {
      label: "OUT",
      usd:
        user.usd_realized +
        user.usd_on_resolution +
        (pnl < 0 ? Math.abs(pnl) : 0),
      count: sumNodeCounts(outChildren),
      color: CASHFLOW_OUT_COLOR,
      children: outChildren,
    },
  ];
}

/**
 * Page body for the dedicated wallet page: fetches the trader's combined
 * aggregate row and per-position tuples together with the per-position PnL
 * buckets and pie bands in parallel and shows a grouped aggregate summary
 * (PnL & flows, trading activity, corporate actions), a position
 * distribution section (histogram + pie), and a positions table. A
 * 404 from the detail endpoint (no resolved positions) renders the empty
 * state; any other failure renders the amber error box.
 *
 * @param props - Wallet address from the route param.
 * @returns The wallet detail element.
 */
export function WalletDetail({ wallet }: WalletDetailProps): JSX.Element {
  const [state, setState] = useState<WalletState>({ status: "loading" });
  const [copied, setCopied] = useState(false);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // The backend queries by lowercased address; the URL segment may be mixed case.
  const trader = wallet.toLowerCase();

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
    setState({ status: "loading" });
    Promise.all([
      fetchWalletDetail(trader, controller.signal),
      fetchWalletPositionBuckets(trader, controller.signal),
      fetchWalletPositionPie(trader, controller.signal),
    ])
      .then(([payload, buckets, pie]) => {
        if (cancelled) {
          return;
        }
        if (payload === null) {
          setState({ status: "missing" });
        } else {
          setState({ status: "loaded", payload, buckets, pie });
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setState({
            status: "error",
            message:
              error instanceof Error
                ? error.message
                : "Failed to load trader detail.",
          });
        }
      });
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [wallet]);

  /** Columns of the positions table, in display order. */
  const positionColumns: readonly PositionColumn[] = [
    {
      label: "Question",
      render: (row) => (
        <td className="max-w-[24rem] px-2 py-2 whitespace-normal">
          <a
            href={`/token/${row[TOKEN_ID]}`}
            title={row[TOKEN_ID]}
            className="break-all text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            {row[QUESTION]}
          </a>
        </td>
      ),
    },
    {
      label: "Token outcome",
      render: (row) => (
        <td className="px-2 py-2 whitespace-normal text-ink">
          {row[TOKEN_OUTCOME]}
        </td>
      ),
    },
    {
      label: "Invested",
      render: (row) => (
        <td className="px-2 py-2 text-right text-ink">
          {formatUsdCompact(row[USD_INVESTED])}
        </td>
      ),
    },
    {
      label: "Realized",
      render: (row) => (
        <td className="px-2 py-2 text-right text-ink">
          {formatUsdCompact(row[USD_REALIZED])}
        </td>
      ),
    },
    {
      label: "Payout",
      render: (row) => (
        <td className="px-2 py-2 text-right text-ink">
          {formatUsdCompact(row[USD_ON_RESOLUTION])}
        </td>
      ),
    },
    {
      label: "Fee",
      render: (row) => (
        <td className="px-2 py-2 text-right text-ink">
          {formatUsdCompact(row[USD_FEE])}
        </td>
      ),
    },
    {
      label: "PnL post-fee",
      render: (row) => (
        <td
          className={`px-2 py-2 text-right font-semibold ${pnlPostFeeColor(row[PNL_POST_FEE])}`}
        >
          {formatSignedUsdCompact(row[PNL_POST_FEE])}
        </td>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <section className={CARD_CLASSES}>
        <span className="text-xs font-semibold tracking-wide text-ink-muted uppercase">
          Wallet address
        </span>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <span className="font-mono text-sm break-all text-ink">{trader}</span>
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
      {state.status === "loading" ? (
        <>
          <section className={CARD_CLASSES}>
            <p className="animate-pulse text-sm text-ink-muted">
              Loading stats…
            </p>
          </section>
          <section className={CARD_CLASSES}>
            <h2 className="text-sm font-semibold text-ink">
              {POSITIONS_HEADING}
            </h2>
            <p className="animate-pulse text-sm text-ink-muted">
              Loading positions…
            </p>
          </section>
        </>
      ) : state.status === "missing" ? (
        <section className={CARD_CLASSES}>
          <h2 className="text-sm font-semibold text-ink">
            {POSITIONS_HEADING}
          </h2>
          <p className="text-sm text-ink-muted">
            No resolved positions for {trader}.
          </p>
        </section>
      ) : state.status === "error" ? (
        <section className={CARD_CLASSES}>
          <h2 className="text-sm font-semibold text-ink">
            {POSITIONS_HEADING}
          </h2>
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
            <p className="font-semibold">Could not load trader detail</p>
            <p className="mt-1">{state.message}</p>
          </div>
        </section>
      ) : (
        <>
          <section className={CARD_CLASSES}>
            <SunburstChart
              data={buildCashflowTree(state.payload.user)}
              label={(node) => node.label}
              usd={(node) => node.usd}
              count={(node) => node.count}
              color={(node) => node.color}
              childNodes={(node) => node.children}
              centerValue={formatSignedUsdCompact(
                state.payload.user.pnl_post_fee,
              )}
              centerColor={pnlPostFeeColor(state.payload.user.pnl_post_fee)}
              centerLabel="PnL post-fee"
              height={280}
            />
            <div className="flex flex-col gap-5">
              {buildSummaryGroups(state.payload.user).map((group) => (
                <StatGroup key={group.label} label={group.label}>
                  {group.stats.map((stat) => (
                    <Stat
                      key={stat.label}
                      label={stat.label}
                      value={stat.value}
                    />
                  ))}
                </StatGroup>
              ))}
            </div>
          </section>
          {state.buckets.length > 0 || state.pie.length > 0 ? (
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
          ) : null}
          <section className={CARD_CLASSES}>
            <h2 className="text-sm font-semibold text-ink">
              {POSITIONS_HEADING}
            </h2>
            <p className="text-xs text-ink-faint">
              Click a question to open its token page.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[48rem] border-collapse text-sm">
                <thead>
                  <tr className="text-left text-xs font-semibold tracking-wide text-ink-muted uppercase">
                    {positionColumns.map((column, index) => (
                      <th
                        key={column.label}
                        scope="col"
                        className={
                          index >= 2
                            ? "px-2 py-2 text-right font-semibold"
                            : "px-2 py-2 font-semibold"
                        }
                      >
                        {column.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {state.payload.positions.length === 0 ? (
                    <tr>
                      <td
                        className="px-2 py-4 text-sm text-ink-muted"
                        colSpan={positionColumns.length}
                      >
                        No resolved positions.
                      </td>
                    </tr>
                  ) : (
                    state.payload.positions.map((row) => (
                      <tr
                        key={row[POSITION_KEY]}
                        className="border-t border-border tabular-nums"
                      >
                        {positionColumns.map((column) => column.render(row))}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}

export default WalletDetail;
