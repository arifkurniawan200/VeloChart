export interface SyncOptions {
  syncCrosshair: boolean;
  syncSymbol: boolean;
  syncInterval: boolean;
  syncDrawings: boolean;
}

export type CrosshairSyncEvent = {
  sourcePane: number;
  time: number | null;
  price?: number | null;
};

export type CrosshairListener = (ev: CrosshairSyncEvent) => void;

export class MultiChartSyncBus {
  private readonly listeners = new Set<CrosshairListener>();
  private broadcasting = false;

  subscribeCrosshair(listener: CrosshairListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  emitCrosshair(ev: CrosshairSyncEvent): void {
    if (this.broadcasting) return;
    this.broadcasting = true;
    try {
      for (const listener of this.listeners) {
        listener(ev);
      }
    } finally {
      this.broadcasting = false;
    }
  }
}
