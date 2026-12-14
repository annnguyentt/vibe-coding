import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { buildQrMatrix, QUIET_ZONE } from '@/utils/qr';
import { createDiorama, BASE_HALF, STAR_TOP, TREE_YAW } from './diorama';
import styles from './tree.module.css';

const HALF_PI = Math.PI / 2;
const START_ELEVATION = 0.293;

// Allow a little extra clear space beyond the QR minimum. On large trees
// the rim of the base occupies more than four modules on each side.
const border = (size) => Math.max(QUIET_ZONE + 1, Math.ceil((BASE_HALF - 0.5) * size) + 1);

// The camera's local X and Y axes end up exactly +X and -Z. Explicit rotation
// avoids the unstable 'up' vector of lookAt() at the pole.
function frame(camera, size, aspect, t, orbit, qr = { scale: 1, offset: 0 }) {
  const elevation = THREE.MathUtils.lerp(orbit.elevation, HALF_PI, t);
  const yaw = orbit.yaw * (1 - t);
  camera.rotation.set(-elevation, yaw, 0, 'YXZ');

  // Frame the projected silhouette as the front corner of the base comes
  // forward and the star recedes behind its far edge.
  // Fit the entire diagonal at every azimuth so dragging left or right
  // never pumps the zoom. Ease down to a square on the approach to the QR.
  const fit = Math.min(Math.PI / 4, Math.max(Math.abs(yaw), (1 - t) * Math.PI / 4));
  const half = BASE_HALF * (Math.cos(fit) + Math.sin(fit));
  const floor = half * Math.sin(elevation);
  const bottom = -floor - 0.06 * Math.cos(elevation);
  const top = Math.max(STAR_TOP * Math.cos(elevation), floor);
  const margin = t ** 4 * (border(size) / size + 0.5 - BASE_HALF);
  const span = Math.max(top - bottom + 2 * margin, (2 * half + 2 * margin) / aspect);
  const height = size * span * THREE.MathUtils.lerp(1.085, qr.scale, t ** 4);
  const center = size * (bottom + top) / 2 + height * qr.offset * t ** 4;
  camera.position.set(0, center, 4 * size).applyQuaternion(camera.quaternion);
  camera.left = -height * aspect / 2;
  camera.right = -camera.left;
  camera.top = height / 2;
  camera.bottom = -camera.top;
  camera.updateProjectionMatrix();
}

function createStage(canvas, backing) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 1000);
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const orbit = { yaw: TREE_YAW, elevation: START_ELEVATION };
  let model;
  let width, height, request, qr;
  let progress = 0;
  let target = 0;

  function render() {
    if (!model || !width || !height) return;
    const t = progress * progress * (3 - 2 * progress);
    frame(camera, model.size, width / height, t, orbit, qr);
    backing.style.opacity = THREE.MathUtils.smoothstep(t, 0.95, 1);
    renderer.render(model.scene, camera);
  }

  function resize() {
    // Fit the overhead view to the clear square below the badge. The PNG
    // uses the whole frame, independent of the viewer's screen size.
    const square = backing.getBoundingClientRect();
    const viewport = canvas.getBoundingClientRect();
    qr = {
      scale: Math.min(viewport.width, viewport.height) / square.width,
      offset: (square.top + square.height / 2 - viewport.top) / viewport.height - 0.5,
    };
    const scale = Math.min(2, Math.max(1.5, window.devicePixelRatio));
    width = Math.round(canvas.clientWidth * scale);
    height = Math.round(canvas.clientHeight * scale);
    renderer.setSize(width, height, false);
    render();
  }

  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  observer.observe(backing);
  resize();

  return {
    build(value, theme, ornaments) {
      if (model?.value !== value || model?.theme !== theme) {
        // Keep enough cells for a full silhouette even with a one-word greeting.
        const matrix = buildQrMatrix(value, { minVersion: 4 });
        model?.dispose();
        model = { ...createDiorama(matrix, theme), value, theme };
      }
      model.decorate(ornaments);
      render();
    },
    orbit(dx, dy) {
      if (progress !== 0 || target !== 0) return;
      // Store the shortest arc back to the QR, even after several full turns.
      const angle = orbit.yaw - dx;
      orbit.yaw = Math.atan2(Math.sin(angle), Math.cos(angle));
      orbit.elevation = THREE.MathUtils.clamp(orbit.elevation + dy, 0.1, 1.25);
      render();
    },
    resetView() {
      orbit.yaw = TREE_YAW;
      orbit.elevation = START_ELEVATION;
      render();
    },
    show(overhead) {
      target = overhead ? 1 : 0;
      cancelAnimationFrame(request);
      let last = performance.now();
      function tick(now) {
        const step = reduced.matches ? 1 : (now - last) / 1650;
        last = now;
        progress += THREE.MathUtils.clamp(target - progress, -step, step);
        render();
        if (progress !== target) request = requestAnimationFrame(tick);
      }
      if (target !== progress) request = requestAnimationFrame(tick);
    },
    capture() {
      // Photograph the same model with the same overhead camera, even when
      // the live view is still partway through its arc.
      // Supersample the photograph, keeping an integer pixel pitch per module.
      const side = (model.size + 2 * border(model.size)) * 13;
      try {
        renderer.setSize(side * 2, side * 2, false);
        renderer.setClearColor(0xffffff, 1);
        frame(camera, model.size, 1, 1, orbit);
        renderer.render(model.scene, camera);
        const image = document.createElement('canvas');
        image.width = image.height = side;
        const ctx = image.getContext('2d');
        ctx.drawImage(canvas, 0, 0, side, side);
        return image.toDataURL('image/png');
      } finally {
        renderer.setClearColor(0, 0);
        renderer.setSize(width, height, false);
        render();
      }
    },
    dispose() {
      cancelAnimationFrame(request);
      observer.disconnect();
      model?.dispose();
      renderer.dispose();
    },
  };
}

export default function TreeScene({ value, theme, ornaments, overhead, onReady, onError }) {
  const canvas = useRef(null);
  const backing = useRef(null);
  const stage = useRef(null);
  useEffect(() => {
    try {
      stage.current = createStage(canvas.current, backing.current);
    } catch {
      onError();
    }
    return () => {
      stage.current?.dispose();
      stage.current = null;
    };
  }, [onError]);

  useEffect(() => {
    if (!stage.current) return;
    stage.current.build(value, theme, ornaments);
    onReady(stage.current);
  }, [value, theme, ornaments, onReady]);

  useEffect(() => {
    stage.current?.show(overhead);
  }, [overhead]);

  return (
    <>
      <span ref={backing} className={styles.backing} aria-hidden="true" />
      <canvas ref={canvas} aria-hidden="true" style={{ width: '100%', height: '100%' }} />
    </>
  );
}
