import {
  FEATURE_CATALOG,
  type FeatureKey,
  type FeatureOverrideRecord,
  type PlanFeatureMatrix,
  type PlanId
} from "@velochart/entitlements";
import { Badge, Button, Drawer, Switch, Toast } from "@velochart/ui";
import { useEffect, useState } from "react";
import {
  INITIAL_AUDIT,
  INITIAL_PROMOS,
  INITIAL_USERS,
  TERMINAL_APP_URL,
  apiCreatePromo,
  apiPublishMatrix,
  apiSaveUserAccess,
  apiSetPreset,
  apiStartReverseTrial,
  apiTogglePromo,
  apiUpdateMatrixCell,
  computeLocalAffiliates,
  computeUserPreview,
  loadAdminBootstrap,
  persistLocalControlPlane,
  type AdminAffiliateSummary,
  type AdminAuditRecord,
  type AdminPromoRecord,
  type AdminUserRecord
} from "./api/client.js";

type AdminView = "matrix" | "users" | "promos" | "affiliates" | "audit";
type UserFilter = "all" | "paid" | "vip" | "override";

const VIEW_TITLES: Record<AdminView, string> = {
  matrix: "Feature Matrix & Pricing Plans",
  users: "Users, Free VIP Grants & Overrides",
  promos: "Promo Codes & Personal Discounts",
  affiliates: "KOL Affiliate Partners & Reverse Trials",
  audit: "Immutable Entitlement Audit Log"
};

export function App() {
  const [view, setView] = useState<AdminView>("matrix");
  const [connectedApi, setConnectedApi] = useState(false);
  const [presetMode, setPresetMode] = useState<"launch" | "monetization">("launch");
  const [mrrUsd, setMrrUsd] = useState(14820);
  const [paidSubscribers, setPaidSubscribers] = useState(842);
  const [matrix, setMatrix] = useState<PlanFeatureMatrix | null>(null);
  const [users, setUsers] = useState<AdminUserRecord[]>(INITIAL_USERS);
  const [promos, setPromos] = useState<AdminPromoRecord[]>(INITIAL_PROMOS);
  const [affiliates, setAffiliates] = useState<AdminAffiliateSummary>(() =>
    computeLocalAffiliates(INITIAL_PROMOS)
  );
  const [auditLogs, setAuditLogs] = useState<AdminAuditRecord[]>(INITIAL_AUDIT);

  const [userSearch, setUserSearch] = useState("");
  const [userFilter, setUserFilter] = useState<UserFilter>("all");
  const [editingUser, setEditingUser] = useState<AdminUserRecord | null>(null);

  const [promoCodeInput, setPromoCodeInput] = useState("");
  const [promoPctInput, setPromoPctInput] = useState(30);
  const [promoMaxInput, setPromoMaxInput] = useState(100);
  const [promoAffiliateName, setPromoAffiliateName] = useState("");
  const [promoCommissionPct, setPromoCommissionPct] = useState(20);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2400);
  };

  useEffect(() => {
    void loadAdminBootstrap().then((data) => {
      setConnectedApi(data.connectedToApi);
      setPresetMode(data.presetMode);
      setMrrUsd(data.mrrUsd);
      setPaidSubscribers(data.paidSubscribers);
      setMatrix(data.matrix);
      setUsers(data.users);
      setPromos(data.promos);
      setAffiliates(data.affiliates);
      setAuditLogs(data.auditLogs);
      if (!data.connectedToApi) {
        persistLocalControlPlane({
          presetMode: data.presetMode,
          matrix: data.matrix,
          users: data.users,
          promos: data.promos,
          auditLogs: data.auditLogs
        });
      }
    });
  }, []);

  const appendAudit = (action: string, targetId: string, detail: string): AdminAuditRecord[] => {
    const next: AdminAuditRecord[] = [
      {
        id: auditLogs.length + 10,
        timestamp: new Date().toISOString(),
        admin: "owner@velochart.io",
        action,
        targetId,
        detail
      },
      ...auditLogs
    ];
    setAuditLogs(next);
    return next;
  };

  const handleMatrixChange = (
    planId: PlanId,
    key: FeatureKey,
    value: boolean | number | string
  ) => {
    if (!matrix) return;
    const nextMatrix: PlanFeatureMatrix = {
      ...matrix,
      [planId]: {
        ...matrix[planId],
        [key]: value
      }
    };
    setMatrix(nextMatrix);
    persistLocalControlPlane({ presetMode, matrix: nextMatrix, users, promos, auditLogs });
    void apiUpdateMatrixCell(planId, key, value as never);
  };

  const handleApplyPreset = async (mode: "launch" | "monetization") => {
    const nextMatrix = await apiSetPreset(mode);
    setPresetMode(mode);
    setMatrix(nextMatrix);
    const nextAudit = appendAudit(
      "PRESET_APPLIED",
      "all_plans",
      `Switched global preset to ${mode.toUpperCase()}`
    );
    persistLocalControlPlane({
      presetMode: mode,
      matrix: nextMatrix,
      users,
      promos,
      auditLogs: nextAudit
    });
    showToast(`Applied ${mode === "launch" ? "Launch Mode (Unlimited)" : "Monetization Mode"}!`);
  };

  const handlePublish = async () => {
    await apiPublishMatrix();
    const nextAudit = appendAudit(
      "MATRIX_PUBLISHED",
      "all_plans",
      "Invalidated edge entitlements cache & pushed live update (<2s)"
    );
    if (matrix) {
      persistLocalControlPlane({ presetMode, matrix, users, promos, auditLogs: nextAudit });
    }
    showToast("Published feature matrix to Edge Cache!");
  };

  const filteredUsers = users.filter((u) => {
    const q = userSearch.trim().toLowerCase();
    const matchQ = !q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
    const hasOvr = u.overrides.length > 0;
    const matchF =
      userFilter === "all" ||
      (userFilter === "paid" && u.plan !== "free" && !u.vip) ||
      (userFilter === "vip" && u.vip) ||
      (userFilter === "override" && hasOvr);
    return matchQ && matchF;
  });

  const vipCount = users.filter((u) => u.vip).length;
  const ovrCount = users.filter((u) => u.overrides.length > 0).length;

  const getOverrideVal = (u: AdminUserRecord, key: FeatureKey) =>
    u.overrides.find((o) => o.featureKey === key)?.value;

  const setDraftOverride = (
    key: FeatureKey,
    value: boolean | number | "inherit",
    reason: string
  ) => {
    if (!editingUser) return;
    const rest = editingUser.overrides.filter((o) => o.featureKey !== key);
    const nextOverrides: FeatureOverrideRecord[] =
      value === "inherit"
        ? rest
        : [...rest, { featureKey: key, value: value as never, reason: reason || "Admin Override" }];
    setEditingUser({ ...editingUser, overrides: nextOverrides });
  };

  const handleSaveDrawer = async () => {
    if (!editingUser) return;
    await apiSaveUserAccess(editingUser);
    const nextUsers = users.map((u) => (u.id === editingUser.id ? editingUser : u));
    setUsers(nextUsers);
    const nextAudit = appendAudit(
      "USER_ENTITLEMENT_SAVED",
      editingUser.email,
      `vip=${editingUser.vip}(${editingUser.vipTier}), disc=${editingUser.discountPct}%, overrides=${editingUser.overrides.length}`
    );
    if (matrix) {
      persistLocalControlPlane({
        presetMode,
        matrix,
        users: nextUsers,
        promos,
        auditLogs: nextAudit
      });
    }
    showToast(`Saved entitlements for ${editingUser.name}`);
    setEditingUser(null);
  };

  const handleStartReverseTrial = async (user: AdminUserRecord) => {
    const res = await apiStartReverseTrial(user.id, 7);
    if (!res) return;
    const nextUsers = users.map((u) =>
      u.id === user.id
        ? {
            ...u,
            trialTier: res.trialTier,
            trialExpiresAt: res.trialExpiresAt,
            reason: u.reason || "7-Day Pro Reverse Trial"
          }
        : u
    );
    setUsers(nextUsers);
    const nextAudit = appendAudit(
      "REVERSE_TRIAL_STARTED",
      user.email,
      `7-day ${res.trialTier.toUpperCase()} trial active until ${res.trialExpiresAt.slice(0, 10)}`
    );
    if (matrix) {
      persistLocalControlPlane({
        presetMode,
        matrix,
        users: nextUsers,
        promos,
        auditLogs: nextAudit
      });
    }
    showToast(`Started 7-day Pro Reverse Trial for ${user.name}`);
  };

  const handleCreatePromo = async () => {
    const code = promoCodeInput.trim().toUpperCase();
    if (!code) return;
    const affiliateName = promoAffiliateName.trim() || undefined;
    const commissionPct = affiliateName ? promoCommissionPct : 0;
    await apiCreatePromo(code, promoPctInput, promoMaxInput, {
      affiliateName,
      commissionPct
    });
    const nextPromos: AdminPromoRecord[] = [
      {
        code,
        discountValue: promoPctInput,
        redeemedCount: 0,
        maxRedemptions: promoMaxInput,
        targetPlanLabel: "Pro / Elite",
        affiliateName,
        commissionPct,
        attributedRevenueUsd: 0,
        isActive: true
      },
      ...promos
    ];
    setPromos(nextPromos);
    setAffiliates(computeLocalAffiliates(nextPromos));
    setPromoCodeInput("");
    setPromoAffiliateName("");
    const nextAudit = appendAudit(
      "PROMO_CREATED",
      code,
      `${promoPctInput}% off, max ${promoMaxInput} uses${affiliateName ? ` (KOL: ${affiliateName} ${commissionPct}%)` : ""}`
    );
    if (matrix) {
      persistLocalControlPlane({
        presetMode,
        matrix,
        users,
        promos: nextPromos,
        auditLogs: nextAudit
      });
    }
    showToast(`Created promo ${code}`);
  };

  const handleTogglePromo = async (code: string) => {
    await apiTogglePromo(code);
    const nextPromos = promos.map((p) => (p.code === code ? { ...p, isActive: !p.isActive } : p));
    setPromos(nextPromos);
    setAffiliates(computeLocalAffiliates(nextPromos));
    const nextAudit = appendAudit("PROMO_TOGGLED", code, "Toggled coupon active status");
    if (matrix) {
      persistLocalControlPlane({
        presetMode,
        matrix,
        users,
        promos: nextPromos,
        auditLogs: nextAudit
      });
    }
  };

  return (
    <div className="grid min-h-screen grid-cols-[252px_minmax(0,1fr)] bg-[#0B0E14] text-[#F1F5F9] max-lg:grid-cols-1">
      {/* Sidebar */}
      <aside className="sticky top-0 flex h-screen flex-col gap-5 border-r border-white/10 bg-[#11151E] px-3.5 py-5 max-lg:static max-lg:h-auto">
        <div className="flex items-center justify-between px-1.5">
          <div className="flex items-center gap-2.5 text-[15px] font-bold">
            <span className="vc-mono grid h-6 w-6 place-items-center rounded-md bg-[#3B82F6] text-xs font-bold text-white">
              V
            </span>
            <span>VeloChart Admin</span>
          </div>
          <Badge variant={connectedApi ? "vip" : "override"}>
            {connectedApi ? "API LIVE" : "EDGE SYNC"}
          </Badge>
        </div>

        <nav className="flex flex-col gap-1" aria-label="Control plane navigation">
          {(
            [
              ["matrix", "Feature Matrix & Plans", "13"],
              ["users", "Users, VIP & Overrides", String(users.length)],
              ["promos", "Promo Codes & Discounts", String(promos.length)],
              ["affiliates", "KOL Affiliates & Trials", String(affiliates.partners.length)],
              ["audit", "Entitlement Audit Log", String(auditLogs.length)]
            ] as [AdminView, string, string][]
          ).map(([id, label, count]) => (
            <button
              key={id}
              type="button"
              aria-current={view === id ? "page" : undefined}
              onClick={() => setView(id)}
              className={`flex w-full cursor-pointer items-center justify-between rounded-lg border px-3 py-2 text-left text-[13px] font-semibold transition-colors ${
                view === id
                  ? "border-[#3B82F6]/40 bg-[#3B82F6]/15 text-blue-300"
                  : "border-transparent text-[#94A3B8] hover:bg-[#1E2536] hover:text-[#F1F5F9]"
              }`}
            >
              <span>{label}</span>
              <span className="vc-mono text-[11px]">{count}</span>
            </button>
          ))}
        </nav>

        <a
          href={TERMINAL_APP_URL}
          target="_blank"
          rel="noreferrer"
          className="mt-auto rounded-lg border border-white/10 bg-[#171C28] px-3 py-2.5 text-center text-xs font-semibold text-[#F1F5F9] hover:border-[#3B82F6]"
        >
          ← Open Trading Terminal
        </a>
      </aside>

      {/* Main Content */}
      <main className="mx-auto flex w-full max-w-[1320px] flex-col gap-5 px-7 py-6 max-sm:px-4">
        <header className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <div className="vc-mono mb-1 text-[11px] font-semibold text-blue-300">
              DYNAMIC ENTITLEMENT CONTROL PLANE · REDIS + SSE SYNC (&lt; 2s)
            </div>
            <h1 className="text-2xl font-bold tracking-tight">{VIEW_TITLES[view]}</h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-lg border border-white/10 bg-[#11151E] p-1">
              <button
                type="button"
                onClick={() => void handleApplyPreset("launch")}
                className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-semibold ${
                  presetMode === "launch"
                    ? "bg-[#10B981]/20 text-emerald-300"
                    : "text-[#94A3B8] hover:text-[#F1F5F9]"
                }`}
              >
                Launch Mode (Free ∞)
              </button>
              <button
                type="button"
                onClick={() => void handleApplyPreset("monetization")}
                className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-semibold ${
                  presetMode === "monetization"
                    ? "bg-[#3B82F6]/20 text-blue-300"
                    : "text-[#94A3B8] hover:text-[#F1F5F9]"
                }`}
              >
                Monetization Mode
              </button>
            </div>
            <Button variant="primary" onClick={() => void handlePublish()}>
              Publish Matrix to Edge Cache
            </Button>
          </div>
        </header>

        {/* KPI Strip */}
        <section className="grid grid-cols-4 gap-3.5 max-lg:grid-cols-2 max-sm:grid-cols-1">
          <div className="rounded-xl border border-white/10 bg-[#11151E] p-4">
            <div className="text-xs text-[#94A3B8]">Monthly Recurring Revenue</div>
            <div className="vc-mono mt-1 text-2xl font-bold">${mrrUsd.toLocaleString("en-US")}</div>
            <div className="vc-mono mt-1 text-[11px] text-emerald-400">
              Midtrans QRIS + Xendit + Stripe
            </div>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#11151E] p-4">
            <div className="text-xs text-[#94A3B8]">Paid Subscribers</div>
            <div className="vc-mono mt-1 text-2xl font-bold">{paidSubscribers}</div>
            <div className="vc-mono mt-1 text-[11px] text-emerald-400">
              Pro $12 (Rp199k) · Elite $29 (Rp479k)
            </div>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#11151E] p-4">
            <div className="text-xs text-[#94A3B8]">Comped VIP Users (Free)</div>
            <div className="vc-mono mt-1 text-2xl font-bold">{vipCount}</div>
            <div className="vc-mono mt-1 text-[11px] text-emerald-400">
              100% free via Admin Grant
            </div>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#11151E] p-4">
            <div className="text-xs text-[#94A3B8]">Active Per-User Overrides</div>
            <div className="vc-mono mt-1 text-2xl font-bold">{ovrCount}</div>
            <div className="vc-mono mt-1 text-[11px] text-amber-300">
              Priority: Override &gt; VIP &gt; Plan &gt; Free
            </div>
          </div>
        </section>

        {/* VIEW 1: 13-Feature Matrix */}
        {view === "matrix" && matrix ? (
          <section className="rounded-2xl border border-white/10 bg-[#11151E] p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold">Dynamic 13-Feature Matrix</h2>
                <p className="text-xs text-[#94A3B8]">
                  Ubah limit atau toggle fitur mana yang gratis vs berbayar tanpa redeploy kode
                  aplikasi.
                </p>
              </div>
              <span className="vc-mono text-[11px] text-[#64748B]">-1 = Unlimited</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] border-collapse">
                <thead>
                  <tr className="vc-mono border-b border-white/10 text-left text-[11px] uppercase text-[#64748B]">
                    <th className="px-3 py-2.5">Feature Key</th>
                    <th className="px-3 py-2.5">Free ($0)</th>
                    <th className="px-3 py-2.5">Pro ($12 / mo)</th>
                    <th className="px-3 py-2.5">Elite ($29 / mo)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10 text-sm">
                  {FEATURE_CATALOG.map((f) => (
                    <tr key={f.key}>
                      <td className="px-3 py-3">
                        <div className="font-semibold text-[#F1F5F9]">{f.label}</div>
                        <div className="vc-mono text-[11px] text-[#64748B]">{f.key}</div>
                      </td>
                      {(["free", "pro", "elite"] as PlanId[]).map((planId) => {
                        const val = matrix[planId][f.key];
                        return (
                          <td key={planId} className="px-3 py-3">
                            {f.valueType === "boolean" ? (
                              <Switch
                                checked={Boolean(val)}
                                onChange={(next) => handleMatrixChange(planId, f.key, next)}
                                ariaLabel={`${f.label} for ${planId}`}
                              />
                            ) : f.valueType === "enum" ? (
                              <select
                                value={String(val)}
                                onChange={(e) => handleMatrixChange(planId, f.key, e.target.value)}
                                className="vc-mono rounded-md border border-white/15 bg-[#0B0E14] px-2 py-1 text-xs"
                              >
                                {(f.enumValues ?? ["1m", "1H", "1D"]).map((opt) => (
                                  <option key={opt} value={opt}>
                                    {opt}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <input
                                type="number"
                                min={-1}
                                max={1000000}
                                value={Number(val)}
                                onChange={(e) =>
                                  handleMatrixChange(
                                    planId,
                                    f.key,
                                    parseInt(e.target.value || "0", 10)
                                  )
                                }
                                className="vc-mono w-24 rounded-md border border-white/15 bg-[#0B0E14] px-2 py-1 text-xs"
                              />
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}

        {/* VIEW 2: Users, Comped VIP & Per-User Overrides */}
        {view === "users" ? (
          <section className="space-y-4 rounded-2xl border border-white/10 bg-[#11151E] p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <input
                type="search"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search trader name or email…"
                className="min-w-[250px] rounded-lg border border-white/15 bg-[#0B0E14] px-3 py-2 text-xs text-[#F1F5F9] focus:border-[#3B82F6] focus:outline-none"
              />
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ["all", "All"],
                    ["paid", "Paid"],
                    ["vip", "Free VIP"],
                    ["override", "Has Override"]
                  ] as [UserFilter, string][]
                ).map(([f, lbl]) => (
                  <button
                    key={f}
                    type="button"
                    aria-pressed={userFilter === f}
                    onClick={() => setUserFilter(f)}
                    className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-semibold ${
                      userFilter === f
                        ? "border-[#3B82F6] bg-[#3B82F6]/15 text-blue-300"
                        : "border-white/10 bg-[#171C28] text-[#94A3B8]"
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] border-collapse">
                <thead>
                  <tr className="vc-mono border-b border-white/10 text-left text-[11px] uppercase text-[#64748B]">
                    <th className="px-3 py-2.5">User</th>
                    <th className="px-3 py-2.5">Base Plan</th>
                    <th className="px-3 py-2.5">Grant / Discount</th>
                    <th className="px-3 py-2.5">Per-User Override</th>
                    <th className="px-3 py-2.5">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10 text-sm">
                  {filteredUsers.map((u) => (
                    <tr key={u.id}>
                      <td className="px-3 py-3">
                        <div className="font-semibold text-[#F1F5F9]">{u.name}</div>
                        <div className="vc-mono text-[11px] text-[#64748B]">{u.email}</div>
                      </td>
                      <td className="px-3 py-3">
                        <Badge variant={u.plan === "free" ? "free" : "paid"}>
                          {u.plan.toUpperCase()}
                        </Badge>
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex flex-wrap items-center gap-1">
                          {u.vip ? (
                            <Badge variant="vip">
                              VIP {u.vipTier.toUpperCase()} · {u.vipExpiryLabel}
                            </Badge>
                          ) : u.trialTier ? (
                            <Badge variant="paid">
                              TRIAL {u.trialTier.toUpperCase()} (7d)
                            </Badge>
                          ) : u.discountPct > 0 ? (
                            <Badge variant="override">{u.discountPct}% OFF</Badge>
                          ) : (
                            <span className="text-xs text-[#64748B]">None</span>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        {u.overrides.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {u.overrides.map((o) => (
                              <Badge
                                key={o.featureKey}
                                variant={o.value === 1 || o.value === false ? "restricted" : "override"}
                              >
                                {o.featureKey}={o.value === -1 ? "∞" : String(o.value)}
                              </Badge>
                            ))}
                          </div>
                        ) : (
                          <span className="text-xs text-[#64748B]">Inherit</span>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Button size="sm" onClick={() => setEditingUser({ ...u })}>
                            Manage Access
                          </Button>
                          {u.plan === "free" && !u.vip ? (
                            <Button
                              size="sm"
                              onClick={() => void handleStartReverseTrial(u)}
                            >
                              7d Pro Trial
                            </Button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}

        {/* VIEW 3: Promo Codes */}
        {view === "promos" ? (
          <section className="space-y-4">
            <div className="rounded-2xl border border-white/10 bg-[#11151E] p-5">
              <div className="mb-3 font-bold">Create Promo / KOL Affiliate Code</div>
              <div className="flex flex-wrap items-center gap-2.5">
                <input
                  type="text"
                  value={promoCodeInput}
                  onChange={(e) => setPromoCodeInput(e.target.value)}
                  placeholder="CODE (e.g. IDX50)"
                  className="vc-mono w-40 rounded-lg border border-white/15 bg-[#0B0E14] px-3 py-2 text-xs uppercase"
                />
                <input
                  type="number"
                  min={5}
                  max={100}
                  value={promoPctInput}
                  onChange={(e) => setPromoPctInput(Number(e.target.value))}
                  className="vc-mono w-20 rounded-lg border border-white/15 bg-[#0B0E14] px-3 py-2 text-xs"
                />
                <span className="vc-mono text-xs text-[#94A3B8]">% OFF</span>
                <input
                  type="number"
                  min={1}
                  max={5000}
                  value={promoMaxInput}
                  onChange={(e) => setPromoMaxInput(Number(e.target.value))}
                  className="vc-mono w-24 rounded-lg border border-white/15 bg-[#0B0E14] px-3 py-2 text-xs"
                />
                <span className="vc-mono text-xs text-[#94A3B8]">max uses</span>
                <input
                  type="text"
                  value={promoAffiliateName}
                  onChange={(e) => setPromoAffiliateName(e.target.value)}
                  placeholder="KOL Partner (optional)"
                  className="w-40 rounded-lg border border-white/15 bg-[#0B0E14] px-3 py-2 text-xs"
                />
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={promoCommissionPct}
                  onChange={(e) => setPromoCommissionPct(Number(e.target.value))}
                  className="vc-mono w-20 rounded-lg border border-white/15 bg-[#0B0E14] px-3 py-2 text-xs"
                />
                <span className="vc-mono text-xs text-[#94A3B8]">% comm</span>
                <Button variant="primary" onClick={() => void handleCreatePromo()}>
                  + Create Coupon
                </Button>
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#11151E] p-5">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="vc-mono border-b border-white/10 text-left text-[11px] uppercase text-[#64748B]">
                    <th className="px-3 py-2">Coupon Code</th>
                    <th className="px-3 py-2">Discount</th>
                    <th className="px-3 py-2">Redemptions</th>
                    <th className="px-3 py-2">Target Plan</th>
                    <th className="px-3 py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10 text-sm">
                  {promos.map((p) => (
                    <tr key={p.code}>
                      <td className="vc-mono px-3 py-3 font-bold">
                        {p.code}
                        {p.affiliateName ? (
                          <span className="ml-2 rounded bg-blue-500/15 px-1.5 py-0.5 text-[10px] font-normal text-blue-300">
                            {p.affiliateName}
                          </span>
                        ) : null}
                      </td>
                      <td className="vc-mono px-3 py-3">{p.discountValue}% OFF</td>
                      <td className="vc-mono px-3 py-3">
                        {p.redeemedCount} / {p.maxRedemptions}
                      </td>
                      <td className="px-3 py-3 text-xs text-[#94A3B8]">{p.targetPlanLabel}</td>
                      <td className="px-3 py-3">
                        <Switch
                          checked={p.isActive}
                          onChange={() => void handleTogglePromo(p.code)}
                          ariaLabel={`Toggle ${p.code}`}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}

        {/* VIEW 4: KOL Affiliates & Reverse Trials */}
        {view === "affiliates" ? (
          <section className="space-y-4">
            <div className="grid grid-cols-4 gap-3.5 max-lg:grid-cols-2 max-sm:grid-cols-1">
              <div className="rounded-xl border border-white/10 bg-[#11151E] p-4">
                <div className="text-xs text-[#94A3B8]">Active KOL Partners</div>
                <div className="vc-mono mt-1 text-2xl font-bold">{affiliates.partners.length}</div>
                <div className="vc-mono mt-1 text-[11px] text-blue-300">
                  Promo Attribution Engine
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-[#11151E] p-4">
                <div className="text-xs text-[#94A3B8]">Attributed Revenue</div>
                <div className="vc-mono mt-1 text-2xl font-bold text-emerald-400">
                  ${affiliates.totalRevenueUsd.toFixed(2)}
                </div>
                <div className="vc-mono mt-1 text-[11px] text-[#94A3B8]">
                  Paid upgrades via KOL codes
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-[#11151E] p-4">
                <div className="text-xs text-[#94A3B8]">Commission Payout Due</div>
                <div className="vc-mono mt-1 text-2xl font-bold text-amber-300">
                  ${affiliates.totalCommissionUsd.toFixed(2)}
                </div>
                <div className="vc-mono mt-1 text-[11px] text-[#94A3B8]">
                  20%–25% recurring revenue share
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-[#11151E] p-4">
                <div className="text-xs text-[#94A3B8]">Active Reverse Trials</div>
                <div className="vc-mono mt-1 text-2xl font-bold">
                  {users.filter((u) => Boolean(u.trialTier)).length}
                </div>
                <div className="vc-mono mt-1 text-[11px] text-blue-300">
                  7-day Pro auto-onboarding
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#11151E] p-5">
              <h2 className="mb-3 text-sm font-bold">KOL Partner Attribution &amp; Commissions</h2>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] border-collapse">
                  <thead>
                    <tr className="vc-mono border-b border-white/10 text-left text-[11px] uppercase text-[#64748B]">
                      <th className="px-3 py-2">Promo Code</th>
                      <th className="px-3 py-2">KOL Partner</th>
                      <th className="px-3 py-2">Discount</th>
                      <th className="px-3 py-2">Comm %</th>
                      <th className="px-3 py-2">Redemptions</th>
                      <th className="px-3 py-2">Attributed Rev</th>
                      <th className="px-3 py-2">Commission Due</th>
                      <th className="px-3 py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10 text-sm">
                    {affiliates.partners.map((p) => (
                      <tr key={p.code}>
                        <td className="vc-mono px-3 py-3 font-bold text-blue-300">{p.code}</td>
                        <td className="px-3 py-3">
                          <div className="font-semibold text-[#F1F5F9]">{p.affiliateName}</div>
                          <div className="vc-mono text-[11px] text-[#64748B]">
                            {p.affiliateEmail || "partner@velochart.io"}
                          </div>
                        </td>
                        <td className="vc-mono px-3 py-3">{p.discountPct}% OFF</td>
                        <td className="vc-mono px-3 py-3">{p.commissionPct}%</td>
                        <td className="vc-mono px-3 py-3">{p.redeemedCount}</td>
                        <td className="vc-mono px-3 py-3 text-emerald-400">
                          ${p.attributedRevenueUsd.toFixed(2)}
                        </td>
                        <td className="vc-mono px-3 py-3 text-amber-300">
                          ${p.commissionDueUsd.toFixed(2)}
                        </td>
                        <td className="px-3 py-3">
                          <Badge variant={p.isActive ? "vip" : "restricted"}>
                            {p.isActive ? "ACTIVE" : "PAUSED"}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        ) : null}

        {/* VIEW 5: Immutable Audit Log */}
        {view === "audit" ? (
          <section className="rounded-2xl border border-white/10 bg-[#11151E] p-5">
            <h2 className="mb-3 text-sm font-bold">Immutable Entitlement Audit Log</h2>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] border-collapse">
                <thead>
                  <tr className="vc-mono border-b border-white/10 text-left text-[11px] uppercase text-[#64748B]">
                    <th className="px-3 py-2">Timestamp</th>
                    <th className="px-3 py-2">Admin</th>
                    <th className="px-3 py-2">Action</th>
                    <th className="px-3 py-2">Target</th>
                    <th className="px-3 py-2">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10 text-xs">
                  {auditLogs.map((a) => (
                    <tr key={a.id}>
                      <td className="vc-mono px-3 py-2.5 text-[#94A3B8]">
                        {a.timestamp.replace("T", " ").slice(0, 19)} UTC
                      </td>
                      <td className="vc-mono px-3 py-2.5">{a.admin}</td>
                      <td className="px-3 py-2.5">
                        <Badge variant="paid">{a.action}</Badge>
                      </td>
                      <td className="vc-mono px-3 py-2.5">{a.targetId}</td>
                      <td className="px-3 py-2.5 text-[#CBD5E1]">{a.detail}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}
      </main>

      {/* Slide-Over User Entitlement Drawer */}
      <Drawer
        open={Boolean(editingUser)}
        onClose={() => setEditingUser(null)}
        subtitle="USER ENTITLEMENT OVERRIDE"
        title={editingUser ? `${editingUser.name} (${editingUser.email})` : ""}
      >
        {editingUser && matrix ? (
          <>
            <div className="space-y-3 rounded-xl border border-white/10 bg-[#171C28] p-3.5">
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-bold">Grant Free VIP (Comped)</div>
                  <div className="text-xs text-[#94A3B8]">Berikan akses tier berbayar 100% gratis</div>
                </div>
                <Switch
                  checked={editingUser.vip}
                  onChange={(vip) => setEditingUser({ ...editingUser, vip })}
                  ariaLabel="Toggle Free VIP"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-[11px] text-[#94A3B8]">VIP Tier</label>
                  <select
                    value={editingUser.vipTier}
                    onChange={(e) =>
                      setEditingUser({ ...editingUser, vipTier: e.target.value as PlanId })
                    }
                    className="w-full rounded-lg border border-white/15 bg-[#0B0E14] px-2.5 py-1.5 text-xs"
                  >
                    <option value="pro">Pro ($12 value)</option>
                    <option value="elite">Elite ($29 value)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-[#94A3B8]">Expiry</label>
                  <select
                    value={editingUser.vipExpiryLabel}
                    onChange={(e) =>
                      setEditingUser({ ...editingUser, vipExpiryLabel: e.target.value })
                    }
                    className="w-full rounded-lg border border-white/15 bg-[#0B0E14] px-2.5 py-1.5 text-xs"
                  >
                    <option value="Lifetime">Lifetime</option>
                    <option value="30 Days">30 Days</option>
                    <option value="90 Days">90 Days</option>
                    <option value="365 Days">365 Days</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="space-y-2 rounded-xl border border-white/10 bg-[#171C28] p-3.5">
              <div className="flex items-center justify-between">
                <span className="font-bold">Personal Discount (%)</span>
                <span className="vc-mono font-bold text-amber-300">{editingUser.discountPct}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={editingUser.discountPct}
                onChange={(e) =>
                  setEditingUser({ ...editingUser, discountPct: Number(e.target.value) })
                }
                className="w-full accent-[#3B82F6]"
              />
            </div>

            <div className="space-y-2.5 rounded-xl border border-white/10 bg-[#171C28] p-3.5">
              <div>
                <div className="font-bold">Per-User Feature Overrides</div>
                <div className="text-[11px] text-[#94A3B8]">
                  Prioritas tertinggi: bisa upgrade atau batasi user tertentu.
                </div>
              </div>

              <label className="block text-xs text-[#CBD5E1]">
                Max Indicators (-2 = inherit, -1 = unlimited, 1..50 = cap)
              </label>
              <input
                type="number"
                min={-2}
                max={100}
                value={Number(getOverrideVal(editingUser, "max_indicators_per_chart") ?? -2)}
                onChange={(e) => {
                  const n = parseInt(e.target.value || "-2", 10);
                  setDraftOverride(
                    "max_indicators_per_chart",
                    n <= -2 ? "inherit" : n,
                    editingUser.reason
                  );
                }}
                className="vc-mono w-full rounded-lg border border-white/15 bg-[#0B0E14] px-3 py-1.5 text-xs"
              />

              <label className="block text-xs text-[#CBD5E1]">IDX Real-Time Feed Override</label>
              <select
                value={
                  getOverrideVal(editingUser, "idx_realtime_feed") === undefined
                    ? "inherit"
                    : String(getOverrideVal(editingUser, "idx_realtime_feed"))
                }
                onChange={(e) =>
                  setDraftOverride(
                    "idx_realtime_feed",
                    e.target.value === "inherit" ? "inherit" : e.target.value === "true",
                    editingUser.reason
                  )
                }
                className="w-full rounded-lg border border-white/15 bg-[#0B0E14] px-2.5 py-1.5 text-xs"
              >
                <option value="inherit">Inherit from Plan / VIP</option>
                <option value="true">Force Enable (Grant)</option>
                <option value="false">Force Disable (Restrict)</option>
              </select>

              <label className="block text-xs text-[#CBD5E1]">Reason Note</label>
              <input
                type="text"
                value={editingUser.reason}
                onChange={(e) => setEditingUser({ ...editingUser, reason: e.target.value })}
                placeholder="e.g. Community Beta Tester / Abuse cap"
                className="w-full rounded-lg border border-white/15 bg-[#0B0E14] px-3 py-1.5 text-xs"
              />
            </div>

            <div>
              <div className="vc-mono mb-1.5 text-[11px] text-[#94A3B8]">
                RESOLVED EFFECTIVE ENTITLEMENTS (LIVE JSON PREVIEW)
              </div>
              <pre className="vc-mono max-h-56 overflow-auto rounded-lg border border-white/10 bg-[#0B0E14] p-3 text-[11px] text-blue-300">
                {JSON.stringify(computeUserPreview(editingUser, matrix), null, 2)}
              </pre>
            </div>

            <Button variant="primary" className="w-full py-2.5" onClick={() => void handleSaveDrawer()}>
              Save User Access &amp; Push Live Update
            </Button>
          </>
        ) : null}
      </Drawer>

      <Toast message={toast} visible={Boolean(toast)} />
    </div>
  );
}
