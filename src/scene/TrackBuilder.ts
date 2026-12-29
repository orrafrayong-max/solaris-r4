import * as THREE from 'three';
import { TrackData } from '../track/TrackData';
import { TrackId } from '../../shared/protocol';

export interface TrackLighting {
  fogColor: number;
  fogDensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  sunColor: number;
  sunIntensity: number;
  fillColor: number;
  fillIntensity: number;
  exposure: number;
}

export interface BuiltTrack {
  group: THREE.Group;
  oceanMaterial: THREE.ShaderMaterial;
  skyMaterial: THREE.ShaderMaterial;
  startLightMeshes: THREE.Mesh[];
  chevronMaterials: THREE.MeshBasicMaterial[];
  sunDirection: THREE.Vector3;
  lighting: TrackLighting;
}

interface TrackVisualPalette {
  sunDir: THREE.Vector3;
  lighting: TrackLighting;
  sky: {
    zenith: [number, number, number];
    midSky: [number, number, number];
    lowerSky: [number, number, number];
    horizon: [number, number, number];
    sunGlow: [number, number, number];
    sunCore: [number, number, number];
    cloudCol: [number, number, number];
    cloudOpacity: number;
    stars: number;
  };
  ground: {
    isOcean: boolean;
    deepCol: [number, number, number];
    shallowCol: [number, number, number];
    skyRefl: [number, number, number];
    specCol: [number, number, number];
    softSpecCol: [number, number, number];
    fogCol: [number, number, number];
  };
  asphaltBase: string;
  centerLine: string;
  edgeLine: string;
  curbA: string;
  curbB: string;
  skirtColor: number;
  railColor: number;
  bannerAccent: string;
  bannerBgA: string;
  bannerBgB: string;
  bannerText: string;
  tunnelShell: number;
  tunnelLight: number;
  tunnelCap: number;
  bridgeTower: number;
  bridgeCable: number;
  lampGlow: number;
  chevronColor: string;
}

const PALETTES: Record<TrackId, TrackVisualPalette> = {
  solstice_bay: {
    sunDir: new THREE.Vector3(0.85, 0.24, -0.36).normalize(),
    lighting: {
      fogColor: 0xf4b684,
      fogDensity: 0.00072,
      hemiSky: 0xffdfb0,
      hemiGround: 0x364a6e,
      hemiIntensity: 0.95,
      sunColor: 0xffd092,
      sunIntensity: 2.35,
      fillColor: 0x88b0e0,
      fillIntensity: 0.52,
      exposure: 1.12,
    },
    sky: {
      zenith: [0.11, 0.17, 0.34],
      midSky: [0.46, 0.30, 0.44],
      lowerSky: [0.95, 0.56, 0.34],
      horizon: [1.00, 0.80, 0.52],
      sunGlow: [1.0, 0.62, 0.30],
      sunCore: [1.0, 0.85, 0.55],
      cloudCol: [0.98, 0.72, 0.56],
      cloudOpacity: 0.38,
      stars: 0.0,
    },
    ground: {
      isOcean: true,
      deepCol: [0.05, 0.22, 0.37],
      shallowCol: [0.11, 0.43, 0.54],
      skyRefl: [0.95, 0.64, 0.44],
      specCol: [1.0, 0.84, 0.52],
      softSpecCol: [1.0, 0.62, 0.34],
      fogCol: [0.96, 0.72, 0.48],
    },
    asphaltBase: '#2d3138',
    centerLine: '#f0bc4d',
    edgeLine: '#f2ead7',
    curbA: '#f5ecd8',
    curbB: '#d44834',
    skirtColor: 0xc2b5a3,
    railColor: 0xeae3d4,
    bannerAccent: '#f4b41a',
    bannerBgA: '#141720',
    bannerBgB: '#252936',
    bannerText: '#fff5dc',
    tunnelShell: 0x3b3532,
    tunnelLight: 0xffc873,
    tunnelCap: 0x9c7b60,
    bridgeTower: 0xf4ede0,
    bridgeCable: 0xd9a750,
    lampGlow: 0xffd584,
    chevronColor: '#ffbe3d',
  },
  harbor_night: {
    sunDir: new THREE.Vector3(-0.42, 0.30, -0.82).normalize(),
    lighting: {
      fogColor: 0x161d3a,
      fogDensity: 0.00088,
      hemiSky: 0x4f78c8,
      hemiGround: 0x201830,
      hemiIntensity: 1.05,
      sunColor: 0x8db8ff,
      sunIntensity: 1.45,
      fillColor: 0xff6fa8,
      fillIntensity: 0.58,
      exposure: 1.24,
    },
    sky: {
      zenith: [0.02, 0.03, 0.10],
      midSky: [0.07, 0.09, 0.24],
      lowerSky: [0.16, 0.14, 0.36],
      horizon: [0.34, 0.19, 0.38],
      sunGlow: [0.38, 0.62, 1.0],
      sunCore: [0.82, 0.92, 1.0],
      cloudCol: [0.36, 0.28, 0.52],
      cloudOpacity: 0.22,
      stars: 1.0,
    },
    ground: {
      isOcean: true,
      deepCol: [0.02, 0.05, 0.14],
      shallowCol: [0.05, 0.13, 0.28],
      skyRefl: [0.22, 0.36, 0.66],
      specCol: [0.38, 0.85, 1.0],
      softSpecCol: [1.0, 0.42, 0.66],
      fogCol: [0.09, 0.11, 0.23],
    },
    asphaltBase: '#202430',
    centerLine: '#38c8ff',
    edgeLine: '#dbe8ff',
    curbA: '#e4eefc',
    curbB: '#1f88d9',
    skirtColor: 0x353c52,
    railColor: 0xaac0df,
    bannerAccent: '#38c8ff',
    bannerBgA: '#0b1024',
    bannerBgB: '#182448',
    bannerText: '#eef7ff',
    tunnelShell: 0x1e2538,
    tunnelLight: 0x45d2ff,
    tunnelCap: 0x262f48,
    bridgeTower: 0xdce8fb,
    bridgeCable: 0x38c8ff,
    lampGlow: 0x62d9ff,
    chevronColor: '#38d0ff',
  },
  canyon_dusk: {
    sunDir: new THREE.Vector3(-0.78, 0.18, -0.58).normalize(),
    lighting: {
      fogColor: 0xc96b4d,
      fogDensity: 0.00084,
      hemiSky: 0xffa67a,
      hemiGround: 0x4d2a26,
      hemiIntensity: 0.92,
      sunColor: 0xff9a58,
      sunIntensity: 2.35,
      fillColor: 0x8a5c8a,
      fillIntensity: 0.50,
      exposure: 1.12,
    },
    sky: {
      zenith: [0.14, 0.09, 0.24],
      midSky: [0.46, 0.18, 0.30],
      lowerSky: [0.88, 0.34, 0.24],
      horizon: [1.00, 0.58, 0.34],
      sunGlow: [1.0, 0.42, 0.20],
      sunCore: [1.0, 0.78, 0.46],
      cloudCol: [0.95, 0.48, 0.38],
      cloudOpacity: 0.34,
      stars: 0.22,
    },
    ground: {
      isOcean: false,
      deepCol: [0.36, 0.16, 0.12],
      shallowCol: [0.56, 0.27, 0.19],
      skyRefl: [0.76, 0.38, 0.25],
      specCol: [0.95, 0.56, 0.34],
      softSpecCol: [0.82, 0.35, 0.24],
      fogCol: [0.79, 0.42, 0.30],
    },
    asphaltBase: '#302c2b',
    centerLine: '#ff8a48',
    edgeLine: '#f6e7d4',
    curbA: '#f5e4cd',
    curbB: '#b83f28',
    skirtColor: 0x8c4e39,
    railColor: 0xe6cdb2,
    bannerAccent: '#f06442',
    bannerBgA: '#221314',
    bannerBgB: '#3d1f1d',
    bannerText: '#ffefe0',
    tunnelShell: 0x452b24,
    tunnelLight: 0xffa652,
    tunnelCap: 0x8f4632,
    bridgeTower: 0xb9442f,
    bridgeCable: 0xf4a259,
    lampGlow: 0xffb36b,
    chevronColor: '#ff7d3b',
  },
};

function makeAsphaltTexture(pal: TrackVisualPalette): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = pal.asphaltBase;
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const v = 36 + Math.floor(Math.random() * 24);
    ctx.fillStyle = `rgba(${v + 4}, ${v + 4}, ${v + 8}, 0.24)`;
    ctx.fillRect(x, y, 2, 2);
  }

  const drawGroove = (cx: number) => {
    const g = ctx.createLinearGradient(cx - 58, 0, cx + 58, 0);
    g.addColorStop(0, 'rgba(12, 14, 18, 0)');
    g.addColorStop(0.5, 'rgba(10, 12, 16, 0.45)');
    g.addColorStop(1, 'rgba(12, 14, 18, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(cx - 58, 0, 116, h);
  };
  drawGroove(w * 0.3);
  drawGroove(w * 0.7);

  ctx.fillStyle = pal.edgeLine;
  ctx.fillRect(18, 0, 9, h);
  ctx.fillRect(w - 27, 0, 9, h);

  ctx.fillStyle = pal.centerLine;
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

function makeCurbTexture(a: string, b: string): THREE.CanvasTexture {
  const w = 128;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = a;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = b;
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

function makeGantryBannerTexture(trackName: string, pal: TrackVisualPalette): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 1024, 0);
  g.addColorStop(0, pal.bannerBgA);
  g.addColorStop(0.5, pal.bannerBgB);
  g.addColorStop(1, pal.bannerBgA);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 160);

  ctx.fillStyle = pal.bannerAccent;
  ctx.fillRect(0, 0, 1024, 12);
  ctx.fillRect(0, 148, 1024, 12);

  ctx.fillStyle = pal.bannerText;
  ctx.font = 'italic 900 54px "Barlow Condensed", "Arial Narrow", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`SOLARIS R4  •  ${trackName}`, 512, 82);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function buildSkyDome(pal: TrackVisualPalette): { mesh: THREE.Mesh; material: THREE.ShaderMaterial } {
  const geo = new THREE.SphereGeometry(2400, 48, 32);
  const s = pal.sky;
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uSunDir: { value: pal.sunDir.clone().normalize() },
      uTime: { value: 0 },
      uZenith: { value: new THREE.Vector3(...s.zenith) },
      uMidSky: { value: new THREE.Vector3(...s.midSky) },
      uLowerSky: { value: new THREE.Vector3(...s.lowerSky) },
      uHorizon: { value: new THREE.Vector3(...s.horizon) },
      uSunGlow: { value: new THREE.Vector3(...s.sunGlow) },
      uSunCore: { value: new THREE.Vector3(...s.sunCore) },
      uCloudCol: { value: new THREE.Vector3(...s.cloudCol) },
      uCloudOpacity: { value: s.cloudOpacity },
      uStars: { value: s.stars },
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
      uniform vec3 uZenith;
      uniform vec3 uMidSky;
      uniform vec3 uLowerSky;
      uniform vec3 uHorizon;
      uniform vec3 uSunGlow;
      uniform vec3 uSunCore;
      uniform vec3 uCloudCol;
      uniform float uCloudOpacity;
      uniform float uStars;
      varying vec3 vWorldDir;

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y, -0.2, 1.0);

        vec3 col = mix(uHorizon, uLowerSky, smoothstep(0.0, 0.14, h));
        col = mix(col, uMidSky, smoothstep(0.12, 0.40, h));
        col = mix(col, uZenith, smoothstep(0.36, 0.88, h));

        // Sun / Moon glow & crisp disc
        float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
        col += uSunGlow * pow(sunDot, 7.0) * 0.48;
        col += uSunCore * pow(sunDot, 64.0) * 0.85;
        float sunDisc = smoothstep(0.9986, 0.9993, sunDot);
        col = mix(col, uSunCore * 1.4, sunDisc);

        // Crisp twinkling stars for night & dusk circuits
        if (uStars > 0.01) {
          vec3 p = floor(dir * 260.0);
          float n = fract(sin(dot(p, vec3(12.9898, 78.233, 45.164))) * 43758.5453);
          float star = smoothstep(0.9955, 0.9995, n) * smoothstep(0.06, 0.45, h);
          col += vec3(0.9, 0.95, 1.0) * star * uStars * 0.85;
        }

        // Soft stylized cloud ribbons
        float cloudBand = smoothstep(0.04, 0.18, h) * (1.0 - smoothstep(0.22, 0.46, h));
        float wave1 = sin(dir.x * 11.0 + uTime * 0.015 + dir.z * 5.0) * 0.5 + 0.5;
        float wave2 = sin(dir.z * 17.0 - dir.x * 7.0 + uTime * 0.01) * 0.5 + 0.5;
        float clouds = smoothstep(0.56, 0.85, wave1 * wave2) * cloudBand;
        col = mix(col, uCloudCol, clouds * uCloudOpacity);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return { mesh: new THREE.Mesh(geo, material), material };
}

function buildGroundOrOcean(pal: TrackVisualPalette): { mesh: THREE.Mesh; material: THREE.ShaderMaterial } {
  const geo = new THREE.PlaneGeometry(4400, 4400, 64, 64);
  geo.rotateX(-Math.PI / 2);
  const g = pal.ground;
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: pal.sunDir.clone().normalize() },
      uIsOcean: { value: g.isOcean ? 1.0 : 0.0 },
      uDeep: { value: new THREE.Vector3(...g.deepCol) },
      uShallow: { value: new THREE.Vector3(...g.shallowCol) },
      uRefl: { value: new THREE.Vector3(...g.skyRefl) },
      uSpec: { value: new THREE.Vector3(...g.specCol) },
      uSoftSpec: { value: new THREE.Vector3(...g.softSpecCol) },
      uFog: { value: new THREE.Vector3(...g.fogCol) },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uIsOcean;
      varying vec3 vWorldPos;
      varying float vWave;
      void main() {
        vec3 p = position;
        float w = 0.0;
        if (uIsOcean > 0.5) {
          w = sin(p.x * 0.028 + uTime * 1.0) * 0.25 + cos(p.z * 0.022 - uTime * 0.75) * 0.20;
        } else {
          // Layered desert canyon floor undulation well below road elevation
          w = sin(p.x * 0.012) * 1.6 + cos(p.z * 0.014) * 1.4;
        }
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
      uniform float uIsOcean;
      uniform vec3 uDeep;
      uniform vec3 uShallow;
      uniform vec3 uRefl;
      uniform vec3 uSpec;
      uniform vec3 uSoftSpec;
      uniform vec3 uFog;
      varying vec3 vWorldPos;
      varying float vWave;

      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float dist = length(cameraPosition.xz - vWorldPos.xz);

        vec3 col;
        if (uIsOcean > 0.5) {
          float atten = exp(-dist * 0.0022);
          float rx = (sin(vWorldPos.x * 0.055 + uTime * 1.15 + vWorldPos.z * 0.032) * 0.045
                    + sin(vWorldPos.z * 0.095 - uTime * 0.85) * 0.025) * atten;
          float rz = (cos(vWorldPos.z * 0.062 - uTime * 0.95 + vWorldPos.x * 0.028) * 0.045
                    + cos(vWorldPos.x * 0.088 + uTime * 0.7) * 0.022) * atten;
          vec3 N = normalize(vec3(rx, 1.0, rz));
          float fresnel = pow(1.0 - max(dot(N, viewDir), 0.0), 3.0);
          col = mix(uDeep, uShallow, clamp(vWave + 0.5, 0.0, 1.0) * 0.5);
          col = mix(col, uRefl, fresnel * 0.58);
          vec3 H = normalize(normalize(uSunDir) + viewDir);
          col += uSpec * pow(max(dot(N, H), 0.0), 96.0) * 1.35;
          col += uSoftSpec * pow(max(dot(N, H), 0.0), 16.0) * 0.28;
        } else {
          // Terracotta canyon floor stratification bands
          float band = sin(vWave * 0.7 + vWorldPos.x * 0.008) * 0.5 + 0.5;
          col = mix(uDeep, uShallow, band);
          float distGlow = smoothstep(250.0, 1400.0, dist);
          col = mix(col, uRefl, distGlow * 0.28);
        }

        float fogAmt = smoothstep(400.0, 1850.0, dist);
        col = mix(col, uFog, fogAmt);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(220, pal.ground.isOcean ? 0 : 0.5, 0);
  return { mesh, material };
}

function buildRibbonGeometry(
  track: TrackData,
  offsetLeft: number,
  offsetRight: number,
  yOffsetLeft: number,
  yOffsetRight: number,
  uvRepeatT: number
): THREE.BufferGeometry {
  const n = track.sampleCount;
  const count = n + 1;
  const positions = new Float32Array(count * 2 * 3);
  const normals = new Float32Array(count * 2 * 3);
  const uvs = new Float32Array(count * 2 * 2);
  const indices: number[] = [];

  for (let k = 0; k < count; k++) {
    const i = k % n;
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
      if (side === 1) indices.push(a, c, b, b, c, d);
      else indices.push(a, b, c, b, d, c);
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
    const base = smp.pos.clone().addScaledVector(smp.bankRight, side * edgeOffset);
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
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildTunnelArch(track: TrackData, pal: TrackVisualPalette): THREE.Group {
  const g = new THREE.Group();
  const n = track.sampleCount;
  const startIdx = Math.floor(track.tunnelRange[0] * n);
  const endIdx = Math.floor(track.tunnelRange[1] * n);
  const ringSegs = 12;
  const radius = track.halfWidth + 2.5;

  const positions: number[] = [];
  const indices: number[] = [];
  const step = 2;

  let ringCount = 0;
  for (let i = startIdx; i <= endIdx; i += step) {
    const smp = track.samples[i % n];
    for (let j = 0; j <= ringSegs; j++) {
      const theta = (j / ringSegs) * Math.PI;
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

  const shell = new THREE.Mesh(
    shellGeo,
    new THREE.MeshStandardMaterial({
      color: pal.tunnelShell,
      roughness: 0.9,
      metalness: 0.08,
      side: THREE.DoubleSide,
    })
  );
  shell.receiveShadow = true;
  g.add(shell);

  // Exterior headland / mesa cap over the tunnel
  if (track.id !== 'harbor_night') {
    const capMat = new THREE.MeshStandardMaterial({ color: pal.tunnelCap, roughness: 0.95, flatShading: true });
    const midIdx = Math.floor((startIdx + endIdx) / 2) % n;
    const midSmp = track.samples[midIdx];
    const rockGeo = new THREE.DodecahedronGeometry(38, 1);
    rockGeo.scale(1.6, 0.72, 2.2);
    const rock = new THREE.Mesh(rockGeo, capMat);
    rock.position.copy(midSmp.pos).add(new THREE.Vector3(0, 14, 0));
    rock.lookAt(midSmp.pos.clone().add(midSmp.tangent).add(new THREE.Vector3(0, 14, 0)));
    g.add(rock);
  }

  // Ceiling strip lights inside the tunnel
  const lightBarGeo = new THREE.BoxGeometry(5.8, 0.36, 1.4);
  const lightBarMat = new THREE.MeshBasicMaterial({ color: pal.tunnelLight });
  for (let i = startIdx + 3; i < endIdx - 2; i += 6) {
    const smp = track.samples[i % n];
    const bar = new THREE.Mesh(lightBarGeo, lightBarMat);
    bar.position.copy(smp.pos).addScaledVector(smp.up, radius * 0.80);
    bar.lookAt(bar.position.clone().add(smp.tangent));
    g.add(bar);

    // Extra sleek neon arch ribs on Harbor Night Express
    if (track.id === 'harbor_night' && (i - startIdx) % 12 === 3) {
      const rib = new THREE.Mesh(
        new THREE.TorusGeometry(radius - 0.35, 0.22, 6, 16, Math.PI),
        new THREE.MeshBasicMaterial({ color: (i % 24 === 3) ? 0x38d2ff : 0xff5ca8 })
      );
      rib.position.copy(smp.pos).addScaledVector(smp.up, -0.35);
      const m = new THREE.Matrix4().makeBasis(smp.bankRight, smp.up, smp.tangent.clone().negate());
      rib.quaternion.setFromRotationMatrix(m);
      g.add(rib);
    }
  }

  // Portal arches at entry & exit
  const portalMat = new THREE.MeshStandardMaterial({ color: pal.bridgeTower, roughness: 0.6 });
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

function buildSuspensionBridge(track: TrackData, pal: TrackVisualPalette): THREE.Group {
  const g = new THREE.Group();
  const n = track.sampleCount;
  const startIdx = Math.floor(track.bridgeRange[0] * n);
  const endIdx = Math.floor(track.bridgeRange[1] * n);
  const towerMat = new THREE.MeshStandardMaterial({ color: pal.bridgeTower, roughness: 0.45, metalness: 0.2 });
  const cableMat = new THREE.MeshStandardMaterial({ color: pal.bridgeCable, roughness: 0.4, metalness: 0.6 });

  const towerIdxs = [
    Math.floor(THREE.MathUtils.lerp(startIdx, endIdx, 0.25)),
    Math.floor(THREE.MathUtils.lerp(startIdx, endIdx, 0.75)),
  ];

  const halfSpan = track.halfWidth + 2.2;
  const towerH = track.id === 'harbor_night' ? 42 : 34;

  const towerTopLeft: THREE.Vector3[] = [];
  const towerTopRight: THREE.Vector3[] = [];

  for (const idx of towerIdxs) {
    const smp = track.samples[idx % n];
    const basis = new THREE.Matrix4().makeBasis(smp.bankRight, new THREE.Vector3(0, 1, 0), smp.tangent.clone().negate());
    const q = new THREE.Quaternion().setFromRotationMatrix(basis);

    for (const side of [-1, 1] as const) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(2.2, towerH + smp.pos.y, 2.9), towerMat);
      const basePos = smp.pos.clone().addScaledVector(smp.bankRight, side * halfSpan);
      pillar.position.set(basePos.x, (basePos.y + towerH) / 2, basePos.z);
      pillar.quaternion.copy(q);
      pillar.castShadow = true;
      g.add(pillar);

      const top = basePos.clone();
      top.y = basePos.y + towerH - 2;
      if (side === -1) towerTopLeft.push(top);
      else towerTopRight.push(top);

      // Glowing beacon lights atop Harbor Night bridge towers
      if (track.id === 'harbor_night') {
        const beacon = new THREE.Mesh(
          new THREE.SphereGeometry(0.95, 8, 8),
          new THREE.MeshBasicMaterial({ color: 0xff5ca8 })
        );
        beacon.position.copy(top).add(new THREE.Vector3(0, 2.5, 0));
        g.add(beacon);
      }
    }

    const cross = new THREE.Mesh(new THREE.BoxGeometry(halfSpan * 2 + 2.4, 2.2, 2.4), towerMat);
    cross.position.copy(smp.pos);
    cross.position.y += towerH - 4;
    cross.quaternion.copy(q);
    g.add(cross);

    const midCross = new THREE.Mesh(new THREE.BoxGeometry(halfSpan * 2 + 2.0, 1.5, 1.8), towerMat);
    midCross.position.copy(smp.pos);
    midCross.position.y += towerH * 0.55;
    midCross.quaternion.copy(q);
    g.add(midCross);
  }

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

function buildStartGantry(track: TrackData, pal: TrackVisualPalette): { group: THREE.Group; lightMeshes: THREE.Mesh[] } {
  const g = new THREE.Group();
  const smp = track.samples[0];
  const basis = new THREE.Matrix4().makeBasis(smp.bankRight, smp.up, smp.tangent.clone().negate());
  const q = new THREE.Quaternion().setFromRotationMatrix(basis);

  const root = new THREE.Group();
  root.position.copy(smp.pos);
  root.quaternion.copy(q);

  const lineMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(track.roadWidth - 0.8, 4.4),
    new THREE.MeshStandardMaterial({ map: makeStartLineTexture(), roughness: 0.72 })
  );
  lineMesh.rotation.x = -Math.PI / 2;
  lineMesh.position.y = 0.08;
  root.add(lineMesh);

  const pillarMat = new THREE.MeshStandardMaterial({ color: 0x1d222c, roughness: 0.4, metalness: 0.55 });
  const half = track.halfWidth + 2.4;
  for (const s of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(1.4, 11.5, 1.8), pillarMat);
    p.position.set(s * half, 5.75, 0);
    p.castShadow = true;
    root.add(p);
  }

  const bannerTex = makeGantryBannerTexture(track.name, pal);
  const banner = new THREE.Mesh(
    new THREE.BoxGeometry(half * 2 + 2.2, 2.9, 1.3),
    [
      pillarMat,
      pillarMat,
      pillarMat,
      pillarMat,
      new THREE.MeshBasicMaterial({ map: bannerTex }),
      new THREE.MeshBasicMaterial({ map: bannerTex }),
    ]
  );
  banner.position.set(0, 10.6, 0);
  banner.castShadow = true;
  root.add(banner);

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

  // Grandstand set generously back on the left terrace so chase camera never clips it
  const standMat = new THREE.MeshStandardMaterial({ color: track.id === 'harbor_night' ? 0x2c344a : 0xf4ece0, roughness: 0.65 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x202836, roughness: 0.4, metalness: 0.35 });
  const glassMat = new THREE.MeshBasicMaterial({ color: track.id === 'harbor_night' ? 0x45d2ff : 0xffd28a });
  const stand = new THREE.Group();
  stand.position.set(-half - 22.0, 0, 12);
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(20, 22, 62), new THREE.MeshStandardMaterial({ color: pal.skirtColor, roughness: 0.9 }));
  plinth.position.set(0, -11, 0);
  stand.add(plinth);
  const base = new THREE.Mesh(new THREE.BoxGeometry(14, 9, 54), standMat);
  base.position.y = 4.5;
  base.castShadow = true;
  stand.add(base);
  const steps = new THREE.Mesh(new THREE.BoxGeometry(5.5, 5.5, 52), new THREE.MeshStandardMaterial({ color: track.id === 'harbor_night' ? 0x1f88d9 : 0xd94834, roughness: 0.8 }));
  steps.position.set(7.2, 2.75, 0);
  stand.add(steps);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.8, 48), glassMat);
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

function buildTrackCommonProps(track: TrackData, pal: TrackVisualPalette, g: THREE.Group): THREE.MeshBasicMaterial[] {
  const dummy = new THREE.Object3D();

  // Warm / Neon Boulevard Streetlights
  const polePositions: THREE.Matrix4[] = [];
  const lampPositions: THREE.Matrix4[] = [];
  for (let i = 0; i < track.sampleCount; i += 14) {
    if (i < 16 || i > track.sampleCount - 16) continue;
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
    new THREE.MeshBasicMaterial({ color: pal.lampGlow }),
    lampPositions.length
  );
  polePositions.forEach((m, i) => poleMesh.setMatrixAt(i, m));
  lampPositions.forEach((m, i) => lampMesh.setMatrixAt(i, m));
  g.add(poleMesh, lampMesh);

  // Corner Chevron Boards (post mounted cleanly behind sign face!)
  const chevronMaterials: THREE.MeshBasicMaterial[] = [];
  const chevCanvas = document.createElement('canvas');
  chevCanvas.width = 128;
  chevCanvas.height = 128;
  const ctx = chevCanvas.getContext('2d')!;
  ctx.fillStyle = '#181a20';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = pal.chevronColor;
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
    if (Math.abs(smp.curvature) < 0.0080 || smp.zone === 'tunnel') continue;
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

    const post = new THREE.Mesh(chevPostGeo, chevPostMat);
    post.position.copy(p).addScaledVector(smp.tangent, 0.22).addScaledVector(smp.up, -1.65);
    g.add(post);
  }

  return chevronMaterials;
}

function buildSolsticeScenery(track: TrackData, g: THREE.Group): void {
  const dummy = new THREE.Object3D();
  const palmPositions: { pos: THREE.Vector3; rot: number; scale: number }[] = [];
  for (let i = 0; i < track.sampleCount; i += 10) {
    if (i < 20 || i > track.sampleCount - 20) continue;
    const smp = track.samples[i];
    if (smp.zone !== 'normal') continue;
    const bothSides = smp.u < 0.22 || smp.u > 0.89;
    const sides = bothSides ? [-1, 1] : [i % 20 === 0 ? -1 : 1];
    for (const side of sides) {
      const dist = track.halfWidth + track.shoulderWidth + 1.55;
      const p = smp.pos.clone().addScaledVector(smp.bankRight, side * dist);
      palmPositions.push({ pos: new THREE.Vector3(p.x, p.y - 0.1, p.z), rot: (i * 1.7 + side) % (Math.PI * 2), scale: 0.86 + ((i * 13) % 10) * 0.04 });
    }
  }

  const planterGeo = new THREE.CylinderGeometry(1.15, 1.55, 16, 7);
  planterGeo.translate(0, -8.0, 0);
  const planters = new THREE.InstancedMesh(planterGeo, new THREE.MeshStandardMaterial({ color: 0xbcae99, roughness: 0.9, flatShading: true }), palmPositions.length);
  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.36, 9.0, 6);
  trunkGeo.translate(0, 4.5, 0);
  const trunks = new THREE.InstancedMesh(trunkGeo, new THREE.MeshStandardMaterial({ color: 0x7c5a43, roughness: 0.9, flatShading: true }), palmPositions.length);
  const fronds = new THREE.InstancedMesh(new THREE.BoxGeometry(0.95, 0.14, 3.8), new THREE.MeshStandardMaterial({ color: 0x2f754a, roughness: 0.8, flatShading: true }), palmPositions.length * 6);
  const fObj = new THREE.Object3D();

  palmPositions.forEach((p, idx) => {
    dummy.position.copy(p.pos);
    dummy.rotation.set(0, p.rot, 0);
    dummy.scale.set(p.scale, 1, p.scale);
    dummy.updateMatrix();
    planters.setMatrixAt(idx, dummy.matrix);
    dummy.scale.setScalar(p.scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(idx, dummy.matrix);
    const cy = p.pos.y + 8.9 * p.scale;
    for (let f = 0; f < 6; f++) {
      const ang = p.rot + (f / 6) * Math.PI * 2;
      const rad = 1.65 * p.scale;
      fObj.position.set(p.pos.x + Math.sin(ang) * rad, cy - 0.15 * p.scale, p.pos.z + Math.cos(ang) * rad);
      fObj.rotation.set(0.32, ang, 0);
      fObj.scale.setScalar(p.scale);
      fObj.updateMatrix();
      fronds.setMatrixAt(idx * 6 + f, fObj.matrix);
    }
  });
  g.add(planters, trunks, fronds);

  const cliffRockMat = new THREE.MeshStandardMaterial({ color: 0xa48063, roughness: 0.95, flatShading: true });
  const cliffs: [number, number, number, number][] = [
    [130, 14, -145, 2.0], [152, 16, -110, 1.8], [182, 20, -45, 2.0], [140, 18, 60, 2.1],
    [190, 20, 130, 2.0], [235, 18, 220, 2.2], [325, 18, 235, 1.7], [-110, 14, -120, 2.1],
  ];
  for (const [cx, cy, cz, sc] of cliffs) {
    const mound = new THREE.Mesh(new THREE.DodecahedronGeometry(20 * sc, 1), cliffRockMat);
    mound.scale.set(1.25, 0.58, 1.25);
    mound.position.set(cx, cy - 10, cz);
    g.add(mound);
  }

  const roofMat = new THREE.MeshStandardMaterial({ color: 0xc25d42, roughness: 0.85, flatShading: true });
  const winMat = new THREE.MeshBasicMaterial({ color: 0xffd28a });
  const plinthMat = new THREE.MeshStandardMaterial({ color: 0x9b8268, roughness: 0.95, flatShading: true });
  const villas: [number, number, number, number, number, number, number, number][] = [
    [-64, 12, -70, 0.1, 18, 16, 28, 0xf6ece0],
    [-68, 14, -135, -0.05, 20, 22, 24, 0xf2dfd0],
    [145, 20, -210, 0.9, 20, 18, 26, 0xf5eadc],
    [202, 26, -145, 0.4, 22, 20, 30, 0xf0d8c4],
    [188, 28, -28, -0.3, 18, 24, 22, 0xf8f0e6],
    [325, 26, 188, 1.2, 20, 18, 24, 0xf2e3d0],
  ];
  for (const [x, y, z, ry, w, h, d, col] of villas) {
    const vg = new THREE.Group();
    vg.position.set(x, y, z);
    vg.rotation.y = ry;
    const fH = y + 4;
    const found = new THREE.Mesh(new THREE.BoxGeometry(w + 4, fH, d + 4), plinthMat);
    found.position.y = -fH * 0.5 + 0.5;
    vg.add(found);
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: col, roughness: 0.8, flatShading: true }));
    body.position.y = h * 0.5;
    vg.add(body);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 1.6, 2.2, d + 1.6), roofMat);
    roof.position.y = h + 1.1;
    vg.add(roof);
    for (let fy = 3.6; fy < h - 2; fy += 4.5) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 1.3, d * 0.72), winMat);
      strip.position.y = fy;
      vg.add(strip);
    }
    g.add(vg);
  }

  // Lighthouse landmark
  const lh = new THREE.Group();
  lh.position.set(165, 2, 165);
  const island = new THREE.Mesh(new THREE.ConeGeometry(46, 18, 9), cliffRockMat);
  island.position.y = 4;
  lh.add(island);
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 4.4, 34, 10), new THREE.MeshStandardMaterial({ color: 0xf6efe4, roughness: 0.65 }));
  tower.position.y = 28;
  lh.add(tower);
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.6, 7, 10), new THREE.MeshStandardMaterial({ color: 0xd44834, roughness: 0.6 }));
  stripe.position.y = 33;
  lh.add(stripe);
  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 3.5, 8), new THREE.MeshBasicMaterial({ color: 0xffe49a }));
  lantern.position.y = 46.5;
  lh.add(lantern);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(3.1, 3.2, 8), new THREE.MeshStandardMaterial({ color: 0x1e2530, roughness: 0.5 }));
  cap.position.y = 49.8;
  lh.add(cap);
  g.add(lh);

  // Distant islands
  const islandMat = new THREE.MeshStandardMaterial({ color: 0x6b5b6b, roughness: 1, flatShading: true });
  for (const [x, y, z, r, h] of [[950, 0, -680, 260, 140], [1180, 0, 120, 320, 160], [-860, 0, -520, 340, 180]] as [number, number, number, number, number][]) {
    const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 8), islandMat);
    m.scale.set(1.4, 1, 0.9);
    m.position.set(x, y + h * 0.3, z);
    g.add(m);
  }
}

function buildHarborNightScenery(track: TrackData, g: THREE.Group): void {
  // Dramatic midnight metropolis skyline surrounding the bay expressway
  const towerColors = [0x1c2540, 0x222c4a, 0x182036, 0x283052];
  const winWarm = new THREE.MeshBasicMaterial({ color: 0xffd180 });
  const winCyan = new THREE.MeshBasicMaterial({ color: 0x45d2ff });
  const winPink = new THREE.MeshBasicMaterial({ color: 0xff5ca8 });
  const accentMats = [winCyan, winWarm, winPink];

  const towers: [number, number, number, number, number, number][] = [
    [-95, -80, 36, 130, 36, 0],
    [-115, -180, 44, 165, 42, 1],
    [-85, 60, 34, 108, 38, 2],
    [-145, -310, 50, 140, 44, 0],
    [130, -245, 38, 120, 36, 1],
    [225, -260, 46, 155, 40, 0],
    [260, -140, 42, 185, 42, 2],
    [215, -20, 36, 135, 34, 1],
    [185, 110, 44, 160, 40, 0],
    [235, 220, 38, 115, 38, 2],
    [140, 260, 46, 142, 42, 1],
    [590, -260, 56, 175, 50, 0],
    [615, -90, 48, 150, 48, 1],
    [575, 120, 52, 130, 48, 2],
    [490, 470, 58, 145, 50, 0],
    [210, 585, 64, 190, 54, 1],
    [-120, 470, 52, 135, 46, 2],
  ];

  towers.forEach(([x, z, w, h, d, styleIdx], i) => {
    const tg = new THREE.Group();
    tg.position.set(x, -2, z);
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({ color: towerColors[i % towerColors.length], roughness: 0.45, metalness: 0.4 })
    );
    body.position.y = h * 0.5;
    tg.add(body);

    const stripMat = accentMats[styleIdx % accentMats.length];
    for (let fy = 16; fy < h - 10; fy += 13) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, 2.1, d + 0.5), stripMat);
      strip.position.y = fy;
      tg.add(strip);
    }

    // Glowing crown neon rim
    const crown = new THREE.Mesh(
      new THREE.BoxGeometry(w + 1.2, 2.6, d + 1.2),
      styleIdx === 2 ? winPink : winCyan
    );
    crown.position.y = h + 0.8;
    tg.add(crown);

    g.add(tg);
  });

  // Glowing steel expressway support piers descending cleanly into the harbor water
  const pierMat = new THREE.MeshStandardMaterial({ color: 0x3b4460, roughness: 0.7 });
  for (let i = 0; i < track.sampleCount; i += 28) {
    const smp = track.samples[i];
    if (smp.zone === 'tunnel') continue;
    const h = smp.pos.y + 4;
    const pier = new THREE.Mesh(new THREE.BoxGeometry(3.8, h, 3.8), pierMat);
    pier.position.set(smp.pos.x, h * 0.5 - 4, smp.pos.z);
    g.add(pier);
  }
}

function buildCanyonScenery(track: TrackData, g: THREE.Group): void {
  const mesaColors = [0xa84d33, 0x913f2b, 0xbc5d3c, 0x7d3626];
  const mesaMats = mesaColors.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.94, flatShading: true }));

  // Dramatic red-rock canyon buttes & mesas around the gorge
  const mesas: [number, number, number, number, number][] = [
    [-125, -40, 48, 56, 0],
    [-110, -210, 56, 72, 1],
    [130, -110, 44, 52, 2],
    [140, -10, 36, 48, 0],
    [48, 95, 38, 44, 3],
    [135, 195, 42, 46, 1],
    [290, 235, 34, 36, 2],
    [475, -180, 62, 78, 0],
    [495, 120, 64, 68, 1],
    [495, 320, 58, 56, 2],
    [260, 485, 72, 66, 0],
    [20, 465, 64, 60, 3],
    [240, -405, 74, 86, 1],
    [-160, 310, 68, 70, 2],
  ];

  mesas.forEach(([x, z, r, h, cIdx], i) => {
    const mg = new THREE.Group();
    mg.position.set(x, 0, z);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.72, r, h, 8), mesaMats[cIdx]);
    base.position.y = h * 0.5;
    base.rotation.y = i * 0.7;
    mg.add(base);
    // Stepped flat-top sandstone plateau
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.56, r * 0.70, h * 0.34, 7), mesaMats[(cIdx + 2) % mesaMats.length]);
    cap.position.y = h + h * 0.16;
    cap.rotation.y = i * 1.1;
    mg.add(cap);
    g.add(mg);
  });

  // Desert pines / junipers anchored on grounded rock planters along the canyon rim
  const dummy = new THREE.Object3D();
  const treePos: { pos: THREE.Vector3; rot: number; scale: number }[] = [];
  for (let i = 0; i < track.sampleCount; i += 11) {
    if (i < 20 || i > track.sampleCount - 20) continue;
    const smp = track.samples[i];
    if (smp.zone !== 'normal') continue;
    const side = i % 22 === 0 ? -1 : 1;
    const dist = track.halfWidth + track.shoulderWidth + 1.9;
    const p = smp.pos.clone().addScaledVector(smp.bankRight, side * dist);
    treePos.push({ pos: new THREE.Vector3(p.x, p.y - 0.1, p.z), rot: (i * 1.9) % 6.28, scale: 0.8 + ((i * 7) % 10) * 0.045 });
  }

  const planterGeo = new THREE.CylinderGeometry(1.1, 1.6, 22, 6);
  planterGeo.translate(0, -11, 0);
  const planters = new THREE.InstancedMesh(planterGeo, mesaMats[3], treePos.length);

  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.34, 4.2, 6);
  trunkGeo.translate(0, 2.1, 0);
  const trunks = new THREE.InstancedMesh(trunkGeo, new THREE.MeshStandardMaterial({ color: 0x5c3c2e, roughness: 0.9, flatShading: true }), treePos.length);

  const crownGeo = new THREE.ConeGeometry(2.3, 6.2, 6);
  crownGeo.translate(0, 5.8, 0);
  const crowns = new THREE.InstancedMesh(crownGeo, new THREE.MeshStandardMaterial({ color: 0x3b583a, roughness: 0.9, flatShading: true }), treePos.length);

  treePos.forEach((p, idx) => {
    dummy.position.copy(p.pos);
    dummy.rotation.set(0, p.rot, 0);
    dummy.scale.set(p.scale, 1, p.scale);
    dummy.updateMatrix();
    planters.setMatrixAt(idx, dummy.matrix);
    dummy.scale.setScalar(p.scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(idx, dummy.matrix);
    crowns.setMatrixAt(idx, dummy.matrix);
  });
  g.add(planters, trunks, crowns);

  // Red-rock viaduct stone support piers down to the gorge floor
  const pierMat = new THREE.MeshStandardMaterial({ color: 0x7b4534, roughness: 0.92, flatShading: true });
  for (let i = 0; i < track.sampleCount; i += 32) {
    const smp = track.samples[i];
    if (smp.zone === 'tunnel') continue;
    const h = smp.pos.y + 4;
    const pier = new THREE.Mesh(new THREE.BoxGeometry(5.4, h, 4.2), pierMat);
    pier.position.set(smp.pos.x, h * 0.5 - 4, smp.pos.z);
    g.add(pier);
  }
}

export function buildCoastalTrack(track: TrackData): BuiltTrack {
  const pal = PALETTES[track.id] ?? PALETTES.solstice_bay;
  const group = new THREE.Group();

  const sky = buildSkyDome(pal);
  const ground = buildGroundOrOcean(pal);
  group.add(sky.mesh, ground.mesh);

  // Main asphalt road surface
  const roadMesh = new THREE.Mesh(
    buildRibbonGeometry(track, -track.halfWidth, track.halfWidth, 0, 0, 128),
    new THREE.MeshStandardMaterial({ map: makeAsphaltTexture(pal), roughness: track.id === 'harbor_night' ? 0.42 : 0.62, metalness: track.id === 'harbor_night' ? 0.25 : 0.14 })
  );
  roadMesh.receiveShadow = true;
  group.add(roadMesh);

  // Rumble curbs
  const curbMat = new THREE.MeshStandardMaterial({ map: makeCurbTexture(pal.curbA, pal.curbB), roughness: 0.72 });
  const leftCurb = new THREE.Mesh(buildRibbonGeometry(track, -track.halfWidth - track.shoulderWidth, -track.halfWidth, 0.02, 0.01, 210), curbMat);
  const rightCurb = new THREE.Mesh(buildRibbonGeometry(track, track.halfWidth, track.halfWidth + track.shoulderWidth, 0.01, 0.02, 210), curbMat);
  leftCurb.receiveShadow = true;
  rightCurb.receiveShadow = true;
  group.add(leftCurb, rightCurb);

  // Solid embankment skirts reaching to ground/water level
  const skirtMat = new THREE.MeshStandardMaterial({ color: pal.skirtColor, roughness: 0.88, flatShading: true, side: THREE.DoubleSide });
  const edge = track.halfWidth + track.shoulderWidth + 0.15;
  group.add(new THREE.Mesh(buildSkirtGeometry(track, -1, edge, -1.5, 4.2), skirtMat));
  group.add(new THREE.Mesh(buildSkirtGeometry(track, 1, edge, -1.5, 4.2), skirtMat));

  // Guardrails
  const railMat = new THREE.MeshStandardMaterial({ color: pal.railColor, roughness: 0.35, metalness: 0.55, side: THREE.DoubleSide });
  group.add(new THREE.Mesh(buildGuardrailGeometry(track, -1, track.halfWidth + track.shoulderWidth + 0.08), railMat));
  group.add(new THREE.Mesh(buildGuardrailGeometry(track, 1, track.halfWidth + track.shoulderWidth + 0.08), railMat));

  // Start gantry & grandstand
  const start = buildStartGantry(track, pal);
  group.add(start.group);

  // Landmarks: Tunnel & Suspension Bridge
  group.add(buildTunnelArch(track, pal));
  group.add(buildSuspensionBridge(track, pal));

  // Track-specific scenery + shared streetlights & chevrons
  const sceneryGroup = new THREE.Group();
  if (track.id === 'solstice_bay') buildSolsticeScenery(track, sceneryGroup);
  else if (track.id === 'harbor_night') buildHarborNightScenery(track, sceneryGroup);
  else buildCanyonScenery(track, sceneryGroup);

  const chevronMaterials = buildTrackCommonProps(track, pal, sceneryGroup);
  group.add(sceneryGroup);

  return {
    group,
    oceanMaterial: ground.material,
    skyMaterial: sky.material,
    startLightMeshes: start.lightMeshes,
    chevronMaterials,
    sunDirection: pal.sunDir,
    lighting: pal.lighting,
  };
}
