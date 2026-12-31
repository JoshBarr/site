import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { sashes, scroll } from "./cubaParts";
import { Elevation, head, type Opening, type Span } from "./elevation";
import { footway, fronts } from "./ghuzneeParts";
import { around } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import {
  bullnose,
  lamps,
  plainWindows,
  posts,
  returns,
  shopRow,
} from "./upperCubaParts";
import type { Civic } from "./types";

// The Alexandra Building, 175 Cuba Street (1905): two storeys of flats over
// shops, white with cream mouldings, its windows in pairs under hoods, round
// ones on top. Its cornice and gable went long ago, and a plain wall stands in
// their place. The shops are under a curved iron verandah on iron posts.
//
// The council's block is behind it, with its roofs and back wing. The front is
// off an agent's photo of it from over the road (OneRoof, about 2023), square
// on, and Tom Ackroyd's of the street in 2023. The sizes are from the
// council's aerial photos (2022), which the back's windows are off too.
//
// Guessed: the shops' insides, and the front's left end, which the balcony next
// door hides.

const WHITE = 0xc4c4c4;
const CREAM = 0xacacac;
const SASH = 0x4a4a4a;
const DARK = 0x484848;
const GREEN = 0x5c5c5c;

const LINE: Place[] = [
  [-5.9, -10.81],
  [-12.25, 2.8],
];

/** Where the verandah meets the wall, the string between the storeys, and up. */
const FOOT = 4.55;
const STRING = 8.72;
const PIERS = 13.5;
const TOP = 15;

/** The pilasters' middles, and the pairs of windows between them. */
const PILASTERS = [0.27, 4.88, 9.7, 14.72];
const PAIRS = [2.4, 7.3, 12.22];
const HALF = 0.43;

const ground = (u: number) => -0.5 + u * 0.026;

/** A pair's windows on one storey. */
const pair = (middle: number, y: Span, rise: number) =>
  [-0.71, 0.71].map((off): Opening => ({
    u: around(middle + off, HALF),
    y,
    rise,
  }));

/** The narrow piers by a pair, their heads, and the hoods over the windows. */
function dress(
  wall: Elevation,
  holes: readonly Opening[],
  keyed: boolean,
  sill: number
) {
  const { b } = wall;
  const [first, last] = [holes[0], holes[holes.length - 1]];
  const spring = first.y[1] - (first.rise ?? 0);

  b.use(CREAM);

  for (const u of [
    [first.u[0] - 0.34, first.u[0] - 0.02],
    [first.u[1] + 0.02, last.u[0] - 0.02],
    [last.u[1] + 0.02, last.u[1] + 0.34],
  ] satisfies Span[]) {
    wall.block(u, [sill, spring], 0.07, 0, "upright");
    wall.block(
      [u[0] - 0.03, u[1] + 0.03],
      [spring - 0.14, spring + 0.03],
      0.13
    );
    wall.block([u[0] - 0.03, u[1] + 0.03], [sill, sill + 0.16], 0.1);
  }

  for (const hole of holes) {
    const line = head(hole);
    wall.band(line, 0.17, 0.08);
    wall.band(
      line.map(([u, y], i): Span => {
        const [cu, cy] = [(hole.u[0] + hole.u[1]) / 2, spring];
        const reach = Math.hypot(u - cu, y - cy) || 1;
        const out = 0.17;

        return hole.rise && hole.rise > 0.3
          ? [u + ((u - cu) / reach) * out, y + ((y - cy) / reach) * out]
          : [u + (i / (line.length - 1) - 0.5) * 0.3, y + out];
      }),
      0.1,
      0.15
    );

    if (!keyed) continue;

    const u = (hole.u[0] + hole.u[1]) / 2;
    wall.shape(
      [
        [u - 0.08, hole.y[1] - 0.02],
        [u + 0.08, hole.y[1] - 0.02],
        [u + 0.14, hole.y[1] + 0.4],
        [u - 0.14, hole.y[1] + 0.4],
      ],
      0.2
    );
  }
}

function front(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const low = PAIRS.map((u) => pair(u, [5.52, 8], 0.16));
  const high = PAIRS.map((u) => pair(u, [9.6, 11.75], HALF));
  const holes = [...low, ...high].flat();

  b.use(WHITE);
  wall.skin([0, length], [FOOT - 0.3, PIERS], 0, holes, -0.24);

  for (const hole of holes)
    sashes(wall, glass, hole, { v: -0.19, paint: SASH, meet: 0.5, lit: 0.5 });

  for (const holesOf of low) dress(wall, holesOf, true, 5.38);

  for (const [i, holesOf] of high.entries())
    dress(wall, holesOf, i === 1, 9.46);

  // Mouldings between the pairs and the pilasters, where the arches start.
  b.use(CREAM);

  for (const [i, u] of PAIRS.entries())
    for (const [y, line] of [
      [7.7, 0.12],
      [11.16, 0.14],
    ])
      for (const [l, r] of [
        [PILASTERS[i] + 0.28, u - 1.48],
        [u + 1.48, PILASTERS[i + 1] - 0.28],
      ])
        wall.moulding(
          [l, r],
          [
            [0, y - line],
            [0.05, y - line],
            [0.09, y],
            [0, y + 0.03],
          ]
        );

  // The panel left over the middle pair.
  wall.block([PILASTERS[1] + 0.3, PILASTERS[2] - 0.3], [12.62, 12.74], 0.07);

  for (const u of PILASTERS) {
    wall.block(around(u, 0.26), [5.2, STRING - 0.5], 0.1, 0, "upright");
    wall.block(around(u, 0.31), [5.2, 5.5], 0.14);
    wall.block(around(u, 0.31), [STRING - 0.62, STRING - 0.5], 0.16);
    wall.block(around(u, 0.26), [STRING + 0.55, PIERS], 0.1, 0, "upright");
    scroll(wall, u, [STRING - 0.44, STRING + 0.28], 0.25, 0.42, 0.02);
    wall.block(around(u, 0.31), [STRING + 0.28, STRING + 0.5], 0.52);
    wall.block(around(u, 0.27), [PIERS - 0.02, PIERS + 0.05], 0.12, -0.1);
  }

  wall.moulding(
    [0, length],
    [
      [0, STRING - 0.12],
      [0.07, STRING - 0.04],
      [0.09, STRING + 0.16],
      [0.3, STRING + 0.3],
      [0.3, STRING + 0.42],
      [0, STRING + 0.54],
    ]
  );
  b.use(WHITE);
  wall.moulding(
    [0, length],
    [
      [0, 5.02],
      [0.12, 5.06],
      [0.12, 5.18],
      [0, 5.24],
    ]
  );

  // The plain wall on top, a little way back.
  wall.block([0.08, length - 0.08], [PIERS - 0.4, TOP], -0.1, -0.7);
  wall.block([0, length], [PIERS - 0.1, PIERS], 0, -0.3);
  returns(wall, WHITE, [-1.5, PIERS]);
}

/** The verandah, the boards under its edge, and its posts. */
function verandah(wall: Elevation) {
  const { b, length } = wall;
  const reach = 2.75;
  const all: Span = [0.02, length - 0.02];
  bullnose(wall, all, {
    high: FOOT,
    low: 3.24,
    reach,
    paint: GREEN,
    rib: 0x525252,
    gutter: 0x545454,
  });

  b.use(DARK);
  wall.block([0.05, 7.62], [2.5, 3.16], reach, reach - 0.06);
  b.use(0x3e3e3e);
  wall.block([7.62, length - 0.05], [2.5, 3.16], reach, reach - 0.06);
  b.use(0xb8b8b8);
  wall.block([8.9, length - 0.1], [2.46, 3.2], reach + 0.03, reach);
  b.use(0x3e3e3e);
  wall.block([9, length - 0.2], [2.52, 3.14], reach + 0.04, reach);

  const lines = [3.2, 7.9, 12.6];
  b.use(0x9a9a9a);
  posts(wall, lines, reach - 0.12, ground, 2.52, 0.05);
  b.use(0x5a5a5a);

  for (const u of lines) {
    wall.block(
      around(u, 0.13),
      [ground(u) - 0.2, ground(u) + 0.24],
      reach + 0.01,
      reach - 0.25
    );
    wall.block(
      around(u, 0.09),
      [ground(u) + 0.24, ground(u) + 0.95],
      reach - 0.03,
      reach - 0.21
    );
  }

  for (const u of lines)
    wall.block(around(u, 0.1), [2.3, 2.42], reach - 0.02, reach - 0.22);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const [wall] = fronts(b, LINE);
  const { length } = wall;

  front(wall, glass);
  verandah(wall);
  shopRow(
    wall,
    glass,
    [
      { u: [0.35, 1.35], dark: true },
      { u: [1.8, 3.4], across: 2 },
      { u: [3.55, 4.6], door: true, across: 1 },
      { u: [5.4, 6.9], across: 1 },
      { u: [7.05, 8.25], door: true },
      { u: [8.4, 9.4], across: 1 },
      { u: [10.3, 11.8], door: true },
      { u: [12, 14.4], across: 2 },
    ],
    {
      foot: ground,
      top: 2.72,
      up: FOOT,
      tone: 0x4c4c4c,
      frame: 0x424242,
      riser: 0.4,
      seed: 83,
    }
  );
  lamps(wall, [0.5, length - 0.5], 2.95, 1.3, 3.4);

  // The back wing's windows, and the ones beside it.
  const back = new Elevation(b, [6.3, 11.5], [12.3, -1.9]);
  plainWindows(
    back,
    glass,
    [
      [3.35, 4.1],
      [5.3, 6.05],
      [11.7, 12.35],
    ].flatMap(([l, r]): Opening[] => [
      { u: [l, r], y: [10.75, 12.6] },
      { u: [l, r], y: [6.85, 8.7] },
    ]),
    { paint: 0x8a8a8a, sill: WHITE, grid: [2, 4] }
  );

  return { solid: b.build(), glass: glass.build() };
}

export const alexandraBuilding: Civic = {
  id: "alexandra-building",
  name: "Alexandra Building",
  osm: 261173688,
  site: [1748652.2, 5427057.5, 12.1],
  // One awning runs on over the theatre next door in the council's survey.
  gone: [
    {
      outline: footway(
        [
          [-5.92, -11.03],
          [-16.19, 11.98],
        ],
        3.7
      ),
      high: 4.5,
    },
  ],
  create,
};
