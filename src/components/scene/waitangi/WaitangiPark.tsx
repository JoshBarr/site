import { VISIBILITY_PRIORITY } from "../frameOrder";
import { useContext, useEffect, useMemo } from "react";
import { WorldQuery } from "../world/sources";
import { useFrame } from "@react-three/fiber";
import {
  type Box3,
  Frustum,
  DoubleSide,
  Group,
  type Vector3,
  Mesh,
  MeshStandardNodeMaterial,
} from "three/webgpu";
import { wetlandAtlas } from "../assets/atlas";
import { precompileHidden } from "../pipelines";
import { viewFrustum } from "../geometryPool";
import { castsNearShadow } from "../landmarks/nearShadow";
import { pixelAngle } from "../landmarks/common";
import { WATERFRONT_ORIGIN } from "../port/wharfPlan";
import { nztmToWorld, type TileIndex } from "../terrain/manifest";
import { addLoadingSource } from "../loading";
import type { TileCache } from "../terrain/TileCache";
import { TREES_URL } from "../trees/manifest";
import { PLANT_BYTES } from "../vegetation/cards";
import { keepShrubsOff } from "../trees/Shrubs";
import type { VegetationLayer } from "../vegetation/layer";
import { wetlandGrass } from "../vegetation/wetlandGrass";
import {
  preparePark,
  parkGround,
  unpack,
  type ParkInput,
  type PreparedPark,
} from "./prepare";
import { parkBounds, parkPaving } from "./surface";

async function loadGrass() {
  const response = await fetch(TREES_URL + wetlandAtlas);

  if (!response.ok) throw new Error("Wetland atlas HTTP " + response.status);
  const data = new Uint8Array(await response.arrayBuffer());

  if (data.length !== PLANT_BYTES) throw new Error("Invalid wetland atlas");

  return data;
}

// Only snapshot once both fine terrain tiles are resident. A close-up
// can leave the far edge of the park just outside the camera frustum.
function parkInput(
  index: TileIndex,
  cache: TileCache,
  { x, z }: Vector3,
  distance: number,
  planted: boolean
): ParkInput | undefined {
  const level = index.maxLevel;
  const half = index.manifest.rootSize / 2;
  const size = index.tileSize(level);
  const slots: { slot: number; x: number; z: number }[] = [];

  for (const e of [440, 554]) {
    const tile = index.get(
      level,
      Math.floor((x + e + half) / size),
      Math.floor((z + 640 + half) / size)
    );

    if (!tile) return;

    const slot = cache.use(tile);

    if (slot === undefined) cache.request(tile, distance);
    else {
      const [tx, tz] = index.tileOrigin(level, tile.x, tile.y);
      slots.push({ slot, x: tx - x, z: tz - z });
    }
  }

  if (slots.length < 2) return;
  const { tileCells, apron, encoding } = index.manifest;

  return {
    planted,
    tiles: slots.map(({ slot, x, z }) => ({
      x,
      z,
      heights: cache.copyHeights(slot),
    })),
    size,
    cells: tileCells,
    apron,
    encoding,
  };
}

// Keep a main-thread path for browsers without worker canvas support.
async function prepare(worker: Worker, input: ParkInput) {
  const result = await new Promise<PreparedPark | null>((resolve) => {
    worker.onmessage = ({ data }) => resolve(data);
    worker.onerror = () => resolve(null);
    worker.postMessage(input);
  }).finally(() => worker.terminate());

  return result ?? preparePark(input);
}

function build(
  input: ParkInput,
  data: PreparedPark,
  grass: Uint8Array | null,
  origin: Vector3,
  vegetation: VegetationLayer | null
) {
  const { sites, image, equipment } = data;

  const paving =
    image && data.paving ? parkPaving(unpack(data.paving), image) : null;

  const material = new MeshStandardNodeMaterial({
    vertexColors: true,
    side: DoubleSide,
    roughness: 0.93,
  });

  const recreation = new Mesh(
    Object.assign(unpack(data.recreation), { equipment }),
    material
  );

  const removeGrass = grass
    ? vegetation?.plant(
        {
          species: wetlandGrass,
          sites,
          origin,
          ground: parkGround(input),
          lift: 0.08,
        },
        grass
      )
    : undefined;

  castsNearShadow(recreation);

  return {
    paving,
    recreation,
    dispose() {
      if (image && "close" in image) image.close();
      paving?.geometry.dispose();
      paving?.material.map?.dispose();
      paving?.material.dispose();
      removeGrass?.();
      recreation.geometry.dispose();
      material.dispose();
    },
  };
}

export function WaitangiPark({
  index,
  cache,
  vegetation,
}: {
  vegetation: VegetationLayer | null;
  index: TileIndex;
  cache: TileCache;
}) {
  const world = useContext(WorldQuery);

  const park = useMemo<{
    group: Group;
    bounds: Box3;
    view: Frustum;
    x: number;
    z: number;
    model: ReturnType<typeof build> | null;
    pending: Worker | null;
    failed: boolean;
  }>(() => {
    const [x, z] = nztmToWorld(index.manifest, ...WATERFRONT_ORIGIN);
    const group = new Group();
    group.name = "Waitangi Park";
    group.position.set(x, 0, z);

    const bounds = parkBounds(group.position);

    return {
      group,
      bounds,
      view: new Frustum(),
      x,
      z,
      model: null,
      pending: null,
      failed: false,
    };
  }, [index]);

  useEffect(() => {
    const stop = addLoadingSource(() => Number(park.pending !== null));

    // Replace the land-cover scatter with the park's planted beds. The
    // tree tiles include both the surveyed trees and the planted grove.
    const release = [
      [340, 523, 20],
      [361, 550, 30],
      [440, 714, 25],
      [417, 546, 29],
      [476, 549, 26],
      [354, 576, 20],
      [391, 573, 32],
      [367, 601, 34],
      [357, 647, 31],
      [410, 660, 53],
      [461, 640, 75],
      [497, 691, 44],
      [543, 675, 30],
      [503, 572, 36],
      [546, 591, 28],
      [550, 632, 22],
      [323, 651, 10],
      [308, 632, 24],
      [295, 610, 18],
      [309, 578, 17],
      [321, 604, 26],
      [316, 552, 24],
    ].map(([e, s, r]) => keepShrubsOff(park.x + e, park.z + s, r));

    return () => {
      stop();
      park.pending?.terminate();
      park.pending = null;
      park.failed = false;
      release.forEach((clear) => clear());
      park.group.clear();
      park.model?.dispose();
      park.model = null;

      if (world) world.wetland = undefined;
    };
  }, [park, vegetation, cache, world]);

  useFrame(({ camera }) => {
    const { x, z, group } = park;
    const eye = camera.position;
    const distance = Math.hypot(eye.x - x - 444, eye.y, eye.z - z - 635);
    const metres = Math.max(0, distance - 165) * pixelAngle.value;
    const inView = viewFrustum(camera, park.view).intersectsBox(park.bounds);
    group.visible =
      metres < 1.6 && (inView || (park.model !== null && distance < 200));

    // Start before it is visible so the worker has time to prepare it.
    if (!park.model) {
      if (park.pending || park.failed || metres >= 2.6) return;

      const input = parkInput(
        index,
        cache,
        group.position,
        distance,
        vegetation !== null
      );

      if (!input) return;

      const worker = new Worker(new URL("./parkWorker.ts", import.meta.url));
      park.pending = worker;

      if (world && vegetation) world.wetland = "pending";

      const atlas = vegetation
        ? loadGrass().catch((error) => {
            console.error(
              "[Waitangi Park] Could not load the baked atlas",
              error
            );

            return null;
          })
        : null;

      Promise.all([prepare(worker, input), atlas])
        .then(([data, grass]) => {
          if (park.pending !== worker) {
            if (data.image && "close" in data.image) data.image.close();

            return;
          }

          park.model = build(input, data, grass, group.position, vegetation);

          if (world && vegetation) world.wetland = grass ? "ready" : "failed";
          park.pending = null;
          const { paving, recreation } = park.model;

          if (paving) group.add(paving);
          group.add(recreation);
          precompileHidden(group);
        })
        .catch((error) => {
          if (park.pending !== worker) return;
          park.pending = null;
          park.failed = true;

          if (world && vegetation) world.wetland = "failed";
          console.error("[Waitangi Park] Could not prepare park", error);
        });

      return;
    }

    const { paving, recreation } = park.model;

    if (!group.visible) return;

    if (paving) paving.visible = inView;
    const pixel = park.bounds.distanceToPoint(eye) * pixelAngle.value;
    recreation.visible = pixel < 0.55;
    recreation.geometry.setDrawRange(
      0,
      pixel < 0.2 ? Infinity : recreation.geometry.equipment
    );
  }, VISIBILITY_PRIORITY);

  return <primitive object={park.group} />;
}
