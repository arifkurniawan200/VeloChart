import { formatSymbolPrice } from "@velochart/chart-core";
import { Download, Pause, Play, SkipForward } from "lucide-react";
import { useEffect } from "react";
import { marketFeed } from "../services/marketRuntime.js";
import { useTerminalStore } from "../store/useTerminalStore.js";

export function ReplayPaperBar() {
  const {
    replayActive,
    replayPlaying,
    replaySpeed,
    replayCursor,
    replayMaxBars,
    focusedPane,
    paneSymbols,
    paneTimeframes,
    paperPosition,
    paperTrades,
    setReplayPlaying,
    cycleReplaySpeed,
    setReplayCursor,
    stepReplay,
    openPaperPosition,
    closePaperPosition
  } = useTerminalStore();

  const sym = paneSymbols[focusedPane] ?? "BTCUSDT";
  const tf = paneTimeframes[focusedPane] ?? "15m";

  useEffect(() => {
    if (!replayActive || !replayPlaying) return;
    const delayMs = Math.max(80, Math.round(700 / replaySpeed));
    const timer = setInterval(() => {
      const st = useTerminalStore.getState();
      if (st.replayCursor >= st.replayMaxBars) {
        st.setReplayPlaying(false);
        return;
      }
      st.stepReplay();
    }, delayMs);
    return () => clearInterval(timer);
  }, [replayActive, replayPlaying, replaySpeed]);

  if (!replayActive) return null;

  const bars = marketFeed.getHistory(sym, tf, 240);
  const currentBar = bars[Math.min(bars.length - 1, Math.max(0, replayCursor - 1))];
  const curPrice = currentBar?.close ?? 0;

  let unrealizedPnl = 0;
  if (paperPosition && curPrice > 0) {
    const ret =
      paperPosition.side === "LONG"
        ? (curPrice - paperPosition.entryPrice) / paperPosition.entryPrice
        : (paperPosition.entryPrice - curPrice) / paperPosition.entryPrice;
    unrealizedPnl = ret * 10_000;
  }

  const realizedTotal = paperTrades.reduce((s, t) => s + t.pnlUsd, 0);
  const wins = paperTrades.filter((t) => t.pnlUsd > 0).length;
  const winrate = paperTrades.length > 0 ? ((wins / paperTrades.length) * 100).toFixed(0) : "0";

  const exportCsv = () => {
    const header = "id,symbol,side,entryPrice,exitPrice,pnlUsd,pnlPct,closedAt\n";
    const rows = paperTrades
      .map(
        (t) =>
          `${t.id},${t.symbol},${t.side},${t.entryPrice.toFixed(4)},${t.exitPrice.toFixed(4)},${t.pnlUsd.toFixed(2)},${t.pnlPct.toFixed(2)},${t.closedAt}`
      )
      .join("\n");
    const blob = new Blob([header + rows], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `velochart-paper-journal-${sym}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#3B82F6]/35 bg-[#171C28] px-3.5 py-2 text-xs">
      <div className="flex flex-wrap items-center gap-2">
        <span className="vc-mono font-bold text-blue-300">BAR REPLAY ({tf})</span>
        <button
          type="button"
          onClick={() => setReplayPlaying(!replayPlaying)}
          className="flex cursor-pointer items-center gap-1 rounded-md border border-white/10 bg-[#11151E] px-2.5 py-1 font-semibold hover:border-[#3B82F6]"
        >
          {replayPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          <span>{replayPlaying ? "Pause" : "Play"}</span>
        </button>

        <button
          type="button"
          onClick={stepReplay}
          className="flex cursor-pointer items-center gap-1 rounded-md border border-white/10 bg-[#11151E] px-2.5 py-1 font-semibold hover:border-[#3B82F6]"
        >
          <SkipForward className="h-3.5 w-3.5" />
          <span>+1 Bar</span>
        </button>

        <button
          type="button"
          onClick={cycleReplaySpeed}
          className="vc-mono cursor-pointer rounded-md border border-white/10 bg-[#11151E] px-2 py-1 font-semibold text-amber-300 hover:border-[#3B82F6]"
        >
          {replaySpeed}×
        </button>

        <input
          type="range"
          min={20}
          max={replayMaxBars}
          value={replayCursor}
          onChange={(e) => setReplayCursor(Number(e.target.value))}
          aria-label="Replay bar cursor"
          className="w-28 accent-[#3B82F6]"
        />
        <span className="vc-mono text-[#94A3B8]">
          Bar {replayCursor} / {replayMaxBars}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => openPaperPosition("LONG", curPrice, currentBar?.time ?? 0)}
          className="cursor-pointer rounded-md bg-[#10B981] px-2.5 py-1 text-[11.5px] font-bold text-[#052e16] hover:brightness-110"
        >
          Buy Long
        </button>
        <button
          type="button"
          onClick={() => openPaperPosition("SHORT", curPrice, currentBar?.time ?? 0)}
          className="cursor-pointer rounded-md bg-[#EF4444] px-2.5 py-1 text-[11.5px] font-bold text-white hover:brightness-110"
        >
          Sell Short
        </button>
        <button
          type="button"
          onClick={() => closePaperPosition(sym, curPrice)}
          className="cursor-pointer rounded-md border border-white/15 bg-[#11151E] px-2.5 py-1 text-[11.5px] font-semibold hover:border-[#3B82F6]"
        >
          Close
        </button>

        <span
          className={`vc-mono ml-1 ${
            !paperPosition
              ? "text-[#94A3B8]"
              : unrealizedPnl >= 0
                ? "text-emerald-400"
                : "text-red-400"
          }`}
        >
          {paperPosition
            ? `${paperPosition.side} @ ${formatSymbolPrice(sym, paperPosition.entryPrice)} · uPnL ${
                unrealizedPnl >= 0 ? "+" : ""
              }$${unrealizedPnl.toFixed(2)}`
            : `Flat · Realized: ${realizedTotal >= 0 ? "+" : ""}$${realizedTotal.toFixed(2)} (${winrate}% W)`}
        </span>

        {paperTrades.length > 0 ? (
          <button
            type="button"
            onClick={exportCsv}
            title="Export Paper Trading Journal CSV"
            className="flex cursor-pointer items-center gap-1 rounded border border-white/15 bg-[#11151E] px-2 py-1 text-[11px] text-[#94A3B8] hover:text-[#F1F5F9]"
          >
            <Download className="h-3 w-3" />
            <span>CSV</span>
          </button>
        ) : null}
      </div>
    </div>
  );
}
