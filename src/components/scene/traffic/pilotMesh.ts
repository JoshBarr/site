import { spill } from "../air/localLights";
import {
  BufferGeometry,
  Float32BufferAttribute,
  Mesh,
  MeshStandardNodeMaterial,
  DoubleSide,
  type Vector3,
} from "three/webgpu";
import {
  Fn,
  If,
  abs,
  attribute,
  float,
  fract,
  fwidth,
  max,
  mix,
  mx_noise_float,
  smoothstep,
  vec3,
  positionWorld,
} from "three/tsl";
import { compileLOD } from "../assets/lod";
import { pixelAngle } from "../landmarks/common";
import type { Asphalt } from "./surface";

export interface PilotData {
  vertices: number[];
  near: number[];
  far: number[];
  asphalt: number[];
}

export const streetEdgeLOD = compileLOD([
  { id: "kerb", kind: "mesh", maxMetresPerPixel: 0.12, maxDistance: 120 },
  { id: "flat", kind: "mesh" },
]);

export function pilotMesh(
  data: PilotData,
  surface: Asphalt,
  shared?: MeshStandardNodeMaterial
) {
  const { vertices, near, far, asphalt } = data;
  const positions: number[] = [];
  const detail: number[] = [];

  for (let i = 0; i < vertices.length; i += 6) {
    positions.push(
      vertices[i] / 1000,
      vertices[i + 1] / 1000,
      vertices[i + 2] / 1000
    );
    detail.push(vertices[i + 3] / 1000, vertices[i + 4] / 100, vertices[i + 5]);
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("finish", new Float32BufferAttribute(detail, 3));
  geometry.setIndex([...near, ...asphalt, ...far]);
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  const box = geometry.boundingBox!;
  // Register only the top of the seal with the wheel height queries.
  geometry.setDrawRange(near.length, asphalt.length);
  surface.add(geometry);

  const material = shared ?? streetFinish();
  const mesh = new Mesh(geometry, material);
  mesh.name = "WCC street pilot";
  mesh.receiveShadow = true;
  mesh.visible = false;

  return {
    mesh,
    update(eye: Vector3, visible: boolean) {
      mesh.visible = visible;

      if (!visible) return;

      const close =
        streetEdgeLOD.select(box.distanceToPoint(eye), pixelAngle.value) ===
        "kerb";

      geometry.setDrawRange(
        close ? 0 : near.length,
        asphalt.length + (close ? near.length : far.length)
      );
    },
    dispose() {
      geometry.dispose();

      if (!shared) material.dispose();
    },
  };
}

export function streetFinish(centreLines = false) {
  const material = new MeshStandardNodeMaterial({
    roughness: 0.95,
    side: DoubleSide,
  });

  const finish = attribute<"vec3">("finish", "vec3");
  const s = finish.y;
  const spacing = mix(1, 1.6, smoothstep(1, 2, finish.z));
  const d = abs(fract(s.div(spacing).add(0.5)).sub(0.5)).mul(spacing);
  const blur = max(0.003, fwidth(s));

  const line = float(1)
    .sub(smoothstep(0, blur.add(0.012), d))
    .mul(smoothstep(0.5, 1, finish.z))
    .mul(float(0.013).div(blur).min(1));

  // Fade the aggregate before it shimmers. Asphalt stores lateral distance
  // in place of the expansion joint coordinate.
  const world = positionWorld.xz;

  const grain = Fn(() => {
    const footprint = fwidth(world).length().toVar();
    const value = float(0).toVar();
    If(footprint.lessThan(0.085), () => {
      const fade = float(1).sub(smoothstep(0.022, 0.085, footprint));
      value.assign(mx_noise_float(world.mul(22)).mul(fade));
    });

    return value;
  })();

  const patch = mx_noise_float(world.mul(0.45));
  const track = abs(abs(abs(s).sub(1.7)).sub(0.8));
  const seal = float(1).sub(smoothstep(-1, 0, finish.z));

  const wear = float(1)
    .sub(smoothstep(0.08, 0.51, track))
    .mul(seal)
    .mul(float(1).sub(smoothstep(0.12, 0.5, blur)));

  material.emissiveNode = spill(undefined, true);
  material.colorNode = vec3(
    finish.x.mul(
      (centreLines ? float(1) : float(1).sub(line.mul(0.38)))
        .add(grain.mul(0.19))
        .add(patch.mul(0.095))
        .sub(wear.mul(0.085))
    )
  );

  if (centreLines) {
    const paint = attribute<"float">("paint", "float");

    const centre = float(1)
      .sub(smoothstep(0.045, blur.add(0.065), abs(s)))
      .mul(float(0.105).div(blur).min(1))
      .mul(paint);

    material.colorNode = mix(material.colorNode, vec3(0.65), centre);
  }

  return material;
}
