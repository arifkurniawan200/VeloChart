import {
  VELOSCRIPT_PRESETS,
  runVeloScriptBacktest,
  type BacktestResult
} from "@velochart/indicators-wasm";
import { Modal } from "@velochart/ui";
import { Play } from "lucide-react";
import { useState } from "react";
import { marketFeed } from "../services/marketRuntime.js";
import { useTerminalStore } from "../store/useTerminalStore.js";

export function VeloScriptModal() {
  const open = useTerminalStore((s) => s.modals.veloscript);
  const setModal = useTerminalStore((s) => s.setModal);
  const focusedPane = useTerminalStore((s) => s.focusedPane);
  const paneSymbols = useTerminalStore((s) => s.paneSymbols);
  const paneTimeframes = useTerminalStore((s) => s.paneTimeframes);

  const sym = paneSymbols[focusedPane] ?? "BTCUSDT";
  const tf = paneTimeframes[focusedPane] ?? "15m";

  const [code, setCode] = useState(VELOSCRIPT_PRESETS.ema_cross.code);
  const [result, setResult] = useState<BacktestResult | null>(null);

  const handleRun = () => {
    const bars = marketFeed.getHistory(sym, tf, 240);
    setResult(runVeloScriptBacktest(bars, code, 10_000));
  };

  return (
    <Modal
      open={open}
      onClose={() => setModal("veloscript", false)}
      title={`VeloScript IDE & Strategy Backtester · ${sym} (${tf})`}
      maxWidthClass="max-w-[760px]"
    >
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {Object.entries(VELOSCRIPT_PRESETS).map(([k, preset]) => (
              <button
                key={k}
                type="button"
                onClick={() => setCode(preset.code)}
                className="cursor-pointer rounded-md border border-white/10 bg-[#171C28] px-2.5 py-1 text-xs font-semibold text-[#CBD5E1] hover:border-[#3B82F6]"
              >
                {preset.name}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleRun}
            className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#10B981] px-3 py-1.5 text-xs font-bold text-[#052e16] hover:brightness-110"
          >
            <Play className="h-3.5 w-3.5" />
            <span>Run Backtest ($10,000)</span>
          </button>
        </div>

        <textarea
          value={code}
          onChange={(e) => setCode(e.target.value)}
          rows={9}
          spellCheck={false}
          className="vc-mono w-full rounded-lg border border-white/15 bg-[#0B0E14] p-3 text-xs leading-relaxed text-blue-200 focus:border-[#3B82F6] focus:outline-none"
        />

        {result?.error ? (
          <div className="rounded-lg border border-red-500/40 bg-red-500/15 p-2.5 text-xs text-red-300">
            Script Error: {result.error}
          </div>
        ) : null}

        {result && !result.error ? (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              <div className="rounded-lg border border-white/10 bg-[#171C28] p-2.5">
                <div className="text-[11px] text-[#94A3B8]">Net Profit</div>
                <div
                  className={`vc-mono text-sm font-bold ${
                    result.netProfit >= 0 ? "text-emerald-400" : "text-red-400"
                  }`}
                >
                  {result.netProfit >= 0 ? "+" : ""}${result.netProfit.toFixed(2)} (
                  {result.netProfitPct.toFixed(2)}%)
                </div>
              </div>
              <div className="rounded-lg border border-white/10 bg-[#171C28] p-2.5">
                <div className="text-[11px] text-[#94A3B8]">Win Rate</div>
                <div className="vc-mono text-sm font-bold text-[#F1F5F9]">
                  {result.winRatePct.toFixed(1)}%
                </div>
              </div>
              <div className="rounded-lg border border-white/10 bg-[#171C28] p-2.5">
                <div className="text-[11px] text-[#94A3B8]">Profit Factor</div>
                <div className="vc-mono text-sm font-bold text-blue-300">
                  {result.profitFactor.toFixed(2)}
                </div>
              </div>
              <div className="rounded-lg border border-white/10 bg-[#171C28] p-2.5">
                <div className="text-[11px] text-[#94A3B8]">Max Drawdown</div>
                <div className="vc-mono text-sm font-bold text-amber-300">
                  {result.maxDrawdownPct.toFixed(2)}%
                </div>
              </div>
              <div className="rounded-lg border border-white/10 bg-[#171C28] p-2.5">
                <div className="text-[11px] text-[#94A3B8]">Total Trades</div>
                <div className="vc-mono text-sm font-bold text-[#F1F5F9]">
                  {result.totalTrades}
                </div>
              </div>
            </div>

            {result.trades.length > 0 ? (
              <div className="vc-scrollbar max-h-40 overflow-y-auto rounded-lg border border-white/10">
                <table className="w-full text-left text-xs">
                  <thead className="vc-mono bg-[#171C28] text-[10px] uppercase text-[#64748B]">
                    <tr>
                      <th className="px-2.5 py-1.5">#</th>
                      <th className="px-2.5 py-1.5">Side</th>
                      <th className="px-2.5 py-1.5">Entry</th>
                      <th className="px-2.5 py-1.5">Exit</th>
                      <th className="px-2.5 py-1.5">PnL</th>
                      <th className="px-2.5 py-1.5">Reason</th>
                    </tr>
                  </thead>
                  <tbody className="vc-mono divide-y divide-white/5 text-[11px]">
                    {result.trades.map((t) => (
                      <tr key={t.id}>
                        <td className="px-2.5 py-1">{t.id}</td>
                        <td className="px-2.5 py-1 text-emerald-300">{t.side}</td>
                        <td className="px-2.5 py-1">{t.entryPrice.toFixed(2)}</td>
                        <td className="px-2.5 py-1">{t.exitPrice.toFixed(2)}</td>
                        <td
                          className={`px-2.5 py-1 ${
                            t.pnl >= 0 ? "text-emerald-400" : "text-red-400"
                          }`}
                        >
                          {t.pnl >= 0 ? "+" : ""}${t.pnl.toFixed(2)}
                        </td>
                        <td className="px-2.5 py-1 text-[#94A3B8]">{t.reason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </Modal>
  );
}
