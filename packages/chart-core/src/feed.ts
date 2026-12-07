import {
  aggregateTimeframe,
  parseTimeframeToMinutes,
  type Candle
} from "@velochart/indicators-wasm";
import { CandleRingCache } from "./cache.js";
import { SYMBOL_CATALOG, getSymbolInfo } from "./symbols.js";

export interface TickUpdate {
  symbol: string;
  timeframe: string;
  bar: Candle;
  source: "binance_ws" | "simulator";
}

export interface OrderBookLevel {
  price: number;
  size: number;
  total: number;
}

export interface OrderBookSnapshot {
  symbol: string;
  bids: OrderBookLevel[];
  asks: OrderBookLevel[];
  lastTradePrice: number;
  lastTradeSide: "buy" | "sell";
  lastTradeSize: number;
}

export type TickListener = (tick: TickUpdate) => void;

export function generateHistoricalCandles(
  symbol: string,
  timeframe: string,
  barCount = 240,
  endTimeSec?: number
): Candle[] {
  const info = getSymbolInfo(symbol);
  const tfMinutes = parseTimeframeToMinutes(timeframe);
  const stepSec = tfMinutes * 60;
  const nowSec =
    endTimeSec ?? Math.floor(Date.now() / 1000 / stepSec) * stepSec;
  const startSec = nowSec - (barCount - 1) * stepSec;

  // Generate 1m bars if custom timeframe aggregation test is requested, or generate directly at stepSec for fast startup
  let seed = symbol.split("").reduce((acc, ch) => acc + ch.charCodeAt(0) * 31, 7);
  let price = info.basePrice * 0.94;
  const volatility = info.basePrice * (0.0035 * Math.sqrt(Math.max(1, tfMinutes) / 15));
  const candles: Candle[] = [];

  for (let i = 0; i < barCount; i++) {
    seed = (seed * 9301 + 49297) % 233280;
    const rnd = seed / 233280 - 0.482;
    const open = price;
    const close = Math.max(info.basePrice * 0.4, open + rnd * volatility * 2.1);
    const high = Math.max(open, close) + Math.abs(rnd) * volatility * 1.15;
    const low = Math.min(open, close) - Math.abs(rnd - 0.12) * volatility * 1.1;
    const volume = Math.round((80 + ((seed % 140) / 140) * 420) * (1 + Math.abs(rnd) * 2));
    candles.push({
      time: startSec + i * stepSec,
      open,
      high,
      low,
      close,
      volume
    });
    price = close;
  }

  return candles;
}

/**
 * Generates high-resolution 1m base candles and aggregates them to custom intervals (3m, 7m, 45m, etc.)
 */
export function generateCustomTimeframeCandles(
  symbol: string,
  targetTimeframe: string,
  targetBars = 180
): Candle[] {
  const targetMinutes = parseTimeframeToMinutes(targetTimeframe);
  if (targetMinutes <= 1) {
    return generateHistoricalCandles(symbol, "1m", targetBars);
  }
  const baseCount = Math.min(2000, targetBars * Math.min(targetMinutes, 15));
  const base1m = generateHistoricalCandles(symbol, "1m", baseCount);
  return aggregateTimeframe(base1m, targetMinutes);
}

export function buildOrderBookSnapshot(symbol: string, midPrice: number): OrderBookSnapshot {
  const info = getSymbolInfo(symbol);
  const tickSize = Math.max(1 / Math.pow(10, info.decimals), midPrice * 0.0003);
  const bids: OrderBookLevel[] = [];
  const asks: OrderBookLevel[] = [];
  let bidCum = 0;
  let askCum = 0;

  for (let i = 1; i <= 7; i++) {
    const bSize = Number((0.4 + ((i * 7) % 5) * 0.65).toFixed(2));
    bidCum += bSize;
    bids.push({
      price: Number((midPrice - i * tickSize).toFixed(info.decimals)),
      size: bSize,
      total: Number(bidCum.toFixed(2))
    });

    const aSize = Number((0.35 + ((i * 5) % 6) * 0.58).toFixed(2));
    askCum += aSize;
    asks.push({
      price: Number((midPrice + i * tickSize).toFixed(info.decimals)),
      size: aSize,
      total: Number(askCum.toFixed(2))
    });
  }

  return {
    symbol,
    bids,
    asks,
    lastTradePrice: midPrice,
    lastTradeSide: Math.random() >= 0.5 ? "buy" : "sell",
    lastTradeSize: Number((0.05 + Math.random() * 1.4).toFixed(3))
  };
}

export class MarketFeedManager {
  readonly cache = new CandleRingCache(100_000);
  private readonly listeners = new Map<string, Set<TickListener>>();
  private simTimer: ReturnType<typeof setInterval> | null = null;
  private binanceSockets = new Map<string, WebSocket>();
  private useRealBinanceWs = false;

  getHistory(symbol: string, timeframe: string, minBars = 240): Candle[] {
    const cached = this.cache.get(symbol, timeframe);
    if (cached && cached.length > 0) return cached;

    const bars = ["3m", "7m", "45m"].includes(timeframe)
      ? generateCustomTimeframeCandles(symbol, timeframe, minBars)
      : generateHistoricalCandles(symbol, timeframe, minBars);

    this.cache.set(symbol, timeframe, bars);
    return this.cache.get(symbol, timeframe) ?? bars;
  }

  subscribe(symbol: string, timeframe: string, listener: TickListener): () => void {
    const key = `${symbol}::${timeframe}`;
    let set = this.listeners.get(key);
    if (!set) {
      set = new Set();
      this.listeners.set(key, set);
    }
    set.add(listener);

    if (this.useRealBinanceWs) {
      this.ensureBinanceSocket(symbol, timeframe);
    }

    return () => {
      const current = this.listeners.get(key);
      if (current) {
        current.delete(listener);
        if (current.size === 0) {
          this.listeners.delete(key);
          this.closeBinanceSocket(key);
        }
      }
    };
  }

  setBinanceLiveEnabled(enabled: boolean): void {
    this.useRealBinanceWs = enabled;
    if (!enabled) {
      for (const ws of this.binanceSockets.values()) {
        try {
          ws.close();
        } catch {
          // ignore
        }
      }
      this.binanceSockets.clear();
    } else {
      for (const key of this.listeners.keys()) {
        const [symbol, tf] = key.split("::");
        this.ensureBinanceSocket(symbol, tf);
      }
    }
  }

  private ensureBinanceSocket(symbol: string, timeframe: string): void {
    if (typeof WebSocket === "undefined") return;
    const info = getSymbolInfo(symbol);
    if (!info.binanceStreamSymbol) return;
    const key = `${symbol}::${timeframe}`;
    if (this.binanceSockets.has(key)) return;

    const interval = ["1m", "3m", "5m", "15m", "30m", "1h", "4h", "1d"].includes(
      timeframe.toLowerCase()
    )
      ? timeframe.toLowerCase()
      : "1m";

    try {
      const ws = new WebSocket(
        `wss://stream.binance.com:9443/ws/${info.binanceStreamSymbol}@kline_${interval}`
      );
      ws.onmessage = (event) => {
        try {
          const payload = JSON.parse(String(event.data));
          const k = payload?.k;
          if (!k) return;
          const bar: Candle = {
            time: Math.floor(Number(k.t) / 1000),
            open: Number(k.o),
            high: Number(k.h),
            low: Number(k.l),
            close: Number(k.c),
            volume: Number(k.v)
          };
          this.emitBar(symbol, timeframe, bar, "binance_ws");
        } catch {
          // ignore malformed frames
        }
      };
      ws.onerror = () => {
        ws.close();
        this.binanceSockets.delete(key);
      };
      this.binanceSockets.set(key, ws);
    } catch {
      // Fallback silently to simulator
    }
  }

  private closeBinanceSocket(key: string): void {
    const ws = this.binanceSockets.get(key);
    if (ws) {
      try {
        ws.close();
      } catch {
        // ignore
      }
      this.binanceSockets.delete(key);
    }
  }

  private emitBar(
    symbol: string,
    timeframe: string,
    bar: Candle,
    source: "binance_ws" | "simulator"
  ): void {
    this.cache.upsertBar(symbol, timeframe, bar);
    const key = `${symbol}::${timeframe}`;
    const subs = this.listeners.get(key);
    if (!subs) return;
    const update: TickUpdate = { symbol, timeframe, bar, source };
    for (const cb of subs) cb(update);
  }

  startSimulator(intervalMs = 450): void {
    if (this.simTimer) return;
    this.simTimer = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
      for (const key of this.listeners.keys()) {
        const [symbol, timeframe] = key.split("::");
        if (this.useRealBinanceWs && this.binanceSockets.has(key)) continue;

        const bars = this.getHistory(symbol, timeframe);
        const last = bars[bars.length - 1];
        if (!last) continue;
        const info = getSymbolInfo(symbol);
        const delta = (Math.random() - 0.495) * info.basePrice * 0.0014;
        const nextClose = Math.max(info.basePrice * 0.35, last.close + delta);
        const nextBar: Candle = {
          time: last.time,
          open: last.open,
          high: Math.max(last.high, nextClose),
          low: Math.min(last.low, nextClose),
          close: nextClose,
          volume: last.volume + Math.round(Math.random() * 18)
        };
        this.emitBar(symbol, timeframe, nextBar, "simulator");
      }

      // Also tick cached watchlist symbols not currently charted
      for (const sym of SYMBOL_CATALOG) {
        const defaultBars = this.cache.get(sym.symbol, "15m");
        if (defaultBars && defaultBars.length > 0 && !this.listeners.has(`${sym.symbol}::15m`)) {
          const last = defaultBars[defaultBars.length - 1];
          const delta = (Math.random() - 0.495) * sym.basePrice * 0.0008;
          last.close = Math.max(sym.basePrice * 0.35, last.close + delta);
          last.high = Math.max(last.high, last.close);
          last.low = Math.min(last.low, last.close);
        }
      }
    }, intervalMs);
  }

  stopSimulator(): void {
    if (this.simTimer) {
      clearInterval(this.simTimer);
      this.simTimer = null;
    }
    for (const ws of this.binanceSockets.values()) {
      try {
        ws.close();
      } catch {
        // ignore
      }
    }
    this.binanceSockets.clear();
  }
}
