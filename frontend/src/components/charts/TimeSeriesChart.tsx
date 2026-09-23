import { useEffect, useRef, type JSX } from "react";
import {
  area,
  axisBottom,
  axisLeft,
  axisRight,
  bisector,
  line,
  pointer,
  scaleLinear,
  scaleUtc,
  select,
  type AxisDomain,
  type NumberValue,
} from "d3";
import {
  formatAxisDate,
  formatCompactNumber,
  formatTooltipDate,
} from "../../lib/format";
import { useChartSize } from "./useChartSize";

/** How a single series is drawn on the chart. */
export type SeriesKind = "bar" | "stacked-bar" | "line" | "area";

/** Which y-axis a series is bound to. */
export type YAxisSide = "left" | "right";

/**
 * Declarative description of one series. Charts are configured entirely
 * through arrays of these, so new charts or restyles need no chart code.
 */
export interface SeriesConfig<T> {
  /** Stable identifier for the series. */
  id: string;
  /** Human-readable label shown in the tooltip. */
  label: string;
  /** Rendering style for the series. */
  kind: SeriesKind;
  /** Extracts the plotted value from a data row. */
  accessor: (row: T) => number;
  /** Fill/stroke color for the series. */
  color: string;
  /** Y-axis the series is scaled against (defaults to "left"). */
  yAxis?: YAxisSide;
  /** Stroke width for "line"/"area" outlines in px (defaults to 2). */
  strokeWidth?: number;
  /** Fill opacity for "area" (defaults to 0.35). */
  fillOpacity?: number;
}

/** Props for the generic time-series chart. */
export interface TimeSeriesChartProps<T> {
  /** Rows, sorted ascending by the timestamp the `time` accessor returns. */
  data: readonly T[];
  /** Series to render; stacked bars draw first, then lines/areas on top. */
  series: readonly SeriesConfig<T>[];
  /** Extracts the UTC timestamp a row is plotted at. */
  time: (row: T) => Date;
  /** Chart height in px (defaults to 280). */
  height?: number;
  /** Formatter for y-axis ticks (defaults to compact K/M/B). */
  yTickFormatter?: (value: number) => string;
  /** Formatter for tooltip values (defaults to compact K/M/B). */
  tooltipValueFormatter?: (value: number) => string;
  /** Optional accessor computing a bold Total row shown under the series rows in the tooltip. */
  totalAccessor?: (row: T) => number;
}

/** Internal date/value pair consumed by the d3 generators. */
interface Point<T> {
  date: Date;
  row: T;
}

/** Chart margins in px. */
interface Margins {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/**
 * Resolves the y-axis side a series renders on.
 *
 * @param config - Series to resolve.
 * @returns The configured side, or "left" when unset.
 */
function axisSide<T>(config: SeriesConfig<T>): YAxisSide {
  return config.yAxis ?? "left";
}

/**
 * Converts rows into date/value points. Rows must already be sorted
 * ascending by the timestamp the `time` accessor returns; timestamps must
 * be UTC-anchored (e.g. `Date` from a `...T00:00:00Z` parse or a full UTC
 * ISO string) to match scaleUtc.
 *
 * @param data - Rows to convert.
 * @param time - Extracts the UTC timestamp a row is plotted at.
 * @returns Points with parsed dates.
 */
function toPoints<T>(data: readonly T[], time: (row: T) => Date): Point<T>[] {
  return data.map((row) => ({
    date: time(row),
    row,
  }));
}

/**
 * Computes the max y value for series on one axis side, treating stacked
 * bar series as cumulative sums per date.
 *
 * @param points - Data points.
 * @param series - Series rendered on the chart.
 * @param side - Which axis side to measure.
 * @returns Max value on that side, at least 1 to keep scales sane.
 */
function axisMax<T>(
  points: readonly Point<T>[],
  series: readonly SeriesConfig<T>[],
  side: YAxisSide,
): number {
  let max = 0;
  const stacked = series.filter(
    (config) => config.kind === "stacked-bar" && axisSide(config) === side,
  );
  if (stacked.length > 0) {
    for (const point of points) {
      let sum = 0;
      for (const config of stacked) {
        sum += config.accessor(point.row);
      }
      max = Math.max(max, sum);
    }
  }
  for (const config of series) {
    if (config.kind === "stacked-bar" || axisSide(config) !== side) {
      continue;
    }
    for (const point of points) {
      max = Math.max(max, config.accessor(point.row));
    }
  }
  return Math.max(max, 1);
}

/**
 * Finds the smallest gap in ms between consecutive dates.
 *
 * @param points - Data points, sorted ascending.
 * @returns Smallest gap, falling back to the total span (or 1 ms).
 */
function minDateStep<T>(points: readonly Point<T>[]): number {
  let step = Number.POSITIVE_INFINITY;
  for (let index = 1; index < points.length; index += 1) {
    const previous = points[index - 1];
    const current = points[index];
    if (!previous || !current) {
      continue;
    }
    step = Math.min(step, current.date.getTime() - previous.date.getTime());
  }
  if (!Number.isFinite(step)) {
    const first = points[0]?.date;
    const last = points[points.length - 1]?.date;
    step = first && last ? Math.max(last.getTime() - first.getTime(), 1) : 1;
  }
  return step;
}

/**
 * Formats a time-axis tick value as a short month/year label. Tick values
 * come through as `Date | NumberValue`; the numeric branch is a defensive
 * path for epoch-ms ticks.
 *
 * @param value - Tick domain value from the time scale.
 * @returns Short month/year string, e.g. "May 24".
 */
function formatXAxisTick(value: Date | NumberValue): string {
  return formatAxisDate(
    value instanceof Date ? value : new Date(Number(value)),
  );
}

/**
 * Builds tooltip markup: a date header plus one colored row per series.
 *
 * @param point - Hovered data point.
 * @param series - Series to show values for.
 * @returns Tooltip HTML string.
 */
function tooltipHtml<T>(
  point: Point<T>,
  series: readonly SeriesConfig<T>[],
  valueFormatter: (value: number) => string,
  totalAccessor?: (row: T) => number,
): string {
  const rows = series
    .map(
      (config) =>
        `<div style="display:flex;align-items:center;gap:6px;margin-top:3px;">` +
        `<span style="width:8px;height:8px;border-radius:2px;background:${config.color};flex:none;"></span>` +
        `<span style="flex:1;color:#d4d4d4;">${config.label}</span>` +
        `<span style="font-variant-numeric:tabular-nums;">${valueFormatter(config.accessor(point.row))}</span>` +
        `</div>`,
    )
    .join("");
  const totalRow =
    totalAccessor === null || totalAccessor === undefined
      ? ""
      : `<div style="display:flex;align-items:center;gap:6px;margin-top:5px;border-top:1px solid #525252;padding-top:4px;">` +
        `<span style="flex:1;color:#fafafa;font-weight:700;">Total</span>` +
        `<span style="font-variant-numeric:tabular-nums;font-weight:700;">${valueFormatter(totalAccessor(point.row))}</span>` +
        `</div>`;
  return `<div style="font-weight:600;">${formatTooltipDate(point.date)}</div>${rows}${totalRow}`;
}

/**
 * Generic, config-driven time-series chart. React owns the container and
 * lifecycle; d3 owns everything inside the SVG (scales, axes, bars, lines,
 * areas, crosshair) plus the tooltip. Adding series, switching kinds, or
 * moving a series to the right axis is a config change only.
 *
 * @param props - Data, `time` accessor, series configs, optional height,
 *   tick/tooltip formatters, and optional tooltip total accessor.
 * @returns The responsive chart element.
 */
export function TimeSeriesChart<T>({
  data,
  series,
  time,
  height = 280,
  yTickFormatter = formatCompactNumber,
  tooltipValueFormatter = formatCompactNumber,
  totalAccessor,
}: TimeSeriesChartProps<T>): JSX.Element {
  const containerRef = useRef<HTMLDivElement>(null);
  const size = useChartSize(containerRef);

  useEffect(() => {
    const container = containerRef.current;
    if (
      !container ||
      size.width < 120 ||
      size.height < 120 ||
      data.length === 0 ||
      series.length === 0
    ) {
      return undefined;
    }

    const points = toPoints(data, time);
    const first = points[0]?.date;
    const last = points[points.length - 1]?.date;
    if (!first || !last) {
      return undefined;
    }

    const hasRightAxis = series.some((config) => config.yAxis === "right");
    const margins: Margins = {
      top: 16,
      right: hasRightAxis ? 60 : 18,
      bottom: 26,
      left: 56,
    };
    const innerWidth = Math.max(size.width - margins.left - margins.right, 10);
    const innerHeight = Math.max(
      size.height - margins.top - margins.bottom,
      10,
    );

    const svg = select(container)
      .append("svg")
      .attr("width", size.width)
      .attr("height", size.height)
      .attr("viewBox", `0 0 ${size.width} ${size.height}`)
      .style("display", "block");

    const plot = svg
      .append("g")
      .attr("transform", `translate(${margins.left}, ${margins.top})`);

    const xScale = scaleUtc().domain([first, last]).range([0, innerWidth]);
    const yLeft = scaleLinear()
      .domain([0, axisMax(points, series, "left")])
      .nice()
      .range([innerHeight, 0]);
    const yRight = scaleLinear()
      .domain([0, axisMax(points, series, "right")])
      .nice()
      .range([innerHeight, 0]);

    const grid = plot.append("g").call(
      axisLeft(yLeft)
        .ticks(5)
        .tickSize(-innerWidth)
        .tickFormat(() => ""),
    );
    grid.select(".domain").remove();
    grid
      .selectAll("line")
      .attr("stroke", "var(--pm-chart-grid)")
      .attr("stroke-dasharray", "3 3");

    const barWidth =
      points.length === 1
        ? Math.min(innerWidth * 0.4, 80)
        : Math.max(
            Math.min(
              minDateStep(points) * 0.7,
              (innerWidth / points.length) * 0.9,
            ),
            1,
          );

    const offsets: Record<YAxisSide, number[]> = {
      left: points.map(() => 0),
      right: points.map(() => 0),
    };

    for (const config of series.filter(
      (candidate) =>
        candidate.kind === "stacked-bar" || candidate.kind === "bar",
    )) {
      const isStacked = config.kind === "stacked-bar";
      const side = axisSide(config);
      const yScale = side === "right" ? yRight : yLeft;
      const bars = plot.append("g");
      points.forEach((point, index) => {
        const value = config.accessor(point.row);
        const base = isStacked ? (offsets[side][index] ?? 0) : 0;
        const top = base + value;
        if (isStacked) {
          offsets[side][index] = top;
        }
        bars
          .append("rect")
          .attr("x", xScale(point.date) - barWidth / 2)
          .attr("y", yScale(top))
          .attr("width", barWidth)
          .attr("height", Math.max(yScale(base) - yScale(top), 0))
          .attr("fill", config.color);
      });
    }

    for (const config of series.filter(
      (candidate) => candidate.kind === "line" || candidate.kind === "area",
    )) {
      const yScale = axisSide(config) === "right" ? yRight : yLeft;
      if (config.kind === "area") {
        const areaGenerator = area<Point<T>>()
          .x((point) => xScale(point.date))
          .y0(() => yScale(0))
          .y1((point) => yScale(config.accessor(point.row)))
          .defined((point) => Number.isFinite(config.accessor(point.row)));
        plot
          .append("path")
          .datum(points)
          .attr("fill", config.color)
          .attr("fill-opacity", config.fillOpacity ?? 0.35)
          .attr("d", areaGenerator);
      }
      const lineGenerator = line<Point<T>>()
        .x((point) => xScale(point.date))
        .y((point) => yScale(config.accessor(point.row)))
        .defined((point) => Number.isFinite(config.accessor(point.row)));
      plot
        .append("path")
        .datum(points)
        .attr("fill", "none")
        .attr("stroke", config.color)
        .attr("stroke-width", config.strokeWidth ?? 2)
        .attr("stroke-linejoin", "round")
        .attr("stroke-linecap", "round")
        .attr("d", lineGenerator);
    }

    const yTickFormat = (value: AxisDomain): string =>
      yTickFormatter(Number(value));

    plot
      .append("g")
      .attr("transform", `translate(0, ${innerHeight})`)
      .call(
        axisBottom(xScale)
          .ticks(Math.max(2, Math.floor(innerWidth / 90)))
          .tickFormat(formatXAxisTick),
      )
      .selectAll("text")
      .attr("font-size", 10)
      .attr("fill", "var(--pm-chart-axis)");

    const leftAxis = plot
      .append("g")
      .call(axisLeft(yLeft).ticks(5).tickFormat(yTickFormat));
    leftAxis.select(".domain").remove();
    leftAxis
      .selectAll("text")
      .attr("font-size", 10)
      .attr("fill", "var(--pm-chart-axis)");

    if (hasRightAxis) {
      const rightAxis = plot
        .append("g")
        .attr("transform", `translate(${innerWidth}, 0)`)
        .call(axisRight(yRight).ticks(5).tickFormat(yTickFormat));
      rightAxis.select(".domain").remove();
      rightAxis
        .selectAll("text")
        .attr("font-size", 10)
        .attr("fill", "var(--pm-chart-axis)");
    }

    const tooltip = select(container)
      .append("div")
      .style("position", "absolute")
      .style("display", "none")
      .style("pointer-events", "none")
      .style("z-index", "10")
      .style("min-width", "150px")
      .style("padding", "8px 10px")
      .style("border-radius", "8px")
      .style("background", "rgba(23, 23, 23, 0.92)")
      .style("border", "1px solid var(--pm-border)")
      .style("color", "#fafafa")
      .style("font-size", "11px")
      .style("line-height", "1.4")
      .style("box-shadow", "0 4px 12px rgba(0, 0, 0, 0.25)");

    const crosshair = plot
      .append("line")
      .attr("y1", 0)
      .attr("y2", innerHeight)
      .attr("stroke", "var(--pm-chart-axis)")
      .attr("stroke-dasharray", "3 3")
      .style("display", "none");

    const bisectDate = bisector<Point<T>, Date>((point) => point.date).center;

    svg.on("mousemove", (event: MouseEvent) => {
      const [pointerX, pointerY] = pointer(event, container);
      const index = bisectDate(points, xScale.invert(pointerX - margins.left));
      const point = points[index];
      if (point === undefined) {
        return;
      }
      const cx = xScale(point.date);
      crosshair.attr("x1", cx).attr("x2", cx).style("display", null);
      tooltip
        .style("display", null)
        .html(tooltipHtml(point, series, tooltipValueFormatter, totalAccessor));
      const tooltipWidth = tooltip.node()?.offsetWidth ?? 170;
      const tooltipHeight = tooltip.node()?.offsetHeight ?? 90;
      const left =
        pointerX + 16 + tooltipWidth > size.width
          ? pointerX - 16 - tooltipWidth
          : pointerX + 16;
      const top = Math.max(
        Math.min(pointerY - tooltipHeight / 2, size.height - tooltipHeight - 8),
        8,
      );
      tooltip.style("left", `${Math.max(left, 8)}px`).style("top", `${top}px`);
    });

    svg.on("mouseleave", () => {
      crosshair.style("display", "none");
      tooltip.style("display", "none");
    });

    return () => {
      svg.remove();
      tooltip.remove();
    };
  }, [
    data,
    series,
    time,
    size,
    yTickFormatter,
    tooltipValueFormatter,
    totalAccessor,
  ]);

  const ariaLabel =
    series.length > 0
      ? `Time series of ${series.map((config) => config.label).join(", ")}`
      : "Time series chart";

  return (
    <div
      ref={containerRef}
      role="img"
      aria-label={ariaLabel}
      className="relative w-full"
      style={{ height }}
    />
  );
}

export default TimeSeriesChart;
