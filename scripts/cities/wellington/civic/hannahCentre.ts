import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import { arch, pierced, steel } from "./lowerCubaParts";
import { around, bar, ends, lights, patch, sheet } from "./officeFronts";
import { Panes } from "./quayParts";
import type { Civic } from "./types";

// The Robert Hannah Centre, 5 Eva Street: two pale blocks of the old Hannahs
// shoe factory with a glass stair between them. The higher one still has its
// painted sign over a yard; the other has a brick arch for its way in, steel
// windows and an iron fire escape at its far end.
//
// The council's block has the walls, the roofs and the lift tower. Windows,
// brick, the sign and the stairs were measured off the council's aerial photos
// (2022); the brick arch, its lettering and the glass stair close up are off a
// photo with a flat for sale there.
//
// Guessed: the lower floors of the higher block, which have the same windows
// here as those above, how the fire escape folds, and what's under the arch.
// The side to the south-west is only bands, and the far one wasn't seen.

const WALL = 0x8a8a8a;
const SILL = 0xa2a2a2;
const BRICK = 0x5e5e5e;
const RED = 0x686868;
const STEEL = 0x404040;
const PIPE = 0x666666;
const GUTTER = 0x8e8e8e;
const IRON = 0x868686;
const LETTER = 0x565656;
const DARK = 0x3a3a3a;

/** Out from the block's walls: the skin over them, and the glass in it. */
const FACE = 0.3;
const GLASS = 0.12;

/** Windows of small panes, their frames, and a pale sill under each. */
function windows(
  wall: Elevation,
  glass: Panes,
  holes: readonly (readonly [Opening, Span])[],
  face = FACE
) {
  const { b } = wall;

  for (const [hole, grid] of holes) {
    const { u, y } = hole;
    steel(wall, glass, hole, { v: GLASS, grid, lit: 0.4 });
    b.use(STEEL);

    for (const at of [u[0] + 0.03, u[1] - 0.03])
      patch(wall, around(at, 0.03), y, GLASS + 0.02);

    for (const at of [y[0] + 0.03, y[1] - 0.03])
      patch(wall, u, around(at, 0.03), GLASS + 0.02);

    b.use(SILL);
    wall.block(
      [u[0] - 0.06, u[1] + 0.06],
      [y[0] - 0.13, y[0]],
      face + 0.07,
      GLASS
    );
  }
}

const openings = (list: readonly (readonly [Opening, Span])[]) =>
  list.map(([hole]) => hole);

/** The higher block's side to the yard: its sign, and brick by the windows. */
function signed(b: ModelBuilder, glass: Panes) {
  const wall = new Elevation(b, [27.08, 9.22], [7.31, 0.13]);
  const span: Span = [0, wall.length];
  const high: Span = [18.45, 19.95];
  const low: Span = [15.15, 16.75];

  const list = [
    [{ u: [0.4, 3.6], y: high }, [6, 3]],
    [{ u: [8.9, 12.2], y: high }, [6, 3]],
    [{ u: [13.2, 16.5], y: high }, [6, 3]],
    [{ u: [0.4, 3.6], y: low }, [6, 3]],
    [{ u: [4.8, 8], y: low }, [6, 3]],
    [{ u: [9.2, 12.4], y: low }, [6, 3]],
    [{ u: [13.2, 16.5], y: low }, [6, 3]],
  ] satisfies [Opening, Span][];

  b.use(WALL);
  pierced(wall, span, [11, 21.2], FACE, openings(list), GLASS - 0.03);
  ends(wall, span, [11, 21.2], FACE);
  b.use(SILL);
  wall.block(span, [21.18, 21.32], FACE + 0.05, -0.3);
  windows(wall, glass, list);

  // Red brick where a window would be, and round the lower row.
  b.use(BRICK);

  for (const [u, y] of [
    [
      [4.4, 8.2],
      [17.85, 20.02],
    ],
    [
      [17.2, 21.1],
      [17.85, 20.02],
    ],
    [
      [0.2, 3.8],
      [14.4, 15.02],
    ],
    [
      [4.6, 8.2],
      [14.4, 15.02],
    ],
    [
      [9, 12.6],
      [14.4, 15.02],
    ],
    [
      [13, 16.7],
      [14.4, 15.02],
    ],
  ] satisfies [Span, Span][])
    patch(wall, u, y, FACE + 0.015);

  for (const [l, r] of [
    [0.4, 3.6],
    [4.8, 8],
    [9.2, 12.4],
    [13.2, 16.5],
  ])
    for (const u of [
      [l - 0.2, l],
      [r, r + 0.2],
    ] satisfies Span[])
      patch(wall, u, [15.02, low[1]], FACE + 0.015);

  b.use(LETTER);
  wall.letters("HANNAH'S FOOTWEAR FACTORY", [10.75, 20.13, FACE], 0.93, {
    weight: 0.2,
    depth: 0.02,
    flat: true,
  });

  gables(b, glass);
}

/** What stands on that block's roof: the gable's arch, and the dormers. */
function gables(b: ModelBuilder, glass: Panes) {
  const wall = new Elevation(b, [27, 9.4], [7.1, 0.6]);
  const hole: Opening = { u: [9.45, 11.8], y: [21.6, 23.05], rise: 0.55 };
  const line = arch(hole);
  b.use(SILL);
  wall.band(line, 0.16, 0.56, 0);
  b.use(DARK, 0x141414);
  sheet(wall, [[hole.u[0], 21.6], ...line, [hole.u[1], 21.6]], 0.44);
  b.use(SILL);

  for (const u of lights(hole.u, 4).slice(1))
    patch(wall, [u[0] - 0.08, u[0]], [21.6, 22.6], 0.46);

  patch(wall, hole.u, [22.28, 22.36], 0.46);

  for (const [u, v] of [
    [[4.75, 8.3], -1.1],
    [[13.9, 17.3], -2.02],
    [[17.7, 21.6], -1.85],
  ] satisfies [Span, number][])
    steel(wall, glass, { u, y: [21.5, 22] }, { v, grid: [5, 1], lit: 0.5 });
}

/** That block's end, and the few windows by the glass stair. */
function sides(b: ModelBuilder, glass: Panes) {
  const end = new Elevation(b, [21.49, 21.34], [26.97, 9.39]);
  const span: Span = [0, end.length];
  const tops = [19.95, 16.65, 13.35, 10.05];

  const list = tops.flatMap((top, i) =>
    [[1.3, 3.7], [4.3, 6.6], i % 2 ? [11.4, 12.8] : [7.6, 9.4]].map(
      ([l, r]): [Opening, Span] => [
        { u: [l, r], y: [top - 1.4, top] },
        [r - l > 2 ? 4 : 3, 3],
      ]
    )
  );

  b.use(WALL);
  pierced(end, span, [6, 21.2], FACE, openings(list), GLASS - 0.03);
  ends(end, span, [6, 21.2], FACE);
  windows(end, glass, list);
  b.use(SILL);
  end.block(span, [21.18, 21.32], FACE + 0.05, -0.3);
  b.use(BRICK);

  tops.forEach((top, i) => {
    const u: Span = i % 2 ? [9.5, 11.2] : [9.6, 12.8];
    patch(end, u, [top - 2, top + 0.1], FACE + 0.015);
  });

  b.use(PIPE);

  for (const u of [7.1, 12.98])
    end.block(around(u, 0.05), [6, 21], FACE + 0.12, FACE, "upright");

  const lane = new Elevation(b, [7, 0], [1.54, 12.07]);

  for (let top = 19.95, i = 0; i < 5; i++, top -= 3.3) {
    const list: [Opening, Span][] = [
      [{ u: [0.8, 2.9], y: [top - 1.5, top] }, [4, 3]],
    ];

    if (i < 2)
      list.push(
        [{ u: [8.9, 10.3], y: [top - 1.5, top] }, [3, 3]],
        [{ u: [10.8, 12.5], y: [top - 1.5, top] }, [3, 3]]
      );

    windows(lane, glass, list, 0.1);
    b.use(BRICK);

    for (const [{ u }] of list) patch(lane, u, [top - 2.3, top - 1.63], 0.08);
  }
}

/** The glass stair between the blocks, on legs over the way through. */
function stairwell(b: ModelBuilder, glass: Panes) {
  const wall = new Elevation(b, [5.75, 3.42], [1, 1.3]);
  const span: Span = [0.05, wall.length - 0.05];
  const [low, high] = [5.4, 20.7];
  const storey = (high - low) / 5;

  for (let i = 0; i < 5; i++) {
    const y: Span = [low + i * storey, low + (i + 1) * storey];
    steel(wall, glass, { u: span, y }, { v: 0.2, grid: [6, 4], lit: 0.7 });
    b.use(SILL);
    patch(wall, span, [y[0] - 0.08, y[0] + 0.08], 0.23);

    // Its landings half way, seen through the glass.
    patch(wall, [0.1, 1.9], around(y[0] + storey / 2, 0.06), 0.22);
  }

  for (const u of [0.1, 1.9, 3.5, wall.length - 0.1])
    wall.block(around(u, 0.05), [low, high], 0.28, 0.1, "upright");

  wall.block(span, [high - 0.06, high + 0.14], 0.36);

  // Greenery along its foot, and the way through in the dark below.
  b.use(0x4e4e4e);
  wall.block(span, [4.7, 5.45], 0.5);
  b.use(DARK);
  patch(wall, span, [0, 4.7], 0.06);
}

/** The arch of the way in, in the brick that stands out from the wall. */
const ARCH: Opening = { u: [0.95, 2.65], y: [0.12, 5.25], rise: 0.85 };

/** The way in: a brick arch with an iron grille, and a pier up the corner. */
function entrance(b: ModelBuilder, wall: Elevation, glass: Panes) {
  const out = 0.56;
  const hole = ARCH;
  const across: Span = [-out, 3.85];
  b.use(RED);
  pierced(wall, across, [-0.6, 7.05], out, [hole], 0.06);
  ends(wall, across, [-0.6, 7.05], out);
  wall.block([-out, 0.9], [7.05, 16.85], out);

  // Round the corner, as far as the lift tower.
  const end = new Elevation(b, [0.3, -4.7], [2.4, -9.4]);
  const corner = end.length + out;
  end.block([2.2, corner], [-0.6, 7.05], out);
  end.block([corner - 1.4, corner], [7.05, 16.85], out);
  windows(
    end,
    glass,
    [
      [{ u: [2.75, 4.15], y: [18.3, 19.9] }, [3, 3]],
      [{ u: [2.75, 4.15], y: [15.5, 17.1] }, [3, 3]],
      [{ u: [2.75, 4.15], y: [12, 13.8] }, [3, 3]],
    ],
    0.1
  );

  b.use(SILL);
  wall.block([0.9, 3.88], [7.05, 7.18], out + 0.05);
  steel(
    wall,
    glass,
    { u: hole.u, y: [0.12, 5.25] },
    { v: 0.14, grid: [2, 5], lit: 1, glow: 0x70 }
  );

  // Its doors, and the grille in the arch's head.
  b.use(STEEL);

  for (const u of [1, 1.8, 2.6]) patch(wall, around(u, 0.05), [0.12, 5], 0.17);

  for (const y of [0.24, 2.4]) patch(wall, hole.u, around(y, 0.07), 0.17);

  b.use(DARK);
  const middle = 1.8;

  for (let i = -3; i <= 3; i++) {
    const u = middle + i * 0.24;
    const top = 4.4 + Math.sqrt(Math.max(0.72 - (i * 0.24) ** 2, 0));
    patch(wall, around(u, 0.018), [3.3, top], out - 0.12);
  }

  for (const y of [3.32, 3.72, 4.4])
    patch(wall, hole.u, around(y, 0.022), out - 0.115);

  b.use(0xcccccc);

  for (const [text, y, size] of [
    ["ROBERT", 2.62, 0.15],
    ["HANNAH", 2.4, 0.15],
    ["CENTRE", 2.18, 0.15],
    ["5 EVA STREET", 1.7, 0.085],
  ] as const)
    wall.letters(text, [0.2, y, out], size, {
      weight: 0.2,
      depth: 0.02,
      flat: true,
    });
}

/** The lower block's side to the yard, with a stair that climbs along it. */
function yard(b: ModelBuilder, glass: Panes) {
  const wall = new Elevation(b, [2.4, -9.4], [-16.8, -17.9]);
  const { length } = wall;
  const high: Span = [15.05, 16.95];
  const middle: Span = [11.35, 13.35];
  const low: Span = [7.25, 9.25];

  const list = [
    [{ u: [1, 2.5], y: high }, [3, 3]],
    [{ u: [5.2, 6.7], y: high }, [3, 3]],
    [{ u: [9.1, 12.3], y: high }, [6, 3]],
    [{ u: [14.7, 16.1], y: high }, [3, 3]],
    [{ u: [18.9, 20.4], y: high }, [3, 3]],
    [{ u: [1, 2.5], y: middle }, [3, 3]],
    [{ u: [5.2, 6.7], y: middle }, [3, 3]],
    [{ u: [9.1, 12.3], y: middle }, [6, 3]],
    [{ u: [18.9, 20.4], y: middle }, [3, 3]],
    [{ u: [1, 3.6], y: low }, [5, 3]],
    [{ u: [5.2, 6.7], y: low }, [3, 3]],
    [{ u: [9.4, 11.9], y: low }, [4, 3]],
    [{ u: [17.8, 20.4], y: low }, [4, 3]],
    [{ u: [10, 11.3], y: [3.75, 5.75] }, [3, 3]],
  ] satisfies [Opening, Span][];

  const door: Opening = { u: [16.75, 17.65], y: [2.9, 5.6] };

  const parking: Opening[] = [
    { u: [4.15, 6.85], y: [0.4, 2.6] },
    { u: [7.35, 13.55], y: [0.4, 2.6] },
  ];

  b.use(WALL);
  pierced(
    wall,
    [0, length],
    [-0.6, 20.32],
    FACE,
    [...openings(list), door, ...parking, { u: ARCH.u, y: ARCH.y }],
    GLASS - 0.02
  );
  ends(wall, [0, length], [-0.6, 20.32], FACE);
  b.use(DARK);

  for (const { u, y } of [door, ...parking]) patch(wall, u, y, GLASS);

  windows(wall, glass, list);
  b.use(BRICK);

  for (const u of [4, 7.1, 13.75])
    wall.block(around(u, 0.18), [-0.2, 2.6], FACE + 0.12, FACE, "upright");

  // Pipes, and the pale green gutter along the eaves.
  b.use(PIPE);
  bar(wall, [1, length], [17.5, 17.6], FACE + 0.12, FACE);

  for (const u of [7, 13.9, 20.9])
    wall.block(around(u, 0.06), [2.7, 20.3], FACE + 0.12, FACE, "upright");

  b.use(GUTTER);
  wall.moulding(
    [-0.95, length + 0.95],
    [
      [0.98, 20.26],
      [1.14, 20.32],
      [1.18, 20.64],
      [0.98, 20.66],
    ]
  );

  // The dormer's long window over them, set back.
  for (const u of [
    [1.6, 6.8],
    [7.2, 11],
  ] satisfies Span[])
    steel(
      wall,
      glass,
      { u, y: [21.95, 23.35] },
      { v: -1.24, grid: [5, 1], lit: 0.5 }
    );

  climb(wall);
  entrance(b, wall, glass);
}

/** A straight stair of two flights along a wall, brick on its edge. */
function climb(wall: Elevation) {
  const { b } = wall;
  const out = 1.7;

  const line: Span[] = [
    [13.7, 0.5],
    [16.8, 2.85],
    [17.8, 2.85],
    [21, 4.95],
  ];

  for (let i = 1; i < line.length; i++) {
    const [p, q] = [line[i - 1], line[i]];
    b.use(WALL);
    wall.shape([[p[0], -0.3], [q[0], -0.3], q, p], out, FACE);
    b.use(RED);
    wall.shape(
      [
        [p[0], p[1] - 0.12],
        [q[0], q[1] - 0.12],
        [q[0], q[1] + 0.2],
        [p[0], p[1] + 0.2],
      ],
      out + 0.05,
      out - 0.12
    );
    b.use(IRON);
    sheet(
      wall,
      [
        [p[0], p[1] + 1.02],
        [q[0], q[1] + 1.02],
        [q[0], q[1] + 1.09],
        [p[0], p[1] + 1.09],
      ],
      out
    );

    const posts = Math.max(1, Math.round((q[0] - p[0]) / 0.42));

    for (let k = 0; k < posts; k++) {
      const u = p[0] + ((q[0] - p[0]) * (k + 0.5)) / posts;
      const y = p[1] + ((q[1] - p[1]) * (k + 0.5)) / posts;
      patch(wall, around(u, 0.025), [y + 0.18, y + 1.05], out);
    }
  }
}

/** The far end, and its fire escape: flights that fold out from the wall. */
function escape(b: ModelBuilder, glass: Panes) {
  const wall = new Elevation(b, [-16.8, -18], [-24, -1.9]);
  windows(
    wall,
    glass,
    [
      [{ u: [1, 2.4], y: [15.5, 17.5] }, [3, 3]],
      [{ u: [11.5, 13], y: [15.5, 17.5] }, [3, 3]],
      [{ u: [1, 2.4], y: [11.8, 13.8] }, [3, 3]],
      [{ u: [11.5, 13], y: [11.8, 13.8] }, [3, 3]],
      [{ u: [1, 2.4], y: [7.7, 9.5] }, [3, 3]],
    ],
    0.1
  );

  steel(
    wall,
    glass,
    { u: [4.6, 9.4], y: [21.9, 23.6] },
    { v: -1.14, grid: [5, 2], lit: 0.5 }
  );

  const floors = [17.6, 14.1, 10.3, 6.5, 2.7];
  const [near, far, edge] = [1.25, 4.1, 5.3];
  const [l, m, r] = [5.75, 6.95, 8.15];

  /** One flight's slab and rail, from [out, up] to [out, up]. */
  const flight = (u: Span, p: Span, q: Span) => {
    b.use(IRON);
    wall.moulding(u, [
      [p[0], p[1] - 0.24],
      [q[0], q[1] - 0.24],
      [q[0], q[1]],
      [p[0], p[1]],
      [p[0], p[1] - 0.24],
    ]);
    b.use(PIPE);

    for (const at of u)
      for (const lift of [0.5, 1])
        wall.moulding(around(at, 0.025), [
          [p[0], p[1] + lift - 0.05],
          [q[0], q[1] + lift - 0.05],
          [q[0], q[1] + lift],
          [p[0], p[1] + lift],
        ]);
  };

  /** A landing, with a rail round the sides it's open on. */
  const landing = (y: number, [from, to]: Span, rail: number) => {
    b.use(IRON);
    wall.block([l, r], [y - 0.16, y], to, from);
    b.use(PIPE);

    for (const lift of [0.5, 1]) {
      const up: Span = [y + lift - 0.05, y + lift];

      if (rail > 0) wall.block([l, r], up, rail, rail - 0.05);

      for (const u of [l, r - 0.05]) wall.block([u, u + 0.05], up, to, from);
    }
  };

  floors.forEach((y, i) => {
    landing(y, [0, near], 0);

    if (i === floors.length - 1) return;

    const half = (y + floors[i + 1]) / 2;
    flight([l, m - 0.04], [near, y], [far, half]);
    landing(half, [far, edge], edge);
    flight([m + 0.04, r], [far, half], [near, floors[i + 1]]);
  });

  b.use(IRON);

  for (const u of [l + 0.06, r - 0.06])
    for (const v of [far + 0.06, edge - 0.06])
      wall.block(around(u, 0.06), [0.4, 16.8], v + 0.06, v - 0.06, "upright");
}

/** The other long side: glass set between deep pale bands. */
function bands(b: ModelBuilder, glass: Panes) {
  const wall = new Elevation(b, [-23.1, -3.6], [-3.8, 5]);

  for (const [y, v] of [
    [[15.8, 17.1], 0.22],
    [[13, 14.4], 0.22],
    [[8, 10.2], 2.2],
  ] satisfies [Span, number][])
    for (const u of lights([0.6, 20.6], 5, 0.5))
      steel(wall, glass, { u, y }, { v, grid: [4, 2], lit: 0.45 });
}

function create() {
  const b = new ModelBuilder();
  const glass = new Panes();

  signed(b, glass);
  sides(b, glass);
  stairwell(b, glass);
  yard(b, glass);
  escape(b, glass);
  bands(b, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const hannahCentre: Civic = {
  id: "hannah-centre",
  name: "Robert Hannah Centre, 5 to 7 Eva Street",
  osm: 627091506,
  site: [1748802.1, 5427250.1, 6],
  // The council's fire escape, a solid fin.
  gone: [
    {
      outline: [
        [-18.98, -12.95],
        [-24.4, -15.4],
        [-25.6, -12.6],
        [-20.16, -10.2],
      ],
      high: 18.8,
    },
  ],
  create,
};
