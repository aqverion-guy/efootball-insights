import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import gsap from 'gsap';
import {
  ChevronDown,
  ChevronUp,
  Image as ImageIcon,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Target,
  X,
} from 'lucide-react';

export interface FootballStadiumAssemblyProps {
  className?: string;
}

type SubsystemKey =
  | 'foundation'
  | 'framework'
  | 'seating'
  | 'roof'
  | 'pitch'
  | 'lighting';

interface SubsystemStatus {
  key: SubsystemKey;
  label: string;
  progress: number;
}

type CameraPreset = 'aerial' | 'exterior' | 'pitch' | 'reset';

const REFERENCE_IMAGE_URL = `${import.meta.env.BASE_URL}assets/aistudio/___4__84a4a427.jpeg`;

const STAGE_LABELS: Array<{ min: number; code: string; title: string }> = [
  { min: 0, code: 'STAGE 01', title: 'Initialization & Blueprint' },
  { min: 0.16, code: 'STAGE 02', title: 'Structural Assembly' },
  { min: 0.44, code: 'STAGE 03', title: 'Exterior Shell & Roof' },
  { min: 0.7, code: 'STAGE 04', title: 'Pitch & Interior Systems' },
  { min: 0.88, code: 'STAGE 05', title: 'Final Activation' },
];

const SUBSYSTEM_WINDOWS: Array<{
  key: SubsystemKey;
  label: string;
  start: number;
  end: number;
}> = [
  { key: 'foundation', label: 'Foundation', start: 0.14, end: 0.28 },
  { key: 'framework', label: 'Structural Framework', start: 0.22, end: 0.44 },
  { key: 'seating', label: 'Seating', start: 0.34, end: 0.58 },
  { key: 'roof', label: 'Roof', start: 0.52, end: 0.74 },
  { key: 'pitch', label: 'Football Pitch', start: 0.68, end: 0.84 },
  { key: 'lighting', label: 'Lighting', start: 0.82, end: 1.0 },
];

const isSoftwareWebGL = () => {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
};

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / Math.max(0.0001, edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/** Superellipse stadium perimeter coordinate generator */
function superEllipsePoint(
  theta: number,
  rx: number,
  rz: number,
  power = 2.6,
): [number, number] {
  const c = Math.cos(theta);
  const s = Math.sin(theta);
  const exp = 2 / power;
  const x = Math.sign(c) * Math.pow(Math.abs(c), exp) * rx;
  const z = Math.sign(s) * Math.pow(Math.abs(s), exp) * rz;
  return [x, z];
}

/** Deterministic pseudo-random helper for repeatable Iron Man scatter positions */
function seeded(i: number, salt = 1): number {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

interface AssemblyItem {
  targetPos: THREE.Vector3;
  startPos: THREE.Vector3;
  targetRot: THREE.Euler;
  startRot: THREE.Euler;
  targetScale: THREE.Vector3;
  startScale: number;
  start: number;
  end: number;
}

/** Reusable math scratch objects (zero GC inside render loop) */
const _pos = new THREE.Vector3();
const _scl = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _mat4 = new THREE.Matrix4();
const _color = new THREE.Color();

function createPitchTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 680;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Rich realistic mowed emerald grass stripes
  const stripeCount = 14;
  const sw = w / stripeCount;
  for (let i = 0; i < stripeCount; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#1b6e3c' : '#155c31';
    ctx.fillRect(i * sw, 0, sw + 1, h);
  }

  // Subtle mowed grass texture noise
  ctx.fillStyle = 'rgba(255,255,255,0.02)';
  for (let i = 0; i < 650; i++) {
    ctx.fillRect(
      Math.random() * w,
      Math.random() * h,
      2 + Math.random() * 6,
      1,
    );
  }

  // Subtle edge turf darkening
  const grad = ctx.createRadialGradient(w / 2, h / 2, 120, w / 2, h / 2, w * 0.6);
  grad.addColorStop(0, 'rgba(255,255,255,0.06)');
  grad.addColorStop(1, 'rgba(4,24,12,0.42)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Crisp bright white field markings
  ctx.strokeStyle = 'rgba(248,250,252,0.92)';
  ctx.lineWidth = 4;

  const padX = 58;
  const padY = 50;
  ctx.strokeRect(padX, padY, w - padX * 2, h - padY * 2);

  // Halfway line & center circle
  ctx.beginPath();
  ctx.moveTo(w / 2, padY);
  ctx.lineTo(w / 2, h - padY);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(w / 2, h / 2, 76, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, 6, 0, Math.PI * 2);
  ctx.fill();

  // Penalty boxes
  const boxW = 148;
  const boxH = 316;
  ctx.strokeRect(padX, (h - boxH) / 2, boxW, boxH);
  ctx.strokeRect(w - padX - boxW, (h - boxH) / 2, boxW, boxH);

  // 6-yard boxes
  const sBoxW = 54;
  const sBoxH = 158;
  ctx.strokeRect(padX, (h - sBoxH) / 2, sBoxW, sBoxH);
  ctx.strokeRect(w - padX - sBoxW, (h - sBoxH) / 2, sBoxW, sBoxH);

  // Penalty spots & arcs
  ctx.beginPath();
  ctx.arc(padX + 104, h / 2, 4, 0, Math.PI * 2);
  ctx.arc(w - padX - 104, h / 2, 4, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(padX + 104, h / 2, 62, -0.82, 0.82);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(w - padX - 104, h / 2, 62, Math.PI - 0.82, Math.PI + 0.82);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createLedBannerTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#09090d';
  ctx.fillRect(0, 0, 512, 64);

  const grad = ctx.createLinearGradient(0, 0, 512, 0);
  grad.addColorStop(0, '#ff2a3a');
  grad.addColorStop(0.25, '#ffffff');
  grad.addColorStop(0.5, '#ff2a3a');
  grad.addColorStop(0.75, '#dc2626');
  grad.addColorStop(1, '#ff2a3a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 8, 512, 4);
  ctx.fillRect(0, 52, 512, 4);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('MORDEN FOOTBALL   •   ARENA', 256, 33);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(8, 1);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createPlazaGlowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(256, 256, 60, 256, 256, 256);
  grad.addColorStop(0, 'rgba(255, 198, 128, 0.72)');
  grad.addColorStop(0.45, 'rgba(255, 148, 86, 0.36)');
  grad.addColorStop(0.78, 'rgba(220, 38, 38, 0.14)');
  grad.addColorStop(1, 'rgba(5, 5, 7, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSkyBackdropTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#090912');
  grad.addColorStop(0.38, '#1a1526');
  grad.addColorStop(0.55, '#3b2434');
  grad.addColorStop(0.68, '#7a4a4e');
  grad.addColorStop(0.76, '#c48f78');
  grad.addColorStop(0.84, '#241a20');
  grad.addColorStop(1, '#08080c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function applyInstancedAssembly(
  mesh: THREE.InstancedMesh,
  items: AssemblyItem[],
  progress: number,
  spinBoost = 1,
) {
  let active = false;
  for (let i = 0; i < items.length; i++) {
    const it = items[i]!;
    const t = smoothstep(it.start, it.end, progress);
    // Slight mechanical overshoot settle at lock-in
    const settle =
      t > 0 && t < 1 ? 1 + Math.sin(t * Math.PI) * 0.035 * (1 - t) : 1;

    _pos.lerpVectors(it.startPos, it.targetPos, t);
    _euler.set(
      it.startRot.x + (it.targetRot.x - it.startRot.x) * t + (1 - t) * 0.4 * spinBoost,
      it.startRot.y + (it.targetRot.y - it.startRot.y) * t,
      it.startRot.z + (it.targetRot.z - it.startRot.z) * t,
    );
    _quat.setFromEuler(_euler);

    const sc = (it.startScale + (1 - it.startScale) * t) * settle;
    _scl.set(
      it.targetScale.x * sc,
      it.targetScale.y * sc,
      it.targetScale.z * sc,
    );

    _mat4.compose(_pos, _quat, _scl);
    mesh.setMatrixAt(i, _mat4);
    if (t > 0.01) active = true;
  }
  mesh.visible = active || progress > 0.005;
  mesh.instanceMatrix.needsUpdate = true;
}

export function FootballStadiumAssembly({
  className = '',
}: FootballStadiumAssemblyProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const reducedMotion = useRef(
    typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );

  const [fallback, setFallback] = useState(false);
  const [progressPct, setProgressPct] = useState(reducedMotion.current ? 100 : 0);
  const [playing, setPlaying] = useState(!reducedMotion.current);
  const [controlsOpen, setControlsOpen] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);
  const [showRef, setShowRef] = useState(false);
  const [hoveredPart, setHoveredPart] = useState<string | null>(null);
  const [activePreset, setActivePreset] = useState<CameraPreset>('aerial');

  // Mutable refs read by the animation loop (prevents tearing down WebGL canvas on UI updates)
  const timelineRef = useRef({ value: reducedMotion.current ? 1 : 0 });
  const playingRef = useRef(!reducedMotion.current);
  const replayTriggerRef = useRef<(() => void) | null>(null);
  const presetTriggerRef = useRef<((preset: CameraPreset) => void) | null>(null);
  const setProgressRef = useRef<((value: number) => void) | null>(null);
  const userOrbitedRef = useRef(false);

  playingRef.current = playing;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = isSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setFallback(true);
      return;
    }

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const initW = Math.max(container.clientWidth, 300);
    const initH = Math.max(container.clientHeight, 320);
    renderer.setSize(initW, initH);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const skyTex = createSkyBackdropTexture();
    scene.background = new THREE.Color(0x0b0a10);
    scene.fog = new THREE.FogExp2(0x161219, 0.014);

    // Subtle dusk sky dome matching the uploaded reference photo horizon
    const skyGeo = new THREE.SphereGeometry(95, 32, 20);
    const skyMat = new THREE.MeshBasicMaterial({
      map: skyTex,
      side: THREE.BackSide,
      fog: false,
    });
    const skyDome = new THREE.Mesh(skyGeo, skyMat);
    scene.add(skyDome);

    // Procedural studio environment map for crisp metallic & glass reflections
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(40, initW / initH, 0.5, 160);
    camera.position.set(22, 16.5, 25);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 8.5;
    controls.maxDistance = 48;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.minPolarAngle = 0.14;
    controls.target.set(0, 1.4, 0);

    // Cancel scripted camera fly-through immediately when user takes over
    let cameraTween: gsap.core.Tween | null = null;
    const cancelCameraTween = () => {
      if (cameraTween) {
        cameraTween.kill();
        cameraTween = null;
      }
    };
    controls.addEventListener('start', () => {
      userOrbitedRef.current = true;
      cancelCameraTween();
    });

    // Studio & Stadium Warm/Cool Lighting Rig
    const hemi = new THREE.HemisphereLight(0xf3d4d8, 0x161215, 0.72);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffdec2, 2.25);
    keyLight.position.set(20, 26, -16);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 4;
    keyLight.shadow.camera.far = 75;
    const sd = 20;
    keyLight.shadow.camera.left = -sd;
    keyLight.shadow.camera.right = sd;
    keyLight.shadow.camera.top = sd;
    keyLight.shadow.camera.bottom = -sd;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.03;
    scene.add(keyLight);

    const crimsonRim = new THREE.DirectionalLight(0xff2a3a, 1.35);
    crimsonRim.position.set(-18, 12, 18);
    scene.add(crimsonRim);

    const blueHoloLight = new THREE.DirectionalLight(0x3b82f6, 0.75);
    blueHoloLight.position.set(14, 10, 20);
    scene.add(blueHoloLight);

    // Progressive Stage-05 Activation Lights
    const interiorGlowLight = new THREE.PointLight(0xff2a3a, 0, 28, 1.4);
    interiorGlowLight.position.set(0, 4.6, 0);
    scene.add(interiorGlowLight);

    const pitchFillLight = new THREE.PointLight(0xffffff, 0, 24, 1.3);
    pitchFillLight.position.set(0, 7.2, 0);
    scene.add(pitchFillLight);

    const frontWarmLight = new THREE.PointLight(0xffb878, 0, 22, 1.5);
    frontWarmLight.position.set(0, 1.6, 11.5);
    scene.add(frontWarmLight);

    // Track disposable resources
    const disposables: Array<{ dispose: () => void }> = [
      skyGeo,
      skyMat,
      skyTex,
      envTex,
    ];
    const track = <T extends { dispose: () => void }>(obj: T): T => {
      disposables.push(obj);
      return obj;
    };

    const raycastTargets: THREE.Object3D[] = [];
    const registerPart = (obj: THREE.Object3D, partName: string) => {
      obj.userData.partName = partName;
      raycastTargets.push(obj);
    };

    // =========================================================================
    // GROUND, PLAZA & DUSK CITY SILHOUETTE
    // =========================================================================
    const groundGeo = track(new THREE.CircleGeometry(82, 64));
    const groundMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x0b0a0e,
        roughness: 0.9,
        metalness: 0.15,
      }),
    );
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.04;
    ground.receiveShadow = true;
    scene.add(ground);

    // Warm golden plaza glow directly under the stadium footprint (matching reference image!)
    const plazaGlowTex = track(createPlazaGlowTexture());
    const plazaGeo = track(new THREE.PlaneGeometry(36, 30));
    const plazaMat = track(
      new THREE.MeshBasicMaterial({
        map: plazaGlowTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    const plazaGlow = new THREE.Mesh(plazaGeo, plazaMat);
    plazaGlow.rotation.x = -Math.PI / 2;
    plazaGlow.position.y = 0.01;
    scene.add(plazaGlow);

    // Subtle city skyline silhouettes around the perimeter so the arena feels grounded
    const cityCount = 46;
    const cityGeo = track(new THREE.BoxGeometry(1, 1, 1));
    const cityMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x110f16,
        roughness: 0.85,
        metalness: 0.25,
      }),
    );
    const cityMesh = new THREE.InstancedMesh(cityGeo, cityMat, cityCount);
    for (let i = 0; i < cityCount; i++) {
      const a = (i / cityCount) * Math.PI * 2 + seeded(i, 1) * 0.08;
      const dist = 26 + seeded(i, 2) * 28;
      const bw = 2.4 + seeded(i, 3) * 4.5;
      const bd = 2.4 + seeded(i, 4) * 4.2;
      const bh = 1.6 + seeded(i, 5) * 6.5;
      _pos.set(Math.cos(a) * dist, bh / 2 - 0.05, Math.sin(a) * dist);
      _euler.set(0, -a, 0);
      _quat.setFromEuler(_euler);
      _scl.set(bw, bh, bd);
      _mat4.compose(_pos, _quat, _scl);
      cityMesh.setMatrixAt(i, _mat4);
    }
    cityMesh.instanceMatrix.needsUpdate = true;
    cityMesh.computeBoundingSphere();
    scene.add(cityMesh);

    // =========================================================================
    // STAGE 01: HOLOGRAPHIC BLUEPRINT GRID & MEASUREMENT RINGS
    // =========================================================================
    const blueprintGroup = new THREE.Group();
    scene.add(blueprintGroup);

    const gridHelper = new THREE.GridHelper(32, 32, 0xff2a3a, 0x2563eb);
    const gridMats = Array.isArray(gridHelper.material)
      ? gridHelper.material
      : [gridHelper.material];
    gridMats.forEach((m) => {
      m.transparent = true;
      m.opacity = 0.42;
      track(m);
    });
    track(gridHelper.geometry);
    gridHelper.position.y = 0.04;
    blueprintGroup.add(gridHelper);

    const holoRingGeo1 = track(new THREE.RingGeometry(11.6, 11.78, 96));
    const holoRingMatBlue = track(
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      }),
    );
    const holoRing1 = new THREE.Mesh(holoRingGeo1, holoRingMatBlue);
    holoRing1.rotation.x = -Math.PI / 2;
    holoRing1.position.y = 0.08;
    blueprintGroup.add(holoRing1);

    const holoRingGeo2 = track(new THREE.RingGeometry(13.2, 13.34, 96));
    const holoRingMatRed = track(
      new THREE.MeshBasicMaterial({
        color: 0xff2a3a,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
      }),
    );
    const holoRing2 = new THREE.Mesh(holoRingGeo2, holoRingMatRed);
    holoRing2.rotation.x = -Math.PI / 2;
    holoRing2.position.y = 0.12;
    blueprintGroup.add(holoRing2);

    // Floating holographic architectural outline curve
    const outlinePts: THREE.Vector3[] = [];
    for (let i = 0; i <= 96; i++) {
      const th = (i / 96) * Math.PI * 2;
      const [ox, oz] = superEllipsePoint(th, 10.6, 8.2, 2.55);
      outlinePts.push(new THREE.Vector3(ox, 4.9, oz));
    }
    const outlineGeo = track(new THREE.BufferGeometry().setFromPoints(outlinePts));
    const outlineMat = track(
      new THREE.LineBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.7,
      }),
    );
    const outlineLoop = new THREE.Line(outlineGeo, outlineMat);
    blueprintGroup.add(outlineLoop);

    const lowerOutlinePts = outlinePts.map((p) => new THREE.Vector3(p.x * 1.05, 0.25, p.z * 1.05));
    const lowerOutlineGeo = track(new THREE.BufferGeometry().setFromPoints(lowerOutlinePts));
    const lowerOutlineMat = track(
      new THREE.LineBasicMaterial({
        color: 0xff2a3a,
        transparent: true,
        opacity: 0.62,
      }),
    );
    const lowerOutline = new THREE.Line(lowerOutlineGeo, lowerOutlineMat);
    blueprintGroup.add(lowerOutline);

    // =========================================================================
    // STAGE 02: FOUNDATION, STRUCTURAL COLUMNS & TWO-TIER SEATING
    // =========================================================================
    const foundCount = 48;
    const foundGeo = track(new THREE.BoxGeometry(1.55, 0.42, 1.35));
    const foundMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x26262e,
        roughness: 0.78,
        metalness: 0.25,
      }),
    );
    const foundationMesh = new THREE.InstancedMesh(foundGeo, foundMat, foundCount);
    foundationMesh.receiveShadow = true;
    foundationMesh.castShadow = !isSoftwareGl;
    foundationMesh.frustumCulled = false;
    const foundItems: AssemblyItem[] = [];
    for (let i = 0; i < foundCount; i++) {
      const th = (i / foundCount) * Math.PI * 2;
      const [x, z] = superEllipsePoint(th, 10.6, 8.2, 2.55);
      const angle = Math.atan2(x, z);
      const spread = 1.6 + seeded(i, 10) * 0.7;
      foundItems.push({
        targetPos: new THREE.Vector3(x, 0.21, z),
        startPos: new THREE.Vector3(x * spread, -3.2 - seeded(i, 11) * 4, z * spread),
        targetRot: new THREE.Euler(0, angle, 0),
        startRot: new THREE.Euler(seeded(i, 12) * 1.5, angle + 0.8, seeded(i, 13) * 1.5),
        targetScale: new THREE.Vector3(1, 1, 1),
        startScale: 0.45,
        start: 0.14 + (i / foundCount) * 0.08,
        end: 0.24 + (i / foundCount) * 0.06,
      });
    }
    registerPart(foundationMesh, 'Foundation Plinth');
    scene.add(foundationMesh);

    // 48 Primary Structural Steel Ribs / Angled Buttresses
    const colCount = 48;
    const colGeo = track(new THREE.BoxGeometry(0.28, 4.9, 0.85));
    const colMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x3b3d47,
        roughness: 0.34,
        metalness: 0.88,
      }),
    );
    const columnsMesh = new THREE.InstancedMesh(colGeo, colMat, colCount);
    columnsMesh.castShadow = !isSoftwareGl;
    columnsMesh.frustumCulled = false;
    const colItems: AssemblyItem[] = [];
    for (let i = 0; i < colCount; i++) {
      const th = (i / colCount) * Math.PI * 2;
      const [x, z] = superEllipsePoint(th, 10.25, 7.9, 2.55);
      const angle = Math.atan2(x, z);
      const rBoost = 2.1 + seeded(i, 21) * 0.6;
      colItems.push({
        targetPos: new THREE.Vector3(x, 2.6, z),
        startPos: new THREE.Vector3(x * rBoost, 10 + seeded(i, 22) * 8, z * rBoost),
        targetRot: new THREE.Euler(-0.08, angle, 0),
        startRot: new THREE.Euler(1.1, angle + 1.4, -0.7),
        targetScale: new THREE.Vector3(1, 1, 1),
        startScale: 0.35,
        start: 0.22 + (i % 12) * 0.012,
        end: 0.34 + (i % 12) * 0.012,
      });
    }
    registerPart(columnsMesh, 'Structural Framework');
    scene.add(columnsMesh);

    // Multi-level Spectator Seating Bowl (96 instanced wedges across lower & upper tiers)
    const seatCount = 96;
    const seatGeo = track(new THREE.BoxGeometry(1.42, 0.85, 1.55));
    const seatMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.65,
        metalness: 0.12,
      }),
    );
    const seatingMesh = new THREE.InstancedMesh(seatGeo, seatMat, seatCount);
    seatingMesh.receiveShadow = true;
    seatingMesh.frustumCulled = false;
    const seatItems: AssemblyItem[] = [];
    for (let i = 0; i < seatCount; i++) {
      const tier = i < 48 ? 0 : 1;
      const idx = i % 48;
      const th = (idx / 48) * Math.PI * 2;
      const rx = tier === 0 ? 7.2 : 8.55;
      const rz = tier === 0 ? 5.15 : 6.35;
      const [x, z] = superEllipsePoint(th, rx, rz, 2.5);
      const angle = Math.atan2(x, z);
      const y = tier === 0 ? 1.1 : 2.35;

      // Iconic crimson-red & white stadium seating mosaic matching the reference photo!
      const isWhiteBand = idx % 8 === 0 || (tier === 1 && idx % 6 === 0);
      _color.setHex(isWhiteBand ? 0xe4e4e7 : tier === 0 ? 0xb91c1c : 0xdc2626);
      seatingMesh.setColorAt(i, _color);

      const scatter = 2.0 + seeded(i, 31) * 0.9;
      seatItems.push({
        targetPos: new THREE.Vector3(x, y, z),
        startPos: new THREE.Vector3(x * scatter, 5.5 + tier * 5 + seeded(i, 32) * 8, z * scatter),
        targetRot: new THREE.Euler(tier === 0 ? 0.56 : 0.62, angle, 0),
        startRot: new THREE.Euler(seeded(i, 33) * 2, angle + 1.2, seeded(i, 34) * 1.4),
        targetScale: new THREE.Vector3(1, 1, tier === 0 ? 1.05 : 1.18),
        startScale: 0.4,
        start: 0.34 + tier * 0.08 + (idx % 8) * 0.01,
        end: 0.48 + tier * 0.08 + (idx % 8) * 0.01,
      });
    }
    if (seatingMesh.instanceColor) seatingMesh.instanceColor.needsUpdate = true;
    registerPart(seatingMesh, 'Spectator Seating Bowl');
    scene.add(seatingMesh);

    // =========================================================================
    // STAGE 03: SCULPTURAL MATTE-BLACK ARMOR SHELL, RED GLASS & ROOF CANOPY
    // =========================================================================
    const shellCount = 56;
    const shellGeo = track(new THREE.BoxGeometry(1.52, 2.85, 0.36));
    const shellMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0x101015,
        roughness: 0.36,
        metalness: 0.72,
        clearcoat: 0.65,
        clearcoatRoughness: 0.28,
      }),
    );
    const shellMesh = new THREE.InstancedMesh(shellGeo, shellMat, shellCount);
    shellMesh.castShadow = !isSoftwareGl;
    shellMesh.receiveShadow = true;
    shellMesh.frustumCulled = false;

    // Crimson glowing armor fissures matching the sharp red slash lines in the reference photo
    const fissureGeo = track(new THREE.BoxGeometry(0.08, 2.4, 0.08));
    const fissureMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xff2a3a,
        emissive: 0xff1e2d,
        emissiveIntensity: 1.5,
        roughness: 0.2,
      }),
    );
    const fissureMesh = new THREE.InstancedMesh(fissureGeo, fissureMat, shellCount);
    fissureMesh.frustumCulled = false;

    // Front glowing red glass curtain façade revealing bright interior concourses
    const glassCount = 24;
    const glassGeo = track(new THREE.BoxGeometry(1.48, 2.6, 0.16));
    const glassMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xdc2626,
        emissive: 0x991b1b,
        emissiveIntensity: 0.65,
        roughness: 0.14,
        metalness: 0.35,
        transparent: true,
        opacity: 0.72,
      }),
    );
    const glassMesh = new THREE.InstancedMesh(glassGeo, glassMat, glassCount);
    glassMesh.frustumCulled = false;

    const shellItems: AssemblyItem[] = [];
    const fissureItems: AssemblyItem[] = [];
    const glassItems: AssemblyItem[] = [];

    for (let i = 0; i < shellCount; i++) {
      const th = (i / shellCount) * Math.PI * 2;
      const [x, z] = superEllipsePoint(th, 10.95, 8.5, 2.55);
      const angle = Math.atan2(x, z);
      const isFrontGlass = z > 4.2 && Math.abs(x) < 7.8;

      const wave = Math.sin(th * 3) * 0.25;
      const spread = 2.0 + seeded(i, 41) * 0.8;
      shellItems.push({
        targetPos: new THREE.Vector3(x, isFrontGlass ? 1.55 : 2.35 + wave, z),
        startPos: new THREE.Vector3(x * spread, 4 + seeded(i, 42) * 14, z * spread),
        targetRot: new THREE.Euler(-0.18 + wave * 0.12, angle, (seeded(i, 43) - 0.5) * 0.08),
        startRot: new THREE.Euler(seeded(i, 44) * 2.2, angle + 1.5, seeded(i, 45) * 1.8),
        targetScale: isFrontGlass
          ? new THREE.Vector3(0.95, 0.42, 1)
          : new THREE.Vector3(1.12, 1.05 + Math.abs(wave) * 0.22, 1),
        startScale: 0.3,
        start: 0.44 + (i % 14) * 0.011,
        end: 0.58 + (i % 14) * 0.011,
      });

      const [fx, fz] = superEllipsePoint(th + 0.02, 11.12, 8.66, 2.55);
      fissureItems.push({
        targetPos: new THREE.Vector3(fx, 2.45 + wave * 0.6, fz),
        startPos: new THREE.Vector3(fx * 2.3, 12 + seeded(i, 46) * 8, fz * 2.3),
        targetRot: new THREE.Euler(-0.18, angle, i % 3 === 0 ? 0.58 : -0.46),
        startRot: new THREE.Euler(1.2, angle, 2.0),
        targetScale: new THREE.Vector3(1, i % 2 === 0 ? 0.92 : 0.58, 1),
        startScale: 0.1,
        start: 0.5 + (i % 10) * 0.012,
        end: 0.64 + (i % 10) * 0.012,
      });
    }

    for (let i = 0; i < glassCount; i++) {
      const th = Math.PI * 0.18 + (i / (glassCount - 1)) * Math.PI * 0.64;
      const [x, z] = superEllipsePoint(th, 10.65, 8.22, 2.55);
      const angle = Math.atan2(x, z);
      glassItems.push({
        targetPos: new THREE.Vector3(x, 2.4, z),
        startPos: new THREE.Vector3(x * 2.2, 8 + seeded(i, 52) * 8, z * 2.5),
        targetRot: new THREE.Euler(-0.08, angle, 0),
        startRot: new THREE.Euler(0.9, angle + 0.8, 0.7),
        targetScale: new THREE.Vector3(1, 1, 1),
        startScale: 0.25,
        start: 0.48 + (i / glassCount) * 0.09,
        end: 0.62 + (i / glassCount) * 0.09,
      });
    }
    registerPart(shellMesh, 'Armored Exterior Shell');
    registerPart(glassMesh, 'Crimson Glass Façade');
    scene.add(shellMesh, fissureMesh, glassMesh);

    // Massive Fractured Metallic Blue-Obsidian Roof Canopy (48 sweeping cantilevered panels!)
    const roofCount = 48;
    const roofGeo = track(new THREE.BoxGeometry(1.58, 0.28, 4.95));
    const roofMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0x161c26,
        roughness: 0.28,
        metalness: 0.88,
        clearcoat: 0.8,
        clearcoatRoughness: 0.22,
      }),
    );
    const roofMesh = new THREE.InstancedMesh(roofGeo, roofMat, roofCount);
    roofMesh.castShadow = !isSoftwareGl;
    roofMesh.receiveShadow = true;
    roofMesh.frustumCulled = false;

    const roofItems: AssemblyItem[] = [];
    for (let i = 0; i < roofCount; i++) {
      const th = (i / roofCount) * Math.PI * 2;
      const [x, z] = superEllipsePoint(th, 8.75, 6.65, 2.55);
      const angle = Math.atan2(x, z);
      const lift = seeded(i, 61) * 0.08;
      roofItems.push({
        targetPos: new THREE.Vector3(x, 4.82 + lift, z),
        startPos: new THREE.Vector3(x * 1.9, 18 + seeded(i, 62) * 14, z * 1.9),
        targetRot: new THREE.Euler(0.08, angle, (seeded(i, 63) - 0.5) * 0.04),
        startRot: new THREE.Euler(seeded(i, 64) * 1.6, angle + 1.2, seeded(i, 65) * 1.4),
        targetScale: new THREE.Vector3(1.06, 1, 1.02),
        startScale: 0.35,
        start: 0.54 + (i % 12) * 0.012,
        end: 0.72 + (i % 12) * 0.012,
      });
    }
    registerPart(roofMesh, 'Cantilevered Roof Canopy');
    scene.add(roofMesh);

    // Glowing Crimson Roof Outer Crown & Inner Bowl Halo Rings (signature visual from reference image!)
    const buildHaloLoop = (rx: number, rz: number, y: number, radius: number, color: number, em: number) => {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 96; i++) {
        const th = (i / 96) * Math.PI * 2;
        const [hx, hz] = superEllipsePoint(th, rx, rz, 2.55);
        pts.push(new THREE.Vector3(hx, y, hz));
      }
      const curve = new THREE.CatmullRomCurve3(pts, true);
      const geo = track(new THREE.TubeGeometry(curve, 128, radius, 8, true));
      const mat = track(
        new THREE.MeshStandardMaterial({
          color,
          emissive: em,
          emissiveIntensity: 0,
          roughness: 0.18,
          metalness: 0.2,
        }),
      );
      const mesh = new THREE.Mesh(geo, mat);
      scene.add(mesh);
      return { mesh, mat };
    };

    const outerRoofHalo = buildHaloLoop(11.08, 8.62, 4.46, 0.12, 0xff2a3a, 0xff1f2d);
    const innerBowlHalo = buildHaloLoop(6.55, 4.65, 4.74, 0.16, 0xff6a76, 0xff2a3a);

    // Warm Exterior Entrance Screen (visible glowing white screen on front glass façade)
    const facadeScreenGeo = track(new THREE.PlaneGeometry(3.8, 1.35));
    const facadeScreenMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xffeef0,
        transparent: true,
        opacity: 0,
      }),
    );
    const facadeScreen = new THREE.Mesh(facadeScreenGeo, facadeScreenMat);
    facadeScreen.position.set(1.2, 2.05, 8.45);
    facadeScreen.rotation.y = 0.08;
    scene.add(facadeScreen);

    // =========================================================================
    // STAGE 04: FOOTBALL PITCH, GOALPOSTS, CORNER FLAGS & LED PERIMETER
    // =========================================================================
    const pitchGroup = new THREE.Group();
    scene.add(pitchGroup);

    const pitchTex = track(createPitchTexture(maxAniso));
    const pitchGeo = track(new THREE.BoxGeometry(10.8, 0.16, 7.2));
    const pitchMat = track(
      new THREE.MeshStandardMaterial({
        map: pitchTex,
        roughness: 0.72,
        metalness: 0.05,
      }),
    );
    const pitchMesh = new THREE.Mesh(pitchGeo, pitchMat);
    pitchMesh.receiveShadow = true;
    pitchGroup.add(pitchMesh);
    registerPart(pitchMesh, 'Football Pitch');

    // Goalposts with crossbars & subtle netting
    const goalMat = track(
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.45, roughness: 0.25 }),
    );
    const netMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xe2e8f0,
        wireframe: true,
        transparent: true,
        opacity: 0.35,
      }),
    );
    const buildGoal = (side: 1 | -1) => {
      const g = new THREE.Group();
      const postGeo = track(new THREE.CylinderGeometry(0.035, 0.035, 0.65, 8));
      const crossGeo = track(new THREE.CylinderGeometry(0.035, 0.035, 1.56, 8));
      const netGeo = track(new THREE.BoxGeometry(0.45, 0.62, 1.54));

      const leftP = new THREE.Mesh(postGeo, goalMat);
      leftP.position.set(0, 0.33, -0.78);
      const rightP = new THREE.Mesh(postGeo, goalMat);
      rightP.position.set(0, 0.33, 0.78);
      const cross = new THREE.Mesh(crossGeo, goalMat);
      cross.rotation.x = Math.PI / 2;
      cross.position.set(0, 0.65, 0);
      const net = new THREE.Mesh(netGeo, netMat);
      net.position.set(side * 0.22, 0.32, 0);

      g.add(leftP, rightP, cross, net);
      g.position.set(side * 4.82, 0.08, 0);
      pitchGroup.add(g);
    };
    buildGoal(1);
    buildGoal(-1);

    // 4 Corner Flags
    const flagPoleGeo = track(new THREE.CylinderGeometry(0.02, 0.02, 0.45, 6));
    const flagClothGeo = track(new THREE.PlaneGeometry(0.24, 0.14));
    const flagMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xff2a3a,
        emissive: 0xb91c1c,
        emissiveIntensity: 0.4,
        side: THREE.DoubleSide,
      }),
    );
    [
      [-4.8, -3.05],
      [4.8, -3.05],
      [-4.8, 3.05],
      [4.8, 3.05],
    ].forEach(([fx, fz]) => {
      const pole = new THREE.Mesh(flagPoleGeo, goalMat);
      pole.position.set(fx, 0.3, fz);
      const cloth = new THREE.Mesh(flagClothGeo, flagMat);
      cloth.position.set(fx + (fx < 0 ? 0.12 : -0.12), 0.46, fz);
      pitchGroup.add(pole, cloth);
    });

    // LED Perimeter Advertising Boards
    const ledTex = track(createLedBannerTexture(maxAniso));
    const ledMat = track(
      new THREE.MeshStandardMaterial({
        map: ledTex,
        emissiveMap: ledTex,
        emissive: 0xffffff,
        emissiveIntensity: 0,
        roughness: 0.25,
      }),
    );
    const ledSideGeo = track(new THREE.BoxGeometry(10.9, 0.32, 0.08));
    const ledEndGeo = track(new THREE.BoxGeometry(0.08, 0.32, 7.25));
    const ledN = new THREE.Mesh(ledSideGeo, ledMat);
    ledN.position.set(0, 0.22, -3.62);
    const ledS = new THREE.Mesh(ledSideGeo, ledMat);
    ledS.position.set(0, 0.22, 3.62);
    const ledW = new THREE.Mesh(ledEndGeo, ledMat);
    ledW.position.set(-5.42, 0.22, 0);
    const ledE = new THREE.Mesh(ledEndGeo, ledMat);
    ledE.position.set(5.42, 0.22, 0);
    pitchGroup.add(ledN, ledS, ledW, ledE);

    // =========================================================================
    // STAGE 05: FLOODLIGHT TOWERS, VOLUMETRIC BEAMS & CROWD ATMOSPHERE
    // =========================================================================
    const lightsGroup = new THREE.Group();
    scene.add(lightsGroup);

    const beamGeo = track(new THREE.ConeGeometry(1.9, 9.5, 24, 1, true));
    const beamMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xffd5db,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    );
    const bulbGeo = track(new THREE.BoxGeometry(1.15, 0.22, 0.22));
    const bulbMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
      }),
    );
    const floodCorners: Array<[number, number]> = [
      [-6.8, -4.5],
      [6.8, -4.5],
      [-6.8, 4.5],
      [6.8, 4.5],
    ];
    floodCorners.forEach(([lx, lz]) => {
      const bank = new THREE.Mesh(bulbGeo, bulbMat);
      bank.position.set(lx, 5.05, lz);
      bank.lookAt(0, 0.2, 0);
      lightsGroup.add(bank);

      // Soft volumetric skyward glow plume rising off the roof oculus
      const plume = new THREE.Mesh(beamGeo, beamMat);
      plume.position.set(lx * 0.92, 8.2, lz * 0.92);
      plume.rotation.z = lx > 0 ? -0.25 : 0.25;
      plume.rotation.x = lz > 0 ? 0.2 : -0.2;
      lightsGroup.add(plume);
    });
    registerPart(lightsGroup, 'Stadium Floodlights');

    // Subtle crowd atmosphere: plaza silhouettes + glowing bowl spectators
    const crowdCount = 340;
    const crowdGeo = track(new THREE.CylinderGeometry(0.06, 0.08, 0.28, 6));
    const crowdMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
      }),
    );
    const crowdMesh = new THREE.InstancedMesh(crowdGeo, crowdMat, crowdCount);
    for (let i = 0; i < crowdCount; i++) {
      const onPlaza = i < 180;
      if (onPlaza) {
        const th = seeded(i, 71) * Math.PI * 2;
        const rBoost = 1.12 + seeded(i, 72) * 0.42;
        const [cx, cz] = superEllipsePoint(th, 11.2 * rBoost, 8.8 * rBoost, 2.5);
        _pos.set(cx, 0.14, cz);
        _color.setHex(0x1f1920);
      } else {
        const th = seeded(i, 73) * Math.PI * 2;
        const tier = i % 2;
        const [cx, cz] = superEllipsePoint(th, tier === 0 ? 7.2 : 8.55, tier === 0 ? 5.1 : 6.3, 2.5);
        _pos.set(cx, tier === 0 ? 1.58 : 2.84, cz);
        _color.setHex(seeded(i, 74) > 0.35 ? 0xff4d5a : 0xffffff);
      }
      _quat.identity();
      _scl.setScalar(0.85 + seeded(i, 75) * 0.35);
      _mat4.compose(_pos, _quat, _scl);
      crowdMesh.setMatrixAt(i, _mat4);
      crowdMesh.setColorAt(i, _color);
    }
    crowdMesh.instanceMatrix.needsUpdate = true;
    if (crowdMesh.instanceColor) crowdMesh.instanceColor.needsUpdate = true;
    scene.add(crowdMesh);

    // =========================================================================
    // RAYCASTING FOR COMPONENT HIGHLIGHTING
    // =========================================================================
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let lastRaycast = 0;

    const handlePointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastRaycast < 60) return;
      lastRaycast = now;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(raycastTargets, true);
      if (hits.length > 0) {
        let obj: THREE.Object3D | null = hits[0]!.object;
        while (obj && !obj.userData.partName) obj = obj.parent;
        setHoveredPart(obj?.userData.partName ?? null);
      } else {
        setHoveredPart(null);
      }
    };
    const handlePointerLeave = () => setHoveredPart(null);
    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerleave', handlePointerLeave);

    // =========================================================================
    // CAMERA PRESETS (GSAP SMOOTH FLY-THROUGH)
    // =========================================================================
    const flyToCamera = (preset: CameraPreset) => {
      cancelCameraTween();
      setActivePreset(preset);
      const targets: Record<CameraPreset, { cam: [number, number, number]; look: [number, number, number] }> = {
        aerial: { cam: [21, 14.5, 23], look: [0, 1.5, 0] },
        exterior: { cam: [11, 5.2, 17.5], look: [0, 2.2, 0] },
        pitch: { cam: [0, 6.2, 6.4], look: [0, 0.2, 0] },
        reset: { cam: [22, 16.5, 25], look: [0, 1.4, 0] },
      };
      const cfg = targets[preset];
      const state = {
        cx: camera.position.x,
        cy: camera.position.y,
        cz: camera.position.z,
        tx: controls.target.x,
        ty: controls.target.y,
        tz: controls.target.z,
      };
      cameraTween = gsap.to(state, {
        cx: cfg.cam[0],
        cy: cfg.cam[1],
        cz: cfg.cam[2],
        tx: cfg.look[0],
        ty: cfg.look[1],
        tz: cfg.look[2],
        duration: 1.15,
        ease: 'power3.inOut',
        onUpdate: () => {
          camera.position.set(state.cx, state.cy, state.cz);
          controls.target.set(state.tx, state.ty, state.tz);
        },
        onComplete: () => {
          cameraTween = null;
        },
      });
    };
    presetTriggerRef.current = flyToCamera;

    replayTriggerRef.current = () => {
      userOrbitedRef.current = false;
      timelineRef.current.value = 0;
      setProgressPct(0);
      setPlaying(true);
      flyToCamera('aerial');
    };

    setProgressRef.current = (v: number) => {
      const clamped = clamp01(v);
      timelineRef.current.value = clamped;
      setProgressPct(Math.round(clamped * 100));
    };

    // Pre-compile shaders on real GPUs
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Resize Observer
    const ro = new ResizeObserver(() => {
      const rw = Math.max(container.clientWidth, 260);
      const rh = Math.max(container.clientHeight, 300);
      camera.aspect = rw / rh;
      camera.updateProjectionMatrix();
      renderer.setSize(rw, rh);
    });
    ro.observe(container);

    // =========================================================================
    // MAIN 60FPS ANIMATION LOOP (SOFTWARE-WEBGL SAFE)
    // =========================================================================
    let frameId = 0;
    let lastTs = performance.now();
    let lastUiSync = 0;
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          gl.deleteSync(sync);
          return;
        }
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const ASSEMBLY_DURATION_SEC = 14;

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      if (playingRef.current && timelineRef.current.value < 1) {
        timelineRef.current.value = Math.min(
          1,
          timelineRef.current.value + dt / ASSEMBLY_DURATION_SEC,
        );
      }

      const p = timelineRef.current.value;

      // Sync React progress percentage at ~15fps to avoid excessive re-renders
      if (now - lastUiSync > 65) {
        lastUiSync = now;
        const pct = Math.round(p * 100);
        setProgressPct((prev) => (prev === pct ? prev : pct));
      }

      // STAGE 01: Blueprint holographic fade-in & recede as stadium finishes
      const bpFade = smoothstep(0, 0.1, p) * (1 - smoothstep(0.68, 0.94, p) * 0.85);
      holoRing1.rotation.z += dt * 0.16;
      holoRing2.rotation.z -= dt * 0.12;
      holoRingMatBlue.opacity = 0.72 * bpFade;
      holoRingMatRed.opacity = 0.65 * bpFade;
      outlineMat.opacity = 0.72 * bpFade;
      (lowerOutline.material as THREE.LineBasicMaterial).opacity = 0.62 * bpFade;
      gridMats.forEach((m) => {
        m.opacity = 0.42 * bpFade;
      });
      blueprintGroup.visible = bpFade > 0.01;

      // STAGE 02–03: Mechanical Iron-Man Assembly of all instanced subsystems
      applyInstancedAssembly(foundationMesh, foundItems, p, 0.8);
      applyInstancedAssembly(columnsMesh, colItems, p, 1.3);
      applyInstancedAssembly(seatingMesh, seatItems, p, 1.1);
      applyInstancedAssembly(shellMesh, shellItems, p, 1.4);
      applyInstancedAssembly(fissureMesh, fissureItems, p, 1.5);
      applyInstancedAssembly(glassMesh, glassItems, p, 1.2);
      applyInstancedAssembly(roofMesh, roofItems, p, 1.0);

      // STAGE 04: Pitch rise & LED perimeter boards
      const pitchT = smoothstep(0.66, 0.82, p);
      pitchGroup.visible = pitchT > 0.01;
      pitchGroup.position.y = -2.4 * (1 - pitchT) + 0.04;
      pitchGroup.scale.setScalar(0.75 + 0.25 * pitchT);

      // STAGE 05: Progressive activation of lighting, halos, plaza glow, crowd & volumetric plumes
      const actT = smoothstep(0.76, 1.0, p);
      const roofGlowT = smoothstep(0.64, 0.95, p);

      outerRoofHalo.mesh.visible = roofGlowT > 0.01;
      outerRoofHalo.mat.emissiveIntensity = 1.65 * roofGlowT;
      innerBowlHalo.mesh.visible = roofGlowT > 0.01;
      innerBowlHalo.mat.emissiveIntensity = 2.0 * actT + 0.45 * roofGlowT;

      ledMat.emissiveIntensity = 1.15 * actT;
      ledTex.offset.x += dt * 0.14 * actT;
      facadeScreenMat.opacity = 0.92 * actT;

      interiorGlowLight.intensity = 18 * actT;
      pitchFillLight.intensity = 14 * actT;
      frontWarmLight.intensity = 12 * actT;
      plazaMat.opacity = 0.95 * actT;

      lightsGroup.visible = actT > 0.01;
      beamMat.opacity = 0.16 * actT;
      crowdMesh.visible = actT > 0.05;
      crowdMat.opacity = 0.92 * actT;

      // Subtle cinematic orbit while assembling until user manually grabs the camera
      if (!userOrbitedRef.current && playingRef.current && !isSoftwareGl && !cameraTween) {
        if (p < 1) {
          const orbitAngle = p * Math.PI * 1.18 + 0.72;
          const dist = 29 - Math.sin(p * Math.PI) * 5.5;
          const height = 16.5 - Math.sin(p * Math.PI) * 5.2;
          camera.position.x = THREE.MathUtils.damp(
            camera.position.x,
            Math.cos(orbitAngle) * dist,
            2.2,
            dt,
          );
          camera.position.z = THREE.MathUtils.damp(
            camera.position.z,
            Math.sin(orbitAngle) * dist,
            2.2,
            dt,
          );
          camera.position.y = THREE.MathUtils.damp(camera.position.y, height, 2.2, dt);
        } else {
          // Gentle slow cinematic showcase drift after assembly completes
          const slowAngle = now * 0.00014;
          camera.position.x = Math.cos(slowAngle + 1.1) * 26;
          camera.position.z = Math.sin(slowAngle + 1.1) * 26;
          camera.position.y = 14.5;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    if (isSoftwareGl) afterDraw(tick);
    else frameId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      cancelCameraTween();
      ro.disconnect();
      controls.dispose();
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerleave', handlePointerLeave);
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
    };
  }, []);

  // Derived stage label & subsystem statuses from live progress
  const p = progressPct / 100;
  const activeStage =
    [...STAGE_LABELS].reverse().find((s) => p >= s.min) ?? STAGE_LABELS[0]!;

  const statuses: SubsystemStatus[] = SUBSYSTEM_WINDOWS.map((w) => ({
    key: w.key,
    label: w.label,
    progress: Math.round(clamp01((p - w.start) / (w.end - w.start)) * 100),
  }));

  if (fallback) {
    return (
      <div
        className={`relative rounded-2xl overflow-hidden border border-[#ff2a3a]/30 bg-[#0b0a0e] ${className}`}
      >
        <img
          src={REFERENCE_IMAGE_URL}
          alt="Morden Football Futuristic Red and Black Stadium"
          className="w-full h-[380px] object-cover"
        />
        <div className="p-4 text-center text-sm text-slate-300">
          3D WebGL is unavailable on this device. Showing architectural stadium view.
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`relative w-full overflow-hidden rounded-2xl border border-white/10 bg-[#07060a] select-none ${
        fullscreen
          ? 'fixed inset-0 z-50 h-screen w-screen rounded-none border-0'
          : 'h-[460px] sm:h-[520px] lg:h-[580px]'
      } ${className}`}
    >
      {/* Dedicated empty canvas mount ref so React UI updates never reset WebGL */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      {/* Top-Left Minimal Stage / Blueprint Header */}
      <div className="pointer-events-none absolute top-4 left-4 right-24 z-10 flex flex-wrap items-center gap-3">
        <div className="rounded-xl border border-[#ff2a3a]/35 bg-[#09080d]/85 px-3.5 py-2 shadow-lg">
          <div className="flex items-center gap-2 font-mono text-[10px] tracking-[0.16em] text-[#ff4d5a]">
            <span>{activeStage.code}</span>
            <span aria-hidden="true">/</span>
            <span className="text-sky-400 tabular-nums">{progressPct}%</span>
          </div>
          <div className="font-display text-sm font-bold text-white leading-tight mt-0.5">
            {activeStage.title}
          </div>
        </div>

        {hoveredPart && (
          <div className="rounded-xl border border-sky-400/45 bg-[#09080d]/90 px-3 py-1.5 font-mono text-[11px] text-sky-300 flex items-center gap-1.5">
            <Target className="w-3.5 h-3.5" />
            <span>{hoveredPart}</span>
          </div>
        )}
      </div>

      {/* Top-Right Compact Reference & Fullscreen Buttons */}
      <div className="absolute top-4 right-4 z-20 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setShowRef((v) => !v)}
          title="Compare with reference image"
          aria-label="Toggle reference image"
          className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors cursor-pointer ${
            showRef
              ? 'border-[#ff2a3a] bg-[#ff2a3a] text-white'
              : 'border-white/15 bg-[#09080d]/85 text-slate-200 hover:border-[#ff2a3a]/60'
          }`}
        >
          <ImageIcon className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Reference</span>
        </button>

        <button
          type="button"
          onClick={() => setFullscreen((v) => !v)}
          title={fullscreen ? 'Exit fullscreen' : 'Fullscreen 3D Stadium'}
          aria-label={fullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-[#09080d]/85 text-slate-200 hover:border-[#ff2a3a]/60 hover:text-white transition-colors cursor-pointer"
        >
          {fullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
        </button>
      </div>

      {/* Optional Reference Photo Comparison Inset */}
      {showRef && (
        <div className="absolute top-16 right-4 z-20 w-44 sm:w-56 overflow-hidden rounded-xl border border-[#ff2a3a]/45 bg-[#09080d]/95 shadow-2xl">
          <div className="flex items-center justify-between px-2.5 py-1.5 border-b border-white/10 text-[10px] font-mono text-slate-300">
            <span>Architecture Ref</span>
            <button
              type="button"
              onClick={() => setShowRef(false)}
              className="text-slate-400 hover:text-white cursor-pointer"
              aria-label="Close reference"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
          <img
            src={REFERENCE_IMAGE_URL}
            alt="Reference futuristic red and black stadium"
            className="w-full h-32 object-cover"
          />
        </div>
      )}

      {/* Collapsible Bottom Engineering Dock (Zero Viewport Occlusion, no backdrop-filter) */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 w-[calc(100%-1.5rem)] max-w-[920px] flex flex-col items-center">
        <button
          type="button"
          onClick={() => setControlsOpen((o) => !o)}
          className="mb-1.5 inline-flex items-center gap-1 rounded-t-lg border border-b-0 border-white/15 bg-[#0b0a0f]/92 px-3 py-1 font-mono text-[10px] tracking-wider text-slate-300 hover:text-white cursor-pointer"
        >
          {controlsOpen ? (
            <>
              <ChevronDown className="w-3 h-3" />
              Hide Controls
            </>
          ) : (
            <>
              <ChevronUp className="w-3 h-3" />
              Show Controls
            </>
          )}
        </button>

        {controlsOpen && (
          <div className="w-full rounded-2xl border border-white/15 bg-[#0b0a0f]/92 px-3.5 py-3 shadow-2xl space-y-2.5">
            {/* Row 1: Play/Pause, Replay, Assembly Timeline Scrubber, Camera Presets */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    if (progressPct >= 100) {
                      replayTriggerRef.current?.();
                    } else {
                      setPlaying((v) => !v);
                    }
                  }}
                  aria-label={playing ? 'Pause assembly' : 'Play assembly'}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#ff2a3a] hover:bg-[#ff4757] text-white transition-colors cursor-pointer"
                >
                  {playing && progressPct < 100 ? (
                    <Pause className="w-3.5 h-3.5" />
                  ) : (
                    <Play className="w-3.5 h-3.5 ml-0.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => replayTriggerRef.current?.()}
                  title="Replay assembly sequence"
                  aria-label="Replay assembly"
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/15 bg-[#14141b] px-2.5 text-xs font-medium text-slate-200 hover:border-[#ff2a3a]/50 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Replay</span>
                </button>
              </div>

              {/* Assembly Timeline Scrubber */}
              <div className="flex-1 min-w-[140px] flex items-center gap-2">
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={progressPct}
                  aria-label="Assembly progress"
                  onChange={(e) => {
                    setPlaying(false);
                    setProgressRef.current?.(Number(e.target.value) / 100);
                  }}
                  className="w-full accent-[#ff2a3a] cursor-pointer h-1.5 bg-white/15 rounded-lg"
                />
                <span className="w-9 text-right font-mono text-xs font-bold text-[#ff4d5a] tabular-nums">
                  {progressPct}%
                </span>
              </div>

              {/* Camera Presets */}
              <div className="flex items-center gap-1 rounded-lg bg-[#14141b] p-0.5 border border-white/10">
                {(['aerial', 'exterior', 'pitch', 'reset'] as const).map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => presetTriggerRef.current?.(preset)}
                    className={`px-2 py-1 rounded-md text-[11px] font-medium capitalize transition-colors cursor-pointer whitespace-nowrap ${
                      activePreset === preset
                        ? 'bg-[#ff2a3a] text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            {/* Row 2: Live Construction Status */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-1.5 pt-2 border-t border-white/[0.08]">
              {statuses.map((s) => {
                const done = s.progress >= 100;
                const building = s.progress > 0 && s.progress < 100;
                return (
                  <div
                    key={s.key}
                    className="flex flex-col gap-0.5 text-[10px] font-mono leading-tight"
                  >
                    <div className="flex items-center justify-between gap-1 text-slate-400">
                      <span className="truncate">{s.label}</span>
                      <span
                        className={
                          done
                            ? 'text-[#ff4d5a] font-semibold'
                            : building
                              ? 'text-sky-400'
                              : 'text-slate-600'
                        }
                      >
                        {done ? 'Complete' : building ? `${s.progress}%` : 'Wait'}
                      </span>
                    </div>
                    <div className="h-1 w-full rounded-full bg-white/10 overflow-hidden">
                      <div
                        className={`h-full transition-all duration-150 ${
                          done ? 'bg-[#ff2a3a]' : 'bg-sky-400'
                        }`}
                        style={{ width: `${s.progress}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default FootballStadiumAssembly;
