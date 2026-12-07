import { describe, expect, it } from "vitest";
import {
  INDICATOR_CATALOG,
  calcBollingerValues,
  calcEmaValues,
  calcRsiValues,
  calcSmaValues,
  computeIndicator
} from "../indicators.js";
import { aggregateTimeframe, toHeikinAshi } from "../transforms.js";
import type { Candle } from "../types.js";
import { VELOSCRIPT_PRESETS, runVeloScriptBacktest } from "../veloscript.js";

function makeSampleCandles(count = 120): Candle[] {
  const out: Candle[] = [];
  let price = 100;
  for (let i = 0; i < count; i++) {
    const wave = Math.sin(i * 0.18) * 3.5 + 0.25;
    const o = price;
    const c = Math.max(20, o + wave);
    const h = Math.max(o, c) + 1.2;
    const l = Math.min(o, c) - 1.1;
    out.push({
      time: 1_700_000_000 + i * 60,
      open: o,
      high: h,
      low: l,
      close: c,
      volume: 1000 + i * 10
    });
    price = c;
  }
  return out;
}

describe("@velochart/indicators-wasm", () => {
  it("exposes 25+ built-in indicators in catalog and computes all cleanly", () => {
    expect(INDICATOR_CATALOG.length).toBeGreaterThanOrEqual(25);
    const candles = makeSampleCandles(240);
    for (const def of INDICATOR_CATALOG) {
      const res = computeIndicator(def.id, candles);
      expect(res.id).toBe(def.id);
      if (def.id === "vpvr") {
        expect(res.vpvrBins?.length).toBeGreaterThan(0);
      } else {
        expect(res.series.length).toBeGreaterThan(0);
      }
    }
  });

  it("computes accurate SMA, EMA, Bollinger Bands, and bounded RSI(14)", () => {
    const sma = calcSmaValues([10, 20, 30, 40, 50], 3);
    expect(sma).toEqual([null, null, 20, 30, 40]);

    const ema = calcEmaValues([10, 20, 30], 3);
    expect(ema[0]).toBe(10);
    expect(ema[1]).toBe(15);
    expect(ema[2]).toBe(22.5);

    const candles = makeSampleCandles(60);
    const rsi = calcRsiValues(candles, 14);
    const validRsi = rsi.filter((v): v is number => v !== null);
    expect(validRsi.length).toBe(60 - 14);
    for (const r of validRsi) {
      expect(r).toBeGreaterThanOrEqual(0);
      expect(r).toBeLessThanOrEqual(100);
    }

    const bb = calcBollingerValues(candles, 20, 2);
    expect(bb.upper[30]).toBeGreaterThan(bb.middle[30]!);
    expect(bb.lower[30]).toBeLessThan(bb.middle[30]!);
  });

  it("aggregates 1m candles into custom 3m and 45m timeframes and transforms Heikin Ashi", () => {
    const candles = makeSampleCandles(90);
    const tf3m = aggregateTimeframe(candles, 3);
    expect(tf3m.length).toBeLessThanOrEqual(31);
    expect(tf3m[1].time - tf3m[0].time).toBe(180);

    const tf45m = aggregateTimeframe(candles, 45);
    expect(tf45m.length).toBeLessThanOrEqual(4);

    const ha = toHeikinAshi(candles);
    expect(ha.length).toBe(candles.length);
    expect(ha[0].close).toBeCloseTo(
      (candles[0].open + candles[0].high + candles[0].low + candles[0].close) / 4,
      6
    );
  });

  it("runs VeloScript EMA crossover backtest and produces metrics + equity curve", () => {
    const candles = makeSampleCandles(160);
    const result = runVeloScriptBacktest(candles, VELOSCRIPT_PRESETS.ema_cross.code, 10_000);
    expect(result.error).toBeUndefined();
    expect(result.plots.length).toBe(2);
    expect(result.equityCurve.length).toBe(candles.length);
    expect(result.totalTrades).toBeGreaterThan(0);
    expect(result.winRatePct).toBeGreaterThanOrEqual(0);
    expect(result.maxDrawdownPct).toBeGreaterThanOrEqual(0);
    expect(Number.isFinite(result.sharpeRatio)).toBe(true);
  });

  it("runs EMA parameter optimizer and multi-indicator technical screener", async () => {
    const { optimizeEmaCross } = await import("../veloscript.js");
    const { scanSymbolSignals } = await import("../screener.js");
    const candles = makeSampleCandles(180);

    const opt = optimizeEmaCross(candles, [8, 12], [26, 50], 10_000);
    expect(opt.length).toBe(4);
    expect(opt[0].netProfitPct).toBeGreaterThanOrEqual(opt[1].netProfitPct);

    const scan = scanSymbolSignals("BTCUSDT", "Crypto", candles);
    expect(scan.symbol).toBe("BTCUSDT");
    expect(scan.rsi14).toBeGreaterThanOrEqual(0);
    expect(scan.signals.length).toBeGreaterThan(0);
  });
});
