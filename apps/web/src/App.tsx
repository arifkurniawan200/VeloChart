import {
  EntitlementProvider,
  resolveUserEntitlements,
  type FeatureOverrideRecord,
  type PlanFeatureMatrix,
  type PlanId,
  type UserDiscountRecord,
  type UserSubscriptionRecord
} from "@velochart/entitlements";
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

const LOCAL_CONTROL_PLANE_KEY = "velochart_local_control_plane_v1";
const SYNC_CHANNEL_NAME = "velochart-entitlement-sync";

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

  // Sync user entitlements from Core API (when configured) or live same-origin Admin Edge Sync
  useEffect(() => {
    let active = true;

    const syncFromLocalControlPlane = () => {
      if (!active) return;
      try {
        const raw = localStorage.getItem(LOCAL_CONTROL_PLANE_KEY);
        if (!raw) return;
        const saved = JSON.parse(raw) as {
          presetMode?: "launch" | "monetization";
          matrix?: PlanFeatureMatrix;
          users?: Array<{
            id: string;
            plan: PlanId;
            vip: boolean;
            vipTier: PlanId;
            trialTier?: PlanId | null;
            trialExpiresAt?: string | null;
            discountPct?: number;
            overrides?: FeatureOverrideRecord[];
          }>;
        };
        if (!saved.matrix || !saved.users) return;
        const matched = saved.users.find((u) => u.id === activeUserId);
        if (!matched) return;

        const subscriptions: UserSubscriptionRecord[] = [];
        if (matched.vip) {
          subscriptions.push({ planId: matched.vipTier, grantType: "comped", status: "active" });
        }
        if (matched.plan !== "free") {
          subscriptions.push({ planId: matched.plan, grantType: "paid", status: "active" });
        }
        if (matched.trialTier) {
          subscriptions.push({
            planId: matched.trialTier,
            grantType: "trial",
            status: "active",
            expiresAt: matched.trialExpiresAt ?? undefined
          });
        }
        const discount: UserDiscountRecord | null =
          (matched.discountPct ?? 0) > 0
            ? { discountType: "percent", discountValue: matched.discountPct ?? 0, isActive: true }
            : null;

        const resolved = resolveUserEntitlements({
          userId: matched.id,
          matrix: saved.matrix,
          subscriptions,
          overrides: matched.overrides ?? [],
          discount
        });
        setEntitlementsState(resolved, saved.presetMode ?? "launch");
      } catch {
        // ignore invalid localStorage data
      }
    };

    const fetchEntitlements = async () => {
      if (!CORE_API_URL) {
        syncFromLocalControlPlane();
        return;
      }
      try {
        const res = await fetch(`${CORE_API_URL}/api/entitlements/${activeUserId}`);
        if (!res.ok || !active) return;
        const data = await res.json();
        setEntitlementsState(data, data.presetMode ?? "launch");
      } catch {
        syncFromLocalControlPlane();
      }
    };

    void fetchEntitlements();

    let sse: EventSource | null = null;
    if (CORE_API_URL && typeof EventSource !== "undefined") {
      try {
        sse = new EventSource(`${CORE_API_URL}/api/entitlements/stream`);
        sse.addEventListener("matrix.published", () => void fetchEntitlements());
        sse.addEventListener("entitlement.updated", () => void fetchEntitlements());
      } catch {
        // ignore if core-api is offline
      }
    }

    let bc: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== "undefined") {
      try {
        bc = new BroadcastChannel(SYNC_CHANNEL_NAME);
        bc.onmessage = () => syncFromLocalControlPlane();
      } catch {
        // ignore if unsupported
      }
    }

    const onStorage = (e: StorageEvent) => {
      if (e.key === LOCAL_CONTROL_PLANE_KEY) syncFromLocalControlPlane();
    };
    window.addEventListener("storage", onStorage);

    return () => {
      active = false;
      sse?.close();
      bc?.close();
      window.removeEventListener("storage", onStorage);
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
