import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { bar, framed, oblong, strip } from "./chapelParts";
import { Elevation, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Wellington Central Baptist Church, Boulcott Street: a plastered hall with its
// name in raised letters at the street end and white leadlight windows down its
// side, and on its front a tiled and metal-panelled box, held out over the
// entrance on a round column that forks.
//
// All of that is off KartaView's street photos of 2017 to 2019, taken from down
// the hill, and measured off them against the council's block. Where the windows
// down the hall are is off the council's aerial photos of 2022, and the open
// pyramid of struts on the box's roof is in the block itself.
//
// Guessed: how the doors under the box are divided, as it's too dark there to
// see, how far the canopy over them comes out, and that the four windows
// farther back have leads like the two that can be seen.

const WHITE = 0xc4c4c4;
const SILL = 0x7c7c7c;
const PLINTH = 0x5c5c5c;
const LEAD = 0x8c8c8c;
const INK = 0x505050;
const PLASTER = 0x8e8e8e;
const TILE = 0x4c4c4c;
const PALE = 0xa6a6a6;
const PANEL = 0x9a9a9a;
const BLIND = 0x868686;
const AWNING = 0x646464;
const SEAM = 0x5e5e5e;
const METAL = 0x9c9c9c;
const DARK = 0x3c3c3c;
const STEP = 0x747474;

/** The hall's side, and the box's end and its long face. */
const HALL: [Place, Place] = [
  [8.42, -3.24],
  [-10.87, -11.77],
];

const END: [Place, Place] = [
  [-10.87, -11.74],
  [-13.69, -13.03],
];

const FACE: [Place, Place] = [
  [-13.69, -13.03],
  [-19.4, -0.5],
];

/** The hall's own front, under the box. */
const UNDER: [Place, Place] = [
  [-10.87, -11.74],
  [-16.43, 0.79],
];

/** Any level way will do for a bar's sides. */
const LEVEL: Place = [1, 0];

/** The box's floor, the foot of the band round its top, and its top. */
const FLOOR = 17.04;
const BAND = 20;
const TOP = 20.76;

const flat = (e: Elevation, points: Span[], v: number) =>
  e.face(
    points.map(([u, y]): Vec => [u, y, v]),
    [0, 0, 1]
  );

/** A white window with a smaller pane over a bar, both leaded. */
function leadlight(e: Elevation, l: number, [sill, top]: Span) {
  const wide = 0.95;
  const r = l + wide;
  const bar = top - 0.72;
  const edge = 0.1;
  const thin = 0.012;
  const v = 0.03;

  const hole: Opening = {
    u: [l + edge, r - edge],
    y: [sill + edge, top - edge],
  };

  e.b.use(WHITE);
  e.surround(hole, edge, 0.06);
  e.block([l, r], [sill, sill + edge], 0.06);
  e.block(hole.u, [bar, bar + 0.12], 0.05);
  e.b.use(SILL);
  e.block([l - 0.12, r + 0.12], [sill - 0.13, sill], 0.12);

  e.b.use(LEAD);
  const across = hole.u[1] - hole.u[0];

  for (const t of [0.2, 0.4, 0.6, 0.8]) {
    const u = hole.u[0] + across * t;
    strip(e, [u - thin, u + thin], [hole.y[0], bar], v);
  }

  const rows = Math.round((bar - hole.y[0]) / 0.27);

  for (let i = 1; i < rows; i++) {
    const y = hole.y[0] + ((bar - hole.y[0]) * i) / rows;
    strip(e, hole.u, [y - thin, y + thin], v);
  }

  // The lead that arches over the top pane, and the ones that hold it.
  const foot = bar + 0.12;
  const high = hole.y[1] - foot;

  const arch = [0, 0.18, 0.35, 0.5, 0.65, 0.82, 1].map((t): Span => [
    hole.u[0] + across * t,
    foot + high * (0.42 + 0.4 * Math.sin(Math.PI * Math.max(0, t)) ** 2),
  ]);

  for (let i = 1; i < arch.length; i++) {
    const [p, q] = [arch[i - 1], arch[i]];

    flat(
      e,
      [
        [p[0], p[1] - thin],
        [q[0], q[1] - thin],
        [q[0], q[1] + thin],
        [p[0], p[1] + thin],
      ],
      v
    );
  }

  for (const i of [1, 2, 4, 5])
    strip(e, [arch[i][0] - thin, arch[i][0] + thin], [foot, arch[i][1]], v);
}

function hall(b: ModelBuilder) {
  const e = new Elevation(b, ...HALL);

  for (const l of [1.83, 5.33, 8.73, 12.13]) leadlight(e, l, [15.3, 19.4]);
  leadlight(e, 15.63, [16.4, 19.3]);
  leadlight(e, 19.13, [17.4, 19.3]);

  // A window that's boarded over, between the last two.
  b.use(PLASTER);
  e.block([16.95, 18.85], [16.25, 19.25], 0.04);

  for (const u of [16.95, 18.75])
    e.block([u, u + 0.1], [16.25, 19.25], 0.08, 0.04, "upright");

  for (const y of [16.25, 19.15]) e.block([16.95, 18.85], [y, y + 0.1], 0.08);

  b.use(INK);

  for (const [text, y] of [
    ["WELLINGTON", 20.34],
    ["CENTRAL  BAPTIST", 19.92],
    ["CHURCH", 19.5],
  ] as const)
    e.letters(text, [18.57, y, 0.02], 0.31, {
      weight: 0.2,
      depth: 0.05,
      font: "slab",
    });

  // The window on the stairs, with the flights' edges across it.
  const [l, r] = [19.13, 20.2];
  const [low, high] = [13.05, 15.25];
  b.use(WHITE);
  e.surround({ u: [l, r], y: [low, high] }, 0.05, 0.05);
  e.block([l - 0.05, r + 0.05], [low - 0.08, low], 0.08);
  e.block([(l + r) / 2 - 0.02, (l + r) / 2 + 0.02], [low, high], 0.04);

  for (const y of [high, high - 0.75, high - 1.4]) {
    const down = Math.min(1.15, y - low);
    const to = l + ((r - l) * down) / 1.15;

    flat(
      e,
      [
        [l, y - 0.07],
        [to, y - down],
        [to, y - down + 0.07],
        [l, y],
      ],
      0.05
    );
  }

  b.use(PLINTH);
  e.moulding(
    [13.6, 21.09],
    [
      [0.1, 11.6],
      [0.1, 13.72],
      [0, 13.8],
    ]
  );

  // The pipe down the corner, from its hopper.
  b.use(WHITE);
  e.block([20.74, 20.84], [13.9, 20.1], 0.13, 0.03, "upright");
  e.block([20.66, 20.92], [20, 20.32], 0.2);
}

function box(b: ModelBuilder, glass: PaneBuilder) {
  const end = new Elevation(b, ...END);
  const corner = end.length;

  b.use(TILE);
  strip(end, [0, corner], [19.65, TOP], 0.03);
  strip(end, [2.05, 2.82], [FLOOR, 19.65], 0.03);
  strip(end, [0, 0.12], [FLOOR, 19.65], 0.03);
  b.use(0x424242);

  for (let y = FLOOR + 0.42; y < TOP; y += 0.42)
    strip(
      end,
      y < 19.65 ? [2.05, 2.82] : [0, corner],
      [y - 0.012, y + 0.012],
      0.036
    );

  b.use(PALE);
  strip(end, [0.12, 2.05], [FLOOR, 17.2], 0.05);

  // A window whose blinds are always down.
  const [l, r] = [0.32, 1.85];
  const [low, high] = [17.38, 19.42];
  b.use(BLIND, 0x5c5c5c);
  strip(end, [l, r], [low, high], 0.05);
  b.use(SEAM);
  end.block([1.06, 1.11], [low, high], 0.08, 0.05, "upright");
  end.block([l, r], [18.38, 18.43], 0.08, 0.05);
  b.use(PALE);
  end.surround({ u: [l, r], y: [low, high] }, 0.2, 0.14);
  end.block([l - 0.2, r + 0.2], [low - 0.18, low], 0.17);

  b.use(METAL);
  end.block([2.82, corner + 0.05], [FLOOR, 19.65], 0.09);

  const face = new Elevation(b, ...FACE);
  const bays = [2.9, 5.6, 8.3, 11];

  for (const [l, r, slit] of [
    [0, bays[0], 1.85],
    [bays[3], face.length, 12.3],
  ]) {
    b.use(PANEL);
    strip(face, [l, r], [FLOOR, BAND], 0.04);
    b.use(SEAM);

    for (let y = FLOOR + 0.6; y < BAND - 0.1; y += 0.6)
      strip(face, [l, r], [y - 0.012, y + 0.012], 0.046);

    b.use(DARK, 0x1c1c1c);
    strip(face, [slit, slit + 0.42], [18, 19.4], 0.052);
  }

  b.use(METAL);
  face.block([0, face.length], [BAND, TOP + 0.04], 0.08);
  b.use(SEAM);
  strip(face, [0, face.length], [BAND + 0.37, BAND + 0.39], 0.086);

  for (let i = 0; i < 3; i++) {
    const [l, r] = [bays[i], bays[i + 1]];
    b.use(PALE);
    strip(face, [l, r], [FLOOR, BAND], 0.03);

    framed(face, glass, oblong([l + 0.35, l + 2], [17.42, 19.8]), {
      paint: SEAM,
      wide: 0.06,
      out: 0.1,
      v: 0.07,
      across: 2,
      rise: 1.2,
      glow: 0x9c,
    });

    b.use(PALE);
    face.block([l, r], [FLOOR, 17.3], 0.16);
  }

  for (const u of bays) {
    b.use(METAL);
    face.block([u - 0.07, u + 0.07], [16.86, BAND + 0.1], 0.34);
    b.use(PLINTH);
    face.block([u - 0.14, u + 0.14], [16.55, FLOOR], -0.05, -3);
  }
}

function entrance(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, ...UNDER);
  const ground = 12.4;
  const landing = 13.25;

  // Plastered piers with a moulded foot, and dark glazed doors between them.
  for (const [l, r] of [
    [0, 1],
    [3, 3.5],
    [6.3, 6.8],
    [9.4, 9.9],
  ]) {
    b.use(PLASTER);
    e.block([l, r], [ground, 16.5], 0.2, 0, "upright");
    b.use(SILL);
    e.block([l - 0.04, r + 0.04], [ground, landing + 0.25], 0.26);
  }

  for (const [l, r, across] of [
    [1.15, 2.85, 2],
    [3.6, 6.2, 4],
    [6.9, 9.3, 3],
  ])
    framed(e, glass, oblong([l, r], [landing + 0.05, 15.9]), {
      paint: DARK,
      wide: 0.07,
      out: 0.12,
      v: 0.07,
      across,
      rise: 2.1,
      glow: 0xa8,
    });

  b.use(STEP);
  e.block([1.6, 9.4], [ground - 0.4, landing], 1.3);
  e.block([1.6, 9.4], [ground - 0.4, landing - 0.17], 1.65, 1.3);
  e.block([1.6, 9.4], [ground - 0.4, landing - 0.34], 2, 1.65);

  b.use(PALE);

  for (const u of [2.6, 4.3]) {
    const [near, far] = [e.at([u, 13.85, 2.1]), e.at([u, 14.2, 1.1])];
    bar(b, near, far, 0.022, LEVEL);
    bar(b, e.at([u, 12.5, 2.1]), near, 0.022, LEVEL);
    bar(b, e.at([u, landing, 1.1]), far, 0.022, LEVEL);
  }

  // The column, which goes on up between two struts from its fork.
  const at = (y: number, u = 0.9, v = 1.2) => e.at([u, y, v]);
  b.use(PALE);
  b.cylinder(at(ground - 0.4), at(15.6), 0.18);
  b.cylinder(at(15.6), at(FLOOR), 0.16);
  b.use(PLINTH);
  b.cylinder(at(15.5), at(15.75), 0.21);
  bar(b, at(15.6), at(FLOOR, 0.7, 0.25), 0.08, LEVEL);
  bar(b, at(15.6), at(FLOOR, 1.2, 2.75), 0.08, LEVEL);

  // The canopy curves down towards the street, on its ribs.
  const curve = [0.2, 1.1, 2, 2.9, 3.8].map((v): Span => [
    v,
    16.45 - 0.085 * v ** 2,
  ]);

  b.use(AWNING);

  for (let i = 1; i < curve.length; i++) {
    const [[v, y], [w, z]] = [curve[i - 1], curve[i]];

    for (const [way, off] of [
      [1, 0],
      [-1, -0.04],
    ])
      e.face(
        [
          [5, y + off, v],
          [10.4, y + off, v],
          [10.4, z + off, w],
          [5, z + off, w],
        ],
        [0, way * (w - v), way * (y - z)]
      );
  }

  b.use(METAL);
  e.block([5, 10.4], [15.16, 15.26], 3.84, 3.76);

  for (const u of [5.05, 6.8, 8.6, 10.35])
    for (let i = 1; i < curve.length; i++) {
      const [[v, y], [w, z]] = [curve[i - 1], curve[i]];
      bar(b, e.at([u, y - 0.09, v]), e.at([u, z - 0.09, w]), 0.04, LEVEL);
    }
}

function build() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  hall(b);
  box(b, glass);
  entrance(b, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const centralBaptist: Civic = {
  id: "centralBaptist",
  name: "Wellington Central Baptist Church",
  osm: 305654076,
  site: [1748580.4, 5427796.2, 6.9],
  create: build,
};
