import * as THREE from 'three';
import { LIVERIES, LiveryDef } from '../../shared/protocol';

export interface BuiltCar {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  wheels: THREE.Object3D[];       // frontL, frontR, rearL, rearR
  frontPivots: THREE.Object3D[];  // frontL, frontR steering pivots
  tailLightMat: THREE.MeshBasicMaterial;
  brakeGlowMat: THREE.MeshBasicMaterial;
  flameMeshes: THREE.Mesh[];
  tailLeftAnchor: THREE.Object3D;
  tailRightAnchor: THREE.Object3D;
  rearLeftWheelAnchor: THREE.Object3D;
  rearRightWheelAnchor: THREE.Object3D;
  livery: LiveryDef;
}

export function getLivery(liveryId: string): LiveryDef {
  return LIVERIES.find((l) => l.id === liveryId) ?? LIVERIES[0];
}

function makeNumberPlateTexture(num: string, bgHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#fff9ee';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 128, 18);
  ctx.fillStyle = '#14171f';
  ctx.font = 'italic 900 72px "Barlow Condensed", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(num, 64, 72);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildCarMesh(liveryId: string): BuiltCar {
  const livery = getLivery(liveryId);
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Soft ground contact shadow blob (fake AO, super crisp at 60fps!)
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const sctx = shadowCanvas.getContext('2d')!;
  const sg = sctx.createRadialGradient(64, 64, 18, 64, 64, 60);
  sg.addColorStop(0, 'rgba(10, 10, 14, 0.72)');
  sg.addColorStop(0.6, 'rgba(10, 10, 14, 0.36)');
  sg.addColorStop(1, 'rgba(10, 10, 14, 0)');
  sctx.fillStyle = sg;
  sctx.fillRect(0, 0, 128, 128);
  const shadowTex = new THREE.CanvasTexture(shadowCanvas);
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.0, 5.6),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.06;
  root.add(contactShadow);

  const paintMat = new THREE.MeshStandardMaterial({
    color: livery.body,
    roughness: 0.24,
    metalness: 0.42,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: livery.accent,
    roughness: 0.45,
    metalness: 0.35,
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: livery.stripe,
    roughness: 0.28,
    metalness: 0.2,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x162230,
    roughness: 0.12,
    metalness: 0.85,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x191b20,
    roughness: 0.9,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xd9d4c8,
    roughness: 0.25,
    metalness: 0.85,
  });

  // Note: Car faces local -Z (forward = -Z, rear = +Z)
  // Main lower wedge chassis
  const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.56, 4.48), paintMat);
  lowerBody.position.set(0, 0.56, 0);
  lowerBody.castShadow = true;
  lowerBody.receiveShadow = true;
  bodyGroup.add(lowerBody);

  // Tapered front nose
  const nose = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.36, 1.15), paintMat);
  nose.position.set(0, 0.46, -2.05);
  nose.rotation.x = 0.16;
  nose.castShadow = true;
  bodyGroup.add(nose);

  // Carbon front splitter
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.1, 0.52), accentMat);
  splitter.position.set(0, 0.26, -2.26);
  bodyGroup.add(splitter);

  // Side skirts
  for (const s of [-1, 1]) {
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 2.7), accentMat);
    skirt.position.set(s * 1.05, 0.3, 0.05);
    bodyGroup.add(skirt);

    // Sculpted rear haunch flare
    const haunch = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.52, 1.65), paintMat);
    haunch.position.set(s * 1.01, 0.62, 1.15);
    haunch.castShadow = true;
    bodyGroup.add(haunch);
  }

  // Center racing stripe
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 4.42), stripeMat);
  stripe.position.set(0, 0.85, -0.02);
  bodyGroup.add(stripe);

  // Door racing number plates
  const plateMat = new THREE.MeshBasicMaterial({ map: makeNumberPlateTexture(livery.number, livery.hex) });
  for (const s of [-1, 1]) {
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.44), plateMat);
    plate.position.set(s * 1.055, 0.56, -0.15);
    plate.rotation.y = s * Math.PI / 2;
    bodyGroup.add(plate);
  }

  // Low-slung GT coupe cockpit greenhouse
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.46, 1.95), glassMat);
  cabin.position.set(0, 1.02, 0.18);
  cabin.castShadow = true;
  bodyGroup.add(cabin);

  // Painted roof panel
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.12, 1.12), paintMat);
  roof.position.set(0, 1.24, 0.28);
  roof.castShadow = true;
  bodyGroup.add(roof);

  // Swept windshield wedge
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.50, 0.08, 0.78), glassMat);
  windshield.position.set(0, 1.04, -0.92);
  windshield.rotation.x = 0.52;
  bodyGroup.add(windshield);

  // Fastback rear deck slope
  const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(1.50, 0.08, 0.92), glassMat);
  rearGlass.position.set(0, 1.04, 1.24);
  rearGlass.rotation.x = -0.44;
  bodyGroup.add(rearGlass);

  // Side mirrors
  for (const s of [-1, 1]) {
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.11, 0.18), accentMat);
    mirror.position.set(s * 1.02, 0.88, -0.68);
    bodyGroup.add(mirror);
  }

  // Rear diffuser
  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.24, 0.22), accentMat);
  diffuser.position.set(0, 0.34, 2.24);
  bodyGroup.add(diffuser);

  // Iconic GT Rear Wing
  const wingBlade = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.08, 0.44), paintMat);
  wingBlade.position.set(0, 1.24, 1.98);
  wingBlade.rotation.x = -0.14;
  wingBlade.castShadow = true;
  bodyGroup.add(wingBlade);

  for (const s of [-1, 1]) {
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.26), accentMat);
    pylon.position.set(s * 0.66, 1.02, 1.98);
    bodyGroup.add(pylon);
    const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.26, 0.52), accentMat);
    endplate.position.set(s * 1.08, 1.24, 1.98);
    bodyGroup.add(endplate);
  }

  // Recessed glowing warm headlights
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfff0c8 });
  for (const s of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.08), headMat);
    hl.position.set(s * 0.68, 0.56, -2.26);
    bodyGroup.add(hl);
  }

  // Iconic full-width R4 LED taillight bar
  const tailLightMat = new THREE.MeshBasicMaterial({ color: 0xc92626 });
  const tailBar = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.14, 0.07), tailLightMat);
  tailBar.position.set(0, 0.68, 2.25);
  bodyGroup.add(tailBar);

  const brakeGlowMat = new THREE.MeshBasicMaterial({
    color: 0xff3b2f,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });
  const brakeBar = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.28, 0.05), brakeGlowMat);
  brakeBar.position.set(0, 0.68, 2.29);
  bodyGroup.add(brakeBar);

  // Dual exhaust tips + boost flame cones
  const flameMeshes: THREE.Mesh[] = [];
  const pipeMat = new THREE.MeshStandardMaterial({ color: 0x9aa0aa, roughness: 0.25, metalness: 0.9 });
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0xffb84d,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  for (const s of [-1, 1]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.26, 10), pipeMat);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(s * 0.54, 0.34, 2.30);
    bodyGroup.add(pipe);

    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.35, 8), flameMat);
    flame.rotation.x = Math.PI / 2;
    flame.position.set(s * 0.54, 0.34, 3.02);
    flame.visible = false;
    bodyGroup.add(flame);
    flameMeshes.push(flame);
  }

  // Ribbon/particle anchors
  const tailLeftAnchor = new THREE.Object3D();
  tailLeftAnchor.position.set(-0.88, 0.68, 2.28);
  const tailRightAnchor = new THREE.Object3D();
  tailRightAnchor.position.set(0.88, 0.68, 2.28);
  const rearLeftWheelAnchor = new THREE.Object3D();
  rearLeftWheelAnchor.position.set(-1.02, 0.14, 1.38);
  const rearRightWheelAnchor = new THREE.Object3D();
  rearRightWheelAnchor.position.set(1.02, 0.14, 1.38);
  bodyGroup.add(tailLeftAnchor, tailRightAnchor, rearLeftWheelAnchor, rearRightWheelAnchor);

  // Wheels (front pair has steering pivots)
  const wheelGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.34, 16);
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.36, 8);
  rimGeo.rotateZ(Math.PI / 2);

  const wheels: THREE.Object3D[] = [];
  const frontPivots: THREE.Object3D[] = [];
  const wheelPositions: [number, number, number, boolean][] = [
    [-1.04, 0.38, -1.36, true],
    [1.04, 0.38, -1.36, true],
    [-1.06, 0.38, 1.38, false],
    [1.06, 0.38, 1.38, false],
  ];

  for (const [wx, wy, wz, isFront] of wheelPositions) {
    const pivot = new THREE.Group();
    pivot.position.set(wx, wy, wz);
    const wheel = new THREE.Group();
    const tire = new THREE.Mesh(wheelGeo, tireMat);
    const rim = new THREE.Mesh(rimGeo, rimMat);
    wheel.add(tire, rim);
    pivot.add(wheel);
    root.add(pivot);
    wheels.push(wheel);
    if (isFront) frontPivots.push(pivot);
  }

  return {
    root,
    bodyGroup,
    wheels,
    frontPivots,
    tailLightMat,
    brakeGlowMat,
    flameMeshes,
    tailLeftAnchor,
    tailRightAnchor,
    rearLeftWheelAnchor,
    rearRightWheelAnchor,
    livery,
  };
}
