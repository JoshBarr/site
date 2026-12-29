import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import {
  bar,
  boards,
  cross,
  framed,
  lancet,
  light,
  oblong,
  rim,
  strip,
  verge,
} from "./chapelParts";
import { Elevation, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder, type Station } from "./shapes";
import type { Civic } from "./types";

// Sts Peter and Paul's, Johnsonville: a boarded nave with pointed windows,
// given a brick front whose roof juts out to a point over a tall window and a
// thin cross, and brick wings at its other end.
//
// The front and the nave's north side are off KartaView's street photos of 2017
// to 2019, measured off them against the council's block. The wings' north side
// and the glazed porch are off the council's aerial photos of 2022, as is the
// steel frame on the roof, which isn't in the older street photos.
//
// The block fills in under the jutting roof and at the front's two corners,
// where the brick stands forward of the nave: `gone` leaves out its front and
// its north wall, for the ones here.
//
// Guessed: the wings' east and south sides, which trees hide, and so have only
// brick on them; the front's south corner, which is a copy of its north one;
// and how high the steel frame stands.

const BRICK = 0x606060;
const BASE = 0x747474;
const BOARD = 0xaaaaaa;
const GROOVE = 0x8c8c8c;
const WHITE = 0xc8c8c8;
const SOFFIT = 0x9a9a9a;
const SILL = 0x4c4c4c;
const DARK = 0x404040;
const STEEL = 0x8c8c8c;

/** The front, seen from the street, and the nave's wall to its north. */
const FRONT: [Place, Place] = [
  [-14.17, -8.69],
  [-16.36, 2.67],
];

const NAVE: [Place, Place] = [
  [1.17, -5.73],
  [-14.17, -8.69],
];

/** How far along the front its brick goes, and how far back its corners are. */
const BAY: Span = [1.95, 9.6];
const BACK = -1.62;
const RIDGE = 5.79;
const FOOT = -1.2;

/** The point of the roof, and its corners at the eaves. */
const POINT: Vec = [-16.83, 7.5, -3.27];
const NORTH: Vec = [-14.09, 3.99, -9.13];
const SOUTH: Vec = [-16.45, 3.98, 3.09];

/** The underside of the roof over a place on plan. */
const under = (x: number, z: number) =>
  Math.min(7.51 - 0.106 * x + 0.55 * z, 7.48 + 0.108 * x - 0.559 * z) - 0.2;

const roofAt = (e: Elevation, u: number, v = 0) => under(...e.place(u, v));

const flat = (e: Elevation, points: Span[], v: number) =>
  e.face(
    points.map(([u, y]): Vec => [u, y, v]),
    [0, 0, 1]
  );

/** A wall between two places along it, up to the slope of the roof. */
const upTo = (e: Elevation, [l, r]: Span, low: number, v: number) =>
  flat(
    e,
    [
      [l, low],
      [r, low],
      [r, roofAt(e, r, v)],
      [l, roofAt(e, l, v)],
    ],
    v
  );

/** The tall window: five lights between deep uprights, up to the roof. */
function tall(e: Elevation, glass: PaneBuilder) {
  const [l, r] = [4.05, 7.5];
  const [sill, high] = [2.2, 0.02];
  const v = -0.1;
  const edges = Array.from({ length: 6 }, (_, i) => l + ((r - l) * i) / 5);
  const top = (u: number) => roofAt(e, u) - high;
  const { b } = e;

  // The brick round it, and the sides of the hole it's in.
  b.use(BRICK);
  upTo(e, [BAY[0], l], FOOT, 0);
  upTo(e, [r, BAY[1]], FOOT, 0);
  strip(e, [l, r], [FOOT, sill], 0);

  for (const [u, way] of [
    [l, 1],
    [r, -1],
  ])
    e.face(
      [
        [u, sill, 0],
        [u, top(u), 0],
        [u, top(u), -0.2],
        [u, sill, -0.2],
      ],
      [way, 0, 0]
    );

  b.use(BASE);
  e.block([l - 0.1, r + 0.1], [sill - 0.12, sill], 0.1, -0.2);

  b.use(0x383838, 0x787878);
  flat(
    e,
    [
      [l, sill],
      [r, sill],
      [r, top(r)],
      [RIDGE, top(RIDGE)],
      [l, top(l)],
    ],
    v - 0.06
  );

  const station = (u: number): Station => {
    const [p, q] = [e.place(u, v), e.place(u, v + 1)];

    return { at: p, out: [q[0] - p[0], q[1] - p[1]] };
  };

  for (let i = 0; i < 5; i++) {
    const [p, q] = [edges[i], edges[i + 1]];

    glass.bay(station(p), station(q), {
      bay: i,
      off: 0,
      foot: [sill, sill],
      head: [top(p), top(q)],
      sill,
      rise: 0,
      lookAt: { tone: 0.05 + 0.03 * (i % 2), day: 0.72, night: 0.3, mesh: 0 },
    });
  }

  b.use(WHITE);

  for (const u of edges)
    e.block([u - 0.035, u + 0.035], [sill, top(u)], 0.05, v - 0.04, "upright");

  for (const y of [2.83, 4.85])
    e.block([l, r], [y - 0.03, y + 0.03], v + 0.05, v - 0.02);
}

/** What shows beside the brick, where the nave's end is set back. */
function corner(e: Elevation, [l, r]: Span) {
  const { b } = e;
  b.use(BOARD);
  upTo(e, [l, r], 0.32, BACK);
  boards(e, [0.32, 4], () => [l, r], { paint: GROOVE, v: BACK + 0.008 });
  b.use(BASE);
  strip(e, [l, r], [FOOT, 0.32], BACK);
}

function front(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, ...FRONT);
  const whole = e.length;
  tall(e, glass);
  corner(e, [0, BAY[0]]);
  corner(e, [BAY[1], whole]);

  // The brick's own sides, back to the nave.
  const north = new Elevation(b, e.place(BAY[0], BACK), e.place(BAY[0], 0));

  const south = new Elevation(b, e.place(BAY[1], 0), e.place(BAY[1], BACK));

  b.use(BRICK);

  for (const side of [north, south]) upTo(side, [0, side.length], FOOT, 0);

  framed(north, glass, oblong([0.3, 0.9], [2.08, 2.66]), {
    paint: WHITE,
    wide: 0.08,
    out: 0.07,
    sill: 0,
    across: 1,
  });
  b.use(BASE);
  north.block([0.18, 1.02], [1.9, 2], 0.08);

  // White boards down the nave's corners, and the notice on the north one.
  b.use(WHITE);

  for (const [l, r] of [
    [0, 0.12],
    [BAY[0] - 0.12, BAY[0]],
    [BAY[1], BAY[1] + 0.12],
    [whole - 0.12, whole],
  ])
    e.block(
      [l, r],
      [0.2, roofAt(e, (l + r) / 2, BACK) - 0.02],
      BACK + 0.04,
      BACK,
      "upright"
    );

  e.shape(
    [
      [0.5, 1.45],
      [1.4, 1.45],
      [1.4, 2.75],
      [0.95, 3.15],
      [0.5, 2.75],
    ],
    BACK + 0.06,
    BACK
  );
  b.use(DARK);
  strip(e, [0.94, 0.96], [2.62, 2.96], BACK + 0.065);
  strip(e, [0.87, 1.03], [2.83, 2.85], BACK + 0.065);

  for (const [i, wide] of [0.5, 0.62, 0.56, 0.4].entries())
    strip(
      e,
      [0.95 - wide / 2, 0.95 + wide / 2],
      [2.36 - i * 0.2, 2.42 - i * 0.2],
      BACK + 0.065
    );

  b.use(SILL);
  cross(e, [3.12, 2.1, 0.08], {
    high: 2.75,
    wide: 1.25,
    half: 0.035,
    arm: 0.74,
  });

  overhang(e);
}

/** The pale underside of the roof, and the white boards along its edges. */
function overhang(e: Elevation) {
  const { b } = e;

  const pane = (places: readonly Place[]) =>
    b.polygon(
      [places[0][0], 20, places[0][1]],
      places.map(([x, z]): Vec => [x, under(x, z), z])
    );

  const middle = e.place(RIDGE, 0);
  const point: Place = [POINT[0], POINT[2]];
  b.use(SOFFIT);
  pane([[NORTH[0], NORTH[2]], point, middle, e.place(0, 0)]);
  pane([[SOUTH[0], SOUTH[2]], point, middle, e.place(e.length, 0)]);

  for (const [l, r] of [
    [0, BAY[0]],
    [BAY[1], e.length],
  ])
    pane([e.place(l, 0), e.place(r, 0), e.place(r, BACK), e.place(l, BACK)]);

  b.use(WHITE);

  for (const [p, q] of [
    [NORTH, POINT],
    [POINT, SOUTH],
  ]) {
    const edge = new Elevation(b, [p[0], p[2]], [q[0], q[2]]);

    verge(
      edge,
      [
        [0, p[1] + 0.03],
        [edge.length, q[1] + 0.03],
      ],
      0.26,
      0.05,
      -0.02
    );
  }

  // The gutter along the north eaves.
  const eaves = new Elevation(b, [5, -5.5], [NORTH[0], NORTH[2]]);
  eaves.block([0.3, eaves.length], [3.8, 4.02], 0.12, -0.02);
}

/** A pair of lights in a pointed frame, whose bars cross in its head. */
function pointed(e: Elevation, glass: PaneBuilder, u: number) {
  const { b } = e;
  const [sill, top, rise, half] = [2.5, 3.96, 0.78, 0.43];
  const hole = lancet(u, half * 2, [sill, top], rise);
  light(e, glass, hole, { v: 0.05, across: 2, leads: 0.2 });
  b.use(WHITE);
  rim(e, hole, 0.1, 0.08);

  const spring = top - rise;
  const radius = (half ** 2 + rise ** 2) / (2 * half);
  e.block([u - 0.025, u + 0.025], [sill, spring], 0.075, 0.04, "upright");

  for (const side of [-1, 1]) {
    const line = [0, 1, 2, 3].map((i): Span => {
      const turn = (i / 3) * Math.acos((radius - half / 2) / radius);

      return [
        u + side * (radius - Math.cos(turn) * radius),
        spring + Math.sin(turn) * radius,
      ];
    });

    e.band(side > 0 ? line : line.toReversed(), 0.045, 0.075, 0.04);
  }

  // The part that opens, under them.
  framed(e, glass, oblong([u - 0.38, u + 0.38], [2.06, 2.38]), {
    paint: WHITE,
    wide: 0.1,
    out: 0.1,
    sill: 0,
    across: 1,
  });
  b.use(SILL);
  e.block([u - 0.6, u + 0.6], [1.88, 1.96], 0.14);

  return hole;
}

function nave(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, ...NAVE);
  // It stops at the front's corner.
  const end = e.length + BACK;
  b.use(BOARD);
  strip(e, [0, end], [0.32, 4.2], 0);
  b.use(BASE);
  strip(e, [0, end], [FOOT, 0.32], 0);

  const middles = [2.95, 6.15, 9.25, 12.45];
  const holes: Opening[] = middles.map((u) => pointed(e, glass, u));

  for (const l of [11.12, 13.18]) {
    const hole = oblong([l, l + 0.58], [2.4, 2.92]);
    holes.push(hole);

    framed(e, glass, hole, {
      paint: WHITE,
      wide: 0.08,
      out: 0.08,
      sill: 0.09,
      across: 1,
    });
  }

  boards(e, [0.32, 4], () => [0, end], {
    paint: GROOVE,
    every: 0.21,
    skip: holes,
  });

  // Boards over the joints, and a rail under the windows.
  b.use(WHITE);

  for (const u of [1.35, 4.55, 7.7, 10.85])
    e.block([u - 0.06, u + 0.06], [0.32, 4], 0.05, 0, "upright");

  e.block([0, end], [1.72, 1.86], 0.05);
  e.block([end - 0.14, end], [0.2, 4], 0.06);
  e.block([end - 0.34, end - 0.25], [0.1, 3.85], 0.12, 0.03, "upright");
}

function wings(b: ModelBuilder, glass: PaneBuilder) {
  const north = new Elevation(b, [15.85, -6.99], [6.73, -8.74]);

  const holes = [
    oblong([1.5, 1.9], [0.75, 3.35]),
    oblong([4.1, 4.5], [0.75, 3.35]),
    oblong([5.7, 7.7], [0.75, 4.35]),
  ];

  b.use(BRICK);
  north.skin([0, north.length], [0.55, 4.45], 0.03, holes);
  b.use(BASE);
  strip(north, [0, north.length], [FOOT, 0.55], 0.03);
  b.use(WHITE);
  const [l, r] = holes[2].u;

  north.block([(l + r) / 2 - 0.04, (l + r) / 2 + 0.04], holes[2].y, 0.05, 0);

  for (const y of [1.95, 2.9]) north.block([l, r], [y - 0.04, y + 0.04], 0.05);

  north.surround(holes[2], 0.06, 0.07);
  b.use(BASE);
  north.block([l - 0.1, r + 0.1], [0.65, 0.75], 0.1);

  const rest: [Place, Place][] = [
    [
      [6.73, -8.74],
      [5.46, -6.08],
    ],
    [
      [2.79, 6.35],
      [2.76, 10.8],
    ],
    [
      [2.76, 10.8],
      [11.82, 12.66],
    ],
    [
      [11.82, 12.66],
      [13.88, 8.49],
    ],
    [
      [13.95, 8.49],
      [16.12, -2.8],
    ],
    [
      [16.12, -2.8],
      [15.85, -6.99],
    ],
  ];

  for (const wall of rest) {
    const e = new Elevation(b, ...wall);
    b.use(BRICK);
    strip(e, [0, e.length], [0.4, 4.24], 0.03);
    b.use(BASE);
    strip(e, [0, e.length], [FOOT - 0.8, 0.4], 0.03);
  }

  // The glazed porch between the nave and the wing.
  const porch = new Elevation(b, [5.46, -6.08], [1.42, -6.9]);
  b.use(WHITE);
  strip(porch, [0, porch.length], [0.85, 3.3], 0.02);
  b.use(BASE);
  strip(porch, [0, porch.length], [FOOT, 0.85], 0.02);
  framed(porch, glass, oblong([0.95, 1.6], [1.25, 3]), { paint: WHITE });

  framed(porch, glass, oblong([2.35, 3.95], [-0.2, 3]), {
    paint: WHITE,
    across: 3,
    rise: 0.8,
  });
}

/** An open steel frame over where the roofs meet. */
function frame(b: ModelBuilder) {
  const [x, z] = [10.2, 1.9];
  const half = 0.85;

  const spots = [0, 1, 2, 3].map((i): Place => {
    const turn = ((i * 90 + 58) * Math.PI) / 180;

    return [
      x + Math.cos(turn) * half * Math.SQRT2,
      z + Math.sin(turn) * half * Math.SQRT2,
    ];
  });

  b.use(STEEL);

  for (const [i, p] of spots.entries()) {
    const q = spots[(i + 1) % 4];
    bar(b, [p[0], 6.6, p[1]], [p[0], 9, p[1]], 0.035, [1, 0]);

    for (const y of [8, 8.97])
      bar(b, [p[0], y, p[1]], [q[0], y, q[1]], 0.03, [1, 0]);

    bar(b, [p[0], 8, p[1]], [q[0], 8.97, q[1]], 0.02, [1, 0]);
  }
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  front(b, glass);
  nave(b, glass);
  wings(b, glass);
  frame(b);

  return { solid: b.build(), glass: glass.build() };
}

export const stsPeterAndPaul: Civic = {
  id: "stsPeterAndPaul",
  name: "Sts Peter and Paul Catholic Church, Johnsonville",
  osm: 396637353,
  site: [1751173.1, 5434821.9, 152.8],
  gone: [
    {
      outline: [
        [-14.05, -8.8],
        [-16.95, -3.27],
        [-16.48, 2.76],
        [-16.24, 2.72],
        [-14.04, -8.7],
      ],
      high: 9,
    },
    {
      outline: [
        [1.25, -5.8],
        [-14.25, -8.79],
        [-14.28, -8.62],
        [1.22, -5.63],
      ],
      high: 5,
    },
  ],
  create,
};
