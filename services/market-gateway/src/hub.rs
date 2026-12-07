use crate::models::{MarketSymbol, TickEvent};
use crate::normalizer::default_symbols;
use tokio::sync::broadcast;

#[derive(Clone)]
pub struct MarketHub {
    pub symbols: Vec<MarketSymbol>,
    sender: broadcast::Sender<TickEvent>,
}

impl MarketHub {
    pub fn new(capacity: usize) -> Self {
        let (sender, _) = broadcast::channel(capacity);
        Self {
            symbols: default_symbols(),
            sender,
        }
    }

    pub fn subscribe(&self) -> broadcast::Receiver<TickEvent> {
        self.sender.subscribe()
    }

    pub fn publish(&self, tick: TickEvent) -> usize {
        self.sender.send(tick).unwrap_or(0)
    }

    pub fn receiver_count(&self) -> usize {
        self.sender.receiver_count()
    }
}
