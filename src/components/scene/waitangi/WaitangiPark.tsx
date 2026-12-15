import { useEffect, useMemo } from "react";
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
import { viewFrustum } from "../geometryPool";
import { castsNearShadow } from "../landmarks/nearShadow";
import { pixelAngle } from "../landmarks/common";
import { WATERFRONT_ORIGIN } from "../port/wharfPlan";
import { nztmToWorld, type TileIndex } from "../terrain/manifest";
import { VERTICAL_SCALE } from "../terrain/scale";
import type { TileCache } from "../terrain/TileCache";
import { keepShrubsOff } from "../trees/Shrubs";
import type { VegetationLayer } from "../vegetation/layer";
import { wetlandGrass } from "../vegetation/wetlandGrass";
import { planting } from "./gardens";
import { createRecreation } from "./recreation";
import { parkBounds, parkPaving } from "./surface";
import type { Ground } from "./plan";

function build(
  ground: Ground,
  origin: Vector3,
  vegetation: VegetationLayer | null
) {
  const sites = vegetation ? planting() : [];
  const paving = parkPaving(ground, sites);

  const material = new MeshStandardNodeMaterial({
    vertexColors: true,
    side: DoubleSide,
    roughness: 0.93,
  });

  const recreation = new Mesh(createRecreation(ground), material);

  const removeGrass = vegetation?.plant({
    species: wetlandGrass,
    sites,
    origin,
    ground,
    lift: 0.08,
  });

  castsNearShadow(recreation);

  return {
    paving,
    recreation,
    dispose() {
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
  const park = useMemo<{
    group: Group;
    bounds: Box3;
    view: Frustum;
    x: number;
    z: number;
    model: ReturnType<typeof build> | null;
  }>(() => {
    const [x, z] = nztmToWorld(index.manifest, ...WATERFRONT_ORIGIN);
    const group = new Group();
    group.name = "Waitangi Park";
    group.position.set(x, 0, z);

    const bounds = parkBounds(group.position);

    return { group, bounds, view: new Frustum(), x, z, model: null };
  }, [index]);

  useEffect(() => {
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
      release.forEach((clear) => clear());
      park.group.clear();
      park.model?.dispose();
      park.model = null;
    };
  }, [park, vegetation, cache]);

  useFrame(({ camera }) => {
    const { x, z, group } = park;
    const eye = camera.position;
    const distance = Math.hypot(eye.x - x - 444, eye.y, eye.z - z - 635);
    const metres = Math.max(0, distance - 165) * pixelAngle.value;
    const inView = viewFrustum(camera, park.view).intersectsBox(park.bounds);
    group.visible =
      metres < 1.6 && (inView || (park.model !== null && distance < 200));

    if (!group.visible) return;

    // Use the same terrain samples as the surface under the park. Only
    // build when a close view has loaded the two fine tiles it straddles.
    if (!park.model) {
      const level = index.maxLevel;
      const half = index.manifest.rootSize / 2;
      const size = index.tileSize(level);
      let waiting = false;

      // The far edge may be just outside the view in a close-up.
      for (const e of [440, 554]) {
        const tile = index.get(
          level,
          Math.floor((x + e + half) / size),
          Math.floor((z + 640 + half) / size)
        );

        if (!tile) return;

        if (cache.use(tile) === undefined) {
          cache.request(tile, distance);
          waiting = true;
        }
      }

      if (waiting) return;
      park.model = build(
        (e, s) => (cache.heightAt(x + e, z + s) ?? 0) * VERTICAL_SCALE,
        group.position,
        vegetation
      );
      const { paving, recreation } = park.model;

      if (paving) group.add(paving);
      group.add(recreation);
    }

    const { paving, recreation } = park.model;

    if (paving) paving.visible = inView;
    const pixel = park.bounds.distanceToPoint(eye) * pixelAngle.value;
    recreation.visible = pixel < 0.55;
    recreation.geometry.setDrawRange(
      0,
      pixel < 0.2 ? Infinity : recreation.geometry.equipment
    );
  });

  return <primitive object={park.group} />;
}
