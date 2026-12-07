import type { Candle } from "./types.js";

/**
 * Converts standard OHLCV candles into Heikin Ashi candles.
 */
export function toHeikinAshi(candles: readonly Candle[]): Candle[] {
  if (candles.length === 0) return [];
  const out: Candle[] = [];
  let prevOpen = (candles[0].open + candles[0].close) / 2;
  let prevClose =
    (candles[0].open + candles[0].high + candles[0].low + candles[0].close) / 4;

  out.push({
    time: candles[0].time,
    open: prevOpen,
    high: candles[0].high,
    low: candles[0].low,
    close: prevClose,
    volume: candles[0].volume
  });

  for (let i = 1; i < candles.length; i++) {
    const c = candles[i];
    const haClose = (c.open + c.high + c.low + c.close) / 4;
    const haOpen = (prevOpen + prevClose) / 2;
    const haHigh = Math.max(c.high, haOpen, haClose);
    const haLow = Math.min(c.low, haOpen, haClose);
    out.push({
      time: c.time,
      open: haOpen,
      high: haHigh,
      low: haLow,
      close: haClose,
      volume: c.volume
    });
    prevOpen = haOpen;
    prevClose = haClose;
  }
  return out;
}

/**
 * Aggregates lower-timeframe candles into any custom timeframe bucket (e.g. 2m, 3m, 7m, 45m, 2H, 8H).
 */
export function aggregateTimeframe(
  candles: readonly Candle[],
  targetMinutes: number
): Candle[] {
  if (candles.length === 0) return [];
  const bucketSec = Math.max(60, Math.round(targetMinutes) * 60);
  const buckets = new Map<number, Candle>();

  for (const c of candles) {
    const bucketTime = Math.floor(c.time / bucketSec) * bucketSec;
    const existing = buckets.get(bucketTime);
    if (!existing) {
      buckets.set(bucketTime, {
        time: bucketTime,
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close,
        volume: c.volume
      });
    } else {
      existing.high = Math.max(existing.high, c.high);
      existing.low = Math.min(existing.low, c.low);
      existing.close = c.close;
      existing.volume += c.volume;
    }
  }

  return Array.from(buckets.values()).sort((a, b) => a.time - b.time);
}

export function parseTimeframeToMinutes(tf: string): number {
  const m = /^(\d+)([mHDW])$/.exec(tf.trim());
  if (!m) return 15;
  const val = Number(m[1]);
  const unit = m[2];
  if (unit === "m") return val;
  if (unit === "H") return val * 60;
  if (unit === "D") return val * 1440;
  return val * 10080;
}
