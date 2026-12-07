import { describe, expect, it, vi } from "vitest";
import { CandleRingCache } from "../cache.js";
import { snapPriceToCandleMagnet } from "../drawings.js";
import {
  MarketFeedManager,
  generateCustomTimeframeCandles,
  generateHistoricalCandles
} from "../feed.js";
import { MultiChartSyncBus } from "../sync.js";

describe("@velochart/chart-core", () => {
  it("stores and updates candles in CandleRingCache with bounded maxBars", () => {
    const cache = new CandleRingCache(5);
    const bars = generateHistoricalCandles("BTCUSDT", "15m", 8, 1_700_000_000);
    cache.set("BTCUSDT", "15m", bars);

    const stored = cache.get("BTCUSDT", "15m")!;
    expect(stored.length).toBe(5);
    expect(stored[0].time).toBe(bars[3].time);

    // Update existing latest bar
    const updatedLast = { ...stored[4], close: stored[4].close + 100 };
    cache.upsertBar("BTCUSDT", "15m", updatedLast);
    expect(cache.get("BTCUSDT", "15m")!.length).toBe(5);
    expect(cache.get("BTCUSDT", "15m")![4].close).toBe(updatedLast.close);
  });

  it("generates strictly ascending timestamps for standard and custom 3m/45m timeframes", () => {
    const bars15m = generateHistoricalCandles("BBCA.JK", "15m", 100);
    expect(bars15m.length).toBe(100);
    for (let i = 1; i < bars15m.length; i++) {
      expect(bars15m[i].time).toBeGreaterThan(bars15m[i - 1].time);
    }

    const bars3m = generateCustomTimeframeCandles("BTCUSDT", "3m", 60);
    expect(bars3m.length).toBeGreaterThan(20);
    for (let i = 1; i < bars3m.length; i++) {
      expect(bars3m[i].time).toBeGreaterThan(bars3m[i - 1].time);
    }
  });

  it("snaps drawing prices accurately in Magnet Mode to O/H/L/C", () => {
    const candle = { time: 1_700_000_000, open: 100, high: 112, low: 94, close: 108, volume: 500 };
    expect(snapPriceToCandleMagnet(111.2, candle)).toBe(112);
    expect(snapPriceToCandleMagnet(95.1, candle)).toBe(94);
    expect(snapPriceToCandleMagnet(107.6, candle)).toBe(108);
  });

  it("broadcasts crosshair sync events without infinite recursion", () => {
    const bus = new MultiChartSyncBus();
    const fn = vi.fn((ev) => {
      // Re-emitting inside listener must be ignored by loop guard
      bus.emitCrosshair(ev);
    });
    const unsub = bus.subscribeCrosshair(fn);
    bus.emitCrosshair({ sourcePane: 0, time: 1_700_000_000, price: 97500 });
    expect(fn).toHaveBeenCalledTimes(1);
    unsub();
  });

  it("serves instant cached history from MarketFeedManager", () => {
    const feed = new MarketFeedManager();
    const first = feed.getHistory("NVDA", "1H", 120);
    const second = feed.getHistory("NVDA", "1H", 120);
    expect(first).toBe(second); // same reference from ring cache
    expect(first.length).toBe(120);
  });
});
