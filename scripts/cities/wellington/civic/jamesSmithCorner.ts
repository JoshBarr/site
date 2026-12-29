import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, head, type Opening, type Span } from "./elevation";
import { flat, type Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// James Smith's, the draper's, on Cuba and Manners Streets: the 1907 corner
// building with the Art Deco front it was given in 1932 to 1934, the addition
// of 1934 on Manners Street, and the shop of 1964 up Cuba Street that wears a
// rainbow of panels. Its pilasters, bays, windows and letters are from Heritage
// New Zealand's photos of 2014 and 2018 and Decoworks' of 2009, set out with
// the council's aerial photos of 2022, where the rainbow and the gym's sign are
// from too. The paint is as it was in 2018: pink, lavender, cream and mint, as
// greys. How far things stand out is a guess, and so is the sign over the
// corner door still being Rebel's.

const PINK = 0xa2a2a2;
const LAVENDER = 0x767676;
const CREAM = 0xaeaeae;
const MINT = 0x969696;
const LETTERS = 0xdcdcdc;
const CANOPY = 0x444444;

/** The corner's wall lines, left to right as they're seen from the street. */
const NORTH: Place = [-9.3, -45.8];
const CUBA_CORNER: Place = [-34.9, 11.7];
const MANNERS_CORNER: Place = [-32.7, 22.4];
const JOINT: Place = [-20.7, 33.4];
const EAST: Place = [-6.1, 45.2];

/** How far each part stands out from the council's wall. */
const PANEL = 0.14;
const EDGE = 0.3;
const PILASTER = 0.46;

/** A lavender edge beside a pilaster. */
const FILLET = 0.28;

const FOOT = 4.9;
const TOP = 21.1;

/** Only a face: what's flat on the wall, or so thin that its edges don't show. */
const panel = (e: Elevation, [l, r]: Span, [low, high]: Span, v: number) =>
  e.face(
    [
      [l, low, v],
      [r, low, v],
      [r, high, v],
      [l, high, v],
    ],
    [0, 0, 1]
  );

/** What runs from one pilaster to the next, which hide its ends. */
const ledge = (e: Elevation, u: Span, [low, high]: Span, v: number) =>
  e.moulding(
    u,
    [
      [0, low],
      [v, low],
      [v, high],
      [0, high],
    ],
    false
  );

/** A pilaster, which steps up over the parapet and has three slots in its head. */
function pilaster(e: Elevation, [l, r]: Span, tall = 0.5) {
  const middle = (l + r) / 2;
  const half = (r - l) / 2;

  e.b.use(PINK);
  e.block([l, r], [FOOT, TOP + tall * 0.5], PILASTER);
  e.block([middle - half * 0.62, middle + half * 0.62], [TOP, TOP + tall], 0.5);

  e.b.use(LAVENDER);

  for (const [off, foot] of [
    [-0.5, 17.9],
    [0, 16.1],
    [0.5, 17.9],
  ])
    e.block(
      [middle + off * half - 0.045, middle + off * half + 0.045],
      [foot, TOP + tall - 0.1],
      0.53,
      0.4,
      "upright"
    );
}

const edge = (e: Elevation, l: number, wide = FILLET) => {
  e.b.use(LAVENDER);
  e.block([l, l + wide], [FOOT, TOP + 0.12], EDGE);
};

/** What's between two bays, or a bay and a corner. */
function pier(e: Elevation, [l, r]: Span, tall?: number) {
  edge(e, l);
  edge(e, r - FILLET);
  pilaster(e, [l + FILLET, r - FILLET], tall);
}

/** The bands, the parapet's ribs and the mint panels, which every bay has. */
function dressing(e: Elevation, [l, r]: Span) {
  e.b.use(PINK);
  panel(e, [l, r], [20.05, TOP], PANEL + 0.04);

  e.b.use(LAVENDER);
  e.row([l + 0.1, r - 0.1], [20.12, TOP + 0.02], PANEL + 0.12, 0.42, 0.13);

  for (const [low, high] of [
    [19.8, 20.12],
    [16.95, 17.3],
    [13.45, 13.85],
    [11.85, 12.12],
  ])
    ledge(e, [l, r], [low, high], EDGE);

  e.b.use(MINT);
  panel(e, [l, r], [12.1, 13.5], PANEL + 0.03);
  ledge(e, [l, r], [8.0, 9.6], PANEL + 0.12);
  ledge(e, [l, r], [FOOT, 6.1], PANEL + 0.12);
}

/** One bay of the 1907 building: a pair of round heads, then a flat arch. */
function oldBay(e: Elevation, glass: PaneBuilder, bay: Span) {
  const middle = (bay[0] + bay[1]) / 2;

  const window = (
    half: number,
    y: Span,
    { at = middle, rise }: { at?: number; rise?: number } = {}
  ): Opening => ({ u: [at - half, at + half], y, rise });

  const pair = [-0.5, 0.5].map((off) =>
    window(0.31, [17.42, 19.15], { at: middle + off, rise: 0.31 })
  );

  const arched = window(0.82, [13.9, 15.65], { rise: 0.34 });
  const upper = window(0.8, [9.72, 11.35]);
  const lower = window(0.8, [6.2, 7.85]);

  dressing(e, bay);

  e.b.use(CREAM);
  e.skin(bay, [17.3, 19.8], PANEL, pair);
  e.skin(bay, [13.85, 16.95], PANEL, [arched]);
  e.skin(bay, [9.6, 11.85], PANEL, [upper]);
  e.skin(bay, [6.1, 8.0], PANEL, [lower]);
  e.band(head(arched), 0.14, PANEL + 0.06, PANEL);

  for (const hole of pair)
    e.glaze(glass, hole, { v: 0.07, across: 1, rise: 0.8 });

  for (const hole of [arched, upper, lower])
    e.glaze(glass, hole, {
      v: 0.07,
      across: 2,
      rise: (hole.y[1] - hole.y[0]) * 0.64,
    });

  // The mullion and the transom, which are painted.
  e.b.use(0xb0b0b0);

  for (const hole of [arched, upper, lower]) {
    const high = hole.y[0] + (hole.y[1] - hole.y[0]) * 0.64;

    panel(e, [middle - 0.045, middle + 0.045], hole.y, 0.1);
    panel(e, hole.u, [high - 0.045, high + 0.045], 0.1);
  }
}

/** One of 1934: steel windows four lights wide, nearly from edge to edge. */
function newBay(e: Elevation, glass: PaneBuilder, bay: Span) {
  const [l, r] = bay;

  dressing(e, bay);

  const holes = [
    [17.4, 19.4],
    [13.9, 15.7],
    [9.72, 11.75],
    [6.15, 7.95],
  ].map(([low, high]): Opening => ({
    u: [l + 0.14, r - 0.14],
    y: [low, high],
  }));

  e.b.use(CREAM);

  for (const [i, y] of [
    [17.3, 19.8],
    [13.85, 16.95],
    [9.6, 11.85],
    [6.1, 8.0],
  ].entries())
    e.skin(bay, [y[0], y[1]], PANEL, [holes[i]]);

  for (const hole of holes)
    e.glaze(glass, hole, {
      v: 0.07,
      across: 4,
      rise: (hole.y[1] - hole.y[0]) / 2,
    });
}

/** The splayed corner, with the shop's name down its middle. */
function corner(e: Elevation, glass: PaneBuilder) {
  const middle = e.length / 2;

  const bays: Span[] = [
    [1.7, 4.45],
    [e.length - 4.45, e.length - 1.7],
  ];

  for (const bay of bays) oldBay(e, glass, bay);

  // The corner's pilasters meet the ones round it, so they run on a little.
  pier(e, [-0.08, 1.7], 0.72);
  pier(e, [e.length - 1.7, e.length + 0.08], 0.72);

  edge(e, 4.45, 0.4);
  edge(e, e.length - 4.85, 0.4);

  e.b.use(0x7c7c7c);
  e.block([4.85, e.length - 4.85], [FOOT, 21.95], 0.62);

  // The letters are a hand high and stand on each other, from the parapet to
  // the canopy.
  e.b.use(LETTERS);

  [..."JAMES SMITHS CORNER"].forEach((letter, i) => {
    if (letter !== " ")
      e.letters(letter, [middle, 20.95 - i * 0.762, 0.62], 0.58, {
        weight: 0.2,
        depth: 0.03,
        flat: true,
      });
  });
}

/** The canopy round the street sides, and the stepped sign over the door. */
function canopy(b: ModelBuilder, splay: Elevation) {
  const out = 2.9;

  const line: Place[] = [
    [-26.98, -6.1],
    CUBA_CORNER,
    MANNERS_CORNER,
    JOINT,
    EAST,
  ];

  const faces = line.slice(1).map((q, i) => new Elevation(b, line[i], q));

  // Where two walls' canopies meet, a corner stands further out than either.
  const rim = line.map((p, i): Place => {
    const before = faces[i - 1] ?? faces[i];
    const after = faces[i] ?? faces[i - 1];
    const [x, z] = before.place(faces[i - 1] ? before.length : 0, 1);
    const [u, w] = after.place(faces[i] ? 0 : after.length, 1);
    const way: Place = [(x + u) / 2 - p[0], (z + w) / 2 - p[1]];
    const reach = out / (way[0] ** 2 + way[1] ** 2);

    return [p[0] + way[0] * reach, p[1] + way[1] * reach];
  });

  for (let i = 1; i < line.length; i++) {
    const corners = [line[i - 1], line[i], rim[i], rim[i - 1]];

    b.use(0x5c5c5c);
    flat(b, corners, 4.86);
    b.use(0x707070);
    flat(b, corners, 4.2, false);

    const face = new Elevation(b, rim[i - 1], rim[i]);

    b.use(i === 2 ? CANOPY : 0x545454);
    face.block([0, face.length], [4.05, 5.0], 0, -0.12);
  }

  for (const end of [0, line.length - 1]) {
    const face = new Elevation(
      b,
      end ? rim[end] : line[0],
      end ? line[end] : rim[0]
    );

    b.use(0x545454);
    face.block([0, face.length], [4.05, 5.0], 0, -0.12);
  }

  const middle = splay.length / 2;

  b.use(CANOPY);
  splay.block(
    [middle - 4.6, middle + 4.6],
    [4.05, 5.45],
    out + 0.04,
    out - 0.2
  );
  splay.block([middle - 3.4, middle + 3.4], [5.4, 5.95], out + 0.04, out - 0.2);
  splay.block(
    [middle - 1.75, middle + 1.75],
    [4.9, 6.7],
    out + 0.14,
    out - 0.3
  );

  b.use(LETTERS);
  splay.block([middle - 0.95, middle + 0.95], [5.55, 6.45], out + 0.17, out);
  b.use(0x3c3c3c);
  splay.letters("REBEL", [middle, 5.78, out + 0.175], 0.44, { flat: true });
}

/**
 * The shops under the canopy have dark fronts, whatever's over them: the glass
 * and the rooms behind it are made with the city's own (glass.ts).
 */
function shops(e: Elevation, [l, r]: Span, windows: Span[], [low, high]: Span) {
  e.b.use(0x424242);
  e.skin(
    [l, r],
    [-0.6, 4.2],
    0.1,
    windows.map((u): Opening => ({ u, y: [low, high] }))
  );

  for (const [from, to] of windows) {
    const middle = (from + to) / 2;

    // A name board over each, and a lamp in the canopy.
    e.b.use(0x545454);
    e.block([from, to], [high + 0.12, 4.12], 0.2, 0.1);
    e.b.use(0x808080, 0xffffff);
    panel(e, [middle - 0.9, middle + 0.9], [high + 0.06, high + 0.12], 0.21);
    flat(
      e.b,
      [
        e.place(middle - 0.35, 1.5),
        e.place(middle + 0.35, 1.5),
        e.place(middle + 0.35, 1.72),
        e.place(middle - 0.35, 1.72),
      ],
      4.18,
      false
    );
  }
}

const RED = 0x5a5a5a;

/** The rainbow, three panels to a bay from north to south. */
const RAINBOW = [
  [RED, RED, RED],
  [RED, RED, RED],
  [RED, RED, RED],
  [RED, RED, RED],
  [0x626262, 0x767676, 0x868686],
  [0xacacac, 0xb0b0b0, 0xacacac],
  [0x9c9c9c, 0x686868, 0x686868],
  [0x5c5c5c, 0x787878, 0x747474],
  [0x545454, 0x4a4a4a, 0x545454],
  [0x606060, 0x585858, 0x565656],
  [0xa0a0a0, 0xa4a4a4],
];

const COLUMNS = [
  2.96, 6.75, 10.5, 14.3, 18.1, 21.85, 25.65, 29.5, 33.3, 37.1, 40.9, 43.2,
];

function rainbow(e: Elevation) {
  RAINBOW.forEach((greys, i) => {
    const [l, r] = [COLUMNS[i] + 0.1, COLUMNS[i + 1] - 0.1];
    const wide = (r - l) / greys.length;

    greys.forEach((grey, k) => {
      const u: Span = [l + wide * k + 0.03, l + wide * (k + 1) - 0.03];

      e.b.use(grey);

      for (const y of [
        [11.18, 13.02],
        [7.45, 9.2],
        [4.1, 5.52],
      ])
        panel(e, u, [y[0], y[1]], 0.1);

      // The last bay's lower windows are filled in too.
      if (i === RAINBOW.length - 1) panel(e, u, [5.72, 7.2], 0.1);
    });
  });

  e.b.use(0xb8b8b8);

  for (const y of [13.02, 11.02, 9.24, 7.24, 5.54])
    e.block([COLUMNS[0], COLUMNS[11]], [y, y + 0.17], 0.2);

  for (const [i, u] of COLUMNS.entries()) {
    e.b.use(i === 4 ? RED : 0xa8a8a8);
    e.block([u - 0.11, u + 0.11], [4, 13.2], 0.34);
  }

  // The fins of the stairs' window at its north end.
  e.b.use(0xb8b8b8);

  for (const y of [
    12.7, 12.05, 11.2, 10.8, 10.1, 8.95, 8.3, 7.4, 6.95, 6.4, 5.2,
  ])
    e.block([1.4, 2.85], [y, y + 0.1], 0.3);

  e.b.use(RED);
  e.block([3.1, 14.2], [4.35, 5.5], 0.24);
  e.b.use(LETTERS);
  e.letters("jetts", [7.0, 4.7, 0.24], 0.62, { depth: 0.05 });
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  const cuba = new Elevation(b, NORTH, CUBA_CORNER);
  const splay = new Elevation(b, CUBA_CORNER, MANNERS_CORNER);
  const manners = new Elevation(b, MANNERS_CORNER, JOINT);
  const later = new Elevation(b, JOINT, EAST);

  const cubaBays: Span[] = [
    [45.0, 47.95],
    [49.45, 52.4],
    [53.9, 56.85],
    [58.35, 61.25],
  ];

  for (const bay of cubaBays) oldBay(cuba, glass, bay);

  pier(cuba, [43.4, 45.0]);

  for (let i = 1; i < cubaBays.length; i++)
    pier(cuba, [cubaBays[i - 1][1], cubaBays[i][0]]);

  pier(cuba, [61.25, cuba.length + 0.08], 0.72);

  corner(splay, glass);

  const mannersBays: Span[] = [
    [1.75, 4.85],
    [6.3, 9.4],
    [10.95, 14.1],
  ];

  for (const bay of mannersBays) oldBay(manners, glass, bay);

  pier(manners, [-0.08, 1.75], 0.72);
  pier(manners, [4.85, 6.3]);
  pier(manners, [9.4, 10.95]);
  pier(manners, [14.1, 15.75]);

  const laterBays: Span[] = [
    [0.9, 4.05],
    [5.45, 8.55],
    [9.9, 13.05],
    [14.45, 17.55],
  ];

  for (const bay of laterBays) newBay(later, glass, bay);

  pier(later, [-0.6, 0.9]);

  for (let i = 1; i < laterBays.length; i++)
    pier(later, [laterBays[i - 1][1], laterBays[i][0]]);

  pier(later, [17.55, later.length]);

  shops(
    cuba,
    [43.45, cuba.length + 0.03],
    [
      [44.65, 48.41],
      [49.29, 53.41],
      [54.29, 57.91],
      [58.79, 61.91],
    ],
    [0.36, 3.25]
  );
  shops(
    splay,
    [-0.03, splay.length + 0.03],
    [
      [0.94, 4.46],
      [5.54, 9.66],
    ],
    [0.24, 3.52]
  );
  shops(
    manners,
    [-0.03, manners.length],
    [
      [0.92, 4.94],
      [5.84, 9.86],
      [10.97, 15.19],
    ],
    [0.36, 3.25]
  );
  shops(
    later,
    [0, later.length],
    [
      [0.62, 4.45],
      [5.27, 9.0],
      [9.9, 13.44],
      [14.25, 18.08],
    ],
    [0.36, 3.25]
  );

  canopy(b, splay);
  rainbow(cuba);

  return { solid: b.build(), glass: glass.build() };
}

export const jamesSmithCorner: Civic = {
  id: "jamesSmithCorner",
  name: "James Smith Corner",
  osm: 260864068,
  site: [1748830.5, 5427408.7, 4.1],
  create,
};
