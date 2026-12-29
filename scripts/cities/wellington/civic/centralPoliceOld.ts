import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, bar, patch, post, sheet } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The old Central Police Station of 1917, whose front still stands with an
// office tower behind it. The front is from three photos by Tom Ackroyd
// (Wikimedia Commons, 2023), one of them square on, which gave where
// everything on it is; its width and height are from the council's aerial
// photos of 2022. Guessed: how far things stand out, and the glass canopy's
// slope. The council's block has the right end lower and further back than the
// left, where the photos show them alike, so that end is built out to match. Its
// slab of a canopy is left out for the real one, which runs on past the station
// in the aerial photo of 2025.

const PLASTER = 0x828282;
const PALE = 0x9a9a9a;
const JOINT = 0x686868;
const DARK = 0x3c3c3c;
const IRON = 0x404040;
const STEEL = 0x8e8e8e;

/** The middle stands this much in front of the two ends. */
const FORWARD = 0.61;

const LENGTH = 32.3;
const CENTRE: Span = [6.2, 26.35];

const FLOORS: readonly Span[] = [
  [9.1, 11.1],
  [13.05, 14.6],
];

const COLUMNS = [7.1, 10.8, 14.35, 17.9, 21.5, 24.95];

const arch = (u: number, half = 0.64, y: Span = [0.7, 3.95]): Opening => ({
  u: around(u, half),
  y,
  rise: half,
});

/** Lines cut across blocks of stone, stopping at the openings. */
function joints(
  wall: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  every: number,
  v: number,
  holes: readonly Opening[]
) {
  wall.b.use(JOINT);

  for (let y = low; y < high; y += every) {
    let from = l;

    const cuts = holes
      .filter(({ y: [sill, top] }) => sill < y + 0.05 && top + 0.1 > y)
      .toSorted((p, q) => p.u[0] - q.u[0]);

    for (const [a, c] of [...cuts.map(({ u }) => u), [r, r] as const]) {
      if (a - from > 0.05) patch(wall, [from, a], [y, y + 0.045], v);
      from = c;
    }
  }
}

/** The wedges of stone round an arch. */
function wedges(wall: Elevation, hole: Opening, v: number, long = 0.6) {
  const [l, r] = hole.u;
  const [middle, radius] = [(l + r) / 2, (r - l) / 2];
  const spring = hole.y[1] - radius;

  for (const turn of [-1.4, -1, -0.6, -0.2, 0.2, 0.6, 1, 1.4]) {
    const [x, y] = [Math.sin(turn), Math.cos(turn)];
    const [near, far] = [radius + 0.02, radius + long];

    sheet(
      wall,
      [
        [middle + x * near - y * 0.022, spring + y * near + x * 0.022],
        [middle + x * near + y * 0.022, spring + y * near - x * 0.022],
        [middle + x * far + y * 0.022, spring + y * far - x * 0.022],
        [middle + x * far - y * 0.022, spring + y * far + x * 0.022],
      ],
      v
    );
  }
}

/** Union flags in stone with swags under them, on a ledge's brackets. */
function flags(
  wall: Elevation,
  middles: readonly number[],
  [l, r]: Span,
  v: number
) {
  const { b } = wall;

  b.use(PALE);
  wall.block([l, r], [12.78, 12.96], v + 0.42, v);

  const legs = [l + 0.2, ...(middles.length > 1 ? [(l + r) / 2] : []), r - 0.2];

  for (const u of legs) {
    wall.block(around(u, 0.13), [12.35, 12.78], v + 0.32, v);
    wall.block(around(u, 0.11), [11, 12.35], v + 0.16, v);
  }

  wall.block([l + 0.02, r - 0.02], [11.9, 12.12], v + 0.2, v);

  for (const u of middles) {
    b.use(PALE);
    wall.block(around(u, 0.42), [11.38, 12.44], v + 0.12, v);
    b.use(JOINT);

    for (const [x, y] of [
      [0, 1],
      [1, 0],
      [0.62, 0.78],
      [0.62, -0.78],
    ])
      sheet(
        wall,
        [
          [u - x * 0.36 - y * 0.03, 11.91 - y * 0.45 + x * 0.03],
          [u - x * 0.36 + y * 0.03, 11.91 - y * 0.45 - x * 0.03],
          [u + x * 0.36 + y * 0.03, 11.91 + y * 0.45 - x * 0.03],
          [u + x * 0.36 - y * 0.03, 11.91 + y * 0.45 + x * 0.03],
        ],
        v + 0.21
      );
  }
}

/** A round boss in a shouldered frame, under a ledge on brackets. */
function boss(wall: Elevation, u: number, v: number) {
  const { b } = wall;

  b.use(PALE);
  wall.block(around(u, 0.9), [12.78, 12.96], v + 0.42, v);

  for (const side of [-1, 1]) {
    wall.block(around(u + side * 0.7, 0.12), [12.3, 12.78], v + 0.32, v);
    wall.block(around(u + side * 0.72, 0.24), [12.12, 12.32], v + 0.24, v);
    wall.block(
      around(u + side * 0.68, 0.13),
      [9, 12.12],
      v + 0.1,
      v,
      "upright"
    );
    wall.block(
      around(u + side * 0.62, 0.1),
      [12.96, 14.85],
      v + 0.1,
      v,
      "upright"
    );
  }

  wall.block(around(u, 0.6), [11.12, 12.6], v + 0.08, v);
  wall.disc(u, 12.02, 0.62, v + 0.2, { sides: 12, back: v });
  b.use(JOINT);
  wall.disc(u, 12.02, 0.46, v + 0.21, { sides: 12 });
  b.use(PALE);
  wall.disc(u, 12.02, 0.32, v + 0.28, { sides: 8, back: v + 0.2 });
  wall.block(around(u, 0.72), [14.72, 14.95], v + 0.12, v);
  wall.block(around(u, 0.26), [14.95, 15.22], v + 0.14, v);
}

/** The plain lines that run along the top, each part's a little lower. */
function crown(
  wall: Elevation,
  span: Span,
  v: number,
  back: number,
  drop: number
) {
  const { b } = wall;

  b.use(PALE);
  wall.moulding(span, [
    [back, 15.3 - drop],
    [v + 0.16, 15.3 - drop],
    [v + 0.3, 15.56 - drop],
    [v + 0.3, 15.68 - drop],
    [back, 15.78 - drop],
  ]);
  wall.moulding(span, [
    [back, 16.56 - drop],
    [v + 0.14, 16.62 - drop],
    [v + 0.34, 16.78 - drop],
    [v + 0.34, 16.9 - drop],
    [back, 17 - drop],
  ]);
  wall.block(span, [17.28 - drop, 17.42 - drop], v + 0.14, back);
  wall.block(span, [20.08 - drop, 20.26 - drop], v + 0.18, back);
  wall.block(span, [20.84, 21.06], v + 0.12, v - 0.5);

  b.use(JOINT);
  patch(wall, span, [16.97 - drop, 17.02 - drop], v + 0.03);
  patch(wall, span, [20.02 - drop, 20.08 - drop], v + 0.03);
}

function build() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const wall = new Elevation(b, [-20.4, 0.8], [9.1, 13.95]);

  const shop: Opening = { u: [18.1, 21.35], y: [-0.7, 3.65], rise: 1.6 };

  const parts = [
    {
      span: [0, CENTRE[0]] as const,
      v: 0.14,
      back: 0,
      bays: [2.1, 4.6],
      lower: [2.1, 4.6],
      arches: [arch(2.2), arch(4.75)],
      drop: 0.38,
    },
    {
      span: CENTRE,
      v: FORWARD + 0.14,
      back: 0,
      bays: [9.15, 12.65, 15.55, 16.72, 19.62, 23.05],
      lower: [9.05, 12.6, 16.15, 19.6, 23.1],
      arches: [
        arch(9.1, 0.76, [-0.6, 3.95]),
        arch(12.62),
        arch(16.18),
        shop,
        arch(23.1),
      ],
      drop: 0,
    },
    {
      span: [CENTRE[1], LENGTH] as const,
      v: 0.36,
      back: -0.3,
      bays: [27.45, 30],
      lower: [27.45, 30],
      arches: [arch(27.42), arch(29.95)],
      drop: 0.38,
    },
  ];

  for (const { span, v, back, bays, lower, arches, drop } of parts) {
    const middle = span === CENTRE;

    const upper = bays.flatMap((u) =>
      FLOORS.map((y): Opening => ({
        u: around(u, middle && Math.abs(u - 16.15) > 1 ? 0.5 : 0.43),
        y,
      }))
    );

    const low = lower.map((u): Opening => ({
      u: around(u, 0.62),
      y: [5.75, 7.3],
    }));

    b.use(PLASTER);
    wall.skin(span, [-1.4, 21], v, [...arches, ...low, ...upper], v - 0.18);

    for (const [u, side] of [
      [span[0], -1],
      [span[1], 1],
    ])
      wall.face(
        [
          [u, -1.4, back],
          [u, -1.4, v],
          [u, 21, v],
          [u, 21, back],
        ],
        [side, 0, 0]
      );

    // The top of the wall is seen from the towers round it.
    wall.face(
      [
        [span[0], 21, back - 0.4],
        [span[1], 21, back - 0.4],
        [span[1], 21, v],
        [span[0], 21, v],
      ],
      [0, 1, 0]
    );

    for (const hole of [...low, ...upper])
      wall.glaze(glass, hole, { v: v - 0.14, across: 2, rise: 0.52, lit: 0.5 });

    for (const hole of arches)
      wall.glaze(glass, hole, {
        v: v - 0.14,
        across: hole === shop ? 4 : 2,
        rise: hole === shop ? 2.55 : 0,
        from: hole === shop ? -0.55 : hole.y[0],
        lit: 0.9,
        glow: 0xa0,
      });

    joints(wall, span, [0.2, 4.6], 0.5, v + 0.012, arches);
    joints(wall, span, [5.1, 8.1], 0.5, v + 0.012, low);
    b.use(JOINT);
    arches.forEach((hole) => wedges(wall, hole, v + 0.02));

    b.use(PALE);
    bar(wall, span, [-1.4, 0.12], v + 0.08, back);
    bar(wall, span, [4.62, 4.82], v + 0.16, back);
    crown(wall, span, v, back, drop);

    // Joints in the plain band at the top.
    b.use(JOINT);

    for (let u = span[0] + 2.4; u < span[1] - 1; u += 2.4)
      patch(wall, around(u, 0.015), [17.42 - drop, 20 - drop], v + 0.012);

    if (middle) continue;

    b.use(PALE);
    wall.moulding(span, [
      [back, 7.98],
      [v + 0.1, 8.02],
      [v + 0.26, 8.24],
      [v + 0.26, 8.36],
      [back, 8.44],
    ]);

    for (const u of bays) {
      flags(wall, [u], around(u, 0.88), v);
      b.use(PALE);
      wall.block(around(u, 0.72), [8.9, 9.08], v + 0.2, v);
      wall.block(around(u, 0.5), [8.55, 8.9], v + 0.1, v);
    }
  }

  // The middle's ledge, on great brackets, and what stands on it.
  const v = FORWARD + 0.14;
  const [l, r] = [6, 26.5];

  b.use(PALE);
  wall.moulding(
    [l, r],
    [
      [v - 0.3, 8.14],
      [v + 0.9, 8.14],
      [v + 1.02, 8.3],
      [v + 1.02, 8.52],
      [v + 1.12, 8.58],
      [v + 1.12, 8.7],
      [v - 0.3, 8.7],
    ],
    true
  );

  for (const u of COLUMNS) {
    b.use(PALE);
    wall.moulding(
      around(u, 0.76),
      [
        [v, 7.36],
        [v + 0.76, 7.46],
        [v + 0.76, 7.62],
        [v + 0.86, 7.7],
        [v + 0.94, 8.5],
        [v, 8.5],
      ],
      true
    );
    wall.disc(u, 8.22, 0.17, v + 1.07, { sides: 10, back: v + 0.9 });
    wall.block(around(u, 0.62), [8.7, 9.42], v + 0.98, v);
  }

  const at = v + 0.5;

  COLUMNS.forEach((u, i) => {
    b.use(PALE);

    if (i === 0 || i === COLUMNS.length - 1) {
      wall.block(around(u, 0.52), [9.42, 9.62], v + 0.92, v);
      wall.block(around(u, 0.44), [9.62, 14.35], v + 0.82, v);
      wall.block(around(u, 0.52), [14.35, 14.95], v + 0.9, v);
    } else {
      const steps = [-1, -0.7, 0, 0.7, 1];

      post(wall, [u, at], [9.42, 9.62], 0.54, steps);

      // It draws in as it goes up.
      const round = steps.map((t): Span => [t, Math.sqrt(1 - t * t)]);

      for (let k = 1; k < round.length; k++) {
        const [[p, q], [s, t]] = [round[k - 1], round[k]];

        wall.face(
          [
            [u + p * 0.44, 9.62, at + q * 0.44],
            [u + s * 0.44, 9.62, at + t * 0.44],
            [u + s * 0.37, 14.3, at + t * 0.37],
            [u + p * 0.37, 14.3, at + q * 0.37],
          ],
          [(p + s) / 2, 0, (q + t) / 2]
        );
      }

      post(wall, [u, at], [14.3, 14.42], 0.44, steps);
      post(wall, [u, at], [14.42, 14.95], 0.45, steps);
      b.use(JOINT);
      wall.row(around(u, 0.3), [14.5, 14.9], at + 0.46, 0.15, 0.05);
    }

    b.use(PALE);
    wall.block(around(u, 0.64), [14.95, 15.3], v + 1.02, v);
  });

  // What the columns hold up, and the building's name on it.
  wall.block([l + 0.35, r - 0.35], [15.3, 15.72], v + 1.02, v);
  b.use(PLASTER);
  wall.block([l + 0.45, r - 0.45], [15.72, 16.5], v + 0.92, v);
  b.use(PALE);
  wall.row([l + 0.45, r - 0.45], [16.5, 16.62], v + 1, 0.4, 0.2);
  wall.moulding(
    [l + 0.3, r - 0.3],
    [
      [v, 16.5],
      [v + 0.98, 16.5],
      [v + 0.98, 16.62],
      [v + 1.2, 16.74],
      [v + 1.2, 16.9],
      [v, 17.05],
    ],
    true
  );
  b.use(0xaaaaaa);
  wall.letters("CENTRAL POLICE STATION", [16.2, 15.88, v + 0.93], 0.5, {
    weight: 0.13,
    depth: 0.06,
  });

  for (const u of [9.15, 12.65, 19.62, 23.05]) boss(wall, u, v);

  flags(wall, [15.55, 16.75], [14.85, 17.42], v);

  // Iron rails between the columns' feet.
  for (let i = 1; i < COLUMNS.length; i++) {
    const [p, q] = [COLUMNS[i - 1] + 0.64, COLUMNS[i] - 0.64];
    const out = v + 0.9;

    b.use(IRON);
    bar(wall, [p, q], [9.36, 9.42], out, out - 0.05);
    patch(wall, [p, q], [9.2, 9.23], out);
    patch(wall, [p, q], [8.8, 8.84], out);

    const n = 5;

    for (let k = 0; k <= n; k++) {
      const u = p + ((q - p) * k) / n;

      patch(wall, around(u, 0.025), [8.7, 9.4], out);

      if (k === n) break;

      const next = u + (q - p) / n;

      for (const [a, c] of [
        [u, next],
        [next, u],
      ])
        sheet(
          wall,
          [
            [a - 0.015, 8.84],
            [a + 0.015, 8.84],
            [c + 0.015, 9.2],
            [c - 0.015, 9.2],
          ],
          out - 0.01
        );
    }
  }

  doors(b, wall, v);
  canopy(b, wall);

  return { solid: b.build(), glass: glass.build() };
}

/** The carving over the old door and the shop's arch. */
function doors(b: ModelBuilder, wall: Elevation, v: number) {
  b.use(DARK);
  wall.block(around(9.1, 0.05), [-0.6, 3.1], v - 0.04, v - 0.12, "upright");
  wall.block(around(9.1, 0.76), [3.05, 3.2], v - 0.04, v - 0.12);
  wall.block([18.1, 21.35], [2.02, 2.22], v - 0.02, v - 0.12);
  b.use(PALE);

  for (const [u, half] of [
    [9.1, 1.36],
    [19.72, 2.1],
  ])
    for (const side of [-1, 1]) {
      const [near, far] = [u + side * half, u + side * (half + 0.3)];

      wall.moulding(
        [Math.min(near, far), Math.max(near, far)],
        [
          [v, 3.2],
          [v + 0.2, 3.3],
          [v + 0.28, 3.9],
          [v + 0.6, 4.35],
          [v + 0.6, 4.62],
          [v, 4.62],
        ],
        true
      );
    }

  wall.block(around(19.72, 0.2), [3.6, 4.4], v + 0.34, v);
  wall.block(around(19.72, 2.5), [4.55, 4.75], v + 0.7, v);
  wall.disc(9.1, 4.28, 0.24, v + 0.3, { sides: 8, back: v });

  for (const side of [-1, 1])
    wall.shape(
      [
        [9.1 + side * 0.2, 4.1],
        [9.1 + side * 1.2, 4.35],
        [9.1 + side * 1.2, 4.55],
        [9.1 + side * 0.2, 4.52],
      ],
      v + 0.2,
      v
    );
}

/** The canopy all along the front: steel ribs that curve up from the wall. */
function canopy(b: ModelBuilder, wall: Elevation) {
  const [l, r] = [-0.4, 52.3];

  const line: Span[] = [
    [0.9, 4.7],
    [2.4, 4.9],
    [3.3, 5.46],
  ];

  b.use(STEEL);
  bar(wall, [l, r], [5.4, 5.52], 3.36, 3.26);
  bar(wall, [l, r], [4.68, 4.78], 1.02, 0.92);
  bar(wall, [l, r], [4.77, 4.84], 1.74, 1.66);
  bar(wall, [l, r], [4.87, 4.94], 2.44, 2.36);

  const n = 38;

  for (let k = 0; k <= n; k++) {
    const u = l + ((r - l) * k) / n;

    for (let i = 1; i < line.length; i++) {
      const [[p, y], [q, z]] = [line[i - 1], line[i]];

      for (const side of [-1, 1])
        wall.face(
          [
            [u + side * 0.03, y - 0.05, p],
            [u + side * 0.03, z - 0.05, q],
            [u + side * 0.03, z + 0.05, q],
            [u + side * 0.03, y + 0.05, p],
          ],
          [side, 0, 0]
        );

      for (const facing of [-1, 1])
        wall.face(
          [
            [u - 0.03, y + facing * 0.05, p],
            [u + 0.03, y + facing * 0.05, p],
            [u + 0.03, z + facing * 0.05, q],
            [u - 0.03, z + facing * 0.05, q],
          ],
          [0, facing, 0]
        );
    }
  }

  // The scrolled brackets under it.
  b.use(PALE);

  for (const u of [
    0.35, 3.45, 5.95, 10.95, 14.4, 17.4, 24.95, 26.05, 28.7, 31.7,
  ]) {
    const near = u > CENTRE[0] && u < CENTRE[1] ? FORWARD : 0;

    wall.moulding(
      around(u, 0.15),
      [
        [near + 0.14, 3.75],
        [near + 0.34, 3.9],
        [near + 0.4, 4.35],
        [near + 0.62, 4.66],
        [near + 0.14, 4.66],
      ],
      true
    );
  }
}

export const centralPoliceOld: Civic = {
  id: "centralPoliceOld",
  name: "Former Wellington Central Police Station",
  osm: -15429452,
  site: [1748777.5, 5428355.7, 2.1],
  // The canopy, and the wall under it that the model stands in front of.
  gone: [
    {
      outline: [
        [-22.17, -0.14],
        [-14.55, 3.28],
        [-14.72, 3.66],
        [3.67, 11.89],
        [3.63, 12],
        [29.64, 23.64],
        [28.18, 26.91],
        [-23.85, 3.62],
      ],
      high: 6.2,
    },
  ],
  create: build,
};
