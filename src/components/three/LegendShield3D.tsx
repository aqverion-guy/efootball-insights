import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

interface LegendShield3DProps {
  rating?: number;
  label?: string;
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

function createCrestFaceTexture(rating: number, label: string) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 640;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 512, 640);
  grad.addColorStop(0, '#0f1b30');
  grad.addColorStop(0.5, '#09111f');
  grad.addColorStop(1, '#182414');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 640);

  // Diagonal gold sheen bands
  ctx.fillStyle = 'rgba(245, 200, 76, 0.1)';
  ctx.beginPath();
  ctx.moveTo(0, 120);
  ctx.lineTo(512, 0);
  ctx.lineTo(512, 160);
  ctx.lineTo(0, 290);
  ctx.closePath();
  ctx.fill();

  // Inner crest border
  ctx.strokeStyle = 'rgba(245, 200, 76, 0.72)';
  ctx.lineWidth = 6;
  ctx.strokeRect(38, 38, 436, 564);

  // Rating
  ctx.fillStyle = '#f5c84c';
  ctx.font = 'bold 148px Oxanium, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(rating), 256, 250);

  ctx.fillStyle = '#a3ff12';
  ctx.font = '600 32px Oxanium, sans-serif';
  ctx.fillText('ICON LEGEND', 256, 308);

  // Star row
  ctx.fillStyle = '#f5c84c';
  ctx.font = '40px sans-serif';
  ctx.fillText('★ ★ ★ ★ ★', 256, 382);

  // Divider line
  ctx.strokeStyle = 'rgba(163, 255, 18, 0.65)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(100, 428);
  ctx.lineTo(412, 428);
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 46px Oxanium, sans-serif';
  ctx.fillText(label.toUpperCase().slice(0, 14), 256, 498);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 24px sans-serif';
  ctx.fillText('HALL OF FAME', 256, 548);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function LegendShield3D({
  rating = 99,
  label = 'Icon XI',
  className = '',
}: LegendShield3DProps) {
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
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x000000, 0);

    const w = Math.max(container.clientWidth, 240);
    const h = Math.max(container.clientHeight, 260);
    renderer.setSize(w, h);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(35, w / h, 0.1, 50);
    camera.position.set(0, 0.1, 5.1);

    const hemi = new THREE.HemisphereLight(0xaad0ff, 0x091612, 0.9);
    scene.add(hemi);
    const key = new THREE.DirectionalLight(0xfff1c9, 2.5);
    key.position.set(4, 5, 4);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xa3ff12, 1.8);
    rim.position.set(-4, 2, -3);
    scene.add(rim);

    const group = new THREE.Group();
    scene.add(group);

    // Classic shield crest silhouette
    const shieldShape = new THREE.Shape();
    shieldShape.moveTo(0, 1.48);
    shieldShape.quadraticCurveTo(0.85, 1.4, 1.05, 1.08);
    shieldShape.lineTo(1.05, -0.35);
    shieldShape.quadraticCurveTo(1.02, -0.95, 0, -1.52);
    shieldShape.quadraticCurveTo(-1.02, -0.95, -1.05, -0.35);
    shieldShape.lineTo(-1.05, 1.08);
    shieldShape.quadraticCurveTo(-0.85, 1.4, 0, 1.48);

    const shieldGeo = new THREE.ExtrudeGeometry(shieldShape, {
      depth: 0.18,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.05,
      bevelSegments: 4,
    });
    shieldGeo.translate(0, 0, -0.09);

    const goldFrameMat = new THREE.MeshPhysicalMaterial({
      color: 0xf5c84c,
      metalness: 0.95,
      roughness: 0.18,
      clearcoat: 0.6,
    });
    const shieldMesh = new THREE.Mesh(shieldGeo, goldFrameMat);
    group.add(shieldMesh);

    const faceTex = createCrestFaceTexture(rating, label);
    faceTex.anisotropy = renderer.capabilities.getMaxAnisotropy();

    const faceGeo = new THREE.PlaneGeometry(1.72, 2.24);
    const faceMat = new THREE.MeshStandardMaterial({
      map: faceTex,
      roughness: 0.35,
      metalness: 0.25,
    });
    const frontFace = new THREE.Mesh(faceGeo, faceMat);
    frontFace.position.z = 0.155;
    group.add(frontFace);

    const backFace = frontFace.clone();
    backFace.position.z = -0.155;
    backFace.rotation.y = Math.PI;
    group.add(backFace);

    // Floating lime energy halo ring around the shield
    const ringGeo = new THREE.TorusGeometry(1.72, 0.015, 12, 80);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xa3ff12,
      emissive: 0x62ab00,
      emissiveIntensity: 0.9,
      metalness: 0.4,
      roughness: 0.2,
    });
    const haloRing = new THREE.Mesh(ringGeo, ringMat);
    haloRing.rotation.x = Math.PI * 0.42;
    group.add(haloRing);

    let dragging = false;
    let lastX = 0;
    let targetYaw = 0;
    const onDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      targetYaw += (e.clientX - lastX) * 0.014;
      lastX = e.clientX;
    };
    const onUp = () => {
      dragging = false;
    };
    container.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    const ro = new ResizeObserver(() => {
      const nw = Math.max(container.clientWidth, 200);
      const nh = Math.max(container.clientHeight, 220);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    });
    ro.observe(container);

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

      if (!dragging) targetYaw = Math.sin(elapsed * 0.75) * 0.42;
      group.rotation.y = THREE.MathUtils.damp(group.rotation.y, targetYaw, 5, delta);
      group.position.y = Math.sin(elapsed * 1.4) * 0.06;
      haloRing.rotation.z += delta * 0.45;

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
      shieldGeo.dispose();
      faceGeo.dispose();
      ringGeo.dispose();
      faceTex.dispose();
      goldFrameMat.dispose();
      faceMat.dispose();
      ringMat.dispose();
      envTex.dispose();
      renderer.dispose();
    };
  }, [rating, label]);

  if (fallback) {
    return (
      <div className={`flex items-center justify-center ${className}`}>
        <div className="w-36 h-48 rounded-2xl border-2 border-amber-400/50 bg-[#0e1729] flex flex-col items-center justify-center">
          <span className="font-display text-5xl font-bold text-amber-300">{rating}</span>
          <span className="text-xs text-[#a3ff12] mt-1">{label}</span>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      className={`relative w-full h-full min-h-[260px] select-none cursor-grab active:cursor-grabbing ${className}`}
      aria-label="Interactive 3D Legend Shield Card"
    />
  );
}
