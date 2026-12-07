import { formatSymbolPrice } from "@velochart/chart-core";
import { Award, Download, Pause, Play, RotateCcw, Share2, SkipForward } from "lucide-react";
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
    propChallenge,
    setReplayPlaying,
    cycleReplaySpeed,
    setReplayCursor,
    stepReplay,
    openPaperPosition,
    closePaperPosition,
    togglePropChallenge,
    resetPropChallenge,
    showToast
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
    unrealizedPnl = ret * propChallenge.initialBalance;
  }

  const realizedTotal = paperTrades.reduce((s, t) => s + t.pnlUsd, 0);
  const currentEquity = propChallenge.initialBalance + realizedTotal + unrealizedPnl;
  const netReturnPct =
    ((currentEquity - propChallenge.initialBalance) / propChallenge.initialBalance) * 100;
  const ddFromPeakPct =
    propChallenge.peakEquity > 0
      ? Math.max(0, ((propChallenge.peakEquity - currentEquity) / propChallenge.peakEquity) * 100)
      : 0;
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

  const shareScoreCardPng = () => {
    const canvas = document.createElement("canvas");
    canvas.width = 640;
    canvas.height = 300;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#0B0E14";
    ctx.fillRect(0, 0, 640, 300);
    ctx.strokeStyle = propChallenge.status === "BREACHED" ? "#EF4444" : "#10B981";
    ctx.lineWidth = 3;
    ctx.strokeRect(12, 12, 616, 276);

    ctx.fillStyle = "#93C5FD";
    ctx.font = "bold 14px 'JetBrains Mono', monospace";
    ctx.fillText("VELOCHART · PROP CHALLENGE SCORE CARD", 32, 48);

    ctx.fillStyle = "#F1F5F9";
    ctx.font = "bold 28px 'Plus Jakarta Sans', sans-serif";
    ctx.fillText(`${sym} (${tf}) — ${propChallenge.status}`, 32, 92);

    ctx.fillStyle = netReturnPct >= 0 ? "#10B981" : "#EF4444";
    ctx.font = "bold 36px 'JetBrains Mono', monospace";
    ctx.fillText(`${netReturnPct >= 0 ? "+" : ""}${netReturnPct.toFixed(2)}%`, 32, 148);

    ctx.fillStyle = "#CBD5E1";
    ctx.font = "16px 'JetBrains Mono', monospace";
    ctx.fillText(`Trades: ${paperTrades.length}   Winrate: ${winrate}%   Max DD: ${ddFromPeakPct.toFixed(2)}%`, 32, 198);
    ctx.fillStyle = "#64748B";
    ctx.fillText("Verified Replay Simulator · velochart.io", 32, 252);

    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = `velochart-challenge-${sym}.png`;
    a.click();
    showToast("Prop Challenge Score Card PNG diunduh!");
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
          className="w-24 accent-[#3B82F6]"
        />
        <span className="vc-mono text-[#94A3B8]">
          {replayCursor}/{replayMaxBars}
        </span>

        <button
          type="button"
          aria-pressed={propChallenge.enabled}
          onClick={togglePropChallenge}
          className={`flex cursor-pointer items-center gap-1 rounded-md border px-2 py-1 font-semibold ${
            propChallenge.enabled
              ? "border-emerald-500/45 bg-emerald-500/15 text-emerald-300"
              : "border-white/10 bg-[#11151E] text-[#94A3B8]"
          }`}
        >
          <Award className="h-3.5 w-3.5" />
          <span>Prop Challenge</span>
        </button>
      </div>

      {propChallenge.enabled ? (
        <div className="vc-mono flex flex-wrap items-center gap-2 rounded-lg border border-white/10 bg-[#11151E] px-2.5 py-1 text-[11px]">
          <span
            className={`rounded px-1.5 py-0.5 font-bold ${
              propChallenge.status === "PASSED"
                ? "bg-emerald-500/20 text-emerald-300"
                : propChallenge.status === "BREACHED"
                  ? "bg-red-500/20 text-red-300"
                  : "bg-blue-500/20 text-blue-300"
            }`}
          >
            {propChallenge.status}
          </span>
          <span className={netReturnPct >= 0 ? "text-emerald-400" : "text-red-400"}>
            Target: {netReturnPct.toFixed(2)}% / +{propChallenge.profitTargetPct}%
          </span>
          <span className="text-amber-300">
            DD: {ddFromPeakPct.toFixed(2)}% / {propChallenge.maxDailyDdPct}%
          </span>
          <button
            type="button"
            onClick={resetPropChallenge}
            title="Reset Challenge"
            className="cursor-pointer rounded p-0.5 text-[#94A3B8] hover:text-[#F1F5F9]"
          >
            <RotateCcw className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={shareScoreCardPng}
            title="Export Score Card PNG"
            className="flex cursor-pointer items-center gap-1 rounded bg-[#3B82F6]/20 px-1.5 py-0.5 text-blue-300 hover:bg-[#3B82F6]/30"
          >
            <Share2 className="h-3 w-3" />
            <span>Score Card</span>
          </button>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={propChallenge.enabled && propChallenge.status === "BREACHED"}
          onClick={() => openPaperPosition("LONG", curPrice, currentBar?.time ?? 0)}
          className="cursor-pointer rounded-md bg-[#10B981] px-2.5 py-1 text-[11.5px] font-bold text-[#052e16] hover:brightness-110 disabled:opacity-40"
        >
          Buy Long
        </button>
        <button
          type="button"
          disabled={propChallenge.enabled && propChallenge.status === "BREACHED"}
          onClick={() => openPaperPosition("SHORT", curPrice, currentBar?.time ?? 0)}
          className="cursor-pointer rounded-md bg-[#EF4444] px-2.5 py-1 text-[11.5px] font-bold text-white hover:brightness-110 disabled:opacity-40"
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
