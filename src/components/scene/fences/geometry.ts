import { Box3, BufferAttribute, BufferGeometry, Vector3 } from "three/webgpu";
import { compileLOD } from "../assets/lod";
import { type FenceChunk, type FenceLine, KIND, type Kind } from "./file";

// A chunk's fences as one geometry, built as it comes near (./Fences.tsx):
// boards and walls as thin slabs along their lines, wire and chain-link
// fences, railings and guard rails as posts and rails. Every vertex is at
// its point's ground, on the exaggerated terrain, and carries `lift`, how
// far above that it stands (real metres), so the shader can sink a fence
// into the ground as it goes out of range rather than pop it away; and
// `reach`, the range of its kind, since a post goes under a pixel well
// before a wall does. Greys only: `tone` is the albedo, negative where it's
// chain-link mesh, which the shader draws a share of the pixels of, BOARDS
// over it where it's made of boards, which the shader draws close up, and
// WATER over it where it's that.
//
// Decks, pools and trampolines are here too: level, over the square of ground
// their four points are the corners of.

/** Added to a tone to say it's boards, or water. */
export const BOARDS = 2;
export const WATER = 4;

/** What each kind is drawn as. Sizes in metres, tones as albedo. */
interface Style {
  /** A slab this thick along the line, or 0 for none. */
  slab: number;
  /** Posts this far apart (0 for none), this wide. */
  postSpacing: number;
  post: number;
  /** Rails: [bottom, top] above the ground, as fractions of the height. */
  rails: [number, number][];
  /** Rails are this thick. */
  rail: number;
  tone: number;
  /** Upright boards side by side. */
  boards?: boolean;
  /** Its ends are left open: they're at a corner, or a post's width. */
  open?: boolean;
  /** Fully sunk by this distance from the camera, m. */
  reach: number;
}

/** What's in a yard isn't along a line: see addThing. */
const THING = {
  slab: 0,
  postSpacing: 0,
  post: 0,
  rails: [],
  rail: 0,
  reach: 420,
};

const STYLES: Record<Kind, Style> = {
  [KIND.deck]: { ...THING, tone: 0.17 },
  // The coping, and the sides of one that isn't sunk.
  [KIND.pool]: { ...THING, tone: 0.34 },
  [KIND.tub]: { ...THING, tone: 0.3 },
  // The pad round its mat.
  [KIND.trampoline]: { ...THING, tone: 0.2 },
  // Timber boundary fences: a weathered board slab.
  [KIND.paling]: {
    slab: 0.06,
    postSpacing: 0,
    post: 0,
    rails: [],
    rail: 0,
    tone: 0.2,
    boards: true,
    reach: 650,
  },
  // The same between homes. There are hundreds of thousands, so only as far as
  // one's a few pixels tall.
  [KIND.yard]: {
    slab: 0.06,
    postSpacing: 0,
    post: 0,
    rails: [],
    rail: 0,
    tone: 0.2,
    boards: true,
    open: true,
    reach: 420,
  },
  // Farm post-and-wire: the posts, since wire's under a pixel past a few
  // metres anyway.
  [KIND.wire]: {
    slab: 0,
    postSpacing: 3.5,
    post: 0.1,
    rails: [],
    rail: 0,
    tone: 0.22,
    reach: 180,
  },
  // Chain-link: posts and a top rail, and the mesh, drawn a share of.
  [KIND.chain]: {
    slab: 0.02,
    postSpacing: 3,
    post: 0.06,
    rails: [[0.96, 1]],
    rail: 0.05,
    tone: -0.32,
    reach: 300,
  },
  [KIND.railing]: {
    slab: 0,
    postSpacing: 2,
    post: 0.05,
    rails: [
      [0.08, 0.13],
      [0.94, 1],
    ],
    rail: 0.05,
    tone: 0.3,
    reach: 220,
  },
  [KIND.wall]: {
    slab: 0.22,
    postSpacing: 0,
    post: 0,
    rails: [],
    rail: 0,
    tone: 0.28,
    reach: 700,
  },
  [KIND.retaining]: {
    slab: 0.3,
    postSpacing: 0,
    post: 0,
    rails: [],
    rail: 0,
    tone: 0.24,
    reach: 700,
  },
  [KIND.hedge]: {
    slab: 0.9,
    postSpacing: 0,
    post: 0,
    rails: [],
    rail: 0,
    tone: 0.07,
    reach: 700,
  },
  // Galvanised W-beam on posts.
  [KIND.guard]: {
    slab: 0,
    postSpacing: 2,
    post: 0.12,
    rails: [[0.55, 0.95]],
    rail: 0.08,
    tone: 0.38,
    reach: 350,
  },
};

/** The farthest any kind's drawn, m. */
export const MAX_REACH = Math.max(
  ...Object.values(STYLES).map(({ reach }) => reach)
);

/** One policy per kind and quality setting. The shader sinks each line by
 * its own scaled reach. Keep a mixed chunk until the last line has sunk. */
export function fenceRanges(range: number, shadowRange: number) {
  function limits(kind: Kind) {
    const lod = compileLOD([
      { id: "mesh", kind: "mesh", maxDistance: STYLES[kind].reach * range },
      { id: "hidden", kind: "cull" },
    ]);

    return {
      lod,
      shadow: Math.min(lod.meshReach, shadowRange),
      build: lod.meshReach * 1.1,
      keep: lod.meshReach * 1.5,
    };
  }

  const ranges: ReturnType<typeof limits>[] = [];

  for (const kind of Object.values(KIND)) ranges[kind] = limits(kind);

  return ranges;
}

/** Conservative bounds before building any vertices. The shader measures
 * distance from the scaled ground, before applying lift. */
export function fenceBounds(chunk: FenceChunk, verticalScale: number) {
  const box = new Box3();
  const point = new Vector3();
  let reach = 0;
  let longest: Kind | undefined;

  for (const { kind, points } of chunk.lines) {
    const style = STYLES[kind];

    if (!style || points.length < 6) continue;

    if (style.reach > reach) {
      reach = style.reach;
      longest = kind;
    }

    for (let i = 0; i < points.length; i += 3) {
      box.expandByPoint(
        point.set(points[i], points[i + 1] * verticalScale, points[i + 2])
      );
    }
  }

  // The widest slab is a 90 cm hedge. Include room for float rounding.
  box.expandByScalar(0.5);

  return { box, reach, longest };
}

/** Everything stands this far into the ground, so slopes show no gap, m. */
const SINK = 0.3;

/** A hedge's top is rounded off over this much of its height, m. */
const HEDGE_SHOULDER = 0.3;

/** A hedge's top wanders up and down by this much, m. */
const HEDGE_LUMPS = 0.15;

/** Deterministic 0..1 from a number. */
function hash(n: number) {
  const s = Math.sin(n * 12.9898) * 43758.5453;

  return s - Math.floor(s);
}

/** A corner: x, ground, z and lift above it, m. */
type Corner = [x: number, ground: number, z: number, lift: number];

/** Floats in a vertex: position and normal, then lift, tone and reach. */
const LAYOUT = [
  ["position", 3],
  ["normal", 3],
  ["lift", 1],
  ["tone", 1],
  ["reach", 1],
] as const;

const FLOATS = LAYOUT.reduce((sum, [, size]) => sum + size, 0);

/** Which of a quad's corners its two triangles take. */
const TRIANGLES = [0, 1, 2, 0, 2, 3];

/**
 * A chunk's vertices as they're worked out, one after another. One's kept
 * for every chunk: a street of palings is tens of thousands of numbers, and
 * lists of them grown afresh while the camera moved were a tenth of all the
 * page allocated.
 */
class Builder {
  private data = new Float32Array(4096 * FLOATS);
  private verticalScale = 1;
  vertices = 0;

  begin(verticalScale: number) {
    this.verticalScale = verticalScale;
    this.vertices = 0;

    return this;
  }

  /**
   * A quad from a to b, up to their tops: a, b, b's top, a's top, facing
   * (nx, ny, nz).
   */
  quad(
    corners: Corner[],
    nx: number,
    ny: number,
    nz: number,
    tone: number,
    reach: number
  ) {
    let at = this.vertices * FLOATS;

    if (at + 6 * FLOATS > this.data.length) {
      const grown = new Float32Array(this.data.length * 2);
      grown.set(this.data);
      this.data = grown;
    }

    const { data, verticalScale } = this;

    for (let k = 0; k < 6; k++) {
      const corner = corners[TRIANGLES[k]];
      data[at++] = corner[0];
      data[at++] = corner[1] * verticalScale;
      data[at++] = corner[2];
      data[at++] = nx;
      data[at++] = ny;
      data[at++] = nz;
      data[at++] = corner[3];
      data[at++] = tone;
      data[at++] = reach;
    }

    this.vertices += 6;
  }

  geometry() {
    const { data, vertices } = this;
    const geometry = new BufferGeometry();
    let from = 0;

    for (const [name, size] of LAYOUT) {
      const array = new Float32Array(vertices * size);

      for (let v = 0; v < vertices; v++) {
        for (let k = 0; k < size; k++) {
          array[v * size + k] = data[v * FLOATS + from + k];
        }
      }

      geometry.setAttribute(name, new BufferAttribute(array, size));
      from += size;
    }

    return geometry;
  }
}

const builder = new Builder();

/** The corners of the quad being added. */
const quad: Corner[] = [0, 1, 2, 3].map(() => [0, 0, 0, 0]);

/** Corner `k` of it: `out` to the line's right of p (x, ground, z), up `lift`. */
function corner(
  k: number,
  p: [number, number, number],
  nx: number,
  nz: number,
  out: number,
  lift: number
) {
  const c = quad[k];
  c[0] = p[0] + nx * out;
  c[1] = p[1];
  c[2] = p[2] + nz * out;
  c[3] = lift;
}

/**
 * A box along the line from a to b (x, ground, z): `half` either side of
 * it, from `bottom` to `top` above the ground at each end (top may differ
 * per end), with its top and, if asked, its ends. `shoulder` rounds a
 * hedge's top in by that much.
 */
function slab(
  out: Builder,
  a: [number, number, number],
  b: [number, number, number],
  half: number,
  bottom: number,
  top: [number, number],
  tone: number,
  reach: number,
  ends: [boolean, boolean],
  shoulder = 0
) {
  const dx = b[0] - a[0];
  const dz = b[2] - a[2];
  const length = Math.hypot(dx, dz);

  if (length < 1e-3) return;
  // Across the line, to its right as seen from above.
  const nx = -dz / length;
  const nz = dx / length;

  const [ta, tb] = top;
  const [sa, sb] = [ta - shoulder, tb - shoulder];

  // Sides.
  corner(0, a, nx, nz, half, bottom);
  corner(1, b, nx, nz, half, bottom);
  corner(2, b, nx, nz, half, sb);
  corner(3, a, nx, nz, half, sa);
  out.quad(quad, nx, 0, nz, tone, reach);
  corner(0, b, nx, nz, -half, bottom);
  corner(1, a, nx, nz, -half, bottom);
  corner(2, a, nx, nz, -half, sa);
  corner(3, b, nx, nz, -half, sb);
  out.quad(quad, -nx, 0, -nz, tone, reach);

  // A hedge's shoulders, leaning in to its top.
  const inset = shoulder ? half * 0.45 : 0;
  const crown = half - inset;

  if (shoulder) {
    const lean = Math.hypot(inset, shoulder);
    const [h, v] = [shoulder / lean, inset / lean];
    corner(0, a, nx, nz, half, sa);
    corner(1, b, nx, nz, half, sb);
    corner(2, b, nx, nz, crown, tb);
    corner(3, a, nx, nz, crown, ta);
    out.quad(quad, nx * h, v, nz * h, tone, reach);
    corner(0, b, nx, nz, -half, sb);
    corner(1, a, nx, nz, -half, sa);
    corner(2, a, nx, nz, -crown, ta);
    corner(3, b, nx, nz, -crown, tb);
    out.quad(quad, -nx * h, v, -nz * h, tone, reach);
  }

  // Top.
  corner(0, a, nx, nz, crown, ta);
  corner(1, b, nx, nz, crown, tb);
  corner(2, b, nx, nz, -crown, tb);
  corner(3, a, nx, nz, -crown, ta);
  out.quad(quad, 0, 1, 0, tone, reach);

  // Ends, where the line starts or stops.
  if (ends[0]) {
    corner(0, a, nx, nz, -half, bottom);
    corner(1, a, nx, nz, half, bottom);
    corner(2, a, nx, nz, half, sa);
    corner(3, a, nx, nz, -half, sa);
    out.quad(quad, -dx / length, 0, -dz / length, tone, reach);
  }

  if (ends[1]) {
    corner(0, b, nx, nz, half, bottom);
    corner(1, b, nx, nz, -half, bottom);
    corner(2, b, nx, nz, -half, sb);
    corner(3, b, nx, nz, half, sb);
    out.quad(quad, dx / length, 0, dz / length, tone, reach);
  }
}

/** A square post at p (x, ground, z), `width` across, `height` tall. */
function post(
  out: Builder,
  p: [number, number, number],
  width: number,
  height: number,
  tone: number,
  reach: number
) {
  const h = width / 2;
  const a: [number, number, number] = [p[0] - h, p[1], p[2]];
  const b: [number, number, number] = [p[0] + h, p[1], p[2]];
  slab(out, a, b, h, -SINK, [height, height], tone, reach, [true, true]);
}

/** Sides to a round thing. */
const ROUND = 12;

/** A pool's coping, and the rim of one that isn't sunk, m across. */
const RIMS = { sunk: 0.35, stood: 0.1 };

/** A pool taller than this, m, isn't sunk. */
const SUNK = 0.3;

/** Water's this far under its rim, m, and this light. */
const FREEBOARD = 0.05;
const WATER_TONE = 0.24;

/** A trampoline's pad and posts, m across, and its mat's tone. */
const PAD = 0.3;
const POST = 0.05;
const MAT_TONE = 0.04;

/** Two trampolines in three have a net this tall, m: a guess. */
const NETTED = 0.67;
const NET = 1.8;

/**
 * The corners of the square a line's four points are, `inset` m in from its
 * edge, or the sides of the circle in it: anticlockwise from above. Each is
 * (x, ground, z).
 */
function outline({ points }: FenceLine, round: boolean, inset: number) {
  const at = (axis: number, signs: number[]) =>
    signs.reduce((sum, sign, i) => sum + sign * points[i * 3 + axis], 0) / 4;

  const axes = [0, 1, 2];
  const middle = axes.map((axis) => at(axis, [1, 1, 1, 1]));

  // From the middle to the edge, each way.
  const [along, across] = [
    [-1, 1, 1, -1],
    [-1, -1, 1, 1],
  ].map((signs) => {
    const half = axes.map((axis) => at(axis, signs));
    const length = Math.hypot(half[0], half[2]);
    const kept = Math.max(0, 1 - inset / Math.max(length, 1e-3));

    return half.map((value) => value * kept);
  });

  return Array.from(
    { length: round ? ROUND : 4 },
    (_, i): [number, number, number] => {
      const turn = (i / ROUND) * 2 * Math.PI;
      const u = round ? Math.cos(turn) : [-1, 1, 1, -1][i];
      const v = round ? Math.sin(turn) : [-1, -1, 1, 1][i];

      const [x, ground, z] = axes.map(
        (axis) => middle[axis] + along[axis] * u + across[axis] * v
      );

      return [x, ground, z];
    }
  );
}

/** A deck, pool or trampoline. */
function addThing(
  out: Builder,
  line: FenceLine,
  shade: number,
  chance: number,
  verticalScale: number
) {
  const { kind, height, points } = line;
  const { tone: base, reach } = STYLES[kind];
  const tone = base * shade;
  const round = kind === KIND.tub || kind === KIND.trampoline;
  const edge = outline(line, round, 0);
  // Its level's over the highest corner.
  const level = Math.max(points[1], points[4], points[7], points[10]);

  type Ring = typeof edge;

  /** Puts corner k of the quad at p, `up` over the level or, for null, into
   * the ground. */
  function place(k: number, p: [number, number, number], up: number | null) {
    const lift = up === null ? -SINK : (level - p[1]) * verticalScale + up;
    corner(k, p, 0, 0, 0, lift);
  }

  /** A side all the way round, from `from` up to `to`; or facing in. */
  function sides(
    ring: Ring,
    from: number | null,
    to: number,
    shade: number,
    inside = false
  ) {
    ring.forEach((p, i) => {
      const next = ring[(i + 1) % ring.length];
      const [a, b] = inside ? [next, p] : [p, next];
      const [dx, dz] = [b[0] - a[0], b[2] - a[2]];
      const length = Math.hypot(dx, dz) || 1;
      place(0, a, from);
      place(1, b, from);
      place(2, b, to);
      place(3, a, to);
      out.quad(quad, -dz / length, 0, dx / length, shade, reach);
    });
  }

  /** A level top. Its normal leans a hair along its boards, if it has any,
   * to say which way they lie. */
  function top(ring: Ring, up: number, shade: number, lean = [0, 0]) {
    for (let i = 1; i + 1 < ring.length; i += 2) {
      place(0, ring[0], up);
      place(1, ring[i], up);
      place(2, ring[i + 1], up);
      place(3, ring[Math.min(i + 2, ring.length - 1)], up);
      out.quad(quad, lean[0], 1, lean[1], shade, reach);
    }
  }

  /** A level band between two rings. */
  function band(outer: Ring, inner: Ring, up: number, shade: number) {
    outer.forEach((p, i) => {
      const next = (i + 1) % outer.length;
      place(0, p, up);
      place(1, outer[next], up);
      place(2, inner[next], up);
      place(3, inner[i], up);
      out.quad(quad, 0, 1, 0, shade, reach);
    });
  }

  if (kind === KIND.deck) {
    const [dx, dz] = [edge[1][0] - edge[0][0], edge[1][2] - edge[0][2]];
    const [ux, uz] = [edge[3][0] - edge[0][0], edge[3][2] - edge[0][2]];

    const [lx, lz] =
      Math.hypot(dx, dz) > Math.hypot(ux, uz) ? [dx, dz] : [ux, uz];

    const length = Math.hypot(lx, lz) * 1000;
    sides(edge, null, height, tone + BOARDS);
    top(edge, height, tone + BOARDS, [lx / length, lz / length]);
  } else if (kind === KIND.trampoline) {
    const inner = outline(line, round, PAD);
    top(inner, height, MAT_TONE);
    band(edge, inner, height + 0.02, tone);
    sides(edge, height - 0.08, height + 0.02, tone);
    const netted = chance < NETTED;

    if (netted) {
      // Its far side shows through its near one.
      sides(edge, height, height + NET, -MAT_TONE);
      sides(edge, height, height + NET, -MAT_TONE, true);
    }

    for (let i = 0; i < edge.length; i += 2) {
      const [x, ground, z] = edge[i];
      const tall = (level - ground) * verticalScale + height;
      post(out, [x, ground, z], POST, tall + (netted ? NET : 0), tone, reach);
    }
  } else {
    const rim = height > SUNK ? RIMS.stood : RIMS.sunk;
    sides(edge, null, height, tone);
    band(edge, outline(line, round, rim), height, tone);
    top(edge, height - FREEBOARD, WATER_TONE + WATER);
  }
}

/** Point i of a line, as (x, ground, z). */
function pointOf(line: FenceLine, i: number): [number, number, number] {
  const { points } = line;

  return [points[i * 3], points[i * 3 + 1], points[i * 3 + 2]];
}

function addLine(
  out: Builder,
  line: FenceLine,
  seed: number,
  verticalScale: number
) {
  const style: Style | undefined = STYLES[line.kind];
  const count = line.points.length / 3;

  // A kind from a newer build than this code: nothing.
  if (!style || count < 2) return;
  const { reach } = style;
  // Each line its own shade, a little either side of its kind's.
  const shade = 0.85 + hash(seed) * 0.3;
  const tone = style.tone * shade;

  if (line.kind > KIND.yard) {
    if (count === 4)
      addThing(out, line, shade, hash(seed + 0.5), verticalScale);

    return;
  }

  // A retaining wall's ground at its line is halfway down its step: it
  // stands that far above it and reaches that far below.
  const retaining = line.kind === KIND.retaining;
  const height = retaining ? line.height / 2 + 0.15 : line.height;
  const bottom = retaining ? -line.height / 2 - SINK : -SINK;
  const hedge = line.kind === KIND.hedge;

  const top = (i: number) =>
    hedge ? height + (hash(seed + i * 7.31) - 0.5) * 2 * HEDGE_LUMPS : height;

  if (style.slab > 0) {
    for (let i = 1; i < count; i++) {
      slab(
        out,
        pointOf(line, i - 1),
        pointOf(line, i),
        style.slab / 2,
        bottom,
        [top(i - 1), top(i)],
        style.boards ? tone + BOARDS : tone,
        reach,
        [!style.open && i === 1, !style.open && i === count - 1],
        hedge ? Math.min(HEDGE_SHOULDER, height * 0.3) : 0
      );
    }
  }

  // Rails: thin slabs along the line between fractions of the height.
  for (const [from, to] of style.rails) {
    for (let i = 1; i < count; i++) {
      slab(
        out,
        pointOf(line, i - 1),
        pointOf(line, i),
        style.rail / 2,
        height * from,
        [height * to, height * to],
        Math.abs(tone),
        reach,
        [i === 1, i === count - 1]
      );
    }
  }

  if (style.postSpacing > 0) {
    // Posts every so far along, carried over from piece to piece, and one
    // at each end.
    let next = 0;
    let travelled = 0;

    for (let i = 1; i < count; i++) {
      const a = pointOf(line, i - 1);
      const b = pointOf(line, i);
      const length = Math.hypot(b[0] - a[0], b[2] - a[2]);

      while (next <= travelled + length) {
        const f = length > 0 ? (next - travelled) / length : 0;

        const p: [number, number, number] = [
          a[0] + (b[0] - a[0]) * f,
          a[1] + (b[1] - a[1]) * f,
          a[2] + (b[2] - a[2]) * f,
        ];

        post(out, p, style.post, height, Math.abs(tone), reach);
        next += style.postSpacing;
      }

      travelled += length;
    }

    if (next - style.postSpacing < travelled - style.postSpacing * 0.3) {
      post(
        out,
        pointOf(line, count - 1),
        style.post,
        height,
        Math.abs(tone),
        reach
      );
    }
  }
}

/** A chunk's fences as one non-indexed geometry, or null if it has none. */
export function createChunkGeometry(chunk: FenceChunk, verticalScale: number) {
  const out = builder.begin(verticalScale);

  chunk.lines.forEach((line, l) => {
    const seed = chunk.cx * 7919 + chunk.cz * 104729 + l * 31;
    addLine(out, line, seed, verticalScale);
  });

  return out.vertices ? out.geometry() : null;
}
