import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, bar, patch } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Wellesley: the old Wellesley Club of 1925 to 1927, red brick over a
// ground floor of stone blocks, with stone round its windows. Its two street
// fronts are from a photo by Ballofstring (Wikimedia Commons, 2015), and their
// sizes and where the windows are from the council's aerial photos of 2022.
// Guessed: how far things stand out, the pattern of the balconies' ironwork,
// the badge between the floors, which is too small to make out, and that the
// canopy over the door is still as it was in 2015. The dormers and the backs
// are the council's own.

const BRICK = 0x545454;
const PALE = 0x9c9c9c;
const STONE = 0x8c8c8c;
const JOINT = 0x5e5e5e;
const LEAD = 0x6e6e6e;
const IRON = 0x3c3c3c;
const CANVAS = 0x3e3e3e;

/** The windows' heads and sills on the three floors over the stone one. */
const FIRST: Span = [5.9, 8.4];
const SECOND: Span = [9.95, 12.4];

const STONE_TOP = 4.95;
const HALF = 0.525;

interface Front {
  bays: readonly number[];
  /** Which bays have a gable over them on the first floor. */
  gables: readonly number[];
  /** Which have a ledge over them on the second. */
  ledges: readonly number[];
  arches: readonly number[];
  /** Plain windows and doors in the stone. */
  plain: readonly Opening[];
  balcony: Span;
  /** The ends of the wall, where a cornice runs on to meet the next. */
  corner: "left" | "right";
  ground: number;
}

function dress(wall: Elevation, glass: PaneBuilder, front: Front) {
  const { b, length } = wall;
  const { bays, gables, ledges, arches, plain, balcony, corner } = front;

  const run = (out: number): Span =>
    corner === "left" ? [-out, length] : [0, length + out];

  // The ground floor: stone blocks, with arches cut in them.
  const holes: Opening[] = [
    ...arches.map((u) => ({
      u: around(u, 0.68),
      y: [0.75, 3.5] as const,
      rise: 0.68,
    })),
    ...plain,
  ].toSorted((p, q) => p.u[0] - q.u[0]);

  b.use(STONE);
  wall.skin(run(0.1), [front.ground, STONE_TOP], 0.1, holes, -0.02);
  b.use(JOINT);

  for (let y = 0.35; y < 4.6; y += 0.47) {
    let from = 0;

    for (const { u, y: rise } of [
      ...holes,
      { u: [length, length] as const, y: [-9, 9] as const },
    ]) {
      if (rise[0] > y || rise[1] + 0.15 < y) continue;

      const gap = rise[1] > 5 ? 0 : 0.12;
      patch(wall, [from, u[0] - gap], [y, y + 0.05], 0.115);
      from = u[1] + gap;
    }
  }

  for (const hole of holes) {
    wall.glaze(glass, hole, { v: 0.05, across: 3, rise: 0.46, lit: 0.8 });

    if (!hole.rise) continue;

    // The long wedges round an arch, and its keystone.
    const middle = (hole.u[0] + hole.u[1]) / 2;
    b.use(JOINT);

    for (const turn of [-1.15, -0.75, -0.35, 0.35, 0.75, 1.15]) {
      const [x, y] = [Math.sin(turn), Math.cos(turn)];

      wall.face(
        [
          [middle + x * 0.7 - y * 0.02, 2.82 + y * 0.7, 0.12],
          [middle + x * 0.7 + y * 0.02, 2.82 + y * 0.7, 0.12],
          [middle + x * 1.35 + y * 0.02, 2.82 + y * 1.35, 0.12],
          [middle + x * 1.35 - y * 0.02, 2.82 + y * 1.35, 0.12],
        ],
        [0, 0, 1]
      );
    }

    b.use(STONE);
    wall.block(around(middle, 0.13), [3.42, 4.3], 0.2, 0.1);
  }

  b.use(STONE);
  bar(wall, run(0.16), [front.ground, 0.3], 0.16, 0.1);
  wall.moulding(run(0.26), [
    [0.1, 4.66],
    [0.2, 4.78],
    [0.26, 4.86],
    [0.26, STONE_TOP],
    [0, 5.05],
  ]);

  // Stone lines round the brick: under the first floor and under the attic.
  b.use(PALE);
  bar(wall, run(0.07), [5.62, 5.86], 0.07);
  wall.moulding(run(0.16), [
    [0, 13.86],
    [0.08, 13.92],
    [0.16, 14.12],
    [0, 14.2],
  ]);

  bays.forEach((u, bay) => {
    const hole = (y: Span): Opening => ({ u: around(u, HALF), y });

    b.use(PALE);
    wall.surround(hole(FIRST), 0.2, 0.1);
    wall.surround(hole(SECOND), 0.22, 0.1);
    wall.block(around(u, 0.88), [9.78, 9.95], 0.16);

    if (ledges.includes(bay)) wall.block(around(u, 0.92), [12.62, 12.86], 0.24);

    // The hoods over the first floor stand on brackets.
    wall.block(around(u, 0.72), [8.6, 8.92], 0.12);

    for (const side of [-1, 1])
      wall.block(around(u + side * 0.68, 0.09), [8.2, 8.92], 0.24);

    b.use(LEAD);

    if (gables.includes(bay)) {
      wall.block(around(u, 0.98), [8.92, 9.04], 0.36);
      b.use(PALE);
      wall.shape(
        [
          [u - 0.88, 9.04],
          [u + 0.88, 9.04],
          [u, 9.5],
        ],
        0.14
      );
      b.use(LEAD);
      wall.band(
        [
          [u - 0.98, 9.04],
          [u, 9.52],
          [u + 0.98, 9.04],
        ],
        0.12,
        0.36
      );
    } else {
      wall.block(around(u, 0.98), [8.92, 9.12], 0.36);
    }
  });

  // The cornice, with its dentils, and blocks of stone in the brick over it.
  b.use(PALE);
  bar(wall, run(0.08), [16.3, 16.5], 0.08);
  wall.row(run(0.2), [16.5, 16.68], 0.2, 0.34, 0.17, 0);
  b.use(LEAD);
  wall.moulding(run(0.75), [
    [0, 16.68],
    [0.28, 16.68],
    [0.34, 16.86],
    [0.66, 16.94],
    [0.75, 17.2],
    [0.75, 17.3],
    [0, 17.5],
  ]);

  b.use(PALE);
  const middles = bays.slice(1).map((u, i) => (u + bays[i]) / 2);
  let from = run(0.05)[0];

  for (const u of [...middles, run(0.05)[1] + 0.4]) {
    patch(wall, [from, u - 0.4], [17.45, 18.5], 0.05);
    from = u + 0.4;
  }

  b.use(BRICK);

  for (const u of middles) patch(wall, around(u, 0.4), [17.45, 18.5], 0.03);

  b.use(LEAD);
  wall.block(run(0.12), [18.5, 18.66], 0.12, -0.35);

  // The balcony, on brackets, and its railing.
  const [l, r] = balcony;
  const reach = 1.05;

  b.use(LEAD);
  wall.block(balcony, [4.98, 5.12], reach);

  for (const u of bays.filter((at) => at > l && at < r))
    wall.moulding(
      around(u, 0.14),
      [
        [0.1, 4.3],
        [0.24, 4.4],
        [0.8, 4.86],
        [0.86, 4.98],
        [0.1, 4.98],
      ],
      true
    );

  b.use(IRON);
  wall.block(balcony, [6.02, 6.08], reach, reach - 0.05);
  wall.row([l, r], [5.12, 6.02], reach - 0.02, 0.24, 0.045);
  wall.row([l, r], [5.12, 6.02], reach - 0.03, 2.2, 0.1, reach - 0.1);
  patch(wall, balcony, [5.76, 5.8], reach - 0.015);

  for (const u of [l, r]) {
    wall.block(around(u, 0.025), [6.02, 6.08], reach);

    for (let v = 0.2; v < reach; v += 0.24)
      wall.block(around(u, 0.02), [5.12, 6.02], v + 0.04, v);
  }
}

function build() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const maginnity = new Elevation(b, [-9.66, 14.11], [15.24, -2.82]);
  const ballance = new Elevation(b, [15.24, -2.82], [6.72, -15.28]);

  dress(maginnity, glass, {
    bays: [3.15, 7.7, 10.6, 13.5, 16.6, 19.45, 22.4, 26.95],
    gables: [0, 7],
    ledges: [0, 7],
    arches: [7.7, 10.6, 13.5, 16.6, 19.45, 22.4],
    plain: [
      { u: around(3.15, 0.65), y: [0, 2.9] },
      { u: around(26.95, 0.62), y: [0.9, 3.3] },
    ],
    balcony: [6.1, 24.1],
    corner: "right",
    ground: -1.2,
  });

  dress(ballance, glass, {
    bays: [2.2, 4.85, 7.75, 10.5, 13.22],
    gables: [2],
    ledges: [2],
    arches: [4.85, 7.75, 10.5],
    plain: [
      { u: around(2.2, 0.55), y: [-0.4, 3.2] },
      { u: around(13.22, 0.5), y: [0.9, 3.2] },
    ],
    balcony: [3.4, 14.3],
    corner: "left",
    ground: -1.1,
  });

  // Sunk panels between the attic's windows on Ballance Street.
  b.use(0x4e4e4e);

  for (const u of [0.85, 3.52, 6.3, 9.12, 11.86, 14.4])
    ballance.block(around(u, 0.42), [14.5, 15.75], 0.03);

  // Drainpipes, with boxes at the top.
  for (const u of [5.4, 24.7]) {
    maginnity.block(around(u, 0.08), [-1, 16], 0.2);
    maginnity.block(around(u, 0.2), [15.7, 16.2], 0.32);
  }

  // The badge between the floors: a shield, and ribbons either side of it.
  b.use(PALE);
  maginnity.shape(
    [
      [14.72, 9.2],
      [15.05, 8.85],
      [15.38, 9.2],
      [15.38, 9.85],
      [14.72, 9.85],
    ],
    0.14
  );

  for (const [from, to] of [
    [13.7, 14.6],
    [15.5, 16.4],
  ])
    maginnity.block([from, to], [9.2, 9.42], 0.07);

  canopy(b, maginnity);

  return { solid: b.build(), glass: glass.build() };
}

/** The barrel canopy over the door, the awning by it, and the flagpoles. */
function canopy(b: ModelBuilder, wall: Elevation) {
  const [middle, half, spring, reach] = [18.9, 1.6, 2.4, 5];
  const steps = 10;

  const arch = Array.from({ length: steps + 1 }, (_, i): Span => {
    const angle = (Math.PI * i) / steps;

    return [middle - Math.cos(angle) * half, spring + Math.sin(angle) * half];
  });

  b.use(CANVAS);

  for (let i = 1; i < arch.length; i++) {
    const [[p, y], [q, z]] = [arch[i - 1], arch[i]];
    const out = [(p + q) / 2 - middle, (y + z) / 2 - spring] as const;

    for (const side of [1, -1])
      wall.face(
        [
          [p, y, 0.12],
          [q, z, 0.12],
          [q, z, reach],
          [p, y, reach],
        ],
        [out[0] * side, out[1] * side, 0]
      );
  }

  for (const u of [middle - half, middle + half])
    wall.block(around(u, 0.03), [spring - 0.4, spring], reach, 0.12);

  b.use(0xb8b8b8, 0x303030);

  for (const facing of [1, -1])
    wall.face(
      arch.map(([u, y]) => [u, y, reach] as const),
      [0, 0, facing]
    );

  b.use(IRON);
  wall.letters("WELLESLEY", [middle, spring + 0.42, reach + 0.01], 0.36, {
    weight: 0.13,
    depth: 0.01,
    flat: true,
  });
  wall.letters("BOUTIQUE HOTEL", [middle, spring + 0.13, reach + 0.01], 0.19, {
    weight: 0.13,
    depth: 0.01,
    flat: true,
  });
  wall.band(
    [
      [middle - 0.34, spring + 1.36],
      [middle - 0.14, spring + 0.94],
      [middle + 0.14, spring + 1.36],
      [middle + 0.34, spring + 0.94],
    ],
    0.05,
    reach + 0.02,
    reach
  );

  for (const u of [middle - half, middle + half])
    wall.block(around(u, 0.05), [-0.8, spring], reach, reach - 0.1);

  // The awning over the door at the far end.
  b.use(CANVAS);
  wall.moulding(
    [1.5, 4.8],
    [
      [1.9, 1.95],
      [1.9, 2.25],
      [0.12, 3.7],
      [0.12, 3.6],
      [1.84, 2.2],
    ],
    true
  );

  // Two poles lean out over the balcony, with their flags hanging.
  for (const u of [14.6, 17.4]) {
    const [foot, tip] = [wall.at([u, 5.2, 1]), wall.at([u - 0.8, 8.1, 2.9])];

    b.use(PALE).cylinder(foot, tip, 0.045);

    const spot = (t: number, down: number) =>
      wall.at([u - 0.8 * t, 5.2 + 2.9 * t - down, 1 + 1.9 * t]);

    b.use(u < 16 ? 0xa8a8a8 : 0x4e4e4e);

    for (const inside of [wall.at([u + 3, 6, 2]), wall.at([u - 3, 6, 2])])
      b.quad(
        inside,
        spot(0.94, 0),
        spot(0.94, 1.5),
        spot(0.62, 1.55),
        spot(0.52, 0.1)
      );
  }
}

export const wellesley: Civic = {
  id: "wellesley",
  name: "The Wellesley",
  osm: 256795594,
  site: [1748834.6, 5428477.9, 2],
  create: build,
};
