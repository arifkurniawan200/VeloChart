import type { ChartType } from "@velochart/chart-core";
import { Kbd } from "@velochart/ui";
import {
  Activity,
  Bell,
  Code2,
  History,
  LayoutGrid,
  Radio,
  Search,
  Settings2
} from "lucide-react";
import { useState } from "react";
import { ADMIN_APP_URL } from "../services/marketRuntime.js";
import { useTerminalStore, type GridLayout } from "../store/useTerminalStore.js";

const TIMEFRAMES = [
  { id: "1m", custom: false },
  { id: "3m", custom: true },
  { id: "5m", custom: false },
  { id: "15m", custom: false },
  { id: "45m", custom: true },
  { id: "1H", custom: false },
  { id: "4H", custom: false },
  { id: "1D", custom: false }
];

const CHART_TYPES: { id: ChartType; label: string }[] = [
  { id: "candlestick", label: "Candles" },
  { id: "hollow", label: "Hollow" },
  { id: "heikin_ashi", label: "Heikin Ashi" },
  { id: "bar", label: "OHLC Bar" },
  { id: "line", label: "Line" },
  { id: "area", label: "Area" },
  { id: "baseline", label: "Baseline" }
];

const LAYOUTS: GridLayout[] = ["1x1", "2x1", "1x2", "2x2", "3x2", "4x2"];

export function TopToolbar() {
  const {
    layout,
    focusedPane,
    paneSymbols,
    paneTimeframes,
    chartType,
    activeIndicators,
    replayActive,
    liveStreamEnabled,
    binanceWsEnabled,
    syncOptions,
    setLayout,
    setTimeframeForFocusedPane,
    setChartType,
    toggleLiveStream,
    toggleBinanceWs,
    toggleReplay,
    toggleSyncOption,
    setModal
  } = useTerminalStore();

  const [showSyncMenu, setShowSyncMenu] = useState(false);
  const [customTfInput, setCustomTfInput] = useState("");
  const activeSymbol = paneSymbols[focusedPane] ?? "BTCUSDT";
  const activeTf = paneTimeframes[focusedPane] ?? "15m";

  return (
    <header className="vc-scrollbar flex h-[46px] items-center justify-between gap-2 overflow-x-auto border-b border-white/10 bg-[#11151E] px-2.5">
      <div className="flex shrink-0 items-center gap-1.5">
        <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-[#171C28] py-1 pr-2.5 pl-1.5 text-[13px] font-bold tracking-tight">
          <span className="vc-mono grid h-5 w-5 place-items-center rounded bg-[#3B82F6] text-[11px] font-bold text-white">
            V
          </span>
          <span>VeloChart</span>
        </div>

        <button
          type="button"
          onClick={() => setModal("commandPalette", true)}
          title="Command Palette & Symbol Search (Ctrl+K)"
          className="flex cursor-pointer items-center gap-2 rounded-lg border border-white/15 bg-[#171C28] px-2.5 py-1 text-[13px] font-bold hover:border-[#3B82F6]"
        >
          <Search className="h-3.5 w-3.5 text-[#94A3B8]" />
          <span>{activeSymbol}</span>
          <Kbd>Ctrl K</Kbd>
        </button>

        <div className="mx-1 h-5 w-px bg-white/10" />

        <div className="flex items-center gap-0.5" role="group" aria-label="Timeframe">
          {TIMEFRAMES.map((tf) => {
            const active = activeTf === tf.id;
            return (
              <button
                key={tf.id}
                type="button"
                aria-pressed={active}
                onClick={() => setTimeframeForFocusedPane(tf.id)}
                title={tf.custom ? "Custom Timeframe (Worker Aggregated)" : tf.id}
                className={`cursor-pointer rounded-md border px-2 py-1 text-xs font-semibold transition-colors ${
                  active
                    ? "border-[#3B82F6]/45 bg-[#3B82F6]/20 text-blue-300"
                    : tf.custom
                      ? "border-transparent text-[#F59E0B] hover:bg-[#1E2536]"
                      : "border-transparent text-[#94A3B8] hover:bg-[#1E2536] hover:text-[#F1F5F9]"
                }`}
              >
                {tf.id}
              </button>
            );
          })}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (customTfInput.trim()) {
                setTimeframeForFocusedPane(customTfInput.trim());
                setCustomTfInput("");
              }
            }}
            className="ml-0.5 hidden items-center sm:flex"
          >
            <input
              type="text"
              value={customTfInput}
              onChange={(e) => setCustomTfInput(e.target.value)}
              placeholder="+TF"
              aria-label="Custom timeframe (e.g. 7m or 2H)"
              className="vc-mono w-11 rounded border border-white/10 bg-[#0B0E14] px-1.5 py-0.5 text-[11px] text-[#F59E0B] placeholder:text-[#64748B] focus:border-[#3B82F6] focus:outline-none"
            />
          </form>
        </div>

        <div className="mx-1 h-5 w-px bg-white/10" />

        <select
          aria-label="Chart Type"
          value={chartType}
          onChange={(e) => setChartType(e.target.value as ChartType)}
          className="cursor-pointer rounded-md border border-white/10 bg-[#171C28] px-2 py-1 text-xs font-semibold text-[#F1F5F9] focus:border-[#3B82F6] focus:outline-none"
        >
          {CHART_TYPES.map((ct) => (
            <option key={ct.id} value={ct.id}>
              {ct.label}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => setModal("indicators", true)}
          className="flex cursor-pointer items-center gap-1.5 rounded-md border border-transparent px-2 py-1 text-xs font-semibold text-[#94A3B8] hover:bg-[#1E2536] hover:text-[#F1F5F9]"
        >
          <Activity className="h-3.5 w-3.5 text-sky-400" />
          <span>Indicators</span>
          <span className="vc-mono rounded-full bg-[#3B82F6] px-1.5 text-[10px] text-white">
            {activeIndicators.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setModal("veloscript", true)}
          className="flex cursor-pointer items-center gap-1 rounded-md border border-transparent px-2 py-1 text-xs font-semibold text-[#94A3B8] hover:bg-[#1E2536] hover:text-[#F1F5F9]"
        >
          <Code2 className="h-3.5 w-3.5 text-purple-400" />
          <span>VeloScript</span>
        </button>

        <button
          type="button"
          aria-pressed={replayActive}
          onClick={toggleReplay}
          className={`flex cursor-pointer items-center gap-1 rounded-md border px-2 py-1 text-xs font-semibold ${
            replayActive
              ? "border-[#3B82F6]/45 bg-[#3B82F6]/20 text-blue-300"
              : "border-transparent text-[#94A3B8] hover:bg-[#1E2536] hover:text-[#F1F5F9]"
          }`}
        >
          <History className="h-3.5 w-3.5" />
          <span>Bar Replay</span>
        </button>

        <button
          type="button"
          onClick={() => setModal("alert", true)}
          className="flex cursor-pointer items-center gap-1 rounded-md border border-transparent px-2 py-1 text-xs font-semibold text-[#94A3B8] hover:bg-[#1E2536] hover:text-[#F1F5F9]"
        >
          <Bell className="h-3.5 w-3.5 text-amber-400" />
          <span>Alert</span>
        </button>
      </div>

      <div className="relative flex shrink-0 items-center gap-1.5">
        <div className="flex items-center gap-0.5" role="group" aria-label="Grid layout">
          <LayoutGrid className="mr-1 h-3.5 w-3.5 text-[#64748B]" />
          {LAYOUTS.map((l) => (
            <button
              key={l}
              type="button"
              aria-pressed={layout === l}
              onClick={() => setLayout(l)}
              className={`vc-mono cursor-pointer rounded-md border px-1.5 py-1 text-[11px] font-semibold ${
                layout === l
                  ? "border-[#3B82F6]/45 bg-[#3B82F6]/20 text-blue-300"
                  : "border-transparent text-[#94A3B8] hover:bg-[#1E2536] hover:text-[#F1F5F9]"
              }`}
            >
              {l.replace("x", "×")}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setShowSyncMenu((v) => !v)}
          className="flex cursor-pointer items-center gap-1 rounded-md border border-white/10 bg-[#171C28] px-2 py-1 text-[11px] font-semibold text-[#94A3B8] hover:text-[#F1F5F9]"
        >
          <Settings2 className="h-3 w-3" />
          <span>Sync</span>
        </button>

        {showSyncMenu ? (
          <div className="absolute top-10 right-24 z-50 w-48 rounded-lg border border-white/15 bg-[#11151E] p-2 shadow-2xl">
            <div className="vc-mono mb-1.5 text-[10px] uppercase text-[#64748B]">
              Multi-Chart Sync
            </div>
            {(
              [
                ["syncCrosshair", "Sync Crosshair"],
                ["syncSymbol", "Sync Symbol"],
                ["syncInterval", "Sync Interval"],
                ["syncDrawings", "Sync Drawings"]
              ] as const
            ).map(([k, lbl]) => (
              <label
                key={k}
                className="flex cursor-pointer items-center justify-between rounded px-2 py-1 text-xs hover:bg-[#1E2536]"
              >
                <span>{lbl}</span>
                <input
                  type="checkbox"
                  checked={syncOptions[k]}
                  onChange={() => toggleSyncOption(k)}
                  className="accent-[#3B82F6]"
                />
              </label>
            ))}
          </div>
        ) : null}

        <div className="mx-0.5 h-5 w-px bg-white/10" />

        <button
          type="button"
          onClick={toggleLiveStream}
          aria-pressed={liveStreamEnabled}
          className={`flex cursor-pointer items-center gap-1 rounded-md border px-2 py-1 text-xs font-semibold ${
            liveStreamEnabled
              ? "border-emerald-500/35 bg-emerald-500/15 text-emerald-300"
              : "border-amber-500/35 bg-amber-500/15 text-amber-300"
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              liveStreamEnabled ? "bg-[#10B981]" : "bg-[#F59E0B]"
            }`}
          />
          <span>{liveStreamEnabled ? "Live Feed" : "Paused"}</span>
        </button>

        <button
          type="button"
          onClick={toggleBinanceWs}
          title="Connect directly to public Binance Crypto WebSocket"
          aria-pressed={binanceWsEnabled}
          className={`flex cursor-pointer items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold ${
            binanceWsEnabled
              ? "border-[#3B82F6]/45 bg-[#3B82F6]/20 text-blue-300"
              : "border-white/10 bg-[#171C28] text-[#94A3B8] hover:text-[#F1F5F9]"
          }`}
        >
          <Radio className="h-3 w-3" />
          <span>{binanceWsEnabled ? "Binance WS" : "Sim WS"}</span>
        </button>

        <a
          href={ADMIN_APP_URL}
          target="_blank"
          rel="noreferrer"
          className="rounded-md border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-300 hover:brightness-110"
        >
          Admin Control →
        </a>
      </div>
    </header>
  );
}
