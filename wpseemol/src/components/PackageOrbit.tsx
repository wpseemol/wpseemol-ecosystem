"use client";

import { useEffect, useRef } from "react";

/**
 * Small Three.js wire orbit — decorative accent for packages (respects reduced motion).
 */
export default function PackageOrbit() {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let disposed = false;
    let frame = 0;
    let renderer: { dispose: () => void; domElement: HTMLCanvasElement; setSize: (w: number, h: number) => void; render: (s: unknown, c: unknown) => void } | null = null;

    void (async () => {
      const THREE = await import("three");
      if (disposed || !host) return;

      const w = host.clientWidth || 180;
      const h = host.clientHeight || 180;
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 40);
      camera.position.z = 4.2;

      const r = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
      });
      r.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      r.setSize(w, h);
      r.setClearColor(0x000000, 0);
      host.appendChild(r.domElement);
      renderer = r;

      const brand = getComputedStyle(document.documentElement)
        .getPropertyValue("--brand-500")
        .trim() || "#1b63ff";
      const color = new THREE.Color(brand);

      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.15, 0.035, 12, 64),
        new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.55,
        }),
      );
      const ring2 = new THREE.Mesh(
        new THREE.TorusGeometry(0.78, 0.02, 10, 48),
        new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.35,
        }),
      );
      ring2.rotation.x = Math.PI / 2.4;
      const dots = new THREE.Points(
        new THREE.BufferGeometry().setFromPoints(
          Array.from({ length: 48 }, () => {
            const u = Math.random() * Math.PI * 2;
            const v = Math.acos(2 * Math.random() - 1);
            const rad = 1.55 + Math.random() * 0.35;
            return new THREE.Vector3(
              rad * Math.sin(v) * Math.cos(u),
              rad * Math.sin(v) * Math.sin(u),
              rad * Math.cos(v),
            );
          }),
        ),
        new THREE.PointsMaterial({
          color,
          size: 0.035,
          transparent: true,
          opacity: 0.7,
        }),
      );

      const group = new THREE.Group();
      group.add(ring, ring2, dots);
      scene.add(group);

      const tick = () => {
        if (disposed) return;
        frame = requestAnimationFrame(tick);
        group.rotation.y += 0.004;
        group.rotation.x += 0.0018;
        r.render(scene, camera);
      };
      tick();
    })();

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      if (renderer) {
        renderer.dispose();
        renderer.domElement.remove();
      }
    };
  }, []);

  return <div ref={hostRef} className="h-full w-full" aria-hidden />;
}
