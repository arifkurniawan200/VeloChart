import type { ChartTradeMarker } from "@velochart/chart-core";
import {
  VELOSCRIPT_PRESETS,
  optimizeEmaCross,
  runVeloScriptBacktest,
  type BacktestResult,
  type OptimizerRow
} from "@velochart/indicators-wasm";
import { Modal } from "@velochart/ui";
import { LineChart, MapPin, Play, Share2, Sliders } from "lucide-react";
import { useState } from "react";
import { marketFeed } from "../services/marketRuntime.js";
import { useTerminalStore } from "../store/useTerminalStore.js";

export function VeloScriptModal() {
  const open = useTerminalStore((s) => s.modals.veloscript);
  const setModal = useTerminalStore((s) => s.setModal);
  const focusedPane = useTerminalStore((s) => s.focusedPane);
  const paneSymbols = useTerminalStore((s) => s.paneSymbols);
  const paneTimeframes = useTerminalStore((s) => s.paneTimeframes);
  const setStrategyMarkers = useTerminalStore((s) => s.setStrategyMarkers);
  const showToast = useTerminalStore((s) => s.showToast);

  const sym = paneSymbols[focusedPane] ?? "BTCUSDT";
  const tf = paneTimeframes[focusedPane] ?? "15m";

  const [tab, setTab] = useState<"editor" | "optimizer">("editor");
  const [code, setCode] = useState(VELOSCRIPT_PRESETS.ema_cross.code);
  const [result, setResult] = useState<BacktestResult | null>(null);
  const [optRows, setOptRows] = useState<OptimizerRow[]>([]);

  const handleRun = () => {
    const bars = marketFeed.getHistory(sym, tf, 240);
    setResult(runVeloScriptBacktest(bars, code, 10_000));
  };

  const handleOptimize = () => {
    const bars = marketFeed.getHistory(sym, tf, 240);
    setOptRows(optimizeEmaCross(bars, [5, 9, 12, 20], [21, 34, 50, 100], 10_000));
  };

  const handlePlotMarkers = () => {
    if (!result || result.trades.length === 0) return;
    const markers: ChartTradeMarker[] = [];
    for (const t of result.trades) {
      markers.push({
        time: t.entryTime,
        side: t.side,
        text: `${t.side} #${t.id}`
      });
      markers.push({
        time: t.exitTime,
        side: "EXIT",
        text: `${t.pnl >= 0 ? "+" : ""}${t.pnlPct.toFixed(1)}%`
      });
    }
    setStrategyMarkers(markers);
    showToast(`Plotted ${markers.length} entry/exit markers on ${sym} chart!`);
    setModal("veloscript", false);
  };

  const handleShareTearSheet = () => {
    if (!result) return;
    const summary = `VeloChart Tear Sheet (${sym} ${tf}): Net ${result.netProfitPct.toFixed(
      2
    )}% | Winrate ${result.winRatePct.toFixed(1)}% | PF ${result.profitFactor.toFixed(
      2
    )} | Sharpe ${result.sharpeRatio.toFixed(2)} | MaxDD ${result.maxDrawdownPct.toFixed(2)}%`;
    void navigator.clipboard?.writeText(summary).catch(() => {});
    showToast("Tear Sheet summary disalin ke clipboard!");
  };

  // Build SVG polyline for equity curve
  const buildEquitySvgPath = (r: BacktestResult): string => {
    if (r.equityCurve.length < 2) return "";
    const w = 680;
    const h = 84;
    let minE = Infinity;
    let maxE = -Infinity;
    for (const p of r.equityCurve) {
      if (p.equity < minE) minE = p.equity;
      if (p.equity > maxE) maxE = p.equity;
    }
    const span = maxE - minE || 1;
    return r.equityCurve
      .map((p, idx) => {
        const x = (idx / (r.equityCurve.length - 1)) * w;
        const y = h - 6 - ((p.equity - minE) / span) * (h - 12);
        return `${idx === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" ");
  };

  return (
    <Modal
      open={open}
      onClose={() => setModal("veloscript", false)}
      title={`VeloScript IDE, Optimizer & Tear Sheet · ${sym} (${tf})`}
      maxWidthClass="max-w-[820px]"
    >
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setTab("editor")}
              className={`flex cursor-pointer items-center gap-1 rounded-md px-3 py-1.5 text-xs font-semibold ${
                tab === "editor"
                  ? "bg-[#3B82F6]/20 text-blue-300"
                  : "text-[#94A3B8] hover:text-[#F1F5F9]"
              }`}
            >
              <LineChart className="h-3.5 w-3.5" />
              <span>IDE &amp; Tear Sheet</span>
            </button>
            <button
              type="button"
              onClick={() => setTab("optimizer")}
              className={`flex cursor-pointer items-center gap-1 rounded-md px-3 py-1.5 text-xs font-semibold ${
                tab === "optimizer"
                  ? "bg-[#3B82F6]/20 text-blue-300"
                  : "text-[#94A3B8] hover:text-[#F1F5F9]"
              }`}
            >
              <Sliders className="h-3.5 w-3.5" />
              <span>Parameter Optimizer</span>
            </button>
          </div>

          {tab === "editor" ? (
            <button
              type="button"
              onClick={handleRun}
              className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#10B981] px-3 py-1.5 text-xs font-bold text-[#052e16] hover:brightness-110"
            >
              <Play className="h-3.5 w-3.5" />
              <span>Run Backtest ($10,000)</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleOptimize}
              className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#3B82F6] px-3 py-1.5 text-xs font-bold text-white hover:brightness-110"
            >
              <Sliders className="h-3.5 w-3.5" />
              <span>Run EMA Grid Sweep</span>
            </button>
          )}
        </div>

        {tab === "editor" ? (
          <>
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

            <textarea
              value={code}
              onChange={(e) => setCode(e.target.value)}
              rows={8}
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
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-6">
                  <div className="rounded-lg border border-white/10 bg-[#171C28] p-2">
                    <div className="text-[10.5px] text-[#94A3B8]">Net Profit</div>
                    <div
                      className={`vc-mono text-xs font-bold ${
                        result.netProfit >= 0 ? "text-emerald-400" : "text-red-400"
                      }`}
                    >
                      {result.netProfit >= 0 ? "+" : ""}${result.netProfit.toFixed(0)} (
                      {result.netProfitPct.toFixed(1)}%)
                    </div>
                  </div>
                  <div className="rounded-lg border border-white/10 bg-[#171C28] p-2">
                    <div className="text-[10.5px] text-[#94A3B8]">Win Rate</div>
                    <div className="vc-mono text-xs font-bold">{result.winRatePct.toFixed(1)}%</div>
                  </div>
                  <div className="rounded-lg border border-white/10 bg-[#171C28] p-2">
                    <div className="text-[10.5px] text-[#94A3B8]">Profit Factor</div>
                    <div className="vc-mono text-xs font-bold text-blue-300">
                      {result.profitFactor.toFixed(2)}
                    </div>
                  </div>
                  <div className="rounded-lg border border-white/10 bg-[#171C28] p-2">
                    <div className="text-[10.5px] text-[#94A3B8]">Sharpe Ratio</div>
                    <div className="vc-mono text-xs font-bold text-emerald-300">
                      {result.sharpeRatio.toFixed(2)}
                    </div>
                  </div>
                  <div className="rounded-lg border border-white/10 bg-[#171C28] p-2">
                    <div className="text-[10.5px] text-[#94A3B8]">Max DD</div>
                    <div className="vc-mono text-xs font-bold text-amber-300">
                      {result.maxDrawdownPct.toFixed(2)}%
                    </div>
                  </div>
                  <div className="rounded-lg border border-white/10 bg-[#171C28] p-2">
                    <div className="text-[10.5px] text-[#94A3B8]">Trades</div>
                    <div className="vc-mono text-xs font-bold">{result.totalTrades}</div>
                  </div>
                </div>

                {/* Equity Curve + Actions */}
                <div className="rounded-xl border border-white/10 bg-[#0B0E14] p-2.5">
                  <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                    <span className="vc-mono text-[10.5px] text-[#94A3B8]">
                      EQUITY CURVE ($10,000 INITIAL)
                    </span>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={handlePlotMarkers}
                        className="flex cursor-pointer items-center gap-1 rounded border border-[#3B82F6]/45 bg-[#3B82F6]/15 px-2 py-1 text-[11px] font-semibold text-blue-300 hover:bg-[#3B82F6]/25"
                      >
                        <MapPin className="h-3 w-3" />
                        <span>Plot Markers on Chart</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleShareTearSheet}
                        className="flex cursor-pointer items-center gap-1 rounded border border-emerald-500/35 bg-emerald-500/15 px-2 py-1 text-[11px] font-semibold text-emerald-300"
                      >
                        <Share2 className="h-3 w-3" />
                        <span>Copy Tear Sheet</span>
                      </button>
                    </div>
                  </div>
                  <svg viewBox="0 0 680 84" className="h-20 w-full">
                    <path
                      d={buildEquitySvgPath(result)}
                      fill="none"
                      stroke={result.netProfit >= 0 ? "#10B981" : "#EF4444"}
                      strokeWidth="2"
                    />
                  </svg>
                </div>
              </div>
            ) : null}
          </>
        ) : (
          <div className="space-y-2">
            <p className="text-xs text-[#94A3B8]">
              Uji kombinasi parameter EMA Fast × Slow pada {sym} ({tf}) dan terapkan kombinasi terbaik ke script.
            </p>
            {optRows.length > 0 ? (
              <div className="vc-scrollbar max-h-64 overflow-y-auto rounded-lg border border-white/10">
                <table className="w-full text-left text-xs">
                  <thead className="vc-mono bg-[#171C28] text-[10px] uppercase text-[#64748B]">
                    <tr>
                      <th className="px-3 py-2">Fast / Slow</th>
                      <th className="px-3 py-2">Net Profit %</th>
                      <th className="px-3 py-2">Win Rate</th>
                      <th className="px-3 py-2">PF</th>
                      <th className="px-3 py-2">Sharpe</th>
                      <th className="px-3 py-2">Max DD</th>
                      <th className="px-3 py-2">Action</th>
                    </tr>
                  </thead>
                  <tbody className="vc-mono divide-y divide-white/5 text-[11px]">
                    {optRows.map((row) => (
                      <tr key={`${row.fastPeriod}-${row.slowPeriod}`}>
                        <td className="px-3 py-2 font-bold">
                          EMA {row.fastPeriod} / {row.slowPeriod}
                        </td>
                        <td
                          className={`px-3 py-2 font-bold ${
                            row.netProfitPct >= 0 ? "text-emerald-400" : "text-red-400"
                          }`}
                        >
                          {row.netProfitPct >= 0 ? "+" : ""}
                          {row.netProfitPct.toFixed(2)}%
                        </td>
                        <td className="px-3 py-2">{row.winRatePct.toFixed(1)}%</td>
                        <td className="px-3 py-2">{row.profitFactor.toFixed(2)}</td>
                        <td className="px-3 py-2">{row.sharpeRatio.toFixed(2)}</td>
                        <td className="px-3 py-2 text-amber-300">
                          {row.maxDrawdownPct.toFixed(2)}%
                        </td>
                        <td className="px-3 py-2">
                          <button
                            type="button"
                            onClick={() => {
                              setCode(`// Optimized EMA ${row.fastPeriod}/${row.slowPeriod}
const fast = ta.ema(close, ${row.fastPeriod});
const slow = ta.ema(close, ${row.slowPeriod});
plot("EMA ${row.fastPeriod}", fast, { color: "#38BDF8" });
plot("EMA ${row.slowPeriod}", slow, { color: "#F59E0B" });
for (let i = 1; i < bars.length; i++) {
  if (ta.crossover(fast, slow, i)) strategy.entry("LONG", i, "EMA Cross");
  else if (ta.crossunder(fast, slow, i)) strategy.close(i, "EMA Exit");
}`);
                              setTab("editor");
                            }}
                            className="cursor-pointer rounded bg-[#3B82F6]/20 px-2 py-0.5 text-blue-300 hover:bg-[#3B82F6]/35"
                          >
                            Apply
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
          </div>
        )}
      </div>
    </Modal>
  );
}
