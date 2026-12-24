import { kinds, packShrubs, type ShrubPose } from "./shrubBatch";
import type { ShrubsQuality } from "./Shrubs";
import { random2 } from "../random";
import { VERTICAL_SCALE } from "../terrain/scale";
import type { TileCache } from "../terrain/TileCache";
import { surveyed, undergrowth } from "./understorey";

const CELLS = 256 * 256;

type Ground = Pick<TileCache, "heightAt">;

/** Metres either side the slope under a clump is measured over. */
const FOOTING = 2;

/** Past this a clump would be drawn out down a cliff. */
const STEEPEST = 1.1;

/** Rise of the drawn ground east or south of a point, by the metre. */
function slope(cache: Ground, x: number, z: number, dx: number, dz: number) {
  const up = cache.heightAt(x + dx, z + dz);
  const down = cache.heightAt(x - dx, z - dz);

  if (up === undefined || down === undefined) return 0;
  const rise = ((up - down) * VERTICAL_SCALE) / (2 * FOOTING);

  return Math.max(-STEEPEST, Math.min(STEEPEST, rise));
}

/** Two 256-square byte planes. Placement and clearance are settled by the
 * bake. Decode one visible chunk against the current terrain resolution. */
export function plantChunk(
  bytes: ArrayBuffer,
  cx: number,
  cz: number,
  quality: ShrubsQuality,

  cache: Ground
) {
  const data = new Uint8Array(bytes);

  if (data.length !== 2 * CELLS) throw Error("Invalid planting tile size");
  const found = new Map<number, ShrubPose[]>();

  let minY = Infinity,
    maxY = -Infinity;

  for (let i = 0; i < 256; i++) {
    const gx = cx * 16 + (i & 15),
      gz = cz * 16 + (i >> 4);

    const cell = (gz & 255) * 256 + (gx & 255);
    const bush = data[CELLS + cell];

    if (!bush && !data[cell]) continue;

    const plant = bush
      ? undergrowth(bush, gx, gz)
      : surveyed(data[cell], gx, gz);

    if (!plant) continue;
    const { kind, height, radius, shaded } = plant;

    const x = (gx + plant.x) * 4,
      z = (gz + plant.z) * 4;

    const ground = cache.heightAt(x, z);

    if (ground === undefined) continue;
    const y = ground * VERTICAL_SCALE;
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y + height);
    const species = kinds[kind];
    let plants = found.get(kind);

    if (!plants) found.set(kind, (plants = []));

    const full = bush
      ? shaded
        ? quality.bushDistance.shaded
        : quality.bushDistance.open
      : quality.fullDistance;

    plants.push({
      x,
      y,
      z,
      height: height / (species.height - species.root),
      width: radius / species.radius,
      turn: random2(gx, gz, 1) * 2 * Math.PI,
      lean: species.leans
        ? [slope(cache, x, z, FOOTING, 0), slope(cache, x, z, 0, FOOTING)]
        : undefined,
      tone: (0.62 + random2(gx, gz, 2) * 0.55) * (shaded ? 0.8 : 1),
      reach: full / Math.sqrt(random2(gx, gz, 6)),
    });
  }

  return {
    patches: Array.from(found, ([kind, plants]) => packShrubs(kind, plants)),
    minY,
    maxY,
  };
}
