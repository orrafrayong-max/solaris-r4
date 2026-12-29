import * as THREE from 'three';
import { TrackData, TrackProjection } from '../track/TrackData';
import { CarTuning, DEFAULT_TUNING } from '../../shared/protocol';

export interface CarInput {
  throttle: number; // 0..1
  brake: number;    // 0..1
  steer: number;    // -1 (left) .. +1 (right)
  drift: boolean;   // Space / Shift manual power-slide
}

export interface DriftBadge {
  label: string;
  tier: 'drift' | 'slide' | 'clean' | 'draft';
  timer: number;
}

export class CarPhysics {
  public pos = new THREE.Vector3();
  public vel = new THREE.Vector3();
  public travelYaw = 0;   // direction of motion (-Z = 0, +yaw = left, -yaw = right)
  public bodyYaw = 0;     // visual heading = travelYaw + slipAngle
  public pitch = 0;
  public roll = 0;
  public bodyLean = 0;
  public speed = 0;       // m/s (1 m/s ≈ 3.6 km/h)
  public slipAngle = 0;   // radians (+ = tail out right / left turn)
  public steerVisual = 0; // -1..+1
  public wheelSpin = 0;
  public gear = 1;
  public rpm = 0.2;       // 0..1

  // R4 smooth drift state
  public isDrifting = false;
  public driftDir: -1 | 0 | 1 = 0; // -1 = left turn, +1 = right turn
  public driftTime = 0;
  public driftCharge = 0; // 0..1
  public boostTimer = 0;
  public boostStrength = 0;
  public isDrafting = false;
  public isBraking = false;
  public wallHitIntensity = 0;
  public justEnteredDrift = false;
  public justTriggeredBoost = false;
  public lastBadge: DriftBadge | null = null;

  private prevThrottle = 0;
  private liftTimer = 0;
  private brakeTapTimer = 0;
  private driftExitGrace = 0;

  // Track progression
  public proj: TrackProjection | null = null;
  public trackHintIdx = 0;
  public s = 0;
  public lastS = 0;
  public lap = 1;
  public totalLaps = 3;
  public maxLapReached = 1;
  public wrongWay = false;
  public finished = false;
  public raceElapsedMs = 0;
  public lapStartMs = 0;
  public bestLapMs = 0;
  public finishTimeMs = 0;
  public justFinishedLap = false;
  public justFinishedRace = false;

  // Top speed tuning (updated dynamically via Garage Tuning panel!)
  public maxSpeed = DEFAULT_TUNING.topSpeedKmh / 3.6;
  public tuning: CarTuning = { ...DEFAULT_TUNING };
  public readonly wallLimit: number;
  private readonly track: TrackData;

  public setTuning(next: CarTuning): void {
    this.tuning = { ...next };
    this.maxSpeed = THREE.MathUtils.clamp(next.topSpeedKmh, 260, 340) / 3.6;
  }

  constructor(track: TrackData) {
    this.track = track;
    this.wallLimit = track.halfWidth + track.shoulderWidth - 1.15;
  }

  public get progress(): number {
    if (this.finished) return this.totalLaps + 2;
    return (this.lap - 1) + this.s / this.track.totalLength;
  }

  public get speedKmh(): number {
    return Math.round(Math.abs(this.speed) * 3.6);
  }

  public spawnAtGrid(slotIndex: number, totalLaps = 3): void {
    // Staggered F1/R4 2-column grid behind start line (s ≈ totalLength - offset)
    const row = Math.floor(slotIndex / 2);
    const col = slotIndex % 2 === 0 ? -1 : 1;
    const startS = this.track.totalLength - (12 + row * 10);
    const lateral = col * 3.4;

    const smp = this.track.getSampleAtS(startS);
    this.pos
      .copy(smp.pos)
      .addScaledVector(smp.bankRight, lateral)
      .addScaledVector(smp.up, 0.02);

    // Local forward is -Z -> yaw from tangent
    this.travelYaw = Math.atan2(-smp.tangent.x, -smp.tangent.z);
    this.bodyYaw = this.travelYaw;
    this.pitch = Math.asin(THREE.MathUtils.clamp(smp.tangent.y, -0.9, 0.9));
    this.roll = -smp.bank;
    this.bodyLean = 0;
    this.speed = 0;
    this.vel.set(0, 0, 0);
    this.slipAngle = 0;
    this.steerVisual = 0;
    this.gear = 1;
    this.rpm = 0.2;

    this.isDrifting = false;
    this.driftDir = 0;
    this.driftTime = 0;
    this.driftCharge = 0;
    this.boostTimer = 0;
    this.boostStrength = 0;
    this.isDrafting = false;
    this.isBraking = false;
    this.wallHitIntensity = 0;
    this.liftTimer = 0;
    this.brakeTapTimer = 0;
    this.driftExitGrace = 0;
    this.lastBadge = null;

    this.s = startS;
    this.lastS = startS;
    this.lap = 1;
    this.maxLapReached = 1;
    this.totalLaps = totalLaps;
    this.wrongWay = false;
    this.finished = false;
    this.raceElapsedMs = 0;
    this.lapStartMs = 0;
    this.bestLapMs = 0;
    this.finishTimeMs = 0;
    this.trackHintIdx = Math.floor((startS / this.track.totalLength) * this.track.sampleCount) % this.track.sampleCount;
    this.proj = this.track.project(this.pos, this.trackHintIdx);
  }

  public step(dt: number, input: CarInput, raceActive: boolean, draftAhead = false, speedScalar = 1.0): void {
    this.justEnteredDrift = false;
    this.justTriggeredBoost = false;
    this.justFinishedLap = false;
    this.justFinishedRace = false;
    this.wallHitIntensity = Math.max(0, this.wallHitIntensity - dt * 4.0);

    if (this.lastBadge) {
      this.lastBadge.timer -= dt;
      if (this.lastBadge.timer <= 0) this.lastBadge = null;
    }

    if (!raceActive) {
      // Idle rev on starting grid
      this.rpm = THREE.MathUtils.lerp(this.rpm, 0.22 + input.throttle * 0.62, dt * 8);
      this.isBraking = input.brake > 0.2;
      this.steerVisual = THREE.MathUtils.lerp(this.steerVisual, input.steer * 0.55, dt * 10);
      return;
    }

    this.raceElapsedMs += dt * 1000;
    this.isDrafting = draftAhead && this.speed > 42;
    this.isBraking = input.brake > 0.2 && this.speed > 5;

    // Detect R4 classic drift triggers: throttle-lift or brake tap while moving fast
    if (this.prevThrottle > 0.6 && input.throttle < 0.35 && this.speed > 34) {
      this.liftTimer = 0.42;
    }
    this.prevThrottle = input.throttle;
    this.liftTimer = Math.max(0, this.liftTimer - dt);

    if (input.brake > 0.2 && this.speed > 28) {
      this.brakeTapTimer = 0.36;
    }
    this.brakeTapTimer = Math.max(0, this.brakeTapTimer - dt);

    // Effective top speed (with exit surge boost + slipstream)
    const t = this.tuning;
    let targetTop = this.maxSpeed * speedScalar;
    if (this.isDrafting) targetTop += 6.2;
    if (this.boostTimer > 0) {
      this.boostTimer = Math.max(0, this.boostTimer - dt);
      targetTop += this.boostStrength;
    } else {
      this.boostStrength = 0;
    }

    // Smooth arcade acceleration curve (punchy off the line, creamy top-end pull)
    const speedRatio = THREE.MathUtils.clamp(this.speed / Math.max(1, targetTop), 0, 1.2);
    const accelBase = (this.boostTimer > 0 ? 48 : (31.5 * (1 - 0.56 * Math.pow(speedRatio, 1.35)) + 10.5)) * t.accelScale;
    const drag = 4.4 * speedRatio * speedRatio + 2.0;

    if (input.throttle > 0.01) {
      this.speed += accelBase * input.throttle * dt;
    } else {
      this.speed -= drag * dt * 1.35;
    }

    if (input.brake > 0.01) {
      if (this.speed > 1.5) {
        // Gentle brake during drift preserves silky momentum!
        const brakeForce = this.isDrifting ? 13.5 : 34.0;
        this.speed = Math.max(0, this.speed - brakeForce * input.brake * dt);
      } else {
        this.speed = Math.max(-18, this.speed - 16 * input.brake * dt);
      }
    }

    // Soft aerodynamic cap above effective top speed
    if (this.speed > targetTop) {
      this.speed = THREE.MathUtils.lerp(this.speed, targetTop, dt * 2.2);
    }

    // Automatic drift speed shaping (gentle corner scrub so drifting feels fast & graceful)
    if (this.isDrifting) {
      const scrub = (1.35 + Math.abs(this.slipAngle) * 4.4) / Math.max(0.75, Math.min(1.25, t.accelScale));
      this.speed = Math.max(26, this.speed - scrub * dt);
    }

    // --- R4 Smooth Drift State Machine (driven by live Garage Tuning) ---
    const absSteer = Math.abs(input.steer);
    const minDriftSpeed = THREE.MathUtils.lerp(33, 24, THREE.MathUtils.clamp((t.driftAngle - 0.65) / 0.8, 0, 1));
    const canDriftSpeed = this.speed > minDriftSpeed;
    const manualDriftTrigger = input.drift && absSteer > 0.10;
    const classicR4Trigger = (this.liftTimer > 0 || this.brakeTapTimer > 0) && absSteer > 0.30;

    if (!this.isDrifting && canDriftSpeed && (manualDriftTrigger || classicR4Trigger)) {
      this.isDrifting = true;
      this.driftDir = input.steer > 0 ? 1 : -1;
      this.driftTime = 0;
      this.driftExitGrace = 0;
      this.justEnteredDrift = true;
      this.liftTimer = 0;
      this.brakeTapTimer = 0;
      this.lastBadge = { label: 'DRIFT', tier: 'drift', timer: 0.9 };
    }

    const steerFactor = THREE.MathUtils.clamp(Math.abs(this.speed) / 14, 0.25, 1.0) * (this.speed >= 0 ? 1 : -1);

    if (this.isDrifting) {
      this.driftTime += dt;

      // Positive steerInto = steering further into the corner
      const steerInto = input.steer * this.driftDir; // -1 (full counter) .. +1 (full into turn)
      const baseSlip = (0.28 + Math.max(0, steerInto) * 0.25 + (input.drift ? 0.08 : 0)) * t.driftAngle;
      const maxSlip = Math.min(0.72, 0.56 * t.driftAngle);
      const targetSlip = -this.driftDir * THREE.MathUtils.clamp(baseSlip + Math.min(0, steerInto) * 0.20, 0.09, maxSlip);
      this.slipAngle = THREE.MathUtils.lerp(this.slipAngle, targetSlip, dt * (5.6 * t.driftSnap));

      // Silky, controllable yaw carving rate (counter-steer opens radius smoothly)
      const carveRate = (1.12 + steerInto * 0.58 + (input.drift ? 0.18 : 0)) * (0.72 + 0.28 * t.driftSnap);
      this.travelYaw += -this.driftDir * Math.max(0.28, carveRate) * steerFactor * dt;

      // Charge exit surge boost smoothly while sustaining a clean slide
      const chargeRate = 0.54 + Math.max(0, Math.abs(this.slipAngle) - 0.16) * 1.15;
      this.driftCharge = Math.min(1, this.driftCharge + chargeRate * dt);
      if (this.driftTime > 0.65 && this.driftCharge > 0.42 && (!this.lastBadge || this.lastBadge.tier === 'drift')) {
        this.lastBadge = { label: 'APEX SLIDE', tier: 'slide', timer: 0.9 };
      }

      // Hold drift generously through sweeping coastal bends
      const holdingCorner = steerInto > -0.22 || input.drift;
      if (!holdingCorner || !canDriftSpeed) {
        this.driftExitGrace += dt;
      } else {
        this.driftExitGrace = 0;
      }

      if (!canDriftSpeed || this.driftExitGrace > 0.26) {
        this.isDrifting = false;
        this.driftDir = 0;
        if (this.driftTime > 0.30 && this.driftCharge > 0.22 && this.speed > 28) {
          this.boostTimer = (0.70 + this.driftCharge * 0.85) * (0.65 + 0.35 * t.exitSurge);
          this.boostStrength = (6.2 + this.driftCharge * 7.2) * t.exitSurge;
          this.justTriggeredBoost = true;
          this.lastBadge = {
            label: this.driftCharge > 0.7 ? 'CLEAN EXIT +' : 'EXIT SURGE',
            tier: 'clean',
            timer: 1.25,
          };
        }
        this.driftCharge = 0;
        this.driftTime = 0;
      }
    } else {
      // High-grip responsive R4 cruising steering
      const gripTurnRate = THREE.MathUtils.lerp(1.56, 0.98, THREE.MathUtils.clamp(this.speed / 88, 0, 1)) * (0.75 + 0.25 * t.driftSnap);
      this.travelYaw += -input.steer * gripTurnRate * steerFactor * dt;
      this.slipAngle = THREE.MathUtils.lerp(this.slipAngle, 0, dt * 8.5);
      this.driftCharge = Math.max(0, this.driftCharge - dt * 1.3);
    }

    this.bodyYaw = this.travelYaw + this.slipAngle;
    this.steerVisual = THREE.MathUtils.lerp(this.steerVisual, input.steer, dt * 12);

    // Move along travel heading
    const moveDirX = -Math.sin(this.travelYaw);
    const moveDirZ = -Math.cos(this.travelYaw);
    this.vel.set(moveDirX * this.speed, 0, moveDirZ * this.speed);
    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.z * dt;

    // Project onto coastal track spline
    const proj = this.track.project(this.pos, this.trackHintIdx);
    this.proj = proj;
    this.trackHintIdx = proj.index;
    const smp = proj.sample;

    // Sliding guardrail collision (never snags or flips!)
    if (Math.abs(proj.lateral) > this.wallLimit) {
      const sign = Math.sign(proj.lateral);
      const excess = Math.abs(proj.lateral) - this.wallLimit;
      this.pos.addScaledVector(smp.bankRight, -sign * excess);
      this.wallHitIntensity = Math.min(1, 0.35 + excess * 0.65);

      // Re-align travel yaw smoothly toward track tangent so car glides cleanly off the rail
      const trackYaw = Math.atan2(-smp.tangent.x, -smp.tangent.z);
      const yawDiff = wrapAngle(trackYaw - this.travelYaw);
      this.travelYaw += yawDiff * Math.min(1, dt * 10.5 + 0.18);
      this.speed *= 1 - Math.min(0.18, Math.abs(Math.sin(yawDiff)) * 0.28 + 0.015);
      this.slipAngle *= 0.65;
      if (this.isDrifting && Math.abs(yawDiff) > 0.6) {
        this.isDrifting = false;
        this.driftDir = 0;
        this.driftCharge = 0;
      }
      this.bodyYaw = this.travelYaw + this.slipAngle;
    }

    // Clamp car vertically onto banked road surface smoothly
    const clampedLat = THREE.MathUtils.clamp(proj.lateral, -this.wallLimit, this.wallLimit);
    const targetY = smp.pos.y + smp.bankRight.y * clampedLat;
    this.pos.y = THREE.MathUtils.lerp(this.pos.y, targetY, Math.min(1, dt * 22));

    // Surface pitch & bank roll + playful suspension lean when drifting/cornering
    const targetPitch = Math.asin(THREE.MathUtils.clamp(smp.tangent.y, -0.85, 0.85));
    const targetLean = -input.steer * THREE.MathUtils.clamp(this.speed / 55, 0, 1) * 0.045 - this.slipAngle * 0.14;
    this.pitch = THREE.MathUtils.lerp(this.pitch, targetPitch, dt * 10);
    this.roll = THREE.MathUtils.lerp(this.roll, -smp.bank, dt * 10);
    this.bodyLean = THREE.MathUtils.lerp(this.bodyLean, targetLean, dt * 10);

    // Wheel spin & automatic 5-speed transmission scaled smoothly to tuned maxSpeed
    this.wheelSpin += (this.speed / 0.38) * dt;
    const ms = Math.max(70, this.maxSpeed);
    const gearThresholds = [0, ms * 0.27, ms * 0.47, ms * 0.66, ms * 0.83, ms * 1.22];
    const absSpd = Math.abs(this.speed);
    let g = 1;
    for (let i = 1; i <= 5; i++) {
      if (absSpd >= gearThresholds[i - 1]) g = i;
    }
    this.gear = g;
    const lo = gearThresholds[g - 1];
    const hi = gearThresholds[g];
    const rawRpm = (absSpd - lo) / Math.max(1, hi - lo);
    const targetRpm = THREE.MathUtils.clamp(0.24 + rawRpm * 0.72 + (this.boostTimer > 0 ? 0.08 : 0), 0.18, 1.0);
    this.rpm = THREE.MathUtils.lerp(this.rpm, targetRpm, dt * 12);

    // Wrong-way check
    const fwdDot = moveDirX * smp.tangent.x + moveDirZ * smp.tangent.z;
    this.wrongWay = this.speed > 6 && fwdDot < -0.35;

    // Lap counting (crossing s from end > 0.8L to start < 0.2L)
    const prevS = this.lastS;
    this.s = proj.s;
    const L = this.track.totalLength;
    // Track milestone at half lap to avoid reversing across finish line
    if (this.s > L * 0.4 && this.s < L * 0.6) {
      this.maxLapReached = Math.max(this.maxLapReached, this.lap + 0.5);
    }
    if (prevS > L * 0.82 && this.s < L * 0.18 && this.maxLapReached >= this.lap + 0.5) {
      // Completed a lap!
      const lapDuration = this.raceElapsedMs - this.lapStartMs;
      if (lapDuration > 8000) {
        if (this.bestLapMs === 0 || lapDuration < this.bestLapMs) {
          this.bestLapMs = Math.round(lapDuration);
        }
      }
      this.lapStartMs = this.raceElapsedMs;
      if (this.lap >= this.totalLaps && !this.finished) {
        this.finished = true;
        this.finishTimeMs = Math.round(this.raceElapsedMs);
        this.justFinishedRace = true;
      } else if (!this.finished) {
        this.lap += 1;
        this.justFinishedLap = true;
      }
    }
    this.lastS = this.s;
  }
}

export function computeAiInput(
  car: CarPhysics,
  track: TrackData,
  laneOffset: number,
  playerProgress: number,
  baseSkill: number
): { input: CarInput; speedScalar: number } {
  const lookAhead = 28 + Math.min(26, car.speed * 0.35);
  const targetSample = track.getSampleAtS(car.s + lookAhead);
  const farSample = track.getSampleAtS(car.s + lookAhead + 24);
  const targetPos = targetSample.pos.clone().addScaledVector(targetSample.bankRight, laneOffset);

  const dx = targetPos.x - car.pos.x;
  const dz = targetPos.z - car.pos.z;
  const desiredYaw = Math.atan2(-dx, -dz);
  const angleErr = wrapAngle(desiredYaw - car.travelYaw);

  // Steer sign: if angleErr > 0, target is left -> steer negative
  const steer = THREE.MathUtils.clamp(-angleErr * 2.4, -1, 1);
  const upcomingCurv = Math.abs(farSample.curvature);
  const wantsDrift = upcomingCurv > 0.0085 && car.speed > 44 && Math.abs(steer) > 0.35;

  // Gentle rubber-banding so AI stays competitive and fun to overtake
  const gap = playerProgress - car.progress;
  const rubber = THREE.MathUtils.clamp(gap * 0.09, -0.08, 0.11);
  const speedScalar = THREE.MathUtils.clamp(baseSkill + rubber, 0.78, 1.03);

  return {
    input: {
      throttle: upcomingCurv > 0.015 ? 0.78 : 1.0,
      brake: upcomingCurv > 0.018 && car.speed > 56 ? 0.45 : 0,
      steer,
      drift: wantsDrift,
    },
    speedScalar,
  };
}

export function wrapAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
