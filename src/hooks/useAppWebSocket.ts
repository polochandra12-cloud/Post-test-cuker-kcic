import { useEffect, useRef, useState } from 'react';

export interface AppWsMessage {
  type: string;
  payload?: unknown;
}

interface UseAppWebSocketOptions {
  enabled?: boolean;
  token?: string | null;
  onMessage: (msg: AppWsMessage) => void;
  onReconnect?: () => void;
  onAuthInvalid?: () => void;
}

const HEARTBEAT_INTERVAL_MS = 20_000;
const PONG_TIMEOUT_MS = 10_000;
const MAX_BACKOFF_MS = 15_000;

export function useAppWebSocket({
  enabled = true,
  token = null,
  onMessage,
  onReconnect,
  onAuthInvalid,
}: UseAppWebSocketOptions): { connected: boolean } {
  const [connected, setConnected] = useState(false);

  const onMessageRef = useRef(onMessage);
  const onReconnectRef = useRef(onReconnect);
  const onAuthInvalidRef = useRef(onAuthInvalid);

  useEffect(() => {
    onMessageRef.current = onMessage;
    onReconnectRef.current = onReconnect;
    onAuthInvalidRef.current = onAuthInvalid;
  }, [onMessage, onReconnect, onAuthInvalid]);

  useEffect(() => {
    if (!enabled) {
      setConnected(false);
      return;
    }

    let disposed = false;
    let ws: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let heartbeatTimer: number | null = null;
    let pongTimeoutTimer: number | null = null;
    let attempt = 0;
    let hadSuccessfulConnection = false;
    let needsResyncOnNextConfirm = false;

    const clearTimers = () => {
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      if (heartbeatTimer !== null) {
        window.clearInterval(heartbeatTimer);
        heartbeatTimer = null;
      }
      if (pongTimeoutTimer !== null) {
        window.clearTimeout(pongTimeoutTimer);
        pongTimeoutTimer = null;
      }
    };

    const closeSocketSafely = (socket: WebSocket | null) => {
      if (!socket) return;
      socket.onmessage = null;
      socket.onerror = null;
      socket.onclose = null;
      if (socket.readyState === WebSocket.OPEN) {
        socket.onopen = null;
        try {
          socket.close(1000, 'cleanup');
        } catch {
          // Ignore close errors
        }
      } else if (socket.readyState === WebSocket.CONNECTING) {
        // Avoid "WebSocket is closed before the connection is established" browser error
        socket.onopen = () => {
          try {
            socket.close(1000, 'cleanup');
          } catch {
            // Ignore close errors
          }
        };
      } else {
        socket.onopen = null;
      }
    };

    const scheduleReconnect = () => {
      if (disposed || reconnectTimer !== null) return;
      const base = Math.min(MAX_BACKOFF_MS, 1000 * Math.pow(2, Math.min(attempt, 4)));
      const jitter = Math.floor(Math.random() * 400);
      attempt += 1;
      reconnectTimer = window.setTimeout(() => {
        reconnectTimer = null;
        connect();
      }, base + jitter);
    };

    const confirmConnected = () => {
      if (disposed) return;
      attempt = 0;
      setConnected(true);
      if (hadSuccessfulConnection && needsResyncOnNextConfirm) {
        needsResyncOnNextConfirm = false;
        onReconnectRef.current?.();
      }
      hadSuccessfulConnection = true;
    };

    const connect = () => {
      if (disposed) return;
      if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) {
        return;
      }

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws`;

      let socket: WebSocket;
      try {
        socket = new WebSocket(wsUrl);
      } catch {
        setConnected(false);
        scheduleReconnect();
        return;
      }
      ws = socket;

      socket.onopen = () => {
        if (disposed || ws !== socket) return;

        if (token) {
          try {
            socket.send(JSON.stringify({ type: 'auth', token }));
          } catch {
            // Will trigger close/reconnect
          }
        }

        heartbeatTimer = window.setInterval(() => {
          if (disposed || socket.readyState !== WebSocket.OPEN) return;
          try {
            socket.send(JSON.stringify({ type: 'ping' }));
            if (pongTimeoutTimer !== null) {
              window.clearTimeout(pongTimeoutTimer);
            }
            pongTimeoutTimer = window.setTimeout(() => {
              if (!disposed && socket.readyState === WebSocket.OPEN) {
                try {
                  socket.close(4000, 'heartbeat_timeout');
                } catch {
                  // Ignore
                }
              }
            }, PONG_TIMEOUT_MS);
          } catch {
            // Ignore send failure; onclose will handle reconnect
          }
        }, HEARTBEAT_INTERVAL_MS);
      };

      socket.onmessage = (ev) => {
        if (disposed || ws !== socket) return;
        if (pongTimeoutTimer !== null) {
          window.clearTimeout(pongTimeoutTimer);
          pongTimeoutTimer = null;
        }

        let msg: AppWsMessage;
        try {
          msg = JSON.parse(String(ev.data)) as AppWsMessage;
        } catch {
          return;
        }

        if (!msg || typeof msg.type !== 'string') return;
        if (msg.type === 'pong') return;

        if (msg.type === 'connected') {
          if (!token) {
            confirmConnected();
          }
          onMessageRef.current(msg);
          return;
        }

        if (msg.type === 'auth:ack') {
          const payload = (msg.payload || {}) as { isAdmin?: boolean };
          if (payload.isAdmin) {
            confirmConnected();
          } else {
            setConnected(false);
            if (token) {
              onAuthInvalidRef.current?.();
              disposed = true;
              clearTimers();
              closeSocketSafely(socket);
              ws = null;
              return;
            }
          }
          return;
        }

        onMessageRef.current(msg);
      };

      socket.onerror = () => {
        // Error is followed by onclose; suppress noisy unhandled errors
      };

      socket.onclose = () => {
        if (ws === socket) {
          ws = null;
        }
        if (heartbeatTimer !== null) {
          window.clearInterval(heartbeatTimer);
          heartbeatTimer = null;
        }
        if (pongTimeoutTimer !== null) {
          window.clearTimeout(pongTimeoutTimer);
          pongTimeoutTimer = null;
        }
        if (disposed) return;

        if (hadSuccessfulConnection) {
          needsResyncOnNextConfirm = true;
        }
        setConnected(false);
        scheduleReconnect();
      };
    };

    const handleImmediateRecovery = () => {
      if (disposed) return;
      if (document.visibilityState === 'hidden') return;
      if (!ws || (ws.readyState !== WebSocket.OPEN && ws.readyState !== WebSocket.CONNECTING)) {
        if (reconnectTimer !== null) {
          window.clearTimeout(reconnectTimer);
          reconnectTimer = null;
        }
        attempt = 0;
        connect();
      }
    };

    window.addEventListener('online', handleImmediateRecovery);
    document.addEventListener('visibilitychange', handleImmediateRecovery);

    connect();

    return () => {
      disposed = true;
      window.removeEventListener('online', handleImmediateRecovery);
      document.removeEventListener('visibilitychange', handleImmediateRecovery);
      clearTimers();
      closeSocketSafely(ws);
      ws = null;
      setConnected(false);
    };
  }, [enabled, token]);

  return { connected };
}
