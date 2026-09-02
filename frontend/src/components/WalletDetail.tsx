import { useEffect, useState, type JSX } from "react";
import { fetchUserPositionsPnl, fetchUserTotalPnl } from "../lib/api/userPnl";
import {
  formatSignedUsdCompact,
  formatUsd,
  formatWalletAddress,
  pnlPostFeeColor,
  truncateMiddle,
} from "../lib/format";
import type { UserPnlRow, UserPositionPnl } from "../types/api/userPnl";

/** Props for the WalletDetail island. */
export interface WalletDetailProps {
  /** Wallet address (hex) taken from the `/wallet/[wallet]` route param. */
  wallet: string;
}

/** Aggregate and per-position PnL loaded for one trader. */
interface WalletPayload {
  /** Aggregate PnL row for the trader. */
  total: UserPnlRow;
  /** Per-position PnL rows, post-fee PnL descending (backend order). */
  positions: UserPositionPnl[];
}

/** Possible render states of the wallet detail page. */
type WalletState =
  | { status: "loading" }
  | { status: "loaded"; payload: WalletPayload }
  | { status: "missing" }
  | { status: "error"; message: string };

/** Column definition for the positions table. */
interface PositionColumn {
  /** Uppercase micro-label in the table header. */
  label: string;
  /** Renders one cell of the column for a position row. */
  render: (row: UserPositionPnl) => JSX.Element;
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
 * Page body for the dedicated wallet page: fetches the trader's aggregate
 * PnL row and per-position breakdowns in parallel and shows an aggregate
 * stats row plus a positions table. A 404 from either endpoint (no resolved
 * positions) renders the empty state; any other failure renders the amber
 * error box.
 *
 * @param props - Wallet address from the route param.
 * @returns The wallet detail element.
 */
export function WalletDetail({ wallet }: WalletDetailProps): JSX.Element {
  const [state, setState] = useState<WalletState>({ status: "loading" });
  // The backend queries by lowercased address; the URL segment may be mixed case.
  const trader = wallet.toLowerCase();

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    setState({ status: "loading" });
    Promise.all([
      fetchUserTotalPnl(trader, controller.signal),
      fetchUserPositionsPnl(trader, controller.signal),
    ])
      .then(([total, positions]) => {
        if (cancelled) {
          return;
        }
        if (total === null || positions === null) {
          setState({ status: "missing" });
        } else {
          setState({ status: "loaded", payload: { total, positions } });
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
      label: "Position key",
      render: (row) => (
        <td
          className="max-w-[14rem] px-2 py-2 break-all whitespace-normal text-ink-muted"
          title={row.position_key}
        >
          {truncateMiddle(row.position_key, 12, 8)}
        </td>
      ),
    },
    {
      label: "Token",
      render: (row) => (
        <td
          className="max-w-[10rem] px-2 py-2 break-all whitespace-normal text-ink-muted"
          title={row.token_id}
        >
          {truncateMiddle(row.token_id, 8, 6)}
        </td>
      ),
    },
    {
      label: "Invested",
      render: (row) => (
        <td className="px-2 py-2 text-right text-ink">
          {formatUsd(row.usd_invested)}
        </td>
      ),
    },
    {
      label: "Realized",
      render: (row) => (
        <td className="px-2 py-2 text-right text-ink">
          {formatUsd(row.usd_realized)}
        </td>
      ),
    },
    {
      label: "Payout",
      render: (row) => (
        <td className="px-2 py-2 text-right text-ink">
          {formatUsd(row.usd_on_resolution)}
        </td>
      ),
    },
    {
      label: "Fee",
      render: (row) => (
        <td className="px-2 py-2 text-right text-ink">
          {formatUsd(row.usd_fee)}
        </td>
      ),
    },
    {
      label: "PnL post-fee",
      render: (row) => (
        <td
          className={`px-2 py-2 text-right font-semibold ${pnlPostFeeColor(row.pnl_post_fee)}`}
        >
          {formatSignedUsdCompact(row.pnl_post_fee)}
        </td>
      ),
    },
  ];

  return (
    <figure className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-4 shadow-sm">
      <figcaption className="flex flex-col gap-0.5">
        <span
          className="font-display text-lg font-bold tracking-tight text-ink"
          title={trader}
        >
          {formatWalletAddress(trader)}
        </span>
        <span className="text-xs text-ink-muted">
          Resolved positions, ordered by post-fee PnL
        </span>
      </figcaption>
      {state.status === "loading" ? (
        <p className="animate-pulse text-sm text-ink-muted">
          Loading trader detail…
        </p>
      ) : state.status === "missing" ? (
        <p className="text-sm text-ink-muted">
          No resolved positions for {formatWalletAddress(trader)}.
        </p>
      ) : state.status === "error" ? (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-semibold">Could not load trader detail</p>
          <p className="mt-1">{state.message}</p>
        </div>
      ) : (
        <>
          <dl className="flex flex-wrap gap-x-10 gap-y-3">
            <Stat
              label="PnL"
              value={formatSignedUsdCompact(state.payload.total.pnl)}
            />
            <Stat
              label="PnL post-fee"
              value={formatSignedUsdCompact(state.payload.total.pnl_post_fee)}
            />
            <Stat
              label="Positions"
              value={String(state.payload.total.position_count)}
            />
          </dl>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[44rem] border-collapse text-sm">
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
                      key={row.position_key}
                      className="border-t border-border tabular-nums"
                    >
                      {positionColumns.map((column) => column.render(row))}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </figure>
  );
}

export default WalletDetail;
