// The windows, doors, garages and verandahs that Wellington City's own walls
// have, read off the council's wall photos, drawn on its finest tiles as they
// are published (../bake.mjs). What was read is in openings/, and goes to the
// walls standing where it was read (place.mjs).
import { createJiti } from "jiti";
import { wallPairs } from "../window_study.mjs";
import { encodeWindows } from "../window_tiles.mjs";
import { oddFaces, panels } from "./bays.mjs";
import { bareOf, blankLarge, largeIn, plainly } from "./large.mjs";
import { ACROSS, hung, TURNED } from "./place.mjs";
import { repack, unpack } from "./tile.mjs";

const load = createJiti(import.meta.url);
const scene = "../../../src/components/scene/";

const { decodeWindows, faceLookup } = load(scene + "buildings/windowLayout.ts");

const { VERTICAL_SCALE } = load(scene + "terrain/scale.ts");
const { TRIM_ROWS } = load(scene + "buildings/seed.ts");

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

/**
 * A wall over this is drawn in lengths, m: the published layout has 256 places
 * along each for a window's edge.
 */
const LENGTH = 24;

/** Between two panes of a glass wall, as elevations.py leaves it, m. */
const MULLION = 0.12;

/** Walls that overlap by less than this are one on top of another, m. */
const STACKED = 0.3;

/** What an odd-shaped wall's panels stand in front of it, m. */
const PROUD = 0.04;

/** The least a glass wall's room goes back, and the most, m. */
const SHALLOW = 1.2;
const DEEP = 8;

/**
 * A wall goes on above the roof just inside it by less than this, m. Past it,
 * what's there is something else's, or nothing.
 */
const PARAPET = 2.5;
const INSIDE = 1;

/** How often along a room its roof is looked at, m. */
const BETWEEN = 1.5;

/** The squares that roofs are looked up by, m. */
const CELL = 8;

/** A tile's upward faces, by the squares they're over. */
function roofsOf(index, point) {
  const cells = new Map();

  for (let i = 0; i < index.length; i += 3) {
    const face = [index[i], index[i + 1], index[i + 2]].map(point);
    const [a, b, c] = face;

    const area = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);

    if (area < 0.02) continue;

    const [[west, east], [north, south]] = [0, 2].map((k) => {
      const along = face.map((p) => Math.floor(p[k] / CELL));

      return [Math.min(...along), Math.max(...along)];
    });

    for (let u = west; u <= east; u++)
      for (let w = north; w <= south; w++) {
        const key = u + "," + w;

        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push({ a, b, c, area });
      }
  }

  return cells;
}

/** The highest of them over a place that isn't over `top`. */
function heightOn(cells, x, z, top) {
  let best = -Infinity;
  const key = Math.floor(x / CELL) + "," + Math.floor(z / CELL);

  for (const { a, b, c, area } of cells.get(key) ?? []) {
    const u = ((b[2] - z) * (c[0] - x) - (b[0] - x) * (c[2] - z)) / area;
    const v = ((c[2] - z) * (a[0] - x) - (c[0] - x) * (a[2] - z)) / area;

    if (u < 0 || v < 0 || u + v > 1) continue;
    const y = u * a[1] + v * b[1] + (1 - u - v) * c[1];

    if (y <= top && y > best) best = y;
  }

  return best;
}

/** Smooth plaster, for floors and garage doors (seed.ts CLADDING). */
const SMOOTH = 2 << 8;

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
  tile.words = [];

  for (const v of kept)
    for (let q = 6 * v; q < 6 * v + 6; q++) tile.words.push(words[q]);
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

/** Puts what touches together: panes, by their left, right, sill and head. */
export function clusters(panes) {
  const left = panes.map((pane) => ({ pane, of: -1 }));
  const found = [];
  const slack = 0.06;

  for (const first of left) {
    if (first.of >= 0) continue;
    const queue = [first];
    first.of = found.length;
    const own = [];

    while (queue.length) {
      const { pane } = queue.pop();
      own.push(pane);

      for (const other of left)
        if (
          other.of < 0 &&
          other.pane[0] < pane[1] + slack &&
          other.pane[1] > pane[0] - slack &&
          other.pane[2] < pane[3] + slack &&
          other.pane[3] > pane[2] - slack
        ) {
          other.of = found.length;
          queue.push(other);
        }
    }

    found.push(own);
  }

  return found;
}

/** What has been drawn, on every tile so far. */
export const tally = {
  windows: 0,
  covered: 0,
  panes: 0,
  glass: 0,
  doors: 0,
  garages: 0,
  verandahs: 0,
  walls: 0,
  cut: 0,
  hung: 0,
  read: 0,
  blank: 0,
};

/** Where to divide a wall, clear of the openings in it. */
function lengths(l, r, holes) {
  const clear = [];
  let at = l;

  for (const { left, right } of holes.toSorted((p, q) => p.left - q.left)) {
    if (left > at + MULLION - 0.01) clear.push((at + left) / 2);
    at = Math.max(at, right);
  }

  const ends = [l];

  for (const [i, u] of clear.entries())
    if (
      u - ends.at(-1) > LENGTH / 2 &&
      (clear[i + 1] ?? r) - ends.at(-1) > LENGTH
    )
      ends.push(u);
  ends.push(r);

  return ends.slice(1).map((end, i) => [ends[i], end]);
}

/**
 * A compact tile (../prepare.ts) with what was read on its walls in place of
 * its estimated windows, and the windows to go with it: neither compact yet,
 * and the windows without the tile's hash. Then its large buildings that
 * nobody's read, `blank` (large.mjs), and the holes left where walls are glass,
 * `glass`: the scene has real panes for those, and rooms behind
 * (../../cities/wellington/civic). `covered` says which windows have a modelled
 * wall over them (../modelled.mjs), and those aren't drawn. Nothing, if there's
 * nothing to change.
 */
export async function drawFronts(shell, windows, readings, frame, covered) {
  const { minX, minZ, maxX, maxZ, encoding } = frame;
  const { rel, ground } = encoding;
  const tile = unpack(shell);
  const { words, index, material } = tile;

  const layout = windows
    ? await decodeWindows(
        new Uint8Array(windows).buffer,
        windows.readUInt32LE(4)
      )
    : { walls: [], boxes: [], starts: [] };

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

  const large = largeIn(tile, point, rel);

  if (!readings.length && !large.size && !covered) return;
  const plainOf = plainly(tile);
  const count = words.length / 6;
  const find = faceLookup(index, count);
  const gone = new Set();
  const records = new Map();

  // Every wall there was, by its corners and by where it stands.
  // As plain lists: mapped, the file's own would make whole numbers of heights.
  const cornersOf = (i) => Array.from(walls.subarray(6 * i, 6 * i + 4));
  const styles = new Map();

  const houseOf = (v) => words[6 * v + 4] * 65536 + words[6 * v + 5];

  /** The council's block it's in, by the ground that's all built on. */
  const blockOf = (v) => words[6 * v + 4] & 8191;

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

  const made = new Map(records);

  // And every wall quad, laid out or not, by its first triangle.
  const quads = new Map();
  const quadPairs = new Map();

  {
    const flat = new Float64Array(words.length / 2);

    for (let i = 0; i < words.length / 6; i++) {
      const [X, Y, Z] = point(i);
      flat[3 * i] = X;
      flat[3 * i + 1] = -Z;
      flat[3 * i + 2] = Y;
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

  const { found: fronts, hung: seen } = hung(
    readings.filter(({ odd }) => !odd),
    standing
  );

  // What was read on walls of odd shapes, by the wall it's on now.
  const uneven = readings.filter(({ odd }) => odd);

  const odd = !uneven.length
    ? []
    : oddFaces(
        index,
        point,
        new Set([...quadPairs].flatMap((pair) => pair))
      ).flatMap((face) => {
        const [X, , Z] = point(face.a);

        const own = uneven.flatMap((r) => {
          const [dx, dz] = [r.b[0] - r.a[0], r.b[1] - r.a[1]];
          const [ox, oz] = [r.a[0] - X, r.a[1] - Z];
          const start = ox * face.right[0] + oz * face.right[1];

          return dx * face.right[0] + dz * face.right[1] <
            TURNED * Math.hypot(dx, dz) ||
            Math.abs(ox * face.normal[0] + oz * face.normal[1]) > ACROSS ||
            start > face.width - 0.5 ||
            start + Math.hypot(dx, dz) < 0.5 ||
            r.low > face.high - 0.5 ||
            r.high < face.low + 0.5
            ? []
            : [
                r.items.map((o) => ({
                  ...o,
                  left: o.left + start,
                  right: o.right + start,
                })),
              ];
        });

        if (!own.length) return [];

        // There's no cutting a recess in one: a roller door is a plain door.
        const items = own.flat().flatMap((o) => {
          if (o.kind === "v") return [];

          return [o.kind === "g" ? { ...o, kind: "d" } : o];
        });

        return [{ ...face, items }];
      });

  tally.hung += seen;
  tally.read += readings.reduce((sum, { items }) => sum + items.length, 0);

  const glass = [];

  /**
   * How far a room can go in from each end of its glass, before another of the
   * building's walls at that height.
   */
  const roomBehind = (corners, wall, l, r, y) => {
    const { A, right } = wall;
    // Not houseOf: a building's glass walls are numbered by how they're glazed.
    const block = blockOf(corners[0]);
    const places = [l + 0.15, (l + r) / 2, r - 0.15];
    const clear = places.map(() => 2 * DEEP);
    // Through a wall that faces away is outdoors. One that faces the glass is
    // a second skin, and hides what's past it.
    const outside = places.map(() => Infinity);

    for (const other of standing) {
      const own = other.corners;

      if (own === corners || blockOf(own[0]) !== block) continue;
      const [dx, dz] = [other.b[0] - other.a[0], other.b[1] - other.a[1]];
      // In is a quarter turn from along.
      const [ix, iz] = [right[1], -right[0]];
      const cross = ix * dz - iz * dx;

      if (Math.abs(cross) < 1e-6 || y < other.low) continue;

      for (const [i, u] of places.entries()) {
        const ox = other.a[0] - (A[0] + right[0] * u);
        const oz = other.a[1] - (A[2] + right[1] * u);
        const far = (ox * dz - oz * dx) / cross;
        const t = (ox * iz - oz * ix) / cross;

        if (
          far > 0.3 &&
          t > 0 &&
          t < 1 &&
          y < other.roof(t * Math.hypot(dx, dz))
        ) {
          clear[i] = Math.min(clear[i], far);

          if (cross < 0) outside[i] = Math.min(outside[i], far - 0.15);
        }
      }
    }

    // Its back is straight, so what's in the way halfway along is for both.
    const ends = ([first, middle, last]) =>
      [first, last].map((own) =>
        middle < (first + last) / 2 ? Math.min(middle, own) : own
      );

    const most = ends(outside);

    // Half of it's the other side's.
    return ends(clear).map((far, i) =>
      Math.min(DEEP, Math.max(SHALLOW, far * 0.47), most[i])
    );
  };

  /** A tile's roofs, once there's glass to put a room behind. */
  let slopes;

  /**
   * The roof over a room `deep` m back, `u` along its wall: the wall's own top,
   * or the lowest there is just in from it, where the wall goes on up as a
   * parapet, and on to the back, where the roof can slope down.
   */
  const ceilingAt = ({ A, right }, u, top, deep) => {
    slopes ??= roofsOf(index, point);
    let least = top;

    for (const far of [Math.min(INSIDE, deep), deep / 2, deep]) {
      const x = A[0] + right[0] * u + right[1] * far;
      const z = A[2] + right[1] * u - right[0] * far;
      const under = heightOn(slopes, x, z, top + 0.05);

      if (top - under < PARAPET) least = Math.min(least, under);
    }

    return least;
  };

  /**
   * The roof over each end of a room from `l` to `r`. Its ceiling is straight
   * from one to the other, so both come down where the roof dips between them.
   */
  const ceilingOver = (wall, l, r, roof, ends) => {
    const near = Math.min(l + 0.3, (l + r) / 2);
    const far = Math.max(r - 0.3, (l + r) / 2);

    const [first, last] = [
      ceilingAt(wall, near, roof(l), ends[0]),
      ceilingAt(wall, far, roof(r), ends[1]),
    ];

    const steps = Math.ceil((far - near) / BETWEEN);
    let over = 0;

    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const u = mix(near, far, t);
      const own = ceilingAt(wall, u, roof(u), mix(ends[0], ends[1], t));

      over = Math.max(over, mix(first, last, t) - own);
    }

    return [first - over, last - over];
  };

  /** What draws on the plane of a wall, in metres along it from its left. */
  function drawOn(corners) {
    const [a, b, footA] = corners;
    const A = point(a);
    const B = point(b);
    const foot = point(footA)[1];
    const width = Math.hypot(B[0] - A[0], B[2] - A[2]);
    const right = [(B[0] - A[0]) / width, (B[2] - A[2]) / width];
    const roof = (u) => mix(A[1], B[1], u / width);
    const [dropA, ground, seed, word] = plainOf(a);
    const [dropB] = plainOf(b);
    const plain = word & ~255;

    const drop = (u) => mix(dropA, dropB, Math.min(1, Math.max(0, u / width)));

    // The ground the wall stands in, by its height above it.
    const grade = (u) => {
      const under = (v, dropped) =>
        point(v)[1] -
        ((words[6 * v + 2] / 65535) * rel.range +
          rel.min -
          ((dropped / 65535) * rel.range + rel.min) * VERTICAL_SCALE);

      return mix(under(a, dropA), under(b, dropB), u / width);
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
        ground,
        seed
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
    const piece = (l, r, s, h, d, holes, own, panel = false) => {
      if (r - l < 0.03) return;

      if (!own && holes.length && r - l > LENGTH) {
        const parts = lengths(l, r, holes);

        if (parts.length > 1) {
          for (const [from, to] of parts)
            piece(
              from,
              to,
              s,
              h,
              d,
              holes.filter((o) => o.left > from && o.right < to),
              undefined,
              panel
            );

          return;
        }
      }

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
        const door = o.kind === "d";
        const pane = o.kind === "p";

        const lights = pane
          ? shape < 1.3
            ? 1
            : 2
          : shape < 0.8
            ? 1
            : shape < 1.45
              ? 2
              : 3;

        const bar = pane
          ? 0
          : lights === 1 && !styles.get(houseOf(a))
            ? 1
            : (styles.get(houseOf(a)) ?? 0);

        tally[door ? "doors" : pane ? "panes" : "windows"]++;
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
          panel,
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

    // Anything else standing in the same place would fill the recess, but not
    // a storey over or under it.
    for (const other of byPlace.get(placeOf(a, b)) ?? []) {
      const heights = other.map((v) => point(v)[1]);

      if (
        Math.max(...heights) < foot + STACKED ||
        Math.min(...heights) > Math.max(roof(0), roof(width)) - STACKED
      )
        continue;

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

    /**
     * A piece of wall round the holes its glass leaves: in strips between the
     * sides of panes, those the same as the last going on from it.
     */
    const around = (l, r, s, h, holes) => {
      const top = (u) => (h === undefined ? roof(u) : h);
      const half = MULLION / 2;

      const panes = holes
        .filter(({ kind }) => kind === "p")
        .map((o) => {
          const from = Math.max(o.left - half, l + 0.02);
          const to = Math.min(o.right + half, r - 0.02);
          const land = Math.max(grade(from), grade(to), s);

          return [
            from,
            to,
            Math.max(o.sill - half, land + 0.02),
            Math.min(o.head + half, top(from) - 0.1, top(to) - 0.1),
          ];
        })
        .filter(
          ([from, to, low, high]) => to - from > 0.25 && high - low > 0.3
        );

      const solid = holes.filter(({ kind }) => kind !== "p");

      if (!panes.length) return piece(l, r, s, h, 0, solid);

      const edges = [l, r, ...panes.flatMap(([from, to]) => [from, to])]
        .sort((p, q) => p - q)
        .filter((u, i, all) => !i || u - all[i - 1] > 0.015);

      const strips = [];

      for (let i = 1; i < edges.length; i++) {
        const [from, to] = [edges[i - 1], edges[i]];
        const u = (from + to) / 2;
        const spans = [];
        let at = s;

        for (const [, , low, high] of panes
          .filter((p) => p[0] < u && p[1] > u)
          .sort((p, q) => p[2] - q[2])) {
          if (low - at > 0.02) spans.push([at, low]);
          at = Math.max(at, high);
        }

        spans.push([at, undefined]);
        const last = strips.at(-1);

        if (
          last &&
          last.spans.length === spans.length &&
          last.spans.every(
            ([p, q], k) =>
              Math.abs(p - spans[k][0]) < 0.012 &&
              Math.abs((q ?? 0) - (spans[k][1] ?? 0)) < 0.012
          )
        )
          last.to = to;
        else strips.push({ from, to, spans });
      }

      const taken = new Set();

      for (const { from, to, spans } of strips)
        for (const [low, high = h] of spans)
          piece(
            from,
            to,
            low,
            high,
            0,
            solid.filter((o) => {
              const u = (o.left + o.right) / 2;
              const y = (o.sill + o.head) / 2;

              if (u < from || u > to || y < low || y > (high ?? top(u)))
                return false;
              taken.add(o);

              return true;
            })
          );

      for (const own of clusters(panes)) {
        const l = Math.min(...own.map((pane) => pane[0]));
        const r = Math.max(...own.map((pane) => pane[1]));
        const low = Math.min(...own.map((pane) => pane[2]));
        const high = Math.max(...own.map((pane) => pane[3]));

        const round = (n) => Math.round(n * 1000) / 1000;
        const ends = roomBehind(corners, wall, l, r, mix(low, high, 0.5));

        glass.push({
          at: [A[0], A[2]].map(round),
          right: right.map((n) => Math.round(n * 1e5) / 1e5),
          width: round(width),
          foot: round(Math.max(foot, Math.min(grade(l), grade(r)))),
          roof: ceilingOver(wall, l, r, roof, ends).map(round),
          deep: round(Math.min(...ends)),
          ...(Math.abs(ends[0] - ends[1]) > 0.1 && { ends: ends.map(round) }),
          panes: own.map((pane) => pane.map(round)),
          // Doors in the glass have no wall to go on.
          doors: solid
            .filter(
              (o) =>
                o.kind === "d" &&
                !taken.has(o) &&
                o.left < r &&
                o.right > l &&
                o.sill < high
            )
            .map((o) => [o.left, o.right, low, o.head].map(round)),
        });
        tally.glass += own.length;
      }
    };

    const openings = items.filter((o) => "wdp".includes(o.kind));

    const outer = openings.filter((o) => !recesses.some((v) => inside(o, v)));

    // Nothing to cut out: the wall can stay, and only its windows change. A
    // tile has room for so many corners (see dropUnused). A blank one is drawn
    // afresh, or the shader would put a grid of windows on it.
    if (
      had &&
      !recesses.length &&
      !outer.some(({ kind }) => kind === "p") &&
      width <= LENGTH &&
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
      around(
        l,
        r,
        foot,
        undefined,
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

      around(l, r, foot, floor, v.up ? along : []);
      around(
        l,
        r,
        head,
        undefined,
        v.up ? along.filter((o) => o.sill > floor) : along
      );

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

  const bare = bareOf(tile, plainOf);

  for (const face of odd) {
    const { a, b, faces, items } = face;
    const { piece } = drawOn([a, b, a]);

    // Its boards along the eaves have no windows to clear.
    for (const i of faces)
      if ((material[index[i]] & 255) < TRIM_ROWS)
        for (let k = i; k < i + 3; k++) index[k] = bare(index[k]);

    for (const { left, right, sill, head, items: own } of panels(face, items)) {
      piece(left, right, sill, head, face.bulges + PROUD, own, undefined, true);
      tally.hung += own.length;
    }

    tally.walls++;
  }

  const read = new Set(
    [
      ...fronts,
      ...odd.map(({ a, items }) => ({ corners: [a], items })),
    ].flatMap(({ corners, items }) => {
      if (!items.length) return [];
      const [, ground, seed] = plainOf(corners[0]);

      return [(ground & 8191) * 65536 + seed];
    })
  );

  const blank = blankLarge(tile, large, {
    read,
    records,
    made,
    faces: (...corners) =>
      corners.every((v) => v < count) ? find(...corners) : [],
    point,
    plain: plainOf,
  });

  tally.blank += blank.size;

  if (covered) {
    const faces = faceLookup(index, words.length / 6);
    const blankOf = bareOf(tile, plainOf);

    for (const [id, record] of records) {
      const { corners, panes, panel } = record;
      const [A, B, foot] = corners.slice(0, 3).map(point);
      const width = Math.hypot(B[0] - A[0], B[2] - A[2]);
      const left = [];

      for (let k = 0; k < panes.length; k += 4) {
        const own = panes.slice(k, k + 4);

        if (
          !covered([A[0], A[2]], [B[0], B[2]], {
            l: (own[0] / 65535) * width,
            r: (own[1] / 65535) * width,
            low: foot[1] + (own[2] & 8191) / 100,
            high: foot[1] + (own[3] & 8191) / 100,
          })
        )
          left.push(...own);
      }

      if (left.length === panes.length) continue;
      tally.covered += (panes.length - left.length) / 4;

      if (left.length) {
        records.set(id, { corners, panes: left, panel });
        continue;
      }

      // A wall with none laid out would have the shader's grid.
      records.delete(id);

      for (const face of faces(...corners))
        for (let i = face; i < face + 3; i++) index[i] = blankOf(index[i]);
    }
  }

  tile.index = index.filter((_, i) => !gone.has(i - (i % 3)));
  const renamed = dropUnused(tile, records.values());
  const kept = [...records.values()];

  // Its wall would be left blank.
  if (kept.some(({ corners }) => corners.some((v) => renamed[v] >= NAMED)))
    throw Error("More walls laid out than the window file can name");

  return {
    shell: repack(tile),
    windows: encodeWindows(kept, renamed, 0),
    blank,
    glass,
  };
}
