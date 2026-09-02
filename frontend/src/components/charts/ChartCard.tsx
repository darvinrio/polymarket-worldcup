import type { JSX, ReactNode } from "react";

/** One legend entry: a colored swatch and its series label. */
export interface ChartLegendItem {
  /** Series label shown next to the swatch. */
  label: string;
  /** Swatch color, matching the series color. */
  color: string;
}

/** Props for the ChartCard shell. */
export interface ChartCardProps {
  /** Card title. */
  title: string;
  /** Optional one-line explanation of the chart encodings. */
  description?: string;
  /** Optional series legend rendered under the description. */
  legend?: readonly ChartLegendItem[];
  /** Chart content, expected to be a TimeSeriesChart. */
  children: ReactNode;
  /** Extra classes for the card, e.g. `h-full` to fill a grid cell. */
  className?: string;
}

/**
 * Renders a titled card shell around a chart, keeping a consistent
 * dashboard look and separating chrome from chart code. The chart area
 * grows to absorb any extra card height so side-by-side cards can be
 * stretched to equal height by the caller.
 *
 * @param props - Title, optional description, optional legend, chart children, and optional card classes.
 * @returns The chart card element.
 */
export function ChartCard({
  title,
  description,
  legend,
  children,
  className = "",
}: ChartCardProps): JSX.Element {
  return (
    <figure
      className={`flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-surface p-4 shadow-sm ${className}`}
    >
      <figcaption className="flex flex-col gap-1">
        <span className="text-sm font-semibold text-ink">{title}</span>
        {description ? (
          <span className="text-xs text-ink-muted">{description}</span>
        ) : null}
        {legend && legend.length > 0 ? (
          <ul className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
            {legend.map((item) => (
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
        ) : null}
      </figcaption>
      <div className="grow">{children}</div>
    </figure>
  );
}
