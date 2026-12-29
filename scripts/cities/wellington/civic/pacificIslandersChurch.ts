import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import type { Place } from "./plan";
import type { Civic } from "./types";

// The Pacific Islanders' Presbyterian Church in Newtown, opened in 1980: a
// church and its hall, white walled under steep pale metal roofs that turn down
// over the walls like a skirt.
//
// The hall's skirt, its dark strips of skylight and its timber piers are off
// Alixun's street photos of 2025 on Panoramax. The ringed cross on the church's
// west gable, the slot in its east one, the skirt to the north, and the hall's
// other two sides are off the council's photos of that year, too coarse to show
// more than their outlines.
//
// Nothing here is lit at night, as no photo shows it then. How far the skirt
// stands out and how it curves are guesses.

const TURN = (-11.89 * Math.PI) / 180;

const place = (u: number, v: number): Place => [
  u * Math.cos(TURN) - v * Math.sin(TURN),
  u * Math.sin(TURN) + v * Math.cos(TURN),
];

// Greys.
const METAL = 0xacacac;
const SEAM = 0x868686;
const GUTTER = 0xc4c4c4;
const WHITE = 0x9c9c9c;
const TIMBER = 0x4c4c4c;
const BOARDS = 0x585858;
const GLAZED = 0x545454;
const RIB = 0x646464;
const FRAME = 0x444444;

/** The skirt's foot, and its outline up from there to where the slope starts. */
const HEM = 2.72;
const BEND = 4.6;
const RIDGE = 7.5;

const SKIRT: readonly Span[] = [
  [0.64, HEM],
  [0.64, 3.85],
  [0.57, 4.25],
  [0.42, BEND],
];

/** How far out the hall's steep roof is at a height, from its long wall. */
const roof = (y: number) => 0.42 - (2.09 * (y - BEND)) / (RIDGE - BEND);

/** A flat upright piece on a wall. */
function plate(e: Elevation, [l, r]: Span, [low, high]: Span, v: number) {
  e.face(
    [
      [l, low, v],
      [r, low, v],
      [r, high, v],
      [l, high, v],
    ],
    [0, 0, 1]
  );
}

/** Pale metal turned down over a wall, seams in it and a gutter at its foot. */
function skirt(
  e: Elevation,
  wall: Span,
  outline: readonly Span[],
  seams: readonly number[]
) {
  const { b } = e;
  const [out, low] = outline[0];
  b.use(METAL);
  e.moulding(wall, [[0, low], ...outline]);
  b.use(SEAM);

  for (const u of seams)
    e.moulding(
      [u, u + 0.07],
      outline.map(([v, y]): Span => [v + 0.02, y]),
      false
    );

  b.use(GUTTER);
  e.block([wall[0], wall[1]], [low - 0.08, low + 0.06], out + 0.1, 0);
}

/** One strip of dark corrugated skylight, on the hall's roof. */
function skylight(e: Elevation, [l, r]: Span) {
  const { b } = e;
  const [low, high] = [4.75, 6.7];

  const strip = (from: number, to: number, off: number) =>
    e.face(
      [
        [from, low, roof(low) + off],
        [to, low, roof(low) + off],
        [to, high, roof(high) + off],
        [from, high, roof(high) + off],
      ],
      [0, 0.5, 1]
    );

  b.use(GLAZED);
  strip(l, r, 0.03);
  b.use(RIB);

  for (let k = 0; k < 4; k++) {
    const u = l + 0.04 + (k * (r - l)) / 4;
    strip(u, u + 0.06, 0.045);
  }
}

/** The hall's long wall to the street. */
function hallStreet(b: ModelBuilder) {
  const start = -13.21;
  const e = new Elevation(b, place(start, 33.85), place(30, 33.85));

  skirt(e, [6.1, 34.05], SKIRT, [12.6, 16.1, 18.6, 22, 24.7, 28.2, 31]);

  // The slope over it, a little proud of the council's, and closed at its ends.
  b.use(METAL);

  const [l, r, from, to] = [6.1, 34.05, 7.62, 32.5];
  e.face(
    [
      [l, BEND, roof(BEND)],
      [r, BEND, roof(BEND)],
      [to, RIDGE, roof(RIDGE)],
      [from, RIDGE, roof(RIDGE)],
    ],
    [0, 0.5, 1]
  );

  for (const [foot, top, way] of [
    [l, from, -1],
    [r, to, 1],
  ])
    e.face(
      [
        [foot, BEND, roof(BEND)],
        [top, RIDGE, roof(RIDGE)],
        [foot, BEND, -0.3],
      ],
      [way, 0, 0]
    );

  b.use(SEAM);

  for (const u of [12.6, 18.6, 24.7, 31])
    e.face(
      [
        [u, BEND, roof(BEND) + 0.02],
        [u + 0.07, BEND, roof(BEND) + 0.02],
        [u + 0.07, RIDGE, roof(RIDGE) + 0.02],
        [u, RIDGE, roof(RIDGE) + 0.02],
      ],
      [0, 0.5, 1]
    );

  for (const [l, r] of [
    [8.2, 8.8],
    [13.6, 14.18],
    [14.24, 14.82],
    [19.7, 20.28],
    [20.34, 20.92],
    [25.8, 26.38],
    [26.44, 27.02],
    [31.9, 32.5],
  ] satisfies Span[])
    skylight(e, [l, r]);

  // The flashing along the top of the slope.
  b.use(GUTTER);
  e.block([from, to], [7.42, 7.6], roof(RIDGE) + 0.08, roof(RIDGE) - 0.2);

  b.use(TIMBER);

  for (const pier of [
    [6.5, 8.2],
    [13.9, 14.55],
    [20.0, 20.65],
    [26.05, 26.7],
    [32.4, 33.85],
  ] satisfies Span[])
    e.block(pier, [-3, HEM], 0.24, 0, "upright");
}

/** The hall's end, with thinner piers. */
function hallEnd(b: ModelBuilder) {
  const e = new Elevation(b, place(20.67, 33.99), place(20.67, 10));

  skirt(
    e,
    [-0.4, 18.5],
    [
      [0.54, 2.44],
      [0.54, 3.7],
      [0.46, 4.15],
      [0.1, 4.75],
    ],
    [4.5, 8.2, 12.1, 15.4]
  );
  b.use(TIMBER);

  for (const u of [0.1, 4.5, 8.2, 12.1, 18.1])
    e.block([u, u + 0.2], [-3, 2.44], 0.12, 0, "upright");
}

/** The low wing at the hall's west end: dark boards over a white sill. */
function wing(b: ModelBuilder) {
  const west = new Elevation(b, place(-12.8, 18.2), place(-12.8, 40));
  const south = new Elevation(b, place(-12.8, 33.76), place(20, 33.76));

  for (const [e, wall] of [
    [west, [0, 15.66]],
    [south, [-0.1, 5.7]],
  ] satisfies [Elevation, Span][]) {
    b.use(BOARDS);
    e.block(wall, [1.65, 3.2], 0.12);
    b.use(WHITE);
    e.block([wall[0] - 0.02, wall[1] + 0.02], [1.05, 1.65], 0.16);
  }

  // The slim lights between the boards.
  b.use(GUTTER);

  for (const u of [2.15, 5.45, 9.55, 13])
    plate(west, [u, u + 0.28], [1.95, 3.16], 0.14);
}

/** The church's west gable: a frame, and a tall slot up to a ringed cross. */
function westGable(b: ModelBuilder) {
  const e = new Elevation(b, place(-14.1, -17.16), place(-14.1, 0));
  const [l, middle, r] = [0.95, 4.3, 7.4];
  const [foot, top] = [5.3, 9.35];

  b.use(FRAME);

  // Up each side and to the point, thicker at the slopes.
  for (const u of [l - 0.12, r])
    e.block([u, u + 0.12], [2.3, foot], 0.12, 0.02, "upright");

  e.band(
    [
      [l - 0.06, foot],
      [middle, top],
      [r + 0.06, foot],
    ],
    0.16,
    0.14,
    0.02
  );

  const at = 4.05;
  const y = 5.95;
  e.block([at - 0.23, at + 0.23], [3.25, y], 0.07, 0.02);

  // The cross's arms, wider at their ends, and the ring through them.
  for (const [du, dy] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    const point = (along: number, across: number): Span => [
      at + du * along - dy * across,
      y + dy * along + du * across,
    ];

    e.shape(
      [point(0, -0.13), point(1.02, -0.3), point(1.02, 0.3), point(0, 0.13)],
      0.1,
      0.02
    );
  }

  const n = 16;

  const ring = Array.from({ length: n + 1 }, (_, i): Span => {
    const angle = (-i / n) * Math.PI * 2;

    return [at + Math.cos(angle) * 0.56, y + Math.sin(angle) * 0.56];
  });

  e.band(ring, 0.2, 0.085, 0.02);

  // A darker foot to the wall, as wide as the frame.
  b.use(0x6e6e6e);
  plate(e, [l, r], [-3, 1.55], 0.04);
  b.use(FRAME);

  for (const u of [0.4, 7.76])
    plate(e, [u - 0.18, u + 0.18], [2.4, 3.45], 0.04);
}

/** The skirt on the church's north side. */
function north(b: ModelBuilder) {
  skirt(
    new Elevation(b, place(15.34, -22.64), place(-20, -22.64)),
    [4.75, 23.75],
    [
      [0.52, 3.46],
      [0.52, 3.95],
      [0.06, 4.72],
    ],
    [7.8, 12.2, 17.5]
  );
}

/** The church's east gable: a slot with a pointed top. */
function eastGable(b: ModelBuilder) {
  const e = new Elevation(b, place(16.37, -9.07), place(16.37, -30));
  const at = 4.1;
  b.use(FRAME);
  e.shape(
    [
      [at - 0.23, 4.7],
      [at + 0.23, 4.7],
      [at + 0.23, 7.12],
      [at, 7.5],
      [at - 0.23, 7.12],
    ],
    0.06,
    0.02
  );
  b.use(WHITE);
  e.block([at - 0.27, at + 0.27], [6.35, 6.62], 0.1, 0.02);
}

function create() {
  const b = new ModelBuilder();

  hallStreet(b);
  hallEnd(b);
  wing(b);
  westGable(b);
  eastGable(b);
  north(b);

  return { solid: b.build() };
}

export const pacificIslandersChurch: Civic = {
  id: "pacificIslandersChurch",
  name: "Pacific Islanders' Presbyterian Church",
  osm: 554214207,
  site: [1749208.2, 5424976.2, 25.1],
  create,
};
