import { describe, expect, it } from "vitest";
import { createCoreApp } from "../app.js";

describe("@velochart/core-api", () => {
  it("resolves Launch Mode vs Monetization Mode and records matrix publish in audit log", async () => {
    const app = createCoreApp();

    const health = await app.request("/health");
    expect(health.status).toBe(200);
    const healthJson = await health.json();
    expect(healthJson.presetMode).toBe("launch");

    // Dimas (Free user) gets unlimited indicators in Launch Mode
    const launchEnt = await app.request("/api/entitlements/u3");
    const launchData = await launchEnt.json();
    expect(launchData.entitlements.max_indicators_per_chart).toBe(-1);

    // Switch to Monetization Mode
    const switchRes = await app.request("/api/admin/matrix/preset", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ preset: "monetization" })
    });
    expect(switchRes.status).toBe(200);

    // Dimas now capped at 5 indicators
    const monEnt = await app.request("/api/entitlements/u3");
    const monData = await monEnt.json();
    expect(monData.entitlements.max_indicators_per_chart).toBe(5);
    expect(monData.entitlements.webhooks_enabled).toBe(false);

    // Raka has Comped Elite VIP -> still unlimited & IDX real-time enabled
    const rakaEnt = await app.request("/api/entitlements/u1");
    const rakaData = await rakaEnt.json();
    expect(rakaData.effectivePlan).toBe("elite");
    expect(rakaData.grantType).toBe("comped");
    expect(rakaData.entitlements.idx_realtime_feed).toBe(true);

    // Bima has Abuse Override -> capped at 1 indicator
    const bimaEnt = await app.request("/api/entitlements/u6");
    const bimaData = await bimaEnt.json();
    expect(bimaData.entitlements.max_indicators_per_chart).toBe(1);
    expect(bimaData.provenance.max_indicators_per_chart).toBe("override");

    // Publish matrix & verify audit trail
    const pub = await app.request("/api/admin/matrix/publish", { method: "POST" });
    expect(pub.status).toBe(200);
    const audit = await app.request("/api/admin/audit-logs");
    const auditJson = await audit.json();
    expect(auditJson.auditLogs[0].action).toBe("MATRIX_PUBLISHED");
  });

  it("creates promo codes and applies best discount at checkout", async () => {
    const app = createCoreApp();
    const createPromo = await app.request("/api/admin/promos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: "IDX40",
        discountValue: 40,
        maxRedemptions: 100
      })
    });
    expect(createPromo.status).toBe(201);

    const checkout = await app.request("/api/billing/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userId: "u3",
        planId: "pro",
        provider: "midtrans",
        currency: "IDR",
        promoCode: "EARLYBIRD50"
      })
    });
    expect(checkout.status).toBe(200);
    const chk = await checkout.json();
    expect(chk.discountPct).toBe(50);
    expect(chk.finalAmount).toBe(99500);
    expect(chk.paymentMethods).toContain("qris");
  });

  it("handles 7-day reverse trial, IDX Live Pass checkout, KOL commission, and bot test-webhook", async () => {
    const app = createCoreApp();

    // Switch to monetization mode so u3 is on Free tier
    await app.request("/api/admin/matrix/preset", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ preset: "monetization" })
    });

    // 1. 7-Day Reverse Trial lifts Free user u3 to Pro
    const trialRes = await app.request("/api/billing/reverse-trial", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: "u3", days: 7 })
    });
    expect(trialRes.status).toBe(200);
    const trialJson = await trialRes.json();
    expect(trialJson.resolved.effectivePlan).toBe("pro");
    expect(trialJson.resolved.grantType).toBe("trial");
    expect(trialJson.resolved.entitlements.webhooks_enabled).toBe(true);

    // 2. Complete checkout for IDX Live Pass with KOL promo INDOQUANT25
    const completeRes = await app.request("/api/billing/complete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userId: "u3",
        addonId: "idx_live_pass",
        provider: "midtrans",
        currency: "IDR",
        promoCode: "INDOQUANT25"
      })
    });
    expect(completeRes.status).toBe(200);
    const compJson = await completeRes.json();
    expect(compJson.resolved.entitlements.idx_realtime_feed).toBe(true);
    expect(compJson.resolved.provenance.idx_realtime_feed).toBe("override");

    // 3. Affiliate summary reflects attributed revenue & redemption
    const affRes = await app.request("/api/admin/affiliates");
    const affJson = await affRes.json();
    const indo = affJson.partners.find((p: { code: string }) => p.code === "INDOQUANT25");
    expect(indo.redeemedCount).toBe(35);
    expect(indo.commissionDueUsd).toBeGreaterThan(75);

    // 4. Test webhook template preview
    const hookRes = await app.request("/api/alerts/test-webhook", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        symbol: "BTCUSDT",
        price: 98500,
        template: "3commas"
      })
    });
    expect(hookRes.status).toBe(200);
    const hookJson = await hookRes.json();
    expect(hookJson.payload.action).toBe("start_deal");
  });
});
