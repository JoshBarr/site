import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import {
  type Aspect,
  cross,
  facing,
  type Gable,
  slopeAt,
  timber,
  verge,
} from "./allSaintsHataitai";
import type { Elevation, Span } from "./elevation";
import { PaneBuilder, straight } from "./shapes";
import type { Civic } from "./types";

// St Aidan's Anglican Church on Miramar Avenue: a small weatherboard church
// of 1911 with an open belfry on its front gable, and the glass-fronted way
// through to the hall beside it.
//
// The front and the belfry are off the photo on the parish's page at Join My
// Church, the glass link off the Peninsula Parish's own site, and the rest off
// the council's aerial photos of 2022 and 2025.
//
// The block has the belfry as a solid box: `gone` leaves it out for this one.
//
// Guessed: the belfry's far side, and how the link's gable is glazed.

const BOARDS = 0x8c8c8c;
const WHITE = 0xb4b4b4;

/** Bright blue in life. */
const BLUE = 0x767676;
const SPIRE = 0x7c7c7c;
const TILES = 0x4c4c4c;
const DARK = 0x3a3a3a;
const IRON = 0x464646;
const POSTS = 0xb8b8b8;
const GLOW = 0x686868;

const DIM = { tone: 0.05, day: 0.72, night: 0.3, mesh: 0 };

const SOUTHWEST: Aspect = { from: [-12.55, -7.4], right: [0.8615, 0.5078] };

const FRONT: Gable = { middle: 28.8, top: 7.72, pitch: 1.22, reach: 3.42 };
const HOOD: Gable = { middle: 28.8, top: 3.92, pitch: 1.36, reach: 1.12 };
const LINK: Gable = { middle: 17, top: 5.22, pitch: 1.18, reach: 1.5 };

/** A narrow window whose head is cut to three small rounds. */
function cusped(
  e: Elevation,
  glass: PaneBuilder,
  u: number,
  wide: number,
  [low, high]: Span
) {
  const half = wide / 2;
  const neck = high - wide * 0.75;

  e.b.use(DARK, GLOW);
  e.face(
    [
      [u - half, low, 0.06],
      [u + half, low, 0.06],
      [u + half, neck, 0.06],
      [u - half, neck, 0.06],
    ],
    [0, 0, 1]
  );
  e.disc(u, high - wide * 0.34, wide * 0.34, 0.06, { sides: 8 });

  for (const side of [-1, 1])
    e.disc(u + side * wide * 0.24, neck + 0.01, wide * 0.26, 0.061, {
      sides: 6,
    });

  const [p, q] = straight(e.place(u - half, 0.08), e.place(u + half, 0.08), 1);

  glass.bay(p, q, {
    bay: 0,
    off: 0,
    foot: [low, low],
    head: [neck, neck],
    sill: low,
    rise: 0.42,
    lookAt: DIM,
  });
}

/** Some of those side by side in a white frame, on a blue sill. */
function lights(
  e: Elevation,
  glass: PaneBuilder,
  u: number,
  half: number,
  [low, high]: Span,
  spots: number[]
) {
  const { b } = e;

  b.use(WHITE);
  e.block([u - half, u + half], [low, high], 0.05);
  b.use(BLUE);
  e.block([u - half - 0.04, u + half + 0.04], [low - 0.1, low], 0.12);

  for (const at of spots)
    cusped(e, glass, u + at, 0.34, [low + 0.14, high - 0.12]);
}

/** The gable on the street, and the vestry beside it. */
function front(b: ModelBuilder, glass: PaneBuilder) {
  const e = facing(b, SOUTHWEST, 13.36);
  const { middle, pitch } = FRONT;

  // White boards along its edges, under the tiles.
  b.use(WHITE);
  verge(e, FRONT, { down: 0.44, wide: 0.27, v: 0.42, back: 0.36 });
  b.use(TILES);
  verge(e, FRONT, { down: 0.12, wide: 0.13, v: 0.46, back: -0.1 });

  for (const u of [middle - 3.14, middle + 3.14]) {
    b.use(WHITE);
    e.block([u - 0.06, u + 0.06], [0, 3.5], 0.05, 0, "upright");
  }

  // Two uprights and a board across, over the upper windows.
  b.use(WHITE);

  for (const side of [-0.38, 0.38])
    e.block(
      [middle + side - 0.09, middle + side + 0.09],
      [5.6, slopeAt(FRONT, middle + 0.47) - 0.4],
      0.06,
      0,
      "upright"
    );

  e.block([middle - 0.9, middle + 0.9], [5.2, 5.6], 0.1);
  lights(e, glass, middle, 0.82, [3.88, 5.2], [-0.5, 0, 0.5]);

  // The windows by the ground, under a little roof of their own.
  lights(e, glass, middle, 0.86, [1.42, 2.46], [-0.52, 0, 0.52]);
  b.use(BOARDS);
  e.shape(
    [
      [middle - 0.95, 2.46],
      [middle + 0.95, 2.46],
      [middle, 3.76],
    ],
    0.12
  );
  b.use(WHITE);
  verge(e, HOOD, { down: 0.3, wide: 0.2, v: 0.36, back: 0.02 });
  b.use(TILES);
  verge(e, HOOD, { down: 0.09, wide: 0.1, v: 0.4, back: 0 });

  for (const side of [-1, 1])
    lights(e, glass, middle + side * 2.12, 0.34, [1.42, 3.06], [0]);

  const vestry = facing(b, SOUTHWEST, 13.18);

  lights(vestry, glass, 23.5, 0.32, [1.38, 2.36], [0]);
  b.use(WHITE);
  vestry.block([20.8, 25.62], [2.52, 2.66], 0.36, 0.26);
  vestry.block([21.32, 21.4], [0, 2.55], 0.1, 0.02, "upright");

  // The gutters down the church's two sides, back from the front.
  for (const side of [-1, 1]) {
    const u = middle + side * FRONT.reach;
    const y = FRONT.top - FRONT.reach * pitch - 0.28;

    b.use(WHITE);
    timber(b, e.at([u, y, 0.36]), e.at([u, y, side < 0 ? -3.4 : -14]), 0.06);
  }
}

/** The open belfry behind the point of the gable, and its bright spire. */
function belfry(b: ModelBuilder) {
  const e = facing(b, SOUTHWEST, 12.6);
  const u = FRONT.middle;

  const ring = (half: number, y: number): Vec[] =>
    [
      [-1, 1],
      [1, 1],
      [1, -1],
      [-1, -1],
    ].map(([m, n]) => e.at([u + m * half, y, n * half]));

  // The roof it stands on, which the block's box went down through.
  b.use(TILES);

  for (const side of [-1, 1])
    e.face(
      [
        [u, 7.7, 0.95],
        [u + side * 1.3, 7.7 - 1.3 * FRONT.pitch, 0.95],
        [u + side * 1.3, 7.7 - 1.3 * FRONT.pitch, -1],
        [u, 7.7, -1],
      ],
      [side, 1, 0]
    );

  // And the top of the wall under that.
  b.use(BOARDS);
  e.face(
    [
      [u - 1.2, 5.65, 0.75],
      [u + 1.2, 5.65, 0.75],
      [u + 1.2, 6.2, 0.75],
      [u, 7.62, 0.75],
      [u - 1.2, 6.2, 0.75],
    ],
    [0, 0, 1]
  );

  const [low, high] = [ring(0.42, 6.9), ring(0.42, 8.5)];

  for (let i = 0; i < 4; i++) {
    b.use(SPIRE);
    timber(b, low[i], high[i], 0.055);

    const next = (i + 1) % 4;

    for (const y of [7.62, 7.92, 8.4])
      timber(b, ring(0.42, y)[i], ring(0.42, y)[next], 0.04);
  }

  // Its bell.
  b.use(IRON);
  b.loft(
    [
      [8.02, 0.27],
      [8.12, 0.2],
      [8.3, 0.15],
      [8.4, 0.05],
    ].map(([y, radius]) =>
      Array.from({ length: 8 }, (_, i): Vec => {
        const angle = (i / 8) * Math.PI * 2;

        return e.at([
          u + Math.cos(angle) * radius,
          y,
          Math.sin(angle) * radius,
        ]);
      })
    )
  );

  // The spire: a deep skirt that sweeps up to a slim point.
  b.use(SPIRE);
  b.loft([
    ring(0.64, 8.46),
    ring(0.64, 8.56),
    ring(0.52, 8.76),
    ring(0.4, 9.12),
    ring(0.09, 10.25),
  ]);
  b.use(IRON);
  b.loft([ring(0.12, 10.25), ring(0.05, 10.38)]);
  cross(e, [u, 10.3], 0.98, {
    v: 0.02,
    back: -0.02,
    half: 0.022,
    arm: 0.21,
    up: 0.7,
    ends: 0.045,
  });
}

/** The way in between the church and the hall: white posts and a glass gable. */
function link(b: ModelBuilder, glass: PaneBuilder) {
  const e = facing(b, SOUTHWEST, 13.06);
  const { middle, reach } = LINK;

  b.use(POSTS);

  for (const u of [middle - 1.28, middle - 0.62, middle + 0.62, middle + 1.28])
    e.block([u - 0.06, u + 0.06], [0, 3.35], 0.1, 0, "upright");

  e.block([middle - reach, middle + reach], [2.5, 2.62], 0.1);
  e.block([middle - reach, middle + reach], [3.32, 3.5], 0.14);

  // The gable over it, with bars down its glass.
  const foot = 3.5;
  const half = (LINK.top - 0.2 - foot) / LINK.pitch;

  b.use(DARK, 0x585858);
  e.face(
    [
      [middle - half, foot, 0.01],
      [middle + half, foot, 0.01],
      [middle, LINK.top - 0.2, 0.01],
    ],
    [0, 0, 1]
  );

  const [p, m, q] = straight(
    e.place(middle - half, 0.05),
    e.place(middle + half, 0.05),
    2
  );

  const point = LINK.top - 0.2;

  for (const [from, to, head] of [
    [p, m, [foot + 0.01, point]],
    [m, q, [point, foot + 0.01]],
  ] satisfies [typeof p, typeof p, [number, number]][])
    glass.bay(from, to, {
      bay: 0,
      off: 0,
      foot: [foot, foot],
      head,
      lookAt: DIM,
    });

  b.use(POSTS);

  for (const side of [-0.62, 0, 0.62])
    e.block(
      [middle + side - 0.03, middle + side + 0.03],
      [foot, slopeAt(LINK, middle + side) - 0.2],
      0.09,
      0.03,
      "upright"
    );

  verge(e, LINK, { down: 0.16, wide: 0.2, v: 0.3, back: 0 });
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  front(b, glass);
  belfry(b);
  link(b, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const stAidansMiramar: Civic = {
  id: "stAidansMiramar",
  name: "St Aidan’s Anglican Church, Miramar",
  osm: 431499655,
  site: [1752170.3, 5424482.7, 2.2],
  gone: [
    {
      outline: [
        [4.5, 19.3],
        [5.55, 17.4],
        [7.3, 18.4],
        [6.3, 20.3],
      ],
      high: 11,
    },
  ],
  create,
};
