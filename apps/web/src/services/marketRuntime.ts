import { MarketFeedManager, MultiChartSyncBus } from "@velochart/chart-core";

export const CORE_API_URL = (
  import.meta.env.VITE_CORE_API_URL || "http://localhost:4000"
).replace(/\/+$/, "");

export const ADMIN_APP_URL = (
  import.meta.env.VITE_ADMIN_URL || "http://localhost:5174"
).replace(/\/+$/, "");

export const marketFeed = new MarketFeedManager();
export const chartSyncBus = new MultiChartSyncBus();

type SnapshotFn = () => string | null;
const snapshotHandlers = new Map<number, SnapshotFn>();

export function registerPaneSnapshot(paneIndex: number, fn: SnapshotFn): () => void {
  snapshotHandlers.set(paneIndex, fn);
  return () => snapshotHandlers.delete(paneIndex);
}

export function capturePaneSnapshot(paneIndex: number): string | null {
  return snapshotHandlers.get(paneIndex)?.() ?? null;
}
