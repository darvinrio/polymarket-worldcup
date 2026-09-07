import type { JSX } from "react";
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
  type WalletPosition,
} from "../types/api/walletDetail";
import {
  formatSignedUsdCompact,
  formatUsdCompact,
  pnlPostFeeColor,
} from "../lib/format";

/** Shared card shell, matching ChartCard / TraderRankingTable. */
const CARD_CLASSES =
  "flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-surface p-4 shadow-sm";

/** Header of the positions card, shown above the table. */
export const POSITIONS_HEADING =
  "Resolved positions, ordered by absolute post-fee PnL";

/** Column definition for the positions table. */
interface PositionColumn {
  /** Uppercase micro-label in the table header. */
  label: string;
  /** Renders one cell of the column for a position row. */
  render: (row: WalletPosition) => JSX.Element;
}

/**
 * Sorts positions by absolute post-fee PnL, descending, so the table leads
 * with the largest wins and losses regardless of sign.
 *
 * @param positions - Positions as returned by the API.
 * @returns A new sorted array; the input is not mutated.
 */
function sortByAbsPnlPostFee(
  positions: readonly WalletPosition[],
): WalletPosition[] {
  return [...positions].sort(
    (a, b) => Math.abs(b[PNL_POST_FEE]) - Math.abs(a[PNL_POST_FEE]),
  );
}

/** Props for the WalletPositionsTable card. */
export interface WalletPositionsTableProps {
  /** Resolved positions as returned by the API (sorted for display here). */
  positions: readonly WalletPosition[];
}

/** Columns of the positions table, in display order. */
const POSITION_COLUMNS: readonly PositionColumn[] = [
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

/**
 * Renders the resolved-positions card: a heading, a hint line, and a table
 * of positions sorted by absolute post-fee PnL (descending). Each question
 * cell links to the token's page via its token id. Shown only in the loaded
 * state of the wallet page; loading / missing / error notices stay in
 * `WalletDetail`, which reuses `POSITIONS_HEADING` for those states.
 *
 * @param props - Resolved positions as returned by the API.
 * @returns The positions table card element.
 */
export function WalletPositionsTable({
  positions,
}: WalletPositionsTableProps): JSX.Element {
  /** Rows sorted by absolute post-fee PnL, descending. */
  const rows = sortByAbsPnlPostFee(positions);

  return (
    <section className={CARD_CLASSES}>
      <h2 className="text-sm font-semibold text-ink">{POSITIONS_HEADING}</h2>
      <p className="text-xs text-ink-faint">
        Click a question to open its token page.
      </p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[48rem] border-collapse text-sm">
          <thead>
            <tr className="text-left text-xs font-semibold tracking-wide text-ink-muted uppercase">
              {POSITION_COLUMNS.map((column, index) => (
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
            {rows.length === 0 ? (
              <tr>
                <td
                  className="px-2 py-4 text-sm text-ink-muted"
                  colSpan={POSITION_COLUMNS.length}
                >
                  No resolved positions.
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr
                  key={row[POSITION_KEY]}
                  className="border-t border-border tabular-nums"
                >
                  {POSITION_COLUMNS.map((column) => column.render(row))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default WalletPositionsTable;
