import { featureLOD } from "../assets/featureLOD";

// Height for the towers, conductor thickness for the wires. The shader
// uses the same coverage thresholds for its ribbon width and opacity.
const tower = featureLOD({ minDevicePixels: 7 });
export const darkWire = featureLOD({ minDevicePixels: 0.045 });
export const litWire = featureLOD({ minDevicePixels: 0.008 });

const overhead = featureLOD({
  minDevicePixels: darkWire.minDevicePixels,
  maxDistance: 2200,
});

export function towerReach(height: number, focal: number, glowing: boolean) {
  return glowing ? Infinity : tower.reach(height, focal);
}

export function wireReach(
  gauge: number,
  focal: number,
  railway: boolean,
  glowing: boolean
) {
  const wire = railway ? overhead : glowing ? litWire : darkWire;

  return wire.reach(gauge, focal);
}
