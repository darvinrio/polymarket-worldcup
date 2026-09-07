import { useMemo, useState, type JSX } from "react";
import { TreemapChart } from "./charts/TreemapChart";
import { formatSignedUsd, formatSignedUsdCompact } from "../lib/format";
import {
  PNL_POST_FEE,
  POSITION_KEY,
  QUESTION,
  TOKEN_OUTCOME,
  type WalletPosition,
} from "../types/api/walletDetail";

/** Shared card shell, matching ChartCard / TraderRankingTable. */
const CARD_CLASSES =
  "flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-surface p-4 shadow-sm";

/**
 * Number of positions rendered as individual tiles, ranked by
 * |pnl_post_fee|; the rest fold into the "Other" aggregate tiles.
 */
const TOP_N = 20;

/** Semantic gain/loss fills, same pairing as WalletSummaryCard. */
const GAIN_COLOR = "var(--pm-chart-2)";
const LOSS_COLOR = "var(--pm-chart-1)";

/** Fill-opacity of the dimmed "Other" aggregate tiles (same hue). */
const OTHER_FILL_OPACITY = "0.55";

/** Fixed treemap height (px). */
const CHART_HEIGHT = 420;

/**
 * Treemap layout mode: `all` lays the top tiles plus "Other" aggregates in
 * one flat treemap; `split` nests them under Gains / Losses group headers.
 */
type TreemapMode = "all" | "split";

/**
 * One node of the wallet PnL treemap: a leaf position tile, an "Other"
 * aggregate tile, or a Gains/Losses group holding children.
 */
interface PnlTile {
  /** Stable React/d3 key, e.g. the position key or "other-gains". */
  key: string;
  /** Display label for group headers and aggregate-tile labels. */
  label: string;
  /** Full market question text (empty for groups). */
  question: string;
  /** Token outcome, e.g. "YES" (empty for groups). */
  outcome: string;
  /** Signed post-fee PnL in USD (groups carry their subtotal). */
  pnl: number;
  /** Non-negative magnitude driving the tile's area (0 for groups). */
  magnitude: number;
  /** CSS fill color (a `--pm-chart-*` token reference). */
  color: string;
  /** CSS fill-opacity (dimmed for aggregate tiles). */
  fillOpacity: string;
  /** Marks "Other" aggregate tiles that must stay labeled. */
  aggregate: boolean;
  /** Hidden position count carried by an "Other" tile (0 otherwise). */
  hiddenCount: number;
  /** Child nodes in display order; empty for leaf tiles. */
  children: readonly PnlTile[];
}

/**
 * Builds a leaf tile for one resolved position from its tuple fields.
 *
 * @param position - Position tuple to visualize.
 * @returns A leaf tile colored by the PnL sign, sized by |pnl_post_fee|.
 */
function positionTile(position: WalletPosition): PnlTile {
  const pnl = position[PNL_POST_FEE];
  const question = position[QUESTION];
  return {
    key: position[POSITION_KEY],
    label: question,
    question,
    outcome: position[TOKEN_OUTCOME],
    pnl,
    magnitude: Math.abs(pnl),
    color: pnl > 0 ? GAIN_COLOR : LOSS_COLOR,
    fillOpacity: "1",
    aggregate: false,
    hiddenCount: 0,
    children: [],
  };
}

/**
 * Builds an "Other" aggregate tile folding every hidden position of one
 * sign into a single dimmed tile: its area is the hidden positions' summed
 * |pnl| (all same sign, so the signed sum works) and its label carries the
 * hidden position count.
 *
 * @param hidden - Positions ranked below the top-N cap.
 * @param sign - Which aggregate to build, "gains" or "losses".
 * @returns The aggregate tile, or null when no hidden position matches.
 */
function aggregateTile(
  hidden: readonly WalletPosition[],
  sign: "gains" | "losses",
): PnlTile | null {
  const matching = hidden.filter((position) =>
    sign === "gains" ? position[PNL_POST_FEE] > 0 : position[PNL_POST_FEE] < 0,
  );
  if (matching.length === 0) {
    return null;
  }
  const pnl = matching.reduce(
    (sum, position) => sum + position[PNL_POST_FEE],
    0,
  );
  return {
    key: `other-${sign}`,
    label: `Other ${sign} (${matching.length})`,
    question: `${matching.length} hidden positions`,
    outcome: "",
    pnl,
    magnitude: Math.abs(pnl),
    color: sign === "gains" ? GAIN_COLOR : LOSS_COLOR,
    fillOpacity: OTHER_FILL_OPACITY,
    aggregate: true,
    hiddenCount: matching.length,
    children: [],
  };
}

/**
 * Builds a Gains/Losses group frame wrapping its tiles.
 *
 * @param label - Group header label, e.g. "Gains".
 * @param color - Group fill color (the frame is surface-tinted; the color
 *   documents the group's family).
 * @param children - Tiles nested under the group.
 * @returns A group node sized by its children's total magnitude.
 */
function groupTile(
  label: string,
  color: string,
  children: readonly PnlTile[],
): PnlTile {
  const pnl = children.reduce((sum, child) => sum + child.pnl, 0);
  return {
    key: `group-${label.toLowerCase()}`,
    label,
    question: "",
    outcome: "",
    pnl,
    magnitude: Math.abs(pnl),
    color,
    fillOpacity: "1",
    aggregate: false,
    hiddenCount: 0,
    children,
  };
}

/**
 * Maps the wallet's position tuples to treemap nodes: zero-pnl positions
 * drop out, the rest rank by |pnl_post_fee| with the top TOP_N as
 * individual tiles and the remainder folded into "Other gains" / "Other
 * losses" aggregates (one per sign, omitted when empty). `all` returns a
 * flat list; `split` nests the tiles under Gains / Losses group frames.
 *
 * @param positions - Position tuples (post-fee PnL descending, backend
 *   order — re-ranked by |pnl_post_fee| here).
 * @param mode - Treemap layout mode.
 * @returns Top-level treemap nodes for the requested mode.
 */
function buildTreemapTiles(
  positions: readonly WalletPosition[],
  mode: TreemapMode,
): readonly PnlTile[] {
  const nonZero = positions.filter((position) => position[PNL_POST_FEE] !== 0);
  const ranked = [...nonZero].sort(
    (a, b) => Math.abs(b[PNL_POST_FEE]) - Math.abs(a[PNL_POST_FEE]),
  );
  const topTiles = ranked.slice(0, TOP_N).map(positionTile);
  const otherGains = aggregateTile(ranked.slice(TOP_N), "gains");
  const otherLosses = aggregateTile(ranked.slice(TOP_N), "losses");

  if (mode === "all") {
    return [
      ...topTiles,
      ...(otherGains === null ? [] : [otherGains]),
      ...(otherLosses === null ? [] : [otherLosses]),
    ];
  }

  const gains = [
    ...topTiles.filter((tile) => tile.pnl > 0),
    ...(otherGains === null ? [] : [otherGains]),
  ];
  const losses = [
    ...topTiles.filter((tile) => tile.pnl < 0),
    ...(otherLosses === null ? [] : [otherLosses]),
  ];
  return [
    ...(gains.length === 0 ? [] : [groupTile("Gains", GAIN_COLOR, gains)]),
    ...(losses.length === 0 ? [] : [groupTile("Losses", LOSS_COLOR, losses)]),
  ];
}

/**
 * Builds a leaf tile's in-tile label lines, top-down: the question, the
 * outcome, and the compact signed PnL. Aggregate tiles label with their
 * identity (which carries the hidden count) and compact PnL. The chart
 * anchors the last line to the tile's bottom edge and truncates each line
 * to the tile width, dropping empties.
 *
 * @param tile - Tile to label.
 * @returns Label lines, top-down (empty for group frames).
 */
function tileLabelLines(tile: PnlTile): readonly string[] {
  if (tile.children.length > 0) {
    return [];
  }
  if (tile.aggregate) {
    return [tile.label, formatSignedUsdCompact(tile.pnl)];
  }
  return [
    tile.question,
    tile.outcome.toUpperCase(),
    formatSignedUsdCompact(tile.pnl),
  ];
}

/**
 * Builds the hover tooltip for one tile: the full question, outcome, and
 * exact signed PnL for leaf positions; the aggregate's identity plus its
 * hidden count and exact PnL; the group's label plus its signed subtotal.
 * Row styling mirrors SunburstChart's tooltip.
 *
 * @param tile - Hovered tile.
 * @returns Tooltip HTML string.
 */
function tileTooltipHtml(tile: PnlTile): string {
  const pnlRow =
    `<div style="display:flex;align-items:center;gap:6px;margin-top:3px;">` +
    `<span style="width:8px;height:8px;border-radius:2px;background:${tile.color};flex:none;"></span>` +
    `<span style="flex:1;color:#d4d4d4;">Net PnL post-fee</span>` +
    `<span style="font-variant-numeric:tabular-nums;">${formatSignedUsd(tile.pnl)}</span>` +
    `</div>`;
  if (tile.children.length > 0) {
    return `<div style="font-weight:600;">${tile.label}</div>${pnlRow}`;
  }
  if (tile.aggregate) {
    return (
      `<div style="font-weight:600;">${tile.label}</div>` +
      `<div style="color:#d4d4d4;margin-top:3px;">${tile.question}</div>` +
      pnlRow
    );
  }
  return (
    `<div style="font-weight:600;">${tile.question}</div>` +
    `<div style="display:flex;align-items:center;gap:6px;margin-top:3px;">` +
    `<span style="width:8px;height:8px;border-radius:2px;background:${tile.color};flex:none;"></span>` +
    `<span style="flex:1;color:#d4d4d4;">Outcome</span>` +
    `<span>${tile.outcome}</span>` +
    `</div>` +
    `<div style="display:flex;align-items:center;gap:6px;margin-top:3px;">` +
    `<span style="flex:1;color:#d4d4d4;">PnL post-fee</span>` +
    `<span style="font-variant-numeric:tabular-nums;">${formatSignedUsd(tile.pnl)}</span>` +
    `</div>`
  );
}

/** Props for the layout-mode segmented toggle. */
interface ModeToggleProps {
  /** Currently active layout mode. */
  mode: TreemapMode;
  /** Change handler invoked with the newly selected mode. */
  onChange: (mode: TreemapMode) => void;
}

/**
 * Renders the All / Split segmented toggle driving the treemap layout.
 *
 * @param props - Active mode and change handler.
 * @returns The segmented toggle element.
 */
function ModeToggle({ mode, onChange }: ModeToggleProps): JSX.Element {
  const options: readonly { value: TreemapMode; label: string }[] = [
    { value: "all", label: "All" },
    { value: "split", label: "Split" },
  ];
  return (
    <div
      role="group"
      aria-label="Treemap layout"
      className="inline-flex shrink-0 rounded-lg border border-border p-0.5"
    >
      {options.map((option) => {
        const active = option.value === mode;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={
              "rounded-md px-2.5 py-1 text-xs font-medium transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent " +
              (active ? "bg-ink text-surface" : "text-ink-muted hover:text-ink")
            }
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

/** Props for the wallet treemap card. */
export interface WalletTreemapCardProps {
  /** The wallet's per-position tuples from the detail payload. */
  positions: readonly WalletPosition[];
}

/**
 * Renders the positions PnL treemap card: a header with an All / Split
 * layout toggle over a treemap of the wallet's positions — green tiles for
 * gains, red for losses, tile area proportional to |pnl_post_fee|, top-20
 * positions as individual tiles with the remainder folded into dimmed
 * "Other gains" / "Other losses" tiles labeled with their hidden counts.
 * Tiles clearing the chart's min text size show question, outcome, and PnL;
 * hover shows the full details; a footnote reports shown / hidden counts.
 *
 * @param props - The wallet's per-position tuples.
 * @returns The treemap card element.
 */
export function WalletTreemapCard({
  positions,
}: WalletTreemapCardProps): JSX.Element {
  const [mode, setMode] = useState<TreemapMode>("all");
  const tiles = useMemo(
    () => buildTreemapTiles(positions, mode),
    [positions, mode],
  );
  const footnote = useMemo(() => {
    const total = positions.filter(
      (position) => position[PNL_POST_FEE] !== 0,
    ).length;
    const shown = Math.min(TOP_N, total);
    const hidden = total - shown;
    return hidden > 0
      ? `Showing ${shown} of ${total} positions (${hidden} in Other)`
      : `Showing ${shown} of ${total} positions`;
  }, [positions]);
  return (
    <section className={CARD_CLASSES}>
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
        <header className="flex min-w-0 flex-col gap-1">
          <h2 className="text-sm font-semibold text-ink">
            Position PnL treemap
          </h2>
          <p className="text-xs text-ink-muted">
            Tile area scales with |PnL post-fee| · green gains, red losses · top{" "}
            {TOP_N} positions shown, rest aggregated
          </p>
        </header>
        <ModeToggle mode={mode} onChange={setMode} />
      </div>
      {tiles.length === 0 ? (
        <p className="text-sm text-ink-muted">
          No positions with non-zero post-fee PnL.
        </p>
      ) : (
        <>
          <TreemapChart
            data={tiles}
            label={(tile) => tile.label}
            value={(tile) => tile.magnitude}
            color={(tile) => tile.color}
            fillOpacity={(tile) => tile.fillOpacity}
            childNodes={(tile) => tile.children}
            leafLines={tileLabelLines}
            tooltipHtml={tileTooltipHtml}
            height={CHART_HEIGHT}
          />
          <p className="text-xs text-ink-muted">{footnote}</p>
        </>
      )}
    </section>
  );
}

export default WalletTreemapCard;
