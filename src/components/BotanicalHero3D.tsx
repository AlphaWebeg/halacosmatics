import { useEffect, useRef } from 'react';
import * as THREE from 'three';

/**
 * Ambient 3D botanical droplets & sculpted organic serum rings rendered with Three.js.
 * Designed to stay whisper-subtle behind editorial photography without feeling noisy.
 */
export default function BotanicalHero3D() {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    let raf = 0;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
    } catch {
      return; // gracefully skip if WebGL is unavailable
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(host.clientWidth, host.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, Math.max(host.clientWidth, 1) / Math.max(host.clientHeight, 1), 0.1, 100);
    camera.position.set(0, 0, 9.5);

    const ambient = new THREE.AmbientLight('#FFF7E8', 1.15);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight('#FFE4B8', 2.1);
    keyLight.position.set(5, 6, 5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#9BB08A', 1.4);
    rimLight.position.set(-5, -3, 3);
    scene.add(rimLight);

    const group = new THREE.Group();
    scene.add(group);

    // Translucent botanical oil droplets
    const oilMat = new THREE.MeshPhysicalMaterial({
      color: '#C6A15B',
      roughness: 0.12,
      metalness: 0.05,
      transmission: 0.65,
      thickness: 0.9,
      transparent: true,
      opacity: 0.72,
      ior: 1.46,
    });

    const oliveMat = new THREE.MeshPhysicalMaterial({
      color: '#5B6B4E',
      roughness: 0.35,
      metalness: 0.05,
      transparent: true,
      opacity: 0.28,
    });

    const terraMat = new THREE.MeshPhysicalMaterial({
      color: '#B97053',
      roughness: 0.4,
      metalness: 0.02,
      transparent: true,
      opacity: 0.22,
    });

    const ringGeo = new THREE.TorusGeometry(2.65, 0.018, 24, 128);
    const ring1 = new THREE.Mesh(ringGeo, new THREE.MeshStandardMaterial({ color: '#C6A15B', roughness: 0.3, metalness: 0.75, transparent: true, opacity: 0.42 }));
    ring1.rotation.set(Math.PI * 0.36, 0.35, 0.1);
    ring1.position.set(1.6, 0.1, -1.2);
    group.add(ring1);

    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.95, 0.012, 16, 96), new THREE.MeshStandardMaterial({ color: '#5B6B4E', roughness: 0.4, metalness: 0.4, transparent: true, opacity: 0.32 }));
    ring2.rotation.set(-0.6, 0.85, 0.25);
    ring2.position.set(1.5, -0.25, -0.9);
    group.add(ring2);

    const droplets: Array<{ mesh: THREE.Mesh; baseY: number; speed: number; amp: number; phase: number; rot: number }> = [];
    const dropSpecs = [
      { x: 3.1, y: 1.9, z: 0.6, r: 0.26, mat: oilMat, s: 0.9, a: 0.22 },
      { x: -3.2, y: 1.5, z: -0.5, r: 0.18, mat: oilMat, s: 1.1, a: 0.18 },
      { x: 0.4, y: -2.2, z: 0.9, r: 0.14, mat: oilMat, s: 1.25, a: 0.14 },
      { x: -2.6, y: -1.6, z: -0.8, r: 0.42, mat: oliveMat, s: 0.55, a: 0.2 },
      { x: 3.8, y: -1.2, z: -1.5, r: 0.52, mat: terraMat, s: 0.48, a: 0.24 },
      { x: 1.1, y: 2.3, z: -1.1, r: 0.22, mat: oliveMat, s: 0.72, a: 0.16 },
      { x: -0.8, y: 2.1, z: -1.4, r: 0.12, mat: oilMat, s: 1.35, a: 0.12 },
    ];

    const sphereGeo = new THREE.SphereGeometry(1, 32, 32);
    dropSpecs.forEach((d, idx) => {
      const m = new THREE.Mesh(sphereGeo, d.mat);
      m.position.set(d.x, d.y, d.z);
      m.scale.set(d.r, d.r * 1.14, d.r);
      group.add(m);
      droplets.push({ mesh: m, baseY: d.y, speed: d.s, amp: d.a, phase: idx * 1.3, rot: (idx % 2 === 0 ? 1 : -1) * 0.25 });
    });

    // Sculpted botanical leaf silhouettes
    const leafShape = new THREE.Shape();
    leafShape.moveTo(0, -0.5);
    leafShape.quadraticCurveTo(0.32, -0.1, 0.26, 0.28);
    leafShape.quadraticCurveTo(0.12, 0.55, 0, 0.65);
    leafShape.quadraticCurveTo(-0.12, 0.55, -0.26, 0.28);
    leafShape.quadraticCurveTo(-0.32, -0.1, 0, -0.5);
    const leafGeo = new THREE.ExtrudeGeometry(leafShape, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2 });
    const leafMat = new THREE.MeshStandardMaterial({ color: '#5B6B4E', roughness: 0.55, metalness: 0.05, transparent: true, opacity: 0.36 });

    const leaf1 = new THREE.Mesh(leafGeo, leafMat);
    leaf1.position.set(3.45, 0.45, 0.2);
    leaf1.scale.setScalar(0.85);
    leaf1.rotation.set(0.25, -0.45, -0.55);
    group.add(leaf1);

    const leaf2 = new THREE.Mesh(leafGeo, leafMat);
    leaf2.position.set(-3.4, -0.15, -0.4);
    leaf2.scale.setScalar(0.65);
    leaf2.rotation.set(-0.2, 0.5, 0.72);
    group.add(leaf2);

    const pointer = { x: 0, y: 0 };
    const onPointerMove = (e: PointerEvent) => {
      const rect = host.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      pointer.x = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      pointer.y = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const onResize = () => {
      if (!host) return;
      const w = Math.max(host.clientWidth, 1);
      const h = Math.max(host.clientHeight, 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    const clock = new THREE.Clock();
    const tick = () => {
      const t = clock.getElapsedTime();
      ring1.rotation.z = 0.1 + t * 0.07;
      ring1.rotation.x = Math.PI * 0.36 + Math.sin(t * 0.3) * 0.06;
      ring2.rotation.z = 0.25 - t * 0.09;

      leaf1.rotation.z = -0.55 + Math.sin(t * 0.6) * 0.08;
      leaf2.rotation.z = 0.72 + Math.cos(t * 0.55) * 0.09;

      for (const d of droplets) {
        d.mesh.position.y = d.baseY + Math.sin(t * d.speed + d.phase) * d.amp;
        d.mesh.rotation.y += 0.003 * d.rot;
      }

      group.rotation.y += (pointer.x * 0.14 - group.rotation.y) * 0.04;
      group.rotation.x += (-pointer.y * 0.09 - group.rotation.x) * 0.04;

      renderer.render(scene, camera);
      raf = requestAnimationFrame(tick);
    };
    tick();

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);
      renderer.dispose();
      sphereGeo.dispose();
      ringGeo.dispose();
      leafGeo.dispose();
      oilMat.dispose();
      oliveMat.dispose();
      terraMat.dispose();
      leafMat.dispose();
      if (renderer.domElement.parentNode === host) host.removeChild(renderer.domElement);
    };
  }, []);

  return <div ref={hostRef} className="hero-3d" aria-hidden="true" />;
}
