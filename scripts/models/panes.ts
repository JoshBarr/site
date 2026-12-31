import { BufferAttribute, BufferGeometry } from "three/webgpu";
import { Rays } from "./rays";
import { array, together, type Vec } from "./rooms";

// The glass of a building modelled by hand, for when it's too far off to see
// into and its rooms aren't drawn (rooms.ts): solid, and as if they were still
// behind it. Its panes are cut up by what is. First along the outlines of what
// stands flat just inside, as a brace or the edge of a floor does, and then
// between one room and the next, each piece with the grey and the glow of its
// own on average.

/** How each pane's looked through: turned from square on, and down, radians. */
const TURNS = [-0.95, -0.45, 0.05, 0.55];
const DOWNS = [-0.06, 0.16, 0.42];

/** What's in a pane that's looked right through, or on to the council's walls. */
const THROUGH = 0.3;
const COUNCIL = 0.2;

/**
 * What stands flat this near behind a pane, m, and square to it but for so much,
 * is cut out along its own outline, if it's this big and this wide.
 */
const FLAT = 0.6;
const SQUARE = 0.97;
const BIG = 0.15;
const WIDE = 0.12;

/**
 * The narrowest piece of a pane there's any use in cutting out, m, and how much
 * of another room's difference it has to have from what's round it.
 */
const THIN = 0.08;
const UNLIKE = 0.3;

/** From further off, one that's all but this share of a pane is all of it. */
const NEARLY = 0.15;

/**
 * Rooms are looked for behind a sheet of glass every so often, m, and it's cut
 * where one ends: to this many halvings of that.
 */
const EVERY = 0.8;
const HALVINGS = 5;

/**
 * And from this many places about each of those, so that a brace or a mullion
 * that some look on to isn't taken for a room.
 */
const ABOUT = 6;

/**
 * What's behind it is another room if its grey or its glow is this much off, in
 * square roots.
 */
const TONE_OFF = 0.1;
const GLOW_OFF = 0.07;

/**
 * A room can be seen into from where it's this many pixels high, if it's no
 * higher or lower than these, m.
 */
const PIXELS = 10;
const HEIGHTS = [1.6, 4];

/** The most metres a pixel a pane's `open` can say. */
export const OPEN_RANGE = 0.5;

/** Darker greys closer together, for a byte. */
const packed = (v: number) => Math.sqrt(Math.min(Math.max(v, 0), 1));

/** A corner of a pane: where it is, and its place among the panes. */
interface Corner {
  at: Vec;
  pane: [number, number];
}

interface Pane {
  corners: Corner[];
  facing: Vec;
  size: [number, number];
  look: number[];
}

/** The panes as they were put together, each a fan of triangles (shapes.ts). */
function panesIn(glass: BufferGeometry) {
  const [position, normal, pane, look] = [
    "position",
    "normal",
    "pane",
    "look",
  ].map((name) => array(glass, name));

  const corner = (i: number): Corner => ({
    at: [position[3 * i], position[3 * i + 1], position[3 * i + 2]],
    pane: [pane[4 * i], pane[4 * i + 1]],
  });

  const same = (i: number, j: number) =>
    [0, 1, 2].every((k) => position[3 * i + k] === position[3 * j + k]) &&
    [0, 1, 2, 3].every((k) => look[4 * i + k] === look[4 * j + k]);

  const panes: Pane[] = [];

  for (let i = 0; i < position.length / 3; i += 3) {
    const last = panes.at(-1);

    if (
      last &&
      same(i, i - 3) &&
      same(i + 1, i - 1) &&
      pane[4 * i + 2] === pane[4 * i - 2]
    ) {
      last.corners.push(corner(i + 2));
      continue;
    }

    panes.push({
      corners: [corner(i), corner(i + 1), corner(i + 2)],
      facing: [normal[3 * i], normal[3 * i + 1], normal[3 * i + 2]],
      size: [pane[4 * i + 2], pane[4 * i + 3]],
      look: [...look.subarray(4 * i, 4 * i + 4)],
    });
  }

  return panes;
}

/** A pane in two, along the line where `side` is none: what's over it first. */
function cut(corners: Corner[], side: (corner: Corner) => number) {
  const halves: [Corner[], Corner[]] = [[], []];

  corners.forEach((p, i) => {
    const q = corners[(i + 1) % corners.length];
    const [a, b] = [side(p), side(q)];

    if (a >= 0) halves[0].push(p);

    if (a <= 0) halves[1].push(p);

    if (a * b < 0) {
      const t = a / (a - b);
      const mid = (u: number, v: number) => u + (v - u) * t;

      const met: Corner = {
        at: [
          mid(p.at[0], q.at[0]),
          mid(p.at[1], q.at[1]),
          mid(p.at[2], q.at[2]),
        ],
        pane: [mid(p.pane[0], q.pane[0]), mid(p.pane[1], q.pane[1])],
      };

      halves[0].push(met);
      halves[1].push(met);
    }
  });

  return halves.map((half) => (half.length > 2 ? half : undefined));
}

/** The grey and the glow of what's behind some glass, in square roots. */
type Behind = [tone: number, glow: number];

const off = ([a, b]: Behind, [c, d]: Behind) =>
  Math.max(Math.abs(a - c) / TONE_OFF, Math.abs(b - d) / GLOW_OFF);

/** Places in a square that's one across, as evenly as any number of them can be. */
const around = (i: number, axis: number) =>
  (0.5 + i * [0.7548776662, 0.5698402909][axis]) % 1;

/** The middle of a flat shape. */
const middleOf = (corners: Corner[]): Vec => {
  const sum = (k: number) =>
    corners.reduce((sum, { at }) => sum + at[k], 0) / corners.length;

  return [sum(0), sum(1), sum(2)];
};

/** Some of a sheet's looks, from one across and up to another. */
type Block = [left: number, foot: number, right: number, top: number];

/** Which way is across a flat pane, and which way's up it. */
function axesOf([x, y, z]: Vec): [Vec, Vec] {
  const flat = Math.hypot(x, z);
  const across: Vec = flat > 1e-3 ? [z / flat, 0, -x / flat] : [1, 0, 0];

  return [
    across,
    [
      y * across[2] - z * across[1],
      z * across[0] - x * across[2],
      x * across[1] - y * across[0],
    ],
  ];
}

/**
 * Cuts a sheet of glass up by the rooms behind it, as each is as bright all
 * over as the next is dark. `seen` is what's behind it at a place.
 */
function byRoom(
  { corners, facing }: Pane,
  seen: (at: Vec) => Behind,
  grain: number
): { corners: Corner[]; behind: Behind }[] {
  const axes = axesOf(facing);

  const measures = axes.map(
    ([x, y, z]) =>
      ({ at }: Corner) =>
        at[0] * x + at[1] * y + at[2] * z
  );

  const spans = measures.map((measure) => {
    const all = corners.map(measure);
    const low = Math.min(...all);
    const size = Math.max(...all) - low;
    const count = Math.max(1, Math.round(size / (EVERY * grain)));

    return { low, count, step: size / count, from: measure(corners[0]) };
  });

  const place = (across: number, up: number): Vec => {
    const [u, v] = [across - spans[0].from, up - spans[1].from];
    const [x, y, z] = corners[0].at;
    const [a, b] = axes;

    return [
      x + a[0] * u + b[0] * v,
      y + a[1] * u + b[1] * v,
      z + a[2] * u + b[2] * v,
    ];
  };

  const middle = (axis: number, i: number) =>
    spans[axis].low + (i + 0.5) * spans[axis].step;

  const [wide, high] = spans.map(({ count }) => count);

  const outline = corners.map((corner) => measures.map((of) => of(corner)));

  /** Not past the slope of a gable, say. Corners go round either way. */
  const within = (across: number, up: number) => {
    let [left, right] = [false, false];

    outline.forEach(([u, v], i) => {
      const [x, y] = outline[(i + 1) % outline.length];
      const side = (x - u) * (up - v) - (y - v) * (across - u);
      left ||= side > 0;
      right ||= side < 0;
    });

    return !(left && right);
  };

  /** What's seen from each place about each look's own. */
  const all = Array.from({ length: wide * high }, (_, i) =>
    Array.from({ length: ABOUT }, (_, j) => {
      const across = spans[0].low + ((i % wide) + around(j, 0)) * spans[0].step;

      const up =
        spans[1].low + (Math.floor(i / wide) + around(j, 1)) * spans[1].step;

      return within(across, up)
        ? { across, up, behind: seen(place(across, up)) }
        : undefined;
    }).filter((there) => there !== undefined)
  );

  /** The one of those that's most like the rest. */
  const looks = all.map((places) => {
    let least = Infinity;
    let typical: Behind | undefined;

    for (const { behind } of places) {
      const apart = places.reduce((sum, p) => sum + off(p.behind, behind), 0);

      if (apart < least) [least, typical] = [apart, behind];
    }

    return typical;
  });

  const parts: { corners: Corner[]; behind: Behind }[] = [];

  /** Where one room gives way to the next, between two looks. */
  const edge = (axis: number, line: number, [l, f, r, t]: Block) => {
    let most = 0;
    let row = 0;

    const at = (i: number, j: number) =>
      looks[axis ? i * wide + j : j * wide + i];

    for (let j = axis ? l : f; j < (axis ? r : t); j++) {
      const [one, two] = [at(line - 1, j), at(line, j)];
      const change = one && two ? off(one, two) : 0;

      if (change > most) [most, row] = [change, j];
    }

    let [low, top] = [middle(axis, line - 1), middle(axis, line)];
    const [before, after] = [at(line - 1, row), at(line, row)];
    const other = middle(1 - axis, row);

    if (!before || !after) return (low + top) / 2;

    for (let i = 0; i < HALVINGS; i++) {
      const mid = (low + top) / 2;
      const there = seen(axis ? place(other, mid) : place(mid, other));

      if (off(there, before) < off(there, after)) low = mid;
      else top = mid;
    }

    return (low + top) / 2;
  };

  /** What's behind a part of it on average, from all the places that are in it. */
  const over = (part: Corner[], [l, f, r, t]: Block, edges: Block): Behind => {
    let [tone, glow, count] = [0, 0, 0];

    for (let j = f; j < t; j++)
      for (let i = l; i < r; i++)
        for (const { across, up, behind } of all[j * wide + i])
          if (
            across >= edges[0] &&
            up >= edges[1] &&
            across <= edges[2] &&
            up <= edges[3]
          ) {
            tone += behind[0] ** 2;
            glow += behind[1] ** 2;
            count++;
          }

    return count
      ? [packed(tone / count), packed(glow / count)]
      : seen(middleOf(part));
  };

  const visit = (part: Corner[], block: Block, edges: Block) => {
    const [l, f, r, t] = block;

    /** Sums, and of squares, up to each line along an axis. */
    const sums = [r - l, t - f].map((n) =>
      Array.from({ length: n + 1 }, () => [0, 0, 0, 0])
    );

    for (let j = f; j < t; j++)
      for (let i = l; i < r; i++) {
        const look = looks[j * wide + i];

        if (!look) continue;
        const [tone, glow] = look;
        const [a, b] = [tone / TONE_OFF, glow / GLOW_OFF];

        for (const sum of [sums[0][i - l + 1], sums[1][j - f + 1]]) {
          sum[0] += a;
          sum[1] += b;
          sum[2] += a * a + b * b;
          sum[3]++;
        }
      }

    for (const lines of sums)
      for (let i = 1; i < lines.length; i++)
        for (let k = 0; k < 4; k++) lines[i][k] += lines[i - 1][k];

    const whole = sums[0][r - l];

    const mean: Behind = [
      (whole[0] / whole[3]) * TONE_OFF,
      (whole[1] / whole[3]) * GLOW_OFF,
    ];

    let worst = 0;

    for (let j = f; j < t; j++)
      for (let i = l; i < r; i++) {
        const look = looks[j * wide + i];

        if (look) worst = Math.max(worst, off(look, mean));
      }

    const spread = ([a, b, c, n]: number[]) =>
      n ? c - (a * a + b * b) / n : 0;

    let best = { axis: 0, line: 0, left: Infinity };

    if (worst > 1)
      for (const [axis, lines] of sums.entries())
        for (let i = 1; i < lines.length - 1; i++) {
          const left =
            spread(lines[i]) + spread(whole.map((v, k) => v - lines[i][k]));

          if (left < best.left) best = { axis, line: i, left };
        }

    if (!best.line) {
      parts.push({ corners: part, behind: over(part, block, edges) });

      return;
    }

    const { axis } = best;
    const line = best.line + (axis ? f : l);
    const where = edge(axis, line, block);
    const [after, before] = cut(part, (c) => measures[axis](c) - where);

    /** What's to either side of a line along the axis. */
    const split = ([l, f, r, t]: Block, line: number): [Block, Block] =>
      axis
        ? [
            [l, f, r, line],
            [l, line, r, t],
          ]
        : [
            [l, f, line, t],
            [line, f, r, t],
          ];

    const [first, second] = split(block, line);
    const [left, right] = split(edges, where);

    if (after) visit(after, second, right);

    if (before) visit(before, first, left);
  };

  visit(
    corners,
    [0, 0, wide, high],
    [-Infinity, -Infinity, Infinity, Infinity]
  );

  return parts;
}

/** How big a flat shape is, m2. */
function areaOf(corners: Vec[]) {
  const [a] = corners;
  let area = 0;

  for (let i = 2; i < corners.length; i++) {
    const [b, c] = [corners[i - 1], corners[i]];
    const [ux, uy, uz] = b.map((v, k) => v - a[k]);
    const [vx, vy, vz] = c.map((v, k) => v - a[k]);
    area +=
      Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
  }

  return area;
}

const sizeOf = (corners: Corner[]) => areaOf(corners.map(({ at }) => at));

/** How narrow it is, about: its area by its longest side. */
const widthOf = (corners: Vec[]) =>
  areaOf(corners) /
  Math.max(
    ...corners.map((p, i) =>
      Math.hypot(...from(p, corners[(i + 1) % corners.length]))
    )
  );

/** Something flat behind a pane, with corners that go round it. */
interface Flat {
  corners: Vec[];
  facing: Vec;
  triangles: number[];
  behind: Behind;
}

const dot = ([a, b, c]: Vec, [x, y, z]: Vec) => a * x + b * y + c * z;

const cross = ([a, b, c]: Vec, [x, y, z]: Vec): Vec => [
  b * z - c * y,
  c * x - a * z,
  a * y - b * x,
];

const from = ([a, b, c]: Vec, [x, y, z]: Vec): Vec => [x - a, y - b, z - c];

/** The flat things in a model that are big enough, put together again. */
function flatsIn(corners: Float32Array, tone: (t: number) => Behind) {
  const flats: Flat[] = [];
  let last: Flat | undefined;

  const corner = (t: number, k: number): Vec => [
    corners[9 * t + 3 * k],
    corners[9 * t + 3 * k + 1],
    corners[9 * t + 3 * k + 2],
  ];

  const same = (p: Vec, q: Vec) => p.every((v, k) => v === q[k]);

  for (let t = 0; t < corners.length / 9; t++) {
    const [a, b, c] = [corner(t, 0), corner(t, 1), corner(t, 2)];
    const across = cross(from(a, b), from(a, c));
    const size = Math.hypot(...across);

    if (!size) continue;
    const facing: Vec = [across[0] / size, across[1] / size, across[2] / size];
    const behind = tone(t);

    // Another of the same fan, if it's still a flat shape with no hollows.
    if (
      last &&
      same(a, last.corners[0]) &&
      same(b, last.corners.at(-1)!) &&
      dot(facing, last.facing) > 0.9999 &&
      off(behind, last.behind) === 0 &&
      [
        cross(from(last.corners.at(-2)!, b), from(b, c)),
        cross(from(c, a), from(a, last.corners[1])),
      ].every((turn) => dot(turn, facing) >= 0)
    ) {
      last.corners.push(c);
      last.triangles.push(t);
      continue;
    }

    last = { corners: [a, b, c], facing, triangles: [t], behind };
    flats.push(last);
  }

  return flats.filter(
    ({ corners }) => areaOf(corners) >= BIG && widthOf(corners) >= WIDE
  );
}

/** Cuts a flat thing's outline out of some of a pane: the rest, and what's cut. */
function cutOut(part: Corner[], { corners, facing }: Flat) {
  const edges = corners
    .map((p, i) => [p, from(p, corners[(i + 1) % corners.length])] as const)
    // Its long sides first, so that what's left is in fewer pieces.
    .sort(([, a], [, b]) => Math.hypot(...b) - Math.hypot(...a));

  const rest: Corner[][] = [];
  let inside: Corner[] | undefined = part;

  for (const [p, along] of edges) {
    const inward = cross(facing, along);
    const size = Math.hypot(...inward);

    const [within, without] = cut(inside, ({ at }) => {
      const side = dot(from(p, at), inward) / size;

      return Math.abs(side) < 1e-3 ? 0 : side;
    });

    if (without) rest.push(without);
    inside = within;

    if (!inside) return;
  }

  return widthOf(inside.map(({ at }) => at)) < THIN
    ? undefined
    : { rest, inside };
}

/** What other models have about one: nine numbers a triangle, and its look. */
export interface Nearby {
  corners: Float32Array;
  /** The grey and the glow of each triangle. */
  looks: Float32Array;
}

export interface Panes {
  /** Each pane's corners, and its triangles. */
  shape: BufferGeometry;
  /** They're all solid from here on out, m a pixel. */
  open: number;
}

/** The ways a pane's looked through, by which way it faces: out. */
const waysIn = ([x, , z]: Vec) => {
  const straight = Math.atan2(-z, -x);

  return TURNS.flatMap((turn) =>
    DOWNS.map((down): Vec => [
      Math.cos(straight + turn) * Math.cos(down),
      -Math.sin(down),
      Math.sin(straight + turn) * Math.cos(down),
    ])
  );
};

/**
 * A model's panes, cut up by the rooms behind them, with the grey and the glow
 * of what's in each: `behind`, as `look`'s grey in square roots, and with `open`
 * as the share of OPEN_RANGE it is. The rooms can be `nearby` models' too: some
 * glass is one, and what's lit behind it another. For further off, `grain` has
 * them cut by only what's that many times as big.
 */
export function panesOf(
  glass: BufferGeometry,
  solid: BufferGeometry,
  around: Float32Array,
  nearby?: Nearby,
  grain = 1
): Panes {
  const corners = array(solid, "position");
  const tones = array(solid, "color");
  const glows = array(solid, "glow");
  const others = nearby?.corners ?? new Float32Array(0);
  const own = corners.length / 9;
  const known = own + others.length / 9;
  const rays = new Rays(together(corners, others, around));

  const flats = flatsIn(corners, (t) => [
    packed(tones[9 * t]),
    packed(glows[9 * t]),
  ]);

  /**
   * What's seen from `from` through a pane, on average, but for what's been cut
   * out of it by itself already, in `gone`.
   */
  const seen = (from: Vec, facing: Vec, gone: Set<number>): Behind => {
    const ways = waysIn(facing);
    const all = ways.map((way) => rays.first(from, way));
    const rest = all.filter((t) => !gone.has(t));
    const counted = rest.length ? rest : all;
    let [tone, glow] = [0, 0];

    for (const t of counted)
      if (t < 0) tone += THROUGH;
      else if (t < own) {
        tone += tones[9 * t];
        glow += glows[9 * t];
      } else if (nearby && t < known) {
        tone += nearby.looks[2 * (t - own)];
        glow += nearby.looks[2 * (t - own) + 1];
      } else tone += COUNCIL;

    return [packed(tone / counted.length), packed(glow / counted.length)];
  };

  /** Whether there's a wall between a pane and what's `back` behind it, m. */
  const hidden = (corners: Corner[], [x, y, z]: Vec, back: number) => {
    const middle = middleOf(corners);

    return corners.every(
      ({ at }) =>
        rays.first(
          [
            (middle[0] + at[0]) / 2,
            (middle[1] + at[1]) / 2,
            (middle[2] + at[2]) / 2,
          ],
          [-x, -y, -z],
          back - 0.01,
          true
        ) >= 0
    );
  };

  const outlined = panesIn(glass).map((pane) => {
    const { facing } = pane;
    const at = dot(facing, pane.corners[0].at);

    const behind = flats
      .map((flat) => ({ flat, back: at - dot(facing, flat.corners[0]) }))
      .filter(
        ({ flat, back }) =>
          back > 0.002 &&
          back < FLAT &&
          Math.abs(dot(flat.facing, facing)) > SQUARE
      )
      .sort((a, b) => a.back - b.back);

    let rest = [pane.corners];
    const gone = new Set<number>();
    const parts: { corners: Corner[]; behind: Behind }[] = [];

    for (const { flat, back } of behind)
      rest = rest.flatMap((part) => {
        const pieces = cutOut(part, flat);

        if (!pieces) return [part];

        const [most] = pieces.rest.sort((a, b) => sizeOf(b) - sizeOf(a));

        if (
          hidden(pieces.inside, facing, back) ||
          (most &&
            off(flat.behind, seen(middleOf(most), facing, gone)) < UNLIKE)
        )
          return [part];

        const { inside } = pieces;
        const all = grain > 1 && sizeOf(inside) > (1 - NEARLY) * sizeOf(part);

        if (
          !all &&
          (sizeOf(inside) < BIG * grain ** 2 ||
            widthOf(inside.map(({ at }) => at)) < WIDE * grain)
        )
          return [part];

        parts.push({ corners: all ? part : inside, behind: flat.behind });

        for (const t of flat.triangles) gone.add(t);

        return all ? [] : pieces.rest;
      });

    return { pane, gone, parts, rest };
  });

  const panes = outlined.flatMap(({ pane, gone, parts, rest }) =>
    [
      ...parts,
      ...rest.flatMap((corners) =>
        byRoom({ ...pane, corners }, (at) => seen(at, pane.facing, gone), grain)
      ),
    ].map((part) => ({ ...pane, ...part }))
  );

  let heights = 0;
  let total = 0;

  for (const { corners, facing } of panes) {
    const area = sizeOf(corners);
    const middle = middleOf(corners);

    // Its room's height, a step in from it.
    const inside: Vec = [
      middle[0] - facing[0] * 0.9,
      middle[1],
      middle[2] - facing[2] * 0.9,
    ];

    const [up, down] = [1, -1].map((y) =>
      rays.first(inside, [0, y, 0], 30) < 0 ? 0 : rays.distance
    );

    if (up && down) {
      heights += area * (up + down);
      total += area;
    }
  }

  const high = Math.min(
    Math.max(total ? heights / total : 0, HEIGHTS[0]),
    HEIGHTS[1]
  );

  // As a byte has it.
  const share = Math.floor((high / PIXELS / OPEN_RANGE) * 255);
  const count = panes.reduce((sum, { corners }) => sum + corners.length, 0);
  const position = new Float32Array(3 * count);
  const normal = new BufferAttribute(new Int8Array(4 * count), 4, true);
  const pane = new Float32Array(4 * count);
  const look = new BufferAttribute(new Uint8Array(4 * count), 4, true);
  const behind = new BufferAttribute(new Uint8Array(4 * count), 4, true);
  const index: number[] = [];
  let i = 0;

  for (const { corners, facing, size, look: own, behind: room } of panes) {
    const [tone, ...rest] = own;

    for (let c = 2; c < corners.length; c++) index.push(i, i + c - 1, i + c);

    for (const { at, pane: place } of corners) {
      position.set(at, 3 * i);
      normal.setXYZ(i, ...facing);
      pane.set([...place, ...size], 4 * i);
      look.setXYZW(i, packed(tone), rest[0], rest[1], rest[2]);
      behind.setXYZW(i, ...room, share / 255, 0);
      i++;
    }
  }

  const shape = new BufferGeometry();
  shape.setAttribute("position", new BufferAttribute(position, 3));
  shape.setAttribute("normal", normal);
  shape.setAttribute("pane", new BufferAttribute(pane, 4));
  shape.setAttribute("look", look);
  shape.setAttribute("behind", behind);
  shape.setIndex(new BufferAttribute(Uint32Array.from(index), 1));

  return { shape, open: (share / 255) * OPEN_RANGE };
}
