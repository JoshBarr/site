import { compileLOD } from "./lod";

/** Thin features use the device lens, including zoom. Keep the whole
 * batch if its largest member could reach the cut at the nearest bound. */
export function featureLOD({
  minDevicePixels,
  maxDistance,
}: {
  minDevicePixels: number;
  maxDistance?: number;
}) {
  if (
    maxDistance !== undefined &&
    !(maxDistance > 0 && Number.isFinite(maxDistance))
  )
    throw new RangeError("Feature range must be finite and positive");

  const lod = compileLOD([
    { id: "mesh", kind: "mesh", minPixels: minDevicePixels, includeMin: true },
    { id: "hidden", kind: "cull" },
  ]);

  return {
    minDevicePixels,
    reach(extent: number, focalPixels: number) {
      return Math.min(
        maxDistance ?? Infinity,
        lod.meshDistance(extent, focalPixels)
      );
    },
  };
}
