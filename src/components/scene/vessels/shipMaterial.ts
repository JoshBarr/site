import { darkInk, lightInk } from "./ferryPaint";
import { MeshStandardNodeMaterial, type Texture } from "three/webgpu";
import {
  abs,
  attribute,
  cameraWorldMatrix,
  dFdx,
  dFdy,
  float,
  floor,
  fract,
  fwidth,
  max,
  min,
  mix,
  mx_noise_float,
  normalView,
  positionGeometry,
  positionView,
  positionViewDirection,
  reflect,
  smoothstep,
  step,
  texture,
  uniform,
  vec2,
} from "three/tsl";

// Only the closest ships get the surface treatment. Coordinates are hull
// metres so the marks travel with the ship, even in the scaled preview.
export function shipMaterial(lit = uniform(0), map?: Texture, close = true) {
  const material = new MeshStandardNodeMaterial({ roughness: 0.6 });
  const base = attribute<"vec3">("color", "vec3");
  const ink = mix(lightInk, darkInk, step(0.5, base.r));
  const paint = map ? mix(base, ink, texture(map).r) : base;

  material.emissiveNode = attribute<"vec3">("glow", "vec3").mul(lit);

  if (!close) {
    material.colorNode = paint;

    return material;
  }

  const finish = attribute<"vec3">("finish", "vec3");
  const hull = finish.z.min(1);
  const plate = finish.z.sub(1).clamp(0, 1);
  const riveted = finish.z.sub(2).max(0);
  const p = positionGeometry.zy;
  const pixel = max(fwidth(p.x), fwidth(p.y));
  const fine = float(1).sub(smoothstep(0.035, 0.18, pixel));
  const wash = mx_noise_float(p.mul(vec2(0.74, 0.32)));
  const streak = mx_noise_float(p.mul(vec2(5, 0.56))).mul(fine);
  const weather = wash.mul(0.085).add(streak.mul(0.065)).mul(hull);

  const waterline = float(1)
    .sub(smoothstep(0.03, 0.38, p.y.add(wash.mul(0.14))))
    .mul(hull);

  // Stagger the vertical joints. Narrow features fade before aliasing.
  const size = mix(vec2(8, 2), vec2(4, 1.2), riveted);
  const row = p.y.div(size.y);
  const cell = vec2(p.x.div(size.x).add(floor(row).mul(0.5)), row);
  const edge = abs(fract(cell.add(0.5)).sub(0.5)).mul(size);
  const width = max(0.014, pixel.mul(0.68));

  const seam = float(1)
    .sub(smoothstep(0, width, min(edge.x, edge.y)))
    .mul(plate)
    .mul(float(1).sub(smoothstep(0.06, 0.45, pixel)));

  // Paired rows of heads along the lap joints of Hikitia's older plates.
  const pitch = abs(fract(p.div(0.1)).sub(0.5)).mul(0.1);
  const across = vec2(edge.x.sub(0.052), pitch.y).length();
  const along = vec2(pitch.x, edge.y.sub(0.052)).length();

  const heads = float(1)
    .sub(smoothstep(0.006, 0.024, min(across, along)))
    .mul(riveted)
    .mul(float(1).sub(smoothstep(0.018, 0.065, pixel)));

  const tone = float(1)
    .add(weather)
    .sub(waterline.mul(0.24))
    .sub(seam.mul(0.12))
    .add(heads.mul(0.24));

  material.roughnessNode = finish.x
    .add(weather)
    .sub(waterline.mul(0.12))
    .clamp(0.22, 0.85);
  material.metalnessNode = finish.y;

  // Relief in the paint and fasteners without adding triangles.
  const height = weather.mul(0.6).add(seam.mul(0.065)).add(heads.mul(0.38));
  const dx = dFdx(positionView).normalize();
  const dy = dFdy(positionView).normalize();
  const u = dy.cross(normalView);
  const v = normalView.cross(dx);
  const det = dx.dot(u);

  const gradient = u
    .mul(dFdx(height))
    .add(v.mul(dFdy(height)))
    .mul(det.sign());

  const normal = normalView.mul(det.abs().max(0.001)).sub(gradient).normalize();
  material.normalNode = normal;

  // A soft grazing reflection of the bright horizon. Keep it in the lit
  // colour so the edges dim with the daylight, including on the dark hulls.
  const grazing = float(1)
    .sub(normal.dot(positionViewDirection).saturate())
    .pow(3);

  const gloss = float(1).sub(smoothstep(0.28, 0.56, finish.x));

  const reflected = reflect(
    positionViewDirection.negate(),
    normal
  ).transformDirection(cameraWorldMatrix);

  const sky = smoothstep(-0.36, 0.24, reflected.y);
  const sheen = grazing.mul(0.15).add(0.012).add(sky.mul(0.048)).mul(gloss);
  material.colorNode = paint.add(sheen).mul(tone);

  return material;
}
