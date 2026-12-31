import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import {
  boarded,
  grounds,
  ledge,
  ribbon,
  SHADE,
  TRIM,
} from "./bowenHospitalParts";
import { Elevation, type Span } from "./elevation";
import { type Corner, lightsIn, panel, ribs, slope } from "./hospitalGrounds";
import { bar, patch } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The small building between Bowen Hospital's car park and Churchill Drive:
// pale boards under a long grey iron roof, hipped at one end and a gable at
// the other, with two little gabled porches on posts and a white pergola
// between them. The ground drops a storey behind it.
//
// Its roof and walls were measured off the council's block and its photos
// from the air (2022), with the holes left in the roof for beams and light.
// The photo from above (2025) has it the same. No photo from the ground came
// to light, nor what it's called.
//
// Guessed: the glass at the back of the porches, the row of windows in the
// shade of the back eave, and what's under the floor behind.

const site: Civic["site"] = [1747984.9, 5430901.9, 84.3];
const hospital = grounds(site);

const WALL = 0xa8a8a8;
const GROOVE = 0x979797;
const ROOF = 0x5c5c5c;
const RIB = 0x4e4e4e;
const BASE = 0x585858;
const FOOT = -4.5;

/** The house from its front wall: how deep it is, and how far its roof goes. */
const LONG = 21.95;
const DEEP = 12.6;
const ENDS: Span = [-0.57, 22.4];
const OUT: Span = [-12.99, 0.39];

/** The ridge: from the hip's top to the gable, and its place and height. */
const RIDGE: Span = [2.64, 22.4];
const MIDDLE = -6.3;
const EAVE = 4.91;
const PEAK = 8.13;

/** How far up a slope is for each metre in from its eave. */
const PITCH = (PEAK - EAVE) / (OUT[1] - MIDDLE);

const PORCHES: readonly Span[] = [
  [4.94, 8.1],
  [13.7, 16.86],
];

/** What the porches stand out to, their eaves and their ridges. */
const PORCH = { out: 2.28, eave: 5.12, peak: 6.4 };

/** The front slope's height, `v` m out from the front wall. */
const front = (v: number) => EAVE + PITCH * (OUT[1] - v);

/** Sets things out from the front wall: along it, and out from it. */
function plan(b: ModelBuilder) {
  const wall = hospital.side(b, [-39.21, 48.94], [-53.43, 65.67]);

  return {
    wall,

    /** Another wall, from its left end to its right from outside. */
    side: (p: Span, q: Span) =>
      new Elevation(b, wall.place(...p), wall.place(...q)),

    /** A roof's corner. */
    at: (u: number, v: number, y: number): Corner => [...wall.place(u, v), y],
  };
}

type Plan = ReturnType<typeof plan>;

/** The long iron roof, hipped at the end nearest the hospital. */
function roof(b: ModelBuilder, { at, side }: Plan) {
  const [hip, gable] = RIDGE;
  const [start, end] = ENDS;
  const [rear, near] = OUT;

  const planes = [
    [
      at(gable, MIDDLE, PEAK),
      at(hip, MIDDLE, PEAK),
      at(start, near, EAVE),
      at(end, near, EAVE),
    ],
    [
      at(hip, MIDDLE, PEAK),
      at(gable, MIDDLE, PEAK),
      at(end, rear, EAVE),
      at(start, rear, EAVE),
    ],
    [at(hip, MIDDLE, PEAK), at(start, rear, EAVE), at(start, near, EAVE)],
  ];

  b.use(ROOF);

  for (const plane of planes) slope(b, plane);

  // Its underside shows round the eaves.
  b.use(0x747474);

  for (const plane of planes) slope(b, plane, { up: false, lift: -0.16 });

  // Ribs run straight down, so the hip cuts some of them short.
  b.use(RIB);

  for (let u = start + 0.6; u < end; u += 0.62) {
    const t = Math.min((u - start) / (hip - start), 1);
    const y = EAVE + (PEAK - EAVE) * t;

    for (const foot of OUT) {
      const top = foot + (MIDDLE - foot) * t;

      slope(
        b,
        [
          at(u - 0.025, top, y),
          at(u + 0.025, top, y),
          at(u + 0.025, foot, EAVE),
          at(u - 0.025, foot, EAVE),
        ],
        { lift: 0.025 }
      );
    }
  }

  for (let v = rear + 0.6; v < near; v += 0.62) {
    const t = 1 - Math.abs(v - MIDDLE) / (near - MIDDLE);
    const [u, y] = [start + (hip - start) * t, EAVE + (PEAK - EAVE) * t];

    slope(
      b,
      [
        at(u, v - 0.025, y),
        at(u, v + 0.025, y),
        at(start, v + 0.025, EAVE),
        at(start, v - 0.025, EAVE),
      ],
      { lift: 0.025 }
    );
  }

  // Caps along the ridge and the hips.
  b.use(0x6c6c6c);

  slope(
    b,
    [
      at(hip, MIDDLE - 0.13, PEAK),
      at(gable, MIDDLE - 0.13, PEAK),
      at(gable, MIDDLE + 0.13, PEAK),
      at(hip, MIDDLE + 0.13, PEAK),
    ],
    { lift: 0.06 }
  );

  for (const foot of OUT)
    slope(
      b,
      [
        at(start - 0.05, foot, EAVE),
        at(start + 0.15, foot, EAVE),
        at(hip + 0.1, MIDDLE, PEAK),
        at(hip - 0.1, MIDDLE, PEAK),
      ],
      { lift: 0.06 }
    );

  // The edges, and the boards up the gable.
  for (const [p, q] of [
    [
      [start, near],
      [end, near],
    ],
    [
      [end, rear],
      [start, rear],
    ],
    [
      [start, rear],
      [start, near],
    ],
  ] as const) {
    const edge = side(p, q);
    b.use(TRIM);
    bar(edge, [0, edge.length], [EAVE - 0.18, EAVE + 0.03], 0.05, -0.14);
  }

  const gableEnd = side([end, near], [end, rear]);
  const half = gableEnd.length / 2;
  b.use(0x8c8c8c);

  gableEnd.band(
    [
      [0, EAVE - 0.2],
      [half, PEAK - 0.2],
      [gableEnd.length, EAVE - 0.2],
    ],
    0.24,
    0.05,
    -0.1
  );
}

/** Holes in the roof with white beams across, and the windows in its back. */
function holes(b: ModelBuilder, { at }: Plan) {
  const sheet = (corners: readonly Corner[], lift: number, hex: number) => {
    b.use(hex);
    slope(b, corners, { lift });
  };

  const rear = (v: number) => EAVE + PITCH * (v - OUT[0]);

  // Over the back, where the eave's open.
  for (const l of [4.45, 15.75]) {
    const r = l + 1.8;

    const strip = ([p, q]: Span, [v, w]: Span, lift: number, hex: number) =>
      sheet(
        [
          at(p, v, rear(v)),
          at(q, v, rear(v)),
          at(q, w, rear(w)),
          at(p, w, rear(w)),
        ],
        lift,
        hex
      );

    strip([l, r], [-12.6, -10.55], 0.035, SHADE);

    for (const u of [l, l + 0.87, r - 0.08])
      strip([u, u + 0.08], [-12.6, -10.55], 0.07, TRIM);

    for (const v of [-12.62, -11.7, -10.62])
      strip([l, r], [v, v + 0.08], 0.07, TRIM);
  }

  // Low on the hipped end.
  const hip = (y: number) =>
    ENDS[0] + ((y - EAVE) / (PEAK - EAVE)) * (RIDGE[0] - ENDS[0]);

  const patchOn = (
    [v, w]: Span,
    [low, high]: Span,
    lift: number,
    hex: number
  ) =>
    sheet(
      [
        at(hip(low), v, low),
        at(hip(low), w, low),
        at(hip(high), w, high),
        at(hip(high), v, high),
      ],
      lift,
      hex
    );

  patchOn([-8.1, -5.7], [5.8, 6.8], 0.035, SHADE);

  for (const v of [-8.1, -7.4, -6.6, -5.78])
    patchOn([v, v + 0.08], [5.8, 6.8], 0.07, TRIM);

  for (const y of [5.8, 6.75]) patchOn([-8.1, -5.7], [y, y + 0.06], 0.07, TRIM);

  // Between the porches the eave's cut back round a pergola.
  sheet(
    [
      at(8.15, 0.36, front(0.36)),
      at(13.65, 0.36, front(0.36)),
      at(12.3, -1.75, front(-1.75)),
      at(9.5, -1.75, front(-1.75)),
    ],
    0.035,
    SHADE
  );

  for (const [i, u] of [
    8.35, 9.3, 9.95, 10.6, 11.25, 11.9, 12.55, 13.4,
  ].entries()) {
    const top = i === 0 || i === 7 ? 0.1 : i === 1 || i === 6 ? -1.4 : -1.75;

    sheet(
      [
        at(u - 0.05, 0.4, front(0.4)),
        at(u + 0.05, 0.4, front(0.4)),
        at(u + 0.05, top, front(top)),
        at(u - 0.05, top, front(top)),
      ],
      0.08,
      TRIM
    );
  }

  for (const [p, q] of [
    [
      [8.1, 0.36],
      [9.5, -1.75],
    ],
    [
      [9.5, -1.75],
      [12.3, -1.75],
    ],
    [
      [12.3, -1.75],
      [13.7, 0.36],
    ],
  ] as const)
    sheet(
      [
        at(p[0], p[1], front(p[1])),
        at(q[0], q[1], front(q[1])),
        at(q[0], q[1] - 0.14, front(q[1] - 0.14)),
        at(p[0], p[1] - 0.14, front(p[1] - 0.14)),
      ],
      0.09,
      TRIM
    );

  // Eight windows and two white domes over the rooms at the back.
  const window = (u: number, y: number, hex: number, [wide, tall]: Span) => {
    const v = OUT[0] + (y - EAVE) / PITCH;

    sheet(
      [
        at(u - wide, v, rear(v)),
        at(u + wide, v, rear(v)),
        at(u + wide, v + tall, rear(v + tall)),
        at(u - wide, v + tall, rear(v + tall)),
      ],
      hex === SHADE ? 0.08 : 0.055,
      hex
    );
  };

  for (const [u, y] of [
    [7.4, 7.6],
    [8.6, 7.6],
    [10.3, 7.6],
    [11.6, 7.6],
    [13.3, 7.6],
    [14.4, 7.6],
    [10.3, 7.05],
    [11.6, 7.05],
  ]) {
    window(LONG - u, y, 0x8c8c8c, [0.4, 0.86]);
    window(LONG - u, y + 0.05, SHADE, [0.3, 0.62]);
  }

  for (const u of [7.3, 14.3]) window(LONG - u, 7.1, TRIM, [0.32, 0.6]);
}

/** A little gable on two posts, over the way in. */
function porch(
  b: ModelBuilder,
  glass: PaneBuilder,
  { wall, at, side }: Plan,
  [l, r]: Span
) {
  const { out, eave, peak } = PORCH;
  const middle = (l + r) / 2;
  const meets = OUT[1] - (peak - EAVE) / PITCH;

  for (const [u, v] of [
    [l, -0.05],
    [r, -0.05],
  ]) {
    const plane = [
      at(middle, out, peak),
      at(middle, meets, peak),
      at(u, v, eave),
      at(u, out, eave),
    ];

    b.use(ROOF);
    slope(b, plane, { lift: 0.02 });
    b.use(0x8c8c8c);
    slope(b, plane, { up: false, lift: -0.1 });
    const [foot, top] = [at(u, out, eave), at(middle, out, peak)];

    if (u === l) ribs(b, [plane[1], top, foot, plane[2]], 0.6, RIB);
    else ribs(b, [top, plane[1], plane[2], foot], 0.6, RIB);
  }

  // White boards up its face, and a post under each foot.
  const face = side([l, out], [r, out]);
  const wide = r - l;
  b.use(TRIM);

  face.band(
    [
      [-0.06, eave - 0.2],
      [wide / 2, peak - 0.2],
      [wide + 0.06, eave - 0.2],
    ],
    0.24,
    0.05,
    -0.05
  );

  for (const u of [l + 0.2, r - 0.35]) {
    wall.block([u, u + 0.15], [1.4, eave], out - 0.1, out - 0.25, "upright");
    const beam = side([u, 0], [u, out]);
    const other = side([u + 0.15, out], [u + 0.15, 0]);

    for (const s of [beam, other])
      patch(s, [0, s.length], [eave - 0.22, eave], 0);
  }

  lightsIn(wall, glass, [l + 0.5, r - 0.5], [2.75, 4.7], {
    paint: TRIM,
    across: 3,
    bars: [0.8],
    v: 0.12,
    lit: 0.9,
    glow: 0x70,
    seed: l,
  });
}

/** The four walls, pale over a dark base where the ground falls away. */
function walls(b: ModelBuilder, glass: PaneBuilder, { wall, side }: Plan) {
  const board = { every: 0.9, hex: WALL, gap: GROOVE, v: 0 };
  const top = front(0) - 0.1;

  boarded(wall, [0, LONG], [1, top], board);

  for (const [i, l] of [17.9, 19.3].entries())
    lightsIn(wall, glass, [l, l + 0.7], [4, 4.75], {
      paint: TRIM,
      v: 0.08,
      seed: i + 2,
    });

  // The gable end towards the road, with a deep opening in its middle.
  const gable = side([LONG, 0], [LONG, -DEEP]);
  b.use(WALL);

  gable.shape(
    [
      [0, 3.05],
      [DEEP, 3.05],
      [DEEP, top],
      [DEEP / 2, front(MIDDLE) - 0.14],
      [0, top],
    ],
    0
  );

  b.use(GROOVE);

  for (let u = 0.9; u < DEEP; u += 0.9)
    patch(
      gable,
      [u - 0.02, u + 0.02],
      [3.05, front(-Math.min(u, DEEP - u)) - 0.16],
      0.012
    );

  panel(gable, [0, DEEP], [FOOT, 3.05], BASE, -0.02);
  panel(gable, [5.55, 8.25], [0, 4.5], SHADE, 0.02);
  ledge(gable, [5.4, 8.4], [5.55, 5.72], [0, 0.35], TRIM);

  for (const u of [5.45, 8.2])
    ledge(gable, [u, u + 0.14], [0.4, 5.55], [0, 0.3], TRIM);

  for (const l of [6.9, 7.38])
    lightsIn(gable, glass, [l, l + 0.36], [6.1, 6.75], {
      paint: TRIM,
      v: 0.08,
      seed: 7,
    });

  for (const l of [4, 9.3])
    lightsIn(gable, glass, [l, l + 0.4], [4.35, 5.2], {
      paint: 0xb4b4b4,
      wide: 0.14,
      v: 0.08,
      seed: l,
    });

  const rear = side([LONG, -DEEP], [0, -DEEP]);
  boarded(rear, [0, LONG], [3.3, top], board);
  panel(rear, [0, LONG], [FOOT, 3.3], BASE, -0.35);
  b.use(0x6c6c6c);
  bar(rear, [0, LONG], [3.22, 3.3], 0.02, -0.4);

  for (const u of [
    [1.4, 3.8],
    [6.7, 9],
    [10, 12.4],
    [13.2, 15.4],
  ] as const)
    ribbon(rear, glass, u, [4.1, 4.8], { v: 0.08, seed: u[0] });

  for (const u of [0.1, 4.7, 9.6, 16.2, 21.5]) {
    b.use(u === 4.7 || u === 16.2 ? TRIM : BASE);
    rear.block([u, u + 0.16], [FOOT, EAVE], 0.1, -0.05, "upright");
  }

  // Rungs hold the white gutter clear of the back eave.
  const gutter = side([ENDS[1], OUT[0] - 0.3], [ENDS[0], OUT[0] - 0.3]);
  ledge(
    gutter,
    [0, gutter.length],
    [EAVE - 0.1, EAVE + 0.04],
    [-0.12, 0],
    TRIM
  );
  b.use(TRIM);

  for (let u = 0.4; u < gutter.length; u += 1.15)
    bar(gutter, [u, u + 0.07], [EAVE - 0.05, EAVE + 0.03], -0.1, -0.34);

  const end = side([0, -DEEP], [0, 0]);
  boarded(end, [0, DEEP], [3.05, top], board);
  panel(end, [0, DEEP], [FOOT, 3.05], BASE, -0.02);

  for (const l of [2.2, 8.6])
    lightsIn(end, glass, [l, l + 1.4], [3.9, 4.75], {
      paint: TRIM,
      across: 2,
      v: 0.08,
      seed: l,
    });
}

export const bowenLodge: Civic = {
  id: "bowen-lodge",
  name: "Bowen Hospital, building by the car park",
  osm: 768962573,
  site,
  instead: "building",
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const set = plan(b);

    roof(b, set);
    holes(b, set);
    walls(b, glass, set);

    for (const span of PORCHES) porch(b, glass, set, span);

    return { solid: b.build(), glass: glass.build() };
  },
};
