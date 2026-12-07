import type { Candle } from "@velochart/indicators-wasm";

declare global {
  interface Window {
    __TAURI_INTERNALS__?: {
      invoke?: <T = unknown>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
    };
  }
}

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && Boolean(window.__TAURI_INTERNALS__?.invoke);
}

async function tauriInvoke<T>(cmd: string, args: Record<string, unknown>): Promise<T | null> {
  const fn = typeof window !== "undefined" ? window.__TAURI_INTERNALS__?.invoke : undefined;
  if (!fn) return null;
  return fn<T>(cmd, args);
}

export async function detachChartToMonitor(
  symbol: string,
  timeframe: string
): Promise<{ mode: "tauri" | "browser_popup"; label: string }> {
  if (isTauriRuntime()) {
    const label = await tauriInvoke<string>("detach_chart_window", { symbol, timeframe });
    return { mode: "tauri", label: label ?? `chart-${symbol.toLowerCase()}` };
  }
  const url = `${window.location.origin}${window.location.pathname}?symbol=${encodeURIComponent(
    symbol
  )}&tf=${encodeURIComponent(timeframe)}&detached=1`;
  window.open(url, `velochart_${symbol}`, "width=1020,height=660,menubar=no,toolbar=no");
  return { mode: "browser_popup", label: `velochart_${symbol}` };
}

export async function downloadOfflineReplayPack(
  symbol: string,
  timeframe: string,
  candles: readonly Candle[]
): Promise<{ mode: "sqlite" | "local_storage"; count: number }> {
  if (isTauriRuntime()) {
    const count = await tauriInvoke<number>("cache_candles", {
      symbol,
      timeframe,
      candles
    });
    return { mode: "sqlite", count: count ?? candles.length };
  }
  try {
    localStorage.setItem(
      `velochart_offline_${symbol}_${timeframe}`,
      JSON.stringify(candles.slice(-2000))
    );
  } catch {
    // ignore storage quota errors
  }
  return { mode: "local_storage", count: candles.length };
}
