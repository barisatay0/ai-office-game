use tokio::sync::broadcast;
use crate::models::events::TelemetryEvent;

#[derive(Clone)]
pub struct TelemetryEventBus {
    sender: broadcast::Sender<TelemetryEvent>,
}

impl TelemetryEventBus {
    pub fn new(capacity: usize) -> Self {
        let (sender, _) = broadcast::channel(capacity);
        Self { sender }
    }

    pub fn publish(&self, event: TelemetryEvent) {
        // We log error if there are no active receivers, which is acceptable
        let _ = self.sender.send(event);
    }

    pub fn subscribe(&self) -> broadcast::Receiver<TelemetryEvent> {
        self.sender.subscribe()
    }
}
