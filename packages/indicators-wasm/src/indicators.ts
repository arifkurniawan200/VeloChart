import type {
  Candle,
  IndicatorDefinition,
  IndicatorId,
  IndicatorResult,
  LinePoint,
  VpvrBin
} from "./types.js";

export const INDICATOR_CATALOG: readonly IndicatorDefinition[] = [
  { id: "ema9", name: "Exponential Moving Average (9)", shortLabel: "EMA 9", category: "Trend", placement: "overlay", color: "#22D3EE", description: "Fast momentum EMA" },
  { id: "ema20", name: "Exponential Moving Average (20)", shortLabel: "EMA 20", category: "Trend", placement: "overlay", color: "#38BDF8", description: "Swing trend EMA" },
  { id: "ema50", name: "Exponential Moving Average (50)", shortLabel: "EMA 50", category: "Trend", placement: "overlay", color: "#F59E0B", description: "Medium-term dynamic S/R" },
  { id: "ema200", name: "Exponential Moving Average (200)", shortLabel: "EMA 200", category: "Trend", placement: "overlay", color: "#EC4899", description: "Macro bull/bear baseline" },
  { id: "sma20", name: "Simple Moving Average (20)", shortLabel: "SMA 20", category: "Trend", placement: "overlay", color: "#60A5FA", description: "20-bar simple average" },
  { id: "sma50", name: "Simple Moving Average (50)", shortLabel: "SMA 50", category: "Trend", placement: "overlay", color: "#FBBF24", description: "50-bar institutional baseline" },
  { id: "sma200", name: "Simple Moving Average (200)", shortLabel: "SMA 200", category: "Trend", placement: "overlay", color: "#F87171", description: "200-bar secular trendline" },
  { id: "wma20", name: "Weighted Moving Average (20)", shortLabel: "WMA 20", category: "Trend", placement: "overlay", color: "#34D399", description: "Linearly weighted moving average" },
  { id: "vwap", name: "Session VWAP", shortLabel: "VWAP", category: "Volume", placement: "overlay", color: "#F472B6", description: "Volume-Weighted Average Price" },
  { id: "bb", name: "Bollinger Bands (20, 2)", shortLabel: "BB(20,2)", category: "Volatility", placement: "overlay", color: "#A78BFA", description: "20 SMA ± 2 standard deviations" },
  { id: "supertrend", name: "Supertrend (10, 3)", shortLabel: "ST(10,3)", category: "Trend", placement: "overlay", color: "#10B981", description: "ATR trailing trend-following band" },
  { id: "ichimoku", name: "Ichimoku Cloud (9, 26, 52)", shortLabel: "Ichimoku", category: "Trend", placement: "overlay", color: "#38BDF8", description: "Tenkan, Kijun, Senkou Span A/B" },
  { id: "psar", name: "Parabolic SAR (0.02, 0.2)", shortLabel: "PSAR", category: "Trend", placement: "overlay", color: "#FBBF24", description: "Stop-and-reverse trailing dots" },
  { id: "keltner", name: "Keltner Channel (20, 2)", shortLabel: "KC(20,2)", category: "Volatility", placement: "overlay", color: "#2DD4BF", description: "EMA(20) ± 2×ATR envelope" },
  { id: "donchian", name: "Donchian Channel (20)", shortLabel: "DC(20)", category: "Volatility", placement: "overlay", color: "#818CF8", description: "20-bar highest high & lowest low" },
  { id: "vpvr", name: "Volume Profile Visible Range", shortLabel: "VPVR", category: "Volume", placement: "overlay", color: "#3B82F6", description: "Horizontal volume histogram by price level" },
  { id: "volume", name: "Volume Histogram", shortLabel: "Vol", category: "Volume", placement: "pane", color: "#10B981", description: "Directional trading volume" },
  { id: "rsi", name: "Relative Strength Index (14)", shortLabel: "RSI(14)", category: "Momentum", placement: "pane", color: "#34D399", description: "Wilder momentum oscillator (0–100)" },
  { id: "macd", name: "MACD (12, 26, 9)", shortLabel: "MACD", category: "Momentum", placement: "pane", color: "#38BDF8", description: "MACD line, signal & histogram" },
  { id: "stoch", name: "Stochastic (14, 3, 3)", shortLabel: "Stoch", category: "Momentum", placement: "pane", color: "#F472B6", description: "%K and %D stochastic oscillator" },
  { id: "cci", name: "Commodity Channel Index (20)", shortLabel: "CCI(20)", category: "Momentum", placement: "pane", color: "#FBBF24", description: "Typical price deviation index" },
  { id: "adx", name: "Average Directional Index (14)", shortLabel: "ADX(14)", category: "Trend", placement: "pane", color: "#A78BFA", description: "Trend strength & +DI/-DI" },
  { id: "atr", name: "Average True Range (14)", shortLabel: "ATR(14)", category: "Volatility", placement: "pane", color: "#FB7185", description: "Volatility measure in price units" },
  { id: "obv", name: "On-Balance Volume", shortLabel: "OBV", category: "Volume", placement: "pane", color: "#60A5FA", description: "Cumulative directional volume" },
  { id: "mfi", name: "Money Flow Index (14)", shortLabel: "MFI(14)", category: "Volume", placement: "pane", color: "#2DD4BF", description: "Volume-weighted RSI (0–100)" },
  { id: "willr", name: "Williams %R (14)", shortLabel: "%R(14)", category: "Momentum", placement: "pane", color: "#F59E0B", description: "Overbought/oversold range oscillator" },
  { id: "roc", name: "Rate of Change (12)", shortLabel: "ROC(12)", category: "Momentum", placement: "pane", color: "#38BDF8", description: "Percentage price velocity" }
];

export function calcSmaValues(values: number[], period: number): (number | null)[] {
  const out: (number | null)[] = new Array(values.length).fill(null);
  if (period <= 0 || values.length < period) return out;
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i];
    if (i >= period) sum -= values[i - period];
    if (i >= period - 1) out[i] = sum / period;
  }
  return out;
}

export function calcEmaValues(values: number[], period: number): (number | null)[] {
  const out: (number | null)[] = new Array(values.length).fill(null);
  if (period <= 0 || values.length === 0) return out;
  const k = 2 / (period + 1);
  let ema = values[0];
  out[0] = ema;
  for (let i = 1; i < values.length; i++) {
    ema = values[i] * k + ema * (1 - k);
    out[i] = ema;
  }
  return out;
}

export function calcWmaValues(values: number[], period: number): (number | null)[] {
  const out: (number | null)[] = new Array(values.length).fill(null);
  if (period <= 0 || values.length < period) return out;
  const denom = (period * (period + 1)) / 2;
  for (let i = period - 1; i < values.length; i++) {
    let weighted = 0;
    for (let j = 0; j < period; j++) {
      weighted += values[i - period + 1 + j] * (j + 1);
    }
    out[i] = weighted / denom;
  }
  return out;
}

export function calcAtrValues(candles: Candle[], period = 14): (number | null)[] {
  const out: (number | null)[] = new Array(candles.length).fill(null);
  if (candles.length === 0) return out;
  const tr: number[] = candles.map((c, i) => {
    if (i === 0) return c.high - c.low;
    const prevClose = candles[i - 1].close;
    return Math.max(c.high - c.low, Math.abs(c.high - prevClose), Math.abs(c.low - prevClose));
  });
  if (candles.length < period) {
    let running = 0;
    for (let i = 0; i < tr.length; i++) {
      running += tr[i];
      out[i] = running / (i + 1);
    }
    return out;
  }
  let atr = tr.slice(0, period).reduce((a, b) => a + b, 0) / period;
  out[period - 1] = atr;
  for (let i = period; i < tr.length; i++) {
    atr = (atr * (period - 1) + tr[i]) / period;
    out[i] = atr;
  }
  return out;
}

export function calcRsiValues(candles: Candle[], period = 14): (number | null)[] {
  const out: (number | null)[] = new Array(candles.length).fill(null);
  if (candles.length <= period) return out;
  let gain = 0;
  let loss = 0;
  for (let i = 1; i <= period; i++) {
    const diff = candles[i].close - candles[i - 1].close;
    if (diff >= 0) gain += diff;
    else loss -= diff;
  }
  let avgGain = gain / period;
  let avgLoss = loss / period;
  out[period] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);

  for (let i = period + 1; i < candles.length; i++) {
    const diff = candles[i].close - candles[i - 1].close;
    avgGain = (avgGain * (period - 1) + (diff > 0 ? diff : 0)) / period;
    avgLoss = (avgLoss * (period - 1) + (diff < 0 ? -diff : 0)) / period;
    const rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
    out[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + rs);
  }
  return out;
}

export function calcMacdValues(
  candles: Candle[],
  fast = 12,
  slow = 26,
  signalPeriod = 9
): { macd: (number | null)[]; signal: (number | null)[]; hist: (number | null)[] } {
  const closes = candles.map((c) => c.close);
  const emaFast = calcEmaValues(closes, fast);
  const emaSlow = calcEmaValues(closes, slow);
  const macdLine = closes.map((_, i) => {
    const f = emaFast[i];
    const s = emaSlow[i];
    return f !== null && s !== null ? f - s : null;
  });
  const macdNumeric = macdLine.map((v) => v ?? 0);
  const signalRaw = calcEmaValues(macdNumeric, signalPeriod);
  const signal = macdLine.map((m, i) => (m !== null ? signalRaw[i] : null));
  const hist = macdLine.map((m, i) =>
    m !== null && signal[i] !== null ? m - (signal[i] as number) : null
  );
  return { macd: macdLine, signal, hist };
}

export function calcBollingerValues(
  candles: Candle[],
  period = 20,
  mult = 2
): { upper: (number | null)[]; middle: (number | null)[]; lower: (number | null)[] } {
  const closes = candles.map((c) => c.close);
  const middle = calcSmaValues(closes, period);
  const upper: (number | null)[] = new Array(candles.length).fill(null);
  const lower: (number | null)[] = new Array(candles.length).fill(null);

  for (let i = period - 1; i < closes.length; i++) {
    const mean = middle[i] as number;
    let variance = 0;
    for (let j = i - period + 1; j <= i; j++) {
      const diff = closes[j] - mean;
      variance += diff * diff;
    }
    const std = Math.sqrt(variance / period);
    upper[i] = mean + mult * std;
    lower[i] = mean - mult * std;
  }
  return { upper, middle, lower };
}

export function calcVwapValues(candles: Candle[]): number[] {
  let cumPV = 0;
  let cumVol = 0;
  let currentDay = -1;
  return candles.map((c) => {
    const day = Math.floor(c.time / 86400);
    if (day !== currentDay) {
      currentDay = day;
      cumPV = 0;
      cumVol = 0;
    }
    const typical = (c.high + c.low + c.close) / 3;
    cumPV += typical * c.volume;
    cumVol += c.volume;
    return cumVol > 0 ? cumPV / cumVol : typical;
  });
}

export function calcSupertrendValues(
  candles: Candle[],
  period = 10,
  mult = 3
): { line: (number | null)[]; trend: (1 | -1)[] } {
  const atr = calcAtrValues(candles, period);
  const line: (number | null)[] = new Array(candles.length).fill(null);
  const trend: (1 | -1)[] = new Array(candles.length).fill(1);
  if (candles.length === 0) return { line, trend };

  let finalUpper = 0;
  let finalLower = 0;
  let dir: 1 | -1 = 1;

  for (let i = 0; i < candles.length; i++) {
    const a = atr[i];
    if (a === null) continue;
    const hl2 = (candles[i].high + candles[i].low) / 2;
    const basicUpper = hl2 + mult * a;
    const basicLower = hl2 - mult * a;

    if (i === 0 || line[i - 1] === null) {
      finalUpper = basicUpper;
      finalLower = basicLower;
      dir = 1;
    } else {
      finalUpper =
        basicUpper < finalUpper || candles[i - 1].close > finalUpper ? basicUpper : finalUpper;
      finalLower =
        basicLower > finalLower || candles[i - 1].close < finalLower ? basicLower : finalLower;

      if (dir === 1 && candles[i].close < finalLower) dir = -1;
      else if (dir === -1 && candles[i].close > finalUpper) dir = 1;
    }
    trend[i] = dir;
    line[i] = dir === 1 ? finalLower : finalUpper;
  }
  return { line, trend };
}

export function calcVpvrBins(candles: Candle[], binsCount = 24): VpvrBin[] {
  if (candles.length === 0) return [];
  let minP = Infinity;
  let maxP = -Infinity;
  for (const c of candles) {
    if (c.low < minP) minP = c.low;
    if (c.high > maxP) maxP = c.high;
  }
  const span = maxP - minP || 1;
  const binSize = span / binsCount;
  const bins: VpvrBin[] = Array.from({ length: binsCount }, (_, idx) => {
    const priceLow = minP + idx * binSize;
    const priceHigh = priceLow + binSize;
    return {
      priceLow,
      priceHigh,
      priceMid: (priceLow + priceHigh) / 2,
      volume: 0,
      buyVolume: 0,
      sellVolume: 0
    };
  });

  for (const c of candles) {
    const typical = (c.high + c.low + c.close) / 3;
    const idx = Math.min(binsCount - 1, Math.max(0, Math.floor((typical - minP) / binSize)));
    bins[idx].volume += c.volume;
    if (c.close >= c.open) bins[idx].buyVolume += c.volume;
    else bins[idx].sellVolume += c.volume;
  }
  return bins;
}

function toLinePoints(candles: Candle[], values: (number | null)[]): LinePoint[] {
  const out: LinePoint[] = [];
  for (let i = 0; i < candles.length; i++) {
    const v = values[i];
    if (v !== null && Number.isFinite(v)) {
      out.push({ time: candles[i].time, value: v });
    }
  }
  return out;
}

export function computeIndicator(id: IndicatorId, candles: Candle[]): IndicatorResult {
  const closes = candles.map((c) => c.close);
  const def = INDICATOR_CATALOG.find((d) => d.id === id)!;

  switch (id) {
    case "ema9":
    case "ema20":
    case "ema50":
    case "ema200": {
      const period = id === "ema9" ? 9 : id === "ema20" ? 20 : id === "ema50" ? 50 : 200;
      return {
        id,
        placement: "overlay",
        series: [
          {
            key: id,
            label: def.shortLabel,
            kind: "line",
            color: def.color,
            lineWidth: 2,
            data: toLinePoints(candles, calcEmaValues(closes, period))
          }
        ]
      };
    }

    case "sma20":
    case "sma50":
    case "sma200": {
      const period = id === "sma20" ? 20 : id === "sma50" ? 50 : 200;
      return {
        id,
        placement: "overlay",
        series: [
          {
            key: id,
            label: def.shortLabel,
            kind: "line",
            color: def.color,
            lineWidth: 2,
            data: toLinePoints(candles, calcSmaValues(closes, period))
          }
        ]
      };
    }

    case "wma20":
      return {
        id,
        placement: "overlay",
        series: [
          {
            key: "wma20",
            label: "WMA 20",
            kind: "line",
            color: def.color,
            lineWidth: 2,
            data: toLinePoints(candles, calcWmaValues(closes, 20))
          }
        ]
      };

    case "vwap":
      return {
        id,
        placement: "overlay",
        series: [
          {
            key: "vwap",
            label: "VWAP",
            kind: "line",
            color: def.color,
            lineWidth: 2,
            lineStyle: "dashed",
            data: toLinePoints(candles, calcVwapValues(candles))
          }
        ]
      };

    case "bb": {
      const { upper, middle, lower } = calcBollingerValues(candles, 20, 2);
      return {
        id,
        placement: "overlay",
        series: [
          { key: "bb_upper", label: "BB Upper", kind: "line", color: "#A78BFA", lineWidth: 1, lineStyle: "dashed", data: toLinePoints(candles, upper) },
          { key: "bb_mid", label: "BB Basis", kind: "line", color: "#7C3AED", lineWidth: 1, data: toLinePoints(candles, middle) },
          { key: "bb_lower", label: "BB Lower", kind: "line", color: "#A78BFA", lineWidth: 1, lineStyle: "dashed", data: toLinePoints(candles, lower) }
        ]
      };
    }

    case "supertrend": {
      const { line, trend } = calcSupertrendValues(candles, 10, 3);
      const pts: LinePoint[] = [];
      for (let i = 0; i < candles.length; i++) {
        if (line[i] !== null) {
          pts.push({
            time: candles[i].time,
            value: line[i] as number,
            color: trend[i] === 1 ? "#10B981" : "#EF4444"
          });
        }
      }
      return {
        id,
        placement: "overlay",
        series: [{ key: "supertrend", label: "Supertrend", kind: "line", color: "#10B981", lineWidth: 2, data: pts }]
      };
    }

    case "ichimoku": {
      const midpoint = (idx: number, period: number): number | null => {
        if (idx < period - 1) return null;
        let hi = -Infinity;
        let lo = Infinity;
        for (let j = idx - period + 1; j <= idx; j++) {
          if (candles[j].high > hi) hi = candles[j].high;
          if (candles[j].low < lo) lo = candles[j].low;
        }
        return (hi + lo) / 2;
      };
      const tenkan = candles.map((_, i) => midpoint(i, 9));
      const kijun = candles.map((_, i) => midpoint(i, 26));
      const spanA = candles.map((_, i) =>
        tenkan[i] !== null && kijun[i] !== null ? ((tenkan[i] as number) + (kijun[i] as number)) / 2 : null
      );
      const spanB = candles.map((_, i) => midpoint(i, 52));
      return {
        id,
        placement: "overlay",
        series: [
          { key: "tenkan", label: "Tenkan(9)", kind: "line", color: "#38BDF8", lineWidth: 1, data: toLinePoints(candles, tenkan) },
          { key: "kijun", label: "Kijun(26)", kind: "line", color: "#F87171", lineWidth: 1, data: toLinePoints(candles, kijun) },
          { key: "spanA", label: "Span A", kind: "line", color: "rgba(16,185,129,0.7)", lineWidth: 1, lineStyle: "dotted", data: toLinePoints(candles, spanA) },
          { key: "spanB", label: "Span B", kind: "line", color: "rgba(239,68,68,0.7)", lineWidth: 1, lineStyle: "dotted", data: toLinePoints(candles, spanB) }
        ]
      };
    }

    case "psar": {
      const sar: (number | null)[] = new Array(candles.length).fill(null);
      if (candles.length >= 2) {
        let isUp = candles[1].close >= candles[0].close;
        let af = 0.02;
        const maxAf = 0.2;
        let ep = isUp ? candles[0].high : candles[0].low;
        let cur = isUp ? candles[0].low : candles[0].high;
        sar[0] = cur;
        for (let i = 1; i < candles.length; i++) {
          cur = cur + af * (ep - cur);
          if (isUp) {
            if (candles[i].low < cur) {
              isUp = false;
              cur = ep;
              ep = candles[i].low;
              af = 0.02;
            } else if (candles[i].high > ep) {
              ep = candles[i].high;
              af = Math.min(maxAf, af + 0.02);
            }
          } else {
            if (candles[i].high > cur) {
              isUp = true;
              cur = ep;
              ep = candles[i].high;
              af = 0.02;
            } else if (candles[i].low < ep) {
              ep = candles[i].low;
              af = Math.min(maxAf, af + 0.02);
            }
          }
          sar[i] = cur;
        }
      }
      return {
        id,
        placement: "overlay",
        series: [{ key: "psar", label: "PSAR", kind: "line", color: "#FBBF24", lineWidth: 1, lineStyle: "dotted", data: toLinePoints(candles, sar) }]
      };
    }

    case "keltner": {
      const ema20 = calcEmaValues(closes, 20);
      const atr10 = calcAtrValues(candles, 10);
      const upper = ema20.map((v, i) => (v !== null && atr10[i] !== null ? v + 2 * (atr10[i] as number) : null));
      const lower = ema20.map((v, i) => (v !== null && atr10[i] !== null ? v - 2 * (atr10[i] as number) : null));
      return {
        id,
        placement: "overlay",
        series: [
          { key: "kc_upper", label: "KC Upper", kind: "line", color: "#2DD4BF", lineWidth: 1, lineStyle: "dashed", data: toLinePoints(candles, upper) },
          { key: "kc_mid", label: "KC Mid", kind: "line", color: "#14B8A6", lineWidth: 1, data: toLinePoints(candles, ema20) },
          { key: "kc_lower", label: "KC Lower", kind: "line", color: "#2DD4BF", lineWidth: 1, lineStyle: "dashed", data: toLinePoints(candles, lower) }
        ]
      };
    }

    case "donchian": {
      const period = 20;
      const upper: (number | null)[] = new Array(candles.length).fill(null);
      const lower: (number | null)[] = new Array(candles.length).fill(null);
      for (let i = period - 1; i < candles.length; i++) {
        let hi = -Infinity;
        let lo = Infinity;
        for (let j = i - period + 1; j <= i; j++) {
          if (candles[j].high > hi) hi = candles[j].high;
          if (candles[j].low < lo) lo = candles[j].low;
        }
        upper[i] = hi;
        lower[i] = lo;
      }
      return {
        id,
        placement: "overlay",
        series: [
          { key: "dc_upper", label: "DC High", kind: "line", color: "#818CF8", lineWidth: 1, data: toLinePoints(candles, upper) },
          { key: "dc_lower", label: "DC Low", kind: "line", color: "#818CF8", lineWidth: 1, data: toLinePoints(candles, lower) }
        ]
      };
    }

    case "vpvr":
      return {
        id,
        placement: "overlay",
        series: [],
        vpvrBins: calcVpvrBins(candles, 24)
      };

    case "volume":
      return {
        id,
        placement: "pane",
        series: [
          {
            key: "volume",
            label: "Volume",
            kind: "histogram",
            color: "#10B981",
            data: candles.map((c) => ({
              time: c.time,
              value: c.volume,
              color: c.close >= c.open ? "rgba(16, 185, 129, 0.55)" : "rgba(239, 68, 68, 0.55)"
            }))
          }
        ]
      };

    case "rsi":
      return {
        id,
        placement: "pane",
        series: [
          {
            key: "rsi",
            label: "RSI(14)",
            kind: "line",
            color: "#34D399",
            lineWidth: 2,
            data: toLinePoints(candles, calcRsiValues(candles, 14))
          }
        ]
      };

    case "macd": {
      const { macd, signal, hist } = calcMacdValues(candles, 12, 26, 9);
      const histData: LinePoint[] = [];
      for (let i = 0; i < candles.length; i++) {
        const hv = hist[i];
        if (hv !== null && Number.isFinite(hv)) {
          histData.push({
            time: candles[i].time,
            value: hv,
            color: hv >= 0 ? "rgba(16, 185, 129, 0.6)" : "rgba(239, 68, 68, 0.6)"
          });
        }
      }
      return {
        id,
        placement: "pane",
        series: [
          {
            key: "macd_hist",
            label: "MACD Hist",
            kind: "histogram",
            color: "#10B981",
            data: histData
          },
          { key: "macd_line", label: "MACD", kind: "line", color: "#38BDF8", lineWidth: 2, data: toLinePoints(candles, macd) },
          { key: "macd_signal", label: "Signal", kind: "line", color: "#F59E0B", lineWidth: 1, data: toLinePoints(candles, signal) }
        ]
      };
    }

    case "stoch": {
      const kPeriod = 14;
      const rawK: (number | null)[] = new Array(candles.length).fill(null);
      for (let i = kPeriod - 1; i < candles.length; i++) {
        let hi = -Infinity;
        let lo = Infinity;
        for (let j = i - kPeriod + 1; j <= i; j++) {
          if (candles[j].high > hi) hi = candles[j].high;
          if (candles[j].low < lo) lo = candles[j].low;
        }
        rawK[i] = hi === lo ? 50 : ((candles[i].close - lo) / (hi - lo)) * 100;
      }
      const kVals = calcSmaValues(rawK.map((v) => v ?? 50), 3);
      const dVals = calcSmaValues(kVals.map((v) => v ?? 50), 3);
      return {
        id,
        placement: "pane",
        series: [
          { key: "stoch_k", label: "%K(14,3)", kind: "line", color: "#38BDF8", lineWidth: 2, data: toLinePoints(candles, kVals.map((v, i) => (rawK[i] !== null ? v : null))) },
          { key: "stoch_d", label: "%D(3)", kind: "line", color: "#F472B6", lineWidth: 1, data: toLinePoints(candles, dVals.map((v, i) => (rawK[i] !== null ? v : null))) }
        ]
      };
    }

    case "cci": {
      const period = 20;
      const tp = candles.map((c) => (c.high + c.low + c.close) / 3);
      const smaTp = calcSmaValues(tp, period);
      const cci: (number | null)[] = new Array(candles.length).fill(null);
      for (let i = period - 1; i < candles.length; i++) {
        const mean = smaTp[i] as number;
        let md = 0;
        for (let j = i - period + 1; j <= i; j++) md += Math.abs(tp[j] - mean);
        md /= period;
        cci[i] = md === 0 ? 0 : (tp[i] - mean) / (0.015 * md);
      }
      return {
        id,
        placement: "pane",
        series: [{ key: "cci", label: "CCI(20)", kind: "line", color: "#FBBF24", lineWidth: 2, data: toLinePoints(candles, cci) }]
      };
    }

    case "adx": {
      const period = 14;
      const adx: (number | null)[] = new Array(candles.length).fill(null);
      if (candles.length > period * 2) {
        const atr = calcAtrValues(candles, period);
        const dxList: number[] = [];
        for (let i = 1; i < candles.length; i++) {
          const up = candles[i].high - candles[i - 1].high;
          const dn = candles[i - 1].low - candles[i].low;
          const plusDm = up > dn && up > 0 ? up : 0;
          const minusDm = dn > up && dn > 0 ? dn : 0;
          const a = atr[i] || 1;
          const pdi = (plusDm / a) * 100;
          const mdi = (minusDm / a) * 100;
          const sum = pdi + mdi;
          dxList.push(sum === 0 ? 0 : (Math.abs(pdi - mdi) / sum) * 100);
        }
        const smoothed = calcEmaValues(dxList, period);
        for (let i = 1; i < candles.length; i++) {
          if (i >= period) adx[i] = smoothed[i - 1];
        }
      }
      return {
        id,
        placement: "pane",
        series: [{ key: "adx", label: "ADX(14)", kind: "line", color: "#A78BFA", lineWidth: 2, data: toLinePoints(candles, adx) }]
      };
    }

    case "atr":
      return {
        id,
        placement: "pane",
        series: [{ key: "atr", label: "ATR(14)", kind: "line", color: "#FB7185", lineWidth: 2, data: toLinePoints(candles, calcAtrValues(candles, 14)) }]
      };

    case "obv": {
      const obv: number[] = [];
      let acc = 0;
      for (let i = 0; i < candles.length; i++) {
        if (i > 0) {
          if (candles[i].close > candles[i - 1].close) acc += candles[i].volume;
          else if (candles[i].close < candles[i - 1].close) acc -= candles[i].volume;
        }
        obv.push(acc);
      }
      return {
        id,
        placement: "pane",
        series: [{ key: "obv", label: "OBV", kind: "line", color: "#60A5FA", lineWidth: 2, data: toLinePoints(candles, obv) }]
      };
    }

    case "mfi": {
      const period = 14;
      const mfi: (number | null)[] = new Array(candles.length).fill(null);
      for (let i = period; i < candles.length; i++) {
        let posFlow = 0;
        let negFlow = 0;
        for (let j = i - period + 1; j <= i; j++) {
          const tp = (candles[j].high + candles[j].low + candles[j].close) / 3;
          const prevTp = (candles[j - 1].high + candles[j - 1].low + candles[j - 1].close) / 3;
          const mf = tp * candles[j].volume;
          if (tp >= prevTp) posFlow += mf;
          else negFlow += mf;
        }
        mfi[i] = negFlow === 0 ? 100 : 100 - 100 / (1 + posFlow / negFlow);
      }
      return {
        id,
        placement: "pane",
        series: [{ key: "mfi", label: "MFI(14)", kind: "line", color: "#2DD4BF", lineWidth: 2, data: toLinePoints(candles, mfi) }]
      };
    }

    case "willr": {
      const period = 14;
      const wr: (number | null)[] = new Array(candles.length).fill(null);
      for (let i = period - 1; i < candles.length; i++) {
        let hi = -Infinity;
        let lo = Infinity;
        for (let j = i - period + 1; j <= i; j++) {
          if (candles[j].high > hi) hi = candles[j].high;
          if (candles[j].low < lo) lo = candles[j].low;
        }
        wr[i] = hi === lo ? -50 : ((hi - candles[i].close) / (hi - lo)) * -100;
      }
      return {
        id,
        placement: "pane",
        series: [{ key: "willr", label: "%R(14)", kind: "line", color: "#F59E0B", lineWidth: 2, data: toLinePoints(candles, wr) }]
      };
    }

    case "roc": {
      const period = 12;
      const roc: (number | null)[] = new Array(candles.length).fill(null);
      for (let i = period; i < candles.length; i++) {
        const prev = candles[i - period].close;
        roc[i] = prev === 0 ? 0 : ((candles[i].close - prev) / prev) * 100;
      }
      return {
        id,
        placement: "pane",
        series: [{ key: "roc", label: "ROC(12)", kind: "line", color: "#38BDF8", lineWidth: 2, data: toLinePoints(candles, roc) }]
      };
    }
  }
}
