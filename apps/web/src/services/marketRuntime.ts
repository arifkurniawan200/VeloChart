import { MarketFeedManager, MultiChartSyncBus } from "@velochart/chart-core";

export const CORE_API_URL =
  import.meta.env.VITE_CORE_API_URL || "http://localhost:4000";

export const ADMIN_APP_URL =
  import.meta.env.VITE_ADMIN_URL || "http://localhost:5174";

export const marketFeed = new MarketFeedManager();
export const chartSyncBus = new MultiChartSyncBus();
