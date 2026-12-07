import {
  LAUNCH_MODE_MATRIX,
  MONETIZATION_MATRIX,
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

const rawCoreApiUrl = import.meta.env.VITE_CORE_API_URL;
export const CORE_API_URL = (
  rawCoreApiUrl !== undefined ? rawCoreApiUrl : import.meta.env.DEV ? "http://localhost:4000" : ""
).replace(/\/+$/, "");

export const TERMINAL_APP_URL =
  import.meta.env.VITE_WEB_URL || (import.meta.env.DEV ? "http://localhost:5173" : "../");

export const LOCAL_CONTROL_PLANE_KEY = "velochart_local_control_plane_v1";
export const SYNC_CHANNEL_NAME = "velochart-entitlement-sync";

export interface LocalControlPlaneSnapshot {
  presetMode: "launch" | "monetization";
  matrix: PlanFeatureMatrix;
  users: AdminUserRecord[];
  promos: AdminPromoRecord[];
  auditLogs: AdminAuditRecord[];
  updatedAt: number;
}

export function persistLocalControlPlane(
  snapshot: Omit<LocalControlPlaneSnapshot, "updatedAt">
): void {
  if (typeof window === "undefined") return;
  try {
    const payload: LocalControlPlaneSnapshot = { ...snapshot, updatedAt: Date.now() };
    localStorage.setItem(LOCAL_CONTROL_PLANE_KEY, JSON.stringify(payload));
    if (typeof BroadcastChannel !== "undefined") {
      const bc = new BroadcastChannel(SYNC_CHANNEL_NAME);
      bc.postMessage({ type: "entitlements.updated", ts: payload.updatedAt });
      bc.close();
    }
  } catch {
    // ignore storage quota errors
  }
}

export interface AdminUserRecord {
  id: string;
  name: string;
  email: string;
  plan: PlanId;
  vip: boolean;
  vipTier: PlanId;
  vipExpiryLabel: string;
  trialTier?: PlanId | null;
  trialExpiresAt?: string | null;
  discountPct: number;
  overrides: FeatureOverrideRecord[];
  reason: string;
}

export interface AdminPromoRecord {
  code: string;
  discountValue: number;
  redeemedCount: number;
  maxRedemptions: number;
  targetPlanLabel: string;
  affiliateName?: string;
  affiliateEmail?: string;
  commissionPct?: number;
  attributedRevenueUsd?: number;
  isActive: boolean;
}

export interface AdminAffiliatePartner {
  code: string;
  affiliateName: string;
  affiliateEmail: string;
  discountPct: number;
  commissionPct: number;
  redeemedCount: number;
  attributedRevenueUsd: number;
  commissionDueUsd: number;
  isActive: boolean;
}

export interface AdminAffiliateSummary {
  partners: AdminAffiliatePartner[];
  totalRevenueUsd: number;
  totalCommissionUsd: number;
}

export interface AdminAuditRecord {
  id: number;
  timestamp: string;
  admin: string;
  action: string;
  targetId: string;
  detail: string;
}

export interface AdminBootstrapData {
  connectedToApi: boolean;
  presetMode: "launch" | "monetization";
  cacheVersion: number;
  mrrUsd: number;
  paidSubscribers: number;
  matrix: PlanFeatureMatrix;
  users: AdminUserRecord[];
  promos: AdminPromoRecord[];
  affiliates: AdminAffiliateSummary;
  auditLogs: AdminAuditRecord[];
}

export const INITIAL_USERS: AdminUserRecord[] = [
  {
    id: "u1",
    name: "Raka Pratama",
    email: "raka@indoquant.id",
    plan: "free",
    vip: true,
    vipTier: "elite",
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
    vipExpiryLabel: "30 Days",
    discountPct: 0,
    overrides: [
      { featureKey: "max_indicators_per_chart", value: 1, reason: "Rate-limit abuse restriction" },
      { featureKey: "webhooks_enabled", value: false, reason: "Webhook flood throttle" }
    ],
    reason: "Rate-limit abuse restriction"
  }
];

export const INITIAL_PROMOS: AdminPromoRecord[] = [
  {
    code: "INDOQUANT25",
    discountValue: 25,
    redeemedCount: 18,
    maxRedemptions: 300,
    targetPlanLabel: "Pro / Elite + Add-ons",
    affiliateName: "IndoQuant Academy",
    affiliateEmail: "kol@indoquant.id",
    commissionPct: 25,
    attributedRevenueUsd: 432,
    isActive: true
  },
  {
    code: "SCALPERPRO20",
    discountValue: 20,
    redeemedCount: 9,
    maxRedemptions: 250,
    targetPlanLabel: "Pro / Elite",
    affiliateName: "ScalperPro ID",
    affiliateEmail: "partner@scalperpro.id",
    commissionPct: 20,
    attributedRevenueUsd: 216,
    isActive: true
  },
  {
    code: "EARLYBIRD50",
    discountValue: 50,
    redeemedCount: 142,
    maxRedemptions: 200,
    targetPlanLabel: "Pro / Elite",
    commissionPct: 0,
    attributedRevenueUsd: 0,
    isActive: true
  },
  {
    code: "IDXTRADER25",
    discountValue: 25,
    redeemedCount: 68,
    maxRedemptions: 500,
    targetPlanLabel: "Elite",
    commissionPct: 0,
    attributedRevenueUsd: 0,
    isActive: true
  },
  {
    code: "LAUNCHFREE",
    discountValue: 100,
    redeemedCount: 50,
    maxRedemptions: 50,
    targetPlanLabel: "Pro (30d)",
    commissionPct: 0,
    attributedRevenueUsd: 0,
    isActive: false
  }
];

export const INITIAL_AUDIT: AdminAuditRecord[] = [
  { id: 3, timestamp: new Date(Date.now() - 600_000).toISOString(), admin: "owner@velochart.io", action: "VIP_GRANTED", targetId: "raka@indoquant.id", detail: "Elite Lifetime (100% Free)" },
  { id: 2, timestamp: new Date(Date.now() - 1800_000).toISOString(), admin: "owner@velochart.io", action: "OVERRIDE_SET", targetId: "bima@bot.dev", detail: "max_indicators_per_chart = 1 (Abuse cap)" },
  { id: 1, timestamp: new Date(Date.now() - 3600_000).toISOString(), admin: "owner@velochart.io", action: "MATRIX_PUBLISHED", targetId: "all_plans", detail: "Launch Mode Unlimited Matrix active" }
];

export function computeLocalAffiliates(promos: AdminPromoRecord[]): AdminAffiliateSummary {
  const partners: AdminAffiliatePartner[] = promos
    .filter((p) => Boolean(p.affiliateName) || (p.commissionPct ?? 0) > 0)
    .map((p) => {
      const revenue = p.attributedRevenueUsd ?? 0;
      const commPct = p.commissionPct ?? 0;
      return {
        code: p.code,
        affiliateName: p.affiliateName ?? "Partner",
        affiliateEmail: p.affiliateEmail ?? "",
        discountPct: p.discountValue,
        commissionPct: commPct,
        redeemedCount: p.redeemedCount,
        attributedRevenueUsd: revenue,
        commissionDueUsd: Number(((revenue * commPct) / 100).toFixed(2)),
        isActive: p.isActive
      };
    });
  const totalRevenueUsd = Number(
    partners.reduce((s, p) => s + p.attributedRevenueUsd, 0).toFixed(2)
  );
  const totalCommissionUsd = Number(
    partners.reduce((s, p) => s + p.commissionDueUsd, 0).toFixed(2)
  );
  return { partners, totalRevenueUsd, totalCommissionUsd };
}

export function computeUserPreview(
  user: AdminUserRecord,
  matrix: PlanFeatureMatrix
): ResolvedUserEntitlements {
  const subs: UserSubscriptionRecord[] = [];
  if (user.vip) {
    subs.push({ planId: user.vipTier, grantType: "comped", status: "active" });
  }
  if (user.plan !== "free") {
    subs.push({ planId: user.plan, grantType: "paid", status: "active" });
  }
  if (user.trialTier) {
    subs.push({
      planId: user.trialTier,
      grantType: "trial",
      status: "active",
      expiresAt: user.trialExpiresAt ?? undefined
    });
  }
  const discount: UserDiscountRecord | null =
    user.discountPct > 0
      ? { discountType: "percent", discountValue: user.discountPct, isActive: true }
      : null;

  return resolveUserEntitlements({
    userId: user.email,
    matrix,
    subscriptions: subs,
    overrides: user.overrides,
    discount
  });
}

export function loadLocalControlPlaneFallback(): AdminBootstrapData {
  try {
    if (typeof window !== "undefined") {
      const raw = localStorage.getItem(LOCAL_CONTROL_PLANE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<LocalControlPlaneSnapshot>;
        if (parsed.matrix && parsed.users && parsed.promos) {
          return {
            connectedToApi: false,
            presetMode: parsed.presetMode ?? "launch",
            cacheVersion: 1,
            mrrUsd: 14820,
            paidSubscribers: 842,
            matrix: parsed.matrix,
            users: parsed.users,
            promos: parsed.promos,
            affiliates: computeLocalAffiliates(parsed.promos),
            auditLogs: parsed.auditLogs ?? INITIAL_AUDIT
          };
        }
      }
    }
  } catch {
    // ignore corrupt localStorage
  }

  return {
    connectedToApi: false,
    presetMode: "launch",
    cacheVersion: 1,
    mrrUsd: 14820,
    paidSubscribers: 842,
    matrix: {
      free: { ...LAUNCH_MODE_MATRIX.free },
      pro: { ...LAUNCH_MODE_MATRIX.pro },
      elite: { ...LAUNCH_MODE_MATRIX.elite }
    },
    users: INITIAL_USERS,
    promos: INITIAL_PROMOS,
    affiliates: computeLocalAffiliates(INITIAL_PROMOS),
    auditLogs: INITIAL_AUDIT
  };
}

export async function loadAdminBootstrap(): Promise<AdminBootstrapData> {
  if (!CORE_API_URL) {
    return loadLocalControlPlaneFallback();
  }
  try {
    const [ovRes, matRes, usrRes, prmRes, audRes, affRes] = await Promise.all([
      fetch(`${CORE_API_URL}/api/admin/overview`),
      fetch(`${CORE_API_URL}/api/admin/matrix`),
      fetch(`${CORE_API_URL}/api/admin/users`),
      fetch(`${CORE_API_URL}/api/admin/promos`),
      fetch(`${CORE_API_URL}/api/admin/audit-logs`),
      fetch(`${CORE_API_URL}/api/admin/affiliates`)
    ]);
    if (!ovRes.ok || !matRes.ok) throw new Error("API unavailable");
    const [ov, mat, usr, prm, aud] = await Promise.all([
      ovRes.json(),
      matRes.json(),
      usrRes.json(),
      prmRes.json(),
      audRes.json()
    ]);
    const affiliates: AdminAffiliateSummary = affRes.ok
      ? await affRes.json()
      : computeLocalAffiliates(prm.promos ?? INITIAL_PROMOS);

    return {
      connectedToApi: true,
      presetMode: ov.presetMode ?? "launch",
      cacheVersion: ov.cacheVersion ?? 1,
      mrrUsd: ov.mrrUsd ?? 14820,
      paidSubscribers: ov.paidSubscribers ?? 842,
      matrix: mat.matrix,
      users: usr.users,
      promos: prm.promos,
      affiliates,
      auditLogs: aud.auditLogs
    };
  } catch {
    return loadLocalControlPlaneFallback();
  }
}

export async function apiUpdateMatrixCell(
  planId: PlanId,
  featureKey: FeatureKey,
  value: FeatureValueMap[FeatureKey]
): Promise<void> {
  if (!CORE_API_URL) return;
  await fetch(`${CORE_API_URL}/api/admin/matrix/${planId}/${featureKey}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ value })
  }).catch(() => {});
}

export async function apiSetPreset(preset: "launch" | "monetization"): Promise<PlanFeatureMatrix> {
  if (CORE_API_URL) {
    try {
      const res = await fetch(`${CORE_API_URL}/api/admin/matrix/preset`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preset })
      });
      if (res.ok) {
        const data = await res.json();
        return data.matrix;
      }
    } catch {
      // fallback below
    }
  }
  const src = preset === "launch" ? LAUNCH_MODE_MATRIX : MONETIZATION_MATRIX;
  return { free: { ...src.free }, pro: { ...src.pro }, elite: { ...src.elite } };
}

export async function apiPublishMatrix(): Promise<void> {
  if (!CORE_API_URL) return;
  await fetch(`${CORE_API_URL}/api/admin/matrix/publish`, { method: "POST" }).catch(() => {});
}

export async function apiSaveUserAccess(user: AdminUserRecord): Promise<void> {
  if (!CORE_API_URL) return;
  await fetch(`${CORE_API_URL}/api/admin/users/${user.id}/access`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      vip: user.vip,
      vipTier: user.vipTier,
      vipExpiryLabel: user.vipExpiryLabel,
      discountPct: user.discountPct,
      overrides: user.overrides,
      reason: user.reason
    })
  }).catch(() => {});
}

export async function apiStartReverseTrial(
  userId: string,
  days = 7
): Promise<{ trialTier: PlanId; trialExpiresAt: string } | null> {
  if (CORE_API_URL) {
    try {
      const res = await fetch(`${CORE_API_URL}/api/billing/reverse-trial`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, days })
      });
      if (res.ok) {
        const data = await res.json();
        return {
          trialTier: data.trialTier ?? "pro",
          trialExpiresAt: data.trialExpiresAt ?? new Date(Date.now() + days * 86400_000).toISOString()
        };
      }
    } catch {
      // standalone fallback below
    }
  }
  return {
    trialTier: "pro",
    trialExpiresAt: new Date(Date.now() + days * 86400_000).toISOString()
  };
}

export async function apiCreatePromo(
  code: string,
  discountValue: number,
  maxRedemptions: number,
  affiliate?: { affiliateName?: string; affiliateEmail?: string; commissionPct?: number }
): Promise<void> {
  if (!CORE_API_URL) return;
  await fetch(`${CORE_API_URL}/api/admin/promos`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      code,
      discountValue,
      maxRedemptions,
      affiliateName: affiliate?.affiliateName || undefined,
      affiliateEmail: affiliate?.affiliateEmail || undefined,
      commissionPct: affiliate?.commissionPct ?? 0
    })
  }).catch(() => {});
}

export async function apiTogglePromo(code: string): Promise<void> {
  if (!CORE_API_URL) return;
  await fetch(`${CORE_API_URL}/api/admin/promos/${code}`, { method: "PATCH" }).catch(() => {});
}
