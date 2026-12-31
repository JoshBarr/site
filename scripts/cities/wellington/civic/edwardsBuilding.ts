import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import {
  balustrade,
  course,
  pilaster,
  sashes,
  scroll,
  shops,
  verandah,
} from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, patch } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { ahead, ledge } from "./taranakiParts";
import { wire } from "./teAroParts";
import type { Civic } from "./types";

// Edwards' Building of 1907, by Te Aro Park at 131 Manners Street: a tall thin
// front of three windows to a floor, with an old chimney at its corner.
//
// The front's off an agent's photo of about 2024, Wainuiomartian's from the
// park of 2023 and Entropy1963's. The fire escape on Lukes Lane is off an
// agent's photo of the building over the lane, which shows only some of it.
//
// Guessed: the doors on to the fire escape, how deep the mouldings are, and
// what the shop looks like under its verandah. The back's not been seen.

const WALL = 0x8a8a8a;
const SURROUND = 0x6c6c6c;
const CREAM = 0xaaaaaa;
const BROWN = 0x707070;
const BRICK = 0x5e5e5e;
const SASH = 0x8c8c8c;
const IRON = 0x505050;
const DARK = 0x3e3e3e;

const LEFT: Place = [-7.75, 0.48];
const RIGHT: Place = [-0.83, 5.55];
const LANE: Place = [0.48, -11.02];
const BACK: Place = [8.41, -6.49];

const COLUMNS = [2.05, 4.29, 6.53];
const PILASTERS = [0.28, 0.86, 3.17, 5.41, 7.72, 8.3];

const FLOORS: Span[] = [
  [5.7, 8.3],
  [9.85, 12.05],
  [13.75, 15.75],
];

const OUT = 0.2;

const hole = (u: number, floor: number): Opening => ({
  u: around(u, 0.52),
  y: FLOORS[floor],
});

/** A frame with ears at its head, and two blocks over it. */
function eared(wall: Elevation, { u: [l, r], y: [low, high] }: Opening) {
  const { b } = wall;

  b.use(SURROUND);
  wall.block([l - 0.2, l], [low, high], OUT + 0.08, OUT, "upright");
  wall.block([r, r + 0.2], [low, high], OUT + 0.08, OUT, "upright");
  wall.block([l - 0.32, r + 0.32], [high, high + 0.3], OUT + 0.1, OUT);
  wall.block([l - 0.32, l - 0.2], [high - 0.42, high], OUT + 0.08, OUT, "hung");
  wall.block([r + 0.2, r + 0.32], [high - 0.42, high], OUT + 0.08, OUT, "hung");
}

function windows(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const holes = COLUMNS.flatMap((u) => [0, 1, 2].map((i) => hole(u, i)));

  b.use(WALL);
  wall.skin([-OUT, length], [4.6, 16.75], OUT, holes, -0.02);

  for (const each of holes)
    sashes(wall, glass, each, {
      v: 0.08,
      paint: SASH,
      meet: 0.5,
      frame: 0.06,
      lit: 0.4,
    });

  for (const u of COLUMNS) {
    const [first, second, third] = [0, 1, 2].map((i) => hole(u, i));

    // The first floor's have a hood, on a scroll at each side.
    b.use(SURROUND);
    wall.surround(first, 0.16, OUT + 0.07, OUT);
    wall.moulding(around(u, 0.95), [
      [OUT, 8.72],
      [OUT + 0.3, 8.76],
      [OUT + 0.36, 8.9],
      [OUT, 9],
    ]);

    for (const side of [-0.74, 0.74])
      scroll(wall, u + side, [8, 8.76], 0.09, 0.26, OUT);
    ledge(wall, first.u, first.y[0], { out: OUT + 0.22, back: OUT, past: 0.3 });

    for (const side of [-0.6, 0.6])
      wall.block(around(u + side, 0.08), [5.3, 5.56], OUT + 0.16, OUT);

    eared(wall, second);
    b.use(DARK);

    for (const side of [-0.3, 0.3])
      wall.block(around(u + side, 0.09), [12.35, 12.62], OUT + 0.16, OUT);
    b.use(SURROUND);
    ledge(wall, second.u, second.y[0], {
      out: OUT + 0.18,
      back: OUT,
      past: 0.3,
    });

    eared(wall, third);
    ledge(wall, third.u, third.y[0], {
      out: OUT + 0.16,
      back: OUT,
      past: 0.26,
    });
  }

  for (const u of PILASTERS)
    pilaster(wall, u, 0.17, [13.45, 16.75], OUT + 0.14, {
      tone: CREAM,
      back: OUT,
      order: "scrolls",
    });
}

/** The strings between floors, and the cornice, round on to the lane. */
function ledges(b: ModelBuilder, line: readonly Place[]) {
  for (const [tone, outline] of [
    [
      BROWN,
      [
        [0, 4.75],
        [OUT + 0.12, 4.8],
        [OUT + 0.12, 5.1],
        [OUT, 5.16],
      ],
    ],
    [
      CREAM,
      [
        [OUT, 9.1],
        [OUT + 0.14, 9.16],
        [OUT + 0.14, 9.36],
        [OUT, 9.44],
      ],
    ],
    [
      BROWN,
      [
        [OUT, 12.98],
        [OUT + 0.24, 13.04],
        [OUT + 0.36, 13.2],
        [OUT + 0.36, 13.32],
        [OUT, 13.42],
      ],
    ],
    [
      BROWN,
      [
        [OUT, 16.72],
        [OUT + 0.2, 16.76],
        [OUT + 0.2, 16.98],
        [OUT + 0.12, 17],
      ],
    ],
    [
      CREAM,
      [
        [OUT + 0.12, 17],
        [OUT + 0.12, 17.38],
        [OUT + 0.2, 17.4],
      ],
    ],
    [
      BROWN,
      [
        [OUT + 0.2, 17.4],
        [OUT + 0.5, 17.48],
        [OUT + 0.62, 17.66],
        [OUT + 0.62, 17.74],
        [OUT - 0.1, 17.82],
      ],
    ],
  ] satisfies [number, Span[]][]) {
    b.use(tone);
    course(b, line, outline);
  }
}

function parapet(wall: Elevation) {
  const { b, length } = wall;

  b.use(CREAM);
  wall.row([0.05, length], [17.22, 17.4], OUT + 0.32, 0.24, 0.12, OUT + 0.1);

  const blocks = [0.25, 3.0, 5.6, length - 0.25];

  for (const [i, u] of blocks.entries()) {
    b.use(CREAM);
    wall.block(around(u, 0.27), [17.75, 18.72], OUT + 0.06, OUT - 0.35);
    b.use(BROWN);
    wall.block(around(u, 0.33), [18.7, 18.86], OUT + 0.12, OUT - 0.4);

    if (i)
      balustrade(
        wall,
        [blocks[i - 1] + 0.27, u - 0.27],
        [17.78, 18.7],
        OUT - 0.02,
        {
          tone: CREAM,
          every: 0.3,
        }
      );
  }

  // Big brackets under the string below the top floor.
  b.use(BROWN);

  for (const u of [0.55, 3.17, 5.41, 8.02])
    scroll(wall, u, [12.25, 13], 0.14, 0.3, OUT);
}

/** The chimney at the front corner, its pots, and the iron that stays it. */
function chimney(wall: Elevation) {
  const { b, length } = wall;
  const u = length - 0.62;

  b.use(0x4e4e4e);
  wall.block(around(u, 0.52), [17.9, 20.5], -0.35, -1.6);
  wall.block(around(u, 0.62), [20.2, 20.35], -0.25, -1.7);
  b.use(0x5a5a5a);
  wall.block(around(u, 0.66), [20.5, 20.7], -0.2, -1.74);
  b.use(BROWN);
  b.sides = 7;

  for (const v of [-0.6, -0.97, -1.34])
    b.cylinder(wall.at([u, 20.68, v]), wall.at([u, 21.25, v]), 0.13);
  b.sides = 8;
  b.use(IRON);
  wire(b, wall.at([u - 0.5, 20.1, -0.5]), wall.at([5.2, 18.7, -0.1]), 0.028);
}

/** The brick wall to the next building, which only comes up to its middle. */
function party(wall: Elevation) {
  const { b, length } = wall;

  b.use(BRICK);
  patch(wall, [0, length], [7.9, 18.82], 0.03);
  b.use(0x767676);

  // Old paint that's worn off in places.
  for (const [u, y] of [
    [
      [4.4, 7.2],
      [14.6, 18.2],
    ],
    [
      [7.2, 9.6],
      [15.8, 18.4],
    ],
    [
      [9.6, 11.4],
      [13.9, 16.9],
    ],
    [
      [5.2, 8.6],
      [12.9, 14.6],
    ],
  ] satisfies [Span, Span][])
    patch(wall, u, y, 0.036);
  b.use(0x525252);

  for (let y = 8.4; y < 18.6; y += 0.62)
    patch(wall, [0, length], around(y, 0.012), 0.042);

  b.use(DARK);
  wall.block([0.6, 4.2], [12.6, 16.2], 0.16, 0.03);
  b.use(0x6a6a6a);
  wall.block([-0.05, length], [18.74, 18.9], 0.1, -0.35);
}

/** An iron balcony: its floor, rails, and the door it's for. */
function landing(wall: Elevation, [l, r]: Span, y: number) {
  const { b } = wall;
  const out = 1.02;

  b.use(IRON);
  wall.block([l, r], [y - 0.09, y], out, 0.04);

  for (const up of [0.5, 1]) {
    wire(b, wall.at([l, y + up, out]), wall.at([r, y + up, out]), 0.022);

    for (const u of [l, r])
      wire(b, wall.at([u, y + up, 0.04]), wall.at([u, y + up, out]), 0.022);
  }

  const posts = Math.round((r - l) / 0.55);

  for (let i = 0; i <= posts; i++) {
    const u = l + ((r - l) * i) / posts;
    wire(b, wall.at([u, y, out]), wall.at([u, y + 1, out]), 0.016);
  }

  for (const u of [l + 0.2, r - 0.2])
    wire(b, wall.at([u, y - 0.9, 0.04]), wall.at([u, y - 0.05, out]), 0.03);
}

function flight(wall: Elevation, from: Vec, to: Vec) {
  const { b } = wall;

  const at = (t: number, v: number): Vec =>
    wall.at([
      from[0] + (to[0] - from[0]) * t,
      from[1] + (to[1] - from[1]) * t,
      v,
    ]);

  b.use(IRON);

  for (const v of [0.35, 0.95]) wire(b, at(0, v), at(1, v), 0.045);

  for (let i = 1; i < 12; i++)
    wire(b, at(i / 12, 0.35), at(i / 12, 0.95), 0.03);
}

/** Lukes Lane's side: plain plaster, a paler top, and the fire escape. */
function lane(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const levels = [5.6, 9.4, 13.3];
  const span: Span = [9.3, 12.9];

  b.use(WALL);
  patch(wall, [0, length + OUT], [6.4, 18.8], 0.04);
  b.use(0x707070);
  patch(wall, [0, length + OUT], [-1.2, 6.4], 0.045);
  b.use(CREAM);
  wall.block([0, length - 0.4], [18.72, 18.86], 0.1, -0.35);

  for (const y of levels) {
    landing(wall, span, y);

    const door: Opening = { u: [11.6, 12.5], y: [y + 0.02, y + 2.1] };

    sashes(wall, glass, door, {
      v: 0.1,
      paint: 0x5c5c5c,
      meet: 0.45,
      lit: 0.3,
    });
    b.use(SURROUND);
    wall.surround(door, 0.1, 0.15, 0.04);
  }

  flight(wall, [9.6, 13.3, 0], [12, 9.4, 0]);
  flight(wall, [12.4, 9.4, 0], [9.8, 5.6, 0]);
  wall.b.use(IRON);

  for (const v of [0.6, 0.95])
    wire(b, wall.at([9.1, 5.6, v]), wall.at([9.1, 2.6, v]), 0.03);

  b.sides = 6;
  b.use(0x5a5a5a);
  b.cylinder(wall.at([8.4, 0, 0.14]), wall.at([8.4, 18.2, 0.14]), 0.06);
  b.sides = 8;
}

function street(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;

  shops(
    wall,
    glass,
    [
      { span: [0.5, 4.7], door: [3.7, 4.6], over: 4, seed: 7 },
      { span: [5.1, 6.7], over: 2, seed: 13 },
    ],
    {
      foot: () => 0.1,
      top: 3.4,
      v: 0.32,
      tone: 0x565656,
      frame: 0x707070,
      transom: 0.5,
    }
  );

  // The door up to the floors above.
  b.use(0xa6a6a6);
  patch(wall, [7.05, 8.45], [0, 3.6], 0.33);
  b.use(0x7c7c7c);
  wall.block([7.35, 8.2], [0.12, 2.25], 0.37, 0.33);
  b.use(WALL);
  patch(wall, [-0.2, length], [3.7, 4.8], 0.3);

  verandah(wall, [0.05, length - 0.02], {
    out: 2.45,
    edge: [3.55, 4.25],
    soffit: 3.6,
    from: 0.3,
    board: 0x4a4a4a,
    rods: [0.55, 3.17, 5.41, 8.02].map((u) => [u, 5.7] as const),
    lamps: [2, 5.8],
  });
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const front = new Elevation(b, LEFT, RIGHT);
  const side = new Elevation(b, LANE, LEFT);

  windows(front, glass);
  ledges(b, [side.place(side.length - 0.5, 0), LEFT, RIGHT]);
  parapet(front);
  chimney(front);
  street(front, glass);
  party(new Elevation(b, RIGHT, BACK));
  lane(side, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const edwardsBuilding: Civic = {
  id: "edwards-building",
  name: "Edwards' Building",
  osm: 914048741,
  site: [1748903.4, 5427308.3, 3.7],
  gone: [{ outline: ahead(LEFT, RIGHT, [0.4, 9.8], 3), high: 5 }],
  create,
};
