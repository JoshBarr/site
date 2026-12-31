import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, bar, ends, patch, rim, sheet } from "./officeFronts";
import { flat, type Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";
import { mullions, shopRow, strip } from "./willisParts";

// The Ballingers Building of 1903 on Victoria Street, and what went up round
// Chews Lane behind it: the grey piered building on the lane's corner, the red
// brick offices on Willis Street with an old iron verandah, and the white
// apartment tower that bridges the lane.
//
// The council's 2022 model has their outlines and roofs, but fills the lane in
// under the tower, so that's opened up here. Floors, piers, arches and bays
// were measured off the council's photos (2022). The old front, its glass top
// storey and the piers are from photos by its architects (2009) and by its
// developer; the brick offices, the verandah and the bridge from the lane are
// from the developer's too, and the lane from one on Wikimedia Commons by Tom
// Ackroyd (2020).
//
// Guessed: the ground floor of the old front, which was boarded up in the
// photos, the shop windows under the iron verandah, and the backs of the
// flats' balconies. The tower's north half is on the block across the lane.

const WHITE = 0xc0c0c0;
const LEDGE = 0xcccccc;
const GROOVE = 0x8c8c8c;
const TOWER = 0xc2c2c2;
const STONE = 0x808080;
const PIER = 0xb0b0b0;
const PAINTED = 0x464646;
const BRICK = 0x6c6c6c;
const COURSE = 0x606060;
const IRON = 0x464646;
const STEEL = 0x505050;
const LAMP = 0x808080;

const VICTORIA = -0.6;
const WILLIS = 0.3;

/** Six pairs of arched windows a floor, with wider piers after two and four. */
const PAIRS = [0.75, 3.33, 6.12, 8.7, 11.49, 14.07].map((u) => u + 0.02);

/** The old front's rows of windows: each sill, head, and if it's hooded. */
const ROWS: { y: Span; hooded: boolean }[] = [
  { y: [8.15, 10.35], hooded: true },
  { y: [11.95, 14.05], hooded: false },
  { y: [15.3, 17.35], hooded: false },
  { y: [18.4, 20.4], hooded: true },
];

function oldFront(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, [26.3, 27.6], [33, 12.4]);
  const { length } = e;

  const windows = PAIRS.flatMap((u) =>
    [u, u + 1.27].map((l): Span => [l, l + 0.72])
  );

  const holes = ROWS.flatMap(({ y }) =>
    windows.map((u): Opening => ({ u, y }))
  );

  b.use(WHITE);
  e.skin([0, length], [6.9, 22.1], 0.3, holes, 0.06);
  ends(e, [0, length], [6.9, 27.1], 0.3);

  for (const [i, hole] of holes.entries()) {
    const [[l, r], [, top]] = [hole.u, hole.y];
    e.glaze(glass, hole, { v: 0.1, across: 1, rise: 1.1, lit: 0.16, seed: i });

    // The wall in the corners over each round head.
    b.use(WHITE);

    for (const [side, way] of [
      [l, 1],
      [r, -1],
    ])
      sheet(
        e,
        [
          [side, top],
          [side, top - 0.36],
          [side + way * 0.06, top - 0.16],
          [side + way * 0.17, top - 0.05],
          [side + way * 0.36, top],
        ],
        0.29
      );
  }

  // Capitals from pier to pier, where the arches spring from.
  const gaps = [0, ...windows.flatMap(([, r]) => [r])].map((l, i): Span => [
    l,
    i < windows.length ? windows[i][0] : length,
  ]);

  for (const { y, hooded } of ROWS) {
    b.use(LEDGE);

    for (const u of gaps) {
      bar(e, u, [y[1] - 0.46, y[1] - 0.28], 0.4, 0.3);
      patch(e, u, [y[0], y[0] + 0.22], 0.33);
    }

    if (!hooded) {
      for (const u of windows) {
        const middle = (u[0] + u[1]) / 2;
        rim(e, arc(middle, y[1] - 0.36, 0.38), 0.12, 0.34);
      }

      continue;
    }

    // One great arch over each pair, with the curls between left out.
    for (const u of PAIRS) {
      b.use(LEDGE);
      rim(e, arc(u + 1, y[1] - 0.36, 1.12), 0.14, 0.38);
      b.use(GROOVE);
      rim(e, arc(u + 1, y[1] - 0.36, 1.02), 0.1, 0.34);
    }
  }

  // The ledge over each floor steps out over the two wide piers.
  b.use(LEDGE);

  for (const y of [7, 11.35, 14.75, 17.95]) {
    e.moulding(
      [-0.05, length + 0.05],
      [
        [0.3, y - 0.22],
        [0.72, y],
        [0.72, y + 0.12],
        [0.3, y + 0.24],
      ]
    );

    for (const u of [5.72, 11.08])
      e.block(around(u, 0.55), [y - 0.26, y + 0.14], 0.92, 0.3);
  }

  // The cornice and its parapet, and the glass storey over them.
  e.moulding(
    [-0.12, length + 0.12],
    [
      [0.3, 21.75],
      [0.46, 22],
      [1.05, 22.4],
      [1.05, 22.6],
      [0.5, 22.72],
      [0.5, 23.55],
      [0.6, 23.6],
      [0.6, 23.75],
      [0, 23.75],
    ]
  );

  for (const u of [0.35, 5.72, 11.08, length - 0.35])
    e.block(around(u, 0.4), [22.72, 23.95], 0.66, 0.4);

  strip(e, glass, [0.5, length - 0.3], [23.75, 26.75], {
    v: 0.12,
    panes: 9,
    rooms: 3,
    rise: 0.75,
    seed: 41,
  });
  b.use(LEDGE);
  e.block([0, 0.5], [23.75, 26.75], 0.24, 0, "upright");
  e.block([length - 0.3, length], [23.75, 26.75], 0.24, 0, "upright");
  e.block([-0.1, length + 0.1], [26.75, 27.14], 0.55, -0.2);
  b.use(STEEL);

  for (const u of [5.72, 11.08])
    e.face(
      [
        [u - 0.09, 23.75, 0.45],
        [u + 0.09, 23.75, 0.45],
        [u + 0.09, 26.75, 0.2],
        [u - 0.09, 26.75, 0.2],
      ],
      [0, 0, 1]
    );

  street(b, glass);
}

/** The old front's foot, under a sloping iron roof. */
function street(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, [26.4, 28.2], [34, 11.6]);
  const { length } = e;
  b.use(PAINTED);
  patch(e, [0, length], [VICTORIA - 0.8, 4.54], 0.03);
  bar(e, [0, length], [4.4, 4.9], 0.05, -0.5);

  shopRow(
    e,
    glass,
    [
      [1.2, 5],
      [12.6, 17.2],
    ],
    [VICTORIA + 0.4, 2.9],
    { seed: 71 }
  );

  // The way in to the car park behind.
  b.use(0x3a3a3a);
  patch(e, [6, 11.6], [VICTORIA - 0.6, 3], 0.05);
  b.use(STONE);

  for (const u of [5.8, 11.8])
    e.block(around(u, 0.2), [VICTORIA - 0.6, 3.2], 0.14, 0, "upright");

  const [near, far] = [-0.2, 2.5];
  b.use(0x585858);
  e.face(
    [
      [0, 6.5, near],
      [length, 6.5, near],
      [length, 4.35, far],
      [0, 4.35, far],
    ],
    [0, 1, 1]
  );
  b.use(0x4c4c4c);
  e.face(
    [
      [0, 6.35, near],
      [length, 6.35, near],
      [length, 4.2, far],
      [0, 4.2, far],
    ],
    [0, -1, -1]
  );

  for (let u = 0.6; u < length; u += 0.9)
    e.face(
      [
        [u, 6.52, near],
        [u + 0.09, 6.52, near],
        [u + 0.09, 4.37, far],
        [u, 4.37, far],
      ],
      [0, 1, 1]
    );

  b.use(PIER);
  bar(e, [0, length], [4.05, 4.42], far + 0.05, far - 0.05);
  b.use(LAMP, 0xffffff);

  for (const u of [3, 8.8, 14.8]) patch(e, around(u, 0.5), [3.35, 3.45], 0.12);
}

/** Half a circle, left to right. */
const arc = (u: number, y: number, radius: number): Span[] =>
  Array.from({ length: 9 }, (_, i): Span => {
    const angle = Math.PI * (1 - i / 8);

    return [u + Math.cos(angle) * radius, y + Math.sin(angle) * radius];
  });

/** The piered building's floors: each row of windows. */
const FLOORS = [27.6, 23.9, 20.2, 16.5, 12.85, 9.2].map((y): Span => [
  y - 2.05,
  y,
]);

/** One side of the piered building: steel windows, grey walls, pale piers. */
function piered(
  e: Elevation,
  glass: PaneBuilder,
  {
    piers,
    bay,
    extra,
    seed,
  }: {
    piers: readonly number[];
    bay: number;
    extra: readonly Span[];
    seed: number;
  }
) {
  const { b, length } = e;

  const windows = [
    ...piers.map((u): Span => [u + 0.3, u + bay - 0.3]),
    ...extra,
  ];

  // The piers hide the ends of the walls between the floors.
  const from = piers[0];
  b.use(STONE);
  patch(e, [0, length], [FLOORS[0][1], 29.4], 0.16);

  FLOORS.forEach(([low], i) =>
    bar(e, [0, length], [FLOORS[i + 1]?.[1] ?? 6.3, low], 0.16, 0.04)
  );

  for (const [l, r] of [
    [0, from],
    [piers[piers.length - 1] + bay, length],
  ])
    if (r - l > 0.5)
      e.skin(
        [l, r],
        [6.3, 29.4],
        0.17,
        FLOORS.flatMap((y) =>
          extra
            .filter((u) => u[0] > l && u[1] < r)
            .map((u): Opening => ({ u, y }))
        ),
        0.04
      );

  FLOORS.forEach((y, i) =>
    windows.forEach((u, j) =>
      strip(e, glass, u, y, {
        v: 0.08,
        panes: j < piers.length ? 3 : 1,
        rooms: 1,
        rise: 0.68,
        lit: i === 5 ? 0.7 : 0.24,
        seed: seed + i * 13 + j,
      })
    )
  );
  b.use(PIER);

  for (const u of [...piers, piers[piers.length - 1] + bay]) {
    e.block(around(u, 0.29), [6.5, 28.6], 0.46, 0.16);
    patch(e, around(u, 0.24), [28.6, 28.85], 0.3);
  }

  // Short fins up the middle of the first floor's windows.
  for (const u of piers)
    e.block(around(u + bay / 2, 0.09), [6.6, 10.1], 0.34, 0.08, "upright");

  // The band over the dark base, on brackets.
  b.use(0x949494);
  e.block([0, length], [5.45, 6.35], 0.42, 0);
  e.row([0.1, length - 0.1], [5.05, 5.45], 0.36, 1.2, 0.14, 0.02);
  b.use(PIER);
  e.block([-0.05, length + 0.05], [29.05, 29.42], 0.3, 0);
}

/** Its foot: flat-arched windows, and doors in pale frames. */
function base(
  e: Elevation,
  glass: PaneBuilder,
  windows: readonly number[],
  doors: readonly number[],
  seed: number
) {
  const { b, length } = e;

  const holes = windows.map((u): Opening => ({
    u: around(u, 0.72),
    y: [VICTORIA + 1.5, 3.65],
    rise: 0.24,
  }));

  b.use(PAINTED);
  e.skin([0, length], [VICTORIA - 0.8, 5.45], 0.14, holes, 0.02);
  holes.forEach((hole, i) =>
    e.glaze(glass, hole, {
      v: 0.06,
      across: 2,
      rise: 0.8,
      lit: 0.8,
      seed: seed + i,
    })
  );

  for (const u of doors) {
    b.use(PIER);
    e.block(around(u, 0.75), [VICTORIA - 0.5, 2.65], 0.24, 0.1, "upright");
    e.block(around(u, 0.92), [2.65, 3.15], 0.42, 0.1);
    b.use(0x8a8a8a);
    patch(e, around(u, 0.52), [VICTORIA - 0.4, 2.3], 0.25);
  }
}

/** The brick offices: strips of glass between bands, all glass at the corner. */
function brick(
  e: Elevation,
  glass: PaneBuilder,
  { corner, strips, seed }: { corner: Span; strips: Span; seed: number }
) {
  const { b, length } = e;
  const [l, r] = strips;

  strip(e, glass, corner, [9.4, 25.4], {
    v: 0.08,
    panes: 3,
    rooms: 1,
    rise: 1.53,
    lit: 1,
    glow: 0x40,
    seed,
  });
  b.use(BRICK);
  patch(e, [0, length], [25.4, 27.4], 0.2);
  patch(e, [0, length], [7.6, 9.4], 0.2);

  if (corner[0] === 0) patch(e, [r, length], [9.4, 25.4], 0.2);

  for (let i = 0; i < 6; i++) {
    const high = 25.4 - 3 * i;

    strip(e, glass, strips, [high - 1.05, high], {
      v: 0.08,
      panes: Math.max(2, Math.round((r - l) / 1.8)),
      rooms: Math.max(1, Math.round((r - l) / 5.5)),
      seed: seed + i * 7,
      lit: 0.45,
    });
    b.use(PIER);
    bar(e, strips, [high - 1.18, high - 1.02], 0.26, 0.08);

    if (i === 5) continue;

    b.use(BRICK);
    bar(e, strips, [high - 3, high - 1.18], 0.2, 0.05);
  }
}

/** The iron verandah on Willis Street: posts, brackets and a lace railing. */
function verandah(b: ModelBuilder) {
  const e = new Elevation(b, [-16.95, -28.6], [-28.1, -2.7]);
  const { length } = e;
  b.use(IRON);
  bar(e, [0, length], [3.62, 4.02], 0.03, -0.1);
  bar(e, [0, length], [4.5, 4.62], 0.08, -0.1);
  patch(e, [0, length], [4, 4.52], 0.02);
  bar(e, [0, length], [5.42, 5.5], 0.05, -0.03);

  const posts = 9;
  const step = (length - 0.4) / (posts - 1);
  b.sides = 5;

  for (let i = 0; i < posts; i++) {
    const u = 0.2 + step * i;
    b.use(IRON);
    b.cylinder(e.at([u, WILLIS - 0.6, -0.15]), e.at([u, 3.7, -0.15]), 0.08);
    e.block(around(u, 0.14), [WILLIS - 0.6, 1.1], 0, -0.3, "upright");
    e.block(around(u, 0.07), [4.6, 5.66], 0.06, -0.06);

    // Its curling brackets, as a curved sheet each side.
    for (const side of [-1, 1]) {
      if (i + side < 0 || i + side >= posts) continue;

      for (const facing of [1, -1])
        e.face(
          [
            [u, 3.65, -0.06],
            [u, 2.75, -0.06],
            [u + side * 0.16, 3.2, -0.06],
            [u + side * 0.5, 3.52, -0.06],
            [u + side * 1.05, 3.65, -0.06],
          ],
          [0, 0, facing]
        );
    }
  }

  // The railing's lace: crossed bars in every bay.
  for (let i = 0; i + 1 < posts * 2 - 1; i++) {
    const [l, r] = [0.2 + (step / 2) * i, 0.2 + (step / 2) * (i + 1)];

    for (const [p, q] of [
      [l, r],
      [r, l],
    ])
      e.face(
        [
          [p, 4.64, 0],
          [p + 0.06, 4.64, 0],
          [q + 0.06, 5.42, 0],
          [q, 5.42, 0],
        ],
        [0, 0, 1]
      );
  }

  b.sides = 8;
  b.use(LAMP, 0xffffff);

  for (let i = 0; i < posts - 1; i++)
    e.block(around(0.2 + step * (i + 0.5), 0.3), [3.94, 3.98], -1.4, -1.55);
}

/** Up one side of the flats: white floors and uprights over glass. */
function flats(e: Elevation, glass: PaneBuilder, bays: number, seed: number) {
  const { b, length } = e;
  const wide = length / bays;

  for (let floor = 0; floor < 12; floor++) {
    const foot = 28.6 + 3.2 * floor;
    b.use(TOWER);
    bar(e, [0, length], [foot - (floor ? 0 : 0.35), foot + 1.12], 0.55, 0);

    strip(
      e,
      glass,
      [0, length],
      [foot + 1.12, foot + (floor < 11 ? 3.2 : 2.2)],
      {
        v: 0.1,
        panes: bays * 2,
        rooms: bays,
        lit: 0.4,
        glow: 0x84,
        seed: seed + floor * 31,
      }
    );

    // Every other bay is a balcony, with rails along its edge.
    b.use(TOWER);

    for (let i = (floor + seed) % 2; i < bays; i += 2)
      patch(
        e,
        [i * wide + 0.2, (i + 1) * wide - 0.2],
        [foot + 1.4, foot + 1.52],
        0.5
      );
  }

  for (let i = 0; i <= bays; i++)
    e.block(
      [Math.max(0, i * wide - 0.2), Math.min(length, i * wide + 0.2)],
      [28.6, 64.2],
      0.48,
      0.05,
      "upright"
    );

  b.use(TOWER);
  bar(e, [0, length], [64, 65.4], 0.5, 0);
}

/** The lane where it goes under the tower. */
function lane(b: ModelBuilder, glass: PaneBuilder) {
  const [p, q]: Place[] = [
    [9.37, -16.06],
    [-8.06, -24.62],
  ];

  const [r, s]: Place[] = [
    [-6.23, -28.23],
    [11.21, -20.64],
  ];

  const near = new Elevation(b, p, q);
  const far = new Elevation(b, r, s);
  const SOFFIT = 19.6;

  b.use(BRICK);
  patch(near, [0, near.length], [VICTORIA - 0.6, SOFFIT], 0);
  b.use(COURSE);

  for (const y of [4.4, 7.5, 10.6, 13.7, 16.8])
    bar(near, [0, near.length], [y, y + 0.16], 0.05, 0);

  shopRow(
    near,
    glass,
    [
      [2, 5],
      [7, 10],
      [12.5, 16],
    ],
    [0.7, 3],
    { seed: 151 }
  );
  strip(far, glass, [0, far.length], [4.6, SOFFIT], {
    v: 0.06,
    panes: 10,
    rooms: 5,
    rise: 1.55,
    seed: 161,
    glow: 0x50,
  });
  shopRow(
    far,
    glass,
    [
      [0.3, 6],
      [6.6, 12.6],
      [13, 18.6],
    ],
    [0.1, 3.4],
    { seed: 171 }
  );
  b.use(STEEL);
  patch(far, [0, far.length], [3.4, 4.6], 0.04);
  patch(far, [0, far.length], [VICTORIA - 0.6, 0.12], 0.04);

  // The bridge: a boarded soffit, and white walls with one window a floor.
  b.use(0x747474);
  flat(b, [p, q, r, s], SOFFIT, false);

  for (const e of [new Elevation(b, p, s), new Elevation(b, r, q)]) {
    b.use(TOWER);
    patch(e, [0, e.length], [SOFFIT, 28.7], 0);

    for (const y of [20.4, 24])
      strip(e, glass, [0.6, e.length - 0.6], [y, y + 1.9], {
        v: 0.07,
        panes: 3,
        rooms: 1,
        lit: 0.7,
        seed: y,
      });
  }
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  oldFront(b, glass);

  const victoria = new Elevation(b, [31, 11.3], [37.5, -3.1]);
  const chews = new Elevation(b, [37.5, -3.1], [15.2, -13.2]);
  piered(victoria, glass, {
    piers: [3.7, 6.12, 8.54, 10.96, 13.38],
    bay: 2.42,
    extra: [[1.95, 2.65]],
    seed: 11,
  });
  piered(chews, glass, {
    piers: [0.1, 2.52, 4.94, 7.36, 9.78, 12.2, 14.62, 17.04],
    bay: 2.42,
    extra: [[20.8, 22.4]],
    seed: 23,
  });
  base(victoria, glass, [4.9, 7.3, 9.75, 12.15, 14.6], [2.4], 31);
  base(chews, glass, [1.6, 6.6, 8.9, 13.6, 18.4, 22.5], [4.1, 11.2, 16], 37);

  // Lamps on long arms over the lane.
  for (const u of [3, 9, 15, 21]) {
    b.use(STEEL);
    b.sides = 5;
    b.cylinder(chews.at([u, 5, 0.1]), chews.at([u + 0.3, 5.4, 2.1]), 0.05);
    b.use(LAMP, 0xffffff);
    chews.block(around(u + 0.3, 0.14), [5.3, 5.4], 2.5, 2.05);
  }

  b.sides = 8;

  const willis = new Elevation(b, [-14.1, -27.4], [-25.8, -1.3]);
  const { length } = willis;
  brick(willis, glass, { corner: [0, 4.5], strips: [4.5, 26.7], seed: 51 });
  brick(new Elevation(b, [-8.06, -24.62], [-14.1, -27.4]), glass, {
    corner: [3, 6.65],
    strips: [0, 3],
    seed: 61,
  });

  // The first floor's wide openings, over the verandah.
  const openings: Span[] = [
    [1.6, 5.4],
    [7, 11.4],
    [13, 18],
    [19.6, 26],
  ];

  b.use(BRICK);
  willis.skin(
    [0, length],
    [4.5, 7.6],
    0.2,
    openings.map((u): Opening => ({ u, y: [4.9, 7.1] })),
    0.02
  );

  openings.forEach((u, i) =>
    strip(willis, glass, u, [4.9, 7.1], {
      v: 0.07,
      panes: Math.round((u[1] - u[0]) / 1.6),
      rooms: 1,
      seed: 81 + i,
      lit: 0.6,
    })
  );
  b.use(BRICK);
  patch(willis, [0, length], [WILLIS - 0.8, 4.5], 0.03);
  shopRow(
    willis,
    glass,
    [
      [1.7, 6.6],
      [7.6, 13],
      [14, 19.4],
      [20.4, 27],
    ],
    [WILLIS + 0.35, 3.3],
    { v: 0.07, seed: 91 }
  );

  const corner = new Elevation(b, [-8.06, -24.62], [-14.1, -27.4]);
  b.use(BRICK);
  patch(corner, [0, corner.length], [WILLIS - 0.9, 7.6], 0.03);
  strip(corner, glass, [3.6, 5.6], [5, 7], { v: 0.09, panes: 2, seed: 97 });

  // Its lane's name on banners by the corner.
  for (const u of [1, 2.7]) {
    b.use(STEEL);
    corner.block(around(u, 0.03), [4.6, 4.66], 1, 0);
    b.use(PIER);
    corner.block(around(u, 0.02), [2.2, 4.6], 0.95, 0.15);
  }

  verandah(b);

  const side = new Elevation(b, [-25.9, -1.3], [-20.8, 1.1]);
  b.use(BRICK);
  patch(side, [0, side.length], [9.4, 27.4], 0.03);

  const west: Place[] = [
    [3.7, -47.6],
    [-6.23, -28.23],
    [-12.8, -15.2],
    [-16.2, -7.3],
    [-21.3, 6.8],
  ];

  const east: Place[] = [
    [-5.2, 13.5],
    [1.4, 1.9],
    [4.8, -5],
    [8.2, -13.1],
    [14.1, -27.7],
    [18.3, -38.8],
  ];

  for (const [line, bays] of [
    [west, [5, 3, 2, 3]],
    [east, [3, 2, 2, 3, 2]],
  ] as const)
    bays.forEach((n, i) =>
      flats(new Elevation(b, line[i], line[i + 1]), glass, n, 200 + i * 9)
    );

  // Joints in the tower's blank end.
  const blank = new Elevation(b, [-21.3, 6.8], [-5.2, 13.5]);
  b.use(0x949494);
  mullions(blank, [0, blank.length], [28.8, 65.3], 5, 0.03, 0.05);

  for (let y = 31.8; y < 65; y += 3.2)
    patch(blank, [0, blank.length], [y, y + 0.05], 0.03);

  lane(b, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const ballingers: Civic = {
  id: "ballingers",
  name: "Ballingers Building",
  osm: 288585417,
  site: [1748714.7, 5427784.9, 2],
  gone: [
    // The tower's walls across the lane, at Victoria Street's end and Willis's.
    {
      outline: [
        [9, -15.9],
        [10.9, -21],
        [11.7, -20.8],
        [9.8, -15.8],
      ],
      high: 66,
    },
    {
      outline: [
        [-6.7, -28.6],
        [-5.8, -28.2],
        [-7.6, -24.3],
        [-8.5, -24.7],
      ],
      high: 27.5,
    },
  ],
  create,
};
