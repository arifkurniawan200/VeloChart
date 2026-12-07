import { EntitlementProvider } from "@velochart/entitlements";
import { Toast } from "@velochart/ui";
import { useEffect } from "react";
import { AlertModal } from "./components/AlertModal.js";
import { ChartGrid } from "./components/ChartGrid.js";
import { CommandPalette } from "./components/CommandPalette.js";
import { DrawingRail } from "./components/DrawingRail.js";
import { IndicatorsModal } from "./components/IndicatorsModal.js";
import { ReplayPaperBar } from "./components/ReplayPaperBar.js";
import { RightRail } from "./components/RightRail.js";
import { StatusBar } from "./components/StatusBar.js";
import { TopToolbar } from "./components/TopToolbar.js";
import { UpgradePaywallModal } from "./components/UpgradePaywallModal.js";
import { VeloScriptModal } from "./components/VeloScriptModal.js";
import { CORE_API_URL, capturePaneSnapshot, marketFeed } from "./services/marketRuntime.js";
import { useTerminalStore } from "./store/useTerminalStore.js";

export function App() {
  const activeUserId = useTerminalStore((s) => s.activeUserId);
  const entitlements = useTerminalStore((s) => s.entitlements);
  const binanceWsEnabled = useTerminalStore((s) => s.binanceWsEnabled);
  const toastMessage = useTerminalStore((s) => s.toastMessage);
  const setEntitlementsState = useTerminalStore((s) => s.setEntitlementsState);

  useEffect(() => {
    useTerminalStore.getState().hydrateFromShareHash();
    marketFeed.startSimulator(450);
    return () => marketFeed.stopSimulator();
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "s") {
        e.preventDefault();
        const st = useTerminalStore.getState();
        const dataUrl = capturePaneSnapshot(st.focusedPane);
        if (!dataUrl) return;
        const sym = st.paneSymbols[st.focusedPane] ?? "BTCUSDT";
        const tf = st.paneTimeframes[st.focusedPane] ?? "15m";
        const a = document.createElement("a");
        a.href = dataUrl;
        a.download = `velochart-${sym}-${tf}.png`;
        a.click();
        st.showToast(`Exported branded snapshot (${sym} · ${tf})`);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    marketFeed.setBinanceLiveEnabled(binanceWsEnabled);
  }, [binanceWsEnabled]);

  // Sync user entitlements from Core API + subscribe to live <2s SSE invalidation
  useEffect(() => {
    let active = true;
    const fetchEntitlements = async () => {
      try {
        const res = await fetch(`${CORE_API_URL}/api/entitlements/${activeUserId}`);
        if (!res.ok || !active) return;
        const data = await res.json();
        setEntitlementsState(data, data.presetMode ?? "launch");
      } catch {
        // Standalone mode: retain local Launch Mode entitlements seamlessly
      }
    };

    void fetchEntitlements();

    let sse: EventSource | null = null;
    if (typeof EventSource !== "undefined") {
      try {
        sse = new EventSource(`${CORE_API_URL}/api/entitlements/stream`);
        sse.addEventListener("matrix.published", () => void fetchEntitlements());
        sse.addEventListener("entitlement.updated", () => void fetchEntitlements());
      } catch {
        // ignore if core-api is offline
      }
    }

    return () => {
      active = false;
      sse?.close();
    };
  }, [activeUserId, setEntitlementsState]);

  return (
    <EntitlementProvider value={entitlements}>
      <div className="grid h-screen min-h-[600px] grid-rows-[46px_minmax(0,1fr)_26px] bg-[#0B0E14] text-[#F1F5F9]">
        <TopToolbar />

        <div className="flex min-h-0 min-w-0 max-lg:flex-col">
          <div className="flex min-h-0 min-w-0 flex-1">
            <DrawingRail />
            <main className="flex min-h-0 min-w-0 flex-1 flex-col bg-[#0B0E14]">
              <ChartGrid />
              <ReplayPaperBar />
            </main>
          </div>
          <RightRail />
        </div>

        <StatusBar />

        <CommandPalette />
        <IndicatorsModal />
        <VeloScriptModal />
        <AlertModal />
        <UpgradePaywallModal />
        <Toast message={toastMessage} visible={Boolean(toastMessage)} />
      </div>
    </EntitlementProvider>
  );
}
