import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation } from "./elevation";
import { Front, type Spot } from "./joinery";
import { along, type Place, unit } from "./plan";
import { type Look, PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Evans Bay Yacht and Motor Boat Club: navy sheds along Evans Bay Parade,
// a flat-topped block one with the club's banners on it, the way in, and a
// boarded gable with the club's burgee and its number, 447.
//
// The road side's off one photo, on Yachting New Zealand's page about the club
// (2018). The other sides are off the council's own photos of them from the air
// (2022), and one the club took from a drone, on its page about boat storage
// (2022), which has the deck's red rail and its screen. Boats stand in front of
// most of the sea side, so what's at its foot is plain.
//
// The banner's picture is only its round badge and a pale sky, and the lines
// on the board of events are bars. The doors are set back in life, but the
// block's flush there, so there's shade over them. Where the tall flue stands
// behind is off the council's 2025 aerial photo.
//
// Set out on each wall by metres along it, up and out: see joinery.ts.

// Greys.
const NAVY = 0x474747;
const SEAM = 0x3a3a3a;
const CAP = 0x9a9a9a;
const RED = 0x787878;
const CREAM = 0xd2d2d2;
const WHITE = 0xe6e6e6;
const DARK = 0x3a3a3a;
const DOOR = 0x4c4c4c;
const STEEL = 0xa8a8a8;
const RAIL = 0xb0b0b0;

const CLEAR: Look = { tone: 0.1, day: 0.16, night: 0.08, mesh: 0 };

/** Upright boards over a wall, up to whatever's over them. */
function boarded(
  front: Front,
  outline: Spot[],
  top: (along: number) => number,
  gap = 0.24
) {
  front.shape(NAVY, outline, 0.03);
  const low = outline[0][1];

  for (let u = gap; u < front.length - 0.05; u += gap)
    front.panel(SEAM, [u, u + 0.03], [low, top(u) - 0.02], 0.037);
}

/**
 * A wall's line, moved out to clear the sills of the windows that are covered
 * up here, which stand 65 mm off it up close.
 */
const clear = (p: Place, q: Place): [Place, Place] => {
  const out = unit([p[1] - q[1], q[0] - p[0]]);

  return [along(p, out, 0.045), along(q, out, 0.045)];
};

/** The block wall by the road, with the banners on it. */
function banners(b: ModelBuilder, glass: PaneBuilder) {
  const corner: Place = [-3.53, -3.81];
  const [start, end] = clear([0.54, -8.35], corner);

  const front = new Front(b, glass, start, end);
  const drawn = new Elevation(b, start, end);
  const { length } = front;
  front.panel(NAVY, [-0.07, length + 0.03], [0, 4.2], 0.03);
  front.box(CAP, [-0.1, length + 0.06], [4.2, 4.5], [-0.05, 0.1]);

  for (let y = 0.95; y < 4.05; y += 0.2)
    front.panel(SEAM, [0, length], [y, y + 0.02], 0.037);

  front.panel(0xb4b4b4, [0.9, 3.45], [2.25, 3.52], 0.05);
  front.panel(0x7a7a7a, [0.9, 3.45], [2.25, 2.6], 0.055);

  // The badge: a ring, the burgee over white, and sails either side.
  const disc = (radius: number): Spot[] =>
    Array.from({ length: 18 }, (_, i): Spot => {
      const turn = (i * Math.PI) / 9;

      return [2.18 + Math.cos(turn) * radius, 2.89 + Math.sin(turn) * radius];
    });

  front.shape(0xc0c0c0, disc(0.64), 0.06);
  front.shape(DARK, disc(0.61), 0.065);
  front.shape(WHITE, disc(0.44), 0.07);
  burgee(front, [1.86, 2.66], 0.46, 0.075);

  for (const [u, tall] of [
    [1.15, 0.6],
    [1.35, 0.45],
    [3.2, 0.72],
  ])
    front.shape(
      WHITE,
      [
        [u - 0.02, 2.52],
        [u + 0.17, 2.52],
        [u, 2.52 + tall],
      ],
      0.06
    );

  // The board of events.
  front.panel(WHITE, [4.32, 5.7], [2.3, 3.44], 0.05);
  b.use(DARK);
  drawn.letters("Evans Bay Yacht & Motorboat Club", [5.1, 3.28, 0.04], 0.053, {
    flat: true,
    depth: 0.02,
  });

  for (let i = 0; i < 7; i++) {
    const half = [0.6, 0.48, 0.42, 0.42, 0.38, 0.54, 0.32][i];
    const y = 3.12 - i * 0.123;
    front.panel(0x6a6a6a, [5.01 - half, 5.01 + half], [y, y + 0.045], 0.06);
  }

  const turn = new Front(b, glass, ...clear(corner, [-2.57, -3.03]));
  turn.panel(NAVY, [-0.03, turn.length], [0, 4.2], 0.03);
  turn.box(CAP, [0, turn.length], [4.2, 4.5], [-0.05, 0.1]);
}

/** The club's flag, a crossed pennant, from its lower corner by the pole. */
function burgee(front: Front, [l, y]: Spot, tall: number, off: number) {
  const at = (spots: Spot[]) =>
    spots.map(([u, v]): Spot => [l + u * tall, y + v * tall]);

  const field: Spot[] = [
    [-0.04, 0],
    [0.5, 0.17],
    [1.3, 0.3],
    [1.45, 0.4],
    [0.9, 0.62],
    [0.45, 0.94],
    [0.1, 1],
  ];

  const bands: [number, number, Spot[]][] = [
    [
      WHITE,
      0.006,
      [
        [0, 0.3],
        [0.6, 0.33],
        [1.42, 0.38],
        [0.6, 0.66],
        [0.06, 0.72],
      ],
    ],
    [
      WHITE,
      0.007,
      [
        [0.2, 0.06],
        [0.48, 0.15],
        [0.5, 0.93],
        [0.27, 0.98],
      ],
    ],
    [
      RED,
      0.012,
      [
        [0.02, 0.4],
        [0.6, 0.41],
        [1.45, 0.4],
        [0.6, 0.57],
        [0.05, 0.62],
      ],
    ],
    [
      RED,
      0.013,
      [
        [0.27, 0.08],
        [0.41, 0.13],
        [0.43, 0.94],
        [0.33, 0.97],
      ],
    ],
  ];

  front.shape(DARK, at(field), off);

  for (const [tone, more, spots] of bands)
    front.shape(tone, at(spots), off + more);
}

/** The way in: navy doors in a cream frame, under the club's name. */
function entrance(b: ModelBuilder, glass: PaneBuilder) {
  const corner: Place = [-4.09, 0.06];
  const [start, end] = clear([-2.57, -3.03], corner);

  const front = new Front(b, glass, start, end);
  const { length } = front;
  front.panel(NAVY, [0, length], [0, 4.2], 0.03);
  front.panel(SEAM, [0, 3.05], [3.42, 3.9], 0.036);
  front.box(CAP, [-0.06, length + 0.06], [4.16, 4.48], [-0.05, 0.3]);

  // What the name's on stands out a little over the doors.
  front.box(DARK, [0, 3.05], [3.78, 4.16], [0.03, 0.24]);
  front.panel(WHITE, [0.25, 2.95], [3.84, 4.15], 0.255);
  b.use(DARK);
  new Elevation(b, start, end).letters(
    "Evans Bay Yacht & Motor Boat Club",
    [1.6, 3.93, 0.245],
    0.122,
    { flat: true, weight: 0.19, depth: 0.02 }
  );
  front.box(0x808080, [1.5, 1.66], [3.68, 3.78], [0.08, 0.22], 0xffffff);

  // Glass either side of the doors, in two heights.
  front.panel(CREAM, [0.02, 3.02], [1.12, 3.42], 0.045);

  for (const [l, r] of [
    [0.1, 0.44],
    [2.28, 2.84],
  ])
    for (const [low, high] of [
      [1.22, 2.02],
      [2.22, 3.3],
    ])
      front.window([l, r], [low, high], {
        trim: CREAM,
        wide: 0.08,
        up: 1,
        lit: 0x909090,
        off: 0.05,
        sill: false,
      });

  front.panel(DOOR, [0.56, 2.16], [1.14, 3.36], 0.06);

  for (const [l, r] of [
    [0.68, 1.28],
    [1.44, 2.04],
  ])
    for (const [low, high] of [
      [1.34, 1.98],
      [2.16, 3.24],
    ])
      front.window([l, r], [low, high], {
        trim: DOOR,
        wide: 0.09,
        up: 1,
        lit: 0x909090,
        off: 0.065,
        sill: false,
      });

  front.stick(DARK, [1.36, 1.14], [1.36, 3.36], 0.03, { off: 0.1, deep: 0.04 });
  front.box(0xa6a6a6, [-0.1, 5], [0.3, 1.1], [0.02, 1.5]);

  // The gable's end wall, which faces the doors.
  const side = new Front(b, glass, ...clear(corner, [-5.69, -0.65]));
  side.panel(NAVY, [0, side.length + 0.07], [0, 4.1], 0.03);
  side.panel(SEAM, [0.55, 0.58], [0, 4.1], 0.037);
  side.box(CAP, [0, side.length], [4.1, 4.4], [-0.05, 0.1]);
}

/** The gable, its red windows and what's fixed over them. */
function gable(b: ModelBuilder, glass: PaneBuilder) {
  const [start, end] = clear([-5.69, -0.65], [-9.95, 8.58]);

  const front = new Front(b, glass, start, end);
  const drawn = new Elevation(b, start, end);
  const { length } = front;
  const [left, peak, right] = [4.36, 6.12, 3.9];
  const crest = 4.78;

  const top = (u: number) =>
    u < crest
      ? left + ((peak - left) * u) / crest
      : peak + ((right - peak) * (u - crest)) / (length - crest);

  boarded(
    front,
    [
      [-0.07, -0.9],
      [length + 0.07, -0.9],
      [length + 0.07, right],
      [crest, peak],
      [-0.07, left],
    ],
    top
  );

  // The roof's edge, half a metre out, with a red board under it.
  for (const [p, q] of [
    [
      [-0.3, top(0) - 0.11],
      [crest, peak],
    ],
    [
      [crest, peak],
      [length + 0.35, right - 0.13],
    ],
  ] satisfies [Spot, Spot][]) {
    const strip = (low: number, high: number, off: number) =>
      [
        [p[0], p[1] + low],
        [q[0], q[1] + low],
        [q[0], q[1] + high],
        [p[0], p[1] + high],
      ].map(([u, y]): Vec => front.at(u, y, off));

    b.use(CAP);
    b.loft([strip(-0.02, 0.17, 0.02), strip(-0.02, 0.17, 0.5)]);
    b.use(RED);
    b.loft([strip(-0.14, 0.02, 0.44), strip(-0.14, 0.02, 0.53)]);
  }

  for (const [l, r, low, high] of [
    [1.5, 2.85, 0.75, 2.75],
    [4.65, 6.3, 0.15, 2.66],
    [7.85, 9, 0.7, 2.72],
  ]) {
    const middle = (l + r) / 2;
    front.window([l, r], [low, high], {
      trim: RED,
      wide: 0.16,
      across: low < 0.5 ? 2 : 1,
      up: 1,
      lit: 0x808080,
      sill: low > 0.5,
    });
    front.shape(
      RED,
      [
        [l - 0.2, high],
        [r + 0.2, high],
        [r + 0.2, high + 0.18],
        [middle, high + 0.29],
        [l - 0.2, high + 0.18],
      ],
      0.13
    );

    if (low > 0.5) {
      front.stick(CREAM, [r - 0.05, low], [r - 0.05, high], 0.1, {
        deep: 0.07,
      });
      continue;
    }

    // The middle one's a pair of navy doors with glass in them.
    for (const u of [l + 0.07, middle, r - 0.07])
      front.stick(DOOR, [u, low], [u, high], u === middle ? 0.2 : 0.14, {
        deep: 0.09,
      });

    for (const y of [low + 0.12, 1.1, high - 0.07])
      front.stick(DOOR, [l, y], [r, y], 0.15, { deep: 0.085 });
  }

  // The burgee, the club's name, and its number.
  burgee(front, [4.98, 4.52], 1.12, 0.06);
  front.box(DARK, [3.85, 6.9], [3.76, 4.4], [0.04, 0.08]);
  b.use(0xd0d0d0);
  drawn.letters(
    "Evans Bay Yacht & Motor Boat Club",
    [5.375, 4.14, 0.07],
    0.138,
    {
      flat: true,
      weight: 0.19,
      depth: 0.02,
    }
  );
  drawn.letters("Established 1919", [5.375, 3.88, 0.07], 0.138, {
    flat: true,
    weight: 0.19,
    depth: 0.02,
  });
  b.use(WHITE);
  drawn.letters("447", [5.45, 3.02, 0.04], 0.42, { weight: 0.22, depth: 0.05 });

  // The same boards round the corner.
  const long = new Front(b, glass, ...clear([-9.97, 8.61], [0.63, 13.37]));
  boarded(
    long,
    [
      [-0.07, -0.9],
      [long.length + 0.07, -0.9],
      [long.length + 0.07, 3.84],
      [-0.07, 3.84],
    ],
    () => 3.84,
    0.5
  );
  long.window([3.15, 4.6], [2.5, 3.5], {
    trim: WHITE,
    across: 2,
    up: 1,
    lit: 0x505050,
    off: 0.045,
  });
  long.box(WHITE, [2.2, 2.3], [-0.9, 3.8], [0.03, 0.13]);
  long.box(0x808080, [9.5, 9.75], [2.35, 2.6], [0.04, 0.18], 0x909090);
}

/** Over the flat roof: the tall roof's side wall, and a flue behind it. */
function behind(b: ModelBuilder, glass: PaneBuilder) {
  const wall = new Front(b, glass, [2.7, -4.27], [-0.12, 1.87]);
  wall.panel(STEEL, [0, 4.4], [4.45, 5.45], 0.03);

  for (let u = 0.15; u < 4.3; u += 0.2)
    wall.panel(0x8c8c8c, [u, u + 0.05], [4.45, 5.45], 0.037);

  for (const [l, r] of [
    [4.5, 5.45],
    [5.6, 6.6],
  ])
    wall.window([l, r], [4.6, 5.22], {
      trim: CREAM,
      wide: 0.13,
      up: 1,
      lit: 0x808080,
      sill: false,
    });

  const [x, z]: Place = [7.1, -4.4];
  b.use(STEEL);
  b.cylinder([x, -0.6, z], [x, 7.4, z], 0.29);
  b.box([x - 0.55, 7.4, z - 0.55], [x + 0.55, 8.3, z + 0.55]);
  b.use(0x808080);
  b.box([x - 0.62, 7.34, z - 0.62], [x + 0.62, 7.42, z + 0.62]);
  b.cylinder([x, 8.3, z], [x, 8.55, z], 0.5);
}

/** A white frame round part of a wall, with bars down it at `bars`. */
function framed(
  front: Front,
  [l, r]: Spot,
  [low, high]: Spot,
  bars: number[] = [],
  wide = 0.14
) {
  for (const u of [l + wide / 2, ...bars, r - wide / 2])
    front.stick(WHITE, [u, low], [u, high], wide, { deep: 0.07 });

  for (const y of [low + wide / 2, high - wide / 2])
    front.stick(WHITE, [l, y], [r, y], wide, { deep: 0.06 });
}

/** Low panes in a row in a white panel, for air. */
function vents(front: Front, [l, r]: Spot, [low, high]: Spot, count: number) {
  const each = (r - l) / count;

  for (let i = 0; i < count; i++)
    front.panel(
      DARK,
      [l + each * (i + 0.12), l + each * (i + 0.88)],
      [low, high],
      0.045,
      0x4c4c4c
    );
}

/** The boathouse's gable on the slipway, its wide window over the doors. */
function slipway(b: ModelBuilder, glass: PaneBuilder) {
  const front = new Front(b, glass, ...clear([7.7, 16], [10.9, 9]));
  const { length } = front;
  const crest = 4.75;
  const [eaves, peak] = [4.95, 6.95];

  // The city's own glass is in the window, which is left clear.
  const hole = [2.75, 7.45, 3.95, 5] as const;
  front.clad(NAVY, [-0.05, length + 0.05], [-1, eaves], [hole], { off: 0.03 });
  front.shape(
    NAVY,
    [
      [-0.05, eaves],
      [length + 0.05, eaves],
      [crest, peak],
    ],
    0.03
  );

  const top = (u: number) =>
    eaves +
    (peak - eaves) * (u < crest ? u / crest : (length - u) / (length - crest));

  for (let u = 0.25; u < length; u += 0.25) {
    const low = u > 2.5 && u < 7.3 ? 5.2 : -1;
    front.panel(SEAM, [u, u + 0.03], [low, top(u) - 0.05], 0.037);

    if (low > 0) front.panel(SEAM, [u, u + 0.03], [-1, 3.1], 0.037);
  }

  // The window upstairs: two wide panes, with low ones for air under them.
  front.panel(WHITE, [2.55, 7.35], [3.1, 3.95], 0.04);
  vents(front, [2.75, 4.95], [3.42, 3.68], 3);
  vents(front, [5.2, 7.15], [3.42, 3.68], 3);
  framed(front, [2.55, 7.35], [3.9, 5.2], [4.8, 5.4]);

  // A shuttered one, and the glazed door and window beside it.
  front.panel(0x5e5e5e, [1.95, 3.1], [1, 2.7], 0.045);
  front.stick(0x6e6e6e, [1.95, 2.72], [3.1, 2.72], 0.1);
  front.panel(WHITE, [4.8, length], [-1, 2.85], 0.04);
  front.window([5, 5.6], [0.35, 2.6], {
    trim: WHITE,
    wide: 0.12,
    up: 1,
    lit: 0x707070,
    sill: false,
  });
  front.window([5.85, 7.35], [0.75, 2.6], {
    trim: WHITE,
    wide: 0.12,
    up: 1,
    lit: 0x808080,
  });
  front.panel(NAVY, [5.75, 7.45], [-1, 0.5], 0.045);
}

/** The deck beside it: white windows over it, and a red rail round it. */
function deck(b: ModelBuilder, glass: PaneBuilder) {
  const front = new Front(b, glass, ...clear([11.54, 6.87], [14.4, 0.88]));
  const { length } = front;
  const hole = [0.1, 6.4, 3.42, 5.02] as const;
  front.clad(WHITE, [0, length], [3.2, 5.95], [hole], { off: 0.03 });
  framed(
    front,
    [0, length],
    [3.3, 5.15],
    [0.87, 1.7, 2.67, 3.36, 4.44, 4.92, 5.7],
    0.16
  );

  for (const [l, r] of [
    [2.75, 3.28],
    [5, 5.62],
  ])
    front.stick(WHITE, [l, 4.35], [r, 4.35], 0.16);

  // The rail is pickets painted red, with the dark of the shed under it.
  const sides: [Place, Place, number[]][] = [
    [
      [13.14, 7.96],
      [14.01, 6.17],
      [0.05, 0.95],
    ],
    [
      [14.01, 6.17],
      [16.45, 7.34],
      [0.05, 1.3],
    ],
    [
      [16.45, 7.34],
      [18.71, 2.64],
      [0.05, 1.6, 3.3, 5.05],
    ],
    [
      [18.71, 2.64],
      [14.51, 0.61],
      [0.05, 1.5, 3],
    ],
  ];

  for (const [i, [p, q, posts]] of sides.entries()) {
    const side = new Front(b, glass, ...clear(p, q));
    const across: Spot = [0, side.length];
    side.panel(DARK, across, [-1, 1.95], 0.03, 0x1c1c1c);
    side.box(RED, across, [1.9, 3.42], [0.01, 0.08]);

    for (let u = 0.2; u < side.length; u += 0.2)
      side.panel(SEAM, [u, u + 0.06], [2.55, 3.3], 0.09);

    side.box(WHITE, across, [2.44, 2.5], [0.02, 0.12]);
    side.box(RED, across, [3.36, 3.48], [-0.16, 0.14]);

    for (const u of posts)
      side.box(i ? WHITE : RED, [u, u + 0.1], [-1, 3.36], [0.02, 0.12]);
  }

  // A screen of glass and timber along the side the northerly comes from.
  const screen = new Front(b, glass, [18.6, 2.7], [14.55, 0.75]);
  const bays = 3;
  const top = 4.85;

  for (let i = 0; i <= bays; i++) {
    const u = (screen.length * i) / bays;
    screen.box(DARK, [u - 0.06, u + 0.06], [3.1, top], [-0.12, 0]);

    if (i === bays) continue;
    const v = (screen.length * (i + 1)) / bays;
    glass.bay(screen.station(u), screen.station(v), {
      bay: i,
      off: -0.05,
      foot: [3.45, 3.45],
      head: [top, top],
      lookAt: CLEAR,
    });
  }

  for (const y of [4.1, top])
    screen.box(DARK, [0, screen.length], [y, y + 0.09], [-0.12, 0]);
}

/** The boathouse's long side, away from the clubrooms. */
function away(b: ModelBuilder, glass: PaneBuilder) {
  const front = new Front(b, glass, ...clear([2.1, 13.5], [7.68, 16.04]));
  const { length } = front;
  const top = 4.9;

  boarded(
    front,
    [
      [0, -1],
      [length + 0.05, -1],
      [length + 0.05, top],
      [0, top],
    ],
    () => top
  );
  front.window([0.95, 1.95], [2.65, 3.65], {
    trim: WHITE,
    across: 2,
    up: 1,
    lit: 0x505050,
    off: 0.05,
  });

  // By the slipway, two wide panes with low ones over them for air.
  front.window([4.05, 5.85], [3.05, 3.95], {
    trim: CREAM,
    wide: 0.1,
    across: 2,
    up: 1,
    lit: 0x707070,
    off: 0.05,
  });
  front.window([4.05, 5.85], [4.1, 4.6], {
    trim: CREAM,
    wide: 0.1,
    across: 3,
    up: 1,
    lit: 0x707070,
    off: 0.05,
    sill: false,
  });
  front.stick(CREAM, [4.65, 4.05], [4.65, 4.65], 0.1, { off: 0.05, deep: 0.1 });

  // Notices.
  for (const [l, r, low, high] of [
    [5.1, 5.35, 2.1, 2.5],
    [5.8, 6.05, 1.55, 2.15],
    [3.2, 3.5, 1.8, 2],
  ])
    front.panel(WHITE, [l, r], [low, high], 0.05);
}

/** The three gables' ends over the boats: white windows and navy in each. */
function gables(b: ModelBuilder, glass: PaneBuilder) {
  // Each one's wall, where the white stops, its panes and its foot.
  const ends: [Place, Place, number, [Spot, Spot, Spot], number][] = [
    [
      [13.94, 0.34],
      [11.45, -0.65],
      1.39,
      [
        [0.2, 0.62],
        [0.8, 1.16],
        [0.2, 1.16],
      ],
      2.74,
    ],
    [
      [10.16, -1.08],
      [7.44, -2.31],
      1.61,
      [
        [0.14, 0.76],
        [1.02, 1.38],
        [0.14, 1.3],
      ],
      2.74,
    ],
    [
      [6.23, -2.66],
      [2.7, -4.28],
      1.63,
      [
        [0.14, 0.76],
        [0.95, 1.33],
        [0.1, 0.8],
      ],
      -1,
    ],
  ];

  for (const [p, q, stop, [pane, small, vent], foot] of ends) {
    const front = new Front(b, glass, ...clear(p, q));
    const { length } = front;
    front.panel(WHITE, [0, stop], [foot, 5.5], 0.03);
    front.panel(NAVY, [stop, length], [foot, 5.5], 0.03);
    front.box(WHITE, [0, length], [5.45, 5.72], [0.02, 0.1]);

    const light = (across: Spot, [low, high]: Spot, lit: number) =>
      front.window(across, [low, high], {
        trim: WHITE,
        wide: 0.06,
        up: 1,
        lit,
        off: 0.035,
        sill: false,
      });

    light(pane, [4.15, 5.15], 0x787878);
    light(small, [4.86, 5.18], 0x606060);
    light(small, [4.3, 4.64], 0x606060);
    front.panel(DARK, vent, [3.72, 3.9], 0.045);

    if (foot > 0) continue;
    light(pane, [2.2, 2.7], 0x606060);
    light(small, [2.2, 2.6], 0x505050);
  }
}

/** The timber fence along the footpath, a rail over a rail. */
function fence(b: ModelBuilder, glass: PaneBuilder) {
  const front = new Front(b, glass, [-5.95, -0.9], [-13.2, 6.6]);
  const { length } = front;
  const ground = (u: number) => 0.9 - Math.min(u, 6) * 0.09;
  const posts = 4;

  for (let i = 0; i <= posts; i++) {
    const u = (length * i) / posts;
    const y = ground(u);
    front.box(RAIL, [u - 0.09, u + 0.09], [y - 0.5, y + 1.02], [-0.09, 0.09]);

    if (i === posts) continue;
    const v = (length * (i + 1)) / posts;

    for (const up of [0.42, 0.8])
      front.bar(RAIL, [u, y + up, 0.12], [v, ground(v) + up, 0.12], 0.065);
  }
}

export const evansBayYacht: Civic = {
  id: "evans-bay-yacht",
  name: "Evans Bay Yacht and Motor Boat Club",
  osm: 825298278,
  site: [1750513.1, 5425447.2, 1.3],
  create: () => {
    const solid = new ModelBuilder();
    const glass = new PaneBuilder();

    banners(solid, glass);
    entrance(solid, glass);
    gable(solid, glass);
    behind(solid, glass);
    slipway(solid, glass);
    deck(solid, glass);
    gables(solid, glass);
    away(solid, glass);
    fence(solid, glass);

    return { solid: solid.build(), glass: glass.build() };
  },
};
