import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { strip } from "./chapelParts";
import { Elevation, type Span } from "./elevation";
import type { Place } from "./plan";
import type { Civic } from "./types";

// The band rotunda in Shorland Park at Island Bay, opened in 1930 as the
// suburb's war memorial: eight white concrete sides under a heavy cornice and a
// low green dome, five of them closed to the height of a rail and three open to
// steps down to the paving.
//
// All of it is modelled, on the council's block, whose openings are only
// painted on. Which sides are open, their heights, the vents and the steps are
// off the council's aerial photos of 2022, the dome off those of 2025, and the
// rest off a small photo on Living Heritage's page about it.
//
// Guessed: the ceiling and the backs of the walls. The memorial's tablets
// aren't clear in any photo, so they're left out.

const WHITE = 0xbebebe;
const COPING = 0xc6c6c6;
const SHADE = 0xa8a8a8;
const PLINTH = 0xb0b0b0;
const VENT = 0x4a4a4a;
const FLOOR_GREY = 0x8a8a8a;
const STEP = 0x8e8e8e;
const RISER = 0x7c7c7c;
const DOME = 0x747474;
const DOME_LIT = 0x7c7c7c;

const FLOOR = 2.1;
const HEAD = 5.3;
const TOP = 6.2;
const OUT = 4.32;

/** Where its corners are, from east round by south. */
const TURN = (-2.2 * Math.PI) / 180;

const corner = (i: number, radius: number): Place => {
  const angle = TURN + (i * Math.PI) / 4;

  return [Math.cos(angle) * radius, Math.sin(angle) * radius];
};

const octagon = (radius: number, y: number) =>
  Array.from({ length: 8 }, (_, i): Vec => {
    const [x, z] = corner(i, radius);

    return [x, y, z];
  });

/** Its sides that are open: by south-east, south and south-west. */
const OPEN = [1, 2, 3];

const side = (b: ModelBuilder, i: number, radius: number) =>
  new Elevation(b, corner(i + 1, radius), corner(i, radius));

/** Two lines round it joined by what faces in or down. */
function lining(b: ModelBuilder, lower: Vec[], upper: Vec[], inside: Vec) {
  for (let i = 0; i < 8; i++) {
    const j = (i + 1) % 8;
    b.quad(inside, lower[i], lower[j], upper[j], upper[i]);
  }
}

/** A post at each corner, bent to follow it. */
function posts(b: ModelBuilder) {
  const wide = 0.48;
  const deep = 0.36;
  b.use(WHITE);

  for (let i = 0; i < 8; i++) {
    const [after, before] = [side(b, i, OUT), side(b, (i + 7) % 8, OUT)];
    const end = after.length;

    const outline = [
      corner(i, OUT),
      after.place(end - wide, 0),
      after.place(end - wide, -deep),
      before.place(wide, -deep),
      before.place(wide, 0),
    ];

    b.loft(
      [FLOOR - 0.02, HEAD + 0.02].map((y) =>
        outline.map(([x, z]): Vec => [x, y, z])
      ),
      { caps: false }
    );
  }
}

/** The closed sides: a wall to the rail with a plinth, and what's in it. */
function closed(b: ModelBuilder) {
  for (let i = 0; i < 8; i++) {
    if (OPEN.includes(i)) continue;

    const e = side(b, i, OUT);
    const all: Span = [0, e.length];
    const between: Span = [0.46, e.length - 0.46];

    b.use(WHITE);
    strip(e, all, [-1.2, FLOOR + 0.1], 0);
    b.use(SHADE);
    strip(e, between, [FLOOR + 0.1, 2.76], -0.06);
    e.face(
      [
        [between[0], FLOOR, -0.24],
        [between[1], FLOOR, -0.24],
        [between[1], 2.76, -0.24],
        [between[0], 2.76, -0.24],
      ],
      [0, 0, -1]
    );
    b.use(COPING);
    e.block(between, [2.75, 2.86], -0.01, -0.29);
    e.face(
      [
        [between[0], 2.75, -0.29],
        [between[1], 2.75, -0.29],
        [between[1], 2.86, -0.29],
        [between[0], 2.86, -0.29],
      ],
      [0, 0, -1]
    );
    // A band at the floor, over its own shadow.
    e.moulding(
      [-0.02, e.length + 0.02],
      [
        [0, FLOOR - 0.06],
        [0.06, FLOOR - 0.02],
        [0.06, FLOOR + 0.08],
        [0, FLOOR + 0.13],
      ],
      false
    );
    b.use(0x8c8c8c);
    strip(e, all, [FLOOR - 0.11, FLOOR - 0.06], 0.004);
    b.use(PLINTH);
    e.moulding(
      [-0.04, e.length + 0.04],
      [
        [0.09, -1.2],
        [0.09, 1],
        [0, 1.08],
      ],
      false
    );
  }

  // Two small vents on the west, and a grille and a pipe on the north-east.
  const west = side(b, 4, OUT);
  b.use(VENT);

  for (const u of [0.42, west.length - 0.5])
    strip(west, [u, u + 0.12], [1.5, 1.6], 0.012);

  const north = side(b, 7, OUT);
  strip(north, [1.5, 2.02], [1.4, 1.93], 0.012);
  b.use(0x808080);
  north.row([1.53, 2.01], [1.43, 1.9], 0.02, 0.09, 0.045);
  north.block([2.02, 2.06], [-0.6, 1.02], 0.13, 0.08, "upright");
}

const RISE = 0.2;
const TREAD = 0.31;
const STEPS = 6;

/**
 * Where a step's edge turns, or ends: square to the wall at both ends, at the
 * west one short of the corner.
 */
function turn(b: ModelBuilder, i: number, k: number): Place {
  if (i === OPEN[0]) {
    const e = side(b, i, OUT);

    return e.place(e.length, TREAD * k);
  }

  if (i > OPEN[OPEN.length - 1])
    return side(b, i - 1, OUT).place(0.46, TREAD * k);

  return corner(i, OUT + (TREAD * k) / Math.cos(Math.PI / 8));
}

/** The steps along the open sides, down to the paving. */
function steps(b: ModelBuilder) {
  for (const i of OPEN)
    for (let k = 0; k <= STEPS; k++) {
      const [p, q] = [turn(b, i + 1, k), turn(b, i, k)];
      const e = new Elevation(b, p, q);
      const y = FLOOR - RISE * k;

      b.use(RISER);
      strip(e, [0, e.length], [k < STEPS ? y - RISE : y - 1.6, y], 0);

      if (k === STEPS) continue;
      b.use(STEP);
      b.polygon(
        [p[0], y - 20, p[1]],
        [p, q, turn(b, i, k + 1), turn(b, i + 1, k + 1)].map(([x, z]): Vec => [
          x,
          y - RISE,
          z,
        ])
      );
    }

  // Their west end is open, past what holds up the post there.
  const last = side(b, 3, OUT);
  const end = new Elevation(b, last.place(0.46, 0), last.place(0.46, 3));
  b.use(WHITE);
  strip(last, [0, 0.46], [-1.2, FLOOR], 0);
  b.use(SHADE);

  for (let k = 0; k < STEPS; k++)
    for (const facing of [-1, 1])
      end.face(
        [
          [TREAD * k, -1, 0],
          [TREAD * (k + 1), -1, 0],
          [TREAD * (k + 1), FLOOR - RISE * (k + 1), 0],
          [TREAD * k, FLOOR - RISE * (k + 1), 0],
        ],
        [0, 0, facing]
      );

  // The east end is against a low wall that goes on along the paving.
  const first = side(b, OPEN[0], OUT);

  const e = new Elevation(
    b,
    first.place(first.length, -0.05),
    first.place(first.length, 1)
  );

  const line: Span[] = [
    [0, FLOOR + 0.1],
    [2.1, 1.05],
    [4.7, 0.95],
  ];

  for (let k = 1; k < line.length; k++) {
    const [[l, high], [r, low]] = [line[k - 1], line[k]];
    b.use(PLINTH);

    for (const [v, facing] of [
      [-0.2, -1],
      [0, 1],
    ])
      e.face(
        [
          [l, -1.2, v],
          [r, -1.2, v],
          [r, low, v],
          [l, high, v],
        ],
        [0, 0, facing]
      );
    b.use(COPING);
    e.face(
      [
        [l, high, -0.2],
        [r, low, -0.2],
        [r, low, 0],
        [l, high, 0],
      ],
      [0, 1, 0]
    );
  }

  b.use(PLINTH);
  e.face(
    [
      [4.7, -1.2, -0.2],
      [4.7, -1.2, 0],
      [4.7, 0.95, 0],
      [4.7, 0.95, -0.2],
    ],
    [1, 0, 0]
  );
}

function top(b: ModelBuilder) {
  b.use(WHITE);
  b.loft(
    [
      octagon(OUT, HEAD),
      octagon(OUT, 5.68),
      octagon(OUT + 0.08, 5.74),
      octagon(OUT + 0.1, 5.82),
      octagon(OUT + 0.36, 5.9),
    ],
    { caps: false }
  );
  b.use(COPING);
  b.loft(
    [
      octagon(OUT + 0.38, 5.9),
      octagon(OUT + 0.4, TOP - 0.02),
      octagon(OUT + 0.32, TOP + 0.02),
      octagon(3.86, TOP + 0.05),
    ],
    { caps: false }
  );

  // The beam's underside, its back and the ceiling.
  const over: Vec = [0, 40, 0];
  b.use(SHADE);
  lining(b, octagon(OUT, HEAD), octagon(OUT - 0.4, HEAD), over);
  b.use(0x949494);

  for (let i = 0; i < 8; i++) {
    const e = side(b, i, OUT - 0.4);
    e.face(
      [
        [0, HEAD, 0],
        [e.length, HEAD, 0],
        [e.length, 5.7, 0],
        [0, 5.7, 0],
      ],
      [0, 0, -1]
    );
  }

  b.polygon(over, octagon(OUT - 0.4, 5.7));

  // The dome, on a low drum.
  const round = (radius: number, y: number) =>
    Array.from({ length: 24 }, (_, i): Vec => {
      const angle = (i / 12) * Math.PI;

      return [Math.cos(angle) * radius, y, Math.sin(angle) * radius];
    });

  b.use(COPING);
  b.loft([round(3.86, TOP), round(3.84, TOP + 0.12), round(3.72, TOP + 0.13)], {
    caps: false,
  });

  const [radius, rise, foot] = [3.74, 1.28, TOP + 0.08];
  const ball = (radius ** 2 + rise ** 2) / (2 * rise);

  const rings = [1, 0.86, 0.7, 0.52, 0.32, 0.12].map((share) =>
    round(
      radius * share,
      foot + rise - ball + Math.sqrt(ball ** 2 - (radius * share) ** 2)
    )
  );

  b.use(DOME);
  b.loft(rings.slice(0, 4), { caps: false });
  b.use(DOME_LIT);
  b.loft(rings.slice(3));
}

function create() {
  const b = new ModelBuilder();

  closed(b);
  steps(b);
  posts(b);
  b.use(FLOOR_GREY);
  b.polygon([0, -20, 0], octagon(OUT - 0.02, FLOOR));
  top(b);

  return { solid: b.build() };
}

export const islandBayRotunda: Civic = {
  id: "island-bay-rotunda",
  name: "Island Bay Band Rotunda",
  osm: 326487924,
  site: [1748154.8, 5421606.5, 2.2],
  instead: "building",
  create,
};
