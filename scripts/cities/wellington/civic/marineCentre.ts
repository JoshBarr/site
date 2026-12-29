import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening } from "./elevation";
import { Front, type Spot } from "./joinery";
import { along, type Place, unit } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Island Bay Marine Education Centre's rooms in the old surf club, which
// it calls Octopus Headquarters: cream weatherboards over a grey rendered
// ground floor, with a big painted shark and an octopus badge on the road side.
// Its aquarium, the Bait House, is another building along the shore.
//
// The road side and the east end are off the centre's own photo from over the
// road and one by AxonsArachnida on Wikimedia Commons (2025). The beach side
// and the west end aren't in any photo: they have the same boards, round the
// windows the council's photos show there.
//
// The block has the porch, the balconies and the stairs as solids, so their
// railings are drawn on them. The steps up to the porch are placed off the
// council's 2025 aerial photo. The writing round the badge is left out, as
// it's too small to draw.
//
// Set out on each wall by metres along it, up and out: see joinery.ts.

// Greys.
const CREAM = 0xd8d8d8;
const LAP = 0xb2b2b2;
const RENDER = 0x8e8e8e;
const WHITE = 0xe6e6e6;
const RAIL = 0x9c9c9c;
const SHADE = 0x505050;
const NAVY = 0x3c3c3c;
const SKY = 0x7c7c7c;

/** Where the weatherboards start, m. */
const FLOOR = 2.54;

/**
 * A wall's line, moved out to clear the sills of the windows that are covered
 * up here, which stand 65 mm off it up close.
 */
const clear = (p: Place, q: Place): [Place, Place] => {
  const out = unit([p[1] - q[1], q[0] - p[0]]);

  return [along(p, out, 0.03), along(q, out, 0.03)];
};

/** Boards and render over a wall, round its windows, up to a level top. */
function clad(
  b: ModelBuilder,
  front: Front,
  top: number,
  holes: Opening[] = []
) {
  const wall = new Elevation(b, front.start, front.place(front.length));
  const span: Spot = [-0.07, front.length + 0.07];
  b.use(RENDER);
  wall.skin(span, [-0.9, FLOOR], 0.04, []);
  b.use(CREAM);
  wall.skin(span, [FLOOR, top], 0.045, holes);

  for (let y = FLOOR; y < top - 0.1; y += 0.24) {
    let from = span[0];

    const cuts = holes.filter(
      (hole) => hole.y[0] < y + 0.04 && hole.y[1] > y - 0.01
    );

    for (const [l, r] of [...cuts.map((hole) => hole.u), [span[1], span[1]]]) {
      if (l > from) front.panel(LAP, [from, l], [y, y + 0.035], 0.055);
      from = r;
    }
  }
}

/** The boards in a gable, over `eaves`: how high each end is, and the peak. */
function gable(
  front: Front,
  eaves: number,
  [left, right]: Spot,
  [peak, rise]: Spot
) {
  const { length } = front;
  front.shape(
    CREAM,
    [
      [-0.07, eaves],
      [length + 0.07, eaves],
      [length + 0.07, eaves + right],
      [peak, eaves + rise],
      [-0.07, eaves + left],
    ],
    0.045
  );

  // How far along the slope from one end is at a height, 0 to 1.
  const share = (up: number, foot: number) =>
    Math.max(up - foot, 0) / (rise - foot);

  for (let up = 0.02; up < rise - 0.15; up += 0.24)
    front.panel(
      LAP,
      [
        peak * share(up + 0.035, left),
        length - (length - peak) * share(up + 0.035, right),
      ],
      [eaves + up, eaves + up + 0.035],
      0.055
    );
}

/** A white or grey frame round glass that's already there. */
function frame(
  front: Front,
  [l, r]: Spot,
  [low, high]: Spot,
  lights: number,
  tone = WHITE
) {
  for (let i = 0; i <= lights; i++) {
    const u = l + ((r - l) * i) / lights;
    front.stick(tone, [u, low - 0.06], [u, high + 0.06], 0.11, { deep: 0.07 });
  }

  for (const y of [low, high])
    front.stick(tone, [l - 0.06, y], [r + 0.06, y], 0.12, { deep: 0.07 });
}

/** The shark: 4.7 m of it, cut out of board, from its nose at `l`. */
function shark(front: Front, l: number, y: number) {
  const at = (spots: Spot[]) => spots.map(([u, v]): Spot => [l + u, y + v]);

  for (const [tone, off, spots] of [
    // Its dark back and fins.
    [
      NAVY,
      0.12,
      [
        [0, 0.12],
        [1.2, 0.2],
        [1.2, 0.56],
        [0.45, 0.4],
      ],
    ],
    [
      NAVY,
      0.12,
      [
        [1.2, 0.2],
        [2.7, 0.24],
        [2.7, 0.56],
        [1.9, 0.62],
        [1.2, 0.56],
      ],
    ],
    [
      NAVY,
      0.12,
      [
        [2.7, 0.24],
        [4.25, 0],
        [4.25, 0.14],
        [2.7, 0.56],
      ],
    ],
    [
      NAVY,
      0.12,
      [
        [1.85, 0.58],
        [2.5, 0.56],
        [2.52, 1.02],
        [2.32, 0.98],
      ],
    ],
    [
      NAVY,
      0.12,
      [
        [4.15, 0.02],
        [4.4, 0.02],
        [4.72, 0.44],
        [4.5, 0.38],
      ],
    ],
    [
      SKY,
      0.12,
      [
        [4.15, 0.06],
        [4.4, -0.38],
        [4.56, -0.42],
        [4.42, 0.04],
      ],
    ],
    // Its side, and the pale belly.
    [
      SKY,
      0.11,
      [
        [0, 0.12],
        [0.62, -0.06],
        [2.7, 0],
        [2.7, 0.26],
        [1.2, 0.22],
      ],
    ],
    [
      SKY,
      0.11,
      [
        [2.7, 0],
        [4.2, -0.04],
        [4.25, 0.04],
        [2.7, 0.26],
      ],
    ],
    [
      WHITE,
      0.1,
      [
        [0.35, 0],
        [0.7, -0.42],
        [1.7, -0.5],
        [2.9, -0.34],
        [4.2, -0.02],
        [2.7, 0.04],
        [0.62, -0.02],
      ],
    ],
    [
      SKY,
      0.13,
      [
        [1.7, -0.3],
        [2.1, -0.32],
        [2.62, -0.98],
        [2.2, -0.8],
      ],
    ],
    [
      SKY,
      0.13,
      [
        [3.3, -0.24],
        [3.6, -0.18],
        [3.7, -0.52],
        [3.5, -0.46],
      ],
    ],
    [
      NAVY,
      0.125,
      [
        [0.4, -0.08],
        [0.95, -0.2],
        [0.72, -0.28],
      ],
    ],
  ] satisfies [number, number, Spot[]][])
    front.shape(tone, at(spots), off);

  for (let i = 0; i < 4; i++)
    front.panel(
      NAVY,
      [l + 1.3 + i * 0.09, l + 1.34 + i * 0.09],
      [y - 0.2, y + 0.1],
      0.125
    );
}

/** The centre's badge: a pale octopus on black, in a white ring. */
function badge(front: Front, u: number, y: number) {
  const disc = (radius: number, sides = 20): Spot[] =>
    Array.from({ length: sides }, (_, i): Spot => {
      const turn = (i * 2 * Math.PI) / sides;

      return [u + Math.cos(turn) * radius, y + Math.sin(turn) * radius];
    });

  front.shape(WHITE, disc(0.66), 0.09);
  front.shape(NAVY, disc(0.47), 0.1);
  front.shape(
    WHITE,
    disc(0.15, 10).map(([p, q]): Spot => [p, q + 0.13 + (q - y) * 0.3]),
    0.115
  );

  for (const side of [-1, 1])
    for (const [out, down, bend] of [
      [0.3, 0.1, 0.12],
      [0.34, -0.1, 0.1],
      [0.26, -0.27, 0.08],
      [0.1, -0.35, 0.05],
    ]) {
      const elbow: Spot = [u + side * out * 0.55, y + down * 0.6 - bend * 0.5];

      for (const [p, q] of [
        [[u + side * 0.04, y + 0.02], elbow],
        [elbow, [u + side * out, y + down]],
      ] satisfies [Spot, Spot][])
        front.stick(WHITE, p, q, 0.055, { off: 0.1, deep: 0.015 });
    }

  front.panel(0xc8c8c8, [u - 0.7, u + 0.7], [y - 1.12, y - 0.9], 0.09);
  front.panel(0x707070, [u - 0.58, u + 0.58], [y - 1.05, y - 0.97], 0.1);
}

/** The road side. */
function road(b: ModelBuilder, glass: PaneBuilder) {
  const front = new Front(b, glass, ...clear([18.35, -0.89], [-7.14, -6.13]));
  clad(b, front, 5.84);

  // Long windows under the eaves, in threes of four, with a red sill.
  for (const [l, r] of [
    [3.45, 6.65],
    [7, 10],
    [10.4, 13.4],
  ]) {
    front.window([l, r], [4.5, 5.12], {
      trim: WHITE,
      wide: 0.12,
      across: 4,
      up: 1,
      lit: 0x6c6c6c,
      off: 0.05,
      sill: false,
    });

    for (let i = 1; i < 4; i++) {
      const u = l + ((r - l) * i) / 4;
      front.stick(WHITE, [u, 4.5], [u, 5.12], 0.1, { off: 0.05, deep: 0.08 });
    }
  }

  front.box(0x747474, [3.2, 13.65], [4.34, 4.42], [0.05, 0.2]);
  front.window([16.9, 19], [3.95, 4.95], {
    trim: WHITE,
    wide: 0.13,
    across: 3,
    up: 2,
    off: 0.05,
    sill: false,
  });
  front.box(0x747474, [16.7, 19.2], [3.8, 3.88], [0.05, 0.2]);

  for (const u of [17.6, 18.3])
    front.stick(WHITE, [u, 3.95], [u, 4.95], 0.1, { off: 0.05, deep: 0.08 });

  // Downstairs they're boarded white to half way, with blinds over that.
  for (const [l, r, lights] of [
    [0.25, 2.25, 3],
    [3.4, 6.7, 4],
    [7.05, 10.05, 4],
    [11.7, 13.5, 3],
    [13.75, 16.65, 4],
    [16.85, 19.4, 4],
    [23.6, 25.3, 2],
  ]) {
    front.panel(0xdedede, [l, r], [0.8, 2], 0.06);
    front.panel(0x7a7a7a, [l, r], [1.48, 1.94], 0.07);
    frame(front, [l, r], [0.86, 2], lights);
  }

  shark(front, 5.95, 3.42);
  badge(front, 15.25, 4.36);

  // The gutter, and its pipe down at the corner.
  front.box(WHITE, [-0.4, front.length + 0.4], [5.72, 5.94], [0.4, 0.56]);
  front.box(WHITE, [0.12, 0.24], [0.6, 5.8], [0.05, 0.17]);

  porch(b, glass);
}

/** The way in: a boarded porch with a glass door, up steps from the road. */
function porch(b: ModelBuilder, glass: PaneBuilder) {
  const front = new Front(b, glass, ...clear([-0.4, -6.68], [-2.75, -7.1]));

  const sides = [
    front,
    new Front(b, glass, ...clear([-0.73, -4.81], [-0.4, -6.68])),
    new Front(b, glass, ...clear([-2.75, -7.1], [-3.08, -5.29])),
  ];

  for (const wall of sides) {
    const span: Spot = [-0.06, wall.length + 0.06];
    wall.panel(SHADE, span, [-0.6, FLOOR], 0.03);
    wall.panel(CREAM, span, [FLOOR, 5.5], 0.035);

    for (let y = FLOOR; y < 5.4; y += 0.24)
      wall.panel(LAP, span, [y, y + 0.035], 0.045);

    wall.box(WHITE, [-0.1, wall.length + 0.1], [5.3, 5.56], [-0.05, 0.34]);
  }

  front.window([1, 1.92], [2.75, 4.95], {
    trim: WHITE,
    wide: 0.16,
    across: 1,
    up: 2,
    lit: 0x8c8c8c,
    sill: false,
  });
  front.box(0x808080, [1.36, 1.56], [5.14, 5.24], [0.08, 0.22], 0xffffff);

  // Eight steps down to the footpath, with a railing either side.
  const [l, r] = [0.62, 2.3];

  for (let i = 0; i < 8; i++) {
    const near = i === 0 ? 0.03 : 0.75 + (i - 1) * 0.36;
    const far = 0.75 + i * 0.36;
    const y = 2.72 - i * 0.22;
    front.box(0xa8a8a8, [l, r], [y - 0.24, y], [near, far]);
  }

  for (const u of [l, r]) {
    for (const [off, y] of [
      [0.12, 2.72],
      [1.6, 2.06],
      [3.2, 1.1],
    ])
      front.bar(0x5c5c5c, [u, y - 0.1, off], [u, y + 0.95, off], 0.03);

    for (const up of [0.5, 0.95])
      front.bar(0x5c5c5c, [u, 2.76 + up, 0.12], [u, 1.1 + up, 3.2], 0.03);
  }
}

/** A railing drawn on the solid the block has for a balcony. */
function railing(
  front: Front,
  [foot, top]: Spot,
  { under = 0 }: { under?: number } = {}
) {
  const { length } = front;
  front.panel(SHADE, [0, length], [foot, top - 0.02], 0.03);

  if (under) front.panel(SHADE, [0, length], [-0.9, foot], 0.03);
  const count = Math.round(length / 0.2);

  for (let i = 0; i <= count; i++) {
    const u = 0.03 + ((length - 0.06) * i) / count;
    front.panel(RAIL, [u - 0.022, u + 0.022], [foot, top], 0.045);
  }

  front.box(RAIL, [0, length], [top - 0.04, top + 0.04], [-0.04, 0.08]);
  front.box(0xc4c4c4, [0, length], [foot - 0.26, foot], [0.02, 0.1]);
}

/** The east end: tall windows in the gable, and a balcony with stairs. */
function east(b: ModelBuilder, glass: PaneBuilder) {
  const front = new Front(b, glass, ...clear([16.09, 10.12], [18.35, -0.89]));

  clad(b, front, 5.9, [
    { u: [0.4, 1.75], y: [4.1, 5.8] },
    { u: [1.9, 3.85], y: [4.5, 5.8] },
    { u: [7.75, 11.05], y: [4.1, 5.8] },
  ]);
  gable(front, 5.9, [0.5, 0.02], [5.5, 1.62]);
  frame(front, [0.4, 1.75], [4.1, 5.8], 2, RAIL);
  frame(front, [1.9, 3.85], [4.5, 5.8], 2, RAIL);
  frame(front, [7.75, 11.05], [4.1, 5.8], 4, RAIL);
  front.stick(RAIL, [7.75, 4.95], [11.05, 4.95], 0.09, { deep: 0.06 });
  front.window([9.6, 10.5], [0.9, 2], {
    trim: WHITE,
    wide: 0.12,
    across: 2,
    up: 1,
    sill: false,
  });

  railing(new Front(b, glass, [18.01, 7.57], [19.04, 3.15]), [3.6, 4.72], {
    under: 1,
  });
  railing(new Front(b, glass, [19.04, 3.15], [17.75, 2.86]), [3.6, 4.71], {
    under: 1,
  });
}

/** The beach side and the west end. */
function beach(b: ModelBuilder, glass: PaneBuilder) {
  const front = new Front(b, glass, ...clear([-6.39, 5.57], [16.09, 10.12]));

  const holes: Opening[] = [
    { u: [9.75, 12.7], y: [4.3, 6] },
    { u: [12.75, 15.65], y: [4.3, 6] },
    { u: [16.15, 19.5], y: [4.3, 6] },
  ];

  clad(b, front, 6.32, holes);

  for (const { u, y } of holes) frame(front, [...u], [...y], 4);
  railing(new Front(b, glass, [-6.29, 7.42], [2.81, 9.27]), [4.1, 5.08]);
  railing(new Front(b, glass, [2.81, 9.27], [3.17, 7.5]), [4.1, 5.08]);

  clad(b, new Front(b, glass, ...clear([-9.81, 6.9], [-6.78, 7.52])), 5.86);
  clad(b, new Front(b, glass, ...clear([-6.78, 7.52], [-6.39, 5.58])), 5.95);

  const west = new Front(b, glass, ...clear([-7.14, -6.13], [-9.81, 6.9]));

  const high: Opening[] = [
    { u: [6.75, 8.75], y: [5.2, 5.88] },
    { u: [8.95, 10.45], y: [5.2, 5.88] },
  ];

  clad(b, west, 5.9, high);
  gable(west, 5.9, [0.12, 0.12], [5.73, 1.62]);
  frame(west, [6.75, 8.75], [5.2, 5.88], 3);
  frame(west, [8.95, 10.45], [5.2, 5.88], 2);
}

export const marineCentre: Civic = {
  id: "marine-centre",
  name: "Island Bay Marine Education Centre",
  osm: 326489913,
  site: [1748383.6, 5421627.9, 1.8],
  create: () => {
    const solid = new ModelBuilder();
    const glass = new PaneBuilder();

    road(solid, glass);
    east(solid, glass);
    beach(solid, glass);

    return { solid: solid.build(), glass: glass.build() };
  },
};
