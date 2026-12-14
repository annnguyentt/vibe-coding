import * as THREE from 'three';

export function starGeometry() {
  const vertices = [];
  const points = Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 ? 0.46 : 1;
    return [Math.sin(i * Math.PI / 5) * r, Math.cos(i * Math.PI / 5) * r, 0];
  });
  for (let i = 0; i < 10; i++) {
    const next = points[(i + 1) % 10];
    vertices.push(0, 0, 0.26, ...next, ...points[i], 0, 0, -0.26, ...points[i], ...next);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.computeVertexNormals();
  return geometry;
}

// A stripe winds around a curved tube. Its hook and shaft are one solid piece.
function candyCane(batch) {
  const points = [new THREE.Vector3(-0.43, -1.44, 0)];
  for (let i = 0; i <= 16; i++) {
    const a = Math.PI * i / 16;
    points.push(new THREE.Vector3(-0.43 * Math.cos(a), 0.54 + 0.43 * Math.sin(a), 0));
  }
  points.push(new THREE.Vector3(0.43, 0.26, 0));
  const path = new THREE.CatmullRomCurve3(points);
  const tube = new THREE.TubeGeometry(path, 48, 0.2, 12);
  // Close both ends of the hook with a triangle fan.
  const indices = Array.from(tube.index.array);
  const end = 48 * 13;
  for (let i = 1; i < 11; i++) {
    indices.push(0, i + 1, i, end, end + i, end + i + 1);
  }
  tube.setIndex(indices);
  const paper = document.createElement('canvas');
  paper.width = paper.height = 128;
  const ctx = paper.getContext('2d');
  ctx.fillStyle = '#fffbec';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#ea1421';
  ctx.transform(1, 0, 1, 1, 0, 0);
  ctx.fillRect(-128, 0, 60, 128);
  ctx.fillRect(0, 0, 60, 128);
  const map = new THREE.CanvasTexture(paper);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.x = 6;
  return batch(tube, new THREE.MeshPhongMaterial({ map, shininess: 55 }));
}

// All three shapes use the same hooks. Swap only the visible instances, even
// when changing decorations while the camera is in motion.
export function addOrnaments(scene, hooks, yaw) {
  function batch(geometry, material) {
    const mesh = new THREE.InstancedMesh(geometry, material, hooks.length);
    scene.add(mesh);
    return mesh;
  }

  const meshes = {
    balls: batch(new THREE.SphereGeometry(1, 20, 14),
      new THREE.MeshPhongMaterial({ specular: 0xfafafa, shininess: 55 })),
    stars: batch(starGeometry(), new THREE.MeshPhongMaterial({
      color: '#ffbd25', specular: '#fff8b7', shininess: 16, emissive: '#bf6707',
    })),
    canes: candyCane(batch),
  };
  const string = batch(new THREE.CylinderGeometry(1, 1, 1, 8),
    new THREE.MeshLambertMaterial({ color: '#efa532' }));
  const vertical = new THREE.Vector3(0, 1, 0);
  const mix = ['balls', 'stars', 'canes'];
  const pose = new THREE.Object3D();
  return (style) => {
    for (const mesh of Object.values(meshes)) mesh.count = 0;
    hooks.forEach(({ tip, radius, color }, i) => {
      const kind = style === 'mix' ? mix[i % mix.length] : style;
      const mesh = meshes[kind];
      const ball = kind === 'balls';
      const face = yaw + 0.36 * Math.sin(i * 3);
      const tilt = ball ? 0 : 0.35 * Math.sin(i * 5.1);
      const scale = radius * (ball ? 1 : kind === 'stars' ? 1.55 : 1.46);
      const outward = new THREE.Vector3(tip.x, 0, tip.z).normalize();

      // Flat ornaments hang farther out so the needles don't cover them.
      // Rotate around the suspension point, keeping the thread attached.
      const reach = ball ? Math.max(0.08, 0.83 - radius) : 0.51;
      const eye = tip.clone().addScaledVector(outward, reach);
      eye.y -= radius * 0.9;
      pose.rotation.set(0, face, tilt, 'YXZ');
      pose.scale.set(scale, scale, ball ? scale : scale * 0.55);
      pose.position.set(0, -scale * 0.97, 0).applyQuaternion(pose.quaternion).add(eye);
      pose.updateMatrix();
      if (ball) mesh.setColorAt(mesh.count, new THREE.Color(color));
      mesh.setMatrixAt(mesh.count++, pose.matrix);

      const thread = eye.clone().sub(tip);
      pose.position.copy(tip).lerp(eye, 0.5);
      pose.scale.set(0.033, thread.length(), 0.033);
      pose.quaternion.setFromUnitVectors(vertical, thread.normalize());
      pose.updateMatrix();
      string.setMatrixAt(i, pose.matrix);
    });
    string.instanceMatrix.needsUpdate = true;
    string.boundingSphere = null;
    for (const mesh of Object.values(meshes)) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.boundingSphere = null;
    }
  };
}
