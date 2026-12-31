import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { applied, awning, clearOf, flank } from "./courtenayParts";
import { type Spot, tiles } from "./courtenayTiles";
import { sashes, shops } from "./cubaParts";
import type { Elevation, Opening, Span } from "./elevation";
import { around, patch, sheet } from "./officeFronts";
import { PaneBuilder, straight } from "./shapes";
import { wire } from "./teAroParts";
import type { Civic } from "./types";
import { hangingSign } from "./warehouseParts";

// 15 to 21 Courtenay Place: a long low row of food shops with steep tiled
// roofs. A glazed gable stands up in the middle of it, and a lower one runs
// out from that right over the verandah to the kerb.
//
// The gables, their tiles and the signs are off Tommy's photo of the street
// (2025) and Alixun's (Panoramax, 2025). The council's textured survey of 2022
// gave the heights, the small windows over the verandah, and the brick hall
// behind. The council's block is behind it all, without its front wall and
// eaves.
//
// Guessed: the shopfronts, which are in the shade, and the bars in the tall
// gable's glass. One chain's boards are left plain.

const WALL = 0x9c9c9c;
const WHITE = 0xb4b4b4;
const RED = 0x565656;
const FRAME = 0x424242;

const WIDE = 20;

/** The tall gable's top and its slope, as how far out it goes for each metre down. */
const TALL = { u: 10.1, y: 8.1, slope: 1.02 } as const;

/** The low gable over the verandah. */
const LOW = { u: 9.24, y: 5.12, foot: 1.95, half: 2.72, out: 3.66 } as const;

/** The street wall over the verandah, and the roof up from it. */
function upper(front: Elevation, glass: PaneBuilder) {
  const { b } = front;

  const small = [0.1, 1.6, 3.05, 14.9, 16.35, 17.8].map((u): Opening => ({
    u: [u + 0.05, u + 0.85],
    y: [3.75, 4.3],
  }));

  b.use(WALL);
  front.skin([0, WIDE], [2, 4.95], 0, small, -0.12);

  for (const hole of small)
    sashes(front, glass, hole, {
      v: -0.1,
      paint: FRAME,
      meet: 0,
      lit: 0.4,
      frame: 0.05,
    });

  const [eaves, ridge] = [4.41, 7.2];
  const reach = (y: number) => (TALL.y - y) * TALL.slope;

  tiles(
    front,
    [
      [0, eaves, 0.42],
      [TALL.u - reach(eaves), eaves, 0.42],
    ],
    [
      [0.35, ridge, -1.98],
      [TALL.u - reach(ridge), ridge, -1.98],
    ],
    11
  );
  tiles(
    front,
    [
      [TALL.u + reach(eaves), eaves, 0.42],
      [WIDE, eaves, 0.42],
    ],
    [
      [TALL.u + reach(ridge), ridge, -1.98],
      [WIDE - 0.2, ridge, -1.98],
    ],
    11
  );
  b.use(WHITE);

  for (const u of [
    [0, TALL.u - reach(eaves)],
    [TALL.u + reach(eaves), WIDE],
  ] satisfies Span[])
    front.block(u, [eaves - 0.14, eaves + 0.03], 0.46);
}

/** The tall gable: tiles up both sides, white boards, and glass set back. */
function tallGable(front: Elevation, glass: PaneBuilder) {
  const { b } = front;
  const foot = 2.6;

  // Its front leans out towards the top.
  const near = (y: number) => 0.34 + ((y - foot) / (TALL.y - foot)) * 0.4;

  // Its back runs down the valleys of the roof behind, from its own ridge.
  const back = (y: number) => {
    if (y < 5) return 0;

    if (y < 7.3) return (-(y - 5) / 2.3) * 2.07;

    return -2.07 + ((y - 7.3) / (TALL.y - 7.3)) * 1.97;
  };

  const levels = [foot, 5, 7.3, TALL.y];

  for (const side of [-1, 1]) {
    const at = (y: number, v: number): Spot => [
      TALL.u + side * (TALL.y - y) * TALL.slope,
      y + 0.02,
      v,
    ];

    for (let i = 1; i < levels.length; i++) {
      const [low, high] = [levels[i - 1], levels[i]];
      tiles(
        front,
        [at(low, back(low)), at(low, near(low))],
        [at(high, back(high)), at(high, near(high) - 0.01)],
        [7, 7, 3][i - 1]
      );
    }

    // The board down its edge, and the pale underside back to the glass.
    const board = (y: number, drop: number, v: number): Spot => [
      TALL.u + side * (TALL.y - y - drop) * TALL.slope,
      y,
      v,
    ];

    b.use(WHITE);
    front.face(
      [
        board(foot, 0, near(foot) + 0.03),
        [TALL.u, TALL.y + 0.1, near(TALL.y) + 0.03],
        [TALL.u, TALL.y - 0.42, near(TALL.y - 0.42) + 0.03],
        board(foot, 0.42, near(foot) + 0.03),
      ],
      [0, 0, 1]
    );
    b.use(0x8a8a8a);
    front.face(
      [
        board(foot, 0.42, near(foot) + 0.03),
        [TALL.u, TALL.y - 0.42, near(TALL.y - 0.42) + 0.03],
        [TALL.u, TALL.y - 0.42, 0.04],
        board(foot, 0.42, 0.04),
      ],
      [-side, -1, 0]
    );
  }

  // Its glass, in strips cut off along the slope.
  const line = (u: number) => TALL.y - 0.4 - Math.abs(u - TALL.u) / TALL.slope;

  const v = 0.12;
  const wide = 1.55;

  for (let i = -3; i < 3; i++) {
    const [l, r] = [TALL.u + i * wide, TALL.u + (i + 1) * wide];
    const [p, q] = [line(l), line(r)];
    b.use(0x343434, 0x3a3a3a);
    front.face(
      [
        [l, 2.42, v - 0.05],
        [r, 2.42, v - 0.05],
        [r, q, v - 0.05],
        [l, p, v - 0.05],
      ],
      [0, 0, 1]
    );

    const [s, t] = straight(front.place(l, v), front.place(r, v), 1);
    glass.bay(s, t, {
      bay: i + 3,
      off: 0,
      foot: [2.42, 2.42],
      head: [p, q],
      sill: 2.42,
      rise: 0,
      lookAt: { tone: 0.04, day: 0.66, night: 0.2, mesh: 0 },
    });
  }

  b.use(FRAME);

  for (let i = -2; i <= 2; i++) {
    const u = TALL.u + i * wide;
    front.block(around(u, 0.05), [2.42, line(u)], v + 0.09, v, "upright");
  }

  for (const y of [3.9, 5.3, 6.5]) {
    const half = (TALL.y - 0.4 - y) * TALL.slope;
    front.block(around(TALL.u, half), [y - 0.045, y + 0.045], v + 0.07, v);
  }
}

/** The low gable, out over the verandah to the kerb. */
function lowGable(front: Elevation) {
  const { b } = front;
  const { u, y, foot, half, out } = LOW;

  for (const side of [-1, 1])
    tiles(
      front,
      [
        [u + side * (half - 0.38), foot + 0.4, 0.1],
        [u + side * (half - 0.38), foot + 0.4, out],
      ],
      [
        [u, y, 0.1],
        [u, y, out],
      ],
      11
    );
  b.use(0x5a5a5a);
  wire(b, front.at([u, y + 0.1, 0.1]), front.at([u, y + 0.1, out]), 0.09);

  // The panel in its end, with a blind arch.
  b.use(WALL);
  sheet(
    front,
    [
      [u - half + 0.1, foot - 0.08],
      [u + half - 0.1, foot - 0.08],
      [u, y],
    ],
    out + 0.03
  );

  const arch: Span[] = [
    [u - 1.02, 2.4],
    ...Array.from({ length: 11 }, (_, i): Span => {
      const angle = Math.PI * (1 - i / 10);

      return [u + Math.cos(angle) * 1.02, 2.95 + Math.sin(angle) * 1.02];
    }),
    [u + 1.02, 2.4],
  ];

  b.use(0x8c8c8c);
  sheet(front, arch, out + 0.036);
  b.use(WHITE);
  front.band(arch, 0.07, out + 0.07, out + 0.02);
  front.block([u - 1.09, u + 1.09], [2.32, 2.4], out + 0.08, out + 0.02);
  front.band(
    [
      [u - half, foot - 0.1],
      [u, y - 0.18],
      [u + half, foot - 0.1],
    ],
    0.3,
    out + 0.16,
    out - 0.06
  );
}

function street(front: Elevation, glass: PaneBuilder) {
  const { b } = front;
  const out = 3.08;
  shops(
    front,
    glass,
    [
      { span: [0.25, 4.6], door: [2.9, 4], over: 3, seed: 15 },
      { span: [5, 9], door: [7.6, 8.8], over: 3, seed: 17 },
      { span: [9.5, 14.6], door: [11.2, 12.8], over: 4, seed: 19 },
      { span: [15, 19.7], door: [15.3, 16.3], over: 3, seed: 21 },
    ],
    {
      foot: (u) => -0.5 - u * 0.018,
      top: 1.72,
      tone: 0x5e5e5e,
      frame: FRAME,
      transom: 0.4,
      back: -0.1,
    }
  );
  awning(front, [0, 6.6], {
    slab: [1.9, 2.4],
    board: [1.76, 2.62],
    out,
    tone: RED,
    lamps: [2.4, 6.2, 10, 14, 17.6],
  });
  awning(front, [11.85, WIDE - 0.3], {
    slab: [1.9, 2.4],
    board: [1.76, 2.42],
    out,
    tone: RED,
  });

  // The verandah's two flat roofs.
  b.use(0x949494);

  for (const [l, r] of [
    [0.05, 6.9],
    [11.6, WIDE - 0.05],
  ])
    front.face(
      [
        [l, 2.43, 0],
        [r, 2.43, 0],
        [r, 2.43, out],
        [l, 2.43, out],
      ],
      [0, 1, 0]
    );

  // The bakery's end of the eastern board.
  b.use(0x6a6a6a);
  front.block([4.4, 6.62], [1.74, 2.66], out + 0.1, out);

  // The takeaway's striped board.
  b.use(WHITE);
  front.block([12, 19.4], [2.46, 3.2], out + 0.08, out - 0.06);
  b.use(RED);
  patch(front, [12, 15], [2.46, 3.2], out + 0.086);
  b.use(0x7c7c7c);

  for (const y of [2.66, 2.82, 2.98])
    patch(front, [15.2, 19.3], around(y, 0.022), out + 0.086);

  // Boards hung under the verandah.
  b.use(RED);
  front.block([LOW.u - 2.2, LOW.u + 2.2], [1.3, 1.82], 3.4, 3.32);
  hangingSign(front, [5.6, 1.35], {
    from: 0.8,
    wide: 2,
    tall: 0.5,
    board: RED,
  });
}

/** The brick hall behind: its end on the yard, and its windows on the lane. */
function hall(b: ModelBuilder, glass: PaneBuilder) {
  const end = clearOf(b, [-26.4, 34.4], [-8.1, 42.6], 0.03);

  for (const [hole, across, seed] of [
    [{ u: [2.1, 8], y: [0.3, 3.85] }, 4, 1],
    [{ u: [9.2, 11.8], y: [2.3, 3.75] }, 2, 2],
    [{ u: [12, 15.4], y: [0.3, 3.75] }, 3, 3],
  ] satisfies [Opening, number, number][])
    applied(end, glass, hole, {
      paint: 0x5a5a5a,
      across,
      rails: [0.8],
      seed,
      glow: 0x48,
    });

  for (const u of [
    [0.05, 1.45],
    [9.25, 11.75],
    [16.3, 19.1],
  ] satisfies Span[]) {
    b.use(0x5c5c5c);
    patch(end, u, [-0.7, u[0] > 5 && u[0] < 12 ? 2.2 : 3.5], 0.03);
    b.use(0x4a4a4a);

    for (let y = -0.2; y < 2.2; y += 0.3)
      patch(end, u, around(y, 0.012), 0.036);
  }

  const lane = clearOf(b, [-3.1, -17.5], [-26.2, 34.5], 0.03);

  for (let i = 0; i < 11; i++) {
    const l = 9.4 + i * 4.3;

    applied(
      lane,
      glass,
      { u: [l, l + 3.1], y: [1.7, 4] },
      {
        paint: 0x787878,
        sill: 0x6c6c6c,
        across: 3,
        rails: [0.7],
        seed: 70 + i,
        glow: 0x50,
      }
    );
  }
}

export const courtenay19: Civic = {
  id: "courtenay-19",
  name: "15 to 21 Courtenay Place",
  osm: 293943242,
  site: [1749235.3, 5427043.4, 4],
  gone: [
    {
      outline: [
        [21.74, -25.57],
        [3.31, -33.83],
        [3.66, -34.62],
        [22.1, -26.36],
      ],
      high: 5,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const front = clearOf(b, [21.7, -25.72], [3.45, -33.9], 0.05);
    upper(front, glass);
    tallGable(front, glass);
    lowGable(front);
    street(front, glass);
    b.use(WALL);
    flank(front, 0, -1, [-1.2, 4.95], 0, -0.2);
    flank(front, WIDE, 1, [-1.4, 4.95], 0, -0.2);
    hall(b, glass);

    return { solid: b.build(), glass: glass.build() };
  },
};
