import { sfxPlayer } from '../audio/sfxPlayer';
import { useAppStore } from '../store/useAppStore';
import type { InboundWsMessage, TelemetryEvent } from '../types';

class TelemetryWSClient {
  private socket: WebSocket | null = null;
  private url = import.meta.env.VITE_WS_URL || 'ws://127.0.0.1:8080/ws';
  private reconnectInterval = 3000;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;

  public connect() {
    if (this.socket && (this.socket.readyState === WebSocket.CONNECTING || this.socket.readyState === WebSocket.OPEN)) {
      return;
    }

    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    useAppStore.getState().setConnectionStatus('CONNECTING');
    try {
      this.socket = new WebSocket(this.url);

      this.socket.onopen = () => {
        console.log('[WS] Connected to AI Office Backend Telemetry');
        useAppStore.getState().setConnectionStatus('CONNECTED');
      };

      this.socket.onmessage = (event) => {
        try {
          const telemetry: TelemetryEvent = JSON.parse(event.data);
          useAppStore.getState().handleTelemetryEvent(telemetry);
          
          // Dispatch SFX/VFX triggers if present
          if (telemetry.metadata?.sfx_trigger) {
            console.log('[SFX Trigger]:', telemetry.metadata.sfx_trigger);
            sfxPlayer.play(telemetry.metadata.sfx_trigger);
          }
        } catch (err) {
          console.error('[WS] Failed to parse message:', err);
        }
      };

      this.socket.onclose = () => {
        useAppStore.getState().setConnectionStatus('DISCONNECTED');
        this.scheduleReconnect();
      };

      this.socket.onerror = (error) => {
        console.error('[WS Error]:', error);
        this.socket?.close();
      };
    } catch (e) {
      console.error('[WS Connection Exception]:', e);
      useAppStore.getState().setConnectionStatus('DISCONNECTED');
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect() {
    if (!this.reconnectTimer) {
      this.reconnectTimer = setTimeout(() => {
        this.reconnectTimer = null;
        this.connect();
      }, this.reconnectInterval);
    }
  }

  public sendCommand(cmd: InboundWsMessage) {
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify(cmd));
    }
  }

  public disconnect() {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.socket) {
      this.socket.close();
      this.socket = null;
    }
  }
}

export const wsClient = new TelemetryWSClient();
