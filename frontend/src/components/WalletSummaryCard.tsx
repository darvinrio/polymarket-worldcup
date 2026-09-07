import type { JSX } from "react";
import { SunburstChart } from "./charts/SunburstChart";
import type { ChartLegendItem } from "./charts/ChartCard";
import {
  formatSignedUsdCompact,
  formatUsdCompact,
  pnlPostFeeColor,
} from "../lib/format";
import type { WalletSummary } from "../types/api/walletDetail";

/** Shared card shell, matching ChartCard / TraderRankingTable. */
const CARD_CLASSES =
  "flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-surface p-4 shadow-sm";

/** Semantic fill colors for the cashflow tree, from the shared chart palette. */
const CASHFLOW_IN_COLOR = "var(--pm-chart-3)";
const CASHFLOW_OUT_COLOR = "var(--pm-chart-4)";
const GAIN_COLOR = "var(--pm-chart-2)";
const LOSS_COLOR = "var(--pm-chart-1)";
const FEE_COLOR = "var(--pm-chart-5)";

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
  /** Marks Fee / PnL nodes that must stay labeled even when their arc is small. */
  alwaysLabel?: boolean;
  /**
   * Marks Fee / PnL nodes the cashflow table relocates to the bottom section
   * (after the "Other" rows) instead of listing inside their IN/OUT block;
   * the sunburst chart ignores this.
   */
  tableBottom?: boolean;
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
      color: FEE_COLOR,
      children: [],
      alwaysLabel: true,
      tableBottom: true,
    },
  ];
  if (pnl > 0) {
    inChildren.push({
      label: "PnL post-fee",
      usd: pnl,
      count: null,
      color: GAIN_COLOR,
      children: [],
      alwaysLabel: true,
      tableBottom: true,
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
      alwaysLabel: true,
      tableBottom: true,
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
 * Flattens the cashflow tree into cashflow-table rows — the IN heading with
 * its children (Invested's leaves indented), then the OUT block, then the
 * "Other" rows (Positions, Transfers, PnL pre-fee) that exist only on the
 * WalletSummary row, and finally the `tableBottom` nodes (Fee, PnL
 * post-fee) as the last rows of the table. Zero-USD nodes keep their table
 * rows even though the chart omits them.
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
  const bottomRows: CashflowTableRow[] = [];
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
      const row: CashflowTableRow = {
        label: child.label,
        usd: child.usd,
        count: child.count,
        heading: false,
        indent: false,
        signed: colorClass !== null,
        colorClass,
      };
      if (child.tableBottom === true) {
        bottomRows.push(row);
        continue;
      }
      rows.push(row);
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
    ...bottomRows,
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
 * cashflow tree plus the "Other" rows, styled to the positions-table
 * conventions. Group headings carry their half's totals and get extra top
 * spacing between the IN and OUT blocks; leaf rows are indented; blank
 * cells render a faint em dash (the placeholder token); PnL rows are
 * semibold with the semantic gain/loss text color on their USD cell.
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
        {rows.map((row, index) => {
          const groupBreak = row.heading && index > 0 ? "pt-3" : "";
          const labelClass = row.heading
            ? `px-2 py-2 ${groupBreak} text-xs font-semibold tracking-wide text-ink-muted uppercase`
            : row.indent
              ? "py-2 pr-2 pl-6 text-ink"
              : "px-2 py-2 text-ink";
          const usdClass = row.heading
            ? `px-2 py-2 ${groupBreak} text-right text-xs font-semibold text-ink-muted`
            : row.usd === null
              ? "px-2 py-2 text-right text-ink-faint"
              : `px-2 py-2 text-right ${row.signed ? "font-semibold " : ""}${row.colorClass ?? "text-ink"}`;
          const countClass = row.heading
            ? `px-2 py-2 ${groupBreak} text-right text-xs font-semibold text-ink-muted`
            : row.count === null
              ? "px-2 py-2 text-right text-ink-faint"
              : "px-2 py-2 text-right text-ink";
          return (
            <tr key={row.label} className="border-t border-border">
              <td className={labelClass}>{row.label}</td>
              <td className={usdClass}>{formatCashflowRowUsd(row)}</td>
              <td className={countClass}>
                {row.count === null ? "–" : String(row.count)}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/**
 * Builds the sunburst legend entries: the four named cashflow quantities —
 * Invested, Realized, Fee, and the post-fee PnL — with their chart colors.
 * The PnL entry follows the side-switch rule (green on gain, red on loss)
 * and is omitted for exactly-zero PnL, mirroring the chart's no-PnL-segment
 * rule; Payout is intentionally excluded.
 *
 * @param pnl - The trader's post-fee PnL.
 * @returns Legend entries in display order.
 */
function buildSunburstLegend(pnl: number): readonly ChartLegendItem[] {
  const items: ChartLegendItem[] = [
    { label: "Invested", color: CASHFLOW_IN_COLOR },
    { label: "Realized", color: CASHFLOW_OUT_COLOR },
    { label: "Fee", color: FEE_COLOR },
  ];
  if (pnl > 0) {
    items.push({ label: "PnL post-fee", color: GAIN_COLOR });
  } else if (pnl < 0) {
    items.push({ label: "PnL post-fee", color: LOSS_COLOR });
  }
  return items;
}

/**
 * Renders the sunburst legend beneath the chart: a wrapping row of small
 * color swatches with muted labels, matching the ChartCard legend styling.
 *
 * @param props - Legend entries from {@link buildSunburstLegend}.
 * @returns The legend element.
 */
function SunburstLegend({
  items,
}: {
  items: readonly ChartLegendItem[];
}): JSX.Element {
  return (
    <ul className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
      {items.map((item) => (
        <li
          key={item.label}
          className="flex items-center gap-1.5 text-xs text-ink-muted"
        >
          <span
            aria-hidden="true"
            className="inline-block h-2.5 w-2.5 rounded-sm"
            style={{ backgroundColor: item.color }}
          />
          {item.label}
        </li>
      ))}
    </ul>
  );
}

/**
 * The wallet summary card: one grid holding the cashflow table and the
 * IN/OUT sunburst with its legend, both driven by a single cashflow tree —
 * sunburst on top and table below under lg, table left / sunburst right in
 * equal halves at lg+, where the chart stretches to the table's row height.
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
      <header className="flex flex-col gap-1">
        <h2 className="text-sm font-semibold text-ink">
          Wallet Trading Summary
        </h2>
        <p className="text-xs text-ink-muted">
          Transfers are valued at $0. USD Invested is volume invested, not the
          starting capital of the wallet.
        </p>
      </header>
      <div className="grid gap-6 lg:grid-cols-2 lg:gap-4">
        <div className="order-2 min-w-0 lg:order-1">
          <CashflowTable rows={buildCashflowRows(user, tree)} />
        </div>
        <div className="order-1 flex min-w-0 flex-col gap-2 lg:order-2">
          <div className="min-h-0 min-w-0 flex-1">
            <SunburstChart
              data={tree}
              label={(node) => node.label}
              usd={(node) => node.usd}
              color={(node) => node.color}
              childNodes={(node) => node.children}
              requireLabel={(node) => node.alwaysLabel === true}
              centerValue={formatSignedUsdCompact(user.pnl_post_fee)}
              centerColor={pnlPostFeeColor(user.pnl_post_fee)}
              centerLabel="PnL post-fee"
            />
          </div>
          <SunburstLegend items={buildSunburstLegend(user.pnl_post_fee)} />
        </div>
      </div>
    </section>
  );
}

export default CashflowSummaryCard;
