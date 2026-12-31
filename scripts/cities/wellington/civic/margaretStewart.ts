import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import {
  box,
  type Corner,
  type Frame,
  lightsIn,
  panel,
  ribs,
  slope,
} from "./hospitalGrounds";
import { bar, patch } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { wire } from "./teAroParts";
import type { Civic } from "./types";

// Margaret Stewart House, where people having treatment at the hospital across
// the car park stay: pale walls under low skirts of iron, with a second row of
// rooms in the big hipped roof behind black arched dormers, and a canopy
// between two bowed trusses over the way in.
//
// The roofs are the council's own 2022 blocks, which have every slope of them.
// The dormers, the solar panels and the upper windows are off its aerial photos
// of 2022 and 2025, and the canopy, its posts, the doors and the walls beside
// them off the Cancer Society's own photo of the front.
//
// Guessed: the windows of the rooms on the ground, whose walls are in shadow or
// behind trees in all of those, and what the canopy's far end stands on.

const WALL = 0x989898;
const TRIM = 0xb2b2b2;
const FRAME = 0x7a7a7a;
const IRON = 0x8e8e8e;
const GUTTER = 0xa6a6a6;
const BLACK = 0x3e3e3e;
const STEEL = 0x6e6e6e;
const POST = 0xa4a4a4;
const PANEL = 0x464646;

/** Where the walls meet the skirts, and the main roof's eave. */
const LOW = 2.95;
const EAVE = 5.28;

/** The heights of most of the windows on the ground. */
const HIGH: Span = [0.85, 2.2];

/** The rooms' walls on the ground: from left to right as seen from outside. */
interface Room {
  from: Place;
  to: Place;
  /** Where each window starts, how wide it is, and its heights. */
  windows: readonly number[];
  wide?: number;
  y?: Span;
  top?: number;
}

const ROOMS: readonly Room[] = [
  // The wing to the south-west, with parking bays in front of its windows.
  {
    from: [-8.48, 19.47],
    to: [-1.08, 28.57],
    windows: [0.9, 3.7, 6.5, 9.3],
    wide: 1.6,
  },
  { from: [-1.02, 28.98], to: [4.78, 23.78], windows: [2.6] },
  {
    from: [7.75, 25.45],
    to: [13.4, 20.4],
    windows: [2.9],
  },
  { from: [13.08, 20.03], to: [6.2, 11.5], windows: [1.2, 4.2, 7.2] },
  {
    from: [-18.18, 15.87],
    to: [-12.18, 22.57],
    windows: [0.8, 3.4, 6],
    wide: 1.7,
  },
  { from: [-12.3, 23], to: [-8.5, 19.5], windows: [1.7] },
  { from: [-14.57, 9.02], to: [-18.37, 12.52], windows: [1.8] },

  // The long west side, and the bay beside the door.
  { from: [-11.72, 0.36], to: [-14.62, 9.36], windows: [0.9, 3.5, 6.4] },
  {
    from: [-14.1, -7.4],
    to: [-16.1, -2.55],
    windows: [0.4, 3.3],
    wide: 1.4,
  },
  { from: [-15.05, -0.7], to: [-11.7, 0.42], windows: [0.9], wide: 1.5 },

  // The east wing: rooms to the garden and a plain wall to the drive.
  { from: [5.87, 11.72], to: [14.57, 14.52], windows: [1.4, 4, 6.6] },
  {
    from: [20.25, -1.62],
    to: [11.75, -4.32],
    windows: [2],
    wide: 3.8,
    y: [0.9, 2.3],
  },
  {
    from: [16.25, 14.95],
    to: [19.72, 5.95],
    windows: [1.6, 5.4],
    wide: 0.9,
    y: [1.5, 2.2],
    top: 2.45,
  },

  // The north side, and the eight-sided room.
  { from: [-3.86, -16.33], to: [-9.6, -13.82], windows: [0.7, 3.3] },
  { from: [3.64, -16.92], to: [-2.84, -19.34], windows: [1, 3.8] },
  {
    from: [14.05, -5.15],
    to: [15.75, -9.75],
    windows: [0.9],
    wide: 2.8,
    y: [1.3, 2.05],
  },
];

const window: Frame = {
  paint: TRIM,
  across: 2,
  wide: 0.08,
  lit: 0.45,
};

/** Ground-floor walls, their windows and the gutter over them. */
function rooms(b: ModelBuilder, glass: PaneBuilder) {
  for (const { from, to, windows, wide = 1.8, y = HIGH, top = LOW } of ROOMS) {
    const wall = new Elevation(b, from, to);
    panel(wall, [0, wall.length], [-0.9, top], WALL);

    for (const l of windows)
      lightsIn(wall, glass, [l, l + wide], y, {
        ...window,
        across: Math.max(2, Math.round(wide / 0.95)),
      });

    b.use(GUTTER);
    bar(wall, [-0.1, wall.length + 0.1], [top - 0.08, top + 0.08], 0.3, -0.05);
  }
}

/** A dormer: glass up into an arch, under a black vault that runs back. */
function dormer(
  wall: Elevation,
  glass: PaneBuilder,
  u: number,
  sill: number,
  { half = 1.62, crown = 6.32 } = {}
) {
  const { b } = wall;
  const rise = crown - EAVE;
  const radius = (half * half + rise * rise) / (2 * rise);
  const reach = Math.asin(half / radius);
  const steps = 8;

  const arch = Array.from({ length: steps + 1 }, (_, i) => {
    const angle = -reach + (2 * reach * i) / steps;

    return {
      over: Math.sin(angle),
      up: Math.cos(angle),
      at: [
        u + Math.sin(angle) * radius,
        crown - radius + Math.cos(angle) * radius,
      ] as const,
    };
  });

  const [front, back, thick] = [0.32, -3.1, 0.14];

  for (let i = 1; i <= steps; i++) {
    const [p, q] = [arch[i - 1], arch[i]];
    const middle = (p.over + q.over) / 2;
    b.use(BLACK);
    wall.face(
      [
        [...p.at, front],
        [...q.at, front],
        [...q.at, back],
        [...p.at, back],
      ],
      [middle, p.up, 0]
    );

    const inner = [q, p].map(
      ({ at: [x, y], over, up }) => [x - over * thick, y - up * thick] as const
    );

    wall.face(
      [
        [...p.at, front],
        [...q.at, front],
        [...inner[0], front],
        [...inner[1], front],
      ],
      [0, 0, 1]
    );
    b.use(0x5a5a5a);
    wall.face(
      [
        [...inner[0], front],
        [...inner[1], front],
        [...inner[1], 0],
        [...inner[0], 0],
      ],
      [-middle, -p.up, 0]
    );
  }

  // The glass in the arch, over that in the wall, all in one frame.
  b.use(0x343434, 0x181818);
  wall.face(
    arch.map(({ at: [x, y] }) => [x, y - 0.05, 0.06] as const),
    [0, 0, 1]
  );

  const wide = half - 0.22;
  lightsIn(wall, glass, [u - wide, u + wide], [sill, EAVE], {
    ...window,
    paint: FRAME,
    across: 3,
  });
  b.use(FRAME);

  for (const side of [-1, 1])
    patch(
      wall,
      [u + (side * wide) / 3 - 0.03, u + (side * wide) / 3 + 0.03],
      [EAVE, crown - 0.12],
      0.09
    );
}

/** The walls that stand up out of the skirts, with the dormers in them. */
function upper(b: ModelBuilder, glass: PaneBuilder) {
  for (const { from, to, foot, dormers, windows } of [
    {
      from: [-11.25, 1.7],
      to: [-15.65, 13.9],
      foot: 2.9,
      dormers: [
        [3.3, 3.75],
        [8.85, 3.95],
      ],
      windows: [],
    },
    {
      from: [-6.13, 17.38],
      to: [-1.92, 5.9],
      foot: 2.6,
      dormers: [
        [2.65, 4.2],
        [6.5, 4.1],
        [10.4, 4.75],
      ],
      windows: [],
    },
    {
      from: [-2.42, 6.23],
      to: [13.35, 11.74],
      foot: 3.3,
      dormers: [
        [6.5, 4.05],
        [11.9, 4.05],
      ],
      windows: [
        [8.4, 1.5],
        [14.1, 1.4],
      ],
    },
    {
      from: [17.9, 0.03],
      to: [2.7, -5.22],
      foot: 3.6,
      dormers: [
        [4.15, 4.1],
        [11.9, 4.1],
      ],
      windows: [
        [6.6, 1.5],
        [8.8, 1.2],
      ],
    },
    {
      from: [13.93, 11.71],
      to: [17.93, 0.21],
      foot: 3.4,
      dormers: [],
      windows: [
        [2.2, 1.6],
        [8.6, 1.8],
      ],
    },
    {
      from: [-3.5, -14.95],
      to: [-8.6, -12.75],
      foot: 3.3,
      dormers: [],
      windows: [
        [0.8, 1.5],
        [3, 1.5],
      ],
    },
  ] satisfies {
    from: Place;
    to: Place;
    foot: number;
    dormers: Span[];
    windows: Span[];
  }[]) {
    const wall = new Elevation(b, from, to);
    panel(wall, [0, wall.length], [foot, EAVE - 0.08], WALL);

    for (const [u, sill] of dormers) dormer(wall, glass, u, sill);

    for (const [l, wide] of windows)
      lightsIn(wall, glass, [l, l + wide], [4.05, 4.95], window);
  }

  const bay = new Elevation(b, [-10.14, -6.25], [-12.04, -1.05]);
  dormer(bay, glass, 2.75, 4.45, { half: 2.4, crown: 6.72 });

  // The small round one at the east end.
  const end = new Elevation(b, [13.93, 11.71], [17.93, 0.21]);
  dormer(end, glass, 5.56, 4.2, { half: 1.1, crown: 6.25 });
}

/** Solar panels on a slope: one dark sheet, with the gaps between them. */
function panels(
  b: ModelBuilder,
  corners: readonly [Corner, Corner, Corner, Corner],
  [along, down]: Span
) {
  const [p, q, r, s] = corners;
  b.use(PANEL);
  slope(b, corners, { lift: 0.16 });
  const gaps = { wide: 0.06, lift: 0.19 };
  ribs(b, corners, along, 0x767676, gaps);
  ribs(b, [q, r, s, p], down, 0x767676, gaps);
}

function solar(b: ModelBuilder) {
  // On the west slopes, by the ridge.
  panels(
    b,
    [
      [-3.6, -7.9, 7.72],
      [-5.45, -2, 7.72],
      [-8.6, -3.2, 6.35],
      [-7.6, -9, 6.15],
    ],
    [1, 1.55]
  );
  panels(
    b,
    [
      [-6.9, 2.4, 7.12],
      [-9.45, 10.4, 7.15],
      [-11, 9.9, 6.5],
      [-8.2, 1.9, 6.5],
    ],
    [1.05, 1.4]
  );

  // On the north slope of the east wing, in rows round the dormers.
  panels(
    b,
    [
      [10.4, 2.9, 7.35],
      [1, -0.4, 7.35],
      [1.7, -2.9, 6.3],
      [12.2, 0.8, 6.3],
    ],
    [1, 1.6]
  );
  panels(
    b,
    [
      [17.4, -0.5, 3.72],
      [8, -3.7, 3.72],
      [8.4, -4.8, 3.27],
      [17.8, -1.6, 3.27],
    ],
    [1, 2]
  );

  // On both wings to the south.
  panels(
    b,
    [
      [-0.9, 8.9, 4.3],
      [8.1, 19.6, 4.35],
      [10.8, 18.5, 3.4],
      [1.5, 8.1, 3.4],
    ],
    [1, 1.6]
  );
  panels(
    b,
    [
      [-5.2, 15.4, 3.95],
      [1.8, 23.3, 3.95],
      [3.3, 22, 3.2],
      [-3.9, 14.1, 3.2],
    ],
    [1, 1.6]
  );
}

/** Where the canopy's long sides are, from the drive up over the roof. */
const AWNING: readonly [Place, Place] = [
  [-15.5, -14.55],
  [-17.2, -9.55],
];

const REACH = 8;
const AWAY: Place = [0.945, 0.327];
const RISE = 2.75;

/** The canopy's height so far in from the drive: a quarter of an arch. */
const bowed = (along: number, drop = 0) => {
  const t = along / REACH;

  return 2.6 + RISE * Math.sin((t * Math.PI) / 2.25) - drop * Math.sin(t * 3);
};

/** The bowed canopy over the way in, and what holds it up. */
function canopy(b: ModelBuilder) {
  const [north, south] = AWNING;

  const spot = (across: number, along: number, y: number): Vec => [
    north[0] + (south[0] - north[0]) * across + AWAY[0] * along,
    y,
    north[1] + (south[1] - north[1]) * across + AWAY[1] * along,
  ];

  const stripes = 7;
  const spans = 6;

  for (let i = 0; i < stripes; i++)
    for (let k = 0; k < spans; k++) {
      const [near, far] = [(k * REACH) / spans, ((k + 1) * REACH) / spans];

      const corners = [
        [i / stripes, near],
        [(i + 1) / stripes, near],
        [(i + 1) / stripes, far],
        [i / stripes, far],
      ].map(([across, along]): Corner => {
        const [x, y, z] = spot(across, along, bowed(along));

        return [x, z, y];
      });

      b.use(i % 2 ? 0x868686 : 0xbababa);
      slope(b, corners);
      b.use(i % 2 ? 0x767676 : 0x5a5a5a);
      slope(b, corners, { up: false, lift: -0.06 });
    }

  // A truss down each side, deepest in the middle.
  for (const side of [-0.01, 1.01]) {
    const parts = 9;

    const chord = Array.from({ length: parts + 1 }, (_, i) => {
      const along = (i * REACH) / parts;

      return [
        spot(side, along, bowed(along) - 0.04),
        spot(side, along, bowed(along, 0.55) - 0.1),
      ] as const;
    });

    b.use(STEEL);

    for (let i = 1; i <= parts; i++) {
      wire(b, chord[i - 1][0], chord[i][0], 0.07);
      wire(b, chord[i - 1][1], chord[i][1], 0.06);
      wire(b, chord[i - 1][i % 2], chord[i][(i + 1) % 2], 0.035);
    }

    // Its foot by the drive is on a fat round post, with a pipe beside it.
    const [x, y, z] = spot(side, 0.1, 2.5);
    b.use(POST);
    b.cylinder([x, -0.8, z], [x, y, z], 0.24);
    b.use(TRIM);
    const [r, , s] = spot(side + (side > 0.5 ? -0.08 : 0.08), 0.02, 0);
    wire(b, [r, -0.8, s], [r, 2.5, s], 0.06);

    // The other end's on a short one that comes up through the skirt.
    b.use(STEEL);
    const top = spot(side, REACH - 0.6, bowed(REACH - 0.6) - 0.1);
    wire(b, [top[0], 3, top[2]], top, 0.06);
  }

  b.use(GUTTER);
  const gutter = new Elevation(b, north, south);
  box(gutter, [-0.1, gutter.length + 0.1], [2.46, 2.62], [-0.02, 0.16], GUTTER);
}

/** What the canopy covers: the doors, the skirt over them and the wall above. */
function entrance(b: ModelBuilder, glass: PaneBuilder) {
  const door = new Elevation(b, [-9.5, -14], [-11.35, -7.5]);
  const bay = new Elevation(b, [-11.35, -7.5], [-14.1, -7.5]);
  panel(door, [0, door.length], [-0.9, LOW], WALL);
  panel(bay, [-0.1, bay.length], [-0.9, LOW], WALL);

  // Sliding doors between fixed lights, with a rail across them all.
  lightsIn(door, glass, [1.7, 5.6], [0.08, 2.3], {
    ...window,
    paint: FRAME,
    across: 6,
    bars: [0.32],
    thin: 0.09,
    lit: 1,
  });
  lightsIn(bay, glass, [0.75, 2.3], [0.8, 2.2], { ...window, paint: FRAME });
  box(door, [0.9, door.length], [-0.8, 0.06], [0, 1.1], 0x808080);
  b.use(0x808080, 0xffffff);
  patch(door, [5.95, 6.1], [1.75, 1.95], 0.08);
  b.use(GUTTER);
  bar(door, [-0.2, door.length - 0.3], [LOW - 0.08, LOW + 0.08], 0.42);
  bar(bay, [0.3, bay.length + 0.1], [LOW - 0.08, LOW + 0.08], 0.42);

  b.use(IRON);
  const eave = door.place(0, 0.4);
  const corner = door.place(door.length, 0.4);
  slope(b, [
    [...eave, 3.02],
    [...corner, 3.02],
    [-9.9, -6.2, 3.75],
    [-7.6, -10.8, 3.75],
    [-8.5, -12.8, 3.4],
  ]);
  slope(b, [
    [-11.2, -7.9, 3.02],
    [-14.3, -7.9, 3.02],
    [-11.9, -3.7, 4.55],
  ]);

  // The wall over the skirt, up to the main roof's edge.
  for (const [p, q, y] of [
    [
      [-8.62, -12.72],
      [-7.78, -10.8],
      [5.2, 5.78],
    ],
    [
      [-7.78, -10.8],
      [-10.12, -6.2],
      [5.78, 5.78],
    ],
  ] satisfies [Place, Place, Span][]) {
    const wall = new Elevation(b, p, q);
    b.use(WALL);
    wall.face(
      [
        [0, 3, 0],
        [wall.length, 3, 0],
        [wall.length, y[1], 0],
        [0, y[0], 0],
      ],
      [0, 0, 1]
    );

    if (wall.length > 3)
      for (const l of [0.5, 2.7])
        lightsIn(wall, glass, [l, l + 1.6], [4.15, 5.1], {
          ...window,
          paint: FRAME,
        });
  }
}

export const margaretStewart: Civic = {
  id: "margaret-stewart",
  name: "Margaret Stewart House",
  osm: 257396119,
  site: [1748897.5, 5425617.6, 16.5],
  // The canopy, which is solid to the ground in the council's block.
  gone: [
    {
      outline: [
        [-15.6, -15.3],
        [-17.9, -9.3],
        [-13.1, -7.35],
        [-9.2, -6.35],
        [-7.5, -10.6],
        [-8.4, -12.9],
        [-10.1, -13.4],
      ],
      high: 5.75,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    rooms(b, glass);
    upper(b, glass);
    entrance(b, glass);
    canopy(b);
    solar(b);

    return { solid: b.build(), glass: glass.build() };
  },
};
