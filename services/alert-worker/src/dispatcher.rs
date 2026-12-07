use crate::evaluator::{DeliveryChannel, TriggeredAlert};
use serde_json::json;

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
