import { Badge, Modal } from "@velochart/ui";
import { CheckCircle2, Send } from "lucide-react";
import { useState } from "react";
import { CORE_API_URL } from "../services/marketRuntime.js";
import { useTerminalStore } from "../store/useTerminalStore.js";

type BotTemplateId =
  | "3commas"
  | "cornix"
  | "telegram_vip"
  | "discord"
  | "standard_json"
  | "browser_only";

const TEMPLATE_META: Record<BotTemplateId, { label: string; channelName: string; defaultUrl: string }> = {
  "3commas": {
    label: "3Commas Bot",
    channelName: "3Commas Webhook Bot",
    defaultUrl: "https://app.3commas.io/trade_signal/trading_view"
  },
  cornix: {
    label: "Cornix Signal",
    channelName: "Cornix Auto-Trade",
    defaultUrl: "https://api.cornix.io/webhooks/velochart"
  },
  telegram_vip: {
    label: "Telegram VIP",
    channelName: "Telegram VIP Channel",
    defaultUrl: "https://api.telegram.org/bot<TOKEN>/sendMessage"
  },
  discord: {
    label: "Discord Embed",
    channelName: "Discord Embed Webhook",
    defaultUrl: "https://discord.com/api/webhooks/velochart-signals"
  },
  standard_json: {
    label: "Standard JSON",
    channelName: "Custom Bot JSON Webhook",
    defaultUrl: "https://bot.example.com/webhook"
  },
  browser_only: {
    label: "Browser / OS Push",
    channelName: "Browser / OS Push Only",
    defaultUrl: ""
  }
};

function buildLocalPreview(
  symbol: string,
  price: number,
  condition: string,
  template: BotTemplateId,
  slPct: number,
  tpPct: number,
  webhookUrl: string
): unknown {
  const slPrice = Number((price * (1 - slPct / 100)).toFixed(2));
  const tpPrice = Number((price * (1 + tpPct / 100)).toFixed(2));

  if (template === "3commas") {
    return {
      action: "start_deal",
      pair: symbol,
      signal_price: price,
      take_profit_pct: tpPct,
      stop_loss_pct: slPct,
      comment: `VeloChart: ${condition}`
    };
  }
  if (template === "cornix") {
    return {
      signal_type: "LONG",
      symbol,
      entry_zone: [price],
      take_profits: [tpPrice],
      stop_loss: slPrice,
      source: "VeloChart Alert Worker"
    };
  }
  if (template === "telegram_vip") {
    return {
      parse_mode: "Markdown",
      text: `🚀 *VIP SIGNAL · ${symbol}*\n*Trigger:* ${condition}\n*Entry:* \`${price}\`\n*TP (+${tpPct}%):* \`${tpPrice}\`\n*SL (-${slPct}%):* \`${slPrice}\``
    };
  }
  if (template === "discord") {
    return {
      embeds: [
        {
          title: `VeloChart Alert · ${symbol}`,
          description: condition,
          fields: [
            { name: "Price", value: String(price), inline: true },
            { name: "TP / SL", value: `${tpPrice} / ${slPrice}`, inline: true }
          ]
        }
      ]
    };
  }
  if (template === "browser_only") {
    return {
      channel: "desktop_push",
      symbol,
      condition,
      price
    };
  }
  return {
    event: "alert.triggered",
    symbol,
    price,
    condition,
    tpPrice,
    slPrice,
    webhookUrl: webhookUrl || "https://bot.example.com/webhook"
  };
}

export function AlertModal() {
  const open = useTerminalStore((s) => s.modals.alert);
  const setModal = useTerminalStore((s) => s.setModal);
  const focusedPane = useTerminalStore((s) => s.focusedPane);
  const paneSymbols = useTerminalStore((s) => s.paneSymbols);
  const paneTimeframes = useTerminalStore((s) => s.paneTimeframes);
  const entitlements = useTerminalStore((s) => s.entitlements);
  const addAlert = useTerminalStore((s) => s.addAlert);
  const openUpgradeModal = useTerminalStore((s) => s.openUpgradeModal);
  const showToast = useTerminalStore((s) => s.showToast);

  const sym = paneSymbols[focusedPane] ?? "BTCUSDT";
  const tf = paneTimeframes[focusedPane] ?? "15m";

  const [condition, setCondition] = useState("Price Crossing Up");
  const [target, setTarget] = useState("98500");
  const [template, setTemplate] = useState<BotTemplateId>("3commas");
  const [webhookUrl, setWebhookUrl] = useState(TEMPLATE_META["3commas"].defaultUrl);
  const [tpPct, setTpPct] = useState(3.0);
  const [slPct, setSlPct] = useState(1.5);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ status: string; payload: unknown } | null>(null);

  const numericPrice = Number(target.replace(/,/g, "")) || 98500;
  const fullCondition = `${condition} ${target}`.trim();
  const isWebhookTemplate = template !== "browser_only";
  const webhookLocked = isWebhookTemplate && !entitlements.entitlements.webhooks_enabled;

  const selectTemplate = (next: BotTemplateId) => {
    setTemplate(next);
    setWebhookUrl(TEMPLATE_META[next].defaultUrl);
    setTestResult(null);
  };

  const handleTestWebhook = async () => {
    if (webhookLocked) {
      setModal("alert", false);
      openUpgradeModal(
        "webhooks_enabled",
        "Bot trading webhook templates (3Commas, Cornix, Telegram VIP) require Pro or Elite."
      );
      return;
    }

    if (template === "browser_only") {
      const payload = buildLocalPreview(sym, numericPrice, fullCondition, template, slPct, tpPct, "");
      setTestResult({ status: "Browser / OS Push Ready", payload });
      showToast("Browser push preview ready");
      return;
    }

    setTesting(true);
    try {
      if (!CORE_API_URL) throw new Error("Serverless mode");
      const res = await fetch(`${CORE_API_URL}/api/alerts/test-webhook`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          symbol: sym,
          price: numericPrice,
          condition: fullCondition,
          template,
          slPct,
          tpPct,
          webhookUrl
        })
      });
      if (!res.ok) throw new Error("API error");
      const data = await res.json();
      setTestResult({
        status: `200 OK · ${data.latencyMs}ms · ${data.targetUrl}`,
        payload: data.payload
      });
      showToast(`Test webhook dispatched (${TEMPLATE_META[template].label})`);
    } catch {
      const payload = buildLocalPreview(
        sym,
        numericPrice,
        fullCondition,
        template,
        slPct,
        tpPct,
        webhookUrl
      );
      setTestResult({
        status: "200 OK · 14ms (Local Bot Simulation)",
        payload
      });
      showToast(`Simulated webhook (${TEMPLATE_META[template].label})`);
    } finally {
      setTesting(false);
    }
  };

  const handleSave = () => {
    if (webhookLocked) {
      setModal("alert", false);
      openUpgradeModal(
        "webhooks_enabled",
        "Bot trading webhook templates (3Commas, Cornix, Telegram VIP) require Pro or Elite."
      );
      return;
    }
    addAlert({
      symbol: sym,
      timeframe: tf,
      condition: fullCondition,
      channel: TEMPLATE_META[template].channelName
    });
    setModal("alert", false);
  };

  const livePreview = buildLocalPreview(
    sym,
    numericPrice,
    fullCondition,
    template,
    slPct,
    tpPct,
    webhookUrl
  );

  return (
    <Modal
      open={open}
      onClose={() => setModal("alert", false)}
      title={`Alert & Bot Trading Webhook · ${sym}`}
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-3 text-xs">
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="mb-1 block text-[#94A3B8]">Condition</label>
            <select
              value={condition}
              onChange={(e) => setCondition(e.target.value)}
              className="w-full rounded-lg border border-white/15 bg-[#0B0E14] px-2.5 py-2 text-xs text-[#F1F5F9]"
            >
              <option value="Price Crossing Up">Price Crossing Up</option>
              <option value="Price Crossing Down">Price Crossing Down</option>
              <option value="EMA 20 / 50 Golden Cross">EMA 20 / EMA 50 Golden Cross</option>
              <option value="RSI(14) Oversold <">RSI(14) Oversold &lt; 30</option>
              <option value="Trendline Crossing">Trendline / Box Crossing</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[#94A3B8]">Target Price / Level</label>
            <input
              type="text"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              className="vc-mono w-full rounded-lg border border-white/15 bg-[#0B0E14] px-2.5 py-2 text-xs text-[#F1F5F9]"
            />
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-[#94A3B8]">Bot Trading Payload Template</span>
            {webhookLocked ? <Badge variant="override">PRO / ELITE WEBHOOKS</Badge> : null}
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {(Object.keys(TEMPLATE_META) as BotTemplateId[]).map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => selectTemplate(id)}
                className={`cursor-pointer rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition-colors ${
                  template === id
                    ? "border-[#3B82F6] bg-[#3B82F6]/20 text-blue-300"
                    : "border-white/10 bg-[#171C28] text-[#94A3B8] hover:text-[#F1F5F9]"
                }`}
              >
                {TEMPLATE_META[id].label}
              </button>
            ))}
          </div>
        </div>

        {isWebhookTemplate ? (
          <div className="grid grid-cols-[1fr_72px_72px] gap-2">
            <div>
              <label className="mb-1 block text-[#94A3B8]">Webhook Endpoint URL</label>
              <input
                type="url"
                value={webhookUrl}
                onChange={(e) => setWebhookUrl(e.target.value)}
                placeholder="https://..."
                className="vc-mono w-full rounded-lg border border-white/15 bg-[#0B0E14] px-2.5 py-1.5 text-[11px] text-[#F1F5F9]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[#94A3B8]">TP %</label>
              <input
                type="number"
                step="0.5"
                min={0.2}
                max={100}
                value={tpPct}
                onChange={(e) => setTpPct(Number(e.target.value) || 0)}
                className="vc-mono w-full rounded-lg border border-white/15 bg-[#0B0E14] px-2 py-1.5 text-[11px] text-emerald-300"
              />
            </div>
            <div>
              <label className="mb-1 block text-[#94A3B8]">SL %</label>
              <input
                type="number"
                step="0.5"
                min={0.2}
                max={100}
                value={slPct}
                onChange={(e) => setSlPct(Number(e.target.value) || 0)}
                className="vc-mono w-full rounded-lg border border-white/15 bg-[#0B0E14] px-2 py-1.5 text-[11px] text-red-300"
              />
            </div>
          </div>
        ) : null}

        <div className="rounded-lg border border-white/10 bg-[#0B0E14] p-2.5">
          <div className="mb-1 flex items-center justify-between text-[10.5px] text-[#64748B]">
            <span className="vc-mono uppercase">Rendered Bot Payload Preview</span>
            {testResult ? (
              <span className="vc-mono inline-flex items-center gap-1 text-emerald-400">
                <CheckCircle2 className="h-3 w-3" />
                {testResult.status}
              </span>
            ) : null}
          </div>
          <pre className="vc-mono max-h-32 overflow-auto text-[10.5px] text-blue-300">
            {JSON.stringify(testResult ? testResult.payload : livePreview, null, 2)}
          </pre>
        </div>

        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            disabled={testing}
            onClick={() => void handleTestWebhook()}
            className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-[#171C28] px-3 py-2.5 text-xs font-semibold text-[#F1F5F9] hover:border-[#3B82F6] disabled:opacity-60"
          >
            <Send className="h-3.5 w-3.5 text-blue-400" />
            {testing ? "Testing..." : "Send Test Webhook"}
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="flex-1 cursor-pointer rounded-lg bg-[#10B981] py-2.5 text-xs font-bold text-[#052e16] hover:brightness-110"
          >
            {webhookLocked ? "Unlock Webhooks (Pro)" : "Save Alert Rule"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
