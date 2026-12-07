import {
  FEATURE_CATALOG,
  PLANS,
  type FeatureKey,
  type PlanId
} from "@velochart/entitlements";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { streamSSE } from "hono/streaming";
import { z } from "zod";
import { CoreApiStore } from "./store.js";

const UpdateCellSchema = z.object({
  value: z.union([z.boolean(), z.number().int().min(-1).max(1000000), z.enum(["1m", "1H", "1D"])])
});

const PresetSchema = z.object({
  preset: z.enum(["launch", "monetization"])
});

const UpdateUserAccessSchema = z.object({
  vip: z.boolean(),
  vipTier: z.enum(["free", "pro", "elite"]),
  vipExpiryLabel: z.string().min(1),
  discountPct: z.number().min(0).max(100),
  overrides: z.array(
    z.object({
      featureKey: z.enum([
        "max_indicators_per_chart",
        "max_charts_per_layout",
        "max_drawings_per_symbol",
        "historical_bars_limit",
        "bar_replay_min_timeframe",
        "custom_timeframes_enabled",
        "custom_scripts_enabled",
        "max_active_alerts",
        "webhooks_enabled",
        "idx_realtime_feed",
        "us_realtime_feed",
        "desktop_multi_monitor",
        "ads_disabled"
      ]),
      value: z.union([z.boolean(), z.number().int(), z.string()]),
      reason: z.string(),
      expiresAt: z.string().nullable().optional()
    })
  ),
  reason: z.string()
});

const CreatePromoSchema = z.object({
  code: z.string().min(2).max(32),
  discountValue: z.number().min(1).max(100),
  maxRedemptions: z.number().int().min(1).max(100000),
  targetPlanLabel: z.string().default("Pro / Elite")
});

const CreateAlertSchema = z.object({
  userId: z.string().default("u1"),
  symbol: z.string().min(1),
  timeframe: z.string().default("15m"),
  condition: z.string().min(1),
  channels: z.array(z.string()).default(["desktop"]),
  webhookUrl: z.string().optional()
});

const CheckoutSchema = z.object({
  userId: z.string().default("u3"),
  planId: z.enum(["pro", "elite"]),
  provider: z.enum(["midtrans", "xendit", "stripe"]).default("midtrans"),
  currency: z.enum(["IDR", "USD"]).default("IDR"),
  promoCode: z.string().optional()
});

export function createCoreApp(store = new CoreApiStore()) {
  const app = new Hono();

  app.use("*", cors());

  app.get("/health", (c) =>
    c.json({
      status: "ok",
      service: "velochart-core-api",
      presetMode: store.presetMode,
      cacheVersion: store.cacheVersion
    })
  );

  // Real-time SSE stream (< 2s Entitlement Sync)
  app.get("/api/entitlements/stream", (c) => {
    return streamSSE(c, async (stream) => {
      let open = true;
      await stream.writeSSE({
        event: "connected",
        data: JSON.stringify({ cacheVersion: store.cacheVersion, presetMode: store.presetMode })
      });

      const unsub = store.subscribe((ev) => {
        if (!open) return;
        void stream.writeSSE({
          event: ev.type,
          data: JSON.stringify(ev)
        });
      });

      stream.onAbort(() => {
        open = false;
        unsub();
      });

      while (open) {
        await stream.sleep(15000);
        if (open) {
          await stream.writeSSE({ event: "ping", data: String(Date.now()) });
        }
      }
    });
  });

  app.get("/api/entitlements/:userId", (c) => {
    const userId = c.req.param("userId");
    return c.json({
      cacheVersion: store.cacheVersion,
      presetMode: store.presetMode,
      ...store.resolveForUser(userId)
    });
  });

  // Admin Control Plane Endpoints
  app.get("/api/admin/overview", (c) => c.json(store.getOverview()));

  app.get("/api/admin/matrix", (c) =>
    c.json({
      presetMode: store.presetMode,
      cacheVersion: store.cacheVersion,
      plans: PLANS,
      features: FEATURE_CATALOG,
      matrix: store.matrix
    })
  );

  app.put("/api/admin/matrix/:planId/:featureKey", async (c) => {
    const planId = c.req.param("planId") as PlanId;
    const featureKey = c.req.param("featureKey") as FeatureKey;
    if (!(planId in store.matrix)) return c.json({ error: "Unknown planId" }, 404);
    const body = await c.req.json().catch(() => null);
    const parsed = UpdateCellSchema.safeParse(body);
    if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);
    store.updateMatrixCell(planId, featureKey, parsed.data.value);
    return c.json({ ok: true, matrix: store.matrix });
  });

  app.post("/api/admin/matrix/preset", async (c) => {
    const body = await c.req.json().catch(() => null);
    const parsed = PresetSchema.safeParse(body);
    if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);
    store.setPreset(parsed.data.preset);
    return c.json({
      ok: true,
      presetMode: store.presetMode,
      cacheVersion: store.cacheVersion,
      matrix: store.matrix
    });
  });

  app.post("/api/admin/matrix/publish", (c) => {
    const result = store.publishMatrix();
    return c.json({ ok: true, ...result });
  });

  app.get("/api/admin/users", (c) => {
    const enriched = store.users.map((u) => ({
      ...u,
      resolved: store.resolveForUser(u.id)
    }));
    return c.json({ users: enriched });
  });

  app.put("/api/admin/users/:userId/access", async (c) => {
    const userId = c.req.param("userId");
    const body = await c.req.json().catch(() => null);
    const parsed = UpdateUserAccessSchema.safeParse(body);
    if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);
    const updated = store.updateUserAccess(userId, {
      vip: parsed.data.vip,
      vipTier: parsed.data.vipTier,
      vipExpiryLabel: parsed.data.vipExpiryLabel,
      discountPct: parsed.data.discountPct,
      overrides: parsed.data.overrides as Parameters<typeof store.updateUserAccess>[1]["overrides"],
      reason: parsed.data.reason
    });
    if (!updated) return c.json({ error: "User not found" }, 404);
    return c.json({ ok: true, user: updated, resolved: store.resolveForUser(updated.id) });
  });

  app.get("/api/admin/promos", (c) => c.json({ promos: store.promos }));

  app.post("/api/admin/promos", async (c) => {
    const body = await c.req.json().catch(() => null);
    const parsed = CreatePromoSchema.safeParse(body);
    if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);
    const code = parsed.data.code.trim().toUpperCase();
    const record = {
      code,
      discountType: "percent" as const,
      discountValue: parsed.data.discountValue,
      maxRedemptions: parsed.data.maxRedemptions,
      redeemedCount: 0,
      targetPlanLabel: parsed.data.targetPlanLabel,
      targetPlanId: "pro" as PlanId,
      isActive: true
    };
    store.promos.unshift(record);
    store.addAudit(
      "PROMO_CREATED",
      "promo",
      code,
      `${record.discountValue}% off, max ${record.maxRedemptions} uses`
    );
    return c.json({ ok: true, promo: record }, 201);
  });

  app.patch("/api/admin/promos/:code", async (c) => {
    const code = c.req.param("code").toUpperCase();
    const promo = store.promos.find((p) => p.code === code);
    if (!promo) return c.json({ error: "Promo not found" }, 404);
    promo.isActive = !promo.isActive;
    store.addAudit("PROMO_TOGGLED", "promo", code, `is_active = ${promo.isActive}`);
    return c.json({ ok: true, promo });
  });

  app.get("/api/admin/audit-logs", (c) => c.json({ auditLogs: store.auditLogs }));

  // Workspaces & Alerts
  app.get("/api/workspaces", (c) => c.json({ workspaces: store.workspaces }));

  app.post("/api/workspaces", async (c) => {
    const body = await c.req.json().catch(() => ({}));
    const ws = {
      id: `ws_${Date.now()}`,
      userId: String(body.userId ?? "u1"),
      name: String(body.name ?? "Custom Layout"),
      layoutJson: (body.layoutJson as Record<string, unknown>) ?? {},
      updatedAt: new Date().toISOString()
    };
    store.workspaces.unshift(ws);
    return c.json({ ok: true, workspace: ws }, 201);
  });

  app.get("/api/alerts", (c) => c.json({ alerts: store.alerts }));

  app.post("/api/alerts", async (c) => {
    const body = await c.req.json().catch(() => null);
    const parsed = CreateAlertSchema.safeParse(body);
    if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);
    const alert = {
      id: `al_${Date.now()}`,
      ...parsed.data,
      isActive: true,
      createdAt: new Date().toISOString()
    };
    store.alerts.unshift(alert);
    return c.json({ ok: true, alert }, 201);
  });

  app.delete("/api/alerts/:id", (c) => {
    const id = c.req.param("id");
    store.alerts = store.alerts.filter((a) => a.id !== id);
    return c.json({ ok: true });
  });

  // Billing Checkout with Automatic Discount / Promo Deduction
  app.post("/api/billing/checkout", async (c) => {
    const body = await c.req.json().catch(() => null);
    const parsed = CheckoutSchema.safeParse(body);
    if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);
    return c.json(store.calculateCheckout(parsed.data));
  });

  return app;
}
