import express from 'express';
import http from 'http';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import type { ClientRole, RoomPeer } from './src/types/bridge.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

interface WsPeerConnection {
  transport: 'ws';
  ws: WebSocket;
  info: RoomPeer;
}

interface SsePeerConnection {
  transport: 'sse';
  res: express.Response;
  heartbeat: ReturnType<typeof setInterval>;
  info: RoomPeer;
}

type PeerConnection = WsPeerConnection | SsePeerConnection;

interface RoomState {
  code: string;
  peers: Map<string, PeerConnection>;
  cleanupTimer: ReturnType<typeof setTimeout> | null;
}

const rooms = new Map<string, RoomState>();

function sanitizeRoomCode(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().toUpperCase();
  return /^[A-Z0-9]{6}$/.test(cleaned) ? cleaned : null;
}

function parseRole(raw: unknown): ClientRole {
  return raw === 'pad' ? 'pad' : 'host';
}

function parseDeviceLabel(raw: unknown, role: ClientRole): string {
  if (typeof raw === 'string' && raw.trim().length > 0) {
    return raw.trim().slice(0, 48);
  }
  return role === 'pad' ? 'Galaxy S26 Ultra' : 'Galaxy Book5 Pro';
}

function getOrCreateRoom(code: string): RoomState {
  let room = rooms.get(code);
  if (!room) {
    room = { code, peers: new Map(), cleanupTimer: null };
    rooms.set(code, room);
  }
  if (room.cleanupTimer) {
    clearTimeout(room.cleanupTimer);
    room.cleanupTimer = null;
  }
  return room;
}

function sendSerializedToPeer(peer: PeerConnection, serialized: string): void {
  if (peer.transport === 'ws') {
    if (peer.ws.readyState === WebSocket.OPEN) {
      peer.ws.send(serialized);
    }
  } else if (!peer.res.writableEnded) {
    peer.res.write(`data: ${serialized}\n\n`);
  }
}

function broadcastToRoom(room: RoomState, payload: unknown, excludeClientId?: string): void {
  const serialized = JSON.stringify(payload);
  for (const [id, peer] of room.peers.entries()) {
    if (excludeClientId && id === excludeClientId) continue;
    sendSerializedToPeer(peer, serialized);
  }
}

function sendRoomState(room: RoomState): void {
  const peerList = Array.from(room.peers.values()).map((p) => p.info);
  for (const [id, peer] of room.peers.entries()) {
    sendSerializedToPeer(
      peer,
      JSON.stringify({
        type: 'room:state',
        room: room.code,
        clientId: id,
        peers: peerList,
      })
    );
  }
}

function removePeerFromRoom(room: RoomState, clientId: string): void {
  const existing = room.peers.get(clientId);
  if (!existing) return;
  if (existing.transport === 'sse') {
    clearInterval(existing.heartbeat);
  }
  room.peers.delete(clientId);
  if (room.peers.size === 0) {
    room.cleanupTimer = setTimeout(() => {
      if (room.peers.size === 0) rooms.delete(room.code);
    }, 5 * 60 * 1000);
  } else {
    sendRoomState(room);
  }
}

function relayMousePacket(room: RoomState, clientId: string, msg: Record<string, unknown>): void {
  if (msg.type !== 'mouse:packet') return;
  broadcastToRoom(
    room,
    {
      type: 'mouse:packet',
      room: room.code,
      senderId: clientId,
      action: msg.action || 'move',
      dx: Number(msg.dx) || 0,
      dy: Number(msg.dy) || 0,
      wheelDelta: Number(msg.wheelDelta) || 0,
      scrollPx: Number(msg.scrollPx) || 0,
      pointerType: msg.pointerType || 'pen',
      hovering: Boolean(msg.hovering),
      timestamp: Number(msg.timestamp) || Date.now(),
    },
    clientId
  );
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, activeRooms: rooms.size, timestamp: Date.now() });
  });

  app.get('/api/ping', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true, serverTime: Date.now() });
  });

  app.get('/api/rooms/:code', (req, res) => {
    const code = sanitizeRoomCode(req.params.code);
    if (!code) {
      res.status(400).json({ error: '6자리 영문/숫자 코드가 필요합니다.' });
      return;
    }
    const room = rooms.get(code);
    const peers = room ? Array.from(room.peers.values()).map((p) => p.info) : [];
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      room: code,
      hostOnline: peers.some((p) => p.role === 'host'),
      peerCount: peers.length,
    });
  });

  app.get('/api/bridge/stream', (req, res) => {
    const code = sanitizeRoomCode(req.query.room);
    if (!code) {
      res.status(400).json({ error: '6자리 영문/숫자 코드가 필요합니다.' });
      return;
    }

    const role = parseRole(req.query.role);
    const deviceLabel = parseDeviceLabel(req.query.deviceLabel, role);
    const clientId = crypto.randomBytes(6).toString('hex');

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();

    const room = getOrCreateRoom(code);
    const heartbeat = setInterval(() => {
      if (!res.writableEnded) res.write(': ping\n\n');
    }, 15000);

    room.peers.set(clientId, {
      transport: 'sse',
      res,
      heartbeat,
      info: { clientId, role, deviceLabel, connectedAt: Date.now() },
    });
    sendRoomState(room);

    req.on('close', () => removePeerFromRoom(room, clientId));
  });

  app.post('/api/bridge/send', (req, res) => {
    const body = req.body as Record<string, unknown> | undefined;
    const code = sanitizeRoomCode(body?.room);
    const clientId = typeof body?.clientId === 'string' ? body.clientId : '';
    if (!code || !clientId) {
      res.status(400).json({ error: 'room과 clientId가 필요합니다.' });
      return;
    }
    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({ error: '룸을 찾을 수 없습니다.' });
      return;
    }
    const events = Array.isArray(body?.events) ? (body.events as Array<Record<string, unknown>>) : [];
    for (const ev of events) {
      if (ev && typeof ev === 'object') relayMousePacket(room, clientId, ev);
    }
    res.json({ ok: true });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (req, socket, head) => {
    const protocol = req.headers['sec-websocket-protocol'];
    if (protocol === 'vite-hmr' || protocol === 'vite-ping') return;
    let pathname = '/';
    try {
      pathname = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`).pathname;
    } catch {
      return;
    }
    if (pathname === '/ws') {
      wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req));
    }
  });

  wss.on('connection', (ws) => {
    const clientId = crypto.randomBytes(6).toString('hex');
    let currentRoom: RoomState | null = null;

    const leaveCurrentRoom = () => {
      if (!currentRoom) return;
      removePeerFromRoom(currentRoom, clientId);
      currentRoom = null;
    };

    ws.on('message', (rawData) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(rawData.toString());
      } catch {
        return;
      }

      if (msg.type === 'ping') {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(
            JSON.stringify({
              type: 'pong',
              clientTime: typeof msg.clientTime === 'number' ? msg.clientTime : Date.now(),
              serverTime: Date.now(),
            })
          );
        }
        return;
      }

      if (msg.type === 'room:join') {
        const code = sanitizeRoomCode(msg.room);
        if (!code) return;
        leaveCurrentRoom();
        const role = parseRole(msg.role);
        const deviceLabel = parseDeviceLabel(msg.deviceLabel, role);
        const room = getOrCreateRoom(code);
        room.peers.set(clientId, {
          transport: 'ws',
          ws,
          info: { clientId, role, deviceLabel, connectedAt: Date.now() },
        });
        currentRoom = room;
        sendRoomState(room);
        return;
      }

      if (currentRoom) relayMousePacket(currentRoom, clientId, msg);
    });

    ws.on('close', leaveCurrentRoom);
    ws.on('error', leaveCurrentRoom);
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ws: { server },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`[BookPen Bridge] Listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('[BookPen Bridge] Startup failed:', err);
  process.exit(1);
});
