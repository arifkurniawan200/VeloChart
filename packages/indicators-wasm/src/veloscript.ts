import {
  calcAtrValues,
  calcBollingerValues,
  calcEmaValues,
  calcMacdValues,
  calcRsiValues,
  calcSmaValues
} from "./indicators.js";
import type {
  BacktestResult,
  BacktestTrade,
  Candle,
  EquityPoint,
  IndicatorSeriesOutput,
  LinePoint
} from "./types.js";

export const VELOSCRIPT_PRESETS: Record<string, { name: string; code: string }> = {
  ema_cross: {
    name: "EMA 20 / 50 Trend Crossover",
    code: `// VeloScript Strategy: EMA 20/50 Crossover
const fast = ta.ema(close, 20);
const slow = ta.ema(close, 50);

plot("EMA 20", fast, { color: "#38BDF8" });
plot("EMA 50", slow, { color: "#F59E0B" });

for (let i = 1; i < bars.length; i++) {
  if (ta.crossover(fast, slow, i)) {
    strategy.entry("LONG", i, "Golden Cross");
  } else if (ta.crossunder(fast, slow, i)) {
    strategy.close(i, "Death Cross");
  }
}`
  },
  rsi_reversion: {
    name: "RSI(14) Mean Reversion",
    code: `// VeloScript Strategy: RSI Oversold / Overbought
const r = ta.rsi(14);
const ema50 = ta.ema(close, 50);
plot("EMA 50", ema50, { color: "#A78BFA" });

for (let i = 15; i < bars.length; i++) {
  if (r[i] !== null && r[i] < 32) {
    strategy.entry("LONG", i, "RSI Oversold < 32");
  } else if (r[i] !== null && r[i] > 68) {
    strategy.close(i, "RSI Take Profit > 68");
  }
}`
  },
  bb_breakout: {
    name: "Bollinger Bands Momentum",
    code: `// VeloScript Strategy: Close Above Upper Band Exit Lower
const bands = ta.bb(20, 2);
plot("BB Upper", bands.upper, { color: "#34D399" });
plot("BB Lower", bands.lower, { color: "#EF4444" });

for (let i = 20; i < bars.length; i++) {
  if (bands.upper[i] !== null && close[i] > bands.upper[i]) {
    strategy.entry("LONG", i, "Upper Band Breakout");
  } else if (bands.middle[i] !== null && close[i] < bands.middle[i]) {
    strategy.close(i, "Mean Reversion Exit");
  }
}`
  }
};

export function runVeloScriptBacktest(
  candles: readonly Candle[],
  scriptCode: string,
  initialCapital = 10_000
): BacktestResult {
  const logs: string[] = [];
  const plots: IndicatorSeriesOutput[] = [];
  const trades: BacktestTrade[] = [];

  if (candles.length === 0) {
    return {
      plots: [],
      trades: [],
      equityCurve: [],
      initialCapital,
      finalEquity: initialCapital,
      netProfit: 0,
      netProfitPct: 0,
      totalTrades: 0,
      winningTrades: 0,
      winRatePct: 0,
      profitFactor: 0,
      maxDrawdownPct: 0,
      sharpeRatio: 0,
      avgTradePct: 0,
      logs: ["No candles supplied."]
    };
  }

  const mutableCandles = candles as Candle[];
  const open = candles.map((c) => c.open);
  const high = candles.map((c) => c.high);
  const low = candles.map((c) => c.low);
  const close = candles.map((c) => c.close);
  const volume = candles.map((c) => c.volume);

  const ta = {
    ema: (src: number[], period: number) => calcEmaValues(src, period),
    sma: (src: number[], period: number) => calcSmaValues(src, period),
    rsi: (period = 14) => calcRsiValues(mutableCandles, period),
    atr: (period = 14) => calcAtrValues(mutableCandles, period),
    macd: (fast = 12, slow = 26, sig = 9) => calcMacdValues(mutableCandles, fast, slow, sig),
    bb: (period = 20, mult = 2) => calcBollingerValues(mutableCandles, period, mult),
    crossover: (a: (number | null)[], b: (number | null)[], i: number) => {
      if (i <= 0) return false;
      const a0 = a[i - 1],
        a1 = a[i],
        b0 = b[i - 1],
        b1 = b[i];
      if (a0 === null || a1 === null || b0 === null || b1 === null) return false;
      return a0 <= b0 && a1 > b1;
    },
    crossunder: (a: (number | null)[], b: (number | null)[], i: number) => {
      if (i <= 0) return false;
      const a0 = a[i - 1],
        a1 = a[i],
        b0 = b[i - 1],
        b1 = b[i];
      if (a0 === null || a1 === null || b0 === null || b1 === null) return false;
      return a0 >= b0 && a1 < b1;
    },
    highest: (src: number[], period: number, i: number) => {
      let hi = -Infinity;
      for (let j = Math.max(0, i - period + 1); j <= i; j++) hi = Math.max(hi, src[j]);
      return hi;
    },
    lowest: (src: number[], period: number, i: number) => {
      let lo = Infinity;
      for (let j = Math.max(0, i - period + 1); j <= i; j++) lo = Math.min(lo, src[j]);
      return lo;
    }
  };

  interface PendingOrder {
    action: "entry" | "close";
    side?: "LONG" | "SHORT";
    barIndex: number;
    reason: string;
  }
  const orders: PendingOrder[] = [];

  const strategy = {
    entry: (side: "LONG" | "SHORT", barIndex: number, reason = "Signal") => {
      if (barIndex >= 0 && barIndex < candles.length) {
        orders.push({ action: "entry", side, barIndex, reason });
      }
    },
    close: (barIndex: number, reason = "Exit") => {
      if (barIndex >= 0 && barIndex < candles.length) {
        orders.push({ action: "close", barIndex, reason });
      }
    }
  };

  const plot = (
    label: string,
    values: (number | null)[],
    opts?: { color?: string; lineWidth?: number }
  ) => {
    const data: LinePoint[] = [];
    for (let i = 0; i < candles.length; i++) {
      const v = values[i];
      if (v !== null && Number.isFinite(v)) {
        data.push({ time: candles[i].time, value: v });
      }
    }
    plots.push({
      key: `vs_${plots.length}`,
      label,
      kind: "line",
      color: opts?.color ?? "#38BDF8",
      lineWidth: opts?.lineWidth ?? 2,
      data
    });
  };

  try {
    const fn = new Function(
      "bars",
      "open",
      "high",
      "low",
      "close",
      "volume",
      "ta",
      "plot",
      "strategy",
      "log",
      `"use strict";\n${scriptCode}`
    );
    fn(candles, open, high, low, close, volume, ta, plot, strategy, (msg: unknown) =>
      logs.push(String(msg))
    );
  } catch (err) {
    return {
      plots,
      trades: [],
      equityCurve: [],
      initialCapital,
      finalEquity: initialCapital,
      netProfit: 0,
      netProfitPct: 0,
      totalTrades: 0,
      winningTrades: 0,
      winRatePct: 0,
      profitFactor: 0,
      maxDrawdownPct: 0,
      sharpeRatio: 0,
      avgTradePct: 0,
      logs,
      error: err instanceof Error ? err.message : String(err)
    };
  }

  // Sort orders chronologically and simulate fill at bar close
  orders.sort((a, b) => a.barIndex - b.barIndex);
  const ordersByBar = new Map<number, PendingOrder[]>();
  for (const ord of orders) {
    const list = ordersByBar.get(ord.barIndex) ?? [];
    list.push(ord);
    ordersByBar.set(ord.barIndex, list);
  }

  let cash = initialCapital;
  let openPos: { side: "LONG" | "SHORT"; entryTime: number; entryPrice: number } | null = null;
  const equityCurve: EquityPoint[] = [];
  let peakEquity = initialCapital;
  let maxDrawdownPct = 0;

  for (let i = 0; i < candles.length; i++) {
    const c = candles[i];
    const barOrders = ordersByBar.get(i) ?? [];
    for (const ord of barOrders) {
      if (ord.action === "close" && openPos) {
        const ret =
          openPos.side === "LONG"
            ? (c.close - openPos.entryPrice) / openPos.entryPrice
            : (openPos.entryPrice - c.close) / openPos.entryPrice;
        const pnl = cash * ret;
        cash += pnl;
        trades.push({
          id: trades.length + 1,
          side: openPos.side,
          entryTime: openPos.entryTime,
          entryPrice: openPos.entryPrice,
          exitTime: c.time,
          exitPrice: c.close,
          pnl,
          pnlPct: ret * 100,
          reason: ord.reason
        });
        openPos = null;
      } else if (ord.action === "entry" && ord.side) {
        if (openPos && openPos.side !== ord.side) {
          const ret =
            openPos.side === "LONG"
              ? (c.close - openPos.entryPrice) / openPos.entryPrice
              : (openPos.entryPrice - c.close) / openPos.entryPrice;
          const pnl = cash * ret;
          cash += pnl;
          trades.push({
            id: trades.length + 1,
            side: openPos.side,
            entryTime: openPos.entryTime,
            entryPrice: openPos.entryPrice,
            exitTime: c.time,
            exitPrice: c.close,
            pnl,
            pnlPct: ret * 100,
            reason: `Reverse to ${ord.side}`
          });
          openPos = null;
        }
        if (!openPos) {
          openPos = { side: ord.side, entryTime: c.time, entryPrice: c.close };
        }
      }
    }

    let markToMarket = cash;
    if (openPos) {
      const unrealizedRet =
        openPos.side === "LONG"
          ? (c.close - openPos.entryPrice) / openPos.entryPrice
          : (openPos.entryPrice - c.close) / openPos.entryPrice;
      markToMarket = cash * (1 + unrealizedRet);
    }
    if (markToMarket > peakEquity) peakEquity = markToMarket;
    const dd = peakEquity > 0 ? ((peakEquity - markToMarket) / peakEquity) * 100 : 0;
    if (dd > maxDrawdownPct) maxDrawdownPct = dd;
    equityCurve.push({ time: c.time, equity: markToMarket });
  }

  // Close remaining position on final bar
  if (openPos) {
    const last = candles[candles.length - 1];
    const ret =
      openPos.side === "LONG"
        ? (last.close - openPos.entryPrice) / openPos.entryPrice
        : (openPos.entryPrice - last.close) / openPos.entryPrice;
    const pnl = cash * ret;
    cash += pnl;
    trades.push({
      id: trades.length + 1,
      side: openPos.side,
      entryTime: openPos.entryTime,
      entryPrice: openPos.entryPrice,
      exitTime: last.time,
      exitPrice: last.close,
      pnl,
      pnlPct: ret * 100,
      reason: "End of Sample"
    });
  }

  const winningTrades = trades.filter((t) => t.pnl > 0).length;
  const grossProfit = trades.filter((t) => t.pnl > 0).reduce((s, t) => s + t.pnl, 0);
  const grossLoss = Math.abs(trades.filter((t) => t.pnl < 0).reduce((s, t) => s + t.pnl, 0));
  const profitFactor = grossLoss === 0 ? (grossProfit > 0 ? 99 : 0) : grossProfit / grossLoss;
  const netProfit = cash - initialCapital;
  const avgTradePct =
    trades.length > 0 ? trades.reduce((s, t) => s + t.pnlPct, 0) / trades.length : 0;

  let sharpeRatio = 0;
  if (trades.length >= 2) {
    const mean = avgTradePct;
    const variance =
      trades.reduce((s, t) => s + (t.pnlPct - mean) ** 2, 0) / Math.max(1, trades.length - 1);
    const std = Math.sqrt(variance);
    sharpeRatio = std > 0 ? (mean / std) * Math.sqrt(trades.length) : 0;
  }

  return {
    plots,
    trades,
    equityCurve,
    initialCapital,
    finalEquity: cash,
    netProfit,
    netProfitPct: (netProfit / initialCapital) * 100,
    totalTrades: trades.length,
    winningTrades,
    winRatePct: trades.length > 0 ? (winningTrades / trades.length) * 100 : 0,
    profitFactor,
    maxDrawdownPct,
    sharpeRatio,
    avgTradePct,
    logs
  };
}

export function optimizeEmaCross(
  candles: readonly Candle[],
  fastList: number[] = [8, 12, 20],
  slowList: number[] = [26, 50, 100],
  initialCapital = 10_000
) {
  const rows: import("./types.js").OptimizerRow[] = [];
  for (const fastPeriod of fastList) {
    for (const slowPeriod of slowList) {
      if (fastPeriod >= slowPeriod) continue;
      const code = `
const fast = ta.ema(close, ${fastPeriod});
const slow = ta.ema(close, ${slowPeriod});
for (let i = 1; i < bars.length; i++) {
  if (ta.crossover(fast, slow, i)) strategy.entry("LONG", i, "EMA Cross");
  else if (ta.crossunder(fast, slow, i)) strategy.close(i, "EMA Exit");
}`;
      const res = runVeloScriptBacktest(candles, code, initialCapital);
      rows.push({
        fastPeriod,
        slowPeriod,
        netProfitPct: res.netProfitPct,
        winRatePct: res.winRatePct,
        profitFactor: res.profitFactor,
        maxDrawdownPct: res.maxDrawdownPct,
        totalTrades: res.totalTrades,
        sharpeRatio: res.sharpeRatio
      });
    }
  }
  return rows.sort((a, b) => b.netProfitPct - a.netProfitPct);
}

