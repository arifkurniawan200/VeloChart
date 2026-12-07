import {
  AreaSeries,
  BarSeries,
  BaselineSeries,
  CandlestickSeries,
  ColorType,
  CrosshairMode,
  HistogramSeries,
  LineSeries,
  LineStyle,
  createChart,
  createSeriesMarkers,
  type IChartApi,
  type ISeriesApi,
  type ISeriesMarkersPluginApi,
  type SeriesMarker,
  type SeriesType,
  type Time,
  type UTCTimestamp
} from "lightweight-charts";
import {
  computeIndicator,
  toHeikinAshi,
  type Candle,
  type IndicatorId
} from "@velochart/indicators-wasm";
import type { ChartType } from "./symbols.js";

export interface ChartTradeMarker {
  time: number;
  side: "LONG" | "SHORT" | "EXIT";
  text: string;
}

export interface HudSnapshot {
  symbol: string;
  timeframe: string;
  bar: Candle;
  isHover: boolean;
}

export interface ChartControllerOptions {
  container: HTMLElement;
  onHudUpdate?: (snapshot: HudSnapshot) => void;
  onCrosshairMove?: (time: number | null, price: number | null) => void;
  onVisibleRangeChange?: () => void;
}

export class ChartController {
  readonly chart: IChartApi;
  private readonly container: HTMLElement;
  private readonly onHudUpdate?: (snapshot: HudSnapshot) => void;
  private readonly onCrosshairMove?: (time: number | null, price: number | null) => void;
  private readonly onVisibleRangeChange?: () => void;

  private mainSeries: ISeriesApi<SeriesType, Time> | null = null;
  private volumeSeries: ISeriesApi<"Histogram", Time> | null = null;
  private indicatorSeries: ISeriesApi<SeriesType, Time>[] = [];
  private markersPlugin: ISeriesMarkersPluginApi<Time> | null = null;
  private pendingMarkers: ChartTradeMarker[] = [];

  private symbol = "BTCUSDT";
  private timeframe = "15m";
  private chartType: ChartType = "candlestick";
  private fullBars: Candle[] = [];
  private activeIndicators: IndicatorId[] = ["ema20", "ema50", "rsi"];
  private replayCursor: number | null = null;
  private rafPending = false;
  private pendingHud: HudSnapshot | null = null;
  private resizeObserver: ResizeObserver | null = null;

  constructor(options: ChartControllerOptions) {
    this.container = options.container;
    this.onHudUpdate = options.onHudUpdate;
    this.onCrosshairMove = options.onCrosshairMove;
    this.onVisibleRangeChange = options.onVisibleRangeChange;

    this.chart = createChart(this.container, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: "#0B0E14" },
        textColor: "#94A3B8",
        fontFamily: '"JetBrains Mono", ui-monospace, monospace',
        fontSize: 11,
        panes: {
          separatorColor: "rgba(255, 255, 255, 0.08)",
          separatorHoverColor: "rgba(59, 130, 246, 0.45)",
          enableResize: true
        }
      },
      grid: {
        vertLines: { color: "rgba(255, 255, 255, 0.04)" },
        horzLines: { color: "rgba(255, 255, 255, 0.05)" }
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: {
          color: "rgba(148, 163, 184, 0.45)",
          style: LineStyle.Dashed,
          labelBackgroundColor: "#171C28"
        },
        horzLine: {
          color: "rgba(148, 163, 184, 0.45)",
          style: LineStyle.Dashed,
          labelBackgroundColor: "#171C28"
        }
      },
      rightPriceScale: {
        borderColor: "rgba(255, 255, 255, 0.08)",
        scaleMargins: { top: 0.08, bottom: 0.22 }
      },
      timeScale: {
        borderColor: "rgba(255, 255, 255, 0.08)",
        timeVisible: true,
        secondsVisible: false
      }
    });

    this.chart.subscribeCrosshairMove((param) => {
      const time = typeof param.time === "number" ? param.time : null;
      const bars = this.getDisplayBars();
      let hoveredBar: Candle | undefined;
      if (time !== null) {
        hoveredBar = bars.find((b) => b.time === time);
      }
      const fallbackBar = bars[bars.length - 1];
      if (hoveredBar) {
        this.scheduleHud({
          symbol: this.symbol,
          timeframe: this.timeframe,
          bar: hoveredBar,
          isHover: true
        });
      } else if (fallbackBar) {
        this.scheduleHud({
          symbol: this.symbol,
          timeframe: this.timeframe,
          bar: fallbackBar,
          isHover: false
        });
      }

      let price: number | null = null;
      if (param.point && this.mainSeries) {
        const p = this.mainSeries.coordinateToPrice(param.point.y);
        price = p !== null ? Number(p) : null;
      }
      this.onCrosshairMove?.(time, price);
    });

    this.chart.timeScale().subscribeVisibleLogicalRangeChange(() => {
      this.onVisibleRangeChange?.();
    });

    if (typeof ResizeObserver !== "undefined") {
      this.resizeObserver = new ResizeObserver(() => {
        this.onVisibleRangeChange?.();
      });
      this.resizeObserver.observe(this.container);
    }
  }

  private scheduleHud(snapshot: HudSnapshot): void {
    if (!this.onHudUpdate) return;
    this.pendingHud = snapshot;
    if (this.rafPending) return;
    this.rafPending = true;
    const trigger =
      typeof requestAnimationFrame === "function"
        ? requestAnimationFrame
        : (fn: FrameRequestCallback) => setTimeout(() => fn(Date.now()), 0);
    trigger(() => {
      this.rafPending = false;
      if (this.pendingHud) {
        this.onHudUpdate?.(this.pendingHud);
      }
    });
  }

  getDisplayBars(): Candle[] {
    if (this.replayCursor !== null) {
      return this.fullBars.slice(0, Math.max(10, Math.min(this.fullBars.length, this.replayCursor)));
    }
    return this.fullBars;
  }

  setData(
    symbol: string,
    timeframe: string,
    candles: Candle[],
    chartType: ChartType = this.chartType,
    indicators: IndicatorId[] = this.activeIndicators
  ): void {
    this.symbol = symbol;
    this.timeframe = timeframe;
    this.chartType = chartType;
    this.fullBars = [...candles];
    this.activeIndicators = [...indicators];
    this.rebuildAllSeries(true);
  }

  setChartType(chartType: ChartType): void {
    if (this.chartType === chartType) return;
    this.chartType = chartType;
    this.rebuildAllSeries(false);
  }

  setIndicators(indicators: IndicatorId[]): void {
    this.activeIndicators = [...indicators];
    this.rebuildIndicatorSeries();
  }

  setReplayCursor(cursor: number | null): void {
    this.replayCursor = cursor;
    this.rebuildAllSeries(false);
  }

  /**
   * Zero-React-Re-render Live Tick Pipeline:
   * Updates the last candle directly via `series.update()` without re-rendering React state.
   */
  pushLiveBar(bar: Candle): void {
    if (this.replayCursor !== null) return;
    const last = this.fullBars[this.fullBars.length - 1];
    if (!last || bar.time > last.time) {
      this.fullBars.push(bar);
    } else if (bar.time === last.time) {
      this.fullBars[this.fullBars.length - 1] = bar;
    } else {
      return;
    }

    if (this.mainSeries) {
      const displayBar =
        this.chartType === "heikin_ashi"
          ? toHeikinAshi(this.fullBars.slice(-2)).pop() ?? bar
          : bar;
      const t = displayBar.time as UTCTimestamp;
      if (
        this.chartType === "candlestick" ||
        this.chartType === "hollow" ||
        this.chartType === "heikin_ashi" ||
        this.chartType === "bar"
      ) {
        this.mainSeries.update({
          time: t,
          open: displayBar.open,
          high: displayBar.high,
          low: displayBar.low,
          close: displayBar.close
        });
      } else {
        this.mainSeries.update({
          time: t,
          value: displayBar.close
        });
      }
    }

    if (this.volumeSeries) {
      this.volumeSeries.update({
        time: bar.time as UTCTimestamp,
        value: bar.volume,
        color: bar.close >= bar.open ? "rgba(16, 185, 129, 0.28)" : "rgba(239, 68, 68, 0.28)"
      });
    }

    this.scheduleHud({
      symbol: this.symbol,
      timeframe: this.timeframe,
      bar,
      isHover: false
    });
  }

  syncCrosshair(time: number | null, price?: number | null): void {
    if (time === null || !this.mainSeries) {
      this.chart.clearCrosshairPosition();
      return;
    }
    const bar = this.getDisplayBars().find((b) => b.time === time);
    const targetPrice = price ?? bar?.close;
    if (targetPrice === undefined || targetPrice === null) return;
    this.chart.setCrosshairPosition(targetPrice, time as UTCTimestamp, this.mainSeries);
  }

  timeToCoordinate(time: number): number | null {
    const coord = this.chart.timeScale().timeToCoordinate(time as UTCTimestamp);
    return coord !== null ? Number(coord) : null;
  }

  coordinateToTime(x: number): number | null {
    const t = this.chart.timeScale().coordinateToTime(x);
    return typeof t === "number" ? t : null;
  }

  priceToCoordinate(price: number): number | null {
    if (!this.mainSeries) return null;
    const y = this.mainSeries.priceToCoordinate(price);
    return y !== null ? Number(y) : null;
  }

  coordinateToPrice(y: number): number | null {
    if (!this.mainSeries) return null;
    const p = this.mainSeries.coordinateToPrice(y);
    return p !== null ? Number(p) : null;
  }

  getNearestBarAtTime(time: number): Candle | undefined {
    const bars = this.getDisplayBars();
    return bars.find((b) => b.time === time) ?? bars[bars.length - 1];
  }

  setStrategyMarkers(markers: ChartTradeMarker[]): void {
    this.pendingMarkers = [...markers];
    if (!this.mainSeries) return;
    const sorted: SeriesMarker<Time>[] = [...markers]
      .sort((a, b) => a.time - b.time)
      .map((m) => ({
        time: m.time as UTCTimestamp,
        position: m.side === "LONG" ? "belowBar" : "aboveBar",
        color: m.side === "LONG" ? "#10B981" : m.side === "SHORT" ? "#EF4444" : "#F59E0B",
        shape: m.side === "LONG" ? "arrowUp" : m.side === "SHORT" ? "arrowDown" : "circle",
        text: m.text
      }));

    if (!this.markersPlugin) {
      this.markersPlugin = createSeriesMarkers(this.mainSeries, sorted);
    } else {
      this.markersPlugin.setMarkers(sorted);
    }
  }

  captureBrandedSnapshot(
    overlayCanvas: HTMLCanvasElement | null,
    symbol: string,
    timeframe: string
  ): string | null {
    if (typeof document === "undefined") return null;
    try {
      const baseCanvas = this.chart.takeScreenshot(true, false);
      if (!baseCanvas || baseCanvas.width === 0 || baseCanvas.height === 0) return null;
      const out = document.createElement("canvas");
      out.width = baseCanvas.width;
      out.height = baseCanvas.height;
      const ctx = out.getContext("2d");
      if (!ctx) return null;

      ctx.drawImage(baseCanvas, 0, 0);
      if (overlayCanvas && overlayCanvas.width > 0 && overlayCanvas.height > 0) {
        ctx.drawImage(overlayCanvas, 0, 0, out.width, out.height);
      }

      // Branded corner pill
      const badgeText = `velochart.io · ${symbol} · ${timeframe}`;
      ctx.font = "bold 13px 'JetBrains Mono', monospace";
      const tw = ctx.measureText(badgeText).width;
      const padX = 12;
      const boxW = tw + padX * 2;
      const boxH = 26;
      const bx = 14;
      const by = out.height - boxH - 14;
      ctx.fillStyle = "rgba(11, 14, 20, 0.86)";
      ctx.strokeStyle = "rgba(59, 130, 246, 0.6)";
      ctx.lineWidth = 1;
      ctx.fillRect(bx, by, boxW, boxH);
      ctx.strokeRect(bx, by, boxW, boxH);
      ctx.fillStyle = "#93C5FD";
      ctx.fillText(badgeText, bx + padX, by + 17);

      return out.toDataURL("image/png");
    } catch {
      return null;
    }
  }

  private clearAllSeries(): void {
    this.markersPlugin = null;

    for (const s of this.indicatorSeries) {
      try {
        this.chart.removeSeries(s);
      } catch {
        // ignore already removed
      }
    }
    this.indicatorSeries = [];

    if (this.volumeSeries) {
      try {
        this.chart.removeSeries(this.volumeSeries);
      } catch {
        // ignore
      }
      this.volumeSeries = null;
    }

    if (this.mainSeries) {
      try {
        this.chart.removeSeries(this.mainSeries);
      } catch {
        // ignore
      }
      this.mainSeries = null;
    }

    // Remove extra panes safely from highest index down to 1
    const panes = this.chart.panes();
    for (let i = panes.length - 1; i >= 1; i--) {
      try {
        this.chart.removePane(i);
      } catch {
        // ignore
      }
    }
  }

  private rebuildAllSeries(fitContent: boolean): void {
    this.clearAllSeries();

    const rawBars = this.getDisplayBars();
    if (rawBars.length === 0) return;

    const plotBars = this.chartType === "heikin_ashi" ? toHeikinAshi(rawBars) : rawBars;

    if (this.chartType === "candlestick" || this.chartType === "heikin_ashi") {
      const s = this.chart.addSeries(
        CandlestickSeries,
        {
          upColor: "#10B981",
          downColor: "#EF4444",
          borderUpColor: "#10B981",
          borderDownColor: "#EF4444",
          wickUpColor: "#10B981",
          wickDownColor: "#EF4444"
        },
        0
      );
      s.setData(
        plotBars.map((b) => ({
          time: b.time as UTCTimestamp,
          open: b.open,
          high: b.high,
          low: b.low,
          close: b.close
        }))
      );
      this.mainSeries = s;
    } else if (this.chartType === "hollow") {
      const s = this.chart.addSeries(
        CandlestickSeries,
        {
          upColor: "transparent",
          downColor: "#EF4444",
          borderUpColor: "#10B981",
          borderDownColor: "#EF4444",
          wickUpColor: "#10B981",
          wickDownColor: "#EF4444"
        },
        0
      );
      s.setData(
        plotBars.map((b) => ({
          time: b.time as UTCTimestamp,
          open: b.open,
          high: b.high,
          low: b.low,
          close: b.close
        }))
      );
      this.mainSeries = s;
    } else if (this.chartType === "bar") {
      const s = this.chart.addSeries(
        BarSeries,
        { upColor: "#10B981", downColor: "#EF4444" },
        0
      );
      s.setData(
        plotBars.map((b) => ({
          time: b.time as UTCTimestamp,
          open: b.open,
          high: b.high,
          low: b.low,
          close: b.close
        }))
      );
      this.mainSeries = s;
    } else if (this.chartType === "line") {
      const s = this.chart.addSeries(
        LineSeries,
        { color: "#3B82F6", lineWidth: 2 },
        0
      );
      s.setData(plotBars.map((b) => ({ time: b.time as UTCTimestamp, value: b.close })));
      this.mainSeries = s;
    } else if (this.chartType === "area") {
      const s = this.chart.addSeries(
        AreaSeries,
        {
          lineColor: "#3B82F6",
          topColor: "rgba(59, 130, 246, 0.32)",
          bottomColor: "rgba(59, 130, 246, 0.02)",
          lineWidth: 2
        },
        0
      );
      s.setData(plotBars.map((b) => ({ time: b.time as UTCTimestamp, value: b.close })));
      this.mainSeries = s;
    } else {
      const mid = plotBars[Math.floor(plotBars.length / 2)]?.close ?? plotBars[0].close;
      const s = this.chart.addSeries(
        BaselineSeries,
        {
          baseValue: { type: "price", price: mid },
          topLineColor: "#10B981",
          topFillColor1: "rgba(16, 185, 129, 0.28)",
          topFillColor2: "rgba(16, 185, 129, 0.02)",
          bottomLineColor: "#EF4444",
          bottomFillColor1: "rgba(239, 68, 68, 0.02)",
          bottomFillColor2: "rgba(239, 68, 68, 0.28)"
        },
        0
      );
      s.setData(plotBars.map((b) => ({ time: b.time as UTCTimestamp, value: b.close })));
      this.mainSeries = s;
    }

    // Embedded Volume Overlay at bottom of Pane 0
    this.volumeSeries = this.chart.addSeries(
      HistogramSeries,
      {
        priceFormat: { type: "volume" },
        priceScaleId: "volume"
      },
      0
    );
    this.chart.priceScale("volume", 0).applyOptions({
      scaleMargins: { top: 0.82, bottom: 0 }
    });
    this.volumeSeries.setData(
      rawBars.map((b) => ({
        time: b.time as UTCTimestamp,
        value: b.volume,
        color: b.close >= b.open ? "rgba(16, 185, 129, 0.24)" : "rgba(239, 68, 68, 0.24)"
      }))
    );

    this.rebuildIndicatorSeries();

    if (this.pendingMarkers.length > 0) {
      this.setStrategyMarkers(this.pendingMarkers);
    }

    if (fitContent) {
      this.chart.timeScale().fitContent();
    }

    const last = rawBars[rawBars.length - 1];
    if (last) {
      this.scheduleHud({
        symbol: this.symbol,
        timeframe: this.timeframe,
        bar: last,
        isHover: false
      });
    }
  }

  private rebuildIndicatorSeries(): void {
    for (const s of this.indicatorSeries) {
      try {
        this.chart.removeSeries(s);
      } catch {
        // ignore
      }
    }
    this.indicatorSeries = [];

    const panes = this.chart.panes();
    for (let i = panes.length - 1; i >= 1; i--) {
      try {
        this.chart.removePane(i);
      } catch {
        // ignore
      }
    }

    const bars = this.getDisplayBars();
    if (bars.length === 0) return;

    let nextPaneIndex = 1;
    for (const indId of this.activeIndicators) {
      const result = computeIndicator(indId, bars);
      if (result.series.length === 0) continue;

      const targetPane = result.placement === "overlay" ? 0 : nextPaneIndex++;
      for (const line of result.series) {
        if (line.kind === "histogram") {
          const hist = this.chart.addSeries(
            HistogramSeries,
            {
              priceLineVisible: false,
              lastValueVisible: true
            },
            targetPane
          );
          hist.setData(
            line.data.map((d) => ({
              time: d.time as UTCTimestamp,
              value: d.value,
              color: d.color ?? line.color
            }))
          );
          this.indicatorSeries.push(hist);
        } else {
          const style =
            line.lineStyle === "dashed"
              ? LineStyle.Dashed
              : line.lineStyle === "dotted"
                ? LineStyle.Dotted
                : LineStyle.Solid;
          const ls = this.chart.addSeries(
            LineSeries,
            {
              color: line.color,
              lineWidth: (line.lineWidth ?? 2) as 1 | 2 | 3 | 4,
              lineStyle: style,
              priceLineVisible: false,
              lastValueVisible: result.placement === "pane"
            },
            targetPane
          );
          ls.setData(
            line.data.map((d) => ({
              time: d.time as UTCTimestamp,
              value: d.value,
              ...(d.color ? { color: d.color } : {})
            }))
          );
          this.indicatorSeries.push(ls);
        }
      }

      if (targetPane > 0) {
        const currentPanes = this.chart.panes();
        if (currentPanes[0]) currentPanes[0].setStretchFactor(3);
        if (currentPanes[targetPane]) currentPanes[targetPane].setStretchFactor(1);
      }
    }
  }

  destroy(): void {
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.chart.remove();
  }
}
