import { random2 } from "../random";
import { shrubs } from "../vegetation/shrubs";
import {
  GROUND_FERNS,
  STRAPPY,
  undergrowth as clumps,
} from "../vegetation/undergrowth";

// Prepared byte = model index << 2 | height class.
const SHADED = 1;

/** Least and most a clump stands, m, by level: shaded, low gap, tall gap. */
const HEIGHTS = [
  [1.2, 2.4],
  [1.5, 3.2],
  [2.2, 4.6],
];

/** The clump in a cell of bush, if it is one: `cell` is the page's byte. */
export function undergrowth(cell: number, gx: number, gz: number) {
  const level = cell & 3;

  if (!level) return null;
  const shaded = level === SHADED;
  const kind = cell >> 2;
  const species = clumps[kind];
  const [least, most] = HEIGHTS[level - 1];
  const size = random2(gx, gz, 14);
  const natural = species.height - species.root;

  return {
    kind: shrubs.length + kind,
    // From the cell's corner, as a share of its side.
    x: 0.15 + random2(gx, gz, 15) * 0.7,
    z: 0.15 + random2(gx, gz, 16) * 0.7,
    height:
      // These don't get any taller for having the light to themselves.
      kind === GROUND_FERNS || kind === STRAPPY
        ? natural * (0.8 + size * 0.7)
        : least + (most - least) * size,
    // However tall, it fills its cell and runs into the next.
    radius: species.radius * (0.95 + random2(gx, gz, 4) * 0.25),
    shaded,
  };
}

/** A surveyed shrub, at its measured place and height. */
export function surveyed(sample: number, gx: number, gz: number) {
  const height = 0.85 + (sample & 15) * 0.15;

  return {
    kind: (sample >> 4) & 3,
    x: ((sample >> 6) & 1) / 2,
    z: (sample >> 7) / 2,
    height,
    radius: height * (0.53 + random2(gx, gz, 4) * 0.36),
    shaded: false,
  };
}
