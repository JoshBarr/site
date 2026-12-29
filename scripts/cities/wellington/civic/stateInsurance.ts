import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, bar, ends, patch, post } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The State Insurance Building on the corner of Lambton Quay and Stout Street,
// Gummer and Ford's, opened in 1942: a front that goes round the corner in
// teeth, with a steel window in each, over a base of dark granite. The
// louvred storeys on its roof were added when it was done up in the 2010s.
//
// The council's 2022 model has most of the teeth, but two on Stout Street are
// smoothed away, and are put back here a little shallower than in life. Where
// the windows go was measured off the council's aerial photos (2022). What it
// looks like is from a National Library photo of the front (1942), and
// Alixun's street photos on Panoramax of the south side and the roof (2025).
// The bands across the middle had the owner's name on them in 1942, and look
// blank from the air in 2022, so they're left blank. The figures by the door
// are only hinted at, and the granite's windows are guessed at from 1942.

const WALL = 0x848484;
const PALE = 0x929292;
const SHADE = 0x6e6e6e;
const GRANITE = 0x4e4e4e;
const LEDGE = 0x5c5c5c;
const DARK = 0x3e3e3e;
const LOUVRE = 0x7c7c7c;

const DOWN = -0.8;
const BASE = 5.6;

/** The rows of windows over the granite, from the lowest up. */
const ROWS: Span[] = [
  [6.2, 8.1],
  [9.75, 11.6],
  [13.3, 15.15],
  [16.85, 18.7],
  [20.35, 22.2],
  [23.85, 25.6],
  [27.75, 28.9],
];

/** Which way a wall runs, from left to right, and out; and where it starts. */
interface Frame {
  right: Place;
  out: Place;
  left: number;
}

/** The front's middle, Stout Street's side, and the side to the south. */
const MIDDLE: Frame = {
  right: [-0.407, 0.913],
  out: [-0.913, -0.407],
  left: -20.21,
};

const STOUT: Frame = {
  right: [-0.922, 0.386],
  out: [-0.386, -0.922],
  left: -13.53,
};

const SOUTH: Frame = {
  right: [0.856, 0.516],
  out: [-0.516, 0.856],
  left: -14.66,
};

const at = ({ right, out, left }: Frame, u: number, v: number): Place => [
  right[0] * (left + u) + out[0] * v,
  right[1] * (left + u) + out[1] * v,
];

const along = (b: ModelBuilder, frame: Frame, [l, r]: Span, v: number) =>
  new Elevation(b, at(frame, l, v), at(frame, r, v));

/** Granite up to the first floor, with its ledge and windows. */
function base(wall: Elevation, glass: PaneBuilder, windows: Span[]) {
  const { b, length } = wall;
  const whole: Span = [-0.08, length + 0.08];
  const holes = windows.map((u): Opening => ({ u, y: [1.5, 4.35] }));

  b.use(GRANITE);
  wall.skin(whole, [DOWN, BASE], 0.2, holes, 0.02);
  b.use(LEDGE);
  bar(wall, whole, [BASE - 0.22, BASE + 0.04], 0.32, 0.05);
  bar(wall, whole, [0.55, 0.7], 0.27, 0.18);

  for (const hole of holes)
    wall.glaze(glass, hole, {
      v: 0.07,
      across: Math.max(1, Math.round((hole.u[1] - hole.u[0]) / 0.6)),
      rise: 0.95,
      lit: 0.9,
      glow: 0x98,
    });
}

/** A flat bit of front with its windows, from the granite to its top. */
function face(
  wall: Elevation,
  glass: PaneBuilder,
  windows: Span[],
  top: number,
  foot = BASE
) {
  const { b, length } = wall;
  const whole: Span = [0, length];
  const rows = ROWS.filter((y) => y[1] < top && y[0] > foot);

  const holes = windows.flatMap((u) => rows.map((y): Opening => ({ u, y })));

  b.use(WALL);
  wall.skin(whole, [foot, top], 0.12, holes, 0.02);
  ends(wall, whole, [foot, top], 0.12, -0.1);
  b.use(SHADE);
  bar(wall, whole, [top - 0.09, top + 0.05], 0.18, -0.25);

  for (const { u, y } of holes) {
    wall.glaze(
      glass,
      { u, y },
      {
        v: 0.05,
        across: Math.max(2, Math.round((u[1] - u[0]) / 0.45)),
        rise: 0.62,
        lit: 0.5,
      }
    );
    b.use(PALE);
    bar(wall, [u[0] - 0.05, u[1] + 0.05], [y[0] - 0.09, y[0]], 0.2, 0.1);
  }
}

/** The back of a tooth: plain, and rounded where it meets the next window. */
function turn(wall: Elevation, top: number, rounded: "left" | "right") {
  const { b, length } = wall;

  b.use(WALL);
  patch(wall, [0, length], [BASE, top], 0.06);
  b.use(SHADE);
  bar(wall, [0, length], [top - 0.09, top + 0.05], 0.16, -0.25);
  b.use(PALE);

  // Flutes run up its edge.
  const edge = rounded === "right" ? length - 0.12 : 0.12;
  const inward = rounded === "right" ? -0.26 : 0.26;

  for (const i of [0, 1])
    post(wall, [edge + inward * i, 0.04], [BASE, top], 0.13, [-1, 0, 1]);

  b.use(GRANITE);
  patch(wall, [-0.05, length + 0.05], [DOWN, BASE], 0.18);
  b.use(LEDGE);
  bar(wall, [-0.05, length + 0.05], [BASE - 0.22, BASE + 0.04], 0.3, 0.05);
}

/** The teeth, from Stout Street round to Lambton Quay's far end. */
function teeth(b: ModelBuilder, glass: PaneBuilder) {
  const flat = along(b, STOUT, [0, 4.42], 20.12);

  const windows: Span[] = [
    [1.05, 2.2],
    [2.8, 3.95],
  ];

  face(flat, glass, windows, 23.6);
  base(flat, glass, windows);

  // The two that the council's model lacks stand out from its flat wall.
  const added: [Place, Place, Place][] = [4.5, 7.15].map((u) => [
    at(STOUT, u, 19.36),
    at(STOUT, u + 1.2, 20.12),
    at(STOUT, u + 2.65, 19.36),
  ]);

  for (const [from, tip, to] of added) {
    turn(new Elevation(b, from, tip), 27.5, "right");

    const wall = new Elevation(b, tip, to);

    face(wall, glass, [[0.25, 1.4]], 27.5);
    base(wall, glass, [[0.3, 1.35]]);
  }

  const backs: [Place, Place, "left" | "right"][] = [
    [[-3.86, -18.89], [-5.08, -18.4], "right"],
    [[-5.93, -17.26], [-7.5, -16.63], "right"],
    [[-8.24, -15.44], [-9.8, -15.37], "right"],
    [[-14.75, -4.27], [-14.13, -3.01], "left"],
    [[-14.65, -1.81], [-13.8, -0.34], "left"],
    [[-14.4, 1.03], [-12.95, 2.8], "left"],
  ];

  for (const [from, to, rounded] of backs)
    turn(new Elevation(b, from, to), 29.8, rounded);

  const fronts: [Place, Place, number][] = [
    [[-5.13, -18.5], [-5.83, -16.92], 29.8],
    [[-7.57, -16.95], [-8.27, -15.38], 29.8],
    [[-14.11, -3.02], [-14.64, -1.83], 29.8],
    [[-13.77, -0.35], [-14.38, 1.02], 29.8],
    [[-12.87, 2.79], [-13.62, 4.48], 27.3],
  ];

  for (const [from, to, top] of fronts) {
    const wall = new Elevation(b, from, to);
    const u = around(wall.length / 2, Math.min(0.58, wall.length / 2 - 0.12));

    face(wall, glass, [u], top);
    base(wall, glass, [u]);
  }
}

/** A band across the front with canted ends, `v` m out, like a balcony. */
function shelf(
  wall: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  v: number,
  cant: number
) {
  const { b } = wall;

  const line: Span[] = [
    [l, 0.1],
    [l + cant, v],
    [r - cant, v],
    [r, 0.1],
  ];

  for (let i = 1; i < line.length; i++) {
    const [[p, near], [q, far]] = [line[i - 1], line[i]];

    b.use(PALE);
    wall.face(
      [
        [p, low, near],
        [q, low, far],
        [q, high, far],
        [p, high, near],
      ],
      [i - 2, 0, 1]
    );
  }

  for (const [y, up] of [
    [low, -1],
    [high, 1],
  ])
    wall.face(
      line.map(([u, out]) => [u, y, out] as const),
      [0, up, 0]
    );

  // Lines over and under where the letters were.
  b.use(SHADE);

  for (const y of [low + 0.12, high - 0.2])
    patch(wall, [l + cant, r - cant], [y, y + 0.07], v + 0.01);
}

/** The broad middle of the front, its bands, and the doors. */
function middle(b: ModelBuilder, glass: PaneBuilder) {
  const wall = along(b, MIDDLE, [10.2, 22.3], 15.22);
  const c = wall.length / 2;

  const windows: Span[] = [
    [0.15, 1.15],
    [1.8, 3],
    [c - 1.6, c + 1.6],
    [9.1, 10.3],
    [10.95, 11.95],
  ];

  face(wall, glass, windows, 23.2);

  const over = along(b, MIDDLE, [9.5, 23.2], 14.05);

  face(
    over,
    glass,
    [
      [0.2, 1.8],
      [2.3, 3.8],
      [4.85, 8.35],
      [9.3, 10.9],
      [11.4, 12.9],
    ],
    29.8,
    23.2
  );

  shelf(wall, [-0.1, wall.length + 0.1], [22.5, 23.9], 0.5, 0.7);
  shelf(over, [0.3, over.length - 0.3], [25.95, 27.35], 1.15, 1);

  // The granite comes up round the doors and the window over them.
  const door: Opening = { u: around(c, 1.6), y: [-0.25, 4.3] };
  const light: Opening = { u: around(c, 1.6), y: ROWS[0] };

  b.use(GRANITE);
  wall.skin(around(c, 3.5), [DOWN, 9.2], 0.42, [door, light], 0.05);
  ends(wall, around(c, 3.5), [DOWN, 9.2], 0.42);
  bar(wall, around(c, 3.5), [9.2, 9.25], 0.42);

  const sides: Span[] = [
    [-0.08, c - 3.5],
    [c + 3.5, wall.length + 0.08],
  ];

  for (const [i, side] of sides.entries()) {
    const holes = [0.35, 1.55].map((off): Opening => {
      const l = i ? side[0] + off - 0.05 : side[0] + off;

      return { u: [l, l + 0.72], y: [1.5, 4.35] };
    });

    b.use(GRANITE);
    wall.skin(side, [DOWN, BASE], 0.2, holes, 0.02);
    b.use(LEDGE);
    bar(wall, side, [BASE - 0.22, BASE + 0.04], 0.32, 0.05);

    for (const hole of holes)
      wall.glaze(glass, hole, { v: 0.16, rise: 0.95, lit: 0.9 });
  }

  wall.glaze(glass, light, { v: 0.08, across: 6, rise: 0.62 });
  wall.glaze(glass, door, {
    v: 0.08,
    across: 4,
    rise: 2.7,
    lit: 1,
    glow: 0xb0,
  });
  b.use(DARK);
  wall.block(around(c, 1.85), [4.3, 4.7], 1.15, 0.3);
  b.use(LEDGE);
  wall.block(around(c, 1.75), [5.5, 5.75], 0.6, 0.4);

  // A figure on a shaft each side of the window, and the arms over it.
  for (const side of [-1, 1]) {
    const u = c + side * 2.5;

    b.use(LEDGE);
    wall.block(around(u, 0.42), [DOWN, 6.1], 0.95, 0.3);
    b.use(0x747474);
    post(wall, [u, 0.6], [6.1, 7.5], 0.3);
    post(wall, [u, 0.62], [7.5, 8.35], 0.22);
    wall.disc(u, 8.62, 0.2, 0.8, { sides: 7, back: 0.45 });
  }

  b.use(PALE);
  wall.shape(
    [
      [c - 0.95, 8.35],
      [c + 0.95, 8.35],
      [c + 0.75, 9.3],
      [c, 9.75],
      [c - 0.75, 9.3],
    ],
    0.62,
    0.3
  );
  b.use(SHADE);
  wall.disc(c, 8.95, 0.36, 0.68, { sides: 8, back: 0.6 });
  b.use(0x5a5a5a);
  wall.block(around(c, 2), [DOWN, -0.1], 1.1);
}

/** Long louvres before dark glass. */
function louvres(
  wall: Elevation,
  glass: PaneBuilder,
  [low, high]: Span,
  every = 0.5
) {
  const { b, length } = wall;
  const whole: Opening = { u: [0, length], y: [low, high] };

  wall.glaze(glass, whole, {
    v: 0.1,
    across: Math.max(2, Math.round(length / 1.4)),
    rise: 3.5,
    lit: 1,
    glow: 0x5c,
    behind: 0x3c,
  });
  b.use(LOUVRE);

  for (let y = low + 0.3; y < high; y += every)
    wall.moulding(
      [-0.25, length + 0.25],
      [
        [0.45, y],
        [0.85, y - 0.06],
        [0.85, y + 0.1],
        [0.45, y + 0.16],
      ]
    );
}

/** The storeys on the roof: louvres to the front, and glass to the south. */
function roof(b: ModelBuilder, glass: PaneBuilder) {
  for (const [span, v, y] of [
    [[7.4, 13.3], 12.8, [30, 37]],
    [[19.3, 25.1], 13, [30, 36.9]],
    [[6.2, 13.3], 11.5, [37.2, 40.5]],
    [[19.3, 25.8], 11.9, [37.1, 40.6]],
  ] satisfies [Span, number, Span][])
    louvres(along(b, MIDDLE, span, v), glass, y);

  along(b, MIDDLE, [15, 17.2], 10.72).glaze(
    glass,
    { u: [0, 2.2], y: [29.9, 40.8] },
    { v: 0.08, across: 2, rise: 3.6, lit: 1, glow: 0x60 }
  );

  for (const [span, v, y] of [
    [[10.5, 13.6], 10.52, [31.7, 37.7]],
    [[10.4, 13.5], 9.32, [37.8, 40.8]],
  ] satisfies [Span, number, Span][]) {
    const wall = along(b, SOUTH, span, v);
    const middle = wall.length / 2;

    wall.glaze(
      glass,
      { u: [0, wall.length], y },
      { v: 0.1, across: 3, rise: 1.95, lit: 1, glow: 0x7c, behind: 0x40 }
    );
    b.use(LOUVRE);
    wall.block(around(middle, 0.95), [y[0] + 1.9, y[0] + 2.95], 1.3);
  }
}

export const stateInsurance: Civic = {
  id: "stateInsurance",
  name: "State Insurance Building",
  osm: 268546732,
  site: [1748761.9, 5428471.9, 2],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    teeth(b, glass);
    middle(b, glass);
    roof(b, glass);

    return { solid: b.build(), glass: glass.build() };
  },
};
