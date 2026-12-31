import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { course } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, patch } from "./officeFronts";
import { railing } from "./orientalParts";
import { flat, type Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { bent, windows, wrap } from "./terraceParts";
import type { Civic } from "./types";

// Braemar at 32 The Terrace: flats of 1924 by Crichton, McKay and Haughton,
// rendered and painted the orange of a flower pot, with round bays at every
// corner under eaves that swing out to follow them. The walls and the eaves
// are modelled here, over the council's roof.
//
// Off the photo on Heritage New Zealand's list, from the corner by St
// Andrew's. The windows of the north side and the back, and all the heights,
// are off the council's photos of 2022, which show it the same colour.
//
// Guessed: the side to the south, which no photo shows and is left plain. The
// foot of the walls is a little taller than in life, as the ground's drawn
// lower here.

const WALL = 0x747474;
const EAVE = 0x454545;
const SOFFIT = 0x565656;
const SILL = 0x4c4c4c;
const IRON = 0x484848;
const ROOF = 0x8a8a8a;
const PALE = 0xb0b0b0;

const [SOUTH_EAST, NORTH_EAST, NORTH_WEST, SOUTH_WEST]: Place[] = [
  [2.78, 7.02],
  [4.68, -3.88],
  [-18.2, -7.7],
  [-20, 3.38],
];

const FOOT = -2.5;
const TOP = 16.1;

/** The sill and the head of the windows on each floor over the ground. */
const FLOORS: Span[] = [
  [13.9, 15.5],
  [10.9, 12.55],
  [7.9, 9.55],
  [5, 6.65],
];

const GROUND: Span = [1.8, 3.4];

/** Where the round bays start, over the pavement. */
const BAY = 4.4;

const stacked = (columns: Span[], rows: Span[]) =>
  columns.flatMap((u) => rows.map((y): Opening => ({ u, y })));

/** Shares of the way round a bay: its windows' edges, and the middle one's. */
const ROUND = [0, 0.07, 0.24, 0.35, 0.5, 0.65, 0.76, 0.93, 1];

const LIGHTS: Span[] = [
  [1, 2],
  [3, 5],
  [6, 7],
];

/** A bay's line on plan, `deep` m out at its middle. */
function round(e: Elevation, [l, r]: Span, deep = 0.95): Place[] {
  const half = (r - l) / 2;
  const radius = (half ** 2 + deep ** 2) / (2 * deep);
  const reach = Math.asin(half / radius);

  return ROUND.map((t) => {
    const angle = (t * 2 - 1) * reach;

    return e.place(
      l + half + Math.sin(angle) * radius,
      Math.cos(angle) * radius - radius + deep
    );
  });
}

function bay(b: ModelBuilder, glass: PaneBuilder, line: Place[]) {
  let foot = BAY;

  for (const [sill, top] of FLOORS.toReversed()) {
    b.use(WALL);
    wrap(b, line, [foot, sill]);

    for (const [from, to] of [
      [0, 1],
      [2, 3],
      [5, 6],
      [7, 8],
    ])
      wrap(b, line.slice(from, to + 1), [sill, top]);

    for (const [from, to] of LIGHTS) {
      const part = line.slice(from, to + 1);
      bent(b, glass, part, [sill, top], { rows: 2, off: -0.08 });
      b.use(SILL);
      course(
        b,
        part,
        [
          [0.02, sill - 0.14],
          [0.09, sill - 0.1],
          [0.09, sill],
          [-0.08, sill],
        ],
        { caps: false }
      );
    }

    // A thin shelf between one floor and the next.
    if (top < 14)
      course(
        b,
        line,
        [
          [0, top + 0.4],
          [0.14, top + 0.5],
          [0, top + 0.62],
        ],
        { caps: false }
      );

    foot = top;
  }

  b.use(WALL);
  wrap(b, line, [foot, TOP]);
  b.use(SILL);
  flat(b, line, BAY - 0.2, false);
  course(b, line, [
    [0, BAY - 0.2],
    [0.14, BAY - 0.1],
    [0.18, BAY + 0.06],
    [0, BAY + 0.12],
  ]);
}

/** The street's side: a bay at each end, and one window between. */
function street(e: Elevation, glass: PaneBuilder) {
  const { b } = e;

  const holes = [
    ...stacked([[4.65, 5.75]], FLOORS),
    ...stacked(
      [
        [3.25, 3.75],
        [5.1, 6.35],
        [8, 9.75],
      ],
      [GROUND]
    ),
  ];

  const door: Opening = { u: [0.65, 1.8], y: [-0.6, 3.4] };
  b.use(WALL);
  e.skin([0, e.length], [FOOT, BAY], 0, [...holes, door], -0.1);
  e.skin([3.6, 7.1], [BAY, TOP], 0, holes, -0.1);
  windows(e, glass, holes, { across: 2, rows: 2, sill: SILL, out: 0.09 });
  windows(e, glass, [door], { across: 2, rows: 2, lit: 1 });

  // Its name, on a dark plate at the corner.
  b.use(EAVE);
  e.block([9.95, 10.85], [2, 3.1], 0.05);
  b.use(0x969696);
  e.letters("32", [10.4, 2.75, 0.055], 0.2, { flat: true, depth: 0.01 });
  e.letters("BRAEMAR", [10.4, 2.43, 0.055], 0.13, { flat: true, depth: 0.01 });
}

/** The side to the church: two bays, and a stack of open porches between. */
function church(e: Elevation, glass: PaneBuilder) {
  const { b } = e;

  const holes = [
    ...stacked(
      [
        [2.15, 2.75],
        [10.2, 11.2],
        [15.3, 16.6],
      ],
      FLOORS
    ),
    ...stacked(
      [
        [2.15, 2.75],
        [6.3, 7.8],
        [12.7, 13.5],
        [15.3, 16.6],
        [19.4, 20.9],
      ],
      [GROUND]
    ),
    ...FLOORS.map(([sill]): Opening => ({
      u: [9.35, 9.62],
      y: [sill + 0.35, sill + 0.9],
    })),
  ];

  const porches = stacked(
    [[11.95, 13.45]],
    FLOORS.map(([sill, top]): Span => [sill - 0.2, top])
  );

  b.use(WALL);
  e.skin([0, e.length], [FOOT, BAY], 0, holes, -0.1);

  for (const u of [
    [0, 4.9],
    [9, 11.8],
    [13.6, 18.4],
    [22, e.length],
  ] satisfies Span[])
    e.skin(u, [BAY, TOP], 0, holes, -0.1);

  e.skin([11.8, 13.6], [BAY, TOP], 0, porches, -1);
  windows(e, glass, holes, { across: 2, rows: 2, sill: SILL, out: 0.09 });

  for (const { u, y } of porches) {
    b.use(0x4a4a4a, 0x141414);
    patch(e, u, y, -1);
    b.use(IRON);
    railing(e, u, [y[0], y[0] + 0.75], -0.1, { every: 0.22 });
  }

  // The way in, under a pale hood on two cheeks.
  b.use(0x464646, 0x505050);
  patch(e, [9.75, 11.35], [-0.9, 2.5], 0.02);
  b.use(PALE);

  for (const u of [
    [9.45, 9.75],
    [11.35, 11.65],
  ] satisfies Span[])
    e.block(u, [-1.6, 2.55], 0.55);

  e.moulding(
    [8.95, 12.35],
    [
      [0, 2.55],
      [0.95, 2.6],
      [1.05, 2.68],
      [1.05, 2.86],
      [0, 2.95],
    ]
  );
}

/** The ends of the rafters, along under the eaves. */
function rafters(b: ModelBuilder, line: readonly Place[], every: number) {
  let left = every / 2;

  for (let i = 1; i < line.length; i++) {
    const e = new Elevation(b, line[i - 1], line[i]);
    let u = left;

    for (; u < e.length; u += every)
      e.moulding(around(u, 0.06), [
        [0, 15.85],
        [0.88, 16.06],
        [0.88, 16.2],
      ]);

    left = u - e.length;
  }
}

export const braemar: Civic = {
  id: "braemar",
  name: "Braemar",
  osm: 256795627,
  site: [1748664.7, 5428625.3, 14.5],
  gone: [
    {
      outline: [
        [3.6, 8.2],
        [6.3, -4.8],
        [-15.5, -9.2],
        [-18.8, -9],
        [-21, 3.9],
      ],
      high: 16.2,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const east = new Elevation(b, SOUTH_EAST, NORTH_EAST);
    const north = new Elevation(b, NORTH_EAST, NORTH_WEST);
    const west = new Elevation(b, NORTH_WEST, SOUTH_WEST);

    const bays = {
      south: round(east, [0.1, 3.6]),
      corner: round(east, [7.1, 10.75]),
      near: round(north, [4.9, 9]),
      far: round(north, [18.4, 22]),
    };

    street(east, glass);
    church(north, glass);

    for (const line of Object.values(bays)) bay(b, glass, line);

    const back = [
      ...stacked(
        [
          [1.6, 2.1],
          [5.5, 6.6],
          [8.5, 9.8],
        ],
        FLOORS
      ),
      ...stacked(
        [
          [1.6, 2.1],
          [5.3, 6.9],
        ],
        [GROUND]
      ),
    ];

    b.use(WALL);
    patch(west, [0, west.length], [FOOT, TOP], 0);
    windows(west, glass, back, {
      v: 0.07,
      across: 2,
      rows: 2,
      sill: SILL,
      out: 0.12,
    });
    b.use(WALL);
    wrap(b, [SOUTH_WEST, SOUTH_EAST], [FOOT, TOP]);

    // The eaves, all the way round, and the terrace they edge.
    const line = [
      SOUTH_EAST,
      ...bays.south.slice(1),
      ...bays.corner,
      NORTH_EAST,
      ...bays.near,
      ...bays.far,
      NORTH_WEST,
    ];

    b.use(EAVE);
    rafters(b, line, 0.82);
    b.use(SOFFIT);
    course(b, line, [
      [0, 16.1],
      [0.95, 16.22],
    ]);
    b.use(EAVE);
    course(b, line, [
      [0.95, 16.22],
      [1.02, 16.28],
      [1.02, 16.45],
      [0.8, 16.52],
    ]);
    b.use(ROOF);
    course(b, line, [
      [0.8, 16.52],
      [-0.2, 16.62],
    ]);
    course(
      b,
      [NORTH_WEST, SOUTH_WEST, SOUTH_EAST],
      [
        [0, 16.1],
        [0.12, 16.2],
        [0.12, 16.6],
        [-0.2, 16.62],
      ]
    );
    flat(b, [SOUTH_EAST, NORTH_EAST, NORTH_WEST, SOUTH_WEST], 16.6);

    for (const bend of Object.values(bays)) flat(b, bend, 16.6);

    // A low wall round the terrace, with a rail where it swings out.
    b.use(WALL);

    for (const [e, u] of [
      [east, [3.7, 7]],
      [north, [0.05, 4.8]],
      [north, [9.1, 18.3]],
    ] satisfies [Elevation, Span][])
      e.block(u, [16.6, 17.25], -0.05, -0.25);

    b.use(IRON);

    for (const bend of Object.values(bays))
      for (const y of [16.95, 17.25]) wrap(b, bend, [y, y + 0.05], -0.1);

    return { solid: b.build(), glass: glass.build() };
  },
};
