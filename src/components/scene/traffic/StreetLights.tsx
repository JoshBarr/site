import { localLightsFor, POLE, type LightGrid } from "../air/localLights";
import { useRenderer } from "../renderer";
import { switchedOff } from "../stats";
import { pilotAsset } from "../streetPilot";
import { useEffect, useMemo, useState } from "react";
import { useFrame } from "@react-three/fiber";
import {
  AdditiveBlending,
  Box3,
  type Camera,
  Frustum,
  Group,
  InstancedBufferAttribute,
  Matrix4,
  Sphere,
  Sprite,
  SpriteNodeMaterial,
  Vector3,
} from "three/webgpu";
import {
  cameraPosition,
  instancedBufferAttribute,
  max,
  select,
  smoothstep,
  uniform,
  vec3,
} from "three/tsl";
import { hazeTransmittance } from "../haze";
import { lampGlow } from "../lamps";
import { featureLOD } from "../assets/featureLOD";
import { viewFrustum } from "../geometryPool";
import { VISIBILITY_PRIORITY } from "../frameOrder";
import { precompileHidden } from "../pipelines";
import { focalPixels, pixelAngle } from "../landmarks/common";
import { ModelBuilder } from "../models/builder";
import { createModelMaterial, StaticInstances } from "../models/lod";
import { VERTICAL_SCALE } from "../terrain/scale";

const ROOT = process.env.NEXT_PUBLIC_ROADS_URL ?? "/roads";
const CELL = 640;

// Keep the shaft until it covers less than half a device pixel. The glow
// is a separate sprite with its own fade, visible well beyond the pole.
const SHAFT_RADIUS = 0.082;
const GLOW_REACH = 3500;
const shaft = featureLOD({ minDevicePixels: 0.5, maxDistance: 1200 });
const ARM = 1.85;
const HEIGHT = 8;

function pole(straight: boolean) {
  const b = new ModelBuilder();
  b.sides = 6;
  b.use(0x808181).cylinder([0, -1, 0], [0, 0.52, 0], 0.135);
  b.use(0xababaa).cylinder(
    [0, 0.5, 0],
    [0, straight ? HEIGHT : 7.25, 0],
    SHAFT_RADIUS
  );

  if (!straight) {
    b.cylinder([0, 7.2, 0], [0.28, 7.8, 0], 0.074);
    b.cylinder([0.28, 7.8, 0], [0.7, HEIGHT, 0], 0.065);
    b.cylinder([0.7, HEIGHT, 0], [ARM, HEIGHT, 0], 0.055);
  }

  const x = straight ? 0 : ARM;
  const half = straight ? 0.2 : 0.4;
  b.use(0x636565).box(
    [x - half, HEIGHT - 0.07, -0.17],
    [x + half, HEIGHT + 0.09, 0.17]
  );
  b.use(0xcacaca, 0xfff4df).box(
    [x - half + 0.04, HEIGHT - 0.15, -0.14],
    [x + half - 0.04, HEIGHT - 0.065, 0.14]
  );

  return b.build();
}

// scripts/traffic/build_lamps.py packs mapped and inferred lamps together.
// Cull whole neighbourhoods before checking the individual poles. The
// night lights keep their own fixed positions regardless of the pole LOD.
export function readLamps(data: ArrayBuffer) {
  const stride = 12;

  if (data.byteLength % stride) throw new Error("Incomplete lamp record");
  const view = new DataView(data);
  const cells = new Map<string, { straight: boolean; poses: Matrix4[] }>();
  const heads = new Float32Array((data.byteLength / stride) * 3);
  const scale = new Vector3(1, 1, 1);

  for (let i = 0; i < data.byteLength; i += stride) {
    const x = view.getInt32(i, true) / 10;
    const z = view.getInt32(i + 4, true) / 10;
    const y = (view.getInt16(i + 8, true) / 10) * VERTICAL_SCALE;
    const yaw = (view.getUint8(i + 10) * Math.PI) / 128;
    const flags = view.getUint8(i + 11);
    const straight = !!(flags & 64);
    const height = flags & 63;

    const key =
      Math.floor(x / CELL) + "/" + Math.floor(z / CELL) + "/" + straight;

    let cell = cells.get(key);

    if (!cell) cells.set(key, (cell = { straight, poses: [] }));
    scale.y = height / HEIGHT;
    cell.poses.push(
      new Matrix4().makeRotationY(-yaw).scale(scale).setPosition(x, y, z)
    );
  }

  // Keep each neighbourhood contiguous for the sprite upload.
  let at = 0;

  for (const { straight, poses } of cells.values()) {
    const arm = straight ? 0 : ARM;

    for (const { elements: m } of poses) {
      heads[at++] = m[12] + arm * m[0];
      heads[at++] = m[13] + m[5] * HEIGHT - 0.16;
      heads[at++] = m[14] + arm * m[2];
    }
  }

  return { cells, heads };
}

function createLamps(data: ArrayBuffer) {
  const { cells, heads } = readLamps(data);
  const { material, lit } = createModelMaterial();
  const group = new Group();
  const frustum = new Frustum();
  const bounds = new Sphere();
  const counts = [0, 0];

  let start = 0;

  const neighbourhoods = Array.from(cells.values(), ({ straight, poses }) => {
    const box = new Box3();
    counts[+straight] += poses.length;
    let tallest = 0;

    for (const pose of poses) {
      box.expandByPoint(bounds.center.setFromMatrixPosition(pose));
      tallest = Math.max(tallest, pose.elements[5] * HEIGHT);
    }

    // Allow for the head and arm at any yaw.
    box.expandByScalar(tallest + ARM);

    const lamps = heads.subarray(start, start + 3 * poses.length);
    start += lamps.length;

    return { box, poses, straight, lamps, visible: false };
  });

  const meshes = counts.map((count, i) => {
    const mesh = new StaticInstances(pole(!!i), material, count);
    group.add(mesh);
    precompileHidden(mesh);

    return mesh;
  });

  const visible = new InstancedBufferAttribute(
    new Float32Array(heads.length),
    3
  );

  const points = instancedBufferAttribute<"vec3">(visible, "vec3");
  const padded = new Box3();

  const night = uniform(0);

  const glow = new SpriteNodeMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });

  glow.fog = false;
  glow.positionNode = points;
  const distance = cameraPosition.sub(points).length();
  // Most of the city's lamps are beyond the end of the fade. Collapse
  // those quads before rasterization so they don't shade transparent pixels.
  const size = max(1.35, distance.mul(pixelAngle).mul(4));
  glow.scaleNode = select(distance.lessThan(GLOW_REACH), size, 0);
  glow.colorNode = vec3(1, 0.95, 0.85)
    .mul(lampGlow(0.24))
    .mul(night)
    .mul(smoothstep(550, GLOW_REACH, distance).oneMinus())
    .mul(hazeTransmittance(cameraPosition, points));
  const sprite = new Sprite(glow);
  sprite.count = 0;
  sprite.frustumCulled = false;
  sprite.renderOrder = 10;
  group.add(sprite);

  return {
    group,
    update(camera: Camera, lights: number, focal: number, grid: LightGrid) {
      viewFrustum(camera, frustum);
      const eye = camera.position;
      const reach = shaft.reach(2 * SHAFT_RADIUS, focal);
      lit.value = night.value = lights;
      // The glow extends beyond the pole silhouette. Keep any cell whose
      // largest sprite can overlap the view, including just off screen.
      const margin = Math.max(1.35, GLOW_REACH * pixelAngle.value * 4);
      let changed = false;

      for (const cell of neighbourhoods) {
        const { box, poses, straight } = cell;
        const distance = box.distanceToPoint(eye);

        const seen =
          lights > 0 &&
          distance < GLOW_REACH &&
          frustum.intersectsBox(padded.copy(box).expandByScalar(margin));

        if (cell.visible !== seen) {
          cell.visible = seen;
          changed = true;
        }

        if (grid.enabled && distance < 130 && !switchedOff("pools")) {
          for (const { elements: m } of poses) {
            const arm = straight ? 0 : ARM;
            grid.add(
              POLE,
              m[12] + arm * m[0],
              m[13] + m[5] * HEIGHT - 0.16,
              m[14] + arm * m[2],
              0,
              0,
              0,
              lights
            );
          }
        }

        if (distance > reach || !frustum.intersectsBox(box)) continue;

        for (const pose of poses) {
          bounds.center.setFromMatrixPosition(pose);
          bounds.radius = pose.elements[5] * HEIGHT + ARM;

          if (
            bounds.distanceToPoint(eye) <= reach &&
            frustum.intersectsSphere(bounds)
          )
            meshes[+straight].append(pose);
        }
      }

      for (const mesh of meshes) mesh.finish();

      if (changed) {
        let count = 0;

        for (const cell of neighbourhoods) {
          if (!cell.visible) continue;
          visible.array.set(cell.lamps, count);
          count += cell.lamps.length;
        }

        sprite.count = count / 3;

        if (count) {
          visible.clearUpdateRanges();
          visible.addUpdateRange(0, count);
          visible.needsUpdate = true;
        }
      }

      sprite.visible = lights > 0 && sprite.count > 0;
    },
    dispose() {
      for (const mesh of meshes) {
        mesh.geometry.dispose();
        mesh.dispose();
      }

      material.dispose();
      visible.dispose();
      glow.dispose();
    },
  };
}

export function StreetLights({ lights }: { lights: number }) {
  const [data, setData] = useState<ArrayBuffer | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    fetch(pilotAsset(ROOT + "/lamps.bin"), { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error("Street lamps " + response.status);

        return response.arrayBuffer();
      })
      .then(setData)
      .catch((e) => {
        if (!controller.signal.aborted) console.error(e);
      });

    return () => controller.abort();
  }, []);
  const { grid } = localLightsFor(useRenderer());
  const lamps = useMemo(() => data && createLamps(data), [data]);
  useEffect(() => () => lamps?.dispose(), [lamps]);
  useFrame(
    (state) => lamps?.update(state.camera, lights, focalPixels(state), grid),
    VISIBILITY_PRIORITY
  );

  return lamps && <primitive object={lamps.group} name="street lights" />;
}
