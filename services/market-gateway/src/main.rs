use std::time::Duration;
use velochart_market_gateway::{
    build_router,
    hub::MarketHub,
    models::TickEvent,
};

#[tokio::main]
async fn main() {
    tracing_subscriber::fmt::init();

    let hub = MarketHub::new(1024);
    let feed_hub = hub.clone();

    // Background 1-to-N market tick simulator (replaces upstream exchange WS in local mode)
    tokio::spawn(async move {
        let mut prices: Vec<(String, velochart_market_gateway::models::AssetClass, f64)> = feed_hub
            .symbols
            .iter()
            .map(|s| (s.symbol.clone(), s.market, s.base_price))
            .collect();
        let mut tick_idx: u64 = 0;

        loop {
            tokio::time::sleep(Duration::from_millis(500)).await;
            tick_idx += 1;
            for (i, (sym, mkt, price)) in prices.iter_mut().enumerate() {
                let jitter = (((tick_idx + i as u64 * 7) % 11) as f64 - 5.0) * 0.0003;
                *price = (*price * (1.0 + jitter)).max(0.01);
                feed_hub.publish(TickEvent {
                    symbol: sym.clone(),
                    market: *mkt,
                    price: *price,
                    volume: 10.0 + (tick_idx % 25) as f64,
                    ts_ms: tick_idx as i64 * 500,
                });
            }
        }
    });

    let port = std::env::var("PORT")
        .or_else(|_| std::env::var("MARKET_GATEWAY_PORT"))
        .unwrap_or_else(|_| "4100".to_string());
    let addr = format!("0.0.0.0:{port}");
    let listener = tokio::net::TcpListener::bind(&addr).await.unwrap();
    tracing::info!("VeloChart Market Gateway listening on http://{addr}");
    axum::serve(listener, build_router(hub)).await.unwrap();
}
