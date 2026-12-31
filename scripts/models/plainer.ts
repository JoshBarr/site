import { MeshoptSimplifier } from "meshoptimizer";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { BufferAttribute, BufferGeometry } from "three/webgpu";
import { flatNormals } from "../../src/components/scene/models/builder";

// A building modelled by hand, as it's drawn from further off: without the
// faces that are a fraction of a pixel wide by then, which are the sides of
// its bars and mouldings, mostly.
//
// What's left stays where it is. Walls are built up in layers a few
// millimetres apart, so a face that moved, as they do in `reduced`, would hide
// the next one or be hidden by it. Each does get a new tone, though: the mean
// of all that it now stands for, or a roof would turn paler as its ribs went.
//
// Some walls are all narrow faces, and so are most things that are round. None
// of those go if they'd leave a gap wider than they are.

/** The simplifier's mark for a corner it can't merge across a change at. */
const PROTECT = 2;

/** How far a corner can move as flat faces are merged, m. */
const STILL = 0.003;

/** The most dots across a picture of it: past 100 m or so they're coarser. */
const DOTS = 2000;

/** Where it's looked at from: degrees round from east, and radians up. */
const VIEWS = [
  [30, 0.3],
  [120, 0.3],
  [210, 0.3],
  [300, 0.3],
  [75, 0.8],
  [255, 0.8],
] as const;

/** Triangles, three corners each, and every corner's own tone and glow. */
interface Mesh {
  place: Float32Array;
  normal: Float32Array;
  tone: Float32Array;
  glow: Float32Array;
}

/** Every triangle's corners by themselves. */
function apart(
  corners: Uint32Array,
  shape: BufferGeometry,
  place: Float32Array
): Mesh {
  const colour = shape.getAttribute("color");
  const glow = shape.getAttribute("glow");
  const own = new Float32Array(3 * corners.length);

  corners.forEach((c, i) => own.set(place.subarray(3 * c, 3 * c + 3), 3 * i));

  return {
    place: own,
    normal: flatNormals(own),
    tone: Float32Array.from(corners, (c) => colour.getX(c)),
    glow: Float32Array.from(corners, (c) => glow.getX(c)),
  };
}

/**
 * Which flat face each triangle's part of, by its first triangle: they're in
 * one if they share an edge, a plane and a tone. And how wide each face is: a
 * strip's width, near enough, and half a square's.
 */
function faces({ place, normal, tone, glow }: Mesh) {
  const count = tone.length / 3;
  const face = Uint32Array.from({ length: count }, (_, i) => i);

  const first = (t: number) => {
    while (face[t] !== t) t = face[t] = face[face[t]];

    return t;
  };

  const level = (a: number, b: number) =>
    normal[9 * a] * normal[9 * b] +
      normal[9 * a + 1] * normal[9 * b + 1] +
      normal[9 * a + 2] * normal[9 * b + 2] >
    0.999;

  const alike = (a: number, b: number) =>
    tone[3 * a] === tone[3 * b] && glow[3 * a] === glow[3 * b] && level(a, b);

  const spots = MeshoptSimplifier.generatePositionRemap(place, 3);
  const edges = new Map<number, number[]>();

  for (let i = 0; i < spots.length; i++) {
    const [a, b] = [spots[i], spots[i - (i % 3) + ((i + 1) % 3)]];
    const key = Math.min(a, b) * 2 ** 26 + Math.max(a, b);
    const at = edges.get(key) ?? [];
    const t = Math.floor(i / 3);

    for (const other of at) if (alike(t, other)) face[first(t)] = first(other);
    at.push(t);
    edges.set(key, at);
  }

  const long = (a: number, b: number) =>
    Math.hypot(
      place[3 * a] - place[3 * b],
      place[3 * a + 1] - place[3 * b + 1],
      place[3 * a + 2] - place[3 * b + 2]
    );

  const area = new Float64Array(count);
  const round = new Float64Array(count);

  for (let t = 0; t < count; t++) {
    const [p, q, r] = [
      long(3 * t, 3 * t + 1),
      long(3 * t + 1, 3 * t + 2),
      long(3 * t + 2, 3 * t),
    ];

    const s = (p + q + r) / 2;
    area[first(t)] += Math.sqrt(Math.max(0, s * (s - p) * (s - q) * (s - r)));
  }

  for (const [key, at] of edges) {
    const length = long(Math.floor(key / 2 ** 26), key % 2 ** 26);
    const sides = at.map(first);

    for (const f of sides)
      if (sides.indexOf(f) === sides.lastIndexOf(f)) round[f] += length;
  }

  const across = area.map((a, f) => (round[f] ? (2 * a) / round[f] : 0));
  const flush = new Map<number, number>();

  // The broadest in the same plane beside each, but of another tone.
  for (const at of edges.values())
    for (const a of at)
      for (const b of at) {
        const [f, beside] = [first(a), first(b)];
        const old = flush.get(f);

        if (
          f !== beside &&
          level(a, b) &&
          across[beside] >
            Math.max(across[f], old === undefined ? 0 : across[old])
        )
          flush.set(f, beside);
      }

  return {
    of: Uint32Array.from(face, (_, t) => first(t)),
    width: across,
    flush,
  };
}

interface Window {
  right: readonly number[];
  up: readonly number[];
  into: readonly number[];
  low: readonly number[];
  step: number;
  wide: number;
  tall: number;
}

const dot = (axis: readonly number[], p: Float32Array, i: number) =>
  axis[0] * p[i] + axis[1] * p[i + 1] + axis[2] * p[i + 2];

/** What each view of `place` takes in, `fine` m to a dot if that's not many. */
function windows(place: Float32Array, fine: number) {
  return VIEWS.map(([round, rise]): Window => {
    const angle = (round * Math.PI) / 180;
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    const right = [s, 0, -c];
    const up = [-c * Math.sin(rise), Math.cos(rise), -s * Math.sin(rise)];
    const into = [-c * Math.cos(rise), -Math.sin(rise), -s * Math.cos(rise)];
    const low = [Infinity, Infinity];
    const high = [-Infinity, -Infinity];

    for (let i = 0; i < place.length; i += 3)
      for (const [k, axis] of [right, up].entries()) {
        const at = dot(axis, place, i);
        low[k] = Math.min(low[k], at);
        high[k] = Math.max(high[k], at);
      }

    const step = Math.max(fine, (high[0] - low[0]) / DOTS);
    const [wide, tall] = high.map((h, k) => Math.ceil((h - low[k]) / step) + 1);

    return { right, up, into, low, step, wide, tall };
  });
}

interface Picture {
  depth: Float32Array;
  /** The triangle at each dot, plus one, or nothing. */
  triangle: Uint32Array;
}

function seen(place: Float32Array, view: Window): Picture {
  const { into, low, step, wide, tall } = view;
  const depth = new Float32Array(wide * tall).fill(Infinity);
  const triangle = new Uint32Array(wide * tall);

  for (let i = 0; i < place.length; i += 9) {
    const x0 = (dot(view.right, place, i) - low[0]) / step;
    const y0 = (dot(view.up, place, i) - low[1]) / step;
    const ax = (dot(view.right, place, i + 3) - low[0]) / step - x0;
    const ay = (dot(view.up, place, i + 3) - low[1]) / step - y0;
    const bx = (dot(view.right, place, i + 6) - low[0]) / step - x0;
    const by = (dot(view.up, place, i + 6) - low[1]) / step - y0;
    const size = ax * by - ay * bx;

    if (Math.abs(size) < 1e-9) continue;
    const near = dot(into, place, i);
    const da = (dot(into, place, i + 3) - near) / size;
    const db = (dot(into, place, i + 6) - near) / size;
    const foot = Math.max(0, Math.ceil(y0 + Math.min(0, ay, by)));
    const top = Math.min(tall - 1, Math.floor(y0 + Math.max(0, ay, by)));
    const from = x0 + Math.min(0, ax, bx);
    const to = x0 + Math.max(0, ax, bx);
    const slope = da * by - db * ay;

    for (let y = foot; y <= top; y++) {
      const v = y - y0;
      let left = from;
      let right = to;

      // Where the row's inside each of the three edges: k + m * x >= 0.
      for (let e = 0; e < 3; e++) {
        const m = (e === 0 ? by : e === 1 ? -ay : ay - by) / size;

        const k =
          (e === 0
            ? -v * bx - by * x0
            : e === 1
              ? ax * v + ay * x0
              : size + v * (bx - ax) + (by - ay) * x0) / size;

        if (m > 0) left = Math.max(left, -k / m);
        else if (m < 0) right = Math.min(right, -k / m);
        else if (k < 0) right = -Infinity;
      }

      const start = y * wide;
      const last = start + Math.min(wide - 1, Math.floor(right + 1e-6));
      const first = start + Math.max(0, Math.ceil(left - 1e-6));
      let z = near + v * (db * ax - da * bx) + (first - start - x0) * slope;

      for (let at = first; at <= last; at++, z += slope)
        if (z < depth[at]) {
          depth[at] = z;
          triangle[at] = i / 9 + 1;
        }
    }
  }

  return { depth, triangle };
}

/** Faces that leave a gap wider than `width` m if all the narrow ones go. */
function needed(
  whole: Mesh,
  of: Uint32Array,
  narrow: (t: number) => boolean,
  views: readonly Window[],
  width: number
) {
  const keep = new Set<number>();
  const rest = whole.place.filter((_, i) => !narrow(Math.floor(i / 9)));

  for (const view of views) {
    const { wide, tall } = view;
    const before = seen(whole.place, view);
    const after = seen(rest, view);

    // Nothing near behind where one was.
    const lost = before.triangle.map((t, i) =>
      t && after.depth[i] > before.depth[i] + 3 * width ? 1 : 0
    );

    for (let y = 1; y < tall - 1; y++)
      for (let x = 1; x < wide - 1; x++) {
        const at = y * wide + x;
        let all = lost[at];

        for (let j = -wide; all && j <= wide; j += wide)
          all = lost[at + j - 1] & lost[at + j] & lost[at + j + 1];

        if (!all) continue;

        for (let j = -wide; j <= wide; j += wide)
          for (let i = -1; i <= 1; i++)
            keep.add(of[before.triangle[at + j + i] - 1]);
      }
  }

  return keep;
}

/** How bright a face is by the way it faces, on a middling sort of day. */
const lit = ({ normal }: Mesh, t: number, { into }: Window) => {
  const i = 9 * t;
  const [x, y, z] = [normal[i], normal[i + 1], normal[i + 2]];
  const away = x * into[0] + y * into[1] + z * into[2] > 0;

  return 0.6 + (away ? -0.2 : 0.2) * y;
};

/** Gives each face of `plain` the mean tone of what's in its place in `whole`. */
function matched(whole: Mesh, plain: Mesh, views: readonly Window[]) {
  const { of } = faces(plain);
  const light = new Float64Array(of.length);
  const tone = new Float64Array(of.length);
  const glow = new Float64Array(of.length);

  for (const view of views) {
    const before = seen(whole.place, view).triangle;
    const after = seen(plain.place, view).triangle;

    for (let i = 0; i < after.length; i++) {
      if (!after[i] || !before[i]) continue;
      const [now, old] = [after[i] - 1, before[i] - 1];
      const own = lit(plain, now, view);
      light[of[now]] += own;
      tone[of[now]] += whole.tone[3 * old] * lit(whole, old, view);
      glow[of[now]] += whole.glow[3 * old] * own;
    }
  }

  of.forEach((f, t) => {
    if (!light[f]) return;
    plain.tone.fill(Math.min(1, tone[f] / light[f]), 3 * t, 3 * t + 3);
    plain.glow.fill(Math.min(1, glow[f] / light[f]), 3 * t, 3 * t + 3);
  });
}

/** Three numbers to a corner, from one. */
const greys = (from: Float32Array) =>
  Float32Array.from(
    { length: 3 * from.length },
    (_, i) => from[Math.floor(i / 3)]
  );

function shaped({ place, normal, tone, glow }: Mesh) {
  const shape = new BufferGeometry();

  for (const [name, values] of [
    ["position", place],
    ["normal", normal],
    ["color", greys(tone)],
    ["glow", greys(glow)],
  ] as const)
    shape.setAttribute(name, new BufferAttribute(values, 3));

  return mergeVertices(shape, 1e-4);
}

/** With faces that lie flat together, and are of one tone, made into one. */
function merged(shape: BufferGeometry) {
  const place = shape.getAttribute("position").array;

  if (!(place instanceof Float32Array)) throw Error("Expected float positions");
  const colour = shape.getAttribute("color");
  const glow = shape.getAttribute("glow");
  const spots = MeshoptSimplifier.generatePositionRemap(place, 3);

  const tones = Float32Array.from(
    spots,
    (_, i) => colour.getX(i) + 2 * glow.getX(i)
  );

  const seams = new Set(spots.filter((spot, i) => tones[i] !== tones[spot]));

  const [corners] = MeshoptSimplifier.simplifyWithAttributes(
    Uint32Array.from(shape.index!.array),
    place,
    3,
    tones,
    1,
    [STILL],
    Uint8Array.from(spots, (s) => (seams.has(s) ? PROTECT : 0)),
    0,
    STILL,
    ["ErrorAbsolute", "Permissive"]
  );

  return apart(corners, shape, place);
}

/** Paints narrow faces that lie flush in a broader one as that one is. */
function painted(mesh: Mesh, width: number) {
  const { of, width: across, flush } = faces(mesh);

  for (let t = 0; t < of.length; t++) {
    if (across[of[t]] >= width) continue;
    const beside = flush.get(of[t]);

    if (beside === undefined) continue;
    mesh.tone.fill(mesh.tone[3 * beside], 3 * t, 3 * t + 3);
    mesh.glow.fill(mesh.glow[3 * beside], 3 * t, 3 * t + 3);
  }

  return mesh;
}

/**
 * `shape`, which is grey and flat-shaded, without the faces of it narrower than
 * `width` m.
 */
export function plainer(shape: BufferGeometry, width: number) {
  const source = mergeVertices(shape, 1e-6);
  const whole = merged(source);
  const views = windows(whole.place, width / 2);
  const flat = merged(shaped(painted(merged(source), width)));
  const { of, width: across } = faces(flat);
  const narrow = (t: number) => across[of[t]] < width;
  const keep = needed(flat, of, narrow, views, width);

  const broad = (_: number, i: number, size: number) => {
    const t = Math.floor(i / size);

    return !narrow(t) || keep.has(of[t]);
  };

  const left: Mesh = {
    place: flat.place.filter((v, i) => broad(v, i, 9)),
    normal: flat.normal.filter((v, i) => broad(v, i, 9)),
    tone: flat.tone.filter((v, i) => broad(v, i, 3)),
    glow: flat.glow.filter((v, i) => broad(v, i, 3)),
  };

  // All of it's narrower than that.
  if (!left.place.length) return shaped(whole);
  const plain = merged(shaped(left));
  matched(whole, plain, views);

  return shaped(plain);
}

/** The corners of a shape's triangles, three numbers each. */
export function cornersOf(shape: BufferGeometry) {
  const { array } = shape.getAttribute("position");
  const index = shape.index?.array;

  if (!index) return Float32Array.from(array);
  const corners = new Float32Array(3 * index.length);

  index.forEach((c, i) => {
    for (let k = 0; k < 3; k++) corners[3 * i + k] = array[3 * c + k];
  });

  return corners;
}

/**
 * How much of each of the triangles `behind` is hidden by what `plain` leaves
 * out of `shape`, such as the bars of a window, and how grey that was there.
 */
export function leftOut(
  shape: BufferGeometry,
  plain: BufferGeometry | undefined,
  behind: Float32Array,
  width: number
) {
  const whole = merged(mergeVertices(shape, 1e-6));
  const count = whole.place.length / 9;
  const share = new Float64Array(behind.length / 9);
  const grey = new Float64Array(behind.length / 9);

  const joined = (first: Float32Array) => {
    const all = new Float32Array(first.length + behind.length);
    all.set(first);
    all.set(behind, first.length);

    return all;
  };

  const left = plain ? cornersOf(plain) : new Float32Array(0);
  const [before, after] = [joined(whole.place), joined(left)];
  const normal = joined(whole.normal);
  normal.set(flatNormals(behind), whole.normal.length);
  const mesh = { ...whole, normal };
  const dots = new Float64Array(share.length);

  for (const view of windows(before, width / 2)) {
    const was = seen(before, view).triangle;
    const is = seen(after, view).triangle;

    for (let i = 0; i < is.length; i++) {
      const pane = is[i] - 1 - left.length / 9;

      if (!is[i] || pane < 0) continue;
      dots[pane]++;
      const old = was[i] - 1;

      if (!was[i] || old >= count) continue;
      share[pane]++;
      grey[pane] +=
        (whole.tone[3 * old] * lit(mesh, old, view)) /
        lit(mesh, count + pane, view);
    }
  }

  return { dots, share, grey };
}
