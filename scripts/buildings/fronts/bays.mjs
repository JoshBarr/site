// Walls that aren't four-cornered: with a step or a slope in them, or a corner
// cut out. The windows file can't lay anything out on one, so what's read there
// goes on panels of its own, just in front.
import { normalOf, UPRIGHT } from "./large.mjs";

/** Smaller walls than this aren't worth it, m2, nor narrower or lower, m. */
const LEAST = 6;
const NARROW = 1.1;
const LOW = 1.2;

/** Near enough one plane, by the cosine between them and how far off, m. */
const LEVEL = 0.9994;
const FLUSH = 0.25;

/** This close along a wall, or up it, they touch, m. */
const TOUCHING = 0.03;

/** They're looked up by squares of ground this wide, m. */
const SQUARE = 4;

/** Openings no further apart than this share a panel, m. */
const BESIDE = 0.2;

/**
 * How far a panel goes past its openings, m, or at the edge of a wall: draw.mjs
 * keeps them 6 cm clear of its ends.
 */
const MARGINS = [0.12, 0.07];

/** The squares of ground a piece of wall stands on, or right beside, by name. */
function cellsOf({ at }) {
  const keys = new Set();

  for (const [k, [x, , z]] of at.entries()) {
    const [X, , Z] = at[(k + 1) % 3];
    const steps = Math.ceil(Math.hypot(X - x, Z - z) / (SQUARE / 2)) || 1;

    for (let s = 0; s <= steps; s++)
      for (const dx of [-TOUCHING, TOUCHING])
        for (const dz of [-TOUCHING, TOUCHING])
          keys.add(
            Math.floor((x + ((X - x) * s) / steps + dx) / SQUARE) * 65536 +
              Math.floor((z + ((Z - z) * s) / steps + dz) / SQUARE)
          );
  }

  return keys;
}

const acrossOf = ([nx, nz]) => [nz, -nx];

/**
 * A tile's walls of odd shapes, from its upright triangles that aren't in
 * `paired`: `faces` by where they start in the index, corners `a` and `b` at
 * the left and the right, how far it `bulges` in front of a line between them,
 * and whether a spot is `inside`, in metres along from `a` and in height.
 */
export function oddFaces(index, point, paired) {
  const pieces = [];

  for (let i = 0; i < index.length; i += 3) {
    if (paired.has(i)) continue;
    const corners = [index[i], index[i + 1], index[i + 2]];
    const n = normalOf(point, ...corners);
    const size = Math.hypot(...n);

    if (size < 1e-3 || Math.abs(n[1]) > UPRIGHT * 0.1 * size) continue;
    const flat = Math.hypot(n[0], n[2]);
    const at = corners.map(point);
    const y = at.map((p) => p[1]);

    pieces.push({
      i,
      corners,
      at,
      normal: [n[0] / flat, n[2] / flat],
      area: size / 2,
      low: Math.min(...y),
      high: Math.max(...y),
    });
  }

  // By every square each passes through, or passes near.
  const cells = new Map();

  for (const piece of pieces)
    for (const key of cellsOf(piece))
      if (cells.has(key)) cells.get(key).push(piece);
      else cells.set(key, [piece]);

  // From the largest, whose plane the others have to be in.
  pieces.sort((p, q) => q.area - p.area || p.i - q.i);
  const taken = new Set();
  const found = [];

  for (const first of pieces) {
    if (taken.has(first)) continue;
    taken.add(first);
    const { normal, at: spot } = first;
    const across = acrossOf(normal);

    const reach = ({ at }) => {
      const u = at.map(
        ([x, , z]) =>
          (x - spot[0][0]) * across[0] + (z - spot[0][2]) * across[1]
      );

      return [Math.min(...u), Math.max(...u)];
    };

    const own = [{ piece: first, span: reach(first) }];

    for (const { piece, span } of own)
      for (const key of cellsOf(piece))
        for (const other of cells.get(key)) {
          if (
            taken.has(other) ||
            other.normal[0] * normal[0] + other.normal[1] * normal[1] < LEVEL ||
            other.low > piece.high + TOUCHING ||
            other.high < piece.low - TOUCHING ||
            other.at.some(
              ([x, , z]) =>
                Math.abs(
                  (x - spot[0][0]) * normal[0] + (z - spot[0][2]) * normal[1]
                ) > FLUSH
            )
          )
            continue;
          const [from, to] = reach(other);

          if (from > span[1] + TOUCHING || to < span[0] - TOUCHING) continue;
          taken.add(other);
          own.push({ piece: other, span: [from, to] });
        }

    const joined = own.map(({ piece }) => piece);
    const low = Math.min(...joined.map((piece) => piece.low));
    const high = Math.max(...joined.map((piece) => piece.high));

    const ends = joined
      .flatMap(({ corners, at }) => at.map((p, k) => ({ v: corners[k], p })))
      .map(({ v, p }) => ({ v, p, u: p[0] * across[0] + p[2] * across[1] }))
      .sort((p, q) => p.u - q.u);

    const [a, b] = [ends[0], ends.at(-1)];
    const width = Math.hypot(b.p[0] - a.p[0], b.p[2] - a.p[2]);

    if (
      joined.reduce((sum, { area }) => sum + area, 0) < LEAST ||
      width < NARROW ||
      high - low < LOW
    )
      continue;

    const right = [(b.p[0] - a.p[0]) / width, (b.p[2] - a.p[2]) / width];
    const out = [-right[1], right[0]];
    const from = ([x, , z], [r, s]) => (x - a.p[0]) * r + (z - a.p[2]) * s;

    const flat = joined.map(({ at }) => at.map((p) => [from(p, right), p[1]]));

    found.push({
      faces: joined.map(({ i }) => i),
      a: a.v,
      b: b.v,
      normal: out,
      right,
      low,
      high,
      width,
      bulges: Math.max(...ends.map(({ p }) => from(p, out))),
      inside: (u, y) =>
        flat.some((corner) =>
          corner.every(([u0, y0], k) => {
            const [u1, y1] = corner[(k + 1) % 3];
            const [du, dy] = [u1 - u0, y1 - y0];

            return du * (y - y0) - dy * (u - u0) > -0.02 * Math.hypot(du, dy);
          })
        ),
    });
  }

  return found;
}

/** Whether a wall has all of an opening, or of a panel. */
const holds = ({ inside }, { left, right, sill, head }) =>
  [left, right].every((u) => [sill, head].every((y) => inside(u, y))) &&
  inside((left + right) / 2, (sill + head) / 2);

/** Lengths to try a pane at, of its own, and the least it can be, m. */
const CUTS = [0.75, 0.5, 0.25];
const SHORTEST = 0.6;

/**
 * An opening as it is, where a wall has all of it. A glass wall's panes go on
 * to its edge, so one that crosses a slope is as much of itself as fits.
 */
function fitted(face, item) {
  if (holds(face, item)) return [item];

  if (item.kind !== "p") return [];
  const { sill, head } = item;

  for (const part of CUTS) {
    const tall = part * (head - sill);

    if (tall < SHORTEST) break;

    for (const some of [
      { ...item, head: sill + tall },
      { ...item, sill: head - tall },
    ])
      if (holds(face, some)) return [some];
  }

  return [];
}

/**
 * Openings `items` on an odd wall, by the panels they're to be on: a whole
 * wall of glass on one, unless that wouldn't fit.
 */
export function panels(face, items) {
  const left = new Set(items.flatMap((item) => fitted(face, item)));
  const found = [];

  for (const first of left) {
    left.delete(first);
    const own = [first];

    for (const p of own)
      for (const q of left)
        if (
          q.left < p.right + BESIDE &&
          q.right > p.left - BESIDE &&
          q.sill < p.head + BESIDE &&
          q.head > p.sill - BESIDE
        ) {
          left.delete(q);
          own.push(q);
        }

    const around = (some, margin) => ({
      left: Math.min(...some.map((o) => o.left)) - margin,
      right: Math.max(...some.map((o) => o.right)) + margin,
      sill: Math.min(...some.map((o) => o.sill)) - margin,
      head: Math.max(...some.map((o) => o.head)) + margin,
      items: some,
    });

    const whole = MARGINS.map((margin) => around(own, margin)).find((panel) =>
      holds(face, panel)
    );

    if (whole) found.push(whole);
    else found.push(...own.map((o) => around([o], MARGINS[1])));
  }

  return found;
}
