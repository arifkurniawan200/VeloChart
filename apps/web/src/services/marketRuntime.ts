import { MarketFeedManager, MultiChartSyncBus } from "@velochart/chart-core";

const rawCoreApiUrl = import.meta.env.VITE_CORE_API_URL;
export const CORE_API_URL = (
  rawCoreApiUrl !== undefined ? rawCoreApiUrl : import.meta.env.DEV ? "http://localhost:4000" : ""
).replace(/\/+$/, "");

export const ADMIN_APP_URL =
  import.meta.env.VITE_ADMIN_URL || (import.meta.env.DEV ? "http://localhost:5174" : "./admin/");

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
