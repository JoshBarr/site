import { useEffect, useMemo, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  Color,
  Group,
  InstancedMesh,
  type Texture,
  Vector3,
  WebGPURenderer,
} from "three/webgpu";
import { uniform } from "three/tsl";
import type { PreviewModel, Report } from "../models/preview";
import { random2 } from "../random";
import { FRAMES } from "../trees/impostor";
import { undergrowth as clumpIn } from "../trees/understorey";
import { cardMaterial, cardTriangles, plantCards } from "./cards";
import { createPlantMesh } from "./layer";
import { loadPlantSheet } from "./loadSheet";
import { undergrowthSheet } from "./plantSheets";
import { type PlantPose, writeCardPose, writeMeshPose } from "./pose";
import { shrubs } from "./shrubs";
import { CLUMP_FRAME, undergrowth } from "./undergrowth";

// A hillside of clumps, set out and drawn as the scene does. A clump by
// itself says little about the bush: there they stand through each other, on a
// slope, and it's how one passes before the next that gives it depth.

const CELLS = 11;
const SPACING = 4;
const SIDE = CELLS * SPACING;

/** Open bush in a tall gap: build_understorey.py's byte for it. */
const CELL = 3;

const params = new URLSearchParams(
  typeof location === "undefined" ? "" : location.search
);

/** `?slope=40` tilts it, degrees. */
const slope = Math.tan((Number(params.get("slope") ?? 22) * Math.PI) / 180);

const HEIGHT = 5;

/** What's in each cell, by species. */
function planted() {
  const found = undergrowth.map((): PlantPose[] => []);

  for (let i = 0; i < CELLS; i++) {
    for (let j = 0; j < CELLS; j++) {
      const clump = clumpIn(CELL, i, j)!;
      const species = undergrowth[clump.kind - shrubs.length];
      const x = (i + clump.x) * SPACING - SIDE / 2;

      found[clump.kind - shrubs.length].push({
        x,
        y: x * slope,
        z: (j + clump.z) * SPACING - SIDE / 2,
        height: clump.height / (species.height - species.root),
        width: clump.radius / species.radius,
        turn: random2(i, j, 1) * Math.PI * 2,
        tone: 0.62 + random2(i, j, 2) * 0.55,
        lean: [slope, 0],
      });
    }
  }

  return found;
}

function meshes() {
  const group = new Group();

  const { dispose, triangles } = planted().reduce<{
    triangles: number;
    dispose: (() => void)[];
  }>(
    (all, poses, kind) => {
      const { geometry, material } = createPlantMesh(undergrowth[kind]);
      const mesh = new InstancedMesh(geometry, material, poses.length || 1);
      mesh.setColorAt(0, new Color());
      mesh.count = poses.length;
      mesh.frustumCulled = false;
      poses.forEach((pose, i) =>
        writeMeshPose(
          pose,
          i,
          mesh.instanceMatrix.array,
          mesh.instanceColor!.array
        )
      );
      group.add(mesh);
      all.triangles += (geometry.attributes.position.count / 3) * poses.length;
      all.dispose.push(() => {
        mesh.dispose();
        geometry.dispose();
        material.dispose();
      });

      return all;
    },
    { triangles: 0, dispose: [] }
  );

  return { group, triangles, dispose: () => dispose.forEach((f) => f()) };
}

function cards(map: Texture) {
  const group = new Group();
  const eye = uniform(new Vector3());

  const dispose = planted().map((poses, row) => {
    const species = undergrowth[row];
    const rows = undergrowth.length;

    const { material, dispose } = cardMaterial(
      species,
      { map, row, rows },
      eye,
      CLUMP_FRAME
    );

    const { mesh, sites, shapes, leans } = plantCards(
      material,
      poses.length,
      true
    );

    mesh.frustumCulled = false;
    mesh.geometry.instanceCount = poses.length;
    poses.forEach((pose, i) =>
      writeCardPose(pose, i, sites.array, shapes.array, leans!.array)
    );
    group.add(mesh);

    return () => {
      mesh.geometry.dispose();
      dispose();
    };
  });

  return { group, eye, dispose: () => dispose.forEach((f) => f()) };
}

const COUNT = CELLS ** 2;

function Meshes({ report }: { report: Report }) {
  const bush = useMemo(meshes, []);
  useEffect(() => bush.dispose, [bush]);
  useEffect(
    () => report({ drawn: "Close", state: "ready", triangles: bush.triangles }),
    [bush, report]
  );

  return <primitive object={bush.group} />;
}

function Cards({ report }: { report: Report }) {
  const gl = useThree((state) => state.gl);
  const invalidate = useThree((state) => state.invalidate);
  const [bush, setBush] = useState<ReturnType<typeof cards>>();

  useEffect(() => {
    let live = true;
    let map: Texture | undefined;
    let made: ReturnType<typeof cards> | undefined;

    const status = {
      drawn: "Far",
      triangles: COUNT * cardTriangles(true),
    } as const;

    report({ ...status, state: "loading" });

    async function load() {
      if (!(gl instanceof WebGPURenderer))
        throw new Error("a compressed sheet needs three's WebGPURenderer");
      map = await loadPlantSheet(gl, undergrowthSheet);

      if (!live) return map.dispose();
      made = cards(map);
      setBush(made);
      report({ ...status, state: "ready", frame: CLUMP_FRAME });
      invalidate();
    }

    load().catch(() => {
      if (live) report({ ...status, state: "error" });
    });

    return () => {
      live = false;
      made?.dispose();
      map?.dispose();
    };
  }, [gl, report, invalidate]);

  useFrame(({ camera }) => {
    if (bush) bush.group.worldToLocal(bush.eye.value.copy(camera.position));
  });

  return bush && <primitive object={bush.group} />;
}

export const bushPreview: PreviewModel = {
  name: "Bush floor",
  reference: "bush floor",
  search: "vegetation understorey undergrowth clump hillside slope",
  plant: true,
  levels: ["Close", "Far"],
  length: SIDE,
  width: SIDE,
  centre: HEIGHT / 2 / SIDE,
  scale: 0.75,
  thresholds: [SIDE / 0.045],
  bakeInfo: () => ({ size: CLUMP_FRAME, views: FRAMES ** 2 }),
  build: (level) => ({
    triangles: 0,
    draw: (_wire, _pixels, _rolling, report) =>
      level === "Far" ? <Cards report={report} /> : <Meshes report={report} />,
  }),
};
