import { useEffect, useRef, type JSX } from "react";
import { arc, pie, pointer, select, type PieArcDatum } from "d3";
import {
  formatCompactNumber,
  formatPercent,
  formatSignedUsdCompact,
} from "../../lib/format";
import type { WalletPnlPie } from "../../types/api/walletPnl";
import { useChartSize } from "./useChartSize";

/** Inner radius as a fraction of the outer radius (donut hole). */
const INNER_RADIUS_RATIO = 0.62;

/** Props for the PnL pie chart. */
export interface PieChartProps {
  /** Pie bands; slices are sized by `trader_count` in payload order. */
  data: readonly WalletPnlPie[];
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
 * Sums the trader counts across all bands for the donut center label.
 *
 * @param data - Pie bands.
 * @returns Total trader count.
 */
function totalTraders(data: readonly WalletPnlPie[]): number {
  return data.reduce((sum, band) => sum + band.trader_count, 0);
}

/**
 * Builds tooltip markup for one pie band: band header plus trader count,
 * share, and PnL sum rows.
 *
 * @param band - Hovered band.
 * @param color - Fill color of the hovered slice.
 * @returns Tooltip HTML string.
 */
function tooltipHtml(band: WalletPnlPie, color: string): string {
  return (
    `<div style="font-weight:600;">${band.pie_bucket}</div>` +
    `<div style="display:flex;align-items:center;gap:6px;margin-top:3px;">` +
    `<span style="width:8px;height:8px;border-radius:2px;background:${color};flex:none;"></span>` +
    `<span style="flex:1;color:#d4d4d4;">Traders</span>` +
    `<span style="font-variant-numeric:tabular-nums;">${band.trader_count}</span>` +
    `</div>` +
    `<div style="display:flex;align-items:center;gap:6px;margin-top:3px;">` +
    `<span style="flex:1;color:#d4d4d4;">Share</span>` +
    `<span style="font-variant-numeric:tabular-nums;">${formatPercent(band.trader_pct)}</span>` +
    `</div>` +
    `<div style="display:flex;align-items:center;gap:6px;margin-top:3px;">` +
    `<span style="flex:1;color:#d4d4d4;">PnL sum</span>` +
    `<span style="font-variant-numeric:tabular-nums;">${formatSignedUsdCompact(band.pnl_post_fee_sum)}</span>` +
    `</div>`
  );
}

/**
 * Donut chart of trader counts per coarse gain/loss band. Reading only —
 * slices carry no click interaction. Colors cycle the shared chart
 * palette (see {@link pieSliceColor}); the donut center shows the total
 * trader count. Zero-count bands render no slice but keep their palette
 * slot so legends stay aligned. React owns the container and lifecycle;
 * d3 owns the SVG and the tooltip. Without an explicit `height` the chart
 * fills its parent so stretched card layouts keep the donut centered;
 * a min-height fallback keeps the donut visible inside auto-height
 * parents (e.g. single-column mobile stacking) where `h-full` collapses.
 *
 * @param props - Pie bands and optional fixed chart height.
 * @returns The responsive chart element.
 */
export function PieChart({ data, height }: PieChartProps): JSX.Element {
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

    const arcGenerator = arc<PieArcDatum<WalletPnlPie>>()
      .innerRadius(innerRadius)
      .outerRadius(outerRadius);
    const pieGenerator = pie<WalletPnlPie>()
      .sort(null)
      .value((band) => band.trader_count);

    svg
      .append("g")
      .selectAll("path")
      .data(pieGenerator(data.filter((band) => band.trader_count > 0)))
      .enter()
      .append("path")
      .attr("transform", `translate(${centerX}, ${centerY})`)
      .attr("fill", (arcDatum: PieArcDatum<WalletPnlPie>) =>
        pieSliceColor(data.indexOf(arcDatum.data)),
      )
      .attr(
        "d",
        (arcDatum: PieArcDatum<WalletPnlPie>) => arcGenerator(arcDatum) ?? "",
      )
      .on("mouseenter", function highlight(this: SVGPathElement) {
        select(this).attr("fill-opacity", 0.8);
      })
      .on(
        "mousemove",
        (event: MouseEvent, arcDatum: PieArcDatum<WalletPnlPie>) => {
          const [pointerX, pointerY] = pointer(event, container);
          tooltip
            .style("display", null)
            .html(
              tooltipHtml(
                arcDatum.data,
                pieSliceColor(data.indexOf(arcDatum.data)),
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
        },
      )
      .on("mouseleave", function restore(this: SVGPathElement) {
        select(this).attr("fill-opacity", null);
        tooltip.style("display", "none");
      });

    svg
      .append("text")
      .attr("x", centerX)
      .attr("y", centerY - 2)
      .attr("text-anchor", "middle")
      .attr("font-size", 22)
      .attr("font-weight", 600)
      .attr("fill", "var(--pm-ink)")
      .text(formatCompactNumber(totalTraders(data)));
    svg
      .append("text")
      .attr("x", centerX)
      .attr("y", centerY + 16)
      .attr("text-anchor", "middle")
      .attr("font-size", 11)
      .attr("fill", "var(--pm-chart-axis)")
      .text("traders");

    return () => {
      svg.remove();
      tooltip.remove();
    };
  }, [data, size]);

  return (
    <div
      ref={containerRef}
      role="img"
      aria-label="Donut chart of trader counts per post-fee PnL band"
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
