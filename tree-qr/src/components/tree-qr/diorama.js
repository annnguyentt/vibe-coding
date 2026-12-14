import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { evergreen } from './evergreen';
import { addGifts } from './gifts';
import { addOrnaments, starGeometry } from './ornaments';

export const TREE_YAW = 0.705;
export const BASE_HALF = 0.555;
export const STAR_TOP = 1.31;
const TAU = 2 * Math.PI;
const GOLD = '#efa532';
const Y = new THREE.Vector3(0, 1, 0);
const V = (x, y, z) => new THREE.Vector3(x, y, z);

const themes = {
  classic: {
    pine: ['#104323', '#427c2b', '#1d6233', '#599020'],
    ornaments: ['#f70f23', '#ffc01d', '#e91421', '#ff271c', '#ffcc30'],
    trim: '#a90e1a',
  },
  frost: {
    pine: ['#145359', '#2a6772', '#17435b', '#377c7d'],
    ornaments: ['#316ddd', '#eaf9ff', '#15bcd8', '#466bea', '#ffc561'],
    trim: '#246398',
  },
  candy: {
    pine: ['#413450', '#735076', '#4c3959', '#845772'],
    ornaments: ['#fc2365', '#fda5bb', '#fa3539', '#fef0de', '#ffbb37'],
    trim: '#c33760',
  },
};

// One draw call per kind of object. Nothing in these instance buffers changes
// after construction, including the little bulbs and their halos.
function batches(scene) {
  const enamel = new THREE.MeshPhongMaterial({ specular: 0xfafafa, shininess: 55 });
  const satin = new THREE.MeshPhongMaterial({ specular: 0x49311d, shininess: 14 });
  const matte = new THREE.MeshLambertMaterial();
  const dark = new THREE.MeshBasicMaterial();
  const glow = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      varying float alpha;
      void main() {
        vec3 n = normalMatrix * mat3(instanceMatrix) * normal;
        alpha = pow(max(0., normalize(n).z), 8.);
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying float alpha;
      void main() { gl_FragColor = vec4(1., .54, .08, alpha * .72); }`,
  });
  const groups = [];
  function group(geometry, material) {
    const transforms = [];
    groups.push({ geometry, material, transforms });
    return (position, scale, color, rotation = new THREE.Quaternion()) => {
      transforms.push({ matrix: new THREE.Matrix4().compose(position, rotation, scale), color });
    };
  }
  const ball = group(new THREE.SphereGeometry(1, 20, 14), enamel);
  const box = group(new RoundedBoxGeometry(1, 1, 1, 2, 0.055), satin);
  const roundLid = group(new THREE.CylinderGeometry(0.5, 0.5, 1, 40), dark);
  const hatbox = group(new THREE.CylinderGeometry(0.5, 0.5, 1, 40), satin);
  const rod = group(new THREE.CylinderGeometry(1, 1, 1, 8), matte);
  const bulb = group(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial());
  const halo = group(new THREE.SphereGeometry(1, 14, 10), glow);
  const velvet = group(new RoundedBoxGeometry(1, 1, 1, 2, 0.032), dark);
  // Gold ribbon is folded upright, so the red lid stays solid in plan.
  const ring = group(new THREE.RingGeometry(0.66, 1.12, 28),
    new THREE.MeshPhongMaterial({ side: THREE.DoubleSide, specular: 0xffdaa0 }));

  function stick(a, b, radius, color) {
    const direction = b.clone().sub(a);
    rod(a.clone().lerp(b, 0.5), V(radius, direction.length(), radius), color,
      new THREE.Quaternion().setFromUnitVectors(Y, direction.normalize()));
  }

  function lamp(p, r) {
    bulb(p, V(r, r, r), '#fffad2');
    halo(p, V(r, r, r).multiplyScalar(6.6), '#ffffff');
  }

  function finish() {
    for (const { geometry, material, transforms } of groups) {
      if (!transforms.length) continue;
      const mesh = new THREE.InstancedMesh(geometry, material, transforms.length);
      transforms.forEach(({ matrix, color }, i) => {
        mesh.setMatrixAt(i, matrix);
        mesh.setColorAt(i, new THREE.Color(color));
      });
      scene.add(mesh);
    }
  }
  return { ball, box, hatbox, roundLid, stick, velvet, ring, lamp, finish };
}

function star(scene, size) {
  const radius = 0.073 * size;
  const geometry = starGeometry();
  const mesh = new THREE.Mesh(geometry, new THREE.MeshPhongMaterial({
    color: '#ffb120', specular: '#fff8ae', shininess: 12, emissive: '#ffb81f',
  }));
  mesh.position.y = STAR_TOP * size - radius;
  mesh.rotation.y = 0.53;
  mesh.scale.set(radius, radius, Math.min(radius * 0.6, 1.0));
  scene.add(mesh);

  // A vertical disc behind the star casts a warm halo. It is edge-on overhead.
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 6.4),
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      vertexShader: `varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        }`,
      fragmentShader: `varying vec2 vUv;
        void main() {
          vec2 d = vUv - .5;
          gl_FragColor = vec4(1., .7, .07, .43 * exp(-22. * dot(d,d)));
        }`,
    }));
  halo.position.z = -0.06;
  mesh.add(halo);
}

// Soft contact shadows are baked into the snow, so they stay put when the
// camera moves. Keep the snow light even beneath the dense centre of the fir.
function snowBase(scene, parts, size, theme, contacts) {
  const width = BASE_HALF * size * 2;
  const map = document.createElement('canvas');
  map.width = map.height = 1024;
  const ctx = map.getContext('2d');
  ctx.fillStyle = '#fffefa';
  ctx.fillRect(0, 0, map.width, map.height);
  ctx.translate(512, 512);
  ctx.scale(1024 / width, 1024 / width);
  function shade(x, z, radius, strength) {
    const grad = ctx.createRadialGradient(x, z, 0, x, z, radius);
    grad.addColorStop(0, 'rgba(31,63,98,' + strength + ')');
    grad.addColorStop(1, 'rgba(31,63,98,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x - radius, z - radius, 2 * radius, 2 * radius);
  }
  shade(0, 0, size * 0.5, 0.25);
  shade(0, 0, size * 0.13, 0.24);
  for (const [x, z, r] of contacts) shade(x + 0.24, z + 0.13, r, 0.3);
  const texture = new THREE.CanvasTexture(map);
  texture.colorSpace = THREE.SRGBColorSpace;
  const snow = new THREE.Mesh(new RoundedBoxGeometry(width, 0.025 * size, width, 3, size * 0.012),
    new THREE.MeshBasicMaterial({ map: texture }));
  snow.position.y = -0.0125 * size;
  scene.add(snow);

  const { box } = parts;
  box(V(0, -0.036 * size, 0), V(width * 0.99, size * 0.038, width * 0.99), theme.trim);
  box(V(0, -0.043 * size, 0), V(width * 0.994, size * 0.006, width * 0.994), GOLD);

  const shadow = document.createElement('canvas');
  shadow.width = shadow.height = 256;
  const pen = shadow.getContext('2d');
  pen.filter = 'blur(10px)';
  pen.fillRect(32, 32, 192, 192);
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(width * 1.33, width * 1.33),
    new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(shadow), transparent: true, opacity: 0.19, depthWrite: false,
    }));
  plane.rotation.x = -Math.PI / 2;
  plane.position.set(size * 0.012, -0.058 * size, size * 0.018);
  scene.add(plane);
}

function dressTier(parts, size, tier, matrix, ribbon) {
  const count = Math.ceil(46 * tier.radius / size);
  const steps = count * 6;
  let prev;
  for (let i = 0; i <= steps; i++) {
    const a = TAU * i / steps;
    const wave = 0.5 + 0.5 * Math.sin(5 * a + tier.index * 2.4);
    // Keep the cable away from the three square wreaths at the corners.
    const along = Math.min(Math.abs(Math.sin(a)), Math.abs(Math.cos(a)));
    const limit = size / 2 - 7.45;
    const nearAlignment = matrix.version > 1 && Math.sin(a) > 0 && Math.cos(a) > 0;
    const clearance = nearAlignment ? (limit - 1.85) / along : limit / along;
    const r = Math.min(clearance, tier.radius + (0.007 - wave * 0.045) * size);
    const p = V(r * Math.sin(a), tier.y + (wave * 0.064 + 0.002) * size, r * Math.cos(a));
    const cell = (Math.round(p.z) + (size - 1) / 2) * size + Math.round(p.x) + (size - 1) / 2;
    if (prev) {
      // A narrow strip of gold foil winds between the bulbs. The ribbon
      // stands on edge, so it cannot draw a line across the code from above.
      const h = size * 0.002;
      ribbon.push(prev.x, prev.y, prev.z, p.x, p.y, p.z, p.x, p.y + h, p.z,
        p.x, p.y + h, p.z, prev.x, prev.y + h, prev.z, prev.x, prev.y, prev.z);
    }
    if (!matrix.reserved[cell] && !matrix.bits[cell] && i % 3 === 0 && i < steps) {
      parts.lamp(p, Math.min(0.18, size * 0.0058));
    }
    prev = p;
  }
}

export function createDiorama(matrix, themeName) {
  const { size, bits, finder, reserved } = matrix;
  const theme = themes[themeName];
  const scene = new THREE.Scene();
  const sun = new THREE.DirectionalLight(0xfff2db, 2.35);
  sun.position.set(-2, 5, 4);
  const rim = new THREE.DirectionalLight(0xfff4d5, 1.8);
  rim.position.set(4, 2, -3);
  scene.add(sun, rim, new THREE.HemisphereLight(0xfffaff, 0xbdc4ee, 1.6));

  // A theme change recolours the exact same arrangement.
  let seed = 2077583906;
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const pine = evergreen(theme.pine, random, size);
  const parts = batches(scene);
  const half = (size - 1) / 2;
  const contacts = [];
  const tiers = Array.from({ length: 9 }, (_, index) => ({
    index,
    radius: (0.49 - 0.053 * index) * size,
    y: (0.247 + 0.104 * index) * size,
    tips: [],
  }));

  parts.stick(V(0, 0, 0), V(0, 1.144 * size, 0), 0.017 * size, '#733c19');
  parts.stick(V(0, 1.14 * size, 0), V(0, 1.24 * size, 0), 0.1, GOLD);
  star(scene, size);

  // One world unit = one QR module. Columns and rows supply immutable X/Z.
  // A column can carry several sprays at different heights. From above all
  // of them project into the same cell, regardless of the tier they belong to.
  const branches = [];
  for (let i = 0; i < bits.length; i++) {
    if (!bits[i]) continue;
    const x = i % size - half;
    const z = Math.floor(i / size) - half;
    const r = Math.hypot(x, z);
    const angle = Math.atan2(x, z);
    if (finder[i] || r > tiers[0].radius) {
      const nearEdge = Math.max(Math.abs(x), Math.abs(z));
      const farEdge = Math.min(Math.abs(x), Math.abs(z));
      if (finder[i] && nearEdge < half && farEdge > half - 6) continue;
      contacts.push([x, z, 1.36]);
      pine.tuft(x, 0.53, z, angle, 0.41, 0.88);
      pine.bough(x, z, 0, finder[i] ? 0.61 : 0.59, angle, 0.86);
      if (!reserved[i] && i % 3 === 0) {
        parts.ball(V(x, 0.59, z), V(0.21, 0.21, 0.21), theme.ornaments[0]);
      }
      continue;
    }

    const nearAlignment = matrix.version > 1 && Math.max(Math.abs(x - half + 6), Math.abs(z - half + 6)) <= 2;
    const bottom = (0.286 - 0.04 * r / tiers[0].radius) * size;
    let top = bottom;
    for (const tier of tiers) {
      if (r > tier.radius) break;
      const depth = 1 - r / tier.radius;
      const y = tier.y + (depth * 0.20 + 0.049 * (random() - 0.5)) * size;
      top = Math.min(1.164 * size, y);
      if (depth > 0.6 && tier.index < tiers.length - 1) continue;
      const light = 1.1 + 0.26 * Math.cos(angle + 0.87);
      const brightness = Math.max(0.4, 1.26 - 1.54 * depth) * light;
      const length = (0.052 + 0.036 * random()) * size;
      pine.tuft(x, top, z, angle, length, brightness);
      if (tier.radius - r < 1.7 && !reserved[i]) tier.tips.push(V(x, top, z));
    }
    pine.bough(x, z, bottom - size * 0.06, top + (nearAlignment ? 0.24 : 0.01), angle, 1);
    branches.push({ x, z, r, bottom });
  }

  // Link each branch to the next one in towards the trunk. Most joins fall
  // entirely within adjoining foliage, leaving the gaps between boughs open.
  branches.sort((a, b) => a.r - b.r);
  const trunk = { x: 0, z: 0, r: 0, bottom: size * 0.28 };
  for (const branch of branches) {
    let inner = trunk;
    let distance = branch.r ** 2;
    for (const other of branches) {
      if (other.r >= branch.r) break;
      const d = (branch.x - other.x) ** 2 + (branch.z - other.z) ** 2;
      if (d < distance) {
        inner = other;
        distance = d;
      }
    }
    parts.stick(V(inner.x, inner.bottom, inner.z), V(branch.x, branch.bottom, branch.z),
      0.025, '#e2c992');
    if (branch.r < size * 0.27) {
      const angle = Math.atan2(branch.x, branch.z);
      for (const tier of tiers) {
        if (tier.radius * 0.6 <= branch.r) break;
        pine.tuft(branch.x, tier.y + size * 0.1, branch.z, angle, size * 0.1, 0.36);
      }
    }
  }

  // Close the very tip of the fir around the star's stem.
  for (let i = 0; i < 4; i++) {
    pine.tuft(0, size * (1.192 - 0.065 * i), 0, i, size * 0.091, 1);
  }
  const ribbon = [];
  const hooks = [];
  for (const tier of tiers) {
    for (const p of tier.tips) {
      if (hooks.some(({ tip }) => tip.distanceTo(p) < size * 0.116)) continue;
      const radius = Math.min(0.775, (0.019 + random() * 0.011) * size);
      const color = theme.ornaments[Math.floor(random() * theme.ornaments.length)];
      hooks.push({ tip: p, radius, color });
    }
    dressTier(parts, size, tier, matrix, ribbon);
  }
  const foil = new THREE.BufferGeometry();
  foil.setAttribute('position', new THREE.Float32BufferAttribute(ribbon, 3));
  scene.add(new THREE.Mesh(foil, new THREE.MeshBasicMaterial({ color: '#e6b756', side: THREE.DoubleSide })));
  scene.add(pine.mesh());
  addGifts(parts, matrix, TREE_YAW, contacts);
  snowBase(scene, parts, size, theme, contacts);
  parts.finish();
  return {
    scene, size, decorate: addOrnaments(scene, hooks, TREE_YAW),
    dispose() {
      scene.traverse((obj) => {
        if (obj.isInstancedMesh) obj.dispose();
        obj.geometry?.dispose();
        obj.material?.map?.dispose();
        obj.material?.dispose();
      });
    },
  };
}
