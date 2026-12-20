// A pitched dormer often leaves a three-edge hole in the roof. Extruding
// its two rakes to ground produces phantom walls through the lower storeys.
// A conventional gable has the same two rakes but no lower chord.
export function findGables(p, outline) {
  const from = new Map();

  for (const edge of outline) {
    if (!from.has(edge.a)) from.set(edge.a, []);
    from.get(edge.a).push(edge);
  }

  const used = new Set(),
    result = [];

  for (const left of outline) {
    const { a, b: v } = left;
    const outs = from.get(v);

    if (outs?.length !== 1 || left.hidden || used.has(left)) continue;

    const [right] = outs,
      b = right.b;

    if (used.has(right) || right.hidden || b === a) continue;
    const height = p[3 * v + 2] - Math.max(p[3 * a + 2], p[3 * b + 2]);

    if (height < 0.36) continue;

    const dx = p[3 * b] - p[3 * a],
      dy = p[3 * b + 1] - p[3 * a + 1];

    const length = Math.hypot(dx, dy);

    if (length < 1.15 || length > 32) continue;

    const x = p[3 * v] - p[3 * a],
      y = p[3 * v + 1] - p[3 * a + 1];

    const t = (x * dx + y * dy) / (length * length);

    if (t < 0.12 || t > 0.88 || Math.abs(x * dy - y * dx) > 0.055 * length)
      continue;
    const chord = from.get(b)?.find((e) => e.b === a);

    if (chord && used.has(chord)) continue;
    used.add(left);
    used.add(right);

    if (chord) used.add(chord);
    result.push({ left, right, chord });
  }

  return result;
}

// A moving wall must stay on the roof, keep its direction and never
// pull apart at a junction with a lower roof or an internal wall.
export function protectJoins(p, outline, offsets, gables, covered) {
  const delta = (v) => offsets.get(v) ?? [0, 0];
  // Hold the wall against its neighbour without losing the overhang
  // on the perpendicular side. A moved endpoint may slide along a flush
  // wall, but must not push that wall sideways.
  const anchored = new Set();

  for (const edge of outline) {
    const { a, b, eave, hidden } = edge;

    if (!offsets.has(a) && !offsets.has(b)) continue;

    const dx = p[3 * b] - p[3 * a],
      dy = p[3 * b + 1] - p[3 * a + 1],
      length = Math.hypot(dx, dy);

    if (length < 0.45) continue;

    const nx = dy / length,
      ny = -dx / length;

    if (
      hidden ||
      !eave ||
      [0.08, 0.5, 0.92].some((t) => {
        const x = p[3 * a] + t * dx,
          y = p[3 * a + 1] + t * dy;

        return (
          covered(
            x + 0.06 * nx,
            y + 0.06 * ny,
            p[3 * a + 2] * (1 - t) + p[3 * b + 2] * t - 1
          ) || !covered(x - (eave + 0.12) * nx, y - (eave + 0.12) * ny)
        );
      })
    )
      anchored.add(edge);
  }

  for (const { left, right, chord } of gables)
    if (chord) {
      offsets.delete(left.a);
      offsets.delete(left.b);
      offsets.delete(right.b);
    }

  // Only a straight wall may carry a row of windows. Re-solve both
  // corner mitres with the smaller of the two available depths.
  for (let pass = 0; pass < 6; pass++) {
    const moved = new Map();
    let change = false;

    for (const edge of outline) {
      const { a, b } = edge;

      if (!offsets.has(a) && !offsets.has(b)) continue;

      const dx = p[3 * b] - p[3 * a],
        dy = p[3 * b + 1] - p[3 * a + 1],
        len = Math.hypot(dx, dy);

      if (len < 0.45) continue;

      const nx = -dy / len,
        ny = dx / len;

      const at = (v) => nx * delta(v)[0] + ny * delta(v)[1];

      const depth = anchored.has(edge)
        ? 0
        : Math.max(0, Math.min(at(a), at(b)));

      for (const v of [a, b]) {
        if (!offsets.has(v)) continue;
        const amount = depth - at(v);

        if (Math.abs(amount) < 0.01) continue;
        const [x, y] = moved.get(v) ?? delta(v);
        moved.set(v, [x + nx * amount, y + ny * amount]);
      }
    }

    for (const [v, [x, y]] of moved) {
      change = true;

      if (Math.hypot(x, y) < 0.04 || !covered(p[3 * v] + x, p[3 * v + 1] + y))
        offsets.delete(v);
      else offsets.set(v, [x, y]);
    }

    if (!change) break;
  }

  // Do not let an acute mitre reverse an edge or pinch off a small wing.
  // Removing one corner can change the next edge, so settle to a fixed point.
  let previous;

  do {
    previous = offsets.size;

    for (const { a, b } of outline) {
      if (!offsets.has(a) && !offsets.has(b)) continue;

      const dx = p[3 * b] - p[3 * a],
        dy = p[3 * b + 1] - p[3 * a + 1];

      const [ax, ay] = delta(a),
        [bx, by] = delta(b);

      if (
        (ax - bx) * dx + (ay - by) * dy > 0.55 * (dx * dx + dy * dy) ||
        (Math.abs((ax - bx) * dy - (ay - by) * dx) >
          0.12 * Math.hypot(dx, dy) &&
          Math.hypot(dx, dy) > 0.45)
      ) {
        offsets.delete(a);
        offsets.delete(b);
      }
    }

    for (const {
      left: { a, b: v },
      right: { b },
      chord,
    } of gables) {
      const dx = p[3 * b] - p[3 * a],
        dy = p[3 * b + 1] - p[3 * a + 1];

      const length = Math.hypot(dx, dy);

      const depths = [a, v, b].map(
        (k) => (delta(k)[1] * dx - delta(k)[0] * dy) / length
      );

      if (chord || Math.max(...depths) - Math.min(...depths) > 0.025) {
        offsets.delete(a);
        offsets.delete(v);
        offsets.delete(b);
      }
    }
  } while (previous !== offsets.size);
}

// Close the triangle above the continuous lower wall. A centred attic
// opening needs headroom under BOTH rakes, including clearance for trim.
// The panel uses the same per-corner codes as the photographic openings.
export function gableFace(p, triangles, tags, a, v, b, allowGlass) {
  const dx = p[3 * b] - p[3 * a],
    dy = p[3 * b + 1] - p[3 * a + 1];

  const width = Math.hypot(dx, dy);

  const peak =
    ((p[3 * v] - p[3 * a]) * dx + (p[3 * v + 1] - p[3 * a + 1]) * dy) / width;

  const sill = Math.max(p[a * 3 + 2], p[b * 3 + 2]) + 0.2;
  const rise = p[v * 3 + 2] - sill;
  const half = Math.min(0.59, Math.min(peak, width - peak) * 0.33);

  const head = Math.min(
    sill + 1.16,
    p[3 * v + 2] -
      Math.max(
        ((p[3 * v + 2] - p[3 * a + 2]) * half) / peak,
        ((p[3 * v + 2] - p[3 * b + 2]) * half) / (width - peak)
      ) -
      0.15
  );

  const start = p.length / 3;

  const add = (x, y, z, tag = 1) => {
    tags.set(p.length / 3, tag);
    p.push(x, y, z);
  };

  for (const i of [a, b, v]) add(p[3 * i], p[3 * i + 1], p[3 * i + 2]);

  if (!allowGlass || rise < 1.12 || half < 0.34 || head - sill < 0.72) {
    triangles.push(start, start + 1, start + 2);

    return false;
  }

  const corners = [
    [peak - half, sill],
    [peak + half, sill],
    [peak + half, head],
    [peak - half, head],
  ];

  for (const [u, h] of corners)
    add(p[3 * a] + (dx * u) / width, p[3 * a + 1] + (dy * u) / width, h);

  for (const k of [
    0, 1, 4, 0, 4, 3, 1, 2, 5, 1, 5, 4, 2, 6, 5, 2, 0, 6, 0, 3, 6,
  ])
    triangles.push(start + k);
  const code = (2 << 16) | ((start & 8191) << 3);

  for (const [k, uv] of [0, 1, 3, 2].entries()) {
    const j = (start + 3 + k) * 3;
    add(p[j], p[j + 1], p[j + 2], code | uv);
  }

  for (const k of [7, 8, 9, 7, 9, 10]) triangles.push(start + k);

  return true;
}

// Components at different elevations need not share any vertex IDs.
// Test the footprint of each connected outline before and after moving
// it. A lower wing may touch or overlap its neighbour by just a few cm.
function components(outline) {
  const sets = new Map();

  for (const e of outline) {
    let left = sets.get(e.a),
      right = sets.get(e.b);

    if (left && right && left !== right) {
      if (left.length < right.length) [left, right] = [right, left];

      for (const old of right) {
        sets.set(old.a, left);
        sets.set(old.b, left);
        left.push(old);
      }
    }

    const group = left ?? right ?? [];
    group.push(e);
    sets.set(e.a, group);
    sets.set(e.b, group);
  }

  return [...new Set(sets.values())];
}

function cross([x, y], [u, v], [s, t]) {
  return (u - x) * (t - y) - (v - y) * (s - x);
}

function crosses(a, b, c, d) {
  return (
    cross(a, b, c) * cross(a, b, d) < -1e-9 &&
    cross(c, d, a) * cross(c, d, b) < -1e-9
  );
}

function near([x, y], [u, v], [s, t]) {
  const dx = s - u,
    dy = t - v;

  const f = Math.max(
    0,
    Math.min(1, ((x - u) * dx + (y - v) * dy) / (dx * dx + dy * dy || 1))
  );

  return (x - u - dx * f) ** 2 + (y - v - dy * f) ** 2 <= 0.08 ** 2;
}

function inside([x, y], group, points) {
  let result = false;

  for (const { a, b } of group) {
    const [u, v] = points[a],
      [s, t] = points[b];

    if (v > y !== t > y && x < u + ((y - v) * (s - u)) / (t - v))
      result = !result;
  }

  return result;
}

function meets(left, right, points) {
  if (
    inside(points[left[0].a], right, points) ||
    inside(points[right[0].a], left, points)
  )
    return true;

  for (const { a, b } of left)
    for (const { a: c, b: d } of right) {
      if (
        crosses(points[a], points[b], points[c], points[d]) ||
        near(points[a], points[c], points[d]) ||
        near(points[c], points[a], points[b])
      )
        return true;
    }

  return false;
}

export function keepFootprints(p, outline, offsets) {
  if (!offsets.size) return;

  // Very complex compounds have hundreds of boundary edges. Leave their
  // footprint alone rather than doing a quadratic pass over the precinct.
  if (outline.length >= 200) {
    offsets.clear();

    return;
  }

  const before = [],
    after = [];

  for (const { a, b } of outline)
    for (const i of [a, b]) {
      const x = p[3 * i],
        y = p[3 * i + 1],
        shift = offsets.get(i);

      before[i] = [x, y];
      after[i] = shift ? [x + shift[0], y + shift[1]] : before[i];
    }

  const groups = components(outline);

  const restore = (group) => {
    for (const { a, b } of group) {
      offsets.delete(a);
      offsets.delete(b);
      after[a] = before[a];
      after[b] = before[b];
    }
  };

  for (const g of groups) {
    if (
      g.some(({ a, b }, i) =>
        g.some(
          ({ a: c, b: d }, j) =>
            i < j &&
            a !== c &&
            a !== d &&
            b !== c &&
            b !== d &&
            crosses(after[a], after[b], after[c], after[d]) &&
            !crosses(before[a], before[b], before[c], before[d])
        )
      )
    )
      restore(g);
  }

  if (groups.length === 1) return;
  // A block may connect through an intermediate wing. Only restore
  // insets when an original connection has no remaining path.
  let previous;

  do {
    previous = offsets.size;
    const joined = groups.map((_, i) => i);

    const root = (i) => {
      while (joined[i] !== i) i = joined[i];

      return i;
    };

    for (let i = 0; i < groups.length; i++)
      for (let j = 0; j < i; j++)
        if (root(i) !== root(j) && meets(groups[i], groups[j], after))
          joined[root(i)] = root(j);

    for (let i = 0; i < groups.length; i++)
      for (let j = 0; j < i; j++) {
        if (root(i) === root(j) || !meets(groups[i], groups[j], before))
          continue;
        restore(groups[i]);
        restore(groups[j]);
        joined[root(i)] = root(j);
      }
  } while (previous !== offsets.size);
}
