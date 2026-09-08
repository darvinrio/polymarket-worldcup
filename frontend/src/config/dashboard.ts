import type { SeriesConfig } from "../components/charts/TimeSeriesChart";
import type { DailyKpi, MarketScope } from "../types/api/dailyKpi";

/**
 * Shared palette so the same metric keeps the same hue across sections.
 * Values reference the chart tokens declared in `src/styles/theme.css`
 * (see DESIGN.md §2.4); the pastel suite is constant across light/dark.
 */
const COLORS = {
  dau: "var(--pm-chart-3)",
  newUsers: "var(--pm-chart-1)",
  returningUsers: "var(--pm-chart-2)",
  totalUsers: "var(--pm-chart-2)",
  volumeShares: "var(--pm-chart-1)",
  volumeUsd: "var(--pm-chart-1)",
} as const;

/** DailyKpi field-name prefix for a market scope. */
type ScopePrefix = "" | "clob_";

/**
 * Resolves the DailyKpi field prefix for a market scope.
 *
 * @param scope - Market scope to resolve.
 * @returns "clob_" for the CLOB scope, "" for all markets.
 */
function scopePrefix(scope: MarketScope): ScopePrefix {
  return scope === "clob" ? "clob_" : "";
}

/** One chart card in the dashboard. */
export interface ChartDefinition {
  /** Stable chart id. */
  id: string;
  /** Card title. */
  title: string;
  /** Card description explaining the encodings/axes. */
  description: string;
  /** Series rendered by the chart. */
  series: SeriesConfig<DailyKpi>[];
}

/** A titled column of charts sharing one market scope. */
export interface ChartSection {
  /** Stable section id. */
  id: string;
  /** Market scope for every chart in the section. */
  scope: MarketScope;
  /** Section heading. */
  heading: string;
  /** Charts in the section, in display order. */
  charts: ChartDefinition[];
}

/**
 * Series for the user-activity chart: DAU line over stacked
 * new/returning-user bars.
 *
 * @param scope - Market scope selecting the DailyKpi fields.
 * @returns Series configs for the chart.
 */
function userActivitySeries(scope: MarketScope): SeriesConfig<DailyKpi>[] {
  const prefix = scopePrefix(scope);
  return [
    {
      id: `${prefix}new_users`,
      label: "New users",
      kind: "stacked-bar",
      accessor: (row: DailyKpi): number => row[`${prefix}new_users`],
      color: COLORS.newUsers,
    },
    {
      id: `${prefix}returning_users`,
      label: "Returning users",
      kind: "stacked-bar",
      accessor: (row: DailyKpi): number => row[`${prefix}returning_users`],
      color: COLORS.returningUsers,
    },
    {
      id: `${prefix}dau`,
      label: "DAU",
      kind: "line",
      accessor: (row: DailyKpi): number => row[`${prefix}dau`],
      color: COLORS.dau,
    },
  ];
}

/**
 * Series for the user-growth chart: daily new-user bars (left axis) plus
 * cumulative total-user area (right axis).
 *
 * @param scope - Market scope selecting the DailyKpi fields.
 * @returns Series configs for the chart.
 */
function userGrowthSeries(scope: MarketScope): SeriesConfig<DailyKpi>[] {
  const prefix = scopePrefix(scope);
  return [
    {
      id: `${prefix}new_users`,
      label: "New users",
      kind: "bar",
      accessor: (row: DailyKpi): number => row[`${prefix}new_users`],
      color: COLORS.newUsers,
    },
    {
      id: `${prefix}total_users`,
      label: "Total users",
      kind: "area",
      yAxis: "right",
      accessor: (row: DailyKpi): number => row[`${prefix}total_users`],
      color: COLORS.totalUsers,
    },
  ];
}

/**
 * Series for a single-line volume chart.
 *
 * @param id - Series id.
 * @param label - Series label for the tooltip.
 * @param field - Volume field family ("volume_shares_notional" or "volume_usd").
 * @param color - Line color.
 * @param scope - Market scope selecting the DailyKpi fields.
 * @returns Series configs for the chart.
 */
function volumeSeries(
  id: string,
  label: string,
  field: "volume_shares_notional" | "volume_usd",
  color: string,
  scope: MarketScope,
): SeriesConfig<DailyKpi>[] {
  const prefix = scopePrefix(scope);
  return [
    {
      id,
      label,
      kind: "bar",
      accessor: (row: DailyKpi): number => row[`${prefix}${field}`],
      color,
    },
  ];
}

/**
 * Builds the four standard charts for one market scope.
 *
 * @param scope - Market scope the charts visualize.
 * @returns Chart definitions in display order.
 */
function chartsForScope(scope: MarketScope): ChartDefinition[] {
  return [
    {
      id: "user-activity",
      title: "User activity",
      description: "DAU (line) over stacked new vs returning users (bars)",
      series: userActivitySeries(scope),
    },
    {
      id: "user-growth",
      title: "User growth",
      description:
        "New users per day (bars, left axis) vs cumulative total users (area, right axis)",
      series: userGrowthSeries(scope),
    },
    {
      id: "volume-shares-notional",
      title: "Volume — shares notional",
      description: "Daily traded volume in shares notional",
      series: volumeSeries(
        "volume_shares_notional",
        "Shares notional",
        "volume_shares_notional",
        COLORS.volumeShares,
        scope,
      ),
    },
    {
      id: "volume-usd",
      title: "Volume — USD",
      description: "Daily traded volume in USD",
      series: volumeSeries(
        "volume_usd",
        "USD",
        "volume_usd",
        COLORS.volumeUsd,
        scope,
      ),
    },
  ];
}

/** Dashboard layout: CLOB column on the left, all-markets column on the right. */
export const CHART_SECTIONS: readonly ChartSection[] = [
  {
    id: "all",
    scope: "all",
    heading: "All markets",
    charts: chartsForScope("all"),
  },
  {
    id: "clob",
    scope: "clob",
    heading: "CLOB only",
    charts: chartsForScope("clob"),
  },
];
