"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

const rotationPerMillisecond = 2 * Math.PI / 48_000;

export function PanoramaClue({ url, detailUrl, alt }: { url: string; detailUrl?: string; alt: string }) {
  const surface = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const element = surface.current;
    if (!element) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "low-power" });
    } catch {
      return;
    }

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(52, 1, .1, 60);
    camera.rotation.set(-.035, Math.PI / 2, 0, "YXZ");
    const geometry = new THREE.SphereGeometry(30, 48, 32).scale(-1, 1, 1);
    const material = new THREE.MeshBasicMaterial({ toneMapped: false });
    scene.add(new THREE.Mesh(geometry, material));
    element.appendChild(renderer.domElement);

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let disposed = false;
    let lost = false;
    let frame = 0;
    let lastPaint = 0;

    function draw() {
      if (material.map && !lost) renderer.render(scene, camera);
    }

    function animate(now: number) {
      if (now - lastPaint >= 1000 / 30) {
        camera.rotation.y -= Math.min(now - lastPaint, 100) * rotationPerMillisecond;
        lastPaint = now;
        draw();
      }
      frame = requestAnimationFrame(animate);
    }

    function syncMotion() {
      cancelAnimationFrame(frame);
      if (material.map && !lost && !motion.matches) {
        lastPaint = performance.now();
        frame = requestAnimationFrame(animate);
      }
    }

    function resize() {
      if (!element || !element.clientWidth || !element.clientHeight || lost) return;
      const { clientWidth: width, clientHeight: height } = element;
      camera.aspect = width / height;
      const halfWidth = Math.tan(THREE.MathUtils.degToRad(49));
      camera.fov = Math.min(50, THREE.MathUtils.radToDeg(2 * Math.atan(halfWidth / Math.max(1.25, camera.aspect))));
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5, 2400 / width, 1200 / height));
      renderer.setSize(width, height, false);
      draw();
    }

    function loseContext() {
      lost = true;
      cancelAnimationFrame(frame);
      setReady(false);
    }

    const observer = new ResizeObserver(resize);
    observer.observe(element);
    motion.addEventListener("change", syncMotion);
    renderer.domElement.addEventListener("webglcontextlost", loseContext);
    resize();

    const loader = new THREE.TextureLoader();
    async function loadTexture(source: string) {
      const texture = await loader.loadAsync(source);
      const { width, height } = texture.image as HTMLImageElement;
      if (disposed || lost || Math.abs(width / height - 2) > .05) {
        texture.dispose();
        return false;
      }
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.wrapS = THREE.RepeatWrapping;
      const previous = material.map;
      material.map = texture;
      material.needsUpdate = true;
      previous?.dispose();
      draw();
      setReady(true);
      if (!previous) syncMotion();
      return true;
    }

    void (async () => {
      try {
        const loaded = await loadTexture(url);
        if (loaded && detailUrl && detailUrl !== url) await loadTexture(detailUrl);
      } catch {
        // The normal image remains visible if a texture cannot be loaded.
      }
    })();

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      motion.removeEventListener("change", syncMotion);
      renderer.domElement.removeEventListener("webglcontextlost", loseContext);
      material.map?.dispose();
      material.dispose();
      geometry.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
  }, [detailUrl, url]);

  return <div className="panorama-clue" data-ready={ready} role="img" aria-label={alt}>
    <img src={url} alt="" />
    <div className="panorama-surface" ref={surface} aria-hidden="true" />
  </div>;
}
