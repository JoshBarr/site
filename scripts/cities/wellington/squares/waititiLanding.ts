import type { Vec } from "../../../../src/components/scene/models/builder";
import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { chance, Shore } from "../monuments/shore";
import type { Monument } from "../monuments/types";
import {
  ground,
  IRON,
  inside,
  plans,
  scattered,
  tuft,
  unit,
} from "./parliamentParts";

// Wai-titi Landing, on the corner of Molesworth Street and Lambton Quay: two
// tall posts on either side of a path, lawn round them and sedge round that.
//
// The path, the lawns and the beds are OpenStreetMap's, checked against the
// council's aerial photo of 2025. The posts' shape, each like half a waka stood
// on its end with its flat side to the path, and the wooden block to read by
// are off a photo on Wikimedia Commons ("Pou Whenua by Ra Vincent 03"), and
// the posts' 6.3 m is the lidar's. What's carved on them, which has faces in
// it, is left off.
//
// Guessed: the two benches, only seen from above, and how tall the sedge is.

/** Each post, and which way the path is from it. */
const POSTS: [at: Plan, way: Plan][] = [
  [
    [-97.3, 786.1],
    [-0.8, -0.6],
  ],
  [
    [-100.3, 784.3],
    [0.8, 0.6],
  ],
];

/** How far up a post, and its half width and depth there, m. */
const HULL: [up: number, half: number, deep: number][] = [
  [-0.3, 0.6, 0.72],
  [2.2, 0.62, 0.76],
  [4, 0.6, 0.74],
  [5.1, 0.47, 0.62],
  [5.8, 0.28, 0.42],
  [6.3, 0.05, 0.08],
];

const posts: Monument = {
  id: "waititiPosts",
  name: "The two posts at Wai-titi Landing",
  site: Shore.site([-98.8, 785.2]),
  create() {
    const s = new Shore([-98.8, 785.2]);

    for (const [p, [x, y]] of POSTS) {
      const h = ground(p);

      const at = (along: number, out: number, up: number) =>
        s.at([p[0] - y * along - x * out, p[1] + x * along - y * out], h, up);

      // Flat on the path's side and round on the other.
      const ring = ([up, half, deep]: (typeof HULL)[number]) =>
        Array.from({ length: 8 }, (_, i): Vec => {
          const angle = (i / 7) * Math.PI;

          return at(Math.cos(angle) * half, Math.sin(angle) * deep - 0.25, up);
        });

      s.use(0xb4b4b4);
      s.b.loft(HULL.map(ring));
      s.use(0x6a6a6a).post(p, h - 0.2, 0.28, 1.5, [x, y]);
    }

    const block: Plan = [-98.9, 782.1];
    s.use(0x5c5c5c).post(block, ground(block) - 0.2, 1.05, 0.62, [0.6, -0.8]);

    // Slatted seats with no back, along the footpath.
    for (const [p, q] of [
      plans([-104.35, 781], [-103.55, 782.9]),
      plans([-105.7, 778.3], [-104.95, 780.2]),
    ]) {
      const [x, y] = unit(p, q);
      const [low, high] = [ground(p), ground(q)];

      const at = ([e, n]: Plan, h: number, out: number, up: number) =>
        s.at([e + y * out, n - x * out], h, up);

      s.use(0x525252);

      for (const out of [-0.17, 0, 0.17])
        s.beam(at(p, low, out, 0.45), at(q, high, out, 0.45), 0.14, 0.06);
      s.use(IRON);

      for (const end of [p, q])
        s.beam(
          s.at(end, ground(end), -0.2),
          s.at(end, ground(end), 0.42),
          0.1,
          0.3
        );
    }

    return s.build();
  },
};

const EAST = plans(
  [-88.9, 774.6],
  [-87.3, 778],
  [-86.4, 781.4],
  [-86.7, 785.2],
  [-87.9, 789],
  [-92.1, 799],
  [-93.6, 801.2],
  [-95, 801.4],
  [-96, 800.5],
  [-97.6, 797],
  [-99.2, 792.9],
  [-95.8, 791.7],
  [-93.3, 790.8],
  [-92.1, 788.8],
  [-91.3, 787.2],
  [-91.1, 785.6],
  [-91.1, 783],
  [-92.1, 780.4],
  [-92.6, 779.6]
);

const SOUTH = plans(
  [-94.9, 777.5],
  [-96.2, 777],
  [-101.7, 775],
  [-103.4, 775],
  [-104.9, 775.9],
  [-105.9, 776.7],
  [-109.8, 765],
  [-110.8, 759.4],
  [-107, 760.4],
  [-93.4, 770.5],
  [-90.9, 772.5]
);

/** Dark flax, in clumps among it. */
const FLAX = plans(
  [-94.8, 795.8],
  [-91, 791.5],
  [-99, 773.7],
  [-105.2, 771],
  [-108, 765.3],
  [-89.5, 780.8]
);

/** Sedge planted in rows, near enough, with the flax stood up out of it. */
const bed = (id: string, ring: Plan[], site: Plan, seed: number): Monument => ({
  id,
  name: "The sedge at Wai-titi Landing",
  site: Shore.site(site),
  create() {
    const s = new Shore(site);
    const any = chance(seed);

    for (const p of scattered(ring, 0.6, any)) {
      const flax = FLAX.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.8);

      if (!flax) tuft(s, p, 0.66 + 0.24 * any(), any, 0x686868);
    }

    for (const [e, n] of FLAX.filter((q) => inside(ring, q)))
      for (let i = 0; i < 6; i++)
        tuft(
          s,
          [e + Math.cos(i * 1.05) * 0.5, n + Math.sin(i * 1.05) * 0.5],
          1.15 + 0.3 * any(),
          any,
          0x3c3c3c
        );

    return s.build();
  },
});

export const waititiLanding: Monument[] = [
  posts,
  bed("waititiSedgeEast", EAST, [-92, 788], 31),
  bed("waititiSedgeSouth", SOUTH, [-102, 769], 47),
];
