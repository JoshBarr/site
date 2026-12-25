import { random2 } from "../../../src/components/scene/random";
import {
  GROUND_FERNS,
  REGROWTH,
  STRAPPY,
  THICKET,
  TREE_FERNS,
} from "../../../src/components/scene/vegetation/undergrowth";

/** Shares of thicket, regrowth, tree ferns, ground ferns and strap leaves. */
type Mix = [number, number, number, number, number];

const KINDS = [THICKET, REGROWTH, TREE_FERNS, GROUND_FERNS, STRAPPY];

/** In a gap and in the shade, by kind of bush. */
const MIXES: [gap: Mix, shade: Mix][] = [
  // Native
  [
    [0.36, 0.1, 0.26, 0, 0.28],
    [0.26, 0.04, 0.22, 0.22, 0.26],
  ],
  // Kānuka and gorse
  [
    [0.2, 0.57, 0.07, 0, 0.16],
    [0.24, 0.38, 0.05, 0.17, 0.16],
  ],
  // Pine
  [
    [0.4, 0.22, 0.18, 0, 0.2],
    [0.3, 0.1, 0.14, 0.28, 0.18],
  ],
  // Gullies and thick planting in town
  [
    [0.5, 0.16, 0.1, 0, 0.24],
    [0.46, 0.1, 0.07, 0.15, 0.22],
  ],
];

// Keep the light/height class in the low bits. Replace the survey's
// habitat in the high bits with the actual model for this cell.
export function resolvePlant(cell: number, gx: number, gz: number) {
  const level = cell & 3;

  if (!level) return 0;
  const shaded = level === 1;
  const mix = MIXES[cell >> 2][shaded ? 1 : 0];

  // Ferns keep to patches, so some of the draw is shared by a 32 m square.
  let pick =
    (random2(gx, gz, 12) * 0.7 + random2(gx >> 3, gz >> 3, 13) * 0.3) % 1;

  let i = 0;

  while (i < mix.length - 1 && pick >= mix[i]) pick -= mix[i++];

  const kind = KINDS[i];

  return (kind << 2) | level;
}
