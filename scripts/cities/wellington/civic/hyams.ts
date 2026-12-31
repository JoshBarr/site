import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { pediment, sashes, shops } from "./cubaParts";
import { Elevation, head, type Opening, type Span } from "./elevation";
import { around, bar, patch, post } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Hyams Building at 118 Wakefield Street, of 1903, a backpackers' hostel
// now: an Edwardian warehouse front in pale render, the same both sides of its
// door, with half columns and hoods round the windows of the first floor. It's
// a front on the council's block.
//
// All of it is off the council's own photos from the air of 2022, which show
// the front square on: nobody seems to have put a photo from the street where
// it can be looked at. So the windows' sashes, the shops behind the glass and
// what the signs say are guessed or left plain, and the depths come from the
// shadows.

const WALL = 0x8a8a8a;
const TRIM = 0x9c9c9c;
const PANEL = 0x5e5e5e;
const STONE = 0x7c7c7c;
const JOINT = 0x646464;
const SASH = 0x585858;
const FRAME = 0xb0b0b0;

/** The front's middle, along it, and how far each half of it goes. */
const [MIDDLE, HALF] = [11.55, 11.2];

/** The wall's face and the glass, out from the council's wall. */
const [FACE, GLASS] = [0.42, 0.08];

/** Windows on each side of the middle, by how far they are from it. */
const PAIR = 0.64;
const SINGLES = [2.95, 5.35];
const [WING, NEAR, FAR] = [8.95, 8.33, 9.57];

const GIANT = [7.1, 10.75];
const sides = [-1, 1];

const both = (list: readonly number[]) =>
  sides.flatMap((side) => list.map((d) => MIDDLE + side * d));

const COLUMNS = both([PAIR, ...SINGLES, NEAR, FAR]);

/** Three tall windows' worth of wall, with what's in it. */
function storey(
  e: Elevation,
  glass: PaneBuilder,
  [low, high]: Span,
  y: Span,
  half: number
) {
  const holes = COLUMNS.map((u): Opening => ({ u: around(u, half), y }));
  e.b.use(WALL);
  e.skin([MIDDLE - HALF, MIDDLE + HALF], [low, high], FACE, holes, GLASS);

  for (const hole of holes)
    sashes(e, glass, hole, { v: GLASS, paint: SASH, lit: 0.55, glow: 0x86 });

  return holes;
}

/** The top floor, a plain row of windows with dark panels in the wings. */
function top(e: Elevation, glass: PaneBuilder) {
  storey(e, glass, [15, 17.95], [15.72, 17.4], 0.44);
  const { b } = e;
  b.use(TRIM);

  // The posts beside the windows, and a sill along the lot.
  for (const u of COLUMNS)
    for (const side of sides)
      e.block(around(u + side * 0.55, 0.09), [15.6, 17.55], FACE + 0.1, FACE);

  bar(e, [MIDDLE - HALF, MIDDLE + HALF], [15.45, 15.62], FACE + 0.12, FACE);
  b.use(PANEL);

  for (const u of both(GIANT))
    e.block(around(u, 0.36), [15.5, 17.4], FACE + 0.16, FACE);

  b.use(TRIM);
  e.moulding(
    [MIDDLE - HALF - 0.05, MIDDLE + HALF + 0.05],
    [
      [FACE, 17.52],
      [FACE + 0.14, 17.58],
      [FACE + 0.22, 17.8],
      [FACE + 0.22, 18.02],
      [-0.1, 18.02],
    ]
  );
}

/** The cornice, with a row of blocks under it. */
function cornice(e: Elevation) {
  const { b } = e;
  b.use(TRIM);
  e.moulding(
    [MIDDLE - HALF - 0.1, MIDDLE + HALF + 0.1],
    [
      [FACE, 14.12],
      [FACE + 0.16, 14.2],
      [FACE + 0.2, 14.5],
      [FACE + 0.62, 14.62],
      [FACE + 0.7, 14.95],
      [FACE, 15.18],
    ]
  );
  b.use(STONE);
  e.row(
    [MIDDLE - HALF, MIDDLE + HALF],
    [14.4, 14.6],
    FACE + 0.42,
    0.46,
    0.2,
    FACE + 0.18
  );
}

/** A half column by a first floor window, on its own pedestal. */
function column(e: Elevation, u: number) {
  const { b } = e;
  b.use(TRIM);
  post(e, [u, FACE + 0.04], [7, 9.72], 0.17);
  e.block(around(u, 0.27), [9.72, 9.98], FACE + 0.34, FACE);
  e.block(around(u, 0.24), [6.78, 7], FACE + 0.3, FACE);
  b.use(WALL);
  e.block(around(u, 0.22), [6.2, 6.78], FACE + 0.26, FACE);
}

/** The hood on two columns, round over one window and flat over a pair. */
function hood(e: Elevation, u: number, half: number, round: boolean) {
  const { b } = e;

  const arch: Opening = {
    u: around(u, half - 0.2),
    y: [9.98, round ? 10.62 : 10.5],
    rise: round ? 0.56 : 0.42,
  };

  const line = head(arch);
  b.use(WALL);

  // The wall over the arch, standing out as far as the columns do.
  for (let i = 1; i < line.length; i++) {
    const [p, q] = [line[i - 1], line[i]];

    e.face(
      [
        [p[0], p[1], FACE + 0.26],
        [q[0], q[1], FACE + 0.26],
        [q[0], 10.86, FACE + 0.26],
        [p[0], 10.86, FACE + 0.26],
      ],
      [0, 0, 1]
    );
    e.face(
      [
        [p[0], p[1], FACE],
        [q[0], q[1], FACE],
        [q[0], q[1], FACE + 0.26],
        [p[0], p[1], FACE + 0.26],
      ],
      [0, -1, 0]
    );
  }

  for (const side of sides)
    e.block(
      around(u + side * (half - 0.08), 0.12),
      [9.98, 10.86],
      FACE + 0.26,
      FACE
    );

  b.use(TRIM);

  if (round) {
    const crown = head({
      u: around(u, half + 0.12),
      y: [9.9, 11.2],
      rise: 0.4,
    });

    e.band(crown, 0.2, FACE + 0.44, FACE);
    b.use(WALL);
    e.shape(
      [[u - half, 10.8], [u + half, 10.8], ...crown.slice(1, -1).reverse()],
      FACE + 0.27,
      FACE
    );
  } else {
    e.moulding(around(u, half + 0.14), [
      [FACE + 0.26, 10.82],
      [FACE + 0.44, 10.94],
      [FACE + 0.46, 11.14],
      [FACE, 11.22],
    ]);
  }

  b.use(TRIM);
  e.block(around(u, 0.13), [arch.y[1] - 0.06, 10.98], FACE + 0.38, FACE);
}

/** The two floors of rooms under the cornice. */
function middle(e: Elevation, glass: PaneBuilder) {
  const { b } = e;
  const upper = storey(e, glass, [11.2, 15], [11.62, 14.02], 0.44);
  storey(e, glass, [5.6, 11.2], [7.1, 10.5], 0.5);
  b.use(TRIM);

  for (const { u, y } of upper) {
    for (const [at, side] of [
      [u[0], -1],
      [u[1], 1],
    ])
      e.block(
        around(at + side * 0.12, 0.1),
        [y[0], 14.15],
        FACE + 0.1,
        FACE,
        "upright"
      );

    e.block([u[0] - 0.24, u[1] + 0.24], [11.44, 11.62], FACE + 0.2, FACE);
  }

  for (const u of both(SINGLES)) {
    for (const side of sides) column(e, u + side * 0.8);

    hood(e, u, 0.98, true);
    b.use(TRIM);
    e.block(around(u, 0.56), [6.9, 7.1], FACE + 0.14, FACE);
  }

  for (const u of [MIDDLE, MIDDLE - WING, MIDDLE + WING]) {
    for (const side of sides) column(e, u + side * 1.36);

    hood(e, u, 1.54, false);
    b.use(TRIM);
    e.block(around(u, 1.1), [6.9, 7.1], FACE + 0.14, FACE);
    post(e, [u, FACE - 0.02], [7.1, 10.4], 0.11, [-1, 0, 1]);
  }

  // The wings' tall pilasters go up both floors, from pedestals of their own.
  for (const u of both(GIANT)) {
    b.use(WALL);
    e.block(around(u, 0.36), [7.6, 14.15], FACE + 0.15, FACE, "upright");
    e.block(around(u, 0.4), [6.25, 7.4], FACE + 0.2, FACE, "upright");
    b.use(TRIM);
    e.block(around(u, 0.46), [7.4, 7.62], FACE + 0.27, FACE);
    e.block(around(u, 0.42), [13.8, 14.15], FACE + 0.22, FACE);
  }

  // The string course over the shops, which steps out along the wings.
  for (const side of sides) {
    const inner = MIDDLE + side * 6.85;
    const outer = MIDDLE + side * HALF;

    e.moulding(
      [Math.min(inner, outer), Math.max(inner, outer)],
      [
        [FACE, 5.3],
        [FACE + 0.5, 5.46],
        [FACE + 0.56, 5.78],
        [FACE, 6.22],
      ]
    );
  }

  e.moulding(around(MIDDLE, 6.85), [
    [FACE, 5.62],
    [FACE + 0.34, 5.72],
    [FACE + 0.38, 5.96],
    [FACE, 6.22],
  ]);
}

/** A pier of banded stone between the shops. */
function pier(e: Elevation, u: number, half: number, foot: number) {
  const { b } = e;
  const v = FACE + 0.2;
  b.use(STONE);
  e.block(around(u, half + 0.06), [foot, 1.75], v + 0.06, FACE);
  b.use(WALL);
  e.block(around(u, half), [1.75, 5.1], v, FACE, "upright");
  b.use(JOINT);

  for (let y = 2.1; y < 5; y += 0.36)
    patch(e, around(u, half), around(y, 0.03), v + 0.012);

  b.use(TRIM);
  e.block(around(u, half + 0.1), [5.05, 5.32], v + 0.12, FACE);
}

/** Glass on a white frame that leans down from over a wing's shop. */
function awning(e: Elevation, u: number) {
  const { b } = e;
  const [l, r] = around(u, 1.72);
  const [high, low, out] = [4.72, 3.62, 2];

  // Both sides of the glass, which is dusty enough to do without seeing through.
  for (const up of [1, -1]) {
    b.use(up > 0 ? 0x747474 : 0x5c5c5c);
    e.face(
      [
        [l, low, out],
        [r, low, out],
        [r, high, FACE],
        [l, high, FACE],
      ],
      [0, up, 0]
    );
  }

  b.use(FRAME);

  for (const at of [l, u - 0.57, u + 0.57, r])
    b.cylinder(e.at([at, high, FACE]), e.at([at, low, out]), 0.035);

  for (const [y, v] of [
    [high, FACE + 0.05],
    [low, out],
  ])
    b.cylinder(e.at([l, y, v]), e.at([r, y, v]), 0.045);

  for (const at of [l, r])
    b.cylinder(e.at([at, 2.7, FACE]), e.at([at, low, out]), 0.03);
}

/** The shops, the hostel's door between them, and the glass over the wings. */
function street(e: Elevation, glass: PaneBuilder) {
  const { b } = e;
  const ground = (u: number) => 0.68 - 0.012 * u;

  shops(
    e,
    glass,
    [
      { span: around(MIDDLE - 9.15, 1.28), door: [1.7, 2.65], seed: 3 },
      { span: around(MIDDLE - 5.45, 0.62), seed: 7 },
      { span: around(MIDDLE - 3.1, 0.72), seed: 11 },
      {
        span: around(MIDDLE, 1.2),
        door: around(MIDDLE, 0.8),
        over: 3,
        seed: 13,
      },
      { span: around(MIDDLE + 3.1, 0.72), seed: 17 },
      { span: around(MIDDLE + 5.45, 0.62), seed: 19 },
      { span: around(MIDDLE + 9.15, 1.28), door: [20.6, 21.5], seed: 23 },
    ],
    {
      foot: ground,
      top: 4.75,
      v: FACE,
      tone: WALL,
      frame: SASH,
      riser: 1.4,
      back: -0.32,
    }
  );
  b.use(WALL);
  e.skin([MIDDLE - HALF, MIDDLE + HALF], [5.1, 5.6], FACE, []);

  for (const u of both([4.4, 6.5, 7.4, 10.85])) pier(e, u, 0.36, 0.1);

  for (const u of both([1.72])) pier(e, u, 0.26, 0.1);

  // The gable over the door, on its two piers.
  b.use(TRIM);
  e.block(around(MIDDLE, 2.1), [5.05, 5.3], FACE + 0.62, FACE);
  pediment(e, around(MIDDLE, 2.15), [5.3, 6.55], {
    v: FACE + 0.36,
    back: FACE,
    out: 0.3,
    thick: 0.28,
    tone: TRIM,
    field: WALL,
  });
  b.use(STONE);
  e.block(around(MIDDLE, 1.15), [0, 0.66], FACE + 0.55, FACE);

  for (const side of sides) awning(e, MIDDLE + side * WING);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const front = new Elevation(b, [14.8, -5.8], [-1.7, -22]);

  top(front, glass);
  cornice(front);
  middle(front, glass);
  street(front, glass);

  // The ends of the wall that stands out from the council's.
  b.use(WALL);

  for (const [u, side] of [
    [MIDDLE - HALF, -1],
    [MIDDLE + HALF, 1],
  ])
    front.face(
      [
        [u, -0.3, -0.5],
        [u, -0.3, FACE],
        [u, 17.95, FACE],
        [u, 17.95, -0.5],
      ],
      [side, 0, 0]
    );

  return { solid: b.build(), glass: glass.build() };
}

export const hyams: Civic = {
  id: "hyams",
  name: "Hyams Building",
  osm: 256928899,
  site: [1748783.8, 5427553, 1.2],
  // The awning at the left, which the model makes again.
  gone: [
    {
      outline: [
        [14.12, -6.25],
        [11.98, -8.36],
        [13, -9.4],
        [15.14, -7.29],
      ],
      high: 5.2,
    },
  ],
  create,
};
