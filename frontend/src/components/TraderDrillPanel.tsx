import { useEffect, useState, type JSX } from "react";
import { fetchUserPositionsPnl, fetchUserTotalPnl } from "../lib/api/userPnl";
import {
  formatSignedUsd,
  formatSignedUsdCompact,
  formatUsd,
  formatWalletAddress,
  pnlPostFeeColor,
  truncateMiddle,
} from "../lib/format";
import type { UserPnlRow, UserPositionPnl } from "../types/api/userPnl";

/** Props for the TraderDrillPanel. */
export interface TraderDrillPanelProps {
  /** Wallet address (hex) of the drilled-in trader. */
  trader: string;
  /** Called when the panel should close (close button, Escape). */
  onClose: () => void;
}

/** Aggregate and per-position PnL loaded for one trader. */
interface DrillPayload {
  /** Aggregate PnL row for the trader. */
  total: UserPnlRow;
  /** Per-position PnL rows, post-fee PnL descending (backend order). */
  positions: UserPositionPnl[];
}

/** Possible render states of the drill-in panel. */
type DrillState =
  | { status: "loading" }
  | { status: "loaded"; payload: DrillPayload }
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
 * Drill-in panel for a single trader: fetches the aggregate PnL row and the
 * per-position breakdowns in parallel and shows an aggregate stats row plus
 * a positions table. A 404 from either endpoint (no resolved positions)
 * renders the empty state; Escape and the close button both close the panel.
 *
 * @param props - Trader wallet address and close callback.
 * @returns The drill-in panel element.
 */
export function TraderDrillPanel({
  trader,
  onClose,
}: TraderDrillPanelProps): JSX.Element {
  const [state, setState] = useState<DrillState>({ status: "loading" });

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
  }, [trader]);

  useEffect(() => {
    /**
     * Closes the panel when Escape is pressed anywhere on the page.
     *
     * @param event - DOM keydown event.
     * @returns Nothing; closes the panel as a side effect.
     */
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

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
          {formatSignedUsd(row.pnl_post_fee)}
        </td>
      ),
    },
  ];

  return (
    <figure className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-4 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <figcaption className="flex flex-col gap-1">
          <span className="text-sm font-semibold text-ink">Trader detail</span>
          <span className="text-xs text-ink-muted" title={trader}>
            {formatWalletAddress(trader)}
          </span>
        </figcaption>
        <button
          type="button"
          onClick={onClose}
          className="shrink-0 rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-ink transition-colors duration-200 hover:border-ink-faint focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          Close
        </button>
      </div>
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
