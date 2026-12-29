import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Keith Spry swimming pool in Johnsonville (rebuilt in 2015): the white
// hall, its changing rooms held up over the car park and clad in a patchwork
// of greys, the glass gable on Frankmoore Avenue, and the boarded side to the
// park.
//
// The east side and the roof are off the drone photos on Rooflogic's page about
// Waitohi, the library that's joined to it (about 2020), and set out from the
// council's own photo of that side (2022). The other two sides were in no photo
// from the ground: they're off the council's, which are taken from the air, so
// anything small on them is missing. The doors on the avenue were too blurred
// to draw. The council's 2022 block has the shape and the gable's glass.
//
// Under the changing rooms it's open in life. The block's solid there, so it's
// painted in shade behind the columns, whose shape is a guess from above. So
// are what the sign by the doors says, and the changing rooms' north end.

const WHITE = 0xd0d0d0;
const CREAM = 0xb8b8b8;

/** The patchwork's three greys. */
const PALE = 0xd6d6d6;
const LIGHT = 0xb0b0b0;
const MIDDLE = 0x8c8c8c;
const SEAM = 0x5e5e5e;
const SHADE = 0x3c3c3c;
const FRAME = 0x4a4a4a;
const TIMBER = 0x565656;

/** The boards on the park's side, gone silver, and the tiles under windows. */
const BOARDS = 0x808080;
const GAP = 0x646464;
const TILE = 0x868686;
const BRICK = 0x707070;
const CONCRETE = 0xa2a2a2;

/** Flat lines along a wall at even heights. */
function lines(
  wall: Elevation,
  tone: number,
  [l, r]: Span,
  [low, high]: Span,
  v: number,
  every: number,
  wide = 0.04
) {
  wall.b.use(tone);

  for (let y = low + every; y < high - 0.02; y += every)
    wall.face(
      [
        [l, y, v],
        [r, y, v],
        [r, y + wide, v],
        [l, y + wide, v],
      ],
      [0, 0, 1]
    );
}

/** A flat panel on a wall. */
function panel(
  wall: Elevation,
  tone: number,
  [l, r]: Span,
  [low, high]: Span,
  v = 0.03
) {
  wall.b.use(tone);
  wall.face(
    [
      [l, low, v],
      [r, low, v],
      [r, high, v],
      [l, high, v],
    ],
    [0, 0, 1]
  );
}

/** A window in a frame, in a wall with no hole in it. */
function light(
  wall: Elevation,
  glass: PaneBuilder,
  hole: Opening,
  across: number,
  frame: number,
  v = 0.08
) {
  wall.glaze(glass, hole, { v, across, lit: 1, glow: 0x80 });
  wall.b.use(frame);
  wall.surround(hole, 0.08, v + 0.05, 0.03);
  wall.block([hole.u[0], hole.u[1]], [hole.y[0] - 0.08, hole.y[0]], v + 0.08);

  for (let i = 1; i < across; i++) {
    const u = hole.u[0] + ((hole.u[1] - hole.u[0]) * i) / across;
    wall.block([u - 0.035, u + 0.035], hole.y, v + 0.04, v, "upright");
  }
}

/** The hall's long side over the car park. */
function hall(b: ModelBuilder, glass: PaneBuilder) {
  const wall = new Elevation(b, [15.6, 36.1], [24.6, -6.3]);
  const { length } = wall;
  const tall: Span = [-3.2, 5.6];

  // The bake has the glass of this one, with a room behind it.
  const window: Opening = { u: [0.42, 4.72], y: [2.2, 4.72] };

  b.use(CREAM);
  wall.skin([0, 10.75], tall, 0.05, [window]);
  wall.skin([10.75, 35.6], [4.5, tall[1]], 0.05, []);
  wall.skin([35.6, length], tall, 0.05, []);
  b.use(0x8a8a8a);
  wall.surround(window, 0.22, 0.09, 0.05);
  wall.block([0.2, 4.94], [1.98, 2.2], 0.09, 0.05);

  for (const u of [1.5, 2.57, 3.65])
    wall.block([u - 0.04, u + 0.04], window.y, 0.09, 0.02, "upright");

  // Louvres under the eaves, sheets under them, and a roller door.
  panel(wall, FRAME, [5.15, 10], [4.62, 5.12], 0.06);
  lines(wall, 0x8c8c8c, [5.15, 10], [4.62, 5.12], 0.07, 0.12);
  panel(wall, 0xcccccc, [5.15, 9.4], [1.25, 4.6], 0.06);
  lines(wall, 0xa6a6a6, [5.15, 9.4], [1.25, 4.6], 0.065, 0.3, 0.03);
  panel(wall, 0x949494, [5.5, 8.5], [-2.9, 1.08], 0.07);
  lines(wall, 0x767676, [5.5, 8.5], [-2.9, 1.08], 0.075, 0.2, 0.05);
  b.use(FRAME);
  wall.disc(9.25, 0.75, 0.26, 0.07);

  // Two big pipes beside the changing rooms.
  b.use(0x5a5a5a);

  for (const u of [9.85, 10.25])
    b.cylinder(wall.at([u, -2.9, 0.2]), wall.at([u, 5.1, 0.2]), 0.14);

  panel(wall, SHADE, [35.75, 38.1], [4.5, 4.85], 0.06);
  light(wall, glass, { u: [38.6, 39.5], y: [1.6, 3.5] }, 1, FRAME);
}

/** The changing rooms: along the car park, and at each end. */
function rooms(b: ModelBuilder, glass: PaneBuilder) {
  const front = new Elevation(b, [24.3, 27], [29.4, 2.7]);
  const south = new Elevation(b, [17.8, 25.7], [24.2, 27.1]);
  const north = new Elevation(b, [29.4, 2.7], [23, 1.3]);
  const [low, high] = [1.4, 4.64];
  const third = (high - low) / 3;
  const row = (i: number): Span => [low + third * i, low + third * (i + 1)];

  for (const wall of [front, south, north]) {
    const ends: Span = [-0.02, wall.length + 0.02];

    panel(wall, SHADE, ends, [-3.4, low], 0.02);
    b.use(0xa8a8a8);
    wall.block([-0.06, wall.length + 0.06], [low - 0.2, low], 0.1, 0.02);
  }

  panel(front, SEAM, [0, front.length], [low, high]);

  // Metres along it, the rows they fill from the bottom, and which grey.
  for (const [l, r, from, to, tone] of [
    [0.1, 5.9, 0, 0, PALE],
    [5.9, 11.1, 0, 0, LIGHT],
    [11.1, 16.4, 0, 0, PALE],
    [16.4, 21.6, 0, 0, LIGHT],
    [21.6, 24.75, 0, 0, PALE],
    [0.1, 3.3, 1, 2, MIDDLE],
    [3.3, 8.5, 1, 1, PALE],
    [8.5, 11.1, 2, 2, PALE],
    [11.1, 13.8, 1, 2, LIGHT],
    [13.8, 19.1, 1, 1, PALE],
    [19.1, 21.6, 1, 1, LIGHT],
    [21.6, 24.75, 1, 2, LIGHT],
  ] as const) {
    b.use(tone);
    front.block(
      [l + 0.02, r - 0.02],
      [row(from)[0] + 0.02, row(to)[1] - 0.02],
      0.08,
      0.03
    );
  }

  for (const [l, r, at] of [
    [3.35, 5.85, 2],
    [5.95, 8.45, 2],
    [8.55, 11.05, 1],
    [13.85, 16.35, 2],
    [16.45, 18.95, 2],
    [19.15, 21.55, 2],
  ] as const) {
    const [foot, top] = row(at);

    light(front, glass, { u: [l, r], y: [foot + 0.14, top - 0.1] }, 2, FRAME);
  }

  // Columns, each with two arms up to the floor.
  for (let i = 0; i < 6; i++) {
    const u = 3.75 + i * 3.88;
    const fork = front.at([u, -0.1, 0.24]);

    b.use(0xa4a4a4);
    b.cylinder(front.at([u, -3.4, 0.24]), fork, 0.17);

    for (const side of [-0.95, 0.95])
      b.cylinder(fork, front.at([u + side, low - 0.18, 0.1]), 0.1);
  }

  // Upright boards across the end nearest the library.
  panel(south, TIMBER, [0, south.length], [low, high]);
  b.use(0x747474);
  south.row([0.05, south.length], [low, high], 0.05, 0.3, 0.17);
  panel(north, LIGHT, [0, north.length], [low, high]);
}

/** The side to the park, boards and windows between white posts. */
function park(b: ModelBuilder, glass: PaneBuilder) {
  const wall = new Elevation(b, [-20.7, -21.2], [-27.1, 8]);
  const { length } = wall;
  const posts = [0, 2.75, 5.45, 8.15, 10.85, 13.1, 14.85, 17, 19.5, 22.05];
  const last = [24.55, 27.25, length];
  const all = [...posts, ...last];
  const [sill, head] = [4.45, 6.78];

  panel(wall, CONCRETE, [0, length], [1.6, sill], 0.03);

  all.slice(1).forEach((r, i) => {
    const l = all[i];
    const span: Span = [l + 0.1, r - 0.1];

    if ([1, 4, 5, 10].includes(i)) {
      const low = sill + 0.35;

      light(wall, glass, { u: span, y: [low, head] }, i === 5 ? 1 : 2, WHITE);
      panel(wall, i === 5 ? WHITE : TILE, span, [
        i === 5 ? 4 : 2.6,
        low - 0.08,
      ]);
    } else if (i === 6) panel(wall, 0xdedede, span, [sill + 0.2, head]);
    else {
      panel(wall, BOARDS, span, [sill, head]);
      lines(wall, GAP, span, [sill, head], 0.035, 0.24);
    }
  });

  b.use(WHITE);

  for (const u of all) {
    const at = Math.min(Math.max(u, 0.08), length - 0.08);

    wall.block([at - 0.07, at + 0.07], [4.2, head], 0.16, 0.02);
  }

  wall.block([-0.05, length + 0.05], [head, 7], 0.2, 0.02);

  // A tall window at each end, further back.
  const near = new Elevation(b, [-19, -24.4], [-19.7, -21]);
  const far = new Elevation(b, [-24.95, 8.3], [-26, 12.2]);

  panel(near, TILE, [0, near.length], [0.6, 5.5]);
  light(near, glass, { u: [0.4, 3.05], y: [2.85, 5.3] }, 2, WHITE);
  panel(far, CREAM, [0, far.length], [1, 6.5]);
  light(far, glass, { u: [0.3, 2.9], y: [3.7, 6.2] }, 2, WHITE);
}

/** The side to Frankmoore Avenue. */
function avenue(b: ModelBuilder, glass: PaneBuilder) {
  // Under the gable's glass, and the brick beside it.
  const gable = new Elevation(b, [-4.7, -21.4], [-17.8, -24.9]);
  const brick = new Elevation(b, [-1.6, -20.8], [-4.7, -21.45]);

  panel(gable, TILE, [0, gable.length], [0, 2.6], 0.05);
  lines(gable, GAP, [0, gable.length], [0, 2.6], 0.055, 0.6, 0.02);
  b.use(WHITE);
  gable.block([0.05, gable.length - 0.05], [2.56, 2.68], 0.14, 0.02);
  panel(brick, BRICK, [0, brick.length], [0, 5.05], 0.05);

  // The hall's white end, over the low roofs, with a strip of windows.
  const peak = new Elevation(b, [12.8, -12.4], [-0.4, -15.2]);
  const under = new Elevation(b, [6.5, -13.3], [-7.1, -16.2]);

  b.use(WHITE);
  peak.face(
    [
      [0, 7.7, 0.03],
      [6.45, 7.7, 0.03],
      [6.45, 9.4, 0.03],
      [1.95, 10.55, 0.03],
      [0, 10, 0.03],
    ],
    [0, 0, 1]
  );
  under.face(
    [
      [0, 4.75, 0.03],
      [6.6, 4.75, 0.03],
      [13.6, 5.55, 0.03],
      [13.6, 5.8, 0.03],
      [0, 9.35, 0.03],
    ],
    [0, 0, 1]
  );
  light(under, glass, { u: [1.6, 4.7], y: [5.05, 5.6] }, 5, FRAME);

  // The low part by the doors.
  const low = new Elevation(b, [17, -13.9], [0.1, -17.5]);

  panel(low, WHITE, [5.3, 11.3], [-0.6, 3.7], 0.1);

  for (const u of [6.4, 9])
    light(low, glass, { u: [u, u + 1.4], y: [1.9, 3] }, 2, FRAME, 0.16);

  // The sign that stands out in front of them.
  const sign = new Elevation(b, [2.8, -18.1], [0.1, -18.7]);

  b.use(0x404040);
  sign.block([0, sign.length], [0, 2.62], 0.12, 0.02);
  b.use(0xe6e6e6, 0x303030);

  for (const [text, y] of [
    ["Keith Spry", 1.72],
    ["Pool", 1.22],
  ] as const)
    sign.letters(text, [sign.length / 2, y, 0.13], 0.36, {
      flat: true,
      depth: 0.01,
    });
}

/** Clear sheets let into the roof, all down one side of the ridge. */
function skylight(b: ModelBuilder) {
  const [head, foot]: [Vec, Vec][] = [
    [
      [9.7, 10.97, -3.6],
      [3.8, 10.72, 23.1],
    ],
    [
      [13.1, 9.62, -2.9],
      [7.4, 9.56, 23.8],
    ],
  ];

  const place = (along: number, down: number, up: number): Vec => {
    const [p, q] = [head, foot].map(([m, n]) =>
      [0, 1, 2].map((k) => m[k] + (n[k] - m[k]) * along)
    );

    const [x, y, z] = [0, 1, 2].map((k) => p[k] + (q[k] - p[k]) * down);

    return [x, y + up, z];
  };

  const strip = (from: number, to: number, up: number) =>
    b.quad(
      [8, 0, 10],
      place(from, 0, up),
      place(to, 0, up),
      place(to, 1, up),
      place(from, 1, up)
    );

  b.use(0xa8a8a8, 0x202020);
  strip(0, 1, 0.08);
  b.use(0xd0d0d0);

  for (let i = 0; i <= 18; i++) strip(i / 18.1, i / 18.1 + 0.004, 0.1);
}

export const keithSpry: Civic = {
  id: "keithSpry",
  name: "Keith Spry Swimming Pool",
  osm: 130808585,
  site: [1751266, 5434995.5, 143.3],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    hall(b, glass);
    rooms(b, glass);
    park(b, glass);
    avenue(b, glass);
    skylight(b);

    return { solid: b.build(), glass: glass.build() };
  },
};
