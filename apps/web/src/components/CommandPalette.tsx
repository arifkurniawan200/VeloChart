import { SYMBOL_CATALOG } from "@velochart/chart-core";
import { Modal } from "@velochart/ui";
import { useEffect, useRef, useState } from "react";
import { useTerminalStore } from "../store/useTerminalStore.js";

export function CommandPalette() {
  const open = useTerminalStore((s) => s.modals.commandPalette);
  const setModal = useTerminalStore((s) => s.setModal);
  const setSymbolForFocusedPane = useTerminalStore((s) => s.setSymbolForFocusedPane);
  const setTimeframeForFocusedPane = useTerminalStore((s) => s.setTimeframeForFocusedPane);
  const setLayout = useTerminalStore((s) => s.setLayout);
  const toggleReplay = useTerminalStore((s) => s.toggleReplay);

  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setModal("commandPalette", true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setModal]);

  useEffect(() => {
    if (open) {
      setQuery("");
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const q = query.trim().toLowerCase();
  const symMatches = SYMBOL_CATALOG.filter(
    (s) =>
      !q ||
      s.symbol.toLowerCase().includes(q) ||
      s.name.toLowerCase().includes(q) ||
      s.market.toLowerCase().includes(q)
  );

  const quickActions = [
    { label: "Timeframe: 3m (Custom)", run: () => setTimeframeForFocusedPane("3m") },
    { label: "Timeframe: 45m (Custom)", run: () => setTimeframeForFocusedPane("45m") },
    { label: "Layout: 2×2 Multi-Chart", run: () => setLayout("2x2") },
    { label: "Toggle Intraday Bar Replay", run: () => toggleReplay() },
    { label: "Open VeloScript IDE & Backtester", run: () => setModal("veloscript", true) }
  ].filter((a) => !q || a.label.toLowerCase().includes(q));

  return (
    <Modal open={open} onClose={() => setModal("commandPalette", false)}>
      <div className="space-y-3">
        <input
          ref={inputRef}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search Crypto, Forex, IDX (BBCA.JK), US Stocks, or Action…"
          className="w-full rounded-lg border border-white/15 bg-[#0B0E14] px-3 py-2.5 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:border-[#3B82F6] focus:outline-none"
        />

        <div className="space-y-1">
          <div className="vc-mono text-[10px] uppercase text-[#64748B]">Symbols</div>
          {symMatches.slice(0, 8).map((s) => (
            <button
              key={s.symbol}
              type="button"
              onClick={() => {
                setSymbolForFocusedPane(s.symbol);
                setModal("commandPalette", false);
              }}
              className="flex w-full cursor-pointer items-center justify-between rounded-lg border border-white/10 bg-[#171C28] px-3 py-2 text-left hover:border-[#3B82F6]"
            >
              <span>
                <strong className="text-[#F1F5F9]">{s.symbol}</strong>{" "}
                <span className="text-xs text-[#94A3B8]">{s.name}</span>
              </span>
              <span className="vc-mono text-[11px] text-blue-300">
                {s.market} · {s.feedLabel}
              </span>
            </button>
          ))}
        </div>

        {quickActions.length > 0 ? (
          <div className="space-y-1">
            <div className="vc-mono text-[10px] uppercase text-[#64748B]">Quick Actions</div>
            {quickActions.map((a) => (
              <button
                key={a.label}
                type="button"
                onClick={() => {
                  setModal("commandPalette", false);
                  a.run();
                }}
                className="flex w-full cursor-pointer items-center justify-between rounded-lg border border-white/10 bg-[#171C28] px-3 py-2 text-left text-xs font-semibold text-[#CBD5E1] hover:border-[#3B82F6]"
              >
                <span>{a.label}</span>
                <span className="vc-mono text-[10px] text-[#64748B]">ACTION</span>
              </button>
            ))}
          </div>
        ) : null}
      </div>
    </Modal>
  );
}
