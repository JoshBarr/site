import {
  CanvasTexture,
  MeshStandardNodeMaterial,
  SRGBColorSpace,
  type DataTexture,
  type Node,
} from "three/webgpu";
import {
  attribute,
  cubeTexture,
  reflectVector,
  normalView,
  positionViewDirection,
  float,
  mix,
  select,
  texture,
  uniform,
  vec2,
  vec3,
} from "three/tsl";
import { SIGN_ROWS } from "../buses/sign";
import { lampLight } from "../traffic/signs/matrix";
import { rendererNode } from "../rendererResources";
import { SKY_RANGE, vehicleSkyFor } from "../traffic/vehicleSky";
import { transfers } from "./transit";

// Small, opaque grey transfers. Keep lettering sharp when inspecting a cab
// without carrying glyph triangles in every instance.
function paintSheet() {
  const canvas = document.createElement("canvas");
  const w = (canvas.width = 512);
  const h = 96;
  canvas.height = h * transfers.length;
  const ctx = canvas.getContext("2d");

  if (!ctx) return;
  transfers.forEach((name, row) => {
    ctx.save();
    ctx.translate(0, row * h);
    ctx.fillStyle = "#eee";
    ctx.strokeStyle = "#eee";
    ctx.textBaseline = "middle";

    if (name === "access" || name === "cycle") {
      ctx.scale(w / h, 1);
      ctx.beginPath();
      ctx.arc(48, 48, 46, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#444";
      ctx.beginPath();
      ctx.arc(48, 48, 42, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff";

      if (name === "cycle") {
        ctx.lineWidth = 3;

        for (const x of [27, 69]) {
          ctx.beginPath();
          ctx.arc(x, 56, 13, 0, 2 * Math.PI);
          ctx.stroke();
        }

        ctx.stroke(
          new Path2D(
            "M27 56 L39 36 H62 L46 56 Z M46 56 L37 30 H31 H42 M69 56 L59 25 H68"
          )
        );
      } else {
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(42, 58, 21, 0.25, 4.5);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(38, 20, 7, 0, 2 * Math.PI);
        ctx.fill();
        ctx.stroke(new Path2D("M38 26 L42 48 H60 L70 67 L78 64 M40 36 H57"));
      }
    } else if (name === "KiwiRail") {
      ctx.font = "bold 89px Arial";
      ctx.fillText("KiwiRail", 6, 52, 395);

      for (let i = 0; i < 4; i++) {
        ctx.save();
        ctx.translate(461 - 16 * i, 7 + 21 * i);
        ctx.fill(new Path2D("M0 0 H46 L33 17 H-13 Z"));
        ctx.restore();
      }
    } else {
      const logo = name === "metlink";
      const lettering = name === "cabNumber" ? "7295" : name;
      ctx.font = logo ? "86px Arial" : "bold 78px Arial";
      const stretch = (logo ? 365 : 484) / ctx.measureText(lettering).width;
      ctx.scale(stretch, 1);
      ctx.fillStyle =
        name === "cabNumber" ||
        name === "DFT7295" ||
        name.startsWith("F") ||
        name.startsWith("N") ||
        name.startsWith("metlink.")
          ? "#262626"
          : "#eee";
      ctx.fillText(lettering, 12 / stretch, 52);

      if (logo) {
        ctx.scale(1 / stretch, 1);

        for (const [x, y, r] of [
          [454, 48, 25],
          [454, 48, 10],
          [417, 26, 9],
          [396, 12, 6],
          [417, 70, 9],
          [396, 84, 6],
        ]) {
          ctx.beginPath();
          ctx.arc(x, y, r, 0, 2 * Math.PI);
          ctx.lineWidth = 5;

          if (r === 25) ctx.stroke();
          else ctx.fill();
        }
      }
    }

    ctx.restore();
  });
  const sheet = new CanvasTexture(canvas);
  sheet.colorSpace = SRGBColorSpace;
  sheet.anisotropy = 4;

  return sheet;
}

export function transitMaterial(
  finish: "plain" | "glass" | "painted",
  lit = uniform(0),
  map?: DataTexture,
  band: Node<"float"> = float(0)
) {
  const material = new MeshStandardNodeMaterial({ roughness: 0.52 });
  const color = attribute<"vec3">("color", "vec3");
  material.colorNode = color;

  const paint =
    finish === "painted" && typeof document !== "undefined"
      ? paintSheet()
      : undefined;

  if (paint) {
    const ink = texture(paint);
    material.colorNode = mix(color, ink.rgb, ink.a);
    material.addEventListener("dispose", () => paint.dispose());
  }

  // Keep the monochrome lamp matrix and the lit interior independent.
  // The window glow also marks the glazing on the two nearer meshes.
  const windows = attribute<"vec3">("glow", "vec3").g;
  let light = windows.mul(lit);

  if (finish !== "plain") {
    const glass = windows.greaterThan(0);

    const reflected = rendererNode(
      (renderer) =>
        cubeTexture(vehicleSkyFor(renderer).texture, reflectVector, float(1.6))
          .r
    );

    const grazing = float(1)
      .sub(normalView.dot(positionViewDirection).saturate())
      .pow(4);

    // The probe's lower hemisphere is flat. Fade the ground bounce
    // towards the horizon so the panes also read from above.
    const bounce = reflectVector.y.negate().mul(1.9).saturate();
    const diffuse = mix(0.34, 0.74, bounce);
    material.colorNode = material.colorNode.mul(select(glass, diffuse, 1));
    material.roughnessNode = select(glass, 0.1, 0.52);
    light = light.add(
      select(glass, reflected.mul(SKY_RANGE).mul(mix(0.24, 0.86, grazing)), 0)
    );
  }

  if (map) {
    const lamp = attribute<"vec3">("lamp", "vec3");
    const at = lamp.xy.add(vec2(0, band.mul(SIGN_ROWS)));
    light = light.add(
      select(lamp.z.greaterThan(0.5), lampLight(map, at, lit).g.mul(1.4), 0)
    );
  }

  material.emissiveNode = vec3(light);

  return material;
}
