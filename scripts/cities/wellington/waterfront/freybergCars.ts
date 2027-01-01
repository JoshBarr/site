import type { TileIndex } from "../../../../src/components/scene/terrain/manifest";
import type { Point } from "../../../../src/components/scene/assets/modelPack";
import { groundUnder } from "../drape";
import { BAYS } from "./freyberg";

/** The cars parked by Freyberg Beach, in the bays that the aerial photo has. */
export async function freybergCars(index: TileIndex, origin: Point) {
  const bounds = { west: 804, east: 904, north: 508, south: 608 };
  const ground = await groundUnder(index, origin, bounds);

  return BAYS.filter(({ taken }) => taken).map(({ at: [e, n], turn }) => {
    const angle = (turn * Math.PI) / 180;
    const [dx, dz] = [Math.cos(angle) * 1.3, -Math.sin(angle) * 1.3];
    const front = ground(e + dx, dz - n);
    const back = ground(e - dx, -dz - n);

    return {
      x: e,
      z: -n,
      heading: Math.atan2(dx, dz),
      y: (front + back) / 2 + 0.065,
      grade: (front - back) / 2.6,
    };
  });
}
