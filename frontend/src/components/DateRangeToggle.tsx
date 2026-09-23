import type { JSX } from "react";

/** Cutoff date (inclusive) for the "recent" history view, as an ISO date string. */
export const HISTORY_CUTOFF_DATE = "2026-06-01";

/** Which slice of history a dashboard renders. */
export type HistoryMode = "recent" | "full";

/** Props for the history-range segmented toggle. */
interface DateRangeToggleProps {
  /** Currently active history mode. */
  mode: HistoryMode;
  /** Change handler invoked with the newly selected mode. */
  onChange: (mode: HistoryMode) => void;
}

/**
 * Filters rows to those on or after {@link HISTORY_CUTOFF_DATE} when the mode
 * is "recent"; otherwise returns the rows unchanged. Compares ISO
 * `metric_date` strings, which sort chronologically.
 *
 * @param rows - Rows carrying an ISO `metric_date` string.
 * @param mode - Which slice of history to keep.
 * @returns The filtered (or untouched) rows.
 */
export function filterByHistoryMode<Row extends { metric_date: string }>(
  rows: readonly Row[],
  mode: HistoryMode,
): readonly Row[] {
  if (mode === "full") {
    return rows;
  }
  return rows.filter((row) => row.metric_date >= HISTORY_CUTOFF_DATE);
}

/**
 * Renders the segmented toggle switching a dashboard between the post-cutoff
 * window and the full available history.
 *
 * @param props - Active mode and change handler.
 * @returns The segmented toggle element.
 */
export function DateRangeToggle({
  mode,
  onChange,
}: DateRangeToggleProps): JSX.Element {
  const options: readonly { value: HistoryMode; label: string }[] = [
    { value: "recent", label: `Since Jun 1 2026` },
    { value: "full", label: "All" },
  ];
  return (
    <div
      role="group"
      aria-label="History range"
      className="inline-flex shrink-0 rounded-lg border border-border p-0.5"
    >
      {options.map((option) => {
        const active = option.value === mode;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={
              "rounded-md px-2.5 py-1 text-xs font-medium transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent " +
              (active ? "bg-ink text-surface" : "text-ink-muted hover:text-ink")
            }
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
