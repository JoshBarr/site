import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, bar, clock, ends, patch, post } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The MLC Building on the corner of Lambton Quay and Hunter Street, Mitchell
// and Mitchell's, opened in 1940: golden tiles on a dark base, ribbed panels
// between the floors, and a clock tower over the cut-off corner.
//
// The council's 2022 model has the walls, the attic a step back and the tower
// as two plain boxes. Where the windows go along the walls was measured off
// the council's aerial photos (2022), and how high they are off the National
// Library's photo of about 1940. What it looks like is from Tom Ackroyd's
// photo on Wikimedia Commons (2023), and Krzysztof Golik's of Hunter Street
// (2017). The base is taken down to the scene's pavement. The figures carved
// at the top are only hinted at, and the tower's fluted corners are square.
// The clock's far faces are the near ones over again. The back's left plain.

const TILE = 0x7a7a7a;
const PALE = 0x8e8e8e;
const JOINT = 0x606060;
const PANEL = 0x5a5a5a;
const RIB = 0x707070;
const BASE = 0x525252;
const GRANITE = 0x464646;
const DARK = 0x3a3a3a;

const DOWN = -1;

/** The tops of the plinth, the base, the main wall and the attic. */
const PLINTH = 2.25;
const LEDGE = 6.45;
const STEP = 30.7;
const TOP = 34.3;

/** Each floor's windows over the base, from the sill to the head. */
const FLOORS: Span[] = [
  [6.75, 8.85],
  [10, 12.2],
  [13.35, 15.6],
  [16.7, 18.95],
  [20, 22.25],
  [23.3, 25.55],
  [26.4, 28.6],
];

/**
 * How much further each end of a wall goes for every metre it stands out, to
 * meet the next one's round a corner.
 */
type Reach = readonly [left: number, right: number];

/** The cut-off corner's: Hunter Street turns 66 degrees to it, then 60. */
const ROUND: Reach = [0.645, 0.571];

/** How far the piers stand out from the windows between them. */
const PIER = 0.3;

/** A bay from the ledge up: its windows, ribbed panels and thin mullions. */
function bay(wall: Elevation, glass: PaneBuilder, panes: Span[]) {
  const { b } = wall;
  const [l, r] = [panes[0][0], panes[panes.length - 1][1]];

  for (const [i, y] of FLOORS.entries()) {
    for (const u of panes)
      wall.glaze(
        glass,
        { u, y },
        {
          v: 0.08,
          across: u[1] - u[0] > 1.2 ? 2 : 1,
          rise: (y[1] - y[0]) / 3,
          lit: 0.45,
        }
      );

    if (!i) continue;

    const under: Span = [FLOORS[i - 1][1], y[0]];

    b.use(PANEL);
    bar(wall, [l, r], under, 0.14);
    b.use(RIB);

    for (const u of panes)
      wall.row(
        [u[0] + 0.06, u[1] - 0.06],
        [under[0] + 0.08, under[1] - 0.08],
        0.16,
        0.24,
        0.12
      );
  }

  // The mullions end in a small flourish over the top floor.
  b.use(PALE);

  for (let i = 1; i < panes.length; i++) {
    const u: Span = [panes[i - 1][1], panes[i][0]];

    wall.block(u, [LEDGE, 28.3], 0.22, 0, "upright");
    wall.block([u[0] - 0.02, u[1] + 0.02], [28.2, 28.72], PIER + 0.06, 0.2);
  }

  // The top floor's windows have one flat arch over them all.
  b.use(TILE);
  wall.skin(
    [l, r],
    [28.2, STEP],
    PIER,
    [{ u: [l, r], y: [28.2, 28.6], rise: 0.35 }],
    0.05
  );
}

/** Tiles from the ledge up, between the bays. */
function piers(wall: Elevation, bays: Span[], [left, right]: Reach) {
  const { b, length } = wall;
  const end = length + right * PIER;
  let from = -left * PIER;

  for (const [l, r] of [...bays, [end, end]]) {
    b.use(TILE);
    wall.block([from, l], [LEDGE, STEP], PIER, 0, "upright");
    b.use(JOINT);

    // Joints a storey apart: enough to say that it's tiled.
    for (let y = LEDGE + 1.65; y < STEP - 0.5; y += 1.65)
      patch(wall, [from, l], [y, y + 0.035], PIER + 0.01);

    from = r;
  }

  b.use(PALE);
  wall.moulding(
    [-left * PIER, end],
    [
      [0, STEP - 0.25],
      [PIER + 0.05, STEP - 0.2],
      [PIER + 0.12, STEP],
      [-0.7, STEP + 0.05],
    ],
    false
  );
}

/** The dark base: granite, tiles, a rounded ledge and the shops' windows. */
function base(
  wall: Elevation,
  glass: PaneBuilder,
  shops: { u: Span; y: Span; door?: boolean }[],
  [left, right]: Reach
) {
  const { b, length } = wall;
  const whole: Span = [-left * 0.5, length + right * 0.5];

  b.use(BASE);
  wall.skin(whole, [PLINTH, LEDGE], 0.5, shops, 0.04);
  b.use(GRANITE);
  wall.skin(
    [-left * 0.56, length + right * 0.56],
    [DOWN, PLINTH],
    0.56,
    shops.filter((hole) => hole.y[0] < PLINTH),
    0.04
  );
  bar(wall, whole, [PLINTH - 0.02, PLINTH], 0.56, 0.48);

  for (const { u, y, door } of shops) {
    wall.glaze(
      glass,
      { u, y },
      {
        v: 0.12,
        across: Math.max(1, Math.round((u[1] - u[0]) / 1.1)),
        rise: door ? 2.3 : 0,
        lit: 1,
        glow: 0xa0,
      }
    );

    if (door) continue;
    b.use(BASE);
    bar(wall, [u[0] - 0.08, u[1] + 0.08], [y[0] - 0.12, y[0]], 0.62, 0.4);
  }

  b.use(JOINT);

  for (let y = PLINTH + 0.6; y < LEDGE - 0.3; y += 0.6) {
    let from = 0;

    for (const { u } of [
      ...shops.filter((hole) => hole.y[0] < y && hole.y[1] > y),
      { u: [length, length] satisfies Span },
    ]) {
      patch(wall, [from, u[0]], [y, y + 0.03], 0.51);
      from = u[1];
    }
  }

  b.use(TILE);
  wall.moulding(
    [-left * 0.66, length + right * 0.66],
    [
      [0.3, LEDGE - 0.35],
      [0.56, LEDGE - 0.28],
      [0.7, LEDGE - 0.1],
      [0.66, LEDGE + 0.08],
      [PIER, LEDGE + 0.16],
    ]
  );
}

/** The attic: wide low windows on sills like shells, and a plain parapet. */
function attic(
  wall: Elevation,
  glass: PaneBuilder,
  bays: Span[],
  back: number
) {
  const { b, length } = wall;
  const out = 0.12 - back;
  const whole: Span = [back, length - back];
  const row: Span = [STEP + 0.1, 32];

  b.use(TILE);
  wall.skin(
    whole,
    [STEP, TOP],
    out,
    bays.map((u) => ({ u, y: row })),
    out - 0.1
  );

  for (const u of bays) {
    wall.glaze(glass, { u, y: row }, { v: out - 0.03, across: 2, lit: 0.5 });
    b.use(PALE);
    bar(wall, [u[0] - 0.12, u[1] + 0.12], [STEP - 0.1, STEP + 0.12], 0.52, out);
    wall.row([u[0], u[1]], [STEP - 0.36, STEP - 0.1], 0.46, 0.45, 0.36, PIER);
  }

  // The piers' reeded tops, over the ledge.
  for (const [i, u] of bays.entries()) {
    const next = bays[i + 1]?.[0] ?? length - back;
    const middle = (u[1] + next) / 2;

    for (const off of [-0.2, 0, 0.2])
      wall.block(
        around(middle + off, 0.07),
        [STEP, STEP + 0.62 - Math.abs(off)],
        out + 0.16,
        out
      );
  }

  b.use(JOINT);

  for (const y of [33.62, 33.86]) patch(wall, whole, [y, y + 0.07], out + 0.01);

  b.use(PALE);
  bar(wall, whole, [TOP - 0.12, TOP + 0.04], out + 0.06, out - 0.4);
}

/** The cut-off corner under the clock, with the door in it. */
function corner(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  const c = 3.7;

  const panes: Span[] = [
    [c - 1.62, c - 1],
    [c - 0.72, c + 0.72],
    [c + 1, c + 1.62],
  ];

  bay(wall, glass, panes);
  piers(wall, [[panes[0][0], panes[2][1]]], ROUND);

  // Rounded shafts each side, in two steps.
  b.use(PALE);

  for (const side of [-1, 1]) {
    post(wall, [c + side * 1.86, PIER], [LEDGE, STEP + 0.7], 0.2);
    post(wall, [c + side * 2.3, PIER], [LEDGE, STEP + 0.25], 0.26);
    wall.block(
      around(c + side * 2.3, 0.3),
      [STEP + 0.2, STEP + 0.42],
      PIER + 0.34,
      0
    );
  }

  // The attic here comes forward, to carry the name and the clock.
  const span: Span = [c - 2.15, c + 2.15];
  const row: Span = [STEP + 0.05, 31.9];

  b.use(TILE);
  wall.skin(
    span,
    [STEP, 33.5],
    PIER - 0.05,
    panes.map((u) => ({ u, y: row })),
    0.05
  );
  ends(wall, span, [STEP, 33.5], PIER - 0.05, -0.7);

  for (const u of panes)
    wall.glaze(
      glass,
      { u, y: row },
      {
        v: 0.1,
        across: u[1] - u[0] > 1 ? 2 : 1,
        lit: 0.5,
      }
    );

  b.use(PALE);
  bar(wall, around(c, 1.75), [STEP - 0.15, STEP + 0.07], 0.56, 0.1);
  wall.row(around(c, 1.7), [STEP - 0.42, STEP - 0.15], 0.5, 0.45, 0.36, PIER);
  b.use(0x969696);
  wall.letters("MLC", [c, 32.08, PIER - 0.05], 1.25, {
    weight: 0.2,
    depth: 0.14,
  });

  // The flared shelf the clock stands on, with its ribs in threes.
  b.use(TILE);
  wall.moulding(around(c, 2.3), [
    [0.2, 33.42],
    [0.45, 33.6],
    [0.82, 34.05],
    [0.86, 34.3],
    [-0.62, 34.34],
  ]);
  b.use(PALE);

  for (const u of [c - 1.1, c + 1.1])
    for (const off of [-0.14, 0, 0.14])
      wall.moulding(around(u + off, 0.045), [
        [0.4, 33.4],
        [0.62, 33.6],
        [0.94, 34.05],
        [0.94, 34.36],
        [0.4, 34.38],
      ]);

  door(wall, glass, c);
}

/** The door: granite jambs, a canopy like fins, and a carved panel over it. */
function door(wall: Elevation, glass: PaneBuilder, c: number) {
  const { b } = wall;
  const hole = { u: around(c, 1.55), y: [0.95, 4.35] } satisfies Opening;

  base(wall, glass, [{ ...hole, door: true }], ROUND);
  b.use(GRANITE);
  wall.skin(around(c, 2.2), [DOWN, 6.75], 0.72, [hole], 0.5);
  ends(wall, around(c, 2.2), [DOWN, 6.75], 0.72, 0.4);
  bar(wall, around(c, 2.2), [6.7, 6.78], 0.74, 0.1);
  b.use(DARK);

  for (const [i, y] of [4.4, 4.62, 4.84].entries())
    wall.block(around(c, 2), [y, y + 0.15], 1.5 + i * 0.1, 0.7);

  wall.block(around(c, 1.9), [4.4, 5], 1.38, 0.7);
  b.use(PALE);
  wall.block(around(c, 0.62), [5.2, 6.55], 0.8, 0.7);
  b.use(TILE);
  wall.disc(c + 0.1, 6.1, 0.2, 0.84, { sides: 6 });
  wall.shape(
    [
      [c - 0.4, 5.3],
      [c + 0.3, 5.3],
      [c + 0.32, 5.9],
      [c - 0.05, 5.95],
    ],
    0.84,
    0.8
  );

  // The optician's sign, across the top of the glass.
  b.use(0xb4b4b4, 0x303030);
  wall.block(around(c, 1.5), [3.35, 4.35], 0.5, 0.3);
  b.use(DARK);
  wall.letters("OPSM", [c - 0.35, 3.62, 0.5], 0.45, {
    weight: 0.13,
    depth: 0.02,
    flat: true,
  });

  b.use(0x5a5a5a);
  wall.block(around(c, 1.7), [DOWN, 0.95], 0.95, 0.5);
}

/** A face of the tower: its clock, ribbed corners, and the hood over it. */
function face(b: ModelBuilder, from: Span, to: Span, upper: Span) {
  const wall = new Elevation(b, from, to);
  const c = wall.length / 2;
  const half = c - 0.04;

  clock(wall, [c, 36.75], 1.18, 0.12, [PALE, DARK, 0xa8a8a8]);

  // A sunk line round the clock's panel.
  b.use(JOINT);

  for (const side of [-1, 1])
    patch(wall, around(c + side * (half - 0.62), 0.04), [34.7, 38.75], 0.03);

  patch(wall, around(c, half - 0.6), [38.72, 38.8], 0.03);
  b.use(PALE);

  for (const side of [-1, 1])
    for (const off of [0.08, 0.26, 0.44])
      wall.block(
        around(c + side * (half - off), 0.055),
        [34.35, 39.35],
        0.1,
        0,
        "upright"
      );

  b.use(TILE);
  wall.moulding(around(c, half - 0.5), [
    [0, 38.85],
    [0.2, 38.95],
    [0.34, 39.2],
    [0.3, 39.5],
    [0.05, 39.78],
    [-0.5, 39.84],
  ]);

  // Over it, a figure kneels with a lamp or a sheaf: too small to be sure.
  const [near, far] = upper;
  const v = 0.06 - far;

  b.use(PALE);
  sheaf(wall, c + near, v);
  b.use(TILE);
  bar(wall, around(c + near, 1.5), [43.4, 43.6], v + 0.02, v - 0.4);
}

function sheaf(wall: Elevation, u: number, v: number) {
  wall.shape(
    [
      [u - 0.75, 40.35],
      [u - 0.1, 40.35],
      [u + 0.42, 41.75],
      [u + 0.05, 41.95],
    ],
    v + 0.08,
    v - 0.05
  );
  wall.shape(
    [
      [u - 0.05, 40.35],
      [u + 0.8, 40.35],
      [u + 0.72, 40.65],
      [u + 0.1, 41],
    ],
    v + 0.08,
    v - 0.05
  );
  wall.disc(u + 0.38, 42.15, 0.24, v + 0.08, { sides: 7, back: v - 0.05 });
}

export const mlcBuilding: Civic = {
  id: "mlcBuilding",
  name: "MLC Building",
  osm: 1151074837,
  site: [1748721.6, 5428026.6, 1.2],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    const hunter = new Elevation(b, [20.55, 3.75], [-4.97, -7.72]);

    const along = Array.from({ length: 8 }, (_, i): Span => [
      1.45 + 3.33 * i,
      3.77 + 3.33 * i,
    ]);

    const pair = ([l, r]: Span): Span[] => [
      [l, l + 1],
      [r - 1, r],
    ];

    for (const u of along) bay(hunter, glass, pair(u));

    piers(hunter, along, [0, ROUND[0]]);
    base(
      hunter,
      glass,
      along.map(([l, r], i) =>
        i === 0
          ? { u: [1.8, 3.3], y: [0.6, 4.6], door: true }
          : i === 4
            ? { u: [l - 0.35, r + 0.3], y: [0.6, 5], door: true }
            : { u: [l + 0.05, r - 0.05], y: [2.4, 5.3] }
      ),
      [0, ROUND[0]]
    );
    attic(hunter, glass, along, 0.7);

    const quay = new Elevation(b, [-10.24, -2.98], [-8.05, 7.95]);

    const across: Span[] = [
      [1.1, 3.45],
      [4.4, 6.75],
      [7.75, 10.1],
    ];

    for (const u of across) bay(quay, glass, pair(u));

    piers(quay, across, [ROUND[1], 0]);
    base(
      quay,
      glass,
      across.map(([l, r]) => ({ u: [l + 0.05, r - 0.05], y: [2.4, 5.3] })),
      [ROUND[1], 0]
    );
    attic(quay, glass, across, 0.4);

    corner(new Elevation(b, [-4.9, -7.74], [-10.24, -2.98]), glass);

    const [n, w, s, e]: Span[] = [
      [-5.68, -6.33],
      [-8.95, -3.32],
      [-5.98, 0.12],
      [-2.68, -2.9],
    ];

    face(b, n, w, [0.35, 0.4]);
    face(b, w, s, [0, 0.2]);
    face(b, s, e, [-0.35, 0.6]);
    face(b, e, n, [0, 0.9]);

    b.use(0x8c8c8c);
    b.cylinder([-5.9, 43.4, -3.1], [-5.9, 48.4, -3.1], 0.07);

    return { solid: b.build(), glass: glass.build() };
  },
};
