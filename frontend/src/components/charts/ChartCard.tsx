import type { JSX, ReactNode } from "react";

/** Props for the ChartCard shell. */
export interface ChartCardProps {
  /** Card title. */
  title: string;
  /** Optional one-line explanation of the chart encodings. */
  description?: string;
  /** Chart content, expected to be a TimeSeriesChart. */
  children: ReactNode;
}

/**
 * Renders a titled card shell around a chart, keeping a consistent
 * dashboard look and separating chrome from chart code.
 *
 * @param props - Title, optional description, and chart children.
 * @returns The chart card element.
 */
export function ChartCard({
  title,
  description,
  children,
}: ChartCardProps): JSX.Element {
  return (
    <figure className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4 shadow-sm">
      <figcaption className="flex flex-col gap-0.5">
        <span className="text-sm font-semibold text-ink">{title}</span>
        {description ? (
          <span className="text-xs text-ink-muted">{description}</span>
        ) : null}
      </figcaption>
      <div>{children}</div>
    </figure>
  );
}
