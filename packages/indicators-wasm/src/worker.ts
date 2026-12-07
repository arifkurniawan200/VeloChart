import { computeIndicator } from "./indicators.js";
import { aggregateTimeframe } from "./transforms.js";
import type { Candle, IndicatorId } from "./types.js";
import { runVeloScriptBacktest } from "./veloscript.js";

export type WorkerRequest =
  | { id: string; type: "COMPUTE_INDICATORS"; candles: Candle[]; indicatorIds: IndicatorId[] }
  | { id: string; type: "AGGREGATE_TF"; candles: Candle[]; targetMinutes: number }
  | { id: string; type: "RUN_VELOSCRIPT"; candles: Candle[]; code: string; initialCapital?: number };

export function handleWorkerMessage(req: WorkerRequest) {
  switch (req.type) {
    case "COMPUTE_INDICATORS":
      return {
        id: req.id,
        type: "INDICATORS_RESULT",
        results: req.indicatorIds.map((indId) => computeIndicator(indId, req.candles))
      };
    case "AGGREGATE_TF":
      return {
        id: req.id,
        type: "AGGREGATE_RESULT",
        candles: aggregateTimeframe(req.candles, req.targetMinutes)
      };
    case "RUN_VELOSCRIPT":
      return {
        id: req.id,
        type: "VELOSCRIPT_RESULT",
        result: runVeloScriptBacktest(req.candles, req.code, req.initialCapital)
      };
  }
}

if (typeof self !== "undefined" && typeof (self as unknown as Worker).postMessage === "function") {
  self.onmessage = (event: MessageEvent<WorkerRequest>) => {
    const response = handleWorkerMessage(event.data);
    (self as unknown as Worker).postMessage(response);
  };
}
