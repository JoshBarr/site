import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { curve, finished, type Joint, Spot } from "./forms";
import type { Monument } from "./types";

// The Zephyrometer in Evans Bay, by Phil Price, of 2003: a needle 26 m long,
// balanced on a weight, that leans over with the wind.
//
// Its parts are from photos on Wikimedia Commons, from four sides, and where
// the post stands from the council's aerial photo of 2025. The needle's
// length is as published. It was struck by lightning in 2014 and put back as
// it was the year after. How far it leans here, in an easy northerly, is
// made up.
//
// x is east and z is south.

const ORANGE = 0x7e7e7e;
const POST = 0x464646;
const CONCRETE = 0x8a8a8a;

/** The needle's lean, to the south, in degrees. */
const LEAN = 11;

export const zephyrometer: Monument = {
  id: "zephyrometer",
  name: "Zephyrometer",
  site: [1750351, 5425031, 2.7],
  clear: 3,
  create() {
    const b = new ModelBuilder();
    // Here x is from the post toward the needle.
    const s = new Spot(b, { at: [1.9, 0, 0], facing: 270 });
    s.use(CONCRETE).turned(
      [
        [-0.8, 1.05],
        [0.1, 1.0],
      ],
      16
    );
    s.use(POST).turned(
      [
        [0.05, 0.62, 0.62, 0, 0.02],
        [0.14, 0.62, 0.62, 0, 0.02],
        [0.2, 0.46, 0.46, 0, 0.02],
        [6.7, 0.3, 0.3, 0, 0.4],
        [6.78, 0.26, 0.26, 0, 0.4],
      ],
      14
    );

    // The yoke: a flat hoop round behind the weight, up to a pin on each side.
    const pivot: Vec = [0, 7.1, 2.05];

    const hoop = (side: number): Joint[] =>
      curve(
        [
          [0, 6.32, 0.72],
          [side * 0.42, 6.42, 0.86],
          [side * 0.72, 6.78, 1.24],
          [side * 0.76, 7.06, 1.7],
          [side * 0.76, 7.12, 2.08],
        ],
        9
      ).map(([x, y, z], i): Joint => [x, y, z, 0.055, 0.21 - i * 0.012]);

    for (const side of [-1, 1]) {
      s.limb(hoop(side), { sides: 6, side: [1, 0, 0] });
      s.use(CONCRETE).bar(
        [side * 0.68, pivot[1], pivot[2]],
        [side * 0.84, pivot[1], pivot[2]],
        0.07,
        8
      );
      s.use(POST);
    }

    // It swings about the pins, leaning away from the wind.
    const lean = (LEAN * Math.PI) / 180;

    const up = (along: number, wide: number): Joint => [
      -Math.sin(lean) * along,
      pivot[1] + Math.cos(lean) * along,
      pivot[2],
      wide,
    ];

    s.use(ORANGE).limb(
      [
        up(-1.36, 0.16),
        up(-1.33, 0.32),
        up(-1.2, 0.5),
        up(-0.96, 0.63),
        up(-0.6, 0.68),
        up(-0.12, 0.68),
        up(0.08, 0.6),
        up(0.16, 0.42),
        up(0.2, 0.31),
      ],
      { sides: 18, side: [0, 0, 1], round: false }
    );
    s.limb([up(0.1, 0.31), up(8, 0.215), up(17, 0.105), up(24.6, 0.014)], {
      sides: 12,
      side: [0, 0, 1],
      round: false,
    });

    return finished(b, undefined, 50);
  },
};
