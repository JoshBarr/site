import {
  DoubleSide,
  Group,
  Mesh,
  MeshStandardNodeMaterial,
  type BufferGeometry,
  type CubeTexture,
} from "three/webgpu";
import {
  cubeTexture,
  float,
  mix,
  normalView,
  positionViewDirection,
  reflectVector,
  vec3,
} from "three/tsl";
import { rendererNode } from "../rendererResources";
import { SKY_RANGE, vehicleSkyFor } from "./vehicleSky";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { NEAR_SHADOW_LAYER } from "../environment";
import { ModelBuilder } from "../models/builder";

// WCC object ID, scene metres, yaw in radians, roof dimensions and finish.
export type Shelter = [
  id: number,
  x: number,
  y: number,
  z: number,
  yaw: number,
  width: number,
  depth: number,
  style: "glass" | "poster" | "timber" | "concrete" | "brick",
  footing?: number,
];

export function shelterMaterials(sky?: CubeTexture) {
  const frame = new MeshStandardNodeMaterial({
    vertexColors: true,
    roughness: 0.68,
  });

  const glass = new MeshStandardNodeMaterial({
    vertexColors: true,
    transparent: true,
    roughness: 0.21,
    depthWrite: false,
    side: DoubleSide,
  });

  // Sample the vehicle probe in world space. Both sides of a pane see
  // the same grazing angle, including when viewed from inside the shelter.
  const grazing = float(1)
    .sub(normalView.dot(positionViewDirection).abs().saturate())
    .pow(4);

  const reflected = rendererNode(
    (renderer) =>
      cubeTexture(
        sky ?? vehicleSkyFor(renderer).texture,
        reflectVector,
        float(1)
      ).r
  );

  glass.emissiveNode = vec3(
    reflected.mul(SKY_RANGE).mul(mix(0.4, 0.8, grazing))
  );
  glass.opacityNode = mix(0.3, 0.66, grazing);
  glass.forceSinglePass = true;

  return { frame, glass };
}

// Local +Z faces the kerb. Keep seats, signs and posts in real metres even
// when the survey gives a very narrow roof or a long multi-bay shelter.
function model(row: Shelter, near: boolean) {
  const [id, x, y, z, yaw, width, depth, style, footing = 0.15] = row;
  const b = new ModelBuilder();
  const panes = new ModelBuilder().use(0x525252);
  const solid = style !== "glass" && style !== "poster";
  const frame = solid ? 0x474747 : 0x393939;

  const wall =
    style === "brick" ? 0x656565 : style === "timber" ? 0x787878 : 0xaeaeae;

  const w = width / 2,
    d = depth / 2;

  const end = w - 0.13,
    back = 0.12 - d,
    front = d - 0.19;

  const roof = depth > 2.2 ? 2.55 : 2.24;
  const bays = Math.ceil(width / 4.5);
  const sill = solid ? 0 : 0.13;

  b.use(0x828282).box(
    [-w + 0.06, -footing, -d + 0.06],
    [w - 0.06, 0.045, d - 0.06]
  );
  // Slight fall to the rear gutter, with an overhanging fascia.
  b.use(solid ? 0x4c4c4c : 0x777777).slab(
    [
      [-w, roof, -d],
      [w, roof, -d],
      [w, roof + 0.13, d],
      [-w, roof + 0.13, d],
    ],
    [0, 0.105, 0]
  );
  b.use(frame).box([-w, roof + 0.085, d - 0.08], [w, roof + 0.21, d + 0.012]);

  if (solid) {
    b.use(wall).box([-end, sill, back - 0.06], [end, roof + 0.02, back + 0.06]);
  } else {
    panes.quad(
      [0, 1, back - 1],
      [-end, sill, back],
      [end, sill, back],
      [end, roof, back],
      [-end, roof, back]
    );
    b.use(frame).box([-end, 0.12, back - 0.03], [end, 0.19, back + 0.03]);
  }

  for (const side of [-1, 1]) {
    const u = side * end;
    const poster = style === "poster" && side === 1;
    b.use(frame).box(
      [u - 0.047, 0, front - 0.047],
      [u + 0.047, roof + 0.14, front + 0.047]
    );

    if (solid || poster) {
      b.use(poster ? frame : wall).box(
        [u - 0.06, sill, back],
        [u + 0.06, roof + 0.02, front]
      );
    } else {
      panes.quad(
        [0, 1, 0],
        [u, 0.15, back],
        [u, 0.15, front],
        [u, roof, front],
        [u, roof, back]
      );
    }

    b.use(frame).box(
      [u - 0.045, roof - 0.055, back],
      [u + 0.045, roof + 0.132, front]
    );

    if (near && style === "timber") {
      for (let v = back + 0.15; v < front - 0.08; v += 0.18)
        b.use(0x656565).box([u - 0.074, 0.05, v], [u + 0.074, roof, v + 0.028]);
    }

    if (poster) {
      // Two-sided poster case, with a stylised harbour print.
      const ink = id % 2 ? 0x4e4e4e : 0x393939;

      for (const face of [-1, 1]) {
        const p = u + 0.065 * face;

        const left = back + 0.06,
          right = front - 0.06;

        b.use(ink).box([p - 0.003, 0.3, left], [p + 0.003, 2.04, right]);
        const q = p + 0.005 * face;
        b.use(0xc5c5c5).quad(
          [u, 1, 0],
          [q, 0.86, left],
          [q, 1.69, left],
          [q, 1.69, right],
          [q, 1.12, right]
        );
        b.use(0x8b8b8b).triangle(
          [u, 1, 0],
          [q, 0.43, left],
          [q, 0.79, left],
          [q, 0.43, right]
        );
      }
    } else if (near && !solid) {
      b.use(0xc3c3c3).box([u - 0.01, 1.04, back], [u + 0.01, 1.08, front]);
    }
  }

  const span = (2 * end) / bays;

  for (let i = 0; i <= bays; i++) {
    const u = -end + i * span;
    b.use(frame).box(
      [u - 0.052, 0, back - 0.052],
      [u + 0.052, roof + 0.04, back + 0.052]
    );

    if (i === bays) continue;
    const seat = Math.min(span * 0.64, 2.15);
    const start = u + 0.14;

    b.use(frame).box(
      [start, 0.78, back + 0.07],
      [start + seat, 0.91, back + 0.115]
    );

    if (!near) continue;

    for (const leg of [start + 0.14, start + seat - 0.14])
      b.use(frame).box(
        [leg - 0.035, 0, back + 0.21],
        [leg + 0.035, 0.49, back + 0.29]
      );

    for (let j = 0; j < 4; j++) {
      const v = back + 0.075 + j * 0.095;
      b.use(0x8c8c8c).box([start, 0.465, v], [start + seat, 0.52, v + 0.084]);
    }

    if (!solid) {
      const mid = u + span / 2;
      b.use(frame).box(
        [mid - 0.018, 0.15, back - 0.025],
        [mid + 0.018, roof, back + 0.025]
      );
      b.use(0xc3c3c3).box(
        [u, 1.04, back - 0.01],
        [u + span, 1.08, back + 0.01]
      );
    }
  }

  if (near) {
    // Route information case and laminated timetable on the back panel.
    const u = end - 0.35;
    b.use(frame).box(
      [u - 0.205, 1.12, back + 0.065],
      [u + 0.205, 1.84, back + 0.11]
    );
    b.use(0xeeeeee).box(
      [u - 0.18, 1.15, back + 0.11],
      [u + 0.18, 1.81, back + 0.12]
    );
    b.use(0x9a9a9a).box(
      [u - 0.18, 1.7, back + 0.12],
      [u + 0.18, 1.81, back + 0.13]
    );

    for (let j = 0; j < 6; j++) {
      const v = 1.22 + j * 0.075;
      b.use(0x5e5e5e).box(
        [u - 0.14, v, back + 0.12],
        [u + 0.11, v + 0.016, back + 0.127]
      );
    }
  }

  function place(builder: ModelBuilder) {
    const geo = builder.build();
    geo.deleteAttribute("glow");

    return geo.rotateY(yaw).translate(x, y, z);
  }

  return { frame: place(b), glass: panes.size ? place(panes) : undefined };
}

// Batch by streamed footpath page. No independent per-stop frame updates.
export function shelterPage(
  rows: Shelter[],
  near: boolean,
  materials: ReturnType<typeof shelterMaterials>
) {
  return shelterGroup(shelterGeometry(rows, near), materials);
}

export function shelterGeometry(rows: Shelter[], near: boolean) {
  const frames: BufferGeometry[] = [],
    windows: BufferGeometry[] = [];

  for (const row of rows) {
    const { frame, glass } = model(row, near);
    frames.push(frame);

    if (glass) windows.push(glass);
  }

  return {
    frame: mergeGeometries(frames),
    glass: windows.length ? mergeGeometries(windows) : undefined,
  };
}

export function shelterGroup(
  parts: { frame: BufferGeometry; glass?: BufferGeometry },
  materials: ReturnType<typeof shelterMaterials>
) {
  const group = new Group();
  group.name = "WCC bus shelters";

  const { frame, glass } = parts;
  const structure = new Mesh(frame, materials.frame);
  structure.receiveShadow = true;
  structure.castShadow = true;
  structure.layers.enable(NEAR_SHADOW_LAYER);
  group.add(structure);

  if (glass) group.add(new Mesh(glass, materials.glass));

  return {
    group,
    dispose() {
      group.removeFromParent();

      for (const mesh of group.children)
        if (mesh instanceof Mesh) mesh.geometry.dispose();
    },
  };
}
