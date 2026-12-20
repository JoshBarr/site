// Orthographic depth tests in building-local east, north, up metres.
// The same pixel is one parallel ray in both meshes. Store the nearest
// face of each winding separately to mimic the renderer's backface culling.
function project({ positions: p, index }, right, up, eye) {
  const points = new Float64Array(p.length);

  for (let i = 0; i < p.length; i += 3) {
    for (const [j, axis] of [right, up, eye].entries())
      points[i + j] = p[i] * axis[0] + p[i + 1] * axis[1] + p[i + 2] * axis[2];
  }

  return { points, index };
}

function draw({ points: p, index }, grid, front, back) {
  const { width, height, x, y, step } = grid;

  for (let i = 0; i < index.length; i += 3) {
    const a = 3 * index[i],
      b = 3 * index[i + 1],
      c = 3 * index[i + 2];

    const ax = (p[a] - x) / step,
      ay = (p[a + 1] - y) / step;

    const bx = (p[b] - x) / step,
      by = (p[b + 1] - y) / step;

    const cx = (p[c] - x) / step,
      cy = (p[c + 1] - y) / step;

    const ux = bx - ax,
      uy = by - ay,
      vx = cx - ax,
      vy = cy - ay;

    const det = ux * vy - uy * vx;
    const buffer = det > 0 ? front : back;

    if (!buffer || Math.abs(det) < 1e-8) continue;
    const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx)));
    const x1 = Math.min(width - 1, Math.floor(Math.max(ax, bx, cx)));
    const y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy)));
    const y1 = Math.min(height - 1, Math.floor(Math.max(ay, by, cy)));

    const z = p[a + 2],
      du = p[b + 2] - z,
      dv = p[c + 2] - z;

    for (let row = y0; row <= y1; row++) {
      for (let col = x0; col <= x1; col++) {
        const u = ((col - ax) * vy - (row - ay) * vx) / det;
        const v = ((row - ay) * ux - (col - ax) * uy) / det;

        if (u < -1e-7 || v < -1e-7 || u + v > 1.0000001) continue;
        const k = row * width + col;
        buffer[k] = Math.max(buffer[k], z + u * du + v * dv);
      }
    }
  }
}

function inspect(source, model, angle, overhead) {
  const s = overhead ? 1 : 0.18,
    c = Math.sqrt(1 - s * s);

  const dx = Math.cos(angle),
    dy = Math.sin(angle);

  const right = [-dy, dx, 0],
    up = [-s * dx, -s * dy, c],
    eye = [dx * c, dy * c, s];

  const original = project(source, right, up, eye);
  const { points: p } = original;

  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;

  for (let i = 0; i < p.length; i += 3) {
    minX = Math.min(minX, p[i]);
    minY = Math.min(minY, p[i + 1]);
    maxX = Math.max(maxX, p[i]);
    maxY = Math.max(maxY, p[i + 1]);
  }

  const step = Math.max(0.2, (maxX - minX) / 256, (maxY - minY) / 256);

  const width = Math.ceil((maxX - minX) / step) + 4,
    height = Math.ceil((maxY - minY) / step) + 4;

  const x = minX - 1.5 * step,
    y = minY - 1.5 * step;

  const grid = { width, height, x, y, step };
  const depth = () => new Float32Array(width * height).fill(-Infinity);

  const expected = depth(),
    front = depth(),
    back = depth();

  draw(original, grid, expected);
  draw(project(model, right, up, eye), grid, front, back);

  // Ignore ordinary changes to the silhouette, base and eave profile.
  // An overhead void must be enclosed by the finished roof on all sides.
  const mask = new Uint8Array(front.length);

  for (let k = width + 1; k < front.length - width - 1; k++) {
    if (expected[k] === -Infinity || front[k] !== -Infinity) continue;
    const h = (y + Math.floor(k / width) * step) * c + expected[k] * s;

    if (h < 2) continue;
    mask[k] = overhead ? 2 : 1;
  }

  const patches = [];

  for (let k = 0; k < mask.length; k++) {
    const kind = mask[k];

    if (!kind) continue;
    const queue = [k];
    mask[k] = 0;

    let sumX = 0,
      sumY = 0,
      open = false,
      core = 0,
      inside = 0;

    for (let j = 0; j < queue.length; j++) {
      const i = queue[j];

      if (back[i] > -Infinity && back[i] < expected[i] + 0.1) inside++;

      if (
        front[i + 1] === -Infinity &&
        front[i + width] === -Infinity &&
        front[i + width + 1] === -Infinity &&
        expected[i + 1] > -Infinity &&
        expected[i + width] > -Infinity &&
        expected[i + width + 1] > -Infinity
      )
        core++;
      sumX += i % width;
      sumY += Math.floor(i / width);

      for (const n of [i - 1, i + 1, i - width, i + width]) {
        if (
          front[n] === -Infinity &&
          (expected[n] === -Infinity ||
            (y + Math.floor(n / width) * step) * c + expected[n] * s < 2)
        )
          open = true;

        if (mask[n] === kind) {
          queue.push(n);
          mask[n] = 0;
        }
      }
    }

    const area = queue.length * step * step;

    if (
      open ||
      (!overhead && inside < queue.length * 0.5) ||
      core < 2 ||
      queue.length < 5 ||
      area < 0.2
    )
      continue;

    // Aim at a real failing sample near the centre, even on concave patches.
    let centre = k,
      distance = Infinity;

    for (const i of queue) {
      const d =
        ((i % width) - sumX / queue.length) ** 2 +
        (Math.floor(i / width) - sumY / queue.length) ** 2;

      if (d < distance) {
        centre = i;
        distance = d;
      }
    }

    const target = eye.map(
      (v, i) =>
        v * expected[centre] +
        right[i] * (x + step * (centre % width)) +
        up[i] * (y + step * Math.floor(centre / width))
    );

    patches.push({ kind: kind === 1 ? "backface" : "void", area, target, eye });
  }

  return patches;
}

export function auditRoof(source, model) {
  const hits = [];

  for (let view = 0; view < 9; view++) {
    const hit = inspect(source, model, (view * Math.PI) / 4, view === 8);
    hits.push(...hit);
  }

  return hits.sort((a, b) => b.area - a.area);
}
