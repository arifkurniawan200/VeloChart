use rusqlite::{params, Connection, Result};
use serde::{Deserialize, Serialize};
use std::path::Path;
use std::sync::Mutex;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CachedCandle {
    pub time: i64,
    pub open: f64,
    pub high: f64,
    pub low: f64,
    pub close: f64,
    pub volume: f64,
}

pub struct LocalCandleCache {
    conn: Mutex<Connection>,
}

impl LocalCandleCache {
    pub fn open(db_path: &Path) -> Result<Self> {
        let conn = Connection::open(db_path)?;
        conn.execute_batch(
            "PRAGMA journal_mode = WAL;
             PRAGMA synchronous = NORMAL;
             CREATE TABLE IF NOT EXISTS cached_candles (
               symbol    TEXT NOT NULL,
               timeframe TEXT NOT NULL,
               time      INTEGER NOT NULL,
               open      REAL NOT NULL,
               high      REAL NOT NULL,
               low       REAL NOT NULL,
               close     REAL NOT NULL,
               volume    REAL NOT NULL,
               PRIMARY KEY (symbol, timeframe, time)
             );
             CREATE INDEX IF NOT EXISTS idx_cached_candles_lookup
               ON cached_candles (symbol, timeframe, time DESC);",
        )?;
        Ok(Self {
            conn: Mutex::new(conn),
        })
    }

    pub fn upsert_candles(
        &self,
        symbol: &str,
        timeframe: &str,
        candles: &[CachedCandle],
    ) -> Result<usize> {
        let mut conn = self.conn.lock().unwrap();
        let tx = conn.transaction()?;
        {
            let mut stmt = tx.prepare_cached(
                "INSERT INTO cached_candles (symbol, timeframe, time, open, high, low, close, volume)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)
                 ON CONFLICT(symbol, timeframe, time) DO UPDATE SET
                   open = excluded.open,
                   high = excluded.high,
                   low = excluded.low,
                   close = excluded.close,
                   volume = excluded.volume",
            )?;
            for c in candles {
                stmt.execute(params![
                    symbol,
                    timeframe,
                    c.time,
                    c.open,
                    c.high,
                    c.low,
                    c.close,
                    c.volume
                ])?;
            }
        }
        tx.commit()?;
        Ok(candles.len())
    }

    pub fn load_candles(
        &self,
        symbol: &str,
        timeframe: &str,
        limit: usize,
    ) -> Result<Vec<CachedCandle>> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare_cached(
            "SELECT time, open, high, low, close, volume
             FROM cached_candles
             WHERE symbol = ?1 AND timeframe = ?2
             ORDER BY time DESC
             LIMIT ?3",
        )?;
        let rows = stmt.query_map(params![symbol, timeframe, limit as i64], |r| {
            Ok(CachedCandle {
                time: r.get(0)?,
                open: r.get(1)?,
                high: r.get(2)?,
                low: r.get(3)?,
                close: r.get(4)?,
                volume: r.get(5)?,
            })
        })?;
        let mut out: Vec<CachedCandle> = rows.filter_map(Result::ok).collect();
        out.reverse(); // return strictly ascending
        Ok(out)
    }
}
