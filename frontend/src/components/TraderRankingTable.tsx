import type { JSX } from "react";
import {
  formatSignedUsdCompact,
  formatWalletAddress,
  pnlPostFeeColor,
} from "../lib/format";
import type { WalletPnlRow } from "../types/api/walletPnl";

/** Props for the TraderRankingTable card. */
export interface TraderRankingTableProps {
  /** Card title, e.g. "Top 10 wallets". */
  title: string;
  /** Optional one-line explanation under the title. */
  description?: string;
  /** Rows to render, already sorted in display order by the caller. */
  traders: readonly WalletPnlRow[];
}

/**
 * Renders one trader ranking as a card with a table of rank, truncated
 * wallet, pre-fee PnL, post-fee PnL, and position count. Each row links to
 * the trader's wallet page via a native anchor stretched across the row
 * (full wallet address exposed via the anchor `title`); keyboard access
 * comes from the link itself (Tab + Enter).
 *
 * @param props - Title, optional description, and ordered rows.
 * @returns The ranking table card element.
 */
export function TraderRankingTable({
  title,
  description,
  traders,
}: TraderRankingTableProps): JSX.Element {
  return (
    <figure className="flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-surface p-4 shadow-sm">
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
                return (
                  <tr
                    key={row.trader}
                    className="relative border-t border-border tabular-nums transition-colors duration-150 hover:bg-page"
                  >
                    <td className="px-2 py-2 text-ink-faint">{index + 1}</td>
                    <td className="px-2 py-2 font-medium whitespace-nowrap text-ink">
                      <a
                        href={`/wallet/${row.trader}`}
                        title={row.trader}
                        className="after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                      >
                        {formatWalletAddress(row.trader)}
                      </a>
                    </td>
                    <td className="px-2 py-2 text-right text-ink-muted">
                      {formatSignedUsdCompact(row.pnl)}
                    </td>
                    <td
                      className={`px-2 py-2 text-right font-semibold ${pnlPostFeeColor(row.pnl_post_fee)}`}
                    >
                      {formatSignedUsdCompact(row.pnl_post_fee)}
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
