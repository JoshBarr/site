// Trial (?realfronts): the city with the windows, doors, garages and verandahs
// its own walls have, read off the council's wall photos.
//
//   node scripts/buildings/fronts/bake.mjs
//
// find.py writes the openings, metres along each wall and scene heights, one
// file a block of blocks.json, in .cache/fronts. Copies those published level
// 7 tiles to public/buildings-newtown with the walls redrawn: run it after any
// building bake. The openings go to the walls standing where they were read
// (place.mjs).
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { brotliDecompressSync } from "node:zlib";
import { createHash } from "node:crypto";
import { createJiti } from "jiti";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";
import { wallPairs } from "../window_study.mjs";
import { encodeWindows } from "../window_tiles.mjs";
import { hung, placed } from "./place.mjs";

const load = createJiti(import.meta.url);
const scene = "../../../src/components/scene/";
const { MAGIC, ABOVE_GROUND } = load(scene + "buildings/decode.ts");

const { decodeWindows, faceLookup } = load(scene + "buildings/windowLayout.ts");

const { VERTICAL_SCALE } = load(scene + "terrain/scale.ts");
const { TRIM_ROWS } = load(scene + "buildings/seed.ts");

const SRC = "public/buildings-baked";
const OUT = "public/buildings-newtown";

/** How far back a verandah's wall is, and a garage's door, m. */
const VERANDAH = 1.35;
const GARAGE = 0.16;
const POST = 0.12;

/** A porch this narrow is a recessed front door, m. */
const DOORWAY = 1.7;

/** With its floor over this, it isn't at ground level (find.py's STEP), m. */
const STEP = 1.6;
const BEAM = 0.2;

/** Openings on a wall, as windowLayout.ts allows. */
const MOST = 192;

/** Smooth plaster, for floors and garage doors (seed.ts CLADDING). */
const SMOOTH = 2 << 8;

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);

const manifest = JSON.parse(await readFile(SRC + "/manifest.json", "utf8"));
const { rel, ground } = manifest.encoding;
const rows = manifest.levels.find((l) => l.level === 7).tiles;

const pad = (n) => Math.ceil(n / 4) * 4;

const read = async (file) =>
  new Uint8Array(brotliDecompressSync(await readFile(file))).buffer;

const fingerprint = (bytes) =>
  createHash("sha1").update(bytes).digest().readUInt32BE();

/** A tile's own words: six a vertex, its material's, and the rest. */
function unpack(buffer) {
  const h = new Uint32Array(buffer, 0, 9);
  const [magic, count, indices, format, vertexBytes, indexBytes] = h;

  if (magic !== MAGIC) throw Error("Expected BLD4");
  const compact = (format & 256) !== 0;
  const words = new Uint16Array(count * 6);
  const encoded = compact ? vertexBytes - count : vertexBytes;
  MeshoptDecoder.decodeVertexBuffer(
    new Uint8Array(words.buffer),
    count,
    12,
    new Uint8Array(buffer, 36, encoded)
  );

  // As decode.ts restores them.
  if (compact) {
    const fixes = new Uint8Array(buffer, 36 + encoded, count);

    for (let i = 0; i < words.length; i += 6) {
      let bits = fixes[i / 6];

      for (let j = i; j < i + 3; j++) {
        words[j] = Math.min(65535, words[j] * 4 + ((bits << 30) >> 30));
        bits >>= 2;
      }

      if (!(words[i + 4] & 8192) && words[i + 4] >>> 14 < 2)
        words[i + 3] = Math.min(65535, words[i + 3] * 16);
    }
  }

  const wide = (format & 255) === 4;
  const index = wide ? new Uint32Array(indices) : new Uint16Array(indices);
  const at = 36 + pad(vertexBytes);
  MeshoptDecoder.decodeIndexBuffer(
    new Uint8Array(index.buffer),
    indices,
    format & 255,
    new Uint8Array(buffer, at, indexBytes)
  );

  const lights = new Uint8Array(buffer, at + pad(indexBytes), pad(h[7]));
  const runs = new Uint16Array(buffer, at + pad(indexBytes) + pad(h[7]));
  const material = [];

  for (let i = 0; i < runs.length; i += 2)
    for (let k = 0; k < runs[i]; k++) material.push(runs[i + 1]);

  return { h, words: [...words], index: [...index], lights, material };
}

function repack({ h, words, index, lights, material }) {
  const count = words.length / 6;

  const vertices = MeshoptEncoder.encodeVertexBuffer(
    new Uint8Array(Uint16Array.from(words).buffer),
    count,
    12
  );

  const size = count > 65535 ? 4 : 2;
  const typed = size === 4 ? Uint32Array.from(index) : Uint16Array.from(index);

  const faces = MeshoptEncoder.encodeIndexBuffer(
    new Uint8Array(typed.buffer),
    index.length,
    size
  );

  const runs = [];

  for (const word of material) {
    const last = runs.length - 2;

    if (runs[last + 1] === word && runs[last] < 65535) runs[last]++;
    else runs.push(1, word);
  }

  const a = 36 + pad(vertices.length);
  const b = a + pad(faces.length);
  const c = b + lights.length;
  const out = new ArrayBuffer(c + runs.length * 2);
  new Uint32Array(out, 0, 9).set([
    MAGIC,
    count,
    index.length,
    size,
    vertices.length,
    faces.length,
    h[6],
    h[7],
    h[8],
  ]);
  new Uint8Array(out, 36).set(vertices);
  new Uint8Array(out, a).set(faces);
  new Uint8Array(out, b).set(lights);
  new Uint16Array(out, c).set(runs);

  return new Uint8Array(out);
}

/** The window file can't name a corner past these. */
const NAMED = 65536;

/**
 * Leaves out the corners of walls since redrawn: every other's new number.
 * With more left than the window file can name, those it names come first.
 */
function dropUnused(tile, records) {
  const used = new Uint8Array(tile.words.length / 6);

  for (const v of tile.index) used[v] = 1;

  for (const { corners } of records) for (const v of corners) used[v] = 2;
  const kept = [...used.keys()].filter((v) => used[v]);

  if (kept.length > NAMED) kept.sort((v, w) => used[w] - used[v] || v - w);
  const renamed = new Uint32Array(used.length);

  for (const [i, v] of kept.entries()) renamed[v] = i;
  const { words, material } = tile;
  tile.words = kept.flatMap((v) => words.slice(6 * v, 6 * v + 6));
  tile.material = kept.map((v) => material[v]);
  tile.index = tile.index.map((v) => renamed[v]);

  return renamed;
}

const mix = (a, b, t) => a + (b - a) * t;

/** What's left of the spans `[from, to]` after cutting out `holes`. */
function between(from, to, holes) {
  const left = [];
  let at = from;

  for (const [l, r] of holes) {
    if (l > at) left.push([at, l]);
    at = Math.max(at, r);
  }

  if (at < to) left.push([at, to]);

  return left;
}

/** What keeps you on a verandah that's up off the ground. */
function parapet(l, r, floor, quad, code) {
  const h = floor + 0.9;
  const d = -0.08;
  quad(
    [
      [l, floor, 0],
      [r, floor, 0],
      [r, h, 0],
      [l, h, 0],
    ],
    code
  );
  quad(
    [
      [l, h, 0],
      [r, h, 0],
      [r, h, d],
      [l, h, d],
    ],
    code
  );
  quad(
    [
      [r, floor, d],
      [l, floor, d],
      [l, h, d],
      [r, h, d],
    ],
    code
  );
}

const tally = {
  windows: 0,
  doors: 0,
  garages: 0,
  verandahs: 0,
  walls: 0,
  cut: 0,
  hung: 0,
  read: 0,
};

async function bake(row, readings) {
  const [x, y, minX, minZ, maxX, maxZ] = row;
  const key = `7/${x}/${y}`;
  const tile = unpack(await read(`${SRC}/${key}.bin`));
  const { words, index, material } = tile;
  const layout = await decodeWindows(await read(`${SRC}/${key}.win`), row[13]);
  const { walls, boxes, starts } = layout;

  const point = (v) => {
    const q = v * 6;

    return [
      minX + (words[q] / 65535) * (maxX - minX),
      (((words[q + 4] & 8191) / 65535) * ground.range + ground.min) *
        VERTICAL_SCALE +
        (words[q + 2] / 65535) * rel.range +
        rel.min,
      minZ + (words[q + 1] / 65535) * (maxZ - minZ),
    ];
  };

  const find = faceLookup(index, words.length / 6);
  const gone = new Set();
  const records = new Map();

  // Every wall there was, by its corners and by where it stands.
  const cornersOf = (i) => walls.slice(6 * i, 6 * i + 4);
  const styles = new Map();

  const houseOf = (v) => words[6 * v + 4] * 65536 + words[6 * v + 5];

  const placeOf = (a, b) =>
    [
      houseOf(a),
      words[6 * a],
      words[6 * a + 1],
      words[6 * b],
      words[6 * b + 1],
    ].join();

  const byPlace = new Map();

  for (let i = 0; i < starts.length; i++) {
    const corners = cornersOf(i);
    const id = corners.join();
    const n = walls[6 * i + 4];
    const panes = boxes.slice(4 * starts[i], 4 * (starts[i] + n));
    records.set(id, { corners, panes });
    const place = placeOf(corners[0], corners[1]);
    byPlace.set(place, [...(byPlace.get(place) ?? []), corners]);

    for (let k = 0; k < panes.length; k += 4)
      if (panes[k + 2] >>> 13)
        styles.set(houseOf(corners[0]), panes[k + 3] >>> 13);
  }

  // And every wall quad, laid out or not, by its first triangle.
  const quads = new Map();
  const quadPairs = new Map();

  {
    const flat = new Float64Array(words.length / 2);

    for (let i = 0; i < words.length / 6; i++) {
      const [X, Y, Z] = point(i);
      flat.set([X, -Z, Y], 3 * i);
    }

    for (const { corners, faces } of wallPairs({
      positions: flat,
      triangles: [...index],
    })) {
      quads.set(faces[0], corners);
      quadPairs.set(faces[0], faces[1]);
    }
  }

  const standing = [...quads.values()].map((corners) => {
    const [A, B, foot] = corners.slice(0, 3).map(point);
    const width = Math.hypot(B[0] - A[0], B[2] - A[2]);

    return {
      corners,
      a: [A[0], A[2]],
      b: [B[0], B[2]],
      low: foot[1],
      roof: (u) => mix(A[1], B[1], u / width),
    };
  });

  const { found: fronts, hung: seen } = hung(readings, standing);
  tally.hung += seen;
  tally.read += readings.reduce((sum, { items }) => sum + items.length, 0);

  /** What draws on the plane of a wall, in metres along it from its left. */
  function drawOn(corners) {
    const [a, b, footA] = corners;
    const A = point(a);
    const B = point(b);
    const foot = point(footA)[1];
    const width = Math.hypot(B[0] - A[0], B[2] - A[2]);
    const right = [(B[0] - A[0]) / width, (B[2] - A[2]) / width];
    const roof = (u) => mix(A[1], B[1], u / width);
    const word = material[a];
    const plain = word & ~255;

    const drop = (u) =>
      mix(
        words[6 * a + 3],
        words[6 * b + 3],
        Math.min(1, Math.max(0, u / width))
      );

    // The ground the wall stands in, by its height above it.
    const grade = (u) => {
      const under = (v) =>
        point(v)[1] -
        ((words[6 * v + 2] / 65535) * rel.range +
          rel.min -
          ((words[6 * v + 3] / 65535) * rel.range + rel.min) * VERTICAL_SCALE);

      return mix(under(a), under(b), u / width);
    };

    /** A vertex `u` along the wall, `h` up and `d` out from it. */
    const vertex = (u, h, d, code) => {
      const X = A[0] + right[0] * u - right[1] * d;
      const Z = A[2] + right[1] * u + right[0] * d;
      const base = A[1] - ((words[6 * a + 2] / 65535) * rel.range + rel.min);
      const q = (v) => Math.min(65535, Math.max(0, Math.round(v)));
      words.push(
        q(((X - minX) / (maxX - minX)) * 65535),
        q(((Z - minZ) / (maxZ - minZ)) * 65535),
        q(((h - base - rel.min) / rel.range) * 65535),
        q(drop(u)),
        words[6 * a + 4],
        words[6 * a + 5]
      );
      material.push(code);

      return words.length / 6 - 1;
    };

    /** Four corners, counterclockwise from in front. */
    const quad = (points, code) => {
      const v = points.map(([u, h, d]) => vertex(u, h, d, code));
      index.push(v[0], v[1], v[2], v[0], v[2], v[3]);

      return v;
    };

    /** A block standing `out` of the plane `d`, with no back or ends. */
    const block = (l, r, s, h, d, out, code) => {
      const f = d + out;
      quad(
        [
          [l, s, f],
          [r, s, f],
          [r, h, f],
          [l, h, f],
        ],
        code
      );
      quad(
        [
          [l, s, d],
          [l, s, f],
          [l, h, f],
          [l, h, d],
        ],
        code
      );
      quad(
        [
          [r, s, f],
          [r, s, d],
          [r, h, d],
          [r, h, f],
        ],
        code
      );
    };

    /**
     * A piece of wall from `s` to the roof or `h`, with openings in it. With
     * `own` it's there already, and only needs them.
     */
    const piece = (l, r, s, h, d, holes, own) => {
      if (r - l < 0.03) return;
      const top = (u) => (h === undefined ? roof(u) : h);

      if (Math.min(top(l), top(r)) - s < 0.03) return;

      const drawn = () => {
        const [fl, fr, tr, tl] = quad(
          [
            [l, s, d],
            [r, s, d],
            [r, top(r), d],
            [l, top(l), d],
          ],
          plain
        );

        return [tl, tr, fl, fr];
      };

      const [tl, tr, fl, fr] = own ?? drawn();

      const panes = [];
      const placed = [];

      for (const o of holes.toSorted((p, q) => p.left - q.left)) {
        const from = Math.max(o.left, l + 0.06);
        const to = Math.min(o.right, r - 0.06);
        let high = Math.min(o.head, top(from) - 0.1, top(to) - 0.1);
        const land = Math.max(grade(from), grade(to), s);
        let low = Math.max(o.sill, land + 0.06);

        // A door comes down to its step.
        if (o.kind === "d" && low - land < 1.2) {
          low = land + 0.06;
          high = Math.min(high, low + 2.2);
        }

        if (to - from < 0.3 || high - low < 0.35 || high - s > 81) continue;

        if (
          placed.some(
            (p) =>
              from < p[1] + 0.05 &&
              to > p[0] - 0.05 &&
              low < p[3] + 0.05 &&
              high > p[2] - 0.05
          )
        )
          continue;

        if (placed.length === MOST) break;
        placed.push([from, to, low, high]);
        const shape = (to - from) / (high - low);
        const lights = shape < 0.8 ? 1 : shape < 1.45 ? 2 : 3;

        const bar =
          lights === 1 && !styles.get(houseOf(a))
            ? 1
            : (styles.get(houseOf(a)) ?? 0);

        const door = o.kind === "d";
        tally[door ? "doors" : "windows"]++;
        panes.push(
          Math.round((65535 * (from - l)) / (r - l)),
          Math.round((65535 * (to - l)) / (r - l)),
          Math.round(100 * (low - s)) | ((door ? 0 : lights) << 13),
          Math.round(100 * (high - s)) | ((door ? 0 : bar) << 13)
        );
      }

      if (panes.length)
        records.set([tl, tr, fl, fr].join(), {
          corners: [tl, tr, fl, fr],
          panes,
        });
    };

    return {
      a,
      b,
      A,
      foot,
      width,
      right,
      roof,
      word,
      plain,
      grade,
      quad,
      block,
      piece,
    };
  }

  // Verandahs first: they can cut into the walls behind.
  const order = fronts.toSorted(
    (p, q) =>
      q.items.some((o) => o.kind === "v") - p.items.some((o) => o.kind === "v")
  );

  for (const { corners, items } of order) {
    const id = corners.join();
    const faces = find(...corners);

    if (faces.length !== 2 || gone.has(faces[0])) continue;
    const wall = drawOn(corners);
    const { a, b, A, foot, width, right, roof, word, plain, grade } = wall;
    const { quad, block, piece } = wall;

    tally.walls++;
    const had = records.get(id)?.panes.length;

    // Anything else standing in the same place would fill the recess.
    for (const other of byPlace.get(placeOf(a, b)) ?? []) {
      for (const f of find(...other)) gone.add(f);
      records.delete(other.join());
    }

    for (const f of faces) gone.add(f);
    records.delete(id);

    const recesses = items
      .filter((o) => o.kind === "v" || o.kind === "g")
      .map((o) => {
        const porch = o.kind === "v";
        const edge = porch ? 0.45 : 0.1;
        const left = o.left < edge ? 0 : o.left;
        const r = o.right > width - edge ? width : o.right;
        const land = Math.max(grade(left), grade(r), foot);

        // Over a basement or a bank it stands clear of the ground.
        const up = porch && o.sill - land > STEP;

        const floor = up
          ? Math.min(o.sill, o.head - 2.05)
          : land + (porch ? 0.14 : 0.02);

        const head = Math.min(
          Math.max(o.head, floor + 2.05),
          Math.min(roof(left), roof(r)) - BEAM
        );

        return { ...o, porch, up, left, right: r, floor, head };
      })
      .filter((o) => o.head - o.floor > 1.5 && o.right - o.left > 0.8)
      .sort((p, q) => p.up - q.up || p.left - q.left)
      // One above another: the lower.
      .filter(
        (o, i, all) =>
          !all.slice(0, i).some((p) => p.left < o.right && o.left < p.right)
      )
      .sort((p, q) => p.left - q.left);

    /** Takes a wall from `p` to `q` out of verandah `v`, up to its roof. */
    const cutBelow = (v, i, corners, p, q) => {
      let [t0, t1] = [0, 1];

      for (const [from, to, low, high] of [
        [p.u, q.u, v.left, v.right],
        [p.d, q.d, 0.03, VERANDAH + 0.05],
      ]) {
        if (Math.abs(to - from) < 1e-3) {
          if (from < low || from > high) return;
          continue;
        }

        const ends = [(low - from) / (to - from), (high - from) / (to - from)];
        t0 = Math.max(t0, Math.min(...ends));
        t1 = Math.min(t1, Math.max(...ends));
      }

      const other = drawOn(corners);

      if ((t1 - t0) * other.width < 0.02) return;
      const l = t0 * other.width < 0.15 ? 0 : t0 * other.width;
      const r = (1 - t1) * other.width < 0.15 ? other.width : t1 * other.width;
      const key = corners.join();
      const { panes = [] } = records.get(key) ?? {};
      const holes = [];

      for (let k = 0; k < panes.length; k += 4)
        holes.push({
          kind: panes[k + 2] >>> 13 ? "w" : "d",
          left: (panes[k] * other.width) / 65535,
          right: (panes[k + 1] * other.width) / 65535,
          sill: other.foot + (panes[k + 2] & 8191) / 100,
          head: other.foot + (panes[k + 3] & 8191) / 100,
        });
      records.delete(key);
      gone.add(i);
      gone.add(quadPairs.get(i));
      tally.cut++;

      const among = (from, to) =>
        holes.filter(
          (o) => (o.left + o.right) / 2 > from && (o.left + o.right) / 2 < to
        );

      const over = v.head + 0.05;

      if (v.up) other.piece(l, r, other.foot, v.floor - 0.05, 0, among(l, r));
      other.piece(0, l, other.foot, undefined, 0, among(0, l));
      other.piece(
        l,
        r,
        over,
        undefined,
        0,
        among(l, r).filter((o) => o.sill > over)
      );
      other.piece(
        r,
        other.width,
        other.foot,
        undefined,
        0,
        among(r, other.width)
      );
    };

    /**
     * The house's own front wall is often there already, under the roof
     * behind: back to that, where it's across most of the verandah. What
     * walls there are in the way were never to be seen, and are cut off.
     */
    const depthOf = (v) => {
      let deep = VERANDAH;
      const crossing = [];

      for (const [i, corners] of quads) {
        if (gone.has(i) || houseOf(corners[0]) !== houseOf(a)) continue;

        const [p, q] = corners.slice(0, 2).map((c) => {
          const [X, Y, Z] = point(c);
          const [dx, dz] = [X - A[0], Z - A[2]];

          return {
            u: dx * right[0] + dz * right[1],
            d: dx * right[1] - dz * right[0],
            y: Y,
          };
        });

        const from = Math.max(Math.min(p.u, q.u), v.left);
        const to = Math.min(Math.max(p.u, q.u), v.right);
        const near = Math.min(p.d, q.d);
        const far = Math.max(p.d, q.d);

        if (far < 0.03 || near > VERANDAH || to < from) continue;

        if (
          near > 0.6 &&
          far - near < 0.1 &&
          to - from > 0.8 * (v.right - v.left)
        )
          deep = Math.min(deep, near - 0.03);

        crossing.push([i, corners, p, q]);
      }

      for (const [i, corners, p, q] of crossing) cutBelow(v, i, corners, p, q);

      return deep;
    };

    const inside = (o, v) =>
      (o.left + o.right) / 2 > v.left &&
      (o.left + o.right) / 2 < v.right &&
      (o.sill + o.head) / 2 < v.head &&
      (!v.up || (o.sill + o.head) / 2 > v.floor);

    const openings = items.filter((o) => o.kind === "w" || o.kind === "d");

    const outer = openings.filter((o) => !recesses.some((v) => inside(o, v)));

    // Nothing to cut out: the wall can stay, and only its windows change. A
    // tile has room for so many corners (see dropUnused). A blank one is drawn
    // afresh, or the shader would put a grid of windows on it.
    if (
      had &&
      !recesses.length &&
      Math.abs(point(corners[3])[1] - foot) < 0.02
    ) {
      piece(0, width, foot, undefined, 0, outer, corners);

      if (records.has(id)) {
        for (const f of faces) gone.delete(f);
        continue;
      }
    }

    for (const [l, r] of between(
      0,
      width,
      recesses.map((v) => [v.left, v.right])
    ))
      piece(
        l,
        r,
        foot,
        undefined,
        0,
        outer.filter(
          (o) => (o.left + o.right) / 2 > l && (o.left + o.right) / 2 < r
        )
      );

    for (const v of recesses) {
      const { left: l, right: r, floor, head, porch } = v;
      const deep = porch ? depthOf(v) : GARAGE;
      const smooth = (word & ~(255 | 768)) | SMOOTH;
      const trim = (word & ~255) | TRIM_ROWS;

      const along = outer.filter(
        (o) => (o.left + o.right) / 2 > l && (o.left + o.right) / 2 < r
      );

      piece(l, r, foot, floor, 0, v.up ? along : []);
      piece(l, r, head, undefined, 0, along);

      if (v.up && r - l > DOORWAY) parapet(l, r, floor, quad, smooth);
      quad(
        [
          [l, floor, 0],
          [r, floor, 0],
          [r, floor, -deep],
          [l, floor, -deep],
        ],
        smooth
      );
      quad(
        [
          [l, head, -deep],
          [r, head, -deep],
          [r, head, 0],
          [l, head, 0],
        ],
        smooth
      );
      quad(
        [
          [l, floor, 0],
          [l, floor, -deep],
          [l, head, -deep],
          [l, head, 0],
        ],
        plain
      );
      quad(
        [
          [r, floor, -deep],
          [r, floor, 0],
          [r, head, 0],
          [r, head, -deep],
        ],
        plain
      );

      if (!porch) {
        // A sectional door: four panels, each a little proud of its joint.
        const step = (head - floor) / 4;
        quad(
          [
            [l, floor, -deep],
            [r, floor, -deep],
            [r, head, -deep],
            [l, head, -deep],
          ],
          smooth
        );

        for (let k = 0; k < 4; k++) {
          const s = floor + k * step + 0.02;
          const h = floor + (k + 1) * step - 0.02;
          const f = 0.03 - deep;
          quad(
            [
              [l, s, f],
              [r, s, f],
              [r, h, f],
              [l, h, f],
            ],
            smooth
          );
          quad(
            [
              [l, h, f],
              [r, h, f],
              [r, h, -deep],
              [l, h, -deep],
            ],
            smooth
          );
        }

        tally.garages++;
        continue;
      }

      tally.verandahs++;
      let behind = openings.filter((o) => inside(o, v));

      // The photo's too dark or too leafy to say: a door and a window.
      if (!behind.length) {
        const w = r - l;
        const door = w < 2 ? (l + r) / 2 : l + Math.min(0.9, w * 0.25);
        behind = [
          {
            kind: "d",
            left: door - 0.45,
            right: door + 0.45,
            sill: floor,
            head: floor + 2.05,
          },
        ];

        if (w > 2.8)
          behind.push({
            kind: "w",
            left: door + 0.9,
            right: Math.min(r - 0.35, door + 2.6),
            sill: floor + 0.8,
            head: floor + 2.05,
          });
      }

      piece(l, r, floor, head, -deep, behind);

      // A front door set back between two walls has none.
      if (r - l < DOORWAY && l > 0 && r < width) continue;

      // Posts at both ends and those between, set just in from the edge.
      for (let k = 0; k <= v.posts + 1; k++) {
        const u = mix(l + 0.02, r - POST - 0.02, k / (v.posts + 1));
        block(u, u + POST, floor, head, -POST - 0.02, POST, trim);
        quad(
          [
            [u + POST, floor, -POST - 0.02],
            [u, floor, -POST - 0.02],
            [u, head, -POST - 0.02],
            [u + POST, head, -POST - 0.02],
          ],
          trim
        );
      }
    }
  }

  tile.index = index.filter((_, i) => !gone.has(i - (i % 3)));
  const renamed = dropUnused(tile, records.values());
  const count = tile.words.length / 6;

  const shell = repack(tile);
  const hash = fingerprint(shell);
  const kept = [...records.values()];

  // Its wall would be left blank.
  if (kept.some(({ corners }) => corners.some((v) => renamed[v] >= NAMED)))
    throw Error(`${key} lays out more walls than the window file can name`);

  const windows = encodeWindows(kept, renamed, hash);

  const entry = [...row];
  entry[9] = tile.index.length / 3;
  entry[10] = shell.byteLength;
  entry[13] = hash;
  entry[14] = fingerprint(windows);
  console.log(key, count, "vertices,", row[9], "→", entry[9], "triangles");

  return { entry, key, shell, windows };
}

const here = "scripts/buildings/fronts/";
const blocks = JSON.parse(await readFile(here + "blocks.json", "utf8"));

const all = [];

for (const block of Object.keys(blocks)) all.push(...(await placed(block)));

// A wall on the edge of two suburbs can be in both.
const fronts = [
  ...new Map(
    all
      .toReversed()
      .map((wall) => [[wall.tile, wall.a, wall.b, wall.low].join("/"), wall])
  ).values(),
].reverse();

const tiles = [];

for (const [key, group] of Object.entries(
  Object.groupBy(fronts, ({ tile }) => tile)
)) {
  const row = rows.find(([x, y]) => `${x}/${y}` === key);

  if (row) tiles.push(await bake(row, group));
}

// All together at the end, or a bake that fails leaves tiles that don't match.
for (const { key, shell, windows } of tiles) {
  await mkdir(dirname(`${OUT}/${key}`), { recursive: true });
  await writeFile(`${OUT}/${key}.bin`, shell);
  await writeFile(`${OUT}/${key}.win`, windows);
}

await writeFile(
  OUT + "/tiles.json",
  JSON.stringify(tiles.map(({ entry }) => entry))
);

console.log(tally, "ground at", ABOVE_GROUND.min);
