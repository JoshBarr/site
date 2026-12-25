import { kinds, packShrubs, type ShrubPose } from "./shrubBatch";
import type { ShrubsQuality } from "./Shrubs";
import { random2 } from "../random";
import { VERTICAL_SCALE } from "../terrain/scale";
import type { TileCache } from "../terrain/TileCache";
import { surveyed, undergrowth } from "./understorey";

const CELLS = 256 * 256;

type Ground = Pick<TileCache, "heightAt">;

/** Metres over which the slope under a clump is measured. */
const FOOTING = 2.5;

/** How much taller a clump grows for each metre the ground rises in one. Its
 * cell's a step up the hill there, and it has to hide the riser. */
const CLIMB = 0.65;

/** The rise of the ground at a point, by the metre, up to a cliff's. */
function grade(cache: Ground, x: number, z: number, here: number) {
  const east = cache.heightAt(x + FOOTING, z) ?? here;
  const south = cache.heightAt(x, z + FOOTING) ?? here;
  const rise = Math.hypot(east - here, south - here) * VERTICAL_SCALE;

  return Math.min(rise / FOOTING, 1.2);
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
    const { kind, radius, shaded } = plant;

    const x = (gx + plant.x) * 4,
      z = (gz + plant.z) * 4;

    const ground = cache.heightAt(x, z);

    if (ground === undefined) continue;
    const y = ground * VERTICAL_SCALE;
    const species = kinds[kind];
    const steep = species.clump ? grade(cache, x, z, ground) : 0;
    const height = plant.height * (1 + CLIMB * steep);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y + height);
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
      tone:
        (species.clump
          ? 0.66 + random2(gx, gz, 2) * 0.4
          : 0.62 + random2(gx, gz, 2) * 0.55) * (shaded ? 0.8 : 1),
      reach: full / Math.sqrt(random2(gx, gz, 6)),
    });
  }

  return {
    patches: Array.from(found, ([kind, plants]) => packShrubs(kind, plants)),
    minY,
    maxY,
  };
}
