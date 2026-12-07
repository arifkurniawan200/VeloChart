export type PlanId = "free" | "pro" | "elite";

export type ReplayMinTimeframe = "1m" | "1H" | "1D";

export type FeatureKey =
  | "max_indicators_per_chart"
  | "max_charts_per_layout"
  | "max_drawings_per_symbol"
  | "historical_bars_limit"
  | "bar_replay_min_timeframe"
  | "custom_timeframes_enabled"
  | "custom_scripts_enabled"
  | "max_active_alerts"
  | "webhooks_enabled"
  | "idx_realtime_feed"
  | "us_realtime_feed"
  | "desktop_multi_monitor"
  | "ads_disabled";

export type FeatureValueType = "boolean" | "integer" | "enum";

export type FeatureValueMap = {
  max_indicators_per_chart: number;
  max_charts_per_layout: number;
  max_drawings_per_symbol: number;
  historical_bars_limit: number;
  bar_replay_min_timeframe: ReplayMinTimeframe;
  custom_timeframes_enabled: boolean;
  custom_scripts_enabled: boolean;
  max_active_alerts: number;
  webhooks_enabled: boolean;
  idx_realtime_feed: boolean;
  us_realtime_feed: boolean;
  desktop_multi_monitor: boolean;
  ads_disabled: boolean;
};

export interface FeatureDefinition {
  key: FeatureKey;
  label: string;
  valueType: FeatureValueType;
  description: string;
  enumValues?: readonly string[];
}

export interface PlanDefinition {
  id: PlanId;
  name: string;
  priceUsd: number;
  priceIdr: number;
}

export const PLANS: Record<PlanId, PlanDefinition> = {
  free: { id: "free", name: "Free", priceUsd: 0, priceIdr: 0 },
  pro: { id: "pro", name: "Pro", priceUsd: 12, priceIdr: 199_000 },
  elite: { id: "elite", name: "Elite", priceUsd: 29, priceIdr: 479_000 }
};

export const FEATURE_CATALOG: readonly FeatureDefinition[] = [
  {
    key: "max_indicators_per_chart",
    label: "Max Indicators / Chart",
    valueType: "integer",
    description: "Jumlah maksimum indikator per chart (-1 = unlimited)"
  },
  {
    key: "max_charts_per_layout",
    label: "Charts per Layout",
    valueType: "integer",
    description: "Maksimum pane chart aktif dalam satu grid workspace"
  },
  {
    key: "max_drawings_per_symbol",
    label: "Max Drawings / Symbol",
    valueType: "integer",
    description: "Batas objek gambar tersimpan per simbol (-1 = unlimited)"
  },
  {
    key: "historical_bars_limit",
    label: "Historical Bars Limit",
    valueType: "integer",
    description: "Jumlah candle historis yang dapat dimuat (-1 = unlimited)"
  },
  {
    key: "bar_replay_min_timeframe",
    label: "Bar Replay Min Timeframe",
    valueType: "enum",
    enumValues: ["1m", "1H", "1D"],
    description: "Timeframe terendah yang diizinkan untuk Intraday Bar Replay"
  },
  {
    key: "custom_timeframes_enabled",
    label: "Custom Timeframes",
    valueType: "boolean",
    description: "Aktifkan interval bebas seperti 2m, 3m, 7m, 45m, 2H"
  },
  {
    key: "custom_scripts_enabled",
    label: "VeloScript IDE & Backtester",
    valueType: "boolean",
    description: "Akses editor VeloScript sandbox & strategy backtester"
  },
  {
    key: "max_active_alerts",
    label: "Max Active Alerts",
    valueType: "integer",
    description: "Maksimum alert aktif bersamaan (-1 = unlimited)"
  },
  {
    key: "webhooks_enabled",
    label: "Telegram / Discord / JSON Webhooks",
    valueType: "boolean",
    description: "Izinkan pengiriman alert ke Telegram, Discord, dan Webhook JSON"
  },
  {
    key: "idx_realtime_feed",
    label: "IDX Real-Time Feed (BEI)",
    valueType: "boolean",
    description: "Feed real-time bursa Indonesia resmi (false = delayed 15m)"
  },
  {
    key: "us_realtime_feed",
    label: "US Real-Time Consolidated Tape",
    valueType: "boolean",
    description: "Feed real-time NASDAQ/NYSE (false = delayed 15m)"
  },
  {
    key: "desktop_multi_monitor",
    label: "Desktop Multi-Monitor Windows",
    valueType: "boolean",
    description: "Detach pane chart ke jendela monitor terpisah di Desktop App"
  },
  {
    key: "ads_disabled",
    label: "Zero Ads Experience",
    valueType: "boolean",
    description: "Hilangkan banner promosi dari antarmuka terminal"
  }
];

export type PlanFeatureMatrix = Record<PlanId, FeatureValueMap>;

export const LAUNCH_MODE_MATRIX: PlanFeatureMatrix = {
  free: {
    max_indicators_per_chart: -1,
    max_charts_per_layout: 8,
    max_drawings_per_symbol: -1,
    historical_bars_limit: -1,
    bar_replay_min_timeframe: "1m",
    custom_timeframes_enabled: true,
    custom_scripts_enabled: true,
    max_active_alerts: -1,
    webhooks_enabled: true,
    idx_realtime_feed: false,
    us_realtime_feed: false,
    desktop_multi_monitor: true,
    ads_disabled: true
  },
  pro: {
    max_indicators_per_chart: 25,
    max_charts_per_layout: 4,
    max_drawings_per_symbol: -1,
    historical_bars_limit: 50_000,
    bar_replay_min_timeframe: "1m",
    custom_timeframes_enabled: true,
    custom_scripts_enabled: true,
    max_active_alerts: 100,
    webhooks_enabled: true,
    idx_realtime_feed: false,
    us_realtime_feed: false,
    desktop_multi_monitor: true,
    ads_disabled: true
  },
  elite: {
    max_indicators_per_chart: -1,
    max_charts_per_layout: 8,
    max_drawings_per_symbol: -1,
    historical_bars_limit: -1,
    bar_replay_min_timeframe: "1m",
    custom_timeframes_enabled: true,
    custom_scripts_enabled: true,
    max_active_alerts: -1,
    webhooks_enabled: true,
    idx_realtime_feed: true,
    us_realtime_feed: true,
    desktop_multi_monitor: true,
    ads_disabled: true
  }
};

export const MONETIZATION_MATRIX: PlanFeatureMatrix = {
  free: {
    max_indicators_per_chart: 5,
    max_charts_per_layout: 2,
    max_drawings_per_symbol: 50,
    historical_bars_limit: 10_000,
    bar_replay_min_timeframe: "1H",
    custom_timeframes_enabled: false,
    custom_scripts_enabled: true,
    max_active_alerts: 10,
    webhooks_enabled: false,
    idx_realtime_feed: false,
    us_realtime_feed: false,
    desktop_multi_monitor: false,
    ads_disabled: false
  },
  pro: { ...LAUNCH_MODE_MATRIX.pro },
  elite: { ...LAUNCH_MODE_MATRIX.elite }
};

export const TIMEFRAME_MINUTES: Record<string, number> = {
  "1m": 1,
  "2m": 2,
  "3m": 3,
  "5m": 5,
  "7m": 7,
  "15m": 15,
  "30m": 30,
  "45m": 45,
  "1H": 60,
  "2H": 120,
  "4H": 240,
  "8H": 480,
  "1D": 1440,
  "1W": 10080
};

export function timeframeToMinutes(tf: string): number {
  if (TIMEFRAME_MINUTES[tf] !== undefined) return TIMEFRAME_MINUTES[tf];
  const match = /^(\d+)([mHDW])$/.exec(tf.trim());
  if (!match) return 15;
  const amount = Number(match[1]);
  const unit = match[2];
  if (unit === "m") return amount;
  if (unit === "H") return amount * 60;
  if (unit === "D") return amount * 1440;
  return amount * 10080;
}
