import { Vector2, Vector3 } from "three/webgpu";
import { smoothstep, uniform } from "three/tsl";

// How far out the bush has its undergrowth. The land cover map says where
// there's forest, and from afar the ground there stands for the canopy: it's
// painted as one, in the sun. Among the plants that's the wrong thing to see
// between them, where there's only leaf litter in their shade, so the terrain
// paints that instead while they're drawn (terrain/surface.ts).

/** Nowhere: with no undergrowth drawn, the ground's the canopy throughout. */
const NONE = new Vector2(0, 1);

const floor = {
  /** The camera the distance is from: the scene's, in any pass. */
  from: uniform(new Vector3()),
  /** The litter shows to the first, m, and is gone by the second. */
  reach: uniform(NONE.clone()),
};

/** `full` is how far out every clump's drawn, and `last` where none is, m. */
export function setBushFloor(from: Vector3, full: number, last: number) {
  floor.from.value.copy(from);
  floor.reach.value.set(full, last);
}

export function clearBushFloor() {
  floor.reach.value.copy(NONE);
}

/** How far out any of the litter shows, m. */
export const bushFloorEnds = () => floor.reach.value.y;

/** 1 where the ground under the bush is its floor, 0 where it's the canopy. */
export function bushFloorAt(point) {
  const { from, reach } = floor;

  return smoothstep(reach.x, reach.y, point.distance(from)).oneMinus();
}
