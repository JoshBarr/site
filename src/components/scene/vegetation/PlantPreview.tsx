import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import { Vector3 } from "three/webgpu";
import { uniform } from "three/tsl";
import { plantFrames, plantSheets, type PlantSheet } from "./plantSheets";
import type { Species } from "./planting";
import type { PreviewModel, Report } from "../models/preview";
import { FRAMES } from "../trees/impostor";
import { TREES_URL } from "../trees/manifest";
import {
  cardMaterial,
  plantCards,
  plantBytes,
  PLANT_FRAME_SIZE,
} from "./cards";
import { createPlantMesh } from "./layer";
import { writeCardPose } from "./pose";

function PlantCard({
  bytes,
  wire,
  frame,
  species,
}: {
  bytes: Uint8Array;
  wire: boolean;
  frame: number;
  species: Species;
}) {
  const centre = species.height * 0.5 - species.root;

  const card = useMemo(() => {
    const eye = uniform(new Vector3());
    const cards = cardMaterial(species, bytes, eye, frame);
    const { mesh, sites, shapes } = plantCards(cards.material, 1);
    mesh.frustumCulled = false;
    mesh.geometry.instanceCount = 1;
    writeCardPose(
      { x: 0, y: 0, z: 0, width: 1, height: 1, turn: 0, tone: 1 },
      0,
      sites.array,
      shapes.array
    );

    return { mesh, eye, cards };
  }, [bytes, species, frame]);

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
    eye.value.y -= centre;

    if ("isOrthographicCamera" in camera && camera.isOrthographicCamera) {
      // Parallel rays. octCard uses 0.001 radians for orthographic views.
      // Give it the equivalent range to preserve the device-pixel footprint.
      const scale = mesh.matrixWorld.elements[0];

      const pixels =
        size.height * viewport.dpr * camera.projectionMatrix.elements[5] * 0.5;

      camera
        .getWorldDirection(eye.value)
        .multiplyScalar(-1 / (0.001 * pixels * scale));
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
  const [bytes, setBytes] = useState<Uint8Array | null>();

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    async function load() {
      try {
        const response = await fetch(TREES_URL + sheet.path, { signal });

        if (!response.ok) throw new Error(response.statusText);
        const atlas = new Uint8Array(await response.arrayBuffer());

        const size = plantBytes(frame);

        if (atlas.length !== sheet.species.length * size)
          throw new Error("Invalid plant atlas " + sheet.id);

        if (signal.aborted) return;
        setBytes(atlas.subarray(layer * size, (layer + 1) * size));
      } catch {
        if (!signal.aborted) setBytes(null);
      }
    }

    void load();

    return () => controller.abort();
  }, [sheet, layer, frame]);

  useEffect(() => {
    report(
      bytes
        ? {
            drawn: "Far",
            state: "ready",
            triangles: 2,
            frame,
          }
        : {
            drawn: "Close",
            state: bytes === null ? "error" : "loading",
            triangles,
          }
    );
  }, [bytes, report, triangles, frame]);

  return bytes ? (
    <PlantCard
      bytes={bytes}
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
  frame = PLANT_FRAME_SIZE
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
        triangles: level === "Far" ? 2 : triangles,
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
