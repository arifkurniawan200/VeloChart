import {
  SYMBOL_CATALOG,
  buildOrderBookSnapshot,
  formatSymbolPrice,
  type MarketClass,
  type OrderBookSnapshot
} from "@velochart/chart-core";
import {
  scanSymbolSignals,
  type ScreenerSignalTag,
  type SymbolScanResult
} from "@velochart/indicators-wasm";
import { Download, Eye, EyeOff, Lock, Trash2, Unlock } from "lucide-react";
import { useEffect, useState } from "react";
import { marketFeed } from "../services/marketRuntime.js";
import {
  useTerminalStore,
  type ColorTag,
  type RightTab,
  type WatchlistSort
} from "../store/useTerminalStore.js";

const TAG_DOT_CLASS: Record<ColorTag, string> = {
  none: "bg-slate-600/40",
  red: "bg-red-500",
  amber: "bg-amber-400",
  green: "bg-emerald-400",
  blue: "bg-blue-400"
};

const MARKETS: ("All" | MarketClass)[] = ["All", "Crypto", "Forex", "IDX", "US"];

type ScreenerFilter = "ALL" | ScreenerSignalTag;

const SCREENER_FILTERS: [ScreenerFilter, string][] = [
  ["ALL", "All"],
  ["RSI_OVERSOLD", "RSI <30"],
  ["EMA_GOLDEN_CROSS", "Golden Cross"],
  ["SUPERTREND_BULL", "Supertrend ↑"],
  ["VOL_SPIKE", "Vol Spike"],
  ["RSI_OVERBOUGHT", "RSI >70"]
];

const SIGNAL_BADGE_STYLE: Record<ScreenerSignalTag, { label: string; cls: string }> = {
  RSI_OVERSOLD: { label: "RSI<30", cls: "bg-emerald-500/20 text-emerald-300" },
  RSI_OVERBOUGHT: { label: "RSI>70", cls: "bg-red-500/20 text-red-300" },
  EMA_GOLDEN_CROSS: { label: "GOLDEN X", cls: "bg-amber-500/20 text-amber-300" },
  EMA_BULL_TREND: { label: "EMA20>50", cls: "bg-blue-500/20 text-blue-300" },
  SUPERTREND_BULL: { label: "ST ↑", cls: "bg-emerald-500/15 text-emerald-400" },
  SUPERTREND_BEAR: { label: "ST ↓", cls: "bg-red-500/15 text-red-400" },
  VOL_SPIKE: { label: "VOL SPIKE", cls: "bg-purple-500/20 text-purple-300" }
};

export function RightRail() {
  const {
    focusedPane,
    paneSymbols,
    marketFilter,
    watchlistSort,
    colorTags,
    rightTab,
    alerts,
    drawingsBySymbol,
    setMarketFilter,
    setWatchlistSort,
    cycleColorTag,
    setRightTab,
    setSymbolForFocusedPane,
    removeAlert,
    toggleDrawingVisibility,
    toggleDrawingLock,
    removeDrawing
  } = useTerminalStore();

  const activeSym = paneSymbols[focusedPane] ?? "BTCUSDT";
  const [prices, setPrices] = useState<Record<string, number>>({});
  const [book, setBook] = useState<OrderBookSnapshot>(() =>
    buildOrderBookSnapshot(activeSym, 97420)
  );
  const [screenerFilter, setScreenerFilter] = useState<ScreenerFilter>("ALL");
  const [screenerRows, setScreenerRows] = useState<SymbolScanResult[]>([]);

  useEffect(() => {
    const refresh = () => {
      const next: Record<string, number> = {};
      for (const s of SYMBOL_CATALOG) {
        const bars = marketFeed.getHistory(s.symbol, "15m", 120);
        next[s.symbol] = bars[bars.length - 1]?.close ?? s.basePrice;
      }
      setPrices(next);
      setBook(buildOrderBookSnapshot(activeSym, next[activeSym] ?? 97420));
    };
    refresh();
    const timer = setInterval(refresh, 750);
    return () => clearInterval(timer);
  }, [activeSym]);

  useEffect(() => {
    if (rightTab !== "screener") return;
    const runScan = () => {
      const results = SYMBOL_CATALOG.map((s) =>
        scanSymbolSignals(s.symbol, s.market, marketFeed.getHistory(s.symbol, "15m", 120))
      );
      setScreenerRows(results);
    };
    runScan();
    const timer = setInterval(runScan, 1000);
    return () => clearInterval(timer);
  }, [rightTab]);

  const filteredSymbols = SYMBOL_CATALOG.filter(
    (s) => marketFilter === "All" || s.market === marketFilter
  ).sort((a, b) => {
    if (watchlistSort === "change") return b.changePct24h - a.changePct24h;
    if (watchlistSort === "volume") return b.volume24h - a.volume24h;
    return 0;
  });

  const filteredScreener = screenerRows.filter(
    (row) => screenerFilter === "ALL" || row.signals.includes(screenerFilter)
  );

  const activeDrawings = drawingsBySymbol[activeSym] ?? [];

  const exportWatchlistJson = () => {
    const payload = filteredSymbols.map((s) => ({
      symbol: s.symbol,
      market: s.market,
      price: prices[s.symbol] ?? s.basePrice,
      changePct24h: s.changePct24h,
      tag: colorTags[s.symbol] ?? "none"
    }));
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "velochart-watchlist.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <aside
      aria-label="Watchlist, Screener, Order Book, Alerts, and Object Tree"
      className="flex w-[300px] shrink-0 flex-col border-l border-white/10 bg-[#11151E] max-lg:h-[260px] max-lg:w-full max-lg:border-t max-lg:border-l-0"
    >
      {/* Top Tabs */}
      <div className="vc-scrollbar flex overflow-x-auto border-b border-white/10 px-1.5 pt-1.5">
        {(
          [
            ["watchlist", "Watchlist"],
            ["screener", "Screener"],
            ["orderbook", "DOM"],
            ["alerts", `Alerts (${alerts.length})`],
            ["objects", `Objects (${activeDrawings.length})`]
          ] as [RightTab, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setRightTab(id)}
            className={`cursor-pointer whitespace-nowrap border-b-2 px-1.5 py-1.5 text-[11px] font-semibold transition-colors ${
              rightTab === id
                ? "border-[#3B82F6] text-[#F1F5F9]"
                : "border-transparent text-[#64748B] hover:text-[#94A3B8]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Watchlist Panel */}
      {rightTab === "watchlist" ? (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex items-center justify-between gap-1 border-b border-white/10 px-2.5 py-1.5">
            <div className="flex gap-1 overflow-x-auto">
              {MARKETS.map((m) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={marketFilter === m}
                  onClick={() => setMarketFilter(m)}
                  className={`vc-mono cursor-pointer rounded border px-1.5 py-0.5 text-[10px] ${
                    marketFilter === m
                      ? "border-white/20 bg-[#171C28] text-[#F1F5F9]"
                      : "border-transparent text-[#64748B] hover:text-[#94A3B8]"
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1">
              <select
                aria-label="Sort watchlist"
                value={watchlistSort}
                onChange={(e) => setWatchlistSort(e.target.value as WatchlistSort)}
                className="vc-mono rounded border border-white/10 bg-[#0B0E14] px-1 py-0.5 text-[10px] text-[#94A3B8]"
              >
                <option value="default">Default</option>
                <option value="change">% Chg</option>
                <option value="volume">Vol</option>
              </select>
              <button
                type="button"
                onClick={exportWatchlistJson}
                title="Export Watchlist JSON"
                className="cursor-pointer rounded p-1 text-[#64748B] hover:bg-[#1E2536] hover:text-[#F1F5F9]"
              >
                <Download className="h-3 w-3" />
              </button>
            </div>
          </div>

          <div className="vc-scrollbar flex-1 overflow-y-auto p-1.5">
            {filteredSymbols.map((s) => {
              const p = prices[s.symbol] ?? s.basePrice;
              const up = s.changePct24h >= 0;
              const tag = colorTags[s.symbol] ?? "none";
              const selected = s.symbol === activeSym;
              return (
                <div
                  key={s.symbol}
                  className={`flex items-center justify-between gap-2 rounded-md px-2 py-1.5 transition-colors ${
                    selected ? "bg-[#3B82F6]/15" : "hover:bg-[#1E2536]"
                  }`}
                >
                  <button
                    type="button"
                    aria-label={`Color tag for ${s.symbol}`}
                    onClick={() => cycleColorTag(s.symbol)}
                    className={`h-2.5 w-2.5 shrink-0 cursor-pointer rounded-full ${TAG_DOT_CLASS[tag]}`}
                  />
                  <button
                    type="button"
                    onClick={() => setSymbolForFocusedPane(s.symbol)}
                    className="grid flex-1 cursor-pointer grid-cols-[1fr_auto_auto] items-center gap-2 text-left"
                  >
                    <div>
                      <div className="text-[12px] font-bold text-[#F1F5F9]">{s.symbol}</div>
                      <div className="vc-mono text-[10px] text-[#64748B]">
                        {s.market} · {s.feedLabel}
                      </div>
                    </div>
                    <span className="vc-mono text-right text-xs text-[#F1F5F9]">
                      {formatSymbolPrice(s.symbol, p)}
                    </span>
                    <span
                      className={`vc-mono min-w-[54px] rounded px-1.5 py-0.5 text-right text-[10.5px] font-semibold ${
                        up
                          ? "bg-emerald-500/15 text-emerald-300"
                          : "bg-red-500/15 text-red-300"
                      }`}
                    >
                      {up ? "+" : ""}
                      {s.changePct24h.toFixed(2)}%
                    </span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Technical Signal Screener Panel */}
      {rightTab === "screener" ? (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex flex-wrap gap-1 border-b border-white/10 px-2 py-1.5">
            {SCREENER_FILTERS.map(([filterKey, label]) => (
              <button
                key={filterKey}
                type="button"
                aria-pressed={screenerFilter === filterKey}
                onClick={() => setScreenerFilter(filterKey)}
                className={`vc-mono cursor-pointer rounded border px-1.5 py-0.5 text-[10px] ${
                  screenerFilter === filterKey
                    ? "border-[#3B82F6] bg-[#3B82F6]/20 text-blue-300"
                    : "border-white/10 bg-[#171C28] text-[#94A3B8] hover:text-[#F1F5F9]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="vc-scrollbar flex-1 space-y-1.5 overflow-y-auto p-2">
            {filteredScreener.length === 0 ? (
              <div className="rounded-lg border border-dashed border-white/10 p-4 text-center text-xs text-[#64748B]">
                No assets match {screenerFilter} on 15m right now.
              </div>
            ) : (
              filteredScreener.map((row) => (
                <button
                  key={row.symbol}
                  type="button"
                  onClick={() => setSymbolForFocusedPane(row.symbol)}
                  className={`w-full cursor-pointer rounded-lg border border-white/10 p-2 text-left transition-colors ${
                    row.symbol === activeSym
                      ? "bg-[#3B82F6]/15 border-[#3B82F6]/40"
                      : "bg-[#171C28] hover:border-white/25"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-[#F1F5F9]">{row.symbol}</span>
                      <span className="vc-mono rounded bg-[#0B0E14] px-1 py-0.5 text-[9.5px] text-[#94A3B8]">
                        {row.market}
                      </span>
                    </div>
                    <span className="vc-mono text-xs text-[#F1F5F9]">
                      {formatSymbolPrice(row.symbol, row.lastClose)}
                    </span>
                  </div>

                  <div className="vc-mono mt-1 flex items-center justify-between text-[10px] text-[#94A3B8]">
                    <span>RSI(14): {row.rsi14.toFixed(1)}</span>
                    <span>Vol: {row.volumeRatio.toFixed(1)}x</span>
                    <span className={row.changePct >= 0 ? "text-emerald-400" : "text-red-400"}>
                      {row.changePct >= 0 ? "+" : ""}
                      {row.changePct.toFixed(2)}%
                    </span>
                  </div>

                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {row.signals.map((sig) => {
                      const meta = SIGNAL_BADGE_STYLE[sig];
                      return (
                        <span
                          key={sig}
                          className={`vc-mono rounded px-1.5 py-0.5 text-[9.5px] font-semibold ${meta.cls}`}
                        >
                          {meta.label}
                        </span>
                      );
                    })}
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      ) : null}

      {/* Order Book Panel */}
      {rightTab === "orderbook" ? (
        <div className="vc-scrollbar flex flex-1 flex-col gap-2 overflow-y-auto p-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="vc-mono text-[11px] font-semibold text-[#94A3B8]">
              ORDER BOOK (DOM) · {activeSym}
            </span>
            <span className="vc-mono text-[10px] text-emerald-400">DEPTH LIVE</span>
          </div>

          <div className="vc-mono space-y-1 text-[11px]">
            <div className="grid grid-cols-3 text-[10px] text-[#64748B]">
              <span>Ask Price</span>
              <span className="text-right">Size</span>
              <span className="text-right">Total</span>
            </div>
            {[...book.asks].reverse().map((lvl, idx) => (
              <div key={idx} className="grid grid-cols-3 rounded bg-red-500/8 px-1.5 py-0.5">
                <span className="text-red-400">{formatSymbolPrice(activeSym, lvl.price)}</span>
                <span className="text-right text-[#CBD5E1]">{lvl.size}</span>
                <span className="text-right text-[#64748B]">{lvl.total}</span>
              </div>
            ))}

            <div className="my-1.5 flex items-center justify-between rounded border border-white/10 bg-[#171C28] px-2 py-1">
              <span className="text-[#94A3B8]">Last Trade</span>
              <span
                className={`font-bold ${
                  book.lastTradeSide === "buy" ? "text-emerald-400" : "text-red-400"
                }`}
              >
                {formatSymbolPrice(activeSym, book.lastTradePrice)} ({book.lastTradeSize})
              </span>
            </div>

            {book.bids.map((lvl, idx) => (
              <div key={idx} className="grid grid-cols-3 rounded bg-emerald-500/8 px-1.5 py-0.5">
                <span className="text-emerald-400">{formatSymbolPrice(activeSym, lvl.price)}</span>
                <span className="text-right text-[#CBD5E1]">{lvl.size}</span>
                <span className="text-right text-[#64748B]">{lvl.total}</span>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* Alerts Panel */}
      {rightTab === "alerts" ? (
        <div className="vc-scrollbar flex-1 space-y-1.5 overflow-y-auto p-2.5">
          {alerts.map((a) => (
            <div
              key={a.id}
              className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#171C28] px-2.5 py-2 text-xs"
            >
              <div>
                <div className="font-bold text-[#F1F5F9]">
                  {a.symbol} <span className="vc-mono text-[10px] text-[#64748B]">{a.timeframe}</span>
                </div>
                <div className="text-[11px] text-[#94A3B8]">{a.condition}</div>
                <div className="vc-mono mt-0.5 text-[10px] text-blue-300">{a.channel}</div>
              </div>
              <button
                type="button"
                onClick={() => removeAlert(a.id)}
                title="Delete Alert"
                className="cursor-pointer rounded p-1 text-[#64748B] hover:bg-red-500/15 hover:text-red-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      ) : null}

      {/* Objects Panel */}
      {rightTab === "objects" ? (
        <div className="vc-scrollbar flex-1 space-y-1.5 overflow-y-auto p-2.5">
          <div className="vc-mono mb-1 text-[10.5px] text-[#64748B]">
            OBJECT TREE · {activeSym}
          </div>
          {activeDrawings.length === 0 ? (
            <div className="rounded-lg border border-dashed border-white/10 p-4 text-center text-xs text-[#64748B]">
              No drawing objects on {activeSym}. Select a tool on the left rail to draw.
            </div>
          ) : (
            activeDrawings.map((d) => (
              <div
                key={d.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#171C28] px-2.5 py-1.5 text-xs"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: d.color }}
                  />
                  <span className="truncate font-medium text-[#F1F5F9]">{d.label}</span>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => toggleDrawingVisibility(activeSym, d.id)}
                    title={d.visible ? "Hide" : "Show"}
                    className="cursor-pointer rounded p-1 text-[#94A3B8] hover:bg-[#1E2536]"
                  >
                    {d.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleDrawingLock(activeSym, d.id)}
                    title={d.locked ? "Unlock" : "Lock"}
                    className="cursor-pointer rounded p-1 text-[#94A3B8] hover:bg-[#1E2536]"
                  >
                    {d.locked ? <Lock className="h-3.5 w-3.5 text-amber-300" /> : <Unlock className="h-3.5 w-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => removeDrawing(activeSym, d.id)}
                    title="Delete object"
                    className="cursor-pointer rounded p-1 text-red-400 hover:bg-red-500/15"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      ) : null}
    </aside>
  );
}
