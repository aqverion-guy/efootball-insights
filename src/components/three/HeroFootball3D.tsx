import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

interface HeroFootball3DProps {
  className?: string;
}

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

function createSoccerBallTextures() {
  const width = 1024;
  const height = 512;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = width;
  albedoCanvas.height = height;
  const ctx = albedoCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = width;
  bumpCanvas.height = height;
  const bCtx = bumpCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = width;
  roughCanvas.height = height;
  const rCtx = roughCanvas.getContext('2d')!;

  // Base satin slate-navy/pearl leather
  ctx.fillStyle = '#d7e2ec';
  ctx.fillRect(0, 0, width, height);

  bCtx.fillStyle = '#cfcfcf';
  bCtx.fillRect(0, 0, width, height);

  rCtx.fillStyle = '#606060';
  rCtx.fillRect(0, 0, width, height);

  // Subtle micro-grain texture across panels
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const a = 0.03 + Math.random() * 0.05;
    ctx.fillStyle = Math.random() > 0.5 ? `rgba(15,23,42,${a})` : `rgba(255,255,255,${a})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Draw geometric pentagon/hexagon panel pattern evenly distributed in equirectangular space
  const drawPoly = (
    c: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    r: number,
    sides: number,
    rot = 0,
  ) => {
    c.beginPath();
    for (let i = 0; i < sides; i++) {
      const ang = rot + (i / sides) * Math.PI * 2;
      const px = cx + Math.cos(ang) * r;
      const py = cy + Math.sin(ang) * r;
      if (i === 0) c.moveTo(px, py);
      else c.lineTo(px, py);
    }
    c.closePath();
  };

  // Grid of dark carbon pentagon patches with electric lime seam outlines
  const rows = [
    { y: 60, count: 6, r: 38, offset: 0 },
    { y: 158, count: 8, r: 44, offset: 64 },
    { y: 256, count: 8, r: 46, offset: 0 },
    { y: 354, count: 8, r: 44, offset: 64 },
    { y: 452, count: 6, r: 38, offset: 85 },
  ];

  // Connecting hexagonal seam lines first
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4;
  bCtx.strokeStyle = '#252525';
  bCtx.lineWidth = 8;

  for (const row of rows) {
    const step = width / row.count;
    for (let i = -1; i <= row.count; i++) {
      const cx = i * step + row.offset;
      const cy = row.y;

      // Subtle lime inner accent chevron around seams
      drawPoly(ctx, cx, cy, row.r * 1.48, 6, Math.PI / 6);
      ctx.strokeStyle = 'rgba(16, 185, 129, 0.35)';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Main seam groove
      drawPoly(ctx, cx, cy, row.r * 1.42, 6, Math.PI / 6);
      ctx.strokeStyle = '#09111f';
      ctx.lineWidth = 4.5;
      ctx.stroke();

      drawPoly(bCtx, cx, cy, row.r * 1.42, 6, Math.PI / 6);
      bCtx.stroke();

      // Dark carbon pentagon center
      drawPoly(ctx, cx, cy, row.r * 0.72, 5, -Math.PI / 2);
      const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, row.r);
      grad.addColorStop(0, '#121d33');
      grad.addColorStop(1, '#060b14');
      ctx.fillStyle = grad;
      ctx.fill();

      // Glowing electric lime precision ring edge on carbon panels
      ctx.strokeStyle = '#a3ff12';
      ctx.lineWidth = 2.8;
      ctx.stroke();

      // Bump recessed seam
      drawPoly(bCtx, cx, cy, row.r * 0.72, 5, -Math.PI / 2);
      bCtx.fillStyle = '#999999';
      bCtx.fill();
      bCtx.strokeStyle = '#181818';
      bCtx.lineWidth = 6;
      bCtx.stroke();

      // Matte roughness on carbon pentagons
      drawPoly(rCtx, cx, cy, row.r * 0.72, 5, -Math.PI / 2);
      rCtx.fillStyle = '#383838';
      rCtx.fill();
    }
  }

  const albedoMap = new THREE.CanvasTexture(albedoCanvas);
  albedoMap.colorSpace = THREE.SRGBColorSpace;
  albedoMap.wrapS = THREE.RepeatWrapping;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;

  const roughMap = new THREE.CanvasTexture(roughCanvas);
  roughMap.wrapS = THREE.RepeatWrapping;

  return { albedoMap, bumpMap, roughMap };
}

function createShadowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 8, 128, 128, 120);
  grad.addColorStop(0, 'rgba(163, 255, 18, 0.34)');
  grad.addColorStop(0.42, 'rgba(16, 185, 129, 0.16)');
  grad.addColorStop(1, 'rgba(5, 8, 15, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function HeroFootball3D({ className = '' }: HeroFootball3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    const isSoftwareGl = isSoftwareWebGL();
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setFallback(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setClearColor(0x000000, 0);

    const width = Math.max(container.clientWidth, 280);
    const height = Math.max(container.clientHeight, 260);
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    // Studio reflection map via RoomEnvironment
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100);
    camera.position.set(0, 0.45, 5.4);
    camera.lookAt(0, 0, 0);

    // 3-point warm/cool lighting rig
    const hemi = new THREE.HemisphereLight(0x88b4ff, 0x091815, 0.85);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff5e0, 2.4);
    keyLight.position.set(4.5, 5.5, 5.0);
    keyLight.castShadow = !isSoftwareGl;
    scene.add(keyLight);

    const rimLime = new THREE.DirectionalLight(0xa3ff12, 1.9);
    rimLime.position.set(-4.5, 2.5, -3.5);
    scene.add(rimLime);

    const fillEmerald = new THREE.PointLight(0x10b981, 12, 14);
    fillEmerald.position.set(2.2, -2.5, 3.2);
    scene.add(fillEmerald);

    // Composite Hero Group
    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    // 1. Primary Football Sphere
    const { albedoMap, bumpMap, roughMap } = createSoccerBallTextures();
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    albedoMap.anisotropy = maxAniso;
    bumpMap.anisotropy = maxAniso;

    const ballGeo = new THREE.SphereGeometry(1.18, 64, 64);
    const ballMat = new THREE.MeshPhysicalMaterial({
      map: albedoMap,
      bumpMap,
      bumpScale: 0.032,
      roughnessMap: roughMap,
      roughness: 0.36,
      metalness: 0.18,
      clearcoat: 0.72,
      clearcoatRoughness: 0.22,
    });
    const ballMesh = new THREE.Mesh(ballGeo, ballMat);
    ballMesh.castShadow = true;
    ballMesh.receiveShadow = true;

    const ballSpinGroup = new THREE.Group();
    ballSpinGroup.add(ballMesh);

    // 2. Subtle precision seam equatorial collar inside geodesic cage
    const seamBandGeo = new THREE.TorusGeometry(1.186, 0.009, 12, 96);
    const seamBandMat = new THREE.MeshStandardMaterial({
      color: 0xa3ff12,
      emissive: 0x6cb800,
      emissiveIntensity: 0.85,
      metalness: 0.65,
      roughness: 0.2,
    });
    const seamBandA = new THREE.Mesh(seamBandGeo, seamBandMat);
    seamBandA.rotation.x = Math.PI / 2;
    ballSpinGroup.add(seamBandA);

    rootGroup.add(ballSpinGroup);

    // 3. Outer Gimbal Orbital Ring 1 (Brushed Titanium)
    const outerRingGeo = new THREE.TorusGeometry(1.66, 0.022, 16, 100);
    const outerRingMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      metalness: 0.92,
      roughness: 0.18,
    });
    const outerRing = new THREE.Mesh(outerRingGeo, outerRingMat);
    outerRing.rotation.x = Math.PI * 0.36;
    outerRing.rotation.y = Math.PI * 0.16;
    rootGroup.add(outerRing);

    // 4. Outer Gimbal Orbital Ring 2 (Electric Lime Accent)
    const limeRingGeo = new THREE.TorusGeometry(1.48, 0.011, 12, 96);
    const limeRingMat = new THREE.MeshStandardMaterial({
      color: 0xa3ff12,
      emissive: 0x76c700,
      emissiveIntensity: 1.1,
      metalness: 0.4,
      roughness: 0.2,
    });
    const limeRing = new THREE.Mesh(limeRingGeo, limeRingMat);
    limeRing.rotation.x = -Math.PI * 0.28;
    limeRing.rotation.z = Math.PI * 0.18;
    rootGroup.add(limeRing);

    // 5. Floating Orbital Nodes (InstancedMesh)
    const nodeCount = 28;
    const nodeGeo = new THREE.OctahedronGeometry(0.036, 0);
    const nodeMat = new THREE.MeshStandardMaterial({
      color: 0xa3ff12,
      emissive: 0x4ca600,
      emissiveIntensity: 0.9,
      roughness: 0.25,
      metalness: 0.7,
    });
    const nodes = new THREE.InstancedMesh(nodeGeo, nodeMat, nodeCount);
    const dummy = new THREE.Object3D();
    const nodeAngles: Array<{ r: number; angle: number; y: number; speed: number }> = [];
    for (let i = 0; i < nodeCount; i++) {
      const r = 1.65 + (i % 5) * 0.18;
      const angle = (i / nodeCount) * Math.PI * 2;
      const y = (Math.sin(i * 1.9) * 0.95);
      const speed = 0.22 + (i % 4) * 0.08;
      nodeAngles.push({ r, angle, y, speed });
      dummy.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
      dummy.scale.setScalar(0.75 + (i % 3) * 0.35);
      dummy.updateMatrix();
      nodes.setMatrixAt(i, dummy.matrix);
    }
    nodes.instanceMatrix.needsUpdate = true;
    nodes.frustumCulled = false;
    rootGroup.add(nodes);

    // 6. Grounded Radial Contact Shadow / Pitch Glow Disc
    const shadowTex = createShadowTexture();
    const shadowGeo = new THREE.PlaneGeometry(3.4, 3.4);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.85,
    });
    const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -1.62;
    scene.add(shadowPlane);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Pointer parallax state
    const pointer = { x: 0, y: 0 };
    const handlePointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      pointer.x = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      pointer.y = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    };
    container.addEventListener('pointermove', handlePointerMove, { passive: true });

    const handleResize = () => {
      if (!container) return;
      const w = Math.max(container.clientWidth, 240);
      const h = Math.max(container.clientHeight, 220);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    const onContextLost = (e: Event) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.08);
      const elapsed = clock.getElapsedTime();

      if (!reducedMotion) {
        ballSpinGroup.rotation.y += delta * 0.42;
        ballSpinGroup.rotation.x += delta * 0.14;
        outerRing.rotation.z += delta * 0.18;
        limeRing.rotation.y -= delta * 0.34;
        rootGroup.position.y = Math.sin(elapsed * 1.15) * 0.09;

        for (let i = 0; i < nodeCount; i++) {
          const n = nodeAngles[i]!;
          const ang = n.angle + elapsed * n.speed;
          dummy.position.set(
            Math.cos(ang) * n.r,
            n.y + Math.sin(elapsed * 1.5 + i) * 0.06,
            Math.sin(ang) * n.r,
          );
          dummy.rotation.set(elapsed + i, elapsed * 0.7, 0);
          dummy.scale.setScalar(0.75 + (i % 3) * 0.32);
          dummy.updateMatrix();
          nodes.setMatrixAt(i, dummy.matrix);
        }
        nodes.instanceMatrix.needsUpdate = true;
      }

      // Smooth pointer parallax damping
      rootGroup.rotation.y = THREE.MathUtils.damp(
        rootGroup.rotation.y,
        pointer.x * 0.35,
        4,
        delta,
      );
      rootGroup.rotation.x = THREE.MathUtils.damp(
        rootGroup.rotation.x,
        pointer.y * 0.22,
        4,
        delta,
      );

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      container.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      ballGeo.dispose();
      ballMat.dispose();
      seamBandGeo.dispose();
      seamBandMat.dispose();
      outerRingGeo.dispose();
      outerRingMat.dispose();
      limeRingGeo.dispose();
      limeRingMat.dispose();
      nodeGeo.dispose();
      nodeMat.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
      shadowTex.dispose();
      albedoMap.dispose();
      bumpMap.dispose();
      roughMap.dispose();
      envTex.dispose();
      renderer.dispose();
    };
  }, []);

  if (fallback) {
    return (
      <div className={`relative flex items-center justify-center ${className}`}>
        <div className="w-56 h-56 rounded-full border border-[#a3ff12]/40 bg-gradient-to-br from-[#142038] via-[#09101d] to-[#05080f] shadow-[0_0_80px_-10px_rgba(163,255,18,0.4)] flex items-center justify-center">
          <div className="w-32 h-32 rounded-full border-2 border-[#a3ff12]/60" />
        </div>
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      className={`relative w-full h-full min-h-[260px] select-none cursor-grab active:cursor-grabbing ${className}`}
      aria-label="Interactive 3D eFootball"
    />
  );
}
