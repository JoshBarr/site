import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import { rod } from "./majesticCentre";
import { flat, type Place } from "./plan";
import { around } from "./reserveBank";
import { PaneBuilder, straight } from "./shapes";
import type { Civic } from "./types";

// The Rankine Brown Building, Victoria University's library. The council's block
// has its shape, but for the glass stair that hangs off its side over the road,
// which they have as solid down to the ground: that's left out, and made here.
// So are the dark concrete ledges round every floor of the tower, the fins
// between its windows, the heavy pale parapet, and the fascia, eaves and
// louvres round the wider floors under it.
//
// The floors are measured off the council's pictures. The rest is off
// photos on Wikimedia Commons of January and July 2026, from the north and from
// the south-west.
//
// Guessed: how far the ledges stand out, how low the stair hangs, its flights
// inside, how it's lit, and that the tower's north-west side is like its other
// long one.

const LEDGE = 0x5c5c5c;
const FIN = 0x848484;
const PARAPET = 0x8c8c8c;
const CONCRETE = 0x7c7c7c;
const EAVE = 0x5c5c5c;
const LOUVRE = 0x424242;
const BAND = 0x949494;
const BRICK = 0x646464;
const STEEL = 0x4a4a4a;
const WHITE = 0xcacaca;
const STEPS = 0xa8a8a8;

const PITCH = 3.36;

/** The foot of the top floor's ledge. */
const TOP = 26;
const FLOORS = 5;

const NORTH: Place = [13, -29.5];
const WEST: Place = [-5.1, -37.6];
const SOUTH: Place = [-30.9, 19.8];
const EAST: Place = [-12.8, 28];

/** The wider floors' corners, by the way each faces. */
const WIDE: Record<"north" | "east" | "south", [Place, Place]> = {
  north: [
    [20.7, -30.6],
    [-8.4, -43.8],
  ],
  east: [
    [-8.4, 33.6],
    [20.7, -30.6],
  ],
  south: [
    [-26.1, 25.6],
    [-8.4, 33.6],
  ],
};

const SILL: readonly Span[] = [
  [0, 0],
  [0.72, 0.08],
  [0.72, 0.62],
  [0, 0.62],
];

function tower(b: ModelBuilder) {
  const lift = (outline: readonly Span[], y: number) =>
    outline.map(([out, up]): Span => [out, up + y]);

  const long = [
    new Elevation(b, WEST, SOUTH),
    new Elevation(b, EAST, NORTH),
    new Elevation(b, NORTH, WEST),
  ];

  const short = new Elevation(b, SOUTH, EAST);
  b.use(LEDGE);

  for (let k = 0; k < FLOORS; k++) {
    const y = TOP - PITCH * k;

    for (const e of long) e.moulding([-0.05, e.length + 0.05], lift(SILL, y));

    // The south-west end's are only under its windows, with a line past them.
    short.moulding([5.1, 14.9], lift(SILL, y));
    short.block([0, 5.1], [y + 0.05, y + 0.55], 0.12);
    short.block([14.9, short.length], [y + 0.05, y + 0.55], 0.12);
  }

  b.use(FIN);

  for (const [e, first, every, last] of [
    [long[0], 2.05, 2.67, 23],
    [long[1], 1.95, 2.67, 23],
  ] as const)
    for (let i = 0; i < last; i++) {
      const u = first + every * i;
      e.block([u - 0.08, u + 0.08], [12.6, 29.1], 0.42, 0, "upright");
    }

  // The narrow end by the harbour has its fins further apart.
  for (const u of [0.15, 2.05, 6.95, 11.65, 16.5, 18.2, 19.6])
    long[2].block([u - 0.1, u + 0.1], [12.6, 29.1], 0.42, 0, "upright");

  for (let i = 0; i <= 4; i++) {
    const u = 5.35 + 2.31 * i;
    short.block([u - 0.1, u + 0.1], [12.6, 29.1], 0.42, 0, "upright");
  }

  b.use(PARAPET);

  around(
    b,
    [NORTH, WEST, SOUTH, EAST],
    [
      [0.03, 28.95],
      [0.8, 29.12],
      [0.86, 30.45],
      [-0.3, 30.45],
      [-0.3, 29.5],
    ]
  );
}

function skirt(b: ModelBuilder) {
  const north = new Elevation(b, ...WIDE.north);
  const east = new Elevation(b, ...WIDE.east);
  const south = new Elevation(b, ...WIDE.south);

  // The stair's in the middle of the long side.
  const spans: [Elevation, Span][] = [
    [north, [0, north.length]],
    [east, [0, 29.6]],
    [east, [38.7, east.length]],
    [south, [0, south.length]],
  ];

  for (const [e, span] of spans) {
    b.use(CONCRETE);
    e.block(span, [8.75, 10.2], 0.2);
  }

  // Louvred metal over the windows to the north, and a plain edge to the south.
  b.use(EAVE);

  for (const [e, span] of [spans[0], spans[2]])
    e.moulding(
      [span[0] - 0.05, span[1] + 0.05],
      [
        [0, 11.5],
        [1.35, 11.8],
        [1.35, 11.92],
        [0, 12.02],
      ]
    );

  b.use(PARAPET);

  for (const [e, span] of [spans[1], spans[3]]) e.block(span, [11.55, 12], 0.4);

  // Blades in front of the library's windows, clear of the brick.
  b.use(LOUVRE);

  for (let i = 0; i < 8; i++) {
    const y = 5.3 + i * 0.42;
    north.block([3.3, 29.5], [y, y + 0.09], 0.55, 0.3);
  }

  for (let i = 0; i <= 8; i++) {
    const u = 3.3 + i * 3.26;
    north.block([u, u + 0.07], [5.2, 8.4], 0.42, 0.02, "upright");
  }

  b.use(CONCRETE);
  north.block([0, north.length], [3.6, 4.5], 0.5);
  east.block([38.7, east.length], [3.6, 4.5], 0.25);

  // The pale glass between the floors of the south end's glass wall.
  b.use(BAND);

  for (const [e, span] of [spans[1], spans[3]])
    e.block(span, [5.15, 6.15], 0.12);

  b.use(WHITE);

  for (const [e, u] of [
    [east, 9.4],
    [east, 27.8],
    [north, 2],
  ] as const)
    b.cylinder(e.at([u, 0, 0.55]), e.at([u, 11.6, 0.55]), 0.09);
}

/** The glass stair's outline outside the wall, left to right. */
const POD: Place[] = [
  [4.6, 5],
  [7.5, 6.3],
  [8.8, 6.3],
  [9.6, 6.1],
  [10.6, 5.6],
  [11.3, 4.9],
  [11.8, 3.9],
  [11.95, 2.7],
  [11.9, 1.6],
  [10.8, 0.2],
  [9.6, -0.5],
  [7.4, -1.45],
];

/** Where it runs back over the roof to the tower. */
const BACK: [Place, Place] = [
  [-1, 2.45],
  [1.6, -3.9],
];

const LOW = 6.6;
const WALL = 3.9;
const RING: Span = [13.3, 15.2];

function stair(b: ModelBuilder, glass: PaneBuilder) {
  const last = POD.length - 1;
  const line = [BACK[0], ...POD, BACK[1]];
  const at = ([x, z]: Place, y: number): Vec => [x, y, z];

  // Its floor slopes down to meet the wall.
  const foot = (i: number) => (i === 0 || i === last ? WALL : LOW);
  const middle: Vec = [8, 20, 2.5];
  b.use(STEEL);

  b.polygon(middle, [
    at(POD[0], WALL),
    at(POD[1], LOW),
    at(POD[last - 1], LOW),
    at(POD[last], WALL),
  ]);

  b.polygon(
    middle,
    POD.slice(1, last).map((p) => at(p, LOW))
  );

  for (let i = 1; i <= last; i++) {
    const [p, q] = [POD[i - 1], POD[i]];
    const [l, r] = [foot(i - 1), foot(i)];
    b.use(STEEL);
    b.quad([8, l, 2.5], at(p, l), at(q, r), at(q, r + 0.3), at(p, l + 0.3));

    const width = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const panes = Math.max(1, Math.round(width / 1.1));
    const stations = straight(p, q, panes);

    for (let j = 1; j <= panes; j++) {
      const height = (k: number) => l + ((r - l) * k) / panes + 0.3;

      glass.bay(stations[j - 1], stations[j], {
        bay: j,
        off: 0,
        foot: [height(j - 1), height(j)],
        head: [RING[0], RING[0]],
        sill: LOW,
        rise: 2.2,
        lookAt: { tone: 0.5, day: 0.12, night: 0.06, mesh: 0 },
      });
    }
  }

  // The white truss round its head, with glass behind.
  for (let i = 1; i < line.length; i++) {
    const [p, q] = [line[i - 1], line[i]];
    const [a, c] = straight(p, q, 1);

    glass.bay(a, c, {
      bay: i,
      off: -0.12,
      foot: [RING[0], RING[0]],
      head: [RING[1], RING[1]],
      lookAt: { tone: 0.5, day: 0.12, night: 0.06, mesh: 0 },
    });

    b.use(WHITE);

    for (const y of RING) rod(b, at(p, y), at(q, y), 0.13);
  }

  const lengths = line
    .slice(1)
    .map((p, i) => Math.hypot(p[0] - line[i][0], p[1] - line[i][1]));

  const whole = lengths.reduce((sum, d) => sum + d, 0);

  const along = (t: number): Place => {
    let u = t * whole;
    let k = 0;

    while (k < lengths.length - 1 && u > lengths[k]) u -= lengths[k++];

    const [p, q] = [line[k], line[k + 1]];
    const f = Math.min(1, u / lengths[k]);

    return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f];
  };

  const struts = 28;

  for (let i = 0; i < struts; i++) {
    const [y, z] = i % 2 ? [RING[1], RING[0]] : RING;
    rod(b, at(along(i / struts), y), at(along((i + 1) / struts), z), 0.08);
  }

  b.use(PARAPET);
  flat(b, line, RING[1] + 0.02);
  // The ceiling and the stairs, lit after dark.
  b.use(STEPS, 0x606060);
  flat(b, line, RING[1] - 0.15, false);

  const flight = (p: Vec, q: Vec) => {
    const [dx, dz] = [q[0] - p[0], q[2] - p[2]];
    const wide = 0.75 / Math.hypot(dx, dz);

    b.loft(
      [p, q].map(([x, y, z]) => [
        [x - dz * wide, y, z + dx * wide],
        [x + dz * wide, y, z - dx * wide],
        [x + dz * wide, y + 0.3, z - dx * wide],
        [x - dz * wide, y + 0.3, z + dx * wide],
      ])
    );
  };

  flight([10.6, 6.9, 1.4], [7.6, 9.4, 0.2]);
  flight([5.9, 9.4, 4.3], [9.6, 11.8, 5]);

  for (const [y, from] of [
    [6.8, 1],
    [11.8, 0],
  ])
    flat(b, POD.slice(from, POD.length - from), y);

  // The wall it hangs from.
  const e = new Elevation(b, ...WIDE.east);
  b.use(BRICK);
  e.block([29.4, 38.9], [-0.4, 8.75], 0.03);
  b.use(LOUVRE);
  e.block([29.6, 38.7], [8.75, 11.9], 0.03);
}

function build() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  tower(b);
  skirt(b);
  stair(b, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const rankineBrown: Civic = {
  id: "rankineBrown",
  name: "Rankine Brown Building",
  osm: 38139367,
  site: [1748117.5, 5427617.8, 97.9],
  gone: [
    {
      outline: [
        [-0.9, 2.5],
        [4.6, 5.3],
        [7.4, 6.6],
        [9.8, 6.4],
        [11.7, 5],
        [12.3, 2.7],
        [11.9, 1],
        [9.8, -0.8],
        [1.6, -4.2],
      ],
      high: 15.4,
    },
  ],
  create: build,
};
