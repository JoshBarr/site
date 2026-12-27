// A building's close mesh, from its own closed shell.
//
// The council's models are watertight, open only along the terrain. So nothing
// here takes one apart: it's closed at the ground with a skirt, its triangles
// are gathered into flat facets that share their edges, and the walls under a
// pitched roof move in as whole planes, every corner they meet at with them.
// Where a move would fold something that wall stays where it was. No step can
// leave a gap, and a roof has its eaves all round or not at all.
//
// Footprints past the city come as roofs only, each piece closed the same way.
import { ShapeUtils, Vector2 } from "three";
import { triangleNormal } from "./awnings.mjs";
import { gableFace } from "./eaves.mjs";

/** Triangles this near one plane, and turned this little, are one facet. */
const FLAT = 0.07;
const TURN = Math.cos((6 * Math.PI) / 180);

/** An edge between two facets is straightened by up to this, m. */
const STRAIGHT = 0.05;

/** |normal.z| under this is a wall. */
const UPRIGHT = 0.05;

/** Between these a roof has eaves: flatter, it's behind a parapet. */
const PITCH = [0.3, 0.9976];

/** Less wall than this under a roof's edge is the edge of a slab, m. */
const DROP = 0.55;

/** Eaves, m: how far out, and how deep the board at their edge. */
const EAVE = 0.45;
const BOARD = 0.18;

/** And stops this far short of a roof that goes on past it, m. */
const SHORT = 0.025;

/**
 * The capping along a ridge or a hip, m: how wide down each side, and how far
 * it stands up there and at its lip, clear of the roof however their heights
 * round. Shorter or flatter than this there's none, m and by cosine.
 */
const CAP = {
  wide: 0.15,
  high: 0.055,
  lip: 0.02,
  least: 0.8,
  fold: Math.cos(0.17),
};

/** A wall runs on up behind its soffit by this, so no rounding parts them, m. */
const LAP = 0.05;

/**
 * Vertex tags: a surface without windows, and one that's painted timber. All
 * of either are one surface, and share corners.
 */
const PLAIN = 1;
export const TRIM = 4;

/** Trim's corner at the top of a fascia, or the back of a soffit. */
export const TRIM_END = 8;

/** A board's corners: top, foot, foot, top. */
const UPRIGHT_TRIM = [TRIM_END, TRIM, TRIM, TRIM_END];

/** Walls narrower than this are posts, m. */
const POST = 0.35;

/** The smallest piece of wall that can hold a window, m. */
const WINDOW_WALL = [1.1, 1.3];

const plan = (p, a, b) =>
  Math.hypot(p[3 * b] - p[3 * a], p[3 * b + 1] - p[3 * a + 1]);

/** Edges with nothing on their other side, as [from, to]. */
function openEdges(t, n) {
  const uses = new Map();

  for (let i = 0; i < t.length; i++) {
    const a = t[i];
    const b = t[i % 3 === 2 ? i - 2 : i + 1];
    uses.set(a * n + b, (uses.get(a * n + b) ?? 0) + 1);
  }

  const open = [];

  for (const [key, count] of uses) {
    const [a, b] = [Math.floor(key / n), key % n];

    // Two the same way are two sheets, both open there.
    for (let i = uses.get(b * n + a) ?? 0; i < count; i++) open.push([a, b]);
  }

  return open;
}

/** The pieces of a footprint's roof overlap: a set of corners for each. */
function apart(positions, roof) {
  const parent = new Map();

  const root = (e) => {
    while (parent.has(e)) e = parent.get(e);

    return e;
  };

  const n = positions.length / 3;
  const first = new Map();

  for (let i = 0; i < roof.length; i++) {
    const [a, b] = [roof[i], roof[i % 3 === 2 ? i - 2 : i + 1]];
    const key = Math.min(a, b) * n + Math.max(a, b);
    const f = Math.floor(i / 3);

    if (!first.has(key)) first.set(key, f);
    else if (root(f) !== root(first.get(key)))
      parent.set(root(f), root(first.get(key)));
  }

  const p = [];
  const ids = new Map();

  const t = Array.from(roof, (v, i) => {
    const key = root(Math.floor(i / 3)) * n + v;

    if (!ids.has(key)) {
      ids.set(key, p.length / 3);
      p.push(positions[3 * v], positions[3 * v + 1], positions[3 * v + 2]);
    }

    return ids.get(key);
  });

  return { p, t };
}

/** Open edges with another open corner along them, broken there; or null. */
function splitCracks(p, t, open, n) {
  const grid = new Map();
  const at = (x, y) => `${Math.floor(x - p[0])},${Math.floor(y - p[1])}`;

  for (const v of new Set(open.flat())) {
    const key = at(p[3 * v], p[3 * v + 1]);

    if (!grid.has(key)) grid.set(key, []);
    grid.get(key).push(v);
  }

  const cuts = new Map();

  for (const [a, b] of open) {
    const d = [0, 1, 2].map((k) => p[3 * b + k] - p[3 * a + k]);
    const long = Math.hypot(...d);

    if (long < 3 * CRACK) continue;
    let best = 0.04;
    const steps = Math.ceil(long / 0.5);
    const seen = new Set();

    for (let s = 0; s <= steps; s++)
      for (const [dx, dy] of [
        [0, 0],
        [0.05, 0],
        [-0.05, 0],
        [0, 0.05],
        [0, -0.05],
      ]) {
        const key = at(
          p[3 * a] + (d[0] * s) / steps + dx,
          p[3 * a + 1] + (d[1] * s) / steps + dy
        );

        if (seen.has(key)) continue;
        seen.add(key);

        for (const v of grid.get(key) ?? []) {
          if (v === a || v === b) continue;
          const e = [0, 1, 2].map((k) => p[3 * v + k] - p[3 * a + k]);
          const f = (e[0] * d[0] + e[1] * d[1] + e[2] * d[2]) / long ** 2;

          if (f * long < CRACK || (1 - f) * long < CRACK) continue;

          if (
            Math.hypot(e[0] - f * d[0], e[1] - f * d[1], e[2] - f * d[2]) >
            CRACK
          )
            continue;
          const middle = Math.min(f, 1 - f);

          if (middle > best || !cuts.has(a * n + b)) {
            best = middle;
            cuts.set(a * n + b, v);
          }
        }
      }
  }

  if (!cuts.size) return null;
  const out = [];

  for (let i = 0; i < t.length; i += 3) {
    const ids = [t[i], t[i + 1], t[i + 2]];
    const k = ids.findIndex((v, j) => cuts.has(v * n + ids[(j + 1) % 3]));

    if (k < 0) {
      out.push(...ids);
      continue;
    }

    const [a, b, c] = [ids[k], ids[(k + 1) % 3], ids[(k + 2) % 3]];
    const v = cuts.get(a * n + b);

    if (v === c) out.push(...ids);
    else out.push(a, v, c, v, b, c);
  }

  return out.length > t.length ? out : null;
}

/** Two sides of an edge further apart than this show a gap, m. */
const PARTED = 0.02;

/** Open corners this near each other are one: a hairline crack, m. */
const CRACK = 0.04;

/** The model with walls carried down to `bottom` from every open edge. */
function closed({ positions, source, roof }, bottom) {
  let { p, t } = source
    ? { p: Array.from(positions), t: Array.from(source) }
    : apart(positions, roof);

  const n = p.length / 3;
  let open = openEdges(t, n);

  // Shut the cracks first, or each side of one would grow a wall.
  const cells = new Map();
  const same = new Map();
  const cell = (x, y, z) => `${x},${y},${z}`;

  for (const v of source ? new Set(open.flat()) : []) {
    const [x, y, z] = [0, 1, 2].map((k) =>
      Math.floor((p[3 * v + k] - p[k]) / CRACK)
    );

    let found;

    for (let i = -1; i <= 1 && found === undefined; i++)
      for (let j = -1; j <= 1 && found === undefined; j++)
        for (let k = -1; k <= 1 && found === undefined; k++)
          found = cells
            .get(cell(x + i, y + j, z + k))
            ?.find(
              (w) =>
                plan(p, v, w) < CRACK &&
                Math.abs(p[3 * v + 2] - p[3 * w + 2]) < CRACK
            );

    if (found === undefined) {
      const key = cell(x, y, z);

      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(v);
    } else same.set(v, found);
  }

  const weld = () => {
    const out = [];

    for (let i = 0; i < t.length; i += 3) {
      const ids = [t[i], t[i + 1], t[i + 2]].map((v) => same.get(v) ?? v);

      if (new Set(ids).size === 3) out.push(...ids);
    }

    t = out;
    open = openEdges(t, n);
  };

  if (same.size) weld();

  // And where one side of a crack has a corner the other hasn't, give it one.
  for (let pass = 0; source && pass < 4; pass++) {
    const split = splitCracks(p, t, open, n);

    if (!split) break;
    t = split;
    weld();
  }

  const feet = new Map();

  const foot = (v) => {
    if (!feet.has(v)) {
      feet.set(v, p.length / 3);
      p.push(p[3 * v], p[3 * v + 1], bottom);
    }

    return feet.get(v);
  };

  for (const [a, b] of open) {
    if (plan(p, a, b) < 1e-3) continue;
    t.push(b, a, foot(a), b, foot(a), foot(b));
  }

  return { p, t };
}

/** Which facet each triangle's in, and each facet's kind: -1, 0 wall, 1. */
function facetsOf(p, t) {
  const n = p.length / 3;
  const count = t.length / 3;
  const directed = new Map();
  const shared = new Set();

  for (let i = 0; i < t.length; i++) {
    const key = t[i] * n + t[i % 3 === 2 ? i - 2 : i + 1];

    if (directed.has(key)) shared.add(key);
    directed.set(key, Math.floor(i / 3));
  }

  /** The triangle across an edge, if there's just the one. */
  const across = (a, b) => {
    const back = b * n + a;

    return shared.has(back) || shared.has(a * n + b)
      ? -1
      : (directed.get(back) ?? -1);
  };

  const normals = [];
  const area = new Float64Array(count);
  const thin = new Uint8Array(count);

  for (let f = 0; f < count; f++) {
    const ids = [t[3 * f], t[3 * f + 1], t[3 * f + 2]];
    const m = triangleNormal(p, ...ids);
    const size = Math.hypot(...m);
    area[f] = size;
    normals.push(m.map((c) => c / (size || 1)));

    const longest = Math.max(
      ...ids.map((v, k) => {
        const w = ids[(k + 1) % 3];

        return Math.hypot(plan(p, v, w), p[3 * v + 2] - p[3 * w + 2]);
      })
    );

    thin[f] = size < 0.01 * longest ? 1 : 0;
  }

  const kindOf = ([, , z]) => (Math.abs(z) < UPRIGHT ? 0 : Math.sign(z));
  const facet = new Int32Array(count).fill(-1);
  const kinds = [];

  const order = [...area.keys()].sort(
    (a, b) => thin[a] - thin[b] || area[b] - area[a]
  );

  for (const seed of order) {
    if (facet[seed] >= 0) continue;
    const id = kinds.length;
    const kind = kindOf(normals[seed]);
    kinds.push(kind);
    const m = normals[seed];
    const o = 3 * t[3 * seed];
    const off = m[0] * p[o] + m[1] * p[o + 1] + m[2] * p[o + 2];
    const queue = [seed];
    facet[seed] = id;

    for (const f of queue)
      for (let k = 0; k < 3; k++) {
        const g = across(t[3 * f + k], t[3 * f + ((k + 1) % 3)]);

        if (g < 0 || facet[g] >= 0) continue;

        if (!thin[g]) {
          const u = normals[g];

          if (
            kindOf(u) !== kind ||
            u[0] * m[0] + u[1] * m[1] + u[2] * m[2] < TURN
          )
            continue;
        }

        const near = [0, 1, 2].every((j) => {
          const v = 3 * t[3 * g + j];

          return (
            Math.abs(m[0] * p[v] + m[1] * p[v + 1] + m[2] * p[v + 2] - off) <
            FLAT
          );
        });

        if (!near) continue;
        facet[g] = id;
        queue.push(g);
      }
  }

  return { facet, kinds, across };
}

/** Each facet's outline as loops of vertices, straightened between corners. */
function outlines(p, t, facet, kinds, across, straight) {
  const own = kinds.map(() => []);
  const touching = new Map();
  const seen = new Set();
  const n = p.length / 3;

  for (let i = 0; i < t.length; i++) {
    const f = facet[Math.floor(i / 3)];
    const a = t[i];
    const b = t[i % 3 === 2 ? i - 2 : i + 1];
    const other = across(a, b);
    const g = other < 0 ? -1 : facet[other];

    if (g === f) continue;
    own[f].push([a, b]);
    const key = Math.min(a, b) * n + Math.max(a, b);

    if (seen.has(key)) continue;
    seen.add(key);
    const pair = Math.min(f, g) + "," + Math.max(f, g);

    for (const [v, w] of [
      [a, b],
      [b, a],
    ]) {
      if (!touching.has(v)) touching.set(v, []);
      touching.get(v).push({ to: w, pair });
    }
  }

  const keep = new Set();

  const between = (v) => {
    const l = touching.get(v);

    return (
      l.length === 2 &&
      l[0].pair === l[1].pair &&
      l[0].to !== l[1].to &&
      !l[0].pair.startsWith("-1")
    );
  };

  for (const v of touching.keys()) if (!between(v)) keep.add(v);

  // From the corners, along each run between the same two facets.
  const walked = new Set();

  const run = (from, first) => {
    const ids = [from];
    let last = from;
    let at = first;

    while (!keep.has(at) && at !== from) {
      ids.push(at);
      walked.add(at);
      const [l, r] = touching.get(at);
      [last, at] = [at, l.to === last ? r.to : l.to];
    }

    ids.push(at);

    return ids;
  };

  const thinned = (ids) => {
    const stack = [[0, ids.length - 1]];

    while (stack.length) {
      const [i, j] = stack.pop();
      const [a, b] = [3 * ids[i], 3 * ids[j]];
      const d = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]];
      const size = d[0] ** 2 + d[1] ** 2 + d[2] ** 2;
      let worst = straight;
      let at = -1;

      for (let k = i + 1; k < j; k++) {
        const v = 3 * ids[k];
        const e = [p[v] - p[a], p[v + 1] - p[a + 1], p[v + 2] - p[a + 2]];

        const s = size
          ? Math.min(
              1,
              Math.max(0, (e[0] * d[0] + e[1] * d[1] + e[2] * d[2]) / size)
            )
          : 0;

        const off = Math.hypot(
          e[0] - s * d[0],
          e[1] - s * d[1],
          e[2] - s * d[2]
        );

        if (off > worst) [worst, at] = [off, k];
      }

      if (at < 0) continue;
      keep.add(ids[at]);
      stack.push([i, at], [at, j]);
    }
  };

  const corners = [...keep];

  for (const v of corners)
    for (const { to } of touching.get(v))
      if (!keep.has(to) && !walked.has(to)) thinned(run(v, to));

  // A run with no corner on it closes on itself: hold it by its far ends.
  for (const v of touching.keys()) {
    if (keep.has(v) || walked.has(v)) continue;
    const ids = run(v, touching.get(v)[0].to);
    let far = 1;

    const from = (k) =>
      Math.hypot(plan(p, v, ids[k]), p[3 * v + 2] - p[3 * ids[k] + 2]);

    for (let k = 1; k < ids.length - 1; k++) if (from(k) > from(far)) far = k;
    keep.add(v);
    keep.add(ids[far]);
    thinned(ids.slice(0, far + 1));
    thinned(ids.slice(far));
  }

  return own.map((edges) =>
    loopsOf(edges)
      .map((l) => l.filter((v) => keep.has(v)))
      .filter((l) => l.length > 2)
  );
}

/** Chains edges into loops. Where two touch at a corner, they part there. */
function loopsOf(edges) {
  const from = new Map();

  for (const [a, b] of edges) {
    if (!from.has(a)) from.set(a, []);
    from.get(a).push(b);
  }

  const loops = [];

  for (const [a, b] of edges) {
    if (!from.get(a).includes(b)) continue;
    const path = [a];
    const at = new Map([[a, 0]]);
    let v = a;

    while (from.get(v)?.length) {
      const w = from.get(v).pop();

      if (at.has(w)) {
        const loop = path.splice(at.get(w) + 1);
        loops.push([w, ...loop]);

        for (const u of loop) at.delete(u);
        v = w;
        continue;
      }

      at.set(w, path.length);
      path.push(w);
      v = w;
    }
  }

  return loops;
}

/** Corners straight above one another stand on one spot exactly. */
function upright(p, facets) {
  const parent = new Map();

  const root = (v) => {
    while (parent.has(v)) v = parent.get(v);

    return v;
  };

  for (const { loops } of facets)
    for (const loop of loops)
      for (const [i, a] of loop.entries()) {
        const b = loop[(i + 1) % loop.length];
        const across = plan(p, a, b);

        if (across > 0.06 || Math.abs(p[3 * a + 2] - p[3 * b + 2]) < 4 * across)
          continue;
        const [r, s] = [root(a), root(b)];

        if (r !== s) parent.set(r, s);
      }

  const columns = new Map();

  for (const { loops } of facets)
    for (const loop of loops)
      for (const v of loop) {
        const r = root(v);

        if (!columns.has(r)) columns.set(r, new Set());
        columns.get(r).add(v);
      }

  const spots = [];

  for (const ids of columns.values()) {
    let [x, y] = [0, 0];

    for (const v of ids) {
      x += p[3 * v] / ids.size;
      y += p[3 * v + 1] / ids.size;
    }

    for (const v of ids) {
      p[3 * v] = x;
      p[3 * v + 1] = y;
    }

    spots.push({ ids: [...ids], x, y });
  }

  return spots;
}

/** The plane through a facet's outline: unit normal and offset. */
function planeOf(p, loops) {
  const m = [0, 0, 0];
  const [ox, oy, oz] = [0, 1, 2].map((k) => p[3 * loops[0][0] + k]);
  const c = [0, 0, 0];
  let count = 0;

  for (const loop of loops)
    for (const [i, a] of loop.entries()) {
      const b = loop[(i + 1) % loop.length];
      const [x, y, z] = [p[3 * a] - ox, p[3 * a + 1] - oy, p[3 * a + 2] - oz];
      const [u, v, w] = [p[3 * b] - ox, p[3 * b + 1] - oy, p[3 * b + 2] - oz];
      m[0] += y * w - z * v;
      m[1] += z * u - x * w;
      m[2] += x * v - y * u;
      c[0] += x;
      c[1] += y;
      c[2] += z;
      count++;
    }

  const size = Math.hypot(...m) || 1;
  const [nx, ny, nz] = m.map((k) => k / size);

  return {
    nx,
    ny,
    nz,
    size: size / 2,
    x: ox + c[0] / count,
    y: oy + c[1] / count,
    z: oz + c[2] / count,
  };
}

const heightOn = ({ nx, ny, nz, x, y, z }, u, v) =>
  z - (nx * (u - x) + ny * (v - y)) / nz;

/**
 * Which roof edges have eaves, and how far each wall plane moves in for them.
 * Null once nothing's left to move.
 */
function eavesOf(p, facets, spots, bottom, size, blocked) {
  const n = p.length / 3;
  const side = new Map();

  for (const [f, { loops }] of facets.entries())
    for (const loop of loops)
      for (const [i, a] of loop.entries())
        side.set(a * n + loop[(i + 1) % loop.length], f);

  // The corners of a roof's facets round one point, joined through the hips
  // and ridges between them: they move, or stay, as one.
  const parent = new Map();

  const root = (k) => {
    while (parent.has(k)) k = parent.get(k);

    return k;
  };

  const isRoof = (f) => f !== undefined && facets[f].kind > 0;
  const count = facets.length;

  for (const [key, f] of side) {
    if (!isRoof(f)) continue;
    const a = Math.floor(key / n);
    const b = key % n;
    const g = side.get(b * n + a);

    if (!isRoof(g)) continue;

    for (const v of [a, b]) {
      const [r, s] = [root(v * count + f), root(v * count + g)];

      if (r !== s) parent.set(r, s);
    }
  }

  const fans = new Map();
  const edges = [];

  for (const [key, f] of side) {
    if (!isRoof(f)) continue;
    const a = Math.floor(key / n);
    const b = key % n;
    const wall = side.get(b * n + a);

    if (isRoof(wall)) continue;
    const edge = { a, b, f, wall, eave: false, length: plan(p, a, b) };
    edges.push(edge);

    for (const v of [a, b]) {
      const r = root(v * count + f);

      if (!fans.has(r)) fans.set(r, { v, edges: [] });
      fans.get(r).edges.push(edge);
    }
  }

  const roofs = facets.filter((g) => g.kind > 0);

  /** Its breadth if it's a strip: the rim of a parapet is a pitched one. */
  const breadth = ({ plane, loops }) =>
    (2 * plane.size) /
    loops.reduce(
      (sum, l) =>
        sum + l.reduce((s, v, i) => s + plan(p, v, l[(i + 1) % l.length]), 0),
      0
    );

  for (const g of roofs)
    g.flat = g.loops.map((l) => l.map((v) => [p[3 * v], p[3 * v + 1]]));
  let any = false;

  for (const e of edges) {
    const { a, b, f, wall, length } = e;

    if (wall === undefined || facets[wall].kind !== 0 || length < 0.05)
      continue;
    const { plane } = facets[f];

    const out = [
      (p[3 * b + 1] - p[3 * a + 1]) / length,
      -(p[3 * b] - p[3 * a]) / length,
    ];

    const w = facets[wall].plane;

    // The wall under it, not one it runs into.
    if (w.nx * out[0] + w.ny * out[1] < 0.9) continue;
    e.out = out;
    e.under = true;

    if (plane.nz < PITCH[0] || plane.nz > PITCH[1]) continue;

    if (breadth(facets[f]) < 0.6) continue;
    const top = Math.min(p[3 * a + 2], p[3 * b + 2]);

    if (top - Math.max(facets[wall].low, bottom) < DROP) continue;

    // Room behind it for the wall to stand: not the rim of a parapet.
    const mid = [0, 1].map(
      (k) => (p[3 * a + k] + p[3 * b + k]) / 2 - out[k] * (size + 0.45)
    );

    if (
      !roofs.some(
        (g) =>
          g.flat.reduce((c, l) => c !== within(mid, l), false) &&
          heightOn(g.plane, ...mid) > top - 0.25
      )
    )
      continue;

    // Not where most of it runs up against something as high.
    const against = [0.15, 0.5, 0.85].filter((s) => {
      const [x, y, z] = [0, 1, 2].map(
        (k) => p[3 * a + k] * (1 - s) + p[3 * b + k] * s
      );

      return blocked(x + 0.25 * out[0], y + 0.25 * out[1], z);
    });

    if (length > 0.6 && against.length > 1) continue;
    e.eave = true;
    any = true;
  }

  if (!any) return null;

  for (const { edges: l } of fans.values())
    if (l.length !== 2)
      for (const e of l)
        if (e.eave) {
          e.eave = false;
        }

  return { edges, fans, root, count, size, ...linesOf(facets, spots) };
}

/** How a wall gets its eave: it moves in, or it stays and the roof goes on. */
const IN = 0;
const OUT = 1;

/** Walls along one line, meeting at a corner, move together. */
function linesOf(facets, spots) {
  const lines = new Map();

  const line = (f) => {
    while (lines.has(f)) f = lines.get(f);

    return f;
  };

  const wallsAt = new Map();

  for (const [f, { kind, loops, plane }] of facets.entries())
    if (kind === 0 && Math.hypot(plane.nx, plane.ny) > 0.9)
      for (const loop of loops)
        for (const v of loop) {
          if (!wallsAt.has(v)) wallsAt.set(v, new Set());
          wallsAt.get(v).add(f);
        }

  const spotOf = new Map();

  for (const spot of spots) {
    spot.walls = new Set();

    for (const v of spot.ids) {
      spotOf.set(v, spot);

      for (const f of wallsAt.get(v) ?? []) spot.walls.add(f);
    }

    const l = [...spot.walls];

    for (let i = 0; i < l.length; i++)
      for (let j = 0; j < i; j++) {
        const [q, r] = [facets[l[i]].plane, facets[l[j]].plane];

        if (q.nx * r.nx + q.ny * r.ny < 0.985 || line(l[i]) === line(l[j]))
          continue;
        lines.set(line(l[i]), line(l[j]));
      }
  }

  return { line, spotOf };
}

/** Where two lines meet, each a point's offset along its unit normal. */
function meet([ax, ay, a], [bx, by, b]) {
  const det = ax * by - ay * bx;

  if (Math.abs(det) < 0.2) return null;

  return [(a * by - b * ay) / det, (b * ax - a * bx) / det];
}

/**
 * Every corner's place with each wall IN or OUT by `ways`, which this changes
 * for the walls in the way until nothing folds.
 */
function moved(p, facets, spots, eaves, ways) {
  const { edges, fans, root, count, size, line, spotOf } = eaves;
  const has = new Set(edges.filter((e) => e.eave).map((e) => line(e.wall)));

  const wayOf = (f) =>
    has.has(line(f)) ? (ways.get(line(f)) ?? IN) : undefined;

  const depthOf = (f) => (wayOf(f) === IN ? size : 0);
  const live = (e) => e.eave && wayOf(e.wall) === IN;

  for (let attempt = 0; attempt < 40; attempt++) {
    const wrong = new Set();
    const at = new Map();

    for (const spot of spots) {
      let [xx, xy, yy, xd, yd, most] = [0, 0, 0, 0, 0, 0];
      let way;

      const l = [...spot.walls].map((f) => {
        const { nx, ny } = facets[f].plane;
        const s = Math.hypot(nx, ny);
        const [x, y, d] = [-nx / s, -ny / s, depthOf(f)];
        xx += x * x;
        xy += x * y;
        yy += y * y;
        xd += x * d;
        yd += y * d;

        if (d > most) [most, way] = [d, [x, y]];

        return [x, y, d];
      });

      let move = [0, 0];

      if (most) {
        const det = xx * yy - xy * xy;
        move =
          det > 0.03 * l.length
            ? [(xd * yy - yd * xy) / det, (yd * xx - xd * xy) / det]
            : way.map((c) => c * most);

        if (
          Math.hypot(...move) > 2.6 * most ||
          l.some(([x, y, d]) => Math.abs(x * move[0] + y * move[1] - d) > 0.06)
        )
          for (const f of spot.walls) if (depthOf(f)) wrong.add(line(f));
      }

      at.set(spot, [spot.x + move[0], spot.y + move[1]]);
    }

    const inner = (v) => at.get(spotOf.get(v));

    if (!wrong.size)
      for (const [f, { kind, loops }] of facets.entries())
        for (const loop of kind > 0 ? [] : loops)
          for (const [i, a] of loop.entries()) {
            const b = loop[(i + 1) % loop.length];

            if (!folds(p, a, b, inner(a), inner(b))) continue;
            // Too short for it. The walls at its ends stay, not its own.
            const own = kind === 0 ? line(f) : -1;

            const ends = [a, b]
              .flatMap((v) => [...spotOf.get(v).walls])
              .flatMap((w) => (depthOf(w) ? [line(w)] : []));

            const others = ends.filter((w) => w !== own);

            for (const w of others.length ? others : ends) wrong.add(w);
          }

    if (wrong.size) {
      for (const w of wrong) ways.set(w, OUT);
      continue;
    }

    // The roof's own corners: out over the walls, where its edges meet.
    const outer = new Map();

    for (const [r, { v, edges: l }] of fans) {
      if (l.length !== 2 || !l.some(live)) continue;

      const [e, g] = l.map((k) => {
        const w = k.wall === undefined ? undefined : facets[k.wall];

        if (live(k)) return [...k.out, 0];

        if (w?.kind !== 0) return null;
        const s = Math.hypot(w.plane.nx, w.plane.ny);

        return s > 0.9
          ? [w.plane.nx / s, w.plane.ny / s, -depthOf(k.wall)]
          : null;
      });

      let move = e && g && meet(e, g);

      // Straight on, or with nothing to stop at.
      if (!move || Math.hypot(...move) > 2.6 * size) move = [0, 0];
      outer.set(r, [p[3 * v] + move[0], p[3 * v + 1] + move[1]]);
    }

    const where = (v, f) => outer.get(root(v * count + f)) ?? inner(v);

    for (const [f, { kind, loops }] of facets.entries())
      for (const loop of kind > 0 ? loops : [])
        for (const [i, a] of loop.entries()) {
          const b = loop[(i + 1) % loop.length];

          if (!folds(p, a, b, where(a, f), where(b, f))) continue;

          for (const v of [a, b])
            for (const e of fans.get(root(v * count + f))?.edges ?? [])
              if (live(e)) wrong.add(line(e.wall));
        }

    if (!wrong.size)
      return {
        at: inner,
        where,
        held: (v, f) => outer.has(root(v * count + f)),
        live,
        line,
        wayOf,
        depthOf,
        wallsBy: (v) => spotOf.get(v).walls,
      };

    for (const w of wrong) ways.set(w, OUT);
  }

  return null;
}

/** Whether an edge turns round, or all but goes, between its ends' new places. */
function folds(p, a, b, q, r) {
  const [dx, dy] = [p[3 * b] - p[3 * a], p[3 * b + 1] - p[3 * a + 1]];
  const long = Math.hypot(dx, dy);

  return (
    long > 0.02 &&
    ((r[0] - q[0]) * dx + (r[1] - q[1]) * dy) / long <
      Math.min(0.05, long * 0.3)
  );
}

const plan3 = (p, v, [x, y]) => Math.hypot(p[3 * v] - x, p[3 * v + 1] - y);

const signed = (l) => {
  let sum = 0;

  for (let i = 0; i < l.length; i++) {
    const [a, b] = [l[i], l[(i + 1) % l.length]];
    sum += a[0] * b[1] - b[0] * a[1];
  }

  return sum / 2;
};

function within([x, y], loop) {
  let inside = false;

  for (let i = 0; i < loop.length; i++) {
    const [a, b] = [loop[i], loop[(i + 1) % loop.length]];

    if (
      a[1] > y !== b[1] > y &&
      x < a[0] + ((y - a[1]) * (b[0] - a[0])) / (b[1] - a[1])
    )
      inside = !inside;
  }

  return inside;
}

/** Triangles over loops of [x, y, ...], outer ones anticlockwise; null if it can't. */
function fill(loops) {
  const area = loops.map(signed);
  const total = area.reduce((a, b) => a + b, 0);
  const outers = loops.filter((_, i) => area[i] > 1e-6);

  if (!outers.length) return Math.abs(total) < 0.02 ? [] : null;
  const holes = loops.filter((_, i) => area[i] < -1e-6);
  const out = [];
  let covered = 0;

  for (const outer of outers) {
    const mine = holes.filter(
      (h) =>
        outers.length === 1 ||
        outer ===
          outers
            .filter((o) => h.filter((q) => within(q, o)).length > h.length / 2)
            .sort((a, b) => signed(a) - signed(b))[0]
    );

    const points = [outer, ...mine].flat();

    const v = (l) =>
      l.map(([x, y]) => new Vector2(x - outer[0][0], y - outer[0][1]));

    for (const [a, b, c] of ShapeUtils.triangulateShape(
      v(outer),
      mine.map(v)
    )) {
      const s = signed([points[a], points[b], points[c]]);
      covered += Math.abs(s);

      if (Math.abs(s) > 1e-7)
        out.push(
          s > 0
            ? [points[a], points[b], points[c]]
            : [points[a], points[c], points[b]]
        );
    }
  }

  // Loops that cross themselves don't add up.
  return Math.abs(covered - total) > 0.01 + 0.004 * Math.abs(total)
    ? null
    : out;
}

/**
 * A wall in [along, up], cut into upright bays, each with one line along the
 * top and one along the foot. `quad` gets the rectangle in each that windows
 * go on (its top may slope), `rest` the gables and slivers round it.
 */
function bays(loops, quad, rest) {
  const us = [...new Set(loops.flat().map(([u]) => u))]
    .sort((a, b) => a - b)
    .filter((u, i, l) => !i || u - l[i - 1] > 1e-6);

  const done = [];
  let live = [];

  for (let i = 0; i + 1 < us.length; i++) {
    const [l, r] = [us[i], us[i + 1]];
    const mid = (l + r) / 2;
    const cuts = [];

    for (const loop of loops)
      for (let k = 0; k < loop.length; k++) {
        const [a, b] = [loop[k], loop[(k + 1) % loop.length]];

        if (a[0] > mid === b[0] > mid) continue;
        const h = (u) => a[1] + ((b[1] - a[1]) * (u - a[0])) / (b[0] - a[0]);
        cuts.push({ mid: h(mid), l: h(l), r: h(r) });
      }

    cuts.sort((a, b) => a.mid - b.mid);
    const next = [];

    for (let k = 0; k + 1 < cuts.length; k += 2) {
      const [lo, hi] = [cuts[k], cuts[k + 1]];

      if (hi.mid - lo.mid < 1e-4) continue;

      const on = live.find(
        (b) =>
          b.end === l &&
          Math.abs(b.top.at(-1)[1] - hi.l) < 0.02 &&
          Math.abs(b.foot.at(-1)[1] - lo.l) < 0.02
      );

      const bay = on ?? { top: [[l, hi.l]], foot: [[l, lo.l]] };

      if (!on) done.push(bay);
      bay.end = r;
      bay.top.push([r, hi.r]);
      bay.foot.push([r, lo.r]);
      next.push(bay);
    }

    live = next;
  }

  const straight = (l) => {
    const out = [l[0]];

    for (let i = 1; i < l.length - 1; i++) {
      const [a, b, c] = [out.at(-1), l[i], l[i + 1]];
      const h = a[1] + ((c[1] - a[1]) * (b[0] - a[0])) / (c[0] - a[0]);

      if (Math.abs(h - b[1]) > 0.004) out.push(b);
    }

    out.push(l.at(-1));

    return out;
  };

  for (const { top: t, foot: f } of done) {
    const top = straight(t);
    const foot = straight(f);
    const [l, r] = [top[0][0], top.at(-1)[0]];
    const low = Math.max(...foot.map(([, h]) => h));
    const high = Math.min(...top.map(([, h]) => h));
    const level = foot.every(([, h]) => low - h < 0.012);

    if (r - l < WINDOW_WALL[0] || high - low < WINDOW_WALL[1]) {
      rest([...foot, ...top.toReversed()]);
      continue;
    }

    const sloped = top.length === 2;
    quad(
      [l, level ? foot[0][1] : low],
      [r, level ? foot[0][1] : low],
      sloped ? top[1] : [r, high],
      sloped ? top[0] : [l, high]
    );

    if (!sloped) rest([[l, high], [r, high], ...top.toReversed()]);

    if (!level) rest([...foot, [r, low], [l, low]]);
  }
}

/** The narrow walls with only others as narrow beside them. */
function markPosts(p, facets) {
  const wide = new Set();
  const at = (v) => `${p[3 * v]},${p[3 * v + 1]}`;

  for (const { kind, loops, plane } of facets) {
    if (kind !== 0) continue;

    const along = loops
      .flat()
      .map((v) => p[3 * v + 1] * plane.nx - p[3 * v] * plane.ny);

    if (Math.max(...along) - Math.min(...along) < POST) continue;

    for (const v of loops.flat()) wide.add(at(v));
  }

  for (const f of facets)
    f.post = f.kind === 0 && !f.loops.flat().some((v) => wide.has(at(v)));
}

/** The closed model as facets with straight outlines on upright corners. */
function facetted(b, bottom, straight, hidden) {
  const { p, t } = closed(b, bottom);
  const { facet, kinds, across } = facetsOf(p, t);

  const facets = outlines(p, t, facet, kinds, across, straight).map(
    (loops, f) => ({ loops, kind: kinds[f], own: [] })
  );

  if (!straight)
    for (const [i, f] of facet.entries())
      facets[f].own.push(t[3 * i], t[3 * i + 1], t[3 * i + 2]);
  const spots = upright(p, facets);

  for (const f of facets) {
    f.loops = f.loops
      .map((l) => l.filter((v, i) => v !== l[(i + 1) % l.length]))
      .filter((l) => l.length > 2);

    if (!f.loops.length) continue;
    f.plane = planeOf(p, f.loops);
    f.low = Math.min(...f.loops.flat().map((v) => p[3 * v + 2]));
    f.hidden = f.kind === 0 && Boolean(hidden?.(p, f));
  }

  const solid = facets.filter((f) => f.loops.length && f.plane.size > 1e-4);
  markPosts(p, solid);

  return { p, spots, solid };
}

/** Drawn with its eaves, each wall that can't take its own put back; or null. */
function settled(p, facets, spots, eaves, bottom, walls) {
  const ways = new Map();

  for (;;) {
    const move = eaves && moved(p, facets, spots, eaves, ways);

    if (eaves && !move) return null;
    const mesh = drawn(p, facets, eaves, move, bottom, walls);

    if (mesh.failed === undefined || !move)
      return mesh.failed === undefined ? mesh : null;

    /** Those of these walls that are still in, by line. */
    const still = (l) =>
      new Set(l.filter((f) => move.wayOf(f) === IN).map(move.line));

    const round = (l) => l.flatMap((v) => [...move.wallsBy(v)]);
    let back = mesh.walls ? still(mesh.walls) : new Set();

    if (!back.size) back = still(round(mesh.corners));

    // Not one of its own, then: all of them.
    if (!back.size)
      back = still(
        facets
          .keys()
          .filter((f) => facets[f].kind === 0)
          .toArray()
      );

    if (!back.size) return null;

    for (const w of back) ways.set(w, OUT);
  }
}

/**
 * The close mesh. `blocked(x, y, z)` says whether anything else stands there
 * up to z. `wall(out, triangles, tags, a, b, foot)` may draw a wall itself.
 * With `attic` there's a window in a gable with room for one.
 * `hidden(positions, facet)`, for a building in pieces, leaves out a wall
 * that's all inside another of them, and `covered(x, y, z)` says whether one
 * has roof over a spot.
 */
export function shellMesh(
  b,
  bottom,
  {
    eaves = true,
    blocked = () => false,
    wall,
    hidden,
    covered = () => true,
    attic = false,
  } = {}
) {
  const size = eaves ? Math.min(EAVE, 0.06 * Math.sqrt(b.area)) : 0;

  const plain = [STRAIGHT, 0].map(
    (straight) => () => facetted(b, bottom, straight, hidden)
  );

  const models = [];
  const model = (i) => (models[i] ??= plain[i]());

  // Eaves on the plainest outline that takes them; then none.
  for (const depth of size > 0.1 ? [size, 0] : [0])
    for (const i of [0, 1]) {
      const { p, solid, spots } = model(i);

      const found = depth
        ? eavesOf(p, solid, spots, bottom, depth, blocked)
        : null;

      if (depth && !found) break;

      const mesh = settled(p, solid, spots, found, bottom, {
        wall,
        hidden,
        covered,
        attic,
      });

      if (mesh) return { ...mesh, straight: i ? 0 : STRAIGHT, depth };
    }

  // As the council has it, closed at the ground.
  const { p, t } = closed(b, bottom);

  return {
    positions: p,
    triangles: t,
    eaveTriangles: 0,
    tags: new Map(p.map((_, i) => [i, PLAIN])),
    raw: true,
  };
}

/**
 * The walls to put back: any by an edge whose two sides no longer meet, other
 * than under an eave. Checked for every edge, so nothing can open unnoticed.
 */
function partings(p, facets, { roofed, inner, tucked, live, eaves, strips }) {
  const n = p.length / 3;
  const side = new Map();

  for (const [f, { loops }] of facets.entries())
    for (const loop of loops)
      for (const [i, a] of loop.entries())
        side.set(a * n + loop[(i + 1) % loop.length], f);

  const covered = new Set(
    eaves.edges
      .filter((e) => live(e) || strips.has(e))
      .map((e) => e.a * n + e.b)
  );

  const place = (v, f) => {
    if (facets[f].kind > 0) return roofed(v, f);
    const [x, y, z] = inner(v);

    return [
      x,
      y,
      (facets[f].kind === 0 ? tucked.get(`${f},${v}`) : undefined) ?? z,
    ];
  };

  /** How far q is from the line through a and b. */
  const off = (q, a, b) => {
    const d = [0, 1, 2].map((k) => b[k] - a[k]);
    const e = [0, 1, 2].map((k) => q[k] - a[k]);

    const s =
      (d[0] * e[0] + d[1] * e[1] + d[2] * e[2]) /
      (d[0] ** 2 + d[1] ** 2 + d[2] ** 2 || 1);

    return Math.hypot(...e.map((c, k) => c - s * d[k]));
  };

  const walls = [];
  const corners = [];

  for (const [key, f] of side) {
    const [a, b] = [Math.floor(key / n), key % n];
    const g = side.get(b * n + a);

    if (
      g === undefined ||
      g === f ||
      covered.has(key) ||
      covered.has(b * n + a)
    )
      continue;

    // Two walls meet along a line that's upright, whatever their heights.
    if (facets[f].kind === 0 && facets[g].kind === 0 && plan(p, a, b) < 0.01)
      continue;

    const [fa, fb, ga, gb] = [
      place(a, f),
      place(b, f),
      place(a, g),
      place(b, g),
    ];

    if (Math.max(off(ga, fa, fb), off(gb, fa, fb)) < PARTED) continue;

    walls.push(...[f, g].filter((w) => facets[w].kind === 0));
    corners.push(a, b);
  }

  return corners.length ? { walls, corners } : null;
}

function drawn(
  p,
  facets,
  eaves,
  move,
  bottom,
  { wall, hidden, covered, attic }
) {
  const out = [];
  const triangles = [];
  const tags = new Map();
  const shopfronts = [];
  const feet = new Set();
  let eaveTriangles = 0;
  const known = new Map();

  /** One vertex a spot, for each `surface`: blank ones hold no windows. */
  const vertex = ([x, y, z], surface, tag) => {
    const key = `${surface}:${Math.round(x * 1e3)},${Math.round(y * 1e3)},${Math.round(z * 1e3)}`;
    let id = known.get(key);

    if (id === undefined) {
      id = out.length / 3;
      known.set(key, id);
      surfaces[id] = surface;
      out.push(x, y, z);

      if (tag !== undefined) tags.set(id, tag);
    }

    return id;
  };

  // What each corner was made for, for making more along its edges.
  const surfaces = [];
  const vertexOn = (q, like) => vertex(q, surfaces[like], tags.get(like));

  const face = (points, surface, tag, towards) => {
    const ids = points.map((q, i) =>
      Array.isArray(tag) ? vertex(q, tag[i], tag[i]) : vertex(q, surface, tag)
    );

    for (let k = 2; k < ids.length; k++) {
      const tri = [ids[0], ids[k - 1], ids[k]];

      if (new Set(tri).size < 3) continue;
      const m = triangleNormal(out, ...tri);

      if (Math.hypot(...m) < 1e-6) continue;

      if (
        towards &&
        m[0] * towards[0] + m[1] * towards[1] + m[2] * towards[2] < 0
      )
        tri.reverse();
      triangles.push(...tri);
    }
  };

  const live = (e) => Boolean(move?.live(e));
  const board = move ? Math.min(BOARD, 0.4 * eaves.size) : 0;

  // Heights, where a corner's moved: on the roofs it's a corner of.
  const roofsAt = new Map();

  for (const f of facets)
    if (f.kind !== 0)
      for (const v of f.loops.flat()) {
        if (!roofsAt.has(v)) roofsAt.set(v, []);
        roofsAt.get(v).push(f);
      }

  const climb = ({ nx, ny, nz }, v, x, y) =>
    -(nx * (x - p[3 * v]) + ny * (y - p[3 * v + 1])) / nz;

  // One slope says how high a corner is, for its roofs and its walls alike:
  // the broadest there. Steep slivers and ceilings only if there's no other.
  const guide = new Map();

  const guideOf = (v) => {
    if (!guide.has(v)) {
      let best;

      for (const { kind, plane } of roofsAt.get(v) ?? []) {
        if (Math.abs(plane.nz) < PITCH[0]) continue;
        const rank = plane.size + (kind > 0 ? 1e6 : 0);

        if (!(best?.rank > rank)) best = { plane, rank };
      }

      guide.set(v, best?.plane);
    }

    return guide.get(v);
  };

  const height = (v, x, y) => {
    const plane = guideOf(v);

    return p[3 * v + 2] + (plane ? climb(plane, v, x, y) : 0);
  };

  /** Under every slope that meets there: a wall's top, behind the soffit. */
  const under = (v, x, y) =>
    p[3 * v + 2] +
    Math.min(
      ...(roofsAt.get(v) ?? [])
        .filter(({ kind, plane }) => kind > 0 && plane.nz > PITCH[0])
        .map(({ plane }) => climb(plane, v, x, y))
    );

  /** Where a wall's or a ceiling's corner is now. */
  const inner = (v) => {
    const [x, y] = move ? move.at(v) : [p[3 * v], p[3 * v + 1]];

    return [x, y, height(v, x, y)];
  };

  const roofed = (v, f) => {
    if (!move) return inner(v);
    const [x, y] = move.where(v, f);

    return [x, y, height(v, x, y)];
  };

  // The walls' tops under an eave, by wall and corner.
  const tucked = new Map();
  const tuckedAt = new Set();

  for (const e of eaves?.edges ?? []) {
    if (!live(e)) continue;
    const [ra, rb] = [roofed(e.a, e.f), roofed(e.b, e.f)];

    const [ia, ib] = [e.a, e.b].map((v) => {
      const [x, y] = move.at(v);

      return [x, y, under(v, x, y)];
    });

    for (const [v, i] of [
      [e.a, ia],
      [e.b, ib],
    ]) {
      tucked.set(`${e.wall},${v}`, i[2] - board + LAP);
      tuckedAt.add(v);
    }

    const drop = ([x, y, z]) => [x, y, z - board];
    const [dx, dy] = e.out;
    face([ra, drop(ra), drop(rb), rb], TRIM, UPRIGHT_TRIM, [dx, dy, 0]);
    face(
      [drop(ra), drop(ia), drop(ib), drop(rb)],
      TRIM,
      [TRIM, TRIM_END, TRIM_END, TRIM],
      [0, 0, -1]
    );
    eaveTriangles += 4;

    // Its end, where the wall goes on without it.
    for (const [v, r, i, way] of [
      [e.a, ra, ia, -1],
      [e.b, rb, ib, 1],
    ]) {
      const fan = eaves.fans.get(eaves.root(v * eaves.count + e.f));

      if (fan.edges.every(live)) continue;
      face([r, drop(r), drop(i), i], TRIM, UPRIGHT_TRIM, [
        -dy * way,
        dx * way,
        0,
      ]);
      eaveTriangles += 2;
    }
  }

  // As the council has it, where nothing's moved: for outlines too tangled.
  const asIs = (f) => {
    const { loops, own, kind } = facets[f];

    if (
      !own.length ||
      loops.flat().some((v) => plan3(p, v, inner(v)) > 1e-3 || tuckedAt.has(v))
    )
      return false;

    for (let i = 0; i < own.length; i += 3)
      face(
        [0, 1, 2].map((k) => [0, 1, 2].map((j) => p[3 * own[i + k] + j])),
        kind > 0 ? "r" + f : kind < 0 ? TRIM : PLAIN,
        kind > 0 ? undefined : kind < 0 ? TRIM : PLAIN
      );

    return true;
  };

  // Where the wall stays, the roof carries on past it: a strip of its own, so
  // the building under it is as it was.
  const stripOf = (e) => {
    const { plane } = facets[e.f];
    const [ia, ib] = [roofed(e.a, e.f), roofed(e.b, e.f)];

    const on = (x, y, from) =>
      from[2] -
      (plane.nx * (x - from[0]) + plane.ny * (y - from[1])) / plane.nz;

    const ends = [
      [e.a, ia],
      [e.b, ib],
    ].map(([v]) => {
      const other = eaves.fans
        .get(eaves.root(v * eaves.count + e.f))
        .edges.find((k) => k !== e);

      const w = other?.wall === undefined ? undefined : facets[other.wall];
      let go;

      if (w?.kind === 0 && Math.hypot(w.plane.nx, w.plane.ny) > 0.9) {
        const s = Math.hypot(w.plane.nx, w.plane.ny);
        go = meet(
          [...e.out, eaves.size],
          [
            w.plane.nx / s,
            w.plane.ny / s,
            other.eave && !live(other) ? eaves.size : 0,
          ]
        );
      }

      return go && Math.hypot(...go) < 2.2 * eaves.size
        ? go
        : e.out.map((c) => c * eaves.size);
    });

    const spots = ends.map(([x, y], i) =>
      [ia, ib][i].map((c, k) => c + [x, y, 0][k])
    );

    // Round a tight corner the ends would cross.
    if (
      (spots[1][0] - spots[0][0]) * -e.out[1] +
        (spots[1][1] - spots[0][1]) * e.out[0] <
      0.05
    )
      return null;
    const [ra, rb] = spots.map(([x, y], i) => [x, y, on(x, y, [ia, ib][i])]);

    return { ia, ib, ra, rb };
  };

  const strips = new Map();

  for (const e of move ? eaves.edges : []) {
    const strip = e.eave && !live(e) && stripOf(e);

    if (strip) strips.set(e, strip);
  }

  // The wall stops just short of the roof there, or it shows along the join.
  // Not at a corner where it meets something else up there.
  const joins = new Map();

  const sheltered = new Set(
    (move ? eaves.edges : [])
      .filter((e) => live(e) || strips.has(e))
      .flatMap((e) => [`${e.a},${e.b}`, `${e.b},${e.a}`])
  );

  const held = (f, v) =>
    facets[f].loops.some((loop) =>
      loop.some((a, i) => {
        const b = loop[(i + 1) % loop.length];

        return (
          (a === v || b === v) &&
          plan(p, a, b) > 0.01 &&
          !sheltered.has(`${a},${b}`)
        );
      })
    );

  for (const [e, { ia, ib }] of strips) {
    if (facets[e.wall]?.kind !== 0) continue;
    const ends = [e.a, e.b].map((v) => (held(e.wall, v) ? 0.02 : -0.001));
    joins.set(e.wall, [...(joins.get(e.wall) ?? []), [ia, ib, ...ends]]);
  }

  const onJoin = (f, q) =>
    joins.get(f)?.some(([a, b, from, to]) => {
      const d = b.map((c, k) => c - a[k]);
      const e = q.map((c, k) => c - a[k]);
      const size = d[0] ** 2 + d[1] ** 2 + d[2] ** 2;
      const s = (d[0] * e[0] + d[1] * e[1] + d[2] * e[2]) / size;

      return (
        s > from &&
        s < 1 - to &&
        Math.hypot(...e.map((c, k) => c - s * d[k])) < 0.01
      );
    });

  // A wall with no eave whose corners have slid along it, while the roof's
  // stayed: up to its own roof still.
  for (const e of move ? eaves.edges : []) {
    if (live(e) || e.wall === undefined || facets[e.wall].kind !== 0) continue;
    const { plane } = facets[e.f];

    for (const v of [e.a, e.b]) {
      const key = `${e.wall},${v}`;

      if (tucked.has(key) || !move.held(v, e.f) || plane.nz < PITCH[0])
        continue;
      tucked.set(key, p[3 * v + 2] + climb(plane, v, ...move.at(v)));
      tuckedAt.add(v);
    }
  }

  const parted = move
    ? partings(p, facets, { roofed, inner, tucked, live, eaves, strips })
    : null;

  if (parted) return { failed: true, ...parted };

  for (const [e, { ia, ib, ra, rb }] of strips) {
    const drop = ([x, y, z]) => [x, y, z - board];
    const [dx, dy] = e.out;
    face([ia, ra, rb, ib], "r" + e.f, undefined, [0, 0, 1]);
    face([ra, drop(ra), drop(rb), rb], TRIM, UPRIGHT_TRIM, [dx, dy, 0]);
    face(
      [drop(ra), drop(ia), drop(ib), drop(rb)],
      TRIM,
      [TRIM, TRIM_END, TRIM_END, TRIM],
      [0, 0, -1]
    );
    face([ra, drop(ra), drop(ia), ia], TRIM, UPRIGHT_TRIM, [dy, -dx, 0]);
    face([rb, drop(rb), drop(ib), ib], TRIM, UPRIGHT_TRIM, [-dy, dx, 0]);
    eaveTriangles += 10;
  }

  const standing = [];
  const plot = hidden ? feetOf(p, facets, inner) : [];

  for (const [f, { loops, kind, plane }] of facets.entries()) {
    if (kind !== 0) {
      // Flat, as seen square on: from above a steep one is all but a line.
      const { nx, ny, nz } = plane;
      const level = Math.hypot(nx, ny);
      const u = level > 1e-6 ? [-ny / level, nx / level, 0] : [1, 0, 0];

      const w = [
        ny * u[2] - nz * u[1],
        nz * u[0] - nx * u[2],
        nx * u[1] - ny * u[0],
      ];

      const flat = loops.map((l) =>
        l.map((v) => {
          const q = kind > 0 ? roofed(v, f) : inner(v);
          const [x, y, z] = [0, 1, 2].map((k) => q[k] - p[3 * loops[0][0] + k]);

          return [u[0] * x + u[1] * y, w[0] * x + w[1] * y + w[2] * z, q];
        })
      );

      const faces = fill(flat);

      if (!faces) {
        if (asIs(f)) continue;

        return { failed: true, corners: loops.flat() };
      }

      for (const tri of faces)
        face(
          tri.map(([, , q]) => q),
          kind > 0 ? "r" + f : kind < 0 ? TRIM : PLAIN,
          kind > 0 ? undefined : kind < 0 ? TRIM : PLAIN
        );
      continue;
    }

    const s = Math.hypot(plane.nx, plane.ny);
    const [dx, dy] = [-plane.ny / s, plane.nx / s];

    const corners = loops.map((l) =>
      l.map((v) => {
        const q = inner(v);
        const top = tucked.get(`${f},${v}`);

        return top === undefined ? q : [q[0], q[1], top];
      })
    );

    const [ox, oy] = corners[0][0];
    const spot = new Map();

    const flat = corners.map((l) =>
      l.map(([x, y, z]) => {
        const u = Math.round(((x - ox) * dx + (y - oy) * dy) * 1e4) / 1e4;

        if (!spot.has(u)) spot.set(u, [x, y]);

        return [u, z];
      })
    );

    const at = ([u, z]) => {
      const [x, y] = spot.get(u);

      return [x, y, onJoin(f, [x, y, z]) ? z - SHORT : z];
    };

    if (!fill(flat)) {
      if (asIs(f)) continue;

      return { failed: true, walls: [f], corners: loops.flat() };
    }

    let failed = null;
    const blank = facets[f].post ? TRIM : PLAIN;

    bays(
      flat,
      (fl, fr, tr, tl) => {
        const [a, b, wa, wb] = [tl, tr, fl, fr].map(at);

        // Pieces of one building that share a line have the wall just once,
        // and none of what's inside another of them.
        const spans = hidden
          ? outside({ feet: plot, standing, covered }, a, b, wa[2])
          : [[0, 1]];

        for (const [from, to] of spans) {
          const along = (l, r, t) =>
            t === 0 ? l : t === 1 ? r : l.map((c, k) => c + (r[k] - c) * t);

          const [c, d] = [from, to].map((t) => along(a, b, t));
          const [wc, wd] = [from, to].map((t) => along(wa, wb, t));

          if (hidden) standing.push([c, d, wa[2]]);

          if (wall?.(out, triangles, tags, c, d, wa[2])) continue;

          const ids = [c, d, wc, wd].map((q) =>
            vertex(q, "w" + Math.round(wa[2] * 100))
          );

          feet.add(ids[2]).add(ids[3]);
          triangles.push(ids[0], ids[3], ids[1], ids[0], ids[2], ids[3]);

          if (roofless(facets, p, f, loops)) shopfronts.push(ids.join());
        }
      },
      (piece) => {
        if (facets[f].hidden) return;
        const gable = attic && peaked(piece);

        if (gable) {
          const [a, v, c] = gable.top.map((q) => vertex(at(q), PLAIN, PLAIN));
          gableFace(out, triangles, tags, a, v, c, true);
        }

        const rest = gable ? gable.under : piece;
        const faces = rest.length > 2 ? fill([rest]) : [];

        if (!faces) failed = piece;

        for (const tri of faces ?? [])
          face(tri.map(at), blank, blank, [plane.nx, plane.ny, 0]);
      }
    );

    if (failed) return { failed: true, walls: [f], corners: loops.flat() };
  }

  const whole = stitched(out, triangles, tags, vertexOn);
  triangles.length = 0;

  for (const [a, b, c, d] of capped(facets, roofed)) {
    face([a, b, c, d], "cap", [TRIM_END, TRIM_END, TRIM, TRIM], [0, 0, 1]);
    eaveTriangles += 2;
  }

  return {
    positions: out,
    triangles: whole.concat(triangles),
    eaveTriangles,
    tags,
    shopfronts: new Set(shopfronts),
    feet,
  };
}

/**
 * The cappings of a roof's ridges and hips, a strip down each side: its two
 * corners along the top, then the two below them, on the roof.
 */
function capped(facets, roofed) {
  const sides = new Map();

  for (const [f, { kind, plane, loops }] of facets.entries())
    if (kind > 0 && plane.nz > PITCH[0])
      for (const loop of loops)
        for (const [i, a] of loop.entries())
          sides.set(`${a},${loop[(i + 1) % loop.length]}`, { f, loop, i });

  const strips = [];

  for (const [key, { f, loop, i }] of sides) {
    const [a, b] = key.split(",").map(Number);
    const other = sides.get(`${b},${a}`);

    if (!other || other.f === f) continue;
    const [n, m] = [f, other.f].map((k) => facets[k].plane);

    if (n.nx * m.nx + n.ny * m.ny + n.nz * m.nz > CAP.fold) continue;
    const [pa, pb] = [roofed(a, f), roofed(b, f)];
    const along = pb.map((c, k) => c - pa[k]);
    const long = Math.hypot(...along);

    if (long < CAP.least) continue;
    const [x, y, z] = along.map((c) => c / long);

    // Down this side, square to the ridge.
    const down = [
      n.ny * z - n.nz * y,
      n.nz * x - n.nx * z,
      n.nx * y - n.ny * x,
    ];

    // In a valley the other side's above it.
    if (down[0] * m.nx + down[1] * m.ny + down[2] * m.nz > 0) continue;

    // Its ends are cut along whatever edge the roof has there.
    const cut = (from, to, way) => {
      const e = to.map((c, k) => c - from[k]);
      const off = e[0] * down[0] + e[1] * down[1] + e[2] * down[2];
      const on = (e[0] * x + e[1] * y + e[2] * z) * way;
      const least = -CAP.wide;

      return Math.max(
        least,
        Math.min(0.4 * long, off > 1e-3 ? (CAP.wide * on) / off : least)
      );
    };

    const size = loop.length;
    const s = cut(pa, roofed(loop[(i + size - 1) % size], f), 1);
    const t = cut(pb, roofed(loop[(i + 2) % size], f), -1);

    const foot = (q, by) => [
      q[0] + down[0] * CAP.wide + x * by,
      q[1] + down[1] * CAP.wide + y * by,
      q[2] + down[2] * CAP.wide + z * by + CAP.lip,
    ];

    const top = ([u, v, w]) => [u, v, w + CAP.high];
    strips.push([top(pa), top(pb), foot(pb, -t), foot(pa, s)]);
  }

  return strips;
}

/**
 * The triangles, broken wherever another's corner is along their edge. Both
 * sides of every join then round to the same points. Walls with windows are
 * left whole: theirs stand on lines that are upright, or have such corners
 * at their ends only.
 */
function stitched(p, t, tags, vertexOn) {
  const cells = new Map();

  const cell = (x, y) =>
    Math.floor((x - p[0]) / 2) * 1e5 + Math.floor((y - p[1]) / 2);

  const spots = new Map();

  for (let v = 0; v < p.length / 3; v++) {
    const [x, y, z] = [p[3 * v], p[3 * v + 1], p[3 * v + 2]];
    const key = `${Math.round(x * 1e3)},${Math.round(y * 1e3)},${Math.round(z * 1e3)}`;

    if (spots.has(key)) continue;
    spots.set(key, v);
    const c = cell(x, y);

    if (!cells.has(c)) cells.set(c, []);
    cells.get(c).push(v);
  }

  /** The corner along a-b that's nearest its middle, if there is one. */
  const along = (a, b) => {
    const d = [0, 1, 2].map((k) => p[3 * b + k] - p[3 * a + k]);
    const long = Math.hypot(...d);

    if (long < 0.1 || Math.hypot(d[0], d[1]) < 0.02) return undefined;
    let best;
    let middle = 0;

    const [x0, x1] = [
      Math.min(p[3 * a], p[3 * b]) - 0.01,
      Math.max(p[3 * a], p[3 * b]) + 0.01,
    ];

    const [y0, y1] = [
      Math.min(p[3 * a + 1], p[3 * b + 1]) - 0.01,
      Math.max(p[3 * a + 1], p[3 * b + 1]) + 0.01,
    ];

    for (let x = x0; ; x = Math.min(x + 2, x1)) {
      for (let y = y0; ; y = Math.min(y + 2, y1)) {
        for (const v of cells.get(cell(x, y)) ?? []) {
          const e = [0, 1, 2].map((k) => p[3 * v + k] - p[3 * a + k]);
          const s = (e[0] * d[0] + e[1] * d[1] + e[2] * d[2]) / long ** 2;
          const mid = Math.min(s, 1 - s);

          if (mid * long < 0.02 || mid <= middle) continue;

          if (
            Math.hypot(e[0] - s * d[0], e[1] - s * d[1], e[2] - s * d[2]) >
            0.006
          )
            continue;
          middle = mid;
          best = v;
        }

        if (y === y1) break;
      }

      if (x === x1) break;
    }

    return best;
  };

  const out = [];
  const known = new Map();

  for (let i = 0; i < t.length; i += 3) {
    const first = [t[i], t[i + 1], t[i + 2]];
    const m = triangleNormal(p, ...first);

    const tag = tags.get(first[0]);

    if (
      // A pane's corners say where on it they are.
      tag === undefined
        ? Math.abs(m[2]) < 1e-3 * Math.hypot(...m)
        : ![PLAIN, TRIM, TRIM_END].includes(tag)
    ) {
      out.push(...first);
      continue;
    }

    const todo = [first];
    let parts = 0;

    while (todo.length) {
      const ids = todo.pop();
      let split;

      for (let k = 0; k < 3 && !split && parts < 64; k++) {
        const [a, b, c] = [ids[k], ids[(k + 1) % 3], ids[(k + 2) % 3]];
        const key = Math.min(a, b) * 1e6 + Math.max(a, b);

        if (!known.has(key)) known.set(key, along(a, b));
        const v = known.get(key);

        if (v === undefined || v === c) continue;
        const w = vertexOn([p[3 * v], p[3 * v + 1], p[3 * v + 2]], a);

        if (w !== a && w !== b && w !== c)
          split = [
            [a, w, c],
            [w, b, c],
          ];
      }

      if (split) {
        parts++;
        todo.push(...split);
      } else out.push(...ids);
    }
  }

  return out;
}

/**
 * A gable's left, peak and right, and what's under it where its foot isn't
 * quite level, if that's all there is to a piece of wall.
 */
function peaked(piece) {
  if (piece.length < 4 || piece.length > 5) return null;
  // Its foot, then what's over that from right to left (see bays).
  const [l, r, ...over] = piece;
  const v = over.reduce((a, b) => (b[1] > a[1] ? b : a));
  const sides = [l, r].map((q) => over.find((o) => o !== v && o[0] === q[0]));
  const others = over.filter((q) => q !== v);

  if (
    Math.abs(l[1] - r[1]) > 0.2 ||
    r[0] - l[0] > 32 ||
    v[0] - l[0] < 0.12 * (r[0] - l[0]) ||
    r[0] - v[0] < 0.12 * (r[0] - l[0]) ||
    !others.every(
      (q) => sides.includes(q) && q[1] - (q === sides[0] ? l : r)[1] < 0.2
    )
  )
    return null;

  const [a, b] = [sides[0] ?? l, sides[1] ?? r];

  const under = [l, r, ...(b[1] - r[1] > 1e-4 ? [b] : [])];

  if (a[1] - l[1] > 1e-4) under.push(a);

  return { top: [a, v, b], under };
}

/**
 * Every wall's foot in plan, left to right from the street: round each piece
 * of a building anticlockwise.
 */
function feetOf(p, facets, inner) {
  const feet = [];

  for (const { kind, plane, loops } of facets) {
    if (kind !== 0) continue;
    const low = Math.min(...loops.flat().map((v) => p[3 * v + 2]));

    for (const loop of loops)
      for (const [i, v] of loop.entries()) {
        const w = loop[(i + 1) % loop.length];

        if (Math.max(p[3 * v + 2], p[3 * w + 2]) > low + 0.02) continue;
        const [a, b] = [inner(v), inner(w)];

        const forth = (b[0] - a[0]) * -plane.ny + (b[1] - a[1]) * plane.nx > 0;

        feet.push(forth ? [a, b] : [b, a]);
      }
  }

  return feet;
}

/**
 * Whether a spot's inside any piece of a building, by the feet round them:
 * looking all four ways, as there can be a gap between two of them.
 */
function insideAny(feet, x, y) {
  const turns = [0, 0, 0, 0];

  for (const [[ax, ay], [bx, by]] of feet) {
    if (ay <= y !== by <= y) {
      const past = ax + ((y - ay) / (by - ay)) * (bx - ax) > x;
      turns[past ? 0 : 1] += by > ay === past ? 1 : -1;
    }

    if (ax <= x !== bx <= x) {
      const past = ay + ((x - ax) / (bx - ax)) * (by - ay) > y;
      turns[past ? 2 : 3] += bx < ax === past ? 1 : -1;
    }
  }

  return turns.every((n) => n > 0);
}

/**
 * Just off a wall's face, m, and past how far its outline strays from straight
 * (STRAIGHT). Two closer than this are the same wall.
 */
const OFF = 0.06;

/** The least of a wall worth having, m. */
const SLIVER = 0.03;

/**
 * The parts of a wall that can be seen past the other pieces of its building,
 * `[from, to]` as shares of the way along: not what's inside one, by the
 * `feet` round them all and under its roof (`covered`), nor what's `standing`
 * there already.
 */
function outside({ feet, standing, covered }, a, b, foot) {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const long = Math.hypot(dx, dy);

  if (long < SLIVER) return [];
  const [ux, uy] = [dx / long, dy / long];
  // Along it, and off it towards the street.
  const on = ([x, y]) => (x - a[0]) * ux + (y - a[1]) * uy;
  const off = ([x, y]) => (x - a[0]) * uy - (y - a[1]) * ux;
  const cuts = [0, long];

  for (const [c, d] of feet) {
    const [m, n] = [off(c) - OFF, off(d) - OFF];

    if (m > 0 !== n > 0) cuts.push(on(c) + ((on(d) - on(c)) * m) / (m - n));
  }

  const same = standing.filter(
    ([c, d, low]) =>
      low < foot + 0.02 &&
      on(d) > on(c) &&
      Math.max(Math.abs(off(c)), Math.abs(off(d))) < OFF
  );

  for (const [c, d] of same) cuts.push(on(c), on(d));

  const stops = cuts.filter((s) => s >= 0 && s <= long).sort((s, t) => s - t);
  const spans = [];

  for (const [i, from] of stops.entries()) {
    const to = stops[i + 1];

    if (!(to - from > 1e-6)) continue;
    const s = (from + to) / 2;
    const topAt = (s) => a[2] + ((b[2] - a[2]) * s) / long;
    const top = topAt(s);
    const by = (s) => [a[0] + ux * s + uy * OFF, a[1] + uy * s - ux * OFF];

    const doubled = same.some(([c, d]) => {
      const t = (s - on(c)) / (on(d) - on(c));

      return t > 0 && t < 1 && top < c[2] + (d[2] - c[2]) * t + 0.02;
    });

    const buried = () =>
      insideAny(feet, ...by(s)) &&
      [from + 0.1 * (to - from), s, to - 0.1 * (to - from)].every((s) =>
        covered(...by(s), topAt(s))
      );

    if (doubled || buried()) continue;
    const last = spans.at(-1);

    if (last && from - last[1] < SLIVER) last[1] = to;
    else spans.push([from, to]);
  }

  // A little into whatever hides the rest, to meet it at any angle.
  return spans.flatMap(([from, to]) =>
    to - from < SLIVER
      ? []
      : [
          [
            from < 2 * OFF ? 0 : (from - OFF) / long,
            to > long - 2 * OFF ? 1 : (to + OFF) / long,
          ],
        ]
  );
}

/** Whether a wall's top is under a ceiling: a shopfront, or under a balcony. */
function roofless(facets, p, f, loops) {
  const top = new Set(loops.flat());

  return facets.some(
    (g) =>
      g.kind < 0 &&
      g.plane.size > 3 &&
      g.loops.flat().filter((v) => top.has(v)).length > 1
  );
}

export { closed as closedShell };
