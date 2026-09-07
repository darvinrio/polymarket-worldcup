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

/*
 * Tunable dimensions — every knob that reshapes the chart or its labels
 * lives here so they can be played with in one place.
 */

/** Radius of the center hole as a fraction of the outer radius. */
const HOLE_RADIUS_RATIO = 0.3;

/** Gap between the chart's outer edge and its container (px). */
const OUTER_PADDING = 4;

/** Extra radius reserved around the chart when callout labels render (px). */
const CALLOUT_GUTTER = 26;

/** Leader-line length from a segment's arc edge toward its callout (px). */
const CALLOUT_LEADER_LENGTH = 10;

/** Gap between a callout's leader-line end and its label text (px). */
const CALLOUT_TEXT_GAP = 5;

/** Minimum vertical gap between callout labels stacked on one side (px). */
const CALLOUT_MIN_GAP = 14;

/** |sin(mid-angle)| beyond which a callout anchors to a horizontal side. */
const CALLOUT_SIDE_SNAP_SIN = 0.3;

/** Minimum angular span (radians) for a segment to carry an in-arc label. */
const ARC_LABEL_MIN_SPAN_RAD = 0.3;

/** Font size shared by in-arc and callout labels (px). */
const ARC_LABEL_FONT_SIZE = 10;

/** Estimated label glyph width, in em per character. */
const ARC_LABEL_EM_PER_CHAR = 0.55;

/** How far past the ring band's thickness a label may extend, as a factor
 * of the band (long labels like "Market buys" slightly overflow their ring). */
const ARC_LABEL_MAX_BAND_FACTOR = 1.15;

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
  /**
   * Reads whether a segment must stay labeled even when too small for an
   * in-arc label — rendered as an external callout with a leader line.
   * Unflagged segments too small for an in-arc label stay unlabeled.
   */
  requireLabel?: (node: T) => boolean;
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
 * USD notional, and the segment's share of its IN/OUT half.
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
  return (
    `<div style="font-weight:600;">${accessors.label(node)}</div>` +
    `<div style="display:flex;align-items:center;gap:6px;margin-top:3px;">` +
    `<span style="width:8px;height:8px;border-radius:2px;background:${accessors.color(node)};flex:none;"></span>` +
    `<span style="flex:1;color:#d4d4d4;">USD</span>` +
    `<span style="font-variant-numeric:tabular-nums;">${formatUsdCompact(nodeUsd)}</span>` +
    `</div>` +
    `<div style="display:flex;align-items:center;gap:6px;margin-top:3px;">` +
    `<span style="flex:1;color:#d4d4d4;">Share of half</span>` +
    `<span style="font-variant-numeric:tabular-nums;">${formatPercent(shareOfHalfValue)}</span>` +
    `</div>`
  );
}

/** Where a segment's label renders: inside its arc, or as an external callout. */
type ArcLabelKind = "arc" | "callout";

/**
 * A planned label for one rendered segment (depth ≥ 2): either an in-arc
 * label centered on the segment, or an external callout for a segment
 * flagged via `requireLabel` that is too small to carry an in-arc label.
 */
interface ArcLabelPlan<T> {
  /** The rendered segment node. */
  node: HierarchyRectangularNode<T>;
  /** Where the label renders. */
  kind: ArcLabelKind;
  /** Mid-angle of the segment's arc, radians clockwise from 12 o'clock. */
  midAngle: number;
}

/**
 * Render geometry for one external callout: a leader line from the arc edge
 * outward along the segment's mid-angle, plus a label anchor whose y is
 * nudged so callouts on the same side keep a minimum vertical gap.
 */
interface CalloutLayout<T> {
  /** The rendered segment node. */
  node: HierarchyRectangularNode<T>;
  /** Leader-line start on the segment's arc edge (px). */
  edgeX: number;
  /** Leader-line start on the segment's arc edge (px). */
  edgeY: number;
  /** Leader-line end and label anchor x (px). */
  anchorX: number;
  /** Leader-line end and label anchor y, after collision nudging (px). */
  anchorY: number;
  /** SVG text-anchor for the label, from its side of the chart. */
  side: "start" | "end" | "middle";
  /** True when the label sits above the chart (anchor near 12 o'clock). */
  above: boolean;
}

/**
 * Estimates a label's rendered width from its character count, assuming
 * average glyphs at the shared label font size.
 *
 * @param text - Label text to estimate.
 * @returns Estimated text width in px.
 */
function labelWidthEstimate(text: string): number {
  return text.length * ARC_LABEL_EM_PER_CHAR * ARC_LABEL_FONT_SIZE;
}

/**
 * Resolves a segment's in-arc label rotation: the text runs radially
 * (reading outward on the right half), flipped +90° on the left half so
 * the glyphs stay upright.
 *
 * @param midAngle - Segment's mid-angle, radians clockwise from 12 o'clock.
 * @returns Clockwise SVG text rotation in degrees.
 */
function arcLabelRotation(midAngle: number): number {
  const midDegrees = (midAngle * 180) / Math.PI;
  return midAngle <= Math.PI ? midDegrees - 90 : midDegrees + 90;
}

/**
 * Decides each rendered segment's label: in-arc when the segment is wide
 * enough (angular span) and its label fits the ring band's thickness (with
 * the overflow tolerance), callout for flagged segments otherwise, and
 * nothing for the rest. The IN/OUT halves (depth 1) never carry labels.
 *
 * @param arcNodes - Rendered segments (depth ≥ 1).
 * @param labelText - Reads a node's display label.
 * @param requireLabel - Reads whether a node must stay labeled.
 * @param bandThickness - Ring band thickness the labels must fit (px).
 * @returns One plan per labeled segment, in node order.
 */
function planSegmentLabels<T>(
  arcNodes: readonly HierarchyRectangularNode<T>[],
  labelText: (node: T) => string,
  requireLabel: (node: T) => boolean,
  bandThickness: number,
): readonly ArcLabelPlan<T>[] {
  const plans: ArcLabelPlan<T>[] = [];
  for (const node of arcNodes) {
    if (node.depth < 2) {
      continue;
    }
    const midAngle = (node.x0 + node.x1) / 2;
    const fitsBand =
      labelWidthEstimate(labelText(node.data)) <=
      bandThickness * ARC_LABEL_MAX_BAND_FACTOR;
    if (node.x1 - node.x0 >= ARC_LABEL_MIN_SPAN_RAD && fitsBand) {
      plans.push({ node, kind: "arc", midAngle });
    } else if (requireLabel(node.data)) {
      plans.push({ node, kind: "callout", midAngle });
    }
  }
  return plans;
}

/**
 * Reports whether any flagged segment needs an external callout even at the
 * largest possible radius — its angular span is too small for an in-arc
 * label, or its label can't fit the thickest possible band. Drives the
 * gutter reservation before any radius is fixed (d3's partition layout is
 * radius-independent, so this can run after layout but before drawing).
 *
 * @param arcNodes - Rendered segments (depth ≥ 1).
 * @param labelText - Reads a node's display label.
 * @param requireLabel - Reads whether a node must stay labeled.
 * @param maxBandThickness - Ring band thickness at the largest radius (px).
 * @returns True when the callout gutter must be reserved.
 */
function needsCalloutGutter<T>(
  arcNodes: readonly HierarchyRectangularNode<T>[],
  labelText: (node: T) => string,
  requireLabel: (node: T) => boolean,
  maxBandThickness: number,
): boolean {
  return arcNodes.some(
    (node) =>
      node.depth >= 2 &&
      requireLabel(node.data) &&
      (node.x1 - node.x0 < ARC_LABEL_MIN_SPAN_RAD ||
        labelWidthEstimate(labelText(node.data)) >
          maxBandThickness * ARC_LABEL_MAX_BAND_FACTOR),
  );
}

/**
 * Resolves external callout geometry: each leader line starts on the arc
 * edge and runs outward along the segment's mid-angle; the label anchors
 * just past the line's end, on the start/end side per the mid-angle's
 * horizontal component (or top/bottom near the vertical), and labels on
 * the same side are nudged apart to keep a minimum vertical gap.
 *
 * @param plans - Label plans (callout entries are laid out).
 * @param centerX - Chart center x (px).
 * @param centerY - Chart center y (px).
 * @param outerRadius - Chart's outer radius (px).
 * @returns Callout layouts in plan order.
 */
function layoutCallouts<T>(
  plans: readonly ArcLabelPlan<T>[],
  centerX: number,
  centerY: number,
  outerRadius: number,
): readonly CalloutLayout<T>[] {
  const callouts: CalloutLayout<T>[] = [];
  for (const plan of plans) {
    if (plan.kind !== "callout") {
      continue;
    }
    const sin = Math.sin(plan.midAngle);
    const cos = Math.cos(plan.midAngle);
    const edgeRadius = outerRadius + 1;
    const anchorRadius = outerRadius + CALLOUT_LEADER_LENGTH;
    callouts.push({
      node: plan.node,
      edgeX: centerX + edgeRadius * sin,
      edgeY: centerY - edgeRadius * cos,
      anchorX: centerX + anchorRadius * sin,
      anchorY: centerY - anchorRadius * cos,
      side:
        sin > CALLOUT_SIDE_SNAP_SIN
          ? "start"
          : sin < -CALLOUT_SIDE_SNAP_SIN
            ? "end"
            : "middle",
      above: cos > 0,
    });
  }
  const sides: readonly CalloutLayout<T>["side"][] = ["start", "end", "middle"];
  for (const side of sides) {
    const group = callouts
      .filter((callout) => callout.side === side)
      .sort((a, b) => a.anchorY - b.anchorY);
    for (let i = 1; i < group.length; i += 1) {
      if (group[i].anchorY - group[i - 1].anchorY < CALLOUT_MIN_GAP) {
        group[i].anchorY = group[i - 1].anchorY + CALLOUT_MIN_GAP;
      }
    }
  }
  return callouts;
}

/**
 * Three-ring sunburst of where a wallet's money came from (IN) and where it
 * went (OUT), sized by USD: ring 1 splits IN | OUT 50/50, ring 2 shows the
 * halves' children, ring 3 nests leaves under Invested and Realized. The
 * center shows the signed post-fee PnL over a microlabel. Zero-USD segments
 * render no arc; segments carry no click interaction — hover shows a
 * tooltip (label, USD, share of half), swaps the center to the hovered
 * segment's label and USD, and brightens the fill.
 *
 * Segments carry labels: wide segments with a fitting label render it
 * centered in the arc, rotated radially (flipped upright on the left half),
 * in ink (near-black in light mode, near-white in dark mode); segments
 * flagged via `requireLabel` that are too small render an external callout
 * with a leader line, also ink; other small segments stay unlabeled. The
 * IN/OUT halves never carry labels (the table shows them as group
 * headings). Every dimension and label knob is a constant at the top of
 * this file.
 *
 * React owns the container and lifecycle; d3 owns the SVG and the tooltip.
 * The node type is generic with accessor props (same pattern as PieChart).
 * Colors come per node via the `color` accessor; shading by ring depth is
 * applied here through theme-driven fill-opacity (`--pm-sunburst-depth-*`
 * tokens in theme.css, lifted in dark mode for contrast). The container is
 * a keyboard-focusable image (`role="img"`) carrying the shared
 * focus-visible ring and an aria-label describing the halves.
 *
 * @param props - Half nodes, field accessors, the center value/label with
 *   its text color class, and the optional requireLabel accessor.
 * @returns The responsive chart element.
 */
export function SunburstChart<T>({
  data,
  centerValue,
  centerColor,
  centerLabel,
  requireLabel,
  height,
  label,
  usd,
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

    const mustLabel: (node: T) => boolean = requireLabel ?? (() => false);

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

    // Geometry comes after layout: d3's partition is radius-independent, so
    // the radii can react to whether a callout needs a reserved gutter.
    const centerX = size.width / 2;
    const centerY = size.height / 2;
    const maxOuterRadius =
      Math.min(size.width, size.height) / 2 - OUTER_PADDING;
    const maxBandThickness = (maxOuterRadius * (1 - HOLE_RADIUS_RATIO)) / 3;
    const outerRadius = needsCalloutGutter(
      arcNodes,
      label,
      mustLabel,
      maxBandThickness,
    )
      ? maxOuterRadius - CALLOUT_GUTTER
      : maxOuterRadius;
    const holeRadius = outerRadius * HOLE_RADIUS_RATIO;
    const ringThickness = (outerRadius - holeRadius) / 3;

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
          setCenter(
            formatUsdCompact(node.value ?? 0),
            label(node.data),
            "text-ink",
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
                { label, usd, color, childNodes },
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
          setCenter(centerValue, centerLabel, centerColor);
        },
      );

    // Label layer sits above the arcs but ignores the pointer so hover and
    // tooltips keep working underneath it.
    const labelPlans = planSegmentLabels(
      arcNodes,
      label,
      mustLabel,
      ringThickness,
    );
    const labelLayer = svg.append("g").style("pointer-events", "none");

    for (const plan of labelPlans) {
      if (plan.kind !== "arc") {
        continue;
      }
      const midRadius = holeRadius + (plan.node.depth - 0.5) * ringThickness;
      labelLayer
        .append("text")
        .attr(
          "transform",
          `translate(${centerX + midRadius * Math.sin(plan.midAngle)}, ${
            centerY - midRadius * Math.cos(plan.midAngle)
          }) rotate(${arcLabelRotation(plan.midAngle)})`,
        )
        .attr("text-anchor", "middle")
        .attr("dominant-baseline", "middle")
        .attr("font-size", ARC_LABEL_FONT_SIZE)
        .attr("font-weight", 500)
        .attr("fill", "var(--pm-ink)")
        .text(label(plan.node.data));
    }

    for (const callout of layoutCallouts(
      labelPlans,
      centerX,
      centerY,
      outerRadius,
    )) {
      labelLayer
        .append("line")
        .attr("x1", callout.edgeX)
        .attr("y1", callout.edgeY)
        .attr("x2", callout.anchorX)
        .attr("y2", callout.anchorY)
        .attr("stroke", "var(--pm-chart-axis)")
        .attr("stroke-width", 1);
      const textX =
        callout.side === "start"
          ? callout.anchorX + CALLOUT_TEXT_GAP
          : callout.side === "end"
            ? callout.anchorX - CALLOUT_TEXT_GAP
            : callout.anchorX;
      const textY =
        callout.side === "middle"
          ? callout.above
            ? callout.anchorY - CALLOUT_TEXT_GAP
            : callout.anchorY + ARC_LABEL_FONT_SIZE + 1
          : callout.anchorY + ARC_LABEL_FONT_SIZE * 0.35;
      labelLayer
        .append("text")
        .attr("x", textX)
        .attr("y", textY)
        .attr("text-anchor", callout.side)
        .attr("font-size", ARC_LABEL_FONT_SIZE)
        .attr("font-weight", 500)
        .attr("fill", "var(--pm-ink)")
        .text(label(callout.node.data));
    }

    const centerValueText = svg
      .append("text")
      .attr("x", centerX)
      .attr("y", centerY - 2)
      .attr("text-anchor", "middle")
      .attr("font-weight", 600)
      .attr("fill", "currentColor");
    const centerLabelText = svg
      .append("text")
      .attr("x", centerX)
      .attr("text-anchor", "middle")
      .attr("font-size", 10)
      .attr("fill", "var(--pm-chart-axis)");

    /**
     * Swaps the donut's center content: the value's font size refits the
     * hole for the new string, the microlabel re-anchors below it, and the
     * value's text-color class is applied verbatim (the PnL class by
     * default, neutral ink while hovering a segment).
     *
     * @param value - Preformatted center value, e.g. "+$1.2K".
     * @param labelText - Center microlabel, uppercased in place.
     * @param valueClass - Tailwind text color class for the value.
     */
    const setCenter = (
      value: string,
      labelText: string,
      valueClass: string,
    ): void => {
      const fontSize = centerValueFontSize(holeRadius, value);
      centerValueText
        .attr("font-size", fontSize)
        .attr("class", valueClass)
        .text(value);
      centerLabelText
        .attr("y", centerY + fontSize * 0.35 + 9)
        .text(labelText.toUpperCase());
    };
    setCenter(centerValue, centerLabel, centerColor);

    return () => {
      svg.remove();
      tooltip.remove();
    };
  }, [
    data,
    size,
    label,
    usd,
    color,
    childNodes,
    centerValue,
    centerColor,
    centerLabel,
    requireLabel,
  ]);

  return (
    <div
      ref={containerRef}
      role="img"
      aria-label="Sunburst chart of wallet cashflow: money in (blue) versus money out (yellow)"
      tabIndex={0}
      className={
        (height === undefined
          ? "relative h-full min-h-96 w-full"
          : "relative w-full") +
        " focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      }
      style={height === undefined ? undefined : { height }}
    />
  );
}

export default SunburstChart;
