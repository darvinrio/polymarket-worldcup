/** Compact number formatter, e.g. 1_234_567 → "1.2M". */
const compactFormatter = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
});

/** Medium date formatter pinned to UTC to match the chart's UTC time scale. */
const tooltipDateFormatter = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeZone: "UTC",
});

/** Short month/year formatter pinned to UTC for x-axis ticks. */
const axisDateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  year: "2-digit",
  timeZone: "UTC",
});

/** Short date formatter pinned to UTC for blog posts, e.g. "Aug 10, 2026". */
const postDateFormatter = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

/** USD formatter for absolute signed amounts, e.g. "1,204.5". */
const signedUsdFormatter = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 2,
});

/** Compact USD formatter with 2 decimals for signed amounts, e.g. "30.23M". */
const signedCompactFormatter = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 2,
});

/** Percent formatter with exactly one decimal, e.g. "42.0". */
const percentFormatter = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

/** Price formatter with 2 decimals for per-share probabilities, e.g. "$0.52". */
const priceFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Medium date + short time formatter pinned to UTC for intraday tooltips. */
const tooltipDateTimeFormatter = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

/**
 * Formats a number in compact K/M/B notation.
 *
 * @param value - Number to format; non-finite values render as "–".
 * @returns Compact formatted string, e.g. "12.3K".
 */
export function formatCompactNumber(value: number): string {
  if (!Number.isFinite(value)) {
    return "–";
  }
  return compactFormatter.format(value);
}

/**
 * Formats a date for x-axis ticks, e.g. "May 24".
 *
 * @param date - Date to format (interpreted in UTC).
 * @returns Short month/year string.
 */
export function formatAxisDate(date: Date): string {
  return axisDateFormatter.format(date);
}

/**
 * Formats a date for tooltips, e.g. "May 1, 2024".
 *
 * @param date - Date to format (interpreted in UTC).
 * @returns Medium-length date string.
 */
export function formatTooltipDate(date: Date): string {
  return tooltipDateFormatter.format(date);
}

/**
 * Formats a date and time for intraday tooltips, e.g.
 * "May 1, 2024, 3:05 PM".
 *
 * @param date - Date to format (interpreted in UTC).
 * @returns Medium-length date plus short time string.
 */
export function formatTooltipDateTime(date: Date): string {
  return tooltipDateTimeFormatter.format(date);
}

/**
 * Formats a per-share price as USD with 2 decimals, e.g. `$0.52` — used
 * for OHLC candles and price-axis ticks.
 *
 * @param value - Price in USDC per share; non-finite values render as "–".
 * @returns Formatted currency string.
 */
export function formatPrice(value: number): string {
  if (!Number.isFinite(value)) {
    return "–";
  }
  return priceFormatter.format(value);
}

/**
 * Formats a blog post date, e.g. "Aug 10, 2026".
 *
 * Frontmatter dates parse to UTC midnight; pinning to UTC avoids the date
 * shifting a day behind timezones east of UTC.
 *
 * @param date - Post date to format (interpreted in UTC).
 * @returns Short date string used on the blog index and post pages.
 */
export function formatPostDate(date: Date): string {
  return postDateFormatter.format(date);
}

/**
 * Truncates a hex wallet address for table cells, e.g.
 * `0x1234567890ab…90ab12345678` — 10-char prefix ("0x" + 8 hex) and 8-char
 * suffix split at a nibble boundary. Addresses that are not 42-char hex
 * strings are returned unchanged so malformed input stays visible.
 *
 * @param address - Full wallet address to shorten.
 * @returns Truncated `0x1234…abcd`-style label, or the input as-is.
 */
export function formatWalletAddress(address: string): string {
  if (!/^0x[0-9a-fA-F]{40}$/.test(address)) {
    return address;
  }
  return `${address.slice(0, 10)}…${address.slice(-8)}`;
}

/**
 * Formats a signed USD amount with an explicit sign, e.g. `$+1,204` /
 * `$-412` / `$0`. Zero renders without a sign; non-finite values render
 * as "–".
 *
 * @param value - USD amount to format.
 * @returns Signed, thousands-separated currency string.
 */
export function formatSignedUsd(value: number): string {
  if (!Number.isFinite(value)) {
    return "–";
  }
  if (value === 0) {
    return "$0";
  }
  const sign = value > 0 ? "+" : "-";
  return `$${sign}${signedUsdFormatter.format(Math.abs(value))}`;
}

/**
 * Formats a signed USD amount for tables, axis ticks, and compact stat
 * rows: compact K/M/B suffix (2 decimals) above the thousands mark, plain
 * dollars below, e.g. `$+30.23M` / `$-1.2K` / `$+412`.
 *
 * @param value - USD amount to format.
 * @returns Compact signed currency string.
 */
export function formatSignedUsdCompact(value: number): string {
  if (!Number.isFinite(value)) {
    return "–";
  }
  if (Math.abs(value) < 1000) {
    return formatSignedUsd(value);
  }
  const sign = value > 0 ? "+" : "-";
  return `$${sign}${signedCompactFormatter.format(Math.abs(value))}`;
}

/**
 * Formats a USD amount without an explicit plus sign in compact K/M/B
 * notation above the thousands mark, plain dollars below, e.g. `$30.23M` /
 * `$1.2K` / `$412` — used for magnitude stat rows where full precision is
 * too wide.
 *
 * @param value - USD amount to format.
 * @returns Compact currency string; negatives keep their minus sign.
 */
export function formatUsdCompact(value: number): string {
  if (!Number.isFinite(value)) {
    return "–";
  }
  if (Math.abs(value) < 1000) {
    return formatUsd(value);
  }
  return `$${signedCompactFormatter.format(value)}`;
}

/**
 * Formats a percentage with one decimal, e.g. `42.0%`.
 *
 * @param value - Percentage value (already ×100, not a fraction).
 * @returns Formatted percent string.
 */
export function formatPercent(value: number): string {
  if (!Number.isFinite(value)) {
    return "–";
  }
  return `${percentFormatter.format(value)}%`;
}

/**
 * Formats a USD amount without an explicit plus sign, e.g. `$1,204` /
 * `$-412` / `$0` — used for magnitude columns (invested, payout, fee).
 *
 * @param value - USD amount to format.
 * @returns Currency string; negatives keep their minus sign.
 */
export function formatUsd(value: number): string {
  if (!Number.isFinite(value)) {
    return "–";
  }
  return `$${signedUsdFormatter.format(value)}`;
}

/**
 * Truncates a long identifier to `headChars` … `tailChars` for table cells,
 * e.g. `1099271…4231` for a CLOB token id. Values no longer than
 * `headChars + tailChars + 1` render unchanged so short ids stay intact.
 *
 * @param value - String to shorten (token id, position key).
 * @param headChars - Characters kept from the start.
 * @param tailChars - Characters kept from the end.
 * @returns Truncated middle-ellipsis label, or the input as-is.
 */
export function truncateMiddle(
  value: string,
  headChars: number,
  tailChars: number,
): string {
  if (value.length <= headChars + tailChars + 1) {
    return value;
  }
  return `${value.slice(0, headChars)}…${value.slice(-tailChars)}`;
}

/**
 * Picks the semantic text color for a post-fee PnL cell: the chart palette's
 * green (`chart-2`) for gains, its red (`chart-1`) for losses, plain ink for
 * zero (DESIGN.md §2.3 — semantic colors are reserved for flagging, so they
 * appear in post-fee PnL cells only). Reusing the chart tokens keeps the
 * numbers visually consistent with the PnL charts.
 *
 * @param value - Post-fee PnL amount in USD.
 * @returns The Tailwind text color class for the cell.
 */
export function pnlPostFeeColor(value: number): string {
  if (value > 0) {
    return "text-chart-2";
  }
  if (value < 0) {
    return "text-chart-1";
  }
  return "text-ink";
}

/**
 * Formats a PnL bucket's inclusive low / exclusive high bounds as a
 * low-to-high range in compact currency, e.g. `$-1K to $-100`. Used for
 * the histogram tooltip's bucket label; the axis shows single compact
 * endpoints instead so bars stay readable.
 *
 * @param low - Inclusive lower bound of the bucket in USD.
 * @param high - Exclusive upper bound of the bucket in USD.
 * @returns Compact currency range label.
 */
export function formatRange(low: number, high: number): string {
  if (!Number.isFinite(low) || !Number.isFinite(high)) {
    return "–";
  }
  return `$${formatCompactNumber(low)} to $${formatCompactNumber(high)}`;
}
