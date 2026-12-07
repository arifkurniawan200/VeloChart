pub mod hub;
pub mod models;
pub mod normalizer;

use axum::{
    extract::{
        ws::{Message, WebSocket, WebSocketUpgrade},
        Path, Query, State,
    },
    response::IntoResponse,
    routing::get,
    Json, Router,
};
use futures_util::{SinkExt, StreamExt};
use hub::MarketHub;
use models::{encode_tick, ClientCommand, WireEncoding};
use normalizer::generate_sample_candles;
use serde::Deserialize;
use std::collections::HashSet;
use tower_http::cors::CorsLayer;

#[derive(Debug, Deserialize)]
pub struct CandleQuery {
    pub tf: Option<String>,
    pub limit: Option<usize>,
}

#[derive(Debug, Deserialize)]
pub struct WsQuery {
    pub encoding: Option<String>,
}

pub fn build_router(hub: MarketHub) -> Router {
    Router::new()
        .route("/health", get(health_handler))
        .route("/api/symbols", get(symbols_handler))
        .route("/api/candles/{symbol}", get(candles_handler))
        .route("/ws", get(ws_handler))
        .layer(CorsLayer::permissive())
        .with_state(hub)
}

async fn health_handler(State(hub): State<MarketHub>) -> impl IntoResponse {
    Json(serde_json::json!({
        "status": "ok",
        "service": "velochart-market-gateway",
        "symbols": hub.symbols.len(),
        "ws_subscribers": hub.receiver_count()
    }))
}

async fn symbols_handler(State(hub): State<MarketHub>) -> impl IntoResponse {
    Json(serde_json::json!({ "symbols": hub.symbols }))
}

async fn candles_handler(
    Path(symbol): Path<String>,
    Query(q): Query<CandleQuery>,
) -> impl IntoResponse {
    let tf = q.tf.unwrap_or_else(|| "15m".to_string());
    let limit = q.limit.unwrap_or(120).min(5000);
    let candles = generate_sample_candles(&symbol, &tf, limit);
    Json(serde_json::json!({
        "symbol": symbol.to_uppercase(),
        "timeframe": tf,
        "candles": candles
    }))
}

async fn ws_handler(
    ws: WebSocketUpgrade,
    Query(q): Query<WsQuery>,
    State(hub): State<MarketHub>,
) -> impl IntoResponse {
    let encoding = match q.encoding.as_deref() {
        Some("msgpack") => WireEncoding::MsgPack,
        _ => WireEncoding::Json,
    };
    ws.on_upgrade(move |socket| handle_ws_connection(socket, hub, encoding))
}

async fn handle_ws_connection(socket: WebSocket, hub: MarketHub, encoding: WireEncoding) {
    let (mut sender, mut receiver) = socket.split();
    let mut rx = hub.subscribe();
    let mut subscribed: HashSet<String> = hub.symbols.iter().map(|s| s.symbol.clone()).collect();

    loop {
        tokio::select! {
            tick = rx.recv() => {
                match tick {
                    Ok(ev) if subscribed.contains(&ev.symbol) => {
                        if let Ok(bytes) = encode_tick(&ev, encoding) {
                            let msg = match encoding {
                                WireEncoding::Json => Message::Text(String::from_utf8_lossy(&bytes).into_owned().into()),
                                WireEncoding::MsgPack => Message::Binary(bytes.into()),
                            };
                            if sender.send(msg).await.is_err() {
                                break;
                            }
                        }
                    }
                    Ok(_) => {}
                    Err(_) => break,
                }
            }
            incoming = receiver.next() => {
                match incoming {
                    Some(Ok(Message::Text(txt))) => {
                        if let Ok(cmd) = serde_json::from_str::<ClientCommand>(&txt) {
                            match cmd {
                                ClientCommand::Subscribe { symbols } => {
                                    for s in symbols { subscribed.insert(s.to_uppercase()); }
                                }
                                ClientCommand::Unsubscribe { symbols } => {
                                    for s in symbols { subscribed.remove(&s.to_uppercase()); }
                                }
                            }
                        }
                    }
                    Some(Ok(Message::Close(_))) | None => break,
                    _ => {}
                }
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::{AssetClass, TickEvent};
    use crate::normalizer::normalize_binance_kline;

    #[test]
    fn test_binance_kline_normalization_and_msgpack_roundtrip() {
        let raw = serde_json::json!({
            "k": {
                "t": 1700000000000i64,
                "o": "97000.5",
                "h": "97500.0",
                "l": "96800.0",
                "c": "97420.1",
                "v": "142.3"
            }
        });
        let candle = normalize_binance_kline("btcusdt", "15m", &raw).expect("valid kline");
        assert_eq!(candle.symbol, "BTCUSDT");
        assert_eq!(candle.time, 1700000000);
        assert!((candle.close - 97420.1).abs() < 1e-6);

        let tick = TickEvent {
            symbol: "BTCUSDT".into(),
            market: AssetClass::Crypto,
            price: 97420.1,
            volume: 1.5,
            ts_ms: 1700000000123,
        };
        let encoded = encode_tick(&tick, WireEncoding::MsgPack).unwrap();
        let decoded: TickEvent = rmp_serde::from_slice(&encoded).unwrap();
        assert_eq!(decoded, tick);
    }

    #[test]
    fn test_market_hub_fanout_to_multiple_subscribers() {
        let hub = MarketHub::new(64);
        let mut r1 = hub.subscribe();
        let mut r2 = hub.subscribe();
        let sent = hub.publish(TickEvent {
            symbol: "BBCA.JK".into(),
            market: AssetClass::Idx,
            price: 10150.0,
            volume: 500.0,
            ts_ms: 1700000000000,
        });
        assert_eq!(sent, 2);
        assert_eq!(r1.try_recv().unwrap().symbol, "BBCA.JK");
        assert_eq!(r2.try_recv().unwrap().price, 10150.0);
    }

    #[tokio::test]
    async fn test_router_builds_cleanly() {
        let hub = MarketHub::new(16);
        let _app = build_router(hub);
    }
}
