// Pitched roofs for the footprints past the council's models (Porirua, the
// Hutt, Wainuiomata): the shapes fit_roofs.mjs tries against the lidar, and
// the triangles build_tiles.mjs builds from the one that fits.
//
// A house's plan is read as wings: one convex piece, or a few rectangles
// over a plan with square corners (an L is two, overlapping at the corner).
// Each wing gets a roof of its own, hipped or gabled, and the wings are
// drawn as solids that overlap, so the higher roof shows wherever they
// cross: an L's two hipped wings make the valley between them without its
// being worked out. No straight skeleton is needed, and none of a wing's
// faces is ever anything but a plane.
//
// Everything here is in a local frame, metres from the footprint's first
// corner, x east and y north: whole NZTM coordinates lose millimetres in
// the products (see build_tiles.mjs's loadFootprints).

export const ROOF = { flat: 0, skillion: 1, gable: 2, hip: 3 };

/** Signed area, positive anticlockwise. */
export function signedArea(ring) {
  let sum = 0;

  for (let i = 0; i < ring.length; i++) {
    const [ax, ay] = ring[i];
    const [bx, by] = ring[(i + 1) % ring.length];
    sum += ax * by - bx * ay;
  }

  return sum / 2;
}

/** The ring anticlockwise. */
function anticlockwise(ring) {
  return signedArea(ring) < 0 ? [...ring].reverse() : ring;
}

/** Point in polygon, even-odd. */
export function inside(ring, x, y) {
  let hit = false;

  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];

    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
      hit = !hit;
    }
  }

  return hit;
}

/** Distance from (x, y) to the ring's nearest edge. */
export function edgeDistance(ring, x, y) {
  let best = Infinity;

  for (let i = 0; i < ring.length; i++) {
    const [ax, ay] = ring[i];
    const [bx, by] = ring[(i + 1) % ring.length];
    const dx = bx - ax;
    const dy = by - ay;
    const l2 = dx * dx + dy * dy || 1e-12;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2));
    best = Math.min(best, Math.hypot(ax + t * dx - x, ay + t * dy - y));
  }

  return best;
}

/**
 * Drops corners that make less than `minArea` m² of difference, smallest
 * first (Visvalingam): the jogs of a digitised outline, which would each
 * become a wing.
 */
export function simplify(ring, minArea = 0.5) {
  const out = [...ring];

  const weight = (i) => {
    const [ax, ay] = out[(i + out.length - 1) % out.length];
    const [bx, by] = out[i];
    const [cx, cy] = out[(i + 1) % out.length];

    return Math.abs((bx - ax) * (cy - ay) - (cx - ax) * (by - ay)) / 2;
  };

  while (out.length > 4) {
    let least = Infinity;
    let at = -1;

    for (let i = 0; i < out.length; i++) {
      const w = weight(i);

      if (w < least) {
        least = w;
        at = i;
      }
    }

    if (least >= minArea) break;
    out.splice(at, 1);
  }

  return out;
}

function convexHull(points) {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);

  const cross = (o, a, b) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);

  const lower = [];
  const upper = [];

  for (const p of sorted) {
    while (lower.length >= 2 && cross(lower.at(-2), lower.at(-1), p) <= 1e-9) {
      lower.pop();
    }

    lower.push(p);
  }

  for (const p of [...sorted].reverse()) {
    while (upper.length >= 2 && cross(upper.at(-2), upper.at(-1), p) <= 1e-9) {
      upper.pop();
    }

    upper.push(p);
  }

  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

/** Smallest rectangle round a convex polygon: centre, long axis, half sizes. */
function boundingRect(hull) {
  let best = null;

  for (let i = 0; i < hull.length; i++) {
    const [ax, ay] = hull[i];
    const [bx, by] = hull[(i + 1) % hull.length];
    const length = Math.hypot(bx - ax, by - ay);

    if (length < 1e-6) continue;
    const u = [(bx - ax) / length, (by - ay) / length];
    const v = [-u[1], u[0]];
    let [s0, s1, t0, t1] = [Infinity, -Infinity, Infinity, -Infinity];

    for (const [x, y] of hull) {
      const s = x * u[0] + y * u[1];
      const t = x * v[0] + y * v[1];
      s0 = Math.min(s0, s);
      s1 = Math.max(s1, s);
      t0 = Math.min(t0, t);
      t1 = Math.max(t1, t);
    }

    const a = (s1 - s0) * (t1 - t0);

    if (!best || a < best.area) {
      best = { area: a, u, v, s: [s0, s1], t: [t0, t1] };
    }
  }

  return best && rectFrom(best.u, best.s, best.t);
}

/**
 * A rectangle wing from an axis `u` and its extents along u and across it,
 * with u along its longer side.
 */
function rectFrom(u, [s0, s1], [t0, t1]) {
  let axis = u;
  let along = [s0, s1];
  let across = [t0, t1];

  if (s1 - s0 < t1 - t0) {
    // v = (-u.y, u.x) becomes the long axis; the old u is then -v'.
    axis = [-u[1], u[0]];
    along = [t0, t1];
    across = [-s1, -s0];
  }

  const v = [-axis[1], axis[0]];
  const sc = (along[0] + along[1]) / 2;
  const tc = (across[0] + across[1]) / 2;
  const L = (along[1] - along[0]) / 2;
  const W = (across[1] - across[0]) / 2;
  const cx = axis[0] * sc + v[0] * tc;
  const cy = axis[1] * sc + v[1] * tc;

  const corner = (ss, tt) => [
    cx + axis[0] * ss * L + v[0] * tt * W,
    cy + axis[1] * ss * L + v[1] * tt * W,
  ];

  return {
    rect: { cx, cy, u: axis, v, L, W },
    poly: [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)],
  };
}

/** Edges this far off the plan's axes, degrees, aren't square... */
const SQUARE = 12;

/** ...unless they're this short, m. */
const SHORT_SKEW = 3;

/**
 * Pitched wings a plan is read as, at most; each must add WING_MIN m² or
 * WING_SHARE of the plan, whichever's more.
 */
const MAX_WINGS = 3;
const WING_MIN = 6;
const WING_SHARE = 0.08;

/** The rest of the plan, roofed flat at the eaves: no more than this share. */
const LEFT_SHARE = 0.25;

/**
 * The plan's wings: `convex` (one wing, the hull; a rectangle when it nearly
 * fills one), `square` (rectangles covering a plan with square corners), or
 * `none` (curved or angled plans, which get flat or single-pitch roofs).
 */
export function wingsOf(ring) {
  const simple = anticlockwise(simplify(ring));
  const area = Math.abs(signedArea(simple));

  if (area < 1) return { kind: "none", wings: [] };
  const hull = convexHull(simple);
  const hullArea = Math.abs(signedArea(hull));

  if (area / hullArea >= 0.96) {
    const box = boundingRect(hull);

    if (box && area / (4 * box.rect.L * box.rect.W) >= 0.94) {
      return { kind: "convex", wings: [box] };
    }

    return { kind: "convex", wings: [{ poly: hull }] };
  }

  const wings = squareWings(simple);

  return wings ? { kind: "square", wings } : { kind: "none", wings: [] };
}

function squareWings(ring) {
  // The plan's axis: edge directions folded into a quarter turn, averaged by
  // length.
  let sx = 0;
  let sy = 0;

  for (let i = 0; i < ring.length; i++) {
    const [ax, ay] = ring[i];
    const [bx, by] = ring[(i + 1) % ring.length];
    const angle = Math.atan2(by - ay, bx - ax) * 4;
    const length = Math.hypot(bx - ax, by - ay);
    sx += Math.cos(angle) * length;
    sy += Math.sin(angle) * length;
  }

  const theta = Math.atan2(sy, sx) / 4;
  const u = [Math.cos(theta), Math.sin(theta)];
  const v = [-u[1], u[0]];

  const local = ring.map(([x, y]) => [
    x * u[0] + y * u[1],
    x * v[0] + y * v[1],
  ]);

  // Each edge along one axis or the other, or the plan isn't square.
  let edges = [];

  for (let i = 0; i < local.length; i++) {
    const [ax, ay] = local[i];
    const [bx, by] = local[(i + 1) % local.length];
    const dx = bx - ax;
    const dy = by - ay;
    const off = (Math.atan2(Math.abs(dy), Math.abs(dx)) * 180) / Math.PI;

    // A short one (a chamfered corner, a bay) is taken as the nearer way.
    if (off > SQUARE && off < 90 - SQUARE && Math.hypot(dx, dy) > SHORT_SKEW) {
      return null;
    }

    const along = off <= 45;
    edges.push({ along, a: [ax, ay], b: [bx, by] });
  }

  // Runs of edges the same way are one edge.
  for (let merged = true; merged && edges.length > 3;) {
    merged = false;

    for (let i = 0; i < edges.length; i++) {
      const j = (i + 1) % edges.length;

      if (edges[i].along === edges[j].along) {
        edges[i] = { along: edges[i].along, a: edges[i].a, b: edges[j].b };
        edges.splice(j, 1);
        merged = true;
        break;
      }
    }
  }

  if (edges.length < 4 || edges.length % 2) return null;

  // Each edge at its mean coordinate; corners where they meet.
  const level = edges.map(({ along, a, b }) =>
    along ? (a[1] + b[1]) / 2 : (a[0] + b[0]) / 2
  );

  const corners = edges.map((edge, i) => {
    const prev = (i + edges.length - 1) % edges.length;

    return edge.along ? [level[prev], level[i]] : [level[i], level[prev]];
  });

  const unique = (values) =>
    [...values]
      .sort((a, b) => a - b)
      .filter((x, k, all) => k === 0 || x - all[k - 1] > 0.05);

  const xs = unique(corners.map(([x]) => x));
  const ys = unique(corners.map(([, y]) => y));
  const nx = xs.length - 1;
  const ny = ys.length - 1;

  if (nx < 1 || ny < 1 || nx > 12 || ny > 12) return null;
  const cell = [];

  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < ny; j++) {
      cell[i * ny + j] = inside(
        corners,
        (xs[i] + xs[i + 1]) / 2,
        (ys[j] + ys[j + 1]) / 2
      );
    }
  }

  const covered = cell.map(() => false);
  const cellArea = (i, j) => (xs[i + 1] - xs[i]) * (ys[j + 1] - ys[j]);
  let total = 0;

  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < ny; j++) if (cell[i * ny + j]) total += cellArea(i, j);
  }

  // The largest rectangle of the plan's cells adding the most not yet
  // covered (by `counts`), or null.
  const largest = (counts) => {
    let best = null;

    for (let i0 = 0; i0 < nx; i0++) {
      for (let j0 = 0; j0 < ny; j0++) {
        if (!cell[i0 * ny + j0]) continue;

        for (let i1 = i0 + 1; i1 <= nx; i1++) {
          if (!cell[(i1 - 1) * ny + j0]) break;

          for (let j1 = j0 + 1; j1 <= ny; j1++) {
            let full = true;
            let fresh = 0;

            for (let i = i0; i < i1 && full; i++) {
              for (let j = j0; j < j1; j++) {
                if (!cell[i * ny + j]) {
                  full = false;
                  break;
                }

                if (counts(i, j)) fresh += cellArea(i, j);
              }
            }

            if (!full) break;
            const area = (xs[i1] - xs[i0]) * (ys[j1] - ys[j0]);

            if (
              fresh > 0 &&
              (!best ||
                fresh > best.fresh + 1e-6 ||
                (Math.abs(fresh - best.fresh) <= 1e-6 && area > best.area))
            ) {
              best = { fresh, area, i0, i1, j0, j1 };
            }
          }
        }
      }
    }

    return best;
  };

  const cover = (rect) => {
    for (let i = rect.i0; i < rect.i1; i++) {
      for (let j = rect.j0; j < rect.j1; j++) covered[i * ny + j] = true;
    }
  };

  // The main wings, each adding a good share of the plan.
  const pitched = [];

  while (pitched.length < MAX_WINGS) {
    const best = largest((i, j) => !covered[i * ny + j]);

    if (!best || best.fresh < Math.max(WING_MIN, WING_SHARE * total)) break;
    pitched.push(best);
    cover(best);
  }

  // What's left (porches, bays, a step in the wall) is roofed flat at the
  // eaves, if it isn't too much of the plan to be.
  const left = [];
  let leftArea = 0;

  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < ny; j++) {
      if (cell[i * ny + j] && !covered[i * ny + j]) leftArea += cellArea(i, j);
    }
  }

  if (!pitched.length || leftArea > LEFT_SHARE * total) return null;

  for (let best; (best = largest((i, j) => !covered[i * ny + j]));) {
    left.push(best);
    cover(best);
  }

  return [
    ...pitched.map(({ i0, i1, j0, j1 }) =>
      rectFrom(u, [xs[i0], xs[i1]], [ys[j0], ys[j1]])
    ),
    ...left.map(({ i0, i1, j0, j1 }) => ({
      ...rectFrom(u, [xs[i0], xs[i1]], [ys[j0], ys[j1]]),
      flat: true,
    })),
  ];
}

/** Inward distance from each edge of a convex anticlockwise polygon. */
function hipRise(poly, x, y) {
  let least = Infinity;

  for (let i = 0; i < poly.length; i++) {
    const [ax, ay] = poly[i];
    const [bx, by] = poly[(i + 1) % poly.length];
    const length = Math.hypot(bx - ax, by - ay);

    if (length < 1e-9) continue;
    // Left of a→b is inside.
    least = Math.min(
      least,
      ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / length
    );
  }

  return least;
}

function gableRise({ cx, cy, v, W }, x, y) {
  return W - Math.abs((x - cx) * v[0] + (y - cy) * v[1]);
}

/**
 * How far the roof rises above its eaves at (x, y) per unit of slope: the
 * highest of the wings over it, or null over none of them.
 */
export function riseAt(wings, type, x, y) {
  let best = null;

  for (const wing of wings) {
    if (hipRise(wing.poly, x, y) < -1e-6) continue;

    const rise = wing.flat
      ? 0
      : type === ROOF.gable
        ? gableOrHip(wing, x, y)
        : hipRise(wing.poly, x, y);

    best = best === null ? rise : Math.max(best, rise);
  }

  return best;
}

/** A gable on a rectangle; a wing that isn't one is hipped. */
function gableOrHip(wing, x, y) {
  return wing.rect ? gableRise(wing.rect, x, y) : hipRise(wing.poly, x, y);
}

/** Clips a convex polygon to a·x + b·y <= c. */
function clip(poly, a, b, c) {
  const out = [];

  for (let i = 0; i < poly.length; i++) {
    const p = poly[i];
    const q = poly[(i + 1) % poly.length];
    const fp = a * p[0] + b * p[1] - c;
    const fq = a * q[0] + b * q[1] - c;

    if (fp <= 0) out.push(p);

    if ((fp < 0 && fq > 0) || (fp > 0 && fq < 0)) {
      const t = fp / (fp - fq);
      out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
  }

  return out;
}

/**
 * The roof's triangles as a soup of [x, y, z] in the local frame, wound
 * anticlockwise from above: each wing's faces, `eave` m up at the wing's
 * edge and rising `slope` m a metre in from it.
 */
export function wingRoofs(wings, type, eave, slope) {
  const soup = [];

  const fan = (face, height) => {
    for (let k = 1; k + 1 < face.length; k++) {
      for (const p of [face[0], face[k], face[k + 1]]) {
        soup.push(p[0], p[1], eave + slope * Math.max(height(p), 0));
      }
    }
  };

  for (const wing of wings) {
    const poly = wing.poly;

    if (wing.flat) {
      fan(poly, () => 0);
      continue;
    }

    if (type === ROOF.gable && wing.rect) {
      const { cx, cy, v } = wing.rect;
      const c = cx * v[0] + cy * v[1];
      // Each side of the ridge, a plane.
      fan(clip(poly, v[0], v[1], c), (p) => gableRise(wing.rect, ...p));
      fan(clip(poly, -v[0], -v[1], -c), (p) => gableRise(wing.rect, ...p));
      continue;
    }

    // Hipped: each edge's face is where that edge is the nearest.
    const n = poly.length;
    const lines = [];

    for (let i = 0; i < n; i++) {
      const [ax, ay] = poly[i];
      const [bx, by] = poly[(i + 1) % n];
      const length = Math.hypot(bx - ax, by - ay);

      if (length < 1e-6) continue;
      // Inward distance = nx·x + ny·y + k.
      const nx = -(by - ay) / length;
      const ny = (bx - ax) / length;
      lines.push([nx, ny, -(nx * ax + ny * ay)]);
    }

    for (const [nx, ny, k] of lines) {
      let face = poly;

      for (const [mx, my, l] of lines) {
        if (mx === nx && my === ny && l === k) continue;
        // This edge's distance no more than the other's.
        face = clip(face, nx - mx, ny - my, l - k);

        if (face.length < 3) break;
      }

      if (face.length >= 3) fan(face, ([x, y]) => nx * x + ny * y + k);
    }
  }

  return soup;
}

/** Highest rise over the wings, per unit of slope. */
export function peakRise(wings, type) {
  let best = 0;

  for (const wing of wings) {
    if (wing.flat) continue;

    if (type === ROOF.gable && wing.rect) {
      best = Math.max(best, wing.rect.W);
      continue;
    }

    // A convex polygon's highest point is a corner of its faces; its
    // inscribed circle's radius is close enough for a height.
    const soup = wingRoofs([wing], ROOF.hip, 0, 1);

    for (let i = 2; i < soup.length; i += 3) best = Math.max(best, soup[i]);
  }

  return best;
}
