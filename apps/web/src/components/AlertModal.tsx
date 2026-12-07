import { Modal } from "@velochart/ui";
import { useState } from "react";
import { useTerminalStore } from "../store/useTerminalStore.js";

export function AlertModal() {
  const open = useTerminalStore((s) => s.modals.alert);
  const setModal = useTerminalStore((s) => s.setModal);
  const focusedPane = useTerminalStore((s) => s.focusedPane);
  const paneSymbols = useTerminalStore((s) => s.paneSymbols);
  const paneTimeframes = useTerminalStore((s) => s.paneTimeframes);
  const addAlert = useTerminalStore((s) => s.addAlert);

  const sym = paneSymbols[focusedPane] ?? "BTCUSDT";
  const tf = paneTimeframes[focusedPane] ?? "15m";

  const [condition, setCondition] = useState("Price Crossing Up");
  const [target, setTarget] = useState("98500");
  const [channel, setChannel] = useState("Desktop + Telegram Bot");

  const handleSave = () => {
    addAlert({
      symbol: sym,
      timeframe: tf,
      condition: `${condition} ${target}`.trim(),
      channel
    });
    setModal("alert", false);
  };

  return (
    <Modal
      open={open}
      onClose={() => setModal("alert", false)}
      title={`Create Price / Indicator Alert · ${sym}`}
    >
      <div className="space-y-3 text-xs">
        <div>
          <label className="mb-1 block text-[#94A3B8]">Condition</label>
          <select
            value={condition}
            onChange={(e) => setCondition(e.target.value)}
            className="w-full rounded-lg border border-white/15 bg-[#0B0E14] px-3 py-2 text-sm text-[#F1F5F9]"
          >
            <option value="Price Crossing Up">Price Crossing Up</option>
            <option value="Price Crossing Down">Price Crossing Down</option>
            <option value="EMA 20 / 50 Golden Cross">EMA 20 / EMA 50 Golden Cross</option>
            <option value="RSI(14) Oversold <">RSI(14) Oversold &lt; 30</option>
            <option value="Trendline Crossing">Trendline / Box Crossing</option>
          </select>
        </div>

        <div>
          <label className="mb-1 block text-[#94A3B8]">Target Value</label>
          <input
            type="text"
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            className="vc-mono w-full rounded-lg border border-white/15 bg-[#0B0E14] px-3 py-2 text-sm text-[#F1F5F9]"
          />
        </div>

        <div>
          <label className="mb-1 block text-[#94A3B8]">Delivery / Webhook Channel</label>
          <select
            value={channel}
            onChange={(e) => setChannel(e.target.value)}
            className="w-full rounded-lg border border-white/15 bg-[#0B0E14] px-3 py-2 text-sm text-[#F1F5F9]"
          >
            <option value="Desktop + Telegram Bot">Desktop + Telegram Bot</option>
            <option value="Discord Webhook">Discord Webhook</option>
            <option value="Custom Bot JSON Webhook">Custom Bot JSON Webhook</option>
            <option value="Browser / OS Push Only">Browser / OS Push Only</option>
          </select>
        </div>

        <button
          type="button"
          onClick={handleSave}
          className="mt-2 w-full cursor-pointer rounded-lg bg-[#10B981] py-2.5 text-sm font-bold text-[#052e16] hover:brightness-110"
        >
          Save Alert Rule
        </button>
      </div>
    </Modal>
  );
}
