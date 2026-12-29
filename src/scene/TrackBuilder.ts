import * as THREE from 'three';
import { TrackData } from '../track/TrackData';

export interface BuiltTrack {
  group: THREE.Group;
  oceanMaterial: THREE.ShaderMaterial;
  skyMaterial: THREE.ShaderMaterial;
  startLightMeshes: THREE.Mesh[];
  chevronMaterials: THREE.MeshBasicMaterial[];
  sunDirection: THREE.Vector3;
}

function makeAsphaltTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Base warm charcoal asphalt
  ctx.fillStyle = '#2d3138';
  ctx.fillRect(0, 0, w, h);

  // Subtle asphalt grain
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const v = 38 + Math.floor(Math.random() * 24);
    ctx.fillStyle = `rgba(${v + 4}, ${v + 4}, ${v + 8}, 0.25)`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Two dark racing grooves (left and right lanes)
  const drawGroove = (cx: number) => {
    const g = ctx.createLinearGradient(cx - 58, 0, cx + 58, 0);
    g.addColorStop(0, 'rgba(18, 20, 24, 0)');
    g.addColorStop(0.5, 'rgba(16, 18, 22, 0.42)');
    g.addColorStop(1, 'rgba(18, 20, 24, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(cx - 58, 0, 116, h);
  };
  drawGroove(w * 0.3);
  drawGroove(w * 0.7);

  // Outer warm cream edge lines
  ctx.fillStyle = '#f2ead7';
  ctx.fillRect(18, 0, 9, h);
  ctx.fillRect(w - 27, 0, 9, h);

  // Subtle amber dashed centerline
  ctx.fillStyle = '#f0bc4d';
  for (let y = 0; y < h; y += 128) {
    ctx.fillRect(w / 2 - 4, y + 18, 8, 66);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeCurbTexture(): THREE.CanvasTexture {
  const w = 128;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#f5ecd8';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#d44834';
  ctx.fillRect(0, 0, w, h / 2);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeStartLineTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const cols = 16;
  const rows = 4;
  const cw = canvas.width / cols;
  const ch = canvas.height / rows;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? '#f6f1e4' : '#181a1f';
      ctx.fillRect(x * cw, y * ch, cw, ch);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeGantryBannerTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 1024, 0);
  g.addColorStop(0, '#141720');
  g.addColorStop(0.5, '#252936');
  g.addColorStop(1, '#141720');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 160);

  ctx.fillStyle = '#f4b41a';
  ctx.fillRect(0, 0, 1024, 12);
  ctx.fillRect(0, 148, 1024, 12);

  ctx.fillStyle = '#fff5dc';
  ctx.font = 'italic 900 56px "Barlow Condensed", "Arial Narrow", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SOLARIS R4  •  SOLSTICE BAY', 512, 82);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function buildSkyDome(sunDir: THREE.Vector3): { mesh: THREE.Mesh; material: THREE.ShaderMaterial } {
  const geo = new THREE.SphereGeometry(2200, 48, 32);
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uSunDir: { value: sunDir.clone().normalize() },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      uniform float uTime;
      varying vec3 vWorldDir;

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y, -0.2, 1.0);

        // Luxurious R4 golden-hour palette
        vec3 zenith   = vec3(0.11, 0.17, 0.34); // deep coastal indigo
        vec3 midSky   = vec3(0.46, 0.30, 0.44); // warm dusk mauve
        vec3 lowerSky = vec3(0.95, 0.56, 0.34); // coral peach
        vec3 horizon  = vec3(1.00, 0.80, 0.52); // golden amber haze

        vec3 col = mix(horizon, lowerSky, smoothstep(0.0, 0.14, h));
        col = mix(col, midSky, smoothstep(0.12, 0.40, h));
        col = mix(col, zenith, smoothstep(0.36, 0.88, h));

        // Sun glow & crisp disc
        float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
        col += vec3(1.0, 0.62, 0.30) * pow(sunDot, 7.0) * 0.55;
        col += vec3(1.0, 0.85, 0.55) * pow(sunDot, 64.0) * 0.9;
        float sunDisc = smoothstep(0.9986, 0.9993, sunDot);
        col = mix(col, vec3(1.0, 0.97, 0.86) * 1.4, sunDisc);

        // Soft drifting stylized cloud ribbons near horizon
        float cloudBand = smoothstep(0.04, 0.18, h) * (1.0 - smoothstep(0.22, 0.46, h));
        float wave1 = sin(dir.x * 11.0 + uTime * 0.015 + dir.z * 5.0) * 0.5 + 0.5;
        float wave2 = sin(dir.z * 17.0 - dir.x * 7.0 + uTime * 0.01) * 0.5 + 0.5;
        float clouds = smoothstep(0.56, 0.85, wave1 * wave2) * cloudBand;
        vec3 cloudCol = mix(vec3(0.98, 0.72, 0.56), vec3(1.0, 0.89, 0.68), pow(sunDot, 3.0));
        col = mix(col, cloudCol, clouds * 0.38);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, material);
  return { mesh, material };
}

function buildOcean(sunDir: THREE.Vector3): { mesh: THREE.Mesh; material: THREE.ShaderMaterial } {
  const geo = new THREE.PlaneGeometry(4200, 4200, 64, 64);
  geo.rotateX(-Math.PI / 2);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: sunDir.clone().normalize() },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying float vWave;
      void main() {
        vec3 p = position;
        float w = sin(p.x * 0.028 + uTime * 1.0) * 0.28 + cos(p.z * 0.022 - uTime * 0.75) * 0.22;
        p.y += w;
        vWave = w;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      varying vec3 vWorldPos;
      varying float vWave;

      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float dist = length(cameraPosition.xz - vWorldPos.xz);

        // Smooth distance-attenuated coastal wave ripples (no grazing-angle moire banding)
        float atten = exp(-dist * 0.0022);
        float rx = (sin(vWorldPos.x * 0.055 + uTime * 1.15 + vWorldPos.z * 0.032) * 0.045
                  + sin(vWorldPos.z * 0.095 - uTime * 0.85) * 0.025) * atten;
        float rz = (cos(vWorldPos.z * 0.062 - uTime * 0.95 + vWorldPos.x * 0.028) * 0.045
                  + cos(vWorldPos.x * 0.088 + uTime * 0.7) * 0.022) * atten;
        vec3 N = normalize(vec3(rx, 1.0, rz));

        // Coastal deep azure to turquoise reflection
        float fresnel = pow(1.0 - max(dot(N, viewDir), 0.0), 3.0);
        vec3 deepCol = vec3(0.05, 0.22, 0.37);
        vec3 shallowCol = vec3(0.11, 0.43, 0.54);
        vec3 skyRefl = vec3(0.95, 0.64, 0.44);

        vec3 col = mix(deepCol, shallowCol, clamp(vWave + 0.5, 0.0, 1.0) * 0.5);
        col = mix(col, skyRefl, fresnel * 0.58);

        // Soft golden sun-path shimmer across the bay
        vec3 H = normalize(normalize(uSunDir) + viewDir);
        float spec = pow(max(dot(N, H), 0.0), 96.0);
        float softSpec = pow(max(dot(N, H), 0.0), 16.0);
        col += vec3(1.0, 0.84, 0.52) * spec * 1.4;
        col += vec3(1.0, 0.62, 0.34) * softSpec * 0.26;

        // Golden horizon fog blend
        float fogAmt = smoothstep(420.0, 1850.0, dist);
        col = mix(col, vec3(0.96, 0.72, 0.48), fogAmt);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(220, 0, 0);
  return { mesh, material };
}

function buildRibbonGeometry(
  track: TrackData,
  offsetLeft: number,
  offsetRight: number,
  yOffsetLeft: number,
  yOffsetRight: number,
  uvRepeatT: number,
  startIdx = 0,
  endIdx?: number,
  closed = true
): THREE.BufferGeometry {
  const n = track.sampleCount;
  const eIdx = endIdx ?? n;
  const count = closed ? n + 1 : eIdx - startIdx + 1;

  const positions = new Float32Array(count * 2 * 3);
  const normals = new Float32Array(count * 2 * 3);
  const uvs = new Float32Array(count * 2 * 2);
  const indices: number[] = [];

  for (let k = 0; k < count; k++) {
    const i = (startIdx + k) % n;
    const smp = track.samples[i];
    const pL = smp.pos
      .clone()
      .addScaledVector(smp.bankRight, offsetLeft)
      .addScaledVector(smp.up, yOffsetLeft);
    const pR = smp.pos
      .clone()
      .addScaledVector(smp.bankRight, offsetRight)
      .addScaledVector(smp.up, yOffsetRight);

    const vi = k * 2;
    positions[vi * 3 + 0] = pL.x;
    positions[vi * 3 + 1] = pL.y;
    positions[vi * 3 + 2] = pL.z;
    positions[(vi + 1) * 3 + 0] = pR.x;
    positions[(vi + 1) * 3 + 1] = pR.y;
    positions[(vi + 1) * 3 + 2] = pR.z;

    normals[vi * 3 + 0] = smp.up.x;
    normals[vi * 3 + 1] = smp.up.y;
    normals[vi * 3 + 2] = smp.up.z;
    normals[(vi + 1) * 3 + 0] = smp.up.x;
    normals[(vi + 1) * 3 + 1] = smp.up.y;
    normals[(vi + 1) * 3 + 2] = smp.up.z;

    const vCoord = (k / n) * uvRepeatT;
    uvs[vi * 2 + 0] = 0;
    uvs[vi * 2 + 1] = vCoord;
    uvs[(vi + 1) * 2 + 0] = 1;
    uvs[(vi + 1) * 2 + 1] = vCoord;

    if (k < count - 1) {
      const a = vi;
      const b = vi + 1;
      const c = vi + 2;
      const d = vi + 3;
      // Right-handed CCW facing +up: (b - a) x (c - a) = right x forward = +up
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildSkirtGeometry(track: TrackData, side: -1 | 1, edgeOffset: number, dropY: number, flareOut: number): THREE.BufferGeometry {
  const n = track.sampleCount;
  const count = n + 1;
  const positions = new Float32Array(count * 2 * 3);
  const indices: number[] = [];

  for (let k = 0; k < count; k++) {
    const i = k % n;
    const smp = track.samples[i];
    const top = smp.pos
      .clone()
      .addScaledVector(smp.bankRight, side * edgeOffset)
      .addScaledVector(smp.up, -0.15);
    const bot = top.clone();
    bot.x += smp.right.x * side * flareOut;
    bot.z += smp.right.z * side * flareOut;
    bot.y = Math.min(bot.y - 2, dropY);

    const vi = k * 2;
    positions[vi * 3 + 0] = top.x;
    positions[vi * 3 + 1] = top.y;
    positions[vi * 3 + 2] = top.z;
    positions[(vi + 1) * 3 + 0] = bot.x;
    positions[(vi + 1) * 3 + 1] = bot.y;
    positions[(vi + 1) * 3 + 2] = bot.z;

    if (k < count - 1) {
      const a = vi;
      const b = vi + 1;
      const c = vi + 2;
      const d = vi + 3;
      if (side === 1) {
        indices.push(a, c, b, b, c, d);
      } else {
        indices.push(a, b, c, b, d, c);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildGuardrailGeometry(track: TrackData, side: -1 | 1, edgeOffset: number): THREE.BufferGeometry {
  const n = track.sampleCount;
  const count = n + 1;
  const positions = new Float32Array(count * 2 * 3);
  const indices: number[] = [];

  for (let k = 0; k < count; k++) {
    const i = k % n;
    const smp = track.samples[i];
    const base = smp.pos
      .clone()
      .addScaledVector(smp.bankRight, side * edgeOffset);
    const low = base.clone().addScaledVector(smp.up, 0.35);
    const high = base.clone().addScaledVector(smp.up, 1.05);

    const vi = k * 2;
    positions[vi * 3 + 0] = low.x;
    positions[vi * 3 + 1] = low.y;
    positions[vi * 3 + 2] = low.z;
    positions[(vi + 1) * 3 + 0] = high.x;
    positions[(vi + 1) * 3 + 1] = high.y;
    positions[(vi + 1) * 3 + 2] = high.z;

    if (k < count - 1) {
      const a = vi;
      const b = vi + 1;
      const c = vi + 2;
      const d = vi + 3;
      // Right-handed CCW facing +up: (b - a) x (c - a) = right x forward = +up
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildTunnelArch(track: TrackData): THREE.Group {
  const g = new THREE.Group();
  const n = track.sampleCount;
  const startIdx = Math.floor(track.tunnelRange[0] * n);
  const endIdx = Math.floor(track.tunnelRange[1] * n);
  const ringSegs = 12;
  const radius = track.halfWidth + 2.4;

  const positions: number[] = [];
  const indices: number[] = [];
  const step = 2;

  let ringCount = 0;
  for (let i = startIdx; i <= endIdx; i += step) {
    const smp = track.samples[i % n];
    for (let j = 0; j <= ringSegs; j++) {
      const theta = (j / ringSegs) * Math.PI; // 0 (right) -> PI (left)
      const cx = Math.cos(theta) * radius;
      const cy = Math.sin(theta) * (radius * 0.88);
      const pt = smp.pos
        .clone()
        .addScaledVector(smp.bankRight, cx)
        .addScaledVector(smp.up, cy - 0.5);
      positions.push(pt.x, pt.y, pt.z);
    }
    ringCount++;
  }

  const stride = ringSegs + 1;
  for (let r = 0; r < ringCount - 1; r++) {
    for (let j = 0; j < ringSegs; j++) {
      const a = r * stride + j;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const shellGeo = new THREE.BufferGeometry();
  shellGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  shellGeo.setIndex(indices);
  shellGeo.computeVertexNormals();

  const shellMat = new THREE.MeshStandardMaterial({
    color: 0x3b3532,
    roughness: 0.9,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });
  const shell = new THREE.Mesh(shellGeo, shellMat);
  shell.receiveShadow = true;
  g.add(shell);

  // Exterior rock cap / headland hill covering the tunnel
  const capMat = new THREE.MeshStandardMaterial({
    color: 0x9c7b60,
    roughness: 0.95,
    flatShading: true,
  });
  const midIdx = Math.floor((startIdx + endIdx) / 2) % n;
  const midSmp = track.samples[midIdx];
  const rockGeo = new THREE.DodecahedronGeometry(38, 1);
  rockGeo.scale(1.6, 0.72, 2.2);
  const rock = new THREE.Mesh(rockGeo, capMat);
  rock.position.copy(midSmp.pos).add(new THREE.Vector3(0, 14, 0));
  rock.lookAt(midSmp.pos.clone().add(midSmp.tangent).add(new THREE.Vector3(0, 14, 0)));
  g.add(rock);

  // Warm sodium ceiling strip lights inside the tunnel
  const lightBarGeo = new THREE.BoxGeometry(5.5, 0.35, 1.4);
  const lightBarMat = new THREE.MeshBasicMaterial({ color: 0xffc873 });
  for (let i = startIdx + 3; i < endIdx - 2; i += 6) {
    const smp = track.samples[i % n];
    const bar = new THREE.Mesh(lightBarGeo, lightBarMat);
    bar.position.copy(smp.pos).addScaledVector(smp.up, radius * 0.80);
    const lookTarget = bar.position.clone().add(smp.tangent);
    bar.lookAt(lookTarget);
    g.add(bar);
  }

  // Portal arches at entry & exit (right-handed basis: right x up = -tangent)
  const portalMat = new THREE.MeshStandardMaterial({ color: 0xe6dbc8, roughness: 0.7 });
  for (const idx of [startIdx, endIdx]) {
    const smp = track.samples[idx % n];
    const portal = new THREE.Mesh(new THREE.TorusGeometry(radius, 1.35, 8, 18, Math.PI), portalMat);
    portal.position.copy(smp.pos).addScaledVector(smp.up, -0.4);
    const m = new THREE.Matrix4().makeBasis(smp.bankRight, smp.up, smp.tangent.clone().negate());
    portal.quaternion.setFromRotationMatrix(m);
    g.add(portal);
  }

  return g;
}

function buildSuspensionBridge(track: TrackData): THREE.Group {
  const g = new THREE.Group();
  const n = track.sampleCount;
  const startIdx = Math.floor(track.bridgeRange[0] * n);
  const endIdx = Math.floor(track.bridgeRange[1] * n);
  const ivoryMat = new THREE.MeshStandardMaterial({ color: 0xf4ede0, roughness: 0.45, metalness: 0.15 });
  const cableMat = new THREE.MeshStandardMaterial({ color: 0xd9a750, roughness: 0.4, metalness: 0.65 });

  const towerIdxs = [
    Math.floor(THREE.MathUtils.lerp(startIdx, endIdx, 0.25)),
    Math.floor(THREE.MathUtils.lerp(startIdx, endIdx, 0.75)),
  ];

  const halfSpan = track.halfWidth + 2.2;
  const towerH = 34;

  const towerTopLeft: THREE.Vector3[] = [];
  const towerTopRight: THREE.Vector3[] = [];

  for (const idx of towerIdxs) {
    const smp = track.samples[idx % n];
    const basis = new THREE.Matrix4().makeBasis(smp.bankRight, new THREE.Vector3(0, 1, 0), smp.tangent.clone().negate());
    const q = new THREE.Quaternion().setFromRotationMatrix(basis);

    for (const side of [-1, 1] as const) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(2.1, towerH + smp.pos.y, 2.8), ivoryMat);
      const basePos = smp.pos.clone().addScaledVector(smp.bankRight, side * halfSpan);
      pillar.position.set(basePos.x, (basePos.y + towerH) * 0.5 - smp.pos.y * 0.5 + 0, basePos.z);
      pillar.position.y = (basePos.y + towerH) / 2;
      pillar.quaternion.copy(q);
      pillar.castShadow = true;
      g.add(pillar);

      const top = basePos.clone();
      top.y = basePos.y + towerH - 2;
      if (side === -1) towerTopLeft.push(top);
      else towerTopRight.push(top);
    }

    // Upper crossbar
    const cross = new THREE.Mesh(new THREE.BoxGeometry(halfSpan * 2 + 2.4, 2.2, 2.4), ivoryMat);
    cross.position.copy(smp.pos);
    cross.position.y += towerH - 4;
    cross.quaternion.copy(q);
    g.add(cross);

    const midCross = new THREE.Mesh(new THREE.BoxGeometry(halfSpan * 2 + 2.0, 1.5, 1.8), ivoryMat);
    midCross.position.copy(smp.pos);
    midCross.position.y += towerH * 0.55;
    midCross.quaternion.copy(q);
    g.add(midCross);
  }

  // Main catenary cables & vertical suspenders on both sides
  const anchorStart = track.samples[startIdx % n];
  const anchorEnd = track.samples[endIdx % n];

  for (const side of [-1, 1] as const) {
    const tops = side === -1 ? towerTopLeft : towerTopRight;
    const pts = [
      anchorStart.pos.clone().addScaledVector(anchorStart.bankRight, side * halfSpan).add(new THREE.Vector3(0, 2, 0)),
      tops[0].clone(),
      new THREE.Vector3().addVectors(tops[0], tops[1]).multiplyScalar(0.5).add(new THREE.Vector3(0, -14, 0)),
      tops[1].clone(),
      anchorEnd.pos.clone().addScaledVector(anchorEnd.bankRight, side * halfSpan).add(new THREE.Vector3(0, 2, 0)),
    ];
    const cableCurve = new THREE.CatmullRomCurve3(pts);
    const cableGeo = new THREE.TubeGeometry(cableCurve, 44, 0.36, 6, false);
    g.add(new THREE.Mesh(cableGeo, cableMat));

    // Suspenders
    for (let t = 0.08; t <= 0.92; t += 0.055) {
      const cp = cableCurve.getPointAt(t);
      const trackIdx = Math.floor(THREE.MathUtils.lerp(startIdx, endIdx, t)) % n;
      const smp = track.samples[trackIdx];
      const deckPt = smp.pos.clone().addScaledVector(smp.bankRight, side * halfSpan);
      const h = Math.max(0.5, cp.y - deckPt.y);
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, h, 5), cableMat);
      rod.position.set(deckPt.x, deckPt.y + h * 0.5, deckPt.z);
      g.add(rod);
    }
  }

  return g;
}

function buildStartGantry(track: TrackData): { group: THREE.Group; lightMeshes: THREE.Mesh[] } {
  const g = new THREE.Group();
  const smp = track.samples[0];
  // Right-handed basis: local +X = right, +Y = up, +Z = -tangent (faces approaching drivers!)
  const basis = new THREE.Matrix4().makeBasis(smp.bankRight, smp.up, smp.tangent.clone().negate());
  const q = new THREE.Quaternion().setFromRotationMatrix(basis);

  const root = new THREE.Group();
  root.position.copy(smp.pos);
  root.quaternion.copy(q);

  // Checkered start/finish line on road
  const lineMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(track.roadWidth - 0.8, 4.4),
    new THREE.MeshStandardMaterial({ map: makeStartLineTexture(), roughness: 0.72 })
  );
  lineMesh.rotation.x = -Math.PI / 2;
  lineMesh.position.y = 0.08;
  root.add(lineMesh);

  // Steel/gold pillars
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0x1d222c, roughness: 0.4, metalness: 0.55 });
  const half = track.halfWidth + 2.4;
  for (const s of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(1.4, 11.5, 1.8), pillarMat);
    p.position.set(s * half, 5.75, 0);
    p.castShadow = true;
    root.add(p);
  }

  // Overhead banner box (wide enough for crisp unclipped text)
  const banner = new THREE.Mesh(
    new THREE.BoxGeometry(half * 2 + 2.2, 2.9, 1.3),
    [
      pillarMat,
      pillarMat,
      pillarMat,
      pillarMat,
      new THREE.MeshBasicMaterial({ map: makeGantryBannerTexture() }),
      new THREE.MeshBasicMaterial({ map: makeGantryBannerTexture() }),
    ]
  );
  banner.position.set(0, 10.6, 0);
  banner.castShadow = true;
  root.add(banner);

  // 5 Race start signal lights facing approaching drivers (+Z)
  const lightMeshes: THREE.Mesh[] = [];
  const pod = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.1, 1.7), new THREE.MeshStandardMaterial({ color: 0x111318, roughness: 0.5 }));
  pod.position.set(0, 8.65, 0);
  root.add(pod);

  for (let i = 0; i < 5; i++) {
    const lm = new THREE.Mesh(
      new THREE.CircleGeometry(0.38, 14),
      new THREE.MeshBasicMaterial({ color: 0x2b2422 })
    );
    lm.position.set((i - 2) * 1.25, 8.65, 0.88);
    root.add(lm);
    lightMeshes.push(lm);
  }

  // Stylish low-poly Grandstand set cleanly back on the left terrace with solid foundation
  const standMat = new THREE.MeshStandardMaterial({ color: 0xf4ece0, roughness: 0.65 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x202836, roughness: 0.4, metalness: 0.35 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x5582a8, roughness: 0.15, metalness: 0.65 });
  const stand = new THREE.Group();
  stand.position.set(-half - 15.5, 0, 12);
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(20, 12, 62), new THREE.MeshStandardMaterial({ color: 0xb9aa96, roughness: 0.9 }));
  plinth.position.set(0, -6, 0);
  stand.add(plinth);
  const base = new THREE.Mesh(new THREE.BoxGeometry(14, 9, 54), standMat);
  base.position.y = 4.5;
  base.castShadow = true;
  base.receiveShadow = true;
  stand.add(base);
  const steps = new THREE.Mesh(new THREE.BoxGeometry(5.5, 5.5, 52), new THREE.MeshStandardMaterial({ color: 0xd94834, roughness: 0.8 }));
  steps.position.set(7.2, 2.75, 0);
  stand.add(steps);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(1.2, 3.2, 48), glassMat);
  glass.position.set(6.8, 7.2, 0);
  stand.add(glass);
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(17, 0.9, 58), roofMat);
  canopy.position.set(2.2, 11.4, 0);
  canopy.castShadow = true;
  stand.add(canopy);
  root.add(stand);

  g.add(root);
  return { group: g, lightMeshes };
}

function buildScenery(track: TrackData): { group: THREE.Group; chevronMaterials: THREE.MeshBasicMaterial[] } {
  const g = new THREE.Group();
  const dummy = new THREE.Object3D();

  // --- Stylized Low-Poly Palm Trees anchored on stone coastal planters right beside the curb ---
  const palmPositions: { pos: THREE.Vector3; rot: number; scale: number }[] = [];
  for (let i = 0; i < track.sampleCount; i += 10) {
    // Keep clear margin around the start/finish gantry pillars
    if (i < 20 || i > track.sampleCount - 20) continue;
    const smp = track.samples[i];
    if (smp.zone !== 'normal') continue;
    const u = smp.u;
    const bothSides = u < 0.22 || u > 0.89;
    const sides = bothSides ? [-1, 1] : [i % 20 === 0 ? -1 : 1];
    for (const side of sides) {
      const dist = track.halfWidth + track.shoulderWidth + 1.55;
      const p = smp.pos
        .clone()
        .addScaledVector(smp.bankRight, side * dist);
      palmPositions.push({
        pos: new THREE.Vector3(p.x, p.y - 0.1, p.z),
        rot: (i * 1.7 + side) % (Math.PI * 2),
        scale: 0.86 + ((i * 13) % 10) * 0.04,
      });
    }
  }

  // Stone planter base reaching solidly down so zero palm trunks ever float over ocean!
  const planterGeo = new THREE.CylinderGeometry(1.15, 1.55, 16, 7);
  planterGeo.translate(0, -8.0, 0);
  const planterMat = new THREE.MeshStandardMaterial({ color: 0xbcae99, roughness: 0.9, flatShading: true });
  const planters = new THREE.InstancedMesh(planterGeo, planterMat, palmPositions.length);

  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.36, 9.0, 6);
  trunkGeo.translate(0, 4.5, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7c5a43, roughness: 0.9, flatShading: true });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, palmPositions.length);
  trunks.castShadow = true;

  // Multi-blade radiating palm canopy (6 drooping fronds merged cleanly!)
  const frondShape = new THREE.BoxGeometry(0.95, 0.14, 3.8);
  const frondMat = new THREE.MeshStandardMaterial({ color: 0x2f754a, roughness: 0.8, flatShading: true });
  const frondCount = palmPositions.length * 6;
  const fronds = new THREE.InstancedMesh(frondShape, frondMat, frondCount);
  fronds.castShadow = true;

  const frondObj = new THREE.Object3D();
  palmPositions.forEach((p, idx) => {
    dummy.position.copy(p.pos);
    dummy.rotation.set(0, p.rot, 0);
    dummy.scale.set(p.scale, 1, p.scale);
    dummy.updateMatrix();
    planters.setMatrixAt(idx, dummy.matrix);

    dummy.scale.setScalar(p.scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(idx, dummy.matrix);

    const crownY = p.pos.y + 8.9 * p.scale;
    for (let f = 0; f < 6; f++) {
      const ang = p.rot + (f / 6) * Math.PI * 2;
      const rad = 1.65 * p.scale;
      frondObj.position.set(p.pos.x + Math.sin(ang) * rad, crownY - 0.15 * p.scale, p.pos.z + Math.cos(ang) * rad);
      frondObj.rotation.set(0.32, ang, 0);
      frondObj.scale.set(p.scale, p.scale, p.scale);
      frondObj.updateMatrix();
      fronds.setMatrixAt(idx * 6 + f, frondObj.matrix);
    }
  });
  g.add(planters, trunks, fronds);

  // --- Coastal Cliff Rock shelves placed safely away from road ---
  const cliffCoords: [number, number, number, number][] = [
    [130, 14, -145, 2.0],
    [152, 16, -110, 1.8],
    [182, 20, -45, 2.0],
    [140, 18, 60, 2.1],
    [190, 20, 130, 2.0],
    [235, 18, 220, 2.2],
    [325, 18, 235, 1.7],
    [-110, 14, -120, 2.1],
    [-98, 16, -210, 1.9],
    [60, 10, -210, 1.6],
  ];
  const cliffRockMat = new THREE.MeshStandardMaterial({ color: 0xa48063, roughness: 0.95, flatShading: true });
  for (const [cx, cy, cz, sc] of cliffCoords) {
    const mound = new THREE.Mesh(new THREE.DodecahedronGeometry(20 * sc, 1), cliffRockMat);
    mound.scale.set(1.25, 0.58, 1.25);
    mound.position.set(cx, cy - 10, cz);
    mound.receiveShadow = true;
    g.add(mound);
  }

  // --- Stylized Mediterranean Villas with deep solid cliff foundations ---
  const villaCoords: { x: number; y: number; z: number; ry: number; w: number; h: number; d: number; col: number }[] = [
    { x: -64, y: 12, z: -70, ry: 0.1, w: 18, h: 16, d: 28, col: 0xf6ece0 },
    { x: -68, y: 14, z: -135, ry: -0.05, w: 20, h: 22, d: 24, col: 0xf2dfd0 },
    { x: -66, y: 13, z: -200, ry: 0.3, w: 16, h: 14, d: 22, col: 0xf7efe4 },
    { x: 145, y: 20, z: -210, ry: 0.9, w: 20, h: 18, d: 26, col: 0xf5eadc },
    { x: 202, y: 26, z: -145, ry: 0.4, w: 22, h: 20, d: 30, col: 0xf0d8c4 },
    { x: 188, y: 28, z: -28, ry: -0.3, w: 18, h: 24, d: 22, col: 0xf8f0e6 },
    { x: 325, y: 26, z: 188, ry: 1.2, w: 20, h: 18, d: 24, col: 0xf2e3d0 },
    { x: 290, y: 20, z: 270, ry: 0.6, w: 18, h: 15, d: 24, col: 0xf7eee2 },
  ];
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xc25d42, roughness: 0.85, flatShading: true });
  const winMat = new THREE.MeshBasicMaterial({ color: 0xffd28a }); // warm sunset-lit windows
  const plinthMat = new THREE.MeshStandardMaterial({ color: 0x9b8268, roughness: 0.95, flatShading: true });
  for (const v of villaCoords) {
    const vg = new THREE.Group();
    vg.position.set(v.x, v.y, v.z);
    vg.rotation.y = v.ry;
    // Deep foundation plinth anchoring villa solidly down into water/cliff
    const fHeight = v.y + 4;
    const foundation = new THREE.Mesh(new THREE.BoxGeometry(v.w + 4, fHeight, v.d + 4), plinthMat);
    foundation.position.y = -fHeight * 0.5 + 0.5;
    vg.add(foundation);
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(v.w, v.h, v.d),
      new THREE.MeshStandardMaterial({ color: v.col, roughness: 0.8, flatShading: true })
    );
    body.position.y = v.h * 0.5;
    body.castShadow = true;
    vg.add(body);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(v.w + 1.6, 2.2, v.d + 1.6), roofMat);
    roof.position.y = v.h + 1.1;
    vg.add(roof);
    for (let fy = 3.6; fy < v.h - 2; fy += 4.5) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(v.w + 0.3, 1.3, v.d * 0.72), winMat);
      strip.position.y = fy;
      vg.add(strip);
    }
    g.add(vg);
  }

  // --- Iconic Coastal Lighthouse on the outer eastern headland ---
  const lh = new THREE.Group();
  lh.position.set(165, 2, 165);
  const island = new THREE.Mesh(new THREE.ConeGeometry(46, 18, 9), cliffRockMat);
  island.position.y = 4;
  lh.add(island);
  const tower = new THREE.Mesh(
    new THREE.CylinderGeometry(2.6, 4.4, 34, 10),
    new THREE.MeshStandardMaterial({ color: 0xf6efe4, roughness: 0.65 })
  );
  tower.position.y = 28;
  lh.add(tower);
  const stripe = new THREE.Mesh(
    new THREE.CylinderGeometry(3.2, 3.6, 7, 10),
    new THREE.MeshStandardMaterial({ color: 0xd44834, roughness: 0.6 })
  );
  stripe.position.y = 33;
  lh.add(stripe);
  const lantern = new THREE.Mesh(
    new THREE.CylinderGeometry(2.2, 2.2, 3.5, 8),
    new THREE.MeshBasicMaterial({ color: 0xffe49a })
  );
  lantern.position.y = 46.5;
  lh.add(lantern);
  const cap = new THREE.Mesh(
    new THREE.ConeGeometry(3.1, 3.2, 8),
    new THREE.MeshStandardMaterial({ color: 0x1e2530, roughness: 0.5 })
  );
  cap.position.y = 49.8;
  lh.add(cap);
  g.add(lh);

  // --- Distant Horizon Coastal Islands for depth & grandeur ---
  const islandMat = new THREE.MeshStandardMaterial({ color: 0x6b5b6b, roughness: 1, flatShading: true });
  const distant: [number, number, number, number, number][] = [
    [950, 0, -680, 260, 140],
    [1180, 0, 120, 320, 160],
    [920, 0, 820, 240, 110],
    [-860, 0, -520, 340, 180],
    [-820, 0, 620, 280, 130],
  ];
  for (const [x, y, z, r, h] of distant) {
    const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 8), islandMat);
    m.scale.set(1.4, 1, 0.9);
    m.position.set(x, y + h * 0.3, z);
    g.add(m);
  }

  // --- Sandy Beach strip tucked gracefully beside the start/finish promenade ---
  const beachGeo = new THREE.CylinderGeometry(110, 128, 3, 24);
  beachGeo.scale(0.55, 1, 1.9);
  const beachMat = new THREE.MeshStandardMaterial({ color: 0xe6c38d, roughness: 0.95 });
  const beach = new THREE.Mesh(beachGeo, beachMat);
  beach.position.set(58, -0.4, -30);
  beach.receiveShadow = true;
  g.add(beach);

  // --- Warm Boulevard Streetlights along track ---
  const polePositions: THREE.Matrix4[] = [];
  const lampPositions: THREE.Matrix4[] = [];
  for (let i = 0; i < track.sampleCount; i += 14) {
    const smp = track.samples[i];
    if (smp.zone === 'tunnel') continue;
    const side = (i / 14) % 2 === 0 ? 1 : -1;
    const base = smp.pos.clone().addScaledVector(smp.bankRight, side * (track.halfWidth + 2.3));
    dummy.position.copy(base).add(new THREE.Vector3(0, 4.2, 0));
    dummy.rotation.set(0, Math.atan2(smp.tangent.x, smp.tangent.z), 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    polePositions.push(dummy.matrix.clone());

    dummy.position.copy(base).add(new THREE.Vector3(0, 8.3, 0)).addScaledVector(smp.right, -side * 1.4);
    dummy.updateMatrix();
    lampPositions.push(dummy.matrix.clone());
  }
  const poleMesh = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.14, 0.2, 8.4, 5),
    new THREE.MeshStandardMaterial({ color: 0x262b36, roughness: 0.5, metalness: 0.6 }),
    polePositions.length
  );
  const lampMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1.1, 0.28, 0.55),
    new THREE.MeshBasicMaterial({ color: 0xffd584 }),
    lampPositions.length
  );
  polePositions.forEach((m, i) => poleMesh.setMatrixAt(i, m));
  lampPositions.forEach((m, i) => lampMesh.setMatrixAt(i, m));
  g.add(poleMesh, lampMesh);

  // --- Amber Corner Chevron Boards on outer edge of high-curvature turns ---
  const chevronMaterials: THREE.MeshBasicMaterial[] = [];
  const chevCanvas = document.createElement('canvas');
  chevCanvas.width = 128;
  chevCanvas.height = 128;
  const ctx = chevCanvas.getContext('2d')!;
  ctx.fillStyle = '#181a20';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#ffbe3d';
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.moveTo(34, 20);
  ctx.lineTo(94, 64);
  ctx.lineTo(34, 108);
  ctx.stroke();
  const chevTex = new THREE.CanvasTexture(chevCanvas);
  chevTex.colorSpace = THREE.SRGBColorSpace;
  const chevMat = new THREE.MeshBasicMaterial({ map: chevTex, side: THREE.DoubleSide });
  chevronMaterials.push(chevMat);
  const chevGeo = new THREE.PlaneGeometry(2.6, 2.2);
  const chevPostGeo = new THREE.CylinderGeometry(0.11, 0.13, 3.2, 6);
  const chevPostMat = new THREE.MeshStandardMaterial({ color: 0x22262f, roughness: 0.5, metalness: 0.5 });

  for (let i = 0; i < track.sampleCount; i += 7) {
    const smp = track.samples[i];
    if (Math.abs(smp.curvature) < 0.0082 || smp.zone === 'tunnel') continue;
    const outerSide = smp.curvature > 0 ? -1 : 1;
    const p = smp.pos
      .clone()
      .addScaledVector(smp.bankRight, outerSide * (track.halfWidth + track.shoulderWidth + 0.55))
      .addScaledVector(smp.up, 2.35);
    const board = new THREE.Mesh(chevGeo, chevMat);
    board.position.copy(p);
    board.lookAt(p.clone().addScaledVector(smp.tangent, -10));
    if (outerSide === 1) board.rotateZ(Math.PI);
    g.add(board);

    // Mount post cleanly behind the sign face (+tangent) so it never cuts across the chevron arrow
    const post = new THREE.Mesh(chevPostGeo, chevPostMat);
    post.position
      .copy(p)
      .addScaledVector(smp.tangent, 0.22)
      .addScaledVector(smp.up, -1.65);
    g.add(post);
  }

  return { group: g, chevronMaterials };
}

export function buildCoastalTrack(track: TrackData): BuiltTrack {
  const group = new THREE.Group();
  const sunDirection = new THREE.Vector3(0.85, 0.24, -0.36).normalize();

  // Sky & Ocean
  const sky = buildSkyDome(sunDirection);
  const ocean = buildOcean(sunDirection);
  group.add(sky.mesh, ocean.mesh);

  // Main asphalt road surface
  const roadTex = makeAsphaltTexture();
  const roadMat = new THREE.MeshStandardMaterial({
    map: roadTex,
    roughness: 0.62,
    metalness: 0.14,
  });
  const roadGeo = buildRibbonGeometry(track, -track.halfWidth, track.halfWidth, 0, 0, 128);
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  group.add(roadMesh);

  // Alternating red/cream rumble curbs on both shoulders
  const curbMat = new THREE.MeshStandardMaterial({
    map: makeCurbTexture(),
    roughness: 0.72,
  });
  const leftCurb = new THREE.Mesh(
    buildRibbonGeometry(track, -track.halfWidth - track.shoulderWidth, -track.halfWidth, 0.02, 0.01, 210),
    curbMat
  );
  const rightCurb = new THREE.Mesh(
    buildRibbonGeometry(track, track.halfWidth, track.halfWidth + track.shoulderWidth, 0.01, 0.02, 210),
    curbMat
  );
  leftCurb.receiveShadow = true;
  rightCurb.receiveShadow = true;
  group.add(leftCurb, rightCurb);

  // Solid concrete seawall/viaduct embankment skirts reaching down to water level
  const skirtMat = new THREE.MeshStandardMaterial({
    color: 0xc2b5a3,
    roughness: 0.88,
    flatShading: true,
    side: THREE.DoubleSide,
  });
  const edge = track.halfWidth + track.shoulderWidth + 0.15;
  group.add(new THREE.Mesh(buildSkirtGeometry(track, -1, edge, -1.5, 4.2), skirtMat));
  group.add(new THREE.Mesh(buildSkirtGeometry(track, 1, edge, -1.5, 4.2), skirtMat));

  // Stylized warm chrome/ivory guardrails along outer shoulders
  const railMat = new THREE.MeshStandardMaterial({
    color: 0xeae3d4,
    roughness: 0.35,
    metalness: 0.55,
    side: THREE.DoubleSide,
  });
  group.add(new THREE.Mesh(buildGuardrailGeometry(track, -1, track.halfWidth + track.shoulderWidth + 0.08), railMat));
  group.add(new THREE.Mesh(buildGuardrailGeometry(track, 1, track.halfWidth + track.shoulderWidth + 0.08), railMat));

  // Start/finish gantry & grandstand
  const start = buildStartGantry(track);
  group.add(start.group);

  // Tunnel & Suspension bridge landmarks
  group.add(buildTunnelArch(track));
  group.add(buildSuspensionBridge(track));

  // Coastal scenery (palms, villas, cliffs, lighthouse, chevrons, streetlights)
  const scenery = buildScenery(track);
  group.add(scenery.group);

  return {
    group,
    oceanMaterial: ocean.material,
    skyMaterial: sky.material,
    startLightMeshes: start.lightMeshes,
    chevronMaterials: scenery.chevronMaterials,
    sunDirection,
  };
}
