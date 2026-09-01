import { useEffect, useRef, type JSX } from "react";
import {
  axisBottom,
  axisLeft,
  axisRight,
  bisector,
  curveStepAfter,
  line,
  pointer,
  scaleLinear,
  select,
  tickStep,
  type NumberValue,
} from "d3";
import { formatPercent, formatSignedUsdCompact } from "../../lib/format";
import type { UserPnlBucket } from "../../types/api/userPnl";
import { useChartSize } from "./useChartSize";

/** Bar color (trader counts) from the shared chart palette. */
const BAR_COLOR = "var(--pm-chart-1)";

/** Cumulative % step-line color from the shared chart palette. */
const CDF_COLOR = "var(--pm-chart-2)";

/** Right-axis percentage ticks, fixed 0–100 domain. */
const CDF_TICKS = [0, 25, 50, 75, 100] as const;

/** Props for the PnL bucket histogram. */
export interface BucketHistogramChartProps {
  /** Buckets ordered by lower bound ascending (backend order). */
  data: readonly UserPnlBucket[];
  /** Chart height in px (defaults to 300). */
  height?: number;
}

/** Internal position/cumulative pair consumed by the step-line generator. */
interface CdfPoint {
  /** Signed log10 x-position of the bucket. */
  position: number;
  /** Cumulative trader share through this bucket, in percent. */
  cumulativePct: number;
}

/** Chart margins in px. */
interface Margins {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/**
 * Formats a signed log10 bucket position as a currency label for x-axis
 * ticks, e.g. -3 → "$-1k", 0 → "$0", 2 → "$100".
 *
 * @param position - Signed log10 value of the bucket.
 * @returns Currency label for the axis tick.
 */
function formatPositionTick(position: number): string {
  if (position === 0) {
    return "$0";
  }
  const magnitude = 10 ** Math.abs(position);
  const suffix = magnitude >= 1000 ? `${magnitude / 1000}k` : `${magnitude}`;
  return `$${position < 0 ? "-" : ""}${suffix}`;
}

/**
 * Builds the cumulative-% step points for the CDF overlay, accumulating
 * `trader_pct` in payload order (ascending bucket bounds). Values clamp at
 * 100 so rounding noise cannot push the line past the fixed right axis.
 *
 * @param data - Buckets in ascending bound order.
 * @returns One cumulative point per bucket.
 */
function toCdfPoints(data: readonly UserPnlBucket[]): CdfPoint[] {
  let cumulative = 0;
  return data.map((bucket) => {
    cumulative = Math.min(cumulative + bucket.trader_pct, 100);
    return {
      position: bucket.pnl_post_fee_signed_log10,
      cumulativePct: cumulative,
    };
  });
}

/**
 * Finds the smallest pixel gap between adjacent bucket positions so bars
 * never overlap, with a floor so thin buckets (e.g. the zero bucket next
 * to a gap) stay visible.
 *
 * @param positions - Bucket x-positions in ascending order.
 * @param scale - The x scale mapping positions to pixels.
 * @param innerWidth - Usable plot width in px.
 * @returns Bar width in px, at least 2.
 */
function barWidthFor(
  positions: readonly number[],
  scale: (value: number) => number,
  innerWidth: number,
): number {
  if (positions.length <= 1) {
    return Math.min(innerWidth * 0.4, 80);
  }
  let step = Number.POSITIVE_INFINITY;
  for (let index = 1; index < positions.length; index += 1) {
    const previous = positions[index - 1];
    const current = positions[index];
    if (previous === undefined || current === undefined) {
      continue;
    }
    step = Math.min(step, Math.abs(scale(current) - scale(previous)));
  }
  if (!Number.isFinite(step)) {
    return Math.min(innerWidth * 0.4, 80);
  }
  return Math.max(Math.min(step * 0.7, 80), 2);
}

/**
 * Builds tooltip markup for one bucket: range header plus trader count,
 * share, and PnL sum rows.
 *
 * @param bucket - Hovered bucket.
 * @returns Tooltip HTML string.
 */
function tooltipHtml(bucket: UserPnlBucket): string {
  return (
    `<div style="font-weight:600;">${bucket.bucket_range}</div>` +
    `<div style="display:flex;align-items:center;gap:6px;margin-top:3px;">` +
    `<span style="width:8px;height:8px;border-radius:2px;background:${BAR_COLOR};flex:none;"></span>` +
    `<span style="flex:1;color:#d4d4d4;">Traders</span>` +
    `<span style="font-variant-numeric:tabular-nums;">${bucket.trader_count}</span>` +
    `</div>` +
    `<div style="display:flex;align-items:center;gap:6px;margin-top:3px;">` +
    `<span style="flex:1;color:#d4d4d4;">Share</span>` +
    `<span style="font-variant-numeric:tabular-nums;">${formatPercent(bucket.trader_pct)}</span>` +
    `</div>` +
    `<div style="display:flex;align-items:center;gap:6px;margin-top:3px;">` +
    `<span style="flex:1;color:#d4d4d4;">PnL sum</span>` +
    `<span style="font-variant-numeric:tabular-nums;">${formatSignedUsdCompact(bucket.pnl_post_fee_sum)}</span>` +
    `</div>`
  );
}

/**
 * Histogram of trader counts per signed power-of-10 post-fee PnL bucket
 * with a cumulative-% step line (CDF) on a fixed 0–100% right axis.
 * React owns the container and lifecycle; d3 owns everything inside the
 * SVG plus the tooltip. The x axis shows currency positions, not log
 * exponents.
 *
 * @param props - Bucket rows and optional chart height.
 * @returns The responsive chart element.
 */
export function BucketHistogramChart({
  data,
  height = 300,
}: BucketHistogramChartProps): JSX.Element {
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

    const positions = data.map((bucket) => bucket.pnl_post_fee_signed_log10);
    const minPosition = Math.min(...positions);
    const maxPosition = Math.max(...positions);
    const maxCount = Math.max(...data.map((bucket) => bucket.trader_count));
    const cdfPoints = toCdfPoints(data);

    const margins: Margins = {
      top: 16,
      right: 48,
      bottom: 26,
      left: 48,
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

    const xScale = scaleLinear()
      .domain([minPosition - 0.5, maxPosition + 0.5])
      .range([0, innerWidth]);

    // Integer-only count ticks: pick a nice step, then round the top up to
    // a multiple of it so the axis always ends on a tick.
    const countStep = Math.max(tickStep(0, Math.max(maxCount, 1), 5), 1);
    const countTop = Math.ceil(Math.max(maxCount, 1) / countStep) * countStep;
    const countTicks: number[] = [];
    for (let value = 0; value <= countTop; value += countStep) {
      countTicks.push(value);
    }
    const yCount = scaleLinear().domain([0, countTop]).range([innerHeight, 0]);
    const yPct = scaleLinear().domain([0, 100]).range([innerHeight, 0]);

    const grid = plot.append("g").call(
      axisLeft(yCount)
        .tickValues(countTicks)
        .tickSize(-innerWidth)
        .tickFormat(() => ""),
    );
    grid.select(".domain").remove();
    grid
      .selectAll("line")
      .attr("stroke", "var(--pm-chart-grid)")
      .attr("stroke-dasharray", "3 3");

    const barWidth = barWidthFor(positions, xScale, innerWidth);
    const bars = plot.append("g");
    data.forEach((bucket) => {
      if (bucket.trader_count <= 0) {
        return;
      }
      bars
        .append("rect")
        .attr("x", xScale(bucket.pnl_post_fee_signed_log10) - barWidth / 2)
        .attr("y", yCount(bucket.trader_count))
        .attr("width", barWidth)
        .attr("height", Math.max(yCount(0) - yCount(bucket.trader_count), 0))
        .attr("fill", BAR_COLOR);
    });

    const cdfLine = line<CdfPoint>()
      .x((point) => xScale(point.position))
      .y((point) => yPct(point.cumulativePct))
      .curve(curveStepAfter);
    plot
      .append("path")
      .datum(toCdfPoints(data))
      .attr("fill", "none")
      .attr("stroke", CDF_COLOR)
      .attr("stroke-width", 2)
      .attr("stroke-linejoin", "round")
      .attr("d", cdfLine);

    const xTickValues = positions.filter(
      (position, index) =>
        Number.isInteger(position) && positions.indexOf(position) === index,
    );
    plot
      .append("g")
      .attr("transform", `translate(0, ${innerHeight})`)
      .call(
        axisBottom(xScale)
          .tickValues(xTickValues)
          .tickFormat((value: NumberValue) =>
            formatPositionTick(Number(value)),
          ),
      )
      .selectAll("text")
      .attr("font-size", 10)
      .attr("fill", "var(--pm-chart-axis)");

    const countAxis = plot
      .append("g")
      .call(axisLeft(yCount).tickValues(countTicks));
    countAxis.select(".domain").remove();
    countAxis
      .selectAll("text")
      .attr("font-size", 10)
      .attr("fill", "var(--pm-chart-axis)");

    const pctAxis = plot
      .append("g")
      .attr("transform", `translate(${innerWidth}, 0)`)
      .call(
        axisRight(yPct)
          .tickValues([...CDF_TICKS])
          .tickFormat((value: NumberValue) => `${Number(value)}%`),
      );
    pctAxis.select(".domain").remove();
    pctAxis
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

    const bisectPosition = bisector<CdfPoint, number>(
      (point) => point.position,
    ).center;

    svg.on("mousemove", (event: MouseEvent) => {
      const [pointerX, pointerY] = pointer(event, container);
      const index = bisectPosition(
        cdfPoints,
        xScale.invert(pointerX - margins.left),
      );
      const bucket = data[index];
      if (bucket === undefined) {
        return;
      }
      tooltip.style("display", null).html(tooltipHtml(bucket));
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
      tooltip.style("display", "none");
    });

    return () => {
      svg.remove();
      tooltip.remove();
    };
  }, [data, size]);

  return (
    <div
      ref={containerRef}
      role="img"
      aria-label="Histogram of trader counts per post-fee PnL bucket with cumulative share step line"
      className="relative w-full"
      style={{ height }}
    />
  );
}

export default BucketHistogramChart;
