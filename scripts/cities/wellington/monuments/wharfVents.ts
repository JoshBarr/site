import type { Vec } from "../../../../src/components/scene/models/builder";
import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { steelFunnel } from "../civic/steelFunnel";
import { Shore } from "./shore";
import type { Monument } from "./types";

// What stands round the office at 3 Queens Wharf: four ship's ventilators as
// tall as a room on brick plinths, a steel funnel in the lane by Shed 5, and
// the curved cover over the steps from the lane up to the plaza.
//
// Where they are and how tall is off the council's aerial photo of 2025 and
// LINZ's lidar. The ventilators' shape is from a photo of the one on the plaza
// on Wikimedia Commons, and the cover's from one of the plaza at night. The
// steps under it are a guess.

const PAINT = 0xb8b8b8;
const PLINTH = 0x3c3c3c;
const BRICK = 0x707070;
const DARK = 0x383838;

interface Plinth {
  west: number;
  east: number;
  south: number;
  north: number;
  ground: number;
}

/** Each plinth, and where its ventilators stand: which way they face, north. */
const PLINTHS: readonly (readonly [
  Plinth,
  readonly (readonly [Plan, 1 | -1])[],
])[] = [
  [
    { west: -94.95, east: -92.9, south: 163.3, north: 166.1, ground: 3.1 },
    [[[-93.93, 164.9], 1]],
  ],
  [
    { west: -88.45, east: -85.6, south: 105.8, north: 111.1, ground: 3.22 },
    [
      [[-87.05, 109.8], 1],
      [[-86.8, 107.2], -1],
    ],
  ],
  [
    { west: -84.2, east: -81.5, south: 69, north: 71.9, ground: 3.32 },
    [[[-82.85, 70.5], 1]],
  ],
];

const SIDES = 18;
const BEND = 0.95;

/** Places round a ventilator's pipe: how far up it leans over, and how wide. */
const PIPE: readonly (readonly [turn: number, on: number, radius: number])[] = [
  [0, -1.35, 0.76],
  [0, -1.25, 0.76],
  [0, -1.25, 0.72],
  [0, 0, 0.72],
  [18, 0, 0.72],
  [36, 0, 0.72],
  [54, 0, 0.72],
  [72, 0, 0.73],
  [90, 0, 0.77],
  [90, 0.16, 0.83],
  [90, 0.28, 0.92],
];

/** A ventilator, its mouth to the north or the south. */
function ventilator(s: Shore, p: Plan, top: number, way: 1 | -1) {
  const [x, y, z] = s.at(p, top);

  const ring = (turn: number, on: number, radius: number) => {
    const lean = (turn * Math.PI) / 180;
    const [sin, cos] = [Math.sin(lean), Math.cos(lean)];

    return Array.from({ length: SIDES }, (_, i): Vec => {
      const around = (i / SIDES) * Math.PI * 2;

      const [across, over] = [
        Math.cos(around) * radius,
        Math.sin(around) * radius,
      ];

      // `over` is away from the bend's middle, which the pipe leans towards.
      const out = BEND - (BEND + over) * cos + on * sin;
      const up = 1.35 + (BEND + over) * sin + on * cos;

      return [x + across, y + up, z - out * way];
    });
  };

  s.use(PAINT);
  s.b.loft(
    PIPE.map((at) => ring(...at)),
    { caps: false }
  );

  // Into its mouth, and the dark at the back of it.
  const [lip, throat, outside] = [
    ring(90, 0.28, 0.92),
    ring(90, -0.05, 0.66),
    ring(90, 0.1, 2),
  ];

  s.use(0x8a8a8a);
  lip.forEach((corner, i) => {
    const j = (i + 1) % SIDES;
    s.b.quad(outside[i], corner, lip[j], throat[j], throat[i]);
  });
  s.use(DARK);
  s.b.polygon([x, y + 1.35 + BEND, z], throat);
}

/** Over the steps by Shed 5: [along, up] from its foot on the plaza. */
const COVER: readonly (readonly [along: number, up: number])[] = [
  [0, 0],
  [0.25, 0.42],
  [0.6, 0.79],
  [1.05, 1.08],
  [1.6, 1.27],
  [2.2, 1.34],
  [5.15, 1.34],
];

function cover(s: Shore) {
  const ground = 3.24;

  /** `along` to the east from its west end, and `off` north of its south side. */
  const at = (along: number, off: number): Plan => [
    -36.25 + along * 0.9955 - off * 0.095,
    111.65 + along * 0.095 + off * 0.9955,
  ];

  const WIDE = 2.25;

  const place = (along: number, off: number, up: number) =>
    s.at(at(along, off), ground, up);

  for (const [k, [along, up]] of COVER.entries()) {
    if (!k) continue;
    const [back, low] = COVER[k - 1];

    s.use(0x4a4a4a);
    s.b.quad(
      place((along + back) / 2, WIDE / 2, -5),
      place(back, 0, low),
      place(along, 0, up),
      place(along, WIDE, up),
      place(back, WIDE, low)
    );
    s.b.quad(
      place((along + back) / 2, WIDE / 2, 9),
      place(back, 0.06, low - 0.07),
      place(along, 0.06, up - 0.07),
      place(along, WIDE - 0.06, up - 0.07),
      place(back, WIDE - 0.06, low - 0.07)
    );

    // Each side: a frame round the curve, and dark panels under it.
    for (const [off, way] of [
      [0, -1],
      [WIDE, 1],
    ])
      for (const [tone, out, top, foot] of [
        [0x6a6a6a, 0.03, 0, 0.16],
        [DARK, 0, 0.1, 9],
      ]) {
        const down = (u: number, h: number) =>
          place(u, off + way * out, Math.max(h - foot, u > 2.3 ? -1.4 : -0.1));

        s.use(tone);

        // Its outside, and its inside.
        for (const behind of [-way, way])
          s.b.quad(
            place((along + back) / 2, off + behind * 9, low),
            place(back, off + way * out, low - top),
            place(along, off + way * out, up - top),
            down(along, up),
            down(back, low)
          );
      }
  }

  // The pale frame at the lane's end, and the way down to it.
  const end = COVER.at(-1)![0];
  s.use(0xb4b4b4);

  for (const off of [0.06, WIDE - 0.06])
    s.beam(place(end, off, -1.45), place(end, off, 1.36), 0.14);

  s.beam(place(end, 0, 1.34), place(end, WIDE, 1.34), 0.16);
  s.steps(
    [at(5, 0.1), at(5, WIDE - 0.1)],
    [at(1.9, 0.1), at(1.9, WIDE - 0.1)],
    [2.06, ground],
    7,
    { foot: 1.8 },
    0x7c7c7c
  );
}

/**
 * One of them. `box` is what's round it, west to east, south to north and how
 * high, which has the council's own lump of it: the city draws that in brick.
 */
const one = (
  id: string,
  name: string,
  middle: Plan,
  [west, east, south, north, high]: readonly [
    number,
    number,
    number,
    number,
    number,
  ],
  draw: (s: Shore) => void
): Monument => {
  const [l, r] = [west - middle[0], east - middle[0]];
  const [near, far] = [middle[1] - south, middle[1] - north];

  return {
    id,
    name,
    site: Shore.site(middle),
    gone: [
      {
        outline: [
          [l, near],
          [r, near],
          [r, far],
          [l, far],
        ],
        high,
        dark: true,
      },
    ],
    create() {
      const s = new Shore(middle);
      draw(s);

      return s.build();
    },
  };
};

const FUNNEL: Plan = [-30.35, 139.1];

export const wharfVents: readonly Monument[] = [
  ...PLINTHS.map(([{ west, east, south, north, ground }, pipes], i) =>
    one(
      `wharfVent${i + 1}`,
      "a ventilator at 3 Queens Wharf",
      [(west + east) / 2, (south + north) / 2],
      [west - 0.6, east + 0.6, south - 0.6, north + 0.6, 9],
      (s) => {
        s.deck(
          [
            [west, south],
            [east, south],
            [east, north],
            [west, north],
          ],
          ground + 0.45,
          { foot: ground - 0.5, side: PLINTH },
          BRICK
        );

        for (const [p, way] of pipes) ventilator(s, p, ground + 0.45, way);
      }
    )
  ),
  one(
    "wharfFunnel",
    "the funnel in the lane by Shed 5",
    FUNNEL,
    [-32.3, -28.5, 137.4, 141, 9],
    (s) => {
      const [x, y, z] = s.at(FUNNEL, 1.96);
      steelFunnel(s.b, (dx, dz, up) => [x + dx, y + up, z + dz]);
    }
  ),
  one(
    "wharfStairs",
    "the cover over the steps by Shed 5",
    [-33.7, 112.9],
    [-37.2, -30.2, 110.8, 114.9, 6.5],
    cover
  ),
];
