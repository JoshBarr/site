import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { sashes } from "./cubaParts";
import { Elevation, head, type Opening, type Span } from "./elevation";
import { crest, ruled } from "./featherstonParts";
import { around, bar, patch, rim } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Murray, Roberts and Co. building of 1907 on the corner of Featherston
// and Johnston Streets, National Chambers now: brick under cream paint, with
// windows in threes and ones, round heads on the second floor, and the bar
// Contra at the corner. It's a front on the council's block. Johnston Street's
// side is from Panamitsu's photo on Wikimedia Commons (July 2026), measured on
// the council's pictures from the air (2022), and Featherston Street's from
// those alone: its ground floor and its left end are partly hidden there, so
// the arch and window at that end are guessed from the ones at the other.

const PAINT = 0x94;
const TRIM = 0x9c;
const CUT = 0x70;
const PLINTH = 0x5a;
const JOINERY = 0x4a;

const grey = (tone: number) => tone * 0x010101;

const WALL = 0.25;
const PIER = 0.4;
const GLASS = 0.08;

const CORNER: Place = [-6.25, -11.2];

const FIRST: Span = [7.1, 9.65];
const PANEL: Span = [9.85, 10.8];
const SECOND: Span = [11.25, 13.3];
const TOP: Span = [14.8, 16.6];

/** A front, left to right: windows in threes, and wide ones. */
interface Front {
  span: Span;
  threes: Span[][];
  wide: Span[];
  piers: Span[];
  /** What heads the top floor's threes: an arch each, or one over them all. */
  under: "each" | "one" | "wide";
  curve: Span;
}

const three = (middle: number, wide: number, every: number) =>
  [-1, 0, 1].map((k) => around(middle + k * every, wide / 2));

const JOHNSTON: Front = {
  span: [1.77, 22.8],
  threes: [three(5.7, 0.93, 1.44), three(15.63, 0.86, 1.37)],
  wide: [
    [10.1, 12.35],
    [19.1, 21.35],
  ],
  piers: [
    [1.77, 3],
    [8.2, 9.35],
    [12.8, 13.1],
    [18.05, 18.35],
    [21.9, 22.8],
  ],
  under: "wide",
  curve: [13.85, 17.45],
};

const FEATHERSTON: Front = {
  span: [-0.22, 14.55],
  threes: [three(6.9, 0.86, 1.38)],
  wide: [
    [1.1, 3.5],
    [10.2, 12.65],
  ],
  piers: [
    [-0.22, 0.62],
    [4.05, 4.5],
    [9.3, 9.75],
    [13.2, 14.55],
  ],
  under: "one",
  curve: [5, 8.8],
};

/** What stands out from the wall over an arch. */
function hood(wall: Elevation, hole: Opening, wide = 0.21, out = 0.13) {
  wall.b.use(grey(TRIM));
  wall.band(head(hole), wide, WALL + out, WALL, false);
}

function storeys(wall: Elevation, glass: PaneBuilder, front: Front) {
  const { b } = wall;
  const small = front.threes.flat();
  const [centre] = front.threes.slice(-1);

  const round = (u: Span, y: Span): Opening => ({
    u,
    y,
    rise: (u[1] - u[0]) / 2 - 0.02,
  });

  const flat = (u: Span, y: Span, rise?: number): Opening => ({ u, y, rise });

  const singles: Opening[] = [
    ...small.map((u) => flat(u, FIRST)),
    ...small.map((u) => round(u, SECOND)),
  ];

  const pairs: Opening[] = [
    ...front.wide.map((u) => flat(u, FIRST)),
    ...front.wide.map((u) => flat(u, SECOND, 0.36)),
    ...front.wide.map((u) => flat(u, TOP)),
  ];

  if (front.under === "wide") {
    singles.push(...front.threes[0].map((u) => round(u, TOP)));
    pairs.push(flat(front.curve, [TOP[0], TOP[1] + 0.05], 0.75));
  } else
    singles.push(
      ...centre.map((u, i) => round(u, [TOP[0], TOP[1] - (i === 1 ? 0 : 0.28)]))
    );

  b.use(grey(PAINT));
  wall.skin(front.span, [6.3, 17.5], WALL, [...singles, ...pairs]);

  for (const hole of singles)
    sashes(wall, glass, hole, {
      v: GLASS,
      paint: grey(JOINERY),
      meet: 0.5,
      lit: 0.35,
    });

  for (const hole of pairs)
    sashes(wall, glass, hole, {
      v: GLASS,
      paint: grey(JOINERY),
      meet: 0.62,
      across: hole.u[1] - hole.u[0] > 3 ? 6 : 4,
      lit: 0.35,
    });

  for (const hole of [...singles, ...pairs]) {
    if (hole.y[0] === SECOND[0]) hood(wall, hole);

    b.use(grey(TRIM));
    bar(
      wall,
      [hole.u[0] - 0.1, hole.u[1] + 0.1],
      [hole.y[0] - 0.14, hole.y[0]],
      WALL + 0.1,
      WALL
    );
  }

  hood(wall, { u: front.curve, y: [TOP[0], TOP[1] + 0.05], rise: 0.75 }, 0.22);

  // Flat heads on the top floor are corbelled out, a course at a time.
  for (const u of front.wide) {
    b.use(grey(TRIM));
    bar(wall, [u[0] - 0.25, u[1] + 0.25], [16.6, 16.8], WALL + 0.1, WALL);
    bar(wall, [u[0] - 0.4, u[1] + 0.4], [16.8, 17], WALL + 0.18, WALL);
  }

  // Panels under the second floor's windows, their edges cut in.
  b.use(grey(CUT));

  for (const [l, r] of [...small, ...front.wide]) {
    const parts = r - l > 1.5 ? 2 : 1;
    const y: Span = [PANEL[0], PANEL[1] - 0.05];

    for (let i = 0; i < parts; i++) {
      const p = l + ((r - l) * i) / parts + 0.07;
      const q = l + ((r - l) * (i + 1)) / parts - 0.07;

      for (const u of [
        [p, p + 0.05],
        [q - 0.05, q],
      ] satisfies Span[])
        patch(wall, u, y, WALL + 0.02);

      for (const at of y) patch(wall, [p, q], around(at, 0.025), WALL + 0.02);
    }
  }
}

/** Piers, the courses between them, and the parapet's caps. */
function trim(wall: Elevation, { span, piers }: Front) {
  const { b } = wall;

  for (const u of piers) {
    b.use(grey(PAINT));
    wall.block(u, [6.3, 17.5], PIER, WALL, "upright");
  }

  // Bricks on end, then the string they carry, stop at each pier.
  for (let i = 1; i < piers.length; i++) {
    const u: Span = [piers[i - 1][1], piers[i][0]];

    b.use(grey(TRIM));
    bar(wall, u, [14.02, 14.14], WALL + 0.12, WALL);
    b.use(grey(PAINT));
    wall.row([u[0] + 0.1, u[1] - 0.1], [13.72, 14.02], WALL + 0.06, 0.42, 0.16);
  }

  b.use(grey(TRIM));
  bar(wall, span, [6.12, 6.34], PIER + 0.06, WALL - 0.1);
  bar(wall, span, [5.72, 5.82], WALL + 0.07, WALL);
}

/** A parapet's capped top, along `line`, and pier caps that rise over it. */
function parapet(
  wall: Elevation,
  line: readonly Span[],
  caps: readonly Span[]
) {
  const { b } = wall;

  b.use(grey(PAINT));
  crest(wall, line, 17.3, WALL + 0.03, -0.2);
  b.use(grey(TRIM));
  wall.band(
    line.map(([u, y]): Span => [u, y - 0.17]),
    0.17,
    WALL + 0.14,
    WALL
  );

  for (const [l, r] of caps) {
    b.use(grey(PAINT));
    wall.block([l, r], [17.3, 18.45], PIER + 0.04, -0.25);
    b.use(grey(TRIM));
    wall.block([l - 0.08, r + 0.08], [17.92, 18.06], PIER + 0.12, -0.33);
    wall.block([l - 0.12, r + 0.12], [18.35, 18.62], PIER + 0.18, -0.37);
  }
}

/** An arched shopfront: red boards, a door or a window, and a fanlight. */
function arch(wall: Elevation, glass: PaneBuilder, hole: Opening, doors = 0) {
  const { b } = wall;
  const [l, r] = hole.u;
  const { rise = 0 } = hole;
  const spring = hole.y[1] - rise;
  const low = hole.y[0];

  wall.glaze(
    glass,
    { u: hole.u, y: [low, hole.y[1]] },
    { v: GLASS, across: 3, rise: 1.6, lit: 1, glow: 0x90 }
  );

  b.use(grey(JOINERY));
  patch(wall, [l, r], [spring - 0.62, spring - 0.1], GLASS + 0.05);
  patch(wall, [l, r], [low, low + (doors ? 0.5 : 1)], GLASS + 0.05);

  for (const u of [l + 0.06, r - 0.06, l + (r - l) * 0.27, r - (r - l) * 0.27])
    patch(wall, around(u, 0.06), [low, hole.y[1]], GLASS + 0.06);

  if (doors) patch(wall, around((l + r) / 2, 0.05), [low, spring], 0.15);

  hood(wall, hole, 0.2, 0.16);
  rim(
    wall,
    head({
      u: [l - 0.2, r + 0.2],
      y: [low, hole.y[1] + 0.2],
      rise: rise + 0.2,
    }),
    0.18,
    WALL + 0.08
  );
  b.use(grey(TRIM));

  for (const [p, q] of [
    [l - 0.38, l],
    [r, r + 0.38],
  ])
    wall.block([p, q], [low + 0.5, spring], WALL + 0.1, WALL, "upright");
}

function foot(
  wall: Elevation,
  glass: PaneBuilder,
  span: Span,
  arches: readonly { u: Span; doors?: number }[],
  others: Opening[]
) {
  const { b } = wall;

  const holes = arches.map(({ u }): Opening => ({
    u,
    y: [0.05, 5.35],
    rise: (u[1] - u[0]) / 2 - 0.02,
  }));

  b.use(grey(PAINT));
  wall.skin(span, [0.5, 6.3], WALL, [...holes, ...others]);
  b.use(grey(PLINTH));
  wall.skin(
    span,
    [-1.2, 0.5],
    WALL + 0.04,
    [...holes, ...others].flatMap(({ u, y }): Opening[] =>
      y[0] < 0.5 ? [{ u, y: [-0.05, 0.5] }] : []
    )
  );
  arches.forEach(({ doors }, i) => arch(wall, glass, holes[i], doors));
}

/** The bar's banner off the wall by the corner. */
function banner(b: ModelBuilder, wall: Elevation) {
  const at = 0.95;

  b.use(grey(0x40));
  wall.block([at - 0.04, at + 0.04], [3.3, 5.75], 1.2, 0.5);
}

/** The bar's tables stand behind glass screens on the footpath. */
function screens(wall: Elevation) {
  const { b } = wall;
  const posts = [8.6, 11.7, 14.8, 17.9, 21.4];
  const out = 4.4;

  posts.forEach((u, i) => {
    b.use(grey(JOINERY));
    b.sides = 6;
    b.cylinder(wall.at([u, -0.4, out]), wall.at([u, 1.45, out]), 0.05);
    b.sides = 8;

    if (!i) return;

    const span: Span = [posts[i - 1] + 0.12, u - 0.12];

    b.use(grey(0x7c));
    wall.block(span, [-0.05, 1.05], out + 0.02, out - 0.02);
  });
}

function build() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const johnston = ruled(b, [13, -2.5], CORNER, JOHNSTON.span[0], 0.1);
  const featherston = ruled(b, CORNER, [-12.3, 2.2], FEATHERSTON.span[0], 0.1);

  storeys(johnston, glass, JOHNSTON);
  storeys(featherston, glass, FEATHERSTON);
  trim(johnston, JOHNSTON);
  trim(featherston, FEATHERSTON);

  // The corner, where the two walls' faces would leave a gap.
  const [cx, cz] = johnston.place(johnston.length, 0);
  const [px, pz] = johnston.place(johnston.length, PIER);
  const [qx, qz] = featherston.place(FEATHERSTON.span[0], PIER);
  b.use(grey(PAINT));

  for (const [p, q] of [
    [
      [px, pz],
      [px + qx - cx, pz + qz - cz],
    ],
    [
      [px + qx - cx, pz + qz - cz],
      [qx, qz],
    ],
  ])
    b.quad(
      [cx, 8, cz],
      [p[0], -1.2, p[1]],
      [q[0], -1.2, q[1]],
      [q[0], 17.5, q[1]],
      [p[0], 17.5, p[1]]
    );

  parapet(
    johnston,
    [
      [1.77, 17.55],
      [13.1, 17.55],
      [13.1, 18.5],
      [14.15, 18.55],
      [14.35, 18.2],
      [14.9, 17.98],
      [15.65, 17.92],
      [16.4, 17.98],
      [16.95, 18.2],
      [17.15, 18.55],
      [18.2, 18.5],
      [18.2, 17.55],
      [22.8, 17.55],
    ],
    [
      [1.8, 3],
      [8.2, 9.35],
      [21.95, 23.05],
    ]
  );
  parapet(
    featherston,
    [
      [-0.22, 17.55],
      [14.55, 17.55],
    ],
    [[13.3, 14.5]]
  );

  const chambers: Opening = { u: [3.4, 6], y: [-0.05, 4.7], rise: 0.55 };
  const beside: Opening = { u: [6.8, 7.8], y: [0.05, 4.6], rise: 0.2 };

  foot(
    johnston,
    glass,
    [JOHNSTON.span[0], 22.8],
    [
      { u: [10.2, 12.2] },
      { u: [14.7, 16.7], doors: 1 },
      { u: [19.2, 21.25], doors: 1 },
    ],
    [chambers, beside]
  );

  for (const [hole, across] of [
    [chambers, 3],
    [beside, 1],
  ] as const) {
    johnston.glaze(glass, hole, {
      v: GLASS,
      across,
      rise: 2.5,
      lit: 1,
      glow: 0x88,
    });
    hood(johnston, hole, 0.12, 0.08);
    bar(
      johnston,
      [hole.u[0] - 0.12, hole.u[1] + 0.12],
      [hole.y[1] - 0.02, hole.y[1] + 0.1],
      WALL + 0.09,
      WALL
    );
  }

  b.use(grey(JOINERY));
  patch(johnston, beside.u, [0.05, 0.9], GLASS + 0.05);
  patch(johnston, chambers.u, [2.42, 2.52], GLASS + 0.05);
  b.use(grey(0xa8));
  johnston.letters("NATIONAL CHAMBERS", [4.7, 3.55, GLASS + 0.04], 0.16, {
    flat: true,
    depth: 0.02,
  });
  johnston.letters("15", [4.7, 3.1, GLASS + 0.04], 0.24, {
    flat: true,
    depth: 0.02,
  });

  const doorway: Opening = { u: [5.75, 7.8], y: [0.05, 4.9] };

  foot(
    featherston,
    glass,
    FEATHERSTON.span,
    [{ u: [1.15, 3.4] }, { u: [10.2, 12.6] }],
    [doorway]
  );
  featherston.glaze(glass, doorway, {
    v: GLASS,
    across: 2,
    rise: 2.6,
    lit: 1,
    glow: 0x90,
  });
  b.use(grey(JOINERY));
  patch(featherston, doorway.u, [2.65, 3], GLASS + 0.05);
  b.use(grey(TRIM));
  featherston.surround(doorway, 0.22, WALL + 0.12, WALL);
  featherston.block([5.3, 8.25], [5.2, 5.6], WALL + 0.35, WALL);

  banner(b, featherston);
  screens(johnston);

  return { solid: b.build(), glass: glass.build() };
}

export const murrayRoberts: Civic = {
  id: "murray-roberts",
  name: "Murray Roberts Building",
  osm: 431333858,
  site: [1748840, 5428288.2, 1.4],
  create: build,
};
