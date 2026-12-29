import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation } from "./elevation";
import { Front, type Spot } from "./joinery";
import { along, type Place, unit } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Worser Bay Boating Club, built in 2019 by Novak+Middleton: two white
// gables side by side over boat sheds, a deck at each end boarded in timber, a
// stair down to the hardstand, a ribbed stair hall on the landward side, and a
// dark start tower on two posts over the rocks. Round the hardstand's a palisade
// of timber piles. The footbridge to the road's already drawn, with the paths.
//
// The sea side and the ends are off Paul McCredie's photos for the architects
// (2020): from the water to the south, along the sea wall, and the whole site
// from the air. The landward side's off the photos on the club's page about the
// rebuild (2020), with its doors and canopy measured off the architects'
// elevations (2016) and its windows, which were built smaller than those, off
// the council's photo of that side (2022). The council's 2022 block has the
// roofs, the tower, the decks and the stair, all up to the tops of their
// railings, so the boards are on its outsides.
//
// Under the tower it's open in life. The block's solid there, so it's painted
// in shade between the posts. How many piles there are is off the photo, and
// where they stand off the council's 2025 aerial photo. How far open the sheds
// are is as it was in 2022.
//
// Set out on each wall by metres along it, up and out: see joinery.ts.

// Greys.
const WHITE = 0xe2e2e2;
const BATTEN = 0xbcbcbc;
const RENDER = 0xd6d6d6;
const TIMBER = 0xa4a4a4;
const GAP = 0x6e6e6e;
const PILE = 0x707070;
const FRAME = 0x464646;
const STEEL = 0x5c5c5c;
const RIB = 0x4a4a4a;

/** The stair hall's iron, paler than the tower's. */
const HALL = 0x7a7a7a;
const HALL_RIB = 0x6a6a6a;

/** Where the boards stop and the sheds' smooth wall starts, m. */
const LEDGE = 3.66;

/** White boards from the ledge up to `top`, with battens up them. */
function battens(
  front: Front,
  [l, r]: Spot,
  low: number,
  top: (along: number) => number,
  peak?: number
) {
  const outline: Spot[] = [
    [l, low],
    [r, low],
    [r, top(r)],
  ];

  if (peak !== undefined) outline.push([peak, top(peak)]);
  outline.push([l, top(l)]);
  front.shape(WHITE, outline, 0.03);
  const count = Math.round((r - l) / 0.42);

  for (let i = 0; i <= count; i++) {
    const u = l + 0.03 + ((r - l - 0.06) * i) / count;
    front.panel(BATTEN, [u - 0.03, u + 0.03], [low, top(u) - 0.02], 0.04);
  }
}

/** The frame round glass that's already in the wall, in white boards. */
function frame(
  front: Front,
  [l, r]: Spot,
  [low, high]: Spot,
  lights: number,
  white: boolean
) {
  if (white)
    for (const [p, q] of [
      [
        [l - 0.17, low - 0.17],
        [r + 0.17, low - 0.17],
      ],
      [
        [l - 0.17, high + 0.17],
        [r + 0.17, high + 0.17],
      ],
      [
        [l - 0.17, low - 0.12],
        [l - 0.17, high + 0.12],
      ],
      [
        [r + 0.17, low - 0.12],
        [r + 0.17, high + 0.12],
      ],
    ] satisfies [Spot, Spot][])
      front.stick(0xeaeaea, p, q, 0.12, { off: 0.03, deep: 0.07 });

  for (let i = 0; i <= lights; i++) {
    const u = l + ((r - l) * i) / lights;
    const wide = i === 0 || i === lights ? 0.13 : 0.09;
    front.stick(FRAME, [u, low - 0.06], [u, high + 0.06], wide, {
      deep: 0.05,
    });
  }

  for (const y of [low, high])
    front.stick(FRAME, [l - 0.06, y], [r + 0.06, y], 0.13, { deep: 0.05 });
}

/** Glass where the block has a plain wall: doors or windows, in leaves. */
function glazed(
  front: Front,
  [l, r]: Spot,
  [low, high]: Spot,
  leaves: number,
  lit: number
) {
  front.window([l, r], [low, high], {
    trim: FRAME,
    wide: 0.11,
    across: leaves,
    up: 1,
    lit,
    sill: false,
  });

  for (let i = 1; i < leaves; i++) {
    const u = l + ((r - l) * i) / leaves;
    front.stick(FRAME, [u, low], [u, high], 0.1, { deep: 0.08 });
  }
}

/** Timber boards one over the next between two lines, with a rail along them. */
function boarding(
  front: Front,
  [l, r]: Spot,
  [left, right]: Spot,
  tall: number,
  off = 0.06
) {
  front.shape(
    TIMBER,
    [
      [l, left - tall],
      [r, right - tall],
      [r, right],
      [l, left],
    ],
    off
  );
  const count = Math.round(tall / 0.19);

  for (let i = 1; i < count; i++) {
    const down = tall - (tall * i) / count;
    front.shape(
      GAP,
      [
        [l, left - down],
        [r, right - down],
        [r, right - down + 0.03],
        [l, left - down + 0.03],
      ],
      off + 0.01
    );
  }

  front.stick(0xb0b0b0, [l, left + 0.03], [r, right + 0.03], 0.07, {
    off: off - 0.05,
    deep: 0.12,
  });
}

/** A side of a deck: smooth wall, a slab over it, and boards for a railing. */
function decked(wall: Front) {
  wall.panel(RENDER, [0, wall.length], [-2.3, 3.3], 0.03);
  wall.box(0xe6e6e6, [-0.05, wall.length], [3.28, 3.74], [0.03, 0.16]);
  boarding(wall, [0, wall.length], [4.99, 4.99], 1.25);

  for (let u = 0.05; u < wall.length; u += 1.8)
    wall.stick(0x949494, [u, 3.78], [u, 5], 0.09, { off: 0.07, deep: 0.03 });
}

/** The two gables to the south, with the deck and the stair before them. */
function south(b: ModelBuilder, glass: PaneBuilder) {
  const gable = new Front(b, glass, [-13.16, 11.21], [-7.63, 13.89]);
  const { length } = gable;
  const middle = 3.08;
  const under = (u: number) => 8.42 - Math.abs(u - middle) * 0.42;

  gable.panel(RENDER, [0, length], [0.05, LEDGE], 0.03);
  battens(gable, [0, length], LEDGE, under, middle);
  frame(gable, [0.98, 5.12], [5.6, 7], 4, true);

  // The deck's wall, its slab, and the boards round it.
  const deck = new Front(b, glass, [-8.2, 14.5], [-2.72, 17.19]);
  const side = new Front(b, glass, [-2.72, 17.19], [0.67, 10.27]);

  for (const wall of [deck, side]) decked(wall);

  deck.box(0xe6e6e6, [-0.05, 0.22], [0.05, 3.3], [0.02, 0.16]);

  // The stair's outside: down to a landing, and down again.
  const stair = new Front(b, glass, [-13.49, 11.91], [-8.2, 14.5]);

  for (const [l, r, low, high] of [
    [3.3, stair.length, 3.45, 4.99],
    [2.33, 3.3, 3.45, 3.45],
    [0, 2.33, 1.75, 3.45],
  ])
    boarding(stair, [l, r], [low, high], 1.3);

  for (const [p, q] of [
    [
      [0, 0.38],
      [2.33, 2.08],
    ],
    [
      [2.2, 2.08],
      [3.5, 2.08],
    ],
    [
      [3.3, 2.08],
      [stair.length, 3.62],
    ],
  ] satisfies [Spot, Spot][])
    stair.stick(0x868686, p, q, 0.24, { off: 0.03, deep: 0.05 });

  for (const u of [2.42, 3.2])
    stair.box(0x868686, [u - 0.07, u + 0.07], [0, 2.1], [0.02, 0.14]);

  // Under the second gable: glass doors onto the deck, and one round the side.
  const back = new Front(b, glass, [-4.56, 7.7], [0.67, 10.27]);
  back.panel(0xc6c6c6, [0, back.length], [4.7, 7.05], 0.02);
  glazed(back, [0.35, 5.3], [4.75, 6.75], 4, 0x8c8c8c);
  const flank = new Front(b, glass, [-7.63, 13.89], [-4.56, 7.7]);
  battens(flank, [0, flank.length], 4.7, () => 7);
  glazed(flank, [2.1, 4.3], [4.75, 6.75], 2, 0x7c7c7c);

  // Timber under the roof's edge, a post for it, and a light at its peak.
  const verge = new Front(b, glass, [-6.27, 11.14], [-0.48, 13.95]);
  const crest: Spot = [3.05, 8.28];

  for (const [p, q] of [
    [[0.05, 6.98], crest],
    [crest, [6.3, 6.93]],
  ] satisfies [Spot, Spot][])
    verge.stick(0xacacac, p, q, 0.26, { off: 0.02, deep: 0.08 });
  verge.bar(0xacacac, [6.05, 4.9, -0.15], [6.05, 7, -0.15], 0.1);
  verge.box(0x808080, [2.93, 3.17], [8.2, 8.36], [0.1, 0.24], 0xffffff);
}

/** The long wall over the rocks, either side of the tower. */
function sea(b: ModelBuilder, glass: PaneBuilder) {
  const wall = new Front(b, glass, [0.81, 10.34], [11.82, -10.83]);
  const [tower, past] = [5.42, 11.9];
  const eaves = () => 6.98;

  for (const [l, r] of [
    [0, tower],
    [past, wall.length],
  ]) {
    wall.panel(RENDER, [l, r], [-2.3, LEDGE], 0.03);
    battens(wall, [l, r], LEDGE, eaves);
    wall.box(0xe6e6e6, [l, r], [LEDGE - 0.12, LEDGE], [0.03, 0.2]);
    wall.box(0x8a8a8a, [l, r], [-2.3, -0.5], [0.03, 0.3]);
  }

  frame(wall, [0.1, 5.1], [4.6, 6.4], 4, true);
  frame(wall, [12.42, 17.35], [4.6, 6.4], 4, true);
}

/** The start tower: ribbed steel, on two posts. */
function tower(b: ModelBuilder, glass: PaneBuilder) {
  const walls = [
    new Front(b, glass, [3.31, 5.53], [5.72, 6.67]),
    new Front(b, glass, [5.72, 6.67], [8.49, 0.82]),
    new Front(b, glass, [8.49, 0.82], [6.3, -0.22]),
  ];

  const [south, front, north] = walls;

  for (const wall of walls) {
    wall.panel(STEEL, [0, wall.length], [3.5, 9.12], 0.03);

    for (let y = 3.7; y < 9.1; y += 0.24)
      wall.panel(RIB, [0, wall.length], [y, y + 0.07], 0.036);

    // Shade under it, and the slab it stands on.
    wall.panel(0x868686, [0, wall.length], [-2.4, 3.3], 0.03);
    wall.box(0xe2e2e2, [-0.1, wall.length + 0.1], [3.26, 3.52], [0.03, 0.34]);
    wall.box(0xc6c6c6, [-0.2, wall.length + 0.2], [9.14, 9.4], [0.03, 0.42]);
    wall.box(0x7a7a7a, [0, wall.length], [-2.4, -0.9], [0.03, 0.2]);
  }

  // Glass that's there already on the sea side, and more at each end.
  for (const [low, high] of [
    [4.4, 6.5],
    [7.4, 9.1],
  ]) {
    frame(front, [1.07, 5.4], [low, high], 4, false);

    for (const [wall, l] of [
      [south, 0.32],
      [north, 0.2],
    ] as const)
      glazed(wall, [l, l + 1.9], [low, Math.min(high, 8.9)], 2, 0x707070);
  }

  for (const [l, r] of [
    [0.25, 0.8],
    [5.6, 6.15],
  ])
    front.box(0xe2e2e2, [l, r], [-2.4, 3.3], [-0.2, 0.22]);
}

/** The ends to the north, and the deck round them. */
function north(b: ModelBuilder, glass: PaneBuilder) {
  for (const [p, q, peak, window] of [
    [[10.97, -10.75], [5.86, -13.29], 2.9, false],
    [[6.94, -15.48], [1.64, -18.11], 2.95, true],
  ] satisfies [Place, Place, number, boolean][]) {
    const front = new Front(b, glass, p, q);

    battens(
      front,
      [0, front.length],
      4.66,
      (u) => 8.4 - Math.abs(u - peak) * 0.42,
      peak
    );

    if (window) frame(front, [1.38, 5.4], [5.6, 7], 4, true);
    else glazed(front, [0.5, 5.2], [4.7, 6.75], 4, 0x8c8c8c);
  }

  // The deck there has no sides in the block at all.
  for (const [p, q] of [
    [
      [10.9, -11],
      [13.2, -15.76],
    ],
    [
      [13.2, -15.76],
      [2.92, -20.8],
    ],
  ] satisfies [Place, Place][])
    decked(new Front(b, glass, p, q));
}

/**
 * A wall's line, moved out to clear the sills of the windows that are covered
 * up here, which stand 65 mm off it up close.
 */
const clear = (p: Place, q: Place): [Place, Place] => {
  const out = unit([p[1] - q[1], q[0] - p[0]]);

  return [along(p, out, 0.045), along(q, out, 0.045)];
};

/** A window on the landward side, in white trim: `across` panes and `up`. */
function lights(
  wall: Front,
  [l, r]: Spot,
  [low, high]: Spot,
  [across, up]: Spot,
  lit: number
) {
  wall.window([l, r], [low, high], {
    trim: FRAME,
    wide: 0.09,
    across,
    up,
    lit,
    sill: false,
  });

  for (let i = 1; i < across; i++) {
    const u = l + ((r - l) * i) / across;
    wall.stick(FRAME, [u, low], [u, high], 0.08, { deep: 0.08 });
  }

  for (let i = 1; i < up; i++) {
    const y = low + ((high - low) * i) / up;
    wall.stick(FRAME, [l, y], [r, y], 0.07, { deep: 0.08 });
  }
}

/** A boat shed's opening, shut from `shut` of the way across. */
function shed(wall: Front, [l, r]: Spot, shut: number) {
  const [low, high] = [-0.2, 2.72];
  const from = l + (r - l) * shut;

  wall.panel(0x3a3a3a, [l, r], [low, high], 0.045);
  wall.panel(0x949494, [from, r], [low, high], 0.06);

  for (let u = from; u <= r; u += (r - from) / 3)
    wall.panel(0x6a6a6a, [u - 0.015, u + 0.015], [low, high], 0.065);

  // The wall stands out round it, and further out over it.
  for (const u of [l, r])
    wall.box(RENDER, [u - 0.09, u + 0.09], [low, high], [0.03, 0.17]);
  wall.box(RENDER, [l - 0.09, r + 0.09], [high, high + 0.3], [0.03, 0.2]);
}

/** Boards and ribbed iron on the landward side. */
function land(b: ModelBuilder, glass: PaneBuilder) {
  // The long wall, in two parts either side of the stair hall: each window's
  // place, how low it is, and its panes, then its sheds and its lamp.
  for (const [p, q, windows, sheds, lamp] of [
    [
      [1.35, -18.05],
      [-4.78, -5.83],
      [
        [1.5, 6.3, 5.25, 4],
        [7.4, 9.2, 5.65, 2],
        [10.3, 13, 5.65, 3],
      ],
      [[3.3, 7.7, 0.5]],
      6.85,
    ],
    [
      [-7.94, 0.48],
      [-13.25, 11.05],
      [
        [1.75, 3.75, 5.65, 2],
        [5.25, 9.75, 5.25, 3],
      ],
      [
        [0.25, 3.8, 0],
        [5.85, 9.45, 0],
      ],
      10.6,
    ],
  ] satisfies [
    Place,
    Place,
    [number, number, number, number][],
    [number, number, number][],
    number,
  ][]) {
    const wall = new Front(b, glass, ...clear(p, q));
    const ends: Spot = [-0.06, wall.length + 0.06];

    wall.panel(RENDER, ends, [-0.2, LEDGE], 0.03);
    battens(wall, ends, LEDGE, () => 7);
    wall.box(0xd0d0d0, ends, [LEDGE - 0.05, LEDGE + 0.03], [0.03, 0.1]);

    windows.forEach(([l, r, low, across], i) => {
      lights(wall, [l, r], [low, 6.82], [across, 1], i ? 0x202020 : 0x808080);
      wall.box(
        0xeaeaea,
        [l - 0.2, r + 0.2],
        [low - 0.18, low - 0.1],
        [0, 0.13]
      );
    });

    for (const [l, r, shut] of sheds) shed(wall, [l, r], shut);
    wall.box(
      0x808080,
      [lamp, lamp + 0.22],
      [6.3, 6.46],
      [0.05, 0.24],
      0xffffff
    );
  }

  hall(b, glass);
}

/** The stair hall: ribbed iron, tall windows, and the way in at its corner. */
function hall(b: ModelBuilder, glass: PaneBuilder) {
  const [door, face, end] = (
    [
      [
        [-4.78, -5.83],
        [-7.99, -7.35],
      ],
      [
        [-7.99, -7.35],
        [-11.13, -1.07],
      ],
      [
        [-11.13, -1.07],
        [-7.94, 0.48],
      ],
    ] satisfies [Place, Place][]
  ).map(([p, q]) => new Front(b, glass, ...clear(p, q)));

  for (const wall of [door, face, end]) {
    const ends: Spot = [-0.07, wall.length + 0.07];

    wall.panel(HALL, ends, [-0.2, 7], 0.03);
    wall.panel(0x8a8a8a, ends, [-0.4, 0.42], 0.045);

    for (let y = 0.56; y < 7; y += 0.24)
      wall.panel(HALL_RIB, ends, [y, y + 0.07], 0.036);

    wall.box(0x9e9e9e, [-0.2, wall.length + 0.2], [6.98, 7.22], [-0.05, 0.42]);
  }

  lights(face, [1.2, 3.45], [3.75, 6.6], [1, 4], 0xa0a0a0);
  lights(face, [1.2, 3.45], [0.85, 2.95], [1, 3], 0xa0a0a0);
  lights(end, [1.1, 3.15], [3.75, 6.65], [1, 4], 0x8c8c8c);
  lights(door, [0.7, 2.4], [3.75, 6.6], [1, 4], 0x8c8c8c);

  // The way in, round the corner under the canopy.
  door.door([0.7, 2.4], [-0.1, 2.3], { tone: 0x6e6e6e, trim: 0x5a5a5a });
  lights(door, [0.7, 2.4], [2.42, 2.9], [2, 1], 0xa0a0a0);

  for (const [span, out] of [
    [
      [-2.8, 3.75],
      [0.04, 0.62],
    ],
    [
      [-2.8, -0.06],
      [-3.3, 0.04],
    ],
  ] satisfies [Spot, Spot][]) {
    face.box(0xa6a6a6, span, [3.3, 3.42], out);
    face.box(0x868686, span, [3.12, 3.3], [out[0], out[1] - 0.12]);
  }

  // The club's burgee, a white pennant with sails on it.
  const pennant: Spot[] = [
    [4.1, 4.55],
    [6.6, 5.62],
    [4.28, 6.2],
  ];

  face.shape(0xe8e8e8, pennant, 0.09);

  for (const sail of [
    [
      [4.45, 6.02],
      [5.25, 5.12],
      [5.12, 5.87],
    ],
    [
      [5.18, 5.84],
      [5.78, 5.33],
      [5.72, 5.72],
    ],
    [
      [5.76, 5.71],
      [5.9, 5.38],
      [6.3, 5.57],
    ],
  ] satisfies Spot[][])
    face.shape(0x565656, sail, 0.1);
}

/** The hardstand's edge, out over the water: its slab, wall and piles. */
function hardstand(b: ModelBuilder) {
  const edge: Place[] = [
    [-19.75, 21.6],
    [-19.3, 29.4],
    [-8.4, 31.6],
    [0.2, 23.4],
    [2.3, 17.9],
  ];

  const inside: Vec = [-8, -20, 22];
  b.use(0x8e8e8e);
  b.polygon(
    inside,
    [...edge, [-1.8, 16.2] as const, [-14, 20] as const].map(([x, z]): Vec => [
      x,
      0.2,
      z,
    ])
  );

  for (let i = 1; i < edge.length; i++) {
    const [p, q] = [edge[i - 1], edge[i]];
    const wall = new Elevation(b, p, q);

    // Boards behind the piles, and bare concrete where there aren't any.
    const timber = i < 4;
    b.use(timber ? 0x5c5c5c : 0xa8a8a8);
    b.polygon(inside, [
      wall.at([0, -2.6, 0]),
      wall.at([wall.length, -2.6, 0]),
      wall.at([wall.length, 0.2, 0]),
      wall.at([0, 0.2, 0]),
    ]);

    if (!timber) continue;
    b.use(0x3f3f3f);

    for (const y of [-1.8, -1.1, -0.4])
      wall.face(
        [
          [0, y, 0.01],
          [wall.length, y, 0.01],
          [wall.length, y + 0.07, 0.01],
          [0, y + 0.07, 0.01],
        ],
        [0, 0, 1]
      );

    const count = Math.round(wall.length / 0.78);

    for (let k = i === 1 ? 0 : 1; k <= count; k++) {
      // Every other one along the front is cut off level with the ground.
      const top = i === 2 && k % 2 ? 0.28 : 1.42;
      const u = (wall.length * k) / count;
      b.use(PILE);
      b.loft(
        [-2.8, top].map((y) => [
          wall.at([u - 0.1, y, 0.02]),
          wall.at([u + 0.1, y, 0.02]),
          wall.at([u + 0.1, y, 0.24]),
          wall.at([u - 0.1, y, 0.24]),
        ])
      );
    }
  }

  // Its flagpole, with a yard across it.
  b.use(0xc8c8c8);
  b.cylinder([-14.6, 0.1, 17.4], [-14.6, 8.2, 17.4], 0.06);
  b.box([-15.45, 5.87, 17.37], [-13.75, 5.93, 17.43]);
}

export const worserBay: Civic = {
  id: "worser-bay",
  name: "Worser Bay Boating Club",
  osm: 326997771,
  site: [1753218.4, 5424907.7, 1.4],
  create: () => {
    const solid = new ModelBuilder();
    const glass = new PaneBuilder();

    south(solid, glass);
    sea(solid, glass);
    tower(solid, glass);
    north(solid, glass);
    land(solid, glass);
    hardstand(solid);

    return { solid: solid.build(), glass: glass.build() };
  },
};
