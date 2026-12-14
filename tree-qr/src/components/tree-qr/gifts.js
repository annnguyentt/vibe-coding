import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const white = '#fff9e8';

// Position in the front view, then width, depth and height in units of a
// 33-cell tree. Each lid is light enough to sit in a gap between boughs.
const parcels = [
  { left: -2.6, front: 8.8, w: 3.6, d: 3.4, h: 3.45, paper: '#f24990', lid: '#ff91ba', tie: '#dc1a28' },
  { left: 2.4, front: 9.4, w: 3.5, d: 3.5, h: 2.8, paper: '#5ed3d3', lid: '#81e1dd', tie: white, round: true },
  { left: -7.4, front: 8.9, w: 4.1, d: 2, h: 1.8, paper: '#f12231', lid: '#ff977d', tie: '#ffd4df', stripes: '#ff95ae' },
  { left: 7.1, front: 9.2, w: 2.7, d: 2.5, h: 2.5, paper: '#ffce14', lid: '#ffeb58', tie: '#107043' },
  { left: -4.5, front: 13.7, w: 2.7, d: 2.25, h: 2.2, paper: '#6688ed', lid: '#9ec0ff', tie: '#2048ba' },
  { left: 0.5, front: 13.8, w: 2.4, d: 2.4, h: 1.9, paper: '#ffdfad', lid: white, tie: '#ed2635' },
  { left: -11.4, front: 7.2, w: 2.7, d: 2.3, h: 2.9, paper: '#ffcc38', lid: '#ffdb80', tie: '#ed4949' },
  { left: 11.4, front: 7.2, w: 3, d: 2.5, h: 2.2, paper: '#dd244f', lid: '#ff8fa1', tie: '#ffd272', stripes: '#ffcad8' },
  { left: 5.3, front: 13.1, w: 2.45, d: 2.45, h: 2.3, paper: '#ad83e5', lid: '#dfbbff', tie: '#7046c6', round: true },
  { left: -8.4, front: 11.9, w: 2, d: 2, h: 1.6, paper: '#18a88e', lid: '#9de3ce', tie: white },
  { left: 8.8, front: 11.9, w: 2.3, d: 2.1, h: 1.85, paper: '#ff6891', lid: '#ffbed1', tie: '#ea1435' },
  { left: -12.8, front: 4.4, w: 2.25, d: 2.25, h: 1.9, paper: '#679bdd', lid: '#b3d9ff', tie: white, round: true },
  { left: 13.3, front: 4.3, w: 2.2, d: 2.3, h: 2.3, paper: '#5bcfb8', lid: '#95ebdb', tie: '#d81345' },
  { left: -1.8, front: 14.6, w: 1.8, d: 1.6, h: 1.5, paper: '#ff835f', lid: '#ffc888', tie: '#ffd125' },
];

// Prefer open patches of snow. Keep every dark cell intact, even when a
// branch happens to cover the edge of a lid. The camera never moves a gift.
function arrange({ size, version, bits, reserved }, yaw) {
  const unit = size / 33;
  const half = (size - 1) / 2;
  const placed = [];
  // Extra rings of branches leave room for smaller parcels on either side.
  const count = Math.min(parcels.length, 6 + Math.max(0, version - 4));
  const scale = Math.pow(unit, 0.78);
  for (const item of parcels.slice(0, count)) {
    const cols = Math.round(item.w * scale);
    const rows = Math.round(item.d * scale);
    let best;
    for (let row = 0; row <= size - rows; row++) {
      for (let col = 0; col <= size - cols; col++) {
        const x = col + (cols - 1) / 2 - half;
        const z = row + (rows - 1) / 2 - half;
        const left = (x * Math.cos(yaw) - z * Math.sin(yaw)) / unit;
        const front = (x * Math.sin(yaw) + z * Math.cos(yaw)) / unit;
        const distance = (left - item.left) ** 2 + (front - item.front) ** 2;
        if (distance > 20 || front < 3.2 || Math.hypot(x, z) > 0.458 * size) continue;
        if (placed.some((p) => Math.abs(p.x - x) < (cols + p.cols) / 2 &&
          Math.abs(p.z - z) < (rows + p.rows) / 2)) continue;
        let cover = 0;
        for (let j = 0; j < rows; j++) {
          for (let i = 0; i < cols; i++) {
            const k = (j + row) * size + col + i;
            const middle = Math.abs(i + 0.5 - cols / 2) < 1 && Math.abs(j + 0.5 - rows / 2) < 1;
            if (reserved[k]) cover = Infinity;
            if (bits[k]) cover += middle ? 3 : 1;
          }
        }
        const score = distance + 4 * cover / unit;
        if (!best || score < best.score) best = { x, z, cols, rows, score };
      }
    }
    if (best && Number.isFinite(best.score)) {
      placed.push({ ...item, ...best, w: best.cols * 0.93, d: best.rows * 0.93, h: item.h * unit });
    }
  }
  return placed;
}

function wrap(parts, { x, z, w, d, h, paper, lid, tie, stripes, round, corner }) {
  const body = round ? parts.hatbox : parts.box;
  const at = (dx, y, dz) => V(x + dx, y, z + dz);
  const m = Math.min(w, d);
  const band = m * 0.115;
  const lidTie = corner || new THREE.Color(tie).lerp(new THREE.Color('#fff0de'), 0.34);
  if (corner && round) {
    // A square coaster under the hatbox fills the corners of its QR marker.
    parts.velvet(at(0, 0.08, 0), V(3.05, 0.16, 3.05), '#122063');
  }
  body(at(0, h / 2, 0), V(w, h, d), paper);
  body(at(0, h * 0.91, 0), V(w * 1.04, h * 0.18, d * 1.04), paper);
  const top = round ? parts.roundLid : parts.velvet;
  top(at(0, h, 0), V(w * 1.04, 0.04, d * 1.04), lid);

  if (stripes) {
    for (let i = -3; i <= 3; i++) {
      parts.box(at(i * w / 7, h * 0.413, d / 2), V(w / 14, h * 0.82, 0.02), stripes);
      parts.box(at(w / 2, h * 0.413, i * d / 7), V(0.02, h * 0.82, d / 14), stripes);
    }
  }

  // Cross the lid with satin bands. The bow loops are tilted out from the
  // knot so that they have a rounded outline both from the side and above.
  parts.velvet(at(0, h + 0.024, 0), V(w, 0.022, band), lidTie);
  parts.velvet(at(0, h + 0.027, 0), V(band, 0.022, d), lidTie);
  for (const side of [-1, 1]) {
    parts.box(at(0, h / 2, side * d / 2), V(band, h, d * 0.034), tie);
    parts.box(at(side * w / 2, h / 2, 0), V(w * 0.034, h, band), tie);
    const rotation = new THREE.Quaternion().setFromEuler(new THREE.Euler(
      corner ? 0 : side * 0.54, 0.58, side * 0.51, 'YZX',
    ));
    parts.ring(at(side * m * 0.16, h + m * 0.11, -side * m * 0.105),
      V(0.235 * m, 0.135 * m, 1), corner ? tie : lidTie, rotation);
  }
  parts.velvet(at(0, h + m * 0.067, 0), V(m * 0.14, m * 0.13, m * 0.14), lidTie);
}

export function addGifts(parts, matrix, yaw, contacts) {
  const edge = (matrix.size - 7) / 2;
  // The three finder centres need to stay dark. Contrast the colours of the
  // paper and ribbons on the sides, and keep the lid bands in deeper shades.
  const corners = [
    { x: -edge, z: -edge, h: 3.1, paper: '#eb2140', lid: '#92071c', tie: '#ffc045', corner: '#5d1631' },
    { x: -edge, z: edge, h: 3.8, paper: '#ec2771', lid: '#8a0654', tie: '#ffca49', corner: '#a70323', stripes: '#ff9dba' },
    { x: edge, z: -edge, h: 2.6, paper: '#4c80de', lid: '#132357', tie: '#b5f6ef', corner: '#341782', round: true },
  ];
  for (const gift of [...corners, ...arrange(matrix, yaw)]) {
    const parcel = { w: 2.93, d: 2.93, ...gift };
    wrap(parts, parcel);
    contacts.push([parcel.x, parcel.z, Math.max(parcel.w, parcel.d)]);
  }
}
