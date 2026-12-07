import {
  ADDON_CATALOG,
  PLANS,
  UPGRADE_TRIGGERS,
  type AddonId,
  type PlanId
} from "@velochart/entitlements";
import { Badge, Modal } from "@velochart/ui";
import { CheckCircle2, Sparkles, Zap } from "lucide-react";
import { useEffect, useState } from "react";
import { CORE_API_URL } from "../services/marketRuntime.js";
import { useTerminalStore } from "../store/useTerminalStore.js";

type ProductSelection =
  | { kind: "plan"; id: Exclude<PlanId, "free"> }
  | { kind: "addon"; id: AddonId };

export function UpgradePaywallModal() {
  const {
    upgradeModal,
    activeUserId,
    entitlements,
    closeUpgradeModal,
    applyLocalUpgrade,
    setEntitlementsState,
    showToast
  } = useTerminalStore();

  const [selection, setSelection] = useState<ProductSelection>({ kind: "plan", id: "pro" });
  const [currency, setCurrency] = useState<"IDR" | "USD">("IDR");
  const [provider, setProvider] = useState<"midtrans" | "xendit" | "stripe">("midtrans");
  const [promoCode, setPromoCode] = useState("EARLYBIRD50");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!upgradeModal.open) return;
    if (upgradeModal.preferredAddon) {
      setSelection({ kind: "addon", id: upgradeModal.preferredAddon });
      setPromoCode("INDOQUANT25");
    } else if (upgradeModal.featureKey) {
      const trig = UPGRADE_TRIGGERS[upgradeModal.featureKey];
      if (trig.recommendedAddon) {
        setSelection({ kind: "addon", id: trig.recommendedAddon });
      } else {
        setSelection({ kind: "plan", id: trig.recommendedPlan });
      }
    } else {
      setSelection({ kind: "plan", id: "pro" });
    }
  }, [upgradeModal.open, upgradeModal.featureKey, upgradeModal.preferredAddon]);

  if (!upgradeModal.open) return null;

  const triggerCopy = upgradeModal.featureKey
    ? UPGRADE_TRIGGERS[upgradeModal.featureKey]
    : {
        title: "Unlock VeloChart Pro & Real-Time Market Feeds",
        pitch: "Buka unlimited indikator, 4–8 chart sinkron, Bar Replay 1m+, dan Bot Webhook.",
        recommendedPlan: "pro" as const
      };

  const baseAmount =
    selection.kind === "addon"
      ? currency === "IDR"
        ? ADDON_CATALOG[selection.id].priceIdr
        : ADDON_CATALOG[selection.id].priceUsd
      : currency === "IDR"
        ? PLANS[selection.id].priceIdr
        : PLANS[selection.id].priceUsd;

  const cleanPromo = promoCode.trim().toUpperCase();
  const promoPct =
    cleanPromo === "EARLYBIRD50"
      ? 50
      : cleanPromo === "IDXTRADER25" || cleanPromo === "INDOQUANT25"
        ? 25
        : cleanPromo === "SCALPERPRO20"
          ? 20
          : 0;
  const personalPct = entitlements.activeDiscount?.discountValue ?? 0;
  const bestPct = Math.max(promoPct, personalPct);
  const finalAmount = Math.max(0, Math.round(baseAmount * (1 - bestPct / 100)));

  const formatMoney = (val: number) =>
    currency === "IDR"
      ? `Rp ${val.toLocaleString("id-ID")}`
      : `$${val.toLocaleString("en-US")}`;

  const handleCheckout = async () => {
    setSubmitting(true);
    try {
      if (!CORE_API_URL) throw new Error("Serverless mode");
      const body =
        selection.kind === "addon"
          ? {
              userId: activeUserId,
              addonId: selection.id,
              provider,
              currency,
              promoCode: cleanPromo || undefined
            }
          : {
              userId: activeUserId,
              planId: selection.id,
              provider,
              currency,
              promoCode: cleanPromo || undefined
            };
      const res = await fetch(`${CORE_API_URL}/api/billing/complete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });
      if (res.ok) {
        const data = await res.json();
        setEntitlementsState(data.resolved, useTerminalStore.getState().presetMode);
        closeUpgradeModal();
        showToast(`Pembayaran sukses! ${data.quote.itemLabel} langsung aktif.`);
        return;
      }
      throw new Error("Fallback local");
    } catch {
      applyLocalUpgrade(
        selection.kind === "addon"
          ? { addonId: selection.id }
          : { planId: selection.id }
      );
      showToast("Unlocked secara instan (Local Demo Settlement)!");
    } finally {
      setSubmitting(false);
    }
  };

  const handleReverseTrial = async () => {
    setSubmitting(true);
    try {
      if (!CORE_API_URL) throw new Error("Serverless mode");
      const res = await fetch(`${CORE_API_URL}/api/billing/reverse-trial`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: activeUserId, days: 7 })
      });
      if (res.ok) {
        const data = await res.json();
        setEntitlementsState(data.resolved, useTerminalStore.getState().presetMode);
        closeUpgradeModal();
        showToast("7-Day Pro Reverse Trial aktif! Semua fitur Pro terbuka.");
        return;
      }
      throw new Error("Fallback local");
    } catch {
      applyLocalUpgrade({ trial: true });
      showToast("7-Day Pro Reverse Trial aktif (Local Mode)!");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={upgradeModal.open}
      onClose={closeUpgradeModal}
      title="VeloChart Instant Unlock & Checkout"
      maxWidthClass="max-w-[640px]"
    >
      <div className="space-y-4 text-xs">
        <div className="rounded-xl border border-[#3B82F6]/35 bg-[#3B82F6]/12 p-3.5">
          <div className="mb-1 flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-blue-300" />
            <strong className="text-sm text-[#F1F5F9]">{triggerCopy.title}</strong>
          </div>
          <p className="text-[#CBD5E1]">{upgradeModal.reason || triggerCopy.pitch}</p>
        </div>

        {/* Product Selector */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <button
            type="button"
            onClick={() => setSelection({ kind: "plan", id: "pro" })}
            className={`cursor-pointer rounded-xl border p-2.5 text-left ${
              selection.kind === "plan" && selection.id === "pro"
                ? "border-[#3B82F6] bg-[#3B82F6]/15"
                : "border-white/10 bg-[#171C28] hover:border-white/25"
            }`}
          >
            <div className="flex items-center justify-between">
              <strong className="text-[#F1F5F9]">Pro</strong>
              <Badge variant="paid">POPULAR</Badge>
            </div>
            <div className="vc-mono mt-1 text-sm font-bold text-blue-300">
              {currency === "IDR" ? "Rp 199rb" : "$12"}/bln
            </div>
            <div className="mt-1 text-[10px] text-[#94A3B8]">25 Ind · 4 Chart · 1m Replay · Webhook</div>
          </button>

          <button
            type="button"
            onClick={() => setSelection({ kind: "plan", id: "elite" })}
            className={`cursor-pointer rounded-xl border p-2.5 text-left ${
              selection.kind === "plan" && selection.id === "elite"
                ? "border-[#10B981] bg-[#10B981]/15"
                : "border-white/10 bg-[#171C28] hover:border-white/25"
            }`}
          >
            <div className="flex items-center justify-between">
              <strong className="text-[#F1F5F9]">Elite</strong>
              <Badge variant="vip">ALL-IN</Badge>
            </div>
            <div className="vc-mono mt-1 text-sm font-bold text-emerald-300">
              {currency === "IDR" ? "Rp 479rb" : "$29"}/bln
            </div>
            <div className="mt-1 text-[10px] text-[#94A3B8]">∞ Ind · 8 Chart · Live IDX &amp; US</div>
          </button>

          <button
            type="button"
            onClick={() => setSelection({ kind: "addon", id: "idx_live_pass" })}
            className={`cursor-pointer rounded-xl border p-2.5 text-left ${
              selection.kind === "addon" && selection.id === "idx_live_pass"
                ? "border-[#F59E0B] bg-[#F59E0B]/15"
                : "border-white/10 bg-[#171C28] hover:border-white/25"
            }`}
          >
            <strong className="text-[#F1F5F9]">IDX Pass</strong>
            <div className="vc-mono mt-1 text-sm font-bold text-amber-300">
              {currency === "IDR" ? "Rp 79rb" : "$5"}/30d
            </div>
            <div className="mt-1 text-[10px] text-[#94A3B8]">Real-Time BEI (No 15m Delay)</div>
          </button>

          <button
            type="button"
            onClick={() => setSelection({ kind: "addon", id: "us_live_pass" })}
            className={`cursor-pointer rounded-xl border p-2.5 text-left ${
              selection.kind === "addon" && selection.id === "us_live_pass"
                ? "border-[#F59E0B] bg-[#F59E0B]/15"
                : "border-white/10 bg-[#171C28] hover:border-white/25"
            }`}
          >
            <strong className="text-[#F1F5F9]">US Pass</strong>
            <div className="vc-mono mt-1 text-sm font-bold text-amber-300">
              {currency === "IDR" ? "Rp 109rb" : "$7"}/30d
            </div>
            <div className="mt-1 text-[10px] text-[#94A3B8]">NASDAQ / NYSE Consolidated</div>
          </button>
        </div>

        {/* Gateway, Currency & Promo */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-[#94A3B8]">Metode Bayar</label>
            <select
              value={provider}
              onChange={(e) => {
                const p = e.target.value as "midtrans" | "xendit" | "stripe";
                setProvider(p);
                setCurrency(p === "stripe" ? "USD" : "IDR");
              }}
              className="w-full rounded-lg border border-white/15 bg-[#0B0E14] px-2.5 py-2 text-xs"
            >
              <option value="midtrans">Midtrans (QRIS / VA / GoPay)</option>
              <option value="xendit">Xendit (QRIS / OVO / Dana)</option>
              <option value="stripe">Stripe (Card / Apple Pay)</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[#94A3B8]">Mata Uang</label>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value as "IDR" | "USD")}
              className="vc-mono w-full rounded-lg border border-white/15 bg-[#0B0E14] px-2.5 py-2 text-xs"
            >
              <option value="IDR">IDR (Rupiah)</option>
              <option value="USD">USD (Dollar)</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[#94A3B8]">Kode Promo / KOL Partner</label>
            <input
              type="text"
              value={promoCode}
              onChange={(e) => setPromoCode(e.target.value)}
              placeholder="EARLYBIRD50 / INDOQUANT25"
              className="vc-mono w-full rounded-lg border border-white/15 bg-[#0B0E14] px-2.5 py-2 text-xs uppercase"
            />
          </div>
        </div>

        {/* Price Summary */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#171C28] px-3.5 py-2.5">
          <div>
            <div className="text-[#94A3B8]">
              Total Bayar{" "}
              {bestPct > 0 ? (
                <span className="vc-mono ml-1 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] text-emerald-300">
                  DISKON {bestPct}%
                </span>
              ) : null}
            </div>
            <div className="vc-mono text-lg font-bold text-[#F1F5F9]">{formatMoney(finalAmount)}</div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleReverseTrial()}
              className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-blue-400/40 bg-[#3B82F6]/15 px-3 py-2 font-bold text-blue-300 hover:bg-[#3B82F6]/25 disabled:opacity-50"
            >
              <Zap className="h-3.5 w-3.5" />
              <span>Coba Gratis Pro 7 Hari</span>
            </button>

            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleCheckout()}
              className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#10B981] px-4 py-2 font-bold text-[#052e16] hover:brightness-110 disabled:opacity-50"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Bayar {provider === "stripe" ? "Stripe" : "QRIS"} &amp; Unlock</span>
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
