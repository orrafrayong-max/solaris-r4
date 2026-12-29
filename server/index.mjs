import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');
const isProd = process.argv.includes('--prod') || process.env.NODE_ENV === 'production';
const PORT = Number(process.env.PORT || 3001);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

const VALID_TRACKS = new Set(['solstice_bay', 'harbor_night', 'canyon_dusk']);
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const rooms = new Map();
let nextClientSeq = 1;

function randomCode() {
  for (let attempt = 0; attempt < 30; attempt++) {
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return String(Date.now()).slice(-4);
}

function safeName(raw) {
  const s = String(raw || '').trim().slice(0, 14);
  return s || 'DRIVER';
}

function safeSend(ws, obj) {
  if (ws && ws.readyState === 1) {
    ws.send(JSON.stringify(obj));
  }
}

function serializeRoom(room) {
  return {
    code: room.code,
    phase: room.phase,
    settings: room.settings,
    raceStartAt: room.raceStartAt,
    players: Array.from(room.players.values()).map((p) => ({
      id: p.id,
      name: p.name,
      liveryId: p.liveryId,
      ready: p.ready,
      isHost: p.id === room.hostId,
      connected: p.ws.readyState === 1,
    })),
    results: Array.from(room.players.values())
      .map((p) => ({
        id: p.id,
        name: p.name,
        liveryId: p.liveryId,
        isAi: false,
        finished: p.finished,
        finishTimeMs: p.finishTimeMs,
        bestLapMs: p.bestLapMs,
        progress: p.progress,
      }))
      .sort((a, b) => {
        if (a.finished && b.finished) return a.finishTimeMs - b.finishTimeMs;
        if (a.finished) return -1;
        if (b.finished) return 1;
        return b.progress - a.progress;
      }),
  };
}

function broadcastRoom(room) {
  const msg = { type: 'room_snapshot', room: serializeRoom(room) };
  for (const p of room.players.values()) {
    safeSend(p.ws, msg);
  }
}

function broadcastExcept(room, senderId, msg) {
  const payload = JSON.stringify(msg);
  for (const p of room.players.values()) {
    if (p.id !== senderId && p.ws.readyState === 1) {
      p.ws.send(payload);
    }
  }
}

function leaveCurrentRoom(client) {
  if (!client.roomCode) return;
  const room = rooms.get(client.roomCode);
  client.roomCode = null;
  if (!room) return;

  room.players.delete(client.id);
  broadcastExcept(room, client.id, { type: 'player_left', playerId: client.id });

  if (room.players.size === 0) {
    rooms.delete(room.code);
    return;
  }

  if (room.hostId === client.id) {
    room.hostId = room.players.keys().next().value;
  }
  broadcastRoom(room);
}

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];

  if (urlPath === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, rooms: rooms.size }));
    return;
  }

  if (!isProd || !fs.existsSync(distDir)) {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('SOLARIS R4 Multiplayer Server is running. Start the Vite dev server on :5173 or run `npm run build && npm start`.');
    return;
  }

  let filePath = path.join(distDir, urlPath === '/' ? 'index.html' : urlPath);
  if (!filePath.startsWith(distDir) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(distDir, 'index.html');
  }

  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
});

const wss = new WebSocketServer({ server, path: '/ws' });

wss.on('connection', (ws) => {
  const client = {
    id: `P${nextClientSeq++}`,
    ws,
    roomCode: null,
  };

  safeSend(ws, { type: 'welcome', playerId: client.id, serverTime: Date.now() });

  ws.on('message', (raw) => {
    let msg;
    try {
      msg = JSON.parse(String(raw));
    } catch {
      return;
    }

    if (msg.type === 'ping') {
      safeSend(ws, { type: 'pong', t: msg.t, serverTime: Date.now() });
      return;
    }

    if (msg.type === 'create_room') {
      leaveCurrentRoom(client);
      const code = randomCode();
      const room = {
        code,
        phase: 'lobby',
        hostId: client.id,
        raceStartAt: 0,
        settings: {
          laps: 3,
          aiRivals: true,
          trackId: 'solstice_bay',
        },
        players: new Map(),
      };
      room.players.set(client.id, {
        id: client.id,
        ws,
        name: safeName(msg.name),
        liveryId: String(msg.liveryId || 'solaris'),
        ready: true,
        finished: false,
        finishTimeMs: 0,
        bestLapMs: 0,
        progress: 0,
      });
      rooms.set(code, room);
      client.roomCode = code;
      broadcastRoom(room);
      return;
    }

    if (msg.type === 'join_room') {
      const code = String(msg.code || '').trim().toUpperCase();
      const room = rooms.get(code);
      if (!room) {
        safeSend(ws, { type: 'error', message: `ไม่พบห้อง "${code}" — ตรวจสอบรหัสอีกครั้ง` });
        return;
      }
      if (room.players.size >= 8) {
        safeSend(ws, { type: 'error', message: 'ห้องนี้เต็มแล้ว (สูงสุด 8 คน)' });
        return;
      }
      if (room.phase === 'racing' || room.phase === 'countdown') {
        safeSend(ws, { type: 'error', message: 'ห้องนี้กำลังแข่งขันอยู่ รอสักครู่เพื่อเข้าในรอบถัดไป' });
        return;
      }
      leaveCurrentRoom(client);
      room.players.set(client.id, {
        id: client.id,
        ws,
        name: safeName(msg.name),
        liveryId: String(msg.liveryId || 'riviera'),
        ready: false,
        finished: false,
        finishTimeMs: 0,
        bestLapMs: 0,
        progress: 0,
      });
      client.roomCode = code;
      broadcastRoom(room);
      return;
    }

    const room = client.roomCode ? rooms.get(client.roomCode) : null;
    if (!room) return;
    const player = room.players.get(client.id);
    if (!player) return;

    if (msg.type === 'update_profile') {
      if (typeof msg.name === 'string') player.name = safeName(msg.name);
      if (typeof msg.liveryId === 'string') player.liveryId = msg.liveryId;
      if (typeof msg.ready === 'boolean') player.ready = msg.ready;
      broadcastRoom(room);
      return;
    }

    if (msg.type === 'update_settings') {
      if (client.id !== room.hostId) return;
      if (msg.settings) {
        if (typeof msg.settings.laps === 'number') {
          room.settings.laps = Math.min(5, Math.max(1, Math.round(msg.settings.laps)));
        }
        if (typeof msg.settings.aiRivals === 'boolean') {
          room.settings.aiRivals = msg.settings.aiRivals;
        }
        if (typeof msg.settings.trackId === 'string' && VALID_TRACKS.has(msg.settings.trackId)) {
          room.settings.trackId = msg.settings.trackId;
        }
      }
      broadcastRoom(room);
      return;
    }

    if (msg.type === 'start_race') {
      if (client.id !== room.hostId || room.phase !== 'lobby') return;
      room.phase = 'countdown';
      room.raceStartAt = Date.now() + 3600;
      const gridOrder = Array.from(room.players.keys());
      for (const p of room.players.values()) {
        p.finished = false;
        p.finishTimeMs = 0;
        p.bestLapMs = 0;
        p.progress = 0;
      }
      const startMsg = {
        type: 'race_countdown',
        raceStartAt: room.raceStartAt,
        gridOrder,
        settings: room.settings,
      };
      for (const p of room.players.values()) {
        safeSend(p.ws, startMsg);
      }
      broadcastRoom(room);
      setTimeout(() => {
        if (rooms.get(room.code) === room && room.phase === 'countdown') {
          room.phase = 'racing';
          broadcastRoom(room);
        }
      }, 3600);
      return;
    }

    if (msg.type === 'return_lobby') {
      if (client.id !== room.hostId) return;
      room.phase = 'lobby';
      for (const p of room.players.values()) {
        p.finished = false;
        p.finishTimeMs = 0;
        p.bestLapMs = 0;
        p.progress = 0;
        p.ready = p.id === room.hostId;
      }
      broadcastRoom(room);
      return;
    }

    if (msg.type === 'state' && msg.state) {
      const s = msg.state;
      s.id = client.id;
      player.progress = Number(s.progress) || 0;
      if (Number(s.bestLapMs) > 0) player.bestLapMs = Math.round(s.bestLapMs);
      broadcastExcept(room, client.id, { type: 'peer_state', state: s });
      return;
    }

    if (msg.type === 'finish') {
      player.finished = true;
      player.finishTimeMs = Math.max(0, Math.round(Number(msg.finishTimeMs) || 0));
      if (Number(msg.bestLapMs) > 0) player.bestLapMs = Math.round(msg.bestLapMs);
      const allDone = Array.from(room.players.values()).every((p) => p.finished);
      if (allDone) {
        room.phase = 'finished';
      }
      broadcastRoom(room);
      return;
    }

    if (msg.type === 'leave_room') {
      leaveCurrentRoom(client);
    }
  });

  ws.on('close', () => {
    leaveCurrentRoom(client);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[SOLARIS R4] Server listening on http://localhost:${PORT} (ws: /ws)`);
});
