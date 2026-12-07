import type { Candle } from "@velochart/indicators-wasm";
import { formatSymbolPrice } from "./symbols.js";

export type DrawingToolType =
  | "crosshair"
  | "trendline"
  | "ray"
  | "extended"
  | "hline"
  | "vline"
  | "channel"
  | "fib"
  | "rect"
  | "long_rr"
  | "short_rr"
  | "ruler"
  | "callout";

export interface DrawingPoint {
  time: number;
  price: number;
}

export interface RrConfig {
  accountSize: number;
  riskPct: number;
  slPrice: number;
  tpPrice: number;
  isIdxStock?: boolean;
}

export interface PositionSizeResult {
  riskAmount: number;
  rewardAmount: number;
  rrRatio: number;
  units: number;
  idxLots: number;
}

export function calculatePositionSize(params: {
  entryPrice: number;
  slPrice: number;
  tpPrice: number;
  accountSize: number;
  riskPct: number;
  isIdxStock?: boolean;
}): PositionSizeResult {
  const riskAmount = Math.max(0, (params.accountSize * params.riskPct) / 100);
  const slDist = Math.abs(params.entryPrice - params.slPrice);
  const tpDist = Math.abs(params.tpPrice - params.entryPrice);
  const rrRatio = slDist > 0 ? tpDist / slDist : 0;
  const rewardAmount = riskAmount * rrRatio;
  const units = slDist > 0 ? riskAmount / slDist : 0;
  const idxLots = params.isIdxStock ? Math.max(1, Math.floor(units / 100)) : 0;
  return { riskAmount, rewardAmount, rrRatio, units, idxLots };
}

export interface DrawingObject {
  id: string;
  symbol: string;
  type: Exclude<DrawingToolType, "crosshair">;
  label: string;
  color: string;
  visible: boolean;
  locked: boolean;
  p1: DrawingPoint;
  p2?: DrawingPoint;
  text?: string;
  rrConfig?: RrConfig;
}

export interface CoordinateConverter {
  timeToX: (time: number) => number | null;
  priceToY: (price: number) => number | null;
}

export function snapPriceToCandleMagnet(price: number, candle: Candle | undefined): number {
  if (!candle) return price;
  const levels = [candle.open, candle.high, candle.low, candle.close];
  let best = levels[0];
  let minDiff = Math.abs(price - best);
  for (let i = 1; i < levels.length; i++) {
    const diff = Math.abs(price - levels[i]);
    if (diff < minDiff) {
      minDiff = diff;
      best = levels[i];
    }
  }
  return best;
}

export function renderDrawingsOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  symbol: string,
  drawings: readonly DrawingObject[],
  converter: CoordinateConverter,
  pendingPoint?: { type: Exclude<DrawingToolType, "crosshair">; p1: DrawingPoint; hover?: DrawingPoint } | null
): void {
  ctx.clearRect(0, 0, width, height);

  const renderList: DrawingObject[] = [...drawings];
  if (pendingPoint && pendingPoint.hover) {
    renderList.push({
      id: "__pending__",
      symbol,
      type: pendingPoint.type,
      label: "Draft",
      color: "#60A5FA",
      visible: true,
      locked: false,
      p1: pendingPoint.p1,
      p2: pendingPoint.hover
    });
  }

  for (const d of renderList) {
    if (!d.visible) continue;
    const x1 = converter.timeToX(d.p1.time);
    const y1 = converter.priceToY(d.p1.price);
    if (y1 === null && d.type !== "vline") continue;

    ctx.save();
    ctx.strokeStyle = d.color;
    ctx.fillStyle = d.color;
    ctx.lineWidth = 1.6;
    ctx.font = "11px JetBrains Mono, monospace";

    if (d.type === "hline" && y1 !== null) {
      ctx.beginPath();
      ctx.moveTo(0, y1);
      ctx.lineTo(width, y1);
      ctx.stroke();
      ctx.fillStyle = "rgba(59, 130, 246, 0.9)";
      ctx.fillRect(8, y1 - 18, 92, 16);
      ctx.fillStyle = "#F1F5F9";
      ctx.fillText(formatSymbolPrice(symbol, d.p1.price), 12, y1 - 6);
    } else if (d.type === "vline" && x1 !== null) {
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(x1, 0);
      ctx.lineTo(x1, height);
      ctx.stroke();
    } else if (d.type === "callout" && x1 !== null && y1 !== null) {
      const txt = d.text || "Note";
      const boxW = Math.max(76, txt.length * 7 + 16);
      ctx.fillStyle = "rgba(23, 28, 40, 0.92)";
      ctx.strokeStyle = d.color;
      ctx.fillRect(x1, y1 - 24, boxW, 22);
      ctx.strokeRect(x1, y1 - 24, boxW, 22);
      ctx.fillStyle = "#F1F5F9";
      ctx.fillText(txt, x1 + 8, y1 - 9);
    } else if ((d.type === "long_rr" || d.type === "short_rr") && x1 !== null && y1 !== null) {
      const isLong = d.type === "long_rr";
      const boxW = 164;
      let tpTop = isLong ? y1 - 60 : y1;
      let tpHeight = 60;
      let slTop = isLong ? y1 : y1 - 30;
      let slHeight = 30;
      let headerLine = `${isLong ? "LONG" : "SHORT"} R:R 2.0`;
      let sizeLine = "Risk $50 · Size Auto";

      if (d.rrConfig) {
        const tpY = converter.priceToY(d.rrConfig.tpPrice);
        const slY = converter.priceToY(d.rrConfig.slPrice);
        if (tpY !== null && slY !== null) {
          tpTop = Math.min(y1, tpY);
          tpHeight = Math.max(18, Math.abs(tpY - y1));
          slTop = Math.min(y1, slY);
          slHeight = Math.max(16, Math.abs(slY - y1));
        }
        const pos = calculatePositionSize({
          entryPrice: d.p1.price,
          slPrice: d.rrConfig.slPrice,
          tpPrice: d.rrConfig.tpPrice,
          accountSize: d.rrConfig.accountSize,
          riskPct: d.rrConfig.riskPct,
          isIdxStock: d.rrConfig.isIdxStock
        });
        headerLine = `${isLong ? "LONG" : "SHORT"} R:R ${pos.rrRatio.toFixed(1)} · +$${pos.rewardAmount.toFixed(0)}`;
        sizeLine = d.rrConfig.isIdxStock
          ? `Risk $${pos.riskAmount.toFixed(0)} · ${pos.idxLots} lot`
          : `Risk $${pos.riskAmount.toFixed(0)} · ${pos.units.toFixed(3)} qty`;
      }

      ctx.fillStyle = "rgba(16, 185, 129, 0.18)";
      ctx.fillRect(x1, tpTop, boxW, tpHeight);
      ctx.fillStyle = "rgba(239, 68, 68, 0.18)";
      ctx.fillRect(x1, slTop, boxW, slHeight);
      ctx.strokeStyle = "#10B981";
      ctx.strokeRect(x1, tpTop, boxW, tpHeight);
      ctx.strokeStyle = "#EF4444";
      ctx.strokeRect(x1, slTop, boxW, slHeight);
      ctx.fillStyle = "#E2E8F0";
      ctx.fillText(headerLine, x1 + 6, tpTop + 14);
      ctx.fillStyle = "#FCA5A5";
      ctx.fillText(sizeLine, x1 + 6, slTop + Math.min(slHeight - 4, 14));
    } else if (d.p2 && x1 !== null && y1 !== null) {
      const x2 = converter.timeToX(d.p2.time);
      const y2 = converter.priceToY(d.p2.price);
      if (x2 === null || y2 === null) {
        ctx.restore();
        continue;
      }

      if (d.type === "trendline") {
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      } else if (d.type === "ray" || d.type === "extended") {
        const dx = x2 - x1;
        const dy = y2 - y1;
        const scale = Math.abs(dx) < 0.001 ? 1 : width / Math.abs(dx) + 2;
        const startX = d.type === "extended" ? x1 - dx * scale : x1;
        const startY = d.type === "extended" ? y1 - dy * scale : y1;
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.lineTo(x1 + dx * scale, y1 + dy * scale);
        ctx.stroke();
      } else if (d.type === "channel") {
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        const offset = 36;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(x1, y1 - offset);
        ctx.lineTo(x2, y2 - offset);
        ctx.stroke();
        ctx.fillStyle = "rgba(59, 130, 246, 0.08)";
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.lineTo(x2, y2 - offset);
        ctx.lineTo(x1, y1 - offset);
        ctx.closePath();
        ctx.fill();
      } else if (d.type === "rect") {
        const rx = Math.min(x1, x2);
        const ry = Math.min(y1, y2);
        const rw = Math.abs(x2 - x1);
        const rh = Math.abs(y2 - y1);
        ctx.fillStyle = "rgba(59, 130, 246, 0.14)";
        ctx.fillRect(rx, ry, rw, rh);
        ctx.strokeRect(rx, ry, rw, rh);
      } else if (d.type === "fib") {
        const levels = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
        const xL = Math.min(x1, x2);
        const xR = Math.max(x1, x2);
        for (const lvl of levels) {
          const p = d.p1.price + (d.p2.price - d.p1.price) * lvl;
          const ly = converter.priceToY(p);
          if (ly === null) continue;
          ctx.strokeStyle = lvl === 0.618 || lvl === 0.5 ? "#F59E0B" : "rgba(56, 189, 248, 0.75)";
          ctx.beginPath();
          ctx.moveTo(xL, ly);
          ctx.lineTo(xR, ly);
          ctx.stroke();
          ctx.fillStyle = "#93C5FD";
          ctx.fillText(`${lvl.toFixed(3)} (${formatSymbolPrice(symbol, p)})`, xL + 6, ly - 3);
        }
      } else if (d.type === "ruler") {
        const rx = Math.min(x1, x2);
        const ry = Math.min(y1, y2);
        const rw = Math.abs(x2 - x1);
        const rh = Math.abs(y2 - y1);
        const pct = ((d.p2.price - d.p1.price) / d.p1.price) * 100;
        const isUp = pct >= 0;
        ctx.fillStyle = isUp ? "rgba(16, 185, 129, 0.16)" : "rgba(239, 68, 68, 0.16)";
        ctx.strokeStyle = isUp ? "#10B981" : "#EF4444";
        ctx.fillRect(rx, ry, rw, rh);
        ctx.strokeRect(rx, ry, rw, rh);
        ctx.fillStyle = "#F1F5F9";
        ctx.fillText(`${pct >= 0 ? "+" : ""}${pct.toFixed(2)}%`, rx + 6, ry + 15);
      }
    }

    ctx.restore();
  }
}
