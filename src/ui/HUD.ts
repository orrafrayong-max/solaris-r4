import { TrackData } from '../track/TrackData';
import type { HudSnapshot } from '../game/RaceEngine';
import { getLivery } from '../scene/CarBuilder';

export function formatTime(ms: number): string {
  if (!ms || ms <= 0) return '--:--.--';
  const totalSec = ms / 1000;
  const min = Math.floor(totalSec / 60);
  const sec = Math.floor(totalSec % 60);
  const hun = Math.floor((totalSec - Math.floor(totalSec)) * 100);
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}.${String(hun).padStart(2, '0')}`;
}

export function ordinal(n: number): string {
  if (n === 1) return 'ST';
  if (n === 2) return 'ND';
  if (n === 3) return 'RD';
  return 'TH';
}

export function buildMinimapPath(track: TrackData): { pathD: string; mapX: (x: number) => number; mapZ: (z: number) => number } {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  for (let i = 0; i < track.sampleCount; i += 4) {
    const p = track.samples[i].pos;
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.z < minZ) minZ = p.z;
    if (p.z > maxZ) maxZ = p.z;
  }

  const pad = 42;
  const span = Math.max(maxX - minX, maxZ - minZ) + pad * 2;
  const cx = (minX + maxX) * 0.5;
  const cz = (minZ + maxZ) * 0.5;
  const size = 140;

  const mapX = (x: number) => ((x - cx) / span + 0.5) * size;
  const mapZ = (z: number) => ((z - cz) / span + 0.5) * size;

  const cmds: string[] = [];
  for (let i = 0; i < track.sampleCount; i += 6) {
    const p = track.samples[i].pos;
    cmds.push(`${i === 0 ? 'M' : 'L'}${mapX(p.x).toFixed(1)},${mapZ(p.z).toFixed(1)}`);
  }
  cmds.push('Z');
  return { pathD: cmds.join(' '), mapX, mapZ };
}

export function renderHudHtml(
  snap: HudSnapshot,
  minimap: { pathD: string; mapX: (x: number) => number; mapZ: (z: number) => number },
  muted: boolean,
  trackName = 'SOLSTICE BAY'
): string {
  const tachPct = Math.round(snap.rpm * 100);
  const chargePct = Math.round(snap.driftCharge * 100);

  const dotsSvg = snap.racers
    .map((r) => {
      const cx = minimap.mapX(r.x).toFixed(1);
      const cy = minimap.mapZ(r.z).toFixed(1);
      const radius = r.isPlayer ? 5.6 : 3.8;
      const stroke = r.isPlayer ? '#ffffff' : '#12151d';
      return `<circle cx="${cx}" cy="${cy}" r="${radius}" fill="${r.hex}" stroke="${stroke}" stroke-width="1.6" />`;
    })
    .join('');

  const labelsHtml = snap.labels
    .map(
      (l) => `
      <div class="racer-label" style="transform: translate(${l.x}px, ${l.y}px) translate(-50%, -100%);">
        <span class="racer-label-dot" style="background:${l.color}"></span>
        <span class="racer-label-name">${escapeHtml(l.name)}</span>
      </div>`
    )
    .join('');

  const countdownHtml =
    snap.mode === 'countdown' && snap.countdownText
      ? `<div class="countdown-overlay ${snap.countdownText === 'READY' ? 'is-ready' : ''}">${snap.countdownText}</div>`
      : '';

  const badgeHtml = snap.badge
    ? `<div class="drift-badge tier-${snap.badge.tier}">${snap.badge.label}</div>`
    : '';

  const wrongWayHtml = snap.wrongWay
    ? `<div class="wrong-way-alert">WRONG WAY</div>`
    : '';

  const standingRows = snap.standings
    .map((s, idx) => {
      const liv = getLivery(s.liveryId);
      const timeStr = s.finished ? formatTime(s.finishTimeMs) : 'RACING...';
      return `
        <div class="result-row ${idx === 0 ? 'is-winner' : ''}">
          <span class="res-pos">${idx + 1}</span>
          <span class="res-swatch" style="background:${liv.hex}"></span>
          <span class="res-name">${escapeHtml(s.name)}${s.isAi ? ' <small>AI</small>' : ''}</span>
          <span class="res-best">${formatTime(s.bestLapMs)}</span>
          <span class="res-time">${timeStr}</span>
        </div>`;
    })
    .join('');

  const finishOverlay =
    snap.mode === 'finished'
      ? `
      <div class="finish-overlay">
        <div class="finish-card">
          <div class="eyebrow">${escapeHtml(trackName)} • RACE COMPLETE</div>
          <div class="finish-rank">${snap.position}<span>${ordinal(snap.position)}</span></div>
          <div class="result-table">
            <div class="result-header">
              <span>#</span><span></span><span>DRIVER</span><span>BEST LAP</span><span>TOTAL</span>
            </div>
            ${standingRows}
          </div>
          <div class="finish-actions">
            <button class="btn-primary" id="btn-finish-retry">แข่งอีกครั้ง / REMATCH</button>
            <button class="btn-ghost" id="btn-finish-menu">กลับหน้าหลัก / MENU</button>
          </div>
        </div>
      </div>`
      : '';

  return `
    <div class="hud-layer">
      ${labelsHtml}

      <div class="hud-top-left">
        <div class="pos-cluster">
          <span class="pos-num">${snap.position}</span>
          <span class="pos-suffix">${ordinal(snap.position)}</span>
          <span class="pos-total">/ ${snap.totalRacers}</span>
        </div>
        <div class="lap-pill">
          <span class="pill-label">LAP</span>
          <span class="pill-val">${Math.min(snap.lap, snap.totalLaps)}<small>/${snap.totalLaps}</small></span>
        </div>
      </div>

      <div class="hud-top-right">
        <div class="timer-block">
          <div class="timer-row"><span>TIME</span><strong>${formatTime(snap.elapsedMs)}</strong></div>
          <div class="timer-row is-sub"><span>BEST</span><strong>${formatTime(snap.bestLapMs)}</strong></div>
        </div>
        <div class="hud-mini-btns">
          <button class="icon-btn" id="btn-tuning-hud" title="Tuning Setup (T)">⚙ จูนรถ</button>
          <button class="icon-btn" id="btn-cam" title="Change Camera (C)">${snap.cameraMode === 'chase' ? 'CAM: CHASE' : 'CAM: HOOD'}</button>
          <button class="icon-btn" id="btn-mute" title="Toggle Sound (M)">${muted ? '🔇' : '🔊'}</button>
          <button class="icon-btn" id="btn-exit-race" title="Exit to Menu">✕</button>
        </div>
      </div>

      ${countdownHtml}
      ${wrongWayHtml}

      <div class="hud-bottom-left">
        <svg class="minimap" viewBox="0 0 140 140">
          <path d="${minimap.pathD}" fill="none" stroke="rgba(18,21,29,0.72)" stroke-width="11" stroke-linejoin="round" stroke-linecap="round"/>
          <path d="${minimap.pathD}" fill="none" stroke="rgba(247,239,224,0.68)" stroke-width="4.5" stroke-linejoin="round" stroke-linecap="round"/>
          ${dotsSvg}
        </svg>
        <div class="key-hints">
          <span><kbd>W/A/S/D</kbd> ขับ</span>
          <span><kbd>SPACE</kbd> ดริฟต์</span>
          <span><kbd>C</kbd> กล้อง</span>
        </div>
      </div>

      <div class="hud-bottom-right">
        ${badgeHtml}
        <div class="drift-charge-wrap ${snap.drifting || snap.boosting ? 'is-active' : ''}">
          <div class="drift-charge-label">${snap.boosting ? 'EXIT SURGE' : 'DRIFT CHARGE'}</div>
          <div class="drift-charge-track">
            <div class="drift-charge-fill ${snap.boosting ? 'is-boost' : ''}" style="width:${snap.boosting ? 100 : chargePct}%"></div>
          </div>
        </div>
        <div class="speed-cluster ${snap.boosting ? 'is-boost' : ''}">
          <div class="gear-box">
            <span class="gear-lbl">G</span>
            <span class="gear-num">${snap.gear}</span>
          </div>
          <div class="speed-num-wrap">
            <span class="speed-num">${snap.speedKmh}</span>
            <span class="speed-unit">KM/H</span>
          </div>
        </div>
        <div class="tach-bar">
          <div class="tach-fill" style="width:${tachPct}%"></div>
        </div>
      </div>

      <div class="touch-controls">
        <div class="touch-left">
          <button class="touch-btn" data-touch="left">◀</button>
          <button class="touch-btn" data-touch="right">▶</button>
        </div>
        <div class="touch-right">
          <button class="touch-btn is-drift" data-touch="drift">DRIFT</button>
          <button class="touch-btn is-brake" data-touch="brake">BRK</button>
          <button class="touch-btn is-gas" data-touch="gas">GAS</button>
        </div>
      </div>

      ${finishOverlay}
    </div>
  `;
}

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
