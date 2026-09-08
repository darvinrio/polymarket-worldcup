import { useEffect, useRef, type JSX } from "react";
import {
  axisBottom,
  axisLeft,
  bisector,
  pointer,
  scaleLinear,
  scaleUtc,
  select,
  utcFormat,
  type NumberValue,
} from "d3";
import {
  formatCompactNumber,
  formatPrice,
  formatTooltipDateTime,
} from "../../lib/format";
import type { TokenCandle } from "../../types/api/token";
import { useChartSize } from "./useChartSize";

/** Props for the candlestick chart. */
export interface CandlestickChartProps {
  /** 5-minute candles, sorted ascending by `bucket_start`. */
  data: readonly TokenCandle[];
  /** Chart height in px (defaults to 320). */
  height?: number;
  /** Formatter for y-axis ticks (defaults to USD price). */
  yTickFormatter?: (value: number) => string;
}

/** Internal date/candle pair consumed by the d3 helpers. */
interface Point {
  date: Date;
  row: TokenCandle;
}

/** Chart margins in px. */
interface Margins {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/**
 * Parses a backend timestamp string as UTC. Naive timestamps (no offset
 * suffix) are treated as UTC to match the rest of the codebase; suffixed
 * timestamps parse as-is.
 *
 * @param value - Backend timestamp string, e.g. "2024-05-01T14:05:00".
 * @returns The parsed date.
 */
export function parseUtcTimestamp(value: string): Date {
  return /(?:z|[+-]\d{2}:?\d{2})$/i.test(value)
    ? new Date(value)
    : new Date(`${value}Z`);
}

/**
 * Converts candles into date/candle points. Rows must already be sorted
 * ascending by `bucket_start` (fetchTokenCandles guarantees this).
 *
 * @param data - Candles to convert.
 * @returns Points with parsed dates.
 */
function toPoints(data: readonly TokenCandle[]): Point[] {
  return data.map((row) => ({
    date: parseUtcTimestamp(row.bucket_start),
    row,
  }));
}

/**
 * Finds the smallest gap in ms between consecutive bucket starts.
 *
 * @param points - Data points, sorted ascending.
 * @returns Smallest gap, falling back to the total span (or 1 ms).
 */
function minDateStep(points: readonly Point[]): number {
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
 * Picks an x-axis tick formatter for the plotted span: hour-of-day for
 * intraday spans, short month/day once the span crosses a day.
 *
 * @param spanMs - Total plotted span in milliseconds.
 * @returns A UTC tick formatter.
 */
function xTickFormatter(spanMs: number): (value: Date | NumberValue) => string {
  const format =
    spanMs < 24 * 60 * 60 * 1000 ? utcFormat("%H:%M") : utcFormat("%b %d");
  return (value) =>
    format(value instanceof Date ? value : new Date(Number(value)));
}

/**
 * Builds tooltip markup: a date/time header plus one OHLC row per value
 * and a trade-entries footer.
 *
 * @param point - Hovered candle.
 * @returns Tooltip HTML string.
 */
function tooltipHtml(point: Point): string {
  const row = (label: string, value: string): string =>
    `<div style="display:flex;align-items:center;gap:6px;margin-top:3px;">` +
    `<span style="flex:1;color:#d4d4d4;">${label}</span>` +
    `<span style="font-variant-numeric:tabular-nums;">${value}</span></div>`;
  return (
    `<div style="font-weight:600;">${formatTooltipDateTime(point.date)}</div>` +
    row("Open", formatPrice(point.row.open)) +
    row("High", formatPrice(point.row.high)) +
    row("Low", formatPrice(point.row.low)) +
    row("Close", formatPrice(point.row.close)) +
    row("Entries", formatCompactNumber(point.row.n_entries))
  );
}

/**
 * Candlestick chart for 5-minute OHLC price data. React owns the container
 * and lifecycle; d3 owns everything inside the SVG (scales, axes, wicks,
 * bodies, crosshair) plus the tooltip. Up candles fill with the semantic
 * green token, down candles with the semantic red token.
 *
 * @param props - Candles, optional height and y-tick formatter.
 * @returns The responsive chart element.
 */
export function CandlestickChart({
  data,
  height = 320,
  yTickFormatter = formatPrice,
}: CandlestickChartProps): JSX.Element {
  const containerRef = useRef<HTMLDivElement>(null);
  const size = useChartSize(containerRef);

  useEffect(() => {
    const container = containerRef.current;
    if (
      !container ||
      size.width < 120 ||
      size.height < 120 ||
      data.length === 0
    ) {
      return undefined;
    }

    const points = toPoints(data);
    const first = points[0]?.date;
    const last = points[points.length - 1]?.date;
    if (!first || !last) {
      return undefined;
    }

    const margins: Margins = {
      top: 16,
      right: 18,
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

    let low = Number.POSITIVE_INFINITY;
    let high = Number.NEGATIVE_INFINITY;
    for (const point of points) {
      low = Math.min(low, point.row.low);
      high = Math.max(high, point.row.high);
    }
    const pad = (high - low) * 0.05 || 0.01;
    const xScale = scaleUtc().domain([first, last]).range([0, innerWidth]);
    const yScale = scaleLinear()
      .domain([low - pad, high + pad])
      .nice()
      .range([innerHeight, 0]);

    const grid = plot.append("g").call(
      axisLeft(yScale)
        .ticks(5)
        .tickSize(-innerWidth)
        .tickFormat(() => ""),
    );
    grid.select(".domain").remove();
    grid
      .selectAll("line")
      .attr("stroke", "var(--pm-chart-grid)")
      .attr("stroke-dasharray", "3 3");

    const candleWidth = Math.max(
      Math.min(minDateStep(points) * 0.7, (innerWidth / points.length) * 0.9),
      1,
    );

    for (const point of points) {
      const up = point.row.close >= point.row.open;
      const color = up ? "var(--pm-chart-up)" : "var(--pm-chart-down)";
      const cx = xScale(point.date);
      plot
        .append("line")
        .attr("x1", cx)
        .attr("x2", cx)
        .attr("y1", yScale(point.row.high))
        .attr("y2", yScale(point.row.low))
        .attr("stroke", color)
        .attr("stroke-width", 1);
      plot
        .append("rect")
        .attr("x", cx - candleWidth / 2)
        .attr("y", yScale(Math.max(point.row.open, point.row.close)))
        .attr("width", candleWidth)
        .attr(
          "height",
          Math.max(
            Math.abs(yScale(point.row.open) - yScale(point.row.close)),
            1,
          ),
        )
        .attr("fill", color);
    }

    const xTickFormat = xTickFormatter(last.getTime() - first.getTime());

    plot
      .append("g")
      .attr("transform", `translate(0, ${innerHeight})`)
      .call(
        axisBottom(xScale)
          .ticks(Math.max(2, Math.floor(innerWidth / 90)))
          .tickFormat(xTickFormat),
      )
      .selectAll("text")
      .attr("font-size", 10)
      .attr("fill", "var(--pm-chart-axis)");

    const leftAxis = plot.append("g").call(
      axisLeft(yScale)
        .ticks(5)
        .tickFormat((value) => yTickFormatter(Number(value))),
    );
    leftAxis.select(".domain").remove();
    leftAxis
      .selectAll("text")
      .attr("font-size", 10)
      .attr("fill", "var(--pm-chart-axis)");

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

    const bisectDate = bisector<Point, Date>((point) => point.date).center;

    svg.on("mousemove", (event: MouseEvent) => {
      const [pointerX, pointerY] = pointer(event, container);
      const index = bisectDate(points, xScale.invert(pointerX - margins.left));
      const point = points[index];
      if (point === undefined) {
        return;
      }
      const cx = xScale(point.date);
      crosshair.attr("x1", cx).attr("x2", cx).style("display", null);
      tooltip.style("display", null).html(tooltipHtml(point));
      const tooltipWidth = tooltip.node()?.offsetWidth ?? 170;
      const tooltipHeight = tooltip.node()?.offsetHeight ?? 110;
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
  }, [data, size, yTickFormatter]);

  return (
    <div
      ref={containerRef}
      role="img"
      aria-label="5-minute OHLC candlestick chart"
      className="relative w-full"
      style={{ height }}
    />
  );
}

export default CandlestickChart;
