import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import { fill } from "./glass";
import { bar, lights, patch } from "./officeFronts";
import type { Place } from "./plan";
import { type Look, PaneBuilder } from "./shapes";
import type { Civic } from "./types";
import { roll } from "./weathered";

// The Todd Building, Craig Craig Moller's office tower of the 1980s between
// Hunter Street and Customhouse Quay: round columns up all its sides, banded
// in two blues, and bowed slabs of dark concrete under strips of glass, with
// its corners cut off.
//
// The council's 2022 model has the walls and the metal crown. The floors, the
// slabs and the columns were measured off the council's aerial photos (2022).
// What they look like is from two estate agents' photos, one in the New
// Zealand Herald (2017) and one on realestate.co.nz. The signs on the crown
// are left off, and so is the cradle that cleans the windows. How far things
// stand out is by eye. The foot of the side away from the streets is guessed,
// and the shops are made up.

const SLAB = 0x5e5e5e;
const UNDER = 0x424242;
const LIGHT = 0xa4a4a4;
const BAND = 0x5a5a5a;
const CONCRETE = 0xa6a6a6;
const CORE = 0x7a7a7a;
const TUBE = 0xb6b6b6;
const FRAME = 0x404040;

const GLASS: Look = { tone: 0.04, day: 0.6, night: 0.12, mesh: 0 };

/** From one floor to the next, and the top of the highest slab. */
const FLOOR = 3.42;
const HIGHEST = 49.2;
const FLOORS = 13;

/** A slab's height, and where the columns' tops are, under the crown. */
const TALL = 1.9;
const HEAD = 50.9;

/** Bare concrete columns up to here, and blue ones over it. */
const COLLAR = 6.4;
const GROUND = -0.9;

const RADIUS = 0.45;

interface Side {
  from: Place;
  to: Place;
  /** Its columns between the corners, m along. */
  columns: number[];
  /** What's next door hides it up to here. */
  foot?: number;
  street?: boolean;
  /** Its shops have rooms to look into: elsewhere the block's wall is there. */
  rooms?: boolean;
  /** Bays with bare concrete between their windows. */
  core?: number[];
}

const SIDES: Side[] = [
  {
    from: [-1.22, 12.33],
    to: [3.16, 10.76],
    columns: [],
    street: true,
    rooms: true,
  },
  {
    from: [3.16, 10.76],
    to: [8.74, -1.6],
    columns: [4.5, 9],
    street: true,
  },
  { from: [8.74, -1.6], to: [7.16, -5.71], columns: [], street: true },
  {
    from: [7.16, -5.71],
    to: [13.24, -20.09],
    columns: [5.2, 10.4],
    street: true,
  },
  {
    from: [13.24, -20.09],
    to: [0.92, -25.84],
    columns: [4.6, 9.2],
    foot: 15,
  },
  { from: [0.92, -25.84], to: [-3.58, -24.24], columns: [], foot: 8 },
  {
    from: [-3.58, -24.24],
    to: [-15.55, 2.7],
    columns: [4.9, 9.95, 14.35, 18.9, 23.9],
    core: [2, 3],
  },
  { from: [-15.55, 2.7], to: [-14, 6.88], columns: [] },
  {
    from: [-14, 6.88],
    to: [-1.22, 12.33],
    columns: [4.6, 9.2],
    street: true,
    rooms: true,
  },
];

const tops = Array.from({ length: FLOORS }, (_, i) => HIGHEST - FLOOR * i);

/**
 * A column: the share of it that shows, from one angle to another, as flats
 * from its foot up, with a darker band at each slab.
 */
function column(
  b: ModelBuilder,
  [x, z]: Place,
  [start, end]: Span,
  steps: number,
  foot: number
) {
  const ring = (radius: number, y: number) =>
    Array.from({ length: steps + 1 }, (_, i): Vec => {
      const angle = start + ((end - start) * i) / steps;

      return [x + Math.cos(angle) * radius, y, z + Math.sin(angle) * radius];
    });

  const tube = (radius: number, [low, high]: Span, top = radius) => {
    const [under, over] = [ring(radius, low), ring(top, high)];

    for (let i = 0; i < steps; i++)
      b.quad(
        [x, (low + high) / 2 - (radius - top) * 4, z],
        under[i],
        under[i + 1],
        over[i + 1],
        over[i]
      );
  };

  if (foot < COLLAR) {
    b.use(CONCRETE);
    tube(RADIUS + 0.03, [foot, COLLAR]);
  }

  const from = Math.max(foot, COLLAR);

  b.use(LIGHT);
  tube(RADIUS, [from, HEAD - 0.3]);
  tube(RADIUS, [HEAD - 0.3, HEAD], 0.16);
  b.use(BAND);

  for (const top of tops)
    if (top > from + 1) tube(RADIUS + 0.02, [top - TALL + 0.1, top - 0.1]);
}

/** A storey's glass between two columns, lit or not by the room. */
function strip(
  wall: Elevation,
  glass: PaneBuilder,
  [l, r]: Span,
  y: Span,
  seed: number
) {
  const chance = roll(seed * 17 + 5);

  wall.glaze(
    glass,
    { u: [l, r], y },
    {
      v: 0.12,
      across: Math.max(2, Math.round((r - l) / 1.5)),
      seed,
      lit: 0.34,
      glow: 0x88,
      behind: 0x36 + Math.round(chance * 0x0c),
      look: GLASS,
    }
  );

  if (chance < 0.6) return;
  wall.b.use(0x7e7e7e, 0x0c0c0c);
  patch(
    wall,
    [l + 0.1, r - 0.1],
    [y[1] - (y[1] - y[0]) * (chance - 0.35), y[1]],
    0.09
  );
}

/** All the storeys of one side, over the columns' concrete feet. */
function storeys(
  wall: Elevation,
  glass: PaneBuilder,
  { columns, foot = COLLAR, core = [] }: Side,
  seed: number
) {
  const { b, length } = wall;
  const edges = [0, ...columns, length];

  b.use(FRAME);
  patch(wall, [0, length], [foot - 0.2, 53.2], 0.06);

  for (let bay = 1; bay < edges.length; bay++) {
    const [l, r]: Span = [edges[bay - 1], edges[bay]];
    const blank = core.includes(bay - 1);
    const [p, q]: Span = blank ? [l + 0.65, r - 0.65] : [l + 0.36, r - 0.36];

    if (blank) {
      b.use(CORE);
      patch(wall, [l + 1, r - 1], [foot, HEAD], 0.16);
    }

    tops.forEach((top, floor) => {
      if (top - TALL < foot - 1) return;

      const ceiling = floor ? tops[floor - 1] - TALL : HEAD + 0.05;

      // The floor over the shops' is all plant, behind louvres.
      if (floor === FLOORS - 1) {
        b.use(FRAME);

        for (let i = 0; i < 4; i++)
          wall.face(
            [
              [p, top + 0.05 + i * 0.38, 0.12],
              [q, top + 0.05 + i * 0.38, 0.12],
              [q, top + 0.38 + i * 0.38, 0.07],
              [p, top + 0.38 + i * 0.38, 0.07],
            ],
            [0, 0.2, 1]
          );
      } else if (!blank)
        strip(
          wall,
          glass,
          [p, q],
          [top - 0.05, ceiling + 0.05],
          seed + floor * 13 + Math.floor(bay / 2)
        );

      // The slab bows out, and back in underneath, where it's always dark.
      const out = blank ? 0.45 : 0.62;
      const drop = blank ? 1.1 : TALL;
      const inner: Span = [p + 0.1, q - 0.1];

      b.use(blank ? 0x9a9a9a : SLAB);
      wall.face(
        [
          [p, top, 0.1],
          [q, top, 0.1],
          [inner[1], top - 0.14, out],
          [inner[0], top - 0.14, out],
        ],
        [0, 1, 0]
      );
      patch(wall, inner, [top - drop * 0.66, top - 0.14], out);
      b.use(blank ? 0x6c6c6c : UNDER);
      wall.face(
        [
          [inner[0], top - drop * 0.66, out],
          [inner[1], top - drop * 0.66, out],
          [q, top - drop, 0.14],
          [p, top - drop, 0.14],
        ],
        [0, -1, 0.6]
      );
      b.use(blank ? 0x808080 : 0x4c4c4c);

      for (const [from, to, side] of [
        [p, inner[0], -1],
        [q, inner[1], 1],
      ])
        wall.face(
          [
            [from, top, 0.1],
            [to, top - 0.14, out],
            [to, top - drop * 0.66, out],
            [from, top - drop, 0.14],
          ],
          [side, 0, 0.3]
        );
    });
  }

  // The deep band the columns stop under, and a rail along its top.
  b.use(SLAB);
  wall.moulding(
    [-0.28, length + 0.28],
    [
      [0.05, HEAD - 0.1],
      [0.5, HEAD + 0.5],
      [0.68, HEAD + 0.62],
      [0.68, 53.05],
      [-0.4, 53.25],
    ]
  );
  b.use(0x747474);
  bar(wall, [0, length], [54.05, 54.12], 0.42, 0.36);

  for (let u = 0.1; u < length; u += 2.4)
    patch(wall, [u, u + 0.05], [53.1, 54.05], 0.4);
}

/** The foot of a side: tall glass over a canopy, and shops under it. */
function base(
  wall: Elevation,
  glass: PaneBuilder,
  { columns, street, rooms }: Side,
  seed: number
) {
  const { b, length } = wall;
  const edges = [0, ...columns, length];

  const bays = edges.slice(1).map((r, i): Span => [edges[i] + 0.55, r - 0.55]);

  const upper: Span = [3.6, 6.05];
  const shop: Span = [-0.35, 2.6];

  b.use(FRAME);

  if (!street) {
    patch(wall, [0, length], [GROUND - 2, COLLAR], 0.04);

    return;
  }

  wall.skin(
    [0, length],
    [GROUND - 1.5, COLLAR + 0.1],
    0.05,
    rooms ? bays.map((u) => ({ u, y: shop })) : [],
    -0.1
  );

  bays.forEach((u, i) => {
    wall.glaze(
      glass,
      { u, y: upper },
      {
        v: 0.14,
        across: Math.round((u[1] - u[0]) / 1.2),
        seed: seed + i * 5,
        lit: 0.6,
        glow: 0x90,
        behind: 0x3a,
        look: GLASS,
      }
    );
  });

  if (rooms) shopRooms(wall, glass, bays, shop, seed);
  else
    bays.forEach((u, i) => {
      wall.glaze(
        glass,
        { u, y: shop },
        {
          v: 0.14,
          across: u[1] - u[0] > 3.4 ? 3 : 2,
          seed: seed + i * 7,
          lit: 0.85,
          glow: 0x88,
          behind: 0x40,
          look: GLASS,
        }
      );
    });

  // Fascias over the shops, for signs that are left plain.
  b.use(0x5e5e5e);

  for (const u of bays) patch(wall, u, [2.62, 3], 0.08);
}

/** Glass to see through along a side, with a lit room behind it. */
function shopRooms(
  wall: Elevation,
  glass: PaneBuilder,
  bays: Span[],
  shop: Span,
  seed: number
) {
  const { b, length } = wall;
  const [p, q] = [wall.place(0, 0), wall.place(1, 0)];

  fill(
    b,
    glass,
    {
      at: [p[0], p[1]],
      right: [q[0] - p[0], q[1] - p[1]],
      width: length,
      foot: -0.5,
      roof: [3.2, 3.2],
      deep: 3.4,
      panes: bays.flatMap((u) =>
        lights(u, u[1] - u[0] > 3.4 ? 3 : 2, 0.07).map(
          ([l, r]): [number, number, number, number] => [l, r, ...shop]
        )
      ),
      doors: [],
    },
    { lit: 0.85, seed }
  );
}

/** On plan, `v` m out from two walls where they meet. */
function corner(before: Side, after: Side, v: number): Place {
  const outward = ({ from, to }: Side): Place => {
    const [dx, dz] = [to[0] - from[0], to[1] - from[1]];
    const length = Math.hypot(dx, dz);

    return [-dz / length, dx / length];
  };

  const [p, q] = [outward(before), outward(after)];
  const k = v / (1 + p[0] * q[0] + p[1] * q[1]);

  return [after.from[0] + (p[0] + q[0]) * k, after.from[1] + (p[1] + q[1]) * k];
}

/** The white canopy, rounded at its edge, round the street sides. */
function canopy(b: ModelBuilder) {
  const outline: Span[] = [
    [0, 2.98],
    [1.95, 2.98],
    [2.25, 3.08],
    [2.35, 3.26],
    [2.25, 3.44],
    [1.95, 3.52],
    [0, 3.6],
  ];

  SIDES.forEach((side, i) => {
    if (!side.street) return;

    const before = SIDES[(i + SIDES.length - 1) % SIDES.length];
    const after = SIDES[(i + 1) % SIDES.length];

    const at = (v: number, y: number, end: 0 | 1): Vec => {
      const open = end ? !after.street : !before.street;
      const own = new Elevation(b, side.from, side.to);

      const [x, z] = open
        ? own.place(end ? own.length : 0, v)
        : end
          ? corner(side, after, v)
          : corner(before, side, v);

      return [x, y, z];
    };

    for (let k = 1; k < outline.length; k++) {
      const [[v, y], [w, h]] = [outline[k - 1], outline[k]];

      b.use(k === 1 ? 0x868686 : TUBE);
      b.quad(
        at(0.9, 3.3, k % 2 ? 0 : 1),
        at(v, y, 0),
        at(v, y, 1),
        at(w, h, 1),
        at(w, h, 0)
      );
    }

    b.use(TUBE);

    for (const [end, open] of [
      [0, !before.street],
      [1, !after.street],
    ] as const)
      if (open)
        b.polygon(
          at(0.9, 3.3, end ? 0 : 1),
          outline.map(([v, y]) => at(v, y, end))
        );
  });
}

/** Strips along the street sides, for what the council drew over them. */
const strips = SIDES.flatMap(({ from, to, street }) => {
  if (!street) return [];

  const wall = new Elevation(new ModelBuilder(), from, to);

  return [
    [
      wall.place(-0.3, -0.35),
      wall.place(wall.length + 0.3, -0.35),
      wall.place(wall.length + 1.2, 4.2),
      wall.place(-1.2, 4.2),
    ],
  ];
});

export const toddBuilding: Civic = {
  id: "todd-building",
  name: "The Todd Building",
  osm: 256790288,
  site: [1748809.8, 5428025.3, 1.6],
  // The canopies the council drew as wedges over the pavement, along with the
  // foot of the walls they share corners with: both are put back below.
  gone: strips.map((outline) => ({ outline, high: 4.6 })),
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    SIDES.forEach((side, i) => {
      const { from, to, columns, foot = GROUND - 1.5 } = side;
      const before = SIDES[(i + SIDES.length - 1) % SIDES.length];
      const wall = new Elevation(b, from, to);
      const seed = 40 + i * 211;

      storeys(wall, glass, side, seed);

      if (foot < COLLAR) base(wall, glass, side, seed);

      const [out, back] = [wall.place(0, 1), wall.place(0, 0)];
      const facing = Math.atan2(out[1] - back[1], out[0] - back[0]);

      for (const u of columns)
        column(
          b,
          wall.place(u, 0.28),
          [facing - Math.PI / 2, facing + Math.PI / 2],
          3,
          foot
        );

      // One at the corner before it, seen from both of its sides.
      const other = Math.atan2(
        before.from[0] - before.to[0],
        before.to[1] - before.from[1]
      );

      const turn =
        ((facing - (other + Math.PI) + Math.PI * 5) % (Math.PI * 2)) - Math.PI;

      const middle = other + Math.PI + turn / 2;

      column(
        b,
        corner(before, side, 0.24),
        [middle - Math.PI * 0.62, middle + Math.PI * 0.62],
        4,
        Math.min(foot, before.foot ?? GROUND - 1.5)
      );
    });
    canopy(b);

    b.use(0xb0b0b0);
    new Elevation(b, SIDES[0].from, SIDES[0].to).letters(
      "THE TODD BUILDING",
      [2.37, 7.08, 0.63],
      0.26,
      { depth: 0.02, weight: 0.15, flat: true }
    );

    return { solid: b.build(), glass: glass.build() };
  },
};
