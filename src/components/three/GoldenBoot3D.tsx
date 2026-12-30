import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

interface GoldenBoot3DProps {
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

export function GoldenBoot3D({ className = '' }: GoldenBoot3DProps) {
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
    const h = Math.max(container.clientHeight, 240);
    renderer.setSize(w, h);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 50);
    camera.position.set(0.4, 1.8, 5.4);
    camera.lookAt(0, 0.85, 0);

    const hemi = new THREE.HemisphereLight(0xb8d4ff, 0x0b1714, 0.9);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff1c9, 2.8);
    key.position.set(4, 6, 4);
    scene.add(key);

    const rim = new THREE.DirectionalLight(0xff2a3a, 1.75);
    rim.position.set(-4.5, 2.8, -3);
    scene.add(rim);

    const root = new THREE.Group();
    scene.add(root);

    const goldMat = new THREE.MeshPhysicalMaterial({
      color: 0xf7c948,
      metalness: 0.96,
      roughness: 0.15,
      clearcoat: 0.55,
      clearcoatRoughness: 0.18,
      anisotropy: 0.7,
    });

    const brushedGoldMat = new THREE.MeshStandardMaterial({
      color: 0xd99e1e,
      metalness: 0.9,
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
      emissiveIntensity: 0.95,
      metalness: 0.45,
      roughness: 0.2,
    });

    // 1. Stepped obsidian base plinth
    const base1Geo = new THREE.CylinderGeometry(1.18, 1.32, 0.22, 42);
    const base1 = new THREE.Mesh(base1Geo, obsidianMat);
    base1.position.y = 0.11;
    root.add(base1);

    const base2Geo = new THREE.CylinderGeometry(1.02, 1.12, 0.18, 42);
    const base2 = new THREE.Mesh(base2Geo, obsidianMat);
    base2.position.y = 0.31;
    root.add(base2);

    const trimRingGeo = new THREE.TorusGeometry(1.12, 0.016, 12, 72);
    const trimRing = new THREE.Mesh(trimRingGeo, limeTrimMat);
    trimRing.rotation.x = Math.PI / 2;
    trimRing.position.y = 0.22;
    root.add(trimRing);

    // 2. Sculpted Boot Upper (ExtrudeGeometry side silhouette)
    const bootGroup = new THREE.Group();
    bootGroup.position.set(-0.08, 0.56, 0);
    bootGroup.rotation.z = 0.08;
    root.add(bootGroup);

    const bootShape = new THREE.Shape();
    bootShape.moveTo(-0.98, 0.0);
    bootShape.lineTo(0.88, 0.0);
    bootShape.quadraticCurveTo(1.14, 0.04, 1.12, 0.22);
    bootShape.quadraticCurveTo(1.08, 0.42, 0.62, 0.56);
    bootShape.lineTo(0.08, 0.78);
    bootShape.lineTo(-0.18, 1.05);
    bootShape.quadraticCurveTo(-0.42, 0.94, -0.68, 1.06);
    bootShape.quadraticCurveTo(-0.96, 1.04, -1.04, 0.68);
    bootShape.quadraticCurveTo(-1.08, 0.25, -0.98, 0.0);

    const bootGeo = new THREE.ExtrudeGeometry(bootShape, {
      depth: 0.44,
      bevelEnabled: true,
      bevelThickness: 0.14,
      bevelSize: 0.09,
      bevelSegments: 6,
      curveSegments: 24,
    });
    bootGeo.translate(0, 0, -0.22);
    const bootMesh = new THREE.Mesh(bootGeo, goldMat);
    bootGroup.add(bootMesh);

    // 3. Beveled Soleplate
    const soleShape = new THREE.Shape();
    soleShape.moveTo(-1.0, -0.08);
    soleShape.lineTo(0.95, -0.08);
    soleShape.quadraticCurveTo(1.16, -0.06, 1.14, 0.04);
    soleShape.lineTo(-1.0, 0.04);
    soleShape.closePath();

    const soleGeo = new THREE.ExtrudeGeometry(soleShape, {
      depth: 0.5,
      bevelEnabled: true,
      bevelThickness: 0.05,
      bevelSize: 0.03,
      bevelSegments: 3,
    });
    soleGeo.translate(0, 0, -0.25);
    const soleMesh = new THREE.Mesh(soleGeo, brushedGoldMat);
    bootGroup.add(soleMesh);

    // 4. Conical Studs (6 forefoot + 4 heel)
    const studGeo = new THREE.CylinderGeometry(0.038, 0.055, 0.16, 12);
    const studCoords: Array<[number, number]> = [
      [-0.86, -0.18], [-0.86, 0.18],
      [-0.56, -0.18], [-0.56, 0.18],
      [0.24, -0.18], [0.24, 0.18],
      [0.58, -0.18], [0.58, 0.18],
      [0.9, -0.13], [0.9, 0.13],
    ];
    for (const [sx, sz] of studCoords) {
      const stud = new THREE.Mesh(studGeo, goldMat);
      stud.position.set(sx, -0.18, sz);
      bootGroup.add(stud);
    }

    // 5. Three sculpted speed ribs along boot flank
    const stripeGeo = new THREE.BoxGeometry(0.56, 0.045, 0.74);
    const stripeOffsets = [0.24, 0.36, 0.48];
    for (let i = 0; i < stripeOffsets.length; i++) {
      const stripe = new THREE.Mesh(stripeGeo, brushedGoldMat);
      stripe.position.set(-0.08 + i * 0.12, stripeOffsets[i]!, 0);
      stripe.rotation.z = 0.52;
      bootGroup.add(stripe);
    }

    // 6. Lace bridge bars
    const laceGeo = new THREE.BoxGeometry(0.09, 0.032, 0.34);
    for (let i = 0; i < 4; i++) {
      const lace = new THREE.Mesh(laceGeo, limeTrimMat);
      lace.position.set(-0.02 + i * 0.16, 0.92 - i * 0.085, 0);
      lace.rotation.z = -0.45;
      bootGroup.add(lace);
    }

    // 7. Orbiting spark particles (InstancedMesh)
    const sparkCount = 24;
    const sparkGeo = new THREE.OctahedronGeometry(0.028, 0);
    const sparks = new THREE.InstancedMesh(sparkGeo, limeTrimMat, sparkCount);
    const dummy = new THREE.Object3D();
    const sparkMeta = Array.from({ length: sparkCount }, (_, i) => ({
      r: 1.45 + (i % 3) * 0.18,
      ang: (i / sparkCount) * Math.PI * 2,
      y: 0.45 + (i % 5) * 0.28,
      spd: 0.25 + (i % 4) * 0.07,
    }));
    root.add(sparks);

    // Interactive drag to rotate
    let dragging = false;
    let lastX = 0;
    let targetYaw = -0.35;
    const onDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      targetYaw += (e.clientX - lastX) * 0.012;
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
      if (!dragging) targetYaw += delta * 0.42;

      root.rotation.y = THREE.MathUtils.damp(root.rotation.y, targetYaw, 6, delta);
      bootGroup.position.y = 0.58 + Math.sin(elapsed * 1.4) * 0.04;

      for (let i = 0; i < sparkCount; i++) {
        const s = sparkMeta[i]!;
        const a = s.ang + elapsed * s.spd;
        dummy.position.set(
          Math.cos(a) * s.r,
          s.y + Math.sin(elapsed * 1.8 + i) * 0.08,
          Math.sin(a) * s.r,
        );
        dummy.rotation.set(elapsed + i, elapsed * 0.8, 0);
        dummy.scale.setScalar(0.75 + (i % 3) * 0.3);
        dummy.updateMatrix();
        sparks.setMatrixAt(i, dummy.matrix);
      }
      sparks.instanceMatrix.needsUpdate = true;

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
      base1Geo.dispose();
      base2Geo.dispose();
      trimRingGeo.dispose();
      bootGeo.dispose();
      soleGeo.dispose();
      studGeo.dispose();
      stripeGeo.dispose();
      laceGeo.dispose();
      sparkGeo.dispose();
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
        <div className="w-28 h-28 rounded-full border border-amber-400/40 bg-amber-500/10 flex items-center justify-center font-display text-xl font-bold text-amber-300">
          BOOT
        </div>
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      className={`relative w-full h-full min-h-[240px] select-none cursor-grab active:cursor-grabbing ${className}`}
      aria-label="Interactive 3D Golden Boot Trophy"
    />
  );
}
