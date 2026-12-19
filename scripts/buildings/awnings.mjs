export function triangleNormal(p, a, b, c) {
  const ux = p[b * 3] - p[a * 3];
  const uy = p[b * 3 + 1] - p[a * 3 + 1];
  const uz = p[b * 3 + 2] - p[a * 3 + 2];
  const vx = p[c * 3] - p[a * 3];
  const vy = p[c * 3 + 1] - p[a * 3 + 1];
  const vz = p[c * 3 + 2] - p[a * 3 + 2];

  return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
}

const HIDDEN_STEP = 0.05;

/** True when a roof triangle covers x, y no more than HIDDEN_STEP below height. */
export function roofAbove(
  p,
  triangles,
  roofCount,
  x,
  y,
  height,
  ceiling = Infinity
) {
  for (let t = 0; t < roofCount; t += 3) {
    const [i, j, k] = [triangles[t], triangles[t + 1], triangles[t + 2]];

    const x0 = p[i * 3],
      y0 = p[i * 3 + 1];

    const x1 = p[j * 3],
      y1 = p[j * 3 + 1];

    const x2 = p[k * 3],
      y2 = p[k * 3 + 1];

    const det = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2);

    if (Math.abs(det) < 1e-9) continue;
    const w0 = ((y1 - y2) * (x - x2) + (x2 - x1) * (y - y2)) / det;
    const w1 = ((y2 - y0) * (x - x2) + (x0 - x2) * (y - y2)) / det;
    const w2 = 1 - w0 - w1;

    if (w0 < 0 || w1 < 0 || w2 < 0) continue;
    const there = w0 * p[i * 3 + 2] + w1 * p[j * 3 + 2] + w2 * p[k * 3 + 2];

    if (there >= height - HIDDEN_STEP && there <= ceiling) return true;
  }

  return false;
}

/**
 * Splits triangles into connected pieces (sharing vertices) and keeps the
 * ones with at least `minArea` m² of plan area.
 */
export function dropSmallIslands(p, index, minArea) {
  const parent = new Map();

  const find = (v) => {
    while (parent.has(v) && parent.get(v) !== v) v = parent.get(v);

    return v;
  };

  const union = (a, b) => {
    const ra = find(a);
    const rb = find(b);

    if (!parent.has(ra)) parent.set(ra, ra);

    if (ra !== rb) parent.set(rb, ra);
  };

  for (let t = 0; t < index.length; t += 3) {
    union(index[t], index[t + 1]);
    union(index[t], index[t + 2]);
  }

  const area = new Map();

  for (let t = 0; t < index.length; t += 3) {
    const root = find(index[t]);

    const a =
      Math.abs(triangleNormal(p, index[t], index[t + 1], index[t + 2])[2]) / 2;

    area.set(root, (area.get(root) ?? 0) + a);
  }

  const kept = [];

  for (let t = 0; t < index.length; t += 3) {
    if (area.get(find(index[t])) >= minArea) {
      kept.push(index[t], index[t + 1], index[t + 2]);
    }
  }

  return kept;
}

// Separate a thin slab from a roof by looking up from each downward
// triangle. A street canopy needs enough clearance over the local DEM,
// including on sites where the other end of the building is uphill.
export async function extractAwnings(
  { positions: p, source, roof, shift, base },
  groundHeight,
  besideStreet
) {
  const count = p.length / 3;
  const faces = [];
  const edges = new Map();
  const connected = new Set();

  for (let i = 0; i < source.length; i += 3) {
    const a = source[i],
      b = source[i + 1],
      c = source[i + 2];

    const n = triangleNormal(p, a, b, c);

    if (n[2] >= -0.01 || -n[2] < 0.85 * Math.hypot(...n)) continue;
    const centre = (k) => (p[a * 3 + k] + p[b * 3 + k] + p[c * 3 + k]) / 3;

    const x = centre(0),
      y = centre(1),
      z = centre(2);

    const paired = roofAbove(
      p,
      roof,
      roof.length,
      x,
      y,
      z + HIDDEN_STEP + 0.04,
      z + 1.2
    );

    const face = { a, b, c, z, area: -n[2] / 2, neighbours: [], paired };
    faces.push(face);

    if (paired && besideStreet(x, y)) {
      const ground = await groundHeight(x, y);
      const clearance = ground === undefined ? 0 : z + shift - ground;

      if (clearance >= 1.6 && clearance <= 6.5) connected.add(face);
    }

    for (const [u, v] of [
      [a, b],
      [b, c],
      [c, a],
    ]) {
      const other = edges.get(v * count + u);

      if (other && Math.abs(other.z - z) < 0.15) {
        face.neighbours.push(other);
        other.neighbours.push(face);
      }

      edges.set(u * count + v, face);
    }
  }

  // One noisy ground sample or a seam across the top must not leave
  // half a continuous veranda filled in. Follow shared edges only.
  for (const face of connected) {
    for (const neighbour of face.neighbours) connected.add(neighbour);
  }

  const underside = [],
    streetFaces = [];

  let area = 0,
    covered = 0;

  for (const face of faces) {
    const { a, b, c } = face;

    if (connected.has(face)) {
      covered += face.area;
      streetFaces.push(a, b, c);
    } else if (!face.paired || face.z < base + 1.6) continue;
    area += face.area;
    underside.push(a, b, c);
  }

  if (area < 3) return;

  // Discard isolated trim such as chimney caps, but keep small pieces
  // belonging to a street canopy at both levels.
  if (covered < 3) streetFaces.length = 0;
  const low = new Uint8Array(count);
  const street = new Uint8Array(count);
  const filtered = dropSmallIslands(p, underside, 1.5);
  const perimeter = new Set();

  for (const v of filtered) low[v] = 1;

  for (let i = 0; i < streetFaces.length; i += 3) {
    const a = streetFaces[i],
      b = streetFaces[i + 1],
      c = streetFaces[i + 2];

    if (!low[a] || !low[b] || !low[c]) filtered.push(a, b, c);
    street[a] = street[b] = street[c] = 1;

    for (const [u, v] of [
      [a, b],
      [b, c],
      [c, a],
    ]) {
      if (!perimeter.delete(u * count + v)) perimeter.add(v * count + u);
    }
  }

  if (!filtered.length) return;

  for (const v of streetFaces) low[v] = 1;

  // The top can have a different triangulation to the underside.
  // Project onto both sets so upper balconies only appear close up.
  const slab = low.slice(),
    medium = street.slice();

  const body = [],
    detail = [],
    simple = [],
    supports = [];

  for (let t = 0; t < roof.length; t += 3) {
    const a = roof[t],
      b = roof[t + 1],
      c = roof[t + 2];

    const centre = (k) => (p[a * 3 + k] + p[b * 3 + k] + p[c * 3 + k]) / 3;

    const x = centre(0),
      y = centre(1),
      z = centre(2);

    const under = (faces) =>
      roofAbove(p, faces, faces.length, x, y, z - 1.2 + HIDDEN_STEP, z - 0.04);

    if (!under(filtered)) continue;
    slab[a] = slab[b] = slab[c] = 1;

    if (under(streetFaces)) medium[a] = medium[b] = medium[c] = 1;
  }

  // Keep the short vertical return at the outer edge. Edges with a
  // descending wall instead mark the shopfront or a supporting column.
  for (let i = 0; i < source.length; i += 3) {
    const a = source[i],
      b = source[i + 1],
      c = source[i + 2];

    if (!low[a] && !low[b] && !low[c]) continue;
    const n = triangleNormal(p, a, b, c);

    if (Math.abs(n[2]) >= 0.25 * Math.hypot(...n)) continue;
    const h = [p[a * 3 + 2], p[b * 3 + 2], p[c * 3 + 2]];

    // The underside and its wall share an edge with opposite winding.
    // Only a wall descending from that edge is a shopfront or post.
    for (const [u, v, w] of [
      [a, b, c],
      [b, c, a],
      [c, a, b],
    ]) {
      if (!perimeter.has(u * count + v)) continue;
      const drop = Math.min(p[u * 3 + 2], p[v * 3 + 2]) - p[w * 3 + 2];

      if (drop > 1.2 || (drop > 0.04 && wallBelow(p, source, u, v)))
        supports.push([u, v]);
    }

    if (Math.max(...h) - Math.min(...h) <= 1.2) {
      const z = Math.min(...h);

      if ([a, b, c].some((v) => low[v] && p[v * 3 + 2] < z + 0.04)) {
        slab[a] = slab[b] = slab[c] = 1;

        if (street[a] || street[b] || street[c])
          medium[a] = medium[b] = medium[c] = 1;
      }
    }
  }

  for (let i = 0; i < source.length; i += 3) {
    const a = source[i],
      b = source[i + 1],
      c = source[i + 2];

    if (slab[a] && slab[b] && slab[c]) {
      detail.push(a, b, c);

      if (medium[a] && medium[b] && medium[c]) simple.push(a, b, c);
    }
  }

  for (let i = 0; i < roof.length; i += 3) {
    const a = roof[i],
      b = roof[i + 1],
      c = roof[i + 2];

    if (!slab[a] || !slab[b] || !slab[c]) body.push(a, b, c);
  }

  // Pin roof corners over the junction. This keeps even a narrow
  // parapet aligned with the wall at the back of a veranda.
  const anchors = new Uint8Array(count);
  const rim = [];

  for (let v = 0; v < count; v++) if (slab[v]) rim.push(v);

  for (const v of new Set(body)) {
    if (
      rim.some(
        (k) =>
          Math.abs(p[v * 3] - p[k * 3]) < 0.2 &&
          Math.abs(p[v * 3 + 1] - p[k * 3 + 1]) < 0.2
      )
    )
      anchors[v] = 1;
  }

  return {
    roof: Uint32Array.from(body),
    anchors,
    detail,
    simple,
    street: streetFaces.length > 0,
    supports,
    streetFaces,
    positions: p,
  };
}

// On stepped canopies a short return can point down too. Check that
// the wall continues at least 1.4 metres below the lip.
function wallBelow(p, source, a, b) {
  const x = (p[3 * a] + p[3 * b]) / 2,
    y = (p[3 * a + 1] + p[3 * b + 1]) / 2,
    h = (p[3 * a + 2] + p[3 * b + 2]) / 2 - 1.4;

  for (let i = 0; i < source.length; i += 3) {
    let first;

    for (let j = 0; j < 3; j++) {
      const u = 3 * source[i + j],
        v = 3 * source[i + ((j + 1) % 3)];

      const above = p[u + 2] > h;

      if (above === p[v + 2] > h) continue;
      const t = (h - p[u + 2]) / (p[v + 2] - p[u + 2]);

      const e = p[u] + t * (p[v] - p[u]),
        n = p[u + 1] + t * (p[v + 1] - p[u + 1]);

      if (!first) {
        first = [e, n];
        continue;
      }

      const dx = first[0] - e,
        dy = first[1] - n;

      const f = Math.max(
        0,
        Math.min(1, ((x - e) * dx + (y - n) * dy) / (dx * dx + dy * dy || 1))
      );

      if (Math.hypot(x - e - f * dx, y - n - f * dy) < 0.08) return true;
    }
  }

  return false;
}

// Keep the slab and narrow supports windowless. A normal wall and a
// fascia can meet at the same source vertex but have different profiles.
export function attachAwnings(body, { positions: p, awnings }, bottom, near) {
  const mesh = body ?? {
    positions: [],
    triangles: [],
    wallLength: 0,
    eaveTriangles: 0,
  };

  const tags = (mesh.tags ??= new Map());
  const vertices = new Map();

  const point = (v, foot = false) => {
    const key = foot ? v + p.length : v;

    if (!vertices.has(key)) {
      const id = mesh.positions.length / 3;
      vertices.set(key, id);
      mesh.positions.push(p[3 * v], p[3 * v + 1], foot ? bottom : p[3 * v + 2]);
      tags.set(id, 1);
    }

    return vertices.get(key);
  };

  for (const v of near ? awnings.detail : awnings.simple)
    mesh.triangles.push(point(v));

  for (const [a, b] of awnings.supports) {
    if (Math.hypot(p[a * 3] - p[b * 3], p[a * 3 + 1] - p[b * 3 + 1]) > 0.45) {
      const v = mesh.positions.length / 3;

      for (const i of [a, b])
        mesh.positions.push(
          p[i * 3],
          p[i * 3 + 1],
          p[i * 3 + 2],
          p[i * 3],
          p[i * 3 + 1],
          bottom
        );
      mesh.triangles.push(v, v + 2, v + 3, v, v + 3, v + 1);
      continue;
    }

    if (near)
      mesh.triangles.push(
        point(a),
        point(b),
        point(b, true),
        point(a),
        point(b, true),
        point(a, true)
      );
  }

  return mesh;
}

// Clip a wall segment in plan to the clockwise underside of each slab.
// A roof projecting further than its shopfront stops at the ceiling here.
export function clearFootpath(
  out,
  triangles,
  tags,
  a,
  b,
  bottom,
  { streetFaces, positions: p }
) {
  const x = out[3 * a],
    y = out[3 * a + 1],
    z = out[3 * a + 2];

  const dx = out[3 * b] - x,
    dy = out[3 * b + 1] - y,
    dz = out[3 * b + 2] - z;

  const spans = [];

  for (let i = 0; i < streetFaces.length; i += 3) {
    let lo = 0,
      hi = 1;

    for (let j = 0; j < 3; j++) {
      const u = 3 * streetFaces[i + j],
        v = 3 * streetFaces[i + ((j + 1) % 3)];

      const ex = p[v] - p[u],
        ey = p[v + 1] - p[u + 1];

      const distance =
        ex * (y - p[u + 1]) - ey * (x - p[u]) - 0.02 * Math.hypot(ex, ey);

      const slope = ex * dy - ey * dx;

      if (slope > 0) hi = Math.min(hi, -distance / slope);
      else if (slope < 0) lo = Math.max(lo, -distance / slope);
      else if (distance > 0) hi = -1;
    }

    if (hi > lo)
      spans.push([
        lo,
        hi,
        Math.min(
          p[3 * streetFaces[i] + 2],
          p[3 * streetFaces[i + 1] + 2],
          p[3 * streetFaces[i + 2] + 2]
        ),
      ]);
  }

  if (!spans.length) return false;

  // Keep the uncut ends at ground level. A cut uses a vertical edge at
  // each end so the procedural grid still interpolates whole bays.
  const strip = (l, r, h) => {
    const left = z + l * dz,
      right = z + r * dz;

    if (r <= l || Math.max(left, right) <= h) return;
    const id = out.length / 3;

    for (const t of [l, r])
      out.push(
        x + t * dx,
        y + t * dy,
        z + t * dz,
        x + t * dx,
        y + t * dy,
        Math.min(h, z + t * dz)
      );

    // A shallow parapet has no room for a full window above the slab.
    if (h > bottom && Math.max(left, right) - h < 2.4)
      for (let k = id; k < id + 4; k++) tags.set(k, 1);

    if (left > h) triangles.push(id, id + 1, id + 3);

    if (right > h) triangles.push(id, id + 3, id + 2);
  };

  spans.sort((a, b) => a[0] - b[0]);
  let start = 0;

  for (let i = 0; i < spans.length; i++) {
    const [l, r, h] = spans[i];

    let end = r,
      ceiling = h;

    while (i + 1 < spans.length && spans[i + 1][0] <= end) {
      const next = spans[++i];
      end = Math.max(end, next[1]);
      ceiling = Math.min(ceiling, next[2]);
    }

    strip(start, l, bottom);
    strip(l, end, ceiling);
    start = end;
  }

  strip(start, 1, bottom);

  return true;
}
