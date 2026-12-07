use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "UPPERCASE")]
pub enum AssetClass {
    Crypto,
    Forex,
    Idx,
    Us,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct MarketSymbol {
    pub symbol: String,
    pub name: String,
    pub market: AssetClass,
    pub base_price: f64,
    pub decimals: u8,
    pub feed_source: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct NormalizedCandle {
    pub symbol: String,
    pub timeframe: String,
    pub time: i64,
    pub open: f64,
    pub high: f64,
    pub low: f64,
    pub close: f64,
    pub volume: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct TickEvent {
    pub symbol: String,
    pub market: AssetClass,
    pub price: f64,
    pub volume: f64,
    pub ts_ms: i64,
}

#[derive(Debug, Clone, Copy, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum WireEncoding {
    Json,
    MsgPack,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(tag = "op", rename_all = "lowercase")]
pub enum ClientCommand {
    Subscribe { symbols: Vec<String> },
    Unsubscribe { symbols: Vec<String> },
}

pub fn encode_tick(event: &TickEvent, encoding: WireEncoding) -> Result<Vec<u8>, String> {
    match encoding {
        WireEncoding::Json => serde_json::to_vec(event).map_err(|e| e.to_string()),
        WireEncoding::MsgPack => rmp_serde::to_vec_named(event).map_err(|e| e.to_string()),
    }
}
