import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Dominion Observatory in the Botanic Garden (John Campbell, 1907): one
// floor of red brick with white quoins, bands and a deep white parapet, and an
// eight-sided room in its middle with a slate roof and a weathervane.
//
// The front is off Maksym Kozlenko's photo of it (2022) and Michael Coghlan's
// (2016) on Wikimedia Commons; the other sides, and where every window is, off
// the council's own photos of 2022. Its outline and heights are the council's,
// but for the taller parapet round the transit room, which that lacks.
//
// The slab on its lawn is there too, as the council's block has it standing far
// too high: its outline is that block's, and how high it is is off both photos.
//
// Guessed: the carving over the door and the slit window beyond its shape, and
// which windows are lit after dark, and the slab's side by the car park.

const WHITE = 0xe2e2e2;
const PLINTH = 0xcccccc;
const SASH = 0x484848;
const SLATE = 0x646464;
const COURSE = 0x565656;
const LEAD = 0x909090;
const IRON = 0x4a4a4a;
const DOOR = 0x505050;
const LETTER = 0x3e3e3e;

/** How far the white stands out from the block's walls, which are the brick. */
const STONE = 0.1;

// Heights, the same all round.
const GROUND = -1.4;
const SILL_LINE = 1.27;
const BAND: Span = [2.72, 3];
const FRIEZE = 3.5;
const LEDGE = 3.88;
const PARAPET = 4.54;

interface Window extends Opening {
  /** With a sill and quoins round it, or a plain slit's thin frame. */
  small?: boolean;
}

interface Wall {
  from: Place;
  to: Place;
  windows?: Window[];
  door?: Span;
  /** Whether each end's a corner that sticks out, with quoins. */
  corners?: [boolean, boolean];
  top?: number;
}

const window = (l: number, r: number, low: number, high: number): Window => ({
  u: [l, r],
  y: [low, high],
});

const slit = (l: number, r: number, low: number, high: number): Window => ({
  ...window(l, r, low, high),
  small: true,
});

/** All of its walls, going round from the front as you face them. */
const FRONT: Wall = {
  from: [-11.82, 6.46],
  to: [-1.42, 4.34],
  windows: [
    window(1.14, 1.92, 1.92, 3.36),
    window(3, 3.8, 1.92, 3.36),
    window(4.86, 5.66, 1.92, 3.36),
    window(6.7, 7.5, 1.92, 3.36),
  ],
  door: [8.56, 9.44],
  corners: [true, false],
};

const WALLS: Wall[] = [
  {
    from: [-1.4, 4.17],
    to: [2.54, 4.23],
    windows: [window(1.5, 1.98, 2.02, 3.4)],
    corners: [false, true],
  },
  { from: [2.54, 4.23], to: [2.54, 3.55] },
  {
    from: [2.5, 3.55],
    to: [4.08, 3.6],
    windows: [slit(0.5, 0.9, 3.04, 3.42)],
    corners: [false, true],
    top: 3.72,
  },
  {
    from: [4.08, 3.6],
    to: [4.12, 1.5],
    windows: [slit(0.55, 0.9, 3.04, 3.42), slit(1.1, 1.45, 3.04, 3.42)],
    top: 3.72,
  },
  { from: [4, 1.52], to: [7.74, 1.6], corners: [false, true] },
  {
    from: [7.74, 1.6],
    to: [7.74, -3.34],
    windows: [window(2, 2.94, 1.85, 3.36)],
    corners: [true, true],
  },
  { from: [7.74, -3.34], to: [2.4, -3.42], corners: [true, false] },
  { from: [2.72, -2.9], to: [1.7, -3.97] },
  {
    from: [1.7, -3.97],
    to: [-1.8, -4.1],
    windows: [window(1.18, 1.76, 1.1, 3.36), window(2.26, 2.8, 1.1, 3.36)],
    corners: [true, true],
  },
  { from: [-1.8, -4.1], to: [-2.95, -3.2] },
  {
    from: [-2.4, -4],
    to: [-13.38, -1.68],
    windows: [
      window(3.16, 4.02, 1.75, 3.36),
      window(5.72, 6.58, 1.75, 3.36),
      window(8.32, 9.18, 1.75, 3.36),
    ],
    corners: [false, true],
  },
  {
    from: [-13.38, -1.68],
    to: [-11.82, 6.46],
    windows: [window(1.2, 2.1, 1.85, 3.36), window(4.86, 5.74, 1.85, 3.36)],
    corners: [true, true],
  },
];

/** The middle room's walls, from the front one round to the right. */
const LANTERN: [Place, windows: Span[]][] = [
  [[-1.92, 1.67], [[1.43, 1.9]]],
  [[1.6, 1.8], []],
  [[2.6, 0.82], [[1.55, 2]]],
  [[2.72, -2.9], []],
  [
    [1.7, -3.97],
    [
      [1.05, 1.45],
      [1.95, 2.35],
    ],
  ],
  [[-1.8, -4.1], []],
  [
    [-3, -3],
    [
      [1.05, 1.45],
      [1.95, 2.35],
    ],
  ],
  [[-3, 0.62], []],
];

const MIDDLE: Place = [-0.15, -1.15];

/** White stones up an edge, long and short by turns; `way` is where they go. */
function stones(
  b: ModelBuilder,
  e: Elevation,
  u: number,
  way: 1 | -1,
  [low, high]: Span,
  [short, long]: Span
) {
  const n = Math.max(1, Math.round((high - low) / 0.29));
  const at = (k: number) => low + ((high - low) * k) / n;

  const span = (wide: number): Span =>
    way > 0 ? [u, u + wide] : [u - wide, u];

  b.use(WHITE);
  e.block(span(short), [low, high], STONE, 0, "upright");

  for (let k = 0; k < n; k += 2) {
    const [l, r] = span(long);

    e.face(
      [
        [l, at(k), STONE - 0.02],
        [r, at(k), STONE - 0.02],
        [r, at(k + 1), STONE - 0.02],
        [l, at(k + 1), STONE - 0.02],
      ],
      [0, 0, 1]
    );
  }
}

/** A sash window: small panes over big ones. */
function sash(
  b: ModelBuilder,
  e: Elevation,
  glass: PaneBuilder,
  hole: Window,
  seed: number
) {
  const [l, r] = hole.u;
  const [sill, top] = hole.y;

  e.glaze(glass, hole, { v: 0.03, across: 1, seed, lit: 0.4, glow: 0x80 });

  const bars: [Span, Span][] = [
    [
      [l, r],
      [sill, sill + 0.07],
    ],
    [
      [l, r],
      [top - 0.06, top],
    ],
    [
      [l, l + 0.06],
      [sill, top],
    ],
    [
      [r - 0.06, r],
      [sill, top],
    ],
  ];

  if (!hole.small) {
    const middle = sill + (top - sill) * 0.56;
    const third = (r - l) / 3;

    bars.push(
      [
        [l, r],
        [middle - 0.03, middle + 0.03],
      ],
      ...[1, 2].map((k): [Span, Span] => [
        [l + third * k - 0.015, l + third * k + 0.015],
        [middle, top],
      ]),
      [
        [l, r],
        [(middle + top) / 2 - 0.015, (middle + top) / 2 + 0.015],
      ]
    );
  }

  b.use(SASH);

  for (const [[p, q], [y, z]] of bars)
    e.face(
      [
        [p, y, 0.036],
        [q, y, 0.036],
        [q, z, 0.036],
        [p, z, 0.036],
      ],
      [0, 0, 1]
    );
}

/**
 * How much further what stands out from two walls has to run to meet, for each
 * metre it stands out: none where the corner's an inside one.
 */
function turn(one: Wall, next: Wall) {
  const [ax, az] = [one.to[0] - one.from[0], one.to[1] - one.from[1]];
  const [bx, bz] = [next.to[0] - next.from[0], next.to[1] - next.from[1]];
  const angle = Math.atan2(az * bx - ax * bz, ax * bx + az * bz);

  return Math.max(Math.tan(angle / 2), 0);
}

/** A moulding that's cut to a mitre where it turns a corner. */
function ledge(e: Elevation, [before, after]: Span, outline: Span[]) {
  const ends = (out: number): Span => [
    before ? -out * before : -0.12,
    e.length + (after ? out * after : 0.12),
  ];

  for (let i = 1; i < outline.length; i++) {
    const [[v, y], [w, z]] = [outline[i - 1], outline[i]];
    const [[l, r], [p, q]] = [ends(v), ends(w)];

    e.face(
      [
        [l, y, v],
        [r, y, v],
        [q, z, w],
        [p, z, w],
      ],
      [0, v - w, z - y]
    );
  }

  // Where it isn't, it runs on into the next wall, or stops short of it.
  for (const [cut, k] of [
    [before, 0],
    [after, 1],
  ])
    if (!cut)
      e.face(
        outline.map(([v, y]) => [ends(v)[k], y, v] as const),
        [k ? 1 : -1, 0, 0]
      );
}

function wall(
  b: ModelBuilder,
  glass: PaneBuilder,
  { from, to, windows = [], door, corners = [false, false], top }: Wall,
  seed: number,
  turns: Span
) {
  const e = new Elevation(b, from, to);
  const frieze = top ? top - 0.16 : FRIEZE;

  /** From end to end of what stands out so far, and at `least` past both. */
  const reach = (out: number, least = 0): Span => [
    -Math.max(out * turns[0], least),
    e.length + Math.max(out * turns[1], least),
  ];

  // The plinth, which slopes out to the ground, and the lines of white.
  b.use(PLINTH);

  const [foot, head] = [reach(0.3), reach(0.12)];

  const feet: [Span, Span][] = door
    ? [
        [
          [foot[0], door[0]],
          [head[0], door[0]],
        ],
        [
          [door[1], foot[1]],
          [door[1], head[1]],
        ],
      ]
    : [[foot, head]];

  for (const [[l, r], [p, q]] of feet) {
    e.face(
      [
        [l, GROUND, 0.3],
        [r, GROUND, 0.3],
        [q, SILL_LINE - 0.08, 0.12],
        [p, SILL_LINE - 0.08, 0.12],
      ],
      [0, 0, 1]
    );
    e.moulding(
      [p, q],
      [
        [0.12, SILL_LINE - 0.08],
        [0.12, SILL_LINE],
        [0, SILL_LINE],
      ]
    );

    for (const [low, high, side] of [
      [l, p, -1],
      [r, q, 1],
    ])
      e.face(
        [
          [low, GROUND, 0],
          [low, GROUND, 0.3],
          [high, SILL_LINE - 0.08, 0.12],
          [high, SILL_LINE - 0.08, 0],
        ],
        [side, 0, 0]
      );
  }

  b.use(WHITE);

  const breaks = [...windows.map((w) => w.u), ...(door ? [door] : [])];
  const [start, end] = reach(0.07);
  let last = start;

  for (const [l, r] of [...breaks, [end, end]]) {
    if (l - last > 0.05) e.block([last, l], BAND, 0.07, 0, "all");
    last = r;
  }

  e.block(reach(0.08), [frieze, top ?? LEDGE], 0.08, -0.2, "upright");

  if (top) {
    ledge(e, turns, [
      [0.05, top - 0.14],
      [0.16, top - 0.06],
      [0.16, top + 0.05],
      [-0.25, top + 0.05],
    ]);
  } else {
    ledge(e, turns, [
      [0.06, LEDGE - 0.1],
      [0.2, LEDGE - 0.04],
      [0.35, LEDGE],
      [0.35, LEDGE + 0.15],
      [0.06, LEDGE + 0.21],
    ]);
    e.block(reach(0.06), [LEDGE + 0.18, PARAPET], 0.06, -0.2, "upright");
    e.block(reach(0.1, 0.05), [PARAPET - 0.1, PARAPET + 0.03], 0.1, -0.38);
  }

  corners.forEach((out, i) => {
    if (out)
      stones(
        b,
        e,
        i ? e.length + STONE : -STONE,
        i ? -1 : 1,
        [SILL_LINE, frieze],
        [0.3, 0.52]
      );
  });

  windows.forEach((w, i) => {
    const [l, r] = w.u;
    const [sill, head] = w.y;

    sash(b, e, glass, w, seed * 13 + i * 3);
    b.use(WHITE);

    if (w.small) {
      e.surround(w, 0.08, STONE - 0.02, 0);

      return;
    }

    stones(b, e, l, -1, [sill, frieze], [0.18, 0.34]);
    stones(b, e, r, 1, [sill, frieze], [0.18, 0.34]);
    e.block([l, r], [head, frieze], STONE - 0.01, -0.02, "hung");
    e.block([l - 0.3, r + 0.3], [sill - 0.17, sill], 0.2, 0);
  });

  return e;
}

/** What only the front has: its door, its name, and its downpipe. */
function front(b: ModelBuilder, e: Elevation, [l, r]: Span) {
  b.use(DOOR);
  e.face(
    [
      [l, 0, -0.01],
      [r, 0, -0.01],
      [r, 2.74, -0.01],
      [l, 2.74, -0.01],
    ],
    [0, 0, 1]
  );
  b.use(0x3e3e3e);

  for (const [p, q] of [
    [l + 0.14, l + 0.38],
    [r - 0.38, r - 0.14],
  ])
    for (const [y, z] of [
      [0.2, 0.85],
      [1.05, 2.05],
    ])
      e.face(
        [
          [p, y, 0],
          [q, y, 0],
          [q, z, 0],
          [p, z, 0],
        ],
        [0, 0, 1]
      );

  b.use(0x8a8a8a);
  e.block([l - 0.35, r + 0.35], [-0.3, 0.02], 0.75, 0);
  b.use(WHITE);
  stones(b, e, l, -1, [0, FRIEZE], [0.26, 0.4]);
  stones(b, e, r, 1, [0, FRIEZE], [0.26, 0.4]);
  // The tablet over it, with a wreath hung between two scrolls.
  e.block([l, r], [2.74, FRIEZE], STONE, -0.02, "hung");

  const middle = (l + r) / 2;

  // A shade darker than its wall, or it can't be seen on the shaded side.
  b.use(0xb2b2b2);
  e.band(
    [-4, -3, -2, -1, 0, 1, 2, 3, 4].map((k): Span => [
      middle + Math.sin((k / 4) * 1.35) * 0.34,
      3.28 - Math.cos((k / 4) * 1.35) * 0.32,
    ]),
    0.12,
    0.2,
    STONE
  );

  for (const d of [-0.4, 0.4])
    e.disc(middle + d, 3.24, 0.13, 0.22, { sides: 8, back: STONE });

  b.use(LETTER);
  e.letters("DOMINION OBSERVATORY", [middle, 3.6, 0.09], 0.185, {
    depth: 0.01,
    flat: true,
    weight: 0.2,
  });
  e.letters("1907", [6.15, 3.6, 0.09], 0.185, {
    depth: 0.01,
    flat: true,
    weight: 0.2,
  });
}

/** A white pipe from the gutter, with its head. */
function pipe(b: ModelBuilder, e: Elevation, u: number, top = FRIEZE + 0.2) {
  b.use(WHITE);
  e.block([u - 0.06, u + 0.06], [GROUND + 1.3, top], 0.26, 0.14, "upright");
  e.block([u - 0.14, u + 0.14], [top, top + 0.2], 0.32, 0.08);
}

/** The white parapet that goes on behind the low room in the corner. */
function behind(b: ModelBuilder) {
  const corners: Place[] = [
    [2.72, 3.9],
    [2.79, 1.42],
    [4.2, 1.44],
  ];

  b.use(WHITE);

  for (let i = 1; i < corners.length; i++) {
    const e = new Elevation(b, corners[i - 1], corners[i]);

    e.block([0, e.length], [3.72, PARAPET], 0.05, 0, "upright");
    e.block([0, e.length], [PARAPET - 0.1, PARAPET + 0.03], 0.1, -0.5);
  }
}

/** The transit room: its slot's shutter runs out along a rail. */
function transit(b: ModelBuilder, south: Elevation, north: Elevation) {
  for (const [e, u, way] of [
    [south, 0.95, 1],
    [north, 2.85, -1],
  ] as const) {
    b.use(0xbababa);
    e.block([u - 0.24, u + 0.24], [1.65, PARAPET + 0.05], 0.24, 0);
    b.use(WHITE);
    e.block([u - 0.34, u + 0.34], [1.5, 1.68], 0.32, 0);
    b.use(IRON);
    e.shape(
      [
        [u - way * 0.3, 4.3],
        [u + way * 2.2, 3.62],
        [u + way * 2.2, 3.44],
        [u - way * 0.3, 4.12],
      ],
      0.52,
      0.4
    );
    e.block([u + way * 1.7 - 0.05, u + way * 1.7 + 0.05], [3.5, 3.62], 0.42, 0);
  }

  // Its parapet, that sweeps up to stand over the rest.
  const [low, high] = [PARAPET, 5.02];

  const sweep = [0, 1, 2, 3, 4].map((k): Span => {
    const angle = (k / 4) * (Math.PI / 2);

    return [0.5 * Math.sin(angle), low + (high - low) * (1 - Math.cos(angle))];
  });

  for (const [e, start, end, way] of [
    [south, 1.45, south.length, 1],
    [north, 2.3, 0, -1],
  ] as const) {
    b.use(WHITE);

    for (let i = 1; i < sweep.length; i++)
      e.shape(
        [
          [start + way * sweep[i - 1][0], low],
          [start + way * sweep[i][0], low],
          [start + way * sweep[i][0], sweep[i][1]],
          [start + way * sweep[i - 1][0], sweep[i - 1][1]],
        ],
        0.06,
        -0.3
      );

    const [p, q] = [start + way * 0.5, end + way * 0.05].toSorted(
      (one, two) => one - two
    );

    e.block([p, q], [low, high], 0.06, -0.3);
    e.block([p, q], [high - 0.08, high + 0.04], 0.12, -0.34);
  }
}

/** The eight-sided room over the middle. */
function lantern(b: ModelBuilder, glass: PaneBuilder) {
  const n = LANTERN.length;

  LANTERN.forEach(([from, windows], i) => {
    const e = new Elevation(b, from, LANTERN[(i + 1) % n][0]);
    const top = 5.5;

    const holes = windows.map((u): Window => ({
      u,
      y: [4.62, 5.06],
      small: true,
    }));

    b.use(WHITE);
    e.skin([-0.045, e.length + 0.045], [top, 6.02], STONE, []);
    e.skin([-0.045, e.length + 0.045], [4.2, 4.42], STONE - 0.02, []);
    e.row([0.06, e.length - 0.06], [5.62, 5.95], 0.3, 0.34, 0.19, STONE);
    ledge(
      e,
      [0.414, 0.414],
      [
        [STONE, 5.93],
        [0.36, 5.97],
        [0.36, 6.12],
        [0.44, 6.18],
        [0.44, 6.3],
        [0.1, 6.36],
      ]
    );

    stones(b, e, -0.04, 1, [4.42, top], [0.16, 0.36]);
    stones(b, e, e.length + 0.04, -1, [4.42, top], [0.16, 0.36]);

    holes.forEach((hole, k) => {
      sash(b, e, glass, hole, i * 7 + k);
      b.use(WHITE);
      e.surround(hole, 0.2, STONE - 0.01, 0);
      e.block([hole.u[0] - 0.24, hole.u[1] + 0.24], [5.24, 5.32], 0.15, 0);
    });
  });
}

/** Slates that sweep up to a point, lead over their joints, and the vane. */
function spire(b: ModelBuilder) {
  // How far out from the middle, as a share of the eaves, and how high.
  const rings: Span[] = [
    [1.2, 6.3],
    [1.02, 6.8],
    [0.84, 7.3],
    [0.63, 7.9],
    [0.45, 8.4],
    [0.27, 8.9],
    [0.06, 9.5],
  ];

  const corner = (i: number, share: number, y: number): Vec => {
    const [[x, z]] = LANTERN[i % LANTERN.length];

    return [
      MIDDLE[0] + (x - MIDDLE[0]) * share,
      y,
      MIDDLE[1] + (z - MIDDLE[1]) * share,
    ];
  };

  const mix = (p: Vec, q: Vec, t: number): Vec => [
    p[0] + (q[0] - p[0]) * t,
    p[1] + (q[1] - p[1]) * t,
    p[2] + (q[2] - p[2]) * t,
  ];

  for (let r = 1; r < rings.length; r++) {
    const [[s, y], [t, z]] = [rings[r - 1], rings[r]];
    const inside: Vec = [MIDDLE[0], y - 1, MIDDLE[1]];
    const courses = r < 5 ? 3 : 1;

    for (let i = 0; i < LANTERN.length; i++) {
      const [p, q] = [corner(i, s, y), corner(i + 1, s, y)];
      const [u, v] = [corner(i, t, z), corner(i + 1, t, z)];

      for (let k = 0; k < courses; k++) {
        const [from, to] = [k / courses, (k + 1) / courses];
        b.use((r * 3 + k) % 2 ? SLATE : COURSE);
        b.quad(
          inside,
          mix(p, u, from),
          mix(q, v, from),
          mix(q, v, to),
          mix(p, u, to)
        );
      }
    }
  }

  b.use(LEAD);
  b.sides = 5;

  for (let i = 0; i < LANTERN.length; i++)
    for (let r = 1; r < rings.length; r++)
      b.cylinder(
        corner(i, rings[r - 1][0], rings[r - 1][1]),
        corner(i, rings[r][0], rings[r][1]),
        0.06
      );

  const [x, z] = MIDDLE;

  b.sides = 8;
  b.cylinder([x, 9.4, z], [x, 9.72, z], 0.15);
  b.loft(
    [
      [9.7, 0.06],
      [9.76, 0.15],
      [9.86, 0.18],
      [9.96, 0.15],
      [10.02, 0.05],
    ].map(([y, radius]) =>
      Array.from({ length: 8 }, (_, i): Vec => {
        const angle = (i / 8) * Math.PI * 2;

        return [x + Math.cos(angle) * radius, y, z + Math.sin(angle) * radius];
      })
    )
  );
  b.use(IRON);
  b.cylinder([x, 10, z], [x, 11.05, z], 0.03);
  b.box([x - 0.24, 10.36, z - 0.015], [x + 0.24, 10.4, z + 0.015]);
  b.box([x - 0.015, 10.36, z - 0.24], [x + 0.015, 10.4, z + 0.24]);
  b.box([x - 0.4, 10.72, z - 0.02], [x + 0.18, 10.77, z + 0.02]);
  b.box([x + 0.18, 10.62, z - 0.02], [x + 0.4, 10.88, z + 0.02]);
}

/** The concrete slab on the lawn, going round it as its sides are faced. */
const SLAB: Place[] = [
  [-7.97, 17.52],
  [-0.69, 15.85],
  [-2.55, 10.98],
  [-4.81, 11.46],
  [-5.27, 11.17],
  [-5.51, 10.79],
  [-5.54, 10.3],
  [-8.4, 10.88],
  [-8.4, 11.37],
  [-8.6, 11.92],
  [-9.13, 12.24],
];

/** A step up from the grass, and more by the car park, which is lower. */
function slab(b: ModelBuilder) {
  const [foot, lip, top] = [-1, 0.28, 0.4];

  SLAB.forEach((from, i) => {
    const e = new Elevation(b, from, SLAB[(i + 1) % SLAB.length]);

    b.use(0xc0c0c0);
    e.skin([0, e.length], [foot, lip], 0, []);
    b.use(0x9c9c9c);
    e.skin([0, e.length], [lip, top], 0, []);
  });

  // All of it can be seen from its first corner.
  b.use(0xb0b0b0);

  const corners = SLAB.map(([x, z]): Vec => [x, top, z]);

  for (let i = 2; i < corners.length; i++)
    b.polygon([-5, foot, 14], [corners[0], corners[i - 1], corners[i]]);
}

export const dominionObservatory: Civic = {
  id: "dominionObservatory",
  name: "The Dominion Observatory",
  osm: 225194958,
  site: [1748076.9, 5428188.4, 125.3],
  gone: [
    {
      outline: [
        [-9.6, 9.9],
        [-0.2, 9.9],
        [-0.2, 18],
        [-9.6, 18],
      ],
      high: 1,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const round = [FRONT, ...WALLS];

    const turns = round.map((one, i) =>
      turn(one, round[(i + 1) % round.length])
    );

    const [face, ...walls] = round.map((one, i) =>
      wall(b, glass, one, i + 1, [turns.at(i - 1) ?? 0, turns[i]])
    );

    front(b, face, FRONT.door ?? [0, 0]);
    pipe(b, face, 4.36);
    pipe(b, walls[0], 3.62);
    pipe(b, walls[3], 0.3, 3.2);
    pipe(b, walls[4], 3.3);
    behind(b);
    transit(b, walls[4], walls[6]);
    lantern(b, glass);
    spire(b);
    slab(b);

    return { solid: b.build(), glass: glass.build() };
  },
};
