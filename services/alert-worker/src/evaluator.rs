use serde::{Deserialize, Serialize};
use std::collections::HashMap;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum AlertCondition {
    PriceCrossingUp { target: f64 },
    PriceCrossingDown { target: f64 },
    PriceAbove { target: f64 },
    PriceBelow { target: f64 },
    RsiBelow { threshold: f64 },
    EmaGoldenCross,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum DeliveryChannel {
    Desktop,
    Telegram,
    Discord,
    Webhook,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AlertRule {
    pub id: String,
    pub user_id: String,
    pub symbol: String,
    pub timeframe: String,
    pub condition: AlertCondition,
    pub channels: Vec<DeliveryChannel>,
    pub webhook_url: Option<String>,
    pub is_active: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MarketSnapshot {
    pub symbol: String,
    pub price: f64,
    pub rsi14: Option<f64>,
    pub ema20: Option<f64>,
    pub ema50: Option<f64>,
    pub ts_ms: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TriggeredAlert {
    pub alert_id: String,
    pub user_id: String,
    pub symbol: String,
    pub message: String,
    pub price: f64,
    pub channels: Vec<DeliveryChannel>,
    pub webhook_url: Option<String>,
    pub triggered_at_ms: i64,
}

pub struct AlertEvaluator {
    rules: Vec<AlertRule>,
    prev_snapshots: HashMap<String, MarketSnapshot>,
}

impl AlertEvaluator {
    pub fn new(rules: Vec<AlertRule>) -> Self {
        Self {
            rules,
            prev_snapshots: HashMap::new(),
        }
    }

    pub fn evaluate(&mut self, snap: &MarketSnapshot) -> Vec<TriggeredAlert> {
        let prev = self.prev_snapshots.get(&snap.symbol).cloned();
        let mut fired = Vec::new();

        for rule in &mut self.rules {
            if !rule.is_active || !rule.symbol.eq_ignore_ascii_case(&snap.symbol) {
                continue;
            }
            let matched_msg = match &rule.condition {
                AlertCondition::PriceCrossingUp { target } => {
                    if let Some(p) = &prev {
                        if p.price <= *target && snap.price > *target {
                            Some(format!("{} crossed UP {}", snap.symbol, target))
                        } else {
                            None
                        }
                    } else {
                        None
                    }
                }
                AlertCondition::PriceCrossingDown { target } => {
                    if let Some(p) = &prev {
                        if p.price >= *target && snap.price < *target {
                            Some(format!("{} crossed DOWN {}", snap.symbol, target))
                        } else {
                            None
                        }
                    } else {
                        None
                    }
                }
                AlertCondition::PriceAbove { target } => {
                    if snap.price > *target {
                        Some(format!("{} moved ABOVE {}", snap.symbol, target))
                    } else {
                        None
                    }
                }
                AlertCondition::PriceBelow { target } => {
                    if snap.price < *target {
                        Some(format!("{} moved BELOW {}", snap.symbol, target))
                    } else {
                        None
                    }
                }
                AlertCondition::RsiBelow { threshold } => match snap.rsi14 {
                    Some(rsi) if rsi < *threshold => {
                        Some(format!("{} RSI(14)={:.1} < {}", snap.symbol, rsi, threshold))
                    }
                    _ => None,
                },
                AlertCondition::EmaGoldenCross => {
                    if let (Some(p), Some(e20), Some(e50)) = (&prev, snap.ema20, snap.ema50) {
                        if let (Some(pe20), Some(pe50)) = (p.ema20, p.ema50) {
                            if pe20 <= pe50 && e20 > e50 {
                                Some(format!("{} EMA 20/50 Golden Cross", snap.symbol))
                            } else {
                                None
                            }
                        } else {
                            None
                        }
                    } else {
                        None
                    }
                }
            };

            if let Some(msg) = matched_msg {
                rule.is_active = false; // one-shot fire prevents repeat spam
                fired.push(TriggeredAlert {
                    alert_id: rule.id.clone(),
                    user_id: rule.user_id.clone(),
                    symbol: snap.symbol.clone(),
                    message: msg,
                    price: snap.price,
                    channels: rule.channels.clone(),
                    webhook_url: rule.webhook_url.clone(),
                    triggered_at_ms: snap.ts_ms,
                });
            }
        }

        self.prev_snapshots.insert(snap.symbol.clone(), snap.clone());
        fired
    }
}
