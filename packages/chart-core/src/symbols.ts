export type MarketClass = "Crypto" | "Forex" | "IDX" | "US";

export type ChartType =
  | "candlestick"
  | "hollow"
  | "heikin_ashi"
  | "bar"
  | "line"
  | "area"
  | "baseline";

export interface SymbolInfo {
  symbol: string;
  name: string;
  market: MarketClass;
  basePrice: number;
  decimals: number;
  changePct24h: number;
  volume24h: number;
  feedLabel: string;
  binanceStreamSymbol?: string;
  requiresRealtimeEntitlement?: "idx_realtime_feed" | "us_realtime_feed";
}

export const SYMBOL_CATALOG: readonly SymbolInfo[] = [
  // Crypto (100% Real-Time Free)
  { symbol: "BTCUSDT", name: "Bitcoin / Tether", market: "Crypto", basePrice: 97420, decimals: 1, changePct24h: 2.84, volume24h: 3_420_000_000, feedLabel: "Binance WS", binanceStreamSymbol: "btcusdt" },
  { symbol: "ETHUSDT", name: "Ethereum / Tether", market: "Crypto", basePrice: 3685, decimals: 2, changePct24h: 1.92, volume24h: 1_850_000_000, feedLabel: "Binance WS", binanceStreamSymbol: "ethusdt" },
  { symbol: "SOLUSDT", name: "Solana / Tether", market: "Crypto", basePrice: 238.4, decimals: 2, changePct24h: 4.15, volume24h: 920_000_000, feedLabel: "Bybit WS", binanceStreamSymbol: "solusdt" },
  { symbol: "BTCIDR", name: "Bitcoin / Rupiah", market: "Crypto", basePrice: 1_548_500_000, decimals: 0, changePct24h: 2.79, volume24h: 48_000_000, feedLabel: "Indodax WS" },

  // Forex & Metals
  { symbol: "XAUUSD", name: "Gold Spot / USD", market: "Forex", basePrice: 2648.5, decimals: 2, changePct24h: 0.62, volume24h: 610_000_000, feedLabel: "FX Stream" },
  { symbol: "EURUSD", name: "Euro / US Dollar", market: "Forex", basePrice: 1.0584, decimals: 4, changePct24h: -0.21, volume24h: 890_000_000, feedLabel: "FX Stream" },
  { symbol: "GBPUSD", name: "British Pound / USD", market: "Forex", basePrice: 1.2742, decimals: 4, changePct24h: 0.14, volume24h: 510_000_000, feedLabel: "FX Stream" },
  { symbol: "USDIDR", name: "US Dollar / Rupiah", market: "Forex", basePrice: 15890, decimals: 0, changePct24h: 0.08, volume24h: 320_000_000, feedLabel: "FX Stream" },

  // Saham Indonesia (IDX)
  { symbol: "BBCA.JK", name: "Bank Central Asia Tbk", market: "IDX", basePrice: 10150, decimals: 0, changePct24h: 1.25, volume24h: 420_000_000, feedLabel: "IDX Feed", requiresRealtimeEntitlement: "idx_realtime_feed" },
  { symbol: "BBRI.JK", name: "Bank Rakyat Indonesia Tbk", market: "IDX", basePrice: 4380, decimals: 0, changePct24h: -0.68, volume24h: 390_000_000, feedLabel: "IDX Feed", requiresRealtimeEntitlement: "idx_realtime_feed" },
  { symbol: "TLKM.JK", name: "Telkom Indonesia Tbk", market: "IDX", basePrice: 2790, decimals: 0, changePct24h: 0.72, volume24h: 215_000_000, feedLabel: "IDX Feed", requiresRealtimeEntitlement: "idx_realtime_feed" },
  { symbol: "BMRI.JK", name: "Bank Mandiri Tbk", market: "IDX", basePrice: 6250, decimals: 0, changePct24h: 1.63, volume24h: 310_000_000, feedLabel: "IDX Feed", requiresRealtimeEntitlement: "idx_realtime_feed" },

  // Saham Global (US Equities)
  { symbol: "NVDA", name: "NVIDIA Corp.", market: "US", basePrice: 142.6, decimals: 2, changePct24h: 3.12, volume24h: 2_900_000_000, feedLabel: "NASDAQ", requiresRealtimeEntitlement: "us_realtime_feed" },
  { symbol: "AAPL", name: "Apple Inc.", market: "US", basePrice: 243.2, decimals: 2, changePct24h: 0.44, volume24h: 1_450_000_000, feedLabel: "NASDAQ", requiresRealtimeEntitlement: "us_realtime_feed" },
  { symbol: "TSLA", name: "Tesla Inc.", market: "US", basePrice: 389.5, decimals: 2, changePct24h: -1.35, volume24h: 1_980_000_000, feedLabel: "NASDAQ", requiresRealtimeEntitlement: "us_realtime_feed" },
  { symbol: "SPY", name: "SPDR S&P 500 ETF", market: "US", basePrice: 607.8, decimals: 2, changePct24h: 0.51, volume24h: 2_100_000_000, feedLabel: "NYSE Arca", requiresRealtimeEntitlement: "us_realtime_feed" }
];

export function getSymbolInfo(symbol: string): SymbolInfo {
  return SYMBOL_CATALOG.find((s) => s.symbol === symbol) ?? SYMBOL_CATALOG[0];
}

export function formatSymbolPrice(symbol: string, value: number): string {
  const info = getSymbolInfo(symbol);
  return Number(value).toLocaleString("en-US", {
    minimumFractionDigits: info.decimals,
    maximumFractionDigits: info.decimals
  });
}
