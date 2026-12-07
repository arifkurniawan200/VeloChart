pub mod dispatcher;
pub mod evaluator;

#[cfg(test)]
mod tests {
    use crate::dispatcher::format_webhook_payload;
    use crate::evaluator::{
        AlertCondition, AlertEvaluator, AlertRule, DeliveryChannel, MarketSnapshot,
    };

    #[test]
    fn test_crossing_up_triggers_once_and_formats_webhooks() {
        let mut eval = AlertEvaluator::new(vec![AlertRule {
            id: "al-1".into(),
            user_id: "u1".into(),
            symbol: "BTCUSDT".into(),
            timeframe: "15m".into(),
            condition: AlertCondition::PriceCrossingUp { target: 98500.0 },
            channels: vec![DeliveryChannel::Telegram, DeliveryChannel::Discord, DeliveryChannel::Webhook],
            webhook_url: Some("https://bot.example.com/hook".into()),
            is_active: true,
        }]);

        // Initial tick below target -> establishes baseline, does not fire
        let r1 = eval.evaluate(&MarketSnapshot {
            symbol: "BTCUSDT".into(),
            price: 98100.0,
            rsi14: None,
            ema20: None,
            ema50: None,
            ts_ms: 1000,
        });
        assert!(r1.is_empty());

        // Crosses above 98,500 -> triggers!
        let r2 = eval.evaluate(&MarketSnapshot {
            symbol: "BTCUSDT".into(),
            price: 98650.0,
            rsi14: None,
            ema20: None,
            ema50: None,
            ts_ms: 2000,
        });
        assert_eq!(r2.len(), 1);
        assert!(r2[0].message.contains("crossed UP 98500"));

        // Next tick above target -> already consumed (no duplicate spam)
        let r3 = eval.evaluate(&MarketSnapshot {
            symbol: "BTCUSDT".into(),
            price: 99000.0,
            rsi14: None,
            ema20: None,
            ema50: None,
            ts_ms: 3000,
        });
        assert!(r3.is_empty());

        let tg = format_webhook_payload(&DeliveryChannel::Telegram, &r2[0]);
        assert!(tg["text"].as_str().unwrap().contains("BTCUSDT"));

        let dc = format_webhook_payload(&DeliveryChannel::Discord, &r2[0]);
        assert_eq!(dc["embeds"][0]["title"], "VeloChart Alert · BTCUSDT");

        let raw = format_webhook_payload(&DeliveryChannel::Webhook, &r2[0]);
        assert_eq!(raw["event"], "alert.triggered");
    }

    #[test]
    fn test_ema_golden_cross_alert() {
        let mut eval = AlertEvaluator::new(vec![AlertRule {
            id: "al-2".into(),
            user_id: "u1".into(),
            symbol: "BBCA.JK".into(),
            timeframe: "1H".into(),
            condition: AlertCondition::EmaGoldenCross,
            channels: vec![DeliveryChannel::Desktop],
            webhook_url: None,
            is_active: true,
        }]);

        assert!(eval
            .evaluate(&MarketSnapshot {
                symbol: "BBCA.JK".into(),
                price: 10100.0,
                rsi14: Some(48.0),
                ema20: Some(10080.0),
                ema50: Some(10100.0),
                ts_ms: 1000,
            })
            .is_empty());

        let fired = eval.evaluate(&MarketSnapshot {
            symbol: "BBCA.JK".into(),
            price: 10200.0,
            rsi14: Some(55.0),
            ema20: Some(10115.0),
            ema50: Some(10102.0),
            ts_ms: 2000,
        });
        assert_eq!(fired.len(), 1);
    }

    #[test]
    fn test_bot_template_payloads() {
        use crate::dispatcher::{format_bot_template_payload, BotTemplate};
        use crate::evaluator::TriggeredAlert;

        let sample = TriggeredAlert {
            alert_id: "al-99".into(),
            user_id: "u1".into(),
            symbol: "BTCUSDT".into(),
            message: "EMA 20/50 Golden Cross".into(),
            price: 98000.0,
            channels: vec![DeliveryChannel::Webhook],
            webhook_url: None,
            triggered_at_ms: 1700000000,
        };

        let tc = format_bot_template_payload(BotTemplate::ThreeCommas, &sample, 1.5, 3.0);
        assert_eq!(tc["action"], "start_deal");
        assert_eq!(tc["pair"], "BTCUSDT");

        let vip = format_bot_template_payload(BotTemplate::TelegramVipChannel, &sample, 1.5, 3.0);
        assert!(vip["text"].as_str().unwrap().contains("VIP SIGNAL"));
    }
}
