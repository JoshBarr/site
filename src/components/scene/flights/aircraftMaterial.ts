import { MeshStandardNodeMaterial, type Texture } from "three/webgpu";
import {
  attribute,
  float,
  mix,
  normalView,
  positionViewDirection,
  step,
  texture,
  uniform,
  uv,
  vec3,
} from "three/tsl";

export const PAINT_URL = "/aircraft/paint.png";

// Artwork is data, not RGB light. Read one neutral value for the paint
// and use the other two channels for cabin lighting and glazing.
export function aircraftMaterial(
  map: Texture,
  lit = uniform(0),
  finish: "neutral" | "operator" | "reference" = "operator"
) {
  const material = new MeshStandardNodeMaterial();
  const sample = texture(map);
  const painted = step(0.0001, uv().x);
  const glass = sample.b.sub(sample.r).max(0).mul(painted);
  const windows = sample.g.sub(sample.r).max(0).mul(painted);
  const base = attribute<"vec3">("color", "vec3");

  // Blue below the base tone holds the reference registration ink.
  // Only the browser shows it. The scene may be drawing another airframe.
  const albedo = finish === "reference" ? sample.r.min(sample.b) : sample.r;

  const tone =
    finish !== "neutral"
      ? albedo.pow(2.2)
      : mix(float(0.8), float(0.012), glass);

  const paint = mix(base, vec3(tone), painted);

  const grazing = float(1)
    .sub(normalView.dot(positionViewDirection).saturate())
    .pow(3);

  material.colorNode = paint.add(grazing.mul(0.055)).add(glass.mul(0.016));
  material.roughnessNode = float(0.43).sub(glass.mul(0.21));
  material.emissiveNode = vec3(windows.mul(lit));

  return material;
}
