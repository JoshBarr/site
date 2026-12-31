import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { backed, between, leaves, ribs, walls } from "./courtenayEast";
import { awning, edged, flank, SUNK } from "./courtenayParts";
import { moved, sashes, shops } from "./cubaParts";
import type { Elevation, Opening, Span } from "./elevation";
import { around, patch, post } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// 30-36 Courtenay Place, on the corner of Allen Street: a long plastered front
// of 1900 over one deep black verandah, nine tall sashes in pale surrounds,
// and grey pilasters with stepped heads.
//
// The upper front and the shops at its right end are off an agent's photos of
// next door (Bayleys, 2024) and another's from the air (CBRE). Where its
// windows are, and Allen Street's, is off the council's textured survey.
//
// Guessed: Allen Street under the verandah, and the shops in the middle.
// They're behind trees or in the dark in every photo. So is the last window
// on Allen Street, which is there to match the rest.

const WALL = 0x7e7e7e;
const PILASTER = 0x959595;
const TRIM = 0xb0b0b0;
const SASH = 0x4c4c4c;
const BLACK = 0x3e3e3e;
const TIMBER = 0x4e4e4e;

const FOOT = -0.9;
const DECK = 4.29;
const HEAD = 9.72;

/** Allen Street, the corner's splay, and Courtenay Place. */
const WALLS: readonly Place[] = [
  [-7.05, -12.15],
  [-15.24, 5.65],
  [-14.49, 6.75],
  [6.79, 11.89],
];

/** The council's slab, its edge. Next door's goes on from the end of it. */
const EDGE: readonly Place[] = [
  [-9.49, -13.76],
  [-18.86, 6.07],
  [-19, 7.33],
  [-18.6, 8.57],
  [-17.98, 9.32],
  [6, 15.36],
];

const SOUTH: readonly Span[] = [
  [1.5, 2.4],
  [3.75, 4.65],
  [6.55, 7.45],
  [8.35, 9.25],
  [10.75, 11.65],
  [13.25, 14.15],
  [15.15, 16.05],
  [17.8, 18.7],
  [19.85, 20.75],
];

const WEST: readonly Span[] = [
  [1.4, 2.3],
  [4.85, 5.75],
  [7.9, 8.85],
  [10.95, 11.85],
  [14.3, 15.25],
  [16.75, 17.65],
];

/** A flat pilaster, its head in three steps, each narrower. */
function stepped(wall: Elevation, u: number) {
  wall.b.use(PILASTER);
  wall.block(around(u, 0.24), [4.55, 8.5], 0.1, 0, "upright");
  wall.block(around(u, 0.33), [8.5, 8.66], 0.18);
  wall.block(around(u, 0.24), [8.66, 8.98], 0.16);
  wall.block(around(u, 0.29), [8.98, 9.06], 0.18);
  wall.block(around(u, 0.13), [9.06, 9.24], 0.14);
}

function upper(
  wall: Elevation,
  glass: PaneBuilder,
  windows: readonly Span[],
  pilasters: readonly number[]
) {
  const { b, length } = wall;
  const holes = windows.map((u): Opening => ({ u, y: [5.85, 8.2] }));

  b.use(WALL);
  wall.skin([0, length], [4.05, HEAD - 0.2], 0, holes, SUNK - 0.06);

  // It's black under the verandah.
  b.use(BLACK);
  patch(wall, [0, length], [3.4, 4.05], 0);

  for (const hole of holes) {
    const [l, r] = hole.u;
    sashes(wall, glass, hole, {
      v: SUNK,
      paint: SASH,
      meet: 0.5,
      lit: 0.3,
      frame: 0.06,
    });
    b.use(TRIM);
    wall.surround(hole, 0.2, 0.08);
    wall.block([l - 0.26, r + 0.26], [8.36, 8.46], 0.13);
    wall.block([l - 0.24, r + 0.24], [5.72, 5.85], 0.15);
    wall.block([l - 0.26, r + 0.26], [5.46, 5.72], 0.07);
  }

  // The string course the sills stand on, faded to the wall's own grey.
  b.use(0x8a8a8a);
  wall.block([0, length], [5.36, 5.46], 0.05);

  for (const u of pilasters) stepped(wall, u);
}

function street(front: Elevation, glass: PaneBuilder) {
  const { b, length } = front;
  shops(
    front,
    glass,
    [
      { span: [2.5, 5.5], over: 3, seed: 361 },
      { span: [6.2, 8.9], door: [7.1, 8.1], over: 3, seed: 363 },
      { span: [9.5, 12.1], door: [11, 12], over: 3, seed: 341 },
      { span: [12.6, 15], over: 2, seed: 343 },
    ],
    {
      foot: () => -0.1,
      top: 3.05,
      tone: BLACK,
      frame: 0x545454,
      transom: 0.55,
      back: -0.18,
    }
  );

  // White doors by the corner, and the stairs' beside the last shop's.
  leaves(
    front,
    glass,
    { u: [0.35, 1.95], y: [-0.08, 2.75] },
    { count: 2, paint: 0xb0b0b0, v: 0.02, panel: 0.16, seed: 360 }
  );
  b.use(0x9a9a9a);
  front.block([15.85, 17.25], [-0.5, 3.05], 0.05);
  b.use(0x747474);
  front.block([16, 17.1], [-0.1, 2.05], 0.08);
  b.use(0x505050);
  patch(front, around(16.55, 0.012), [-0.1, 2.05], 0.086);
  sashes(
    front,
    glass,
    { u: [16, 17.1], y: [2.15, 2.95] },
    { v: 0.07, paint: 0x9a9a9a, meet: 0, lit: 0.6, seed: 31 }
  );

  // Dark timber doors that fold, and the blank board over them.
  b.use(TIMBER);
  front.block([17.45, 20.95], [-0.5, 3.35], 0.04);
  leaves(
    front,
    glass,
    { u: [17.65, 18.85], y: [-0.08, 2.75] },
    { count: 1, paint: TIMBER, v: 0.08, panel: 0.22, over: 0.6, seed: 301 }
  );
  leaves(
    front,
    glass,
    { u: [18.95, 20.8], y: [-0.08, 2.75] },
    { count: 3, paint: TIMBER, v: 0.08, panel: 0.22, over: 0.6, seed: 301 }
  );
  b.use(0x484848);
  front.block([17.6, 20.85], [2.78, 3.2], 0.22);

  // Round iron columns stand between the shops, the last of them stripped.
  for (const [u, tone] of [
    [2.2, 0x3c3c3c],
    [9.2, 0x3c3c3c],
    [15.42, 0x3c3c3c],
    [length - 0.55, 0x7a7a7a],
  ]) {
    b.use(tone);
    front.block(around(u, 0.24), [-0.5, 0.25], 0.42);
    post(front, [u, 0.18], [0.25, 3.3], 0.15);
    front.block(around(u, 0.22), [3.3, 3.45], 0.4);
  }
}

function side(front: Elevation, glass: PaneBuilder) {
  shops(
    front,
    glass,
    [
      { span: [0.6, 3.1], over: 3, seed: 368 },
      { span: [4, 6.8], door: [4.9, 5.9], over: 3, seed: 369 },
      { span: [7.6, 10.4], over: 3, seed: 370 },
      { span: [11.2, 14], over: 3, seed: 371 },
      { span: [14.8, 18.8], door: [16.2, 17.4], over: 4, seed: 372 },
    ],
    {
      foot: (u) => -0.5 + u * 0.016,
      top: 3.05,
      tone: BLACK,
      frame: 0x5a5a5a,
      transom: 0.55,
      back: -0.18,
    }
  );
}

export const courtenay30: Civic = {
  id: "courtenay-30",
  name: "30 to 36 Courtenay Place",
  osm: 293131762,
  site: [1749239.6, 5427126.1, 3],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const line = moved(WALLS, 0.25);
    const [west, splay, south] = walls(b, line);

    upper(west, glass, WEST, [0.4, 3.55, 6.85, 9.6, 13.1, 16]);
    upper(splay, glass, [], [splay.length / 2]);
    upper(south, glass, SOUTH, [0.4, 5.6, 9.98, 12.45, 17, 21.45]);
    side(west, glass);
    street(south, glass);

    // The corner itself, under the verandah.
    b.use(BLACK);
    patch(splay, [0, splay.length], [FOOT, 3.4], 0);
    splay.block([0.2, splay.length - 0.2], [FOOT, 4], 0.14);
    b.use(0x545454);
    splay.block([0.34, splay.length - 0.34], [0.5, 2.6], 0.17, 0.14);

    // One coping goes all the way round, over the council's own.
    for (const wall of [west, splay, south]) {
      b.use(TRIM);
      wall.block([-0.02, wall.length + 0.02], [9.5, HEAD], 0.12, -0.42);
      b.use(WALL);
      backed(wall, [0, wall.length], [9.4, HEAD], -0.42);
    }

    b.use(WALL);
    flank(west, 0, -1, [FOOT, HEAD], 0);
    flank(south, south.length, 1, [FOOT, HEAD], 0);

    // The verandah: tarred iron on top, dark boards under it and round it.
    const inner = [line[0], line[1], line[1], line[2], line[2], line[3]];
    b.use(0x565656);
    between(b, inner, EDGE, DECK + 0.03);
    b.use(0x4a4a4a);
    between(b, inner, EDGE, 4.01, false);
    b.use(0x4c4c4c);
    ribs(south, [0, south.length], DECK + 0.045, [0.05, 3.2], 1.1);
    edged(b, EDGE, [3.62, 4.42], BLACK);

    awning(south, [0, south.length], {
      slab: [4.01, 4.32],
      out: 3.4,
      lamps: [3.6, 8.4, 13, 18.6],
      stays: [0.4, 5.6, 9.98, 12.45, 17, 21.45].map((u) => [u, 7.9] as const),
      stay: 0x9a9a9a,
    });
    awning(west, [0, west.length], {
      slab: [4.01, 4.32],
      out: 2.7,
      lamps: [3, 9, 15],
      stays: [0.4, 6.85, 13.1].map((u) => [u, 7.9] as const),
      stay: 0x9a9a9a,
    });

    return { solid: b.build(), glass: glass.build() };
  },
};
