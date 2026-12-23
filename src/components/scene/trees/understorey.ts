import { random2 } from "../random";
import { shrubs } from "../vegetation/shrubs";
import {
  GROUND_FERNS,
  REGROWTH,
  THICKET,
  TREE_FERNS,
  undergrowth as clumps,
} from "../vegetation/undergrowth";

// What grows on the bush floor. The lidar gives a tree at each high point of
// the canopy, and scripts/trees/build_understorey.py says where that leaves
// bare ground: how open it is overhead, and in what kind of bush. The clumps
// are made up here, the same each time for a cell, in the mix Wellington's
// regenerating bush has. The shares are guesses, by eye.

// Must match build_understorey.py: bush << 2 | level, 0 for no bush.
const SHADED = 1;

/** Least and most a clump stands, m, by level: shaded, low gap, tall gap. */
const HEIGHTS = [
  [1.2, 2.4],
  [1.5, 3.2],
  [2.2, 4.6],
];

/** Shares of thicket, regrowth, tree ferns and ground ferns. */
type Mix = [number, number, number, number];

const KINDS = [THICKET, REGROWTH, TREE_FERNS, GROUND_FERNS];

/** In a gap and in the shade, by kind of bush. */
const MIXES: [gap: Mix, shade: Mix][] = [
  // Native
  [
    [0.54, 0.16, 0.3, 0],
    [0.42, 0.06, 0.24, 0.28],
  ],
  // Kānuka and gorse
  [
    [0.27, 0.65, 0.08, 0],
    [0.3, 0.45, 0.05, 0.2],
  ],
  // Pine
  [
    [0.5, 0.28, 0.22, 0],
    [0.38, 0.12, 0.16, 0.34],
  ],
  // Gullies and thick planting in town
  [
    [0.68, 0.2, 0.12, 0],
    [0.62, 0.12, 0.08, 0.18],
  ],
];

/** The clump in a cell of bush, if it is one: `cell` is the page's byte. */
export function undergrowth(cell: number, gx: number, gz: number) {
  const level = cell & 3;

  if (!level) return null;
  const shaded = level === SHADED;
  const mix = MIXES[cell >> 2][shaded ? 1 : 0];

  // Ferns keep to patches, so some of the draw is shared by a 32 m square.
  let pick =
    (random2(gx, gz, 12) * 0.7 + random2(gx >> 3, gz >> 3, 13) * 0.3) % 1;

  let i = 0;

  while (i < mix.length - 1 && pick >= mix[i]) pick -= mix[i++];

  const kind = KINDS[i];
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
      kind === GROUND_FERNS
        ? natural * (0.8 + size * 0.7)
        : least + (most - least) * size,
    // However tall, it fills its cell and runs into the next.
    radius: species.radius * (0.92 + random2(gx, gz, 4) * 0.28),
    shaded,
  };
}
