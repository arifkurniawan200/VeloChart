use crate::evaluator::{DeliveryChannel, TriggeredAlert};
use serde::{Deserialize, Serialize};
use serde_json::json;

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum BotTemplate {
    StandardJson,
    ThreeCommas,
    CornixSignal,
    TelegramVipChannel,
}

pub fn format_webhook_payload(channel: &DeliveryChannel, alert: &TriggeredAlert) -> serde_json::Value {
    match channel {
        DeliveryChannel::Telegram => json!({
            "parse_mode": "Markdown",
            "text": format!(
                "🔔 *VeloChart Alert*\n*Symbol:* `{}`\n*Price:* `{}`\n*Trigger:* {}",
                alert.symbol, alert.price, alert.message
            )
        }),
        DeliveryChannel::Discord => json!({
            "embeds": [{
                "title": format!("VeloChart Alert · {}", alert.symbol),
                "description": alert.message,
                "color": 3899638,
                "fields": [
                    { "name": "Price", "value": alert.price.to_string(), "inline": true },
                    { "name": "Alert ID", "value": alert.alert_id, "inline": true }
                ]
            }]
        }),
        DeliveryChannel::Webhook | DeliveryChannel::Desktop => json!({
            "event": "alert.triggered",
            "alert_id": alert.alert_id,
            "user_id": alert.user_id,
            "symbol": alert.symbol,
            "price": alert.price,
            "message": alert.message,
            "triggered_at_ms": alert.triggered_at_ms
        }),
    }
}

pub fn format_bot_template_payload(
    template: BotTemplate,
    alert: &TriggeredAlert,
    sl_pct: f64,
    tp_pct: f64,
) -> serde_json::Value {
    let sl_price = (alert.price * (1.0 - sl_pct / 100.0) * 100.0).round() / 100.0;
    let tp_price = (alert.price * (1.0 + tp_pct / 100.0) * 100.0).round() / 100.0;

    match template {
        BotTemplate::StandardJson => format_webhook_payload(&DeliveryChannel::Webhook, alert),
        BotTemplate::ThreeCommas => json!({
            "action": "start_deal",
            "pair": alert.symbol,
            "signal_price": alert.price,
            "take_profit_pct": tp_pct,
            "stop_loss_pct": sl_pct,
            "comment": format!("VeloChart: {}", alert.message),
            "timestamp_ms": alert.triggered_at_ms
        }),
        BotTemplate::CornixSignal => json!({
            "signal_type": "LONG",
            "symbol": alert.symbol,
            "entry_zone": [alert.price],
            "take_profits": [tp_price],
            "stop_loss": sl_price,
            "leverage": "Isolated 5x",
            "source": "VeloChart Alert Worker"
        }),
        BotTemplate::TelegramVipChannel => json!({
            "parse_mode": "Markdown",
            "text": format!(
                "🚀 *VIP SIGNAL · {}*\n*Trigger:* {}\n*Entry:* `{}`\n*TP (+{:.1}%):* `{}`\n*SL (-{:.1}%):* `{}`\n_Powered by VeloChart_",
                alert.symbol, alert.message, alert.price, tp_pct, tp_price, sl_pct, sl_price
            )
        }),
    }
}
