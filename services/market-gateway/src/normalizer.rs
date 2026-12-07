use crate::models::{AssetClass, MarketSymbol, NormalizedCandle};

pub fn default_symbols() -> Vec<MarketSymbol> {
    vec![
        MarketSymbol {
            symbol: "BTCUSDT".into(),
            name: "Bitcoin / Tether".into(),
            market: AssetClass::Crypto,
            base_price: 97420.0,
            decimals: 1,
            feed_source: "Binance WS".into(),
        },
        MarketSymbol {
            symbol: "ETHUSDT".into(),
            name: "Ethereum / Tether".into(),
            market: AssetClass::Crypto,
            base_price: 3685.0,
            decimals: 2,
            feed_source: "Binance WS".into(),
        },
        MarketSymbol {
            symbol: "XAUUSD".into(),
            name: "Gold Spot / USD".into(),
            market: AssetClass::Forex,
            base_price: 2648.5,
            decimals: 2,
            feed_source: "FX Aggregator".into(),
        },
        MarketSymbol {
            symbol: "BBCA.JK".into(),
            name: "Bank Central Asia Tbk".into(),
            market: AssetClass::Idx,
            base_price: 10150.0,
            decimals: 0,
            feed_source: "IDX Feed".into(),
        },
        MarketSymbol {
            symbol: "NVDA".into(),
            name: "NVIDIA Corp.".into(),
            market: AssetClass::Us,
            base_price: 142.6,
            decimals: 2,
            feed_source: "NASDAQ".into(),
        },
    ]
}

/// Normalizes a Binance-like kline JSON payload into VeloChart's canonical OHLCV format.
pub fn normalize_binance_kline(symbol: &str, timeframe: &str, raw: &serde_json::Value) -> Option<NormalizedCandle> {
    let k = raw.get("k").unwrap_or(raw);
    let time = k.get("t")?.as_i64()? / 1000;
    let open: f64 = k.get("o")?.as_str()?.parse().ok()?;
    let high: f64 = k.get("h")?.as_str()?.parse().ok()?;
    let low: f64 = k.get("l")?.as_str()?.parse().ok()?;
    let close: f64 = k.get("c")?.as_str()?.parse().ok()?;
    let volume: f64 = k.get("v")?.as_str()?.parse().ok()?;
    Some(NormalizedCandle {
        symbol: symbol.to_uppercase(),
        timeframe: timeframe.to_string(),
        time,
        open,
        high,
        low,
        close,
        volume,
    })
}

pub fn generate_sample_candles(symbol: &str, timeframe: &str, count: usize) -> Vec<NormalizedCandle> {
    let sym_info = default_symbols()
        .into_iter()
        .find(|s| s.symbol.eq_ignore_ascii_case(symbol));
    let base = sym_info.map(|s| s.base_price).unwrap_or(100.0);
    let mut price = base * 0.95;
    let mut seed: u64 = symbol.bytes().map(|b| b as u64).sum::<u64>() + 17;
    let now = 1_733_529_600i64;
    let step = 900i64;

    (0..count)
        .map(|i| {
            seed = (seed * 9301 + 49297) % 233280;
            let rnd = (seed as f64 / 233280.0) - 0.48;
            let o = price;
            let c = (o + rnd * base * 0.008).max(base * 0.4);
            let h = o.max(c) + (rnd.abs() * base * 0.004);
            let l = o.min(c) - (rnd.abs() * base * 0.004);
            price = c;
            NormalizedCandle {
                symbol: symbol.to_uppercase(),
                timeframe: timeframe.to_string(),
                time: now - ((count - i) as i64) * step,
                open: o,
                high: h,
                low: l,
                close: c,
                volume: 100.0 + (seed % 500) as f64,
            }
        })
        .collect()
}
