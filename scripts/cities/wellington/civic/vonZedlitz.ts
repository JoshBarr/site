import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { sheet } from "./axes";
import type { Elevation, Opening, Span } from "./elevation";
import { kelburn, plantRoom, tower } from "./kelburnTowers";
import { patch } from "./officeFronts";
import type { Civic } from "./types";

// The von Zedlitz Building, Victoria University: the Murphy Building's twin,
// painted slate grey with its windows' frames in timber, behind a brick wall
// on Kelburn Parade.
//
// The storeys, bays and plant room, and the ducts across the roof, were
// measured off the council's aerial photos (2022 and 2025). Its colours, the
// brick wall with its one low window and the entrance beside it are from a
// photo from across the street of June 2026 by Panamitsu, on Wikimedia
// Commons.
//
// Guessed: the brick storey's north and south sides, and all that's behind
// the glass.

const WALL = 0x606060;
const TIMBER = 0x8a8a8a;
const BRICK = 0x686868;
const COPING = 0x7a7a7a;
const DUCT = 0x9a9a9a;
const DARK = 0x3a3a3a;
const PALE = 0xb4b4b4;

const { at, block, outline, side } = kelburn;

const [SOUTH, NORTH] = [-11.6, 9.98];
const [WEST, EAST] = [-9.6, 12.15];

/** The brick storey that the tower stands on, out to the footpath. */
const YARD = { u: [-14.6, 11.4], v: [-10, 15.25] } satisfies Record<
  string,
  Span
>;

const TOP = 2.95;

function podium(b: ModelBuilder) {
  const [s, n] = YARD.u;
  const [w, e] = YARD.v;

  b.use(0x505050);
  sheet(b, [at(s, w, 2.5), at(s, e, 2.5), at(n, e, 2.5), at(n, w, 2.5)]);

  const street = side(b, [s, e], [n, e]);
  const court = side(b, [s, w], [s, e]);

  const walls: [Elevation, Opening[]][] = [
    [street, [{ u: [2.2, 5.1], y: [0.5, 1.75] }]],
    [
      court,
      [
        { u: [16.4, 18.4], y: [-2.2, 1.6] },
        { u: [19.4, 23.4], y: [-0.2, 1.6] },
      ],
    ],
    [side(b, [n, e], [n, w]), [{ u: [2.2, 3.8], y: [0.6, 1.6] }]],
    [side(b, [n, w], [s, w]), []],
  ];

  for (const [wall, holes] of walls) {
    const long = wall.length;
    b.use(BRICK);
    wall.skin([0, long], [-5, TOP - 0.1], 0, holes, -0.3);
    patch(wall, [0, long], [2.5, TOP - 0.1], -0.25);

    for (const {
      u: [l, r],
      y: [low, high],
    } of holes) {
      b.use(DARK, 0x303030);
      patch(wall, [l, r], [low, high], -0.28);
      b.use(TIMBER);

      const bars = Math.max(1, Math.round((r - l) / 0.95));

      for (let i = 0; i <= bars; i++) {
        const u = l + ((r - l) * i) / bars;
        patch(wall, [u - 0.04, u + 0.04], [low, high], -0.25);
      }
    }

    // Its coping is a course of bricks on edge.
    b.use(COPING);
    wall.block([-0.03, long + 0.03], [TOP - 0.1, TOP], 0.03, -0.26);
  }

  // The building's name, on a board by the corner and at the far end.
  for (const [wall, u] of [
    [street, street.length - 3],
    [court, court.length - 1.2],
  ] satisfies [Elevation, number][]) {
    b.use(0x4c4c4c);
    wall.block([u - 0.95, u + 0.95], [0.75, 1.75], 0.05);
    b.use(PALE);

    for (const [text, y] of [
      ["VON ZEDLITZ", 1.33],
      ["BUILDING", 0.96],
    ] as const)
      wall.letters(text, [u, y, 0.055], 0.21, { flat: true, depth: 0.01 });
  }
}

function roof(b: ModelBuilder) {
  plantRoom(b, [-5.95, 4.2], [-3.85, 6.35], [30.1, 31.4, 33.55, 35.7], WALL);

  // A duct on legs goes out from each side of the plant room to the edge.
  b.use(DUCT);

  for (const [us, vs] of [
    [
      [4, 9.2],
      [1.5, 2.6],
    ],
    [
      [-11, -5.8],
      [1.4, 2.5],
    ],
    [
      [-2.5, -1.4],
      [6.2, 11.4],
    ],
    [
      [-2.6, -1.5],
      [-9, -3.7],
    ],
  ] satisfies [Span, Span][]) {
    block(b, us, vs, [30.55, 31.15]);

    const long = us[1] - us[0] > vs[1] - vs[0];

    for (const t of [0.15, 0.85]) {
      const u = long ? us[0] + (us[1] - us[0]) * t : (us[0] + us[1]) / 2;
      const v = long ? (vs[0] + vs[1]) / 2 : vs[0] + (vs[1] - vs[0]) * t;
      block(b, [u - 0.2, u + 0.2], [v - 0.2, v + 0.2], [30.1, 30.6]);
    }
  }

  // A hatch on the plant room, and a mast.
  b.use(0x8a8a8a);
  block(b, [-1.4, 0.3], [2.6, 3.4], [35.65, 36.05]);

  const mast: Vec = at(-3.6, 1.2, 35.7);
  b.cylinder(mast, [mast[0], 37.4, mast[2]], 0.04);
}

function build() {
  const b = new ModelBuilder();

  tower(b, {
    south: SOUTH,
    north: NORTH,
    west: WEST,
    east: EAST,
    foot: 0,
    head: 28.9,
    crown: 30.5,
    storeys: 9,
    seed: 17,
    tones: { wall: WALL, sill: 0x6a6a6a, frame: TIMBER, spandrel: 0x505050 },
  });

  roof(b);
  podium(b);

  return { solid: b.build() };
}

export const vonZedlitz: Civic = {
  id: "von-zedlitz",
  name: "von Zedlitz Building",
  osm: 918607491,
  site: [1748050.8, 5427774.5, 89.6],
  instead: "building",
  joined: true,
  gone: [
    {
      outline: outline([
        [-14.9, -9.8],
        [11.7, -9.8],
        [11.7, 15.6],
        [-14.9, 15.6],
      ]),
      high: 45,
    },
  ],
  create: build,
};
