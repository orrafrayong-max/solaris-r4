import * as THREE from 'three';

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
  active: boolean;
}

export class EffectsManager {
  public readonly group = new THREE.Group();
  private smokePool: Particle[] = [];
  private sparkPool: Particle[] = [];
  private smokeIdx = 0;
  private sparkIdx = 0;

  constructor() {
    const smokeGeo = new THREE.IcosahedronGeometry(0.45, 0);
    for (let i = 0; i < 90; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xf4eadc,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(smokeGeo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this.smokePool.push({
        mesh,
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.5,
        startScale: 0.5,
        endScale: 2.2,
        active: false,
      });
    }

    const sparkGeo = new THREE.BoxGeometry(0.14, 0.14, 0.55);
    for (let i = 0; i < 48; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffd166,
        transparent: true,
        opacity: 1,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(sparkGeo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this.sparkPool.push({
        mesh,
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.25,
        startScale: 1,
        endScale: 0.2,
        active: false,
      });
    }
  }

  public emitSmoke(pos: THREE.Vector3, carVel: THREE.Vector3, intensity = 1): void {
    const p = this.smokePool[this.smokeIdx];
    this.smokeIdx = (this.smokeIdx + 1) % this.smokePool.length;
    p.active = true;
    p.life = 0;
    p.maxLife = 0.35 + Math.random() * 0.25;
    p.startScale = 0.45 + 0.25 * intensity;
    p.endScale = 1.9 + 1.1 * intensity;
    p.mesh.position.copy(pos);
    p.mesh.position.x += (Math.random() - 0.5) * 0.35;
    p.mesh.position.z += (Math.random() - 0.5) * 0.35;
    p.mesh.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    p.vel.copy(carVel).multiplyScalar(0.12);
    p.vel.y += 1.2 + Math.random() * 1.1;
    p.mesh.visible = true;
  }

  public emitSparks(pos: THREE.Vector3, baseVel: THREE.Vector3, count = 4): void {
    for (let i = 0; i < count; i++) {
      const p = this.sparkPool[this.sparkIdx];
      this.sparkIdx = (this.sparkIdx + 1) % this.sparkPool.length;
      p.active = true;
      p.life = 0;
      p.maxLife = 0.18 + Math.random() * 0.18;
      p.startScale = 1;
      p.endScale = 0.25;
      p.mesh.position.copy(pos);
      p.vel.set(
        baseVel.x * 0.35 + (Math.random() - 0.5) * 10,
        2.5 + Math.random() * 5.5,
        baseVel.z * 0.35 + (Math.random() - 0.5) * 10
      );
      p.mesh.lookAt(pos.clone().add(p.vel));
      p.mesh.visible = true;
    }
  }

  public update(dt: number): void {
    for (const p of this.smokePool) {
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      const k = p.life / p.maxLife;
      p.mesh.position.addScaledVector(p.vel, dt);
      const sc = THREE.MathUtils.lerp(p.startScale, p.endScale, k);
      p.mesh.scale.setScalar(sc);
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = (1 - k) * 0.42;
    }

    for (const p of this.sparkPool) {
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      const k = p.life / p.maxLife;
      p.vel.y -= 18 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.scale.setScalar(THREE.MathUtils.lerp(p.startScale, p.endScale, k));
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = 1 - k;
    }
  }
}
