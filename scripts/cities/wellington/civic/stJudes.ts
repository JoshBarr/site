import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, head, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder, straight } from "./shapes";
import type { Civic } from "./types";

// St Jude's Anglican Church on Lyall Bay's Onepu Road: a small pale church of
// 1941 with lancet windows, three over its porch and a traceried one at the
// back.
//
// It's all off the council's aerial photos of 2022 and 2025, which show each
// side but the south's low wall, as no photo from the street was found.
//
// Guessed: the doors in the porch, the bars in the back window, the third
// lancet on the south side, which a tree hides, and what's lit at night. If
// there's a cross on it the photos don't show it, so there's none here.

const WALL = 0xb4b4b4;
const TRIM = 0xc8c8c8;
const PLINTH = 0x8c8c8c;
const ROOF = 0x8e8e8e;
const LEAD = 0x747474;
const DOOR = 0x626262;
const PIPE = 0x9c9c9c;
const GLOW = 0x74;

/** Dark glass with a sheen by day. */
const DIM = { tone: 0.05, day: 0.72, night: 0.3, mesh: 0 };

const flat = (e: Elevation, points: Span[], v: number) =>
  e.face(
    points.map(([u, y]): Vec => [u, y, v]),
    [0, 0, 1]
  );

const strip = (e: Elevation, [l, r]: Span, [low, high]: Span, v: number) =>
  flat(
    e,
    [
      [l, low],
      [r, low],
      [r, high],
      [l, high],
    ],
    v
  );

/** The darker band along the foot of a wall. */
const plinth = (e: Elevation, [l, r]: Span = [0, e.length]) => {
  e.b.use(PLINTH);
  strip(e, [l, r], [-1.5, 0.55], 0.04);
};

/** Glass in a pointed window, over a dark wall that's lit at night. */
function arched(e: Elevation, glass: PaneBuilder, hole: Opening, seed: number) {
  const [l, r] = hole.u;
  const [sill, top] = hole.y;
  const spring = top - (hole.rise ?? 0);
  const line = head(hole);

  e.b.use(0x343434, (GLOW - (Math.round(seed) % 4) * 12) * 0x010101);
  e.face(
    [[l, sill], [r, sill], ...line.toReversed()].map(([u, y]): Vec => [
      u,
      y,
      0.04,
    ]),
    [0, 0, 1]
  );

  const stations = straight(e.place(l, 0.08), e.place(r, 0.08), 2);

  for (const [i, heads] of [
    [0, [spring, top]],
    [1, [top, spring]],
  ] satisfies [number, Span][])
    glass.bay(stations[i], stations[i + 1], {
      bay: i,
      off: 0,
      foot: [sill, sill],
      head: heads,
      lookAt: DIM,
    });
}

/** A pointed window in a plain frame, over a pale sill. */
function lancet(
  e: Elevation,
  glass: PaneBuilder,
  [u, wide]: Span,
  y: Span,
  seed = 1
) {
  const { b } = e;

  const hole: Opening = {
    u: [u - wide / 2, u + wide / 2],
    y,
    rise: wide * 0.85,
    pointed: true,
  };

  arched(e, glass, hole, seed);
  b.use(LEAD, 0x181818);

  for (let bar = y[0] + 0.32; bar < y[1] - 0.2; bar += 0.32)
    strip(e, hole.u, [bar, bar + 0.02], 0.09);

  b.use(TRIM);
  e.surround(hole, 0.06, 0.12);
  e.block([hole.u[0] - 0.1, hole.u[1] + 0.1], [y[0] - 0.12, y[0]], 0.17);
}

/** The board under the edge of a gable's roof. */
function barge(e: Elevation, verge: Span[], v: number) {
  e.b.use(TRIM);
  e.band(
    verge.map(([u, y]): Span => [u, y - 0.42]),
    0.17,
    v,
    v - 0.05
  );
}

const pipe = (e: Elevation, u: number, top: number) => {
  e.b.use(PIPE);
  e.block([u - 0.04, u + 0.04], [-0.3, top], 0.1, 0.02, "upright");
};

/** The street front: lancets each side of the porch and three over it. */
function front(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, [5.04, 3.68], [5.42, -3.97]);

  const verge: Span[] = [
    [-0.46, 3.95],
    [3.39, 8.11],
    [8.09, 4.19],
  ];

  plinth(e);
  barge(e, verge, 0.4);
  lancet(e, glass, [1.01, 0.38], [2.02, 3.55], 3);
  lancet(e, glass, [6.9, 0.38], [2.12, 3.62], 4);

  for (const [u, high] of [
    [3.36, 6.08],
    [3.98, 6.78],
    [4.6, 6.08],
  ])
    lancet(e, glass, [u, 0.4], [4.9, high], 5);

  pipe(e, 6.1, 4.1);
}

/** The porch: low, under a hipped roof, a small gable over its doorway. */
function porch(b: ModelBuilder) {
  const e = new Elevation(b, [7.36, 2.22], [7.45, -2.25]);
  const [middle, top, eave, half] = [2.42, 3.74, 2.88, 1.2];
  const doorway: Opening = { u: [1.48, 3.36], y: [0.02, 2.66] };

  plinth(e, [0.45, 4.05]);
  plinth(new Elevation(b, [5.14, 1.66], [7.38, 1.77]));
  plinth(new Elevation(b, [7.44, -1.81], [5.3, -1.91]));

  // Its doors, set back between the jambs.
  b.use(DOOR);
  strip(e, doorway.u, doorway.y, 0.08);
  b.use(0x4c4c4c);

  for (const u of [doorway.u[0] + 0.14, middle + 0.1])
    for (const y of [0.24, 1.42]) strip(e, [u, u + 0.7], [y, y + 0.98], 0.09);

  strip(e, [middle - 0.012, middle + 0.012], doorway.y, 0.09);
  b.use(TRIM);
  e.surround(doorway, 0.14, 0.2);

  // The gable over them, its roof running back into the porch's.
  b.use(WALL);
  flat(
    e,
    [
      [middle - half, eave - 0.06],
      [middle + half, eave - 0.06],
      [middle, top - 0.05],
    ],
    0.42
  );

  for (const side of [-1, 1]) {
    const out = middle + side * (half + 0.12);
    const low = eave - 0.09;

    b.use(ROOF);
    e.face(
      [
        [middle, top, 0.47],
        [out, low, 0.47],
        [out, low, -0.45],
        [middle, top, -1.15],
      ],
      [side, 1, 0]
    );
    b.use(TRIM);
    e.face(
      [
        [middle, top - 0.03, 0.47],
        [out, low - 0.03, 0.47],
        [out, low - 0.03, 0],
        [middle, top - 0.03, 0],
      ],
      [-side, -1, 0]
    );
  }

  b.use(TRIM);
  e.band(
    [
      [middle - half - 0.12, eave - 0.24],
      [middle, top - 0.15],
      [middle + half + 0.12, eave - 0.24],
    ],
    0.12,
    0.48,
    0.42
  );

  // The step up to them.
  b.use(PLINTH);
  e.block([1.1, 3.62], [-0.6, 0.02], 0.7);
}

/** The long sides, and the vestry's lower wall beyond the chimney. */
function sides(b: ModelBuilder, glass: PaneBuilder) {
  const south = new Elevation(b, [-6.16, 3.2], [5.04, 3.68]);
  const north = new Elevation(b, [5.4, -3.97], [-5, -4.3]);

  plinth(south);
  plinth(north);

  for (const u of [4.08, 6.99, 9.9])
    lancet(south, glass, [u, 0.44], [2.15, 3.78], u * 3);

  for (const u of [1.27, 4.2, 7.14])
    lancet(north, glass, [u, 0.42], [2.18, 3.85], u * 5);

  pipe(south, 5.3, 3.9);
  pipe(north, 5.85, 4.1);

  const vestry = new Elevation(b, [-4.96, -5.64], [-13.31, -6.05]);

  plinth(vestry);
  plinth(new Elevation(b, [-5, -4.3], [-4.96, -5.64]));

  for (const u of [2.94, 4.34, 5.73])
    lancet(vestry, glass, [u, 0.25], [1.9, 2.82], u * 7);
}

/** The wing on the south side. */
function wing(b: ModelBuilder, glass: PaneBuilder) {
  const back = new Elevation(b, [-13.7, 2.34], [-10.68, 2.44]);

  for (const [from, to] of [
    [
      [-10.77, 5.49],
      [-6.23, 5.62],
    ],
    [
      [-6.23, 5.62],
      [-6.18, 3.2],
    ],
    [
      [-10.67, 2.27],
      [-10.83, 5.49],
    ],
  ] satisfies [Place, Place][])
    plinth(new Elevation(b, from, to));

  plinth(back);
  lancet(back, glass, [1.52, 0.38], [3.35, 4.55], 9);
}

/** The gable at the back, with its broad window of three lights. */
function rear(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, [-13.31, -6.01], [-13.7, 2.34]);

  plinth(e);
  barge(
    e,
    [
      [-0.47, 3.12],
      [5.42, 8.11],
      [8.8, 4.62],
    ],
    0.4
  );
  lancet(e, glass, [0.87, 0.24], [2.1, 3.2], 2);

  const [l, r] = [4.32, 5.94];
  const middle = (l + r) / 2;

  const hole: Opening = {
    u: [l, r],
    y: [4.1, 6.85],
    rise: 0.98,
    pointed: true,
  };

  arched(e, glass, hole, 1);

  // Its bars: three pointed lights, and an eye over them.
  b.use(TRIM);
  const wide = (r - l) / 3;

  for (const u of [l + wide, r - wide])
    e.block([u - 0.035, u + 0.035], [4.1, 5.72], 0.13, 0.08, "upright");

  for (let i = 0; i < 3; i++)
    e.band(
      head({
        u: [l + wide * i + 0.03, l + wide * (i + 1) - 0.03],
        y: [4.1, 5.95],
        rise: 0.32,
        pointed: true,
      }),
      0.05,
      0.13,
      0.08
    );

  const eye = Array.from({ length: 13 }, (_, i): Span => {
    const angle = (i / 12) * Math.PI * 2;

    return [middle + Math.cos(angle) * 0.24, 6.3 + Math.sin(angle) * 0.24];
  });

  e.band(eye, -0.05, 0.13, 0.08);
  e.surround(hole, 0.09, 0.14);
  e.block([l - 0.14, r + 0.14], [3.95, 4.1], 0.2);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  front(b, glass);
  porch(b);
  sides(b, glass);
  wing(b, glass);
  rear(b, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const stJudes: Civic = {
  id: "stJudes",
  name: "St Jude's Anglican Church, Lyall Bay",
  osm: 558959061,
  site: [1750074.7, 5423430.8, 7.2],
  create,
};
