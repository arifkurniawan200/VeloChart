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
  targetPlanLabel: z.string().default("Pro / Elite"),
  affiliateName: z.string().optional(),
  affiliateEmail: z.string().optional(),
  commissionPct: z.number().min(0).max(50).optional()
});

const CreateAlertSchema = z.object({
  userId: z.string().default("u1"),
  symbol: z.string().min(1),
  timeframe: z.string().default("15m"),
  condition: z.string().min(1),
  channels: z.array(z.string()).default(["desktop"]),
  webhookUrl: z.string().optional()
});

const TestWebhookSchema = z.object({
  symbol: z.string().default("BTCUSDT"),
  price: z.number().default(98500),
  condition: z.string().default("Price Crossing Up 98,500"),
  template: z
    .enum(["standard_json", "3commas", "cornix", "telegram_vip", "discord"])
    .default("3commas"),
  slPct: z.number().default(1.5),
  tpPct: z.number().default(3.0),
  webhookUrl: z.string().optional()
});

const CheckoutSchema = z.object({
  userId: z.string().default("u3"),
  planId: z.enum(["pro", "elite"]).optional(),
  addonId: z.enum(["idx_live_pass", "us_live_pass"]).optional(),
  provider: z.enum(["midtrans", "xendit", "stripe"]).default("midtrans"),
  currency: z.enum(["IDR", "USD"]).default("IDR"),
  promoCode: z.string().optional()
});

export function createCoreApp(store = new CoreApiStore()) {
  const app = new Hono();

  const rawCorsOrigins = process.env.CORS_ORIGINS?.trim();
  const allowedOrigins =
    rawCorsOrigins && rawCorsOrigins !== "*"
      ? rawCorsOrigins
          .split(",")
          .map((s) => s.trim().replace(/\/+$/, ""))
          .filter(Boolean)
      : null;

  app.use(
    "*",
    cors({
      origin: (origin) => {
        if (!allowedOrigins) return "*";
        const normalized = origin.replace(/\/+$/, "");
        return allowedOrigins.includes(normalized) ? origin : "";
      }
    })
  );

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
    c.header("Cache-Control", "no-cache, no-transform");
    c.header("X-Accel-Buffering", "no");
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
      affiliateName: parsed.data.affiliateName || undefined,
      affiliateEmail: parsed.data.affiliateEmail || undefined,
      commissionPct: parsed.data.commissionPct ?? 0,
      attributedRevenueUsd: 0,
      isActive: true
    };
    store.promos.unshift(record);
    store.addAudit(
      "PROMO_CREATED",
      "promo",
      code,
      `${record.discountValue}% off, max ${record.maxRedemptions} uses${
        record.affiliateName ? ` (Partner: ${record.affiliateName} ${record.commissionPct}%)` : ""
      }`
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

  app.get("/api/admin/affiliates", (c) => c.json(store.getAffiliateSummary()));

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

  app.post("/api/alerts/test-webhook", async (c) => {
    const body = await c.req.json().catch(() => null);
    const parsed = TestWebhookSchema.safeParse(body);
    if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);

    const { symbol, price, condition, template, slPct, tpPct, webhookUrl } = parsed.data;
    const slPrice = Number((price * (1 - slPct / 100)).toFixed(2));
    const tpPrice = Number((price * (1 + tpPct / 100)).toFixed(2));

    let payload: unknown;
    if (template === "3commas") {
      payload = {
        action: "start_deal",
        pair: symbol,
        signal_price: price,
        take_profit_pct: tpPct,
        stop_loss_pct: slPct,
        comment: `VeloChart: ${condition}`
      };
    } else if (template === "cornix") {
      payload = {
        signal_type: "LONG",
        symbol,
        entry_zone: [price],
        take_profits: [tpPrice],
        stop_loss: slPrice,
        source: "VeloChart Alert Worker"
      };
    } else if (template === "telegram_vip") {
      payload = {
        parse_mode: "Markdown",
        text: `🚀 *VIP SIGNAL · ${symbol}*\n*Trigger:* ${condition}\n*Entry:* \`${price}\`\n*TP (+${tpPct}%):* \`${tpPrice}\`\n*SL (-${slPct}%):* \`${slPrice}\``
      };
    } else if (template === "discord") {
      payload = {
        embeds: [
          {
            title: `VeloChart Alert · ${symbol}`,
            description: condition,
            fields: [
              { name: "Price", value: String(price), inline: true },
              { name: "TP / SL", value: `${tpPrice} / ${slPrice}`, inline: true }
            ]
          }
        ]
      };
    } else {
      payload = {
        event: "alert.triggered",
        symbol,
        price,
        condition,
        tpPrice,
        slPrice,
        webhookUrl: webhookUrl || "https://bot.example.com/webhook"
      };
    }

    return c.json({
      ok: true,
      delivered: true,
      latencyMs: 14,
      template,
      targetUrl: webhookUrl || "(dry-run sandbox)",
      payload
    });
  });

  app.delete("/api/alerts/:id", (c) => {
    const id = c.req.param("id");
    store.alerts = store.alerts.filter((a) => a.id !== id);
    return c.json({ ok: true });
  });

  // Billing Checkout, Settlement & 7-Day Reverse Trial
  app.post("/api/billing/checkout", async (c) => {
    const body = await c.req.json().catch(() => null);
    const parsed = CheckoutSchema.safeParse(body);
    if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);
    return c.json(store.calculateCheckout(parsed.data));
  });

  app.post("/api/billing/complete", async (c) => {
    const body = await c.req.json().catch(() => null);
    const parsed = CheckoutSchema.safeParse(body);
    if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);
    return c.json(store.completeCheckout(parsed.data));
  });

  app.post("/api/billing/reverse-trial", async (c) => {
    const body = await c.req.json().catch(() => ({}));
    const userId = typeof body?.userId === "string" && body.userId ? body.userId : "u3";
    const days = typeof body?.days === "number" ? body.days : 7;
    return c.json(store.startReverseTrial(userId, days));
  });

  return app;
}
