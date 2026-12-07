import {
  calcEmaValues,
  calcRsiValues,
  calcSupertrendValues
} from "./indicators.js";
import type { Candle, ScreenerSignalTag, SymbolScanResult } from "./types.js";

/**
 * Evaluates live multi-indicator technical signals on a candle series for the Market Screener.
 */
export function scanSymbolSignals(
  symbol: string,
  market: string,
  candles: readonly Candle[]
): SymbolScanResult {
  if (candles.length === 0) {
    return {
      symbol,
      market,
      lastClose: 0,
      changePct: 0,
      rsi14: 50,
      ema20: 0,
      ema50: 0,
      supertrendDir: 1,
      volumeRatio: 1,
      signals: []
    };
  }

  const mutable = candles as Candle[];
  const closes = candles.map((c) => c.close);
  const rsiArr = calcRsiValues(mutable, 14);
  const ema20Arr = calcEmaValues(closes, 20);
  const ema50Arr = calcEmaValues(closes, 50);
  const st = calcSupertrendValues(mutable, 10, 3);

  const lastIdx = candles.length - 1;
  const prevIdx = Math.max(0, lastIdx - 1);
  const last = candles[lastIdx];
  const prev = candles[prevIdx];

  const rsi14 = rsiArr[lastIdx] ?? 50;
  const ema20 = ema20Arr[lastIdx] ?? last.close;
  const ema50 = ema50Arr[lastIdx] ?? last.close;
  const prevEma20 = ema20Arr[prevIdx] ?? ema20;
  const prevEma50 = ema50Arr[prevIdx] ?? ema50;
  const supertrendDir = st.trend[lastIdx] ?? 1;

  const avgVolLookback = candles.slice(Math.max(0, lastIdx - 20), lastIdx);
  const avgVol =
    avgVolLookback.length > 0
      ? avgVolLookback.reduce((s, c) => s + c.volume, 0) / avgVolLookback.length
      : last.volume || 1;
  const volumeRatio = avgVol > 0 ? last.volume / avgVol : 1;

  const changePct = prev.close > 0 ? ((last.close - prev.close) / prev.close) * 100 : 0;

  const signals: ScreenerSignalTag[] = [];
  if (rsi14 < 30) signals.push("RSI_OVERSOLD");
  if (rsi14 > 70) signals.push("RSI_OVERBOUGHT");
  if (prevEma20 <= prevEma50 && ema20 > ema50) {
    signals.push("EMA_GOLDEN_CROSS");
  }
  if (ema20 > ema50) {
    signals.push("EMA_BULL_TREND");
  }
  signals.push(supertrendDir === 1 ? "SUPERTREND_BULL" : "SUPERTREND_BEAR");
  if (volumeRatio >= 1.8) signals.push("VOL_SPIKE");

  return {
    symbol,
    market,
    lastClose: last.close,
    changePct,
    rsi14,
    ema20,
    ema50,
    supertrendDir,
    volumeRatio,
    signals
  };
}
