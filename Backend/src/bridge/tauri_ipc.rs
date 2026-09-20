use crate::bridge::event_bus::TelemetryEventBus;
use crate::models::events::TelemetryEvent;
use tracing::info;

#[allow(dead_code)]
pub struct TauriIpcBridge {
    event_bus: TelemetryEventBus,
}

#[allow(dead_code)]
impl TauriIpcBridge {
    pub fn new(event_bus: TelemetryEventBus) -> Self {
        Self { event_bus }
    }

    /// Listen to internal telemetry broadcast channel and forward to Tauri desktop/mobile runtime window events.
    pub async fn start_listening<F>(&self, emitter_callback: F)
    where
        F: Fn(TelemetryEvent) + Send + Sync + 'static,
    {
        let mut rx = self.event_bus.subscribe();
        info!("Tauri IPC telemetry bridge listening for events.");
        
        tokio::spawn(async move {
            while let Ok(event) = rx.recv().await {
                emitter_callback(event);
            }
        });
    }
}
