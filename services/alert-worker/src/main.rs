use velochart_alert_worker::dispatcher::format_webhook_payload;
use velochart_alert_worker::evaluator::{
    AlertCondition, AlertEvaluator, AlertRule, DeliveryChannel, MarketSnapshot,
};

#[tokio::main]
async fn main() {
    tracing_subscriber::fmt::init();
    tracing::info!("VeloChart Stateful Alert Worker initialized (latency budget < 50ms)");

    let mut evaluator = AlertEvaluator::new(vec![AlertRule {
        id: "bootstrap-1".into(),
        user_id: "u1".into(),
        symbol: "BTCUSDT".into(),
        timeframe: "15m".into(),
        condition: AlertCondition::PriceCrossingUp { target: 98500.0 },
        channels: vec![DeliveryChannel::Telegram, DeliveryChannel::Webhook],
        webhook_url: None,
        is_active: true,
    }]);

    let _ = evaluator.evaluate(&MarketSnapshot {
        symbol: "BTCUSDT".into(),
        price: 97420.0,
        rsi14: Some(54.2),
        ema20: Some(97100.0),
        ema50: Some(96800.0),
        ts_ms: 0,
    });

    tracing::info!("Ready to consume ticks from Redis Pub/Sub stream.");
    let sample_alert = evaluator.evaluate(&MarketSnapshot {
        symbol: "BTCUSDT".into(),
        price: 98520.0,
        rsi14: Some(61.0),
        ema20: Some(97600.0),
        ema50: Some(96900.0),
        ts_ms: 1000,
    });
    for a in sample_alert {
        for ch in &a.channels {
            tracing::info!(payload = %format_webhook_payload(ch, &a), "Prepared alert webhook");
        }
    }
}
