import { useEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Matrix4, Vector3, MeshStandardMaterial } from "three/webgpu";
import { frameSize, views } from "./shipBake";
import { shipMaterial } from "./shipMaterial";
import { fleet } from "./harbourShips";
import { createShipCards } from "./shipCards";
import {
  createShipModel,
  LOW_PIXELS,
  MEDIUM_PIXELS,
  CLOSE_PIXELS,
  type ShipSpec,
} from "./models";
import type { PreviewModel } from "../models/ModelBrowser";

const identity = new Matrix4();

function FarShip({
  spec,
  wire,
  pixels,
}: {
  spec: ShipSpec;
  wire: boolean;
  pixels: number;
}) {
  const invalidate = useThree((s) => s.invalidate);
  const cards = useMemo(() => createShipCards(1, invalidate), [invalidate]);
  const eye = useMemo(() => new Vector3(), []);
  useEffect(() => () => cards.dispose(), [cards]);
  useEffect(() => invalidate(), [invalidate, spec, wire]);
  useFrame(({ camera, viewport }) => {
    cards.group.worldToLocal(eye.copy(camera.position));
    cards.begin(0, wire);
    cards.add(spec, identity, eye, pixels * viewport.dpr);
    cards.end();
  });

  return <primitive object={cards.group} />;
}

export const shipPreviews: PreviewModel[] = fleet.map((ship) => {
  const { name, length, beam } = ship;
  const spec = { ...ship, mmsi: 512000001, antenna: null };

  return {
    name,
    length,
    width: beam,
    reference: name === "Hikitia" ? "hikitea" : name,
    centre:
      name === "Hikitia"
        ? 0.32
        : length > 100
          ? 0.085
          : length < 30
            ? 0.215
            : 0.16,
    scale: name === "Hikitia" ? 0.78 : ship.kind === "tug" ? 0.86 : 1,
    thresholds: [LOW_PIXELS, MEDIUM_PIXELS, CLOSE_PIXELS],
    bakeInfo(pixels) {
      const size = frameSize(pixels);

      return { size, views: views[size].directions.length };
    },
    build(level) {
      if (level === "Far")
        return {
          triangles: 2,
          draw: (wire, pixels) => (
            <FarShip spec={spec} wire={wire} pixels={pixels ?? LOW_PIXELS} />
          ),
        };
      const { geometry, mediumCount } = createShipModel(spec, level === "Low");

      const count =
        level === "Medium" ? mediumCount : geometry.attributes.position.count;

      geometry.setDrawRange(0, count);

      const material =
        level === "Close"
          ? shipMaterial()
          : new MeshStandardMaterial({ vertexColors: true, roughness: 0.6 });

      return {
        triangles: count / 3,
        dispose: () => {
          geometry.dispose();
          material.dispose();
        },
        draw: (wire) => (
          <mesh castShadow receiveShadow geometry={geometry}>
            <primitive object={material} attach="material" wireframe={wire} />
          </mesh>
        ),
      };
    },
  };
});
