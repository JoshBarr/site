import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, bar, ends, patch } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";
import { mullions, strip } from "./willisParts";

// Pencarrow House, 1 Willeston Street, on the corner of Jervois Quay: a square
// tower of cream bands and dark glass, two broad piers up each side, over two
// low floors of black ribbed blocks with a flat canopy round them.
//
// The council's 2022 model has the shape of it, the lift tower at the back and
// the canopy's thin slab. Its bands, piers and panels were measured off the
// council's photos (2022). What it's like from the street is from photos along
// the quay (Mapillary, March 2021, on Wikimedia Commons).
//
// Guessed: the shops' windows on Willeston Street under the canopy, the steps
// and how far the piers stand out. The cream paint and dark red sills are
// greys here.

const CREAM = 0xacacac;
const PIER = 0xb6b6b6;
const SILL = 0x4e4e4e;
const RIBBED = 0x545454;
const GROOVE = 0x404040;
const SHAFT = 0x9e9e9e;
const METAL = 0x8c8c8c;
const LAMP = 0x808080;

const STREET = -0.2;
const TOP = 50.3;
const STOREY = 2.95;

/** The tower's four sides, each left to right as the street sees it. */
const SIDES: [Place, Place][] = [
  [
    [6.7, 3.7],
    [-8.9, -3.2],
  ],
  [
    [-0.2, 19.15],
    [6.7, 3.7],
  ],
  [
    [-15.75, 12.25],
    [-0.2, 19.15],
  ],
  [
    [-8.9, -3.2],
    [-15.75, 12.25],
  ],
];

/** One side: a sheet of dark glass, with the bands and piers laid over it. */
function face(e: Elevation, glass: PaneBuilder, seed: number) {
  const { b, length } = e;
  const piers = [3.6, length - 3.6];
  b.use(0x3a3a3a);
  patch(e, [0, length], [8.2, TOP], 0.03);

  for (let floor = 0; floor < 14; floor++) {
    const high = TOP - 1.95 - STOREY * floor;

    strip(e, glass, [0.06, length - 0.06], [high - 1.3, high], {
      v: 0.09,
      panes: 11,
      rooms: 4,
      seed: seed + floor * 5,
      lit: 0.36,
    });

    // A dark red rail under the glass, then the cream band.
    b.use(SILL);
    bar(e, [0, length], [high - 1.98, high - 1.26], 0.16, 0.03);

    if (floor === 13) continue;

    b.use(CREAM);
    e.block([0.1, length - 0.1], [high - STOREY, high - 1.95], 0.42, 0.03);
  }

  b.use(PIER);

  for (const u of piers) {
    e.block(around(u, 0.78), [8.2, TOP - 1.95], 0.58, 0.03, "upright");
    patch(e, around(u, 0.78), [TOP - 1.95, TOP - 1.7], 0.5);
  }

  // The deep band round the head, in panels.
  b.use(CREAM);
  e.block([-0.4, length + 0.4], [TOP - 1.95, TOP + 0.08], 0.44, 0);
  b.use(METAL);

  for (let i = 1; i < 10; i++)
    patch(e, around((length * i) / 10, 0.02), [TOP - 1.95, TOP], 0.446);
}

/** The lift tower behind: a blank shaft, with small windows up one side. */
function shaft(b: ModelBuilder, glass: PaneBuilder) {
  const front = new Elevation(b, [-12.7, 19.3], [-7.9, 21.4]);
  const side = new Elevation(b, [-7.9, 21.4], [-6.5, 18.7]);
  const stairs = new Elevation(b, [-6.7, 18.6], [-5.7, 16.4]);
  b.use(SHAFT);
  patch(front, [0, front.length], [8.3, 53.6], 0.03);
  patch(side, [0, side.length], [8.3, 53.6], 0.03);
  b.use(METAL);

  for (let y = 11.2; y < 53; y += STOREY)
    patch(front, [0, front.length], around(y, 0.025), 0.036);

  for (let floor = 0; floor < 14; floor++) {
    const high = 49.9 - STOREY * floor;

    for (const u of [1.35, 2.05])
      strip(side, glass, around(u, 0.2), [high - 1.1, high], {
        v: 0.09,
        panes: 1,
        seed: floor * 3 + u * 10,
        lit: 0.2,
      });

    strip(stairs, glass, [0.25, 2.2], [high - 1.6, high + 0.6], {
      v: 0.09,
      panes: 3,
      rooms: 1,
      seed: floor * 7,
      lit: 0.5,
      glow: 0x60,
    });
    b.use(CREAM);
    bar(stairs, [0, stairs.length], [high - 1.9, high - 1.62], 0.14, 0);
  }
}

/** The low floors: ribbed black blocks and tall windows in cream frames. */
function base(
  e: Elevation,
  glass: PaneBuilder,
  windows: readonly Span[],
  seed: number,
  shops: readonly Span[] = windows
) {
  const { b, length } = e;
  const cut = (u: Span, y: Span): Opening => ({ u, y });

  b.use(RIBBED);
  e.skin(
    [0, length],
    [3.6, 6.8],
    0.1,
    windows.map((u) => cut(u, [4.35, 6.8])),
    0.02
  );
  e.skin(
    [0, length],
    [STREET - 0.8, 3.6],
    0.1,
    shops.map((u) => cut(u, [STREET + 0.35, 2.85])),
    0.02
  );
  b.use(GROOVE);

  for (let u = 0.3; u < length; u += 0.6)
    for (const [list, y] of [
      [windows, [3.75, 6.8]],
      [shops, [STREET, 3.4]],
    ] satisfies [readonly Span[], Span][])
      if (!list.some(([l, r]) => u > l - 0.1 && u < r + 0.1))
        patch(e, around(u, 0.05), y, 0.105);

  windows.forEach((u, i) => {
    strip(e, glass, u, [4.35, 6.8], {
      v: 0.07,
      panes: u[1] - u[0] > 2 ? 3 : 1,
      rooms: 1,
      seed: seed + i,
      lit: 0.5,
    });
    b.use(CREAM);

    for (const at of u)
      e.block(around(at, 0.09), [3.7, 6.8], 0.3, 0, "upright");

    e.block(u, [3.7, 4.35], 0.2, 0);
  });

  shops.forEach((u, i) => {
    strip(e, glass, u, [STREET + 0.35, 2.85], {
      v: 0.07,
      panes: u[1] - u[0] > 2 ? 3 : 1,
      rooms: 1,
      seed: seed + i + 20,
      lit: 0.9,
      glow: 0x98,
      behind: 0x44,
    });
    b.use(METAL);

    for (const at of u)
      e.block(around(at, 0.06), [STREET, 2.95], 0.2, 0, "upright");
  });

  // A cream parapet with a dark red cap, and a pale plinth.
  b.use(CREAM);
  e.block([0, length], [6.8, 7.95], 0.42, 0);
  b.use(SILL);
  e.block([0, length], [7.95, 8.36], 0.48, -0.1);
  b.use(METAL);
  bar(e, [0, length], [STREET - 0.8, STREET + 0.3], 0.16, 0.05);
}

/** The canopy: a pale edge and soffit on the council's thin slab, with lamps. */
function canopy(
  b: ModelBuilder,
  inner: readonly Place[],
  outer: readonly Place[]
) {
  const [low, high] = [3.22, 3.74];

  for (let i = 1; i < outer.length; i++) {
    const [p, q] = [outer[i - 1], outer[i]];
    const [r, s] = [inner[i], inner[i - 1]];
    const at = ([x, z]: Place, y: number): Vec => [x, y, z];
    const edge = new Elevation(b, p, q);
    b.use(PIER);
    patch(edge, [0, edge.length], [low, high], 0);
    b.use(METAL);
    b.quad(
      [p[0], low + 9, p[1]],
      at(p, low),
      at(q, low),
      at(r, low),
      at(s, low)
    );
    b.use(0x747474);
    b.quad(
      [p[0], high - 9, p[1]],
      at(p, high),
      at(q, high),
      at(r, high),
      at(s, high)
    );

    const lamps = Math.round(edge.length / 3.4);
    b.use(LAMP, 0xffffff);

    for (let k = 0; k < lamps; k++) {
      const u = ((k + 0.5) * edge.length) / lamps;

      if (edge.length > 3)
        edge.block(around(u, 0.13), [low - 0.03, low], -1.1, -1.36);
    }
  }
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  SIDES.forEach(([p, q], i) =>
    face(new Elevation(b, p, q), glass, 100 + i * 100)
  );
  shaft(b, glass);

  const quay = new Elevation(b, [10.65, 25.6], [6.3, -1.75]);

  base(
    quay,
    glass,
    [
      [0.6, 4.2],
      [8.7, 12.3],
      [17, 20.6],
      [25.3, 26.2],
    ],
    11
  );

  const street = new Elevation(b, [5.1, -3.85], [-10.3, -10.6]);

  base(
    street,
    glass,
    [
      [2.4, 6],
      [10.9, 11.7],
      [13.1, 16.4],
    ],
    31,
    [
      [1.2, 4.6],
      [5.6, 9],
      [10, 11.6],
      [12.6, 16.2],
    ]
  );

  // The corner between them is two short turns.
  base(new Elevation(b, [6.3, -1.75], [5.1, -3.85]), glass, [], 51);

  // By the police station's lane the wall steps in under the canopy.
  const end = new Elevation(b, [7.6, 25.7], [10.65, 25.6]);
  base(end, glass, [], 61);
  b.use(0xb0b0b0, 0x404040);
  end.disc(1.05, 2, 0.5, 0.13, { sides: 16 });

  // The long wall to the south, bare but for joints.
  const south = new Elevation(b, [-22.1, 15.5], [6.6, 28.2]);
  b.use(0x808080);
  patch(south, [0, south.length], [STREET - 0.8, 8.3], 0.03);
  b.use(METAL);
  mullions(south, [0, south.length], [STREET - 0.8, 8.3], 9, 0.036, 0.04);
  b.use(SILL);
  bar(south, [0, south.length], [8, 8.36], 0.1, 0);

  canopy(
    b,
    [
      [7.7, 25.7],
      [10.65, 25.6],
      [6.3, -1.75],
      [5.8, -2.8],
      [5.1, -3.85],
      [-10.3, -10.6],
    ],
    [
      [6.9, 28],
      [13.1, 27.7],
      [9.1, -2.4],
      [8.3, -4.3],
      [6.5, -6],
      [-9.3, -12.9],
    ]
  );

  // Its two ends, at the lane and at the next building's glass roof.
  b.use(PIER);
  ends(
    new Elevation(b, [-9.3, -12.9], [-10.3, -10.6]),
    [0, 2.4],
    [3.22, 3.74],
    0.02
  );

  // Steps up to the café's door.
  b.use(METAL);

  for (const [i, y] of [-0.15, 0, 0.15].entries())
    end.block([0, 3], [STREET - 0.8, y], 1.5 - i * 0.4, 0);

  return { solid: b.build(), glass: glass.build() };
}

export const pencarrowHouse: Civic = {
  id: "pencarrow-house",
  name: "Pencarrow House",
  osm: 624607118,
  site: [1748877.6, 5427843, 1.1],
  create,
};
