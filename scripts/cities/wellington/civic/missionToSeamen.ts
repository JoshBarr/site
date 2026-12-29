import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span, head } from "./elevation";
import { arched, around, bar, patch, sheet } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Missions to Seamen: a sailors' mission of 1904, cream plaster with a
// tiled roof and gables on both streets. Both fronts are from a photo by Tom
// Ackroyd (Wikimedia Commons, 2023), and their sizes and where the windows are
// from the council's aerial photos of 2022. Guessed: how far things stand out,
// and the letters in the two roundels, which are too small to read and are
// left as rings. The back by the car park wasn't seen.

const PLASTER = 0x888888;
const PALE = 0x969696;
const SHADE = 0x6e6e6e;
const TILE = 0x707070;
const DARK = 0x3c3c3c;

const EAVES = 12.4;

/** A gable's coping, from one shoulder over its top to the other. */
function coping(
  wall: Elevation,
  middle: number,
  half: number,
  [foot, top]: Span,
  v: number
) {
  const { b } = wall;

  b.use(PALE);
  wall.band(
    [
      [middle - half, foot],
      [middle, top],
      [middle + half, foot],
    ],
    0.26,
    v,
    -0.3
  );

  // The blocks the coping ends on.
  for (const side of [-1, 1])
    wall.block(
      around(middle + side * (half - 0.02), 0.22),
      [foot - 0.3, foot + 0.42],
      v + 0.06,
      -0.3
    );
}

/** An arched moulding over a round head, with level ends. */
function label(wall: Elevation, hole: Opening, wide: number, v: number) {
  const line = head(hole);
  const [l, r] = hole.u;
  const spring = line[0][1];

  wall.band(line, wide, v);
  wall.block([l - wide - 0.18, l], [spring - 0.16, spring + 0.02], v);
  wall.block([r, r + wide + 0.18], [spring - 0.16, spring + 0.02], v);
}

function whitmoreStreet(b: ModelBuilder, glass: PaneBuilder) {
  const wall = new Elevation(b, [-2.74, -14.89], [-13.3, -7.6]);
  const { length } = wall;
  const middle = 6.35;
  const [l, r] = around(middle, 4.05);
  const out = 0.16;

  const window: Opening = {
    u: around(middle, 1.78),
    y: [8.2, 13.3],
    rise: 1.78,
  };

  const door: Opening = { u: around(middle, 1.15), y: [-0.6, 4.1], rise: 1.15 };

  // The middle stands forward, and goes up into the gable.
  b.use(PLASTER);
  wall.skin([l, r], [-1.2, 14.3], out, [door, window], -0.05);

  for (const [u, side] of [
    [l, -1],
    [r, 1],
  ])
    wall.face(
      [
        [u, -1.2, 0],
        [u, -1.2, out],
        [u, 15, out],
        [u, 15, 0],
      ],
      [side, 0, 0]
    );

  sheet(
    wall,
    [
      [l, 14.3],
      [r, 14.3],
      [r, 14.95],
      [middle, 18.7],
      [l, 14.95],
    ],
    out
  );

  // The tiled roof's own slopes, either side of it.
  b.use(TILE);

  for (const side of [-1, 1])
    sheet(
      wall,
      [
        [middle + side * 4.05, EAVES + 0.1],
        [middle + side * 6.35, EAVES + 0.1],
        [middle + side * 4.05, 14.6],
      ],
      0.04
    );

  coping(wall, middle, 4.15, [14.85, 18.75], 0.42);
  b.use(PALE);
  wall.block(around(middle, 0.42), [18.2, 19.5], 0.42, -0.4);
  wall.block(around(middle, 0.56), [19.5, 19.72], 0.56, -0.54);

  for (const [u, high] of [
    [-0.55, 16.9],
    [0, 17.15],
    [0.55, 16.9],
  ]) {
    b.use(DARK);
    patch(wall, around(middle + u, 0.1), [15.95, high], out + 0.02);
    b.use(PALE);
    wall.block(around(middle + u, 0.17), [15.8, 15.92], out + 0.08, out);
  }

  bar(wall, [l, r], [15.35, 15.5], out + 0.1, out);

  // The great window, its bars, and the hood over it.
  wall.glaze(glass, window, { v: 0.05, across: 4, rise: 1.28, lit: 1 });
  b.use(DARK);

  for (const u of [-0.89, 0, 0.89])
    wall.block(around(middle + u, 0.06), [8.2, 12.9], 0.12, 0.05, "upright");

  for (const y of [9.5, 11.4]) bar(wall, window.u, [y, y + 0.13], 0.12, 0.05);

  b.use(PALE);
  wall.surround({ ...window, y: [11.52, 13.3] }, 0.24, out + 0.12, out);
  wall.band(
    head({ u: around(middle, 2.3), y: [11.52, 13.82], rise: 2.3 }),
    0.16,
    out + 0.2,
    out
  );
  wall.block([l, middle - 2.02], [11.3, 11.54], out + 0.16, out);
  wall.block([middle + 2.02, r], [11.3, 11.54], out + 0.16, out);
  wall.block(around(middle, 2), [8, 8.2], out + 0.12, 0);

  for (const side of [-1, 1]) {
    const u = middle + side * 3.05;

    b.use(PALE);
    wall.disc(u, 14.1, 0.5, out + 0.1, { sides: 14, back: out });
    b.use(SHADE);
    wall.disc(u, 14.1, 0.38, out + 0.11, { sides: 14 });
    b.use(PALE);
    wall.disc(u, 14.1, 0.17, out + 0.16, { sides: 6, back: out });
  }

  // The door, up a step, in its moulded arch.
  wall.glaze(glass, door, {
    v: 0.02,
    across: 4,
    rise: 0.75,
    lit: 1,
    glow: 0x60,
  });
  b.use(PALE);
  wall.band(head(door), 0.3, out + 0.12, out);
  wall.band(
    head({ u: around(middle, 1.45), y: [2.95, 4.4], rise: 1.45 }),
    0.16,
    out + 0.24,
    out
  );

  for (const side of [-1, 1]) {
    const u = middle + side * 1.4;

    wall.block(around(u, 0.25), [-1, 2.75], out + 0.14, out);
    wall.block(around(u, 0.34), [2.72, 2.96], out + 0.26, out);
  }

  b.use(SHADE);
  wall.block(around(middle, 1.7), [-1, -0.42], 0.75);

  // The balcony over it, pierced with squares, on stepped brackets.
  const [from, to] = around(middle, 2.15);
  const reach = 1.05;

  b.use(PALE);
  wall.moulding(
    [from, to],
    [
      [out, 4.95],
      [0.6, 5.1],
      [0.8, 5.28],
      [reach, 5.36],
      [reach, 6.5],
      [out, 6.5],
    ],
    true
  );
  wall.block([from - 0.1, to + 0.1], [6.5, 6.7], reach + 0.1, out);

  for (const u of [from + 0.3, middle - 0.75, middle + 0.75, to - 0.3])
    wall.moulding(
      around(u, 0.15),
      [
        [out, 4.35],
        [0.42, 4.5],
        [0.5, 4.85],
        [0.86, 5.05],
        [0.95, 5.3],
        [out, 5.3],
      ],
      true
    );

  b.use(DARK);

  for (const y of [5.62, 6.05])
    wall.row([from + 0.6, to - 0.6], [y, y + 0.22], reach + 0.02, 0.46, 0.22);

  // Lines round the whole front, and what's in the lower parts at the sides.
  for (const side of [
    [-0.12, l],
    [r, length + 0.1],
  ] as const) {
    b.use(PALE);
    bar(wall, side, [7.5, 7.75], 0.12);
    bar(wall, side, [6.35, 6.6], 0.14);
    bar(wall, side, [-1.2, 1.35], 0.08);
    bar(wall, side, [1.35, 1.6], 0.16);
    wall.block(side, [12.15, EAVES + 0.08], 0.42);
    wall.row(side, [11.35, 12.15], 0.18, 0.3, 0.13, 0);
    bar(wall, side, [11.15, 11.35], 0.14);
  }

  b.use(PALE);
  bar(wall, [l, r], [7.5, 7.75], out + 0.1, out);
  bar(wall, [l, from], [6.35, 6.6], out + 0.12, out);
  bar(wall, [to, r], [6.35, 6.6], out + 0.12, out);

  for (const [u, half] of [
    [1.55, 0.4],
    [11.08, 0.4],
  ]) {
    wall.block(around(u, half + 0.2), [10.62, 10.8], 0.18);
    wall.block(around(u, half + 0.12), [8.32, 8.5], 0.12);
    b.use(PALE);
  }

  for (const u of [1.6, 11.1]) wall.block(around(u, 0.85), [2.1, 2.3], 0.14);
}

function stoutStreet(b: ModelBuilder, glass: PaneBuilder) {
  const wall = new Elevation(b, [12.95, 7.88], [-2.74, -14.89]);
  const { length } = wall;

  b.use(PALE);
  bar(wall, [0, length], [-1.2, 1.25], 0.08);
  bar(wall, [0, length], [1.25, 1.55], 0.18);
  bar(wall, [0, length], [5.75, 6.0], 0.16);
  bar(wall, [0, length], [6.2, 6.32], 0.08);
  bar(wall, [0, length], [7.05, 7.35], 0.16);

  // Sills, and flat heads under the eaves.
  for (const u of [2, 5.1, 8.2, 11.2, 14.3, 17.4, 20.5, 24.9]) {
    wall.block(around(u, 0.9), [1.78, 1.95], 0.16);
    wall.block(around(u, 0.88), [7.72, 7.88], 0.16);
  }

  for (const u of [8.2, 14.3, 20.5]) {
    b.use(PALE);
    wall.block(around(u, 0.98), [10.75, 10.92], 0.16);
    bar(wall, around(u, 1.45), [11.9, 12.3], 0.34);
    b.use(SHADE);
    bar(wall, around(u, 1.45), [11.75, 11.9], 0.2);
  }

  // Round-headed windows, a gable over each but for the two that share one.
  for (const u of [2, 5.1, 11.2, 17.4, 24.9]) {
    const hole: Opening = { u: around(u, 0.72), y: [7.9, 11.75], rise: 0.72 };

    arched(wall, glass, hole, 0.05, PLASTER, {
      across: 3,
      rise: 0.8,
      lit: 0.8,
    });
    b.use(PALE);
    label(wall, hole, 0.24, 0.16);
  }

  for (const [middle, half, top] of [
    [3.4, 3.4, 15.15],
    [11.2, 1.72, 14.15],
    [17.4, 1.72, 14.15],
    [24.85, 2.75, 15.15],
  ]) {
    b.use(PLASTER);
    sheet(
      wall,
      [
        [middle - half, EAVES - 0.3],
        [middle + half, EAVES - 0.3],
        [middle, top],
      ],
      0.05
    );
    coping(wall, middle, half + 0.02, [EAVES - 0.2, top + 0.05], 0.34);
    b.use(PALE);
    wall.block(around(middle, 0.2), [top, top + 0.45], 0.36, -0.3);

    if (half < 2) continue;

    bar(wall, around(middle, half - 0.9), [12.75, 12.88], 0.16);
    b.use(DARK);

    for (const u of [-0.32, 0, 0.32])
      patch(
        wall,
        around(middle + u, 0.07),
        [13.15, u === 0 ? 14.1 : 13.85],
        0.07
      );
  }

  // Drainpipes between the bays.
  b.use(PLASTER);

  for (const u of [6.75, 12.75, 18.95, 22.1])
    wall.block(around(u, 0.06), [-0.9, 11.9], 0.26, 0.1);
}

function build() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  whitmoreStreet(b, glass);
  stoutStreet(b, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const missionToSeamen: Civic = {
  id: "missionToSeamen",
  name: "Missions to Seamen Building",
  osm: 256795597,
  site: [1748877.8, 5428555.3, 2],
  create: build,
};
