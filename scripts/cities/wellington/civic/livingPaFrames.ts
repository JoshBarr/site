import type {
  ModelBuilder,
  Vec,
} from "../../../../src/components/scene/models/builder";
import { sheet } from "./axes";
import type { Elevation, Span } from "./elevation";
import {
  at,
  block,
  CONCRETE,
  DARK_TIMBER,
  DECKING,
  EAST,
  side,
  STEEL,
  WEST,
} from "./livingPaPlan";
import { widthOf } from "./letters";
import { upright } from "./upright";

// What stands round the Living Pā (livingPa.ts): the frames its vines climb,
// with their planters, the long porch on the marae's side, the gateway, and
// the terraces along the street.

/** From one frame to the next, and how far out from the walls they are. */
const STEP = 4.29;
const OUT = 1.75;
const APEX = 12.05;
const FEET = 3.75;

/** The top of the red box, which some of the street's frames stand on. */
const BOX: Span = [-0.3, 7.2];
const BOX_TOP = 8.6;

/** A clump of leaves, the same each time and never quite the same twice. */
function clump(b: ModelBuilder, [u, v, y]: Vec, wide: number, tall: number) {
  const turn = u * 5.3 + y;
  b.use([0x424242, 0x4a4a4a, 0x545454][Math.abs(Math.round(turn * 3)) % 3]);

  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2 + turn;
    const out = wide * (0.6 + 0.5 * Math.abs(Math.sin(i * 2.7 + turn)));
    const high = tall * (0.55 + 0.5 * Math.abs(Math.cos(i * 1.9 + turn)));
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const half = wide * 0.28;

    const leaf = [
      at(u + cos * out * 0.1, v + sin * out * 0.1, y),
      at(
        u + cos * out * 0.6 - sin * half,
        v + sin * out * 0.6 + cos * half,
        y + high * 0.6
      ),
      at(u + cos * out, v + sin * out, y + high),
      at(
        u + cos * out * 0.6 + sin * half,
        v + sin * out * 0.6 - cos * half,
        y + high * 0.6
      ),
    ];

    for (const side of [-1, 1]) {
      const [x, z] = [leaf[0][0] - cos, leaf[0][2] - sin];
      b.polygon([x, y + side * 20, z], leaf);
    }
  }
}

function plants(b: ModelBuilder, [from, to]: Span, v: number, y: number) {
  const count = Math.round((to - from) / 0.42);

  for (let i = 0; i < count; i++) {
    const u = from + ((to - from) * (i + 0.5)) / count;
    const tall = 0.35 + 0.35 * Math.abs(Math.sin(i * 2.39 + from));
    clump(b, [u, v, y - 0.05], 0.3 + 0.12 * Math.abs(Math.cos(i * 1.7)), tall);
  }
}

/** Steel Vs from the planter up to a bar by the roof, one after another. */
function frames(
  b: ModelBuilder,
  first: number,
  count: number,
  wall: number,
  out: 1 | -1
) {
  const v = wall + OUT * out;
  const over = ([from, to]: Span, u: number) => u > from && u < to;
  b.use(STEEL);

  for (let i = 0; i < count; i++) {
    const u = first + STEP * i;

    for (const lean of [-1, 1]) {
      const foot = u + (lean * STEP) / 2;
      // One that comes down on the box stops there.
      const low = out > 0 && over(BOX, foot) ? BOX_TOP : FEET;
      const share = (APEX - low) / (APEX - FEET);
      b.cylinder(at(u, v, APEX), at(u + (foot - u) * share, v, low), 0.085);

      if (low === FEET && (lean < 0 || i === count - 1))
        block(
          b,
          [foot - 0.16, foot + 0.16],
          [v - 0.05, v + 0.05],
          [FEET - 0.22, FEET + 0.22]
        );
    }

    b.cylinder(at(u, wall, APEX + 0.15), at(u, v, APEX), 0.11);
  }

  // What's climbed them so far, which is more on some than on others.
  for (let i = 0; i < count; i++) {
    const high = 1 + 3 * Math.abs(Math.sin(i * 2.2 + wall));
    const lean = i % 2 ? 1 : -1;
    const foot = first + STEP * i + (lean * STEP) / 2;

    if (out > 0 && over(BOX, foot)) continue;

    for (let y = 0.8; y < high; y += 0.42)
      clump(
        b,
        [foot - (lean * STEP * y) / 2 / (APEX - FEET), v, FEET + y],
        0.24 * (1.2 - y / 5),
        0.5
      );
  }

  b.use(STEEL);

  const last = first + STEP * (count - 1);
  b.sides = 6;
  b.cylinder(at(first - 1.4, v, APEX), at(last + 2, v, APEX), 0.06);
  b.cylinder(
    at(first - 1.4, v - 0.75 * out, APEX + 0.05),
    at(last + 2, v - 0.75 * out, APEX + 0.05),
    0.05
  );
  b.sides = 8;
}

/** Planters on the street's side, hung off the first floor. */
function planters(b: ModelBuilder) {
  for (const [from, to] of [
    [-7.4, -0.35],
    [7.25, 36.5],
  ] as const) {
    b.use(DARK_TIMBER);
    block(b, [from, to], [EAST, EAST + 1.6], [3.55, 4.55]);
    b.use(0x3a3a3a);
    sheet(b, [
      at(from + 0.1, EAST + 0.9, 4.57),
      at(to - 0.1, EAST + 0.9, 4.57),
      at(to - 0.1, EAST + 1.5, 4.57),
      at(from + 0.1, EAST + 1.5, 4.57),
    ]);
    plants(b, [from + 0.3, to - 0.3], EAST + 1.3, 4.5);
    b.use(STEEL);
    const beams = Math.round((to - from) / STEP);

    for (let i = 0; i <= beams; i++) {
      const u = from + 0.2 + ((to - from - 0.4) * i) / beams;
      block(b, [u - 0.1, u + 0.1], [EAST, EAST + 1.8], [3.38, 3.56]);
    }
  }

  b.use(DARK_TIMBER);
  block(b, [-10.2, 34.8], [WEST - 1.5, WEST], [3.95, 4.5]);
  plants(b, [-9.8, 34.4], WEST - 1.1, 4.45);
}

/** Corrugated plastic on rafters, from the wall out over the marae. */
function porch(b: ModelBuilder) {
  const [near, far] = [3.95, 3.6];
  const edge = -5.65;
  const y = (v: number) => near + ((far - near) * (v - WEST)) / (edge - WEST);
  b.use(0x9a9a9a, 0x202020);
  b.slab(
    [
      at(-2, WEST - 0.05, near),
      at(39.7, WEST - 0.05, near),
      at(39.7, edge, far),
      at(-2, edge, far),
    ],
    [0, -0.07, 0]
  );
  b.use(0x8e8e8e);

  // Its ribs, wider apart than in life.
  for (let u = -1.6; u < 39.6; u += 0.7)
    sheet(b, [
      at(u, WEST - 0.05, near + 0.01),
      at(u + 0.07, WEST - 0.05, near + 0.01),
      at(u + 0.07, edge, far + 0.01),
      at(u, edge, far + 0.01),
    ]);
  b.use(STEEL);
  b.sides = 6;

  for (let u = 0.2; u < 37; u += STEP)
    b.cylinder(
      at(u, WEST, y(WEST) - 0.55),
      at(u, edge + 0.5, y(edge) - 0.2),
      0.09
    );
  b.cylinder(
    at(-2, edge + 0.3, far - 0.12),
    at(39.7, edge + 0.3, far - 0.12),
    0.06
  );

  // It goes on down the lane to the street, a step at a time.
  for (const [from, to, height] of [
    [WEST - 0.05, 2.6, 3.4],
    [2.4, 7.2, 2.55],
    [7, 11.8, 1.7],
  ] as const) {
    b.use(0x9a9a9a, 0x202020);
    b.slab(
      [
        at(37, from, height + 0.25),
        at(39.8, from, height + 0.1),
        at(39.8, to, height),
        at(37, to, height + 0.15),
      ],
      [0, -0.07, 0]
    );
    b.use(STEEL);

    for (const v of [from + 0.4, to - 0.3])
      b.cylinder(at(39.6, v, -4.6), at(39.6, v, height + 0.1), 0.06);
  }

  for (let u = 28; u < 39; u += 3.6)
    b.cylinder(at(u, edge + 0.3, -1), at(u, edge + 0.3, far - 0.1), 0.07);
  b.sides = 8;
}

/** The deck along the marae, its benches, and the ramp down the lane. */
function deck(b: ModelBuilder) {
  b.use(DECKING);
  block(b, [-2, 39.7], [-5.6, WEST], [-1.2, 0]);
  b.loft(
    [WEST, 4, 12, 14.6].map((v, i): Vec[] => {
      const y = [0, -1.4, -2.5, -2.6][i];

      return [
        at(37, v, y - 2.4),
        at(39.7, v, y - 2.4),
        at(39.7, v, y),
        at(37, v, y),
      ];
    })
  );
  b.use(DARK_TIMBER);

  for (const [from, to, v] of [
    [18.6, 21.8, -4.7],
    [22.6, 25.8, -4.7],
    [26.6, 29.8, -4.7],
    [11.5, 14.7, -4.4],
  ]) {
    block(b, [from, to], [v - 0.2, v + 0.2], [0.4, 0.46]);

    for (const u of [from + 0.3, to - 0.3])
      block(b, [u - 0.05, u + 0.05], [v - 0.16, v + 0.16], [0, 0.4]);
  }

  // A long low seat steps along its edge, lit from under.
  block(b, [17.6, 33], [-6.05, -5.6], [-0.2, 0.42]);
  b.use(0x808080, 0xe0e0e0);
  b.quad(
    at(20, -4, -0.2),
    at(17.7, -6.06, -0.24),
    at(32.9, -6.06, -0.24),
    at(32.9, -6.06, -0.17),
    at(17.7, -6.06, -0.17)
  );
}

/** The carved gateway to the marae: two tall posts and a figure between. */
function gateway(b: ModelBuilder) {
  const u = 31.6;
  b.use(0x6a6a6a);

  for (const v of [-6.5, -8]) {
    b.loft(
      [
        [-1.2, 0.24, 0.2],
        [2.6, 0.24, 0.2],
        [3.6, 0.2, 0.17],
        [4.4, 0.23, 0.18],
        [5.9, 0.03, 0.03],
      ].map(([y, wide, thick]): Vec[] => [
        at(u - thick, v - wide, y),
        at(u + thick, v - wide, y),
        at(u + thick, v + wide, y),
        at(u - thick, v + wide, y),
      ])
    );
  }

  b.use(0x5e5e5e);
  block(b, [u - 0.12, u + 0.12], [-7.8, -6.7], [1.75, 2.05]);
  b.loft(
    [
      [2.05, 0.42],
      [2.35, 0.5],
      [2.7, 0.3],
      [2.95, 0.34],
      [3.3, 0.1],
    ].map(([y, half]): Vec[] => [
      at(u - 0.1, -7.25 - half, y),
      at(u + 0.1, -7.25 - half, y),
      at(u + 0.1, -7.25 + half, y),
      at(u - 0.1, -7.25 + half, y),
    ])
  );
}

/** The carved front of the meeting house, which the city has a plain block of. */
function meetingHouse(b: ModelBuilder) {
  const front = side(b, [17.15, -5.4], [17.15, -15.5]);
  const [eave, ridge] = [2.35, 5.65];
  const middle = 5.1;
  b.use(0x3a3a3a);
  front.shape(
    [
      [1, -0.8],
      [9.2, -0.8],
      [9.2, eave + 0.1],
      [middle, ridge - 0.3],
      [1, eave + 0.1],
    ],
    0.02
  );
  b.use(0x6a6a6a);

  // Its boards come down past the eaves, and stand out from the porch.
  for (const [from, to] of [
    [
      [-0.3, eave - 0.5],
      [middle, ridge],
    ],
    [
      [middle, ridge],
      [10.5, eave - 0.5],
    ],
  ] as const)
    front.band([from, to], 0.55, 0.3);

  for (const u of [0.45, 9.5])
    front.block([u - 0.25, u + 0.25], [-0.8, eave], 0.25);
  front.block([middle - 0.16, middle + 0.16], [-0.8, ridge], 0.2);
  // The figure at the top of it.
  front.block([middle - 0.34, middle + 0.34], [ridge, ridge + 0.75], 0.32);
  front.block(
    [middle - 0.17, middle + 0.17],
    [ridge + 0.75, ridge + 1.75],
    0.3,
    0.08
  );
  b.use(0x9a9a9a);

  for (let i = 0; i < 4; i++)
    front.block([1.6 + i * 1.9, 2.4 + i * 1.9], [-0.6, 1.9], 0.05);
}

/** Beds, walls and the terrace by the door, down the slope of the street. */
function street(b: ModelBuilder) {
  /** A bed that goes down the hill, between walls. */
  const bed = (
    [from, to]: Span,
    [near, far]: readonly [Span, Span],
    [start, end]: Span
  ) => {
    b.use(CONCRETE);
    b.loft(
      [
        [from, near, start],
        [to, far, end],
      ].map(([u, span, y]): Vec[] => {
        const [x, height] = [Number(u), Number(y)];
        const [v, w] = span === near ? near : far;

        return [
          at(x, v, height - 2.6),
          at(x, w, height - 2.6),
          at(x, w, height),
          at(x, v, height),
        ];
      })
    );
    b.use(0x565656);
    sheet(b, [
      at(from + 0.2, near[0], start + 0.02),
      at(to - 0.2, far[0], end + 0.02),
      at(to - 0.2, far[1] - 0.2, end + 0.02),
      at(from + 0.2, near[1] - 0.2, start + 0.02),
    ]);
  };

  bed(
    [-17.4, -8],
    [
      [EAST, 17.6],
      [EAST, 18.3],
    ],
    [1.8, 0.9]
  );
  bed(
    [2, 17],
    [
      [EAST + 0.4, 17.8],
      [EAST + 0.4, 18.7],
    ],
    [-0.25, -0.75]
  );
  plants(b, [3, 16.4], 16.9, -0.6);
  plants(b, [-16.8, -8.6], 16.4, 1.25);
  bed(
    [17.2, 20.4],
    [
      [EAST + 0.4, 18.7],
      [EAST + 0.4, 18.7],
    ],
    [-1.2, -1.2]
  );

  b.use(CONCRETE);
  block(b, [21, 40.6], [EAST - 4, 18], [-4.6, -2.02]);
  block(b, [24.6, 36], [18, 18.6], [-4.6, -1.5]);
  b.use(0x8a8a8a);
  b.sides = 5;

  for (const v of [17.6, 18.3])
    b.cylinder(at(24.8, v, -1.05), at(35.8, v, -1.05), 0.025);

  for (let u = 24.8; u < 36; u += 1.83)
    b.cylinder(at(u, 17.6, -2.05), at(u, 17.6, -1.05), 0.02);
  b.sides = 8;

  // Upright battens fence off the end of it.
  b.use(DARK_TIMBER);

  for (let u = 36.4; u < 41.4; u += 0.3)
    block(b, [u, u + 0.12], [18.3, 18.42], [-4.4, -1]);

  // A bench by the café's door.
  b.use(DARK_TIMBER);
  block(b, [-6.8, -1.6], [16.4, 16.9], [0.7, 1.15]);
}

/** The building's name, up the pier by its door. */
export function name(pier: Elevation, u: number, foot: number) {
  const size = 0.24;
  const text = "NGA MOKOPUNA";
  pier.b.use(0xb4b4b4, 0x303030);
  upright(pier, text, [u, foot], { size, weight: 0.13 });

  // The long mark over its first A.
  const [from, to] = ["NG", "NGA"].map((part) => widthOf(part) * size);
  pier.face(
    [
      [u - size * 1.28, foot + from + 0.07, 0.03],
      [u - size * 1.16, foot + from + 0.07, 0.03],
      [u - size * 1.16, foot + to - 0.02, 0.03],
      [u - size * 1.28, foot + to - 0.02, 0.03],
    ],
    [0, 0, 1]
  );
}

export function outside(b: ModelBuilder) {
  frames(b, -5, 10, EAST, 1);
  frames(b, -9.96, 11, WEST, -1);
  planters(b);
  porch(b);
  deck(b);
  gateway(b);
  meetingHouse(b);
  street(b);
}
