import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { curve, finished, Spot } from "./forms";
import type { Monument } from "./types";

// SkyBlues in Post Office Square, by Bill Culbert, of 2006: seven steel masts
// with blue neon looped round their upper halves.
//
// Where each stands is from the start of its shadow in the council's aerial
// photo of 2025, and their heights from the shadows' lengths and from photos
// on Wikimedia Commons by day and at night. The loops are made up, after the
// photos: each mast has three tubes that wander round it.
//
// It isn't on the list, but it's as tall as the trees there and it lights up
// the way to the wharves, so the square looks empty without it.
//
// x is east and z is south.

const STEEL = 0xa2a2a2;
const COLLAR = 0x8a8a8a;
const TUBE = 0xa8a8a8;
const NEON = 0xf4f4f4;

const MASTS: readonly (readonly [x: number, z: number, high: number])[] = [
  [1.5, -0.6, 11.9],
  [0.1, 0.3, 12.2],
  [3.1, 0.05, 11.3],
  [1.0, 1.75, 12.3],
  [-1.55, 3.15, 14],
  [3.5, 2.3, 12],
  [1.4, 4.05, 12.6],
];

export const skyBlues: Monument = {
  id: "skyBlues",
  name: "SkyBlues",
  site: [1748825, 5428093, 1.62],
  clear: 3.5,
  create() {
    const b = new ModelBuilder();
    const s = new Spot(b);

    MASTS.forEach(([x, z, high], i) => {
      const thick = (y: number) => 0.2 - (0.09 * y) / high;
      s.use(STEEL).turned(
        [-0.6, high * 0.42, high].map((y) => [y, thick(y), thick(y), x, z]),
        12
      );
      s.use(COLLAR).turned(
        [high * 0.42, high * 0.42 + 0.05].map((y) => [
          y,
          thick(y) + 0.012,
          thick(y) + 0.012,
          x,
          z,
        ]),
        12
      );

      const low = high * 0.43;
      s.use(TUBE, NEON);

      for (let tube = 0; tube < 3; tube++) {
        const line: Vec[] = [];
        const phase = i * 1.9 + tube * 2.1;

        for (let step = 0; step <= 14; step++) {
          const t = step / 14;

          // Round it one way and back again, near it and then well out.
          const angle = phase + 2.6 * Math.sin(step * 1.15 + phase) + t * 2;
          const out = 0.36 + 0.24 * (1 + Math.sin(step * 2.3 + phase * 1.7));

          line.push([
            x + Math.sin(angle) * out,
            low + (high + 0.12 - low) * t + 0.22 * Math.sin(step * 1.9 + phase),
            z + Math.cos(angle) * out,
          ]);
        }

        s.wire(curve(line, 42), 0.019, 3);
      }
    });

    return finished(b);
  },
};
