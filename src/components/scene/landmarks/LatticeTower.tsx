import { useFrame } from "@react-three/fiber";
import { Vector3 } from "three/webgpu";
import { pixelAngle } from "./common";
import type { Models } from "../assets/modelPack";
import { useEffect, useMemo } from "react";
import { createLatticeTower, LatticeTowerSpec } from "./latticeGeometry";
import { castsNearShadow } from "./nearShadow";
import type { ObstructionLight } from "./ObstructionLights";
import { useRenderer } from "../renderer";

export function LatticeTower({
  spec,
  position,
  rotation = 0,
  models,
  id,
}: {
  models: Models<unknown>;
  id: string;
  spec: LatticeTowerSpec;
  /** World position of the base. */
  position: [number, number, number];
  /** Turn about the vertical, radians. */
  rotation?: number;
}) {
  const renderer = useRenderer();
  const msaa = renderer.samples > 1;

  const tower = useMemo(() => {
    const tower = createLatticeTower(
      spec,
      msaa,
      models.geometry(id),
      models.geometry(id + "-fittings")
    );

    tower.meshes.forEach(castsNearShadow);

    return tower;
  }, [spec, msaa, models, id]);

  useEffect(() => () => tower.dispose(), [tower]);
  const base = useMemo(() => new Vector3(...position), [position]);
  useFrame(({ camera }) => {
    const distance = camera.position.distanceTo(base);
    // The shaft is already an analytic lattice shader on tapered panels.
    // Drop the separate dishes and platforms beyond their useful size.
    tower.meshes[1].visible = distance * pixelAngle.value < 4;
  });

  return (
    <group name="lattice tower" position={position} rotation-y={rotation}>
      {tower.meshes.map((mesh) => (
        <primitive key={mesh.uuid} object={mesh} />
      ))}
    </group>
  );
}

export function towerLights(
  spec: LatticeTowerSpec,
  [x, y, z]: [number, number, number]
): ObstructionLight[] {
  return spec.lights.map((height) => ({ position: [x, y + height, z] }));
}
