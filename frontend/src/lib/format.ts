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
