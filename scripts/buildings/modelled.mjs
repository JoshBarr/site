// What the scene has models of, made by hand (../cities/wellington/civic, and
// monuments beside it), and what the tiles leave out to make way for them:
// whole buildings, parts of others that aren't there in life, and windows with
// a modelled wall over them.
import { readFile } from "node:fs/promises";
import { createJiti } from "jiti";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";
import { nameOf } from "./fronts/large.mjs";

const load = createJiti(import.meta.url);

const { VERTICAL_SCALE } = load("../../src/components/scene/terrain/scale.ts");

export const { CIVIC } = load("../cities/wellington/civic/index.ts");

const { MONUMENTS } = load("../cities/wellington/monuments/index.ts");

const { CLEARED, UMBRELLAS } = load("../cities/wellington/umbrellas/index.ts");

/** Buildings in fronts/public.json pulled down since the survey. */
const DEMOLISHED = [
  // St Giles in Kilbirnie, for apartments, by the aerial photos of 2025.
  560422050,
];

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

function within(ring, x, z, around = AROUND) {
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
 * buildings, modelled or gone, as fronts/public.json has them, and parts of
 * others.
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
        gone.map(({ outline, high, dark = false }) => ({
          ring: outline.map(([x, z]) => [e - east + x, north - n + z]),
          high: h * VERTICAL_SCALE + high,
          dark,
        }))
    ),
  };
}

/** Whether any of a ring's corners is within 50 m of a tile. */
const beside = (ring, { minX, minZ, maxX, maxZ }) =>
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
  const near = parts.filter(({ ring }) => beside(ring, frame));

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

/** A building's name, by as much as a tower's walls keep of its seed. */
export const blockOf = (name) =>
  Math.floor(name / 65536) * 1024 + (name & 1023);

/**
 * The blocks in a tile with anything on `rings`, each as blockOf has it: what
 * share of it is, and how much roof it has there, m2.
 */
export function sharesOn({ words, index }, rings, frame) {
  const [xAt, zAt] = placesIn(frame);
  const near = rings.filter((ring) => beside(ring, frame));
  const blocks = new Map();

  if (!near.length) return blocks;

  for (let i = 0; i < index.length; i += 3) {
    const corners = [index[i], index[i + 1], index[i + 2]];
    const xs = corners.map((v) => xAt(words[6 * v]));
    const zs = corners.map((v) => zAt(words[6 * v + 1]));
    const [x, z] = [xs, zs].map(([a, b, c]) => (a + b + c) / 3);
    const name = blockOf(nameOf(words, index[i]));
    const block = blocks.get(name) ?? { all: 0, on: 0, roof: 0 };
    block.all++;

    if (near.some((ring) => within(ring, x, z))) {
      block.on++;

      block.roof +=
        Math.max(
          (zs[1] - zs[0]) * (xs[2] - xs[0]) - (xs[1] - xs[0]) * (zs[2] - zs[0]),
          0
        ) / 2;
    }

    blocks.set(name, block);
  }

  return new Map(
    [...blocks].flatMap(([name, { all, on, roof }]) =>
      on ? [[name, { share: on / all, roof }]] : []
    )
  );
}

/** Those that are mostly there. */
export const blocksOn = (tile, rings, frame) =>
  new Set(
    [...sharesOn(tile, rings, frame)].flatMap(([name, { share }]) =>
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
