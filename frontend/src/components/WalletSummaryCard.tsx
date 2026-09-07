import type { JSX, ReactNode } from "react";
import { SunburstChart } from "./charts/SunburstChart";
import {
  formatSignedUsdCompact,
  formatUsdCompact,
  pnlPostFeeColor,
} from "../lib/format";
import type { WalletSummary } from "../types/api/walletDetail";

/** Shared card shell, matching ChartCard / TraderRankingTable. */
const CARD_CLASSES =
  "flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-surface p-4 shadow-sm";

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
 * One row of the cashflow table — a flattened view of the cashflow tree
 * (IN/OUT group headings, their children, and indented leaves) plus the
 * "Other" rows that exist only on the WalletSummary row.
 */
interface CashflowTableRow {
  /** Display label, e.g. "Invested" or "Market buys". */
  label: string;
  /** USD notional for the row, or null when the USD cell stays blank. */
  usd: number | null;
  /** Transaction count, or null when the count cell stays blank. */
  count: number | null;
  /** Whether the row is an IN/OUT group heading carrying its half total. */
  heading: boolean;
  /** Whether the row is a leaf indented under Invested / Realized. */
  indent: boolean;
  /** Whether the USD cell uses the signed compact format (PnL rows). */
  signed: boolean;
  /** Tailwind text color class for the USD cell, or null for plain ink. */
  colorClass: string | null;
}

/**
 * Maps a cashflow node's fill color to the table's USD-cell text color:
 * the semantic gain/loss colors (only ever carried by the PnL segment)
 * get their matching text classes; the IN/OUT family colors render plain.
 *
 * @param color - The node's CSS fill color (a `--pm-chart-*` token).
 * @returns The Tailwind text color class, or null for plain ink.
 */
function cashflowRowColorClass(color: string): string | null {
  if (color === GAIN_COLOR) {
    return "text-chart-2";
  }
  if (color === LOSS_COLOR) {
    return "text-chart-1";
  }
  return null;
}

/**
 * Flattens the cashflow tree into cashflow-table rows in the tree's fixed
 * order — the IN heading with its children (Invested's leaves indented),
 * then the OUT block — and appends the "Other" rows (Positions, Transfers,
 * PnL pre-fee) that exist only on the WalletSummary row. Zero-USD nodes
 * keep their table rows even though the chart omits them.
 *
 * @param user - Validated aggregate row for the trader.
 * @param tree - The cashflow tree from {@link buildCashflowTree}.
 * @returns Table rows in display order.
 */
function buildCashflowRows(
  user: WalletSummary,
  tree: readonly CashflowNode[],
): readonly CashflowTableRow[] {
  const rows: CashflowTableRow[] = [];
  for (const half of tree) {
    rows.push({
      label: half.label,
      usd: half.usd,
      count: half.count,
      heading: true,
      indent: false,
      signed: false,
      colorClass: null,
    });
    for (const child of half.children) {
      const colorClass = cashflowRowColorClass(child.color);
      rows.push({
        label: child.label,
        usd: child.usd,
        count: child.count,
        heading: false,
        indent: false,
        signed: colorClass !== null,
        colorClass,
      });
      for (const leaf of child.children) {
        rows.push({
          label: leaf.label,
          usd: leaf.usd,
          count: leaf.count,
          heading: false,
          indent: true,
          signed: false,
          colorClass: null,
        });
      }
    }
  }
  rows.push(
    {
      label: "Positions",
      usd: null,
      count: user.position_count,
      heading: false,
      indent: false,
      signed: false,
      colorClass: null,
    },
    {
      label: "Transfers",
      usd: user.transfer_count_usd,
      count: user.transfer_count,
      heading: false,
      indent: false,
      signed: false,
      colorClass: null,
    },
    {
      label: "PnL pre-fee",
      usd: user.pnl,
      count: null,
      heading: false,
      indent: false,
      signed: true,
      colorClass: null,
    },
  );
  return rows;
}

/**
 * Formats a cashflow row's USD cell: the signed compact form for PnL rows,
 * the plain compact form otherwise, and an em dash for blank cells.
 *
 * @param row - Table row whose USD cell to format.
 * @returns The formatted USD cell value.
 */
function formatCashflowRowUsd(row: CashflowTableRow): string {
  if (row.usd === null) {
    return "–";
  }
  return row.signed
    ? formatSignedUsdCompact(row.usd)
    : formatUsdCompact(row.usd);
}

/**
 * Renders the cashflow table: Label | USD | Count rows for the flattened
 * cashflow tree plus the "Other" rows. Group headings carry their half's
 * totals; leaf rows are indented; blank cells render an em dash; the PnL
 * rows get the semantic gain/loss text color on their USD cell.
 *
 * @param props - Flattened table rows from {@link buildCashflowRows}.
 * @returns The cashflow table element.
 */
function CashflowTable({
  rows,
}: {
  rows: readonly CashflowTableRow[];
}): JSX.Element {
  return (
    <table className="w-full border-collapse text-sm">
      <thead>
        <tr className="text-left text-xs font-semibold tracking-wide text-ink-muted uppercase">
          <th scope="col" className="px-2 py-2 font-semibold">
            Label
          </th>
          <th scope="col" className="px-2 py-2 text-right font-semibold">
            USD
          </th>
          <th scope="col" className="px-2 py-2 text-right font-semibold">
            Count
          </th>
        </tr>
      </thead>
      <tbody className="tabular-nums">
        {rows.map((row) => (
          <tr key={row.label} className="border-t border-border">
            <td
              className={
                row.heading
                  ? "px-2 py-2 text-xs font-semibold tracking-wide text-ink-muted uppercase"
                  : row.indent
                    ? "py-2 pr-2 pl-6 text-ink"
                    : "px-2 py-2 text-ink"
              }
            >
              {row.label}
            </td>
            <td
              className={
                row.heading
                  ? "px-2 py-2 text-right text-xs font-semibold text-ink-muted"
                  : `px-2 py-2 text-right ${row.colorClass ?? "text-ink"}`
              }
            >
              {formatCashflowRowUsd(row)}
            </td>
            <td
              className={
                row.heading
                  ? "px-2 py-2 text-right text-xs font-semibold text-ink-muted"
                  : "px-2 py-2 text-right text-ink"
              }
            >
              {row.count === null ? "–" : String(row.count)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/**
 * The wallet summary card: one grid holding the cashflow table and the
 * IN/OUT sunburst, both driven by a single cashflow tree — sunburst on
 * top and table below under lg, table left / sunburst right at lg+.
 * The previous grouped stat rows stay visible below the grid until the
 * theme-polish task removes them.
 *
 * @param props - The trader's validated aggregate row.
 * @returns The summary card element.
 */
export function CashflowSummaryCard({
  user,
}: {
  user: WalletSummary;
}): JSX.Element {
  const tree = buildCashflowTree(user);
  return (
    <section className={CARD_CLASSES}>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-4">
        <div className="order-2 min-w-0 lg:order-1">
          <CashflowTable rows={buildCashflowRows(user, tree)} />
        </div>
        <div className="order-1 min-w-0 lg:order-2">
          <SunburstChart
            data={tree}
            label={(node) => node.label}
            usd={(node) => node.usd}
            count={(node) => node.count}
            color={(node) => node.color}
            childNodes={(node) => node.children}
            centerValue={formatSignedUsdCompact(user.pnl_post_fee)}
            centerColor={pnlPostFeeColor(user.pnl_post_fee)}
            centerLabel="PnL post-fee"
            height={280}
          />
        </div>
      </div>
      <div className="flex flex-col gap-5">
        {buildSummaryGroups(user).map((group) => (
          <StatGroup key={group.label} label={group.label}>
            {group.stats.map((stat) => (
              <Stat key={stat.label} label={stat.label} value={stat.value} />
            ))}
          </StatGroup>
        ))}
      </div>
    </section>
  );
}

export default CashflowSummaryCard;
