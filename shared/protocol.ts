export interface LiveryDef {
  id: string;
  name: string;
  team: string;
  body: number;
  accent: number;
  stripe: number;
  hex: string;
  number: string;
}

export const LIVERIES: LiveryDef[] = [
  {
    id: 'solaris',
    name: 'SOLARIS',
    team: 'RT Solare',
    body: 0xf4b41a,
    accent: 0x16181f,
    stripe: 0xfff3d1,
    hex: '#f4b41a',
    number: '04',
  },
  {
    id: 'riviera',
    name: 'RIVIERA',
    team: 'Dig Racing',
    body: 0xf4efe6,
    accent: 0x1b3a5f,
    stripe: 0xe35d35,
    hex: '#f4efe6',
    number: '07',
  },
  {
    id: 'rosso',
    name: 'ROSSO',
    team: 'Scuderia Mare',
    body: 0xd93829,
    accent: 0x1d1a1a,
    stripe: 0xfaf2e1,
    hex: '#d93829',
    number: '12',
  },
  {
    id: 'cobalt',
    name: 'COBALT',
    team: 'Pacific Works',
    body: 0x2068c4,
    accent: 0x0f1928,
    stripe: 0xf2f6fa,
    hex: '#2068c4',
    number: '21',
  },
  {
    id: 'jade',
    name: 'JADE',
    team: 'Terra Verde',
    body: 0x1e8f75,
    accent: 0x131d1b,
    stripe: 0xf5d696,
    hex: '#1e8f75',
    number: '33',
  },
  {
    id: 'amethyst',
    name: 'VELVET',
    team: 'Nocturne GP',
    body: 0x6f3da8,
    accent: 0x171124,
    stripe: 0xf8c6d8,
    hex: '#6f3da8',
    number: '88',
  },
  {
    id: 'citrus',
    name: 'CORAL',
    team: 'Bayside Club',
    body: 0xef6c47,
    accent: 0x1c1718,
    stripe: 0xfff0cc,
    hex: '#ef6c47',
    number: '55',
  },
  {
    id: 'obsidian',
    name: 'ONYX',
    team: 'Atelier Black',
    body: 0x252830,
    accent: 0xd7a84f,
    stripe: 0xf0ead6,
    hex: '#252830',
    number: '01',
  },
];

export interface CarTuning {
  presetId: string;
  topSpeedKmh: number; // 260..340
  accelScale: number;  // 0.80..1.35
  driftAngle: number;  // 0.65..1.45 (controls slide depth & ease of entry)
  driftSnap: number;   // 0.70..1.40 (controls carve agility / responsiveness)
  exitSurge: number;   // 0.50..1.50 (controls post-drift boost strength)
}

export interface TuningPreset {
  id: string;
  label: string;
  desc: string;
  tuning: CarTuning;
}

export const TUNING_PRESETS: TuningPreset[] = [
  {
    id: 'r4_flow',
    label: 'R4 FLOW',
    desc: 'ลื่นไหล เร็วกำลังดี (ค่าเริ่มต้น)',
    tuning: {
      presetId: 'r4_flow',
      topSpeedKmh: 310,
      accelScale: 1.12,
      driftAngle: 1.08,
      driftSnap: 1.08,
      exitSurge: 1.18,
    },
  },
  {
    id: 'arcade_max',
    label: 'ARCADE MAX',
    desc: 'เร็วจัด ดริฟต์ไว สไตล์ RR6/RR7',
    tuning: {
      presetId: 'arcade_max',
      topSpeedKmh: 332,
      accelScale: 1.25,
      driftAngle: 1.12,
      driftSnap: 1.26,
      exitSurge: 1.38,
    },
  },
  {
    id: 'drift_king',
    label: 'DRIFT KING',
    desc: 'สไลด์ลึกง่าย โชว์มุมเต็มที่',
    tuning: {
      presetId: 'drift_king',
      topSpeedKmh: 300,
      accelScale: 1.10,
      driftAngle: 1.38,
      driftSnap: 1.14,
      exitSurge: 1.24,
    },
  },
  {
    id: 'grip_pro',
    label: 'GRIP PRO',
    desc: 'หนึบแม่นยำ คุมไลน์โค้งคม',
    tuning: {
      presetId: 'grip_pro',
      topSpeedKmh: 306,
      accelScale: 1.08,
      driftAngle: 0.78,
      driftSnap: 1.18,
      exitSurge: 1.00,
    },
  },
];

export const DEFAULT_TUNING: CarTuning = { ...TUNING_PRESETS[0].tuning };

export type RoomPhase = 'lobby' | 'countdown' | 'racing' | 'finished';

export interface LobbyPlayer {
  id: string;
  name: string;
  liveryId: string;
  ready: boolean;
  isHost: boolean;
  connected: boolean;
}

export type TrackId = 'solstice_bay' | 'harbor_night' | 'canyon_dusk';

export interface TrackMeta {
  id: TrackId;
  code: string;
  name: string;
  location: string;
  mood: string;
  lengthLabel: string;
  accentHex: string;
  tag: string;
}

export const TRACKS: TrackMeta[] = [
  {
    id: 'solstice_bay',
    code: '01',
    name: 'SOLSTICE BAY',
    location: 'AZURE COAST',
    mood: 'Golden Hour Coastal Loop',
    lengthLabel: '2.1 KM',
    accentHex: '#f4b41a',
    tag: 'BALANCED',
  },
  {
    id: 'harbor_night',
    code: '02',
    name: 'HARBOR NIGHT',
    location: 'METROPOLIS BAY',
    mood: 'Midnight Neon Expressway',
    lengthLabel: '2.4 KM',
    accentHex: '#38c8ff',
    tag: 'HIGH SPEED',
  },
  {
    id: 'canyon_dusk',
    code: '03',
    name: 'CANYON DUSK',
    location: 'VERMILION GORGE',
    mood: 'Twilight Red-Rock Touge',
    lengthLabel: '2.0 KM',
    accentHex: '#f06442',
    tag: 'DRIFT PASS',
  },
];

export const DEFAULT_TRACK_ID: TrackId = 'solstice_bay';

export interface RoomSettings {
  laps: number;
  aiRivals: boolean;
  trackId: TrackId;
}

export interface RacerStatePacket {
  id: string;
  x: number;
  y: number;
  z: number;
  yaw: number;       // body heading (includes slip angle)
  pitch: number;
  roll: number;
  steer: number;
  speed: number;
  slip: number;
  drifting: boolean;
  braking: boolean;
  boosting: boolean;
  s: number;         // track arc distance 0..length
  lap: number;       // 1-based current lap
  progress: number;  // lap + normalized s
  finished: boolean;
  finishTimeMs: number;
  bestLapMs: number;
  t: number;         // sender timestamp ms
}

export interface StandingEntry {
  id: string;
  name: string;
  liveryId: string;
  isAi: boolean;
  finished: boolean;
  finishTimeMs: number;
  bestLapMs: number;
  progress: number;
}

export interface RoomSnapshot {
  code: string;
  phase: RoomPhase;
  settings: RoomSettings;
  players: LobbyPlayer[];
  raceStartAt: number;
  results: StandingEntry[];
}

// Client -> Server messages
export type ClientMessage =
  | { type: 'create_room'; name: string; liveryId: string }
  | { type: 'join_room'; code: string; name: string; liveryId: string }
  | { type: 'update_profile'; name?: string; liveryId?: string; ready?: boolean }
  | { type: 'update_settings'; settings: Partial<RoomSettings> }
  | { type: 'start_race' }
  | { type: 'return_lobby' }
  | { type: 'state'; state: RacerStatePacket }
  | { type: 'finish'; finishTimeMs: number; bestLapMs: number }
  | { type: 'leave_room' }
  | { type: 'ping'; t: number };

// Server -> Client messages
export type ServerMessage =
  | { type: 'welcome'; playerId: string; serverTime: number }
  | { type: 'room_snapshot'; room: RoomSnapshot }
  | { type: 'race_countdown'; raceStartAt: number; gridOrder: string[]; settings: RoomSettings }
  | { type: 'peer_state'; state: RacerStatePacket }
  | { type: 'player_left'; playerId: string }
  | { type: 'error'; message: string }
  | { type: 'pong'; t: number; serverTime: number };
