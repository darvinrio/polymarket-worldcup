import type { KeyboardEvent, JSX } from "react";
import { formatSignedUsd, formatWalletAddress } from "../lib/format";
import type { UserPnlRow } from "../types/api/userPnl";

/** Props for the TraderRankingTable card. */
export interface TraderRankingTableProps {
  /** Card title, e.g. "Top 10 wallets". */
  title: string;
  /** Optional one-line explanation under the title. */
  description?: string;
  /** Rows to render, already sorted in display order by the caller. */
  traders: readonly UserPnlRow[];
  /** Wallet address of the currently drilled-in trader, if any. */
  selectedTrader?: string | null;
  /** Called with the full wallet address when a row is activated. */
  onSelectTrader?: (trader: string) => void;
}

/**
 * Picks the semantic text color for a post-fee PnL cell: green for gains,
 * red for losses, plain ink for zero (DESIGN.md §2.3 — semantic colors are
 * reserved for flagging, so they appear in this cell only).
 *
 * @param value - Post-fee PnL amount in USD.
 * @returns The Tailwind text color class for the cell.
 */
function pnlPostFeeColor(value: number): string {
  if (value > 0) {
    return "text-green-600";
  }
  if (value < 0) {
    return "text-red-600";
  }
  return "text-ink";
}

/**
 * Renders one trader ranking as a card with a table of rank, truncated
 * wallet, pre-fee PnL, post-fee PnL, and position count. Rows are clickable
 * when `onSelectTrader` is provided; the selected row is highlighted and the
 * full wallet address is exposed via the cell `title`.
 *
 * @param props - Title, optional description, ordered rows, selection state, and row activation callback.
 * @returns The ranking table card element.
 */
export function TraderRankingTable({
  title,
  description,
  traders,
  selectedTrader = null,
  onSelectTrader,
}: TraderRankingTableProps): JSX.Element {
  /**
   * Activates a row via keyboard (Enter or Space), mirroring the click
   * behaviour so the table stays keyboard accessible.
   *
   * @param event - Keyboard event on the row.
   * @param trader - Full wallet address of the row's trader.
   * @returns Nothing; activates the row as a side effect.
   */
  const handleRowKeyDown = (
    event: KeyboardEvent<HTMLTableRowElement>,
    trader: string,
  ): void => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onSelectTrader?.(trader);
    }
  };

  return (
    <figure className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4 shadow-sm">
      <figcaption className="flex flex-col gap-1">
        <span className="text-sm font-semibold text-ink">{title}</span>
        {description ? (
          <span className="text-xs text-ink-muted">{description}</span>
        ) : null}
      </figcaption>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[26rem] border-collapse text-sm">
          <thead>
            <tr className="text-left text-xs font-semibold tracking-wide text-ink-muted uppercase">
              <th scope="col" className="px-2 py-2 font-semibold">
                Rank
              </th>
              <th scope="col" className="px-2 py-2 font-semibold">
                Wallet
              </th>
              <th scope="col" className="px-2 py-2 text-right font-semibold">
                PnL
              </th>
              <th scope="col" className="px-2 py-2 text-right font-semibold">
                PnL post-fee
              </th>
              <th scope="col" className="px-2 py-2 text-right font-semibold">
                Positions
              </th>
            </tr>
          </thead>
          <tbody>
            {traders.length === 0 ? (
              <tr>
                <td className="px-2 py-4 text-sm text-ink-muted" colSpan={5}>
                  No traders to rank.
                </td>
              </tr>
            ) : (
              traders.map((row, index) => {
                const isSelected = row.trader === selectedTrader;
                const selectable = onSelectTrader !== undefined;
                return (
                  <tr
                    key={row.trader}
                    tabIndex={selectable ? 0 : undefined}
                    onClick={
                      selectable
                        ? () => onSelectTrader?.(row.trader)
                        : undefined
                    }
                    onKeyDown={
                      selectable
                        ? (event) => handleRowKeyDown(event, row.trader)
                        : undefined
                    }
                    className={[
                      "border-t border-border tabular-nums transition-colors duration-150",
                      selectable
                        ? "cursor-pointer hover:bg-page focus-visible:bg-page focus-visible:outline-hidden"
                        : "",
                      isSelected ? "bg-accent-soft" : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                  >
                    <td className="px-2 py-2 text-ink-faint">{index + 1}</td>
                    <td
                      className="px-2 py-2 font-medium text-ink"
                      title={row.trader}
                    >
                      {formatWalletAddress(row.trader)}
                    </td>
                    <td className="px-2 py-2 text-right text-ink-muted">
                      {formatSignedUsd(row.pnl)}
                    </td>
                    <td
                      className={`px-2 py-2 text-right font-semibold ${pnlPostFeeColor(row.pnl_post_fee)}`}
                    >
                      {formatSignedUsd(row.pnl_post_fee)}
                    </td>
                    <td className="px-2 py-2 text-right text-ink">
                      {row.position_count}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </figure>
  );
}
