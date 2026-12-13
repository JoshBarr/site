import { useMemo, useEffect } from "react";
import { useLoader } from "@react-three/fiber";
import {
  MeshStandardMaterial,
  TextureLoader,
  type BufferGeometry,
} from "three/webgpu";
import { createAircraft } from "./aircraftModels";
import { aircraftMaterial, PAINT_URL } from "./aircraftMaterial";
import {
  aircraftThresholds,
  designIds,
  fleet,
  registrations,
  type DesignId,
} from "./fleet";
import { createRotorGeometry, type Rotor } from "./geometry";
import type { PreviewModel } from "../models/ModelBrowser";

function Body({ geometry, wire }: { geometry: BufferGeometry; wire: boolean }) {
  const map = useLoader(TextureLoader, PAINT_URL);

  const material = useMemo(
    () => aircraftMaterial(map, undefined, "reference"),
    [map]
  );

  useEffect(() => () => material.dispose(), [material]);

  return (
    <mesh geometry={geometry}>
      <primitive object={material} attach="material" wireframe={wire} />
    </mesh>
  );
}

function preview(id: DesignId): PreviewModel {
  const design = fleet[id];
  const { name, length, span, reference, rotors, retracts } = design;
  const helicopter = id === "iwn" || id === "rescue";

  return {
    name,
    length,
    width: span,
    reference,
    centre: helicopter ? 0.031 : 0.05,
    // Centre the whole rotor sweep in plan view.
    planCentre: helicopter
      ? (rotors[0].hubs[0][2] - rotors[0].radius + 0.5) / 2
      : 0,
    scale: helicopter ? 0.65 : 0.79,
    thresholds: aircraftThresholds,
    retracts,
    airborne: true,
    registrations: registrations[id],
    build(level, gear, code) {
      const body = createAircraft(id, level, gear, code);

      const moving = rotors
        .filter((r) => level !== "Far" || r.far)
        .map((rotor: Rotor) => ({
          rotor,
          geometry: createRotorGeometry(rotor, level !== "Far"),
        }));

      const blade = new MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.47,
      });

      const triangles =
        (body.attributes.position.count +
          moving.reduce(
            (n, { geometry, rotor }) =>
              n + geometry.attributes.position.count * rotor.hubs.length,
            0
          )) /
        3;

      return {
        triangles,
        dispose() {
          body.dispose();

          for (const m of moving) m.geometry.dispose();
          blade.dispose();
        },
        draw(wire) {
          return (
            <group scale={length}>
              <Body geometry={body} wire={wire} />
              {moving.map(({ rotor, geometry }) =>
                rotor.hubs.map((hub, i) => (
                  <mesh
                    key={rotor.axis + i}
                    position={hub}
                    rotation={[
                      rotor.axis === "y" ? -Math.PI / 2 : 0,
                      rotor.axis === "x" ? Math.PI / 2 : 0,
                      0,
                    ]}
                    geometry={geometry}
                  >
                    <primitive
                      object={blade}
                      attach="material"
                      wireframe={wire}
                    />
                  </mesh>
                ))
              )}
            </group>
          );
        },
      };
    },
  };
}

export const aircraftPreviews = designIds.map(preview);
