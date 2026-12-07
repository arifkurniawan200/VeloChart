import type {
  ChartTradeMarker,
  ChartType,
  DrawingObject,
  DrawingToolType,
  MarketClass,
  SyncOptions
} from "@velochart/chart-core";
import {
  LAUNCH_MODE_MATRIX,
  MONETIZATION_MATRIX,
  canAddAlert,
  canAddDrawing,
  canAddIndicator,
  canReplayTimeframe,
  resolveUserEntitlements,
  type AddonId,
  type FeatureKey,
  type PlanId,
  type ResolvedUserEntitlements
} from "@velochart/entitlements";
import type { IndicatorId } from "@velochart/indicators-wasm";
import { create } from "zustand";

export type GridLayout = "1x1" | "2x1" | "1x2" | "2x2" | "3x2" | "4x2";
export type ColorTag = "none" | "red" | "amber" | "green" | "blue";
export type WatchlistSort = "default" | "change" | "volume";
export type RightTab = "watchlist" | "screener" | "orderbook" | "alerts" | "objects";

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

export interface PropChallengeState {
  enabled: boolean;
  initialBalance: number;
  profitTargetPct: number;
  maxDailyDdPct: number;
  maxTotalDdPct: number;
  peakEquity: number;
  status: "ACTIVE" | "PASSED" | "BREACHED";
  breachReason?: string;
}

export interface WorkspaceTemplate {
  id: string;
  name: string;
  layout: GridLayout;
  paneSymbols: string[];
  paneTimeframes: string[];
  activeIndicators: IndicatorId[];
}

export const WORKSPACE_TEMPLATES: WorkspaceTemplate[] = [
  {
    id: "tpl-idx-banks",
    name: "IDX Blue-Chip Banks (2×2)",
    layout: "2x2",
    paneSymbols: ["BBCA.JK", "BBRI.JK", "BMRI.JK", "TLKM.JK", "BTCUSDT", "XAUUSD", "NVDA", "AAPL"],
    paneTimeframes: ["15m", "15m", "1H", "1D", "15m", "15m", "15m", "15m"],
    activeIndicators: ["ema20", "ema50", "rsi"]
  },
  {
    id: "tpl-crypto-mtf",
    name: "BTC Multi-Timeframe Scalp (2×2)",
    layout: "2x2",
    paneSymbols: ["BTCUSDT", "BTCUSDT", "BTCUSDT", "ETHUSDT", "SOLUSDT", "BTCIDR", "XAUUSD", "NVDA"],
    paneTimeframes: ["1m", "5m", "15m", "1H", "15m", "15m", "15m", "15m"],
    activeIndicators: ["ema9", "ema20", "vwap", "rsi"]
  },
  {
    id: "tpl-macro-global",
    name: "Macro Gold + FX + US Tech (2×2)",
    layout: "2x2",
    paneSymbols: ["XAUUSD", "EURUSD", "NVDA", "SPY", "BTCUSDT", "USDIDR", "AAPL", "TSLA"],
    paneTimeframes: ["15m", "15m", "1H", "1D", "15m", "15m", "15m", "15m"],
    activeIndicators: ["ema20", "bb", "macd"]
  }
];

export interface UpgradeModalState {
  open: boolean;
  featureKey: FeatureKey | null;
  reason: string;
  preferredAddon?: AddonId;
}

export interface RiskConfigState {
  accountSize: number;
  riskPct: number;
  rrMultiple: number;
}

export interface TerminalState {
  layout: GridLayout;
  focusedPane: number;
  paneSymbols: string[];
  paneTimeframes: string[];
  chartType: ChartType;
  activeIndicators: IndicatorId[];
  strategyMarkers: ChartTradeMarker[];
  drawingTool: DrawingToolType;
  magnetMode: boolean;
  drawingsBySymbol: Record<string, DrawingObject[]>;
  riskConfig: RiskConfigState;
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
  propChallenge: PropChallengeState;

  savedWorkspaces: WorkspaceTemplate[];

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
  upgradeModal: UpgradeModalState;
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
  setStrategyMarkers: (markers: ChartTradeMarker[]) => void;
  setDrawingTool: (tool: DrawingToolType) => void;
  toggleMagnetMode: () => void;
  setRiskConfig: (patch: Partial<RiskConfigState>) => void;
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
  togglePropChallenge: () => void;
  resetPropChallenge: () => void;

  applyWorkspaceTemplate: (tpl: WorkspaceTemplate) => void;
  saveCurrentWorkspace: (name: string) => void;
  hydrateFromShareHash: () => void;

  setMarketFilter: (f: "All" | MarketClass) => void;
  setWatchlistSort: (s: WatchlistSort) => void;
  cycleColorTag: (symbol: string) => void;
  setRightTab: (tab: RightTab) => void;

  addAlert: (alert: Omit<TerminalAlertItem, "id" | "isActive">) => void;
  removeAlert: (id: string) => void;

  setModal: (key: keyof TerminalState["modals"], open: boolean) => void;
  openUpgradeModal: (
    featureKey: FeatureKey | null,
    reason?: string,
    preferredAddon?: AddonId
  ) => void;
  closeUpgradeModal: () => void;
  applyLocalUpgrade: (target: { planId?: Exclude<PlanId, "free">; addonId?: AddonId; trial?: boolean }) => void;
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
  strategyMarkers: [],
  drawingTool: "crosshair",
  magnetMode: false,
  drawingsBySymbol: {},
  riskConfig: { accountSize: 10_000, riskPct: 1, rrMultiple: 2 },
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
  propChallenge: {
    enabled: false,
    initialBalance: 10_000,
    profitTargetPct: 8,
    maxDailyDdPct: 5,
    maxTotalDdPct: 10,
    peakEquity: 10_000,
    status: "ACTIVE"
  },

  savedWorkspaces: [...WORKSPACE_TEMPLATES],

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
  upgradeModal: {
    open: false,
    featureKey: null,
    reason: ""
  },
  toastMessage: null,

  activeUserId: "u1",
  presetMode: "launch",
  entitlements: defaultEntitlements,

  setLayout: (layout) => {
    const requested = layoutPaneCount(layout);
    const maxCharts = get().entitlements.entitlements.max_charts_per_layout;
    if (maxCharts > 0 && requested > maxCharts) {
      get().openUpgradeModal(
        "max_charts_per_layout",
        `Paket Anda saat ini dibatasi ${maxCharts} chart/layout. Upgrade ke Pro (4) atau Elite (8) untuk membuka ${layout}.`
      );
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
      state.openUpgradeModal(
        "custom_timeframes_enabled",
        `Timeframe kustom "${tf}" tersedia di paket Pro & Elite.`
      );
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
      s.openUpgradeModal(
        "max_indicators_per_chart",
        `Batas ${cap} indikator per chart tercapai. Upgrade untuk memasang lebih banyak indikator sekaligus.`
      );
      return;
    }
    set({ activeIndicators: [...s.activeIndicators, id] });
  },

  setStrategyMarkers: (strategyMarkers) => set({ strategyMarkers }),

  setDrawingTool: (drawingTool) => set({ drawingTool }),
  toggleMagnetMode: () => set((s) => ({ magnetMode: !s.magnetMode })),
  setRiskConfig: (patch) => set((s) => ({ riskConfig: { ...s.riskConfig, ...patch } })),

  addDrawing: (symbol, drawing) => {
    const s = get();
    const existing = s.drawingsBySymbol[symbol] ?? [];
    if (!canAddDrawing(s.entitlements, existing.length)) {
      const cap = s.entitlements.entitlements.max_drawings_per_symbol;
      s.openUpgradeModal(
        "max_drawings_per_symbol",
        `Batas ${cap} gambar pada ${symbol} tercapai.`
      );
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
      s.openUpgradeModal(
        "bar_replay_min_timeframe",
        `Intraday Bar Replay untuk timeframe "${tf}" butuh minimal paket Pro (batas Anda: ${minTf}+).`
      );
      return;
    }
    set(() => ({
      replayActive: !s.replayActive,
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
        pnlUsd: ret * s.propChallenge.initialBalance,
        pnlPct: ret * 100,
        closedAt: new Date().toISOString()
      };
      const nextTrades = [trade, ...s.paperTrades];
      const realized = nextTrades.reduce((acc, t) => acc + t.pnlUsd, 0);
      const equity = s.propChallenge.initialBalance + realized;
      const peakEquity = Math.max(s.propChallenge.peakEquity, equity);
      const ddPct = peakEquity > 0 ? ((peakEquity - equity) / peakEquity) * 100 : 0;
      const profitPct = ((equity - s.propChallenge.initialBalance) / s.propChallenge.initialBalance) * 100;

      let status = s.propChallenge.status;
      let breachReason = s.propChallenge.breachReason;
      if (s.propChallenge.enabled && status === "ACTIVE") {
        if (ddPct >= s.propChallenge.maxDailyDdPct) {
          status = "BREACHED";
          breachReason = `Drawdown ${ddPct.toFixed(2)}% >= max ${s.propChallenge.maxDailyDdPct}%`;
        } else if (profitPct >= s.propChallenge.profitTargetPct) {
          status = "PASSED";
        }
      }

      return {
        paperPosition: null,
        paperTrades: nextTrades,
        propChallenge: {
          ...s.propChallenge,
          peakEquity,
          status,
          breachReason
        }
      };
    }),

  togglePropChallenge: () =>
    set((s) => ({
      propChallenge: { ...s.propChallenge, enabled: !s.propChallenge.enabled }
    })),

  resetPropChallenge: () =>
    set((s) => ({
      paperPosition: null,
      paperTrades: [],
      propChallenge: {
        ...s.propChallenge,
        peakEquity: s.propChallenge.initialBalance,
        status: "ACTIVE",
        breachReason: undefined
      }
    })),

  applyWorkspaceTemplate: (tpl) => {
    const s = get();
    const maxCharts = s.entitlements.entitlements.max_charts_per_layout;
    const requested = layoutPaneCount(tpl.layout);
    const finalLayout = maxCharts > 0 && requested > maxCharts ? "1x1" : tpl.layout;
    set({
      layout: finalLayout,
      focusedPane: 0,
      paneSymbols: [...tpl.paneSymbols],
      paneTimeframes: [...tpl.paneTimeframes],
      activeIndicators: [...tpl.activeIndicators]
    });
    s.showToast(`Loaded workspace: ${tpl.name}`);
  },

  saveCurrentWorkspace: (name) => {
    const s = get();
    const tpl: WorkspaceTemplate = {
      id: `ws_${Date.now()}`,
      name: name || `Setup ${s.paneSymbols[0]} (${s.layout})`,
      layout: s.layout,
      paneSymbols: [...s.paneSymbols],
      paneTimeframes: [...s.paneTimeframes],
      activeIndicators: [...s.activeIndicators]
    };
    set({ savedWorkspaces: [tpl, ...s.savedWorkspaces] });
    s.showToast(`Saved workspace "${tpl.name}"`);
  },

  hydrateFromShareHash: () => {
    if (typeof window === "undefined") return;
    try {
      const params = new URLSearchParams(window.location.search);
      const raw = params.get("ws");
      if (!raw) return;
      const parsed = JSON.parse(atob(raw)) as Partial<WorkspaceTemplate>;
      if (parsed.paneSymbols && parsed.paneTimeframes && parsed.layout) {
        set((s) => ({
          layout: parsed.layout ?? s.layout,
          paneSymbols: parsed.paneSymbols ?? s.paneSymbols,
          paneTimeframes: parsed.paneTimeframes ?? s.paneTimeframes,
          activeIndicators: parsed.activeIndicators ?? s.activeIndicators
        }));
      }
    } catch {
      // ignore malformed share param
    }
  },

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
      s.openUpgradeModal(
        "max_active_alerts",
        `Batas ${cap} alert aktif tercapai.`
      );
      return;
    }
    if (
      (alert.channel.includes("Telegram") ||
        alert.channel.includes("Discord") ||
        alert.channel.includes("Webhook")) &&
      !s.entitlements.entitlements.webhooks_enabled
    ) {
      s.openUpgradeModal(
        "webhooks_enabled",
        "Kirim sinyal langsung ke Telegram, Discord, & Bot 3Commas/Cornix dengan paket Pro."
      );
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

  openUpgradeModal: (featureKey, reason = "", preferredAddon) =>
    set({
      upgradeModal: {
        open: true,
        featureKey,
        reason,
        preferredAddon
      }
    }),

  closeUpgradeModal: () =>
    set((s) => ({
      upgradeModal: { ...s.upgradeModal, open: false }
    })),

  applyLocalUpgrade: (target) =>
    set((s) => {
      const matrix = s.presetMode === "launch" ? LAUNCH_MODE_MATRIX : MONETIZATION_MATRIX;
      const overrides = target.addonId
        ? [
            {
              featureKey: (target.addonId === "idx_live_pass"
                ? "idx_realtime_feed"
                : "us_realtime_feed") as FeatureKey,
              value: true,
              reason: `Local unlock ${target.addonId}`
            }
          ]
        : [];
      const nextResolved = resolveUserEntitlements({
        userId: s.activeUserId,
        matrix,
        subscriptions: target.trial
          ? [{ planId: "pro", grantType: "trial", status: "active" }]
          : target.planId
            ? [{ planId: target.planId, grantType: "paid", status: "active" }]
            : [],
        overrides
      });
      return {
        entitlements: nextResolved,
        upgradeModal: { ...s.upgradeModal, open: false }
      };
    }),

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
