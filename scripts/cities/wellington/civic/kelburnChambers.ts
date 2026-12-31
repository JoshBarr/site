import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { course, pilaster, sashes, scroll } from "./cubaParts";
import { Elevation, head, type Opening, type Span } from "./elevation";
import { around, bar, patch, sheet } from "./officeFronts";
import type { Place } from "./plan";
import { type Look, PaneBuilder, straight } from "./shapes";
import type { Civic } from "./types";
import { roll } from "./weathered";

// Kelburn Chambers, 280 to 284 Lambton Quay: a narrow plaster front of 1900 at
// the way into Cable Car Lane, with a great arched window over three square
// ones, the same again round the corner, and an iron roof like a lid.
//
// The council's 2022 model has the block behind and its roof. The two upper
// floors are from Charles Fearnley's photo of the 1960s; the arched shop, the
// balcony with a glass rail where the verandah was, and the cream paint with
// pale window frames are from Andykatib's photo of next door (December 2026),
// which has a strip of this front down its edge. So what the upper floor is
// like now is taken from the older photo, along with the lane's side. The
// plain wall further up the lane, and what's in the shop, are guesses.

const WALL = 0xa0a0a0;
const TRIM = 0xb0b0b0;
const SHADE = 0x828282;
const FRAME = 0x8c8c8c;
const STEEL = 0x4a4a4a;

const CLEAR: Look = { tone: 0.05, day: 0.35, night: 0.06, mesh: 0 };

/** The street's two faces, clear of the block's own walls. */
const CORNER: Place = [23.48, 3.38];
const NORTH: Place = [23.48, -1.9];
const LANE: Place = [17.9, 3.38];
const LINE = [LANE, CORNER, NORTH];

/** Up the wall, from the pavement. */
const GROUND = -9.45;
const BALCONY = -4.6;
const FIRST: Span = [-4.55, -1.15];
const BELT = -0.15;
const SECOND: Span = [0.05, 4.3];
const CORNICE = 5.95;

/** Where the arch springs from, over the side lights. */
const SPRING = 2.98;

/** Three square windows between broad pilasters with scrolls at their heads. */
function lower(wall: Elevation, glass: PaneBuilder, balcony: boolean) {
  const { b, length } = wall;
  const middle = length / 2;
  const low = balcony ? BALCONY + 0.05 : -4;

  const holes = [-1.42, 0, 1.42].map((u, i): Opening => ({
    u: around(middle + u, i === 1 ? 0.52 : 0.38),
    y: [low, -1.42],
  }));

  b.use(WALL);
  wall.skin([0, length], [-5.6, SECOND[0]], 0, holes, -0.2);

  for (const hole of holes)
    sashes(wall, glass, hole, {
      paint: FRAME,
      meet: 0.66,
      frame: 0.1,
      across: hole.u[1] - hole.u[0] > 0.9 ? 2 : 1,
    });

  for (const [u, half] of [
    [0.36, 0.3],
    [middle - 0.8, 0.22],
    [middle + 0.8, 0.22],
    [length - 0.36, 0.3],
  ]) {
    b.use(TRIM);
    wall.block(around(u, half + 0.05), [FIRST[0], -4], 0.2);
    pilaster(wall, u, half, [-4, FIRST[1]], 0.15, {
      tone: TRIM,
      order: "scrolls",
    });
    b.use(SHADE);
    patch(wall, around(u, half * 0.55), [-3.7, -1.65], 0.156);
  }
}

/** A window of three lights, the middle one arched, between carved panels. */
function upper(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const middle = length / 2;

  const arch: Opening = {
    u: around(middle, 0.68),
    y: [0.35, SPRING + 0.68],
    rise: 0.68,
  };

  const sides = [-1, 1].map((side): Opening => ({
    u: around(middle + side * 1.4, 0.3),
    y: [0.35, 2.55],
  }));

  b.use(WALL);
  wall.skin([0, length], [SECOND[0], 5.4], 0, [arch, ...sides], -0.24);
  sashes(wall, glass, arch, { v: -0.24, paint: FRAME, meet: 0.7, across: 2 });

  for (const hole of sides)
    sashes(wall, glass, hole, { v: -0.24, paint: FRAME, meet: 0.5 });

  b.use(TRIM);
  bar(wall, arch.u, [2.5, 2.62], -0.1, -0.2);
  wall.band(head(arch), 0.28, 0.1);
  wall.band(
    head({
      u: around(middle, 0.84),
      y: [SPRING, SPRING + 0.84],
      rise: 0.84,
    }),
    0.12,
    0.17,
    0.09
  );
  scroll(wall, middle, [SPRING + 0.62, 4.16], 0.12, 0.3);

  // The lintels over the side lights, on small pilasters.
  for (const side of [-1, 1]) {
    const [near, far] = [middle + side * 0.86, middle + side * 1.86];
    const span: Span = side < 0 ? [far, near] : [near, far];

    b.use(TRIM);
    wall.moulding(
      [span[0] - 0.02, span[1] + 0.1],
      [
        [0, 2.62],
        [0.14, 2.64],
        [0.14, 2.8],
        [0.26, 2.9],
        [0.26, SPRING],
        [0, SPRING + 0.02],
      ]
    );
    pilaster(wall, middle + side * 0.89, 0.17, [0.3, 2.62], 0.1, {
      tone: TRIM,
      order: "leaves",
    });
    pilaster(wall, middle + side * 1.8, 0.09, [0.3, 2.62], 0.08, {
      tone: TRIM,
      order: "leaves",
    });
    carving(wall, middle + side * 1.45, side);
  }

  for (const u of [0.36, length - 0.36]) {
    b.use(TRIM);
    pilaster(wall, u, 0.3, SECOND, 0.16, { tone: TRIM, order: "leaves" });
    b.use(SHADE);
    patch(wall, around(u, 0.18), [0.45, 3.4], 0.166);
  }
}

/** Leaves cut in the panel beside the arch, round a boss. */
function carving(wall: Elevation, u: number, side: number) {
  const { b } = wall;
  const field: Span = [3.12, 4.16];

  b.use(SHADE);
  sheet(
    wall,
    [
      [u + side * 0.42, field[0]],
      [u + side * 0.42, field[1]],
      [u - side * 0.52, field[1]],
      [u - side * 0.24, field[0] + 0.55],
      [u - side * 0.1, field[0]],
    ],
    0.02
  );

  const centre: Span = [u + side * 0.12, 3.68];

  for (let i = 0; i < 9; i++) {
    const turn = (i / 9) * Math.PI * 2;
    const [x, y] = [Math.cos(turn), Math.sin(turn)];
    const long = 0.25 + 0.12 * roll(i * 7 + 3);

    b.use(i % 2 ? TRIM : 0xa0a0a0);
    wall.face(
      [
        [centre[0] + x * 0.07, centre[1] + y * 0.07, 0.03],
        [
          centre[0] + x * long - y * 0.09,
          centre[1] + y * long * 1.15 + x * 0.09,
          0.1,
        ],
        [
          centre[0] + x * long + y * 0.06,
          centre[1] + y * long * 1.15 - x * 0.06,
          0.06,
        ],
      ],
      [0, 0, 1]
    );
  }

  b.use(TRIM);
  wall.disc(centre[0], centre[1], 0.09, 0.11, { sides: 7, back: 0.02 });
}

/** What runs round the corner: the belt over the first floor, and the cornice. */
function courses(b: ModelBuilder, faces: readonly Elevation[]) {
  b.use(TRIM);

  for (const outline of [
    [
      [0, -5.2],
      [0.1, -5.16],
      [0.1, -5],
      [0, -4.96],
    ],
    [
      [0, FIRST[1]],
      [0.2, FIRST[1] + 0.02],
      [0.2, -0.86],
      [0.14, -0.84],
      [0.14, -0.52],
      [0.3, -0.42],
      [0.46, -0.3],
      [0.48, BELT],
      [0, 0.05],
    ],
    [
      [0, SECOND[1]],
      [0.22, SECOND[1] + 0.02],
      [0.22, 4.56],
      [0.14, 4.6],
      [0.14, 5.12],
      [0.26, 5.18],
      [0.26, 5.36],
      [0.68, 5.46],
      [0.7, 5.66],
      [0.86, 5.86],
      [0.86, CORNICE],
      [0.1, CORNICE + 0.06],
    ],
    [
      [0.1, CORNICE],
      [0.1, 6.55],
      [0.2, 6.6],
      [0.2, 6.72],
      [-0.2, 6.74],
      [-0.2, CORNICE],
    ],
  ] satisfies Span[][])
    course(b, LINE, outline);

  for (const wall of faces) {
    wall.row([0.1, wall.length - 0.05], [5.22, 5.42], 0.6, 0.32, 0.15, 0.24);
    b.use(TRIM);
  }
}

/** Little blocks on the parapet's corners, and a shell on each. */
function acroters(b: ModelBuilder, street: Elevation, lane: Elevation) {
  for (const [wall, u] of [
    [street, 0.3],
    [street, street.length - 0.4],
    [lane, 0.4],
  ] as const) {
    b.use(TRIM);
    wall.block(around(u, 0.34), [CORNICE, 6.92], 0.24, -0.44);
    wall.block(around(u, 0.4), [6.92, 7.02], 0.3, -0.5);
    wall.shape(
      Array.from({ length: 7 }, (_, i): Span => {
        const turn = (Math.PI * i) / 6;

        return [u + Math.cos(turn) * 0.27, 7.02 + Math.sin(turn) * 0.28];
      }),
      0.1,
      -0.3
    );
  }
}

/** The pavement's shop, in one flat arch between piers of cut stone. */
function shop(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;

  const hole: Opening = {
    u: [0.86, length - 0.92],
    y: [GROUND + 0.1, -5.95],
    rise: 0.95,
  };

  b.use(WALL);
  wall.skin([0, length], [GROUND - 1, -5.4], 0, [hole], -0.25);
  wall.glaze(
    glass,
    { u: hole.u, y: [hole.y[0], hole.y[1]] },
    { v: -0.2, across: 3, lit: 1, glow: 0x8a, seed: 3 }
  );

  // Its glass goes up behind the arch, whose corners the wall hides.
  b.use(STEEL);

  const third = (hole.u[1] - hole.u[0]) / 3;

  for (const u of [hole.u[0] + third, hole.u[1] - third])
    patch(wall, around(u, 0.04), hole.y, -0.16);

  patch(wall, hole.u, [-7.05, -6.97], -0.158);
  patch(wall, hole.u, [hole.y[0], hole.y[0] + 0.2], -0.157);

  // Posters and stands in the window, nobody's in particular.
  for (const [u, half, low, high, tone] of [
    [1.35, 0.32, -9, -7.5, 0x6e],
    [2.6, 0.36, -8.9, -7.9, 0x5c],
    [3.85, 0.3, -9, -7.3, 0x74],
  ]) {
    b.use(tone * 0x010101, 0x343434);
    patch(wall, around(u, half), [low, high], -0.17);
  }

  // The joints of the stone, square at the piers and fanned over the arch.
  b.use(SHADE);

  for (let y = GROUND + 0.62; y < -6.7; y += 0.46)
    for (const span of [
      [0.04, 0.8],
      [length - 0.86, length - 0.04],
    ] satisfies Span[])
      patch(wall, span, [y, y + 0.05], 0.012);

  const line = head(hole);

  for (let i = 0; i < line.length; i += 2) {
    const [u, y] = line[i];
    const turn = ((u - length / 2) / (length / 2)) * 0.95;
    const [x, up] = [Math.sin(turn), Math.cos(turn)];
    const long = Math.min((-5.45 - y) / up, 1);

    sheet(
      wall,
      [
        [u - 0.025, y + 0.06],
        [u + 0.025, y + 0.06],
        [u + 0.025 + x * long, y + up * long],
        [u - 0.025 + x * long, y + up * long],
      ],
      0.012
    );
  }
}

/** The balcony over the pavement: steel, boards on joists, and a glass rail. */
function balcony(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const out = 2.62;
  const span: Span = [0.02, length - 0.05];

  b.use(STEEL);
  wall.block(span, [BALCONY - 0.34, BALCONY], out, 0.02);
  b.use(0x8a8a8a);
  wall.face(
    [
      [span[0], BALCONY + 0.01, 0],
      [span[1], BALCONY + 0.01, 0],
      [span[1], BALCONY + 0.01, out],
      [span[0], BALCONY + 0.01, out],
    ],
    [0, 1, 0]
  );
  b.use(0x606060);

  for (let u = 0.3; u < length; u += 0.52)
    wall.block(
      around(u, 0.05),
      [BALCONY - 0.46, BALCONY - 0.33],
      out - 0.15,
      0.03
    );

  // The gutter under its front edge.
  b.use(0xa4a4a4);
  wall.block(span, [BALCONY - 0.5, BALCONY - 0.34], out - 0.02, out - 0.16);

  const rail: Span = [BALCONY + 0.02, BALCONY + 1.12];
  const edge = out - 0.08;
  b.use(STEEL);
  wall.block(span, [rail[1] - 0.05, rail[1]], out - 0.04, out - 0.11);

  for (let i = 0; i <= 4; i++)
    wall.block(
      around(span[0] + 0.03 + ((span[1] - span[0] - 0.06) * i) / 4, 0.025),
      rail,
      out - 0.05,
      out - 0.1
    );

  for (const u of [span[0], span[1] - 0.05])
    wall.block([u, u + 0.05], [rail[1] - 0.05, rail[1]], out - 0.1, 0.05);

  const pane = { foot: rail[0] + 0.1, head: rail[1] - 0.08 };

  const corners = [
    wall.place(span[0] + 0.03, 0.1),
    wall.place(span[0] + 0.03, edge),
    wall.place(span[1] - 0.03, edge),
    wall.place(span[1] - 0.03, 0.1),
  ];

  for (let i = 1; i < corners.length; i++) {
    const [from, to] = straight(corners[i - 1], corners[i], 1);

    glass.bay(from, to, {
      bay: 0,
      off: 0,
      foot: [pane.foot, pane.foot],
      head: [pane.head, pane.head],
      lookAt: CLEAR,
    });
  }
}

/** Up the lane, past the corner's bay: a plain wall with tall sashes. */
function plain(b: ModelBuilder, glass: PaneBuilder) {
  const wall = new Elevation(b, [0.4, 3.16], [17.9, 3.16]);
  const { length } = wall;

  const holes = [1.6, 4.6, 7.6, 10.6, 13.6, 16].flatMap((u) =>
    [
      [-3.9, -1.7],
      [0.4, 2.7],
    ].map(([low, high]): Opening => ({ u: around(u, 0.46), y: [low, high] }))
  );

  b.use(0x8e8e8e);
  wall.skin([0, length], [-5.6, 5.45], 0, holes, -0.04);

  for (const hole of holes) {
    wall.glaze(glass, hole, { v: 0.02, across: 1, lit: 0.4 });
    b.use(FRAME);
    patch(wall, hole.u, around((hole.y[0] + hole.y[1]) / 2, 0.035), 0.03);
    b.use(TRIM);
    wall.block(
      [hole.u[0] - 0.08, hole.u[1] + 0.08],
      [hole.y[0] - 0.12, hole.y[0]],
      0.12
    );
  }

  b.use(0x6a6a6a);
  bar(wall, around(length - 0.35, 0.05), [-5.6, 5.4], 0.12, 0.01);
}

export const kelburnChambers: Civic = {
  id: "kelburn-chambers",
  name: "Kelburn Chambers",
  osm: 927162990,
  site: [1748642.6, 5428173.1, 10.3],
  // The slabs the council drew over the pavement where the balcony is, with
  // the bit of wall behind them, which is put back below.
  gone: [
    {
      outline: [
        [21.3, 3.7],
        [26.4, 3.7],
        [26.4, -2.6],
        [21.3, -2.6],
      ],
      high: -1.2,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const street = new Elevation(b, CORNER, NORTH);
    const lane = new Elevation(b, LANE, CORNER);

    for (const wall of [street, lane]) {
      lower(wall, glass, wall === street);
      upper(wall, glass);
    }

    courses(b, [street, lane]);
    acroters(b, street, lane);
    shop(street, glass);
    balcony(street, glass);
    plain(b, glass);

    // The ends of the two fronts, back to the block, and the lane's foot.
    b.use(WALL);
    b.quad(
      [23, 0, 0],
      [23.48, GROUND - 1, -1.9],
      [22.6, GROUND - 1, -1.9],
      [22.6, 6.5, -1.9],
      [23.48, 6.5, -1.9]
    );
    b.quad(
      [20, 0, 3],
      [17.9, GROUND - 1, 3.38],
      [17.9, GROUND - 1, 3.05],
      [17.9, 6.5, 3.05],
      [17.9, 6.5, 3.38]
    );
    patch(lane, [0, lane.length], [GROUND - 1, -5.4], 0);
    b.use(0x545454);
    patch(lane, [0.7, lane.length - 0.7], [GROUND + 0.3, -6.4], 0.02);

    return { solid: b.build(), glass: glass.build() };
  },
};
