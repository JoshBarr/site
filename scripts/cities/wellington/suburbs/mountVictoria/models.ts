import type { Plan } from "../../../../../src/components/scene/port/wharfPlan";
import { between, Shore } from "../../monuments/shore";
import type { Monument } from "../../monuments/types";

// What's only on Mount Victoria: the gun and the story boards at the summit, and
// the garden of poles on the walk below it.
//
// Where they are and how big across is off the council's aerial photo of 2025.
// The boards' height is by their shadows in it. The gun's height and the poles'
// are guesses, and there's no writing on anything.

const PALE = 0xb4b4b4;
const IRON = 0x303030;
const STONE = 0x848484;
const POLE = 0x454545;

const TERRACE: Plan = [1180, -1264];

/** Each board from end to end, and the ground there, m over the sea. */
const BOARDS: [from: Plan, to: Plan, h: number][] = [
  [[1181.8, -1252.8], [1183.7, -1249.3], 179.9],
  [[1174.3, -1267.2], [1176.2, -1263.7], 179.55],
  [[1177.3, -1264.5], [1179.4, -1265.7], 179.55],
  [[1179.4, -1278], [1182, -1273.3], 179.4],
];

const boards: Monument = {
  id: "mountVictoriaBoards",
  name: "the story boards on Mount Victoria's summit",
  site: Shore.site(TERRACE),
  create() {
    const s = new Shore(TERRACE);

    for (const [from, to, h] of BOARDS) {
      s.use(PALE).bar([from, to], [-0.14, 0.14], [h, h], [-0.2, 2.2]);
      // Its dark face, both sides, short of its ends.
      const face = [between(from, to, 0.06), between(from, to, 0.94)];
      s.use(0x585858).bar(face, [-0.16, 0.16], [h, h], [0.5, 2]);
    }

    return s.build();
  },
};

const GUN: Plan = [1204, -1226];

const gun: Monument = {
  id: "mountVictoriaGun",
  name: "the gun on Mount Victoria",
  site: Shore.site(GUN),
  create() {
    const s = new Shore(GUN);
    const h = 186.55;
    const way: Plan = [-0.83, 0.55];

    const along = (t: number, off = 0): Plan => [
      GUN[0] + way[0] * t - way[1] * off,
      GUN[1] + way[1] * t + way[0] * off,
    ];

    // Two cheeks on a stone bed, stepped down to the breech.
    s.use(STONE).bar(
      [along(-1.7), along(1.2)],
      [-0.7, 0.7],
      [h, h],
      [-0.3, 0.3]
    );
    s.use(0x505050);

    for (const side of [-0.42, 0.42]) {
      s.bar(
        [along(-1.2, side), along(0.8, side)],
        [-0.09, 0.09],
        [h, h],
        [0.3, 0.72]
      );
      s.bar(
        [along(-0.45, side), along(0.75, side)],
        [-0.09, 0.09],
        [h, h],
        [0.72, 1.02]
      );
    }

    const tube = (from: number, to: number, r: number, up: number) =>
      s.b.cylinder(
        s.at(along(from), h, up),
        s.at(along(to), h, up + (to - from) * 0.05),
        r
      );

    s.use(IRON);
    s.b.sides = 10;
    tube(-1.35, 0.1, 0.27, 1.02);
    tube(0.1, 1.85, 0.19, 1.09);
    tube(1.75, 1.9, 0.23, 1.17);
    tube(-1.6, -1.35, 0.1, 1.01);

    return s.build();
  },
};

const POLES: Plan = [1094, -1429];

/** The rows of poles: from, to, and how many. */
const ROWS: [from: Plan, to: Plan, count: number][] = [
  [[1096.2, -1423.3], [1098.2, -1423.9], 3],
  [[1095, -1424.9], [1098.4, -1425.5], 4],
  [[1094, -1426.5], [1098.2, -1427.3], 5],
  [[1093.2, -1428.2], [1097.6, -1429], 5],
  [[1092.2, -1430], [1096.6, -1430.8], 5],
  [[1091, -1431.8], [1095.2, -1432.5], 5],
  [[1090, -1433.6], [1093.6, -1434.2], 4],
  [[1089.8, -1435.3], [1092, -1435.7], 3],
];

const poles: Monument = {
  id: "mountVictoriaPoles",
  name: "the garden of poles on Mount Victoria",
  site: Shore.site(POLES),
  create() {
    const s = new Shore(POLES);
    const h = ([, n]: Plan) => 153.45 + (n + 1436) * 0.05;
    s.use(POLE);

    ROWS.forEach(([from, to, count], row) => {
      for (let i = 0; i < count; i++) {
        const p = between(from, to, i / (count - 1));
        // Cut off at all sorts of heights.
        const tall = 1.3 + 0.16 * ((row * 3 + i * 5) % 6);
        s.post(p, h(p) - 0.2, tall + 0.2, 0.2, [0.3, 1]);
      }
    });

    return s.build();
  },
};

export const mountVictoriaModels: Monument[] = [boards, gun, poles];
