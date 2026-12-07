import {
  ChartController,
  formatSymbolPrice,
  getSymbolInfo,
  renderDrawingsOverlay,
  snapPriceToCandleMagnet,
  type DrawingObject,
  type DrawingPoint,
  type DrawingToolType
} from "@velochart/chart-core";
import { INDICATOR_CATALOG } from "@velochart/indicators-wasm";
import { ExternalLink, HardDriveDownload } from "lucide-react";
import { useCallback, useEffect, useRef } from "react";
import { detachChartToMonitor, downloadOfflineReplayPack } from "../services/desktopBridge.js";
import {
  chartSyncBus,
  marketFeed,
  registerPaneSnapshot
} from "../services/marketRuntime.js";
import { useTerminalStore } from "../store/useTerminalStore.js";

const EMPTY_DRAWINGS: DrawingObject[] = [];

const TWO_POINT_TOOLS: Set<DrawingToolType> = new Set([
  "trendline",
  "ray",
  "extended",
  "channel",
  "fib",
  "rect",
  "ruler"
]);

export function ChartPane({ paneIndex }: { paneIndex: number }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const overlayRef = useRef<HTMLCanvasElement | null>(null);
  const hudRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<ChartController | null>(null);
  const pendingPointRef = useRef<{
    type: Exclude<DrawingToolType, "crosshair">;
    p1: DrawingPoint;
    hover?: DrawingPoint;
  } | null>(null);

  const symbol = useTerminalStore((s) => s.paneSymbols[paneIndex] ?? "BTCUSDT");
  const timeframe = useTerminalStore((s) => s.paneTimeframes[paneIndex] ?? "15m");
  const chartType = useTerminalStore((s) => s.chartType);
  const activeIndicators = useTerminalStore((s) => s.activeIndicators);
  const strategyMarkers = useTerminalStore((s) => s.strategyMarkers);
  const focusedPane = useTerminalStore((s) => s.focusedPane);
  const drawingTool = useTerminalStore((s) => s.drawingTool);
  const magnetMode = useTerminalStore((s) => s.magnetMode);
  const drawings = useTerminalStore((s) => s.drawingsBySymbol[symbol] ?? EMPTY_DRAWINGS);
  const syncCrosshair = useTerminalStore((s) => s.syncOptions.syncCrosshair);
  const replayActive = useTerminalStore((s) => s.replayActive);
  const replayCursor = useTerminalStore((s) => s.replayCursor);
  const entitlements = useTerminalStore((s) => s.entitlements);

  const setFocusedPane = useTerminalStore((s) => s.setFocusedPane);
  const addDrawing = useTerminalStore((s) => s.addDrawing);
  const openUpgradeModal = useTerminalStore((s) => s.openUpgradeModal);
  const showToast = useTerminalStore((s) => s.showToast);

  const symInfo = getSymbolInfo(symbol);
  const needsLiveAddon = symInfo.requiresRealtimeEntitlement;
  const hasRealtimeFeed = needsLiveAddon
    ? Boolean(entitlements.entitlements[needsLiveAddon])
    : true;

  const redrawOverlay = useCallback(() => {
    const canvas = overlayRef.current;
    const ctrl = controllerRef.current;
    if (!canvas || !ctrl) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(100, Math.floor(rect.width));
    const h = Math.max(100, Math.floor(rect.height));
    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const state = useTerminalStore.getState();
    const currentSym = state.paneSymbols[paneIndex] ?? "BTCUSDT";
    const list = state.drawingsBySymbol[currentSym] ?? [];

    renderDrawingsOverlay(
      ctx,
      w,
      h,
      currentSym,
      list,
      {
        timeToX: (t) => ctrl.timeToCoordinate(t),
        priceToY: (p) => ctrl.priceToCoordinate(p)
      },
      pendingPointRef.current
    );
  }, [paneIndex]);

  // Initialize Lightweight Charts v5 ChartController ONCE per pane mount
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const ctrl = new ChartController({
      container: el,
      onHudUpdate: (snap) => {
        if (!hudRef.current) return;
        const b = snap.bar;
        const bull = b.close >= b.open;
        const color = bull ? "#34D399" : "#FCA5A5";
        const indTags =
          paneIndex === 0
            ? useTerminalStore
                .getState()
                .activeIndicators.slice(0, 6)
                .map((id) => {
                  const def = INDICATOR_CATALOG.find((d) => d.id === id);
                  return def
                    ? `<span class="rounded border border-white/10 bg-[#11151E]/85 px-1.5 py-0.5 text-[10px]" style="color:${def.color}">${def.shortLabel}</span>`
                    : "";
                })
                .join("")
            : "";

        hudRef.current.innerHTML = `
          <span class="font-bold text-[#F1F5F9]">${snap.symbol} · ${snap.timeframe}</span>
          <span class="vc-mono flex gap-2 text-[11px] text-[#94A3B8]">
            <span>O ${formatSymbolPrice(snap.symbol, b.open)}</span>
            <span>H ${formatSymbolPrice(snap.symbol, b.high)}</span>
            <span>L ${formatSymbolPrice(snap.symbol, b.low)}</span>
            <span style="color:${color}">C ${formatSymbolPrice(snap.symbol, b.close)}</span>
          </span>
          <span class="flex flex-wrap gap-1">${indTags}</span>
        `;
      },
      onCrosshairMove: (time, price) => {
        if (useTerminalStore.getState().syncOptions.syncCrosshair) {
          chartSyncBus.emitCrosshair({ sourcePane: paneIndex, time, price });
        }
      },
      onVisibleRangeChange: () => {
        redrawOverlay();
      }
    });

    controllerRef.current = ctrl;

    const unsubSync = chartSyncBus.subscribeCrosshair((ev) => {
      if (ev.sourcePane === paneIndex) return;
      if (!useTerminalStore.getState().syncOptions.syncCrosshair) return;
      ctrl.syncCrosshair(ev.time, ev.price);
    });

    return () => {
      unsubSync();
      ctrl.destroy();
      controllerRef.current = null;
    };
  }, [paneIndex, redrawOverlay]);

  useEffect(() => {
    return registerPaneSnapshot(paneIndex, () => {
      const state = useTerminalStore.getState();
      return (
        controllerRef.current?.captureBrandedSnapshot(
          overlayRef.current,
          state.paneSymbols[paneIndex] ?? "BTCUSDT",
          state.paneTimeframes[paneIndex] ?? "15m"
        ) ?? null
      );
    });
  }, [paneIndex]);

  useEffect(() => {
    const ctrl = controllerRef.current;
    if (!ctrl) return;
    const history = marketFeed.getHistory(symbol, timeframe, 240);
    ctrl.setData(symbol, timeframe, history, chartType, activeIndicators);
    redrawOverlay();

    const unsubTick = marketFeed.subscribe(symbol, timeframe, (tick) => {
      if (!useTerminalStore.getState().liveStreamEnabled) return;
      ctrl.pushLiveBar(tick.bar);
      redrawOverlay();
    });

    return () => {
      unsubTick();
    };
  }, [symbol, timeframe, redrawOverlay]);

  useEffect(() => {
    controllerRef.current?.setChartType(chartType);
    redrawOverlay();
  }, [chartType, redrawOverlay]);

  useEffect(() => {
    controllerRef.current?.setIndicators(activeIndicators);
    redrawOverlay();
  }, [activeIndicators, redrawOverlay]);

  useEffect(() => {
    if (paneIndex === 0) {
      controllerRef.current?.setStrategyMarkers(strategyMarkers);
    }
  }, [paneIndex, strategyMarkers]);

  useEffect(() => {
    const ctrl = controllerRef.current;
    if (!ctrl) return;
    if (replayActive && paneIndex === focusedPane) {
      ctrl.setReplayCursor(replayCursor);
    } else {
      ctrl.setReplayCursor(null);
    }
    redrawOverlay();
  }, [replayActive, replayCursor, focusedPane, paneIndex, redrawOverlay]);

  useEffect(() => {
    redrawOverlay();
  }, [drawings, syncCrosshair, redrawOverlay]);

  const handleOverlayPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    setFocusedPane(paneIndex);
    if (drawingTool === "crosshair") return;

    const ctrl = controllerRef.current;
    const canvas = overlayRef.current;
    if (!ctrl || !canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const time = ctrl.coordinateToTime(x) ?? ctrl.getDisplayBars().at(-1)?.time;
    const rawPrice = ctrl.coordinateToPrice(y);
    if (time === undefined || time === null || rawPrice === null) return;

    const snappedPrice = magnetMode
      ? snapPriceToCandleMagnet(rawPrice, ctrl.getNearestBarAtTime(time))
      : rawPrice;
    const pt: DrawingPoint = { time, price: snappedPrice };

    if (!TWO_POINT_TOOLS.has(drawingTool)) {
      const riskCfg = useTerminalStore.getState().riskConfig;
      const isLong = drawingTool === "long_rr";
      const slPct = 0.015;
      const tpPct = slPct * riskCfg.rrMultiple;
      const slPrice = isLong ? snappedPrice * (1 - slPct) : snappedPrice * (1 + slPct);
      const tpPrice = isLong ? snappedPrice * (1 + tpPct) : snappedPrice * (1 - tpPct);
      const isRr = drawingTool === "long_rr" || drawingTool === "short_rr";

      addDrawing(symbol, {
        id: `drw_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        symbol,
        type: drawingTool,
        label: isRr
          ? `${isLong ? "LONG" : "SHORT"} R:R ${riskCfg.rrMultiple} (${riskCfg.riskPct}% risk)`
          : `${drawingTool.toUpperCase()} @ ${formatSymbolPrice(symbol, snappedPrice)}`,
        color: drawingTool === "hline" ? "#3B82F6" : "#10B981",
        visible: true,
        locked: false,
        p1: pt,
        text: drawingTool === "callout" ? "Key Level" : undefined,
        ...(isRr
          ? {
              rrConfig: {
                accountSize: riskCfg.accountSize,
                riskPct: riskCfg.riskPct,
                slPrice,
                tpPrice,
                isIdxStock: symInfo.market === "IDX"
              }
            }
          : {})
      });
      pendingPointRef.current = null;
      redrawOverlay();
      return;
    }

    if (!pendingPointRef.current) {
      pendingPointRef.current = { type: drawingTool, p1: pt, hover: pt };
    } else {
      addDrawing(symbol, {
        id: `drw_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        symbol,
        type: pendingPointRef.current.type,
        label: `${pendingPointRef.current.type.toUpperCase()} (${formatSymbolPrice(symbol, pendingPointRef.current.p1.price)})`,
        color: pendingPointRef.current.type === "fib" ? "#38BDF8" : "#F59E0B",
        visible: true,
        locked: false,
        p1: pendingPointRef.current.p1,
        p2: pt
      });
      pendingPointRef.current = null;
    }
    redrawOverlay();
  };

  const handleOverlayPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!pendingPointRef.current || !controllerRef.current || !overlayRef.current) return;
    const rect = overlayRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const time = controllerRef.current.coordinateToTime(x);
    const price = controllerRef.current.coordinateToPrice(y);
    if (time !== null && price !== null) {
      pendingPointRef.current.hover = { time, price };
      redrawOverlay();
    }
  };

  const handleDetach = async () => {
    if (!entitlements.entitlements.desktop_multi_monitor) {
      openUpgradeModal(
        "desktop_multi_monitor",
        "Detach chart ke monitor ke-2/3 tersedia di paket Pro & Elite."
      );
      return;
    }
    const res = await detachChartToMonitor(symbol, timeframe);
    showToast(
      res.mode === "tauri"
        ? `Detached ${symbol} ke window monitor baru (${res.label})`
        : `Opened ${symbol} di floating browser window`
    );
  };

  const handleOfflineCache = async () => {
    const bars = marketFeed.getHistory(symbol, timeframe, 240);
    const res = await downloadOfflineReplayPack(symbol, timeframe, bars);
    showToast(
      `Cached ${res.count} bar ${symbol} (${timeframe}) ke ${
        res.mode === "sqlite" ? "Tauri SQLite lokal" : "Offline Replay Cache"
      }`
    );
  };

  return (
    <div
      onMouseDown={() => setFocusedPane(paneIndex)}
      className={`relative min-h-0 min-w-0 overflow-hidden bg-[#0B0E14] ${
        focusedPane === paneIndex ? "ring-1 ring-[#3B82F6]/55 ring-inset" : ""
      }`}
    >
      <div
        ref={hudRef}
        className="pointer-events-none absolute top-2 right-44 left-2.5 z-10 flex flex-wrap items-center gap-2.5 text-xs"
      />

      {/* Top-Right Feed Live Badge + Desktop Detach/Offline Actions */}
      <div className="absolute top-2 right-16 z-30 flex items-center gap-1">
        {needsLiveAddon ? (
          hasRealtimeFeed ? (
            <span className="vc-mono rounded border border-emerald-500/35 bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
              LIVE {symInfo.market}
            </span>
          ) : (
            <button
              type="button"
              onClick={() =>
                openUpgradeModal(
                  needsLiveAddon,
                  `Data ${symbol} saat ini tertunda 15 menit. Aktifkan ${
                    symInfo.market === "IDX" ? "IDX Live Pass (Rp79rb)" : "US Live Pass (Rp109rb)"
                  } atau Elite untuk harga real-time.`,
                  symInfo.market === "IDX" ? "idx_live_pass" : "us_live_pass"
                )
              }
              className="vc-mono cursor-pointer rounded border border-amber-400/45 bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300 hover:bg-amber-500/30"
            >
              DELAYED 15m · Unlock Live →
            </button>
          )
        ) : null}

        <button
          type="button"
          onClick={() => void handleOfflineCache()}
          title="Download Offline Replay Pack (SQLite / Local Cache)"
          className="cursor-pointer rounded border border-white/10 bg-[#11151E]/90 p-1 text-[#94A3B8] hover:border-[#3B82F6] hover:text-[#F1F5F9]"
        >
          <HardDriveDownload className="h-3 w-3" />
        </button>

        <button
          type="button"
          onClick={() => void handleDetach()}
          title="Detach Pane to Multi-Monitor Window"
          className="cursor-pointer rounded border border-white/10 bg-[#11151E]/90 p-1 text-[#94A3B8] hover:border-[#3B82F6] hover:text-[#F1F5F9]"
        >
          <ExternalLink className="h-3 w-3" />
        </button>
      </div>

      <div ref={containerRef} className="h-full w-full" />
      <canvas
        ref={overlayRef}
        onPointerDown={handleOverlayPointerDown}
        onPointerMove={handleOverlayPointerMove}
        className={`absolute inset-0 z-20 h-full w-full ${
          drawingTool === "crosshair" ? "pointer-events-none" : "cursor-crosshair"
        }`}
      />
    </div>
  );
}
