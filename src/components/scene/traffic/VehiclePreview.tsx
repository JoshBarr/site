import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Matrix4, MeshStandardNodeMaterial, Vector3 } from "three/webgpu";
import {
  float,
  uniform,
  smoothstep,
  positionGeometry,
  color,
  min,
  vec2,
} from "three/tsl";
import type { PreviewModel } from "../models/preview";
import { farVehicleGeometry, tinyVehicleGeometry } from "./farVehicle";
import { vehicleDetails } from "./vehicleDetail";
import { vehicleGeometry } from "./vehicleGeometry";
import { packWheels, vehicleMaterial, wheelRotation } from "./vehicleLod";
import { vehicles } from "./vehicles";
import { createVehicleSky } from "./vehicleSky";
import { skyFor } from "../sky/skyModel";

const identity = new Matrix4();
const tone = 0.8 ** 2.2;

// Match the model browser's key light at (-3, 6, -4), independent of the
// live scene's time and weather when navigating between the two pages.
let previewSky: ReturnType<typeof createVehicleSky> | undefined;

export function studioSky() {
  if (!previewSky) {
    const sun = {
      azimuth: (Math.atan2(-3, 4) * 180) / Math.PI,
      altitude: (Math.atan2(6, 5) * 180) / Math.PI,
    };

    previewSky = createVehicleSky();
    previewSky.update(skyFor(sun.altitude, 3.912 / 30000, 900), sun, 0, 0);
  }

  return previewSky.texture;
}

// Shade the floor directly so a separate shadow plane cannot intersect it
// when the camera is very low or the vehicle is only a few pixels long.
export function VehicleFloor({
  item,
  dark,
}: {
  item: PreviewModel;
  dark: boolean;
}) {
  const material = useMemo(() => {
    const mat = new MeshStandardNodeMaterial();
    const p = positionGeometry.xy.abs();
    const across = float(1).sub(smoothstep(0.18, 0.73, p.x.div(item.width)));
    const along = float(1).sub(smoothstep(0.32, 0.58, p.y.div(item.length)));
    const vehicle = vehicles.find((v) => v.name === item.reference)!;
    // The car is half-turned, and the plane's local Y is forward.
    const distances = vehicle.axles.map((z) => positionGeometry.y.sub(z).abs());
    const axle = distances.reduce((a, b) => min(a, b));

    const tyre = p.x
      .sub(item.width / 2 - (vehicle.tractor ? 0.19 : 0.124))
      .abs();

    const patch = (w: number, h: number) =>
      float(1).sub(smoothstep(0.3, 1, vec2(tyre.div(w), axle.div(h)).length()));

    const contact = patch(0.168, 0.179)
      .mul(0.71)
      .add(patch(0.346, 0.364).mul(0.24));

    const shade = float(1)
      .sub(across.mul(along).mul(0.79))
      .mul(float(1).sub(contact));

    mat.colorNode = color(dark ? "#323232" : "#8d8d8d").mul(shade);

    return mat;
  }, [item, dark]);

  useEffect(() => () => material.dispose(), [material]);

  return <primitive object={material} attach="material" />;
}

function WheelPreview({
  radius,
  dy,
  dz,
}: {
  radius: number;
  dy: Vector3;
  dz: Vector3;
}) {
  const distance = useRef(0);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => invalidate(), [invalidate]);
  useFrame((_, dt) => {
    distance.current += Math.min(dt, 0.1) * 0.81;
    wheelRotation(distance.current, radius, identity, dy, dz);
    invalidate();
  });

  return null;
}

const aliases = {
  RAV4: "Toyota RAV4 SUV car",
  Prius: "Toyota Prius hybrid car",
  Hilux: "Toyota Hilux ute pickup truck",
  Hiace: "Toyota Hiace van",
  "Model 3": "Tesla Model 3 electric car",
  Swift: "Suzuki Swift compact hatchback car",
};

export const vehiclePreviews: PreviewModel[] = vehicles.map(
  ({ name, length, width, height, radius, tractor }, model) => {
    const { lod, tinyRoof } = vehicleDetails[model];

    return {
      name,
      reference: name,
      search:
        "vehicles road traffic " +
        (tractor ? "truck semi trailer freight" : (aliases[name] ?? "")),
      wheels: true,
      length,
      width,
      centre: height / (2 * length),
      scale: 0.88,
      levels: lod.levels.map(({ id }) => id),
      thresholds: lod.thresholds,
      select: lod.selectPixels,
      build(level) {
        const tiny = level === "Far" && tinyRoof !== null;

        const geometry = tiny
          ? tinyVehicleGeometry(tinyRoof)
          : level === "Low" || level === "Far"
            ? farVehicleGeometry(model)
            : level === "Close"
              ? packWheels(vehicleGeometry(model, true))
              : vehicleGeometry(model, false);

        const dy = uniform(new Vector3()),
          dz = uniform(new Vector3());

        const material = vehicleMaterial(
          float(tone),
          level === "Close" ? [dy, dz] : undefined,
          studioSky()
        );

        return {
          triangles: geometry.attributes.position.count / 3,
          dispose() {
            geometry.dispose();
            material.dispose();
          },
          draw: (wire, _pixels, rolling) => (
            <mesh
              geometry={geometry}
              rotation-y={Math.PI}
              scale={tiny ? [width, height, length] : 1}
            >
              {rolling && level === "Close" && (
                <WheelPreview radius={radius} dy={dy.value} dz={dz.value} />
              )}
              <primitive object={material} attach="material" wireframe={wire} />
            </mesh>
          ),
        };
      },
    };
  }
);
