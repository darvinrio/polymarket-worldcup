import { useEffect, useRef, type JSX } from "react";
import { hierarchy, select, treemap, type HierarchyRectangularNode } from "d3";
import { useChartSize } from "./useChartSize";

/*
 * Tunable dimensions — every knob that reshapes the chart or its labels
 * lives here so they can be played with in one place.
 */

/** Gap between adjacent tiles and around group frames (px). */
const TILE_PADDING = 2;

/** Height of the header strip reserved above a group's children (px). */
const GROUP_HEADER_HEIGHT = 18;

/** Font size shared by group headers and aggregate-tile labels (px). */
const LABEL_FONT_SIZE = 10;

/** Estimated label glyph width, in em per character. */
const LABEL_EM_PER_CHAR = 0.55;

/** Horizontal padding around in-tile label text (px). */
const LABEL_PADDING = 5;

/** Minimum container width/height (px) below which nothing renders. */
const MIN_SIZE = 120;

/**
 * Accessors the treemap needs off each node, so any tree-shaped node works
 * — the wallet PnL treemap being the first consumer.
 */
export interface TreemapNode<T> {
  /** Reads the node's display label (groups, aggregate tiles, leaves). */
  label: (node: T) => string;
  /** Reads the node's non-negative magnitude driving its tile area. */
  value: (node: T) => number;
  /** Reads the node's CSS fill color. */
  color: (node: T) => string;
  /** Reads the node's CSS fill-opacity (e.g. dimmed aggregate tiles). */
  fillOpacity: (node: T) => string;
  /** Reads the node's children in display order; empty for leaf tiles. */
  childNodes: (node: T) => readonly T[];
}

/** Props for the treemap chart. */
export interface TreemapChartProps<T> extends TreemapNode<T> {
  /** Top-level nodes (leaf tiles, or Gains/Losses-style groups). */
  data: readonly T[];
  /**
   * Reads whether a leaf tile must carry its label even when small —
   * rendered top-left and truncated to the tile width. Unflagged leaves
   * stay unlabeled.
   */
  requireLabel?: (node: T) => boolean;
  /** Fixed chart height in px; omit to fill the parent container's height. */
  height?: number;
}

/**
 * Internal hierarchy datum: either the wrapper root (so top-level nodes can
 * share one d3 hierarchy) or a user node. The wrapper exists only at depth
 * 0 and never renders.
 */
type TreemapRoot<T> = { readonly isRoot: true; readonly nodes: readonly T[] };
type TreemapDatum<T> = TreemapRoot<T> | T;

/**
 * Type guard separating the wrapper root from user nodes so downstream
 * accessors can narrow `TreemapDatum<T>` back to `T`.
 *
 * @param datum - Hierarchy datum to test.
 * @returns True when the datum is the wrapper root.
 */
function isRootDatum<T>(datum: TreemapDatum<T>): datum is TreemapRoot<T> {
  return datum !== null && typeof datum === "object" && "isRoot" in datum;
}

/**
 * Roughly estimates a label's rendered width from its character count,
 * assuming average glyphs at the shared label font size.
 *
 * @param text - Label text to estimate.
 * @returns Estimated text width in px.
 */
function labelWidthEstimate(text: string): number {
  return text.length * LABEL_EM_PER_CHAR * LABEL_FONT_SIZE;
}

/**
 * Truncates a label with an ellipsis so its estimated width fits `maxWidth`.
 * Labels already fitting render unchanged; zero-width budgets return "".
 *
 * @param text - Label text to fit.
 * @param maxWidth - Available horizontal space in px.
 * @returns The original label, or a truncated one ending in "…".
 */
function fitLabel(text: string, maxWidth: number): string {
  if (maxWidth <= 0) {
    return "";
  }
  if (labelWidthEstimate(text) <= maxWidth) {
    return text;
  }
  const maxChars = Math.max(
    0,
    Math.floor(maxWidth / (LABEL_EM_PER_CHAR * LABEL_FONT_SIZE)) - 1,
  );
  return maxChars > 0 ? `${text.slice(0, maxChars)}…` : "";
}

/**
 * Treemap of nested-value nodes sized by area: each leaf tile's area is
 * proportional to its `value` magnitude, laid out with d3's squarified
 * treemap. Nodes with children render as group frames — a flat header strip
 * (reserved via the layout's top padding) over their nested tiles — while
 * leaves render as colored rectangles, dimmed per their `fillOpacity`
 * accessor. Zero-value leaves drop out; parents whose children all drop
 * render as leaves of their own (zero) value and disappear too. Leaf tiles
 * flagged via `requireLabel` carry a top-left label truncated to the tile
 * width; other leaves stay unlabeled.
 *
 * React owns the container and lifecycle; d3 owns the SVG. The node type is
 * generic with accessor props (same pattern as SunburstChart). Colors come
 * per node via the `color` accessor. The container is a keyboard-focusable
 * image (`role="img"`) carrying the shared focus-visible ring.
 *
 * @param props - Top-level nodes, field accessors, the optional
 *   requireLabel accessor, and the optional fixed height.
 * @returns The responsive chart element.
 */
export function TreemapChart<T>({
  data,
  requireLabel,
  height,
  label,
  value,
  color,
  fillOpacity,
  childNodes,
}: TreemapChartProps<T>): JSX.Element {
  const containerRef = useRef<HTMLDivElement>(null);
  const size = useChartSize(containerRef);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || size.width < MIN_SIZE || size.height < MIN_SIZE) {
      return undefined;
    }

    const mustLabel: (node: T) => boolean = requireLabel ?? (() => false);

    // Visible tree: zero-value leaves drop out; parents whose children all
    // drop have no children themselves, so their zero sum removes them too.
    const rootNode = hierarchy<TreemapDatum<T>>(
      { isRoot: true, nodes: data },
      (datum) => {
        if (isRootDatum(datum)) {
          return datum.nodes;
        }
        const kids = childNodes(datum).filter((kid) => value(kid) > 0);
        return kids.length > 0 ? kids : null;
      },
    )
      .sum((datum) =>
        isRootDatum(datum) || childNodes(datum).length > 0 ? 0 : value(datum),
      )
      .sort((a, b) => (b.value ?? 0) - (a.value ?? 0));

    if ((rootNode.value ?? 0) <= 0) {
      return undefined;
    }

    // Group frames reserve a header strip above their children; the wrapper
    // root (depth 0) must not reserve one for the whole chart.
    const layoutRoot = treemap<TreemapDatum<T>>()
      .size([size.width, size.height])
      .paddingInner(TILE_PADDING)
      .paddingTop((node) =>
        node.depth > 0 && node.children !== undefined ? GROUP_HEADER_HEIGHT : 0,
      )(rootNode);

    // The wrapper datum exists only at depth 0; every rendered node wraps a
    // user node, so the cast is safe.
    const renderNodes = layoutRoot
      .descendants()
      .filter((node) => node.depth >= 1)
      .map((node) => node as HierarchyRectangularNode<T>);

    const svg = select(container)
      .append("svg")
      .attr("width", size.width)
      .attr("height", size.height)
      .attr("viewBox", `0 0 ${size.width} ${size.height}`)
      .style("display", "block");

    svg
      .append("g")
      .selectAll("rect")
      .data(renderNodes)
      .enter()
      .append("rect")
      .attr("x", (node) => node.x0)
      .attr("y", (node) => node.y0)
      .attr("width", (node) => Math.max(0, node.x1 - node.x0))
      .attr("height", (node) => Math.max(0, node.y1 - node.y0))
      .attr("fill", (node) =>
        node.children ? "var(--pm-surface)" : color(node.data),
      )
      .style("fill-opacity", (node) =>
        node.children ? "1" : fillOpacity(node.data),
      )
      .attr("stroke", (node) => (node.children ? "var(--pm-border)" : "none"))
      .attr("stroke-width", 1);

    // Label layer sits above the tiles but ignores the pointer so hover
    // interactions keep working underneath it.
    const labelLayer = svg.append("g").style("pointer-events", "none");

    for (const node of renderNodes) {
      const width = node.x1 - node.x0;
      const tileHeight = node.y1 - node.y0;
      if (node.children) {
        labelLayer
          .append("text")
          .attr("x", node.x0 + LABEL_PADDING)
          .attr("y", node.y0 + LABEL_PADDING + LABEL_FONT_SIZE)
          .attr("font-size", LABEL_FONT_SIZE)
          .attr("font-weight", 600)
          .attr("fill", "var(--pm-chart-axis)")
          .text(label(node.data).toUpperCase());
        continue;
      }
      if (!mustLabel(node.data)) {
        continue;
      }
      if (
        width < 2 * LABEL_PADDING + 12 ||
        tileHeight < LABEL_FONT_SIZE + 2 * LABEL_PADDING
      ) {
        continue;
      }
      labelLayer
        .append("text")
        .attr("x", node.x0 + LABEL_PADDING)
        .attr("y", node.y0 + LABEL_PADDING + LABEL_FONT_SIZE)
        .attr("font-size", LABEL_FONT_SIZE)
        .attr("font-weight", 500)
        .attr("fill", "var(--pm-ink)")
        .text(fitLabel(label(node.data), width - 2 * LABEL_PADDING));
    }

    return () => {
      svg.remove();
    };
  }, [data, size, label, value, color, fillOpacity, childNodes, requireLabel]);

  return (
    <div
      ref={containerRef}
      role="img"
      aria-label="Treemap chart: tile area scales with each node's value magnitude"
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

export default TreemapChart;
