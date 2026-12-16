import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import { Vector3 } from "three/webgpu";
import { uniform } from "three/tsl";
import { wetlandAtlas } from "../assets/atlas";
import type { PreviewModel, Report } from "../models/preview";
import { FRAMES } from "../trees/impostor";
import { TREES_URL } from "../trees/manifest";
import {
  cardMaterial,
  plantCards,
  PLANT_BYTES,
  PLANT_FRAME_SIZE,
} from "./cards";
import { createPlantMesh } from "./layer";
import { writeCardPose } from "./pose";
import { wetlandGrass as grass } from "./wetlandGrass";

const centre = grass.height * 0.5 - grass.root;

function GrassCard({ bytes, wire }: { bytes: Uint8Array; wire: boolean }) {
  const card = useMemo(() => {
    const eye = uniform(new Vector3());
    const cards = cardMaterial(grass, bytes, eye);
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
  }, [bytes]);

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

let cached: Uint8Array | undefined;

function GrassAtlas({
  wire,
  report,
  triangles,
  children,
}: {
  wire: boolean;
  report: Report;
  triangles: number;
  children: ReactNode;
}) {
  const [bytes, setBytes] = useState<Uint8Array | null | undefined>(cached);

  useEffect(() => {
    if (bytes !== undefined) return;
    const controller = new AbortController();
    const { signal } = controller;

    async function load() {
      try {
        const response = await fetch(TREES_URL + wetlandAtlas, { signal });

        if (!response.ok) throw new Error(response.statusText);
        const atlas = new Uint8Array(await response.arrayBuffer());

        if (atlas.length !== PLANT_BYTES)
          throw new Error("Invalid grass atlas");

        if (signal.aborted) return;
        cached = atlas;
        setBytes(atlas);
      } catch {
        if (!signal.aborted) setBytes(null);
      }
    }

    void load();

    return () => controller.abort();
  }, [bytes]);

  useEffect(() => {
    report(
      bytes
        ? {
            drawn: "Far",
            state: "ready",
            triangles: 2,
            frame: PLANT_FRAME_SIZE,
          }
        : {
            drawn: "Close",
            state: bytes === null ? "error" : "loading",
            triangles,
          }
    );
  }, [bytes, report, triangles]);

  return bytes ? <GrassCard bytes={bytes} wire={wire} /> : children;
}

export const grassPreview: PreviewModel = {
  name: grass.name,
  reference: "wetland grass",
  search: "vegetation planting grass clump wetland",
  plant: true,
  length: grass.height,
  width: 2 * grass.radius,
  centre: centre / grass.height,
  scale: 0.52,
  thresholds(angle) {
    const [mesh, card] = grass.lod.levels;

    return [
      grass.height / card.maxMetresPerPixel!,
      grass.height /
        Math.min(mesh.maxMetresPerPixel!, grass.lod.meshReach * angle),
    ];
  },
  select(pixels, angle) {
    const distance = grass.height / (pixels * angle);
    const level = grass.lod.select(distance, angle);

    return level === "mesh" ? "Close" : level === "card" ? "Far" : "Hidden";
  },
  bakeInfo: () => ({ size: PLANT_FRAME_SIZE, views: FRAMES ** 2 }),
  build(level) {
    const { geometry, material } = createPlantMesh(grass);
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
          <GrassAtlas wire={wire} triangles={triangles} report={report}>
            {mesh}
          </GrassAtlas>
        ) : (
          mesh
        );
      },
    };
  },
};
