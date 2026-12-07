import { useTerminalStore } from "../store/useTerminalStore.js";

export function StatusBar() {
  const {
    liveStreamEnabled,
    binanceWsEnabled,
    entitlements,
    presetMode,
    activeUserId,
    setActiveUserId
  } = useTerminalStore();

  const indCap =
    entitlements.entitlements.max_indicators_per_chart < 0
      ? "∞"
      : String(entitlements.entitlements.max_indicators_per_chart);
  const replayMin = entitlements.entitlements.bar_replay_min_timeframe;

  return (
    <footer className="vc-mono flex h-[26px] items-center justify-between gap-2 border-t border-white/10 bg-[#11151E] px-3 text-[10.5px] text-[#94A3B8]">
      <div className="flex items-center gap-2">
        <span
          className={`inline-block h-2 w-2 rounded-full ${
            liveStreamEnabled ? "bg-[#10B981]" : "bg-[#F59E0B]"
          }`}
        />
        <span>
          {binanceWsEnabled ? "Binance WS" : "Zero-Re-Render Canvas Engine"} · Lightweight Charts v5
          · 60–120 FPS
        </span>
      </div>

      <div className="flex items-center gap-2">
        <label className="hidden items-center gap-1 sm:flex">
          <span className="text-[#64748B]">Profile:</span>
          <select
            aria-label="Simulated active user"
            value={activeUserId}
            onChange={(e) => setActiveUserId(e.target.value)}
            className="rounded border border-white/10 bg-[#0B0E14] px-1 py-0 text-[10px] text-[#CBD5E1]"
          >
            <option value="u1">Raka (VIP Elite)</option>
            <option value="u2">Nadia (Pro + Beta)</option>
            <option value="u3">Dimas (Free Tier)</option>
            <option value="u6">Bima (Abuse Cap)</option>
          </select>
        </label>
        <span className="truncate">
          Mode: {presetMode.toUpperCase()} · Plan: {entitlements.effectivePlan.toUpperCase()} (
          {entitlements.grantType}) · Ind: {indCap} · Replay: {replayMin}+
        </span>
      </div>
    </footer>
  );
}
