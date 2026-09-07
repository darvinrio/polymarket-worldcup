import { useEffect, useRef, type JSX } from "react";
import {
  arc,
  hierarchy,
  partition,
  pointer,
  select,
  type HierarchyRectangularNode,
} from "d3";
import { formatPercent, formatUsdCompact } from "../../lib/format";
import { useChartSize } from "./useChartSize";

/** Radius of the center hole as a fraction of the outer radius. */
const HOLE_RADIUS_RATIO = 0.4;

/** Gap between the chart's outer edge and its container (px). */
const OUTER_PADDING = 4;

/** How much hovering brightens a segment's fill-opacity (clamped at 1). */
const HOVER_OPACITY_BOOST = 0.25;

/** Rough glyph width of the center value, in em per character (tabular digits). */
const CENTER_VALUE_EM_PER_CHAR = 0.6;

/** Upper bound of the center value's font size (px). */
const CENTER_VALUE_MAX_FONT_SIZE = 16;

/** Lower bound of the center value's font size (px). */
const CENTER_VALUE_MIN_FONT_SIZE = 11;

/**
 * Inline fill-opacity style for a segment's ring depth. The value is a
 * `--pm-sunburst-depth-*` theme token (see theme.css) so dark mode can lift
 * the shading for contrast; hover brightens via calc() on the same token.
 *
 * @param depth - Ring depth of the segment (1 = IN/OUT halves, 3 = leaves).
 * @returns CSS fill-opacity value for the segment.
 */
function depthFillOpacity(depth: number): string {
  return `var(--pm-sunburst-depth-${depth})`;
}

/** Minimum container width/height (px) below which nothing renders. */
const MIN_SIZE = 120;

/**
 * Accessors the sunburst needs off each tree node, so any tree-shaped node
 * works — the wallet cashflow tree being the first consumer.
 */
export interface SunburstNode<T> {
  /** Reads the node's display label (e.g. "Invested"). */
  label: (node: T) => string;
  /** Reads the node's USD notional (≥ 0); internal nodes carry subtotals. */
  usd: (node: T) => number;
  /** Reads the node's transaction count, or null when it has none. */
  count: (node: T) => number | null;
  /** Reads the node's CSS fill color. */
  color: (node: T) => string;
  /** Reads the node's children in display order; empty for leaves. */
  childNodes: (node: T) => readonly T[];
}

/** Props for the cashflow sunburst chart. */
export interface SunburstChartProps<T> extends SunburstNode<T> {
  /** Top-level half nodes (IN, OUT), laid out clockwise from 12 o'clock. */
  data: readonly T[];
  /** Preformatted signed center value, e.g. "+$1.2K". */
  centerValue: string;
  /** Tailwind text color class for the center value, e.g. "text-chart-2". */
  centerColor: string;
  /** Center microlabel rendered under the value, e.g. "PnL post-fee". */
  centerLabel: string;
  /** Fixed chart height in px; omit to fill the parent container's height. */
  height?: number;
}

/**
 * Internal hierarchy datum: either the wrapper root (so two halves can
 * share one d3 hierarchy) or a user node. The wrapper exists only at
 * depth 0 and never renders.
 */
type SunburstRoot<T> = { readonly isRoot: true; readonly nodes: readonly T[] };
type SunburstDatum<T> = SunburstRoot<T> | T;

/**
 * Roughly estimates the center value's font size so it fits the hole: the
 * value may span ~90% of the hole's diameter at ~0.6em per character,
 * clamped to a legible 11–16px band.
 *
 * @param holeRadius - Radius of the center hole in px.
 * @param value - The preformatted center value whose width to fit.
 * @returns Font size in px.
 */
function centerValueFontSize(holeRadius: number, value: string): number {
  const holeDiameterSpan = holeRadius * 2 * 0.9;
  return Math.max(
    CENTER_VALUE_MIN_FONT_SIZE,
    Math.min(
      CENTER_VALUE_MAX_FONT_SIZE,
      holeDiameterSpan / (CENTER_VALUE_EM_PER_CHAR * value.length),
    ),
  );
}

/**
 * Type guard separating the wrapper root from user nodes so downstream
 * accessors can narrow `SunburstDatum<T>` back to `T`.
 *
 * @param datum - Hierarchy datum to test.
 * @returns True when the datum is the wrapper root.
 */
function isRootDatum<T>(datum: SunburstDatum<T>): datum is SunburstRoot<T> {
  return datum !== null && typeof datum === "object" && "isRoot" in datum;
}

/**
 * Resolves a segment's share of its IN/OUT half as 0–100. Depth-1 halves
 * report their share of the whole ring instead (always 50% with balanced
 * halves).
 *
 * @param node - Rendered segment node.
 * @returns Share percentage of the segment's half (or the ring, for halves).
 */
function shareOfHalf<T>(node: HierarchyRectangularNode<T>): number {
  const segmentUsd = node.value ?? 0;
  const halfUsd =
    node.depth === 1
      ? (node.parent?.value ?? 0)
      : (node.ancestors().find((ancestor) => ancestor.depth === 1)?.value ?? 0);
  return halfUsd > 0 ? (segmentUsd / halfUsd) * 100 : 0;
}

/**
 * Builds tooltip markup for one segment: label header with a color chip,
 * USD notional, transaction count when the node has one, and the segment's
 * share of its IN/OUT half.
 *
 * @param node - Hovered user node.
 * @param accessors - Field accessors for the hovered node.
 * @param nodeUsd - Segment USD (the node's summed d3 value).
 * @param shareOfHalfValue - Segment share of its half, as 0–100.
 * @returns Tooltip HTML string.
 */
function segmentTooltipHtml<T>(
  node: T,
  accessors: SunburstNode<T>,
  nodeUsd: number,
  shareOfHalfValue: number,
): string {
  const countValue = accessors.count(node);
  return (
    `<div style="font-weight:600;">${accessors.label(node)}</div>` +
    `<div style="display:flex;align-items:center;gap:6px;margin-top:3px;">` +
    `<span style="width:8px;height:8px;border-radius:2px;background:${accessors.color(node)};flex:none;"></span>` +
    `<span style="flex:1;color:#d4d4d4;">USD</span>` +
    `<span style="font-variant-numeric:tabular-nums;">${formatUsdCompact(nodeUsd)}</span>` +
    `</div>` +
    (countValue === null
      ? ""
      : `<div style="display:flex;align-items:center;gap:6px;margin-top:3px;">` +
        `<span style="flex:1;color:#d4d4d4;">Count</span>` +
        `<span style="font-variant-numeric:tabular-nums;">${String(countValue)}</span>` +
        `</div>`) +
    `<div style="display:flex;align-items:center;gap:6px;margin-top:3px;">` +
    `<span style="flex:1;color:#d4d4d4;">Share of half</span>` +
    `<span style="font-variant-numeric:tabular-nums;">${formatPercent(shareOfHalfValue)}</span>` +
    `</div>`
  );
}

/**
 * Three-ring sunburst of where a wallet's money came from (IN) and where it
 * went (OUT), sized by USD: ring 1 splits IN | OUT 50/50, ring 2 shows the
 * halves' children, ring 3 nests leaves under Invested and Realized. The
 * center shows the signed post-fee PnL over a microlabel. Zero-USD segments
 * render no arc; segments carry no click interaction — hover shows a
 * tooltip (label, USD, count, share of half) and brightens the fill.
 *
 * React owns the container and lifecycle; d3 owns the SVG and the tooltip.
 * The node type is generic with accessor props (same pattern as PieChart).
 * Colors come per node via the `color` accessor; shading by ring depth is
 * applied here through theme-driven fill-opacity (`--pm-sunburst-depth-*`
 * tokens in theme.css, lifted in dark mode for contrast). The container is
 * a keyboard-focusable image (`role="img"`) carrying the shared
 * focus-visible ring and an aria-label describing the halves.
 *
 * @param props - Half nodes, field accessors, and the center value/label
 *   with its text color class.
 * @returns The responsive chart element.
 */
export function SunburstChart<T>({
  data,
  centerValue,
  centerColor,
  centerLabel,
  height,
  label,
  usd,
  count,
  color,
  childNodes,
}: SunburstChartProps<T>): JSX.Element {
  const containerRef = useRef<HTMLDivElement>(null);
  const size = useChartSize(containerRef);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || size.width < MIN_SIZE || size.height < MIN_SIZE) {
      return undefined;
    }

    const centerX = size.width / 2;
    const centerY = size.height / 2;
    const outerRadius = Math.min(size.width, size.height) / 2 - OUTER_PADDING;
    const holeRadius = outerRadius * HOLE_RADIUS_RATIO;
    const ringThickness = (outerRadius - holeRadius) / 3;

    // Visible tree: zero-USD segments drop out; parents whose children all
    // drop become leaves sized by their own USD.
    const rootNode = hierarchy<SunburstDatum<T>>(
      { isRoot: true, nodes: data },
      (datum) => {
        const kids = isRootDatum(datum) ? datum.nodes : childNodes(datum);
        const visible = kids.filter((kid) => usd(kid) > 0);
        return visible.length > 0 ? visible : null;
      },
    ).sum((datum) =>
      isRootDatum(datum) || childNodes(datum).length > 0 ? 0 : usd(datum),
    );

    if ((rootNode.value ?? 0) <= 0) {
      return undefined;
    }

    const layoutRoot = partition<SunburstDatum<T>>().size([2 * Math.PI, 1])(
      rootNode,
    );

    // The wrapper datum exists only at depth 0; every rendered node wraps a
    // user node, so the cast is safe.
    const arcNodes = layoutRoot
      .descendants()
      .filter((node) => node.depth >= 1)
      .map((node) => node as HierarchyRectangularNode<T>);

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
      .style("min-width", "172px")
      .style("padding", "8px 10px")
      .style("border-radius", "8px")
      .style("background", "rgba(23, 23, 23, 0.92)")
      .style("border", "1px solid var(--pm-border)")
      .style("color", "#fafafa")
      .style("font-size", "11px")
      .style("line-height", "1.4")
      .style("box-shadow", "0 4px 12px rgba(0, 0, 0, 0.25)");

    const arcGenerator = arc<HierarchyRectangularNode<T>>()
      .startAngle((node) => node.x0)
      .endAngle((node) => node.x1)
      .innerRadius((node) => holeRadius + (node.depth - 1) * ringThickness)
      .outerRadius((node) => holeRadius + node.depth * ringThickness);

    svg
      .append("g")
      .selectAll("path")
      .data(arcNodes)
      .enter()
      .append("path")
      .attr("transform", `translate(${centerX}, ${centerY})`)
      .attr("fill", (node) => color(node.data))
      .style("fill-opacity", (node) => depthFillOpacity(node.depth))
      .attr("stroke", "var(--pm-surface)")
      .attr("stroke-width", 1)
      .attr("d", (node) => arcGenerator(node) ?? "")
      .on(
        "mouseenter",
        function highlight(
          this: SVGPathElement,
          _event: MouseEvent,
          node: HierarchyRectangularNode<T>,
        ) {
          select(this).style(
            "fill-opacity",
            `calc(${depthFillOpacity(node.depth)} + ${HOVER_OPACITY_BOOST})`,
          );
        },
      )
      .on(
        "mousemove",
        (event: MouseEvent, node: HierarchyRectangularNode<T>) => {
          const [pointerX, pointerY] = pointer(event, container);
          tooltip
            .style("display", null)
            .html(
              segmentTooltipHtml(
                node.data,
                { label, usd, count, color, childNodes },
                node.value ?? 0,
                shareOfHalf(node),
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
      .on(
        "mouseleave",
        function restore(
          this: SVGPathElement,
          _event: MouseEvent,
          node: HierarchyRectangularNode<T>,
        ) {
          select(this).style("fill-opacity", depthFillOpacity(node.depth));
          tooltip.style("display", "none");
        },
      );

    const centerFontSize = centerValueFontSize(holeRadius, centerValue);
    svg
      .append("text")
      .attr("x", centerX)
      .attr("y", centerY - 2)
      .attr("text-anchor", "middle")
      .attr("font-size", centerFontSize)
      .attr("font-weight", 600)
      .attr("class", centerColor)
      .attr("fill", "currentColor")
      .text(centerValue);
    svg
      .append("text")
      .attr("x", centerX)
      .attr("y", centerY + centerFontSize * 0.35 + 9)
      .attr("text-anchor", "middle")
      .attr("font-size", 10)
      .attr("fill", "var(--pm-chart-axis)")
      .text(centerLabel.toUpperCase());

    return () => {
      svg.remove();
      tooltip.remove();
    };
  }, [
    data,
    size,
    label,
    usd,
    count,
    color,
    childNodes,
    centerValue,
    centerColor,
    centerLabel,
  ]);

  return (
    <div
      ref={containerRef}
      role="img"
      aria-label="Sunburst chart of wallet cashflow: money in (blue) versus money out (yellow)"
      tabIndex={0}
      className={
        (height === undefined
          ? "relative h-full min-h-56 w-full"
          : "relative w-full") +
        " focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      }
      style={height === undefined ? undefined : { height }}
    />
  );
}

export default SunburstChart;
