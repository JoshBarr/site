import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { verge } from "./chapelParts";
import { sashes } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, bar, ends, patch, rim, sheet } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Theosophical Society's hall in Marion Street (1918): a small brick
// temple, with four pilasters, a frieze, and a pediment with the society's
// seal and motto in it. A new front stands on the council's block.
//
// From a KartaView street photo of about 2019, straightened to measure it, and
// the council's photos of 2022 for its size and its car park side. The seal's
// smallest details are left out, and its painted mural's a plain patch.
//
// Guessed: how deep the doorway goes, and what's in the round windows.

const CREAM = 0x848484;
const PALE = 0x929292;
const BRICK = 0x525252;
const JOINT = 0x4a4a4a;
const FIELD = 0x5e5e5e;
const ROSE = 0x707070;
const FLUTE = 0x727272;
const PLINTH = 0x646464;
const DARK = 0x3c3c3c;
const SLATE = 0x505050;

const WIDE = 8.6;
const MIDDLE = 4.25;
const FOOT = -0.95;
const GROUND = -0.4;

/** How far out the bricks are, then the pilasters. */
const OUT = 0.28;
const PILASTER = OUT + 0.2;
const PILASTERS = [0.72, 2.74, 5.76, 7.78];
const HALF = 0.28;

const BASE = 0.12;
const CAPITAL = 3.9;
const FRIEZE: Span = [4.14, 4.6];
const CORNICE: Span = [4.78, 5.08];
const TOP = 7.86;
const REACH = 4.68;
const PITCH = (TOP - CORNICE[1]) / REACH;

const DOOR: Opening = { u: [3.34, 5.16], y: [GROUND, 2.94] };

/** Its left end stops short, against the taller building next door. */
const LEFT = 0.02;

/** A line up and down the pediment, `drop` m under its top edge. */
const rake = (drop: number, reach = REACH): Span[] => [
  [
    Math.max(MIDDLE - reach, LEFT),
    TOP - Math.min(reach, MIDDLE - LEFT) * PITCH - drop,
  ],
  [MIDDLE, TOP - drop],
  [MIDDLE + reach, TOP - reach * PITCH - drop],
];

function pilasters(front: Elevation) {
  const { b } = front;

  for (const u of PILASTERS) {
    b.use(CREAM);
    front.block(around(u, HALF), [BASE, CAPITAL], PILASTER, OUT, "upright");
    front.block(around(u, HALF + 0.05), [3.6, 3.66], PILASTER + 0.05, OUT);
    front.moulding(around(u, HALF + 0.1), [
      [OUT, 3.74],
      [PILASTER + 0.03, 3.74],
      [PILASTER + 0.12, 3.84],
      [PILASTER + 0.12, CAPITAL],
      [OUT, CAPITAL],
    ]);
    b.use(FLUTE);

    for (let i = 0; i < 5; i++)
      patch(
        front,
        around(u + (i - 2) * 0.1, 0.022),
        [BASE + 0.12, 3.54],
        PILASTER + 0.006
      );
    b.use(ROSE);
    front.block(
      around(u, HALF + 0.05),
      [BASE, BASE + 0.07],
      PILASTER + 0.06,
      OUT
    );
    b.use(PLINTH);
    front.block(around(u, HALF + 0.09), [FOOT, BASE], PILASTER + 0.1, OUT);
  }
}

/** Bricks between the pilasters, a round window and a white panel in each. */
function bays(front: Elevation) {
  const { b } = front;

  const sides: Span[] = [
    [PILASTERS[0] + HALF, PILASTERS[1] - HALF],
    [PILASTERS[2] + HALF, PILASTERS[3] - HALF],
  ];

  for (const [l, r] of sides) {
    const middle = (l + r) / 2;
    const [y, radius] = [2.68, 0.42];

    b.use(BRICK);
    patch(front, [l, r], [BASE, CAPITAL], OUT);
    b.use(JOINT);

    for (let up = BASE + 0.23; up < CAPITAL - 0.1; up += 0.23)
      patch(front, [l, r], around(up, 0.011), OUT + 0.004);

    b.use(0x363636, 0x585858);
    front.disc(middle, y, radius, OUT + 0.012, { sides: 18 });

    const circle = (size: number) =>
      Array.from({ length: 19 }, (_, i): Span => {
        const angle = Math.PI - (i * Math.PI * 2) / 18;

        return [middle + Math.cos(angle) * size, y + Math.sin(angle) * size];
      });

    b.use(PALE);
    front.band(circle(radius), 0.13, OUT + 0.1, OUT);

    const panel: Span = around(middle, 0.48);
    front.surround({ u: panel, y: [0.98, 1.58] }, 0.05, OUT + 0.06, OUT);
    front.block(
      [panel[0] - 0.05, panel[1] + 0.05],
      [0.92, 0.98],
      OUT + 0.08,
      OUT
    );
    b.use(0x868686);
    patch(front, panel, [0.98, 1.58], OUT + 0.02);
    b.use(DARK);
    patch(front, around(middle, 0.11), [-0.13, -0.02], OUT + 0.07);
    b.use(PLINTH);
    bar(front, [l, r], [FOOT, BASE], OUT + 0.06, OUT);
  }
}

function doorway(front: Elevation) {
  const { b } = front;
  const [l, r] = [PILASTERS[1] + HALF, PILASTERS[2] - HALF];
  b.use(BRICK);
  front.skin([l, r], [FOOT, CAPITAL], OUT, [DOOR], 0.03);

  // Its moulded frame, pale outside and dark within.
  b.use(PALE);
  front.surround({ u: [3.22, 5.28], y: [0.16, 3.06] }, 0.09, OUT + 0.1, OUT);
  b.use(ROSE);
  front.surround({ u: [3.28, 5.22], y: [0.16, 3] }, 0.06, OUT + 0.07, OUT);
  b.use(FIELD);
  front.surround({ ...DOOR, y: [0.16, 2.94] }, 0.06, OUT + 0.05, OUT);

  // One door's open.
  b.use(0x5a5a5a);
  patch(front, DOOR.u, DOOR.y, 0.035);
  b.use(DARK, 0x303030);
  patch(front, [DOOR.u[0], 4.02], [0.18, 2.66], 0.045);
  b.use(0x6a6a6a);
  patch(front, DOOR.u, [2.66, 2.8], 0.05);
  b.use(0x505050);
  patch(front, around(4.56, 0.012), [0.18, 2.66], 0.045);
  b.use(PLINTH);

  for (const [i, v] of [PILASTER + 0.34, PILASTER + 0.06, OUT - 0.02].entries())
    front.block(
      [DOOR.u[0] - 0.12 + i * 0.06, DOOR.u[1] + 0.12 - i * 0.06],
      [FOOT, GROUND + 0.19 * (i + 1)],
      v,
      0.03
    );

  // Its name.
  b.use(CREAM);
  front.block([l + 0.02, r - 0.02], [3.26, 3.78], OUT + 0.05, OUT);
  b.use(FIELD);
  patch(front, [l + 0.08, r - 0.08], [3.31, 3.73], OUT + 0.055);
  b.use(PALE);
  front.letters("THEOSOPHICAL", [MIDDLE, 3.54, OUT + 0.055], 0.155, {
    weight: 0.2,
    depth: 0.02,
    flat: true,
  });
  front.letters("SOCIETY", [MIDDLE, 3.345, OUT + 0.055], 0.135, {
    weight: 0.2,
    depth: 0.02,
    flat: true,
  });

  for (const side of [-1, 1])
    front.disc(MIDDLE + side * 0.72, 3.41, 0.045, OUT + 0.07, { sides: 8 });
}

/** Architrave, frieze and cornice, all the way across. */
function entablature(front: Elevation) {
  const { b } = front;
  const span: Span = [0.3, WIDE - 0.4];
  b.use(CREAM);
  front.moulding(span, [
    [0, CAPITAL],
    [PILASTER + 0.02, CAPITAL],
    [PILASTER + 0.02, 4.03],
    [PILASTER + 0.06, 4.03],
    [PILASTER + 0.06, FRIEZE[0]],
  ]);
  b.use(FIELD);
  bar(front, span, FRIEZE, PILASTER, 0);
  ends(front, span, FRIEZE, PILASTER);

  const every = (PILASTERS[3] - PILASTERS[0]) / 10;

  for (let i = 0; i <= 10; i++) {
    const u = PILASTERS[0] + i * every;
    b.use(CREAM);
    front.block(around(u, 0.14), FRIEZE, PILASTER + 0.05, PILASTER, "upright");
    front.block(
      around(u, 0.15),
      [4.08, FRIEZE[0] + 0.02],
      PILASTER + 0.08,
      PILASTER
    );
    b.use(FLUTE);

    for (const side of [-1, 0, 1])
      patch(
        front,
        around(u + side * 0.08, 0.016),
        [FRIEZE[0] + 0.05, FRIEZE[1] - 0.04],
        PILASTER + 0.055
      );
  }

  b.use(ROSE);
  front.moulding(
    [span[0] - 0.08, span[1] + 0.08],
    [
      [0, FRIEZE[1]],
      [PILASTER + 0.08, FRIEZE[1]],
      [PILASTER + 0.14, CORNICE[0]],
    ]
  );
  b.use(CREAM);
  front.moulding(
    [LEFT, MIDDLE + REACH],
    [
      [-0.4, CORNICE[0]],
      [0.98, CORNICE[0]],
      [0.98, CORNICE[0] + 0.16],
      [1.06, CORNICE[1]],
      [0.42, CORNICE[1] + 0.06],
    ]
  );
}

function seal(front: Elevation, v: number) {
  const { b } = front;
  const y = 5.92;

  const round = (radius: number, steps: number) =>
    Array.from({ length: steps + 1 }, (_, i): Span => {
      const angle = Math.PI / 2 - (i * Math.PI * 2) / steps;

      return [
        MIDDLE + Math.cos(angle) * radius * 0.96,
        y + Math.sin(angle) * radius,
      ];
    });

  b.use(PALE);
  front.band(round(0.36, 18), 0.075, v + 0.05, v);
  front.disc(MIDDLE, y + 0.5, 0.085, v + 0.06, { sides: 10, back: v });

  // Two triangles, one each way up, and a cross with a loop between them.
  for (const [up, tone] of [
    [-1, 0x747474],
    [1, PALE],
  ] as const) {
    b.use(tone);

    const corner = (i: number): Span => {
      const angle = Math.PI / 2 + (i * Math.PI * 2) / 3;

      return [MIDDLE + Math.cos(angle) * 0.27, y + up * Math.sin(angle) * 0.27];
    };

    rim(
      front,
      [0, 1, 2, 3].map((i) => corner(i)),
      0.045 * -up,
      v + (up > 0 ? 0.03 : 0.02)
    );
  }

  b.use(PALE);
  patch(front, around(MIDDLE, 0.014), [y - 0.11, y + 0.02], v + 0.03);
  patch(front, around(MIDDLE, 0.05), around(y, 0.014), v + 0.03);
  front.disc(MIDDLE, y + 0.055, 0.035, v + 0.03, { sides: 8 });

  for (const [text, side, row] of [
    ["THERE", -1, 0],
    ["IS NO", -1, 1],
    ["RELIGION", -1, 2],
    ["HIGHER", 1, 0],
    ["THAN", 1, 1],
    ["TRUTH", 1, 2],
  ] as const)
    front.letters(
      text,
      [MIDDLE + side * (0.78 + row * 0.04), y + 0.08 - row * 0.215, v],
      0.135,
      { weight: 0.18, depth: 0.025, flat: true }
    );
}

function pediment(front: Elevation) {
  const { b } = front;
  const wall = 0.42;
  b.use(CREAM);
  sheet(front, rake(0.3), wall);

  // The sunk field, and a moulding round it.
  const field: Span[] = [
    [MIDDLE - 2.72, 5.32],
    [MIDDLE + 2.72, 5.32],
    [MIDDLE, 5.32 + 2.72 * PITCH],
  ];

  b.use(FIELD);
  sheet(front, field, wall + 0.01);
  b.use(PALE);
  rim(front, [field[0], field[2], field[1]], 0.07, wall + 0.02);
  rim(front, [field[1], field[0]], 0.05, wall + 0.02);
  seal(front, wall + 0.01);

  // Its raking cornice: a dark soffit, a fascia, and a moulding over that.
  b.use(CREAM);
  verge(front, rake(0.36, REACH - 0.5), 0.12, wall + 0.12, wall);
  b.use(ROSE);
  verge(front, rake(0.14), 0.2, 0.96, wall - 0.4);
  b.use(CREAM);
  verge(front, rake(0), 0.15, 1.06, -0.95);
  b.use(SLATE);

  const [left, peak, right] = rake(-0.012);

  for (const [u, y] of [left, right])
    front.face(
      [
        [...peak, 1],
        [...peak, -0.95],
        [u, y, -0.95],
        [u, y, 1],
      ],
      [Math.sign(u - MIDDLE) * 0.5, 1, 0]
    );

  // The back of it, over the roof.
  b.use(0x5a5a5a);
  front.face(
    rake(0.02).map(([u, y]) => [u, y, -0.94] as const),
    [0, 0, -1]
  );
}

/** The car park side: its mural, its door and its window. */
function side(b: ModelBuilder, glass: PaneBuilder) {
  const wall = new Elevation(b, [-12.4, -1.1], [8.7, 8.2]);
  b.use(0x626262);
  patch(wall, [0.2, 9.3], [FOOT, 4.9], 0.02);
  b.use(0x8a8a8a);

  const window: Opening = { u: [17.35, 18.35], y: [2.4, 4.1] };
  wall.skin([9.3, wall.length], [FOOT, 4.9], 0.06, [window], 0);
  sashes(wall, glass, window, { v: 0.02, paint: 0x5a5a5a, across: 2, meet: 0 });
  b.use(0x808080);
  wall.block([17.25, 18.45], [2.3, 2.4], 0.12, 0.05);
  b.use(DARK);
  patch(wall, [12.95, 14.5], [FOOT, 2.5], 0.07);
  b.use(0x484848);
  patch(wall, around(13.72, 0.02), [FOOT, 2.5], 0.075);
  b.use(0x909090);
  wall.block([9.3, 9.42], [FOOT, 4.9], 0.14, 0.05);
  bar(wall, [1.3, wall.length + 0.3], [4.84, 4.98], 0.52, 0.36);

  // Skylights in the roof on this side.
  b.use(0x3e3e3e, 0x202020);

  for (const u of [8.4, 10.3, 12.3, 13.3, 16.4, 17.5]) {
    const at = (back: number) => 5.55 + 0.51 * back;
    wall.face(
      [
        [u - 0.25, at(0.5), -0.5],
        [u + 0.25, at(0.5), -0.5],
        [u + 0.25, at(1.3), -1.3],
        [u - 0.25, at(1.3), -1.3],
      ],
      [0, 1, 0.5]
    );
  }
}

const FRONT: readonly [Place, Place] = [
  [-8.42, -8.65],
  [-11.92, -0.85],
];

/** Only to set out plans on. */
const corner = new Elevation(new ModelBuilder(), ...FRONT);

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const front = new Elevation(b, ...FRONT);

  // Bricks at its two ends, outside the pilasters.
  b.use(BRICK);

  for (const span of [
    [0.05, PILASTERS[0] - HALF],
    [PILASTERS[3] + HALF, WIDE - 0.1],
  ] satisfies Span[]) {
    patch(front, span, [FOOT, CORNICE[0]], OUT);
    ends(front, span, [FOOT, CORNICE[0]], OUT);
  }

  // Its left corner, where the block's eaves are left out.
  front.block([-0.12, 0.06], [FOOT, 5.1], 0.03, -0.3, "upright");
  b.use(CREAM);
  front.block([-0.1, 0.03], [4.78, 5.27], 0.5, -0.1);

  bays(front);
  doorway(front);
  pilasters(front);
  entablature(front);
  pediment(front);
  side(b, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const theosophical: Civic = {
  id: "theosophical",
  name: "Theosophical Society Building",
  osm: 644807515,
  site: [1748755, 5427042.8, 10],
  // The end of the block's own eaves, which goes through the wall next door.
  gone: [
    {
      outline: [
        corner.place(-0.5, 0),
        corner.place(-0.12, 0),
        corner.place(-0.12, 0.42),
        corner.place(-0.5, 0.42),
      ],
      high: 5.15,
    },
  ],
  create,
};
