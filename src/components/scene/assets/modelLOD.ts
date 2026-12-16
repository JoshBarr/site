import { compileLOD } from "./lod";

/** Ships and aircraft use the same four labels in the scene and model browser.
 * Choose geometry by projected length in CSS pixels, even on a dense display.
 */
export function modelLOD({
  close,
  medium,
  low,
  far,
}: {
  close: number;
  medium: number;
  low: number;
  far: "mesh" | "impostor";
}) {
  const { selectPixels, withHysteresis, levels } = compileLOD([
    { id: "Close", kind: "mesh", minPixels: close },
    { id: "Medium", kind: "mesh", minPixels: medium },
    { id: "Low", kind: "mesh", minPixels: low },
    { id: "Far", kind: far },
  ]);

  const thresholds: [number, number, number] = [low, medium, close];

  return { thresholds, selectPixels, withHysteresis, levels };
}
