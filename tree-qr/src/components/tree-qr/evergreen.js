import * as THREE from 'three';

// A single mesh of overlapping fern-like sprays. In plan each bough fits in
// one QR cell. Its length, curl and fan of needles are expressed in height.
export function evergreen(palette, random, size) {
  const positions = [];
  const colors = [];
  const shades = palette.map((hex) => new THREE.Color(hex));

  function triangle(a, b, c, color, dark, tip = dark) {
    positions.push(...a, ...b, ...c);
    const { r, g, b: blue } = color;
    colors.push(r * dark, g * dark, blue * dark, r * dark, g * dark, blue * dark,
      r * tip, g * tip, blue * tip);
  }

  function spray(x, y, z, az, drop, brightness, count) {
    const dx = Math.sin(az), dz = Math.cos(az);
    const length = 0.84 + 0.21 * random();
    const point = (t, w, lift = 0) => [
      x + dx * (t - 0.34) * length + dz * w,
      y - drop * t + lift,
      z + dz * (t - 0.34) * length - dx * w,
    ];
    const shade = shades[Math.floor(random() * shades.length)];
    const origin = point(0, 0);
    const end = point(1, 0);
    const mid = point(0.58, 0, 0.09);
    for (const side of [-1, 1]) {
      const edge = point(0.46, 0.36 * side);
      triangle(origin, edge, mid, shade, brightness * 0.36);
      triangle(mid, edge, end, shade, brightness * 0.58, brightness);
      for (let i = 0; i < count; i++) {
        const t = 0.85 * (i + random() * 0.25) / count;
        const w = side * (0.38 + random() * 0.12) * (1 - t * t);
        const leaf = point(t + 0.18, w, random() * 0.12);
        const b = brightness * (0.5 + random() * 0.54);
        triangle(point(t, 0), point(t + 0.2, w * 0.26, 0.06), leaf, shade, b, 1.95 * b);
      }
    }
  }

  // Join the tiers with deep green heartwood, tapering at the bottom. The
  // four dark facets at the top give the hanging needles a continuous crown.
  function bough(x, z, bottom, top, angle, light) {
    const base = [x, top - 0.19, z];
    const tip = [x, top + 0.05, z];
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [
      x + u * 0.502,
      top - 0.14 - 0.095 * (u * Math.sin(angle) + v * Math.cos(angle)),
      z + v * 0.502,
    ]);
    for (let i = 0; i < 4; i++) {
      const a = corners[i], b = corners[(i + 1) % 4];
      triangle(a, b, tip, shades[0], 0.81 + light * 0.2, 1.12);
      triangle(a, b, base, shades[0], 0.73, 0.32);
      if (top - bottom > 0.7) {
        const stub = (p) => [x + (p[0] - x) * 0.38, top - 0.14, z + (p[2] - z) * 0.38];
        triangle(stub(a), stub(b), [x, bottom, z], shades[0], 0.95, 0.48);
      }
    }
  }

  function tuft(x, y, z, angle, drop, brightness) {
    const count = size > 49 ? 4 : 7;
    for (let i = 0; i < count; i++) {
      const az = angle + ((i + 0.4 * random()) / count) * Math.PI * 2;
      const outward = (1 + Math.cos(az - angle)) / 2;
      const length = drop * (0.3 + outward * 0.78) * (0.58 + random() * 0.68);
      spray(x, y, z, az, length, brightness * (0.92 + random() * 0.56), count);
    }
  }

  function mesh() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    return new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
      vertexColors: true, side: THREE.DoubleSide,
    }));
  }
  return { tuft, bough, mesh };
}
