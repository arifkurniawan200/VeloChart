export interface Candle {
  /** Unix timestamp in UTC seconds (strictly ascending). */
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export type Timeframe = string;

export type IndicatorCategory = "Trend" | "Volatility" | "Momentum" | "Volume";

export type IndicatorId =
  | "ema9"
  | "ema20"
  | "ema50"
  | "ema200"
  | "sma20"
  | "sma50"
  | "sma200"
  | "wma20"
  | "vwap"
  | "bb"
  | "supertrend"
  | "ichimoku"
  | "psar"
  | "keltner"
  | "donchian"
  | "vpvr"
  | "volume"
  | "rsi"
  | "macd"
  | "stoch"
  | "cci"
  | "adx"
  | "atr"
  | "obv"
  | "mfi"
  | "willr"
  | "roc";

export interface IndicatorDefinition {
  id: IndicatorId;
  name: string;
  shortLabel: string;
  category: IndicatorCategory;
  placement: "overlay" | "pane";
  color: string;
  description: string;
}

export interface LinePoint {
  time: number;
  value: number;
  color?: string;
}

export interface IndicatorSeriesOutput {
  key: string;
  label: string;
  kind: "line" | "histogram" | "area";
  color: string;
  lineWidth?: number;
  lineStyle?: "solid" | "dashed" | "dotted";
  data: LinePoint[];
}

export interface VpvrBin {
  priceLow: number;
  priceHigh: number;
  priceMid: number;
  volume: number;
  buyVolume: number;
  sellVolume: number;
}

export interface IndicatorResult {
  id: IndicatorId;
  placement: "overlay" | "pane";
  series: IndicatorSeriesOutput[];
  vpvrBins?: VpvrBin[];
}

export interface BacktestTrade {
  id: number;
  side: "LONG" | "SHORT";
  entryTime: number;
  entryPrice: number;
  exitTime: number;
  exitPrice: number;
  pnl: number;
  pnlPct: number;
  reason: string;
}

export interface EquityPoint {
  time: number;
  equity: number;
}

export interface BacktestResult {
  plots: IndicatorSeriesOutput[];
  trades: BacktestTrade[];
  equityCurve: EquityPoint[];
  initialCapital: number;
  finalEquity: number;
  netProfit: number;
  netProfitPct: number;
  totalTrades: number;
  winningTrades: number;
  winRatePct: number;
  profitFactor: number;
  maxDrawdownPct: number;
  logs: string[];
  error?: string;
}
