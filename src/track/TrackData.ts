import * as THREE from 'three';

export interface TrackSample {
  s: number;
  u: number;
  pos: THREE.Vector3;
  tangent: THREE.Vector3;
  right: THREE.Vector3;     // flat-ish horizontal right vector
  up: THREE.Vector3;        // banked surface up vector
  bankRight: THREE.Vector3; // banked road right vector
  curvature: number;        // signed yaw curvature (rad / m), + = right turn
  bank: number;             // radians, + = tilted right edge down
  zone: 'normal' | 'tunnel' | 'bridge';
}

export interface TrackProjection {
  sample: TrackSample;
  index: number;
  s: number;
  lateral: number;          // + = right of centerline, - = left
  heightOffset: number;     // car y relative to banked road surface
  distSq: number;
}

export class TrackData {
  public readonly samples: TrackSample[] = [];
  public readonly totalLength: number;
  public readonly roadWidth = 17.5;
  public readonly halfWidth = 8.75;
  public readonly shoulderWidth = 1.6;
  public readonly sampleCount = 720;
  public readonly name = 'SOLSTICE BAY';
  public readonly location = 'AZURE COAST';
  public readonly curve: THREE.CatmullRomCurve3;

  // Normalized zone intervals [startU, endU]
  public readonly tunnelRange: [number, number] = [0.60, 0.725];
  public readonly bridgeRange: [number, number] = [0.765, 0.875];

  constructor() {
    // Clockwise coastal circuit loop (Solstice Bay)
    // Start/finish straight runs along x=0 heading -Z with the shimmering ocean to the east (+X)
    // and warm Mediterranean cliffs/villas to the west (-X).
    const controlPoints = [
      new THREE.Vector3(0, 8.0, 120),
      new THREE.Vector3(0, 8.0, 0),
      new THREE.Vector3(0, 8.2, -135),
      new THREE.Vector3(16, 9.2, -230),
      new THREE.Vector3(78, 11.5, -308),
      new THREE.Vector3(175, 14.5, -338),
      new THREE.Vector3(270, 18.5, -312),
      new THREE.Vector3(340, 24.5, -242),
      new THREE.Vector3(348, 30.5, -148),
      new THREE.Vector3(295, 34.5, -72),
      new THREE.Vector3(248, 36.0, -4),
      new THREE.Vector3(276, 35.0, 76),
      new THREE.Vector3(368, 30.0, 126),
      new THREE.Vector3(446, 23.5, 196),
      new THREE.Vector3(452, 18.5, 290),
      new THREE.Vector3(372, 15.0, 366),
      new THREE.Vector3(254, 14.0, 396),
      new THREE.Vector3(132, 15.5, 384),
      new THREE.Vector3(32, 15.0, 338),
      new THREE.Vector3(-34, 11.5, 272),
      new THREE.Vector3(-28, 8.8, 200),
    ];

    this.curve = new THREE.CatmullRomCurve3(controlPoints, true, 'centripetal', 0.5);
    this.totalLength = this.curve.getLength();

    const worldUp = new THREE.Vector3(0, 1, 0);
    const positions: THREE.Vector3[] = [];
    const tangents: THREE.Vector3[] = [];

    for (let i = 0; i < this.sampleCount; i++) {
      const u = i / this.sampleCount;
      positions.push(this.curve.getPointAt(u));
      tangents.push(this.curve.getTangentAt(u).normalize());
    }

    // Compute raw curvature from neighboring tangents
    const rawCurvature = new Float32Array(this.sampleCount);
    const step = this.totalLength / this.sampleCount;
    for (let i = 0; i < this.sampleCount; i++) {
      const prev = tangents[(i - 2 + this.sampleCount) % this.sampleCount];
      const next = tangents[(i + 2) % this.sampleCount];
      const px = prev.x;
      const pz = prev.z;
      const nx = next.x;
      const nz = next.z;
      const pl = Math.hypot(px, pz) || 1;
      const nl = Math.hypot(nx, nz) || 1;
      const pnx = px / pl;
      const pnz = pz / pl;
      const nnx = nx / nl;
      const nnz = nz / nl;
      // Right-handed check in XZ: positive when turning right (clockwise from above)
      const crossY = pnx * nnz - pnz * nnx;
      const dot = THREE.MathUtils.clamp(pnx * nnx + pnz * nnz, -1, 1);
      const angle = Math.atan2(crossY, dot);
      rawCurvature[i] = angle / (4 * step);
    }

    // Smooth curvature for silky banking & AI pacing
    const smoothCurvature = new Float32Array(this.sampleCount);
    const kernel = 6;
    for (let i = 0; i < this.sampleCount; i++) {
      let sum = 0;
      for (let k = -kernel; k <= kernel; k++) {
        sum += rawCurvature[(i + k + this.sampleCount) % this.sampleCount];
      }
      smoothCurvature[i] = sum / (kernel * 2 + 1);
    }

    let accumS = 0;
    for (let i = 0; i < this.sampleCount; i++) {
      if (i > 0) {
        accumS += positions[i].distanceTo(positions[i - 1]);
      }
      const u = i / this.sampleCount;
      const tangent = tangents[i].clone();
      const right = new THREE.Vector3().crossVectors(tangent, worldUp).normalize();
      const curv = smoothCurvature[i];

      // Gentle arcade banking into turns (max ~9.5 degrees), flattened inside straight/tunnel edge
      const maxBank = THREE.MathUtils.degToRad(9.5);
      let zone: TrackSample['zone'] = 'normal';
      if (u >= this.tunnelRange[0] && u <= this.tunnelRange[1]) {
        zone = 'tunnel';
      } else if (u >= this.bridgeRange[0] && u <= this.bridgeRange[1]) {
        zone = 'bridge';
      }

      // Bank inward: when turning right (curv > 0), right side dips down -> negative angle around forward
      // Wait: using right vector tilted downward on inside of turn
      const targetBank = THREE.MathUtils.clamp(curv * 14.0, -maxBank, maxBank);
      const bank = zone === 'bridge' ? targetBank * 0.25 : targetBank;

      // Rotate right & up around tangent by -bank (Wait: let's verify sign!)
      // If turning right (curv > 0), inside is +right, so bankRight should point slightly DOWN (-Y).
      const baseUp = new THREE.Vector3().crossVectors(right, tangent).normalize();
      const cosB = Math.cos(bank);
      const sinB = Math.sin(bank);
      const bankRight = right.clone().multiplyScalar(cosB).addScaledVector(baseUp, -sinB).normalize();
      const up = baseUp.clone().multiplyScalar(cosB).addScaledVector(right, sinB).normalize();

      this.samples.push({
        s: accumS,
        u,
        pos: positions[i],
        tangent,
        right,
        up,
        bankRight,
        curvature: curv,
        bank,
        zone,
      });
    }
  }

  public getSampleAtS(s: number): TrackSample {
    const wrapped = ((s % this.totalLength) + this.totalLength) % this.totalLength;
    const f = (wrapped / this.totalLength) * this.sampleCount;
    const i = Math.floor(f) % this.sampleCount;
    const j = (i + 1) % this.sampleCount;
    const t = f - Math.floor(f);

    const a = this.samples[i];
    const b = this.samples[j];
    return {
      s: wrapped,
      u: wrapped / this.totalLength,
      pos: a.pos.clone().lerp(b.pos, t),
      tangent: a.tangent.clone().lerp(b.tangent, t).normalize(),
      right: a.right.clone().lerp(b.right, t).normalize(),
      up: a.up.clone().lerp(b.up, t).normalize(),
      bankRight: a.bankRight.clone().lerp(b.bankRight, t).normalize(),
      curvature: THREE.MathUtils.lerp(a.curvature, b.curvature, t),
      bank: THREE.MathUtils.lerp(a.bank, b.bank, t),
      zone: a.zone,
    };
  }

  public getRoadPoint(s: number, lateral: number, height = 0): THREE.Vector3 {
    const smp = this.getSampleAtS(s);
    return smp.pos
      .clone()
      .addScaledVector(smp.bankRight, lateral)
      .addScaledVector(smp.up, height);
  }

  public project(worldPos: THREE.Vector3, hintIndex?: number): TrackProjection {
    let bestIdx = 0;
    let bestDistSq = Infinity;

    if (hintIndex !== undefined && hintIndex >= 0 && hintIndex < this.sampleCount) {
      // Fast local search window (±28 samples ≈ ±85m)
      const window = 28;
      for (let d = -window; d <= window; d++) {
        const idx = (hintIndex + d + this.sampleCount) % this.sampleCount;
        const p = this.samples[idx].pos;
        const dx = worldPos.x - p.x;
        const dz = worldPos.z - p.z;
        const distSq = dx * dx + dz * dz;
        if (distSq < bestDistSq) {
          bestDistSq = distSq;
          bestIdx = idx;
        }
      }
      // Fallback to global search if unexpectedly far from hint
      if (bestDistSq > 45 * 45) {
        bestDistSq = Infinity;
        for (let i = 0; i < this.sampleCount; i++) {
          const p = this.samples[i].pos;
          const dx = worldPos.x - p.x;
          const dz = worldPos.z - p.z;
          const distSq = dx * dx + dz * dz;
          if (distSq < bestDistSq) {
            bestDistSq = distSq;
            bestIdx = i;
          }
        }
      }
    } else {
      for (let i = 0; i < this.sampleCount; i++) {
        const p = this.samples[i].pos;
        const dx = worldPos.x - p.x;
        const dz = worldPos.z - p.z;
        const distSq = dx * dx + dz * dz;
        if (distSq < bestDistSq) {
          bestDistSq = distSq;
          bestIdx = i;
        }
      }
    }

    const a = this.samples[bestIdx];
    const rel = new THREE.Vector3().subVectors(worldPos, a.pos);
    const along = rel.dot(a.tangent);
    const stepLen = this.totalLength / this.sampleCount;
    const exactS = ((a.s + along) % this.totalLength + this.totalLength) % this.totalLength;
    const sample = Math.abs(along) < stepLen * 1.5 ? this.getSampleAtS(exactS) : a;
    const relExact = new THREE.Vector3().subVectors(worldPos, sample.pos);
    const lateral = relExact.dot(sample.bankRight);
    const heightOffset = relExact.dot(sample.up);

    return {
      sample,
      index: bestIdx,
      s: exactS,
      lateral,
      heightOffset,
      distSq: bestDistSq,
    };
  }
}
