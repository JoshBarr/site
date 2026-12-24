import obstacles from "../../../public/roads/wellington/obstacles.json";
import {
  EXTRA_SIZE,
  type BuildingData,
} from "../../../src/components/scene/buildings/decode";

export const blocked: Record<string, number[][]> = obstacles;

// Keep the original tiles intact for the regional view. Check both the
// seed and the location so a changed survey cannot hide a distant building.
export function clearStreetObstructions(key: string, data: BuildingData) {
  const exclusions = blocked[key];

  if (!exclusions) return;
  const { position, extra, index } = data;
  let to = 0;

  for (let i = 0; i < index.length; i += 3) {
    const v = index[i];
    const seed = extra[v * EXTRA_SIZE + 1];
    let skip = false;

    for (const [id, x, z] of exclusions) {
      if (
        seed === id &&
        Math.abs(position[v * 3] - x) < 4.1 &&
        Math.abs(position[v * 3 + 2] - z) < 4.1
      ) {
        skip = true;
        break;
      }
    }

    if (skip) continue;
    index[to++] = v;
    index[to++] = index[i + 1];
    index[to++] = index[i + 2];
  }

  if (to !== index.length) {
    data.index = index.slice(0, to);
    // Compaction moved triangles across the worker's block boundaries.
    data.blocks = undefined;
  }
}
