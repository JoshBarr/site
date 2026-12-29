import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { finished, Spot } from "./forms";
import type { Monument } from "./types";

// Tower of Light on Cobham Drive, by Andrew Drummond, of 2005: a drum with
// vanes that the wind turns, over a cage of neon rings that light up one by
// one as it blows harder.
//
// It's from the Sculpture Trust's photo from below at night and one on
// Wikimedia Commons by day, with where it stands from the council's aerial
// photo of 2025. The Trust gives it as 9 m by 2 m. All of its rings are lit
// here, as they are in the Trust's photo, and how bright is by eye.
//
// x is east and z is south.

const STEEL = 0x484848;
const VANE = 0x8c8c8c;
const TUBE = 0x7c7c7c;
const CONCRETE = 0x8a8a8a;

const RINGS = 10;

const around = (sides: number, r: number, y: number): Vec[] =>
  Array.from({ length: sides + 1 }, (_, i): Vec => {
    const angle = (i / sides) * Math.PI * 2;

    return [Math.sin(angle) * r, y, Math.cos(angle) * r];
  });

export const towerOfLight: Monument = {
  id: "towerOfLight",
  name: "Tower of Light",
  site: [1751010, 5424485, 3.13],
  clear: 2.5,
  create() {
    const b = new ModelBuilder();
    const s = new Spot(b, { at: [0.15, 0, -0.5] });
    s.use(CONCRETE).turned(
      [
        [-0.6, 1.1],
        [0.12, 1.02],
      ],
      16
    );
    s.use(STEEL, 0x161616).turned(
      [
        [0.1, 0.29],
        [7.1, 0.23],
      ],
      14
    );

    // The cage: uprights on arms from the post, and the rings round them.
    const [low, high] = [3.62, 6.98];
    s.use(STEEL);

    for (let i = 0; i < 8; i++) {
      const angle = ((i + 0.5) / 8) * Math.PI * 2;
      const [x, z] = [Math.sin(angle) * 0.86, Math.cos(angle) * 0.86];
      s.bar([x, low - 0.05, z], [x, high, z], 0.024, 4);

      if (i % 2) continue;

      for (const y of [low + 0.12, 5.3, high - 0.1])
        s.bar([x * 0.25, y, z * 0.25], [x, y, z], 0.024, 4);
    }

    for (let i = 0; i < RINGS; i++) {
      const y = low + ((high - low - 0.12) * i) / (RINGS - 1);
      s.use(TUBE, 0xf0f0f0).wire(around(20, 0.94, y), 0.024);
      s.use(STEEL).wire(around(20, 0.87, y - 0.05), 0.018);
    }

    // The rotor: a floor and a lid, and curved vanes between, open at the sides.
    for (const [y0, y1] of [
      [7.08, 7.14],
      [8.94, 9],
    ])
      s.turned(
        [
          [y0, 0.86],
          [y1, 0.86],
        ],
        20
      );
    s.use(STEEL).bar([0, 7.1, 0], [0, 8.96, 0], 0.09, 8);

    for (let i = 0; i < 8; i++) {
      const turn = (i / 8) * Math.PI * 2;

      const at = (r: number, bend: number, y: number): Vec => [
        Math.sin(turn + bend) * r,
        y,
        Math.cos(turn + bend) * r,
      ];

      const edge = [
        [0.5, 0],
        [0.7, 0.1],
        [0.85, 0.42],
      ];

      s.use(i % 2 ? VANE : STEEL).loft(
        edge.map(([r, bend]) => [
          at(r, bend, 7.12),
          at(r, bend, 8.96),
          at(r + 0.012, bend + 0.05, 8.96),
          at(r + 0.012, bend + 0.05, 7.12),
        ])
      );
    }

    return finished(b, undefined, 40);
  },
};
