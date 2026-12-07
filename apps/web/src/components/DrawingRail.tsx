import type { DrawingToolType } from "@velochart/chart-core";
import {
  Crosshair,
  GitCommitHorizontal,
  Layers,
  Magnet,
  Minus,
  MoveDiagonal,
  Ruler,
  SeparatorVertical,
  Square,
  Trash2,
  TrendingUp,
  Type
} from "lucide-react";
import { useTerminalStore } from "../store/useTerminalStore.js";

const TOOLS: { id: DrawingToolType; label: string; icon: typeof Crosshair }[] = [
  { id: "crosshair", label: "Crosshair / Pan", icon: Crosshair },
  { id: "trendline", label: "Trendline (2 pts)", icon: MoveDiagonal },
  { id: "ray", label: "Ray (2 pts)", icon: TrendingUp },
  { id: "hline", label: "Horizontal Line", icon: Minus },
  { id: "vline", label: "Vertical Line", icon: SeparatorVertical },
  { id: "channel", label: "Parallel Channel", icon: GitCommitHorizontal },
  { id: "fib", label: "Fib Retracement", icon: Layers },
  { id: "rect", label: "Supply/Demand Box", icon: Square },
  { id: "long_rr", label: "Smart Long R:R + Position Size", icon: TrendingUp },
  { id: "short_rr", label: "Smart Short R:R + Position Size", icon: TrendingUp },
  { id: "ruler", label: "Price Ruler (%)", icon: Ruler },
  { id: "callout", label: "Text Callout", icon: Type }
];

export function DrawingRail() {
  const {
    drawingTool,
    magnetMode,
    focusedPane,
    paneSymbols,
    riskConfig,
    setDrawingTool,
    toggleMagnetMode,
    setRiskConfig,
    clearDrawingsForSymbol,
    setRightTab
  } = useTerminalStore();

  const activeSym = paneSymbols[focusedPane] ?? "BTCUSDT";
  const showRiskBar = drawingTool === "long_rr" || drawingTool === "short_rr";

  return (
    <aside
      aria-label="Drawing tools"
      className="vc-scrollbar relative flex w-[46px] flex-col items-center gap-1 overflow-y-auto border-r border-white/10 bg-[#11151E] py-2"
    >
      {TOOLS.map((t) => {
        const Icon = t.icon;
        const active = drawingTool === t.id;
        return (
          <button
            key={t.id}
            type="button"
            aria-pressed={active}
            title={t.label}
            onClick={() => setDrawingTool(t.id)}
            className={`grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-lg border transition-colors ${
              active
                ? "border-[#3B82F6]/45 bg-[#3B82F6]/20 text-blue-300"
                : "border-transparent text-[#94A3B8] hover:bg-[#1E2536] hover:text-[#F1F5F9]"
            }`}
          >
            <Icon className={`h-4 w-4 ${t.id === "short_rr" ? "rotate-180 text-red-400" : ""}`} />
          </button>
        );
      })}

      {showRiskBar ? (
        <div className="fixed bottom-10 left-14 z-40 w-56 rounded-xl border border-white/15 bg-[#11151E] p-3 text-xs shadow-2xl">
          <div className="vc-mono mb-2 text-[10px] font-bold uppercase text-blue-300">
            Smart R:R Position Sizer
          </div>
          <div className="space-y-2">
            <label className="flex items-center justify-between gap-2">
              <span className="text-[#94A3B8]">Account ($)</span>
              <input
                type="number"
                min={100}
                step={500}
                value={riskConfig.accountSize}
                onChange={(e) => setRiskConfig({ accountSize: Number(e.target.value) || 1000 })}
                className="vc-mono w-24 rounded border border-white/15 bg-[#0B0E14] px-2 py-1 text-right"
              />
            </label>
            <label className="flex items-center justify-between gap-2">
              <span className="text-[#94A3B8]">Risk (%)</span>
              <input
                type="number"
                min={0.25}
                max={10}
                step={0.25}
                value={riskConfig.riskPct}
                onChange={(e) => setRiskConfig({ riskPct: Number(e.target.value) || 1 })}
                className="vc-mono w-24 rounded border border-white/15 bg-[#0B0E14] px-2 py-1 text-right"
              />
            </label>
            <label className="flex items-center justify-between gap-2">
              <span className="text-[#94A3B8]">Target R:R</span>
              <input
                type="number"
                min={1}
                max={10}
                step={0.5}
                value={riskConfig.rrMultiple}
                onChange={(e) => setRiskConfig({ rrMultiple: Number(e.target.value) || 2 })}
                className="vc-mono w-24 rounded border border-white/15 bg-[#0B0E14] px-2 py-1 text-right"
              />
            </label>
          </div>
          <div className="mt-2 text-[10px] text-[#64748B]">
            Klik pada chart untuk meletakkan posisi + lot otomatis.
          </div>
        </div>
      ) : null}

      <div className="my-1 h-px w-6 bg-white/10" />

      <button
        type="button"
        aria-pressed={magnetMode}
        title="Magnet Mode (Snap to O/H/L/C)"
        onClick={toggleMagnetMode}
        className={`grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-lg border ${
          magnetMode
            ? "border-[#F59E0B]/45 bg-[#F59E0B]/20 text-amber-300"
            : "border-transparent text-[#94A3B8] hover:bg-[#1E2536]"
        }`}
      >
        <Magnet className="h-4 w-4" />
      </button>

      <button
        type="button"
        title="Open Object Tree"
        onClick={() => setRightTab("objects")}
        className="grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-lg border border-transparent text-[#94A3B8] hover:bg-[#1E2536] hover:text-[#F1F5F9]"
      >
        <Layers className="h-4 w-4" />
      </button>

      <div className="flex-1" />

      <button
        type="button"
        title={`Clear all drawings for ${activeSym}`}
        onClick={() => clearDrawingsForSymbol(activeSym)}
        className="grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-lg text-[#EF4444] hover:bg-red-500/15"
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </aside>
  );
}
