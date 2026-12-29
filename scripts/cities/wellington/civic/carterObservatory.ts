import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation } from "./elevation";
import { Front, type Spot } from "./joinery";
import type { Place } from "./plan";
import { type Look, PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Space Place at Carter Observatory: the old brick observatory of 1941 with
// two telescope domes on its roof, and the planetarium beside it, a white drum
// and dome with slatted timber screens, reached by a glass porch.
//
// All of it's off three photos on Wikipedia's page for it: the whole of it
// from the lawn to the east, the way in, and the big telescope's dome over
// its brick tower. The council's 2022 block has all three domes, in a dozen
// flat sides, so rounder ones go over them with their seams and shutters, the
// shutters standing where the block has them. The small dome's only half in
// view in any of them, and the west side isn't at all: that's as the block has
// it.
//
// The porch is a solid box in the block, so it's glass on its outside with
// nothing behind, and its doors are at the front of it, where in life they're
// set well back. The crosses are on the real glass, but each one's place is
// made up. The banner's lettering is short of its small print.
//
// Set out on each wall by metres along it, up and out: see joinery.ts.

// Greys.
const WHITE = 0xe6e6e6;
const SEAM = 0xbebebe;
const STONE = 0xd2d2d2;
const TIMBER = [0x7e7e7e, 0x868686] as const;
const SHADE = 0x464646;
const STEEL = 0x3c3c3c;
const PURPLE = 0x444444;

const TINTED: Look = { tone: 0.05, day: 0.62, night: 0.14, mesh: 0 };

/** A dome's outline, from its foot to its top. */
type Curve = readonly (readonly [up: number, out: number])[];

/** Round a centre, by compass: 0 is north, and 90 east. */
const round = ([x, z]: Place, bearing: number, out: number): Place => {
  const angle = (bearing * Math.PI) / 180;

  return [x + Math.sin(angle) * out, z - Math.cos(angle) * out];
};

/** Rings one on the next, `sides` round. The last can come to a point. */
function rings(b: ModelBuilder, centre: Place, curve: Curve, sides: number) {
  for (let i = 1; i < curve.length; i++) {
    const [[low, wide], [high, narrow]] = [curve[i - 1], curve[i]];
    const inside: Vec = [centre[0], Math.min(low, high) - 1, centre[1]];

    for (let k = 0; k < sides; k++) {
      const [p, q] = [k, k + 1].map((n) => (n * 360) / sides);

      const at = (bearing: number, out: number, y: number): Vec => {
        const [x, z] = round(centre, bearing, out);

        return [x, y, z];
      };

      const [a, c] = [at(p, wide, low), at(q, wide, low)];

      if (narrow === 0) b.triangle(inside, a, c, at(p, 0, high));
      else b.quad(inside, a, c, at(q, narrow, high), at(p, narrow, high));
    }
  }
}

/** Raised seams up a dome. */
function seams(b: ModelBuilder, centre: Place, curve: Curve, count: number) {
  const half = 0.035;

  for (let k = 0; k < count; k++) {
    const bearing = (k * 360) / count;
    const [sx, sz] = round([0, 0], bearing + 90, half);

    for (let i = 1; i < curve.length - 1; i++) {
      const [p, q] = [curve[i - 1], curve[i]].map(([y, out]) => {
        const [x, z] = round(centre, bearing, out + 0.045);

        return [x, y + 0.03, z];
      });

      b.quad(
        [centre[0], curve[i][0] - 2, centre[1]],
        [p[0] - sx, p[1], p[2] - sz],
        [p[0] + sx, p[1], p[2] + sz],
        [q[0] + sx, q[1], q[2] + sz],
        [q[0] - sx, q[1], q[2] - sz]
      );
    }
  }
}

/**
 * The shutter a telescope looks out by: a hoop over the dome to past its top.
 * `proud` is how far it stands off at each step, enough to hide the block's.
 */
function shutter(
  b: ModelBuilder,
  centre: Place,
  curve: Curve,
  bearing: number,
  half: number,
  proud: readonly number[]
) {
  const path = [
    ...curve,
    ...curve
      .slice(0, -1)
      .toReversed()
      .slice(0, 2)
      .map(([y, out]) => [y, -out] as const),
  ];

  const [sx, sz] = round([0, 0], bearing + 90, half);

  b.loft(
    path.map(([y, out], i): Vec[] => {
      const before = path[Math.max(i - 1, 0)];
      const after = path[Math.min(i + 1, path.length - 1)];
      const [dy, dr] = [after[0] - before[0], after[1] - before[1]];
      const long = Math.hypot(dy, dr);

      return (
        [
          [-1, -0.15],
          [-1, proud[i]],
          [1, proud[i]],
          [1, -0.15],
        ] as const
      ).map(([side, off]) => {
        const [x, z] = round(centre, bearing, out + (dy / long) * off);

        return [x + sx * side, y - (dr / long) * off, z + sz * side];
      });
    })
  );
}

/** The planetarium's middle, and its dome. */
const DRUM: Place = [3.5, 7.9];

const PLANETARIUM: Curve = [
  [5.86, 5.72],
  [6.6, 5.42],
  [7.36, 4.86],
  [8.06, 3.94],
  [8.6, 2.76],
  [8.92, 1.4],
  [9.02, 0],
];

function planetarium(b: ModelBuilder, glass: PaneBuilder) {
  b.use(WHITE, 0x101010);
  rings(b, DRUM, PLANETARIUM, 26);

  // Its drum, and the rim that comes out from the top of that.
  rings(
    b,
    DRUM,
    [
      [-4, 5.86],
      [4.86, 5.86],
      [5.3, 6.1],
      [5.98, 6.14],
      [6, 5.6],
    ],
    30
  );

  const cap = new Front(b, glass, [3.05, 7.9], [3.95, 7.9]);
  cap.box(0xd0d0d0, [0, 0.9], [8.9, 9.2], [-0.3, 0.3]);

  // Screens round its front, nine wide, with a banner over two of them.
  const wide = 9;
  const [low, high] = [1.62, 5.72];

  for (let i = 0; i < 9; i++) {
    const left = 84 - i * wide;

    if (i === 3) continue;
    const span = i === 2 ? 2 : 1;
    const start = round(DRUM, left, 6.3);
    const end = round(DRUM, left - wide * span, 6.3);
    const screen = new Front(b, glass, start, end);
    const long = screen.length;

    if (span === 2) {
      banner(b, screen, start, end);
      continue;
    }

    screen.box(SHADE, [0, long], [low, high], [-0.06, 0]);
    const tone = TIMBER[i % 2];
    const slope = i % 2 ? 0.85 : -0.85;
    const rise = slope * (long - 0.06);

    for (
      let y = low + 0.04 + Math.max(-rise, 0);
      y < high - 0.16 - Math.max(rise, 0);
      y += 0.22
    )
      screen.shape(
        tone,
        [
          [0.03, y],
          [long - 0.03, y + rise],
          [long - 0.03, y + rise + 0.14],
          [0.03, y + 0.14],
        ],
        0.03
      );

    // The corners that no whole slat fits in.
    const [near, far] = slope > 0 ? [0.03, long - 0.03] : [long - 0.03, 0.03];
    screen.shape(
      tone,
      [
        [far, low + 0.04],
        [far, low + Math.abs(rise) - 0.04],
        [near, low + 0.04],
      ],
      0.03
    );
    screen.shape(
      tone,
      [
        [near, high - 0.04],
        [near, high - Math.abs(rise) + 0.04],
        [far, high - 0.04],
      ],
      0.03
    );
    screen.stick(0x9a9a9a, [0, low], [0, high], 0.05, { off: 0, deep: 0.05 });
  }
}

/** The banner: a kite of pale and dark, and the place's name. */
function banner(b: ModelBuilder, wall: Front, start: Place, end: Place) {
  const long = wall.length;
  const [low, high] = [1.7, 5.85];
  wall.box(PURPLE, [0, long], [low, high], [-0.04, 0.05]);
  wall.shape(
    0xaeaeae,
    [
      [0.02, 2.75],
      [long * 0.48, 3.68],
      [0.02, 4.6],
    ],
    0.06,
    0x303030
  );
  wall.shape(
    0x363636,
    [
      [0.02, low + 0.02],
      [long - 0.02, low + 0.02],
      [long - 0.02, 2.75],
      [long * 0.48, 3.68],
      [0.02, 2.75],
    ],
    0.055,
    0x141414
  );

  b.use(0xf0f0f0, 0x505050);
  const words = new Elevation(b, start, end);

  for (const [text, u, y, size] of [
    ["Space", 0.8, 5.1, 0.42],
    ["Place", 0.77, 4.68, 0.42],
    ["At Carter", 1.42, 4.42, 0.15],
    ["Observatory", 1.42, 4.24, 0.15],
    ["Travel the", 0.72, 2.45, 0.2],
    ["southern skies", 0.92, 2.2, 0.2],
  ] as const)
    words.letters(text, [u, y, 0.045], size, {
      flat: true,
      weight: 0.18,
      depth: 0.025,
    });
}

/** The glass porch, its roof coming up to the front. */
function porch(b: ModelBuilder, glass: PaneBuilder) {
  const roofAt = (x: number) => 4.26 + 0.083 * x;
  const floor = 1.42;

  const south = new Front(b, glass, [1.58, 1.6], [10.46, 1.78]);
  const north = new Front(b, glass, [10.55, -0.86], [1.64, -1.04]);
  const east = new Front(b, glass, [10.46, 1.78], [10.55, -0.86]);

  for (const [side, at] of [
    [south, (u: number) => 1.6 + u],
    [north, (u: number) => 10.55 - u],
    [east, () => 10.55],
  ] as const) {
    const long = side.length;
    const bays = side === east ? 2 : 5;
    const head = (u: number) => roofAt(at(u)) - 0.34;
    side.shape(
      0x3e3e3e,
      [
        [0, floor],
        [long, floor],
        [long, head(long)],
        [0, head(0)],
      ],
      0.03,
      0x8a8a8a
    );

    for (let i = 0; i < bays; i++) {
      const [p, q] = [i, i + 1].map((k) => (long * k) / bays);
      glass.bay(side.station(p), side.station(q), {
        bay: i,
        off: 0.08,
        foot: [floor, floor],
        head: [head(p), head(q)],
        sill: floor,
        rise: 2.3,
        lookAt: TINTED,
      });
      side.box(
        STEEL,
        [p - 0.05, p + 0.05],
        [floor - 0.2, head(p)],
        [0.05, 0.17]
      );
    }

    side.box(
      STEEL,
      [long - 0.05, long + 0.05],
      [floor - 0.2, head(long)],
      [0.05, 0.17]
    );
    side.stick(STEEL, [0, floor + 2.3], [long, floor + 2.3], 0.1, {
      off: 0.05,
      deep: 0.08,
    });

    // The frame its roof lies on.
    side.stick(
      STEEL,
      [-0.1, head(0) + 0.14],
      [long + 0.1, head(long) + 0.14],
      0.3,
      {
        off: 0.02,
        deep: 0.2,
      }
    );
  }

  // The doors, with the name on the glass beside them.
  east.box(STEEL, [1.98, 2.06], [floor, floor + 2.3], [0.05, 0.14]);
  east.box(0x9a9a9a, [1.9, 1.94], [floor + 0.7, floor + 1.5], [0.09, 0.16]);
  b.use(0xd0d0d0, 0x505050);
  const words = new Elevation(b, [10.46, 1.78], [10.55, -0.86]);
  words.letters("Space", [0.68, 3.02, 0.07], 0.24, { flat: true, depth: 0.03 });
  words.letters("Place", [0.66, 2.76, 0.07], 0.24, { flat: true, depth: 0.03 });

  // Its glass roof runs out past the frame, with bars across it.
  const cover = (x: number, z: number, up: number): Vec => [
    x,
    roofAt(x) + up,
    z,
  ];

  b.use(0xa2a2a2);
  b.slab(
    [
      cover(1.6, -1.36, 0.1),
      cover(11.05, -1.36, 0.1),
      cover(11.05, 2.06, 0.1),
      cover(1.6, 2.06, 0.1),
    ],
    [0, -0.035, 0]
  );
  b.use(0x6e6e6e);

  for (let x = 2.5; x < 11; x += 1.18)
    b.quad(
      cover(x, 0.3, -9),
      cover(x - 0.03, -1.36, 0.115),
      cover(x + 0.03, -1.36, 0.115),
      cover(x + 0.03, 2.06, 0.115),
      cover(x - 0.03, 2.06, 0.115)
    );

  // White crosses on the glass.
  for (const [side, u, y, size] of [
    [east, 0.42, 1.7, 0.2],
    [east, 0.95, 2.2, 0.14],
    [east, 1.7, 2.45, 0.22],
    [east, 2.35, 1.95, 0.22],
    [east, 2.4, 3.2, 0.16],
    [east, 0.5, 3.95, 0.2],
    [north, 0.6, 3.1, 0.2],
    [north, 0.95, 1.9, 0.14],
    [north, 2.1, 2.5, 0.22],
    [north, 3.1, 3.3, 0.14],
    [north, 4, 2.1, 0.18],
    [north, 6.2, 2.7, 0.2],
    [south, 8.2, 2.4, 0.2],
    [south, 7.1, 3.2, 0.15],
    [south, 6.3, 1.9, 0.2],
  ] as const)
    for (const way of [1, -1]) {
      const [du, dy] = [size * 0.7, size * 0.7 * way];
      const k = 0.2;
      side.shape(
        0xdcdcdc,
        [
          [u - du - dy * k, y - dy + du * k],
          [u - du + dy * k, y - dy - du * k],
          [u + du + dy * k, y + dy - du * k],
          [u + du - dy * k, y + dy + du * k],
        ],
        0.1,
        0x404040
      );
    }
}

/** A window of small panes in a white frame, let into the brick. */
function sash(front: Front, [l, r]: Spot, [low, high]: Spot, lit: number) {
  front.window([l, r], [low, high], {
    trim: STONE,
    wide: 0.07,
    across: 3,
    up: 4,
    lit,
  });
  front.panel(0x3e3e3e, [l - 0.25, r + 0.25], [high + 0.14, high + 0.2], 0.05);
}

/** The brick observatory: its white copings, windows, and the big dome. */
function observatory(b: ModelBuilder, glass: PaneBuilder) {
  const front = new Front(b, glass, [2.26, -1.29], [2.73, -22.95]);
  const tower = new Front(b, glass, [4.38, -8.24], [4.55, -15.65]);

  for (const [p, q, top] of [
    [[2.26, -1.29], [2.41, -8.3], 6.02],
    [[-3.17, -8.42], [4.38, -8.23], 6.72],
    [[4.38, -8.24], [4.55, -15.65], 6.72],
    [[4.55, -15.65], [-3, -15.83], 6.72],
    [[2.57, -15.7], [2.73, -22.95], 6.02],
    [[2.73, -22.95], [-2.39, -23.06], 6.02],
    [[-2.39, -23.06], [-2.34, -25.42], 6.02],
    [[-2.34, -25.42], [-10.05, -25.6], 6.02],
  ] as const) {
    const wall = new Front(b, glass, p, q);
    wall.box(
      WHITE,
      [-0.08, wall.length + 0.08],
      [top - 0.2, top + 0.05],
      [-0.3, 0.09]
    );
    wall.box(WHITE, [-0.02, wall.length + 0.02], [0.6, 2.3], [0.02, 0.07]);
  }

  for (const [l, r] of [
    [1.7, 2.9],
    [4, 5.2],
    [15.75, 16.95],
    [18.9, 20.1],
  ] as const)
    sash(front, [l, r], [2.75, 4.84], l > 15 ? 0x6c6c6c : 0x8c8c8c);

  // The tall window in its stone frame, with a cornice over it.
  const [l, r] = [3.24, 4.32];
  tower.panel(0x323232, [l, r], [2.95, 5.8], 0.05, 0x7c7c7c);

  for (const [p, q, bay] of [
    [l, l + 0.2, 0],
    [l + 0.2, r - 0.2, 1],
    [r - 0.2, r, 2],
  ])
    glass.bay(tower.station(p), tower.station(q), {
      bay,
      off: 0.08,
      foot: [2.95, 2.95],
      head: [5.8, 5.8],
      sill: 2.95,
      rise: 0.475,
      lookAt: TINTED,
    });

  for (const [p, q] of [
    [2.94, l],
    [r, 4.62],
  ])
    tower.box(STONE, [p, q], [2.7, 6.12], [0.03, 0.16]);

  tower.box(STONE, [2.94, 4.62], [5.8, 6.12], [0.03, 0.16]);
  tower.box(STONE, [2.88, 4.68], [2.66, 2.95], [0.03, 0.24]);
  tower.mould(
    WHITE,
    [2.84, 4.72],
    [
      [0.03, 6.12],
      [0.18, 6.12],
      [0.3, 6.24],
      [0.3, 6.3],
      [0.03, 6.3],
    ]
  );

  // The name on the parapet, and its floodlights.
  tower.box(0xdcdcdc, [2.42, 5.02], [6.74, 7.2], [-0.12, 0.05], 0x1c1c1c);
  b.use(STEEL);
  const words = new Elevation(b, [4.38, -8.24], [4.55, -15.65]);
  words.letters("CARTER", [3.72, 6.99, 0.04], 0.15, {
    flat: true,
    weight: 0.13,
    depth: 0.02,
  });
  words.letters("OBSERVATORY", [3.72, 6.8, 0.04], 0.15, {
    flat: true,
    weight: 0.13,
    depth: 0.02,
  });
  tower.box(WHITE, [1.3, 1.6], [6.24, 6.38], [0.04, 0.24], 0x404040);
  front.box(WHITE, [17.4, 17.65], [5.5, 5.64], [0.04, 0.24], 0x404040);

  const big: Place = [0.72, -12.05];
  const small: Place = [-7.5, -2];

  for (const [centre, curve, bearing, proud, half] of [
    [
      big,
      [
        [6.66, 3.2],
        [7.55, 3.24],
        [8.4, 3.09],
        [9.1, 2.67],
        [9.72, 1.95],
        [10.16, 1.08],
        [10.32, 0],
      ],
      44,
      [0.55, 0.42, 0.42, 0.56, 0.84, 0.9, 0.8, 0.66, 0.62],
      0.85,
    ],
    [
      small,
      [
        [5.8, 3],
        [6.7, 2.82],
        [7.42, 2.54],
        [7.99, 2.02],
        [8.42, 1.23],
        [8.6, 0],
      ],
      -84,
      [0.2, 0.2, 0.42, 0.68, 0.98, 0.92, 0.84, 0.8],
      0.8,
    ],
  ] as const) {
    b.use(WHITE, 0x101010);
    rings(b, centre, curve, 24);
    b.use(SEAM);
    seams(b, centre, curve, 24);
    b.use(0xd4d4d4);
    shutter(b, centre, curve, bearing, half, proud);
  }
}

export const carterObservatory: Civic = {
  id: "carter-observatory",
  name: "Space Place at Carter Observatory",
  osm: 100599896,
  site: [1747982.3, 5428173.8, 122],
  create: () => {
    const solid = new ModelBuilder();
    const glass = new PaneBuilder();

    planetarium(solid, glass);
    porch(solid, glass);
    observatory(solid, glass);

    return { solid: solid.build(), glass: glass.build() };
  },
};
