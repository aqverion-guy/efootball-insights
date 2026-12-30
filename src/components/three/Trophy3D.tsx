import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

interface Trophy3DProps {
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

export function Trophy3D({ className = '' }: Trophy3DProps) {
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
    renderer.toneMappingExposure = 1.18;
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

    const camera = new THREE.PerspectiveCamera(36, w / h, 0.1, 50);
    camera.position.set(0, 1.85, 5.2);
    camera.lookAt(0, 1.25, 0);

    const hemi = new THREE.HemisphereLight(0xaad0ff, 0x0b1614, 0.9);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff1cc, 2.8);
    key.position.set(4, 6, 4);
    scene.add(key);

    const rim = new THREE.DirectionalLight(0xff2a3a, 1.6);
    rim.position.set(-4, 3, -3);
    scene.add(rim);

    // Composite Trophy Group (pivoted at y=0 bottom-center)
    const trophy = new THREE.Group();
    scene.add(trophy);

    const goldMat = new THREE.MeshPhysicalMaterial({
      color: 0xf5c84c,
      metalness: 0.96,
      roughness: 0.16,
      clearcoat: 0.4,
      anisotropy: 0.65,
    });

    const brushedGoldMat = new THREE.MeshStandardMaterial({
      color: 0xdca52a,
      metalness: 0.92,
      roughness: 0.34,
    });

    const obsidianMat = new THREE.MeshStandardMaterial({
      color: 0x0c0c11,
      metalness: 0.35,
      roughness: 0.28,
    });

    const limeTrimMat = new THREE.MeshStandardMaterial({
      color: 0xff2a3a,
      emissive: 0xb91c1c,
      emissiveIntensity: 0.85,
      metalness: 0.5,
      roughness: 0.2,
    });

    // 1. Stepped marble plinth base
    const baseLowerGeo = new THREE.CylinderGeometry(0.76, 0.84, 0.26, 36);
    const baseLower = new THREE.Mesh(baseLowerGeo, obsidianMat);
    baseLower.position.y = 0.13;
    trophy.add(baseLower);

    const baseUpperGeo = new THREE.CylinderGeometry(0.62, 0.72, 0.28, 36);
    const baseUpper = new THREE.Mesh(baseUpperGeo, obsidianMat);
    baseUpper.position.y = 0.4;
    trophy.add(baseUpper);

    // 2. Glowing electric lime accent ring
    const trimGeo = new THREE.TorusGeometry(0.71, 0.018, 12, 64);
    const trim = new THREE.Mesh(trimGeo, limeTrimMat);
    trim.rotation.x = Math.PI / 2;
    trim.position.y = 0.26;
    trophy.add(trim);

    // 3. Nameplate brass collar
    const collarGeo = new THREE.CylinderGeometry(0.56, 0.6, 0.14, 32);
    const collar = new THREE.Mesh(collarGeo, brushedGoldMat);
    collar.position.y = 0.61;
    trophy.add(collar);

    // 4. Sculpted stem & goblet cup (LatheGeometry)
    const lathePts = [
      new THREE.Vector2(0.46, 0.68),
      new THREE.Vector2(0.32, 0.78),
      new THREE.Vector2(0.18, 0.94),
      new THREE.Vector2(0.14, 1.18),
      new THREE.Vector2(0.24, 1.32),
      new THREE.Vector2(0.18, 1.44),
      new THREE.Vector2(0.42, 1.56),
      new THREE.Vector2(0.62, 1.88),
      new THREE.Vector2(0.72, 2.28),
      new THREE.Vector2(0.76, 2.38),
      new THREE.Vector2(0.68, 2.38),
      new THREE.Vector2(0.58, 2.04),
      new THREE.Vector2(0.36, 1.68),
      new THREE.Vector2(0.0, 1.62),
    ];
    const cupGeo = new THREE.LatheGeometry(lathePts, 48);
    const cup = new THREE.Mesh(cupGeo, goldMat);
    trophy.add(cup);

    // 5. Twin wing handles (TubeGeometry)
    const handleCurveR = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.62, 2.26, 0),
      new THREE.Vector3(0.98, 2.24, 0),
      new THREE.Vector3(1.06, 1.9, 0),
      new THREE.Vector3(0.78, 1.62, 0),
      new THREE.Vector3(0.44, 1.55, 0),
    ]);
    const handleGeoR = new THREE.TubeGeometry(handleCurveR, 28, 0.048, 12, false);
    const handleR = new THREE.Mesh(handleGeoR, goldMat);
    trophy.add(handleR);

    const handleL = handleR.clone();
    handleL.rotation.y = Math.PI;
    trophy.add(handleL);

    // 6. Floating champion crown orb inside chalice apex
    const orbGeo = new THREE.IcosahedronGeometry(0.28, 1);
    const orb = new THREE.Mesh(orbGeo, brushedGoldMat);
    orb.position.y = 2.52;
    trophy.add(orb);

    const orbRingGeo = new THREE.TorusGeometry(0.38, 0.012, 10, 48);
    const orbRing = new THREE.Mesh(orbRingGeo, limeTrimMat);
    orbRing.position.y = 2.52;
    orbRing.rotation.x = Math.PI * 0.38;
    trophy.add(orbRing);

    // Interactive drag to spin
    let dragging = false;
    let lastX = 0;
    let targetSpin = 0;
    const onPointerDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      targetSpin += (e.clientX - lastX) * 0.012;
      lastX = e.clientX;
    };
    const onPointerUp = () => {
      dragging = false;
    };
    container.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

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

      if (!dragging) {
        targetSpin += delta * 0.48;
      }
      trophy.rotation.y = THREE.MathUtils.damp(trophy.rotation.y, targetSpin, 6, delta);
      orb.position.y = 2.54 + Math.sin(elapsed * 2) * 0.05;
      orb.rotation.y = elapsed * 0.8;
      orbRing.position.y = orb.position.y;
      orbRing.rotation.z = -elapsed * 0.7;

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
      container.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      baseLowerGeo.dispose();
      baseUpperGeo.dispose();
      trimGeo.dispose();
      collarGeo.dispose();
      cupGeo.dispose();
      handleGeoR.dispose();
      orbGeo.dispose();
      orbRingGeo.dispose();
      goldMat.dispose();
      brushedGoldMat.dispose();
      obsidianMat.dispose();
      limeTrimMat.dispose();
      envTex.dispose();
      renderer.dispose();
    };
  }, []);

  if (fallback) {
    return (
      <div className={`flex items-center justify-center ${className}`}>
        <div className="w-28 h-28 rounded-full border border-amber-400/40 bg-amber-500/10 flex items-center justify-center text-amber-300 font-display text-2xl font-bold">
          #1
        </div>
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      className={`relative w-full h-full min-h-[260px] select-none cursor-grab active:cursor-grabbing ${className}`}
      aria-label="Interactive 3D Championship Trophy"
    />
  );
}
