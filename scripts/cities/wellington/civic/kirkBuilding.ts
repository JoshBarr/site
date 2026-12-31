import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { axes } from "./axes";
import type { Elevation, Opening, Span } from "./elevation";
import { rod } from "./majesticCentre";
import { patch } from "./officeFronts";
import type { Place } from "./plan";
import { around } from "./reserveBank";
import type { Civic } from "./types";
import { roll } from "./weathered";

// The Kirk Building, Victoria University's science block along Kelburn
// Parade: long bands of brown stony concrete between white slab edges, with
// the glass in deep slots over each band, on a brick foot that the overbridge
// comes into.
//
// Its outline, the heights of its bands, which bay each white column is in
// and where each small window goes were measured off the council's aerial
// photos (2022), and so were the plant rooms, pipes and red walkways on the
// roof (2022 and 2025). The foot along the Parade, with its glass lean-to,
// brick, windows and doors, is from a photo from the Murphy Building's
// terrace of May 2026 by Panamitsu, on Wikimedia Commons. The open terrace
// round its south end is from one up the Parade of 2002 on the German
// Wikipedia, and the council's photos show it's still there. The flue on its
// east side is in another of Panamitsu's, of 2026.
//
// The open corner at the north-east is from one of June 2026 by the same hand,
// and so is the glass along the link to the Easterfield Building, which only
// shows it from the inside. How long and wide that is was measured from the
// air.
//
// Guessed: the foot past the overbridge, where trees hide it, the outside of
// the link, and all that's behind the glass.

const WHITE = 0xb6b6b6;
const BROWN = 0x747474;
const JOINT = 0x858585;
const CONCRETE = 0x8e8e8e;
const STAINED = 0x686868;
const BRICK = 0x666666;
const FRAME = 0x9a9a9a;
const BRONZE = 0x444444;
const GLASS = 0x343434;
const SILL = 0x9c9c9c;
const DECK = 0x626262;
const METAL = 0x6c6c6c;
const RIB = 0x5a5a5a;
const RED = 0x5c5c5c;
const PIPE = 0x9c9c9c;

/** Along it to the north, and across it to the east. */
const { at, block, deck, outline, place, side } = axes(24.06);

const [SOUTH, NORTH] = [-31.15, 27.2];
const [WEST, EAST] = [-13.14, 7.8];
const LONG = NORTH - SOUTH;
const WIDE = EAST - WEST;

/** How deep the slots are: its walls are set out from the glass in them. */
const DEEP = 0.85;

const inner: Place[] = [
  place(NORTH - DEEP, WEST + DEEP),
  place(SOUTH + DEEP, WEST + DEEP),
  place(SOUTH + DEEP, EAST - DEEP),
  place(NORTH - DEEP, EAST - DEEP),
];

const SLABS: Span[] = [
  [9.5, 9.9],
  [13.5, 13.85],
  [17.5, 17.82],
  [21.45, 21.8],
];

const PANELS: Span[] = [
  [9.9, 12.72],
  [13.85, 16.7],
  [17.82, 20.7],
  [21.8, 24.7],
];

const SLOTS: Span[] = [
  [12.72, 13.5],
  [16.7, 17.5],
  [20.7, 21.45],
  [24.7, 25.4],
];

const CROWN: Span = [25.4, 27.9];
const BEAM: Span = [28.85, 29.4];

interface Face {
  wall: Elevation;
  long: number;
  /** Its white columns, from its left end, and two more in the top storey. */
  columns: Span[];
  extra: Span[];
  windows: number[];
}

/** Metres from its corners, though the wall's drawn from inside them. */
const inside = (l: number, r: number): Span => [l - DEEP, r - DEEP];

function faces(b: ModelBuilder): Record<"w" | "s" | "e" | "n", Face> {
  const [nw, sw, se, ne]: Place[] = [
    [NORTH - DEEP, WEST + DEEP],
    [SOUTH + DEEP, WEST + DEEP],
    [SOUTH + DEEP, EAST - DEEP],
    [NORTH - DEEP, EAST - DEEP],
  ];

  const small = [
    2.5, 5, 10.2, 11.5, 16.6, 19.7, 21.5, 24.6, 29.7, 31.1, 36.2, 39.3, 41,
    44.1, 49.3, 50.7, 55.8, 58.3,
  ].map((d) => d - 1.38);

  return {
    w: {
      wall: side(b, nw, sw),
      long: LONG,
      columns: [
        inside(5.3, 7.35),
        inside(11.7, 13.75),
        inside(24.9, 26.95),
        inside(31.5, 33.55),
        inside(44.4, 46.45),
        inside(50.9, 52.95),
      ],
      extra: [inside(18.2, 20.2), inside(37.8, 39.8)],
      windows: small,
    },
    s: {
      wall: side(b, sw, se),
      long: WIDE,
      columns: [inside(7.1, 8.85), inside(11.9, 13.65)],
      extra: [],
      windows: [0.9, 4.3, 9.4, 10.8, 16, 19.5].map((d) => d + 0.38),
    },
    e: {
      wall: side(b, se, ne),
      long: LONG,
      columns: [
        inside(5.3, 7.35),
        inside(11.8, 13.85),
        inside(24.7, 26.75),
        inside(31.3, 33.35),
        inside(44.3, 46.35),
        inside(50.9, 52.95),
      ],
      extra: [inside(18.2, 20.2), inside(37.8, 39.8)],
      windows: small.map((d) => LONG - d),
    },
    n: {
      wall: side(b, ne, nw),
      long: WIDE,
      columns: [inside(6.75, 8.55), inside(11.6, 13.4)],
      extra: [],
      windows: [4.2, 7.6, 12.8, 14.2, 19.3, 22.8].map((d) => d - 3.32),
    },
  };
}

/** The slots' glass, lit by rooms, and the columns that stand in them. */
function slots(b: ModelBuilder, { wall, long, columns }: Face, seed: number) {
  const right = long - DEEP * 2;

  SLOTS.forEach(([low, high], storey) => {
    let from = 0;

    for (const [l, r] of [...columns, [right, right] as const]) {
      const rooms = Math.max(1, Math.round((l - from) / 4));

      for (let i = 0; i < rooms; i++) {
        const [p, q] = [i, i + 1].map((k) => from + ((l - from) * k) / rooms);
        const chance = roll(seed * 977 + storey * 131 + p * 17);
        const tone = Math.round(0x58 + chance * 0x90);

        b.use(GLASS, (chance < 0.34 ? tone : 0x0b) * 0x010101);
        patch(wall, [p, q], [low, high], 0.02);
      }

      b.use(FRAME);
      const bars = Math.max(1, Math.round((l - from) / 1.7));

      for (let i = 1; i < bars; i++) {
        const u = from + ((l - from) * i) / bars;
        patch(wall, [u - 0.045, u + 0.045], [low, high], 0.06);
      }

      from = r;
    }

    b.use(WHITE);

    for (const span of columns)
      wall.block(span, [low - 0.02, high + 0.02], DEEP - 0.03, 0, "upright");
  });
}

/** The small windows in the bands, and the joints between their panels. */
function band(
  b: ModelBuilder,
  { wall, columns, windows }: Face,
  joints: boolean,
  seed: number
) {
  PANELS.forEach(([low, high], storey) => {
    if (joints) {
      b.use(JOINT);

      for (const u of columns.flat())
        patch(wall, [u - 0.03, u + 0.03], [low, high], DEEP + 0.015);
    }

    windows.forEach((d, i) => {
      const u = d - DEEP;
      const top = high - 0.28;
      const chance = roll(seed * 613 + storey * 89 + i * 7);

      b.use(0x8a8a8a);

      patch(wall, [u - 0.42, u + 0.42], [top - 1, top], DEEP + 0.02);
      b.use(GLASS, chance < 0.22 ? 0x808080 : 0x0a0a0a);
      patch(wall, [u - 0.35, u + 0.35], [top - 0.62, top - 0.07], DEEP + 0.035);
      b.use(GLASS);
      patch(wall, [u - 0.35, u + 0.35], [top - 0.93, top - 0.69], DEEP + 0.035);
    });
  });
}

/** The white wall at the top, and the screen over it with the sky behind. */
function crown(b: ModelBuilder, all: Face[]) {
  b.use(WHITE);

  around(b, inner, [
    [0, CROWN[0]],
    [DEEP + 0.05, CROWN[0]],
    [DEEP + 0.05, CROWN[1]],
    [DEEP - 0.35, CROWN[1]],
  ]);

  around(b, inner, [
    [DEEP - 0.35, BEAM[0]],
    [DEEP + 0.05, BEAM[0]],
    [DEEP + 0.05, BEAM[1]],
    [DEEP - 0.35, BEAM[1]],
    [DEEP - 0.35, BEAM[0]],
  ]);

  for (const { wall, columns, extra } of all) {
    b.use(WHITE);

    for (const [l, r] of [...columns, ...extra]) {
      wall.block([l, r], [CROWN[1], BEAM[0]], DEEP + 0.02, 0, "upright");

      wall.face(
        [
          [l, CROWN[1], DEEP - 0.35],
          [r, CROWN[1], DEEP - 0.35],
          [r, BEAM[0], DEEP - 0.35],
          [l, BEAM[0], DEEP - 0.35],
        ],
        [0, 0, -1]
      );
    }

    // The boxes hung there, open below, which the air goes in at.
    for (const [l] of extra) {
      const box: Span = [l + 0.1, l + 1.85];

      b.use(WHITE);
      wall.block(box, [26.15, 27.95], DEEP + 0.75, DEEP);
      b.use(0x424242);
      patch(wall, [l + 0.2, l + 1.75], [26.3, 26.95], DEEP + 0.77);
    }
  }

  // Thin white fins run up the corners, past the slots.
  b.use(WHITE);

  for (const [u, v] of [
    [NORTH, WEST],
    [SOUTH, WEST],
    [SOUTH, EAST],
    [NORTH, EAST],
  ]) {
    const p = u + (u < 0 ? 0.07 : -0.07);
    const q = v + (v < 0 ? 0.07 : -0.07);

    for (const [low, high] of [...SLOTS, [CROWN[1], BEAM[0]] as const])
      rod(b, at(p, q, low), at(p, q, high), 0.07);
  }
}

function tower(b: ModelBuilder) {
  const { w, s, e, n } = faces(b);

  for (const [low, high] of SLABS) {
    b.use(WHITE);

    around(b, inner, [
      [0, low],
      [DEEP + 0.07, low],
      [DEEP + 0.07, high],
      [DEEP, high],
    ]);
  }

  b.use(BROWN);

  for (const [low, high] of PANELS)
    around(b, inner, [
      [DEEP, low],
      [DEEP, high],
      [0, high],
    ]);

  [w, s, e, n].forEach((face, i) => {
    slots(b, face, i + 1);
    band(b, face, face === w || face === n, i + 1);
  });

  crown(b, [w, s, e, n]);
}

const PARK: Span = [-13.2, 9.5];
const PLANT: Span = [-6.6, 1.7];

/** The plant room, on a dark open storey, with two cooling towers on it. */
function penthouse(b: ModelBuilder) {
  const [south, north] = PARK;
  const [west, east] = PLANT;
  const [low, skirt, high] = [27.9, 31.05, 33.7];

  b.use(0x484848);
  block(b, [south + 0.7, north - 0.7], [west + 0.7, east - 0.7], [low, skirt]);
  b.use(METAL);
  block(b, PARK, PLANT, [skirt, high]);
  b.use(WHITE);

  block(
    b,
    [south - 0.05, north + 0.05],
    [west - 0.05, east + 0.05],
    [skirt - 0.1, skirt + 0.06]
  );

  // Its long sheets are ribbed.
  b.use(RIB);

  for (let i = 0; i < 16; i++) {
    const u = south + 0.7 + (i * (north - south - 1.4)) / 15;

    for (const v of [west, east])
      block(b, [u - 0.12, u + 0.12], [v - 0.06, v + 0.06], [skirt, high - 0.1]);
  }

  for (const v of [west + 0.12, east - 0.12])
    for (let i = 0; i < 5; i++) {
      const u = south + 0.12 + (i * (north - south - 0.24)) / 4;
      rod(b, at(u, v, low), at(u, v, skirt), 0.1);
    }

  for (const [l, r] of [
    [-10.3, -6.2],
    [1.2, 6.2],
  ]) {
    b.use(CONCRETE);
    block(b, [l + 0.15, r - 0.15], [-4.95, -0.15], [high, high + 0.6]);
    b.use(0x747474);
    block(b, [l, r], [-5.1, 0], [high + 0.6, 36.4]);
    b.use(0x5a5a5a);
    b.sides = 14;
    b.cylinder(
      at((l + r) / 2, -2.55, 36.4),
      at((l + r) / 2, -2.55, 36.95),
      1.35
    );
    b.use(0x3e3e3e);
    b.cylinder(
      at((l + r) / 2, -2.55, 36.9),
      at((l + r) / 2, -2.55, 36.98),
      1.15
    );
    b.sides = 8;
  }
}

/** What else is up there: pipes, walkways, glass frames and machines. */
function roof(b: ModelBuilder) {
  b.use(DECK);
  deck(b, [SOUTH + 0.3, NORTH - 0.3], [WEST + 0.3, EAST - 0.3], 27.92);
  penthouse(b);

  // The pipes fan out from under the plant room to each end of the building.
  b.use(PIPE);

  for (const v of [-5.6, -4.7, -3.8, 0.2, 0.9]) {
    rod(b, at(9, v, 28.9), at(15, v * 1.25, 28.35), 0.16);
    rod(b, at(15, v * 1.25, 28.35), at(19, v * 1.25, 28.35), 0.16);
  }

  for (const v of [-5.8, -4.6, -3.4, -2.2, -1, 0.2, 1.1]) {
    rod(b, at(-13, v, 28.9), at(-20.5, v + 1.2, 28.35), 0.15);
    rod(b, at(-20.5, v + 1.2, 28.35), at(-25.5, v + 1.2, 28.35), 0.15);
  }

  // Red walkways cross over them, from its edges to the plant room.
  for (const u of [9.9, -10.2])
    for (const [l, r] of [
      [WEST + 0.4, PLANT[0]],
      [PLANT[1], EAST - 0.4],
    ]) {
      b.use(RED);
      block(b, [u - 0.85, u + 0.85], [l, r], [28.75, 28.87]);

      for (const v of [l + 0.3, r - 0.3])
        block(b, [u - 0.7, u + 0.7], [v - 0.1, v + 0.1], [27.9, 28.75]);
    }

  // White frames at the north end, that glasshouses stood in.
  for (const [us, vs] of [
    [
      [20.4, 25.2],
      [-10.6, 0],
    ],
    [
      [19.8, 24.8],
      [1, 6.3],
    ],
  ] satisfies [Span, Span][]) {
    b.use(0xa8a8a8);

    for (const u of [us[0], (us[0] + us[1]) / 2, us[1]])
      rod(b, at(u, vs[0], 29.8), at(u, vs[1], 29.8), 0.07);

    const steps = Math.round((vs[1] - vs[0]) / 1.05);

    for (let i = 0; i <= steps; i++) {
      const v = vs[0] + ((vs[1] - vs[0]) * i) / steps;
      rod(b, at(us[0], v, 29.8), at(us[1], v, 29.8), 0.05);

      if (i === 0 || i === steps)
        for (const u of us) rod(b, at(u, v, 27.9), at(u, v, 29.8), 0.07);
    }
  }

  for (const [u, v, long, wide, tall, tone] of [
    [-28, -3.8, 1.7, 6.2, 1.5, 0xb0b0b0],
    [-28.4, 2.7, 1.7, 5.4, 1.5, 0xb0b0b0],
    [-24, -9.6, 1.4, 2.6, 1, 0x8c8c8c],
    [14.4, -9.4, 1.6, 1.1, 1.2, 0xa4a4a4],
    [6, -9.8, 2, 1.5, 1.3, 0xa4a4a4],
    [2.4, -10, 1.7, 1.4, 1.1, 0x9a9a9a],
    [-3, -10.4, 2.6, 1.2, 0.9, 0x9a9a9a],
    [16.6, -1.4, 1.2, 2.2, 1, 0x969696],
    [-18, 5, 1.3, 1.3, 1.1, 0x969696],
    [-21, -11, 1.6, 1, 0.9, 0xa4a4a4],
  ]) {
    b.use(tone);

    block(
      b,
      [u - long / 2, u + long / 2],
      [v - wide / 2, v + wide / 2],
      [27.9, 27.9 + tall]
    );
  }

  // The flue up its east side.
  b.use(WHITE);
  b.cylinder(at(-5.6, EAST + 0.5, 9.6), at(-5.6, EAST + 0.5, 31), 0.36);
  b.use(0x5a5a5a);
  b.cylinder(at(-5.6, EAST + 0.5, 31), at(-5.6, EAST + 0.5, 31.5), 0.3);
}

const OUT = 1.42;
const LEDGE: Span = [5, 6.62];

/**
 * What stands out from the foot, along lines of [u, v]: each goes along the
 * building's walls, and `out` is which way that is from them.
 */
interface Run {
  from: Span;
  to: Span;
  /** How far each end goes on past the wall's corner, for each metre out. */
  past: Span;
  out: Span;
}

const LEAN: Run[] = [
  { from: [2.6, WEST], to: [NORTH, WEST], past: [0, 1], out: [0, -1] },
  { from: [NORTH, WEST], to: [NORTH, -0.8], past: [1, 0], out: [1, 0] },
];

const TERRACE: Run[] = [
  { from: [-13.3, WEST], to: [SOUTH, WEST], past: [0, 1], out: [0, -1] },
  { from: [SOUTH, WEST], to: [SOUTH, 4.4], past: [1, 0], out: [-1, 0] },
];

/** The same lean-to again, just past the bridge. */
const SHORT: Run = {
  from: [-13.3, WEST],
  to: [-8.4, WEST],
  past: [0, 0],
  out: [0, -1],
};

/** A place on a run, `t` of the way along it and `off` m out. */
function onRun(
  { from, to, past, out }: Run,
  t: number,
  off: number,
  y: number
) {
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const [du, dv] = [(to[0] - from[0]) / long, (to[1] - from[1]) / long];
  const d = -past[0] * off + t * (long + (past[0] + past[1]) * off);

  return at(
    from[0] + du * d + out[0] * off,
    from[1] + dv * d + out[1] * off,
    y
  );
}

/** An outline of [out, up]s along a run, seen from its left as you go up it. */
function along(b: ModelBuilder, run: Run, line: Span[], closed = true) {
  const middle = line.reduce(
    ([p, q], [v, y]) => [p + v / line.length, q + y / line.length],
    [0, 0]
  );

  const centre = (t: number) => onRun(run, t, middle[0], middle[1]);

  for (let i = 1; i < line.length; i++) {
    const [[v, y], [w, z]] = [line[i - 1], line[i]];

    b.quad(
      centre(0.5),
      onRun(run, 0, v, y),
      onRun(run, 1, v, y),
      onRun(run, 1, w, z),
      onRun(run, 0, w, z)
    );
  }

  if (!closed) return;

  for (const [t, far, open] of [
    [0, 1, run.past[0]],
    [1, 0, run.past[1]],
  ])
    if (!open)
      b.polygon(
        centre(far),
        line.map(([v, y]) => onRun(run, t, v, y))
      );
}

/** The ledge of concrete that runs round the foot, outside its glass. */
const ledge = (b: ModelBuilder, run: Run) => {
  b.use(CONCRETE);

  along(b, run, [
    [-0.1, LEDGE[0]],
    [OUT, LEDGE[0]],
    [OUT, LEDGE[1]],
    [OUT - 0.16, LEDGE[1]],
    [-0.1, LEDGE[1]],
  ]);

  // It's cast in lengths, with a dark joint between them.
  const long = Math.hypot(run.to[0] - run.from[0], run.to[1] - run.from[1]);
  const lengths = Math.round(long / 3.3);
  b.use(0x5e5e5e);

  for (let i = 1; i < lengths; i++)
    rod(
      b,
      onRun(run, i / lengths, OUT, LEDGE[0]),
      onRun(run, i / lengths, OUT, LEDGE[1]),
      0.03
    );
};

/** Its lean-to: a row of panes, and another that slopes back to the wall. */
function leanTo(b: ModelBuilder, run: Run, seed: number) {
  const foot: Span = [OUT - 0.1, LEDGE[1]];
  const knee: Span = [OUT - 0.1, 7.95];
  const top: Span = [0.22, 9.3];
  const long = Math.hypot(run.to[0] - run.from[0], run.to[1] - run.from[1]);
  const panes = Math.round(long / 0.92);

  const mid = (a: Span, c: Span): Span => [
    (a[0] + c[0]) / 2,
    (a[1] + c[1]) / 2,
  ];

  ledge(b, run);

  // Rooms of about five panes, some of them lit.
  const rooms = Math.max(1, Math.round(panes / 5));

  for (let i = 0; i < rooms; i++) {
    const chance = roll(seed * 401 + i * 23);
    const glow = chance < 0.45 ? 0x4c4c4c : 0x0c0c0c;

    for (const [p, q, tone] of [
      [foot, knee, 0x343434],
      [knee, top, 0x3e3e3e],
    ] as const) {
      b.use(tone, glow);

      b.quad(
        onRun(run, 0.5, -3, 6),
        onRun(run, i / rooms, p[0], p[1]),
        onRun(run, (i + 1) / rooms, p[0], p[1]),
        onRun(run, (i + 1) / rooms, q[0], q[1]),
        onRun(run, i / rooms, q[0], q[1])
      );
    }
  }

  b.use(0x363636);

  for (const [t, far, open] of [
    [0, 1, run.past[0]],
    [1, 0, run.past[1]],
  ])
    if (!open)
      b.polygon(
        onRun(run, far, 0.5, 7),
        [[-0.1, LEDGE[1]] as const, foot, knee, top, [-0.1, 9.3] as const].map(
          ([v, y]) => onRun(run, t, v, y)
        )
      );

  b.use(BRONZE);

  for (let i = 0; i <= panes; i++) {
    const t = i / panes;

    for (const [p, q] of [
      [foot, knee],
      [knee, top],
    ])
      rod(b, onRun(run, t, p[0], p[1]), onRun(run, t, q[0], q[1]), 0.035);
  }

  for (const [v, y] of [foot, knee, mid(knee, top)])
    rod(b, onRun(run, 0, v, y), onRun(run, 1, v, y), 0.04);

  b.use(0xa2a2a2);

  along(b, run, [
    [0, 9.18],
    [0.34, 9.18],
    [0.3, 9.42],
    [0, 9.5],
  ]);
}

/** Dark panes in an opening, their bars, and a sill under it. */
function pane(
  b: ModelBuilder,
  wall: Elevation,
  { u: [l, r], y: [low, high] }: Opening,
  parts: number,
  lit: boolean,
  cross = 0
) {
  b.use(GLASS, lit ? 0x787878 : 0x0c0c0c);
  patch(wall, [l, r], [low, high], 0.01);
  b.use(FRAME);

  for (let i = 0; i <= parts; i++) {
    const u = Math.min(
      Math.max(l + ((r - l) * i) / parts, l + 0.035),
      r - 0.035
    );

    patch(wall, [u - 0.035, u + 0.035], [low, high], 0.04);
  }

  if (cross) patch(wall, [l, r], [cross - 0.035, cross + 0.035], 0.045);
}

/** The brick storeys along the Parade, from the north end to the south. */
function street(b: ModelBuilder) {
  const wall = side(b, [NORTH, WEST + 0.24], [SOUTH, WEST + 0.24]);
  const face = 0.24;

  // Each window's a strip under the beam, with a leg down at one end or both.
  const strips: Opening[] = (
    [
      [5.5, 9.5],
      [12.95, 16.6],
      [19.85, 23.15],
      [46.45, 49.75],
    ] satisfies Span[]
  ).map((u) => ({ u, y: [3.4, 4.5] }));

  const legs: Opening[] = [4.55, 12, 18.9, 23.15, 45.5, 49.75].map((d) => ({
    u: [d, d + 0.95],
    y: [2.1, 4.5],
  }));

  b.use(BRICK);
  wall.skin([0, LONG], [1.8, 4.5], face, [...strips, ...legs]);

  strips.forEach((hole, i) => pane(b, wall, hole, 4, i === 1));
  legs.forEach((hole, i) => pane(b, wall, hole, 1, i === 1, 3.4));

  b.use(SILL);

  for (const {
    u: [l, r],
  } of legs)
    wall.block([l - 0.12, r + 0.12], [1.98, 2.1], face + 0.08, face);

  // The concrete over it, that the bridge and the ledge sit on.
  b.use(STAINED);
  wall.moulding(
    [-0.3, LONG + 0.3],
    [
      [face, 4.5],
      [face + 0.12, 4.5],
      [face + 0.12, 5.05],
    ],
    false
  );

  // The storey on the footpath, and the doors in it.
  const doors: Span = [26.3, 30.6];

  const low: Opening[] = [
    { u: [2.8, 6.8], y: [-1.1, 1] },
    { u: [11.2, 15.2], y: [-1.1, 1] },
    { u: [19.5, 23.7], y: [-1.15, 1] },
  ];

  b.use(BRICK);

  wall.skin([0, LONG], [-3, 1], face, [
    ...low,
    { u: doors, y: [-3, 1] },
    { u: [36.4, 38], y: [-0.4, 0.5] },
    { u: [47.5, 51.5], y: [0.05, 1] },
  ]);

  low.forEach((hole, i) => pane(b, wall, hole, 5, i === 2, -0.15));
  pane(b, wall, { u: [36.4, 38], y: [-0.4, 0.5] }, 2, false);
  pane(b, wall, { u: [47.5, 51.5], y: [0.05, 1] }, 4, true);

  b.use(SILL);

  for (const {
    u: [l, r],
    y: [sill],
  } of low)
    wall.block([l - 0.12, r + 0.12], [sill - 0.14, sill], face + 0.09, face);

  // They're of dark red timber, set back a metre and a half.
  const back = -1.35;
  b.use(BRICK);

  for (const [u, way] of [
    [doors[0], 1],
    [doors[1], -1],
  ])
    wall.face(
      [
        [u, -3, back],
        [u, -3, 0],
        [u, 1, 0],
        [u, 1, back],
      ],
      [way, 0, 0]
    );

  b.use(0x8c8c8c, 0x343434);

  wall.face(
    [
      [doors[0], 0.98, back],
      [doors[1], 0.98, back],
      [doors[1], 0.98, face],
      [doors[0], 0.98, face],
    ],
    [0, -1, 0]
  );

  b.use(0x4a4a4a);
  patch(wall, doors, [-3, 1], back);

  for (let i = 0; i < 5; i++) {
    const l = doors[0] + 0.14 + i * 0.84;

    b.use(0x585858);
    patch(wall, [l - 0.05, l + 0.75], [-2.35, 0.35], back + 0.03);
    b.use(0x3a3a3a, 0x5c5c5c);
    patch(wall, [l + 0.14, l + 0.56], [-1.05, 0.1], back + 0.05);
    patch(wall, [l + 0.14, l + 0.56], [-2, -1.4], back + 0.05);
  }

  b.use(WHITE);

  for (const [y, z] of [
    [1, 1.8],
    [-3, -2.2],
  ])
    wall.moulding(
      [-0.35, y > 0 ? LONG + 0.35 : 22],
      [
        [face - 0.05, y],
        [face + 0.1, y],
        [face + 0.1, z],
        [face - 0.05, z],
      ]
    );

  b.use(CONCRETE);
  patch(wall, [0, 26], [-7.5, -3], face + 0.02);

  // The building's name, on a board by the doors.
  b.use(0x4c4c4c);
  wall.block([24.3, 25.7], [-0.25, 0.65], face + 0.05, face);
  b.use(WHITE);
  wall.letters("KIRK", [25, 0.26, face + 0.055], 0.22, {
    flat: true,
    depth: 0.01,
  });
  wall.letters("BUILDING", [25, -0.1, face + 0.055], 0.22, {
    flat: true,
    depth: 0.01,
  });

  // A white wall between the lean-to and the bridge, and over the bridge.
  const upper = side(b, [2.7, WEST + 0.06], [-8.5, WEST + 0.06]);
  b.use(WHITE);
  upper.block([0, upper.length], [5.05, 9.5], 0, -DEEP);
}

/** Its north end, under the lean-to: brick again, over a concrete storey. */
function northEnd(b: ModelBuilder) {
  const wall = side(b, [NORTH - 0.24, 1.1], [NORTH - 0.24, WEST]);
  const face = 0.24;
  const long = wall.length;

  const upper: Opening[] = [
    { u: [1.9, 2.7], y: [2.4, 3.7] },
    { u: [4.1, 4.9], y: [2.4, 3.7] },
    { u: [6.8, 10.6], y: [2.7, 3.7] },
  ];

  const lower: Opening[] = [
    { u: [1.8, 2.8], y: [-1.3, 0.95] },
    { u: [6.6, 9.9], y: [-0.1, 0.95] },
  ];

  b.use(BRICK);
  wall.skin([0, long], [1.8, 4.5], face, upper);
  wall.skin([0, long], [-2.2, 1], face, lower);

  for (const [i, hole] of [...upper, ...lower].entries())
    pane(b, wall, hole, hole.u[1] - hole.u[0] > 2 ? 4 : 1, i === 2);

  b.use(SILL);

  for (const {
    u: [l, r],
    y: [sill],
  } of [...upper, ...lower])
    wall.block([l - 0.1, r + 0.1], [sill - 0.13, sill], face + 0.08, face);

  b.use(STAINED);

  wall.moulding(
    [0, long + 0.35],
    [
      [face, 4.5],
      [face + 0.12, 4.5],
      [face + 0.12, 5.05],
    ]
  );

  b.use(WHITE);

  for (const [y, z] of [
    [1, 1.8],
    [-3, -2.2],
  ])
    wall.moulding(
      [-0.02, long + 0.35],
      [
        [0, y],
        [face + 0.1, y],
        [face + 0.1, z],
        [0, z],
      ]
    );

  // White piers stand along the car park, with dark ways in between.
  b.use(0x444444);
  patch(wall, [0, long], [-7.5, -3], -0.6);
  b.use(WHITE);

  for (const span of [
    [0, 1.7],
    [4.7, 6.7],
    [9.9, long],
  ] satisfies Span[])
    wall.block(span, [-7.5, -3], face, -0.6, "upright");

  // And one on up beside the undercroft.
  wall.block([0, 1.9], [5.05, 9.5], face - 0.04, -1, "upright");
}

/** The storey the bridge comes into, set back behind a terrace. */
function terrace(b: ModelBuilder) {
  for (const run of TERRACE) ledge(b, run);

  const [west, south, east] = [WEST + 2.2, SOUTH + 2.2, EAST - 1.2];
  b.use(0x6e6e6e);

  deck(b, [SOUTH, NORTH - 6.2], [WEST, EAST], 5.5);
  deck(b, [NORTH - 6.2, NORTH], [WEST, 1.1], 5.5);
  b.use(0x7c7c7c);
  deck(b, [SOUTH + 0.8, NORTH - 0.8], [WEST + 0.8, EAST - 0.8], 9.48, false);

  const walls: [Elevation, number, number[]][] = [
    [side(b, [-13.3, west], [south, west]), 3, []],
    [side(b, [south, west], [south, east]), 4, []],
    [side(b, [south, east], [NORTH - 6.2, east]), 8, []],
  ];

  walls.forEach(([wall, rooms], i) => {
    const wide = wall.length / rooms;

    for (let k = 0; k < rooms; k++) {
      const chance = roll(700 + i * 37 + k * 11);
      b.use(GLASS, chance < 0.45 ? 0x6e6e6e : 0x0c0c0c);
      patch(wall, [k * wide, (k + 1) * wide], [6.3, 9.48], 0.01);
    }

    b.use(0x5e5e5e);
    wall.block([0, wall.length], [5.5, 6.3], 0.06, 0, "upright");
    b.use(FRAME);
    wall.row([0, wall.length], [6.3, 9.48], 0.05, 1.45, 0.07);
    patch(wall, [0, wall.length], [8.4, 8.47], 0.055);
  });

  // Its columns go on down past the slots, white at the front.
  b.use(WHITE);
  const { w, s, e } = faces(b);

  for (const [wall, columns] of [
    [w.wall, w.columns.slice(4)],
    [s.wall, s.columns],
    [e.wall, e.columns.slice(0, 5)],
  ] as const)
    for (const span of columns)
      wall.block(span, [5.5, 9.5], DEEP - 0.05, DEEP - 0.75, "upright");
}

/** The brick below the terrace at its south end, and along its east side. */
function behind(b: ModelBuilder) {
  const south = side(
    b,
    [SOUTH + 0.24, WEST + 0.24],
    [SOUTH + 0.24, EAST - 0.24]
  );

  const east = side(b, [SOUTH, EAST - 0.24], [NORTH - 6.2, EAST - 0.24]);

  b.use(BRICK);
  patch(south, [0, south.length], [-1, 4.5], 0.24);

  const holes = [2, 7.4, 12.8].map((d): Opening => ({
    u: [d, d + 3.6],
    y: [2.9, 4.4],
  }));

  east.skin([0, 24], [-1, 5.5], 0.24, holes);
  patch(east, [24, east.length], [-7.5, 5.5], 0.24);

  holes.forEach((hole, i) => pane(b, east, hole, 4, i === 1));

  b.use(WHITE);

  for (const [l, r] of [
    [7.1, 8.85],
    [11.9, 13.65],
  ])
    south.block([l - 0.24, r - 0.24], [-1, 5], 0.4, 0.24, "upright");

  b.use(STAINED);
  patch(south, [0, south.length], [4.5, 5.05], 0.3);
  east.block([0, 24], [5, 5.5], 0.34, 0.24);
}

/** The corner by the courtyard is open below, for three storeys. */
function undercroft(b: ModelBuilder) {
  const [from, inner] = [NORTH - 6.2, 1.1];
  const back = side(b, [from, EAST], [from, inner]);
  const flank = side(b, [from, inner], [NORTH, inner]);
  const [wide, deep] = [back.length, flank.length];

  b.use(0x808080);
  deck(b, [from, NORTH - 0.8], [inner, EAST - 0.8], 9.47, false);

  const big: Opening = { u: [1.5, 5.1], y: [1.9, 4.2] };
  b.use(BRICK);
  back.skin([0, wide], [-7.5, 9.5], 0, [big], -0.25);
  patch(flank, [0, deep], [-7.5, 9.5], 0);

  b.use(GLASS, 0x5c5c5c);
  patch(back, big.u, big.y, -0.22);
  b.use(FRAME);
  back.row(big.u, big.y, -0.19, 0.88, 0.06);

  for (const y of [2.65, 3.4])
    patch(back, big.u, [y - 0.025, y + 0.025], -0.185);

  // The same bands of concrete go round inside, and a pier stands at the end.
  b.use(CONCRETE);

  for (const wall of [back, flank])
    for (const y of [
      [-3, -2.4],
      [1, 1.7],
      [4.5, 5.2],
    ] satisfies Span[])
      wall.block([0, wall.length], y, 0.08, 0);

  block(b, [from - 0.1, from + 0.95], [EAST - 1.15, EAST - 0.05], [-7.5, 9.5]);

  // High up there's a window by the lean-to, and a vent.
  b.use(GLASS, 0x4c4c4c);
  patch(flank, [deep - 2.2, deep - 0.9], [6.4, 8.9], 0.02);
  b.use(0x484848);
  patch(flank, [1, 2.3], [7.6, 8.2], 0.02);
}

/** An enclosed way over to the Easterfield Building, at the south-east. */
function link(b: ModelBuilder) {
  const [u, w]: Span = [-36.9, SOUTH + 0.4];
  const [v, x]: Span = [4.6, 9];
  const [low, high] = [5.1, 8.3];

  b.use(CONCRETE);
  block(b, [u, w], [v, x], [low, low + 1.1]);
  block(b, [u, w], [v - 0.12, x + 0.12], [high - 0.45, high]);

  for (const wall of [side(b, [w, v], [u, v]), side(b, [u, x], [w, x])]) {
    b.use(GLASS, 0x606060);
    patch(wall, [0, wall.length], [low + 1.1, high - 0.45], -0.04);
    b.use(FRAME);
    wall.row([0, wall.length], [low + 1.1, high - 0.45], 0, 1.1, 0.08);
  }
}

function build() {
  const b = new ModelBuilder();

  tower(b);
  roof(b);
  LEAN.forEach((run, i) => leanTo(b, run, 11 + i));
  leanTo(b, SHORT, 13);
  street(b);
  northEnd(b);
  terrace(b);
  behind(b);
  undercroft(b);
  link(b);

  return { solid: b.build() };
}

export const kirkBuilding: Civic = {
  id: "kirk-building",
  name: "Kirk Building",
  osm: 179080384,
  site: [1748071.7, 5427703, 94.9],
  instead: "building",
  joined: true,
  gone: [
    {
      outline: outline([
        [SOUTH - 0.6, WEST - 2.4],
        [NORTH + 2.2, WEST - 2.4],
        [NORTH + 2.2, EAST + 0.3],
        [SOUTH - 0.6, EAST + 0.3],
      ]),
      high: 40,
    },
  ],
  create: build,
};
