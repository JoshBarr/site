import type {
  ModelBuilder,
  Vec,
} from "../../../../src/components/scene/models/builder";
import { type Elevation, head, type Opening, type Span } from "./elevation";
import { around, bar, patch, rim, sheet } from "./officeFronts";
import type { Place } from "./plan";
import type { Look, PaneBuilder } from "./shapes";
import { roll } from "./weathered";

// What Cuba Street's banks and hotels share: cornices that turn corners,
// columns with leafy or scrolled heads, balustrades, sash windows, and shops
// under a verandah.

const PANES: Look = { tone: 0.035, day: 0.62, night: 0.12, mesh: 0 };

/** Round the near half of a column. */
const HALF = [-1, -0.62, 0, 0.62, 1];

/** Flutes, as facets lit and shaded in turn. */
const FLUTED = Array.from({ length: 12 }, (_, i) =>
  Math.sin(((i / 11) * 2 - 1) * (Math.PI / 2))
);

const darker = (tone: number, by: number) =>
  Math.round((tone & 255) * by) * 0x010101;

/** A line of walls moved `out` m from itself, its corners still sharp. */
export function moved(line: readonly Place[], out: number): Place[] {
  const ways = line.slice(1).map(([x, z], i): Place => {
    const [dx, dz] = [x - line[i][0], z - line[i][1]];
    const length = Math.hypot(dx, dz);

    return [-dz / length, dx / length];
  });

  return line.map(([x, z], i) => {
    const p = ways[Math.max(i - 1, 0)];
    const q = ways[Math.min(i, ways.length - 1)];
    const k = out / (1 + p[0] * q[0] + p[1] * q[1]);

    return [x + (p[0] + q[0]) * k, z + (p[1] + q[1]) * k];
  });
}

/** How far it is from one place to another: a wall's end to its corner, say. */
export const apart = (p: Place, q: Place) =>
  Math.hypot(p[0] - q[0], p[1] - q[1]);

/** An outline of [out, up] from its foot to its top, run round some walls. */
export function course(
  b: ModelBuilder,
  line: readonly Place[],
  outline: readonly Span[],
  { back = 0, caps = true }: { back?: number; caps?: boolean } = {}
) {
  const runs = outline.map(([v]) => moved(line, v));
  const last = line.length - 1;

  for (let k = 1; k < outline.length; k++) {
    const [low, high] = [outline[k - 1], outline[k]];

    for (let i = 1; i < line.length; i++) {
      const [p, q] = [line[i - 1], line[i]];
      const length = Math.hypot(q[0] - p[0], q[1] - p[1]);

      const way: Place = [-(q[1] - p[1]) / length, (q[0] - p[0]) / length];

      const corners: Vec[] = [
        [runs[k - 1][i - 1][0], low[1], runs[k - 1][i - 1][1]],
        [runs[k - 1][i][0], low[1], runs[k - 1][i][1]],
        [runs[k][i][0], high[1], runs[k][i][1]],
        [runs[k][i - 1][0], high[1], runs[k][i - 1][1]],
      ];

      // It faces out where it goes up, up where it goes in and down where out.
      const [up, over] = [high[1] - low[1], high[0] - low[0]];
      const middle = corners[0].map((n, j) => (n + corners[2][j]) / 2);
      b.polygon(
        [middle[0] - way[0] * up, middle[1] + over, middle[2] - way[1] * up],
        corners
      );
    }

    if (!caps) continue;
    const inner = moved(line, back);

    for (const [i, on] of [
      [0, 1],
      [last, last - 1],
    ])
      b.polygon(
        [line[on][0], low[1], line[on][1]],
        [
          [inner[i][0], low[1], inner[i][1]],
          [runs[k - 1][i][0], low[1], runs[k - 1][i][1]],
          [runs[k][i][0], high[1], runs[k][i][1]],
          [inner[i][0], high[1], inner[i][1]],
        ]
      );
  }
}

/** The near half of something turned, from [up, radius]s: an urn or a base. */
export function turned(
  wall: Elevation,
  [u, v]: Span,
  outline: readonly Span[],
  steps: readonly number[] = HALF,
  paint?: (facet: number) => number
) {
  for (let i = 1; i < steps.length; i++) {
    if (paint) wall.b.use(paint(i));

    const [s, t] = [steps[i - 1], steps[i]];
    const [near, far] = [s, t].map((n) => Math.sqrt(1 - n * n));

    for (let k = 1; k < outline.length; k++) {
      const [[y, r], [z, q]] = [outline[k - 1], outline[k]];

      wall.face(
        [
          [u + s * r, y, v + near * r],
          [u + t * r, y, v + far * r],
          [u + t * q, z, v + far * q],
          [u + s * q, z, v + near * q],
        ],
        [((s + t) / 2) * (z - y), r - q, ((near + far) / 2) * (z - y)]
      );
    }
  }
}

interface Column {
  tone: number;
  radius: number;
  /** Out from the wall to its middle. */
  v?: number;
  fluted?: boolean;
  /** What's on its head: leaves, or two scrolls. */
  order?: "leaves" | "scrolls";
}

/** A column that's half in the wall, with its base and its head. */
export function column(
  wall: Elevation,
  u: number,
  [foot, top]: Span,
  { tone, radius, v = 0, fluted = true, order = "leaves" }: Column
) {
  const { b } = wall;
  const wide = radius * 1.32;
  const neck = top - radius * (order === "leaves" ? 2.3 : 1);

  b.use(tone);
  wall.block(around(u, wide), [foot, foot + radius * 0.3], v + wide);
  turned(
    wall,
    [u, v],
    [
      [foot + radius * 0.3, radius * 1.26],
      [foot + radius * 0.55, radius * 1.26],
      [foot + radius * 0.72, radius * 1.06],
      [foot + radius * 0.86, radius],
    ]
  );

  turned(
    wall,
    [u, v],
    [
      [foot + radius * 0.86, radius],
      [neck, radius * 0.88],
    ],
    fluted ? FLUTED : HALF,
    fluted ? (i) => (i % 2 ? tone : darker(tone, 0.74)) : undefined
  );
  b.use(tone);

  if (order === "scrolls") {
    wall.block(
      around(u, radius * 1.05),
      [neck, top - radius * 0.34],
      v + radius
    );

    for (const side of [-1, 1])
      wall.disc(
        u + side * radius * 0.92,
        neck + radius * 0.32,
        radius * 0.44,
        v + radius * 1.16,
        {
          sides: 8,
          back: v,
        }
      );
    wall.block(
      around(u, radius * 1.3),
      [top - radius * 0.3, top],
      v + radius * 1.2
    );

    return;
  }

  turned(
    wall,
    [u, v],
    [
      [neck, radius * 1.02],
      [neck + radius * 0.12, radius * 1.02],
      [neck + radius * 0.14, radius * 0.88],
      [top - radius * 0.3, radius * 1.12],
    ]
  );

  // Two rows of leaves that lean out at their tips, and scrolls at the corners.
  for (const [low, tall, from, lean, count, off] of [
    [0.14, 0.8, 0.92, 0.34, 4, 0],
    [0.62, 0.92, 0.96, 0.4, 3, 0],
  ] as const)
    for (let i = 0; i < count; i++) {
      const angle = Math.PI * ((i + 0.5 + off) / count);
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      const y = neck + radius * low;
      const half = radius * 0.27;

      const at = (reach: number, side: number, up: number) =>
        [
          u + cos * reach * radius - sin * side * half,
          y + up * radius,
          v + sin * reach * radius + cos * side * half,
        ] as const;

      b.use(darker(tone, i % 2 ? 1.08 : 0.94));
      wall.face(
        [
          at(from, -1, 0),
          at(from, 1, 0),
          at(from + lean, 0.8, tall),
          at(from + lean, -0.8, tall),
        ],
        [cos, -0.2, sin]
      );
      wall.face(
        [
          at(from + lean, -0.8, tall),
          at(from + lean, 0.8, tall),
          at(from, 0.6, tall + 0.06),
          at(from, -0.6, tall + 0.06),
        ],
        [0, 1, 0]
      );
    }

  b.use(tone);

  for (const side of [-1, 1])
    wall.disc(
      u + side * radius * 1.12,
      top - radius * 0.52,
      radius * 0.3,
      v + radius * 1.22,
      {
        sides: 7,
        back: v + radius * 0.5,
      }
    );
  wall.block(
    around(u, radius * 1.42),
    [top - radius * 0.26, top],
    v + radius * 1.34
  );
}

/** A flat pilaster, its head a little wider, with grooves if it's fluted. */
export function pilaster(
  wall: Elevation,
  u: number,
  half: number,
  [foot, top]: Span,
  v: number,
  {
    tone,
    back = 0,
    grooves = 0,
    order,
  }: {
    tone: number;
    back?: number;
    grooves?: number;
    order?: "leaves" | "scrolls";
  }
) {
  const { b } = wall;
  const tall = order === "leaves" ? half * 2.1 : half * 0.75;
  const neck = top - tall;
  b.use(tone);
  wall.block(around(u, half), [foot, top], v, back, "upright");
  wall.block(
    around(u, half * 1.16),
    [foot, foot + half * 0.5],
    v + half * 0.14,
    back
  );

  if (grooves) {
    b.use(darker(tone, 0.72));
    const every = (half * 1.8) / grooves;

    for (let i = 0; i < grooves; i++)
      patch(
        wall,
        around(u - half * 0.9 + every * (i + 0.5), every * 0.24),
        [foot + half * 0.75, neck - half * 0.15],
        v + 0.006
      );
    b.use(tone);
  }

  if (!order) return;

  wall.block(
    around(u, half * 1.24),
    [top - half * 0.24, top],
    v + half * 0.26,
    back
  );
  wall.block(
    around(u, half * 1.06),
    [neck - half * 0.1, neck],
    v + half * 0.08,
    back
  );

  if (order === "scrolls") {
    for (const side of [-1, 1])
      wall.disc(
        u + side * half * 0.86,
        neck + tall * 0.36,
        half * 0.36,
        v + half * 0.22,
        {
          sides: 8,
          back: v,
        }
      );

    return;
  }

  for (const [low, tip, count] of [
    [0.05, 0.5, 4],
    [0.42, 0.86, 3],
  ])
    for (let i = 0; i < count; i++) {
      const at = u + half * 1.9 * ((i + 0.5) / count - 0.5);
      const wide = half * 0.24;
      b.use(darker(tone, i % 2 ? 1.08 : 0.92));
      wall.face(
        [
          [at - wide, neck + tall * low, v + 0.01],
          [at + wide, neck + tall * low, v + 0.01],
          [at + wide * 0.8, neck + tall * tip, v + half * 0.32],
          [at - wide * 0.8, neck + tall * tip, v + half * 0.32],
        ],
        [0, -0.3, 1]
      );
    }

  b.use(tone);

  for (const side of [-1, 1])
    wall.disc(
      u + side * half * 0.98,
      top - half * 0.5,
      half * 0.26,
      v + half * 0.3,
      {
        sides: 7,
        back: v,
      }
    );
}

/** A bracket, deep at its head and curling back to the wall at its foot. */
export function scroll(
  wall: Elevation,
  u: number,
  [low, high]: Span,
  half: number,
  deep: number,
  from = 0
) {
  const tall = high - low;

  wall.moulding(
    around(u, half),
    [
      [0, 0],
      [0.3, 0.06],
      [0.42, 0.28],
      [0.62, 0.52],
      [1, 0.72],
      [1, 1],
    ].map(([out, up]) => [from + out * deep, low + up * tall])
  );
}

/** Stout little balusters between two rails, dark behind. */
export function balustrade(
  wall: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  v: number,
  {
    tone,
    back = v - 0.2,
    every = 0.26,
    behind = 0x4a4a4a,
  }: { tone: number; back?: number; every?: number; behind?: number }
) {
  const { b } = wall;
  const rail = Math.min(0.14, (high - low) * 0.18);
  b.use(behind);
  patch(wall, [l, r], [low, high], back + 0.02);
  b.use(tone);
  wall.block([l, r], [low, low + rail], v, back);
  wall.block([l, r], [high - rail, high], v + 0.03, back);

  const n = Math.max(1, Math.round((r - l) / every));
  const [foot, top] = [low + rail, high - rail];

  for (let i = 0; i < n; i++)
    turned(
      wall,
      [l + ((r - l) * (i + 0.5)) / n, v - 0.09],
      [
        [foot, 0.045],
        [foot + (top - foot) * 0.35, 0.085],
        [foot + (top - foot) * 0.8, 0.04],
        [top, 0.06],
      ],
      [-1, 0, 1]
    );
}

/** A gable over a front: its sloping cornice, and the wall inside that. */
export function pediment(
  wall: Elevation,
  [l, r]: Span,
  [foot, top]: Span,
  {
    v,
    back,
    out = 0.3,
    thick = 0.3,
    tone,
    field = tone,
    dentils = 0,
  }: {
    /** How far out its wall is, and its back. */
    v: number;
    back: number;
    /** How far the cornice stands out from that. */
    out?: number;
    thick?: number;
    tone: number;
    field?: number;
    /** From one dentil to the next, m. */
    dentils?: number;
  }
) {
  const { b } = wall;
  const middle = (l + r) / 2;

  const line: Span[] = [
    [l, foot],
    [middle, top - thick],
    [r, foot],
  ];

  b.use(field);
  sheet(wall, line, v);
  b.use(tone);

  // Two steps, the upper one further out.
  wall.band(line, thick * 0.45, v + out * 0.55, back);
  wall.band(
    line.map(([u, y]) => [u, y + thick * 0.45]),
    thick * 0.55,
    v + out,
    back
  );

  if (!dentils) return;

  const n = Math.round((middle - l) / dentils);

  for (const side of [-1, 1])
    for (let i = 1; i < n; i++) {
      const u = middle + side * (middle - l) * (i / n);
      const y = top - thick - (top - thick - foot) * (i / n);

      wall.block(
        around(u, dentils * 0.27),
        [y - thick * 0.42, y],
        v + out * 0.4,
        v,
        "hung"
      );
    }
}

interface Sashes {
  /** The glass's own plane, out from the wall's line. */
  v?: number;
  paint?: number;
  /** Where the sashes meet, of their height: 0 for one that's all one. */
  meet?: number;
  /** Panes across each, and small ones in the top sash only. */
  across?: number;
  small?: Span;
  /** Or panes across and up all of it, as steel windows have. */
  grid?: Span;
  lit?: number;
  glow?: number;
  seed?: number;
  frame?: number;
}

/** Glass set back in an opening, with its sashes over it. */
export function sashes(
  wall: Elevation,
  glass: PaneBuilder,
  hole: Opening,
  {
    v = -0.2,
    paint = 0x4a4a4a,
    meet = 0.5,
    across = 1,
    small,
    grid,
    lit = 0.45,
    glow = 0x80,
    seed = hole.u[0] * 7 + hole.y[0] * 31,
    frame = 0.07,
  }: Sashes = {}
) {
  const { b } = wall;
  const [l, r] = hole.u;
  const [low, high] = hole.y;
  const out = v + 0.03;
  wall.glaze(glass, hole, { v, across: 1, lit, glow, seed, look: PANES });
  b.use(paint);

  if (hole.rise) {
    rim(wall, head(hole), -frame, out);
    const spring = head(hole)[0][1];
    patch(wall, [l, l + frame], [low, spring], out);
    patch(wall, [r - frame, r], [low, spring], out);
  } else {
    patch(wall, [l, l + frame], [low, high], out);
    patch(wall, [r - frame, r], [low, high], out);
    patch(wall, [l, r], [high - frame, high], out);
  }

  patch(wall, [l, r], [low, low + frame * 1.4], out);
  const y = low + (high - low) * meet;

  if (meet) bar(wall, [l, r], [y - 0.03, y + 0.03], out + 0.02, v);

  for (let i = 1; i < across; i++)
    patch(wall, around(l + ((r - l) * i) / across, 0.022), [low, high], out);

  const panes = grid ?? small;

  if (!panes) return;

  const [columns, rows] = panes;
  const from = grid ? low : y;

  for (let i = 1; i < columns; i++)
    patch(wall, around(l + ((r - l) * i) / columns, 0.014), [from, high], out);

  for (let i = 1; i < rows; i++)
    patch(wall, [l, r], around(from + ((high - from) * i) / rows, 0.014), out);
}

/** A shop's front from pier to pier: its windows, and its door in the middle. */
interface Shop {
  span: Span;
  /** Its door, along the wall, if it has one. */
  door?: Span;
  /** Small lights over the glass: panes across, or 0. */
  over?: number;
  seed: number;
}

/**
 * Shops under a verandah: what's round the glass, the glass, and shapes on
 * shelves behind it. Nobody's goods in particular.
 */
export function shops(
  wall: Elevation,
  glass: PaneBuilder,
  list: readonly Shop[],
  {
    foot,
    top,
    v = 0,
    tone,
    frame = 0x505050,
    riser = 0.45,
    transom = 0.6,
    back = -0.25,
  }: {
    /** The ground along it. */
    foot: (u: number) => number;
    top: number;
    v?: number;
    tone: number;
    frame?: number;
    riser?: number;
    transom?: number;
    back?: number;
  }
) {
  const { b, length } = wall;
  const holes: Opening[] = [];
  const shown: { hole: Opening; seed: number }[] = [];
  const floor = Math.min(foot(0), foot(length));

  for (const { span, door, over = 0, seed } of list) {
    const ground = Math.max(foot(span[0]), foot(span[1]));
    const line = over ? top - transom : top;
    const low = ground + riser;

    const sides: Span[] = door
      ? [
          [span[0], door[0] - 0.08],
          [door[1] + 0.08, span[1]],
        ]
      : [span];

    for (const u of sides) {
      if (u[1] - u[0] < 0.25) continue;

      const hole: Opening = { u, y: [low, line - 0.05] };
      holes.push(hole);
      shown.push({ hole, seed: seed + u[0] });
    }

    if (door) holes.push({ u: door, y: [ground + 0.03, line - 0.05] });

    if (over) holes.push({ u: span, y: [line + 0.05, top] });
  }

  b.use(tone);
  wall.skin([0, length], [floor - 0.5, top + 0.35], v, holes, back + v);

  holes.forEach((hole, i) => {
    const wide = hole.u[1] - hole.u[0];

    wall.glaze(glass, hole, {
      v: v + back + 0.1,
      across: Math.max(1, Math.round(wide / 1.3)),
      lit: 1,
      glow: hole.y[0] > top - transom ? 0x90 : 0x70,
      seed: i + (list[0]?.seed ?? 0),
      look: PANES,
    });
    b.use(frame);
    const near = v + back + 0.13;
    patch(wall, hole.u, [hole.y[0], hole.y[0] + 0.07], near);
    patch(wall, hole.u, [hole.y[1] - 0.06, hole.y[1]], near);

    for (const u of [hole.u[0] + 0.03, hole.u[1] - 0.03])
      patch(wall, around(u, 0.03), hole.y, near);
  });

  for (const { over = 0, span } of list)
    for (let i = 1; i < over; i++)
      patch(
        wall,
        around(span[0] + ((span[1] - span[0]) * i) / over, 0.025),
        [top - transom + 0.05, top],
        v + back + 0.13
      );

  // What's on show, against the light.
  for (const { hole, seed } of shown) {
    const [low, high] = hole.y;
    const near = v + back + 0.055;

    for (const [k, share] of [0, 0.4, 0.7].entries()) {
      const shelf = low + (high - low) * share;
      b.use(0x4a4a4a, 0x141414);
      patch(wall, hole.u, [shelf, shelf + 0.04], near);

      for (let u = hole.u[0] + 0.1, i = 0; u < hole.u[1] - 0.25; i++) {
        const [p, q, s] = [1, 2, 3].map((n) =>
          roll(Math.round(seed * 97) + k * 31 + i * 7 + n * 1013)
        );

        const wide = 0.1 + 0.2 * p;
        b.use(p > 0.5 ? 0x6e6e6e : 0x545454, q > 0.6 ? 0x3a3a3a : 0x1c1c1c);
        patch(
          wall,
          [u, u + wide],
          [shelf + 0.04, shelf + 0.14 + (high - low) * 0.17 * s],
          near + 0.002
        );
        u += wide + 0.12 + 0.4 * q;
      }
    }
  }
}

/** A flat verandah over the footpath, its edge a board, hung on rods. */
export function verandah(
  wall: Elevation,
  [l, r]: Span,
  {
    out,
    edge,
    soffit,
    from = 0,
    board = 0x545454,
    top = 0x6a6a6a,
    under = 0x9c9c9c,
    rods = [],
    lamps = [],
  }: {
    out: number;
    /** The foot and head of the board along its edge. */
    edge: Span;
    /** Its underside. */
    soffit: number;
    from?: number;
    board?: number;
    top?: number;
    under?: number;
    /** Where its rods are, along the wall, and how high they're fixed. */
    rods?: readonly (readonly [u: number, y: number])[];
    lamps?: readonly number[];
  }
) {
  const { b } = wall;

  const flat = (y: number, up: 1 | -1) =>
    wall.face(
      [
        [l, y, from],
        [r, y, from],
        [r, y, out],
        [l, y, out],
      ],
      [0, up, 0]
    );

  b.use(top);
  flat(edge[1] - 0.12, 1);
  b.use(under);
  flat(soffit, -1);
  b.use(board);
  wall.block([l, r], edge, out + 0.05, out - 0.05);

  for (const u of [l, r - 0.05]) wall.block([u, u + 0.05], edge, out, from);
  b.sides = 5;
  b.use(0x606060);

  for (const [u, y] of rods)
    b.cylinder(
      wall.at([u, y, from]),
      wall.at([u, edge[1] - 0.1, out - 0.25]),
      0.022
    );
  b.sides = 8;
  b.use(0x808080, 0xffffff);

  for (const u of lamps)
    wall.block(
      around(u, 0.3),
      [soffit - 0.05, soffit],
      out * 0.55 + 0.06,
      out * 0.55 - 0.06
    );
}
