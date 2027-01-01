import {
  type Plan,
  QUAYS,
} from "../../../../src/components/scene/port/wharfPlan";
import { beside, between, DARK, PALE, Shore, spaced, UNDER } from "./shore";
import type { Monument } from "./types";

// The west side of Whairepo Lagoon: the wall and timber walk by Jervois Quay,
// then the wharf on piles under the City to Sea Bridge, with its landing stage.
//
// Off the council's aerial photo of 2025 and its lidar, with the piles, the
// kerbs and the posts from the user's photos of the bridge.

const MIDDLE: Plan = [-60, -300];

const [EDGE, WHARF] = QUAYS.lagoon.map(({ path }) => path);

/** The deck's level, and the walk's, m. */
const WALK = 1.46;

/** The wharf, as far as the concrete it runs up on to. */
const DECK: Plan[] = [
  [-60.2, -310.6],
  [-59, -324.3],
  [-58.9, -326],
  [-57.5, -338.8],
  [-60, -339.2],
  [-61, -329.5],
  [-61.9, -320],
  [-62.4, -310.6],
];

/** What's outside its middle kerb, which goes down to the path by the water. */
const LOWER: Plan[] = [
  [-59, -324.3],
  [-56.4, -324.3],
  [-55.2, -332],
  [-54, -341.5],
  [-56.9, -341.5],
  [-57.5, -338.8],
  [-58.9, -326],
];

const down = ([, n]: Plan) =>
  1.42 - 0.56 * Math.min(Math.max((-327 - n) / 13.5, 0), 1);

/** Posts with white caps, where the photos have them. */
const POSTS: Plan[] = [
  [-60.2, -314],
  [-59.9, -317.3],
  [-59.4, -321],
  [-59, -324.4],
  [-61.4, -321.2],
  [-61, -324.7],
  [-60.5, -328.1],
  [-60.1, -331.6],
  [-59.7, -335.2],
  [-58.8, -326.1],
  [-58.5, -327.9],
  [-58, -331],
  [-57.6, -334.8],
  [-56.2, -325.9],
  [-55.5, -331.1],
  [-55.2, -334.5],
  [-54.7, -338],
];

/** Taller piles, out in the water. */
const PILES: [...Plan, number][] = [
  [-56.4, -324, 3.4],
  [-54.4, -327.4, 3.3],
  [-52.9, -321.9, 3.6],
  [-58.2, -324.1, 3],
];

export const lagoonWest: Monument = {
  id: "lagoonWest",
  name: "Whairepo Lagoon's west side",
  site: Shore.site(MIDDLE),
  create() {
    const s = new Shore(MIDDLE);
    const { b } = s;

    // The wall, its coping, and the walk behind it.
    s.use(0x7a7a7a).bar(EDGE, [-0.05, 0.5], [UNDER, WALK]);
    s.use(PALE).bar(EDGE, [-0.1, 0.45], [WALK - 0.12, WALK], [0, 0.06]);
    const walk = spaced(beside(EDGE, 1.5), 1.2);

    for (let i = 1; i < walk.length; i++) {
      // Not past the corner, where it's concrete.
      const timber = walk[i][1] > -284;
      s.use(timber ? [0x7a7a7a, 0x727272][i % 2] : 0x868686);
      s.sweep(
        [walk[i - 1], walk[i]],
        [
          [-1.06, WALK],
          [1.1, WALK],
          [1.1, WALK - 0.4],
        ],
        { open: true }
      );
    }

    // Piles stand against the bottom of it.
    s.use(DARK);

    for (const p of spaced(beside(EDGE, -0.2), 4.4))
      b.cylinder(s.at(p, UNDER - 0.8), s.at(p, 0.75), 0.16);

    // The wharf: boards, the beams round it, and piles.
    s.deck(DECK, WALK + 0.02, { foot: WALK - 0.35, side: 0x565656 }, 0x808080);
    s.deck(LOWER, down, { foot: 0.5, side: 0x565656, up: 0.02 }, 0x7a7a7a);
    s.use(0x5c5c5c);

    for (let n = -311.4; n > -338; n -= 0.85) {
      const e = -60.2 - (n + 311) * 0.09;
      s.beam(
        s.at([e - 2.05, n], WALK + 0.02, 0.004),
        s.at([e - 0.05, n - 0.06], WALK + 0.02, 0.004),
        0.035,
        0.012
      );
    }

    const kerb = (path: Plan[], level: (p: Plan) => number) =>
      s
        .use(0x8b8b8b)
        .bar(
          path,
          [-0.14, 0.14],
          [(i) => level(path[i]), (i) => level(path[i])],
          [0.14, 0.36]
        );

    const level = () => WALK;
    kerb(DECK.slice(0, 2), level);
    kerb(DECK.slice(2, 4), level);
    kerb(DECK.slice(4, 7), level);
    kerb(LOWER.slice(1, 4), down);

    for (const p of spaced(WHARF, 3.4)) {
      s.use(0x4c4c4c);
      b.cylinder(s.at(p, UNDER - 1.2), s.at(p, down(p) - 0.28), 0.17);
    }

    for (const p of spaced(beside(WHARF, 2.4), 3.4)) {
      s.use(0x444444);
      b.cylinder(s.at(p, UNDER - 1.2), s.at(p, down(p) - 0.28), 0.17);
    }

    for (const p of POSTS) {
      const h = p[0] > -58.7 ? down(p) : WALK;
      s.use(0x868686);
      b.cylinder(s.at(p, h, -0.4), s.at(p, h, 1.05), 0.15);
      s.use(0xcfcfcf);
      b.cylinder(s.at(p, h, 1.05), s.at(p, h, 1.11), 0.17);
    }

    for (const [e, n, h] of PILES) {
      s.use(0x787878);
      b.cylinder(s.at([e, n], UNDER - 1.4), s.at([e, n], h), 0.19);
      s.use(0xcfcfcf);
      b.cylinder(s.at([e, n], h), s.at([e, n], h, 0.07), 0.21);
    }

    // The fender that runs out past the end of it.
    s.use(0x6c6c6c).beam(
      s.at([-55, -331.2], 1.2),
      s.at([-52.9, -322], 1.2),
      0.35,
      0.4
    );

    // The pontoon and its gangway. It floats at half tide.
    const raft: Plan[] = [
      [-59.85, -311.4],
      [-57.9, -311.1],
      [-57, -319.4],
      [-59, -319.7],
    ];

    s.deck(raft, 0.5, { foot: -0.1, side: 0xb4b4b4 }, 0x6e6e6e);
    s.use(0xc8c8c8);

    for (const t of [0.12, 0.5, 0.88]) {
      const p = between(raft[1], raft[2], t);
      s.post([p[0] + 0.1, p[1]], 0.05, 0.6, 0.22, [0.1, 1]);
    }

    const [from, to]: Plan[] = [
      [-57.6, -324.4],
      [-58.2, -318.9],
    ];

    s.use(0xa8a8a8).beam(s.at(from, WALK), s.at(to, 0.55), 0.95, 0.12);

    for (const side of [-0.45, 0.45]) {
      const across = ([e, n]: Plan): Plan => [e + side, n + side * 0.1];

      const at = (t: number, up: number) =>
        s.at(across(between(from, to, t)), WALK + (0.55 - WALK) * t, up);

      s.use(0xc0c0c0);

      for (const up of [0.5, 1]) s.beam(at(0, up), at(1, up), 0.05);

      for (let k = 0; k <= 4; k++) s.beam(at(k / 4, 0), at(k / 4, 1), 0.05);

      for (let k = 0; k < 4; k++)
        s.beam(at(k / 4, 0), at((k + 1) / 4, 1), 0.035);
    }

    return s.build();
  },
};
