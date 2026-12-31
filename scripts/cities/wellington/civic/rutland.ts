import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { course, moved, sashes, scroll } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, bar, patch, sheet } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Rutland Private Hotel of 1916, up Plimmers Steps: brick at its foot with
// pale corner stones, plaster over it, and two long iron balconies that go
// round the corner at its upper end. It's flats now, and Plimmer Emporium is
// on the lintel.
//
// The council's 2022 model has the block behind. The side along the steps and
// the upper corner are from an estate agent's photos (Property Showcase,
// 2025), with the entrance measured off one that's square on. Where the
// windows are round the corner is off the flat's plan there. How far things
// stand out is by eye. The side to the east can only just be made out in the
// council's aerial photos, so its windows are guessed from the others', and
// the back, behind trees, is left plain.

const PLASTER = 0xa2a2a2;
const PALE = 0xb2b2b2;
const BRICK = 0x5e5e5e;
const IRON = 0x4e4e4e;
const BOARDS = 0x5a5a5a;
const SASH = 0xb8b8b8;
const DOOR = 0x3a3a3a;

/** Its walls by the steps, round its upper corner and along the path there. */
const OUT = 0.24;

const LINE = moved(
  [
    [5.4, -14.05],
    [-14.72, -6.7],
    [-14.26, -5.08],
    [-6.86, -0.2],
  ],
  OUT
);

const EAST: [Place, Place] = [
  [10.44, 2.2],
  [5.46, -14.3],
];

/** Both balconies' floors, and the top of the wall. */
const FLOORS = [4.45, 7.95];
const PARAPET = 12.15;

/** Openings along the steps from the lower end: the long glass door is 4. */
const ALONG = [2.2, 4.6, 7, 9.7, 12.7, 14.85, 17, 19.2];
const DOORWAY = 3;

/** The steps climb past it. */
const ground = (u: number) => -2.2 + (4.6 * u) / 21.4;

/** A window with a ledge over it, on the plaster. */
function ledged(
  wall: Elevation,
  glass: PaneBuilder,
  hole: Opening,
  floor: number
) {
  const { b } = wall;

  sashes(wall, glass, hole, {
    paint: SASH,
    small: [3, 2],
    lit: 0.55,
    frame: 0.06,
  });
  b.use(PALE);
  wall.block(
    [hole.u[0] - 0.22, hole.u[1] + 0.22],
    [floor + 2.86, floor + 2.98],
    0.09
  );
  wall.block(
    [hole.u[0] - 0.05, hole.u[1] + 0.05],
    [hole.y[0] - 0.09, hole.y[0]],
    0.07
  );
}

/** The two floors of rooms that open on the balconies. */
function rooms(
  wall: Elevation,
  glass: PaneBuilder,
  windows: readonly number[],
  tall: number
) {
  const { b, length } = wall;

  const holes = FLOORS.flatMap((floor) =>
    windows.map((u, i): Opening => ({
      u: around(u, i === tall ? 0.58 : 0.41),
      y: i === tall ? [floor + 0.06, floor + 2.3] : [floor + 0.92, floor + 2.5],
    }))
  );

  b.use(PLASTER);
  wall.skin([0, length], [FLOORS[0] - 0.1, PARAPET - 0.1], 0, holes, -0.2);
  holes.forEach((hole, i) => {
    const floor = FLOORS[Math.floor(i / windows.length)];

    if (i % windows.length !== tall) return ledged(wall, glass, hole, floor);

    // A pair of glass doors in small panes.
    sashes(wall, glass, hole, {
      paint: 0x5c5c5c,
      grid: [4, 5],
      meet: 0.2,
      lit: 0.5,
    });
    b.use(PALE);
    wall.block(
      [hole.u[0] - 0.2, hole.u[1] + 0.2],
      [floor + 2.86, floor + 2.98],
      0.09
    );
  });
}

/** Stones up one side of an opening or a corner, long and short by turns. */
function quoins(
  wall: Elevation,
  u: number,
  side: number,
  [low, high]: Span,
  [short, long]: Span
) {
  const count = Math.max(2, Math.round((high - low) / 0.42));
  const tall = (high - low) / count;

  wall.b.use(PALE);

  for (let i = 0; i < count; i++) {
    const wide = i % 2 ? short : long;
    const span: Span = side < 0 ? [u - wide, u] : [u, u + wide];

    wall.block(span, [low + tall * i, low + tall * (i + 1)], 0.03);
  }
}

/** A pale lintel under a course of little ridge tiles. */
function lintel(wall: Elevation, [l, r]: Span, [low, high]: Span) {
  const { b } = wall;

  b.use(PALE);
  wall.block([l, r], [low, high], 0.06);
  b.use(0x8c8c8c);
  wall.block([l - 0.03, r + 0.03], [high, high + 0.05], 0.14);
  wall.row([l, r], [high + 0.05, high + 0.13], 0.12, 0.16, 0.1);
}

/** The brick foot by the steps: the way in, and what's either side of it. */
function foot(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const top = FLOORS[0] - 0.1;

  const door: Opening = { u: around(4.7, 0.83), y: [0.15, 3.72] };

  const windows: Opening[] = [
    { u: around(2.04, 0.48), y: [1.5, 3.48] },
    { u: around(7.56, 0.48), y: [1.38, 3] },
  ];

  const ways: Opening[] = [
    { u: around(13.2, 0.5), y: [0.75, 3.7] },
    { u: around(16, 0.5), y: [1.35, 3.7] },
  ];

  b.use(BRICK);
  wall.skin([0, length], [-5, top], 0, [door, ...windows, ...ways], -0.22);

  // Plaster up from the pavement, in steps as it climbs.
  b.use(PALE);

  for (const [l, r, high] of [
    [0, 3.55, -0.05],
    [5.85, 10.5, 0.32],
    [10.5, 12.7, 0.62],
    [13.7, 15.5, 1.3],
    [16.5, length, 2.6],
  ])
    sheet(
      wall,
      [
        [l, ground(l) - 1.4],
        [r, ground(r) - 1.4],
        [r, high],
        [l, high],
      ],
      0.03
    );

  for (const hole of windows) {
    const [l, r] = hole.u;
    const [low, high] = hole.y;
    const middle = (low + high) / 2;

    sashes(wall, glass, hole, { paint: SASH, meet: 0.5, lit: 0.8 });
    lintel(wall, [l - 0.35, r + 0.35], [high + 0.12, high + 0.5]);
    b.use(PALE);
    wall.block([l - 0.36, r + 0.36], [low - 0.36, low], 0.05);
    wall.block([l - 0.3, r + 0.3], [low - 0.13, low], 0.1);
    wall.block([l - 0.45, l], [middle - 0.17, middle + 0.2], 0.03);
    wall.block([r, r + 0.45], [middle - 0.17, middle + 0.2], 0.03);
  }

  for (const hole of ways) {
    const [l, r] = hole.u;

    sashes(wall, glass, hole, { paint: 0x6a6a6a, meet: 0.72, lit: 0.9 });
    lintel(wall, [l - 0.3, r + 0.3], [hole.y[1], 4]);

    for (const [u, side] of [
      [l, -1],
      [r, 1],
    ])
      quoins(wall, u, side, hole.y, [0.2, 0.36]);
  }

  entrance(wall, glass, door);
  quoins(wall, length - 0.02, -1, [2.4, top], [0.34, 0.6]);

  // A board for whoever has the shop at the corner.
  b.use(0x8a8a8a);
  wall.block(around(18.75, 0.62), [2.75, 4.2], 0.05);
}

function entrance(wall: Elevation, glass: PaneBuilder, hole: Opening) {
  const { b } = wall;
  const [l, r] = hole.u;
  const [floor, top] = hole.y;
  const deep = -0.2;

  // Black double doors of moulded panels, with a light over them.
  b.use(DOOR);
  patch(wall, hole.u, [floor, top], deep);
  wall.glaze(
    glass,
    { u: [l + 0.1, r - 0.1], y: [floor + 2.25, floor + 3.05] },
    { v: deep + 0.06, across: 3, lit: 1, glow: 0x9a }
  );
  b.use(0x3e3e3e);
  bar(wall, [l, r], [floor + 2.12, floor + 2.25], deep + 0.1, deep);
  patch(wall, around(4.7, 0.012), [floor, floor + 2.12], deep + 0.01);
  b.use(0x565656);

  for (const leaf of [-1, 1])
    for (const u of [0.24, 0.56])
      for (const [low, high] of [
        [0.18, 0.72],
        [0.88, 1.62],
        [1.74, 2.02],
      ])
        patch(
          wall,
          around(4.7 + leaf * u, 0.12),
          [floor + low, floor + high],
          deep + 0.012
        );

  b.use(0x808080, 0xffffff);
  wall.block(around(4.7, 0.13), [top - 0.09, top - 0.01], -0.02, -0.16);

  quoins(wall, l, -1, [floor - 0.4, top], [0.16, 0.34]);
  quoins(wall, r, 1, [floor - 0.4, top], [0.16, 0.34]);
  lintel(wall, [l - 0.34, r + 0.34], [top, 4.12]);
  b.use(0x484848);
  wall.letters("PLIMMER EMPORIUM", [4.7, top + 0.13, 0.062], 0.155, {
    depth: 0.015,
    weight: 0.17,
    flat: true,
  });

  // Tiled steps, down to the slope.
  for (let i = 0; i < 6; i++) {
    const wide = i > 3 ? 1.35 : 0.98;

    b.use(i % 2 ? 0x767676 : 0x828282);
    wall.block(
      around(4.7, wide),
      [floor - 0.24 * (i + 1) - (i === 5 ? 0.6 : 0), floor - 0.24 * i],
      0.12 + 0.28 * i,
      -0.2
    );
  }
}

/** A balcony of boards on iron brackets, railed with wire, round the corner. */
function balcony(b: ModelBuilder, y: number) {
  const wide = 0.88;

  b.use(BOARDS);
  course(b, LINE, [
    [0, y - 0.12],
    [wide - 0.05, y - 0.12],
    [wide - 0.05, y],
    [0, y],
  ]);
  b.use(IRON);

  for (const [low, high, v] of [
    [y - 0.17, y + 0.03, wide],
    [y + 1, y + 1.06, wide],
  ])
    course(
      b,
      LINE,
      [
        [v - 0.06, low],
        [v, low],
        [v, high],
        [v - 0.06, high],
      ],
      { back: v - 0.06 }
    );

  // The wires cross in squares, too fine to draw them all.
  const outer = moved(LINE, wide - 0.03);

  for (let i = 1; i < outer.length; i++) {
    const rail = new Elevation(b, outer[i - 1], outer[i]);
    const wall = new Elevation(b, LINE[i - 1], LINE[i]);
    const posts = Math.max(1, Math.round(rail.length / 2.4));

    for (let k = i > 1 ? 1 : 0; k <= posts; k++) {
      const u = Math.min(
        Math.max((rail.length * k) / posts, 0.025),
        rail.length - 0.025
      );

      b.use(IRON);
      rail.block(around(u, 0.025), [y, y + 1], 0.02, -0.03, "upright");

      const at = (wall.length * k) / posts;

      scroll(
        wall,
        Math.min(Math.max(at, 0.03), wall.length - 0.03),
        [y - 0.6, y - 0.12],
        0.022,
        wide - 0.12
      );
    }

    b.use(0x6c6c6c);

    const wires = Math.round(rail.length / 0.26);

    for (let k = 1; k < wires; k++)
      patch(
        rail,
        around((rail.length * k) / wires, 0.007),
        [y + 0.04, y + 1],
        0
      );

    for (const up of [0.2, 0.4, 0.6, 0.8])
      patch(rail, [0, rail.length], around(y + up, 0.007), 0.001);
  }

  // The rail back to the wall at both ends.
  for (const [from, to] of [
    [LINE[0], outer[0]],
    [outer[outer.length - 1], LINE[LINE.length - 1]],
  ]) {
    const end = new Elevation(b, from, to);

    b.use(IRON);
    end.block([0, end.length], [y + 1, y + 1.06], 0.02, -0.02);
    b.use(0x6c6c6c);

    for (const up of [0.2, 0.4, 0.6, 0.8])
      patch(end, [0, end.length], around(y + up, 0.007), 0);
  }
}

export const rutland: Civic = {
  id: "rutland",
  name: "Rutland Private Hotel",
  osm: 597938068,
  site: [1748662.5, 5427964.6, 14],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const steps = new Elevation(b, LINE[0], LINE[1]);
    const corner = new Elevation(b, LINE[1], LINE[2]);
    const path = new Elevation(b, LINE[2], LINE[3]);
    const east = new Elevation(b, ...EAST);

    rooms(steps, glass, ALONG, DOORWAY);
    foot(steps, glass);

    // Round the corner it's plaster all the way down.
    b.use(PLASTER);
    patch(corner, [0, corner.length], [0, PARAPET - 0.1], 0);
    rooms(path, glass, [2.7, 5.3, 7.6], 0);

    const door: Opening = { u: around(5.6, 0.45), y: [2.5, 4.1] };

    b.use(PLASTER);
    path.skin([0, path.length], [0, FLOORS[0] - 0.1], 0, [door], -0.18);
    b.use(0x6a6a6a);
    patch(path, door.u, door.y, -0.16);

    // The side to the east, its glass nearly flush.
    const windows = [2.2, 5, 7.8, 10.6, 13.4, 16].flatMap((u) =>
      [0.9, ...FLOORS].map((floor): Opening => ({
        u: around(u, 0.41),
        y: [floor + 0.92, floor + 2.5],
      }))
    );

    b.use(PLASTER);
    east.skin([0, east.length], [-5, PARAPET - 0.1], 0.05, windows, -0.02);

    for (const hole of windows) {
      east.glaze(glass, hole, { v: 0.04, across: 1, lit: 0.5 });
      b.use(SASH);
      patch(east, hole.u, around((hole.y[0] + hole.y[1]) / 2, 0.03), 0.045);
      b.use(PALE);
      east.block(
        [hole.u[0] - 0.06, hole.u[1] + 0.06],
        [hole.y[0] - 0.09, hole.y[0]],
        0.11
      );
    }

    for (const y of FLOORS) balcony(b, y);

    // The cornice, and the parapet over the block's flat roof.
    b.use(PALE);

    const all = [
      east.place(0, 0.05),
      ...moved([EAST[0], EAST[1], LINE[1], LINE[2], LINE[3]], 0).slice(1),
    ];

    for (const outline of [
      [
        [0, 11.12],
        [0.14, 11.18],
        [0.14, 11.3],
        [0.02, 11.36],
      ],
      [
        [0, PARAPET - 0.12],
        [0.09, PARAPET - 0.1],
        [0.09, PARAPET],
        [-0.42, PARAPET],
        [-0.42, 11.8],
      ],
    ] satisfies Span[][])
      course(b, all, outline, { back: -0.1 });

    return { solid: b.build(), glass: glass.build() };
  },
};
