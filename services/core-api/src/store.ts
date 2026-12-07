import {
  ADDON_CATALOG,
  LAUNCH_MODE_MATRIX,
  MONETIZATION_MATRIX,
  PLANS,
  resolveUserEntitlements,
  type AddonId,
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
  trialTier?: PlanId | null;
  trialExpiresAt?: string | null;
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
  affiliateName?: string;
  affiliateEmail?: string;
  commissionPct: number;
  attributedRevenueUsd: number;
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
      commissionPct: 0,
      attributedRevenueUsd: 0,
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
      commissionPct: 0,
      attributedRevenueUsd: 0,
      isActive: true
    },
    {
      code: "INDOQUANT25",
      discountType: "percent",
      discountValue: 25,
      maxRedemptions: 1000,
      redeemedCount: 34,
      targetPlanLabel: "Pro / Elite / Add-on",
      targetPlanId: "pro",
      affiliateName: "Raka · IndoQuant",
      affiliateEmail: "raka@indoquant.id",
      commissionPct: 25,
      attributedRevenueUsd: 306,
      isActive: true
    },
    {
      code: "SCALPERPRO20",
      discountType: "percent",
      discountValue: 20,
      maxRedemptions: 500,
      redeemedCount: 19,
      targetPlanLabel: "Pro",
      targetPlanId: "pro",
      affiliateName: "Kevin · Scalp.io",
      affiliateEmail: "kevin@scalp.io",
      commissionPct: 20,
      attributedRevenueUsd: 182.4,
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
      commissionPct: 0,
      attributedRevenueUsd: 0,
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
    if (user.trialTier) {
      subscriptions.push({
        planId: user.trialTier,
        grantType: "trial",
        status: "active",
        expiresAt: user.trialExpiresAt ?? null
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
    planId?: Exclude<PlanId, "free">;
    addonId?: AddonId;
    provider: "midtrans" | "xendit" | "stripe";
    currency: "IDR" | "USD";
    promoCode?: string;
  }) {
    const isAddon = Boolean(params.addonId);
    const addon = params.addonId ? ADDON_CATALOG[params.addonId] : null;
    const plan = PLANS[params.planId ?? "pro"];
    const baseAmount = addon
      ? params.currency === "IDR"
        ? addon.priceIdr
        : addon.priceUsd
      : params.currency === "IDR"
        ? plan.priceIdr
        : plan.priceUsd;
    const baseUsd = addon ? addon.priceUsd : plan.priceUsd;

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

    const bestPct = Math.min(100, Math.max(personalPct, promoPct));
    const discountAmount = Number(((baseAmount * bestPct) / 100).toFixed(2));
    const finalAmount = Math.max(0, Number((baseAmount - discountAmount).toFixed(2)));
    const finalUsd = Number((baseUsd * (1 - bestPct / 100)).toFixed(2));

    return {
      checkoutId: `chk_${Date.now()}`,
      provider: params.provider,
      itemType: isAddon ? "addon" : "plan",
      planId: addon ? undefined : (params.planId ?? "pro"),
      addonId: addon?.id,
      itemLabel: addon ? addon.name : `${plan.name} Plan`,
      currency: params.currency,
      baseAmount,
      discountPct: bestPct,
      appliedPromo,
      discountAmount,
      finalAmount,
      finalUsd,
      paymentMethods:
        params.provider === "stripe"
          ? ["card", "apple_pay"]
          : ["qris", "va_bca", "va_mandiri", "gopay", "ovo", "dana"]
    };
  }

  completeCheckout(params: {
    userId: string;
    planId?: Exclude<PlanId, "free">;
    addonId?: AddonId;
    provider: "midtrans" | "xendit" | "stripe";
    currency: "IDR" | "USD";
    promoCode?: string;
  }) {
    const quote = this.calculateCheckout(params);
    let user = this.users.find((u) => u.id === params.userId);
    if (!user) {
      user = {
        id: params.userId,
        name: params.userId,
        email: `${params.userId}@velochart.io`,
        plan: "free",
        vip: false,
        vipTier: "pro",
        vipExpiresAt: null,
        vipExpiryLabel: "30 Days",
        trialTier: null,
        trialExpiresAt: null,
        discountPct: 0,
        overrides: [],
        reason: "Self-serve checkout"
      };
      this.users.push(user);
    }

    if (params.addonId && ADDON_CATALOG[params.addonId]) {
      const addon = ADDON_CATALOG[params.addonId];
      const expiresAt = new Date(Date.now() + addon.durationDays * 86400_000).toISOString();
      user.overrides = [
        ...user.overrides.filter((o) => o.featureKey !== addon.featureKey),
        {
          featureKey: addon.featureKey,
          value: true,
          reason: `${addon.shortLabel} (${params.provider})`,
          expiresAt
        }
      ];
    } else if (params.planId) {
      user.plan = params.planId;
      user.trialTier = null;
      user.trialExpiresAt = null;
    }

    if (quote.appliedPromo) {
      const promo = this.promos.find((p) => p.code === quote.appliedPromo);
      if (promo) {
        promo.redeemedCount += 1;
        promo.attributedRevenueUsd = Number((promo.attributedRevenueUsd + quote.finalUsd).toFixed(2));
      }
    }

    this.cacheVersion += 1;
    this.addAudit(
      "CHECKOUT_COMPLETED",
      "user",
      user.email,
      `${quote.itemLabel} via ${params.provider} (${quote.currency} ${quote.finalAmount}${
        quote.appliedPromo ? `, promo=${quote.appliedPromo}` : ""
      })`
    );
    this.broadcast({
      type: "entitlement.updated",
      cacheVersion: this.cacheVersion,
      userId: user.id,
      timestamp: new Date().toISOString()
    });

    return {
      ok: true,
      quote,
      resolved: this.resolveForUser(user.id)
    };
  }

  startReverseTrial(userId: string, days = 7) {
    let user = this.users.find((u) => u.id === userId);
    if (!user) {
      user = {
        id: userId,
        name: userId,
        email: `${userId}@velochart.io`,
        plan: "free",
        vip: false,
        vipTier: "pro",
        vipExpiresAt: null,
        vipExpiryLabel: "7 Days Trial",
        trialTier: null,
        trialExpiresAt: null,
        discountPct: 0,
        overrides: [],
        reason: "7-Day Reverse Trial"
      };
      this.users.push(user);
    }

    const expiresAt = new Date(Date.now() + days * 86400_000).toISOString();
    user.trialTier = "pro";
    user.trialExpiresAt = expiresAt;
    this.cacheVersion += 1;

    this.addAudit(
      "REVERSE_TRIAL_STARTED",
      "user",
      user.email,
      `Started ${days}-day Pro Reverse Trial (expires ${expiresAt.slice(0, 10)})`
    );
    this.broadcast({
      type: "entitlement.updated",
      cacheVersion: this.cacheVersion,
      userId: user.id,
      timestamp: new Date().toISOString()
    });

    return {
      ok: true,
      trialTier: user.trialTier,
      trialExpiresAt: user.trialExpiresAt,
      resolved: this.resolveForUser(user.id)
    };
  }

  getAffiliateSummary() {
    const partners = this.promos
      .filter((p) => Boolean(p.affiliateName) || p.commissionPct > 0)
      .map((p) => ({
        code: p.code,
        affiliateName: p.affiliateName ?? "Partner",
        affiliateEmail: p.affiliateEmail ?? "",
        discountPct: p.discountValue,
        commissionPct: p.commissionPct,
        redeemedCount: p.redeemedCount,
        attributedRevenueUsd: p.attributedRevenueUsd,
        commissionDueUsd: Number(((p.attributedRevenueUsd * p.commissionPct) / 100).toFixed(2)),
        isActive: p.isActive
      }));
    const totalRevenueUsd = Number(
      partners.reduce((s, p) => s + p.attributedRevenueUsd, 0).toFixed(2)
    );
    const totalCommissionUsd = Number(
      partners.reduce((s, p) => s + p.commissionDueUsd, 0).toFixed(2)
    );
    return { partners, totalRevenueUsd, totalCommissionUsd };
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
