import { useEffect, useRef, type JSX } from "react";
import { arc, pie, pointer, select, type PieArcDatum } from "d3";
import {
  formatCompactNumber,
  formatPercent,
  formatSignedUsdCompact,
} from "../../lib/format";
import { useChartSize } from "./useChartSize";

/** Inner radius as a fraction of the outer radius (donut hole). */
const INNER_RADIUS_RATIO = 0.62;

/** Accessors the pie needs off each row, so any band-shaped row works. */
export interface PieRow<T> {
  /** Reads the row's band label (e.g. "Small Gain ($0 to $100)"). */
  pieBucket: (row: T) => string;
  /** Reads the row's count for the slice size. */
  count: (row: T) => number;
  /** Reads the row's share-of-total percent for the tooltip. */
  pct: (row: T) => number;
  /** Reads the row's sum of post-fee PnL (USD) for the tooltip. */
  sum: (row: T) => number;
}

/** Props for the PnL pie chart. */
export interface PieChartProps<T> extends PieRow<T> {
  /** Pie bands; slices are sized by `count` in payload order. */
  data: readonly T[];
  /** Noun for the donut center and tooltips, e.g. "Traders" or "Positions". */
  noun: string;
  /** Fixed chart height in px; omit to fill the parent container's height. */
  height?: number;
}

/**
 * Resolves the fill color for the pie slice of the band at a data index.
 * Colors cycle through the shared `--pm-chart-1..4` palette; exported so
 * legends can show exactly the color the chart assigns to a band.
 *
 * @param index - Index of the band in the payload array.
 * @returns CSS color value for the slice fill.
 */
export function pieSliceColor(index: number): string {
  return `var(--pm-chart-${(index % 4) + 1})`;
}

/**
 * Builds tooltip markup for one pie band: band header plus count, share, and
 * PnL sum rows.
 *
 * @param band - Hovered band.
 * @param accessors - Field accessors for the hovered band.
 * @param color - Fill color of the hovered slice.
 * @param noun - Donut-center noun (e.g. "Traders"/"Positions").
 * @returns Tooltip HTML string.
 */
function tooltipHtml<T>(
  band: T,
  { pieBucket, count, pct, sum }: PieRow<T>,
  color: string,
  noun: string,
): string {
  return (
    `<div style="font-weight:600;">${pieBucket(band)}</div>` +
    `<div style="display:flex;align-items:center;gap:6px;margin-top:3px;">` +
    `<span style="width:8px;height:8px;border-radius:2px;background:${color};flex:none;"></span>` +
    `<span style="flex:1;color:#d4d4d4;">${noun}</span>` +
    `<span style="font-variant-numeric:tabular-nums;">${count(band)}</span>` +
    `</div>` +
    `<div style="display:flex;align-items:center;gap:6px;margin-top:3px;">` +
    `<span style="flex:1;color:#d4d4d4;">Share</span>` +
    `<span style="font-variant-numeric:tabular-nums;">${formatPercent(pct(band))}</span>` +
    `</div>` +
    `<div style="display:flex;align-items:center;gap:6px;margin-top:3px;">` +
    `<span style="flex:1;color:#d4d4d4;">PnL sum</span>` +
    `<span style="font-variant-numeric:tabular-nums;">${formatSignedUsdCompact(sum(band))}</span>` +
    `</div>`
  );
}

/**
 * Donut chart of counts per coarse gain/loss band. Reading only — slices
 * carry no click interaction. Colors cycle the shared chart palette (see
 * {@link pieSliceColor}); the donut center shows the total count. Zero-count
 * bands render no slice but keep their palette slot so legends stay aligned.
 *
 * React owns the container and lifecycle; d3 owns the SVG and the tooltip.
 * The row type is generic so both the trader-level (`WalletPnlPie`) and
 * per-position (`WalletPositionPie`) payloads can be rendered without
 * adaptation. Without an explicit `height` the chart fills its parent so
 * stretched card layouts keep the donut centered; a min-height fallback
 * keeps the donut visible inside auto-height parents (e.g. single-column
 * mobile stacking) where `h-full` collapses.
 *
 * @param props - Pie bands, field accessors, the count noun, and an optional
 *   fixed chart height.
 * @returns The responsive chart element.
 */
export function PieChart<T>({
  data,
  noun,
  height,
  pieBucket,
  count,
  pct,
  sum,
}: PieChartProps<T>): JSX.Element {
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

    const outerRadius = Math.min(size.width, size.height) / 2 - 6;
    const innerRadius = outerRadius * INNER_RADIUS_RATIO;
    const centerX = size.width / 2;
    const centerY = size.height / 2;

    const svg = select(container)
      .append("svg")
      .attr("width", size.width)
      .attr("height", size.height)
      .attr("viewBox", `0 0 ${size.width} ${size.height}`)
      .style("display", "block");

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

    const arcGenerator = arc<PieArcDatum<T>>()
      .innerRadius(innerRadius)
      .outerRadius(outerRadius);
    const pieGenerator = pie<T>()
      .sort(null)
      .value((band) => count(band));

    svg
      .append("g")
      .selectAll("path")
      .data(pieGenerator(data.filter((band) => count(band) > 0)))
      .enter()
      .append("path")
      .attr("transform", `translate(${centerX}, ${centerY})`)
      .attr("fill", (arcDatum: PieArcDatum<T>) =>
        pieSliceColor(data.indexOf(arcDatum.data)),
      )
      .attr("d", (arcDatum: PieArcDatum<T>) => arcGenerator(arcDatum) ?? "")
      .on("mouseenter", function highlight(this: SVGPathElement) {
        select(this).attr("fill-opacity", 0.8);
      })
      .on("mousemove", (event: MouseEvent, arcDatum: PieArcDatum<T>) => {
        const [pointerX, pointerY] = pointer(event, container);
        tooltip
          .style("display", null)
          .html(
            tooltipHtml(
              arcDatum.data,
              { pieBucket, count, pct, sum },
              pieSliceColor(data.indexOf(arcDatum.data)),
              noun,
            ),
          );
        const tooltipWidth = tooltip.node()?.offsetWidth ?? 170;
        const tooltipHeight = tooltip.node()?.offsetHeight ?? 90;
        const left =
          pointerX + 16 + tooltipWidth > size.width
            ? pointerX - 16 - tooltipWidth
            : pointerX + 16;
        const top = Math.max(
          Math.min(
            pointerY - tooltipHeight / 2,
            size.height - tooltipHeight - 8,
          ),
          8,
        );
        tooltip
          .style("left", `${Math.max(left, 8)}px`)
          .style("top", `${top}px`);
      })
      .on("mouseleave", function restore(this: SVGPathElement) {
        select(this).attr("fill-opacity", null);
        tooltip.style("display", "none");
      });

    const total = data.reduce((sumCount, band) => sumCount + count(band), 0);
    svg
      .append("text")
      .attr("x", centerX)
      .attr("y", centerY - 2)
      .attr("text-anchor", "middle")
      .attr("font-size", 22)
      .attr("font-weight", 600)
      .attr("fill", "var(--pm-ink)")
      .text(formatCompactNumber(total));
    svg
      .append("text")
      .attr("x", centerX)
      .attr("y", centerY + 16)
      .attr("text-anchor", "middle")
      .attr("font-size", 11)
      .attr("fill", "var(--pm-chart-axis)")
      .text(noun.toLowerCase());

    return () => {
      svg.remove();
      tooltip.remove();
    };
  }, [data, size, noun, pieBucket, count, pct, sum]);

  return (
    <div
      ref={containerRef}
      role="img"
      aria-label={`Donut chart of ${noun.toLowerCase()} per post-fee PnL band`}
      className={
        height === undefined
          ? "relative h-full min-h-56 w-full"
          : "relative w-full"
      }
      style={height === undefined ? undefined : { height }}
    />
  );
}

export default PieChart;
