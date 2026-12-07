import { describe, expect, it } from "vitest";
import { LAUNCH_MODE_MATRIX, MONETIZATION_MATRIX } from "../catalog.js";
import {
  canAddAlert,
  canAddDrawing,
  canAddIndicator,
  canReplayTimeframe,
  canUseChartCount,
  resolveEntitlement,
  resolveUserEntitlements
} from "../resolver.js";

describe("Deterministic 4-tier entitlement resolution", () => {
  it("resolves Launch Mode free tier with unlimited indicators, drawings, alerts, and 1m replay", () => {
    const res = resolveUserEntitlements({
      userId: "user-launch",
      matrix: LAUNCH_MODE_MATRIX
    });

    expect(res.effectivePlan).toBe("free");
    expect(res.grantType).toBe("free");
    expect(res.entitlements.max_indicators_per_chart).toBe(-1);
    expect(res.entitlements.max_charts_per_layout).toBe(8);
    expect(res.entitlements.bar_replay_min_timeframe).toBe("1m");
    expect(res.entitlements.idx_realtime_feed).toBe(false);
    expect(canAddIndicator(res, 150)).toBe(true);
    expect(canAddDrawing(res, 200)).toBe(true);
    expect(canAddAlert(res, 99)).toBe(true);
    expect(canReplayTimeframe(res, "1m")).toBe(true);
  });

  it("enforces Monetization Mode free tier caps accurately", () => {
    const res = resolveUserEntitlements({
      userId: "user-free",
      matrix: MONETIZATION_MATRIX
    });

    expect(res.entitlements.max_indicators_per_chart).toBe(5);
    expect(canAddIndicator(res, 4)).toBe(true);
    expect(canAddIndicator(res, 5)).toBe(false);
    expect(canUseChartCount(res, 2)).toBe(true);
    expect(canUseChartCount(res, 4)).toBe(false);
    expect(canReplayTimeframe(res, "15m")).toBe(false);
    expect(canReplayTimeframe(res, "1H")).toBe(true);
    expect(res.provenance.max_indicators_per_chart).toBe("free_default");
  });

  it("prioritizes Comped VIP grant over Paid or Free plans", () => {
    const res = resolveUserEntitlements({
      userId: "raka",
      matrix: MONETIZATION_MATRIX,
      subscriptions: [
        { planId: "pro", grantType: "paid", status: "active" },
        { planId: "elite", grantType: "comped", status: "active", expiresAt: null }
      ]
    });

    expect(res.effectivePlan).toBe("elite");
    expect(res.grantType).toBe("comped");
    expect(res.entitlements.idx_realtime_feed).toBe(true);
    expect(res.entitlements.max_indicators_per_chart).toBe(-1);
    expect(res.provenance.idx_realtime_feed).toBe("comped_vip");
  });

  it("allows Per-User Overrides to both UPGRADE a user and RESTRICT an abusive user", () => {
    // Upgrade Pro user with IDX beta access
    const upgraded = resolveUserEntitlements({
      userId: "nadia",
      matrix: MONETIZATION_MATRIX,
      subscriptions: [{ planId: "pro", grantType: "paid", status: "active" }],
      overrides: [
        {
          featureKey: "idx_realtime_feed",
          value: true,
          reason: "IDX Beta Tester"
        },
        {
          featureKey: "max_indicators_per_chart",
          value: -1,
          reason: "Power quant tester"
        }
      ]
    });

    expect(upgraded.entitlements.idx_realtime_feed).toBe(true);
    expect(upgraded.entitlements.max_indicators_per_chart).toBe(-1);
    expect(upgraded.provenance.idx_realtime_feed).toBe("override");
    expect(upgraded.provenance.max_charts_per_layout).toBe("paid_plan");

    // Restrict Elite VIP user due to abuse
    const restricted = resolveUserEntitlements({
      userId: "bima",
      matrix: MONETIZATION_MATRIX,
      subscriptions: [{ planId: "elite", grantType: "comped", status: "active" }],
      overrides: [
        {
          featureKey: "max_indicators_per_chart",
          value: 1,
          reason: "Abuse restriction"
        },
        {
          featureKey: "webhooks_enabled",
          value: false,
          reason: "Webhook spam throttle"
        }
      ]
    });

    expect(restricted.entitlements.max_indicators_per_chart).toBe(1);
    expect(restricted.entitlements.webhooks_enabled).toBe(false);
    expect(restricted.provenance.max_indicators_per_chart).toBe("override");
  });

  it("ignores expired VIP grants and expired overrides", () => {
    const now = new Date("2026-12-06T12:00:00Z");
    const res = resolveEntitlement(
      {
        userId: "expired-test",
        matrix: MONETIZATION_MATRIX,
        now,
        subscriptions: [
          {
            planId: "elite",
            grantType: "comped",
            status: "active",
            expiresAt: "2026-12-01T00:00:00Z"
          }
        ],
        overrides: [
          {
            featureKey: "max_indicators_per_chart",
            value: 99,
            reason: "Expired trial boost",
            expiresAt: "2026-12-05T00:00:00Z"
          }
        ]
      },
      "max_indicators_per_chart"
    );

    expect(res.value).toBe(5);
    expect(res.source).toBe("free_default");
  });
});
