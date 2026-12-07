-- Seed VeloChart Launch Mode (Unlimited Community Access by Default)
-- Canonical 13 feature_keys across Free, Pro ($12), and Elite ($29)

INSERT INTO plans (id, name, price_usd, price_idr, is_public, sort_order) VALUES
  ('free',  'Free',  0.00,  0,      TRUE, 1),
  ('pro',   'Pro',   12.00, 199000, TRUE, 2),
  ('elite', 'Elite', 29.00, 479000, TRUE, 3)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  price_usd = EXCLUDED.price_usd,
  price_idr = EXCLUDED.price_idr;

INSERT INTO features (feature_key, label, value_type, description) VALUES
  ('max_indicators_per_chart', 'Max Indicators per Chart', 'integer', 'Maximum indicators overlaid or sub-paned per chart (-1 = unlimited)'),
  ('max_charts_per_layout', 'Charts per Layout', 'integer', 'Maximum simultaneous chart panes in a workspace grid'),
  ('max_drawings_per_symbol', 'Max Drawings per Symbol', 'integer', 'Saved drawing objects allowed per symbol (-1 = unlimited)'),
  ('historical_bars_limit', 'Historical Bars Limit', 'integer', 'Historical OHLCV bars loaded per request (-1 = unlimited)'),
  ('bar_replay_min_timeframe', 'Bar Replay Min Timeframe', 'enum', 'Minimum timeframe allowed for Bar Replay (1m, 1H, 1D)'),
  ('custom_timeframes_enabled', 'Custom Timeframes', 'boolean', 'Allow arbitrary custom intervals like 2m, 3m, 7m, 45m'),
  ('custom_scripts_enabled', 'VeloScript IDE & Backtester', 'boolean', 'Enable VeloScript custom indicator/strategy editor and backtester'),
  ('max_active_alerts', 'Max Active Alerts', 'integer', 'Concurrent active price/indicator/drawing alerts (-1 = unlimited)'),
  ('webhooks_enabled', 'Alert Webhooks (TG / Discord / JSON)', 'boolean', 'Dispatch alert triggers to Telegram, Discord, and Custom JSON Webhook'),
  ('idx_realtime_feed', 'IDX Real-Time Feed (BEI)', 'boolean', 'Official real-time Indonesia Stock Exchange feed (false = 15m delayed)'),
  ('us_realtime_feed', 'US Real-Time Consolidated Tape', 'boolean', 'Real-time NASDAQ/NYSE consolidated feed (false = delayed)'),
  ('desktop_multi_monitor', 'Desktop Multi-Monitor Windows', 'boolean', 'Detachable synchronized chart windows in Tauri Desktop'),
  ('ads_disabled', 'Zero Ads Experience', 'boolean', 'Hide promotional banners across terminal')
ON CONFLICT (feature_key) DO UPDATE SET
  label = EXCLUDED.label,
  value_type = EXCLUDED.value_type,
  description = EXCLUDED.description;

-- Launch Mode default matrix (Free tier unlocked for early community growth)
INSERT INTO plan_features (plan_id, feature_key, value_json) VALUES
  -- FREE (Launch Mode)
  ('free', 'max_indicators_per_chart', '{"v": -1}'),
  ('free', 'max_charts_per_layout', '{"v": 8}'),
  ('free', 'max_drawings_per_symbol', '{"v": -1}'),
  ('free', 'historical_bars_limit', '{"v": -1}'),
  ('free', 'bar_replay_min_timeframe', '{"v": "1m"}'),
  ('free', 'custom_timeframes_enabled', '{"v": true}'),
  ('free', 'custom_scripts_enabled', '{"v": true}'),
  ('free', 'max_active_alerts', '{"v": -1}'),
  ('free', 'webhooks_enabled', '{"v": true}'),
  ('free', 'idx_realtime_feed', '{"v": false}'),
  ('free', 'us_realtime_feed', '{"v": false}'),
  ('free', 'desktop_multi_monitor', '{"v": true}'),
  ('free', 'ads_disabled', '{"v": true}'),
  -- PRO ($12/mo)
  ('pro', 'max_indicators_per_chart', '{"v": 25}'),
  ('pro', 'max_charts_per_layout', '{"v": 4}'),
  ('pro', 'max_drawings_per_symbol', '{"v": -1}'),
  ('pro', 'historical_bars_limit', '{"v": 50000}'),
  ('pro', 'bar_replay_min_timeframe', '{"v": "1m"}'),
  ('pro', 'custom_timeframes_enabled', '{"v": true}'),
  ('pro', 'custom_scripts_enabled', '{"v": true}'),
  ('pro', 'max_active_alerts', '{"v": 100}'),
  ('pro', 'webhooks_enabled', '{"v": true}'),
  ('pro', 'idx_realtime_feed', '{"v": false}'),
  ('pro', 'us_realtime_feed', '{"v": false}'),
  ('pro', 'desktop_multi_monitor', '{"v": true}'),
  ('pro', 'ads_disabled', '{"v": true}'),
  -- ELITE ($29/mo)
  ('elite', 'max_indicators_per_chart', '{"v": -1}'),
  ('elite', 'max_charts_per_layout', '{"v": 8}'),
  ('elite', 'max_drawings_per_symbol', '{"v": -1}'),
  ('elite', 'historical_bars_limit', '{"v": -1}'),
  ('elite', 'bar_replay_min_timeframe', '{"v": "1m"}'),
  ('elite', 'custom_timeframes_enabled', '{"v": true}'),
  ('elite', 'custom_scripts_enabled', '{"v": true}'),
  ('elite', 'max_active_alerts', '{"v": -1}'),
  ('elite', 'webhooks_enabled', '{"v": true}'),
  ('elite', 'idx_realtime_feed', '{"v": true}'),
  ('elite', 'us_realtime_feed', '{"v": true}'),
  ('elite', 'desktop_multi_monitor', '{"v": true}'),
  ('elite', 'ads_disabled', '{"v": true}')
ON CONFLICT (plan_id, feature_key) DO UPDATE SET
  value_json = EXCLUDED.value_json;

-- Sample Users & Admin
INSERT INTO users (id, email, display_name, role) VALUES
  ('00000000-0000-0000-0000-000000000001', 'owner@velochart.io', 'VeloChart Owner', 'admin'),
  ('00000000-0000-0000-0000-000000000101', 'raka@indoquant.id', 'Raka Pratama', 'user'),
  ('00000000-0000-0000-0000-000000000102', 'nadia@alpha.co', 'Nadia Kusuma', 'user'),
  ('00000000-0000-0000-0000-000000000103', 'dimas.fx@gmail.com', 'Dimas Wijaya', 'user'),
  ('00000000-0000-0000-0000-000000000104', 'sinta@tradecraft.id', 'Sinta Maharani', 'user'),
  ('00000000-0000-0000-0000-000000000105', 'kevin@scalp.io', 'Kevin Tan', 'user'),
  ('00000000-0000-0000-0000-000000000106', 'bima@bot.dev', 'Bima Saputra', 'user')
ON CONFLICT (email) DO NOTHING;

-- Sample Promo & KOL Affiliate Codes
INSERT INTO promo_codes (code, discount_type, discount_value, max_redemptions, redeemed_count, target_plan_id, affiliate_name, affiliate_email, commission_pct, attributed_revenue_usd, is_active) VALUES
  ('EARLYBIRD50',  'percent', 50.00, 200, 142, 'pro',   NULL,               NULL,                0.00,  0.00,   TRUE),
  ('IDXTRADER25',  'percent', 25.00, 500, 68,  'elite', NULL,               NULL,                0.00,  0.00,   TRUE),
  ('INDOQUANT25',  'percent', 25.00, 1000, 34, 'pro',   'Raka · IndoQuant', 'raka@indoquant.id', 25.00, 306.00, TRUE),
  ('SCALPERPRO20', 'percent', 20.00, 500, 19,  'pro',   'Kevin · Scalp.io', 'kevin@scalp.io',    20.00, 182.40, TRUE),
  ('LAUNCHFREE',   'percent', 100.00, 50, 50,  'pro',   NULL,               NULL,                0.00,  0.00,   FALSE)
ON CONFLICT (code) DO NOTHING;

-- Sample Overrides & Audit Seed
INSERT INTO user_entitlement_overrides (user_id, feature_key, value_json, reason, granted_by) VALUES
  ('00000000-0000-0000-0000-000000000102', 'idx_realtime_feed', '{"v": true}', 'Early Bird + IDX Beta Tester', '00000000-0000-0000-0000-000000000001'),
  ('00000000-0000-0000-0000-000000000106', 'max_indicators_per_chart', '{"v": 1}', 'Rate-limit abuse restriction', '00000000-0000-0000-0000-000000000001')
ON CONFLICT (user_id, feature_key) DO NOTHING;
