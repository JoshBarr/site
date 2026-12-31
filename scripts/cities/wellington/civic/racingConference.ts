import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { course, moved, sashes, shops } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, bar, patch, sheet } from "./officeFronts";
import type { Place } from "./plan";
import { type Look, PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Racing Conference Building on the corner of Victoria and Wakefield
// Streets, of 1961, by the Structon Group: white piers and cream panels on two
// streets, and between them a rounded corner of deep balconies, each with two
// horseshoes in its railings. It's on the council's block, whose street walls
// and verandah are left out so that the balconies can go in.
//
// The corner and the panels are off the Structon Group's own photo and one on a
// blog about the city's buildings (about 2010). The bays, the storeys, the
// verandah that goes up and down in waves, the windows on the other two sides
// and the penthouse of 1974 are off the council's photos from the air of 2022.
// Guessed: how deep the balconies and windows are, and the shops and the
// corner café, which are plain as nobody could be sure who's in them now.

const WHITE = 0x9e9e9e;
const CREAM = 0x909090;
const FRAME = 0x5c5c5c;
const FLARE = 0x747474;
const PEBBLE = 0x5e5e5e;
const SOFFIT = 0x868686;
const RAIL = 0x8c8c8c;
const DARK = 0x424242;
const PANES: Look = { tone: 0.04, day: 0.62, night: 0.12, mesh: 0 };

/** The street walls: Wakefield Street's one bay, and Victoria Street's five. */
const NORTH: readonly [Place, Place] = [
  [12, -6.6],
  [9.1, -11.6],
];

const WEST: readonly [Place, Place] = [
  [3, -12.5],
  [-8.6, 13.6],
];

const PIERS = [1.02, 6.46, 11.9, 17.34, 22.78, 28.22];
const HALF = 0.23;

/** From one floor's window heads to the sills above: panels, lowest first. */
const PANELS: Span[] = [
  [4.55, 5.25],
  [6.95, 8.5],
  [10.3, 11.7],
  [13.55, 15],
  [16.85, 18.3],
];

const EAVES = 20.35;
const ROOF = 20.5;

/** Where the balconies' walls are, in from the building's line. */
const [SIDE, DEEP] = [0.42, 1.75];

/** The corner's facets, and the ones in the middle with railings. */
const FACETS = 12;
const OPEN: Span = [4, 8];

/** Round the corner from one street's last pier to the other's. */
function corner(from: Elevation, to: Elevation): Place[] {
  const [p, s] = [from.place(6.03, 0), to.place(0.79, 0)];
  const [q, r] = [from.place(8.53, 0), to.place(-1.71, 0)];

  return Array.from({ length: FACETS + 1 }, (_, i): Place => {
    const t = i / FACETS;

    const [a, b, c, d] = [
      (1 - t) ** 3,
      3 * t * (1 - t) ** 2,
      3 * t * t * (1 - t),
      t ** 3,
    ];

    return [
      a * p[0] + b * q[0] + c * r[0] + d * s[0],
      a * p[1] + b * q[1] + c * r[1] + d * s[1],
    ];
  });
}

/** A straight wall: its piers, panels, and windows in threes. */
function bays(e: Elevation, glass: PaneBuilder, piers: number[]) {
  const { b } = e;

  for (let i = 1; i < piers.length; i++) {
    const span: Span = [piers[i - 1] + HALF, piers[i] - HALF];
    const third = (span[1] - span[0]) / 3;

    PANELS.forEach(([low, high], k) => {
      const top = PANELS[k + 1]?.[0] ?? EAVES;

      // The panel stands in a grey frame, with a ledge along its top.
      b.use(FRAME);
      bar(e, span, [low, high], 0, -0.45);
      b.use(CREAM);
      patch(e, [span[0] + 0.07, span[1] - 0.07], [low + 0.1, high - 0.2], 0.02);
      b.use(WHITE);
      bar(e, span, [high - 0.09, high + 0.02], 0.09, -0.45);

      for (let n = 0; n < 3; n++)
        e.glaze(
          glass,
          {
            u: [span[0] + n * third, span[0] + (n + 1) * third],
            y: [high, top],
          },
          {
            v: -0.38,
            across: 1,
            lit: 0.34,
            glow: 0x88,
            seed: i * 31 + k * 7 + n * 3 + e.length,
            look: PANES,
          }
        );

      b.use(WHITE);

      for (let n = 1; n < 3; n++)
        e.block(
          around(span[0] + n * third, 0.06),
          [high, top],
          -0.2,
          -0.38,
          "upright"
        );

      patch(e, span, around(high + 0.42, 0.035), -0.34);

      for (let n = 0; n < 3; n++)
        patch(
          e,
          around(span[0] + (n + 0.34) * third, 0.025),
          [high + 0.42, top],
          -0.345
        );

      b.use(FRAME);
      patch(e, span, [top - 0.32, top], -0.33);
    });
  }

  b.use(WHITE);

  for (const u of piers)
    e.block(around(u, HALF), [3.4, EAVES], 0.13, -0.45, "upright");
}

/** Four square frames of a balcony, two horseshoes back to back in each. */
function railings(b: ModelBuilder, line: readonly Place[], foot: number) {
  for (let i = 1; i < line.length; i++) {
    const e = new Elevation(b, line[i - 1], line[i]);
    const middle = e.length / 2;
    const [low, high] = [foot + 0.1, foot + 1];
    const half = middle - 0.09;
    b.use(RAIL);

    for (const side of [-1, 1])
      patch(e, around(middle + side * (half - 0.04), 0.04), [low, high], 0.02);

    for (const y of [low + 0.04, high - 0.04])
      patch(e, around(middle, half), around(y, 0.04), 0.02);

    b.use(0xb0b0b0);
    const at = (low + high) / 2;

    for (const side of [-1, 1]) {
      const shoe = [-1, -0.35, 0.35, 1].map((t): Span => [
        middle + side * (0.05 + 0.13 * Math.abs(t) ** 2),
        at + t * 0.17,
      ]);

      for (let k = 1; k < shoe.length; k++) {
        const [p, q] = [shoe[k - 1], shoe[k]];
        sheet(e, [p, q, [q[0] + 0.045, q[1]], [p[0] + 0.045, p[1]]], 0.02);
      }
    }

    b.use(DARK);
    e.block([0, e.length], [high + 0.05, high + 0.1], 0.03, -0.03);

    for (const y of [low - 0.04])
      e.block([0, e.length], [y - 0.02, y + 0.02], 0.02, -0.02);
  }
}

/** The rounded corner, a balcony to each floor. */
function balconies(b: ModelBuilder, glass: PaneBuilder, line: Place[]) {
  const [from, to] = OPEN;
  const sides = [line.slice(0, from + 1), line.slice(to)];
  const middle = line.slice(from, to + 1);
  const plain = { caps: false };

  PANELS.forEach(([low, high], k) => {
    const top = PANELS[k + 1]?.[0] ?? EAVES;
    const first = k === 0;

    for (const side of sides) {
      // Panels to match the straight walls', and rough walls set back behind.
      b.use(FRAME);
      course(
        b,
        side,
        [
          [-SIDE, low],
          [0.02, low],
          [0.02, high],
          [-SIDE, high],
        ],
        { back: -SIDE }
      );
      b.use(CREAM);
      course(
        b,
        side,
        [
          [0.04, low + 0.1],
          [0.04, high - 0.2],
        ],
        plain
      );
      b.use(WHITE);
      course(
        b,
        side,
        [
          [0.1, high - 0.09],
          [0.1, high + 0.02],
          [-SIDE, high + 0.02],
        ],
        plain
      );
      b.use(PEBBLE);
      course(
        b,
        side,
        [
          [-SIDE, high],
          [-SIDE, top],
        ],
        plain
      );
    }

    // The balcony's own slab, or on the first floor a panel under its glass.
    const floor = first ? high : low + 0.48;
    b.use(SOFFIT);
    course(
      b,
      middle,
      [
        [-DEEP, low],
        [0.03, low],
      ],
      plain
    );
    b.use(first ? CREAM : WHITE);
    course(
      b,
      middle,
      [
        [0.03, low],
        [0.03, floor],
        [-DEEP, floor],
      ],
      plain
    );

    const back = first ? SIDE + 0.12 : DEEP;
    const inner = moved(line, -back).slice(from, to + 1);

    for (let i = 1; i < inner.length; i++) {
      const e = new Elevation(b, inner[i - 1], inner[i]);

      const hole: Opening = {
        u: [0, e.length],
        y: [floor + (first ? 0 : 0.05), top],
      };

      e.glaze(glass, hole, {
        v: 0.06,
        across: 1,
        lit: 0.5,
        glow: 0x80,
        seed: k * 41 + 7,
        look: PANES,
      });
      b.use(first ? WHITE : FRAME);
      patch(e, around(0.03, 0.035), hole.y, 0.09);
      patch(e, [0, e.length], [top - 0.5, top - 0.43], 0.09);
    }

    if (first) return;

    // The walls either side, in to the doors.
    const [outer, far] = [-SIDE, -DEEP].map((v) => moved(line, v));

    for (const [i, on] of [
      [from, to],
      [to, from],
    ]) {
      b.use(PEBBLE);
      b.polygon(
        [
          (outer[i][0] * 3 - outer[on][0]) / 2,
          floor,
          (outer[i][1] * 3 - outer[on][1]) / 2,
        ],
        [
          [outer[i][0], floor, outer[i][1]],
          [far[i][0], floor, far[i][1]],
          [far[i][0], top, far[i][1]],
          [outer[i][0], top, outer[i][1]],
        ]
      );
    }

    railings(b, middle, floor);
  });

  // The ceiling of the top one, and a round lamp on each.
  b.use(SOFFIT);
  course(
    b,
    line,
    [
      [-DEEP, EAVES],
      [0, EAVES],
    ],
    plain
  );
  const lamp = moved(line, -0.9)[FACETS / 2];
  b.use(0x808080, 0xc0c0c0);

  for (const y of [...PANELS.slice(1).map(([low]) => low), EAVES])
    b.box(
      [lamp[0] - 0.11, y - 0.09, lamp[1] - 0.11],
      [lamp[0] + 0.11, y - 0.005, lamp[1] + 0.11]
    );
}

/** The parapet, which curls out over all three walls. */
function crown(b: ModelBuilder, line: Place[]) {
  b.use(WHITE);
  course(b, line, [
    [-0.45, EAVES],
    [0.14, EAVES],
    [0.14, 20.72],
    [0.04, 20.72],
  ]);
  b.use(FLARE);
  course(
    b,
    line,
    [
      [0.04, 20.72],
      [0.09, 21.1],
      [0.22, 21.46],
      [0.44, 21.74],
      [0.62, 21.84],
    ],
    { back: -0.35 }
  );
  b.use(WHITE);
  course(
    b,
    line,
    [
      [0.62, 21.84],
      [0.64, 21.98],
      [-0.35, 22],
      [-0.35, ROOF],
    ],
    { back: -0.35 }
  );

  // The roof behind it, where the council's went with its parapet.
  b.use(0x6a6a6a);
  course(
    b,
    line,
    [
      [-0.3, ROOF + 0.02],
      [-1.5, ROOF + 0.02],
    ],
    { caps: false }
  );
}

/** How high the verandah's wave is along Victoria Street: a hump to each bay. */
const wave = (u: number) =>
  u < PIERS[0] || u > PIERS[5]
    ? 0
    : 0.58 * Math.sin((Math.PI * (u - PIERS[0])) / (PIERS[1] - PIERS[0])) ** 2;

/** The verandah, from its narrow end round the corner and off in waves. */
function verandah(
  b: ModelBuilder,
  north: Elevation,
  west: Elevation,
  round: Place[]
) {
  const edge = moved(round, 2.25);

  const stations: { inner: Place; outer: Place; up: number }[] = [
    { inner: north.place(0, 0), outer: north.place(0, 0.1), up: 0 },
    { inner: north.place(2.45, 0), outer: north.place(2.45, 1.8), up: 0 },
    { inner: north.place(4.3, 0), outer: north.place(4.3, 2.1), up: 0 },
    ...round.map((inner, i) => ({ inner, outer: edge[i], up: 0 })),
  ];

  for (let i = 0; i <= 40; i++) {
    const u = PIERS[0] + (i * (PIERS[5] - PIERS[0])) / 40;
    stations.push({
      inner: west.place(u, 0),
      outer: west.place(u, 2.25),
      up: wave(u),
    });
  }

  stations.push({
    inner: west.place(28.6, 0),
    outer: west.place(28.6, 2.2),
    up: 0,
  });

  for (let i = 1; i < stations.length; i++) {
    const [p, q] = [stations[i - 1], stations[i]];

    const middle: Place = [
      (p.inner[0] + q.inner[0]) / 2,
      (p.inner[1] + q.inner[1]) / 2,
    ];

    const across = (y: number, up: number, tone: number) => {
      b.use(tone);
      b.quad(
        [middle[0], y + p.up - up * 5, middle[1]],
        [p.inner[0], y + p.up, p.inner[1]],
        [q.inner[0], y + q.up, q.inner[1]],
        [q.outer[0], y + q.up, q.outer[1]],
        [p.outer[0], y + p.up, p.outer[1]]
      );
    };

    const along = ([low, high]: Span, out: number, tone: number) => {
      const [m, n] = [p, q].map(({ inner, outer }): Place => [
        outer[0] + (outer[0] - inner[0]) * out,
        outer[1] + (outer[1] - inner[1]) * out,
      ]);

      b.use(tone);
      b.quad(
        [middle[0], (low + high) / 2 + p.up, middle[1]],
        [m[0], low + p.up, m[1]],
        [n[0], low + q.up, n[1]],
        [n[0], high + q.up, n[1]],
        [m[0], high + p.up, m[1]]
      );
    };

    across(4.44, 1, 0x646464);
    across(4, -1, 0x9a9a9a);
    along([3.98, 4.46], 0, DARK);
    along([4.38, 4.47], 0.005, 0xa8a8a8);
  }

  // It goes on level past the building, over the shop next door.
  b.use(DARK);
  west.block([28.6, 34.2], [4.05, 4.6], 1.9, -0.26);

  // Lamps under it.
  b.use(0x808080, 0xffffff);

  for (let i = 1; i < PIERS.length; i++) {
    const u = (PIERS[i - 1] + PIERS[i]) / 2;
    const y = 4 + wave(u);

    west.block(around(u, 0.25), [y - 0.05, y - 0.005], 1.2, 1.05);
  }
}

function street(
  b: ModelBuilder,
  glass: PaneBuilder,
  north: Elevation,
  west: Elevation,
  round: Place[]
) {
  shops(
    west,
    glass,
    PIERS.slice(1).map((r, i) => ({
      span: [PIERS[i] + 0.4, r - 0.4],
      door: around(PIERS[i] + (i % 2 ? 1.4 : 3.9), 0.6),
      over: 4,
      seed: 71 + i * 3,
    })),
    {
      foot: (u) => -0.2 + u * 0.018,
      top: 3.4,
      v: -0.1,
      tone: 0x6a6a6a,
      frame: 0x9a9a9a,
      riser: 0.35,
    }
  );
  shops(north, glass, [{ span: [0.7, 5.4], seed: 97 }], {
    foot: () => -0.35,
    top: 3.4,
    v: -0.1,
    tone: 0x6a6a6a,
    frame: 0x9a9a9a,
    riser: 0.45,
  });
  b.use(0x6a6a6a);
  patch(west, [0, west.length], [3.7, 4.6], -0.1);
  patch(north, [0, north.length + 0.3], [3.7, 4.6], -0.1);

  // The corner café's glass goes round with the building.
  const line = moved(round, -0.25);

  for (let i = 1; i < line.length; i++) {
    const e = new Elevation(b, line[i - 1], line[i]);
    b.use(0x6a6a6a);
    patch(e, [0, e.length], [-0.8, 0.25], 0);
    patch(e, [0, e.length], [3.4, 4.6], 0);
    e.glaze(
      glass,
      { u: [0, e.length], y: [0.25, 3.4] },
      { v: 0, across: 1, lit: 1, glow: 0x78, look: PANES }
    );
    b.use(0x9a9a9a);
    patch(e, around(0, 0.035), [0.25, 3.4], 0.03);
    patch(e, [0, e.length], around(2.75, 0.03), 0.03);
    patch(e, [0, e.length], [0.22, 0.3], 0.03);
  }
}

/** The windows of the two plain sides, and what's on the roof. */
function others(b: ModelBuilder, glass: PaneBuilder) {
  const south = new Elevation(b, [-8.7, 13.6], [1, 18]);
  const east = new Elevation(b, [1, 18], [12, -6.6]);

  const window = (e: Elevation, u: Span, y: Span) => {
    sashes(
      e,
      glass,
      { u, y },
      {
        v: 0.08,
        paint: DARK,
        meet: 0,
        grid: [3, y[1] - y[0] > 1 ? 4 : 1],
        frame: 0.05,
        lit: 0.3,
      }
    );
    b.use(WHITE);
    e.block([u[0] - 0.08, u[1] + 0.08], [y[0] - 0.1, y[0]], 0.13);
  };

  for (const u of [
    [2.72, 4.36],
    [6.72, 8.36],
  ] as const)
    for (const y of [
      [18.5, 20.25],
      [15.2, 17],
      [11.9, 13.7],
      [9.15, 10.45],
    ] as const)
      window(south, u, y);

  for (const [u, levels] of [
    [
      [2.55, 4.1],
      [
        [18.2, 19.95],
        [15, 16.75],
        [12.95, 13.45],
      ],
    ],
    [
      [11.9, 13.4],
      [
        [22.4, 23.7],
        [18.7, 20],
        [15.4, 16.7],
        [12.95, 13.45],
      ],
    ],
    [[17.9, 19.4], [[15.1, 16.8]]],
    [
      [20.2, 21.7],
      [
        [18.3, 20.1],
        [15.1, 16.8],
        [12.95, 13.45],
      ],
    ],
  ] as const)
    for (const y of levels) window(east, u, y);

  // The penthouse, in ribbed metal with narrow dark windows.
  const house = new Elevation(b, [4.8, -10.9], [-5.4, 12.1]);
  b.use(0x747474);
  patch(house, [0, house.length], [ROOF, 23.88], 0.03);
  b.use(0x5e5e5e);
  house.row([3.9, house.length], [22, 23.8], 0.04, 0.42, 0.06);
  b.use(DARK, 0x101010);

  for (const l of [3.25, 7.45, 8.65, 12.95, 14.15, 18.35, 19.65, 23.85])
    patch(house, [l, l + 0.58], [22, 23.78], 0.06);

  house.glaze(
    glass,
    { u: [0.15, 2.95], y: [ROOF + 0.3, 23.7] },
    { v: 0.11, across: 4, lit: 1, glow: 0x60, look: PANES }
  );
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const north = new Elevation(b, ...NORTH);
  const west = new Elevation(b, ...WEST);
  const round = corner(north, west);

  bays(north, glass, [0.23, 5.8]);
  bays(west, glass, PIERS);
  balconies(b, glass, round);
  crown(b, [NORTH[0], ...round, WEST[1]]);
  verandah(b, north, west, round);
  street(b, glass, north, west, round);
  others(b, glass);

  // The street walls' far ends, in to the council's.
  b.use(WHITE);

  for (const [e, u, side] of [
    [north, 0, -1],
    [west, west.length, 1],
  ] as const)
    e.face(
      [
        [u, -1, -0.9],
        [u, -1, 0.1],
        [u, EAVES, 0.1],
        [u, EAVES, -0.9],
      ],
      [side, 0, 0]
    );

  return { solid: b.build(), glass: glass.build() };
}

export const racingConference: Civic = {
  id: "racing-conference",
  name: "Racing Conference Building",
  osm: 256790051,
  site: [1748729.9, 5427609, 1.8],
  gone: [
    // The street walls with their parapet, along each street and at the corner.
    {
      outline: [
        [3.7, -11.9],
        [2.6, -13],
        [-9.1, 13.5],
        [-7.7, 13.9],
      ],
      high: 22.1,
    },
    {
      outline: [
        [12.6, -6.3],
        [12.7, -9.6],
        [11, -13.8],
        [7.5, -16],
        [4.6, -16],
        [2.5, -15.3],
        [0.5, -13.2],
        [3.4, -11.9],
        [5.8, -12.7],
        [7.3, -12.1],
        [8.2, -11.1],
        [10.9, -6.4],
      ],
      high: 22.1,
    },
    // The verandah, which is flat in the survey, and the wall under it.
    {
      outline: [
        [5.6, -15.8],
        [2.1, -17.2],
        [-13.5, 18],
        [-11.05, 19.1],
        [-8.9, 13.6],
        [-7.6, 13.4],
      ],
      high: 5,
    },
  ],
  create,
};
