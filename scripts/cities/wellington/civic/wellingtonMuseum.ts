import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, head, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Wellington Museum, the Bond Store on Jervois Quay, Frederick de Jersey
// Clere's of 1892: its pilasters and the bands across them, its windows in
// twos and threes under stone bars, the balcony over its door with THE BOND
// STORE on it, and the railings and flagpoles on its roof.
//
// The council's 2022 model has the walls, the mansard and its dormers, the
// balcony as a box and the glass tower behind. The rest's measured against it
// off photos on Wikimedia Commons: russellstreet's of the north and east
// (2010), DB Thats-Me's of the door at night (2005) and Daderot's of the
// quayside, painted as it is now (2024). Only the near half of the quayside's
// clear in that: the far half's its mirror image, as the dormers over it are,
// and is a guess, as is where the pilasters go on the south, which no photo
// shows. The windows there are the ones the city's own bake painted.

const WALL = 0x787878;
const TRIM = 0xa2a2a2;
const SHADE = 0x646464;
const DOOR = 0x484848;
const SASH = 0x4c4c4c;
const IRON = 0x3c3c3c;
const POLE = 0xb0b0b0;

/** Below the ground at its lowest. */
const DOWN = -1.6;

/** How far out each thing is from the block's wall. */
const FACE = 0.2;
const PILASTER = 0.38;
const BAND = 0.52;

/** Up the wall: the plinth, the bands at the floor, and the frieze. */
const PLINTH = 2;
const FLOOR: Span = [4.95, 6.1];
const FRIEZE: Span = [10.15, 11.62];

const LOWER: Span = [2.6, 4.72];
const UPPER: Span = [6.4, 9.85];

const around = (u: number, half: number): Span => [u - half, u + half];

interface Bay {
  u: number;
  /** Lights in the window upstairs. */
  lights: number;
  /** Where the windows are downstairs, off the bay's middle. */
  below?: number[];
  /** Upstairs' windows are walled up. */
  blind?: boolean;
}

/** The pilasters, plinth, bands and frieze that go round all of it. */
function order(
  wall: Elevation,
  pilasters: number[],
  [l, r]: Span = [0, wall.length],
  door?: Span
) {
  const { b } = wall;

  // On past the corners, to meet what's round them.
  const reach = ([from, to]: Span, out: number): Span => [
    from < 0.01 ? from - out : from,
    to > wall.length - 0.01 ? to + out : to,
  ];

  b.use(TRIM);

  for (const u of pilasters) {
    const span = reach(around(u, 0.42), PILASTER);

    wall.block(span, [PLINTH, FLOOR[0]], PILASTER, 0, "upright");
    wall.block(span, [FLOOR[1], FRIEZE[0]], PILASTER, 0, "upright");
  }

  const across = (outline: Span[]) =>
    wall.moulding(
      reach([l, r], Math.max(...outline.map(([out]) => out))),
      outline
    );

  // The lower band, the wall between, and the sill of the windows above.
  across([
    [PILASTER - 0.04, FLOOR[0]],
    [PILASTER + 0.02, FLOOR[0]],
    [BAND - 0.04, FLOOR[0] + 0.2],
    [BAND - 0.04, FLOOR[0] + 0.3],
    [0, FLOOR[0] + 0.32],
  ]);
  across([
    [0, FLOOR[1] - 0.36],
    [PILASTER, FLOOR[1] - 0.36],
    [BAND, FLOOR[1] - 0.16],
    [BAND, FLOOR[1]],
    [0, FLOOR[1] + 0.02],
  ]);

  // The frieze, a moulding along the middle of it.
  across([
    [0, FRIEZE[0]],
    [PILASTER, FRIEZE[0]],
    [PILASTER, 10.62],
    [PILASTER + 0.16, 10.72],
    [PILASTER + 0.16, 10.82],
    [PILASTER + 0.02, 10.86],
    [PILASTER + 0.02, FRIEZE[1]],
    [0, FRIEZE[1]],
  ]);

  b.use(WALL);
  wall.block(
    reach([l, r], FACE + 0.02),
    [FLOOR[0] + 0.32, FLOOR[1] - 0.36],
    FACE + 0.02,
    0,
    "hung"
  );

  const feet: Span[] = door
    ? [
        [l, door[0]],
        [door[1], r],
      ]
    : [[l, r]];

  for (const span of feet) {
    b.use(WALL);
    wall.block(
      reach(span, PILASTER + 0.02),
      [DOWN, PLINTH - 0.16],
      PILASTER + 0.02
    );
    b.use(TRIM);
    wall.block(
      reach(span, PILASTER + 0.08),
      [PLINTH - 0.16, PLINTH],
      PILASTER + 0.08
    );
  }
}

/** The wall between the bands, with the windows of its bays in it. */
function windows(
  wall: Elevation,
  glass: PaneBuilder,
  bays: Bay[],
  doors: Opening[] = []
) {
  const { b } = wall;
  const lower: Opening[] = [];
  const upper: Opening[] = [];

  for (const { u, lights, below = [], blind } of bays) {
    const wide = lights === 1 ? 0.42 : 0.35;
    const reach = ((lights - 1) / 2) * 1.05;

    const edges: Span = [u - reach - wide - 0.22, u + reach + wide + 0.22];

    for (let i = 0; i < lights; i++)
      if (!blind)
        upper.push({ u: around(u - reach + i * 1.05, wide), y: UPPER });

    // The frame round them, and the bar across.
    b.use(TRIM);
    wall.block([edges[0], edges[0] + 0.24], UPPER, FACE + 0.1, FACE, "upright");
    wall.block([edges[1] - 0.24, edges[1]], UPPER, FACE + 0.1, FACE, "upright");
    wall.block(edges, [UPPER[1], UPPER[1] + 0.24], FACE + 0.1, FACE);
    wall.block(edges, [FLOOR[1], UPPER[0]], FACE + 0.12, FACE);
    wall.block(
      [edges[0] + 0.24, edges[1] - 0.24],
      [8.78, 9],
      FACE + 0.06,
      0.02
    );

    for (let i = 1; i < lights; i++)
      wall.face(
        [
          [u - reach + (i - 1) * 1.05 + wide, UPPER[0], FACE + 0.02],
          [u - reach + i * 1.05 - wide, UPPER[0], FACE + 0.02],
          [u - reach + i * 1.05 - wide, UPPER[1], FACE + 0.02],
          [u - reach + (i - 1) * 1.05 + wide, UPPER[1], FACE + 0.02],
        ],
        [0, 0, 1]
      );

    for (const off of below) {
      const hole: Opening = { u: around(u + off, 0.42), y: LOWER };

      lower.push(hole);
      b.use(TRIM);
      wall.surround(hole, 0.22, FACE + 0.1, FACE);
      wall.block(
        around(u + off, 0.74),
        [LOWER[0] - 0.16, LOWER[0]],
        FACE + 0.2,
        FACE
      );
    }
  }

  b.use(WALL);
  wall.skin(
    [0, wall.length],
    [PLINTH, FLOOR[0]],
    FACE,
    [...lower, ...doors],
    0.02
  );
  wall.skin([0, wall.length], [FLOOR[1], FRIEZE[0]], FACE, upper, 0.02);

  for (const hole of [...lower, ...upper])
    wall.glaze(glass, hole, {
      v: 0.09,
      across: 1,
      rise: hole.y === UPPER ? 1.36 : 1.06,
      lit: 0.4,
      glow: 0x84,
    });
}

/** A wide door in a low arch, its leaves shut. */
function gate(wall: Elevation, door: Opening) {
  const { b } = wall;

  b.use(TRIM);
  wall.surround(door, 0.28, FACE + 0.12, FACE);
  b.use(DOOR);
  wall.face(
    [
      [door.u[0], door.y[0], 0.05],
      [door.u[1], door.y[0], 0.05],
      [door.u[1], door.y[1], 0.05],
      [door.u[0], door.y[1], 0.05],
    ],
    [0, 0, 1]
  );
}

/** The front door in its round arch, and the balcony over it. */
function entrance(wall: Elevation, glass: PaneBuilder, u: number) {
  const { b } = wall;
  const floor = 0.6;
  const spring = 3.45;

  const arch = (half: number): Opening => ({
    u: around(u, half),
    y: [floor, spring + half],
    rise: half,
  });

  // The wall round the arch, out to the pilasters.
  b.use(WALL);
  wall.skin(around(u, 1.62), [DOWN, FLOOR[0]], FACE + 0.16, [arch(0.95)], 0.02);

  // Three mouldings, each further in, lit from the ground.
  for (const [half, out] of [
    [1.32, 0.5],
    [1.12, 0.44],
    [0.95, 0.38],
  ]) {
    b.use(TRIM, 0x343434);
    wall.surround(arch(half), 0.2, out + 0.02, FACE);
  }

  // Lit glass, over the doors and in them.
  b.use(0x4a4a4a, 0xa0a0a0);
  wall.face(
    [
      [u - 0.95, spring, 0.05],
      [u + 0.95, spring, 0.05],
      [u + 0.95, spring + 0.95, 0.05],
      [u - 0.95, spring + 0.95, 0.05],
    ],
    [0, 0, 1]
  );
  wall.glaze(
    glass,
    { u: around(u, 0.95), y: [floor, spring] },
    { v: 0.1, lit: 1, glow: 0xb0 }
  );

  // The bar under the fanlight, and its spokes.
  b.use(SASH);
  wall.block(around(u, 0.95), [spring - 0.12, spring + 0.06], 0.16, 0.05);

  for (const side of [-1, 1])
    wall.block(
      around(u + side * 0.9, 0.05),
      [floor, spring - 0.12],
      0.16,
      0.05,
      "upright"
    );

  for (let i = 1; i < 8; i++) {
    const angle = (i / 8) * Math.PI;
    const [du, dy] = [Math.cos(angle), Math.sin(angle)];

    wall.face(
      [
        [u + du * 0.32 - dy * 0.025, spring + dy * 0.32 + du * 0.025, 0.12],
        [u + du * 0.32 + dy * 0.025, spring + dy * 0.32 - du * 0.025, 0.12],
        [u + du * 0.95 + dy * 0.025, spring + dy * 0.95 - du * 0.025, 0.12],
        [u + du * 0.95 - dy * 0.025, spring + dy * 0.95 + du * 0.025, 0.12],
      ],
      [0, 0, 1]
    );
  }

  for (const radius of [0.32, 0.62])
    wall.band(
      head({
        u: around(u, radius),
        y: [spring, spring + radius],
        rise: radius,
      }),
      0.05,
      0.13,
      0.11,
      false
    );

  // The balcony, over the block's own box, on its three brackets.
  const front = 1.4;
  const wide = 2.12;
  b.use(TRIM);
  wall.block(around(u, wide), [6.5, 7.42], front, 0.3);
  wall.block(around(u, wide + 0.12), [7.42, 7.56], front + 0.1, 0.3);
  wall.moulding(around(u, wide + 0.14), [
    [0.3, 6.2],
    [front - 0.12, 6.2],
    [front + 0.16, 6.42],
    [front + 0.16, 6.52],
    [front, 6.56],
  ]);

  for (const off of [-1.75, 0, 1.75])
    wall.moulding(around(u + off, 0.17), [
      [PILASTER, 5.05],
      [0.62, 5.1],
      [0.74, 5.5],
      [1.2, 5.95],
      [1.24, 6.2],
      [PILASTER, 6.2],
    ]);

  b.use(SHADE);
  wall.letters("THE BOND STORE", [u, 6.84, front], 0.34, {
    weight: 0.15,
    depth: 0.04,
    flat: true,
  });
}

/** An iron railing round the flat top of a pavilion, and a flagpole. */
function lookout(b: ModelBuilder, [x, z]: Place, y: number, flag: boolean) {
  const half = 0.95;

  // The building's turned from north by six degrees.
  const [c, s] = [0.9945, 0.105];

  const corner = (dx: number, dz: number): Place => [
    x + (dx * c + dz * s) * half,
    z + (dz * c - dx * s) * half,
  ];

  const corners = [corner(-1, 1), corner(1, 1), corner(1, -1), corner(-1, -1)];

  corners.forEach((p, i) => {
    const side = new Elevation(b, p, corners[(i + 1) % 4]);

    b.use(IRON);
    side.row([0, side.length], [y, y + 0.85], 0, 0.31, 0.05);
    side.row([0, side.length], [y + 0.68, y + 0.74], 0, 99, side.length);
    side.row([0, side.length], [y + 0.12, y + 0.18], 0, 99, side.length);
    side.block([-0.04, 0.05], [y, y + 1.1], 0.04, -0.05, "upright");
  });

  if (!flag) return;
  b.use(POLE);
  b.cylinder([x, y, z], [x, y + 5, z], 0.045);
}

export const wellingtonMuseum: Civic = {
  id: "wellington-museum",
  name: "Wellington Museum",
  osm: 250856271,
  site: [1748905.4, 5428039.9, 1.8],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    // Each as it's seen from outside, left to right.
    const north = new Elevation(b, [-4.29, -34.08], [-19.14, -32.29]);
    order(
      north,
      [0.42, 5.55, 9.85, north.length - 0.42],
      [0, north.length],
      around(7.7, 1.62)
    );
    windows(
      north,
      glass,
      [
        { u: 2.95, lights: 3, below: [-0.98, 0.98] },
        { u: 7.7, lights: 2 },
        { u: 12.2, lights: 3, below: [-0.98, 0.98] },
      ],
      [{ u: around(7.7, 1), y: [PLINTH, 4.4] }]
    );
    entrance(north, glass, 7.7);

    const west = new Elevation(b, [-19.12, -32.26], [-12.37, 23.03]);
    const gateway: Opening = { u: around(27.6, 0.98), y: [0, 4], rise: 0.34 };

    order(
      west,
      [0.42, 5, 10, 15.3, 24.6, 30.6, 39.9, 45.2, 50.4, west.length - 0.42],
      [0, west.length],
      gateway.u
    );
    windows(
      west,
      glass,
      [
        { u: 2.65, lights: 3, below: [-0.95, 0.95] },
        { u: 7.5, lights: 3, below: [-0.95, 0.95] },
        { u: 12.7, lights: 3, below: [-0.95, 0.95] },
        { u: 17.9, lights: 2, below: [0] },
        { u: 21.8, lights: 2, below: [0] },
        { u: 27.6, lights: 3 },
        { u: 33.4, lights: 2, below: [0] },
        { u: 37.3, lights: 2, below: [0] },
        { u: 42.5, lights: 3, below: [-0.95, 0.95] },
        { u: 47.8, lights: 3, below: [-0.95, 0.95] },
        { u: 53, lights: 3, below: [-0.95, 0.95] },
      ],
      [gateway]
    );
    gate(west, gateway);

    const east = new Elevation(b, [0.67, 6.25], [-4.29, -34.36]);

    // From the north, as they go in the photo.
    const off = (d: number) => east.length - d;

    const arch: Opening = {
      u: around(off(12.8), 1.1),
      y: [0.4, 3.9],
      rise: 0.5,
    };

    order(
      east,
      [0.42, 5, 10, 15.3, 24.6, 30.3].map(off),
      [0, east.length],
      arch.u
    );
    windows(
      east,
      glass,
      [
        { u: off(2.5), lights: 2, below: [0] },
        ...[5.95, 7.5, 9.05].map((d) => ({ u: off(d), lights: 1, below: [0] })),
        { u: off(12.8), lights: 2, blind: true },
        ...[17.4, 20, 22.5].map((d) => ({ u: off(d), lights: 1, below: [0] })),
        { u: off(27.4), lights: 3, below: [-1.2, 0, 1.2] },
        ...[32.4, 34.8, 37.2].map((d) => ({
          u: off(d),
          lights: 1,
          below: [0],
        })),
      ],
      [arch]
    );
    gate(east, arch);

    // Past the tower, and the south end.
    order(new Elevation(b, [2.06, 21.28], [0.65, 9.87]), [0.42, 5], [0, 5.4]);

    const south = new Elevation(b, [-12.39, 23.09], [2.1, 21.32]);
    order(south, [0.42, 5.3, 9.7, south.length - 0.42]);

    for (const [x, z, y, flag] of [
      [-16.4, -30, 16.7, 1],
      [-7.3, -31.3, 16.25, 1],
      [-14.8, -19.6, 16.7, 1],
      [-6.1, -20.7, 16.25, 0],
      [-12.5, -5.5, 18.03, 1],
      [-11.2, 9.6, 16.55, 1],
      [-9.6, 20.6, 16.55, 0],
      [-1, 19.4, 16.25, 0],
    ])
      lookout(b, [x, z], y, flag > 0);

    return { solid: b.build(), glass: glass.build() };
  },
};
