import {
  FEATURE_CATALOG,
  LAUNCH_MODE_MATRIX,
  timeframeToMinutes,
  type FeatureKey,
  type FeatureValueMap,
  type PlanFeatureMatrix,
  type PlanId
} from "./catalog.js";

export type EntitlementSource = "override" | "comped_vip" | "paid_plan" | "free_default";

export type GrantType = "paid" | "comped" | "trial" | "free";

export interface UserSubscriptionRecord {
  planId: PlanId;
  grantType: "paid" | "comped" | "trial";
  status: "active" | "past_due" | "canceled" | "expired";
  expiresAt?: string | null;
}

export interface FeatureOverrideRecord {
  featureKey: FeatureKey;
  value: FeatureValueMap[FeatureKey];
  reason: string;
  expiresAt?: string | null;
}

export interface UserDiscountRecord {
  discountType: "percent" | "fixed_usd" | "fixed_idr";
  discountValue: number;
  reason?: string;
  expiresAt?: string | null;
  isActive: boolean;
}

export interface EntitlementResolutionInput {
  userId: string;
  matrix?: PlanFeatureMatrix;
  subscriptions?: readonly UserSubscriptionRecord[];
  overrides?: readonly FeatureOverrideRecord[];
  discount?: UserDiscountRecord | null;
  now?: Date;
}

export interface ResolvedEntitlementItem<K extends FeatureKey = FeatureKey> {
  featureKey: K;
  value: FeatureValueMap[K];
  source: EntitlementSource;
  reason?: string;
}

export interface ResolvedUserEntitlements {
  userId: string;
  effectivePlan: PlanId;
  grantType: GrantType;
  entitlements: FeatureValueMap;
  provenance: Record<FeatureKey, EntitlementSource>;
  overridesApplied: FeatureKey[];
  activeDiscount: UserDiscountRecord | null;
  resolvedAt: string;
}

function isNotExpired(expiresAt: string | null | undefined, now: Date): boolean {
  if (!expiresAt) return true;
  const ms = Date.parse(expiresAt);
  if (Number.isNaN(ms)) return true;
  return ms > now.getTime();
}

export function resolveUserEntitlements(
  input: EntitlementResolutionInput
): ResolvedUserEntitlements {
  const now = input.now ?? new Date();
  const matrix = input.matrix ?? LAUNCH_MODE_MATRIX;
  const subs = input.subscriptions ?? [];
  const overrides = input.overrides ?? [];

  // Priority 2: Active non-expired VIP / Comped Grant
  const activeComped = subs.find(
    (s) => s.status === "active" && s.grantType === "comped" && isNotExpired(s.expiresAt, now)
  );

  // Priority 3: Active non-expired Paid / Trial Subscription
  const activePaid = subs.find(
    (s) =>
      s.status === "active" &&
      (s.grantType === "paid" || s.grantType === "trial") &&
      isNotExpired(s.expiresAt, now)
  );

  let effectivePlan: PlanId = "free";
  let grantType: GrantType = "free";
  let baseSource: EntitlementSource = "free_default";

  if (activeComped) {
    effectivePlan = activeComped.planId;
    grantType = "comped";
    baseSource = "comped_vip";
  } else if (activePaid) {
    effectivePlan = activePaid.planId;
    grantType = activePaid.grantType;
    baseSource = "paid_plan";
  }

  const baseValues = matrix[effectivePlan] ?? matrix.free;
  const entitlements = { ...baseValues };
  const provenance = {} as Record<FeatureKey, EntitlementSource>;
  const overridesApplied: FeatureKey[] = [];

  for (const def of FEATURE_CATALOG) {
    provenance[def.key] = baseSource;
  }

  // Priority 1: Per-User Feature Overrides (can upgrade OR restrict)
  for (const ovr of overrides) {
    if (!isNotExpired(ovr.expiresAt, now)) continue;
    (entitlements as Record<FeatureKey, unknown>)[ovr.featureKey] = ovr.value;
    provenance[ovr.featureKey] = "override";
    overridesApplied.push(ovr.featureKey);
  }

  const activeDiscount =
    input.discount && input.discount.isActive && isNotExpired(input.discount.expiresAt, now)
      ? input.discount
      : null;

  return {
    userId: input.userId,
    effectivePlan,
    grantType,
    entitlements,
    provenance,
    overridesApplied,
    activeDiscount,
    resolvedAt: now.toISOString()
  };
}

export function resolveEntitlement<K extends FeatureKey>(
  input: EntitlementResolutionInput,
  featureKey: K
): ResolvedEntitlementItem<K> {
  const now = input.now ?? new Date();
  const overrides = input.overrides ?? [];
  const matchingOverride = overrides.find(
    (o) => o.featureKey === featureKey && isNotExpired(o.expiresAt, now)
  );
  const full = resolveUserEntitlements(input);
  return {
    featureKey,
    value: full.entitlements[featureKey],
    source: full.provenance[featureKey],
    reason: matchingOverride?.reason
  };
}

export function isUnlimited(limit: number): boolean {
  return limit < 0;
}

export function canAddIndicator(
  resolved: ResolvedUserEntitlements,
  currentCount: number
): boolean {
  const cap = resolved.entitlements.max_indicators_per_chart;
  return isUnlimited(cap) || currentCount < cap;
}

export function canUseChartCount(
  resolved: ResolvedUserEntitlements,
  requestedCharts: number
): boolean {
  const cap = resolved.entitlements.max_charts_per_layout;
  return isUnlimited(cap) || requestedCharts <= cap;
}

export function canAddDrawing(
  resolved: ResolvedUserEntitlements,
  currentCount: number
): boolean {
  const cap = resolved.entitlements.max_drawings_per_symbol;
  return isUnlimited(cap) || currentCount < cap;
}

export function canAddAlert(resolved: ResolvedUserEntitlements, currentCount: number): boolean {
  const cap = resolved.entitlements.max_active_alerts;
  return isUnlimited(cap) || currentCount < cap;
}

export function canReplayTimeframe(
  resolved: ResolvedUserEntitlements,
  timeframe: string
): boolean {
  const minTf = resolved.entitlements.bar_replay_min_timeframe;
  return timeframeToMinutes(timeframe) >= timeframeToMinutes(minTf);
}
