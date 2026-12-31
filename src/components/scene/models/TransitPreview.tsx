import type { BufferGeometry } from "three/webgpu";
import { BUS, busAxles, createBusGeometry } from "../buses/model";
import { BAND_WIDE, litBusSign } from "../buses/sign";
import { createLampMap } from "../traffic/signs/matrix";
import { CARRIAGE, LOCOMOTIVE, MATANGI } from "../trains/run";
import {
  type CarSize,
  createCarriageGeometry,
  createLocomotiveGeometry,
  createMatangiGeometry,
} from "../trains/models";
import { hauledAxles } from "../trains/hauled";
import type { PreviewModel } from "./preview";
import { transitLOD, type TransitLevel } from "./transit";
import { transitMaterial } from "./transitMaterial";

function preview(
  name: string,
  size: CarSize,
  geometryFor: (level: TransitLevel) => BufferGeometry,
  sign?: [string, string]
): PreviewModel {
  const { length, width, height } = size;
  const end = length / 2;

  const axles = sign
    ? busAxles
    : size === MATANGI
      ? [-end + 2.62, end - 3.32].flatMap((z) => [z - 1.05, z + 1.05])
      : hauledAxles(length, size === LOCOMOTIVE).flat();

  return {
    name,
    contacts: { axles, halfTrack: sign ? width / 2 - 0.18 : 0.535 },
    reference: name,
    search: sign
      ? "Metlink transit bus " + sign[0]
      : "Metlink transit train rail " +
        (size === LOCOMOTIVE
          ? "KiwiRail DFT7295 diesel"
          : size === CARRIAGE
            ? "British Rail Mk2 SW3394"
            : ""),
    length,
    width,
    centre: height / (2 * length),
    scale: 0.9,
    thresholds: transitLOD.thresholds,
    select: transitLOD.selectPixels,
    build(level, _gear, _registration, lit) {
      const geometry = geometryFor(level);

      const map =
        sign && geometry.hasAttribute("lamp")
          ? createLampMap(litBusSign(...sign), BAND_WIDE)
          : undefined;

      const near = level === "Close" || level === "Medium";

      const material = transitMaterial(
        geometry.hasAttribute("uv") ? "painted" : near ? "glass" : "plain",
        lit,
        map
      );

      return {
        triangles: geometry.attributes.position.count / 3,
        draw: (wire) => (
          <mesh geometry={geometry} rotation-y={Math.PI}>
            <primitive object={material} attach="material" wireframe={wire} />
          </mesh>
        ),
        dispose() {
          geometry.dispose();
          material.dispose();
          map?.dispose();
        },
      };
    },
  };
}

export const transitPreviews = [
  preview("Matangi FP", MATANGI, (level) =>
    createMatangiGeometry(MATANGI, true, level)
  ),
  preview("Matangi FT", MATANGI, (level) =>
    createMatangiGeometry(MATANGI, false, level)
  ),
  preview("Metlink bus", BUS, (level) => createBusGeometry(BUS, false, level), [
    "3",
    "Lyall Bay",
  ]),
  preview(
    "Airport Express bus",
    BUS,
    (level) => createBusGeometry(BUS, true, level),
    ["AX", "Airport"]
  ),
  preview("Wairarapa SW carriage", CARRIAGE, (level) =>
    createCarriageGeometry(CARRIAGE, level)
  ),
  preview("Wairarapa DFT locomotive", LOCOMOTIVE, (level) =>
    createLocomotiveGeometry(LOCOMOTIVE, level)
  ),
];
