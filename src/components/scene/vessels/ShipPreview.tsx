import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Matrix4, Vector3, type Mesh } from "three/webgpu";
import { frameSize, views } from "./shipBake";
import { FERRY_PAINT } from "./ferryPaint";
import { shipMaterial } from "./shipMaterial";
import { fleet } from "./harbourShips";
import { createShipCards } from "./shipCards";
import {
  createShipModel,
  shipLevel,
  shipThresholds,
  type ShipSpec,
} from "./models";
import type { Detail, PreviewModel, Report } from "../models/preview";
import { previewPaint } from "../models/previewPaint";

const identity = new Matrix4();
const usePaint = previewPaint(FERRY_PAINT);

function FerryFinish({
  wire,
  level,
  triangles,
  report,
}: {
  wire: boolean;
  level: Detail;
  triangles: number;
  report: Report;
}) {
  const map = usePaint(level, triangles, report);
  const close = level === "Close";

  const material = useMemo(
    () => shipMaterial(undefined, map, close),
    [map, close]
  );

  useEffect(() => () => material.dispose(), [material]);

  return <primitive object={material} attach="material" wireframe={wire} />;
}

function FarShip({
  spec,
  wire,
  pixels,
  report,
}: {
  spec: ShipSpec;
  wire: boolean;
  pixels: number;
  report: Report;
}) {
  const invalidate = useThree((s) => s.invalidate);
  const cards = useMemo(() => createShipCards(1, invalidate), [invalidate]);
  const eye = useMemo(() => new Vector3(), []);
  const hull = useRef<Mesh>(null);
  const fallback = useMemo(() => createShipModel(spec, true).geometry, [spec]);
  const material = useMemo(() => shipMaterial(undefined, undefined, false), []);
  useEffect(() => () => fallback.dispose(), [fallback]);
  useEffect(() => () => material.dispose(), [material]);
  useEffect(() => () => cards.dispose(), [cards]);
  useEffect(() => invalidate(), [invalidate, spec, wire, pixels]);
  useFrame(({ camera, viewport }) => {
    // A fixed side or plan view has parallel rays even when the model
    // origin is offset from the centre of the picture.
    if ("isOrthographicCamera" in camera && camera.isOrthographicCamera)
      camera.getWorldDirection(eye).negate();
    else cards.group.worldToLocal(eye.copy(camera.position));
    cards.begin(0, wire);
    const ready = !!cards.add(spec, identity, eye, pixels * viewport.dpr);
    cards.end();

    if (hull.current) hull.current.visible = !ready;
    const { state, frame } = cards.residency(spec.mmsi);
    report({
      drawn: ready ? "Far" : "Low",
      triangles: ready ? 2 : fallback.attributes.position.count / 3,
      state,
      frame: ready ? frame : undefined,
    });
  });

  return (
    <>
      <primitive object={cards.group} />
      <mesh ref={hull} geometry={fallback}>
        <primitive object={material} attach="material" wireframe={wire} />
      </mesh>
    </>
  );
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
    thresholds: shipThresholds,
    select: shipLevel,
    bakeInfo(pixels) {
      const size = frameSize(pixels);

      return { size, views: views[size].directions.length };
    },
    build(level) {
      if (level === "Far")
        return {
          triangles: 2,
          draw: (wire, pixels, _rolling, report) => (
            <FarShip spec={spec} wire={wire} pixels={pixels} report={report} />
          ),
        };
      const { geometry, mediumCount } = createShipModel(spec, level === "Low");

      const count =
        level === "Medium" ? mediumCount : geometry.attributes.position.count;

      geometry.setDrawRange(0, count);

      const close = level === "Close";

      const material = geometry.attributes.uv
        ? null
        : shipMaterial(undefined, undefined, close);

      return {
        triangles: count / 3,
        dispose: () => {
          geometry.dispose();
          material?.dispose();
        },
        draw: (wire, _pixels, _rolling, report) => (
          <mesh castShadow receiveShadow geometry={geometry}>
            {material ? (
              <primitive object={material} attach="material" wireframe={wire} />
            ) : (
              <FerryFinish
                wire={wire}
                level={level}
                triangles={count / 3}
                report={report}
              />
            )}
          </mesh>
        ),
      };
    },
  };
});
