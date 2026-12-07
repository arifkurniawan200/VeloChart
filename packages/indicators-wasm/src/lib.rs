use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq)]
pub struct Candle {
    pub time: i64,
    pub open: f64,
    pub high: f64,
    pub low: f64,
    pub close: f64,
    pub volume: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct MacdPoint {
    pub macd: Option<f64>,
    pub signal: Option<f64>,
    pub histogram: Option<f64>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct BollingerPoint {
    pub upper: Option<f64>,
    pub middle: Option<f64>,
    pub lower: Option<f64>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct BacktestSummary {
    pub initial_capital: f64,
    pub final_equity: f64,
    pub net_profit_pct: f64,
    pub total_trades: usize,
    pub win_rate_pct: f64,
    pub max_drawdown_pct: f64,
}

pub fn calc_sma(values: &[f64], period: usize) -> Vec<Option<f64>> {
    let mut out = vec![None; values.len()];
    if period == 0 || values.len() < period {
        return out;
    }
    let mut sum = 0.0;
    for i in 0..values.len() {
        sum += values[i];
        if i >= period {
            sum -= values[i - period];
        }
        if i >= period - 1 {
            out[i] = Some(sum / period as f64);
        }
    }
    out
}

pub fn calc_ema(values: &[f64], period: usize) -> Vec<Option<f64>> {
    let mut out = vec![None; values.len()];
    if period == 0 || values.is_empty() {
        return out;
    }
    let k = 2.0 / (period as f64 + 1.0);
    let mut ema = values[0];
    out[0] = Some(ema);
    for i in 1..values.len() {
        ema = values[i] * k + ema * (1.0 - k);
        out[i] = Some(ema);
    }
    out
}

pub fn calc_atr(candles: &[Candle], period: usize) -> Vec<Option<f64>> {
    let mut out = vec![None; candles.len()];
    if period == 0 || candles.is_empty() {
        return out;
    }
    let mut tr = Vec::with_capacity(candles.len());
    for (i, c) in candles.iter().enumerate() {
        if i == 0 {
            tr.push(c.high - c.low);
        } else {
            let pc = candles[i - 1].close;
            tr.push((c.high - c.low).max((c.high - pc).abs()).max((c.low - pc).abs()));
        }
    }
    if candles.len() < period {
        return out;
    }
    let mut atr: f64 = tr[..period].iter().sum::<f64>() / period as f64;
    out[period - 1] = Some(atr);
    for i in period..tr.len() {
        atr = (atr * (period as f64 - 1.0) + tr[i]) / period as f64;
        out[i] = Some(atr);
    }
    out
}

pub fn calc_rsi(candles: &[Candle], period: usize) -> Vec<Option<f64>> {
    let mut out = vec![None; candles.len()];
    if period == 0 || candles.len() <= period {
        return out;
    }
    let mut gain = 0.0;
    let mut loss = 0.0;
    for i in 1..=period {
        let diff = candles[i].close - candles[i - 1].close;
        if diff >= 0.0 {
            gain += diff;
        } else {
            loss -= diff;
        }
    }
    let mut avg_gain = gain / period as f64;
    let mut avg_loss = loss / period as f64;
    out[period] = Some(if avg_loss == 0.0 {
        100.0
    } else {
        100.0 - 100.0 / (1.0 + avg_gain / avg_loss)
    });

    for i in (period + 1)..candles.len() {
        let diff = candles[i].close - candles[i - 1].close;
        let g = if diff > 0.0 { diff } else { 0.0 };
        let l = if diff < 0.0 { -diff } else { 0.0 };
        avg_gain = (avg_gain * (period as f64 - 1.0) + g) / period as f64;
        avg_loss = (avg_loss * (period as f64 - 1.0) + l) / period as f64;
        out[i] = Some(if avg_loss == 0.0 {
            100.0
        } else {
            100.0 - 100.0 / (1.0 + avg_gain / avg_loss)
        });
    }
    out
}

pub fn calc_macd(candles: &[Candle], fast: usize, slow: usize, signal_period: usize) -> Vec<MacdPoint> {
    let closes: Vec<f64> = candles.iter().map(|c| c.close).collect();
    let ema_f = calc_ema(&closes, fast);
    let ema_s = calc_ema(&closes, slow);
    let macd_vals: Vec<f64> = (0..closes.len())
        .map(|i| ema_f[i].unwrap_or(0.0) - ema_s[i].unwrap_or(0.0))
        .collect();
    let signal_vals = calc_ema(&macd_vals, signal_period);

    (0..closes.len())
        .map(|i| {
            let m = Some(macd_vals[i]);
            let s = signal_vals[i];
            let h = s.map(|sv| macd_vals[i] - sv);
            MacdPoint {
                macd: m,
                signal: s,
                histogram: h,
            }
        })
        .collect()
}

pub fn calc_bollinger(candles: &[Candle], period: usize, mult: f64) -> Vec<BollingerPoint> {
    let closes: Vec<f64> = candles.iter().map(|c| c.close).collect();
    let mid = calc_sma(&closes, period);
    let mut out = vec![
        BollingerPoint {
            upper: None,
            middle: None,
            lower: None
        };
        candles.len()
    ];

    if period == 0 || candles.len() < period {
        return out;
    }

    for i in (period - 1)..closes.len() {
        if let Some(mean) = mid[i] {
            let var: f64 = closes[(i + 1 - period)..=i]
                .iter()
                .map(|v| (v - mean).powi(2))
                .sum::<f64>()
                / period as f64;
            let std = var.sqrt();
            out[i] = BollingerPoint {
                upper: Some(mean + mult * std),
                middle: Some(mean),
                lower: Some(mean - mult * std),
            };
        }
    }
    out
}

pub fn to_heikin_ashi(candles: &[Candle]) -> Vec<Candle> {
    if candles.is_empty() {
        return Vec::new();
    }
    let mut out = Vec::with_capacity(candles.len());
    let mut prev_open = (candles[0].open + candles[0].close) / 2.0;
    let mut prev_close =
        (candles[0].open + candles[0].high + candles[0].low + candles[0].close) / 4.0;
    out.push(Candle {
        time: candles[0].time,
        open: prev_open,
        high: candles[0].high,
        low: candles[0].low,
        close: prev_close,
        volume: candles[0].volume,
    });

    for c in &candles[1..] {
        let ha_close = (c.open + c.high + c.low + c.close) / 4.0;
        let ha_open = (prev_open + prev_close) / 2.0;
        let ha_high = c.high.max(ha_open).max(ha_close);
        let ha_low = c.low.min(ha_open).min(ha_close);
        out.push(Candle {
            time: c.time,
            open: ha_open,
            high: ha_high,
            low: ha_low,
            close: ha_close,
            volume: c.volume,
        });
        prev_open = ha_open;
        prev_close = ha_close;
    }
    out
}

pub fn aggregate_candles(candles: &[Candle], target_minutes: i64) -> Vec<Candle> {
    let bucket_sec = (target_minutes.max(1)) * 60;
    let mut map: BTreeMap<i64, Candle> = BTreeMap::new();
    for c in candles {
        let bucket = (c.time / bucket_sec) * bucket_sec;
        map.entry(bucket)
            .and_modify(|acc| {
                acc.high = acc.high.max(c.high);
                acc.low = acc.low.min(c.low);
                acc.close = c.close;
                acc.volume += c.volume;
            })
            .or_insert(Candle {
                time: bucket,
                open: c.open,
                high: c.high,
                low: c.low,
                close: c.close,
                volume: c.volume,
            });
    }
    map.into_values().collect()
}

pub fn backtest_ema_cross(
    candles: &[Candle],
    fast_period: usize,
    slow_period: usize,
    initial_capital: f64,
) -> BacktestSummary {
    if candles.len() < 2 {
        return BacktestSummary {
            initial_capital,
            final_equity: initial_capital,
            net_profit_pct: 0.0,
            total_trades: 0,
            win_rate_pct: 0.0,
            max_drawdown_pct: 0.0,
        };
    }
    let closes: Vec<f64> = candles.iter().map(|c| c.close).collect();
    let fast = calc_ema(&closes, fast_period);
    let slow = calc_ema(&closes, slow_period);

    let mut capital = initial_capital;
    let mut entry_price: Option<f64> = None;
    let mut total_trades = 0usize;
    let mut wins = 0usize;
    let mut peak = initial_capital;
    let mut max_dd = 0.0;

    for i in 1..candles.len() {
        let (f0, f1, s0, s1) = match (fast[i - 1], fast[i], slow[i - 1], slow[i]) {
            (Some(f0), Some(f1), Some(s0), Some(s1)) => (f0, f1, s0, s1),
            _ => continue,
        };
        if f0 <= s0 && f1 > s1 && entry_price.is_none() {
            entry_price = Some(candles[i].close);
        } else if f0 >= s0 && f1 < s1 {
            if let Some(ep) = entry_price.take() {
                let ret = (candles[i].close - ep) / ep;
                capital *= 1.0 + ret;
                total_trades += 1;
                if ret > 0.0 {
                    wins += 1;
                }
            }
        }
        let mtm = match entry_price {
            Some(ep) => capital * (1.0 + (candles[i].close - ep) / ep),
            None => capital,
        };
        if mtm > peak {
            peak = mtm;
        }
        let dd = if peak > 0.0 { (peak - mtm) / peak * 100.0 } else { 0.0 };
        if dd > max_dd {
            max_dd = dd;
        }
    }

    if let Some(ep) = entry_price.take() {
        let last = candles.last().unwrap().close;
        let ret = (last - ep) / ep;
        capital *= 1.0 + ret;
        total_trades += 1;
        if ret > 0.0 {
            wins += 1;
        }
    }

    BacktestSummary {
        initial_capital,
        final_equity: capital,
        net_profit_pct: (capital - initial_capital) / initial_capital * 100.0,
        total_trades,
        win_rate_pct: if total_trades > 0 {
            wins as f64 / total_trades as f64 * 100.0
        } else {
            0.0
        },
        max_drawdown_pct: max_dd,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample_candles(n: usize) -> Vec<Candle> {
        let mut price = 100.0;
        (0..n)
            .map(|i| {
                let delta = (i as f64 * 0.25).sin() * 3.0 + 0.2;
                let o = price;
                let c = (o + delta).max(10.0);
                let h = o.max(c) + 1.0;
                let l = o.min(c) - 1.0;
                price = c;
                Candle {
                    time: 1_700_000_000 + (i as i64) * 60,
                    open: o,
                    high: h,
                    low: l,
                    close: c,
                    volume: 500.0 + i as f64,
                }
            })
            .collect()
    }

    #[test]
    fn test_sma_and_ema() {
        let sma = calc_sma(&[10.0, 20.0, 30.0, 40.0], 2);
        assert_eq!(sma, vec![None, Some(15.0), Some(25.0), Some(35.0)]);

        let ema = calc_ema(&[10.0, 20.0, 30.0], 3);
        assert_eq!(ema[0], Some(10.0));
        assert_eq!(ema[1], Some(15.0));
        assert_eq!(ema[2], Some(22.5));
    }

    #[test]
    fn test_rsi_macd_bollinger_and_atr() {
        let candles = sample_candles(80);
        let rsi = calc_rsi(&candles, 14);
        assert!(rsi[14].is_some());
        for v in rsi.into_iter().flatten() {
            assert!((0.0..=100.0).contains(&v));
        }

        let macd = calc_macd(&candles, 12, 26, 9);
        assert_eq!(macd.len(), 80);
        assert!(macd[79].histogram.is_some());

        let bb = calc_bollinger(&candles, 20, 2.0);
        assert!(bb[30].upper.unwrap() > bb[30].lower.unwrap());

        let atr = calc_atr(&candles, 14);
        assert!(atr[13].unwrap() > 0.0);
    }

    #[test]
    fn test_transforms_and_backtest() {
        let candles = sample_candles(120);
        let ha = to_heikin_ashi(&candles);
        assert_eq!(ha.len(), 120);

        let agg = aggregate_candles(&candles, 3);
        assert!(agg.len() <= 41);

        let bt = backtest_ema_cross(&candles, 9, 21, 10_000.0);
        assert!(bt.total_trades > 0);
        assert!(bt.final_equity > 0.0);
    }
}
