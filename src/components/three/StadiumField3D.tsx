import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

interface StadiumField3DProps {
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

function createPitchTexture() {
  const w = 1024;
  const h = 640;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Dark esports mowed grass stripes
  const stripeCount = 12;
  const sw = w / stripeCount;
  for (let i = 0; i < stripeCount; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#0d3d29' : '#104932';
    ctx.fillRect(i * sw, 0, sw + 1, h);
  }

  // Subtle vignette along edges
  const grad = ctx.createRadialGradient(w / 2, h / 2, 120, w / 2, h / 2, w * 0.65);
  grad.addColorStop(0, 'rgba(163, 255, 18, 0.08)');
  grad.addColorStop(1, 'rgba(5, 8, 15, 0.45)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Crisp glowing pitch markings
  ctx.strokeStyle = 'rgba(218, 255, 165, 0.85)';
  ctx.lineWidth = 4;

  const padX = 56;
  const padY = 48;
  ctx.strokeRect(padX, padY, w - padX * 2, h - padY * 2);

  // Halfway line
  ctx.beginPath();
  ctx.moveTo(w / 2, padY);
  ctx.lineTo(w / 2, h - padY);
  ctx.stroke();

  // Center circle & spot
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, 74, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#a3ff12';
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, 7, 0, Math.PI * 2);
  ctx.fill();

  // Penalty boxes
  const boxW = 148;
  const boxH = 310;
  ctx.strokeRect(padX, (h - boxH) / 2, boxW, boxH);
  ctx.strokeRect(w - padX - boxW, (h - boxH) / 2, boxW, boxH);

  // 6-yard boxes
  const sBoxW = 54;
  const sBoxH = 156;
  ctx.strokeRect(padX, (h - sBoxH) / 2, sBoxW, sBoxH);
  ctx.strokeRect(w - padX - sBoxW, (h - sBoxH) / 2, sBoxW, sBoxH);

  // Penalty arcs
  ctx.beginPath();
  ctx.arc(padX + 102, h / 2, 64, -0.78, 0.78);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(w - padX - 102, h / 2, 64, Math.PI - 0.78, Math.PI + 0.78);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function StadiumField3D({ className = '' }: StadiumField3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = isSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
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
    renderer.toneMappingExposure = 1.16;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x000000, 0);

    const w = Math.max(container.clientWidth, 260);
    const h = Math.max(container.clientHeight, 260);
    renderer.setSize(w, h);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(36, w / h, 0.1, 80);
    camera.position.set(0, 4.4, 7.6);
    camera.lookAt(0, 0.1, 0);

    const hemi = new THREE.HemisphereLight(0x8cb8ff, 0x051811, 0.85);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff4d6, 2.2);
    key.position.set(6, 9, 5);
    scene.add(key);

    const limeRim = new THREE.DirectionalLight(0xa3ff12, 1.5);
    limeRim.position.set(-6, 4, -5);
    scene.add(limeRim);

    const stadium = new THREE.Group();
    scene.add(stadium);

    // 1. Pitch base platform
    const pitchTex = createPitchTexture();
    pitchTex.anisotropy = renderer.capabilities.getMaxAnisotropy();

    const baseGeo = new THREE.BoxGeometry(6.6, 0.28, 4.4);
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x09111e,
      metalness: 0.45,
      roughness: 0.42,
    });
    const baseMesh = new THREE.Mesh(baseGeo, baseMat);
    baseMesh.position.y = -0.14;
    stadium.add(baseMesh);

    const pitchGeo = new THREE.PlaneGeometry(5.6, 3.5);
    const pitchMat = new THREE.MeshStandardMaterial({
      map: pitchTex,
      roughness: 0.85,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const pitch = new THREE.Mesh(pitchGeo, pitchMat);
    pitch.rotation.x = -Math.PI / 2;
    pitch.position.y = 0.015;
    stadium.add(pitch);

    // 2. Stepped Stadium Bowl Stands
    const standMat = new THREE.MeshStandardMaterial({
      color: 0x101c33,
      metalness: 0.52,
      roughness: 0.4,
    });
    const limeLedMat = new THREE.MeshStandardMaterial({
      color: 0xa3ff12,
      emissive: 0x67b300,
      emissiveIntensity: 1.0,
      metalness: 0.3,
      roughness: 0.2,
    });

    const sideStandGeo = new THREE.BoxGeometry(5.8, 0.52, 0.48);
    const backStandGeo = new THREE.BoxGeometry(0.48, 0.52, 3.6);
    const ledSideGeo = new THREE.BoxGeometry(5.7, 0.04, 0.04);
    const ledBackGeo = new THREE.BoxGeometry(0.04, 0.04, 3.5);

    const tiers = [
      { y: 0.26, offsetZ: 2.02, offsetX: 3.06, scaleY: 1 },
      { y: 0.62, offsetZ: 2.34, offsetX: 3.38, scaleY: 1.25 },
    ];
    for (const t of tiers) {
      const n = new THREE.Mesh(sideStandGeo, standMat);
      n.position.set(0, t.y, -t.offsetZ);
      n.scale.set(1, t.scaleY, 1);
      stadium.add(n);

      const s = n.clone();
      s.position.z = t.offsetZ;
      stadium.add(s);

      const wStand = new THREE.Mesh(backStandGeo, standMat);
      wStand.position.set(-t.offsetX, t.y, 0);
      wStand.scale.set(1, t.scaleY, 1);
      stadium.add(wStand);

      const eStand = wStand.clone();
      eStand.position.x = t.offsetX;
      stadium.add(eStand);

      // LED edge ribbons
      const ledN = new THREE.Mesh(ledSideGeo, limeLedMat);
      ledN.position.set(0, t.y + 0.14 * t.scaleY, -(t.offsetZ - 0.24));
      stadium.add(ledN);

      const ledS = ledN.clone();
      ledS.position.z = t.offsetZ - 0.24;
      stadium.add(ledS);

      const ledW = new THREE.Mesh(ledBackGeo, limeLedMat);
      ledW.position.set(-(t.offsetX - 0.24), t.y + 0.14 * t.scaleY, 0);
      stadium.add(ledW);

      const ledE = ledW.clone();
      ledE.position.x = t.offsetX - 0.24;
      stadium.add(ledE);
    }

    // 3. Four corner floodlight pylons
    const pylonGeo = new THREE.CylinderGeometry(0.04, 0.065, 2.05, 8);
    const headGeo = new THREE.BoxGeometry(0.46, 0.16, 0.12);
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xeaffc2 });
    const corners: Array<[number, number]> = [
      [-3.1, -2.0],
      [3.1, -2.0],
      [-3.1, 2.0],
      [3.1, 2.0],
    ];
    for (const [cx, cz] of corners) {
      const pylon = new THREE.Mesh(pylonGeo, baseMat);
      pylon.position.set(cx, 1.0, cz);
      stadium.add(pylon);

      const head = new THREE.Mesh(headGeo, bulbMat);
      head.position.set(cx, 2.05, cz);
      head.lookAt(0, 0, 0);
      stadium.add(head);
    }

    // 4. Twin goals
    const postMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.75,
      roughness: 0.22,
    });
    const crossbarGeo = new THREE.BoxGeometry(0.05, 0.05, 0.74);
    const postGeo = new THREE.BoxGeometry(0.05, 0.28, 0.05);
    for (const side of [-1, 1]) {
      const gx = side * 2.52;
      const bar = new THREE.Mesh(crossbarGeo, postMat);
      bar.position.set(gx, 0.28, 0);
      stadium.add(bar);

      const p1 = new THREE.Mesh(postGeo, postMat);
      p1.position.set(gx, 0.14, -0.35);
      stadium.add(p1);

      const p2 = p1.clone();
      p2.position.z = 0.35;
      stadium.add(p2);
    }

    // 5. Animated holographic tactical ball trajectory arc
    const arcCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.4, 0.08, 0.85),
      new THREE.Vector3(-0.1, 1.15, 0.12),
      new THREE.Vector3(1.5, 0.65, -0.42),
      new THREE.Vector3(2.48, 0.18, 0.1),
    ]);
    const arcGeo = new THREE.TubeGeometry(arcCurve, 44, 0.022, 8, false);
    const arcMat = new THREE.MeshBasicMaterial({
      color: 0xa3ff12,
      transparent: true,
      opacity: 0.72,
    });
    const arcMesh = new THREE.Mesh(arcGeo, arcMat);
    stadium.add(arcMesh);

    const ballGeo = new THREE.SphereGeometry(0.095, 20, 20);
    const ballMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0x76c700,
      emissiveIntensity: 0.65,
      roughness: 0.25,
      metalness: 0.2,
    });
    const tracerBall = new THREE.Mesh(ballGeo, ballMat);
    stadium.add(tracerBall);

    // Drag to rotate
    let dragging = false;
    let lastX = 0;
    let targetYaw = 0.42;
    const onDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      targetYaw += (e.clientX - lastX) * 0.008;
      lastX = e.clientX;
    };
    const onUp = () => {
      dragging = false;
    };
    container.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    const ro = new ResizeObserver(() => {
      const nw = Math.max(container.clientWidth, 240);
      const nh = Math.max(container.clientHeight, 220);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    });
    ro.observe(container);

    const clock = new THREE.Clock();
    const tmpPos = new THREE.Vector3();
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

      if (!dragging) targetYaw += delta * 0.14;
      stadium.rotation.y = THREE.MathUtils.damp(stadium.rotation.y, targetYaw, 5, delta);

      const t = (elapsed * 0.34) % 1;
      arcCurve.getPointAt(t, tmpPos);
      tracerBall.position.copy(tmpPos);

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      container.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      baseGeo.dispose();
      pitchGeo.dispose();
      sideStandGeo.dispose();
      backStandGeo.dispose();
      ledSideGeo.dispose();
      ledBackGeo.dispose();
      pylonGeo.dispose();
      headGeo.dispose();
      crossbarGeo.dispose();
      postGeo.dispose();
      arcGeo.dispose();
      ballGeo.dispose();
      pitchTex.dispose();
      baseMat.dispose();
      pitchMat.dispose();
      standMat.dispose();
      limeLedMat.dispose();
      bulbMat.dispose();
      postMat.dispose();
      arcMat.dispose();
      ballMat.dispose();
      envTex.dispose();
      renderer.dispose();
    };
  }, []);

  if (fallback) {
    return (
      <div className={`flex items-center justify-center ${className}`}>
        <div className="w-64 h-40 rounded-xl border border-[#a3ff12]/30 bg-emerald-950/60" />
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      className={`relative w-full h-full min-h-[260px] select-none cursor-grab active:cursor-grabbing ${className}`}
      aria-label="Interactive 3D Football Stadium Arena"
    />
  );
}
