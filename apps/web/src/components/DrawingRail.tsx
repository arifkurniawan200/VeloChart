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
  { id: "long_rr", label: "Long R:R Position", icon: TrendingUp },
  { id: "short_rr", label: "Short R:R Position", icon: TrendingUp },
  { id: "ruler", label: "Price Ruler (%)", icon: Ruler },
  { id: "callout", label: "Text Callout", icon: Type }
];

export function DrawingRail() {
  const {
    drawingTool,
    magnetMode,
    focusedPane,
    paneSymbols,
    setDrawingTool,
    toggleMagnetMode,
    clearDrawingsForSymbol,
    setRightTab
  } = useTerminalStore();

  const activeSym = paneSymbols[focusedPane] ?? "BTCUSDT";

  return (
    <aside
      aria-label="Drawing tools"
      className="vc-scrollbar flex w-[46px] flex-col items-center gap-1 overflow-y-auto border-r border-white/10 bg-[#11151E] py-2"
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
