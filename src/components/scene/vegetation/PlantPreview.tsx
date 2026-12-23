import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { type Texture, Vector3, WebGPURenderer } from "three/webgpu";
import { uniform } from "three/tsl";
import { plantFrames, plantSheets, type PlantSheet } from "./plantSheets";
import { loadPlantAtlas } from "../assets/atlas";
import type { Species } from "./planting";
import type { PreviewModel, Report } from "../models/preview";
import { FRAMES } from "../trees/impostor";
import { TREES_URL } from "../trees/manifest";
import {
  cardMaterial,
  cardTriangles,
  plantCards,
  plantBytes,
  PLANT_FRAME_SIZE,
  type PlantViews,
} from "./cards";
import { createPlantMesh } from "./layer";
import { loadPlantSheet } from "./loadSheet";
import { writeCardPose } from "./pose";

function PlantCard({
  views,
  wire,
  frame,
  species,
}: {
  views: PlantViews;
  wire: boolean;
  frame: number;
  species: Species;
}) {
  const card = useMemo(() => {
    const eye = uniform(new Vector3());
    const cards = cardMaterial(species, views, eye, frame);

    const { mesh, sites, shapes } = plantCards(
      cards.material,
      1,
      species.leans
    );

    mesh.frustumCulled = false;
    mesh.geometry.instanceCount = 1;
    writeCardPose(
      { x: 0, y: 0, z: 0, width: 1, height: 1, turn: 0, tone: 1 },
      0,
      sites.array,
      shapes.array
    );

    return { mesh, eye, cards };
  }, [views, species, frame]);

  useEffect(
    () => () => {
      card.mesh.geometry.dispose();
      card.cards.dispose();
    },
    [card]
  );

  useFrame(({ camera, size, viewport }) => {
    const { mesh, eye } = card;
    mesh.worldToLocal(eye.value.copy(camera.position));

    if ("isOrthographicCamera" in camera && camera.isOrthographicCamera) {
      // Parallel rays. octCard uses 0.001 radians for orthographic views.
      // Give it the equivalent range to preserve the device-pixel footprint.
      const scale = mesh.matrixWorld.elements[0];

      const pixels =
        size.height * viewport.dpr * camera.projectionMatrix.elements[5] * 0.5;

      camera
        .getWorldDirection(eye.value)
        .multiplyScalar(-1 / (0.001 * pixels * scale));
      eye.value.y += species.height * 0.5 - species.root;
    }

    if (mesh.material.wireframe !== wire) {
      mesh.material.wireframe = wire;
      mesh.material.needsUpdate = true;
    }
  });

  return <primitive object={card.mesh} />;
}

function PlantAtlas({
  sheet,
  layer,
  frame,
  wire,
  report,
  triangles,
  children,
}: {
  sheet: PlantSheet;
  layer: number;
  frame: number;
  wire: boolean;
  report: Report;
  triangles: number;
  children: ReactNode;
}) {
  const gl = useThree((state) => state.gl);
  const species = sheet.species[layer];
  const [views, setViews] = useState<PlantViews | null>();

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const rows = sheet.species.length;
    let map: Texture | undefined;

    async function load(): Promise<PlantViews> {
      if (sheet.compressed) {
        if (!(gl instanceof WebGPURenderer))
          throw new Error("a compressed sheet needs three's WebGPURenderer");

        map = await loadPlantSheet(gl, sheet, frame);

        return { map, row: layer, rows };
      }

      const size = plantBytes(frame);

      const atlas = await loadPlantAtlas(
        TREES_URL + sheet.path,
        rows * size,
        signal
      );

      return atlas.subarray(layer * size, (layer + 1) * size);
    }

    load().then(
      (views) => {
        if (signal.aborted) map?.dispose();
        else setViews(views);
      },
      () => {
        if (!signal.aborted) setViews(null);
      }
    );

    return () => {
      controller.abort();
      map?.dispose();
    };
  }, [gl, sheet, layer, frame]);

  useEffect(() => {
    report(
      views
        ? {
            drawn: "Far",
            state: "ready",
            triangles: cardTriangles(species.leans),
            frame,
          }
        : {
            drawn: "Close",
            state: views === null ? "error" : "loading",
            triangles,
          }
    );
  }, [views, report, triangles, frame, species.leans]);

  return views ? (
    <PlantCard
      views={views}
      wire={wire}
      species={sheet.species[layer]}
      frame={frame}
    />
  ) : (
    children
  );
}

function plantPreview(
  sheet: PlantSheet,
  layer: number,
  frame = sheet.frame ?? PLANT_FRAME_SIZE
): PreviewModel {
  const species = sheet.species[layer];
  const { height, root, radius, lod, name } = species;
  const hidden = lod.levels.some((level) => level.kind === "cull");

  return {
    name,
    reference: name.toLowerCase(),
    search:
      "vegetation planting " +
      (sheet.id === "wetland" ? "grass clump wetland" : sheet.id),
    plant: true,
    levels: hidden ? ["Close", "Far", "Hidden"] : ["Close", "Far"],
    length: height,
    width: 2 * radius,
    centre: 0.5 - root / height,
    scale: 0.52,
    atlas: {
      recipe: sheet.id,
      frames: plantFrames,
      withFrame: (size) => plantPreview(sheet, layer, size),
    },
    thresholds(angle) {
      const [mesh, card] = lod.levels;

      const cut =
        height / Math.min(mesh.maxMetresPerPixel!, lod.meshReach * angle);

      return hidden ? [height / card.maxMetresPerPixel!, cut] : [cut];
    },
    select(pixels, angle) {
      const level = lod.select(height / (pixels * angle), angle);

      return level === "mesh" ? "Close" : level === "card" ? "Far" : "Hidden";
    },
    bakeInfo: () => ({ size: frame, views: FRAMES ** 2 }),
    build(level) {
      const { geometry, material } = createPlantMesh(species);
      const triangles = geometry.attributes.position.count / 3;

      return {
        triangles: level === "Far" ? cardTriangles(species.leans) : triangles,
        dispose() {
          geometry.dispose();
          material.dispose();
        },
        draw(wire, _pixels, _rolling, report) {
          const mesh = (
            <mesh geometry={geometry}>
              <primitive object={material} attach="material" wireframe={wire} />
            </mesh>
          );

          return level === "Far" ? (
            <PlantAtlas
              key={[sheet.id, layer, frame].join("-")}
              sheet={sheet}
              frame={frame}
              layer={layer}
              wire={wire}
              triangles={triangles}
              report={report}
            >
              {mesh}
            </PlantAtlas>
          ) : (
            mesh
          );
        },
      };
    },
  };
}

export const plantPreviews = plantSheets.flatMap((sheet) =>
  sheet.species.map((_, layer) => plantPreview(sheet, layer))
);

export const grassPreview = plantPreviews.find(
  (model) => model.atlas?.recipe === "wetland"
)!;
