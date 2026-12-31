import { BufferAttribute, BufferGeometry } from "three/webgpu";
import type { Vec } from "./rooms";

// Panes side by side or over each other made into one, where they're flat and
// look the same. Frames are drawn by a pane's place among the rest, which runs
// on through all of them, so none are lost.

/** How far a corner can be from where it was, m. */
const MOVED = 0.01;

/** A corner no more off the line between those next to it isn't one, m. */
const STRAIGHT = 1e-4;

/** Corners nearer than this are the same one, m. */
const SAME = 1 / 256;

/** How much a pane's place can be off, in panes. */
const PLACED = 0.004;

const NAMES = ["look", "behind"] as const;

interface Corner {
  at: Vec;
  /** Its place among the panes, and their size. */
  pane: number[];
}

interface Piece {
  /** Four of them go round from the lowest on the left as it's looked at. */
  corners: Corner[];
  normal: number[];
  /** All its corners', in bytes. */
  bytes: number[][];
  area: number;
}

const from = ([a, b, c]: Vec, [x, y, z]: Vec): Vec => [x - a, y - b, z - c];

const cross = ([a, b, c]: Vec, [x, y, z]: Vec): Vec => [
  b * z - c * y,
  c * x - a * z,
  a * y - b * x,
];

/** How far a corner is from the line between two others, m. */
const bulge = (a: Vec, b: Vec, c: Vec) =>
  Math.hypot(...cross(from(a, b), from(a, c))) /
  Math.max(Math.hypot(...from(a, c)), 1e-9);

/** Without the corners that are only on the way from one to another. */
function cornersOnly(corners: Corner[]) {
  const left = [...corners];

  // One at a time, or two in the same place would both go.
  for (let i = left.length - 1; i >= 0; i--)
    if (
      bulge(left.at(i - 1)!.at, left[i].at, left[(i + 1) % left.length].at) <=
      STRAIGHT
    )
      left.splice(i, 1);

  return left;
}

/** The pieces of some panes' mesh, each a fan of its own corners. */
function piecesOf(shape: BufferGeometry) {
  const index = shape.index!.array;

  const [position, normal, pane, look, behind] = [
    "position",
    "normal",
    "pane",
    ...NAMES,
  ].map((name) => shape.getAttribute(name).array);

  const four = (values: ArrayLike<number>, i: number) =>
    [0, 1, 2, 3].map((k) => values[4 * i + k]);

  const three = (values: ArrayLike<number>, i: number): Vec => [
    values[3 * i],
    values[3 * i + 1],
    values[3 * i + 2],
  ];

  const pieces: Piece[] = [];

  for (let t = 0, end = 0; t < index.length; t = end) {
    const first = index[t];

    while (end < index.length && index[end] === first) end += 3;

    const corners = Array.from(
      { length: index[end - 1] - first + 1 },
      (_, k): Corner => ({
        at: three(position, first + k),
        pane: four(pane, first + k),
      })
    );

    const all = corners
      .slice(2)
      .map((corner, k): Vec =>
        cross(
          from(corners[0].at, corners[k + 1].at),
          from(corners[0].at, corner.at)
        )
      );

    const round = [0, 1, 2].map((k) =>
      all.reduce((sum, way) => sum + way[k], 0)
    );

    const only = cornersOnly(corners);

    if (only.length === 4) {
      // Up, and to the right of someone looking at it from outside.
      const right = [round[2], -round[0]];
      const size = Math.hypot(...right) || 1;

      const low = only.map(
        ({ at }) => at[1] + (at[0] * right[0] + at[2] * right[1]) / size
      );

      const start = low.indexOf(Math.min(...low));
      only.push(...only.splice(0, start));
    }

    pieces.push({
      corners: only.length > 2 ? only : corners,
      normal: four(normal, first),
      bytes: [four(look, first), four(behind, first)],
      area: Math.hypot(...round) / 2,
    });
  }

  return pieces;
}

/** Two pieces as one, if `b` carries on from `a` and looks `alike`, in bytes. */
function both(a: Piece, b: Piece, up: boolean, alike: number) {
  // The edge between them, by its corners in each, and those across from it.
  const [near, far, start, end] = up
    ? [
        [3, 2],
        [0, 1],
        [0, 1],
        [3, 2],
      ]
    : [
        [1, 2],
        [0, 3],
        [0, 3],
        [1, 2],
      ];

  if (
    a.normal.some((v, k) => Math.abs(v - b.normal[k]) > 1) ||
    a.bytes.some((own, i) =>
      own.some((v, k) => Math.abs(v - b.bytes[i][k]) > alike)
    )
  )
    return;

  for (const k of [0, 1]) {
    const [p, q] = [a.corners[far[k]], b.corners[end[k]]];
    const [m, n] = [a.corners[near[k]], b.corners[start[k]]];
    const whole = Math.hypot(...from(p.at, q.at));
    const part = Math.hypot(...from(p.at, m.at)) / whole;

    if (
      Math.hypot(...from(m.at, n.at)) > SAME ||
      bulge(p.at, m.at, q.at) > MOVED ||
      m.pane.some(
        (v, j) =>
          Math.abs(v - n.pane[j]) > PLACED ||
          Math.abs(p.pane[j] + (q.pane[j] - p.pane[j]) * part - v) > PLACED
      )
    )
      return;
  }

  const corners = [...a.corners];

  for (const k of [0, 1]) corners[near[k]] = b.corners[end[k]];
  const area = a.area + b.area;

  return {
    ...a,
    corners,
    area,
    bytes: a.bytes.map((own, i) =>
      own.map((v, k) => v + ((b.bytes[i][k] - v) * b.area) / area)
    ),
  };
}

/**
 * Makes one of panes in line, if each number of their `look` and `behind` is
 * within `alike` of the next one's, of 255.
 */
export function inLine(shape: BufferGeometry, alike: number) {
  let pieces: (Piece | undefined)[] = piecesOf(shape);

  const spot = (...corners: Corner[]) =>
    corners
      .flatMap(({ at }) => at.map((v) => Math.round(v / SAME / 2)))
      .join(" ");

  for (let had = Infinity; pieces.length < had;) {
    had = pieces.length;

    for (const up of [false, true]) {
      const starting = new Map<string, number>();

      pieces.forEach((piece, i) => {
        if (piece?.corners.length !== 4) return;
        const [a, b, , d] = piece.corners;
        starting.set(spot(a, up ? b : d), i);
      });

      for (let i = 0; i < pieces.length; i++)
        for (let own = pieces[i]; own?.corners.length === 4;) {
          const [, b, c, d] = own.corners;
          const next = starting.get(spot(up ? d : b, c)) ?? i;
          const other = next === i ? undefined : pieces[next];
          const one = other && both(own, other, up, alike);

          if (!one) break;
          pieces[next] = undefined;
          pieces[i] = own = one;
        }

      pieces = pieces.filter((piece) => piece);
    }
  }

  const left = pieces.filter((piece) => piece !== undefined);
  const count = left.reduce((sum, { corners }) => sum + corners.length, 0);
  const position = new Float32Array(3 * count);
  const pane = new Float32Array(4 * count);
  const normal = new Int8Array(4 * count);
  const bytes = NAMES.map(() => new Uint8Array(4 * count));
  const index: number[] = [];
  let i = 0;

  for (const { corners, ...piece } of left) {
    for (let c = 2; c < corners.length; c++) index.push(i, i + c - 1, i + c);

    for (const corner of corners) {
      position.set(corner.at, 3 * i);
      pane.set(corner.pane, 4 * i);
      normal.set(piece.normal, 4 * i);

      for (const [k, all] of bytes.entries())
        all.set(piece.bytes[k].map(Math.round), 4 * i);
      i++;
    }
  }

  const one = new BufferGeometry();
  one.setAttribute("position", new BufferAttribute(position, 3));
  one.setAttribute("normal", new BufferAttribute(normal, 4, true));
  one.setAttribute("pane", new BufferAttribute(pane, 4));
  NAMES.forEach((name, k) =>
    one.setAttribute(name, new BufferAttribute(bytes[k], 4, true))
  );
  one.setIndex(new BufferAttribute(Uint32Array.from(index), 1));

  return one;
}
