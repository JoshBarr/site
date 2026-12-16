import type { Node } from "three/webgpu";
import {
  float,
  interleavedGradientNoise,
  max,
  screenCoordinate,
  smoothstep,
  varying,
  vec2,
} from "three/tsl";

type Scalar = Node<"float">;

function ramp(start: number, end: number, distance: number) {
  const t = Math.max(0, Math.min(1, (distance - start) / (end - start)));

  return t * t * (3 - 2 * t);
}

function noise() {
  return interleavedGradientNoise(screenCoordinate.xy);
}

/**
 * Overlapping distance LOD for instanced meshes sharing one material, then
 * a separately batched impostor. The runtime mesh reach can cut across any
 * mesh transition. The impostor takes the bottom of the same noise interval
 * so even a three-way overlap assigns each sample to exactly one draw.
 */
export function compileTransitions<Mesh extends string, Card extends string>(
  meshes: readonly [
    { id: Mesh },
    ...{ id: Mesh; fadeIn: readonly [number, number] }[],
  ],
  impostor: { id: Card; startFraction: number }
) {
  const { id: card, startFraction } = impostor;
  const ids = meshes.map(({ id }) => id);

  if (
    !card ||
    ids.some((id) => !id) ||
    new Set([...ids, card]).size !== ids.length + 1
  )
    throw new RangeError("Transitions need unique IDs");

  if (!(startFraction >= 0 && startFraction < 1))
    throw new RangeError("Impostor fade must start before the mesh limit");

  const [, ...coarser] = meshes;
  let previous = 0;

  const bands = coarser.map(({ fadeIn: [start, end] }) => {
    if (!(start >= previous && end > start && Number.isFinite(end)))
      throw new RangeError(
        "Mesh transition bands must be ordered and disjoint"
      );
    previous = end;

    return Object.freeze({ start, end });
  });

  const ranges = ids.map((id, i) => {
    const start = bands[i - 1]?.start ?? 0;
    const end = bands[i]?.end ?? Infinity;
    const min2 = i ? start ** 2 : -1;
    const max2 = end ** 2;

    return Object.freeze({
      id,
      start,
      end,
      admitsSquared(distance2: number, limit2: number) {
        return distance2 > min2 && distance2 < max2 && distance2 < limit2;
      },
    });
  });

  // CPU equivalent for inspection. Dense batches only need admitsSquared.
  // A missing card leaves the full sample interval to the mesh levels.
  function coverage(index: number, distance: number, reach: number | null) {
    const share =
      reach === null
        ? 0
        : ramp(reach * startFraction, Math.max(reach, 0.001), distance);

    if (index === ids.length) return share;

    let lower = -index;

    for (let i = 0; i < bands.length; i++)
      lower += ramp(bands[i].start, bands[i].end, distance);

    return Math.max(0, Math.min(1, lower + 1) - Math.max(share, lower));
  }

  return {
    meshes: Object.freeze(ids),
    ranges: Object.freeze(ranges),
    card,
    startFraction,
    coverage,
    cardShare(distance: Scalar, reach: Scalar) {
      return smoothstep(reach.mul(startFraction), max(reach, 0.001), distance);
    },
    cardPixel(share: Scalar) {
      return noise().lessThan(varying(share));
    },
    meshPixel(distance: Scalar, index: Scalar, share: Scalar) {
      let detail: Scalar = float(0);

      for (const { start, end } of bands)
        detail = detail.add(smoothstep(start, end, distance));

      // Mesh i owns [detail - i, detail - i + 1) above the card's share.
      const lower = detail.sub(index);
      const interval = varying(vec2(max(lower, share), lower.add(1)));
      const sample = noise();

      return sample
        .greaterThanEqual(interval.x)
        .and(sample.lessThan(interval.y));
    },
  };
}
