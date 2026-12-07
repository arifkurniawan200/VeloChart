import type { ChartType, DrawingObject, DrawingToolType, MarketClass, SyncOptions } from "@velochart/chart-core";
import {
  LAUNCH_MODE_MATRIX,
  canAddAlert,
  canAddDrawing,
  canAddIndicator,
  canReplayTimeframe,
  resolveUserEntitlements,
  type ResolvedUserEntitlements
} from "@velochart/entitlements";
import type { IndicatorId } from "@velochart/indicators-wasm";
import { create } from "zustand";

export type GridLayout = "1x1" | "2x1" | "1x2" | "2x2" | "3x2" | "4x2";
export type ColorTag = "none" | "red" | "amber" | "green" | "blue";
export type WatchlistSort = "default" | "change" | "volume";
export type RightTab = "watchlist" | "orderbook" | "alerts" | "objects";

export interface TerminalAlertItem {
  id: string;
  symbol: string;
  timeframe: string;
  condition: string;
  channel: string;
  isActive: boolean;
}

export interface PaperPosition {
  side: "LONG" | "SHORT";
  entryPrice: number;
  entryTime: number;
}

export interface PaperClosedTrade {
  id: number;
  symbol: string;
  side: "LONG" | "SHORT";
  entryPrice: number;
  exitPrice: number;
  pnlUsd: number;
  pnlPct: number;
  closedAt: string;
}

export interface TerminalState {
  layout: GridLayout;
  focusedPane: number;
  paneSymbols: string[];
  paneTimeframes: string[];
  chartType: ChartType;
  activeIndicators: IndicatorId[];
  drawingTool: DrawingToolType;
  magnetMode: boolean;
  drawingsBySymbol: Record<string, DrawingObject[]>;
  syncOptions: SyncOptions;
  liveStreamEnabled: boolean;
  binanceWsEnabled: boolean;

  replayActive: boolean;
  replayPlaying: boolean;
  replaySpeed: 0.5 | 1 | 3 | 5 | 10;
  replayCursor: number;
  replayMaxBars: number;

  paperPosition: PaperPosition | null;
  paperTrades: PaperClosedTrade[];

  marketFilter: "All" | MarketClass;
  watchlistSort: WatchlistSort;
  colorTags: Record<string, ColorTag>;
  rightTab: RightTab;

  alerts: TerminalAlertItem[];
  modals: {
    commandPalette: boolean;
    indicators: boolean;
    veloscript: boolean;
    alert: boolean;
  };
  toastMessage: string | null;

  activeUserId: string;
  presetMode: "launch" | "monetization";
  entitlements: ResolvedUserEntitlements;

  // Actions
  setLayout: (layout: GridLayout) => void;
  setFocusedPane: (pane: number) => void;
  setSymbolForFocusedPane: (symbol: string) => void;
  setTimeframeForFocusedPane: (tf: string) => void;
  setChartType: (ct: ChartType) => void;
  toggleIndicator: (id: IndicatorId) => void;
  setDrawingTool: (tool: DrawingToolType) => void;
  toggleMagnetMode: () => void;
  addDrawing: (symbol: string, drawing: DrawingObject) => void;
  toggleDrawingVisibility: (symbol: string, id: string) => void;
  toggleDrawingLock: (symbol: string, id: string) => void;
  removeDrawing: (symbol: string, id: string) => void;
  clearDrawingsForSymbol: (symbol: string) => void;
  toggleSyncOption: (key: keyof SyncOptions) => void;
  toggleLiveStream: () => void;
  toggleBinanceWs: () => void;

  toggleReplay: () => void;
  setReplayPlaying: (playing: boolean) => void;
  cycleReplaySpeed: () => void;
  setReplayCursor: (cursor: number) => void;
  stepReplay: () => void;

  openPaperPosition: (side: "LONG" | "SHORT", price: number, time: number) => void;
  closePaperPosition: (symbol: string, exitPrice: number) => void;

  setMarketFilter: (f: "All" | MarketClass) => void;
  setWatchlistSort: (s: WatchlistSort) => void;
  cycleColorTag: (symbol: string) => void;
  setRightTab: (tab: RightTab) => void;

  addAlert: (alert: Omit<TerminalAlertItem, "id" | "isActive">) => void;
  removeAlert: (id: string) => void;

  setModal: (key: keyof TerminalState["modals"], open: boolean) => void;
  showToast: (msg: string) => void;
  setEntitlementsState: (ent: ResolvedUserEntitlements, presetMode: "launch" | "monetization") => void;
  setActiveUserId: (userId: string) => void;
}

export function layoutPaneCount(layout: GridLayout): number {
  switch (layout) {
    case "1x1":
      return 1;
    case "2x1":
    case "1x2":
      return 2;
    case "2x2":
      return 4;
    case "3x2":
      return 6;
    case "4x2":
      return 8;
  }
}

const defaultEntitlements = resolveUserEntitlements({
  userId: "u1",
  matrix: LAUNCH_MODE_MATRIX
});

export const useTerminalStore = create<TerminalState>((set, get) => ({
  layout: "1x1",
  focusedPane: 0,
  paneSymbols: ["BTCUSDT", "XAUUSD", "BBCA.JK", "NVDA", "ETHUSDT", "SOLUSDT", "BBRI.JK", "AAPL"],
  paneTimeframes: ["15m", "15m", "15m", "15m", "15m", "15m", "15m", "15m"],
  chartType: "candlestick",
  activeIndicators: ["ema20", "ema50", "rsi"],
  drawingTool: "crosshair",
  magnetMode: false,
  drawingsBySymbol: {},
  syncOptions: {
    syncCrosshair: true,
    syncSymbol: false,
    syncInterval: false,
    syncDrawings: true
  },
  liveStreamEnabled: true,
  binanceWsEnabled: false,

  replayActive: false,
  replayPlaying: false,
  replaySpeed: 1,
  replayCursor: 120,
  replayMaxBars: 240,

  paperPosition: null,
  paperTrades: [],

  marketFilter: "All",
  watchlistSort: "default",
  colorTags: {},
  rightTab: "watchlist",

  alerts: [
    {
      id: "al-1",
      symbol: "BTCUSDT",
      timeframe: "15m",
      condition: "Crossing Up 98,500",
      channel: "Telegram Bot",
      isActive: true
    },
    {
      id: "al-2",
      symbol: "BBCA.JK",
      timeframe: "1H",
      condition: "EMA 20 / 50 Golden Cross",
      channel: "Desktop + Discord",
      isActive: true
    }
  ],
  modals: {
    commandPalette: false,
    indicators: false,
    veloscript: false,
    alert: false
  },
  toastMessage: null,

  activeUserId: "u1",
  presetMode: "launch",
  entitlements: defaultEntitlements,

  setLayout: (layout) => {
    const requested = layoutPaneCount(layout);
    const maxCharts = get().entitlements.entitlements.max_charts_per_layout;
    if (maxCharts > 0 && requested > maxCharts) {
      get().showToast(`Plan limit: max ${maxCharts} charts/layout (upgrade to unlock ${layout})`);
      return;
    }
    set((s) => ({
      layout,
      focusedPane: s.focusedPane >= requested ? 0 : s.focusedPane
    }));
  },

  setFocusedPane: (pane) => set({ focusedPane: pane }),

  setSymbolForFocusedPane: (symbol) =>
    set((s) => {
      const next = [...s.paneSymbols];
      if (s.syncOptions.syncSymbol) {
        for (let i = 0; i < next.length; i++) next[i] = symbol;
      } else {
        next[s.focusedPane] = symbol;
      }
      return { paneSymbols: next };
    }),

  setTimeframeForFocusedPane: (tf) => {
    const state = get();
    const isCustom = ["2m", "3m", "7m", "45m", "2H", "8H"].includes(tf);
    if (isCustom && !state.entitlements.entitlements.custom_timeframes_enabled) {
      state.showToast("Custom timeframes require Pro or Elite entitlement.");
      return;
    }
    set((s) => {
      const next = [...s.paneTimeframes];
      if (s.syncOptions.syncInterval) {
        for (let i = 0; i < next.length; i++) next[i] = tf;
      } else {
        next[s.focusedPane] = tf;
      }
      return { paneTimeframes: next };
    });
  },

  setChartType: (chartType) => set({ chartType }),

  toggleIndicator: (id) => {
    const s = get();
    const exists = s.activeIndicators.includes(id);
    if (exists) {
      set({ activeIndicators: s.activeIndicators.filter((x) => x !== id) });
      return;
    }
    if (!canAddIndicator(s.entitlements, s.activeIndicators.length)) {
      const cap = s.entitlements.entitlements.max_indicators_per_chart;
      s.showToast(`Entitlement limit reached: max ${cap} indicators/chart.`);
      return;
    }
    set({ activeIndicators: [...s.activeIndicators, id] });
  },

  setDrawingTool: (drawingTool) => set({ drawingTool }),
  toggleMagnetMode: () => set((s) => ({ magnetMode: !s.magnetMode })),

  addDrawing: (symbol, drawing) => {
    const s = get();
    const existing = s.drawingsBySymbol[symbol] ?? [];
    if (!canAddDrawing(s.entitlements, existing.length)) {
      const cap = s.entitlements.entitlements.max_drawings_per_symbol;
      s.showToast(`Entitlement limit: max ${cap} drawings for ${symbol}.`);
      return;
    }
    set({
      drawingsBySymbol: {
        ...s.drawingsBySymbol,
        [symbol]: [...existing, drawing]
      }
    });
  },

  toggleDrawingVisibility: (symbol, id) =>
    set((s) => ({
      drawingsBySymbol: {
        ...s.drawingsBySymbol,
        [symbol]: (s.drawingsBySymbol[symbol] ?? []).map((d) =>
          d.id === id ? { ...d, visible: !d.visible } : d
        )
      }
    })),

  toggleDrawingLock: (symbol, id) =>
    set((s) => ({
      drawingsBySymbol: {
        ...s.drawingsBySymbol,
        [symbol]: (s.drawingsBySymbol[symbol] ?? []).map((d) =>
          d.id === id ? { ...d, locked: !d.locked } : d
        )
      }
    })),

  removeDrawing: (symbol, id) =>
    set((s) => ({
      drawingsBySymbol: {
        ...s.drawingsBySymbol,
        [symbol]: (s.drawingsBySymbol[symbol] ?? []).filter((d) => d.id !== id)
      }
    })),

  clearDrawingsForSymbol: (symbol) =>
    set((s) => ({
      drawingsBySymbol: {
        ...s.drawingsBySymbol,
        [symbol]: []
      }
    })),

  toggleSyncOption: (key) =>
    set((s) => ({
      syncOptions: { ...s.syncOptions, [key]: !s.syncOptions[key] }
    })),

  toggleLiveStream: () => set((s) => ({ liveStreamEnabled: !s.liveStreamEnabled })),
  toggleBinanceWs: () => set((s) => ({ binanceWsEnabled: !s.binanceWsEnabled })),

  toggleReplay: () => {
    const s = get();
    const tf = s.paneTimeframes[s.focusedPane];
    if (!s.replayActive && !canReplayTimeframe(s.entitlements, tf)) {
      const minTf = s.entitlements.entitlements.bar_replay_min_timeframe;
      s.showToast(`Bar Replay requires timeframe >= ${minTf} on your plan.`);
      return;
    }
    set((st) => ({
      replayActive: !st.replayActive,
      replayPlaying: false,
      replayCursor: 120
    }));
  },

  setReplayPlaying: (replayPlaying) => set({ replayPlaying }),

  cycleReplaySpeed: () =>
    set((s) => {
      const order: (0.5 | 1 | 3 | 5 | 10)[] = [0.5, 1, 3, 5, 10];
      const next = order[(order.indexOf(s.replaySpeed) + 1) % order.length];
      return { replaySpeed: next };
    }),

  setReplayCursor: (replayCursor) => set({ replayCursor }),
  stepReplay: () =>
    set((s) => ({
      replayCursor: Math.min(s.replayMaxBars, s.replayCursor + 1)
    })),

  openPaperPosition: (side, entryPrice, entryTime) =>
    set({ paperPosition: { side, entryPrice, entryTime } }),

  closePaperPosition: (symbol, exitPrice) =>
    set((s) => {
      if (!s.paperPosition) return {};
      const ret =
        s.paperPosition.side === "LONG"
          ? (exitPrice - s.paperPosition.entryPrice) / s.paperPosition.entryPrice
          : (s.paperPosition.entryPrice - exitPrice) / s.paperPosition.entryPrice;
      const trade: PaperClosedTrade = {
        id: s.paperTrades.length + 1,
        symbol,
        side: s.paperPosition.side,
        entryPrice: s.paperPosition.entryPrice,
        exitPrice,
        pnlUsd: ret * 10_000,
        pnlPct: ret * 100,
        closedAt: new Date().toISOString()
      };
      return {
        paperPosition: null,
        paperTrades: [trade, ...s.paperTrades]
      };
    }),

  setMarketFilter: (marketFilter) => set({ marketFilter }),
  setWatchlistSort: (watchlistSort) => set({ watchlistSort }),

  cycleColorTag: (symbol) =>
    set((s) => {
      const order: ColorTag[] = ["none", "red", "amber", "green", "blue"];
      const cur = s.colorTags[symbol] ?? "none";
      const next = order[(order.indexOf(cur) + 1) % order.length];
      return { colorTags: { ...s.colorTags, [symbol]: next } };
    }),

  setRightTab: (rightTab) => set({ rightTab }),

  addAlert: (alert) => {
    const s = get();
    if (!canAddAlert(s.entitlements, s.alerts.length)) {
      const cap = s.entitlements.entitlements.max_active_alerts;
      s.showToast(`Entitlement limit: max ${cap} active alerts.`);
      return;
    }
    if (
      (alert.channel.includes("Telegram") ||
        alert.channel.includes("Discord") ||
        alert.channel.includes("Webhook")) &&
      !s.entitlements.entitlements.webhooks_enabled
    ) {
      s.showToast("Webhook alerts require Pro or Elite entitlement.");
      return;
    }
    set((st) => ({
      alerts: [
        {
          id: `al_${Date.now()}`,
          isActive: true,
          ...alert
        },
        ...st.alerts
      ]
    }));
    s.showToast(`Alert saved for ${alert.symbol}`);
  },

  removeAlert: (id) => set((s) => ({ alerts: s.alerts.filter((a) => a.id !== id) })),

  setModal: (key, open) => set((s) => ({ modals: { ...s.modals, [key]: open } })),

  showToast: (toastMessage) => {
    set({ toastMessage });
    setTimeout(() => {
      if (get().toastMessage === toastMessage) {
        set({ toastMessage: null });
      }
    }, 2600);
  },

  setEntitlementsState: (entitlements, presetMode) => set({ entitlements, presetMode }),
  setActiveUserId: (activeUserId) => set({ activeUserId })
}));
