import { useEffect, useRef, type JSX } from "react";
import {
  axisBottom,
  axisLeft,
  axisRight,
  curveStepAfter,
  line,
  pointer,
  scaleBand,
  scaleLinear,
  select,
  tickStep,
  type NumberValue,
} from "d3";
import {
  formatCompactNumber,
  formatPercent,
  formatRange,
  formatSignedUsdCompact,
} from "../../lib/format";
import { useChartSize } from "./useChartSize";

/** Bar color (counts) from the shared chart palette. */
const BAR_COLOR = "var(--pm-chart-1)";

/** Cumulative % step-line color from the shared chart palette. */
const CDF_COLOR = "var(--pm-chart-2)";

/** Right-axis percentage ticks, fixed 0–100 domain. */
const CDF_TICKS = [0, 25, 50, 75, 100] as const;

/** Accessors the histogram needs off each row, so any bucket-shaped row works. */
export interface BucketRow<T> {
  /** Reads the row's bucket count for the bar heights. */
  count: (row: T) => number;
  /** Reads the row's share-of-total percent for the cumulative step line. */
  pct: (row: T) => number;
  /** Reads the row's inclusive lower bucket bound (USD). */
  low: (row: T) => number;
  /** Reads the row's exclusive upper bucket bound (USD). */
  high: (row: T) => number;
  /** Reads the row's sum of post-fee PnL (USD) for the tooltip. */
  sum: (row: T) => number;
}

/** Props for the bucket histogram. */
export interface BucketHistogramChartProps<T> extends BucketRow<T> {
  /** Buckets ordered by lower bound ascending (backend order). */
  data: readonly T[];
  /** Noun for the count axis and tooltips, e.g. "Traders" or "Positions". */
  noun: string;
  /** Chart height in px (defaults to 300). */
  height?: number;
}

/** Internal band/cumulative pair consumed by the step-line generator. */
interface CdfPoint {
  /** Index of the bucket in payload order (categorical x position). */
  bandIndex: number;
  /** Cumulative share through this bucket, in percent. */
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
 * Builds the cumulative-% step points for the CDF overlay, accumulating
 * the per-bucket share in payload order (ascending bucket bounds) and
 * placing each point on the bucket's band index. Values clamp at 100 so
 * rounding noise cannot push the line past the fixed right axis.
 *
 * @param data - Buckets in ascending bound order.
 * @param pct - Accessor for the per-bucket share-of-total percent.
 * @returns One cumulative point per bucket.
 */
function toCdfPoints<T>(
  data: readonly T[],
  pct: BucketRow<T>["pct"],
): CdfPoint[] {
  let cumulative = 0;
  return data.map((row, bandIndex) => {
    cumulative = Math.min(cumulative + pct(row), 100);
    return { bandIndex, cumulativePct: cumulative };
  });
}

/**
 * Builds tooltip markup for one bucket: range header plus count, share, and
 * PnL sum rows.
 *
 * @param bucket - Hovered bucket.
 * @param accessors - Field accessors for the hovered bucket.
 * @param noun - Count-axis noun (e.g. "Traders"/"Positions").
 * @returns Tooltip HTML string.
 */
function tooltipHtml<T>(
  bucket: T,
  { low, high, count, pct, sum }: BucketRow<T>,
  noun: string,
): string {
  return (
    `<div style="font-weight:600;">${formatRange(low(bucket), high(bucket))}</div>` +
    `<div style="display:flex;align-items:center;gap:6px;margin-top:3px;">` +
    `<span style="width:8px;height:8px;border-radius:2px;background:${BAR_COLOR};flex:none;"></span>` +
    `<span style="flex:1;color:#d4d4d4;">${noun}</span>` +
    `<span style="font-variant-numeric:tabular-nums;">${count(bucket)}</span>` +
    `</div>` +
    `<div style="display:flex;align-items:center;gap:6px;margin-top:3px;">` +
    `<span style="flex:1;color:#d4d4d4;">Share</span>` +
    `<span style="font-variant-numeric:tabular-nums;">${formatPercent(pct(bucket))}</span>` +
    `</div>` +
    `<div style="display:flex;align-items:center;gap:6px;margin-top:3px;">` +
    `<span style="flex:1;color:#d4d4d4;">PnL sum</span>` +
    `<span style="font-variant-numeric:tabular-nums;">${formatSignedUsdCompact(sum(bucket))}</span>` +
    `</div>`
  );
}

/**
 * Histogram of counts per signed power-of-10 post-fee PnL bucket with a
 * cumulative-% step line (CDF) on a fixed 0–100% right axis. Bars sit on a
 * categorical `scaleBand` x axis — one even-width band per bucket in payload
 * order — with compact range-endpoint ticks (every other one skipped for
 * readability); the full low-to-high range label lives in the tooltip.
 *
 * React owns the container and lifecycle; d3 owns everything inside the SVG
 * plus the tooltip. The row type is generic so both the trader-level
 * (`WalletPnlBucket`) and per-position (`WalletPositionBucket`) payloads can
 * be rendered without adaptation.
 *
 * @param props - Bucket rows, field accessors, the count noun, and an
 *   optional chart height.
 * @returns The responsive chart element.
 */
export function BucketHistogramChart<T>({
  data,
  noun,
  height = 300,
  count,
  pct,
  low,
  high,
  sum,
}: BucketHistogramChartProps<T>): JSX.Element {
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

    const maxCount = Math.max(...data.map((row) => count(row)));
    const cdfPoints = toCdfPoints(data, pct);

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

    const xScale = scaleBand<number>()
      .domain(data.map((_, index) => index))
      .range([0, innerWidth])
      .paddingInner(0.35)
      .paddingOuter(0.2);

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

    const bars = plot.append("g");
    data.forEach((bucket, index) => {
      if (count(bucket) <= 0) {
        return;
      }
      bars
        .append("rect")
        .attr("x", xScale(index) ?? 0)
        .attr("y", yCount(count(bucket)))
        .attr("width", xScale.bandwidth())
        .attr("height", Math.max(yCount(0) - yCount(count(bucket)), 0))
        .attr("fill", BAR_COLOR);
    });

    const bandRight = (bandIndex: number): number =>
      (xScale(bandIndex) ?? 0) + xScale.bandwidth();
    const cdfLine = line<CdfPoint>()
      .x((point) => bandRight(point.bandIndex))
      .y((point) => yPct(point.cumulativePct))
      .curve(curveStepAfter);
    plot
      .append("path")
      .datum(cdfPoints)
      .attr("fill", "none")
      .attr("stroke", CDF_COLOR)
      .attr("stroke-width", 2)
      .attr("stroke-linejoin", "round")
      .attr("d", cdfLine);

    const xTickIndices = data
      .map((_, index) => index)
      .filter((index) => index % 2 === 0);
    plot
      .append("g")
      .attr("transform", `translate(0, ${innerHeight})`)
      .call(
        axisBottom(xScale)
          .tickValues(xTickIndices)
          .tickSizeOuter(0)
          .tickFormat((index: NumberValue) => {
            const bucket = data[Number(index)];
            if (bucket === undefined) {
              return "";
            }
            return `$${formatCompactNumber(low(bucket))}`;
          }),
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

    svg.on("mousemove", (event: MouseEvent) => {
      const [pointerX, pointerY] = pointer(event, container);
      const relX = pointerX - margins.left;
      const index = Math.min(
        data.length - 1,
        Math.max(0, Math.round(relX / xScale.step())),
      );
      const bucket = data[index];
      if (bucket === undefined) {
        return;
      }
      tooltip
        .style("display", null)
        .html(tooltipHtml(bucket, { count, pct, low, high, sum }, noun));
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
  }, [data, size, noun, count, pct, low, high, sum]);

  return (
    <div
      ref={containerRef}
      role="img"
      aria-label={`Histogram of ${noun.toLowerCase()} per post-fee PnL bucket with cumulative share step line`}
      className="relative w-full"
      style={{ height }}
    />
  );
}

export default BucketHistogramChart;
