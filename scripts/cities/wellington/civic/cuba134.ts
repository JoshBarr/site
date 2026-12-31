import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { sashes, turned } from "./cubaParts";
import { type Elevation, head, type Opening, type Span } from "./elevation";
import { bars, footway, fronts, shopWindow, strut } from "./ghuzneeParts";
import { around, ends, patch, sheet } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { pick, roll } from "./weathered";
import type { Civic } from "./types";

// 134 Cuba Street (James Bennie, 1908), next to the old Hallenstein's: red
// brick with striped arches, little paired columns, a row of small arches
// under its string course, and an iron fire escape down the front of it.
//
// The council's block is behind it. The front is off Heritage New Zealand's
// photo of 2009 and one of the CubaDupa crowd from March 2017, on Flickr,
// with the balcony's timber slats as in Paora's photo of December 2025, on
// Wikimedia Commons. Its sizes are from the council's aerial photos (2022).
//
// Guessed: the floor behind the balcony's slats, as it was in 2009, and what
// is in the shop's window. The graffiti on its end wall is left out.

const BRICK = 0x585858;
const DEEP = 0x4a4a4a;
const CREAM = 0xb8b8b8;
const TAN = 0x949494;
const WORN = 0x6e6e6e;
const PLASTER = 0xa4a4a4;
const TIMBER = 0x6c6c6c;
const IRON = 0x444444;

const LINE: Place[] = [
  [10.4, 10.4],
  [13.6, 3.45],
];

const LENGTH = 7.65;
const MIDDLE = 3.84;
const SIDES = [-1, 1];

/** From the middle to that of the wide windows, and of the narrow ones. */
const FAR = 2.31;
const NEAR = 0.39;

const PIERS = [0.31, 2.72, 4.96, 7.34];

const TOP = 13.42;
const PARAPET = 12.24;
const STRING = 9.68;
const BASE = 4.22;

const wide = (side: number, y: Span): Opening => ({
  u: around(MIDDLE + side * FAR, 0.65),
  y,
  rise: 0.65,
});

const narrow = (side: number, y: Span): Opening => ({
  u: around(MIDDLE + side * NEAR, 0.27),
  y,
  rise: 0.27,
});

/** Two round-headed lights with a small round one between their heads. */
function twinned(
  wall: Elevation,
  glass: PaneBuilder,
  hole: Opening,
  seed: number
) {
  const { b } = wall;
  const at = (hole.u[0] + hole.u[1]) / 2;
  const spring = hole.y[1] - 0.65;
  const lit = roll(seed * 77) < 0.5;
  sashes(wall, glass, hole, {
    v: -0.17,
    paint: CREAM,
    meet: 0.42,
    frame: 0.08,
    seed,
    lit: lit ? 1 : 0,
  });
  b.use(CREAM);
  patch(wall, around(at, 0.05), [hole.y[0], spring], -0.125);
  sheet(wall, head(hole), -0.125);
  b.use(0x3a3a3a, lit ? 0x606060 : 0x0c0c0c);

  for (const side of SIDES)
    sheet(
      wall,
      head({
        u: around(at + side * 0.31, 0.24),
        y: [spring - 0.01, spring + 0.24],
        rise: 0.24,
      }),
      -0.12
    );
  wall.disc(at, spring + 0.39, 0.16, -0.12, { sides: 10 });
}

/** Bricks round an arch, pale and dark by turns if they're `striped`. */
function voussoirs(
  wall: Elevation,
  hole: Opening,
  thick: number,
  striped: boolean
) {
  const { b } = wall;
  const at = (hole.u[0] + hole.u[1]) / 2;
  const radius = (hole.u[1] - hole.u[0]) / 2;
  const spring = hole.y[1] - radius;
  const many = striped ? Math.round(radius * 26) | 1 : 6;

  const point = (turn: number, out: number): Span => [
    at - Math.cos(turn) * (radius + out),
    spring + Math.sin(turn) * (radius + out),
  ];

  for (let i = 0; i < many; i++) {
    const [p, q] = [(Math.PI * i) / many, (Math.PI * (i + 1)) / many];
    b.use(striped && i % 2 === 0 ? TAN : DEEP);
    sheet(
      wall,
      [point(p, 0), point(q, 0), point(q, thick), point(p, thick)],
      0.03
    );
  }

  b.use(striped ? TAN : DEEP);
  wall.band(
    Array.from({ length: 13 }, (_, i) => point((Math.PI * i) / 12, thick)),
    0.06,
    0.07
  );
}

/** A little round column with a leafy head, standing on a pier. */
function colonnette(wall: Elevation, u: number, [foot, top]: Span) {
  const { b } = wall;
  b.use(TAN);
  turned(
    wall,
    [u, 0.15],
    [
      [foot, 0.1],
      [foot + 0.1, 0.1],
      [foot + 0.14, 0.066],
      [top - 0.42, 0.06],
      [top - 0.4, 0.085],
      [top - 0.36, 0.07],
      [top - 0.12, 0.125],
      [top - 0.1, 0.125],
    ],
    [-1, -0.5, 0.5, 1]
  );
  wall.block(around(u, 0.135), [top - 0.11, top], 0.29);
}

function upper(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  const y: Span = [STRING + 0.04, 11.5];

  const holes = SIDES.flatMap((side) => [
    wide(side, y),
    narrow(side, [y[0], 11.12]),
  ]);

  b.use(BRICK);
  wall.skin([0, LENGTH], [STRING, PARAPET], 0, holes, -0.24);

  for (const [i, hole] of holes.entries()) {
    const big = i % 2 === 0;

    if (big) twinned(wall, glass, hole, 3 + i);
    else
      sashes(wall, glass, hole, {
        v: -0.17,
        paint: CREAM,
        meet: 0.46,
        frame: 0.07,
      });
    voussoirs(wall, hole, big ? 0.22 : 0.17, false);
  }

  for (const [i, at] of PIERS.entries()) {
    const half = i % 3 ? 0.24 : 0.3;
    b.use(BRICK);
    wall.block(around(at, half), [STRING, PARAPET], 0.09, 0, "upright");
    b.use(WORN);
    wall.block(around(at, half + 0.02), [PARAPET, TOP + 0.04], 0.16, -0.3);
    wall.block(around(at, half + 0.04), [STRING, STRING + 0.24], 0.15);
  }

  // The parapet's plaster, gone darker in streaks.
  b.use(WORN);
  wall.block([0, LENGTH], [PARAPET, TOP - 0.02], 0.06, -0.3);
  wall.moulding(
    [0, LENGTH],
    [
      [0.06, TOP - 0.14],
      [0.13, TOP - 0.12],
      [0.13, TOP - 0.02],
      [0.06, TOP],
    ]
  );
  b.use(0x666666);

  for (let i = 0; i < 11; i++) {
    const u = 0.75 + i * 0.58 + 0.2 * roll(i + 9);
    const long = 0.35 + 0.6 * roll(i + 40);

    if (PIERS.some((at) => Math.abs(at - u) < 0.36)) continue;
    patch(
      wall,
      around(u, 0.03 + 0.05 * roll(i)),
      [TOP - 0.14 - long, TOP - 0.14],
      0.064
    );
  }
}

/** The string course, on its row of small arches, and the paired columns. */
function strings(wall: Elevation) {
  const { b } = wall;
  b.use(WORN);
  wall.moulding(
    [-0.02, LENGTH + 0.02],
    [
      [0, 9.2],
      [0.12, 9.22],
      [0.16, 9.34],
      [0.34, 9.42],
      [0.38, 9.58],
      [0.38, 9.64],
      [0, 9.74],
    ]
  );

  for (let bay = 0; bay < 3; bay++) {
    const [l, r]: Span = [PIERS[bay] + 0.36, PIERS[bay + 1] - 0.36];
    const step = (r - l) / 5;
    b.use(TAN);
    wall.block([l, r], [9.1, 9.2], 0.1);
    wall.moulding(
      [l - 0.1, r + 0.1],
      [
        [0, 8.3],
        [0.08, 8.32],
        [0.08, 8.42],
        [0, 8.46],
      ]
    );

    for (let i = 0; i < 5; i++) {
      const at = l + (i + 0.5) * step;
      b.use(0x7c7c7c);
      sheet(
        wall,
        head({ u: around(at, step * 0.46), y: [8.6, 9.08], rise: step * 0.46 }),
        0.03
      );
      b.use(0x484848);
      sheet(
        wall,
        head({ u: around(at, step * 0.3), y: [8.6, 8.98], rise: step * 0.3 }),
        0.036
      );
    }

    b.use(TAN);

    for (let i = 1; i < 5; i++)
      wall.block(around(l + i * step, 0.045), [8.52, 8.84], 0.1, 0, "hung");
  }

  for (const [i, at] of PIERS.entries()) {
    for (const off of i % 3 ? [-0.14, 0.14] : [-0.15, 0.15])
      colonnette(wall, at + off, [7.24, 8.62]);
    b.use(BRICK);
    wall.block(around(at, 0.28), [8.7, 9.2], 0.2, 0, "upright");
    b.use(TAN);
    wall.block(around(at, 0.31), [8.6, 8.7], 0.32);
  }
}

function first(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;

  const holes = SIDES.flatMap((side) => [
    wide(side, [5.06, 7.55]),
    narrow(side, [5.06, 7.12]),
  ]);

  b.use(BRICK);
  wall.skin([0, LENGTH], [BASE, STRING], 0, holes, -0.24);

  for (const [i, hole] of holes.entries()) {
    const big = i % 2 === 0;

    if (big) twinned(wall, glass, hole, 11 + i);
    else
      sashes(wall, glass, hole, {
        v: -0.17,
        paint: CREAM,
        meet: 0.46,
        frame: 0.07,
      });
    voussoirs(wall, hole, big ? 0.36 : 0.24, true);
  }

  // The piers, each with a cap that the columns stand on.
  for (const [i, at] of PIERS.entries()) {
    const half = i % 3 ? 0.3 : 0.31;
    b.use(DEEP);
    wall.block(around(at, half), [BASE, 6.98], 0.16, 0, "upright");
    wall.moulding(around(at, half + 0.05), [
      [0, 6.86],
      [0.2, 6.9],
      [0.3, 7.04],
      [0.3, 7.14],
      [0, 7.24],
    ]);
    b.use(WORN);
    wall.block(around(at, half + 0.04), [BASE, BASE + 0.3], 0.21);
  }

  b.use(DEEP);
  wall.moulding(
    [0, LENGTH],
    [
      [0, 4.8],
      [0.12, 4.86],
      [0.12, 4.98],
      [0, 5.04],
    ]
  );

  // Patterned brick under the sills, and a lozenge over the narrow windows.
  b.use(TAN);

  for (let i = 0; i < 9; i++) {
    const u = MIDDLE - 3 + i * 0.75;
    sheet(
      wall,
      [
        [u - 0.13, 4.62],
        [u, 4.5],
        [u + 0.13, 4.62],
        [u, 4.74],
      ],
      0.012
    );
  }

  for (const [off, y] of [
    [0, 7.78],
    [-0.16, 7.92],
    [0.16, 7.92],
    [0, 8.06],
    [0, 7.92],
  ])
    sheet(
      wall,
      [
        [MIDDLE + off - 0.075, y],
        [MIDDLE + off, y - 0.065],
        [MIDDLE + off + 0.075, y],
        [MIDDLE + off, y + 0.065],
      ],
      0.012
    );

  // Boxes of ferns on the narrow windows' sills.
  for (const [i, side] of SIDES.entries()) {
    const at = MIDDLE + side * NEAR;
    b.use(WORN);
    wall.block(around(at, 0.27), [5.04, 5.24], 0.24, 0);
    b.use(0x565656);

    for (let k = 0; k < 5; k++)
      wall.face(
        [
          [at - 0.2 + k * 0.09, 5.24, 0.12],
          [at - 0.12 + k * 0.09, 5.24, 0.16],
          [at - 0.24 + k * 0.12, 5.42 + 0.16 * roll(i * 9 + k), 0.24],
        ],
        [0, 0.2, 1]
      );
  }
}

/** Down from the top left window, across, and along under the right one. */
function fireEscape(wall: Elevation) {
  const { b } = wall;
  const out = 0.92;

  const landing = ([l, r]: Span, y: number, open: Span) => {
    b.use(IRON);
    wall.block([l, r], [y - 0.07, y], out, 0.1);

    for (const h of [0.5, 0.98]) {
      const runs: Span[] = [
        [l, open[0]],
        [open[1], r],
      ];

      for (const run of runs)
        if (run[1] - run[0] > 0.1)
          wall.block(run, [y + h - 0.025, y + h], out, out - 0.03);
      wall.block([l, l + 0.03], [y + h - 0.025, y + h], out, 0.05);
      wall.block([r - 0.03, r], [y + h - 0.025, y + h], out, 0.05);
    }

    for (const u of [l, r - 0.04])
      wall.block([u, u + 0.04], [y, y + 1], out, out - 0.04);

    for (const u of [l + 0.2, r - 0.2])
      strut(wall, [u, y - 0.75, 0.04], [u, y - 0.06, out - 0.1], 0.025);
  };

  landing([0.68, 1.78], 9.84, [1.2, 1.78]);
  landing([4.5, 7.05], 5.24, [4.5, 5.1]);

  // The flight between them: its sides, its treads and its handrails.
  const [from, to]: [Span, Span] = [
    [1.72, 9.84],
    [4.75, 5.26],
  ];

  b.use(IRON);

  for (const v of [0.42, out]) {
    strut(wall, [from[0], from[1], v], [to[0], to[1], v], 0.05);
    strut(wall, [from[0], from[1] + 0.9, v], [to[0], to[1] + 0.9, v], 0.022);

    for (const k of [0.25, 0.5, 0.75]) {
      const [u, y] = [0, 1].map((n) => from[n] + (to[n] - from[n]) * k);
      wall.block(
        around(u, 0.018),
        [y, y + 0.9],
        v + 0.018,
        v - 0.018,
        "upright"
      );
    }
  }

  for (let i = 1; i < 18; i++) {
    const [u, y] = [0, 1].map((n) => from[n] + ((to[n] - from[n]) * i) / 18);
    wall.block(around(u, 0.11), [y - 0.03, y], out, 0.42);
  }
}

/** Behind the balcony's slats: plaster, a door and an old fanlight. */
function mezzanine(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;

  const holes: Opening[] = [
    { u: [0.7, 1.75], y: [3.12, 3.98] },
    { u: [2.3, 3], y: [2.9, 3.98] },
    { u: around(MIDDLE + 0.2, 0.62), y: [3.1, 3.98], rise: 0.6 },
    { u: [5.45, 6.8], y: [3.12, 3.98] },
  ];

  b.use(PLASTER);
  wall.skin([0, LENGTH], [2.6, BASE], 0.04, holes, -0.2);

  for (const hole of holes)
    sashes(wall, glass, hole, {
      v: -0.15,
      paint: IRON,
      meet: 0,
      across: 2,
      lit: 0.7,
      glow: 0x50,
    });
}

function street(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;

  const shop: Opening = { u: [3.35, 6.1], y: [-0.32, 1.92] };

  const doors: Opening[] = [
    { u: [0.72, 1.6], y: [-0.62, 1.9] },
    { u: [6.4, 7.25], y: [-0.62, 1.92] },
  ];

  const small: Opening = { u: [2.32, 2.82], y: [0.35, 1.6], rise: 0.25 };

  b.use(PLASTER);
  wall.skin([0, LENGTH], [-1.2, 2.7], 0.04, [shop, ...doors, small], -0.22);
  shopWindow(wall, glass, shop, { seed: 45, across: 2, glow: 0x7c });

  for (const [i, hole] of [...doors, small].entries())
    shopWindow(wall, glass, hole, {
      seed: 47 + i,
      across: 1,
      v: -0.17,
      show: "nothing",
      thick: 0.08,
      glow: i === 1 ? 0x70 : 0x34,
    });

  // A few coats on a rail.
  for (let i = 0; i < 9; i++) {
    b.use(
      pick([0x4a4a4a, 0x767676, 0x5e5e5e, 0x8a8a8a], roll(i + 3)),
      0x181818
    );
    patch(
      wall,
      [3.5 + i * 0.17, 3.63 + i * 0.17],
      [0.55 - 0.2 * roll(i), 1.35],
      -0.168
    );
  }

  b.use(CREAM);
  wall.block([3.15, 7.4], [2.02, 2.5], 0.09);
  wall.block([0.62, 1.7], [1.98, 2.24], 0.08);
  b.use(0x606060);
  wall.letters("134", [1.16, 2.03, 0.085], 0.15, { flat: true, depth: 0.01 });

  b.use(DEEP);
  wall.block([0.04, 0.5], [-0.1, 1.2], 0.07, 0.04);
  wall.block([1.72, 1.96], [-0.5, 1.5], 0.07, 0.04);
}

/** The balcony over the footpath, its front of upright timber slats. */
function balcony(wall: Elevation) {
  const { b } = wall;
  const span: Span = [-0.15, LENGTH + 0.05];
  const out = 2.45;

  b.use(0x5c5c5c);
  wall.face(
    [
      [span[0], 3, 0],
      [span[1], 3, 0],
      [span[1], 3, out],
      [span[0], 3, out],
    ],
    [0, 1, 0]
  );
  b.use(0x9a9a9a);
  wall.face(
    [
      [span[0], 2.74, 0],
      [span[1], 2.74, 0],
      [span[1], 2.74, out],
      [span[0], 2.74, out],
    ],
    [0, -1, 0]
  );
  b.use(TIMBER);
  wall.block(span, [2.7, 3.02], out, out - 0.05);
  ends(wall, span, [2.7, 3.02], out);
  bars(wall, span, [2.62, 4.12], out + 0.03, {
    every: 0.135,
    wide: 0.075,
    rail: 0,
  });
  wall.block(span, [4.1, 4.18], out + 0.08, out - 0.08);

  for (let i = 0; i <= 3; i++) {
    const u = span[0] + 0.07 + ((span[1] - span[0] - 0.14) * i) / 3;
    wall.block(around(u, 0.07), [2.6, 4.24], out + 0.1, out - 0.04);
  }

  b.use(0x808080, 0xffffff);

  for (const u of [2, 5.6])
    wall.block(around(u, 0.25), [2.68, 2.74], 1.4, 1.28, "hung");
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const [wall] = fronts(b, LINE);

  upper(wall, glass);
  strings(wall);
  first(wall, glass);
  mezzanine(wall, glass);
  street(wall, glass);
  b.use(BRICK);
  ends(wall, [0, LENGTH], [-1.2, PARAPET], 0, -0.3);
  fireEscape(wall);
  balcony(wall);

  return { solid: b.build(), glass: glass.build() };
}

export const cuba134: Civic = {
  id: "cuba-134",
  name: "Commercial Building of 1908, Cuba Street",
  osm: 1027605028,
  site: [1748653.5, 5427157.3, 10.5],
  // The council's verandah.
  gone: [{ outline: footway(LINE, 2.8), high: 4.4 }],
  create,
};
