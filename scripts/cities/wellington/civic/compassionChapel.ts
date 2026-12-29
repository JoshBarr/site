import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder, straight } from "./shapes";
import type { Civic } from "./types";

// The Chapel of Our Lady of Compassion, at the Home of Compassion in Island
// Bay: white boarded gables fanned round a glazed lantern, with a front that's
// one big leaded window over the doors.
//
// The front, the lantern, the bellcote and the cloister are off Tom Ackroyd's
// photos on Wikimedia Commons of 2023, the front square on; the two gables at
// the back off the council's aerial photos of 2022.
//
// The block is brick, as the walls below and the homes joined to it are, so the
// white boards of its gables and its cloister are drawn over that.
//
// Guessed: how the leading runs near the front window's edges, whose main lines
// alone are drawn; the wall at the back of the cloister, between its piers; and
// what's lit at night.

const WHITE = 0xc2c2c2;
const JOINT = 0xa4a4a4;
const METAL = 0x9c9c9c;
const BRICK = 0x6a6a6a;
const TIMBER = 0x969696;
const STEEL = 0x404040;
const DARK = 0x464646;
const LEAD = 0x929292;
const GLOW = 0x5c;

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

/** A thin line on a wall from place to place. */
function line(e: Elevation, p: Span, q: Span, wide: number, v: number) {
  const length = Math.hypot(q[0] - p[0], q[1] - p[1]);

  const [du, dy] = [
    ((q[1] - p[1]) / length) * (wide / 2),
    (-(q[0] - p[0]) / length) * (wide / 2),
  ];

  flat(
    e,
    [
      [p[0] + du, p[1] + dy],
      [q[0] + du, q[1] + dy],
      [q[0] - du, q[1] - dy],
      [p[0] - du, p[1] - dy],
    ],
    v
  );
}

/** Part of a circle on a wall, `from` and `to` in turns from its right. */
function arc(
  e: Elevation,
  [u, y]: Span,
  radius: number,
  [from, to]: Span,
  wide: number,
  v: number
) {
  const parts = Math.max(4, Math.round((to - from) * (radius > 0.5 ? 24 : 12)));

  const at = (i: number): Span => {
    const angle = (from + ((to - from) * i) / parts) * Math.PI * 2;

    return [u + Math.cos(angle) * radius, y + Math.sin(angle) * radius];
  };

  for (let i = 0; i < parts; i++) line(e, at(i), at(i + 1), wide, v);
}

/** The edge of a gable's roof: its left eave, its top and its right eave. */
type Verge = [Span, Span, Span];

/** How high it is at a place along the wall. */
const under = ([left, top, right]: Verge, u: number) => {
  const eave = u < top[0] ? left : right;

  return top[1] - ((u - top[0]) / (eave[0] - top[0])) * (top[1] - eave[1]);
};

/** The white board along a gable, under the edge of the roof. */
function barge(e: Elevation, verge: Verge, wide: number, v: number) {
  e.b.use(WHITE);
  e.band(
    verge.map(([u, y]): Span => [u, y - 0.16 - wide * 1.45]),
    wide,
    v,
    v - 0.06
  );
}

/** A gable of white upright boards, round any windows that are in it. */
function boarded(
  e: Elevation,
  verge: Verge,
  low: number,
  holes: Opening[] = []
) {
  const { b } = e;
  const top = (u: number) => under(verge, u) - 0.12;

  const edges = [
    0,
    e.length,
    verge[1][0],
    ...holes.flatMap((hole) => hole.u),
  ].toSorted((p, q) => p - q);

  b.use(WHITE);

  for (let i = 1; i < edges.length; i++) {
    const [l, r] = [edges[i - 1], edges[i]];
    const hole = holes.find(({ u }) => l > u[0] - 1e-6 && r < u[1] + 1e-6);

    if (hole) strip(e, [l, r], [low, hole.y[0]], 0.02);
    flat(
      e,
      [
        [l, hole?.y[1] ?? low],
        [r, hole?.y[1] ?? low],
        [r, top(r)],
        [l, top(l)],
      ],
      0.02
    );
  }

  b.use(JOINT);

  for (let u = 0.3; u < e.length; u += 0.4) {
    const hole = holes.find((h) => u > h.u[0] - 0.05 && u < h.u[1] + 0.02);

    strip(e, [u, u + 0.03], [hole?.y[1] ?? low, top(u)], 0.03);
  }
}

/** Dark glass with a sheen by day. */
const DIM = { tone: 0.05, day: 0.72, night: 0.3, mesh: 0 };

const FRONT: [Place, Place] = [
  [1.11, -8.67],
  [-4.33, -8.79],
];

/** The front's window: its middle, and half its width, m along. */
const MIDDLE = 2.66;
const HALF = 2.41;
const SILL = 2.12;
const PITCH = 1.055;

/** How high its glass goes, `u` m along. */
const crown = (u: number) => 6.84 - Math.abs(u - MIDDLE) * PITCH;

/** The big window: four bays of glass, a white grid and the leading. */
function leaded(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, ...FRONT);
  const v = 0.1;
  const [l, r] = [MIDDLE - HALF, MIDDLE + HALF];

  b.use(0x383838, GLOW * 0x010101);
  flat(
    e,
    [
      [l, SILL],
      [r, SILL],
      [r, crown(r)],
      [MIDDLE, crown(MIDDLE)],
      [l, crown(l)],
    ],
    0.04
  );

  const posts = [l, -1.215, 0, 1.215, r].map((at, i) =>
    i % 4 ? MIDDLE + at : at
  );

  posts.slice(1).forEach((to, i) => {
    const from = posts[i];

    const [near, far] = straight(e.place(from, v), e.place(to, v), 1);

    glass.bay(near, far, {
      bay: i,
      off: 0,
      foot: [SILL, SILL],
      head: [crown(from), crown(to)],
      lookAt: DIM,
    });
  });

  // The leading: a ring of four circles in the middle, rays from it, and
  // curves to each side.
  b.use(LEAD, 0x202020);
  const w = v + 0.008;
  const thin = 0.022;
  const heart = 3.83;

  arc(e, [MIDDLE, heart], 1.01, [0, 1], 0.03, w);

  for (const side of [-1, 1]) {
    for (const up of [-1, 1]) {
      const centre: Span = [MIDDLE + side * 0.47, heart + up * 0.5];

      arc(e, centre, 0.31, [0, 1], thin, w);
      line(
        e,
        [centre[0] - 0.31, centre[1]],
        [centre[0] + 0.31, centre[1]],
        thin,
        w
      );
    }

    const at = (u: number) => MIDDLE + side * u;

    for (const [p, q] of [
      [
        [0.1, 5.5],
        [1.16, 4.4],
      ],
      [
        [1.16, 4.4],
        [2.3, 3.15],
      ],
      [
        [0.75, 4.95],
        [1.1, 5.35],
      ],
      [
        [0.45, 5.4],
        [0.85, 5],
      ],
      [
        [1.35, 2.2],
        [1.95, 3.7],
      ],
      [
        [1.3, 2.75],
        [2.35, 2.65],
      ],
      [
        [0.3, 3.96],
        [0.3, 4.6],
      ],
      [
        [0.16, 2.2],
        [0.16, 2.9],
      ],
    ] satisfies [Span, Span][])
      line(e, [at(p[0]), p[1]], [at(q[0]), q[1]], thin, w);

    arc(
      e,
      [at(2.12), heart],
      0.75,
      side < 0 ? [-0.2, 0.2] : [0.3, 0.7],
      0.03,
      w
    );
  }

  arc(e, [MIDDLE, SILL - 0.25], 0.95, [0.05, 0.45], 0.03, w);
  arc(e, [MIDDLE, 6.2], 0.68, [0.58, 0.92], 0.03, w);

  // The white grid, then the dark posts between the bays.
  b.use(WHITE, 0x101010);

  for (const y of [2.96, 3.82, 4.68, 5.52, 6.35]) {
    const half = Math.min(HALF, (6.84 - y) / PITCH);

    strip(e, [MIDDLE - half, MIDDLE + half], [y - 0.035, y + 0.035], v + 0.02);
  }

  for (const side of [-1, 1])
    for (const at of [0.4, 2.01]) {
      const u = MIDDLE + side * at;

      strip(e, [u - 0.022, u + 0.022], [SILL, crown(u)], v + 0.02);
    }

  strip(e, [l, r], [SILL, SILL + 0.05], v + 0.02);
  b.use(STEEL);

  for (const at of [-HALF, -1.215, 0, 1.215, HALF]) {
    const u = MIDDLE + at;

    e.block([u - 0.03, u + 0.03], [SILL, crown(u)], v + 0.06, 0, "upright");
  }

  // The white boards round it, up under the roof's edge.
  b.use(WHITE);

  for (const [from, to] of [
    [0, l],
    [r, e.length],
  ])
    e.block(
      [from, to],
      [SILL, crown(l) - (from ? 0.25 : 0.05)],
      0.2,
      0,
      "upright"
    );

  e.band(
    [l, MIDDLE, r].map((u): Span => [u, crown(u)]),
    0.24,
    0.2,
    0
  );
  barge(
    e,
    [
      [-1.74, 2.72],
      [2.62, 7.43],
      [6.85, 2.72],
    ],
    0.2,
    0.42
  );
}

/** Below it: the doors between brick walls, and the canopy over them. */
function entrance(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, ...FRONT);
  const doors: Opening = { u: [1.46, 3.82], y: [-1.36, 1.56] };

  b.use(WHITE);
  e.block([-0.02, e.length + 0.02], [1.98, SILL], 0.12);
  e.glaze(glass, doors, { across: 2, lit: 1, glow: GLOW });
  b.use(STEEL);
  e.surround(doors, 0.08, 0.14);

  for (const u of [1.5, 2.6, 2.68, 3.78])
    e.block([u - 0.035, u + 0.035], doors.y, 0.12, 0, "upright");

  strip(e, doors.u, [-1.36, -1.22], 0.12);
  strip(e, doors.u, [1.42, 1.56], 0.12);
  b.use(WHITE);

  for (const u of [2.42, 2.8]) strip(e, [u, u + 0.1], [-0.02, 0.04], 0.13);

  // Its small sign, cut in a wave.
  b.use(0xa8a8a8);
  flat(
    e,
    [
      [0.66, 0.05],
      [0.8, 0.02],
      [0.95, 0.08],
      [1.08, 0.04],
      [1.08, 0.24],
      [0.95, 0.28],
      [0.8, 0.22],
      [0.66, 0.25],
    ],
    0.05
  );

  // The canopy's weathered beams, and the posts at its front.
  const beam = new Elevation(b, [1.11, -11.2], [-4.33, -11.21]);
  b.use(TIMBER);
  beam.block([-0.06, beam.length + 0.06], [1.93, 2.2], 0.06, -0.16);

  for (const [from, to] of [
    [
      [1.11, -8.8],
      [1.11, -11.2],
    ],
    [
      [-4.33, -11.2],
      [-4.33, -8.9],
    ],
  ] satisfies [Place, Place][]) {
    const side = new Elevation(b, from, to);

    side.block([0, side.length], [1.95, 2.18], 0.05, -0.1);
  }

  for (const [x, z, half, tone] of [
    [0.86, -10.95, 0.12, TIMBER],
    [-4.09, -10.98, 0.12, STEEL],
    [-4.05, -9.5, 0.06, STEEL],
  ]) {
    b.use(tone);
    b.loft(
      [-2, 1.98].map((y): Vec[] => [
        [x - half, y, z - half],
        [x + half, y, z - half],
        [x + half, y, z + half],
        [x - half, y, z + half],
      ]),
      { caps: false }
    );
  }

  // The dark glass under the eaves to each side, behind a slanting strut.
  for (const [from, to, tall] of [
    [[-4.33, -8.79], [-5.3, -8.82], 0],
    [[2.39, -8.64], [1.11, -8.67], 1],
  ] satisfies [Place, Place, number][]) {
    const side = new Elevation(b, from, to);
    const [near, far] = tall ? [side.length, 0] : [0, side.length];

    b.use(DARK);
    flat(
      side,
      [
        [near, 2.2],
        [far, 2.2],
        [far, 2.95],
        [near, 4],
      ],
      0.02
    );
    b.use(WHITE);
    line(side, [near, 2.25], [far, 3], 0.13, 0.05);
    side.block([0, side.length], [2.08, 2.22], 0.06);
  }
}

/** The cloister along the wing: brick piers before a white boarded wall. */
function cloister(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, [2.39, -8.64], [-15.39, -8.76]);
  const back = -1.31;
  const [l, r] = [8.86, 17.42];

  b.use(WHITE);
  strip(e, [l, r], [-2, 1.98], back);
  b.use(JOINT);

  for (let u = l + 0.3; u < r; u += 0.5)
    strip(e, [u, u + 0.03], [-2, 1.98], back + 0.01);

  e.glaze(
    glass,
    { u: [9.6, 10.75], y: [0.3, 1.35] },
    { v: back + 0.08, across: 3, lit: 1, glow: 0x60 }
  );
  b.use(DARK);
  strip(e, [15, 15.85], [-1.4, 0.95], back + 0.03);

  for (const u of [8.95, 11.35, 13.8, 16.3]) {
    b.use(BRICK);
    b.loft(
      [-2, 2].map((y): Vec[] => [
        e.at([u - 0.28, y, 0.02]),
        e.at([u + 0.28, y, 0.02]),
        e.at([u + 0.28, y, -0.54]),
        e.at([u - 0.28, y, -0.54]),
      ]),
      { caps: false }
    );
  }

  b.use(STEEL);
  e.block([7.75, e.length], [1.98, 2.18], 0.1);
}

/** The gables at the west, the south-west and the south. */
function gables(b: ModelBuilder) {
  const west = new Elevation(b, [-15.21, -7.54], [-15.43, 0.79]);

  const westward: Verge = [
    [-0.52, 2.23],
    [4.12, 7.13],
    [8.77, 2.25],
  ];

  boarded(west, westward, 2.74);
  barge(west, westward, 0.2, 0.44);

  // Louvres at its top, and two slots under them.
  const [foot, tip, half] = [5.3, 6.5, 1.14];
  const apex = westward[1][0];

  b.use(DARK);
  flat(
    west,
    [
      [apex - half, foot],
      [apex + half, foot],
      [apex, tip],
    ],
    0.035
  );

  for (const u of [3.62, 3.95]) strip(west, [u, u + 0.12], [4.45, 4.85], 0.035);

  b.use(WHITE);

  for (let y = foot + 0.08; y < tip - 0.12; y += 0.13) {
    const wide = (tip - y - 0.07) * (half / (tip - foot));

    strip(west, [apex - wide, apex + wide], [y, y + 0.075], 0.06);
  }

  west.block([apex - 0.04, apex + 0.04], [foot, tip], 0.1, 0.03, "upright");
  west.block([apex - half - 0.1, apex + half + 0.1], [foot - 0.09, foot], 0.1);
  west.band(
    [
      [apex - half, foot],
      [apex, tip],
      [apex + half, foot],
    ],
    0.08,
    0.1
  );

  // The round window over the altar.
  const altar = new Elevation(b, [-14.27, 3.6], [-8.71, 9.46]);

  const southwest: Verge = [
    [-0.82, 2.2],
    [3.47, 7.18],
    [8.53, 2.26],
  ];

  boarded(altar, southwest, 2.56);
  barge(altar, southwest, 0.2, 0.4);
  const eye: Span = [3.88, 4.95];

  b.use(WHITE);
  altar.disc(...eye, 1.02, 0.07, { sides: 24 });
  b.use(0x3c3c3c, 0x606060);
  altar.disc(...eye, 0.9, 0.08, { sides: 24 });
  b.use(WHITE);

  for (const at of [-0.3, 0.3]) {
    const reach = Math.sqrt(0.81 - at * at);

    strip(
      altar,
      [eye[0] + at - 0.025, eye[0] + at + 0.025],
      [eye[1] - reach, eye[1] + reach],
      0.09
    );
    strip(
      altar,
      [eye[0] - reach, eye[0] + reach],
      [eye[1] + at - 0.025, eye[1] + at + 0.025],
      0.09
    );
  }

  const south = new Elevation(b, [-6.21, 10.67], [2.37, 10.81]);

  const southward: Verge = [
    [-0.47, 2.23],
    [4.22, 7.45],
    [8.57, 2.73],
  ];

  boarded(south, southward, 2.6, [
    { u: [2.12, 3.84], y: [2.9, 5.3] },
    { u: [4.48, 6.04], y: [2.9, 5.3] },
  ]);
  barge(south, southward, 0.2, 0.4);
}

/** The glazed lantern where the roofs meet, and the thin cross on it. */
function lantern(b: ModelBuilder, glass: PaneBuilder) {
  const corners: Place[] = [
    [-0.45, -4.53],
    [-3.07, -4.61],
    [-3.11, -2.13],
    [-0.53, -2.05],
  ];

  corners.forEach((p, i) => {
    const e = new Elevation(b, p, corners[(i + 1) % 4]);
    const panes: Opening = { u: [0.26, e.length - 0.26], y: [6.7, 7.9] };

    e.glaze(glass, panes, { v: 0.08, across: 3, lit: 1, glow: GLOW });
    b.use(WHITE);
    e.skin([-0.03, e.length + 0.03], [5.8, 7.98], 0.1, [panes]);
    strip(e, panes.u, [7.27, 7.33], 0.1);

    const third = (panes.u[1] - panes.u[0]) / 3;

    for (const u of [panes.u[0] + third, panes.u[1] - third])
      strip(e, [u - 0.03, u + 0.03], panes.y, 0.1);
  });

  b.use(METAL);
  b.box([-1.665, 9.4, -2.985], [-1.615, 10.5, -2.935]);
  b.box([-1.78, 10.2, -2.985], [-1.5, 10.25, -2.935]);
}

/** The bellcote on the west gable: a boarded box, a bell and a spirelet. */
function bellcote(b: ModelBuilder) {
  const [x, z] = [-14.14, -3.39];

  /** A square, its sides' middles drawn in by `fold`. */
  const square = (y: number, half: number, fold = 0): Vec[] =>
    [
      [-1, -1],
      [0, -1],
      [1, -1],
      [1, 0],
      [1, 1],
      [0, 1],
      [-1, 1],
      [-1, 0],
    ].map(([m, n]) => {
      const k = m && n ? half : half - fold;

      return [x + m * k, y, z + n * k];
    });

  b.use(WHITE);
  b.loft([square(6.1, 0.48), square(7.34, 0.48)], { caps: true });
  b.use(METAL);
  b.loft([square(7.32, 0.53), square(7.39, 0.53)]);
  b.use(STEEL);
  b.loft(
    [
      [7.4, 0.36],
      [7.55, 0.3],
      [7.82, 0.28],
      [7.92, 0.27],
    ].map(([y, half]) => square(y, half, 0.02)),
    { caps: false }
  );
  b.use(WHITE);

  for (const m of [-1, 1])
    for (const n of [-1, 1])
      b.box(
        [x + m * 0.42 - 0.045, 7.35, z + n * 0.42 - 0.045],
        [x + m * 0.42 + 0.045, 7.95, z + n * 0.42 + 0.045]
      );

  b.use(METAL);
  b.loft([square(7.86, 0.82, 0.03), square(7.96, 0.82, 0.03)]);
  b.use(0xb0b0b0);
  b.loft([square(7.96, 0.81, 0.05), square(9.8, 0.015, 0)], { caps: false });
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  leaded(b, glass);
  entrance(b, glass);
  cloister(b, glass);
  gables(b);
  lantern(b, glass);
  bellcote(b);

  return { solid: b.build(), glass: glass.build() };
}

export const compassionChapel: Civic = {
  id: "compassionChapel",
  name: "Chapel of Our Lady of Compassion",
  osm: 326643170,
  site: [1748175.9, 5423225.5, 44.8],
  create,
};
