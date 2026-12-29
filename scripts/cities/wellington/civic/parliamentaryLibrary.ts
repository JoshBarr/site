import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, head, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Parliamentary Library, beside Parliament House: Thomas Turnbull's
// Gothic of 1899. Its pointed windows, the arcade and gable of its
// porch, its parapets, pinnacles and roses, and the iron cresting on its roofs.
//
// The council's 2022 model has the walls, roofs, gables and chimneys. The east
// front's measured against it off photos on Wikimedia Commons: Jill B's square
// on (2007), one from the southeast (2024), and G. O'Beirne's (2006). The
// south side's from the council's own photos of its walls, which are blurred.
// No photo shows the north, so it only has the cornice carried on along it,
// a guess. The arcade can't be opened in the council's wall, and is dark
// behind the arches. The quatrefoils of the parapets are plain squares.

const PAINT = 0x868686;
const TRIM = 0x949494;
const OCHRE = 0x626262;
const VOID = 0x333333;
const ROSE = 0x3e3e3e;
const PIERCED = 0x565656;
const IRON = 0x3c3c3c;
const DOOR = 0x2c2c2c;
const STEP = 0x808080;
const LAMP = 0xffffff;
const LAMP_OFF = 0x808080;

/** Below the ground at the east front. */
const DOWN = -3;

/** How far a wall's face is brought out to cut its windows in. */
const FACE = 0.22;

/** Of the porch's steps. */
const RISERS = 6;

/** Under the cornice, and the top of the parapet on it. */
const EAVES = 11.95;
const PARAPET = 13.95;

const around = (u: number, half: number): Span => [u - half, u + half];

/** A pointed window, its arch as tall as these are. */
const lancet = (u: number, half: number, sill: number, top: number) => ({
  u: around(u, half),
  y: [sill, top] as const,
  rise: half * 1.5,
  pointed: true,
});

/** A pointed window's hood, and the shafts it stands on. */
function hood(wall: Elevation, hole: Opening, face: number) {
  const { b } = wall;
  const [l, r] = hole.u;
  const line = head(hole);
  const spring = line[0][1];
  const wide = r - l;

  const over = head({
    u: [l - 0.14 * wide - 0.08, r + 0.14 * wide + 0.08],
    y: [hole.y[0], hole.y[1] + 0.2 * wide + 0.12],
    rise: (hole.rise ?? 0) * 1.28 + 0.12,
    pointed: true,
  });

  b.use(TRIM);
  wall.band(line, 0.1 * wide + 0.04, face + 0.07, face, false);
  wall.band(over, 0.1 * wide + 0.04, face + 0.16, face, false);

  for (const [u, side] of [
    [l, -1],
    [r, 1],
  ]) {
    const out = u + side * (0.12 * wide + 0.08);
    wall.block(
      around(out, 0.07),
      [hole.y[0], spring],
      face + 0.1,
      face,
      "upright"
    );
    wall.block(
      around(u + side * (0.2 * wide + 0.08), 0.13 + 0.03 * wide),
      [spring - 0.16, spring + 0.08],
      face + 0.18,
      face,
      "upright"
    );
  }
}

/** A square window, under a label that turns down at its ends. */
function label(wall: Elevation, { u: [l, r], y: [sill, top] }: Opening) {
  wall.b.use(TRIM);
  wall.surround({ u: [l, r], y: [sill, top] }, 0.1, FACE + 0.06, FACE);
  wall.block([l - 0.42, r + 0.42], [top + 0.32, top + 0.44], FACE + 0.16, FACE);

  for (const u of [l - 0.36, r + 0.36])
    wall.block(around(u, 0.06), [top - 0.8, top + 0.32], FACE + 0.14, FACE);
}

/** The cornice, with its band of leaves, and the parapet over it. */
function cornice(
  wall: Elevation,
  span: Span,
  face: number,
  [foot, top]: Span = [EAVES, PARAPET]
) {
  const { b } = wall;
  const shelf = foot + 0.86;

  b.use(OCHRE);
  wall.moulding(span, [
    [face - 0.04, foot],
    [face + 0.1, foot],
    [face + 0.14, foot + 0.3],
    [face + 0.34, foot + 0.62],
  ]);
  b.use(TRIM);
  wall.moulding(span, [
    [face + 0.34, foot + 0.62],
    [face + 0.46, foot + 0.7],
    [face + 0.46, foot + 0.8],
    [face, shelf],
  ]);
  b.use(PAINT);
  wall.block(span, [shelf, top - 0.14], face + 0.04, face - 0.26);
  b.use(TRIM);
  wall.block(span, [top - 0.14, top], face + 0.12, face - 0.34);
  b.use(PIERCED);
  wall.row(
    [span[0] + 0.12, span[1] - 0.12],
    [shelf + 0.16, top - 0.3],
    face + 0.05,
    0.9,
    0.6
  );
}

/** A pinnacle on the parapet: its foot, its spire and its finial. */
function pinnacle(
  wall: Elevation,
  u: number,
  v: number,
  [low, high]: Span,
  half = 0.4
) {
  const { b } = wall;
  const neck = low + (high - low) * 0.42;
  const tip = high - 0.5;

  const square = (k: number, y: number) =>
    [
      [-k, -k],
      [k, -k],
      [k, k],
      [-k, k],
    ].map(([x, z]) => wall.at([u + x, y, v + z]));

  b.use(PAINT);
  b.loft([square(half, low), square(half, neck)], { caps: false });
  b.use(TRIM);
  b.loft([square(half * 1.22, neck), square(half * 1.22, neck + 0.14)]);
  b.loft([square(half * 0.92, neck + 0.14), square(0.07, tip)], {
    caps: false,
  });
  b.loft([square(0.17, tip), square(0.1, high)]);
}

/** A shaft down a corner, on a corbel, from the cornice. */
function shaft(wall: Elevation, u: number, face: number) {
  const { b } = wall;
  b.use(TRIM);
  wall.block(around(u, 0.24), [11.2, EAVES + 0.3], face + 0.3, face, "hung");
  wall.block(around(u, 0.13), [9.4, 11.2], face + 0.2, face, "upright");
  wall.block(around(u, 0.22), [9.05, 9.4], face + 0.26, face, "hung");
}

/** A gable's front: its coping with crockets, its rose, and a cross on top. */
function gable(
  wall: Elevation,
  {
    u,
    half,
    foot,
    top,
  }: { u: number; half: number; foot: number; top: number },
  face: number,
  lit: number
) {
  const { b } = wall;

  b.use(PAINT);
  wall.face(
    [
      [u - half, foot, face],
      [u + half, foot, face],
      [u, top, face],
    ],
    [0, 0, 1]
  );
  b.use(OCHRE);
  wall.face(
    [
      [u - half * 0.24, top - (top - foot) * 0.27, face + 0.02],
      [u + half * 0.24, top - (top - foot) * 0.27, face + 0.02],
      [u, top - 0.3, face + 0.02],
    ],
    [0, 0, 1]
  );
  b.use(TRIM);
  wall.band(
    [
      [u - half, foot + 0.05],
      [u, top + 0.05],
      [u + half, foot + 0.05],
    ],
    0.26,
    face + 0.22,
    face - 0.3
  );

  const length = Math.hypot(half, top - foot);
  const n = Math.round(length / 0.62);

  for (const side of [-1, 1])
    for (let i = 1; i < n; i++) {
      const [x, y] = [
        u + side * half * (1 - i / n) + side * 0.24,
        foot + ((top - foot) * i) / n + 0.24,
      ];

      wall.face(
        [
          [x - 0.1, y - 0.08, face],
          [x + 0.1, y - 0.08, face],
          [x + side * 0.12, y + 0.2, face],
        ],
        [0, 0, 1]
      );
    }

  // The cross.
  b.cylinder(wall.at([u, top, face]), wall.at([u, top + 1.35, face]), 0.07);
  wall.block(
    around(u, 0.3),
    [top + 0.78, top + 0.94],
    face + 0.07,
    face - 0.07
  );
  wall.block(
    around(u, 0.17),
    [top + 0.2, top + 0.36],
    face + 0.16,
    face - 0.16
  );

  // The rose, in a pointed frame on a sill.
  const centre = foot + (top - foot) * 0.33;
  const radius = half * 0.27;

  const frame = head({
    u: around(u, radius * 1.3),
    y: [centre - radius * 1.4, centre + radius * 1.75],
    rise: radius * 1.75,
    pointed: true,
  });

  wall.band(frame, 0.16, face + 0.14, face);
  wall.block(
    around(u, radius * 1.6),
    [centre - radius * 1.5, centre - radius * 1.3],
    face + 0.24,
    face
  );

  for (const side of [-1, 1])
    wall.block(
      around(u + side * (radius * 1.3 + 0.08), 0.08),
      [centre - radius * 1.3, centre],
      face + 0.12,
      face,
      "upright"
    );

  wall.disc(u, centre, radius * 1.12, face + 0.05);
  b.use(ROSE, lit);
  wall.disc(u, centre, radius * 0.42, face + 0.07, { sides: 8 });

  for (let i = 0; i < 8; i++) {
    const angle = ((i + 0.5) / 8) * Math.PI * 2;

    wall.disc(
      u + Math.cos(angle) * radius * 0.7,
      centre + Math.sin(angle) * radius * 0.7,
      radius * 0.27,
      face + 0.07,
      { sides: 6 }
    );
  }
}

/** The north wing's front: two floors, the middle of it stood out. */
function wing(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const out = 0.66;
  const bay: Span = [4.1, 10.95];
  const middle = 7.56;
  const upper = (u: number) => lancet(u, 0.56, 7.5, 10.9);
  const lower = (u: number): Opening => ({ u: around(u, 0.54), y: [1.6, 5.2] });

  const parts: [Span, number, number[]][] = [
    [[0, bay[0]], FACE, [2.05]],
    [bay, out, [middle - 2.15, middle, middle + 2.15]],
    [[bay[1], length], FACE, [13.05]],
  ];

  for (const [span, face, places] of parts) {
    const holes = places.flatMap((u): Opening[] => [upper(u), lower(u)]);

    b.use(PAINT);
    wall.skin(span, [DOWN, EAVES], face, holes, face - 0.16);

    for (const hole of holes) {
      wall.glaze(glass, hole, { v: face - 0.1, rise: 1.7, lit: 0.6 });

      if (hole.pointed) hood(wall, hole, face);
      else {
        b.use(TRIM);
        wall.surround(hole, 0.11, face + 0.07, face);
        wall.block(
          [hole.u[0] - 0.4, hole.u[1] + 0.4],
          [5.5, 5.62],
          face + 0.17,
          face
        );

        for (const u of [hole.u[0] - 0.34, hole.u[1] + 0.34])
          wall.block(around(u, 0.06), [4.3, 5.5], face + 0.14, face);
      }
    }

    // Lines at the floors, and the foot of the wall.
    b.use(TRIM);
    wall.block(span, [7.3, 7.46], face + 0.13, face);
    wall.block(span, [1.3, 1.46], face + 0.13, face);
    wall.block(span, [DOWN, -0.2], face + 0.14, face);
    b.use(OCHRE);
    wall.block(span, [6.2, 6.55], face + 0.14, face);
    b.use(TRIM);
    wall.block(span, [6.55, 6.66], face + 0.22, face);
    cornice(wall, [span[0], span[1]], face);
  }

  b.use(PAINT);

  for (const u of [bay[0] + 0.01, bay[1] - 0.01])
    wall.block(around(u, 0.01), [DOWN, PARAPET], out, 0, "upright");

  gable(
    wall,
    { u: middle, half: 3.2, foot: PARAPET - 0.35, top: 18.86 },
    out + 0.1,
    0x747474
  );

  for (const u of [bay[0] + 0.1, bay[1] - 0.1]) {
    pinnacle(wall, u, out - 0.2, [EAVES + 0.86, 17.1]);
    shaft(wall, u, out);
  }

  for (const u of [0.3, length - 0.3]) {
    pinnacle(wall, u, -0.1, [EAVES + 0.86, 16.9]);
    shaft(wall, u, FACE);
  }
}

/** The south wing's upper floor, over the porch. */
function upstairs(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const out = 1.36;
  const bay: Span = [5.55, 12.5];
  const middle = 9;
  const low = 7.2;

  const parts: [Span, number, Opening[]][] = [
    [[0, bay[0]], 0.86, [lancet(2.75, 0.46, 8, 10.7)]],
    [bay, out, [-2.15, 0, 2.15].map((k) => lancet(middle + k, 0.46, 8, 10.7))],
    [[bay[1], length], 1.1, [lancet(15.2, 0.46, 8, 10.7)]],
  ];

  for (const [span, face, holes] of parts) {
    b.use(PAINT);
    wall.skin(span, [low, EAVES], face, holes, face - 0.16);

    for (const hole of holes) {
      wall.glaze(glass, hole, { v: face - 0.1, rise: 1.5, lit: 0.6 });
      hood(wall, hole, face);
    }

    cornice(wall, span, face);
  }

  b.use(PAINT);

  for (const u of [bay[0] + 0.01, bay[1] - 0.01])
    wall.block(around(u, 0.01), [low, PARAPET], out, 0.5, "upright");

  gable(
    wall,
    { u: middle, half: 3.2, foot: PARAPET - 0.35, top: 18.66 },
    out + 0.1,
    0x343434
  );

  for (const u of [bay[0] + 0.1, bay[1] - 0.1]) {
    pinnacle(wall, u, out - 0.2, [EAVES + 0.86, 17.1]);
    shaft(wall, u, out);
  }

  pinnacle(wall, 0.3, 0.4, [EAVES + 0.86, 16.9]);
  shaft(wall, 0.3, 0.86);
}

/** How far out what's seen through the porch's arches is. */
const BEHIND = 0.18;

/** The arches of one side of the porch, dark within. */
function arcade(wall: Elevation, [l, r]: Span, arches: Opening[], low: number) {
  const { b } = wall;
  const face = 0.4;

  b.use(PAINT);
  wall.skin([l, r], [low, 6.3], face, arches, 0.05);
  b.use(VOID, 0x6c6c6c);

  for (const { u, y } of arches)
    wall.face(
      [
        [u[0], y[0], BEHIND],
        [u[1], y[0], BEHIND],
        [u[1], y[1], BEHIND],
        [u[0], y[1], BEHIND],
      ],
      [0, 0, 1]
    );

  // A line where the arches spring from, between the openings.
  const edges = [l, ...arches.flatMap(({ u }) => [...u]), r];

  for (let i = 0; i < edges.length; i += 2) {
    b.use(OCHRE);
    wall.block([edges[i], edges[i + 1]], [3.62, 3.92], face + 0.12, 0.1);
    b.use(TRIM);

    // Half shafts against the piers.
    for (const u of [edges[i] + 0.16, edges[i + 1] - 0.16])
      wall.block(around(u, 0.09), [1.9, 3.62], face + 0.09, face, "upright");
  }

  for (const arch of arches) {
    const line = head(arch);
    const wide = arch.u[1] - arch.u[0];
    b.use(TRIM);
    wall.band(line, 0.16, face + 0.06, face, false);
    b.use(OCHRE);
    wall.band(
      head({
        u: [arch.u[0] - 0.24, arch.u[1] + 0.24],
        y: [arch.y[0], arch.y[1] + 0.32],
        rise: (arch.rise ?? 0) + 0.32,
        pointed: true,
      }),
      0.13,
      face + 0.13,
      face,
      false
    );

    // The wall under each but the door's.
    if (arch.y[0] < 1) continue;
    b.use(TRIM);
    wall.block(
      around((arch.u[0] + arch.u[1]) / 2, wide / 2 + 0.2),
      [1.78, 1.96],
      face + 0.12,
      0.1
    );
  }

  b.use(TRIM);
  wall.block([l, r], [low, 0.45], face + 0.12, 0.1);
}

function porch(east: Elevation, south: Elevation) {
  const { b } = east;
  const face = 0.4;
  const middle = 9.7;

  const arch = (u: number, half = 0.88): Opening => ({
    u: around(u, half),
    y: [1.95, 5.32],
    rise: 1.42,
    pointed: true,
  });

  const door: Opening = {
    u: around(middle, 1.62),
    y: [0.62, 6.02],
    rise: 2.12,
    pointed: true,
  };

  arcade(
    east,
    [0, east.length],
    [arch(2.3), arch(5.05), door, arch(14), arch(16.2, 0.8)],
    -1.6
  );
  arcade(south, [0, south.length], [arch(2.3), arch(5.2)], -4.2);

  const parapet: Span = [6.3, 7.72];
  cornice(east, [0, middle - 2.1], face, parapet);
  cornice(east, [middle + 2.1, east.length], face, parapet);
  cornice(south, [0, south.length], face, parapet);

  // The gable over the door, between two buttresses with pinnacles.
  const feet = 6.75;
  const top = 10.1;
  b.use(PAINT);
  east.face(
    [
      [middle - 2.1, 6.3, face + 0.04],
      [middle + 2.1, 6.3, face + 0.04],
      [middle + 2.1, feet, face + 0.04],
      [middle, top, face + 0.04],
      [middle - 2.1, feet, face + 0.04],
    ],
    [0, 0, 1]
  );
  b.use(OCHRE);
  east.band(
    [
      [middle - 2.1, feet - 0.42],
      [middle, top - 0.42],
      [middle + 2.1, feet - 0.42],
    ],
    0.32,
    face + 0.14,
    face
  );
  b.use(TRIM);
  east.band(
    [
      [middle - 2.15, feet - 0.02],
      [middle, top],
      [middle + 2.15, feet - 0.02],
    ],
    0.2,
    face + 0.3,
    -0.1
  );
  east.disc(middle, 7.85, 0.52, face + 0.1);
  b.use(OCHRE);
  east.disc(middle, 7.85, 0.3, face + 0.12, { sides: 6 });
  b.use(TRIM);
  east.block(around(middle, 0.16), [top, top + 0.45], face + 0.2, face - 0.12);
  east.block(
    around(middle, 0.11),
    [top + 0.45, top + 0.85],
    face + 0.15,
    face - 0.07
  );

  for (const side of [-1, 1]) {
    const u = middle + side * 2.35;
    b.use(PAINT);
    east.block(around(u, 0.42), [-1.6, 6.3], face + 0.42, face, "upright");
    b.use(TRIM);
    east.block(around(u, 0.52), [-1.6, 1.5], face + 0.56, face);
    b.use(OCHRE);
    east.block(around(u, 0.5), [3.62, 3.92], face + 0.52, face);
    b.use(TRIM);
    east.block(around(u, 0.52), [6.2, 7], face + 0.52, face - 0.2);
    pinnacle(east, u, face + 0.06, [7, 10], 0.42);
  }

  // The doors inside, and a lamp in front of them.
  b.use(DOOR, 0x141414);

  for (const u of [middle - 0.8, middle + 0.8])
    east.shape(
      [
        [u - 0.5, 0.62],
        [u + 0.5, 0.62],
        [u + 0.5, 3.6],
        [u, 4.1],
        [u - 0.5, 3.6],
      ],
      BEHIND + 0.03,
      BEHIND
    );

  b.use(LAMP_OFF, LAMP);
  east.block(around(middle, 0.16), [4.5, 4.82], 0.34, BEHIND);

  // Steps up to it, over the slope the council's block has for them.
  const [low, high] = [
    [
      [3.7, 0.4],
      [4.5, 2.35],
      [6.4, 3.9],
      [13.6, 3.9],
      [15.5, 2.35],
      [16.4, 0.4],
    ],
    [
      [7.2, 0.4],
      [7.3, 1],
      [7.45, 1.05],
      [12.05, 1.05],
      [12.2, 1],
      [12.3, 0.4],
    ],
  ];

  b.use(STEP);

  for (let i = 0; i < RISERS; i++) {
    const down = 0.62 - (1.2 / RISERS) * i;
    const share = (i + 1) / RISERS;

    const round = high.map(([u, v], k) => [
      u + (low[k][0] - u) * share,
      v + (low[k][1] - v) * share,
    ]);

    b.loft([
      round.map(([u, v]) => east.at([u, down - 0.4, v])),
      round.map(([u, v]) => east.at([u, down, v])),
    ]);
  }
}

/** The south side: windows of three kinds over two floors. */
function side(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;

  const holes: Opening[] = [
    lancet(2.5, 0.58, 7.7, 10.8),
    lancet(6.1, 0.58, 7.7, 10.8),
    lancet(9.9, 1.14, 6.8, 10.6),
    lancet(14.65, 0.58, 7.7, 10.8),
    { u: around(6.1, 0.54), y: [2.2, 4.8] },
    lancet(9.95, 1, 1.5, 5.2),
    { u: around(14.65, 0.54), y: [2.2, 4.6] },
  ];

  b.use(PAINT);
  wall.skin([0, length], [1.05, EAVES], FACE, holes, 0.06);

  for (const hole of holes) {
    wall.glaze(glass, hole, { v: 0.12, rise: 1.6, lit: 0.5 });

    if (hole.pointed) hood(wall, hole, FACE);
    else label(wall, hole);
  }

  b.use(TRIM);
  wall.block([0, length], [1.05, 1.25], FACE + 0.12, 0);
  b.use(OCHRE);

  for (const span of [
    [0, 8.7],
    [11.1, length],
  ] as const)
    wall.block([span[0], span[1]], [6.65, 6.95], FACE + 0.13, FACE);

  cornice(wall, [0, length], FACE);
  pinnacle(wall, 0.35, -0.1, [EAVES + 0.86, 16.9]);
}

/** The north wing's south side, over the porch and past it. */
function between(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const upper = [2.2, 5.7, 8.7].map((u) => lancet(u, 0.56, 7.95, 10.9));
  const lower: Opening = { u: around(9.4, 0.54), y: [2.4, 5.5] };

  b.use(PAINT);
  wall.skin([0.5, length], [7.5, EAVES], FACE, upper, 0.06);
  wall.skin([7.65, length], [DOWN, 7.5], FACE, [lower], 0.06);

  for (const hole of [...upper, lower]) {
    wall.glaze(glass, hole, { v: 0.12, rise: 1.6, lit: 0.5 });

    if (hole.pointed) hood(wall, hole, FACE);
    else label(wall, hole);
  }

  b.use(OCHRE);
  wall.block([7.65, length], [6.2, 6.55], FACE + 0.13, FACE);
  cornice(wall, [0.5, length], FACE);
}

/** Iron cresting round the flat top of a roof. */
function cresting(b: ModelBuilder, corners: Place[], y: number) {
  corners.forEach((p, i) => {
    const line = new Elevation(b, p, corners[(i + 1) % corners.length]);
    b.use(IRON);
    line.row([0, line.length], [y, y + 0.9], 0, 1.3, 0.07);
    line.row([0.35, line.length - 0.35], [y + 0.38, y + 0.66], 0, 1.3, 0.36);
    line.row([0, line.length], [y + 0.32, y + 0.38], 0, 99, line.length);
  });
}

export const parliamentaryLibrary: Civic = {
  id: "parliamentary-library",
  name: "Parliamentary Library",
  osm: 47113291,
  site: [1748788, 5428953, 17.8],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    // Each as it's seen from outside, left to right.
    wing(new Elevation(b, [26.93, 6.12], [28.13, -9.02]), glass);
    upstairs(new Elevation(b, [13.43, 23.22], [14.53, 5.16]), glass);
    porch(
      new Elevation(b, [20.53, 24.41], [21.93, 7.07]),
      new Elevation(b, [12.8, 23.81], [20.53, 24.42])
    );
    side(new Elevation(b, [-6.32, 21.66], [13.4, 23.31]), glass);
    between(new Elevation(b, [14.9, 5.12], [26.93, 6.14]), glass);

    const north = new Elevation(b, [28.07, -9.1], [-7.7, -11.9]);
    cornice(north, [0, 7.3], FACE);
    cornice(north, [21.95, north.length], FACE);

    cresting(
      b,
      [
        [-3.5, -7.2],
        [23.3, -5],
        [22.7, 1.1],
        [-4.1, -1.2],
      ],
      17.15
    );
    cresting(
      b,
      [
        [-6.5, 8.2],
        [10.4, 9.8],
        [9.8, 17.2],
        [-4.2, 16.1],
      ],
      17.3
    );

    return { solid: b.build(), glass: glass.build() };
  },
};
