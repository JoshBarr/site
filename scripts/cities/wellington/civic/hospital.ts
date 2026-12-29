import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import { sign, widthOf } from "./letters";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Wellington Regional Hospital (CCM Architects, 2009): white wards with ribbons
// of glass, standing on two storeys of terracotta. The council's 2022 block has
// its walls and roofs, and the windows are read off the council's photos: this
// is what they're too flat to show.
//
// The entrance under its long canopy, the hall's glass, the lift tower and the
// terracotta are off CCM's own photos and Tom Ackroyd's on Commons (2018). The
// box that hangs over the street, its colonnade and its framed windows are off
// CCM's. The striped ends of the wards, the helipad's marks and the old stone
// arches kept beside the back door are off the council's 2025 aerials.
//
// Guessed: how far the box hangs out, the size of the panels and the slats,
// and what's lit at night.

const WHITE = 0xc4c4c4;
const STRIPE = 0x8c8c8c;
const PANEL = 0x5a5a5a;
const RULE = 0x808080;
const TILE = 0x6e6e6e;
const METAL = 0x6c6c6c;
const STEEL = 0x8c8c8c;
const DARK = 0x444444;
const CONCRETE = 0xa2a2a2;
const STONE = 0xa6a6a6;

/** What's left of a length once the openings are cut out of it. */
function free([from, to]: Span, cuts: Span[]): Span[] {
  const left: Span[] = [];
  let at = from;

  for (const [l, r] of cuts.toSorted((p, q) => p[0] - q[0])) {
    if (Math.min(l, to) > at + 0.02) left.push([at, Math.min(l, to)]);

    at = Math.max(at, r);
  }

  if (to > at + 0.02) left.push([at, to]);

  return left;
}

/** The openings that a level goes through, along the wall. */
const through = (holes: Opening[], y: number) =>
  holes.flatMap((hole) => (hole.y[0] < y && hole.y[1] > y ? [hole.u] : []));

/** Courses that each lap over the one below, with openings cut in them. */
function lapped(
  e: Elevation,
  along: Span,
  [low, high]: Span,
  holes: Opening[],
  { every = 0.4, v = 0.02, lap = 0.04 } = {}
) {
  const n = Math.round((high - low) / every);
  const step = (high - low) / n;

  const levels = [
    ...Array.from({ length: n + 1 }, (_, i) => low + step * i),
    ...holes.flatMap((hole) => [...hole.y]),
  ]
    .filter((y) => y >= low && y <= high)
    .toSorted((p, q) => p - q);

  for (let i = 1; i < levels.length; i++) {
    const [foot, top] = [levels[i - 1], levels[i]];

    if (top - foot < 0.01) continue;

    const course = Math.floor(((foot + top) / 2 - low) / step);

    const out = (y: number) =>
      v + lap * (1 - Math.min(1, Math.max(0, (y - low) / step - course)));

    for (const [l, r] of free(along, through(holes, (foot + top) / 2))) {
      e.face(
        [
          [l, foot, out(foot)],
          [r, foot, out(foot)],
          [r, top, out(top)],
          [l, top, out(top)],
        ],
        [0, 0, 1]
      );

      if (Math.abs(foot - low - course * step) < 0.01)
        e.face(
          [
            [l, foot, 0],
            [r, foot, 0],
            [r, foot, out(foot)],
            [l, foot, out(foot)],
          ],
          [0, -1, 0]
        );
    }
  }
}

/** A metal frame that stands out round a window. */
function frame(
  e: Elevation,
  { u: [l, r], y: [low, high] }: Opening,
  v: number,
  wide = 0.07
) {
  const inner: Span[] = [
    [l, low],
    [r, low],
    [r, high],
    [l, high],
  ];

  const outer: Span[] = [
    [l - wide, low - wide],
    [r + wide, low - wide],
    [r + wide, high + wide],
    [l - wide, high + wide],
  ];

  const ways: Span[] = [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0],
  ];

  ways.forEach(([du, dy], i) => {
    const j = (i + 1) % 4;

    e.face(
      [outer[i], outer[j], inner[j], inner[i]].map(([u, y]) => [u, y, v]),
      [0, 0, 1]
    );

    for (const [ring, side] of [
      [outer, 1],
      [inner, -1],
    ] as const)
      e.face(
        [
          [ring[i][0], ring[i][1], 0],
          [ring[j][0], ring[j][1], 0],
          [ring[j][0], ring[j][1], v],
          [ring[i][0], ring[i][1], v],
        ],
        [du * side, dy * side, 0]
      );
  });
}

/** Thin lines both ways over a sheet of panels, but not over its windows. */
function rules(
  e: Elevation,
  along: Span,
  up: Span,
  holes: Opening[],
  v: number,
  [across, rise]: Span
) {
  const [n, m] = [
    Math.round((along[1] - along[0]) / across),
    Math.round((up[1] - up[0]) / rise),
  ];

  const line = ([l, r]: Span, [low, high]: Span) =>
    e.face(
      [
        [l, low, v],
        [r, low, v],
        [r, high, v],
        [l, high, v],
      ],
      [0, 0, 1]
    );

  for (let i = 1; i < m; i++) {
    const y = up[0] + ((up[1] - up[0]) * i) / m;

    for (const part of free(along, through(holes, y)))
      line(part, [y - 0.025, y + 0.025]);
  }

  for (let i = 0; i <= n; i++) {
    const u = along[0] + ((along[1] - along[0]) * i) / n;

    const cuts = holes.flatMap((hole) =>
      hole.u[0] < u && hole.u[1] > u ? [hole.y] : []
    );

    for (const part of free(up, cuts)) line([u - 0.025, u + 0.025], part);
  }
}

/** Round the west side, the walls that the terracotta's on. */
const WEST: [Place, Place] = [
  [-49.75, -51.25],
  [-38.2, 5.2],
];

const NORTH: [Place, Place] = [
  [-31.2, -55.2],
  [-49.75, -51.25],
];

const FORECOURT: [Place, Place] = [
  [-38.2, 5.2],
  [-58.95, 9.5],
];

const CORNER: [Place, Place] = [
  [-58.95, 9.5],
  [-56.2, 23.1],
];

const STREET: [Place, Place] = [
  [-57.15, 23.3],
  [-47.6, 68.6],
];

const BEYOND: [Place, Place] = [
  [-46.7, 68.4],
  [-42.5, 88.4],
];

/** Windows off the council's pictures, as the readings' metres along and down. */
const windows = (
  [zero, top]: Span,
  list: [across: Span[], down: Span][]
): Opening[] =>
  list.flatMap(([across, down]) =>
    across.map(([l, r]): Opening => ({
      u: [l - zero, r - zero],
      y: [top - down[1], top - down[0]],
    }))
  );

function terracotta(b: ModelBuilder, glass: PaneBuilder) {
  const west = new Elevation(b, ...WEST);
  const north = new Elevation(b, ...NORTH);
  const forecourt = new Elevation(b, ...FORECOURT);
  const corner = new Elevation(b, ...CORNER);
  const street = new Elevation(b, ...STREET);
  const beyond = new Elevation(b, ...BEYOND);

  const ribbons = {
    north: windows([85.8, 40.56], [[[[86.95, 104.6]], [33.45, 34.85]]]),
    // One pane of it drops lower than the others.
    forecourt: windows(
      [105, 40.56],
      [
        [[[105.4, 114]], [33.45, 34.4]],
        [[[114, 115.8]], [33.45, 35.1]],
        [[[115.8, 123.65]], [33.45, 34.4]],
      ]
    ),
  };

  const punched = {
    corner: windows(
      [66.8, 47.55],
      [
        [
          [
            [69.7, 72.7],
            [77.7, 79],
          ],
          [40.2, 41.1],
        ],
        ...([38.4, 42.4] as const).map((y): [Span[], Span] => [
          [
            [67.1, 68.7],
            [73.7, 75.8],
          ],
          [y, y + 0.55],
        ]),
      ]
    ),
    street: windows(
      [80.65, 47.55],
      [
        [
          [
            [83.7, 86.7],
            [90.7, 95.1],
            [98.3, 101.2],
            [112.7, 115.6],
            [119, 123.5],
          ],
          [39.2, 40.1],
        ],
        [
          [
            [104.4, 106],
            [108, 109.7],
          ],
          [39, 40.8],
        ],
        [
          [
            [81.8, 83.4],
            [88.9, 91],
            [96.1, 98.1],
            [103.2, 105.7],
            [110.5, 112.6],
            [117.8, 119.8],
            [124.9, 126.2],
          ],
          [41.5, 42],
        ],
      ]
    ),
    beyond: windows(
      [126.9, 47.55],
      [
        [
          [
            [127.2, 130.2],
            [135.2, 136.6],
            [141.6, 144.6],
          ],
          [40.2, 41.1],
        ],
        ...([38.4, 42.4] as const).map((y): [Span[], Span] => [
          [
            [131.1, 133.5],
            [138.2, 140.6],
            [145.3, 146.9],
          ],
          [y, y + 0.55],
        ]),
      ]
    ),
  };

  b.use(TILE);
  // The step back to the corner, under the box's end.
  lapped(new Elevation(b, [-56.2, 23.1], STREET[0]), [0, 1], [4.6, 9.05], []);
  lapped(west, [0, 4.4], [4.5, 10.2], []);
  lapped(west, [11.5, 44.3], [7.5, 10.2], []);
  lapped(west, [11.5, 44.3], [4.5, 5.7], []);
  lapped(north, [0, north.length], [4.5, 10.2], ribbons.north);
  lapped(forecourt, [0, 18.7], [4.5, 10.2], ribbons.forecourt);
  lapped(corner, [0, corner.length], [3.95, 10.2], punched.corner);
  lapped(street, [0, street.length], [4.6, 9.1], punched.street);
  lapped(beyond, [0, beyond.length], [3.95, 10.2], punched.beyond);

  // The flat roofs over the glass walls' rooms, a little over their tops.
  b.use(0x868686);

  for (const along of [
    [4.3, 11.6],
    [44.5, 57.7],
  ] as const)
    west.block(along, [10.2, 10.52], -0.1, -8.4);

  // Metal along its top and its foot, and round every window.
  b.use(METAL);

  for (const [e, foot] of [
    [corner, 3.38],
    [street, 4.12],
    [beyond, 3.38],
  ] as const)
    e.block([0, e.length], [foot, foot + 0.5], 0.08, 0);

  for (const e of [west, north, forecourt, corner, beyond])
    e.block([0, e === west ? 44.4 : e.length], [10.16, 10.42], 0.12, -0.1);

  b.use(STEEL);

  for (const [e, holes] of [
    [north, ribbons.north],
    [forecourt, ribbons.forecourt],
    [corner, punched.corner],
    [street, punched.street],
    [beyond, punched.beyond],
  ] as const)
    for (const hole of holes) frame(e, hole, 0.12);

  // The forecourt's ribbon has its own glass, as the city's leaves it out.
  ribbons.forecourt.forEach((hole, i) =>
    forecourt.glaze(glass, hole, {
      v: 0.07,
      across: [7, 1, 6][i],
      seed: i * 5 + 2,
      lit: 0.8,
      glow: 0x68,
    })
  );

  // Louvres in front of the plant behind it.
  b.use(DARK);
  west.block([11.5, 44.3], [5.7, 7.5], 0.03, 0);
  b.use(0x545454);

  for (let i = 0; i < 9; i++) {
    const y = 5.76 + i * 0.19;

    west.moulding(
      [11.6, 44.2],
      [
        [0.04, y],
        [0.12, y],
        [0.05, y + 0.12],
      ],
      false
    );
  }

  b.use(STEEL);
  west.block([11.45, 44.35], [5.62, 5.74], 0.15, 0);
  west.block([44.2, 44.35], [5.7, 7.5], 0.15, 0, "upright");

  // Standing seams at the end of the forecourt's wall.
  b.use(METAL);
  forecourt.block([18.7, 20.8], [4.45, 10.3], 0.06, 0);
  b.use(DARK);
  forecourt.row([18.75, 20.8], [4.45, 10.2], 0.065, 0.34, 0.03);
}

/** Where the canopy's edge goes, from its north end round to the street. */
const EDGE: Place[] = [
  [-35.3, -56.9],
  [-52.8, -53.2],
  [-44.7, -12.8],
  [-45.9, -12],
  [-46.8, -11.4],
  [-48.1, -10.1],
  [-49.3, -9],
  [-50.1, -7.7],
  [-50.9, -6.4],
  [-51.4, -5.2],
  [-51.8, -4.1],
  [-52.2, -2.3],
  [-52.5, -0.5],
  [-52.9, 0.4],
  [-53.4, 1.3],
  [-54, 2],
  [-54.6, 2.8],
  [-55.5, 3.4],
  [-56.5, 4],
  [-57.1, 4.5],
  [-57.8, 5],
  [-58.3, 5.8],
  [-58.8, 6.6],
  [-58.9, 7.8],
  [-59, 9.1],
];

const SIGN = "WELLINGTON REGIONAL HOSPITAL   NGA PUNA   WAI ORA";

/** The canopy's metal edge, and the hospital's name round its curve. */
function canopy(b: ModelBuilder) {
  const parts = EDGE.slice(1).map((q, i) => new Elevation(b, EDGE[i], q));

  parts.forEach((e) => {
    b.use(STEEL);
    e.moulding(
      [-0.03, e.length + 0.03],
      [
        [-0.4, 3.58],
        [0.1, 3.58],
        [0.1, 3.7],
        [0.05, 3.72],
        [0.05, 4.36],
        [0.1, 4.38],
        [0.1, 4.48],
        [-0.3, 4.48],
      ],
      false
    );
  });

  // Letter by letter, each square to the edge where it stands.
  const size = 0.44;
  b.use(0xdcdcdc, 0x2c2c2c);

  [...SIGN].forEach((letter, i) => {
    if (letter === " ") return;

    let at =
      1 + (widthOf(SIGN.slice(0, i)) + widthOf(letter) / 2) * size + i * 0.02;

    const e = parts.slice(2).find((part) => {
      if (at < part.length) return true;

      at -= part.length;

      return false;
    });

    e?.letters(letter, [at, 3.83, 0.13], size, {
      weight: 0.2,
      depth: 0.03,
      flat: true,
    });
  });

  // Lamps in its underside, a step in from the edge.
  b.use(0x808080, 0xffffff);

  for (const [k, e] of parts.entries()) {
    if (k === 0 || (k > 1 && k % 3 !== 0)) continue;

    const n = Math.max(1, Math.round(e.length / 5));

    for (let i = 0; i < n; i++) {
      const u = (e.length * (i + 0.5)) / n;

      e.face(
        [
          [u - 0.14, 3.66, -1.6],
          [u + 0.14, 3.66, -1.6],
          [u + 0.14, 3.66, -1.88],
          [u - 0.14, 3.66, -1.88],
        ],
        [0, -1, 0]
      );
    }
  }

  const post = ([x, z]: Place, r: number) =>
    b.cylinder([x, -1.4, z], [x, 3.7, z], r);

  b.sides = 12;
  b.use(CONCRETE);

  for (const place of [
    [-45, -16.2],
    [-46.4, -23.3],
    [-47.9, -30.2],
    [-49.3, -37.3],
    [-50.7, -44.3],
    [-57.9, 10.3],
  ] as const)
    post(place, 0.44);

  b.sides = 8;
  b.use(DARK);

  for (const place of [
    [-47, -10.2],
    [-48.8, -8.6],
    [-51.5, 0.1],
    [-55.6, 4.7],
  ] as const)
    post(place, 0.12);
}

/** Glass from the paving to the canopy, with green glass at its foot. */
function shopfront(
  b: ModelBuilder,
  glass: PaneBuilder,
  e: Elevation,
  [l, r]: Span,
  { foot = 0.9, glow = 0x5c, lit = 0.85 } = {}
) {
  const n = Math.round((r - l) / 1.35);
  const step = (r - l) / n;

  b.use(0x787878);

  if (foot > 0.2) e.block([l, r], [0.12, foot], 0.14, 0);

  for (let i = 0; i < n; i += 4) {
    const to = Math.min(n, i + 4);

    e.glaze(
      glass,
      { u: [l + i * step, l + to * step], y: [foot, 3.4] },
      { v: 0.17, across: to - i, lit, glow, behind: 0x3e }
    );
  }

  b.use(METAL);
  e.block([l, r], [3.4, 3.7], 0.22, 0);
  e.block([l, r], [foot - 0.04, foot + 0.04], 0.22, 0.1);
  e.row([l - 0.03, r + 0.03], [0.1, 3.4], 0.21, step, 0.06);
}

/** The way in, and the hall over it behind seven tall panes. */
function entrance(b: ModelBuilder, glass: PaneBuilder) {
  const west = new Elevation(b, ...WEST);
  const forecourt = new Elevation(b, ...FORECOURT);

  shopfront(b, glass, west, [4, 42.4]);
  shopfront(b, glass, forecourt, [1.2, 18.5], { glow: 0x48 });
  shopfront(b, glass, west, [45.2, 56.5], {
    foot: 0.1,
    glow: 0xd0,
    lit: 1,
  });

  b.use(WHITE);
  west.block([42.5, 44.4], [-0.4, 3.66], 0.4, 0);
  b.use(METAL);
  west.block([44.4, 45.15], [-0.4, 3.66], 0.3, 0);

  // The hall's frame, its fins, and its blinds half way down.
  const [l, r] = [45, 57.25];
  const [foot, top] = [4.65, 9.88];
  const pane = (r - l) / 7;

  b.use(0x7a7a7a);
  west.block([44.4, l], [4.46, 10.55], 0.34, 0);
  west.block([r, 57.6], [4.46, 10.55], 0.34, 0);
  west.block([l, r], [top, 10.55], 0.34, 0);
  west.block([l, r], [4.46, foot], 0.2, 0);
  west.block([l, r], [7.2, 7.28], 0.1, 0);

  for (let i = 1; i < 7; i++)
    west.block(
      [l + pane * i - 0.05, l + pane * i + 0.05],
      [foot, top],
      0.24,
      0,
      "upright"
    );

  b.use(0xb8b8b8, 0x505050);

  for (let i = 0; i < 7; i++)
    west.block(
      [l + pane * i + 0.18, l + pane * (i + 1) - 0.12],
      [7.95, top],
      0.05,
      0.03,
      "hung"
    );
}

/** The grey box of theatres that hangs over the street, open at its north end. */
function box(b: ModelBuilder, glass: PaneBuilder) {
  const street = new Elevation(b, ...STREET);
  const north = new Elevation(b, [-40.6, 19.8], STREET[0]);
  const out = 0.55;
  const all: Span = [-1.7, street.length];
  const [foot, top] = [9.05, 14.4];

  const slot: Opening = { u: [23.95, 29.05], y: [9.5, 13.6] };

  b.use(0x7c7c7c);
  lapped(street, [all[0] + 0.3, all[1]], [foot, top], [slot], {
    every: 0.41,
    v: out,
    lap: 0.03,
  });
  b.use(METAL);
  street.block(
    [all[0], all[0] + 0.3],
    [foot - 0.05, top + 0.05],
    out + 0.06,
    0.1
  );
  street.block([all[1] - 0.12, all[1]], [foot, top], out + 0.05, 0);

  // Its underside, its top, and the back of the wall that runs on past it.
  b.use(0x5e5e5e);
  street.block(all, [foot - 0.05, foot], out, -0.1);
  b.use(METAL);
  street.block(all, [top, top + 0.06], out + 0.04, -0.4);
  street.face(
    [
      [all[0], foot, 0.1],
      [0, foot, 0.1],
      [0, top, 0.1],
      [all[0], top, 0.1],
    ],
    [0, 0, -1]
  );
  north.block([0, north.length + 0.1], [13.95, 14.42], 1.7, 0);

  // The louvres back under its roof.
  b.use(DARK);
  north.block([1, 15.2], [10.7, 13.4], 0.03, 0);
  b.use(METAL);

  for (let i = 0; i < 10; i++)
    north.moulding(
      [1, 15.2],
      [
        [0.04, 10.75 + i * 0.26],
        [0.13, 10.75 + i * 0.26],
        [0.05, 10.9 + i * 0.26],
      ],
      false
    );

  street.glaze(glass, slot, {
    v: out - 0.02,
    across: 4,
    rise: 1.37,
    lit: 1,
    glow: 0x70,
  });
  b.use(STEEL);
  frame(street, slot, out + 0.1, 0.12);
}

/** Round columns where the block has square ones, along the street. */
function colonnade(b: ModelBuilder) {
  b.sides = 12;
  b.use(CONCRETE);

  for (const [wall, list, head] of [
    [CORNER, [7.6], 3.5],
    [STREET, [1.2, 8.25, 15.45, 22.7, 29.9, 37.1, 44.35], 4.2],
    [BEYOND, [5.4, 12.6], 3.5],
  ] as const) {
    const e = new Elevation(b, ...wall);

    for (const u of list) {
      const [x, z] = e.place(u, -0.28);

      b.cylinder([x, -1.8, z], [x, head, z], 0.6);
    }
  }

  b.sides = 8;
  b.use(0x808080, 0xc0c0c0);

  // A lamp on each, that shines up and down it.
  for (const u of [1.2, 8.25, 15.45, 22.7, 29.9, 37.1, 44.35])
    new Elevation(b, ...STREET).block(
      [u - 0.1, u + 0.1],
      [2.1, 2.45],
      0.42,
      0.25
    );
}

interface End {
  wall: [Place, Place];
  y: Span;
  stripes: Span[];
  panel: Span;
  holes: Opening[];
}

/** A ward's end: white and grey stripes, and dark green glass beside them. */
function end(b: ModelBuilder, { wall, y, stripes, panel, holes }: End) {
  const e = new Elevation(b, ...wall);
  const n = Math.round((y[1] - y[0]) / 1.04);
  const step = (y[1] - y[0]) / n;

  const sheet = ([l, r]: Span, [low, high]: Span, v: number) =>
    e.face(
      [
        [l, low, v],
        [r, low, v],
        [r, high, v],
        [l, high, v],
      ],
      [0, 0, 1]
    );

  for (const stripe of stripes) {
    b.use(STRIPE);
    sheet(stripe, y, 0.03);
    b.use(WHITE);

    for (let i = 0; i < n; i++)
      sheet(stripe, [y[0] + i * step, y[0] + (i + 0.58) * step], 0.05);
  }

  b.use(PANEL);
  e.skin(panel, y, 0.035, holes);
  b.use(RULE);
  rules(e, panel, y, holes, 0.045, [1.3, 1.04]);

  // The metal that wraps round it.
  b.use(METAL);
  e.block([0, 0.16], [y[0], y[1] + 0.05], 0.3, 0);
  e.block([e.length - 0.16, e.length], [y[0], y[1] + 0.05], 0.3, 0);
  e.block([0, e.length], [y[1] - 0.12, y[1] + 0.05], 0.32, -0.05);
}

const ENDS: End[] = [
  {
    wall: [
      [-37, -24.4],
      [-33.8, -9.1],
    ],
    y: [10.35, 27.2],
    stripes: [[8.2, 15.5]],
    panel: [0.1, 8.2],
    holes: windows(
      [38.04, 47.55],
      [22.2, 26.4, 30.6, 34.8].map((y) => [
        [
          [39.3, 41.2],
          [42.7, 44.8],
        ],
        [y, y + 2.4],
      ])
    ),
  },
  {
    wall: [
      [-25.3, 31.8],
      [-22.2, 47],
    ],
    y: [14.7, 27.2],
    stripes: [[0.1, 7.6]],
    panel: [7.6, 15.4],
    holes: windows(
      [95.45, 47.55],
      [21.3, 25.5, 29.8].map((y) => [
        [
          [104.4, 106.4],
          [107.4, 110.1],
        ],
        [y, y + 2.7],
      ])
    ),
  },
  {
    wall: [
      [2.35, -55.1],
      [-20, -50.35],
    ],
    y: [15, 27.2],
    stripes: [
      [0.1, 7.9],
      [18, 22.7],
    ],
    panel: [7.9, 18],
    holes: windows(
      [52.95, 40.56],
      [15.2, 19.4].map((y) => [
        [
          [62.2, 64.3],
          [64.5, 66.6],
          [68.7, 70.7],
        ],
        [y, y + 2.5],
      ])
    ),
  },
  {
    wall: [
      [31.3, -22.7],
      [28.2, -37.9],
    ],
    y: [15, 27.05],
    stripes: [[0.1, 7.3]],
    panel: [7.3, 15.4],
    holes: windows(
      [103.8, 40.56],
      [
        [[[112.6, 114.5]], [15.3, 17.6]],
        [[[112.6, 114.5]], [19.5, 21.8]],
        [[[112.6, 114.5]], [23.8, 25.5]],
        [[[114.8, 118.2]], [14.8, 17.5]],
        [[[114.8, 118.2]], [18.9, 22]],
        [[[114.8, 118.2]], [24.7, 25.5]],
      ]
    ),
  },
  {
    wall: [
      [43.1, 33.5],
      [39.9, 18.2],
    ],
    y: [15, 27.05],
    stripes: [[8, 15.5]],
    panel: [0.1, 8],
    holes: windows(
      [46.4, 40.56],
      [
        [[[47.3, 50.8]], [14.6, 17.9]],
        [[[47.3, 50.8]], [18.8, 21.8]],
        [[[47.3, 50.8]], [24.8, 25.5]],
        [[[51.5, 53]], [15.3, 17.7]],
        [[[51.5, 53]], [19.5, 21.9]],
        [[[51.5, 53]], [23.8, 25.5]],
      ]
    ),
  },
  {
    wall: [
      [4.1, 64.3],
      [26.3, 59.5],
    ],
    y: [14.95, 27.2],
    stripes: [
      [0.1, 5.1],
      [16, 22.6],
    ],
    panel: [5.1, 16],
    holes: windows(
      [50.4, 40.56],
      [
        [
          [
            [55.6, 57.4],
            [59.7, 61.6],
            [61.8, 63.9],
          ],
          [15.2, 17.6],
        ],
        [
          [
            [55.6, 57.4],
            [59.7, 61.6],
            [61.8, 63.9],
          ],
          [19.4, 21.2],
        ],
      ]
    ),
  },
];

/** The lifts' glass corner, that stands over the way in. */
function tower(b: ModelBuilder, glass: PaneBuilder) {
  const north = new Elevation(b, [-9.3, -0.7], [-23.6, 2.3]);
  const west = new Elevation(b, [-23.6, 2.3], [-21.9, 10.5]);
  const y: Span = [10.3, 32.45];

  const sides: [Elevation, Span, Opening[], across: number][] = [
    [
      north,
      [7, north.length + 0.03],
      [
        { u: [8.2, 13.6], y: [29.3, 31.6] },
        { u: [7.2, 13.5], y: [20.9, 24.9] },
        { u: [7.2, 13.5], y: [16.7, 20.7] },
        { u: [7.2, 13.5], y: [12.5, 16.5] },
      ],
      5,
    ],
    [
      west,
      [-0.03, 3.85],
      [
        { u: [0.9, 3.55], y: [29.3, 31.6] },
        { u: [0.9, 3.55], y: [22, 24.8] },
        { u: [0.9, 3.55], y: [17.9, 20.6] },
        { u: [0.9, 3.55], y: [13.8, 16.5] },
        { u: [0.9, 3.55], y: [11, 12.4] },
      ],
      2,
    ],
  ];

  for (const [e, along, holes, across] of sides) {
    b.use(PANEL);
    e.skin(along, y, 0.05, holes);
    b.use(RULE);
    rules(e, along, y, holes, 0.06, [1.28, 1.02]);

    holes.forEach((hole, i) => {
      e.glaze(glass, hole, {
        v: 0.06,
        across: i === 0 ? 3 : across,
        rise: (hole.y[1] - hole.y[0]) / (i === 0 ? 4 : 3),
        lit: i === 0 ? 0 : 0.9,
        glow: 0x88,
      });
    });
  }

  // Its white edge against the sky.
  b.use(WHITE);
  north.block([0, north.length + 0.1], [32.4, 32.6], 0.1, -0.2);
  west.block([-0.1, west.length], [32.4, 32.6], 0.1, -0.2);
}

/** Letters laid out flat on a roof, by where along and up a page they are. */
class OnRoof extends ModelBuilder {
  constructor(
    private readonly onto: ModelBuilder,
    private readonly spot: (along: number, up: number) => Vec
  ) {
    super();
  }

  override slab([p, q, r, s]: Vec[]) {
    const [k, l, m, n] = [p, q, r, s].map(([x, y]) => this.spot(x, y));

    this.onto.quad([k[0], k[1] - 5, k[2]], k, l, m, n);
  }
}

/** The helipad over the north wards: its deck, its marks and its net. */
function helipad(b: ModelBuilder) {
  const corners: Place[] = [
    [-20.2, -42.4],
    [5.4, -47.9],
    [11.7, -18.9],
    [-13.9, -13.3],
  ];

  const y = 32.05;
  const turn = Math.atan2(29, 6.3);

  // Along its own long side, going south, and across that to the west.
  const [sx, sz] = [Math.cos(turn), Math.sin(turn)];
  const middle: Place = [-5.4, -33];

  const spot = (east: number, north: number, up: number): Vec => [
    middle[0] + sz * east - sx * north,
    up,
    middle[1] - sx * east - sz * north,
  ];

  const patch = (
    [l, r]: Span,
    [low, high]: Span,
    up: number,
    at = [0, 0] as const
  ) =>
    b.quad(
      [middle[0], 0, middle[1]],
      spot(at[0] + l, at[1] + low, up),
      spot(at[0] + r, at[1] + low, up),
      spot(at[0] + r, at[1] + high, up),
      spot(at[0] + l, at[1] + high, up)
    );

  b.use(0x5c5c5c);
  b.polygon(
    [middle[0], 0, middle[1]],
    corners.map(([x, z]): Vec => [x, y, z])
  );
  b.use(0xc8c8c8);
  patch([-1.6, 1.6], [-4.7, 4.7], y + 0.02);
  patch([-4.7, -1.6], [-1.6, 1.6], y + 0.02);
  patch([1.6, 4.7], [-1.6, 1.6], y + 0.02);
  b.use(0x5c5c5c);
  patch([-1.1, -0.7], [-1.5, 1.5], y + 0.04);
  patch([0.7, 1.1], [-1.5, 1.5], y + 0.04);
  patch([-0.7, 0.7], [-0.2, 0.2], y + 0.04);

  // Its name reads from the east, along that edge.
  b.use(0xc8c8c8);
  sign(
    new OnRoof(b, (along, up) => spot(8.6 - up, along, y + 0.02)),
    "NZWH NORTH",
    [-6.5, 0, 0],
    [1, 0],
    { size: 1.6, weight: 0.2, depth: 0.1 }
  );
  sign(
    new OnRoof(b, (along, up) => spot(8.6 - up, along, y + 0.02)),
    "10",
    [-11.5, 0, 0],
    [1, 0],
    { size: 1.6, weight: 0.2, depth: 0.1 }
  );

  // The net round it, out on its brackets, and its edge.
  corners.forEach((p, i) => {
    const e = new Elevation(b, corners[(i + 1) % 4], p);

    b.use(STEEL);
    e.block([-0.1, e.length + 0.1], [31.3, 32.1], 0.1, -0.05);
    b.use(METAL);

    for (const out of [0.6, 1.15, 1.65])
      e.block([-out, e.length + out], [32.02, 32.08], out + 0.05, out);

    const n = Math.round(e.length / 4);

    for (let k = 0; k <= n; k++) {
      const u = (e.length * k) / n;

      e.block([u - 0.04, u + 0.04], [31.9, 32.02], 1.7, 0.1, "hung");
    }
  });
}

/** Three stone arches kept from an older building, free of the glass behind. */
function arches(b: ModelBuilder) {
  const [from, to]: [Place, Place] = [
    [54.02, -10.1],
    [60.02, -19.3],
  ];

  const front = new Elevation(b, from, to);
  const thick = 0.45;

  const back = new Elevation(
    b,
    front.place(front.length, -thick),
    front.place(0, -thick)
  );

  const all: Span = [0, front.length];
  const up: Span = [-1.2, 8.1];

  const openings: Opening[] = [
    [0.186, 0.344],
    [0.444, 0.6],
    [0.697, 0.857],
  ].map(([l, r]) => ({
    u: [l * front.length, r * front.length],
    y: [1.6, 5.3],
    rise: 0.8,
  }));

  b.use(STONE);
  front.skin(all, up, 0, openings, -thick);
  back.skin(
    all,
    up,
    0,
    openings.map(({ u: [l, r], ...rest }) => ({
      ...rest,
      u: [front.length - r, front.length - l],
    })),
    -0.02
  );

  for (const e of [front, back]) {
    e.block(all, [5.7, 5.95], 0.3, 0);
    e.block(all, [8.1, 8.25], 0.08, -thick / 2);
  }

  for (const [u, side] of [
    [0, -1],
    [front.length, 1],
  ])
    front.face(
      [
        [u, up[0], 0],
        [u, up[1], 0],
        [u, up[1], -thick],
        [u, up[0], -thick],
      ],
      [side, 0, 0]
    );

  // Buttresses that lean back over the ledge, between the arches.
  for (const share of [0.11, 0.365, 0.632, 0.895]) {
    const u = share * front.length;

    front.moulding(
      [u - 0.42, u + 0.42],
      [
        [0, 5.95],
        [0.5, 5.95],
        [0.42, 6.6],
        [0.12, 8.1],
        [0, 8.1],
      ]
    );
  }

  b.use(0xb8b8b8);

  for (const opening of openings) {
    front.surround(opening, 0.2, 0.08);

    for (const u of opening.u)
      front.block([u - 0.28, u + 0.28], [3.98, 4.16], 0.12, 0);
  }
}

export const hospital: Civic = {
  id: "hospital",
  name: "Wellington Regional Hospital",
  osm: 1155346744,
  site: [1748956.8, 5425432.8, 19.4],
  gone: [
    // The slab that's there for the stone arches.
    {
      outline: [
        [53.2, -10.3],
        [54.1, -9.6],
        [60.5, -19.4],
        [59.6, -20],
      ],
      high: 8.6,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    terracotta(b, glass);
    canopy(b);
    entrance(b, glass);
    box(b, glass);
    colonnade(b);

    for (const one of ENDS) end(b, one);

    tower(b, glass);
    helipad(b);
    arches(b);

    return { solid: b.build(), glass: glass.build() };
  },
};
