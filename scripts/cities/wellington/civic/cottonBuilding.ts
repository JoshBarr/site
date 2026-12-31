import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { sheet } from "./axes";
import type { Span } from "./elevation";
import {
  bays,
  CAMPUS,
  crossRoof,
  DARK,
  panes,
  STOREY,
  WHITE,
} from "./kelburnScience";
import { rod } from "./majesticCentre";
import { around, bar, patch } from "./officeFronts";
import type { Place } from "./plan";
import type { Civic } from "./types";

// The Cotton Building, Victoria University's long science block of 1979: a slab
// of six storeys, white concrete columns and ledges with brick or dark
// aggregate between, with a lower wing along its uphill side.
//
// All of it is measured off the council's textured model of 2022, square on and
// from above: the bays, the round bronze stairs, the striped lift shaft, the
// steel frames over the gap between slab and wing, the wing's stepped roof and
// brick lift tower. The roofs were checked against its aerial photo of 2025.
//
// Guessed: how far the glass is set back, the two sides in the gap, which are
// hardly seen, the foot of the north stair, and which windows are lit.

const BRICK = 0x5e5e5e;
const AGGREGATE = 0x565656;
const CONCRETE = 0x989898;
const ROOF = 0x6c6c6c;
const TIN = 0x545454;
const RIDGE = 0x4a4a4a;
const BRONZE = 0x424242;
const STEEL = 0xb0b0b0;
const PLINTH = 0x7a7a7a;

/** The slab's two long sides. */
const EAST = 6.42;
const WEST = -10.5;

/** Its parts along the hill: dark ones, a set-back joint, and brick ones. */
const SOUTH: Span = [-56.2, -23.8];
const NORTH: Span = [-18.8, 33.4];

const NORTH_SILLS = [15.95, 12.23, 8.51, 4.79];
const SOUTH_SILLS = [16.6, 12.88, 9.16, 5.44, 1.72];

const NORTH_PIERS = [-18.1, -11.8, -5.1, 1.5, 5.6, 12.2, 18.9, 25.55, 32.2];
const SOUTH_PIERS = [-55.5, -48.8, -42.1, -35.45, -31.55, -24.9];

const { side, block, deck, at } = CAMPUS;

/** The long sides, by the way each faces. */
function slab(b: ModelBuilder) {
  for (const [v, east, ground] of [
    [EAST, true, -5.5],
    [WEST, false, -1.5],
  ] as const) {
    const wall = ([from, to]: Span, back = 0) =>
      east
        ? side(b, [from, v - back], [to, v - back])
        : side(b, [to, v + back], [from, v + back]);

    const along = ([from, to]: Span, places: readonly number[]) =>
      places.map((u) => (east ? u - from : to - u)).toSorted((p, q) => p - q);

    // The stairs stand in front of one bay on each part of the east side, and
    // of one on the west.
    const north = wall(NORTH);
    const seed = east ? 100 : 700;

    bays(north, {
      piers: along(NORTH, NORTH_PIERS),
      sills: NORTH_SILLS,
      fascia: [19.4, 21.8],
      foot: -0.6,
      pier: BRICK,
      spandrel: 0x4e4e4e,
      skip: east ? [3] : [],
      seed,
    });

    // The lowest floor has taller windows, under a white band.
    panes(north, { u: [0.3, north.length - 0.3], y: [-0.3, 2.62] }, -0.86, {
      rooms: 14,
      frames: 31,
      seed: seed + 60,
    });

    b.use(WHITE);
    bar(north, [0, north.length], [2.6, 3.45], -0.02, -0.9);
    b.use(0x4e4e4e);
    patch(north, [0, north.length], [3.4, 4.85], -0.7);
    b.use(PLINTH);
    bar(north, [0, north.length], [ground - 1.5, -0.3], 0.02, -1);

    const south = wall(SOUTH);

    bays(south, {
      piers: along(SOUTH, SOUTH_PIERS),
      sills: SOUTH_SILLS,
      fascia: [19.35, 21],
      foot: 0.4,
      pier: AGGREGATE,
      spandrel: BRICK,
      rail: true,
      skip: [east ? 3 : 1],
      seed: seed + 300,
    });

    b.use(PLINTH);
    bar(south, [0, south.length], [ground, 0.6], 0, -1);

    // The joint between them is set back, its floors a little lower.
    const joint = wall([SOUTH[1], NORTH[0]], 0.7);
    const span: Span = [0, joint.length];

    for (const [i, sill] of [15.7, 11.98, 8.26, 4.54, 0.82].entries()) {
      b.use(WHITE);

      joint.moulding(
        span,
        [
          [-0.4, sill],
          [0, sill],
          [0, sill + 0.34],
          [-0.35, sill + 0.98],
        ],
        false
      );

      panes(joint, { u: span, y: [sill + 0.95, sill + 2.5] }, -0.36, {
        rooms: 2,
        frames: 3,
        frame: 0x8c8c8c,
        seed: seed + 500 + i,
      });

      b.use(BRICK);
      patch(joint, span, [sill + 2.5, sill + STOREY], -0.2);
    }

    b.use(WHITE);
    bar(joint, span, [18.6, 19.7], 0.05, -0.5);
    b.use(PLINTH);
    patch(joint, span, [ground, 0.85], 0);
  }
}

/** A round stair in bronze glass, half out of the wall. */
function turret(b: ModelBuilder, middle: Place, foot: number) {
  const SIDES = 12;
  const radius = 2;

  const ring = (r: number, y: number) =>
    Array.from({ length: SIDES }, (_, i): Vec => {
      const angle = (i / SIDES) * Math.PI * 2;

      return at(
        middle[0] + Math.cos(angle) * r,
        middle[1] + Math.sin(angle) * r,
        y
      );
    });

  const band = (r: number, low: number, high: number) =>
    b.loft([ring(r, low), ring(r, high)], { caps: false });

  for (let y = foot, i = 0; y < 22; y += STOREY / 2, i++) {
    const top = Math.min(y + STOREY / 2, 22.2);
    b.use(BRONZE, i % 3 === 1 ? 0x3c3c3c : 0x181818);
    band(radius, y, top - 0.22);
    b.use(i % 2 ? 0x9c9c9c : 0x5a5a5a);
    band(radius + 0.07, top - 0.24, top);
  }

  b.use(RIDGE);
  b.loft([ring(radius + 0.12, 22.2), ring(0.3, 23.2)]);
}

function stairs(b: ModelBuilder) {
  turret(b, [-33.5, EAST + 0.9], -3);
  turret(b, [-33.5, WEST - 0.9], 0);

  // The square one on the east side is in half-storey stripes.
  for (let y = -6, i = 0; y < 21.9; y += STOREY / 2, i++) {
    const top = Math.min(y + STOREY / 2, 22);
    const span: Span = [2.75, 5.95];

    if (i % 2) {
      b.use(DARK, i % 4 === 1 ? 0x303030 : 0x0c0c0c);
      block(b, span, [EAST - 1, 8.7], [y, top]);
    } else {
      b.use(WHITE);
      block(b, [span[0] - 0.05, span[1] + 0.05], [EAST - 1, 8.8], [y, top]);
    }
  }

  // The north end's is glass between white posts, its flights showing.
  const [near, far]: Span = [33.4, 37.9];
  const [west, east]: Span = [-6.3, 2.1];

  const walls = [
    side(b, [near, east], [far, east]),
    side(b, [far, east], [far, west]),
    side(b, [far, west], [near, west]),
  ];

  walls.forEach((wall, k) => {
    for (const [i, y] of [-0.3, 3.5, 7.3, 11.1, 14.9].entries())
      panes(
        wall,
        { u: [0, wall.length], y: [y, Math.min(y + 3.55, 18.6)] },
        -0.05,
        {
          frames: k === 1 ? 5 : 2,
          frame: WHITE,
          wide: 0.12,
          lit: 0.75,
          glow: 0x58,
          seed: 900 + i,
        }
      );

    b.use(WHITE);

    for (const y of [3.3, 7.1, 10.9, 14.7])
      bar(wall, [0, wall.length], [y, y + 0.3], 0.05, -0.05);

    bar(wall, [-0.15, wall.length + 0.15], [18.5, 19.7], 0.16, -0.4);
    b.use(BRICK);
    patch(wall, [0, wall.length], [-9, -0.3], 0);
  });

  b.use(WHITE);

  for (const v of [west, east])
    block(b, [far - 0.2, far + 0.14], [v - 0.17, v + 0.17], [-6, 19.6]);

  // Its flights, going up behind the end wall's glass.
  b.use(0xa8a8a8);

  for (let i = 0; i < 9; i++) {
    const low = 0.2 + i * 1.88;
    const [a, c] = i % 2 ? [east - 0.8, west + 0.8] : [west + 0.8, east - 0.8];
    const out = far + 0.02;

    b.polygon(at(far - 5, -2, low + 1), [
      at(out, a, low),
      at(out, c, low + 1.88),
      at(out, c, low + 2.12),
      at(out, a, low + 0.24),
    ]);
  }

  b.use(ROOF);
  deck(b, [near, far], [west, east], 19.6);
}

/** The slab's ends, and the terrace round the north one. */
function endWalls(b: ModelBuilder) {
  const north = side(b, [NORTH[1], EAST], [NORTH[1], WEST]);

  for (const [i, span] of [
    [0.1, EAST - 2.1],
    [EAST + 6.3, north.length - 0.1],
  ].entries()) {
    b.use(BRICK);
    patch(north, [span[0], span[1]], [-7, 19.5], -0.3);

    for (const sill of NORTH_SILLS) {
      b.use(WHITE);
      bar(north, [span[0], span[1]], [sill - 0.1, sill + 0.9], 0, -0.3);

      panes(
        north,
        { u: [span[0] + 0.3, span[1] - 0.3], y: [sill + 0.9, sill + 2.75] },
        -0.26,
        { frames: 2, seed: 960 + i * 7 + sill }
      );
    }
  }

  b.use(WHITE);
  north.block([0, north.length], [19.4, 21.8], 0.1, -0.6);

  // MacDiarmid's link hides most of the south end.
  const south = side(b, [SOUTH[0], WEST], [SOUTH[0], EAST]);
  b.use(DARK);
  patch(south, [0, south.length], [-3, 20.5], 0);
  b.use(WHITE);

  for (const sill of SOUTH_SILLS)
    south.block([0.3, south.length - 0.3], [sill, sill + 0.55], 0.2);

  for (const u of [0.35, 5.8, 11.3, south.length - 0.35])
    south.block(around(u, 0.25), [-3, 20], 0.3, 0, "upright");

  south.block([0, south.length], [19.35, 21], 0.12, -0.6);

  const edge: Place[] = [
    [29.2, -14.7],
    [36.6, -15],
    [39.8, -11.5],
    [40, 3.4],
    [37.2, 6],
    [31.3, 6.4],
  ];

  b.use(CONCRETE);
  sheet(
    b,
    edge.map(([u, v]) => at(u, v, -0.3))
  );

  edge.slice(1).forEach((to, i) => {
    const wall = side(b, to, edge[i]);
    b.use(BRICK);
    patch(wall, [0, wall.length], [-9, -1], 0);
    b.use(WHITE);
    bar(wall, [0, wall.length], [-1.1, 0.7], 0.12, -0.25);
  });
}

function slabRoof(b: ModelBuilder) {
  b.use(ROOF);
  deck(b, NORTH, [WEST + 0.5, EAST - 0.5], 21.45);
  deck(b, [SOUTH[1], NORTH[0]], [WEST + 0.9, EAST - 0.9], 19.6);
  b.use(TIN);
  deck(b, [SOUTH[0], SOUTH[1]], [WEST + 0.5, EAST - 0.5], 20.7);

  // A walkway over it, and the seams of its sheets.
  b.use(0x5e5e5e);

  for (let u = -15; u < 33; u += 3.4)
    deck(b, [u, u + 0.12], [WEST + 0.7, EAST - 0.7], 21.49);

  // The wall over the lower roof at each end of the taller part.
  b.use(WHITE);
  block(b, [NORTH[0], NORTH[0] + 0.3], [WEST + 0.6, EAST - 0.6], [19, 21.8]);

  // The plant room, dark, with small roof lights and coolers beside it.
  b.use(RIDGE);
  block(b, [-5.4, 13.5], [-5.2, 0.1], [21.4, 24.6]);
  b.use(DARK);

  for (const [u, wide] of [
    [-3.5, 2],
    [1.2, 3.4],
    [7, 3.4],
  ])
    block(b, [u, u + wide], [-5.3, -5.1], [22, 24.1]);

  b.use(0xa8a8a8);

  for (const u of [-4, -2.6, 3.4, 5, 10.8, 12.2])
    for (const v of [-4.3, -0.9])
      block(b, [u, u + 0.32], [v, v + 0.32], [24.6, 24.75]);

  b.use(STEEL);
  block(b, [-2.6, 1], [1.4, 3], [21.4, 22.6]);
  b.use(DARK);
  block(b, [2.6, 5.9], [0.1, EAST - 1], [21.4, 22.2]);

  // The hipped roof over the lecture rooms, with a lantern let into it.
  const eaves: Vec[] = [
    at(-43.3, -9.7, 20.7),
    at(-24.1, -9.7, 20.7),
    at(-24.1, 5.6, 20.7),
    at(-43.3, 5.6, 20.7),
  ];

  const ridge: Vec[] = [
    at(-37.4, -2.6, 23.3),
    at(-30, -2.6, 23.3),
    at(-30, -1.4, 23.3),
    at(-37.4, -1.4, 23.3),
  ];

  b.use(0x5a5a5a);
  b.loft([eaves, ridge]);
  b.use(CONCRETE);
  block(b, [-35.8, -29.8], [-4.4, 1.4], [22, 24]);
  b.use(0x6e6e6e, 0x141414);
  deck(b, [-35.4, -30.2], [-4, 1], 24.03);
}

/** The wing's front along the service road. */
function wingFront(b: ModelBuilder) {
  const FACE = -38.6;
  const front = side(b, [-12.4, FACE], [-54.7, FACE]);
  const along = (u: number) => -12.4 - u;
  const piers = [-11.9, -17.9, -24.55, -31.2, -35.5, -41.85, -48.5];
  const end: Span = [0, front.length];
  const LIT = { lit: 0.35, frame: WHITE };

  b.use(AGGREGATE);
  patch(front, end, [-1, 12], -1.1);

  piers.slice(1).forEach((pier, i) => {
    // The brick lift tower's in front of this one.
    if (i === 3) return;
    const span: Span = [along(piers[i]) + 0.9, along(pier) - 0.9];

    panes(front, { u: span, y: [9, 11.2] }, -0.9, {
      rooms: 2,
      frames: 6,
      frame: 0x4c4c4c,
      wide: 0.1,
      seed: 40 + i,
    });

    panes(front, { u: span, y: [6.3, 7.3] }, -0.6, {
      rooms: 2,
      frames: 3,
      seed: 50 + i,
      ...LIT,
    });

    panes(front, { u: span, y: [0.6, 3.6] }, -0.9, {
      rooms: 2,
      frames: 5,
      rails: [2.4],
      lit: 0.6,
      seed: 60 + i,
    });

    b.use(0xc4c4c4);

    // Fins over the top windows.
    for (let k = 1; k < 7; k++)
      front.block(
        around(span[0] + ((span[1] - span[0]) * k) / 7, 0.05),
        [9.1, 11.2],
        0,
        -0.6,
        "upright"
      );

    b.use(WHITE);
    bar(front, span, [8.3, 8.75], -0.3, -1.1);
    bar(front, span, [5.75, 6.3], -0.1, -1.1);
    bar(front, span, [4, 4.45], -0.1, -1.1);
    bar(front, span, [-1, 0.6], -0.2, -1.1);
  });

  for (const pier of piers) {
    if (pier === -35.5) continue;
    b.use(AGGREGATE);
    const middle = along(pier);
    patch(front, around(middle, 0.7), [-1, 11.2], -0.45);
    b.use(WHITE);

    for (const side of [-1, 1])
      front.block(
        around(middle + side * 0.88, 0.18),
        [-1, 11.3],
        0.14,
        -1.1,
        "upright"
      );
  }

  b.use(WHITE);
  front.block(end, [7.35, 8.2], 0.62, -0.5);

  front.moulding(end, [
    [-1.1, 11.1],
    [0.25, 11.1],
    [-0.35, 12.45],
    [-0.9, 12.45],
  ]);

  // The lift tower.
  b.use(BRICK);
  block(b, [-36.7, -31.5], [-43.8, FACE + 0.6], [-1, 9.7]);
  b.use(WHITE);
  block(b, [-36.75, -31.45], [-43.85, FACE + 0.6], [9.7, 11.4]);
  b.use(0xa4a4a4);
  deck(b, [-36.4, -31.8], [-43.5, FACE], 11.43);

  // A lower bay turned out at the road's end, and the wall beyond the wing's
  // taller part, that Te Toki a Rata now stands in front of.
  const bay: Place[] = [
    [-49.3, -38.7],
    [-51.6, -41.1],
    [-56.4, -40.9],
    [-56.4, -37.6],
  ];

  bay.slice(1).forEach((to, i) => {
    const wall = side(b, bay[i], to);
    b.use(AGGREGATE);
    patch(wall, [0, wall.length], [-1, 9], -0.2);

    panes(wall, { u: [0.5, wall.length - 0.4], y: [1, 7.7] }, -0.15, {
      frames: 2,
      rails: [4.1],
      seed: 80 + i,
    });

    b.use(WHITE);
    bar(wall, [0, wall.length], [7.9, 9.4], 0.1, -0.3);
    bar(wall, [0, wall.length], [3.8, 4.4], 0.05, -0.3);
    wall.block([0, 0.3], [-1, 8], 0.08, -0.3, "upright");
  });

  b.use(ROOF);
  sheet(
    b,
    bay.map(([u, v]) => at(u, v, 9.2))
  );

  const beyond = side(b, [20.3, FACE], [-12.4, FACE]);

  bays(beyond, {
    piers: [19.5, 13, 6.5, 0, -6, -11.9].map((u) => 20.3 - u),
    sills: [4.9, 1.18],
    fascia: [8.4, 10.3],
    foot: -1,
    pier: AGGREGATE,
    seed: 1200,
    haunches: false,
  });
}

/** Both halves of the wing's roof: dark sheets stepped bay by bay. */
function wingRoof(b: ModelBuilder) {
  const [west, east]: Span = [-38.4, -16.1];

  // The southern half: high bays with gutters between, over a white eave.
  b.use(TIN);
  deck(b, [-54.6, -12.6], [west, east], 12);

  for (const span of [
    [-24.1, -18.3],
    [-30.9, -25],
    [-41.6, -35.6],
    [-48.2, -42.3],
  ] as const) {
    b.use(0x565656);
    block(b, span, [west + 0.8, east - 0.3], [12, 13.3]);
    b.use(0x4a4a4a);

    // The seams of its sheets.
    for (let v = west + 3; v < east - 2; v += 3.8)
      deck(b, span, [v, v + 0.1], 13.33);
  }

  b.use(0x5e5e5e);
  block(b, [-35.2, -31.4], [-36.5, -20.5], [12, 13.8]);
  b.use(RIDGE);
  block(b, [-35.6, -31.2], [-31, -24], [12, 15.5]);

  // The northern half: a ridge along the middle, with bays either side.
  crossRoof(b, {
    u: [-12.6, 18.2],
    v: [west, east],
    ridge: [-28.2, -23],
    bays: [14.6, 8, 1.4, -5.2, -11],
    heights: [8.8, 10.1, 10.35],
  });

  b.use(RIDGE);
  block(b, [1.4, 6], [-29.8, -24.2], [10, 12.1]);

  // The blank wall at its north end, and the plain ones in the gap.
  const north = side(b, [20.3, -13.6], [20.3, -38.6]);
  b.use(CONCRETE);
  patch(north, [0, north.length], [-4, 10.1], 0);
  b.use(WHITE);
  north.block([-0.05, north.length + 0.05], [8.5, 10.3], 0.1, -1.6);

  const gap = side(b, [-54.7, -16], [20.3, -16]);
  b.use(0x8c8c8c);
  patch(gap, [0, 42.2], [-1, 12.2], 0);
  patch(gap, [42.2, gap.length], [-2, 10.2], 0);
  b.use(WHITE);
  bar(gap, [0, 42.2], [10.9, 12.4], 0.15, -0.3);
  bar(gap, [42.2, gap.length], [8.8, 10.3], 0.15, -0.3);

  for (const [i, y] of [1.8, 5.6].entries())
    panes(gap, { u: [1, gap.length - 1], y: [y, y + 1.5] }, 0.05, {
      rooms: 16,
      frames: 22,
      seed: 1300 + i,
    });

  // The step between the halves, and the south end over MacDiarmid's roof.
  const step = side(b, [-12.5, east], [-12.5, west]);
  b.use(CONCRETE);
  patch(step, [0, step.length], [8.6, 12.4], 0);

  const south = side(b, [-54.7, -38.6], [-54.7, -16]);
  b.use(CONCRETE);
  patch(south, [0, south.length], [-1, 12.4], 0);

  panes(south, { u: [1.5, south.length - 1.5], y: [10.3, 11.6] }, 0.04, {
    rooms: 6,
    frames: 11,
    seed: 1400,
  });
}

/** Steel frames, and low links, over the gap between the slab and the wing. */
function gap(b: ModelBuilder) {
  b.use(STEEL);

  for (const u of [-48.8, -42.1, -26.4, -19.4]) {
    const [near, far] = [-15.9, WEST];
    rod(b, at(u, near, 8.4), at(u, far, 8.4), 0.12);
    rod(b, at(u, near, 5.2), at(u, far, 5.2), 0.12);
    rod(b, at(u, near, 5.3), at(u, (near + far) / 2, 8.3), 0.09);
    rod(b, at(u, (near + far) / 2, 8.3), at(u, far, 5.3), 0.09);
  }

  for (const [span, top] of [
    [[1.5, 6.2], 4.6],
    [[18.4, 20.3], 8.4],
  ] as const) {
    b.use(CONCRETE);
    block(b, span, [-16, WEST], [-2, top]);
  }

  b.use(PLINTH);
  deck(b, [-54.7, 18.4], [-16, WEST], 0.1);
}

const { outline } = CAMPUS;

export const cottonBuilding: Civic = {
  id: "cotton-building",
  name: "Cotton Building",
  osm: 984807659,
  site: [1748087.2, 5427539.7, 105.6],
  instead: "building",
  joined: true,
  gone: [
    {
      outline: outline([
        [21, -44.5],
        [21, -12.8],
        [28.4, -12.8],
        [28.4, -16.5],
        [41.5, -16.5],
        [41.5, 9.6],
        [-58, 9.6],
        [-58, -44.5],
      ]),
      high: 40,
      dark: true,
    },
  ],
  create: () => {
    const b = new ModelBuilder();

    slab(b);
    stairs(b);
    endWalls(b);
    slabRoof(b);
    wingFront(b);
    wingRoof(b);
    gap(b);

    return { solid: b.build() };
  },
};
