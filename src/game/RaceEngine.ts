import * as THREE from 'three';
import { TrackData } from '../track/TrackData';
import { buildCoastalTrack, BuiltTrack } from '../scene/TrackBuilder';
import { buildCarMesh, BuiltCar } from '../scene/CarBuilder';
import { EffectsManager } from '../scene/EffectsManager';
import { CarInput, CarPhysics, computeAiInput, wrapAngle } from '../physics/CarPhysics';
import { SoundEngine } from '../audio/SoundEngine';
import {
  CarTuning,
  DEFAULT_TRACK_ID,
  LIVERIES,
  RacerStatePacket,
  StandingEntry,
  TrackId,
} from '../../shared/protocol';

export interface RemoteRacer {
  id: string;
  name: string;
  liveryId: string;
  built: BuiltCar;
  target: RacerStatePacket | null;
  displayPos: THREE.Vector3;
  displayYaw: number;
  displayPitch: number;
  displayRoll: number;
  displaySteer: number;
  displaySpeed: number;
  wheelSpin: number;
  progress: number;
  s: number;
  finished: boolean;
  finishTimeMs: number;
  bestLapMs: number;
  lastPacketAt: number;
}

export interface AiRacer {
  id: string;
  name: string;
  liveryId: string;
  laneOffset: number;
  baseSkill: number;
  physics: CarPhysics;
  built: BuiltCar;
}

export interface LabelProjection {
  id: string;
  name: string;
  color: string;
  x: number;
  y: number;
  visible: boolean;
  distance: number;
}

export interface HudSnapshot {
  mode: 'attract' | 'countdown' | 'racing' | 'finished';
  countdownText: string;
  countdownNum: number;
  speedKmh: number;
  gear: number;
  rpm: number;
  lap: number;
  totalLaps: number;
  position: number;
  totalRacers: number;
  elapsedMs: number;
  bestLapMs: number;
  drifting: boolean;
  driftCharge: number;
  boosting: boolean;
  drafting: boolean;
  wrongWay: boolean;
  badge: { label: string; tier: 'drift' | 'slide' | 'clean' | 'draft' } | null;
  racers: {
    id: string;
    name: string;
    hex: string;
    s: number;
    isPlayer: boolean;
    x: number;
    z: number;
  }[];
  standings: StandingEntry[];
  labels: LabelProjection[];
  cameraMode: 'chase' | 'hood';
}

export interface RaceCallbacks {
  onHudUpdate: (snap: HudSnapshot) => void;
  onLocalStateBroadcast: (pkt: RacerStatePacket) => void;
  onLocalFinish: (finishTimeMs: number, bestLapMs: number) => void;
}

const AI_ROSTER = [
  { id: 'AI1', name: 'K. TANAKA', liveryId: 'rosso', lane: -4.2, skill: 0.90 },
  { id: 'AI2', name: 'L. MORETTI', liveryId: 'riviera', lane: 4.2, skill: 0.94 },
  { id: 'AI3', name: 'S. PARK', liveryId: 'cobalt', lane: 1.5, skill: 0.86 },
  { id: 'AI4', name: 'M. DELACROIX', liveryId: 'jade', lane: -1.6, skill: 0.97 },
];

export class RaceEngine {
  public track: TrackData;
  public readonly sound = new SoundEngine();

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private builtTrack: BuiltTrack;
  private hemiLight: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;
  private fillLight: THREE.DirectionalLight;
  private effects: EffectsManager;

  private playerCar: CarPhysics;
  private playerBuilt: BuiltCar;
  private playerName = 'DRIVER';
  private playerLiveryId = 'solaris';
  private playerId = 'LOCAL';

  private aiRacers: AiRacer[] = [];
  private remoteRacers = new Map<string, RemoteRacer>();

  private mode: 'attract' | 'countdown' | 'racing' | 'finished' = 'attract';
  private isOnline = false;
  private raceStartAt = 0; // timestamp in ms (server clock if online, Date.now() if solo)
  private clockOffsetMs = 0; // serverTime - localTime
  private lastCountdownBeep = 99;
  private cameraMode: 'chase' | 'hood' = 'chase';
  private camPos = new THREE.Vector3(0, 14, 150);
  private camLook = new THREE.Vector3(0, 9, 100);
  private camYaw = 0;
  private camRoll = 0;
  private camShake = 0;
  private simTime = 0;
  private physicsAccum = 0;
  private lastFrameTime = performance.now();
  private lastHudPush = 0;
  private lastNetPush = 0;
  private smokeTick = 0;
  private rafId = 0;
  private disposed = false;

  // Input state
  private keys = new Set<string>();
  private touchInput: CarInput = { throttle: 0, brake: 0, steer: 0, drift: false };
  private usingTouch = false;

  private callbacks: RaceCallbacks;
  private tmpVec = new THREE.Vector3();
  private tmpVec2 = new THREE.Vector3();

  constructor(canvas: HTMLCanvasElement, callbacks: RaceCallbacks, initialTrackId: TrackId = DEFAULT_TRACK_ID) {
    this.callbacks = callbacks;
    this.track = new TrackData(initialTrackId);

    // Renderer tuned for razor-sharp 60fps modern low-poly R4 look
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.3, 3200);

    // Track scene + dynamic lighting rig
    this.builtTrack = buildCoastalTrack(this.track);
    this.scene.add(this.builtTrack.group);

    this.hemiLight = new THREE.HemisphereLight(0xffdfb0, 0x364a6e, 0.95);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffd092, 2.35);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 20;
    this.sunLight.shadow.camera.far = 900;
    const d = 220;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);

    this.fillLight = new THREE.DirectionalLight(0x88b0e0, 0.52);
    this.fillLight.position.set(-200, 140, 220);
    this.scene.add(this.fillLight);

    this.applyTrackLighting();

    // Pooled VFX
    this.effects = new EffectsManager();
    this.scene.add(this.effects.group);

    // Local Player Car
    this.playerCar = new CarPhysics(this.track);
    this.playerBuilt = buildCarMesh(this.playerLiveryId);
    this.scene.add(this.playerBuilt.root);

    // Initial attract mode race setup
    this.spawnAiRivals(3, 3);
    this.playerCar.spawnAtGrid(0, 3);
    this.snapCameraToPlayer();

    this.bindEvents();
    this.lastFrameTime = performance.now();
    this.loop(this.lastFrameTime);
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown, { passive: false });
    window.addEventListener('keyup', this.onKeyUp);
  }

  private onResize = (): void => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    // Allow typing inside inputs without hijacking keys
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    this.keys.add(e.code);
    this.sound.unlock();

    if (e.code === 'KeyC' && !e.repeat) {
      this.cameraMode = this.cameraMode === 'chase' ? 'hood' : 'chase';
    }
    if (e.code === 'KeyM' && !e.repeat) {
      this.sound.toggleMute();
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  public setTouchInput(input: Partial<CarInput>, active: boolean): void {
    this.usingTouch = active;
    Object.assign(this.touchInput, input);
    if (active) this.sound.unlock();
  }

  public toggleCamera(): 'chase' | 'hood' {
    this.cameraMode = this.cameraMode === 'chase' ? 'hood' : 'chase';
    return this.cameraMode;
  }

  private applyTrackLighting(): void {
    const l = this.builtTrack.lighting;
    this.scene.fog = new THREE.FogExp2(l.fogColor, l.fogDensity);
    this.hemiLight.color.setHex(l.hemiSky);
    this.hemiLight.groundColor.setHex(l.hemiGround);
    this.hemiLight.intensity = l.hemiIntensity;
    this.sunLight.color.setHex(l.sunColor);
    this.sunLight.intensity = l.sunIntensity;
    this.sunLight.position.copy(this.builtTrack.sunDirection).multiplyScalar(320).add(new THREE.Vector3(180, 60, 0));
    this.fillLight.color.setHex(l.fillColor);
    this.fillLight.intensity = l.fillIntensity;
    this.renderer.toneMappingExposure = l.exposure;
  }

  public setTrack(trackId: TrackId): boolean {
    if (this.track.id === trackId) return false;
    const prevTuning = { ...this.playerCar.tuning };
    this.scene.remove(this.builtTrack.group);
    this.track = new TrackData(trackId);
    this.builtTrack = buildCoastalTrack(this.track);
    this.scene.add(this.builtTrack.group);
    this.applyTrackLighting();

    this.playerCar = new CarPhysics(this.track);
    this.playerCar.setTuning(prevTuning);
    this.playerCar.spawnAtGrid(0, 99);
    this.playerCar.speed = 46;
    this.syncBuiltCar(this.playerBuilt, this.playerCar);

    if (this.mode === 'attract') {
      this.spawnAiRivals(3, 99, 2);
    } else {
      this.clearAiRivals();
    }
    this.snapCameraToPlayer();
    return true;
  }

  public setTuning(tuning: CarTuning): void {
    this.playerCar.setTuning(tuning);
  }

  public setClockOffset(offsetMs: number): void {
    this.clockOffsetMs = offsetMs;
  }

  public setPlayerProfile(id: string, name: string, liveryId: string): void {
    this.playerId = id;
    this.playerName = name;
    if (liveryId !== this.playerLiveryId) {
      this.playerLiveryId = liveryId;
      this.scene.remove(this.playerBuilt.root);
      this.playerBuilt = buildCarMesh(liveryId);
      this.scene.add(this.playerBuilt.root);
      this.syncBuiltCar(this.playerBuilt, this.playerCar);
    }
  }

  private clearAiRivals(): void {
    for (const ai of this.aiRacers) {
      this.scene.remove(ai.built.root);
    }
    this.aiRacers = [];
  }

  private spawnAiRivals(count: number, totalLaps: number, startSlot = 1): void {
    this.clearAiRivals();
    const used = new Set<string>([this.playerLiveryId]);
    for (const r of this.remoteRacers.values()) used.add(r.liveryId);

    for (let i = 0; i < count && i < AI_ROSTER.length; i++) {
      const def = AI_ROSTER[i];
      let liv = def.liveryId;
      if (used.has(liv)) {
        const alt = LIVERIES.find((l) => !used.has(l.id));
        if (alt) liv = alt.id;
      }
      used.add(liv);
      const physics = new CarPhysics(this.track);
      physics.spawnAtGrid(startSlot + i, totalLaps);
      const built = buildCarMesh(liv);
      this.scene.add(built.root);
      this.syncBuiltCar(built, physics);
      this.aiRacers.push({
        id: def.id,
        name: def.name,
        liveryId: liv,
        laneOffset: def.lane,
        baseSkill: def.skill,
        physics,
        built,
      });
    }
  }

  public clearRemoteRacers(): void {
    for (const r of this.remoteRacers.values()) {
      this.scene.remove(r.built.root);
    }
    this.remoteRacers.clear();
  }

  public removeRemoteRacer(id: string): void {
    const r = this.remoteRacers.get(id);
    if (r) {
      this.scene.remove(r.built.root);
      this.remoteRacers.delete(id);
    }
  }

  public syncLobbyCars(players: { id: string; name: string; liveryId: string }[]): void {
    const keep = new Set<string>();
    for (const p of players) {
      if (p.id === this.playerId) continue;
      keep.add(p.id);
      const existing = this.remoteRacers.get(p.id);
      if (existing) {
        existing.name = p.name;
        if (existing.liveryId !== p.liveryId) {
          this.scene.remove(existing.built.root);
          existing.built = buildCarMesh(p.liveryId);
          existing.liveryId = p.liveryId;
          this.scene.add(existing.built.root);
        }
      } else {
        const built = buildCarMesh(p.liveryId);
        built.root.visible = false;
        this.scene.add(built.root);
        this.remoteRacers.set(p.id, {
          id: p.id,
          name: p.name,
          liveryId: p.liveryId,
          built,
          target: null,
          displayPos: new THREE.Vector3(),
          displayYaw: 0,
          displayPitch: 0,
          displayRoll: 0,
          displaySteer: 0,
          displaySpeed: 0,
          wheelSpin: 0,
          progress: 0,
          s: 0,
          finished: false,
          finishTimeMs: 0,
          bestLapMs: 0,
          lastPacketAt: 0,
        });
      }
    }
    for (const id of Array.from(this.remoteRacers.keys())) {
      if (!keep.has(id)) this.removeRemoteRacer(id);
    }
  }

  public applyPeerState(pkt: RacerStatePacket): void {
    let r = this.remoteRacers.get(pkt.id);
    if (!r) return;
    r.target = pkt;
    r.progress = pkt.progress;
    r.s = pkt.s;
    r.finished = pkt.finished;
    r.finishTimeMs = pkt.finishTimeMs;
    r.bestLapMs = pkt.bestLapMs;
    r.lastPacketAt = performance.now();
    if (!r.built.root.visible) {
      r.displayPos.set(pkt.x, pkt.y, pkt.z);
      r.displayYaw = pkt.yaw;
      r.displayPitch = pkt.pitch;
      r.displayRoll = pkt.roll;
      r.built.root.visible = true;
    }
  }

  public startSoloRace(laps = 3, withAi = true): void {
    this.sound.unlock();
    this.isOnline = false;
    this.clearRemoteRacers();
    this.playerCar.spawnAtGrid(0, laps);
    this.syncBuiltCar(this.playerBuilt, this.playerCar);
    if (withAi) {
      this.spawnAiRivals(3, laps, 1);
    } else {
      this.clearAiRivals();
    }
    this.mode = 'countdown';
    this.raceStartAt = Date.now() + 3300;
    this.lastCountdownBeep = 99;
    this.setStartLights(0);
    this.snapCameraToPlayer();
  }

  public startOnlineRace(
    raceStartAtServerMs: number,
    gridOrder: string[],
    laps: number,
    withAi: boolean,
    players: { id: string; name: string; liveryId: string }[]
  ): void {
    this.sound.unlock();
    this.isOnline = true;
    this.syncLobbyCars(players);

    const mySlot = Math.max(0, gridOrder.indexOf(this.playerId));
    this.playerCar.spawnAtGrid(mySlot, laps);
    this.syncBuiltCar(this.playerBuilt, this.playerCar);

    // Pre-position remote cars cleanly on their assigned grid slots
    gridOrder.forEach((pid, idx) => {
      if (pid === this.playerId) return;
      const r = this.remoteRacers.get(pid);
      if (!r) return;
      const tmp = new CarPhysics(this.track);
      tmp.spawnAtGrid(idx, laps);
      r.displayPos.copy(tmp.pos);
      r.displayYaw = tmp.bodyYaw;
      r.displayPitch = tmp.pitch;
      r.displayRoll = tmp.roll;
      r.target = null;
      r.finished = false;
      r.finishTimeMs = 0;
      r.bestLapMs = 0;
      r.progress = 0;
      r.s = tmp.s;
      r.built.root.visible = true;
      r.built.root.position.copy(r.displayPos);
      r.built.root.rotation.order = 'YXZ';
      r.built.root.rotation.set(r.displayPitch, r.displayYaw, r.displayRoll);
    });

    if (withAi) {
      const aiCount = Math.max(0, Math.min(3, 5 - gridOrder.length));
      this.spawnAiRivals(aiCount, laps, gridOrder.length);
    } else {
      this.clearAiRivals();
    }

    this.mode = 'countdown';
    this.raceStartAt = raceStartAtServerMs;
    this.lastCountdownBeep = 99;
    this.setStartLights(0);
    this.snapCameraToPlayer();
  }

  public enterAttractMode(): void {
    this.mode = 'attract';
    this.isOnline = false;
    this.clearRemoteRacers();
    this.playerCar.spawnAtGrid(0, 99);
    this.spawnAiRivals(3, 99, 2);
    this.playerCar.speed = 46;
    this.snapCameraToPlayer();
  }

  private snapCameraToPlayer(): void {
    const yaw = this.playerCar.travelYaw;
    const backX = Math.sin(yaw);
    const backZ = Math.cos(yaw);
    this.camYaw = yaw;
    this.camRoll = 0;
    this.camPos.set(
      this.playerCar.pos.x + backX * 9.8,
      this.playerCar.pos.y + 3.6,
      this.playerCar.pos.z + backZ * 9.8
    );
    this.camLook.set(
      this.playerCar.pos.x - backX * 14,
      this.playerCar.pos.y + 1.5,
      this.playerCar.pos.z - backZ * 14
    );
  }

  private readPlayerInput(): CarInput {
    if (this.mode === 'attract' || this.mode === 'finished') {
      return computeAiInput(this.playerCar, this.track, -0.5, this.playerCar.progress, 0.96).input;
    }

    if (this.usingTouch) {
      return { ...this.touchInput };
    }

    const up = this.keys.has('KeyW') || this.keys.has('ArrowUp');
    const down = this.keys.has('KeyS') || this.keys.has('ArrowDown');
    const left = this.keys.has('KeyA') || this.keys.has('ArrowLeft');
    const right = this.keys.has('KeyD') || this.keys.has('ArrowRight');
    const drift = this.keys.has('Space') || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');

    return {
      throttle: up ? 1 : 0,
      brake: down ? 1 : 0,
      steer: (right ? 1 : 0) - (left ? 1 : 0),
      drift,
    };
  }

  private checkDrafting(car: CarPhysics): boolean {
    const checkPos = (ox: number, oz: number, os: number): boolean => {
      let ds = os - car.s;
      if (ds < 0) ds += this.track.totalLength;
      if (ds < 5 || ds > 38) return false;
      const dx = ox - car.pos.x;
      const dz = oz - car.pos.z;
      return dx * dx + dz * dz < 40 * 40;
    };

    for (const ai of this.aiRacers) {
      if (checkPos(ai.physics.pos.x, ai.physics.pos.z, ai.physics.s)) return true;
    }
    for (const r of this.remoteRacers.values()) {
      if (r.built.root.visible && checkPos(r.displayPos.x, r.displayPos.z, r.s)) return true;
    }
    return false;
  }

  private setStartLights(stage: number): void {
    // stage: 0 = off, 1..5 = red/amber lit count, 6 = ALL GREEN GO!
    const meshes = this.builtTrack.startLightMeshes;
    meshes.forEach((m, idx) => {
      const mat = m.material as THREE.MeshBasicMaterial;
      if (stage === 6) {
        mat.color.setHex(0x3be87a);
      } else if (idx < stage) {
        mat.color.setHex(0xff5232);
      } else {
        mat.color.setHex(0x2c2422);
      }
    });
  }

  private loop = (now: number): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);

    const frameDt = Math.min(0.05, (now - this.lastFrameTime) / 1000);
    this.lastFrameTime = now;
    this.simTime += frameDt;

    // Update sky & ocean shimmer shaders
    this.builtTrack.oceanMaterial.uniforms.uTime.value = this.simTime;
    this.builtTrack.skyMaterial.uniforms.uTime.value = this.simTime;

    // Countdown state machine synced with server clock when online
    let countdownNum = 0;
    let countdownText = '';
    if (this.mode === 'countdown') {
      const clockNow = this.isOnline ? Date.now() + this.clockOffsetMs : Date.now();
      const remMs = this.raceStartAt - clockNow;
      if (remMs <= 0) {
        this.mode = 'racing';
        this.setStartLights(6);
        this.sound.playCountdown(true);
        countdownText = 'GO!';
        setTimeout(() => {
          if (this.mode === 'racing') this.setStartLights(0);
        }, 1200);
      } else {
        const sec = Math.ceil(remMs / 1000);
        countdownNum = sec;
        countdownText = sec <= 3 ? String(sec) : 'READY';
        this.setStartLights(Math.max(1, 6 - sec));
        if (sec <= 3 && sec < this.lastCountdownBeep) {
          this.lastCountdownBeep = sec;
          this.sound.playCountdown(false);
        }
      }
    }

    // Fixed 120Hz physics sub-stepping for rock-solid R4 drift smoothness
    const fixedDt = 1 / 120;
    this.physicsAccum += frameDt;
    const input = this.readPlayerInput();
    const raceActive = this.mode === 'racing' || this.mode === 'attract' || this.mode === 'finished';

    while (this.physicsAccum >= fixedDt) {
      this.physicsAccum -= fixedDt;

      const draft = this.mode === 'racing' ? this.checkDrafting(this.playerCar) : false;
      this.playerCar.step(fixedDt, input, raceActive, draft, this.mode === 'attract' ? 0.90 : 1.0);

      if (this.playerCar.justEnteredDrift && this.mode === 'racing') {
        this.sound.playTone(170, 0.08, 'sine', 0.08);
      }
      if (this.playerCar.justTriggeredBoost && this.mode === 'racing') {
        this.sound.playBoost();
        this.camShake = Math.max(this.camShake, 0.25);
      }
      if (this.playerCar.wallHitIntensity > 0.45 && this.mode === 'racing') {
        this.camShake = Math.max(this.camShake, this.playerCar.wallHitIntensity * 0.3);
      }
      if (this.playerCar.justFinishedLap && this.mode === 'racing') {
        this.sound.playLapChime(false);
      }
      if (this.playerCar.justFinishedRace && this.mode === 'racing') {
        this.mode = 'finished';
        this.sound.playLapChime(true);
        this.callbacks.onLocalFinish(this.playerCar.finishTimeMs, this.playerCar.bestLapMs);
      }

      // Step AI rivals
      for (const ai of this.aiRacers) {
        const aiCtl = computeAiInput(
          ai.physics,
          this.track,
          ai.laneOffset,
          this.playerCar.progress,
          ai.baseSkill
        );
        ai.physics.step(fixedDt, aiCtl.input, raceActive, false, aiCtl.speedScalar);
      }
    }

    // Visual sync for player & AI cars
    this.syncBuiltCar(this.playerBuilt, this.playerCar);
    for (const ai of this.aiRacers) {
      this.syncBuiltCar(ai.built, ai.physics);
    }

    // Smooth interpolation + gentle extrapolation for remote players
    this.updateRemoteRacers(frameDt);

    // Emit tire smoke & guardrail sparks
    this.smokeTick += frameDt;
    if (this.smokeTick >= 0.032) {
      this.smokeTick = 0;
      this.emitCarParticles(this.playerBuilt, this.playerCar);
      for (const ai of this.aiRacers) {
        if (ai.physics.pos.distanceToSquared(this.playerCar.pos) < 160 * 160) {
          this.emitCarParticles(ai.built, ai.physics);
        }
      }
    }
    this.effects.update(frameDt);

    // Camera rig
    this.updateCamera(frameDt);

    // Engine & tire audio
    this.sound.update(
      this.playerCar.rpm,
      this.playerCar.speed,
      this.playerCar.slipAngle,
      this.playerCar.isDrifting,
      this.mode === 'racing' || this.mode === 'countdown'
    );

    if (this.playerCar.wallHitIntensity > 0.5 && Math.random() < 0.16 && this.mode === 'racing') {
      this.sound.playWallBump(this.playerCar.wallHitIntensity);
    }

    // Broadcast local state to friends at ~25Hz
    if (this.isOnline && (this.mode === 'racing' || this.mode === 'countdown' || this.mode === 'finished')) {
      if (now - this.lastNetPush >= 40) {
        this.lastNetPush = now;
        this.callbacks.onLocalStateBroadcast({
          id: this.playerId,
          x: this.playerCar.pos.x,
          y: this.playerCar.pos.y,
          z: this.playerCar.pos.z,
          yaw: this.playerCar.bodyYaw,
          pitch: this.playerCar.pitch,
          roll: this.playerCar.roll + this.playerCar.bodyLean,
          steer: this.playerCar.steerVisual,
          speed: this.playerCar.speed,
          slip: this.playerCar.slipAngle,
          drifting: this.playerCar.isDrifting,
          braking: this.playerCar.isBraking,
          boosting: this.playerCar.boostTimer > 0,
          s: this.playerCar.s,
          lap: this.playerCar.lap,
          progress: this.playerCar.progress,
          finished: this.playerCar.finished,
          finishTimeMs: this.playerCar.finishTimeMs,
          bestLapMs: this.playerCar.bestLapMs,
          t: Date.now(),
        });
      }
    }

    // Render crisp 60fps frame
    this.renderer.render(this.scene, this.camera);

    // Throttled HUD updates (~20–30Hz)
    if (now - this.lastHudPush >= 40) {
      this.lastHudPush = now;
      this.pushHudSnapshot(countdownNum, countdownText);
    }
  };

  private syncBuiltCar(built: BuiltCar, phys: CarPhysics): void {
    built.root.position.copy(phys.pos);
    built.root.rotation.order = 'YXZ';
    built.root.rotation.set(phys.pitch, phys.bodyYaw, phys.roll);
    built.bodyGroup.rotation.z = phys.bodyLean;

    // Spin & steer wheels
    const steerAng = -phys.steerVisual * 0.42;
    built.frontPivots.forEach((p) => {
      p.rotation.y = steerAng;
    });
    built.wheels.forEach((w) => {
      w.rotation.x = -phys.wheelSpin;
    });

    // LED taillight bar + brake halo flare
    const glowing = phys.isBraking || phys.isDrifting;
    built.tailLightMat.color.setHex(glowing ? 0xff4030 : 0xc02424);
    built.brakeGlowMat.opacity = glowing ? 0.72 : 0.22;

    // Exhaust flames during R4 exit boost
    const boosting = phys.boostTimer > 0;
    for (const f of built.flameMeshes) {
      f.visible = boosting;
      if (boosting) {
        const flicker = 0.8 + Math.random() * 0.55;
        f.scale.set(0.9 + Math.random() * 0.25, flicker, 0.9 + Math.random() * 0.25);
      }
    }
  }

  private emitCarParticles(built: BuiltCar, phys: CarPhysics): void {
    if (phys.isDrifting || Math.abs(phys.slipAngle) > 0.17) {
      const intensity = Math.min(1.3, 0.6 + Math.abs(phys.slipAngle) * 1.4);
      built.rearLeftWheelAnchor.getWorldPosition(this.tmpVec);
      this.effects.emitSmoke(this.tmpVec, phys.vel, intensity);
      built.rearRightWheelAnchor.getWorldPosition(this.tmpVec2);
      this.effects.emitSmoke(this.tmpVec2, phys.vel, intensity);
    }

    if (phys.wallHitIntensity > 0.25 && phys.proj) {
      const sign = Math.sign(phys.proj.lateral || 1);
      this.tmpVec
        .copy(phys.pos)
        .addScaledVector(phys.proj.sample.bankRight, sign * 1.15)
        .add(new THREE.Vector3(0, 0.55, 0));
      this.effects.emitSparks(this.tmpVec, phys.vel, 3);
    }
  }

  private updateRemoteRacers(dt: number): void {
    const smooth = Math.min(1, dt * 11);
    for (const r of this.remoteRacers.values()) {
      const t = r.target;
      if (!t) continue;
      // Dead-reckoning prediction up to 120ms for silky friend cars
      const ageSec = Math.min(0.12, (performance.now() - r.lastPacketAt) / 1000);
      const predX = t.x - Math.sin(t.yaw) * t.speed * ageSec * 0.45;
      const predZ = t.z - Math.cos(t.yaw) * t.speed * ageSec * 0.45;

      r.displayPos.x = THREE.MathUtils.lerp(r.displayPos.x, predX, smooth);
      r.displayPos.y = THREE.MathUtils.lerp(r.displayPos.y, t.y, smooth);
      r.displayPos.z = THREE.MathUtils.lerp(r.displayPos.z, predZ, smooth);
      r.displayYaw += wrapAngle(t.yaw - r.displayYaw) * smooth;
      r.displayPitch = THREE.MathUtils.lerp(r.displayPitch, t.pitch, smooth);
      r.displayRoll = THREE.MathUtils.lerp(r.displayRoll, t.roll, smooth);
      r.displaySteer = THREE.MathUtils.lerp(r.displaySteer, t.steer, smooth);
      r.displaySpeed = THREE.MathUtils.lerp(r.displaySpeed, t.speed, smooth);
      r.wheelSpin += (r.displaySpeed / 0.38) * dt;

      r.built.root.position.copy(r.displayPos);
      r.built.root.rotation.order = 'YXZ';
      r.built.root.rotation.set(r.displayPitch, r.displayYaw, r.displayRoll);
      r.built.frontPivots.forEach((p) => (p.rotation.y = -r.displaySteer * 0.42));
      r.built.wheels.forEach((w) => (w.rotation.x = -r.wheelSpin));

      const glowing = t.braking || t.drifting;
      r.built.tailLightMat.color.setHex(glowing ? 0xff4030 : 0xc02424);
      r.built.brakeGlowMat.opacity = glowing ? 0.72 : 0.22;
      for (const f of r.built.flameMeshes) f.visible = t.boosting;
    }
  }

  private updateCamera(dt: number): void {
    const p = this.playerCar;
    this.camShake = Math.max(0, this.camShake - dt * 1.9);

    if (this.mode === 'attract') {
      // Sweeping cinematic R4 coastal hero camera on the title screen
      const targetYaw = p.travelYaw + Math.sin(this.simTime * 0.32) * 0.55;
      const dist = 10.5;
      const desired = new THREE.Vector3(
        p.pos.x + Math.sin(targetYaw) * dist,
        p.pos.y + 3.2 + Math.sin(this.simTime * 0.5) * 0.7,
        p.pos.z + Math.cos(targetYaw) * dist
      );
      this.camPos.lerp(desired, Math.min(1, dt * 4.5));
      this.camLook.lerp(new THREE.Vector3(p.pos.x, p.pos.y + 1.1, p.pos.z), Math.min(1, dt * 6));
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, 54, dt * 4);
      this.camera.updateProjectionMatrix();
      return;
    }

    if (this.cameraMode === 'hood') {
      // Positioned cleanly over the front hood/nose ahead of windshield (zero clipping!)
      const fwdX = -Math.sin(p.bodyYaw);
      const fwdZ = -Math.cos(p.bodyYaw);
      this.camPos.set(
        p.pos.x + fwdX * 1.95,
        p.pos.y + 1.48,
        p.pos.z + fwdZ * 1.95
      );
      this.camLook.set(
        p.pos.x + fwdX * 36,
        p.pos.y + 1.18 + Math.sin(p.pitch) * 18,
        p.pos.z + fwdZ * 36
      );
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
      this.camera.rotateZ(p.roll * 0.45 + p.slipAngle * -0.05);
    } else {
      // Iconic R4 spring-lag chase camera: blends travelYaw & bodyYaw so you savor the slide!
      const followYaw = p.travelYaw + p.slipAngle * 0.24;
      this.camYaw += wrapAngle(followYaw - this.camYaw) * Math.min(1, dt * 6.8);

      const speedNorm = THREE.MathUtils.clamp(p.speed / 82, 0, 1.15);
      const camDist = 8.4 + speedNorm * 1.45 + (p.boostTimer > 0 ? 0.55 : 0);
      const camHeight = 3.25 + speedNorm * 0.25;

      const backX = Math.sin(this.camYaw);
      const backZ = Math.cos(this.camYaw);
      const desiredPos = new THREE.Vector3(
        p.pos.x + backX * camDist,
        p.pos.y + camHeight - Math.sin(p.pitch) * 1.8,
        p.pos.z + backZ * camDist
      );
      const desiredLook = new THREE.Vector3(
        p.pos.x - Math.sin(p.bodyYaw) * 9.5,
        p.pos.y + 1.4 + Math.sin(p.pitch) * 4.5,
        p.pos.z - Math.cos(p.bodyYaw) * 9.5
      );

      this.camPos.lerp(desiredPos, Math.min(1, dt * 11.5));
      this.camLook.lerp(desiredLook, Math.min(1, dt * 14));

      const shakeAmt = this.camShake * 0.35;
      this.camera.position.set(
        this.camPos.x + (Math.random() - 0.5) * shakeAmt,
        this.camPos.y + (Math.random() - 0.5) * shakeAmt,
        this.camPos.z + (Math.random() - 0.5) * shakeAmt
      );
      this.camera.lookAt(this.camLook);

      // Subtle playful roll into drifts
      const targetRoll = -p.slipAngle * 0.14 + p.roll * 0.25;
      this.camRoll = THREE.MathUtils.lerp(this.camRoll, targetRoll, dt * 6);
      this.camera.rotateZ(this.camRoll);
    }

    const boostFov = p.boostTimer > 0 ? 6.5 : 0;
    const targetFov = 60 + THREE.MathUtils.clamp(p.speed / 80, 0, 1) * 13 + boostFov;
    this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, dt * 5.5);
    this.camera.updateProjectionMatrix();
  }

  private pushHudSnapshot(countdownNum: number, countdownText: string): void {
    const standings: StandingEntry[] = [
      {
        id: this.playerId,
        name: this.playerName,
        liveryId: this.playerLiveryId,
        isAi: false,
        finished: this.playerCar.finished,
        finishTimeMs: this.playerCar.finishTimeMs,
        bestLapMs: this.playerCar.bestLapMs,
        progress: this.playerCar.progress,
      },
      ...this.aiRacers.map((ai) => ({
        id: ai.id,
        name: ai.name,
        liveryId: ai.liveryId,
        isAi: true,
        finished: ai.physics.finished,
        finishTimeMs: ai.physics.finishTimeMs,
        bestLapMs: ai.physics.bestLapMs,
        progress: ai.physics.progress,
      })),
      ...Array.from(this.remoteRacers.values()).map((r) => ({
        id: r.id,
        name: r.name,
        liveryId: r.liveryId,
        isAi: false,
        finished: r.finished,
        finishTimeMs: r.finishTimeMs,
        bestLapMs: r.bestLapMs,
        progress: r.progress,
      })),
    ].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTimeMs - b.finishTimeMs;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.progress - a.progress;
    });

    const myPos = standings.findIndex((s) => s.id === this.playerId) + 1;

    const racers = [
      {
        id: this.playerId,
        name: this.playerName,
        hex: this.playerBuilt.livery.hex,
        s: this.playerCar.s,
        isPlayer: true,
        x: this.playerCar.pos.x,
        z: this.playerCar.pos.z,
      },
      ...this.aiRacers.map((ai) => ({
        id: ai.id,
        name: ai.name,
        hex: ai.built.livery.hex,
        s: ai.physics.s,
        isPlayer: false,
        x: ai.physics.pos.x,
        z: ai.physics.pos.z,
      })),
      ...Array.from(this.remoteRacers.values())
        .filter((r) => r.built.root.visible)
        .map((r) => ({
          id: r.id,
          name: r.name,
          hex: r.built.livery.hex,
          s: r.s,
          isPlayer: false,
          x: r.displayPos.x,
          z: r.displayPos.z,
        })),
    ];

    // Project floating name tags for remote players & nearby AI
    const labels: LabelProjection[] = [];
    const w = window.innerWidth;
    const h = window.innerHeight;
    const projectLabel = (id: string, name: string, color: string, pos: THREE.Vector3) => {
      const dist = pos.distanceTo(this.camera.position);
      if (dist > 140 || dist < 4) return;
      this.tmpVec.copy(pos);
      this.tmpVec.y += 2.35;
      this.tmpVec.project(this.camera);
      if (this.tmpVec.z > 1 || this.tmpVec.z < -1) return;
      labels.push({
        id,
        name,
        color,
        x: (this.tmpVec.x * 0.5 + 0.5) * w,
        y: (-this.tmpVec.y * 0.5 + 0.5) * h,
        visible: true,
        distance: Math.round(dist),
      });
    };

    if (this.mode === 'racing' || this.mode === 'countdown') {
      for (const r of this.remoteRacers.values()) {
        if (r.built.root.visible) projectLabel(r.id, r.name, r.built.livery.hex, r.displayPos);
      }
      for (const ai of this.aiRacers) {
        projectLabel(ai.id, ai.name, ai.built.livery.hex, ai.physics.pos);
      }
    }

    this.callbacks.onHudUpdate({
      mode: this.mode,
      countdownText,
      countdownNum,
      speedKmh: this.playerCar.speedKmh,
      gear: this.playerCar.gear,
      rpm: this.playerCar.rpm,
      lap: this.playerCar.lap,
      totalLaps: this.playerCar.totalLaps,
      position: myPos,
      totalRacers: standings.length,
      elapsedMs: this.playerCar.raceElapsedMs,
      bestLapMs: this.playerCar.bestLapMs,
      drifting: this.playerCar.isDrifting,
      driftCharge: this.playerCar.driftCharge,
      boosting: this.playerCar.boostTimer > 0,
      drafting: this.playerCar.isDrafting,
      wrongWay: this.playerCar.wrongWay,
      badge: this.playerCar.lastBadge
        ? { label: this.playerCar.lastBadge.label, tier: this.playerCar.lastBadge.tier }
        : this.playerCar.isDrafting
          ? { label: 'SLIPSTREAM', tier: 'draft' }
          : null,
      racers,
      standings,
      labels,
      cameraMode: this.cameraMode,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    this.sound.dispose();
    this.renderer.dispose();
  }
}
