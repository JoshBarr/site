import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Panes } from "../civic/quayParts";
import { Spot } from "./forms";
import type { Monument } from "./types";

// The glass canopy over the footpath on the corner of Waterloo Quay and
// Whitmore Street, which the council's survey has as a solid block, like a hut.
//
// Its outline, its ribs and the dip along its middle are from the council's
// aerial photo of 2025 and its textured survey of 2022. No photo shows it from
// the side, so the row of posts under the dip is a guess.
//
// The site is the footpath under its middle. In its own metres x runs north
// east along the kerb, and z comes out toward the road.

const STEEL = 0x8e8e8e;
const GLASS = { tone: 0.4, day: 0.3, night: 0.2, mesh: 0 };

/** Half its length and width, m, and how high it is in the dip and out of it. */
const LONG = 4.75;
const WIDE = 2.05;
const DIP = 2.72;
const EDGE = 3;

const RIBS = 10;
const POSTS = [-2.1, 0.45, 3];

export const quayCanopy: Monument = {
  id: "quayCanopy",
  name: "Waterloo Quay glass canopy",
  site: [1748983.35, 5428463.6, 1.83],
  gone: [
    {
      outline: [
        [1.35, -5],
        [-4.55, 2.5],
        [-1.35, 5],
        [4.55, -2.4],
      ],
      high: 3.4,
      dark: true,
    },
  ],
  create() {
    const b = new ModelBuilder();
    const s = new Spot(b, { facing: 128 });
    const panes = new Panes();

    s.use(STEEL);

    for (const side of [-1, 1]) {
      const over = 0.05;
      const out = side * WIDE;

      panes.sheet(
        [
          s.at([-LONG, DIP + over, 0]),
          s.at([LONG, DIP + over, 0]),
          s.at([LONG, EDGE + over, out]),
          s.at([-LONG, EDGE + over, out]),
        ],
        [0, 1, 0],
        RIBS,
        2,
        GLASS
      );
      s.bar([-LONG, EDGE, out], [LONG, EDGE, out], 0.05, 4);

      for (let i = 0; i <= RIBS; i++) {
        const x = -LONG + (2 * LONG * i) / RIBS;
        s.bar([x, DIP, 0], [x, EDGE, out], 0.035, 4);
      }
    }

    s.bar([-LONG, DIP - 0.06, 0], [LONG, DIP - 0.06, 0], 0.08, 4);

    for (const x of POSTS) s.bar([x, -0.5, 0], [x, DIP, 0], 0.07, 8);

    return { solid: b.build(), glass: panes.build() };
  },
};
