import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { boarded, laces, laps, round } from "./abelSmithParts";
import { sashes, scroll } from "./cubaParts";
import { Elevation, head, type Opening, type Span } from "./elevation";
import { fronts, shopWindow } from "./ghuzneeParts";
import { around, ends, patch, sheet } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { prop } from "./shopParts";
import { bullnose, lamps, plainWindows } from "./upperCubaParts";
import type { Civic } from "./types";

// 270 to 272 Cuba Street: a pair of timber shops from 1900, done up and sold
// after the bypass came through, and maroon from top to bottom but for the
// white strip between them. Each has a curved piece in its parapet, there's
// a ball on every post, and one bullnose verandah goes along both.
//
// The council's block is behind it, without its front wall, so the doors can
// be set back between canted windows. The front, the verandah and 270's shop
// are off a letting agent's photos (2025), and the back and the lane's side
// off the council's aerial photos (2022).
//
// Guessed: 272's door, which is in the dark.

const BOARDS = 0x5c5c5c;
const TRIM = 0x666666;
const DEEP = 0x4c4c4c;
const WHITE = 0xaaaaaa;

const LINE: Place[] = [
  [2.3, 5.5],
  [6.75, -4.63],
];

const FRONT = 0.06;
const CORNICE = 7.75;
const TOP = 9.32;
const REACH = 2.1;
const GUTTER = 3.05;

/** The white strip between the shops. */
const STRIP: Span = [4.5, 4.92];

const SASHES = [1.3, 3.25, 5.95, 7.8, 9.65];
const HALF = 0.4;

const CURVES: Span[] = [
  [1.25, 3.4],
  [6.2, 9],
];

const ground = (u: number) => -0.02 - u * 0.045;

/** A sash under a flat arch, in a moulded frame with a sill on brackets. */
function framed(wall: Elevation, glass: PaneBuilder, u: number) {
  const { b } = wall;
  const hole: Opening = { u: around(u, HALF), y: [4.72, 6.8], rise: 0.14 };

  sashes(wall, glass, hole, {
    v: -0.13,
    paint: DEEP,
    lit: 0.6,
    frame: 0.06,
  });
  b.use(TRIM);
  wall.surround(hole, 0.13, 0.07);
  wall.band(
    head({ u: around(u, HALF + 0.13), y: [6.8, 6.94], rise: 0.18 }),
    0.05,
    0.12
  );
  wall.block(around(u, HALF + 0.24), [4.6, 4.72], 0.15);

  for (const side of [-1, 1])
    wall.block(
      around(u + side * (HALF + 0.07), 0.07),
      [4.44, 4.6],
      0.1,
      0,
      "hung"
    );
  wall.block(around(u, HALF - 0.05), [4.52, 4.6], 0.06, 0, "hung");
}

function upstairs(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const all: Span = [0, length];

  boarded(wall, all, [3.2, CORNICE], BOARDS, {
    holes: SASHES.map((u) => ({
      u: around(u, HALF),
      y: [4.72, 6.8],
      rise: 0.14,
    })),
    every: 0.24,
  });

  for (const u of SASHES) framed(wall, glass, u);

  b.use(TRIM);

  for (const span of [
    [0.24, STRIP[0]],
    [STRIP[1], length - 0.24],
  ] satisfies Span[])
    wall.block(span, [4.34, 4.44], 0.05);

  for (const u of [0.13, length - 0.13])
    wall.block(around(u, 0.13), [-1, CORNICE], 0.05);

  b.use(BOARDS);
  ends(wall, all, [-1, TOP], 0, -0.5);
  cornice(wall);
  parapet(wall);
}

function cornice(wall: Elevation) {
  const { b, length } = wall;
  b.use(DEEP);
  patch(wall, [0, length], [CORNICE - 0.32, CORNICE], 0.02);
  b.use(TRIM);

  // It stops at the white strip, which has a bracket of its own.
  for (const span of [
    [-0.1, STRIP[0]],
    [STRIP[1], length + 0.1],
  ] satisfies Span[])
    wall.moulding(span, [
      [0, CORNICE - 0.06],
      [0.14, CORNICE],
      [0.4, CORNICE + 0.1],
      [0.48, CORNICE + 0.26],
      [0.48, CORNICE + 0.32],
      [0, CORNICE + 0.48],
    ]);

  for (const u of [0.05, length - 0.05])
    scroll(wall, u, [CORNICE - 0.42, CORNICE + 0.3], 0.13, 0.6);

  b.use(WHITE);
  wall.block(STRIP, [ground(4.7) - 0.4, CORNICE + 0.3], 0.07);
  scroll(wall, 4.71, [CORNICE - 0.42, CORNICE + 0.34], 0.17, 0.6);
}

/** Boards, two curved pieces that stand up from them, and a ball on each post. */
function parapet(wall: Elevation) {
  const { b, length } = wall;
  const [low, back] = [CORNICE + 0.4, -0.42];
  boarded(wall, [0, length], [low, TOP], BOARDS, { every: 0.24 });
  b.use(BOARDS);
  wall.block([0, length], [low - 0.7, TOP], -0.01, back, "all");
  wall.face(
    [
      [0, 6.8, back],
      [length, 6.8, back],
      [length, TOP, back],
      [0, TOP, back],
    ],
    [0, 0, -1]
  );
  b.use(TRIM);
  wall.block([0, length], [TOP - 0.02, TOP + 0.06], 0.07, back - 0.03);

  for (const [l, r] of CURVES) {
    const line = head({ u: [l, r], y: [TOP, TOP + 0.44], rise: 0.4 });
    b.use(BOARDS);

    for (const [v, side] of [
      [0.012, 1],
      [-0.12, -1],
    ])
      wall.face(
        [[l, TOP] as const, ...line, [r, TOP] as const].map(
          ([u, y]) => [u, y, v] as const
        ),
        [0, 0, side]
      );
    laps(
      wall,
      (y) => {
        const share = Math.sqrt(Math.max(0, (TOP + 0.44 - y) / 0.44));

        return around((l + r) / 2, ((r - l) / 2) * share * 0.94);
      },
      [TOP + 0.05, TOP + 0.4],
      0x4a4a4a,
      { every: 0.18, v: 0.022 }
    );
    b.use(DEEP);
    wall.band(line, 0.09, 0.14, -0.16);
  }

  for (const [u, white] of [
    [0.13, false],
    [4.71, true],
    [length - 0.13, false],
  ] as const) {
    const [foot, up] = [low - 0.05, TOP + (white ? 0.02 : 0.16)];
    b.use(white ? WHITE : TRIM);
    wall.block(around(u, white ? 0.2 : 0.15), [foot, up], 0.08, -0.24);
    wall.face(
      [
        [u - 0.15, TOP - 1, -0.24],
        [u + 0.15, TOP - 1, -0.24],
        [u + 0.15, up, -0.24],
        [u - 0.15, up, -0.24],
      ],
      [0, 0, -1]
    );
    wall.block(around(u, 0.2), [up, up + 0.07], 0.12, -0.28);
    round(
      wall,
      [u, -0.08],
      [
        [up + 0.07, 0.07],
        [up + 0.18, 0.06],
        [up + 0.24, 0.17],
        [up + 0.38, 0.225],
        [up + 0.52, 0.17],
        [up + 0.6, 0.02],
      ],
      9
    );
  }
}

/** One bullnose over both shops, a metre past them at the lane. */
function verandah(wall: Elevation) {
  const { b, length } = wall;
  const [l, r]: Span = [0.02, length + 1];
  bullnose(wall, [l, r], {
    high: 3.95,
    low: GUTTER,
    reach: REACH,
    paint: 0xacacac,
    rib: 0xa4a4a4,
    gutter: DEEP,
  });

  // Its south end is glass in bars.
  b.use(0x3c3c3c);
  sheet(
    new Elevation(b, wall.place(l - 0.01, 0), wall.place(l - 0.01, REACH)),
    [
      [0.05, GUTTER - 0.02],
      [REACH - 0.1, GUTTER - 0.02],
      [REACH - 0.25, GUTTER + 0.4],
      [1.2, GUTTER + 0.72],
      [0.05, GUTTER + 0.84],
    ],
    -0.02
  );
  b.use(BOARDS);

  for (const way of [1, -1])
    wall.face(
      [
        [length, 3.85, 0.02 * way],
        [r, 3.85, 0.02 * way],
        [r, 4.05, 0.02 * way],
        [length, 4.05, 0.02 * way],
      ],
      [0, 0, way]
    );

  const line = [l + 0.06, 3, 5.95, 8.85, r - 0.08];
  const [out, head] = [REACH - 0.02, GUTTER - 0.1];
  b.use(TRIM);
  wall.block([l, r], [head - 0.08, head], out + 0.03, out - 0.05);

  for (const u of [l + 0.03, r - 0.03])
    wall.block(around(u, 0.04), [head - 0.08, head + 0.04], out, 0);

  for (const u of line) prop(wall, [u, out], [ground(u) - 0.3, head], 0.045);

  laces(wall, line, out, head - 0.08);
  lamps(wall, [0.6, length - 0.4], 3.02, 0.9, 2.6);
}

/** A length of shopfront between two places, along and out from the wall. */
function run(
  wall: Elevation,
  glass: PaneBuilder,
  from: Span,
  to: Span,
  {
    door = false,
    over = 2,
    seed,
  }: { door?: boolean; over?: number; seed: number }
) {
  const { b } = wall;
  const part = new Elevation(b, wall.place(...from), wall.place(...to));
  const { length } = part;
  const foot = Math.max(ground(from[0]), ground(to[0]));
  const u: Span = [0.06, length - 0.06];

  const main: Opening = {
    u: door ? [0.1, length - 0.1] : u,
    y: [foot + (door ? 0.12 : 0.72), 2.22],
  };

  const lights: Opening = { u, y: [2.32, 2.86] };
  b.use(DEEP);
  part.skin([0, length], [foot - 0.6, 3.3], 0, [main, lights], -0.12);

  if (door) {
    sashes(part, glass, main, {
      v: -0.06,
      paint: 0x464646,
      meet: 0.4,
      lit: 1,
      glow: 0x80,
      frame: 0.12,
      seed,
    });
    b.use(0x464646);
    patch(part, main.u, [main.y[0], main.y[0] + 0.75], -0.02);
  } else {
    shopWindow(part, glass, main, {
      v: -0.06,
      frame: 0x424242,
      across: 1,
      show: length > 1.2 ? "tables" : "nothing",
      glow: 0x90,
      seed,
    });
    b.use(TRIM);
    part.block([0, length], [foot + 0.64, foot + 0.72], 0.05);
    part.block([0, length], [foot - 0.4, foot + 0.12], 0.03);
  }

  sashes(part, glass, lights, {
    v: -0.06,
    paint: 0x424242,
    meet: 0,
    across: over,
    lit: 1,
    glow: 0x90,
    frame: 0.05,
    seed: seed + 1,
  });
}

function shopfronts(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const deep = -0.85;
  const end = length - 0.26;

  // 272: one window, and a door in the shade beside the white strip.
  run(wall, glass, [0.26, 0], [2.7, 0], { over: 4, seed: 272 });
  run(wall, glass, [2.7, 0], [3.3, deep], { over: 1, seed: 274 });
  run(wall, glass, [3.3, deep], [4.45, deep], {
    door: true,
    over: 1,
    seed: 276,
  });

  // 270: a door between two canted windows.
  run(wall, glass, [4.95, 0], [6.6, 0], { over: 3, seed: 280 });
  run(wall, glass, [6.6, 0], [7.2, deep], { over: 2, seed: 282 });
  run(wall, glass, [7.2, deep], [8.15, deep], {
    door: true,
    over: 1,
    seed: 284,
  });
  run(wall, glass, [8.15, deep], [8.75, 0], { over: 2, seed: 286 });
  run(wall, glass, [8.75, 0], [end, 0], { over: 3, seed: 288 });

  b.use(BOARDS);
  patch(wall, [0, length], [2.95, 3.3], 0.02);
  wall.face(
    [
      [4.46, -1, deep],
      [4.46, -1, 0],
      [4.46, 3.2, 0],
      [4.46, 3.2, deep],
    ],
    [-1, 0, 0]
  );

  // Over each way in, and its step.
  for (const [l, r] of [
    [2.7, 4.46],
    [6.6, 8.75],
  ]) {
    const [high, low] = [2.98, ground((l + r) / 2) + 0.06];

    for (const [y, up, tone] of [
      [high, -1, 0x6a6a6a],
      [low, 1, 0x585858],
    ]) {
      b.use(tone);
      wall.face(
        [
          [l, y, 0],
          [r, y, 0],
          [r, y, deep],
          [l, y, deep],
        ],
        [0, up, 0]
      );
    }

    b.use(0x808080, 0xffffff);
    wall.block(
      around((l + r) / 2, 0.08),
      [high - 0.08, high],
      deep / 2 + 0.08,
      deep / 2 - 0.08,
      "hung"
    );
  }
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const [wall] = fronts(b, LINE, FRONT);

  upstairs(wall, glass);
  verandah(wall);
  shopfronts(wall, glass);

  // The lane's side and the back are iron in level waves.
  const [lane, rear] = fronts(
    b,
    [
      [6.63, -4.58],
      [-1.85, -8.25],
      [-6.3, 1.7],
    ],
    0.05
  );

  boarded(lane, [0, lane.length], [0, TOP - 0.1], BOARDS, { every: 0.3 });
  boarded(rear, [0, rear.length], [2.2, TOP - 0.1], BOARDS, { every: 0.3 });
  plainWindows(
    lane,
    glass,
    [
      { u: [6.1, 6.95], y: [4.75, 6.55] },
      { u: [3.75, 4.55], y: [1.9, 2.9] },
    ],
    { paint: 0x9c9c9c, sill: TRIM }
  );
  plainWindows(
    rear,
    glass,
    [
      { u: [2.9, 3.75], y: [5.3, 6.6] },
      { u: [7, 7.75], y: [5.3, 6.7] },
      { u: [8.5, 9.25], y: [5.3, 6.7] },
      { u: [2.65, 3.05], y: [2.7, 3.9] },
    ],
    { paint: 0x9c9c9c, sill: TRIM }
  );

  return { solid: b.build(), glass: glass.build() };
}

export const cuba270: Civic = {
  id: "cuba-270",
  name: "270 to 272 Cuba Street",
  osm: 256784139,
  site: [1748486.6, 5426760.2, 18.1],
  gone: [
    {
      outline: [
        [2.25, 5.6],
        [6.7, -4.5],
        [9.9, -3.1],
        [5.4, 7],
      ],
      high: 9.6,
    },
  ],
  create,
};
