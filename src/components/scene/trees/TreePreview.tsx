import { useEffect, useMemo, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { float, uniform } from "three/tsl";
import {
  DirectionalLight,
  InstancedBufferAttribute,
  Mesh,
  Vector3,
  Vector4,
  type WebGPURenderer,
} from "three/webgpu";
import type { PreviewModel, Report, Residency } from "../models/preview";
import { useRenderer } from "../renderer";
import { loadBakedAtlas } from "./bakedAtlas";
import { cardGeometry } from "./cards";
import { FRAME, FRAMES } from "./impostor";
import { treeDistances, treeLOD } from "./lod";
import { DESKTOP_FULL_DISTANCE, DESKTOP_NEAR_DISTANCE } from "./material";
import { treeSample } from "./nearSpecies";
import {
  createAtlas,
  createLeafyMaterial,
  createOctMaterial,
  octOption,
  setAtlas,
} from "./octMaterial";
import { KANUKA, SPECIES } from "./species";

// One survey-format record at the origin, with the same variant, bearing
// and tone for every level, including the baked octahedral views.
const encoding = {
  ground: { offset: 8, scale: 4 },
  heightStep: 0.25,
  radiusStep: 0.1,
  kindBits: 4,
};

const height = 10;
const width = 2 * height * SPECIES[KANUKA].aspect;

const record = new Uint16Array([
  0,
  0,
  (KANUKA << 12) | 32,
  ((height / encoding.heightStep) << 8) |
    Math.round(width / (2 * encoding.radiusStep)),
]);

const params = new URLSearchParams(
  typeof location === "undefined" ? "" : location.search
);

const { near: reach } = treeDistances(params, {
  nearDistance: DESKTOP_NEAR_DISTANCE,
  fullDistance: DESKTOP_FULL_DISTANCE,
});

const levels = ["Close", "Medium", "Low", "Far"] as const;

type Level = (typeof levels)[number];

function active(distance: number, limit: number | null = reach) {
  return levels.filter((_, i) => treeLOD.coverage(i, distance, limit) > 0);
}

// Both halves share one transcode and GPU texture while inspecting a tree.
// Release it on model or renderer changes, including a late arrival.
function load(renderer: WebGPURenderer) {
  const atlas = createAtlas();

  const entry = {
    atlas,
    users: 0,
    ready: loadBakedAtlas(renderer).then((map) => {
      if (entry.users) setAtlas(atlas, map);
      else map.dispose();
    }),
  };

  return entry;
}

const atlases = new WeakMap<WebGPURenderer, ReturnType<typeof load>>();

function useTreeAtlas() {
  const renderer = useRenderer();

  const [asset, setAsset] = useState<{
    atlas: ReturnType<typeof createAtlas>;
    state: Residency["state"];
  }>();

  useEffect(() => {
    const entry = atlases.get(renderer) ?? load(renderer);
    atlases.set(renderer, entry);
    entry.users++;
    let live = true;

    const update = (state: Residency["state"]) => {
      if (live) setAsset({ atlas: entry.atlas, state });
    };

    update("loading");
    entry.ready.then(
      () => update("ready"),
      () => update("error")
    );

    return () => {
      live = false;

      if (--entry.users) return;
      atlases.delete(renderer);
      entry.atlas.value.dispose();
    };
  }, [renderer]);

  return asset;
}

function specimen(atlas: ReturnType<typeof createAtlas>, forced: boolean) {
  const eye = uniform(new Vector3());
  const sun = uniform(new Vector3());
  const distance = uniform(0);
  const mipDistance = uniform(0);
  const resident = uniform(0);

  const inspection = {
    eye,
    sun,
    distance,
    mipDistance,
    forced,
    share: forced
      ? float(1)
      : treeLOD.cardShare(distance, float(reach)).mul(resident),
  };

  const manifest = { encoding };
  const material = createLeafyMaterial(manifest, inspection);
  const meshes = treeSample(material, record, encoding);
  const geometry = cardGeometry();
  geometry.setAttribute("tree", new InstancedBufferAttribute(record, 4, true));
  geometry.instanceCount = 1;

  const card = new Mesh(
    geometry,
    createOctMaterial(
      manifest,
      atlas,
      { ...octOption(), copies: 1 },
      undefined,
      undefined,
      inspection
    )
  );

  card.frustumCulled = false;
  card.userData.tile = new Vector4(0, 0, 0, 1);

  return {
    eye,
    sun,
    distance,
    resident,
    mipDistance,
    card,
    meshes: [...meshes, card],
    dispose() {
      for (const mesh of meshes) mesh.geometry.dispose();
      geometry.dispose();
      material.dispose();
      card.material.dispose();
    },
  };
}

function TreePreview({
  level,
  wire,
  distance,
  report,
}: {
  level: Level;
  wire: boolean;
  distance?: number;
  report: Report;
}) {
  const asset = useTreeAtlas();
  const atlas = asset?.atlas;
  const forced = distance === undefined;

  const sample = useMemo(
    () => atlas && specimen(atlas, forced),
    [atlas, forced]
  );

  useEffect(() => () => sample?.dispose(), [sample]);

  // While the atlas is unavailable keep the mesh bands, giving all the
  // card's pixels back to geometry. A forced card falls back to Low.
  const ready = asset?.state === "ready";

  const layers = useMemo<Level[]>(
    () =>
      distance === undefined
        ? [!ready && level === "Far" ? "Low" : level]
        : active(distance, ready ? reach : null),
    [level, distance, ready]
  );

  useEffect(() => {
    if (!sample || !asset) return;

    const wantsCard = (
      distance === undefined ? [level] : active(distance)
    ).includes("Far");

    report({
      drawn: layers[0],
      layers,
      state: wantsCard ? asset.state : "ready",
      triangles: layers.reduce(
        (n, id) =>
          n + sample.meshes[levels.indexOf(id)].geometry.index!.count / 3,
        0
      ),
      frame: layers.includes("Far") ? FRAME : undefined,
    });
  }, [sample, asset, level, layers, distance, report]);

  useFrame(({ camera, size, viewport, scene }) => {
    if (!sample) return;
    const { eye, sun, card, mipDistance } = sample;

    // PreviewLights targets the origin. Keep leaf transmission aligned
    // with the browser's light without touching the live sky uniforms.
    for (const child of scene.children) {
      if (child instanceof DirectionalLight) {
        sun.value.copy(child.position).sub(child.target.position).normalize();
        break;
      }
    }

    card.worldToLocal(eye.value.copy(camera.position));
    mipDistance.value = eye.value.length();

    if ("isOrthographicCamera" in camera && camera.isOrthographicCamera) {
      // octCard uses 0.001 radians for parallel rays.
      const pixels =
        size.height * viewport.dpr * camera.projectionMatrix.elements[5] * 0.5;

      mipDistance.value = 1 / (0.001 * pixels * card.matrixWorld.elements[0]);
      camera.getWorldDirection(eye.value).multiplyScalar(-1e5);
      eye.value.y += height / 2;
    }

    sample.distance.value = distance ?? mipDistance.value;
    sample.resident.value = ready ? 1 : 0;

    for (const { material } of sample.meshes) {
      if (material.wireframe === wire) continue;
      material.wireframe = wire;
      material.needsUpdate = true;
    }
  });

  return sample?.meshes.map((mesh, i) => (
    <primitive
      key={levels[i]}
      object={mesh}
      visible={layers.includes(levels[i])}
    />
  ));
}

export const kanukaPreview: PreviewModel = {
  name: "Kānuka",
  reference: "kanuka",
  search: "tree vegetation foliage",
  plant: true,
  length: height,
  width,
  centre: 0.5,
  scale: 0.55,
  thresholds(angle) {
    const cuts = treeLOD.ranges
      .flatMap(({ start, end }) => [start, end])
      .filter((d) => d > 0 && d < reach);

    return [...cuts, reach * treeLOD.startFraction, reach]
      .sort((a, b) => b - a)
      .map((d) => height / (angle * d));
  },
  overlap: active,
  bakeInfo: () => ({ size: FRAME, views: FRAMES ** 2 }),
  build(level) {
    return {
      triangles: 0,
      draw(wire, _pixels, _rolling, report, distance) {
        return (
          <TreePreview
            level={level}
            wire={wire}
            report={report}
            distance={distance}
          />
        );
      },
    };
  },
};
