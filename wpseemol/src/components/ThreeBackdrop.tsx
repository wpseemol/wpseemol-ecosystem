"use client";

import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

type ThreeModule = typeof import("three");

/**
 * Performance-conscious Three.js particle + wireframe backdrop.
 * pointer-events: none — never blocks scroll, links, or preview scrubbing.
 */
export default function ThreeBackdrop({
  className = "",
}: {
  className?: string;
}) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;

    let disposed = false;
    let frame = 0;
    let renderer: InstanceType<ThreeModule["WebGLRenderer"]> | null = null;
    let st: ScrollTrigger | null = null;
    let io: IntersectionObserver | null = null;
    let visible = true;
    let lastTs = 0;
    let onResize: (() => void) | null = null;
    let disposeScene: (() => void) | null = null;

    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    const scroll = { intensity: 0 };

    const onPointer = (e: PointerEvent) => {
      const nx = (e.clientX / window.innerWidth) * 2 - 1;
      const ny = (e.clientY / window.innerHeight) * 2 - 1;
      pointer.tx = nx;
      pointer.ty = ny;
    };

    void (async () => {
      const THREE = await import("three");
      if (disposed || !host) return;

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 80);
      camera.position.set(0, 0, 7.2);

      const r = new THREE.WebGLRenderer({
        antialias: false,
        alpha: true,
        powerPreference: "low-power",
      });
      r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      r.setClearColor(0x000000, 0);
      r.domElement.style.pointerEvents = "none";
      host.appendChild(r.domElement);
      renderer = r;

      const brand =
        getComputedStyle(document.documentElement)
          .getPropertyValue("--brand-500")
          .trim() || "#1b63ff";
      const accent =
        getComputedStyle(document.documentElement)
          .getPropertyValue("--brand-300")
          .trim() || "#85a6ff";

      const brandColor = new THREE.Color(brand);
      const accentColor = new THREE.Color(accent);

      /* —— soft point cloud —— */
      const COUNT = 420;
      const positions = new Float32Array(COUNT * 3);
      const colors = new Float32Array(COUNT * 3);
      for (let i = 0; i < COUNT; i++) {
        const i3 = i * 3;
        const radius = 2.2 + Math.random() * 5.5;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        positions[i3] = radius * Math.sin(phi) * Math.cos(theta);
        positions[i3 + 1] = radius * Math.sin(phi) * Math.sin(theta) * 0.72;
        positions[i3 + 2] = radius * Math.cos(phi) - 1.2;

        const c = Math.random() > 0.55 ? brandColor : accentColor;
        colors[i3] = c.r;
        colors[i3 + 1] = c.g;
        colors[i3 + 2] = c.b;
      }

      const cloudGeo = new THREE.BufferGeometry();
      cloudGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      cloudGeo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
      const cloud = new THREE.Points(
        cloudGeo,
        new THREE.PointsMaterial({
          size: 0.028,
          vertexColors: true,
          transparent: true,
          opacity: 0.55,
          depthWrite: false,
          sizeAttenuation: true,
        }),
      );

      /* —— wireframe sculpture —— */
      const wire = new THREE.Mesh(
        new THREE.IcosahedronGeometry(1.65, 1),
        new THREE.MeshBasicMaterial({
          color: brandColor,
          wireframe: true,
          transparent: true,
          opacity: 0.14,
        }),
      );
      wire.position.set(1.6, -0.35, -0.4);

      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(2.35, 0.012, 8, 96),
        new THREE.MeshBasicMaterial({
          color: accentColor,
          transparent: true,
          opacity: 0.18,
        }),
      );
      ring.rotation.x = Math.PI / 2.6;

      const group = new THREE.Group();
      group.add(cloud, wire, ring);
      scene.add(group);

      onResize = () => {
        if (!renderer || !host) return;
        const w = host.clientWidth || window.innerWidth;
        const h = host.clientHeight || window.innerHeight;
        if (w < 2 || h < 2) return;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(w, h, false);
      };
      onResize();

      window.addEventListener("pointermove", onPointer, { passive: true });
      window.addEventListener("resize", onResize, { passive: true });

      st = ScrollTrigger.create({
        trigger: document.documentElement,
        start: "top top",
        end: "bottom bottom",
        onUpdate: (self) => {
          scroll.intensity = self.progress;
        },
      });

      io = new IntersectionObserver(
        ([entry]) => {
          visible = Boolean(entry?.isIntersecting);
        },
        { threshold: 0.01 },
      );
      io.observe(host);

      const tick = (ts: number) => {
        if (disposed) return;
        frame = requestAnimationFrame(tick);

        if (!visible || document.hidden) return;
        // ~30fps throttle when tab is background-ish / to save battery
        if (ts - lastTs < 28) return;
        lastTs = ts;

        pointer.x += (pointer.tx - pointer.x) * 0.06;
        pointer.y += (pointer.ty - pointer.y) * 0.06;

        const boost = 1 + scroll.intensity * 0.45;
        group.rotation.y = pointer.x * 0.28 + ts * 0.00008 * boost;
        group.rotation.x = -pointer.y * 0.18 + scroll.intensity * 0.35;
        wire.rotation.y += 0.0018 * boost;
        wire.rotation.z += 0.0009;
        ring.rotation.z += 0.0012 * boost;

        camera.position.x = pointer.x * 0.35;
        camera.position.y = -pointer.y * 0.22 + scroll.intensity * 0.4;
        camera.lookAt(0, 0, 0);

        const mat = cloud.material as InstanceType<
          ThreeModule["PointsMaterial"]
        >;
        mat.opacity = 0.38 + scroll.intensity * 0.28;

        r.render(scene, camera);
      };
      frame = requestAnimationFrame(tick);

      disposeScene = () => {
        scene.traverse((child) => {
          const c = child as {
            geometry?: { dispose: () => void };
            material?:
              | { dispose: () => void }
              | Array<{ dispose: () => void }>;
          };
          c.geometry?.dispose();
          if (Array.isArray(c.material)) c.material.forEach((m) => m.dispose());
          else c.material?.dispose();
        });
      };

      gsap.fromTo(
        host,
        { autoAlpha: 0 },
        { autoAlpha: 1, duration: 1.2, ease: "power2.out" },
      );
    })();

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      st?.kill();
      io?.disconnect();
      window.removeEventListener("pointermove", onPointer);
      if (onResize) window.removeEventListener("resize", onResize);
      disposeScene?.();
      if (renderer) {
        renderer.dispose();
        renderer.domElement.remove();
        renderer = null;
      }
    };
  }, []);

  return (
    <div
      ref={hostRef}
      aria-hidden
      className={`pointer-events-none absolute inset-0 z-0 overflow-hidden ${className}`}
      style={{ contain: "strict" }}
    />
  );
}
