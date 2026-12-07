import { INDICATOR_CATALOG } from "@velochart/indicators-wasm";
import { Modal } from "@velochart/ui";
import { useState } from "react";
import { useTerminalStore } from "../store/useTerminalStore.js";

export function IndicatorsModal() {
  const open = useTerminalStore((s) => s.modals.indicators);
  const setModal = useTerminalStore((s) => s.setModal);
  const activeIndicators = useTerminalStore((s) => s.activeIndicators);
  const toggleIndicator = useTerminalStore((s) => s.toggleIndicator);
  const maxIndicators = useTerminalStore(
    (s) => s.entitlements.entitlements.max_indicators_per_chart
  );

  const [search, setSearch] = useState("");
  const q = search.trim().toLowerCase();
  const filtered = INDICATOR_CATALOG.filter(
    (ind) =>
      !q ||
      ind.name.toLowerCase().includes(q) ||
      ind.shortLabel.toLowerCase().includes(q) ||
      ind.category.toLowerCase().includes(q)
  );

  const capLabel = maxIndicators < 0 ? "Unlimited · Zero Cap" : `Cap: ${activeIndicators.length} / ${maxIndicators}`;

  return (
    <Modal
      open={open}
      onClose={() => setModal("indicators", false)}
      title={`Technical Indicators (${INDICATOR_CATALOG.length} Built-in · ${capLabel})`}
      maxWidthClass="max-w-[580px]"
    >
      <div className="space-y-3">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search EMA, Supertrend, Ichimoku, VPVR, RSI, MACD, ADX…"
          className="w-full rounded-lg border border-white/15 bg-[#0B0E14] px-3 py-2 text-sm text-[#F1F5F9] focus:border-[#3B82F6] focus:outline-none"
        />

        <div className="space-y-1.5">
          {filtered.map((ind) => {
            const active = activeIndicators.includes(ind.id);
            return (
              <button
                key={ind.id}
                type="button"
                aria-pressed={active}
                onClick={() => toggleIndicator(ind.id)}
                className={`flex w-full cursor-pointer items-center justify-between rounded-lg border px-3 py-2 text-left transition-colors ${
                  active
                    ? "border-[#3B82F6] bg-[#3B82F6]/15"
                    : "border-white/10 bg-[#171C28] hover:border-white/25"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: ind.color }}
                  />
                  <div>
                    <div className="text-[13px] font-semibold text-[#F1F5F9]">{ind.name}</div>
                    <div className="text-[11px] text-[#94A3B8]">
                      {ind.category} · {ind.placement === "overlay" ? "Price Overlay" : "Sub-Pane"} —{" "}
                      {ind.description}
                    </div>
                  </div>
                </div>
                <span
                  className={`vc-mono rounded px-2 py-0.5 text-[11px] font-bold ${
                    active ? "bg-[#3B82F6] text-white" : "bg-[#11151E] text-[#94A3B8]"
                  }`}
                >
                  {active ? "ACTIVE" : "ADD"}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </Modal>
  );
}
