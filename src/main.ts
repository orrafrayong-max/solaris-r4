import './style.css';
import { RaceEngine, HudSnapshot } from './game/RaceEngine';
import { MultiplayerClient } from './net/MultiplayerClient';
import { buildMinimapPath, escapeHtml, renderHudHtml } from './ui/HUD';
import {
  CarTuning,
  DEFAULT_TRACK_ID,
  DEFAULT_TUNING,
  LIVERIES,
  RoomSnapshot,
  TRACKS,
  TrackId,
  TUNING_PRESETS,
} from '../shared/protocol';

const uiRoot = document.getElementById('ui-root')!;
const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;

type ScreenMode = 'menu' | 'lobby' | 'race';
let screen: ScreenMode = 'menu';

// Load saved player preferences
const savedName = localStorage.getItem('solaris_r4_name') || 'DRIVER';
const savedLivery = localStorage.getItem('solaris_r4_livery') || 'solaris';
const savedTrack = localStorage.getItem('solaris_r4_track') as TrackId | null;
let selectedTrackId: TrackId = savedTrack && TRACKS.some((t) => t.id === savedTrack) ? savedTrack : DEFAULT_TRACK_ID;
let playerName = savedName;
let playerLiveryId = LIVERIES.some((l) => l.id === savedLivery) ? savedLivery : 'solaris';
let joinCode = new URLSearchParams(location.search).get('room')?.toUpperCase() || '';
let statusError = '';
let copyFeedback = '';
let currentRoom: RoomSnapshot | null = null;
let isOnlineRace = false;
let tuningOpen = false;

function loadTuning(): CarTuning {
  try {
    const raw = localStorage.getItem('solaris_r4_tuning');
    if (!raw) return { ...DEFAULT_TUNING };
    const parsed = JSON.parse(raw) as Partial<CarTuning>;
    return {
      presetId: typeof parsed.presetId === 'string' ? parsed.presetId : 'custom',
      topSpeedKmh: typeof parsed.topSpeedKmh === 'number' ? parsed.topSpeedKmh : DEFAULT_TUNING.topSpeedKmh,
      accelScale: typeof parsed.accelScale === 'number' ? parsed.accelScale : DEFAULT_TUNING.accelScale,
      driftAngle: typeof parsed.driftAngle === 'number' ? parsed.driftAngle : DEFAULT_TUNING.driftAngle,
      driftSnap: typeof parsed.driftSnap === 'number' ? parsed.driftSnap : DEFAULT_TUNING.driftSnap,
      exitSurge: typeof parsed.exitSurge === 'number' ? parsed.exitSurge : DEFAULT_TUNING.exitSurge,
    };
  } catch {
    return { ...DEFAULT_TUNING };
  }
}

let carTuning: CarTuning = loadTuning();
function saveTuning(): void {
  localStorage.setItem('solaris_r4_tuning', JSON.stringify(carTuning));
  engine.setTuning(carTuning);
}

// Persistent overlay host outside #ui-root updates so sliders never lose drag focus!
const tuningHost = document.createElement('div');
document.body.appendChild(tuningHost);

function renderTuningPanel(): void {
  if (!tuningOpen) {
    tuningHost.innerHTML = '';
    return;
  }

  const presetBtns = TUNING_PRESETS.map(
    (p) => `
    <button class="preset-btn ${carTuning.presetId === p.id ? 'is-active' : ''}" data-preset="${p.id}">
      <strong>${p.label}</strong>
      <small>${p.desc}</small>
    </button>`
  ).join('');

  tuningHost.innerHTML = `
    <div class="tuning-overlay" id="tuning-panel">
      <div class="tuning-head">
        <div class="tuning-title">⚙ GARAGE TUNING</div>
        <button class="tuning-close" id="btn-tuning-close">✕</button>
      </div>

      <div class="preset-grid">${presetBtns}</div>

      <div class="tune-slider-row">
        <div class="tune-slider-label"><span>ความเร็วสูงสุด (Top Speed)</span><strong id="val-top">${Math.round(carTuning.topSpeedKmh)} KM/H</strong></div>
        <input class="tune-slider" id="sld-top" type="range" min="260" max="340" step="2" value="${carTuning.topSpeedKmh}" />
      </div>

      <div class="tune-slider-row">
        <div class="tune-slider-label"><span>อัตราเร่ง (Acceleration)</span><strong id="val-accel">${carTuning.accelScale.toFixed(2)}×</strong></div>
        <input class="tune-slider" id="sld-accel" type="range" min="0.80" max="1.35" step="0.01" value="${carTuning.accelScale}" />
      </div>

      <div class="tune-slider-row">
        <div class="tune-slider-label"><span>มุมดริฟต์ลึก (Drift Angle)</span><strong id="val-angle">${carTuning.driftAngle.toFixed(2)}×</strong></div>
        <input class="tune-slider" id="sld-angle" type="range" min="0.65" max="1.45" step="0.01" value="${carTuning.driftAngle}" />
      </div>

      <div class="tune-slider-row">
        <div class="tune-slider-label"><span>ความไวในการเลี้ยว/ดริฟต์ (Snap)</span><strong id="val-snap">${carTuning.driftSnap.toFixed(2)}×</strong></div>
        <input class="tune-slider" id="sld-snap" type="range" min="0.70" max="1.40" step="0.01" value="${carTuning.driftSnap}" />
      </div>

      <div class="tune-slider-row">
        <div class="tune-slider-label"><span>แรงพุ่งออกโค้ง (Exit Surge)</span><strong id="val-surge">${carTuning.exitSurge.toFixed(2)}×</strong></div>
        <input class="tune-slider" id="sld-surge" type="range" min="0.50" max="1.50" step="0.02" value="${carTuning.exitSurge}" />
      </div>

      <button class="tune-reset-btn" id="btn-tuning-reset">รีเซ็ตเป็น R4 FLOW (ค่าเริ่มต้น)</button>
    </div>
  `;

  document.getElementById('btn-tuning-close')?.addEventListener('click', () => {
    tuningOpen = false;
    renderTuningPanel();
  });

  document.querySelectorAll<HTMLButtonElement>('[data-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const preset = TUNING_PRESETS.find((p) => p.id === btn.dataset.preset);
      if (preset) {
        carTuning = { ...preset.tuning };
        saveTuning();
        renderTuningPanel();
      }
    });
  });

  const bindSlider = (id: string, valId: string, key: keyof CarTuning, fmt: (v: number) => string) => {
    const el = document.getElementById(id) as HTMLInputElement | null;
    el?.addEventListener('input', () => {
      const v = Number(el.value);
      carTuning = { ...carTuning, presetId: 'custom', [key]: v };
      saveTuning();
      const valEl = document.getElementById(valId);
      if (valEl) valEl.textContent = fmt(v);
      document.querySelectorAll('.preset-btn').forEach((b) => b.classList.remove('is-active'));
    });
  };

  bindSlider('sld-top', 'val-top', 'topSpeedKmh', (v) => `${Math.round(v)} KM/H`);
  bindSlider('sld-accel', 'val-accel', 'accelScale', (v) => `${v.toFixed(2)}×`);
  bindSlider('sld-angle', 'val-angle', 'driftAngle', (v) => `${v.toFixed(2)}×`);
  bindSlider('sld-snap', 'val-snap', 'driftSnap', (v) => `${v.toFixed(2)}×`);
  bindSlider('sld-surge', 'val-surge', 'exitSurge', (v) => `${v.toFixed(2)}×`);

  document.getElementById('btn-tuning-reset')?.addEventListener('click', () => {
    carTuning = { ...DEFAULT_TUNING };
    saveTuning();
    renderTuningPanel();
  });
}

window.addEventListener('keydown', (e) => {
  const tag = (e.target as HTMLElement | null)?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;
  if (e.code === 'KeyT' && !e.repeat) {
    tuningOpen = !tuningOpen;
    renderTuningPanel();
  }
});

const mp = new MultiplayerClient({
  onWelcome: (playerId, offsetMs) => {
    engine.setClockOffset(offsetMs);
    engine.setPlayerProfile(playerId, playerName, playerLiveryId);
  },
  onRoomSnapshot: (room) => {
    currentRoom = room;
    if (room.settings.trackId && room.settings.trackId !== engine.track.id) {
      applyTrackSelection(room.settings.trackId, false);
    }
    if (screen !== 'race') {
      screen = 'lobby';
      engine.syncLobbyCars(room.players);
      render();
    } else {
      engine.syncLobbyCars(room.players);
    }
  },
  onRaceCountdown: (raceStartAt, gridOrder, settings) => {
    if (!currentRoom) return;
    tuningOpen = false;
    renderTuningPanel();
    if (settings.trackId && settings.trackId !== engine.track.id) {
      applyTrackSelection(settings.trackId, false);
    }
    isOnlineRace = true;
    screen = 'race';
    resetHudMount();
    engine.setPlayerProfile(mp.playerId, playerName, playerLiveryId);
    engine.startOnlineRace(raceStartAt, gridOrder, settings.laps, settings.aiRivals, currentRoom.players);
    render();
  },
  onPeerState: (state) => {
    engine.applyPeerState(state);
  },
  onPlayerLeft: (playerId) => {
    engine.removeRemoteRacer(playerId);
  },
  onError: (msg) => {
    statusError = msg;
    render();
  },
});

const engine = new RaceEngine(canvas, {
  onHudUpdate: (snap) => {
    if (screen === 'race') {
      renderRaceHud(snap);
    }
  },
  onLocalStateBroadcast: (pkt) => {
    if (isOnlineRace && mp.connected) {
      mp.send({ type: 'state', state: pkt });
    }
  },
  onLocalFinish: (finishTimeMs, bestLapMs) => {
    if (isOnlineRace && mp.connected) {
      mp.send({ type: 'finish', finishTimeMs, bestLapMs });
    }
  },
}, selectedTrackId);

engine.setPlayerProfile('LOCAL', playerName, playerLiveryId);
engine.setTuning(carTuning);
let minimap = buildMinimapPath(engine.track);

function applyTrackSelection(trackId: TrackId, persist = true): void {
  selectedTrackId = trackId;
  if (persist) localStorage.setItem('solaris_r4_track', trackId);
  if (engine.setTrack(trackId)) {
    minimap = buildMinimapPath(engine.track);
  }
}

function renderTrackCardsHtml(activeId: TrackId, disabled = false): string {
  return TRACKS.map(
    (t) => `
    <button class="track-card ${t.id === activeId ? 'is-active' : ''}" data-track="${t.id}" style="--tc-accent:${t.accentHex}" ${disabled ? 'disabled' : ''}>
      <span class="track-card-bar"></span>
      <span class="track-card-code">${t.code} • ${t.tag}</span>
      <div class="track-card-name">${t.name}</div>
      <div class="track-card-meta">${t.lengthLabel}</div>
    </button>`
  ).join('');
}

function savePrefs(): void {
  localStorage.setItem('solaris_r4_name', playerName);
  localStorage.setItem('solaris_r4_livery', playerLiveryId);
}

function render(): void {
  if (screen === 'menu') {
    const activeMeta = TRACKS.find((t) => t.id === selectedTrackId) ?? TRACKS[0];
    const liveryBtns = LIVERIES.map(
      (l) => `
      <button class="livery-btn ${l.id === playerLiveryId ? 'is-active' : ''}" data-livery="${l.id}">
        <span class="livery-swatch" style="background:${l.hex}"></span>
        <span>${l.name}</span>
      </button>`
    ).join('');

    uiRoot.innerHTML = `
      <div class="menu-screen">
        <div class="brand-block">
          <div class="eyebrow">GRAND PRIX • 3 CIRCUITS • MULTIPLAYER</div>
          <h1 class="brand-title">SOLARIS <span>R4</span></h1>
          <p class="brand-sub">
            แข่งรถสไตล์ Ridge Racer Type 4 — ดริฟต์นุ่มไหลลื่นพร้อม 3 สนาม (ชายฝั่งแสงเย็น, ทางด่วนกลางคืนนีออน, หุบเขาแดงยามค่ำ) เล่นออนไลน์กับเพื่อนได้ทันที
          </p>
        </div>

        <div class="menu-grid">
          <div class="panel-card">
            <label class="field-label" for="inp-name">ชื่อนักขับ / DRIVER NAME</label>
            <input id="inp-name" class="text-input" maxlength="14" value="${escapeHtml(playerName)}" placeholder="DRIVER" />

            <div class="field-label" style="margin-top:12px;">เลือกสนาม / CIRCUIT</div>
            <div class="track-selector">${renderTrackCardsHtml(selectedTrackId)}</div>

            <div class="field-label">สีรถและทีม / TEAM LIVERY</div>
            <div class="livery-strip">${liveryBtns}</div>

            <button class="btn-primary" id="btn-solo">ขับคนเดียวทันที / SOLO PRACTICE</button>
            <button class="tune-open-btn" id="btn-tuning-menu">⚙ ปรับจูนฟีลดริฟต์และความเร็ว / TUNING (${Math.round(carTuning.topSpeedKmh)} KM/H)</button>

            <div class="divider-line"></div>

            <div class="field-label">เล่นออนไลน์กับเพื่อน / ONLINE ROOM</div>
            <div class="multi-row">
              <button class="btn-secondary" id="btn-create" style="flex:1">สร้างห้องใหม่</button>
              <input id="inp-code" class="text-input is-code" maxlength="4" value="${escapeHtml(joinCode)}" placeholder="CODE" />
              <button class="btn-secondary" id="btn-join">เข้าร่วม</button>
            </div>

            ${statusError ? `<div class="status-banner">${escapeHtml(statusError)}</div>` : ''}
          </div>

          <div class="track-badge-card">
            <div class="eyebrow" style="margin-bottom:2px;color:${activeMeta.accentHex}">CIRCUIT ${activeMeta.code} • ${activeMeta.tag}</div>
            <div class="track-badge-title">${activeMeta.name}</div>
            <div class="track-badge-meta">${Math.round(engine.track.totalLength)}m • ${activeMeta.mood}</div>
            <div class="track-badge-meta" style="margin-top:6px;color:#ffd978;">W/A/S/D ขับ • SPACE ดริฟต์ • C กล้อง • T จูนรถ</div>
          </div>
        </div>
      </div>
    `;

    bindMenuEvents();
    return;
  }

  if (screen === 'lobby' && currentRoom) {
    const me = currentRoom.players.find((p) => p.id === mp.playerId);
    const isHost = Boolean(me?.isHost);
    const isReady = Boolean(me?.ready);
    const roomTrackId = currentRoom.settings.trackId || DEFAULT_TRACK_ID;
    const roomMeta = TRACKS.find((t) => t.id === roomTrackId) ?? TRACKS[0];

    const liveryBtns = LIVERIES.map(
      (l) => `
      <button class="livery-btn ${l.id === playerLiveryId ? 'is-active' : ''}" data-livery="${l.id}">
        <span class="livery-swatch" style="background:${l.hex}"></span>
        <span>${l.name}</span>
      </button>`
    ).join('');

    const playerRows = currentRoom.players
      .map((p) => {
        const liv = LIVERIES.find((l) => l.id === p.liveryId) ?? LIVERIES[0];
        return `
        <div class="player-item">
          <span class="livery-swatch" style="background:${liv.hex}"></span>
          <span class="player-name">${escapeHtml(p.name)}${p.id === mp.playerId ? ' (คุณ)' : ''}</span>
          ${p.isHost ? '<span class="tag-host">HOST</span>' : ''}
          ${p.ready ? '<span class="tag-ready">READY</span>' : '<span class="tag-wait">WAITING</span>'}
        </div>`;
      })
      .join('');

    const lapsBtns = [1, 2, 3, 5]
      .map(
        (n) =>
          `<button class="seg-btn ${currentRoom!.settings.laps === n ? 'is-active' : ''}" data-laps="${n}" ${isHost ? '' : 'disabled'}>${n}</button>`
      )
      .join('');

    uiRoot.innerHTML = `
      <div class="menu-screen">
        <div class="brand-block">
          <div class="eyebrow">ONLINE PADDOCK • ${roomMeta.name}</div>
          <h1 class="brand-title">ROOM <span>${currentRoom.code}</span></h1>
        </div>

        <div class="menu-grid">
          <div class="panel-card">
            <div class="room-header">
              <div>
                <div class="field-label" style="margin-bottom:2px;">รหัสห้อง / INVITE CODE</div>
                <div class="room-code-box">${currentRoom.code}</div>
              </div>
              <button class="copy-btn" id="btn-copy-link">${copyFeedback || '📋 คัดลอกลิงก์ชวนเพื่อน'}</button>
            </div>

            <div class="field-label">นักขับในห้อง (${currentRoom.players.length}/8)</div>
            <div class="player-list">${playerRows}</div>

            <div class="field-label">สนามแข่ง / CIRCUIT ${isHost ? '(HOST เลือกได้)' : ''}</div>
            <div class="track-selector">${renderTrackCardsHtml(roomTrackId, !isHost)}</div>

            <div class="field-label">เปลี่ยนสีรถ</div>
            <div class="livery-strip">${liveryBtns}</div>

            <div class="settings-row">
              <span>จำนวนรอบ (Laps)</span>
              <div class="seg-btns">${lapsBtns}</div>
            </div>
            <div class="settings-row">
              <span>เติมรถคู่แข่ง AI</span>
              <div class="seg-btns">
                <button class="seg-btn ${currentRoom.settings.aiRivals ? 'is-active' : ''}" id="btn-ai-on" ${isHost ? '' : 'disabled'}>เปิด</button>
                <button class="seg-btn ${!currentRoom.settings.aiRivals ? 'is-active' : ''}" id="btn-ai-off" ${isHost ? '' : 'disabled'}>ปิด</button>
              </div>
            </div>

            ${
              isHost
                ? `<button class="btn-primary" id="btn-start-online">เริ่มการแข่งขัน / START RACE</button>`
                : `<button class="btn-primary" id="btn-ready-toggle">${isReady ? 'ยกเลิกพร้อม / CANCEL' : 'พร้อมแข่ง / READY'}</button>`
            }
            <div style="margin-top:8px;">
              <button class="tune-open-btn" id="btn-tuning-lobby" style="margin-top:0;margin-bottom:8px;">⚙ ปรับจูนฟีลดริฟต์และความเร็ว / TUNING</button>
              <button class="btn-ghost" id="btn-leave-room" style="width:100%;font-size:15px;padding:9px;">ออกจากห้อง / LEAVE</button>
            </div>
          </div>

          <div class="track-badge-card">
            <div class="eyebrow" style="margin-bottom:2px;color:${roomMeta.accentHex}">${roomMeta.name}</div>
            <div class="track-badge-meta">${roomMeta.mood} • กด “คัดลอกลิงก์ชวนเพื่อน” หรือส่งรหัส <strong>${currentRoom.code}</strong> ให้เพื่อนกรอกเข้าห้องได้เลย</div>
          </div>
        </div>
      </div>
    `;

    bindLobbyEvents();
  }
}

function bindMenuEvents(): void {
  const inpName = document.getElementById('inp-name') as HTMLInputElement;
  const inpCode = document.getElementById('inp-code') as HTMLInputElement;

  inpName.addEventListener('input', () => {
    playerName = inpName.value.trim().slice(0, 14) || 'DRIVER';
    savePrefs();
    engine.setPlayerProfile(mp.playerId || 'LOCAL', playerName, playerLiveryId);
  });

  inpCode.addEventListener('input', () => {
    joinCode = inpCode.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
    inpCode.value = joinCode;
  });

  document.querySelectorAll<HTMLButtonElement>('[data-track]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tid = btn.dataset.track as TrackId;
      applyTrackSelection(tid, true);
      render();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-livery]').forEach((btn) => {
    btn.addEventListener('click', () => {
      playerLiveryId = btn.dataset.livery || 'solaris';
      savePrefs();
      engine.setPlayerProfile(mp.playerId || 'LOCAL', playerName, playerLiveryId);
      render();
    });
  });

  document.getElementById('btn-tuning-menu')?.addEventListener('click', () => {
    tuningOpen = !tuningOpen;
    renderTuningPanel();
  });

  document.getElementById('btn-solo')?.addEventListener('click', () => {
    statusError = '';
    tuningOpen = false;
    renderTuningPanel();
    isOnlineRace = false;
    screen = 'race';
    resetHudMount();
    engine.setPlayerProfile('LOCAL', playerName, playerLiveryId);
    engine.startSoloRace(3, true);
    uiRoot.innerHTML = '';
  });

  document.getElementById('btn-create')?.addEventListener('click', async () => {
    statusError = '';
    try {
      await mp.createRoom(playerName, playerLiveryId);
    } catch (err) {
      statusError = err instanceof Error ? err.message : 'ไม่สามารถสร้างห้องได้';
      render();
    }
  });

  document.getElementById('btn-join')?.addEventListener('click', async () => {
    statusError = '';
    if (joinCode.length < 4) {
      statusError = 'กรุณากรอกรหัสห้อง 4 ตัวอักษร';
      render();
      return;
    }
    try {
      await mp.joinRoom(joinCode, playerName, playerLiveryId);
    } catch (err) {
      statusError = err instanceof Error ? err.message : 'ไม่สามารถเข้าร่วมห้องได้';
      render();
    }
  });
}

function bindLobbyEvents(): void {
  document.getElementById('btn-copy-link')?.addEventListener('click', async () => {
    if (!currentRoom) return;
    const url = `${location.origin}${location.pathname}?room=${currentRoom.code}`;
    try {
      await navigator.clipboard.writeText(url);
      copyFeedback = '✓ คัดลอกลิงก์แล้ว!';
    } catch {
      copyFeedback = `รหัส: ${currentRoom.code}`;
    }
    render();
    setTimeout(() => {
      copyFeedback = '';
      if (screen === 'lobby') render();
    }, 2000);
  });

  document.querySelectorAll<HTMLButtonElement>('[data-track]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tid = btn.dataset.track as TrackId;
      applyTrackSelection(tid, true);
      render();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-livery]').forEach((btn) => {
    btn.addEventListener('click', () => {
      playerLiveryId = btn.dataset.livery || 'solaris';
      savePrefs();
      engine.setPlayerProfile(mp.playerId, playerName, playerLiveryId);
      mp.send({ type: 'update_profile', liveryId: playerLiveryId });
      render();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-track]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tid = btn.dataset.track as TrackId;
      applyTrackSelection(tid, true);
      mp.send({ type: 'update_settings', settings: { trackId: tid } });
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-laps]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const laps = Number(btn.dataset.laps || 3);
      mp.send({ type: 'update_settings', settings: { laps } });
    });
  });

  document.getElementById('btn-ai-on')?.addEventListener('click', () => {
    mp.send({ type: 'update_settings', settings: { aiRivals: true } });
  });
  document.getElementById('btn-ai-off')?.addEventListener('click', () => {
    mp.send({ type: 'update_settings', settings: { aiRivals: false } });
  });

  document.getElementById('btn-start-online')?.addEventListener('click', () => {
    mp.send({ type: 'start_race' });
  });

  document.getElementById('btn-ready-toggle')?.addEventListener('click', () => {
    const me = currentRoom?.players.find((p) => p.id === mp.playerId);
    mp.send({ type: 'update_profile', ready: !me?.ready });
  });

  document.getElementById('btn-tuning-lobby')?.addEventListener('click', () => {
    tuningOpen = !tuningOpen;
    renderTuningPanel();
  });

  document.getElementById('btn-leave-room')?.addEventListener('click', () => {
    mp.leaveRoom();
    currentRoom = null;
    screen = 'menu';
    engine.enterAttractMode();
    render();
  });
}

let hudMounted = false;
let lastHudMode = '';
let lastCountdownText = '';
let lastFinishKey = '';

function resetHudMount(): void {
  hudMounted = false;
  lastHudMode = '';
  lastCountdownText = '';
  lastFinishKey = '';
}

function renderRaceHud(snap: HudSnapshot): void {
  if (!hudMounted || !document.getElementById('hud-root')) {
    hudMounted = true;
    lastHudMode = '';
    lastCountdownText = '';
    lastFinishKey = '';
    uiRoot.innerHTML = renderHudHtml(snap, minimap, engine.sound.isMuted(), engine.track.name)
      .replace('class="hud-layer"', 'class="hud-layer" id="hud-root"');
    bindHudStaticButtons();
    bindTouchControls();
    lastHudMode = snap.mode;
    lastCountdownText = snap.countdownText;
    return;
  }

  // Update dynamic values without destroying DOM / buttons / touch events!
  const q = (sel: string) => document.querySelector(sel);

  const posNum = q('.pos-num');
  if (posNum) posNum.textContent = String(snap.position);
  const posSuf = q('.pos-suffix');
  if (posSuf) posSuf.textContent = snap.position === 1 ? 'ST' : snap.position === 2 ? 'ND' : snap.position === 3 ? 'RD' : 'TH';
  const posTot = q('.pos-total');
  if (posTot) posTot.textContent = `/ ${snap.totalRacers}`;

  const lapVal = q('.pill-val');
  if (lapVal) lapVal.innerHTML = `${Math.min(snap.lap, snap.totalLaps)}<small>/${snap.totalLaps}</small>`;

  const timers = document.querySelectorAll('.timer-row strong');
  if (timers[0]) timers[0].textContent = fmtMs(snap.elapsedMs);
  if (timers[1]) timers[1].textContent = fmtMs(snap.bestLapMs);

  const speedNum = q('.speed-num');
  if (speedNum) speedNum.textContent = String(snap.speedKmh);
  const speedCluster = q('.speed-cluster');
  if (speedCluster) speedCluster.classList.toggle('is-boost', snap.boosting);
  const gearNum = q('.gear-num');
  if (gearNum) gearNum.textContent = String(snap.gear);
  const tachFill = q('.tach-fill') as HTMLElement | null;
  if (tachFill) tachFill.style.width = `${Math.round(snap.rpm * 100)}%`;

  const chargeWrap = q('.drift-charge-wrap');
  if (chargeWrap) chargeWrap.classList.toggle('is-active', snap.drifting || snap.boosting);
  const chargeLbl = q('.drift-charge-label');
  if (chargeLbl) chargeLbl.textContent = snap.boosting ? 'EXIT SURGE' : 'DRIFT CHARGE';
  const chargeFill = q('.drift-charge-fill') as HTMLElement | null;
  if (chargeFill) {
    chargeFill.classList.toggle('is-boost', snap.boosting);
    chargeFill.style.width = `${snap.boosting ? 100 : Math.round(snap.driftCharge * 100)}%`;
  }

  const camBtn = document.getElementById('btn-cam');
  if (camBtn) camBtn.textContent = snap.cameraMode === 'chase' ? 'CAM: CHASE' : 'CAM: HOOD';
  const muteBtn = document.getElementById('btn-mute');
  if (muteBtn) muteBtn.textContent = engine.sound.isMuted() ? '🔇' : '🔊';

  // Update minimap dots
  const svg = q('.minimap');
  if (svg) {
    const dotsSvg = snap.racers
      .map((r) => {
        const cx = minimap.mapX(r.x).toFixed(1);
        const cy = minimap.mapZ(r.z).toFixed(1);
        const radius = r.isPlayer ? 5.6 : 3.8;
        const stroke = r.isPlayer ? '#ffffff' : '#12151d';
        return `<circle cx="${cx}" cy="${cy}" r="${radius}" fill="${r.hex}" stroke="${stroke}" stroke-width="1.6" />`;
      })
      .join('');
    svg.querySelectorAll('circle').forEach((c) => c.remove());
    svg.insertAdjacentHTML('beforeend', dotsSvg);
  }

  // Update drift badge
  const br = q('.hud-bottom-right');
  const existingBadge = q('.drift-badge');
  if (snap.badge) {
    if (existingBadge) {
      existingBadge.className = `drift-badge tier-${snap.badge.tier}`;
      existingBadge.textContent = snap.badge.label;
    } else if (br) {
      br.insertAdjacentHTML('afterbegin', `<div class="drift-badge tier-${snap.badge.tier}">${snap.badge.label}</div>`);
    }
  } else if (existingBadge) {
    existingBadge.remove();
  }

  // Update floating racer labels
  const rootEl = document.getElementById('hud-root');
  if (rootEl) {
    rootEl.querySelectorAll('.racer-label').forEach((el) => el.remove());
    if (snap.labels.length > 0) {
      const labelsHtml = snap.labels
        .map(
          (l) => `
          <div class="racer-label" style="transform: translate(${l.x}px, ${l.y}px) translate(-50%, -100%);">
            <span class="racer-label-dot" style="background:${l.color}"></span>
            <span class="racer-label-name">${escapeHtml(l.name)}</span>
          </div>`
        )
        .join('');
      rootEl.insertAdjacentHTML('afterbegin', labelsHtml);
    }
  }

  // Update wrong-way alert
  const existingWw = q('.wrong-way-alert');
  if (snap.wrongWay && !existingWw && rootEl) {
    rootEl.insertAdjacentHTML('beforeend', `<div class="wrong-way-alert">WRONG WAY</div>`);
  } else if (!snap.wrongWay && existingWw) {
    existingWw.remove();
  }

  // Update countdown only when text actually changes (preserves pulsePop animation!)
  if (snap.mode === 'countdown' && snap.countdownText !== lastCountdownText) {
    lastCountdownText = snap.countdownText;
    q('.countdown-overlay')?.remove();
    if (snap.countdownText && rootEl) {
      rootEl.insertAdjacentHTML(
        'beforeend',
        `<div class="countdown-overlay ${snap.countdownText === 'READY' ? 'is-ready' : ''}">${snap.countdownText}</div>`
      );
    }
  } else if (snap.mode !== 'countdown' && lastCountdownText !== '') {
    lastCountdownText = '';
    q('.countdown-overlay')?.remove();
  }

  // Update finish overlay cleanly when standings change
  const finishKey = snap.mode === 'finished'
    ? `${snap.position}|${snap.standings.map((s) => `${s.id}:${s.finished}:${s.finishTimeMs}`).join(',')}`
    : '';
  if (snap.mode === 'finished' && (finishKey !== lastFinishKey || lastHudMode !== 'finished')) {
    lastFinishKey = finishKey;
    q('.finish-overlay')?.remove();
    const tmpWrap = document.createElement('div');
    tmpWrap.innerHTML = renderHudHtml(snap, minimap, engine.sound.isMuted(), engine.track.name);
    const fin = tmpWrap.querySelector('.finish-overlay');
    if (fin && rootEl) {
      rootEl.appendChild(fin);
      bindFinishButtons();
    }
  }

  lastHudMode = snap.mode;
}

function fmtMs(ms: number): string {
  if (!ms || ms <= 0) return '--:--.--';
  const totalSec = ms / 1000;
  const min = Math.floor(totalSec / 60);
  const sec = Math.floor(totalSec % 60);
  const hun = Math.floor((totalSec - Math.floor(totalSec)) * 100);
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}.${String(hun).padStart(2, '0')}`;
}

function bindHudStaticButtons(): void {
  document.getElementById('btn-tuning-hud')?.addEventListener('click', () => {
    tuningOpen = !tuningOpen;
    renderTuningPanel();
  });
  document.getElementById('btn-cam')?.addEventListener('click', () => {
    engine.toggleCamera();
  });
  document.getElementById('btn-mute')?.addEventListener('click', () => {
    engine.sound.unlock();
    engine.sound.toggleMute();
  });
  document.getElementById('btn-exit-race')?.addEventListener('click', () => {
    resetHudMount();
    if (isOnlineRace && currentRoom) {
      const isHost = currentRoom.players.find((p) => p.id === mp.playerId)?.isHost;
      if (isHost) mp.send({ type: 'return_lobby' });
      screen = 'lobby';
      engine.enterAttractMode();
      render();
    } else {
      screen = 'menu';
      engine.enterAttractMode();
      render();
    }
  });
  bindFinishButtons();
}

function bindFinishButtons(): void {
  document.getElementById('btn-finish-retry')?.addEventListener('click', () => {
    resetHudMount();
    if (isOnlineRace && currentRoom) {
      const isHost = currentRoom.players.find((p) => p.id === mp.playerId)?.isHost;
      if (isHost) mp.send({ type: 'return_lobby' });
      screen = 'lobby';
      render();
    } else {
      engine.startSoloRace(3, true);
    }
  });
  document.getElementById('btn-finish-menu')?.addEventListener('click', () => {
    resetHudMount();
    if (isOnlineRace) {
      mp.leaveRoom();
      currentRoom = null;
      isOnlineRace = false;
    }
    screen = 'menu';
    engine.enterAttractMode();
    render();
  });
}

const activeTouches = new Set<string>();
function bindTouchControls(): void {
  const mapControl = (code: string, down: boolean) => {
    if (down) activeTouches.add(code);
    else activeTouches.delete(code);
    const steer = (activeTouches.has('right') ? 1 : 0) - (activeTouches.has('left') ? 1 : 0);
    engine.setTouchInput(
      {
        throttle: activeTouches.has('gas') ? 1 : 0,
        brake: activeTouches.has('brake') ? 1 : 0,
        drift: activeTouches.has('drift'),
        steer,
      },
      true
    );
  };

  document.querySelectorAll<HTMLButtonElement>('[data-touch]').forEach((btn) => {
    const code = btn.dataset.touch!;
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      mapControl(code, true);
    });
    const up = (e: Event) => {
      e.preventDefault();
      mapControl(code, false);
    };
    btn.addEventListener('pointerup', up);
    btn.addEventListener('pointerleave', up);
    btn.addEventListener('pointercancel', up);
  });
}

render();
