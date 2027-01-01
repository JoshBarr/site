import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { HEADLAND, SAND, sandLevel, SLABS, WALK } from "../waterfront/freyberg";
import { chance, level, PALE, Shore, UNDER } from "./shore";
import type { Monument } from "./types";

// The headland at Freyberg Beach, by Isthmus: stepped concrete slabs round a
// square of sand, down into the harbour on three sides, with rocks tipped at
// either end. Each slab's where LINZ's aerial photo of 2025 has it, as high as
// its lidar has it. The joints halfway up them are off photos, and the rocks are
// as many and as big as they are there, but each is made up.

const MIDDLE: Plan = [876, -496];

/** The greys, 0 to 255, of dry concrete and of what the tide gets to. */
const DRY = 0x8a;
const WET = 0x56;
const SAND_GREY = 0x929292;

/** How deep the pour at the top of each slab is, m. */
const POUR = 0.26;

export const freybergHeadland: Monument = {
  id: "freybergHeadland",
  name: "Freyberg Beach's headland",
  site: Shore.site(MIDDLE),
  clear: 24,
  create() {
    const s = new Shore(MIDDLE);
    const any = chance(23);

    for (const [u0, u1, v0, v1, h] of SLABS) {
      const at = (inset: number): Plan[] => [
        HEADLAND(u0 + inset, v0 + inset),
        HEADLAND(u1 - inset, v0 + inset),
        HEADLAND(u1 - inset, v1 - inset),
        HEADLAND(u0 + inset, v1 - inset),
      ];

      const wet = Math.min(Math.max((1 - h) / 0.6, 0), 1);
      const own = DRY + (any() - 0.5) * 16;
      const tone = own + (WET - own) * wet;
      const grey = (by: number) => Math.round(tone * by) * 0x10101;

      if (h < 0.5) {
        s.deck(at(0), h, { foot: UNDER, side: grey(0.75) }, grey(1));
        continue;
      }

      // Two pours, with a groove between them.
      s.deck(at(0), h, { foot: h - POUR, side: grey(0.86) }, grey(1));
      s.deck(at(0.035), h - POUR + 0.01, { foot: UNDER, side: grey(0.72) });
    }

    // It lies a little over the ground where the headland ends.
    s.deck(SAND, sandLevel, { up: 0.05 }, SAND_GREY);

    // The apron between the headland and the walkway, down off its boards.
    const down = ([e, n]: Plan) => {
      const [a, b] = WALK(30, 6.7);
      const [c, d] = WALK(30, 7.7);

      return level(
        [
          [0, 1.62],
          [1.2, 1.4],
          [3, 1.07],
        ],
        Math.max((e - a) * (c - a) + (n - b) * (d - b), 0)
      );
    };

    s.use(0x9c9c9c).sloped(
      [
        WALK(27.4, 6.7),
        WALK(27.8, 8.9),
        HEADLAND(-3.6, -6.3),
        HEADLAND(-2.4, -6.3),
        HEADLAND(-2.4, -13),
        WALK(36, 9),
        WALK(36, 6.75),
      ],
      down,
      ([e, n]) => {
        const [a, b] = WALK(30, 6.7);
        const [c, d] = WALK(30, 7.7);

        return (e - a) * (c - a) + (n - b) * (d - b);
      },
      [0.7, 1.2, 2.1, 3]
    );

    // The ledge between the boards and the sand.
    s.deck(
      [WALK(36, 6.7), WALK(36, 9), WALK(50, 9), WALK(50, 6.9)],
      1.13,
      { foot: 0.4, side: 0x7a7a7a, up: 0.06 },
      PALE
    );

    // The landing under the wharf's side, and the two steps up from it.
    for (const [u0, u1, h] of [
      [19.9, 23.4, 0.84],
      [23.4, 24, 0.92],
      [24, 28, 1],
    ])
      s.deck(
        [WALK(u0, 6.3), WALK(u0, 8.9), WALK(u1, 8.9), WALK(u1, 6.3)],
        h,
        { foot: UNDER, side: 0x5a5a5a },
        0x7e7e7e
      );
    s.use(0xb4b4b4).railing([WALK(20.4, 6.55), WALK(27, 6.65)], 0.95, {
      rails: [1],
      tall: 1,
      gap: 2.2,
    });

    // Rocks: between the wharf and the steps, and where the concrete ends.
    const heap = (
      ring: [u: number, v: number][],
      size: number,
      top: (u: number, v: number) => number
    ) => {
      const [us, vs] = [ring.map(([u]) => u), ring.map(([, v]) => v)];

      const inside = (u: number, v: number) =>
        ring.reduce((odd, [a, b], i) => {
          const [c, d] = ring[(i + 1) % ring.length];

          return b > v !== d > v && u < ((c - a) * (v - b)) / (d - b) + a
            ? !odd
            : odd;
        }, false);

      for (let u = Math.min(...us); u < Math.max(...us); u += size * 0.86)
        for (let v = Math.min(...vs); v < Math.max(...vs); v += size * 0.86) {
          const [x, y] = [u + any() * size * 0.5, v + any() * size * 0.5];

          if (inside(x, y))
            s.boulder(
              HEADLAND(x, y),
              top(x, y),
              size * (0.85 + 0.6 * any()),
              any
            );
        }
    };

    heap(
      [
        [-2.6, -6.2],
        [-2.6, 3.4],
        [-4.4, 6.6],
        [-7.4, 7],
        [-9.8, 3.4],
        [-8.4, -1],
        [-5.6, -6.2],
      ],
      1.45,
      (u, v) => 0.55 - 0.13 * Math.max(v, 0) - 0.05 * Math.max(-u - 4, 0)
    );
    heap(
      [
        [16.2, -34.6],
        [18.2, -34.6],
        [18.4, -32.9],
        [20.4, -31],
        [21.4, -36],
        [19.8, -40],
        [16.6, -40],
      ],
      0.85,
      (u, v) => 0.95 - 0.16 * (u - 16) + 0.03 * (-34 - v)
    );

    return s.build();
  },
};
