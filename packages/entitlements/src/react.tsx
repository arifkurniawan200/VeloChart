import { createContext, useContext, type ReactNode } from "react";
import { LAUNCH_MODE_MATRIX, type FeatureKey, type FeatureValueMap } from "./catalog.js";
import { resolveUserEntitlements, type ResolvedUserEntitlements } from "./resolver.js";

const defaultResolved = resolveUserEntitlements({
  userId: "guest-launch",
  matrix: LAUNCH_MODE_MATRIX
});

const EntitlementContext = createContext<ResolvedUserEntitlements>(defaultResolved);

export interface EntitlementProviderProps {
  value: ResolvedUserEntitlements;
  children: ReactNode;
}

export function EntitlementProvider({ value, children }: EntitlementProviderProps) {
  return <EntitlementContext.Provider value={value}>{children}</EntitlementContext.Provider>;
}

export function useEntitlements(): ResolvedUserEntitlements {
  return useContext(EntitlementContext);
}

export function useFeature<K extends FeatureKey>(
  featureKey: K
): {
  value: FeatureValueMap[K];
  source: ResolvedUserEntitlements["provenance"][K];
} {
  const ctx = useEntitlements();
  return {
    value: ctx.entitlements[featureKey],
    source: ctx.provenance[featureKey]
  };
}

export interface FeatureGateProps {
  feature: FeatureKey;
  fallback?: ReactNode;
  children: ReactNode;
}

export function FeatureGate({ feature, fallback = null, children }: FeatureGateProps) {
  const { value } = useFeature(feature);
  const allowed = typeof value === "boolean" ? value : value !== 0;
  return <>{allowed ? children : fallback}</>;
}
