import { useEffect, useRef, useState, useCallback } from 'react';
import type { ClientRole, MousePacket, RoomPeer, ServerMessage } from '../types/bridge';

export type SocketStatus = 'connecting' | 'connected' | 'reconnecting' | 'disconnected';
export type TransportPreference = 'auto' | 'http';
export type ActiveTransport = 'ws' | 'http' | 'none';

interface UseBridgeSocketOptions {
  roomCode: string;
  role: ClientRole;
  deviceLabel: string;
  enabled?: boolean;
  preferredTransport?: TransportPreference;
  onMousePacket?: (packet: MousePacket) => void;
}

export function getWebSocketUrl(): string {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/ws`;
}

export function useBridgeSocket({
  roomCode,
  role,
  deviceLabel,
  enabled = true,
  preferredTransport = 'auto',
  onMousePacket,
}: UseBridgeSocketOptions) {
  const [status, setStatus] = useState<SocketStatus>(enabled ? 'connecting' : 'disconnected');
  const [activeTransport, setActiveTransport] = useState<ActiveTransport>('none');
  const [peers, setPeers] = useState<RoomPeer[]>([]);
  const [rttMs, setRttMs] = useState<number | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const esRef = useRef<EventSource | null>(null);
  const clientIdRef = useRef<string>('');
  const activeTransportRef = useRef<ActiveTransport>('none');
  const httpQueueRef = useRef<Array<Record<string, unknown>>>([]);
  const httpFlushTimerRef = useRef<number | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const pingIntervalRef = useRef<number | null>(null);
  const onMousePacketRef = useRef(onMousePacket);
  onMousePacketRef.current = onMousePacket;

  const flushHttpQueue = useCallback(() => {
    if (httpFlushTimerRef.current !== null) {
      window.clearTimeout(httpFlushTimerRef.current);
      httpFlushTimerRef.current = null;
    }
    const events = httpQueueRef.current;
    if (events.length === 0 || !clientIdRef.current) return;
    httpQueueRef.current = [];

    fetch('/api/bridge/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ room: roomCode, clientId: clientIdRef.current, events }),
      keepalive: events.length <= 4,
    }).catch(() => {});
  }, [roomCode]);

  const dispatchServerMessage = useCallback((msg: ServerMessage) => {
    if (msg.type === 'room:state') {
      clientIdRef.current = msg.clientId;
      setPeers(msg.peers);
    } else if (msg.type === 'mouse:packet') {
      onMousePacketRef.current?.(msg);
    } else if (msg.type === 'pong') {
      setRttMs(Math.max(1, Date.now() - msg.clientTime));
    }
  }, []);

  useEffect(() => {
    if (!enabled || !roomCode) {
      setStatus('disconnected');
      setActiveTransport('none');
      activeTransportRef.current = 'none';
      setPeers([]);
      return;
    }

    let cancelled = false;
    let wsFallbackTimer: number | null = null;
    let consecutiveWsFailures = 0;

    const cleanupCurrent = () => {
      if (wsFallbackTimer !== null) {
        window.clearTimeout(wsFallbackTimer);
        wsFallbackTimer = null;
      }
      if (pingIntervalRef.current !== null) {
        window.clearInterval(pingIntervalRef.current);
        pingIntervalRef.current = null;
      }
      if (wsRef.current) {
        wsRef.current.onopen = null;
        wsRef.current.onmessage = null;
        wsRef.current.onclose = null;
        wsRef.current.onerror = null;
        wsRef.current.close();
        wsRef.current = null;
      }
      if (esRef.current) {
        esRef.current.close();
        esRef.current = null;
      }
    };

    const measureHttpPing = async () => {
      const start = Date.now();
      try {
        const res = await fetch('/api/ping', { cache: 'no-store' });
        if (res.ok && !cancelled) setRttMs(Math.max(1, Date.now() - start));
      } catch {}
    };

    const connectHttpSse = () => {
      if (cancelled) return;
      cleanupCurrent();
      setStatus((prev) => (prev === 'connected' ? 'connected' : 'connecting'));

      const qs = new URLSearchParams({ room: roomCode, role, deviceLabel });
      const es = new EventSource(`/api/bridge/stream?${qs.toString()}`);
      esRef.current = es;

      es.onopen = () => {
        if (cancelled) {
          es.close();
          return;
        }
        activeTransportRef.current = 'http';
        setActiveTransport('http');
        setStatus('connected');
        measureHttpPing();
        if (pingIntervalRef.current !== null) window.clearInterval(pingIntervalRef.current);
        pingIntervalRef.current = window.setInterval(measureHttpPing, 5000);
      };

      es.onmessage = (event) => {
        try {
          dispatchServerMessage(JSON.parse(event.data) as ServerMessage);
        } catch {}
      };

      es.onerror = () => {
        if (!cancelled) setStatus('reconnecting');
      };
    };

    const connectWebSocket = () => {
      if (cancelled) return;
      cleanupCurrent();
      setStatus((prev) => (prev === 'connected' ? 'connected' : 'connecting'));

      let opened = false;
      let ws: WebSocket;
      try {
        ws = new WebSocket(getWebSocketUrl());
      } catch {
        connectHttpSse();
        return;
      }
      wsRef.current = ws;

      wsFallbackTimer = window.setTimeout(() => {
        if (!opened && !cancelled) {
          consecutiveWsFailures += 1;
          connectHttpSse();
        }
      }, 2500);

      ws.onopen = () => {
        if (cancelled) {
          ws.close();
          return;
        }
        opened = true;
        consecutiveWsFailures = 0;
        if (wsFallbackTimer !== null) {
          window.clearTimeout(wsFallbackTimer);
          wsFallbackTimer = null;
        }
        activeTransportRef.current = 'ws';
        setActiveTransport('ws');
        setStatus('connected');
        ws.send(JSON.stringify({ type: 'room:join', room: roomCode, role, deviceLabel }));
        ws.send(JSON.stringify({ type: 'ping', clientTime: Date.now() }));
        if (pingIntervalRef.current !== null) window.clearInterval(pingIntervalRef.current);
        pingIntervalRef.current = window.setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'ping', clientTime: Date.now() }));
          }
        }, 5000);
      };

      ws.onmessage = (event) => {
        try {
          dispatchServerMessage(JSON.parse(event.data) as ServerMessage);
        } catch {}
      };

      ws.onclose = () => {
        if (pingIntervalRef.current !== null) {
          window.clearInterval(pingIntervalRef.current);
          pingIntervalRef.current = null;
        }
        if (wsFallbackTimer !== null) {
          window.clearTimeout(wsFallbackTimer);
          wsFallbackTimer = null;
        }
        if (cancelled) return;

        if (!opened && preferredTransport === 'auto') {
          consecutiveWsFailures += 1;
          connectHttpSse();
          return;
        }

        setStatus('reconnecting');
        reconnectTimerRef.current = window.setTimeout(() => {
          if (consecutiveWsFailures >= 1 && preferredTransport === 'auto') {
            connectHttpSse();
          } else {
            connectWebSocket();
          }
        }, 1600);
      };

      ws.onerror = () => ws.close();
    };

    if (preferredTransport === 'http') {
      connectHttpSse();
    } else {
      connectWebSocket();
    }

    return () => {
      cancelled = true;
      if (reconnectTimerRef.current !== null) window.clearTimeout(reconnectTimerRef.current);
      if (httpFlushTimerRef.current !== null) window.clearTimeout(httpFlushTimerRef.current);
      cleanupCurrent();
    };
  }, [roomCode, role, deviceLabel, enabled, preferredTransport, dispatchServerMessage]);

  const sendMousePacket = useCallback(
    (packet: Omit<MousePacket, 'type' | 'room' | 'senderId'>) => {
      const payload = { type: 'mouse:packet', room: roomCode, ...packet };
      if (activeTransportRef.current === 'ws') {
        const ws = wsRef.current;
        if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(payload));
        return;
      }
      if (activeTransportRef.current === 'http') {
        httpQueueRef.current.push(payload);
        if (packet.action !== 'move' || httpQueueRef.current.length >= 6) {
          flushHttpQueue();
        } else if (httpFlushTimerRef.current === null) {
          httpFlushTimerRef.current = window.setTimeout(flushHttpQueue, 16);
        }
      }
    },
    [roomCode, flushHttpQueue]
  );

  return { status, activeTransport, peers, rttMs, sendMousePacket };
}
