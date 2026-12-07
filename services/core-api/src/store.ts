import {
  LAUNCH_MODE_MATRIX,
  MONETIZATION_MATRIX,
  PLANS,
  resolveUserEntitlements,
  type FeatureKey,
  type FeatureOverrideRecord,
  type FeatureValueMap,
  type PlanFeatureMatrix,
  type PlanId,
  type ResolvedUserEntitlements,
  type UserDiscountRecord,
  type UserSubscriptionRecord
} from "@velochart/entitlements";

export interface ManagedUser {
  id: string;
  name: string;
  email: string;
  plan: PlanId;
  vip: boolean;
  vipTier: PlanId;
  vipExpiresAt: string | null;
  vipExpiryLabel: string;
  discountPct: number;
  overrides: FeatureOverrideRecord[];
  reason: string;
}

export interface PromoCodeRecord {
  code: string;
  discountType: "percent" | "fixed_usd" | "fixed_idr";
  discountValue: number;
  maxRedemptions: number;
  redeemedCount: number;
  targetPlanLabel: string;
  targetPlanId: PlanId | null;
  isActive: boolean;
}

export interface AuditLogEntry {
  id: number;
  timestamp: string;
  admin: string;
  action: string;
  targetType: "plan" | "user" | "promo";
  targetId: string;
  detail: string;
  before?: unknown;
  after?: unknown;
}

export interface WorkspaceRecord {
  id: string;
  userId: string;
  name: string;
  layoutJson: Record<string, unknown>;
  updatedAt: string;
}

export interface AlertRecord {
  id: string;
  userId: string;
  symbol: string;
  timeframe: string;
  condition: string;
  channels: string[];
  webhookUrl?: string;
  isActive: boolean;
  createdAt: string;
}

export type EntitlementPushEvent = {
  type: "entitlement.updated" | "matrix.published";
  cacheVersion: number;
  userId?: string;
  timestamp: string;
};

type StreamListener = (event: EntitlementPushEvent) => void;

function cloneMatrix(m: PlanFeatureMatrix): PlanFeatureMatrix {
  return {
    free: { ...m.free },
    pro: { ...m.pro },
    elite: { ...m.elite }
  };
}

export class CoreApiStore {
  presetMode: "launch" | "monetization" = "launch";
  matrix: PlanFeatureMatrix = cloneMatrix(LAUNCH_MODE_MATRIX);
  cacheVersion = 1;

  users: ManagedUser[] = [
    {
      id: "u1",
      name: "Raka Pratama",
      email: "raka@indoquant.id",
      plan: "free",
      vip: true,
      vipTier: "elite",
      vipExpiresAt: null,
      vipExpiryLabel: "Lifetime",
      discountPct: 0,
      overrides: [],
      reason: "Founding Community Mod"
    },
    {
      id: "u2",
      name: "Nadia Kusuma",
      email: "nadia@alpha.co",
      plan: "pro",
      vip: false,
      vipTier: "pro",
      vipExpiresAt: null,
      vipExpiryLabel: "30 Days",
      discountPct: 50,
      overrides: [
        { featureKey: "max_indicators_per_chart", value: -1, reason: "Early Bird + Quant Beta" },
        { featureKey: "idx_realtime_feed", value: true, reason: "IDX Beta Tester" }
      ],
      reason: "Early Bird 50% + IDX Beta"
    },
    {
      id: "u3",
      name: "Dimas Wijaya",
      email: "dimas.fx@gmail.com",
      plan: "free",
      vip: false,
      vipTier: "pro",
      vipExpiresAt: null,
      vipExpiryLabel: "30 Days",
      discountPct: 0,
      overrides: [],
      reason: ""
    },
    {
      id: "u4",
      name: "Sinta Maharani",
      email: "sinta@tradecraft.id",
      plan: "elite",
      vip: false,
      vipTier: "elite",
      vipExpiresAt: null,
      vipExpiryLabel: "Lifetime",
      discountPct: 20,
      overrides: [],
      reason: "Annual Cohort Discount"
    },
    {
      id: "u5",
      name: "Kevin Tan",
      email: "kevin@scalp.io",
      plan: "free",
      vip: true,
      vipTier: "pro",
      vipExpiresAt: new Date(Date.now() + 90 * 86400_000).toISOString(),
      vipExpiryLabel: "90 Days",
      discountPct: 0,
      overrides: [],
      reason: "Content Creator Partner"
    },
    {
      id: "u6",
      name: "Bima Saputra",
      email: "bima@bot.dev",
      plan: "free",
      vip: false,
      vipTier: "pro",
      vipExpiresAt: null,
      vipExpiryLabel: "30 Days",
      discountPct: 0,
      overrides: [
        { featureKey: "max_indicators_per_chart", value: 1, reason: "Rate-limit abuse restriction" },
        { featureKey: "webhooks_enabled", value: false, reason: "Webhook flood throttle" }
      ],
      reason: "Rate-limit abuse restriction"
    }
  ];

  promos: PromoCodeRecord[] = [
    {
      code: "EARLYBIRD50",
      discountType: "percent",
      discountValue: 50,
      maxRedemptions: 200,
      redeemedCount: 142,
      targetPlanLabel: "Pro / Elite",
      targetPlanId: "pro",
      isActive: true
    },
    {
      code: "IDXTRADER25",
      discountType: "percent",
      discountValue: 25,
      maxRedemptions: 500,
      redeemedCount: 68,
      targetPlanLabel: "Elite",
      targetPlanId: "elite",
      isActive: true
    },
    {
      code: "LAUNCHFREE",
      discountType: "percent",
      discountValue: 100,
      maxRedemptions: 50,
      redeemedCount: 50,
      targetPlanLabel: "Pro (30d)",
      targetPlanId: "pro",
      isActive: false
    }
  ];

  auditLogs: AuditLogEntry[] = [
    {
      id: 3,
      timestamp: new Date(Date.now() - 12 * 60_000).toISOString(),
      admin: "owner@velochart.io",
      action: "VIP_GRANTED",
      targetType: "user",
      targetId: "raka@indoquant.id",
      detail: "Elite Lifetime (100% Free)"
    },
    {
      id: 2,
      timestamp: new Date(Date.now() - 28 * 60_000).toISOString(),
      admin: "owner@velochart.io",
      action: "OVERRIDE_SET",
      targetType: "user",
      targetId: "bima@bot.dev",
      detail: "max_indicators_per_chart = 1 (Abuse cap)"
    },
    {
      id: 1,
      timestamp: new Date(Date.now() - 56 * 60_000).toISOString(),
      admin: "owner@velochart.io",
      action: "MATRIX_PUBLISHED",
      targetType: "plan",
      targetId: "all_plans",
      detail: "Seeded Launch Mode Unlimited Matrix to Edge Cache"
    }
  ];

  workspaces: WorkspaceRecord[] = [
    {
      id: "ws-default",
      userId: "u1",
      name: "Crypto + IDX Multi-Asset",
      layoutJson: { layout: "2x2", symbols: ["BTCUSDT", "XAUUSD", "BBCA.JK", "NVDA"] },
      updatedAt: new Date().toISOString()
    }
  ];

  alerts: AlertRecord[] = [
    {
      id: "al-1",
      userId: "u1",
      symbol: "BTCUSDT",
      timeframe: "15m",
      condition: "Crossing Up 98,500",
      channels: ["desktop", "telegram"],
      isActive: true,
      createdAt: new Date().toISOString()
    },
    {
      id: "al-2",
      userId: "u1",
      symbol: "BBCA.JK",
      timeframe: "1H",
      condition: "EMA 20 / 50 Golden Cross",
      channels: ["desktop", "discord"],
      isActive: true,
      createdAt: new Date().toISOString()
    }
  ];

  private listeners = new Set<StreamListener>();
  private nextAuditId = 4;

  subscribe(listener: StreamListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private broadcast(event: EntitlementPushEvent): void {
    for (const cb of this.listeners) {
      cb(event);
    }
  }

  addAudit(
    action: string,
    targetType: "plan" | "user" | "promo",
    targetId: string,
    detail: string,
    before?: unknown,
    after?: unknown
  ): AuditLogEntry {
    const entry: AuditLogEntry = {
      id: this.nextAuditId++,
      timestamp: new Date().toISOString(),
      admin: "owner@velochart.io",
      action,
      targetType,
      targetId,
      detail,
      before,
      after
    };
    this.auditLogs.unshift(entry);
    return entry;
  }

  resolveForUser(userId: string): ResolvedUserEntitlements {
    const user = this.users.find((u) => u.id === userId || u.email === userId);
    if (!user) {
      return resolveUserEntitlements({
        userId,
        matrix: this.matrix
      });
    }

    const subscriptions: UserSubscriptionRecord[] = [];
    if (user.vip) {
      subscriptions.push({
        planId: user.vipTier,
        grantType: "comped",
        status: "active",
        expiresAt: user.vipExpiresAt
      });
    }
    if (user.plan !== "free") {
      subscriptions.push({
        planId: user.plan,
        grantType: "paid",
        status: "active"
      });
    }

    const discount: UserDiscountRecord | null =
      user.discountPct > 0
        ? {
            discountType: "percent",
            discountValue: user.discountPct,
            reason: user.reason || "Personal Admin Discount",
            isActive: true
          }
        : null;

    return resolveUserEntitlements({
      userId: user.id,
      matrix: this.matrix,
      subscriptions,
      overrides: user.overrides,
      discount
    });
  }

  setPreset(mode: "launch" | "monetization"): void {
    const prev = this.presetMode;
    this.presetMode = mode;
    this.matrix = cloneMatrix(mode === "launch" ? LAUNCH_MODE_MATRIX : MONETIZATION_MATRIX);
    this.cacheVersion += 1;
    this.addAudit(
      "PRESET_APPLIED",
      "plan",
      "all_plans",
      `Switched global matrix preset from ${prev} to ${mode}`,
      { preset: prev },
      { preset: mode }
    );
    this.broadcast({
      type: "matrix.published",
      cacheVersion: this.cacheVersion,
      timestamp: new Date().toISOString()
    });
  }

  updateMatrixCell(
    planId: PlanId,
    featureKey: FeatureKey,
    value: FeatureValueMap[FeatureKey]
  ): void {
    const prev = this.matrix[planId][featureKey];
    (this.matrix[planId] as Record<FeatureKey, unknown>)[featureKey] = value;
    this.addAudit(
      "PLAN_FEATURE_UPDATED",
      "plan",
      `${planId}.${featureKey}`,
      `Updated ${planId}.${featureKey}: ${String(prev)} -> ${String(value)}`,
      { value: prev },
      { value }
    );
  }

  publishMatrix(): { cacheVersion: number; publishedAt: string } {
    this.cacheVersion += 1;
    const publishedAt = new Date().toISOString();
    this.addAudit(
      "MATRIX_PUBLISHED",
      "plan",
      "all_plans",
      `Invalidated Redis entitlements:* & pushed live WS/SSE v${this.cacheVersion}`
    );
    this.broadcast({
      type: "matrix.published",
      cacheVersion: this.cacheVersion,
      timestamp: publishedAt
    });
    return { cacheVersion: this.cacheVersion, publishedAt };
  }

  updateUserAccess(
    userId: string,
    payload: {
      vip: boolean;
      vipTier: PlanId;
      vipExpiryLabel: string;
      discountPct: number;
      overrides: FeatureOverrideRecord[];
      reason: string;
    }
  ): ManagedUser | null {
    const user = this.users.find((u) => u.id === userId);
    if (!user) return null;

    const before = {
      vip: user.vip,
      vipTier: user.vipTier,
      discountPct: user.discountPct,
      overrides: user.overrides
    };

    user.vip = payload.vip;
    user.vipTier = payload.vipTier;
    user.vipExpiryLabel = payload.vipExpiryLabel;
    user.vipExpiresAt =
      payload.vipExpiryLabel === "30 Days"
        ? new Date(Date.now() + 30 * 86400_000).toISOString()
        : payload.vipExpiryLabel === "90 Days"
          ? new Date(Date.now() + 90 * 86400_000).toISOString()
          : null;
    user.discountPct = payload.discountPct;
    user.overrides = payload.overrides;
    user.reason = payload.reason;

    this.cacheVersion += 1;
    this.addAudit(
      "USER_ENTITLEMENT_SAVED",
      "user",
      user.email,
      `vip=${user.vip}(${user.vipTier}), disc=${user.discountPct}%, overrides=${user.overrides.length}`,
      before,
      payload
    );

    this.broadcast({
      type: "entitlement.updated",
      cacheVersion: this.cacheVersion,
      userId: user.id,
      timestamp: new Date().toISOString()
    });
    return user;
  }

  calculateCheckout(params: {
    userId: string;
    planId: Exclude<PlanId, "free">;
    provider: "midtrans" | "xendit" | "stripe";
    currency: "IDR" | "USD";
    promoCode?: string;
  }) {
    const plan = PLANS[params.planId];
    const baseAmount = params.currency === "IDR" ? plan.priceIdr : plan.priceUsd;
    const user = this.users.find((u) => u.id === params.userId);
    const personalPct = user?.discountPct ?? 0;

    let promoPct = 0;
    let appliedPromo: string | null = null;
    if (params.promoCode) {
      const code = params.promoCode.trim().toUpperCase();
      const promo = this.promos.find((p) => p.code === code && p.isActive);
      if (promo && promo.redeemedCount < promo.maxRedemptions) {
        if (promo.discountType === "percent") {
          promoPct = promo.discountValue;
          appliedPromo = promo.code;
        }
      }
    }

    // Apply best discount percentage between personal discount and promo code
    const bestPct = Math.min(100, Math.max(personalPct, promoPct));
    const discountAmount = Number(((baseAmount * bestPct) / 100).toFixed(2));
    const finalAmount = Math.max(0, Number((baseAmount - discountAmount).toFixed(2)));

    return {
      checkoutId: `chk_${Date.now()}`,
      provider: params.provider,
      planId: params.planId,
      currency: params.currency,
      baseAmount,
      discountPct: bestPct,
      appliedPromo,
      discountAmount,
      finalAmount,
      paymentMethods:
        params.provider === "stripe"
          ? ["card", "apple_pay"]
          : ["qris", "va_bca", "va_mandiri", "gopay", "ovo", "dana"]
    };
  }

  getOverview() {
    const vipCount = this.users.filter((u) => u.vip).length;
    const overrideCount = this.users.filter((u) => u.overrides.length > 0).length;
    const paidBase = 842;
    const mrrUsd = 14_820;
    return {
      presetMode: this.presetMode,
      cacheVersion: this.cacheVersion,
      mrrUsd,
      paidSubscribers: paidBase,
      compedVipUsers: vipCount,
      activeOverrides: overrideCount
    };
  }
}
