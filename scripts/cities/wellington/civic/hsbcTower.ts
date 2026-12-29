import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import { bar, patch, post, sheet } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// HSBC Tower on Lambton Quay (2003), where it stands over the T&G Building:
// its south wall, and the wing with the lifts and stairs in the T&G's
// courtyard. The rest is the council's block, whose glass is right.
//
// Everything's measured off the council's aerial photos (2022), which have
// both sides of the wing and its end. Its greys go by Tony Wills's photo of
// the T&G on Wikimedia Commons (2012), with the tower behind.
//
// Guessed: how far each part stands out, and what's lit. The bank's sign at
// the top is left blank. It was there in 2022, but the building has been due
// a refit since its main tenant left in 2025.

const METAL = 0x84;
const PANEL = 0x74;
const CONCRETE = 0x82;
const JOINT = 0x6a;
const TUBE = 0xa2;
const CROWN = 0x8c;
const SIGN = 0xb0;
const DARK = 0x3a;

const grey = (tone: number) => tone * 0x010101;

const STOREY = 3.78;

/** The T&G's roof: nothing under it can be seen. */
const FOOT = 32.6;

/** The tops of the tower's walls, and of the wing's. */
const TOP = 87.1;
const HIGH = 93.8;

/** The box round the top of the wing. */
const BOX: Span = [HIGH - 5.4, HIGH - 1.5];

/** The south wall's windows, west of the wing and then east of it. */
const WINDOWS: Span[] = [
  [1, 4.5],
  [5.75, 10.4],
  [11.75, 14.7],
  [27.5, 28.5],
  [29.75, 34.5],
];

const PIERS: Span[] = [
  [0, 1],
  [4.5, 5.75],
  [10.4, 11.75],
  [28.5, 29.75],
  [34.5, 35.7],
];

function south(b: ModelBuilder, glass: PaneBuilder) {
  const wall = new Elevation(b, [-18.1, -2.8], [14.4, 12]);
  const rows: Span[] = [[TOP - 8.5, TOP - 2.6]];

  for (let head = TOP - 10.15; head - 2.15 > FOOT; head -= STOREY)
    rows.push([head - 2.15, head]);

  const holes = rows.flatMap((y) => WINDOWS.map((u): Opening => ({ u, y })));
  b.use(grey(PANEL));

  for (const [side, from] of [
    [[0, 15.35], 0],
    [[26.65, 35.7], 20],
  ] satisfies [Span, number][])
    wall.skin(
      side,
      [FOOT, TOP - 1.2],
      0.14,
      holes.filter(({ u }) => u[0] >= from && u[1] <= side[1])
    );

  for (const hole of holes) {
    const [l, r] = hole.u;
    const tall = hole.y[1] - hole.y[0] > 3;

    wall.glaze(glass, hole, {
      v: 0.08,
      across: Math.max(1, Math.round((r - l) / 1.17)),
      rise: tall ? 1.95 : 0,
      lit: 0.3,
    });
  }

  // Each pier has a groove down its middle.
  b.use(grey(METAL));

  for (const [l, r] of PIERS)
    for (const half of [
      [l, (l + r) / 2 - 0.1],
      [(l + r) / 2 + 0.1, r],
    ] satisfies Span[])
      wall.block(half, [FOOT, TOP - 1.2], 0.26, 0.14, "upright");

  b.use(grey(CROWN));

  for (const run of [
    [-0.4, 15.3],
    [26.7, 36.1],
  ] satisfies Span[]) {
    bar(wall, run, [TOP - 2.2, TOP - 1.7], 0.45);
    bar(wall, run, [TOP - 1.2, TOP + 0.05], 0.4);
  }
}

/** Concrete in panels a storey high. */
function concrete(wall: Elevation, run: Span, holes: Opening[] = []) {
  wall.b.use(grey(CONCRETE));
  wall.skin(run, [FOOT, BOX[0]], 0.1, holes);
  wall.b.use(grey(JOINT));

  const parts: Span[] = holes.length
    ? [
        [run[0], holes[0].u[0]],
        [holes[0].u[1], run[1]],
      ]
    : [run];

  for (let y = BOX[0] - 3.7; y > FOOT; y -= STOREY)
    for (const part of parts) patch(wall, part, [y, y + 0.05], 0.105);
}

/** The stairs' glass, the wing's height, with a fan of bars in its head. */
function stairs(wall: Elevation, glass: PaneBuilder, [l, r]: Span) {
  const { b } = wall;
  const head = HIGH - 3.7;

  for (let y = FOOT; y < head; y += STOREY)
    wall.glaze(
      glass,
      { u: [l, r], y: [y, Math.min(y + STOREY, head)] },
      {
        v: 0.12,
        across: 6,
        rise: STOREY / 2,
        lit: 1,
        glow: 0x4c,
        behind: 0x40,
        seed: 5,
      }
    );

  // One flight a storey shows through it.
  b.use(grey(0x70), grey(0x48));

  for (let y = FOOT + 1; y + 2.7 < head; y += STOREY)
    sheet(
      wall,
      [
        [l + 0.6, y],
        [r - 0.5, y + 2.1],
        [r - 0.5, y + 2.5],
        [l + 0.6, y + 0.4],
      ],
      0.09
    );

  const middle = (l + r) / 2;
  const wide = (r - l) / 2;

  const arch = Array.from({ length: 9 }, (_, i): Span => {
    const angle = (Math.PI * i) / 8;

    return [
      middle - Math.cos(angle) * wide,
      head + Math.sin(angle) * (HIGH - 1.4 - head),
    ];
  });

  b.use(grey(DARK), grey(0x20));
  sheet(wall, arch, 0.42);
  b.use(grey(TUBE));

  for (const [u, y] of arch) {
    const [du, dy] = [u - middle, y - head];
    const long = Math.hypot(du, dy);
    const [p, q] = [(dy / long) * 0.06, (du / long) * 0.06];

    sheet(
      wall,
      [
        [middle - p, head + q],
        [middle + p, head - q],
        [u + p, y - q],
        [u - p, y + q],
      ],
      0.43
    );
  }

  bar(wall, [l, r], [head - 0.12, head + 0.05], 0.44, 0.1);

  for (const u of [l, r])
    wall.block([u - 0.12, u + 0.12], [FOOT, head], 0.24, 0, "upright");
}

/** The slim round bay of glass up the wing's end, with a ledge a storey. */
function bay(wall: Elevation, { u, y }: Opening) {
  const { b } = wall;
  const middle = (u[0] + u[1]) / 2;

  b.use(grey(DARK), grey(0x30));
  post(wall, [middle, 0], y, 0.5);
  b.use(grey(TUBE));

  for (let top = y[1] - 0.35; top > y[0]; top -= STOREY)
    post(wall, [middle, 0], [Math.max(top - 0.5, y[0]), top], 0.56);

  b.use(grey(JOINT));
  bar(wall, u, [y[1] - 0.06, y[1]], 0.3);
}

function wing(b: ModelBuilder, glass: PaneBuilder) {
  const west = new Elevation(b, [0.81, -7.13], [-10.33, 17.84]);
  const end = new Elevation(b, [-10.33, 17.84], [-0.19, 22.36]);
  const east = new Elevation(b, [-0.19, 22.36], [10.92, -2.6]);
  const slit: Opening = { u: [4.95, 6], y: [HIGH - 57.8, HIGH - 8.5] };

  concrete(west, [11.8, 17.2]);
  concrete(west, [23, west.length + 0.1]);
  concrete(end, [-0.1, end.length + 0.1], [slit]);
  concrete(east, [-0.1, 4.1]);
  concrete(east, [10, 15.5]);

  bay(end, slit);
  stairs(west, glass, [17.3, 22.9]);
  stairs(east, glass, [4.2, 9.9]);

  b.use(grey(TUBE));
  post(west, [23.95, 0.1], [FOOT, HIGH - 2], 0.5);
  post(east, [3.4, 0.1], [FOOT, HIGH - 2], 0.5);

  // The box round the top stops at the stairs' glass, where there's a sign
  // on each side.
  for (const [wall, runs, sign] of [
    [
      west,
      [
        [0, 17.2],
        [24.5, west.length + 0.4],
      ],
      [1.3, 15.3],
    ],
    [end, [[-0.4, end.length + 0.4]], undefined],
    [
      east,
      [
        [-0.4, 2.85],
        [10, east.length],
      ],
      [12.2, 26.2],
    ],
  ] satisfies [Elevation, Span[], Span | undefined][]) {
    for (const run of runs) {
      b.use(grey(CROWN));
      wall.block(run, BOX, 0.4);
      b.use(grey(JOINT));
      patch(wall, run, [BOX[0] + 1.05, BOX[0] + 1.2], 0.41);
    }

    if (!sign) continue;
    b.use(grey(SIGN));
    wall.block(sign, [HIGH - 4.15, HIGH - 1.9], 0.5, 0.4);
  }
}

export const hsbcTower: Civic = {
  id: "hsbcTower",
  name: "HSBC Tower",
  osm: 419439332,
  site: [1748705.8, 5428182.8, 2],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    south(b, glass);
    wing(b, glass);

    return { solid: b.build(), glass: glass.build() };
  },
};
