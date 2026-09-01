import { useEffect, useState, type RefObject } from "react";

/** Measured content-box size of the chart container. */
export interface ChartSize {
  /** Current width in px. */
  width: number;
  /** Current height in px. */
  height: number;
}

/**
 * Tracks the rendered size of an element with a ResizeObserver so charts
 * can respond to layout and window changes.
 *
 * @param ref - Ref to the element to observe.
 * @returns Current content-box size, starting at 0x0 before first paint.
 */
export function useChartSize(ref: RefObject<HTMLDivElement | null>): ChartSize {
  const [size, setSize] = useState<ChartSize>({ width: 0, height: 0 });

  useEffect(() => {
    const element = ref.current;
    if (!element) {
      return undefined;
    }
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) {
        return;
      }
      setSize({
        width: entry.contentRect.width,
        height: entry.contentRect.height,
      });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);

  return size;
}
