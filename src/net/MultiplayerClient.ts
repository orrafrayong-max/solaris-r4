import type {
  ClientMessage,
  RacerStatePacket,
  RoomSettings,
  RoomSnapshot,
  ServerMessage,
} from '../../shared/protocol';

export interface MultiplayerEvents {
  onWelcome?: (playerId: string, serverOffsetMs: number) => void;
  onRoomSnapshot?: (room: RoomSnapshot) => void;
  onRaceCountdown?: (raceStartAt: number, gridOrder: string[], settings: RoomSettings) => void;
  onPeerState?: (state: RacerStatePacket) => void;
  onPlayerLeft?: (playerId: string) => void;
  onError?: (message: string) => void;
  onConnectionChange?: (connected: boolean) => void;
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private events: MultiplayerEvents;
  public playerId = '';
  public serverOffsetMs = 0; // serverTime - localTime
  public connected = false;
  public room: RoomSnapshot | null = null;
  private pendingQueue: ClientMessage[] = [];
  private pingInterval: number | null = null;

  constructor(events: MultiplayerEvents) {
    this.events = events;
  }

  public connect(): Promise<void> {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return Promise.resolve();
    }

    return new Promise((resolve, reject) => {
      const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${proto}//${location.host}/ws`;
      const ws = new WebSocket(url);
      this.ws = ws;

      const timeout = window.setTimeout(() => {
        if (!this.connected) {
          ws.close();
          reject(new Error('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ออนไลน์ได้'));
        }
      }, 4000);

      ws.onopen = () => {
        window.clearTimeout(timeout);
        this.connected = true;
        this.events.onConnectionChange?.(true);
        this.send({ type: 'ping', t: Date.now() });
        while (this.pendingQueue.length > 0) {
          const m = this.pendingQueue.shift()!;
          this.send(m);
        }
        if (this.pingInterval === null) {
          this.pingInterval = window.setInterval(() => {
            if (this.connected) this.send({ type: 'ping', t: Date.now() });
          }, 5000);
        }
        resolve();
      };

      ws.onmessage = (ev) => {
        let msg: ServerMessage;
        try {
          msg = JSON.parse(String(ev.data)) as ServerMessage;
        } catch {
          return;
        }

        switch (msg.type) {
          case 'welcome':
            this.playerId = msg.playerId;
            this.serverOffsetMs = msg.serverTime - Date.now();
            this.events.onWelcome?.(msg.playerId, this.serverOffsetMs);
            break;
          case 'pong': {
            const rtt = Date.now() - msg.t;
            this.serverOffsetMs = msg.serverTime + rtt * 0.5 - Date.now();
            break;
          }
          case 'room_snapshot':
            this.room = msg.room;
            this.events.onRoomSnapshot?.(msg.room);
            break;
          case 'race_countdown':
            this.events.onRaceCountdown?.(msg.raceStartAt, msg.gridOrder, msg.settings);
            break;
          case 'peer_state':
            this.events.onPeerState?.(msg.state);
            break;
          case 'player_left':
            this.events.onPlayerLeft?.(msg.playerId);
            break;
          case 'error':
            this.events.onError?.(msg.message);
            break;
        }
      };

      ws.onerror = () => {
        window.clearTimeout(timeout);
        if (!this.connected) {
          reject(new Error('เชื่อมต่อเซิร์ฟเวอร์ออนไลน์ไม่สำเร็จ — คุณยังสามารถเล่นโหมด Solo กับ AI ได้ทันที'));
        }
      };

      ws.onclose = () => {
        this.connected = false;
        this.events.onConnectionChange?.(false);
        if (this.pingInterval !== null) {
          clearInterval(this.pingInterval);
          this.pingInterval = null;
        }
      };
    });
  }

  public send(msg: ClientMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    } else if (msg.type !== 'state' && msg.type !== 'ping') {
      this.pendingQueue.push(msg);
    }
  }

  public get serverNow(): number {
    return Date.now() + this.serverOffsetMs;
  }

  public async createRoom(name: string, liveryId: string): Promise<void> {
    await this.connect();
    this.send({ type: 'create_room', name, liveryId });
  }

  public async joinRoom(code: string, name: string, liveryId: string): Promise<void> {
    await this.connect();
    this.send({ type: 'join_room', code, name, liveryId });
  }

  public leaveRoom(): void {
    this.send({ type: 'leave_room' });
    this.room = null;
  }

  public disconnect(): void {
    if (this.pingInterval !== null) {
      clearInterval(this.pingInterval);
      this.pingInterval = null;
    }
    this.ws?.close();
    this.ws = null;
    this.connected = false;
    this.room = null;
  }
}
