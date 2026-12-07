import { layoutPaneCount, useTerminalStore, type GridLayout } from "../store/useTerminalStore.js";
import { ChartPane } from "./ChartPane.js";

const GRID_CLASS: Record<GridLayout, string> = {
  "1x1": "grid-cols-1 grid-rows-1",
  "2x1": "grid-cols-2 grid-rows-1",
  "1x2": "grid-cols-1 grid-rows-2",
  "2x2": "grid-cols-2 grid-rows-2",
  "3x2": "grid-cols-3 grid-rows-2",
  "4x2": "grid-cols-4 grid-rows-2"
};

export function ChartGrid() {
  const layout = useTerminalStore((s) => s.layout);
  const count = layoutPaneCount(layout);

  return (
    <div className={`grid min-h-0 flex-1 gap-[2px] bg-white/10 ${GRID_CLASS[layout]}`}>
      {Array.from({ length: count }, (_, idx) => (
        <ChartPane key={idx} paneIndex={idx} />
      ))}
    </div>
  );
}
