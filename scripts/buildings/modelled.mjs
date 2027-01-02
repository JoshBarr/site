// What the scene has models of, made by hand (../cities/wellington/civic, and
// monuments beside it), and what the tiles leave out to make way for them:
// whole buildings, parts of others that aren't there in life, and windows with
// a modelled wall over them.
import { readFile } from "node:fs/promises";
import { createJiti } from "jiti";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";
import { nameOf } from "./fronts/large.mjs";

const load = createJiti(import.meta.url);

const { WATERFRONT_ORIGIN } = load(
  "../../src/components/scene/port/wharfPlan.ts"
);

const { VERTICAL_SCALE } = load("../../src/components/scene/terrain/scale.ts");

export const { CIVIC } = load("../cities/wellington/civic/index.ts");

const { MONUMENTS } = load("../cities/wellington/monuments/index.ts");

const { CLEARED, UMBRELLAS } = load("../cities/wellington/umbrellas/index.ts");

/** Buildings in fronts/public.json pulled down since the survey. */
const DEMOLISHED = [
  // St Giles in Kilbirnie, for apartments, by the aerial photos of 2025.
  560422050,
];

/**
 * Blocks in the suburbs that aren't buildings, by the aerial photos of 2025:
 * the fences round courts and cricket nets, which the survey has as walls with
 * no roof, and a market's stalls. Each has its name, and an outline in metres
 * from the waterfront's origin, as the parks' plans do.
 */
const MISTAKEN = JSON.parse(
  await readFile(
    import.meta.dirname + "/../cities/wellington/suburbs/cleared.json",
    "utf8"
  )
);

/** Outside its outline by this much, m, is still the building. */
const AROUND = 1.5;

/** With this share of its triangles there, so is a whole block. */
const SHARE = 0.55;

/** How far out of its outline a corner of a part can be, m. */
const LOOSE = 0.3;

/** A wall this near in front of a window hides it, m. */
const COVER = 1;

/** The squares modelled walls are looked up by, m. */
const CELL = 4;

/** Rounding can't put a place this far on the wrong side of a box, m. */
const SURE = 0.01;

const boxes = new WeakMap();

/** The least and the most of a ring's x and z. */
function boxOf(ring) {
  let box = boxes.get(ring);

  if (!box) {
    box = [Infinity, Infinity, -Infinity, -Infinity];

    for (const [x, z] of ring) {
      box[0] = Math.min(box[0], x);
      box[1] = Math.min(box[1], z);
      box[2] = Math.max(box[2], x);
      box[3] = Math.max(box[3], z);
    }

    boxes.set(ring, box);
  }

  return box;
}

function within(ring, x, z, around = AROUND) {
  const [west, north, east, south] = boxOf(ring);
  const reach = around + SURE;

  // Most of a tile is nowhere near most rings.
  if (
    x < west - reach ||
    x > east + reach ||
    z < north - reach ||
    z > south + reach
  )
    return false;

  let inside = false;

  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[j];
    const [bx, bz] = ring[i];
    const [dx, dz] = [bx - ax, bz - az];

    const t = Math.min(
      Math.max(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0),
      1
    );

    if (Math.hypot(x - ax - t * dx, z - az - t * dz) < around) return true;

    if (az > z !== bz > z && x < ((ax - bx) * (z - bz)) / (az - bz) + bx)
      inside = !inside;
  }

  return inside;
}

/**
 * What to leave out, in the scene's metres from `origin`: the outlines of whole
 * buildings, modelled or gone, as fronts/public.json has them, parts of others,
 * and where there's one that never was.
 */
export async function modelled([east, north], civic = CIVIC) {
  const sites = JSON.parse(
    await readFile(import.meta.dirname + "/fronts/public.json", "utf8")
  );

  const whole = new Set([
    ...DEMOLISHED,
    ...civic.flatMap(({ osm, instead, joined }) =>
      instead === "building" && !joined ? [osm] : []
    ),
  ]);

  return {
    rings: sites.flatMap(({ osm, ring }) =>
      whole.has(osm) ? [ring.map(([e, n]) => [e - east, north - n])] : []
    ),
    parts: [...civic, ...MONUMENTS, ...UMBRELLAS, ...CLEARED].flatMap(
      ({ site: [e, n, h], gone = [] }) =>
        gone.map(({ outline, high, dark = false, cut = false }) => ({
          ring: outline.map(([x, z]) => [e - east + x, north - n + z]),
          high: h * VERTICAL_SCALE + high,
          dark,
          cut,
        }))
    ),
    mistaken: MISTAKEN.map(({ outline }) =>
      outline.map(([e, n]) => [
        WATERFRONT_ORIGIN[0] + e - east,
        north - WATERFRONT_ORIGIN[1] - n,
      ])
    ),
  };
}

/** Whether any of a ring's corners is within 50 m of a tile. */
export const beside = (ring, { minX, minZ, maxX, maxZ }) =>
  ring.some(
    ([x, z]) => x > minX - 50 && x < maxX + 50 && z > minZ - 50 && z < maxZ + 50
  );

/** Where a tile's corners are, in the scene's metres. */
const placesIn = ({ minX, minZ, maxX, maxZ }) => [
  (u) => minX + (u / 65535) * (maxX - minX),
  (w) => minZ + (w / 65535) * (maxZ - minZ),
];

/** Takes the lights where `on` says so out of a tile. Whether there were any. */
function putOut(tile, on, frame) {
  const [xAt, zAt] = placesIn(frame);
  const [count, bytes] = tile.h.subarray(6, 8);

  if (!count) return false;
  const lights = new Uint16Array(count * 8);
  MeshoptDecoder.decodeVertexBuffer(
    new Uint8Array(lights.buffer),
    count,
    16,
    tile.lights.subarray(0, bytes)
  );
  const rows = [];

  for (let i = 0; i < lights.length; i += 8)
    if (!on(xAt(lights[i]), zAt(lights[i + 1])))
      rows.push(...lights.subarray(i, i + 8));

  if (rows.length === lights.length) return false;
  const left = rows.length / 8;

  const encoded = left
    ? MeshoptEncoder.encodeVertexBuffer(
        new Uint8Array(Uint16Array.from(rows).buffer),
        left,
        16
      )
    : new Uint8Array(0);

  tile.lights = new Uint8Array(Math.ceil(encoded.length / 4) * 4);
  tile.lights.set(encoded);
  tile.h = tile.h.slice();
  tile.h[6] = left;
  tile.h[7] = encoded.length;

  return true;
}

/**
 * Takes `parts` of buildings out of a tile, and the lights in the dark ones.
 * Whether there were any.
 */
export function leavePartsOut(tile, parts, frame) {
  const near = parts.filter(({ ring, cut }) => !cut && beside(ring, frame));

  if (!near.length) return false;
  const { words, index } = tile;
  const { minX, minZ, maxX, maxZ, encoding } = frame;
  const { rel, ground } = encoding;

  const inside = (v, { ring, high }) => {
    const q = 6 * v;
    const x = minX + (words[q] / 65535) * (maxX - minX);
    const z = minZ + (words[q + 1] / 65535) * (maxZ - minZ);

    const y =
      (((words[q + 4] & 8191) / 65535) * ground.range + ground.min) *
        VERTICAL_SCALE +
      (words[q + 2] / 65535) * rel.range +
      rel.min;

    return y < high + LOOSE && within(ring, x, z, LOOSE);
  };

  const kept = [];

  for (let i = 0; i < index.length; i += 3) {
    const corners = [index[i], index[i + 1], index[i + 2]];

    if (!near.some((part) => corners.every((v) => inside(v, part))))
      kept.push(...corners);
  }

  const changed = kept.length < index.length;
  tile.index = kept;
  const dark = near.filter((part) => part.dark);

  const unlit =
    dark.length > 0 &&
    putOut(
      tile,
      (x, z) => dark.some(({ ring }) => within(ring, x, z, LOOSE)),
      frame
    );

  return changed || unlit;
}

/** The part of a convex shape that `side` is over 0 on. */
const clipped = (shape, side) =>
  shape.flatMap((p, i) => {
    const q = shape[(i + 1) % shape.length];
    const [a, b] = [side(p), side(q)];
    const own = a >= 0 ? [p] : [];

    if (a * b < 0) own.push(p.map((v, k) => v + ((q[k] - v) * a) / (a - b)));

    return own;
  });

/** Twice a flat shape's area, m2. */
function areaOf([p, ...rest]) {
  const sum = [0, 0, 0];

  for (let i = 1; i < rest.length; i++) {
    const [a, b] = [rest[i - 1], rest[i]].map((q) =>
      [0, 1, 2].map((k) => q[k] - p[k])
    );

    sum[0] += a[1] * b[2] - a[2] * b[1];
    sum[1] += a[2] * b[0] - a[0] * b[2];
    sum[2] += a[0] * b[1] - a[1] * b[0];
  }

  return Math.hypot(...sum);
}

/**
 * The `parts` with walls to cut through, for one tile, or nothing if there are
 * none: under an upper floor that the council has solid down to the ground.
 * Their outlines are convex.
 */
export function cutsIn(parts, frame) {
  const { minX, minZ, maxX, maxZ, encoding } = frame;
  const { rel, ground } = encoding;

  const solids = parts
    .filter(({ cut, ring }) => cut && beside(ring, frame))
    .map(({ ring, high }) => {
      const turn = Math.sign(
        ring.reduce((sum, [x, z], i) => {
          const [u, w] = ring[(i + 1) % ring.length];

          return sum + x * w - u * z;
        }, 0)
      );

      // Each is over 0 on the inside.
      return [
        ([, y]) => high - y,
        ...ring.map(([x, z], i) => {
          const [u, w] = ring[(i + 1) % ring.length];

          return (p) => ((u - x) * (p[2] - z) - (w - z) * (p[0] - x)) * turn;
        }),
      ];
    });

  if (!solids.length) return;

  const inside = (p) =>
    solids.some((sides) => sides.every((side) => side(p) > 0));

  const groundOf = (word) =>
    (((word & 8191) / 65535) * ground.range + ground.min) * VERTICAL_SCALE;

  return {
    /** Whether a window's in what's cut away: as coversIn has it. */
    hides(a, b, { l, r, low, high }) {
      const t = (l + r) / 2 / Math.hypot(b[0] - a[0], b[1] - a[1]);

      return inside([
        a[0] + (b[0] - a[0]) * t,
        (low + high) / 2,
        a[1] + (b[1] - a[1]) * t,
      ]);
    },

    /** The panes of glass walls that are left (fronts/draw.mjs). */
    left: (glass) =>
      glass.flatMap((wall) => {
        const panes = wall.panes.filter(([l, r, sill, head]) => {
          const u = (l + r) / 2;

          return !inside([
            wall.at[0] + wall.right[0] * u,
            (sill + head) / 2,
            wall.at[1] + wall.right[1] * u,
          ]);
        });

        return panes.length ? [{ ...wall, panes }] : [];
      }),

    /**
     * Cuts a tile's walls. New corners go after all there were, so that what
     * the window file says of those still holds. Whether any was cut.
     */
    from(tile) {
      const { words, index, material } = tile;
      const made = new Map();
      const kept = [];
      let changed = false;

      for (let i = 0; i < index.length; i += 3) {
        const own = [index[i], index[i + 1], index[i + 2]];
        const [first] = own;
        const foot = groundOf(words[6 * first + 4]);

        // Where each is, and the words that go evenly from one to the next.
        const shape = own.map((v) => {
          const q = 6 * v;

          return [
            minX + (words[q] / 65535) * (maxX - minX),
            groundOf(words[q + 4]) +
              (words[q + 2] / 65535) * rel.range +
              rel.min,
            minZ + (words[q + 1] / 65535) * (maxZ - minZ),
            words[q + 3],
          ];
        });

        let pieces = [shape];

        for (const sides of solids)
          pieces = pieces.flatMap((piece) => {
            if (areaOf(sides.reduce(clipped, piece)) < 1e-4) return [piece];
            const out = [];
            let rest = piece;

            for (const side of sides) {
              const past = clipped(rest, (p) => -side(p));

              if (past.length > 2 && areaOf(past) > 1e-4) out.push(past);
              rest = clipped(rest, side);
            }

            return out;
          });

        if (pieces.length === 1 && pieces[0] === shape) {
          kept.push(...own);
          continue;
        }

        changed = true;

        for (const piece of pieces) {
          const corners = piece.map((p) => {
            const row = [
              ((p[0] - minX) / (maxX - minX)) * 65535,
              ((p[2] - minZ) / (maxZ - minZ)) * 65535,
              ((p[1] - foot - rel.min) / rel.range) * 65535,
              p[3],
            ].map((word) => Math.min(Math.max(Math.round(word), 0), 65535));

            row.push(words[6 * first + 4], words[6 * first + 5]);
            const key = [...row, material[first]].join();

            if (!made.has(key)) {
              made.set(key, words.length / 6);
              words.push(...row);
              material.push(material[first]);
            }

            return made.get(key);
          });

          for (let k = 2; k < corners.length; k++)
            kept.push(corners[0], corners[k - 1], corners[k]);
        }
      }

      tile.index = kept;

      return changed;
    },
  };
}

/**
 * Whether a window's behind something modelled, for the walls of one tile, or
 * nothing if there's no model there. A wall goes from `a` to `b`, x and z, and
 * a window on it from `l` to `r` along it and `low` to `high`.
 */
export function coversIn(frame, [east, north], civic = CIVIC) {
  const { minX, minZ, maxX, maxZ } = frame;
  const cells = new Map();
  const cell = (v) => Math.floor(v / CELL);

  for (const { site, create } of civic) {
    const [x, z] = [site[0] - east, north - site[1]];

    if (x < minX - 150 || x > maxX + 150 || z < minZ - 150 || z > maxZ + 150)
      continue;
    const { array } = create().solid.getAttribute("position");
    const y = site[2] * VERTICAL_SCALE;

    for (let i = 0; i < array.length; i += 9) {
      const corners = [0, 3, 6].map((k) => [
        array[i + k] + x,
        array[i + k + 1] + y,
        array[i + k + 2] + z,
      ]);

      const span = (k) => [
        cell(Math.min(...corners.map((p) => p[k])) - COVER),
        cell(Math.max(...corners.map((p) => p[k])) + COVER),
      ];

      const [[west, far], [top, foot]] = [span(0), span(2)];

      for (let u = west; u <= far; u++)
        for (let w = top; w <= foot; w++) {
          const key = u + "," + w;

          if (!cells.has(key)) cells.set(key, []);
          cells.get(key).push(corners);
        }
    }
  }

  if (!cells.size) return;

  return (a, b, { l, r, low, high }) => {
    const width = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [dx, dz] = [(b[0] - a[0]) / width, (b[1] - a[1]) / width];
    const near = new Set();

    for (let u = l; ; u = Math.min(r, u + CELL / 2)) {
      const key = cell(a[0] + dx * u) + "," + cell(a[1] + dz * u);
      const own = cells.get(key);

      // Nothing over that part of it.
      if (!own) return false;

      for (const corners of own) near.add(corners);

      if (u === r) break;
    }

    // Along the wall, up, and out from it.
    const front = [...near].map((corners) =>
      corners.map(([x, y, z]) => [
        (x - a[0]) * dx + (z - a[1]) * dz,
        y,
        (z - a[1]) * dx - (x - a[0]) * dz,
      ])
    );

    const over = (u, y) =>
      front.some(([p, q, s]) => {
        const area =
          (q[0] - p[0]) * (s[1] - p[1]) - (s[0] - p[0]) * (q[1] - p[1]);

        if (Math.abs(area) < 1e-9) return false;

        const t =
          ((u - p[0]) * (s[1] - p[1]) - (s[0] - p[0]) * (y - p[1])) / area;

        const w =
          ((q[0] - p[0]) * (y - p[1]) - (u - p[0]) * (q[1] - p[1])) / area;

        if (t < 0 || w < 0 || t + w > 1) return false;
        const out = p[2] + t * (q[2] - p[2]) + w * (s[2] - p[2]);

        return out > 0 && out < COVER;
      });

    const places = [0.06, 0.28, 0.5, 0.72, 0.94];

    return places.every((t) =>
      places.every((k) => over(l + (r - l) * t, low + (high - low) * k))
    );
  };
}

/** Corners this near each other are the same one, m. */
const SAME = 0.25;

/**
 * Takes what's mostly on `rings` out of a tile, with the lights there: each
 * piece of a building that's joined up, so that nothing's cut from a house
 * that's only partly there. Whether there were any.
 */
export function leaveMistaken(tile, rings, frame) {
  const near = rings.filter((ring) => beside(ring, frame));

  if (!near.length) return false;
  const { words, index } = tile;
  const [xAt, zAt] = placesIn(frame);
  const on = (x, z) => near.some((ring) => within(ring, x, z));
  const count = index.length / 3;
  const piece = Array.from({ length: count }, (_, t) => t);

  const first = (t) => {
    while (piece[t] !== t) t = piece[t] = piece[piece[t]];

    return t;
  };

  const corners = new Map();
  const there = new Uint8Array(count);

  for (let t = 0; t < count; t++) {
    const name = blockOf(nameOf(words, index[3 * t]));
    let [east, south] = [0, 0];

    for (const v of index.slice(3 * t, 3 * t + 3)) {
      const [x, z] = [xAt(words[6 * v]), zAt(words[6 * v + 1])];
      const key = [name, Math.round(x / SAME), Math.round(z / SAME)].join();
      const other = corners.get(key);
      east += x / 3;
      south += z / 3;

      if (other === undefined) corners.set(key, t);
      else piece[first(t)] = first(other);
    }

    there[t] = on(east, south) ? 1 : 0;
  }

  const all = new Uint32Array(count);
  const inside = new Uint32Array(count);

  for (let t = 0; t < count; t++) {
    all[first(t)]++;
    inside[first(t)] += there[t];
  }

  const kept = [];

  for (let t = 0; t < count; t++)
    if (inside[first(t)] <= all[first(t)] * SHARE)
      kept.push(index[3 * t], index[3 * t + 1], index[3 * t + 2]);

  const changed = kept.length < index.length;
  tile.index = kept;

  return putOut(tile, on, frame) || changed;
}

/** A building's name, by as much as a tower's walls keep of its seed. */
export const blockOf = (name) =>
  Math.floor(name / 65536) * 1024 + (name & 1023);

/**
 * A tile's triangles, for sharesOn to look through as often as it's asked: the
 * middle of each, how much roof it is, m2, and which of `names` it's part of,
 * the blocks as blockOf has them, with `all` that each has.
 */
export function trianglesOf({ words, index }, frame) {
  const [xAt, zAt] = placesIn(frame);
  const count = index.length / 3;
  const x = new Float64Array(count);
  const z = new Float64Array(count);
  const roof = new Float64Array(count);
  const block = new Uint32Array(count);
  const known = new Map();
  const all = [];

  for (let t = 0; t < count; t++) {
    const [a, b, c] = [index[3 * t], index[3 * t + 1], index[3 * t + 2]];

    const [ax, bx, cx] = [
      xAt(words[6 * a]),
      xAt(words[6 * b]),
      xAt(words[6 * c]),
    ];

    const [az, bz, cz] = [
      zAt(words[6 * a + 1]),
      zAt(words[6 * b + 1]),
      zAt(words[6 * c + 1]),
    ];

    x[t] = (ax + bx + cx) / 3;
    z[t] = (az + bz + cz) / 3;
    roof[t] = Math.max((bz - az) * (cx - ax) - (bx - ax) * (cz - az), 0) / 2;
    const name = blockOf(nameOf(words, a));
    let own = known.get(name);

    if (own === undefined) {
      own = all.length;
      known.set(name, own);
      all.push(0);
    }

    block[t] = own;
    all[own]++;
  }

  return { x, z, roof, block, names: [...known.keys()], all };
}

/**
 * The blocks in a tile with anything on `rings`, each as blockOf has it: what
 * share of it is, and how much roof it has there, m2. `triangles` are the
 * tile's, if there's more than one of these to ask of it.
 */
export function sharesOn(tile, rings, frame, triangles) {
  const near = rings.filter((ring) => beside(ring, frame));

  if (!near.length) return new Map();

  const { x, z, roof, block, names, all } =
    triangles ?? trianglesOf(tile, frame);

  const count = x.length;
  const there = new Uint8Array(count);

  for (const ring of near) {
    const [west, north, east, south] = boxOf(ring);
    const reach = AROUND + SURE;

    const [w, n, e, s] = [
      west - reach,
      north - reach,
      east + reach,
      south + reach,
    ];

    // Turned down here first, before it's a call for every triangle.
    for (let t = 0; t < count; t++)
      if (
        x[t] >= w &&
        x[t] <= e &&
        z[t] >= n &&
        z[t] <= s &&
        !there[t] &&
        within(ring, x[t], z[t])
      )
        there[t] = 1;
  }

  const on = new Uint32Array(names.length);
  const area = new Float64Array(names.length);

  for (let t = 0; t < count; t++)
    if (there[t]) {
      on[block[t]]++;
      area[block[t]] += roof[t];
    }

  return new Map(
    names.flatMap((name, i) =>
      on[i] ? [[name, { share: on[i] / all[i], roof: area[i] }]] : []
    )
  );
}

/** Those that are mostly there. */
export const blocksOn = (tile, rings, frame, triangles) =>
  new Set(
    [...sharesOn(tile, rings, frame, triangles)].flatMap(([name, { share }]) =>
      share > SHARE ? [name] : []
    )
  );

/**
 * Takes the blocks that stand on `rings` out of a tile, with their lights.
 * Whether there were any.
 */
export function leaveOut(tile, rings, frame) {
  const { words, index } = tile;
  const near = rings.filter((ring) => beside(ring, frame));

  if (!near.length) return false;
  const on = (x, z) => near.some((ring) => within(ring, x, z));
  const gone = blocksOn(tile, near, frame);
  let changed = false;

  if (gone.size) {
    const kept = [];

    for (let i = 0; i < index.length; i += 3)
      if (!gone.has(blockOf(nameOf(words, index[i]))))
        kept.push(index[i], index[i + 1], index[i + 2]);
    tile.index = kept;
    changed = true;
  }

  return putOut(tile, on, frame) || changed;
}
