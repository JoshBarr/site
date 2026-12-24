import { Mesh } from "three/webgpu";
import type { PreviewModel } from "../models/preview";
import { shelterMaterials, shelterPage, type Shelter } from "./busShelters";
import { streetEdgeLOD } from "./streetFinish";
import { studioSky } from "./VehiclePreview";

function preview(
  style: Shelter[7],
  length: number,
  width: number
): PreviewModel {
  const name = "Bus shelter · " + style;

  return {
    name,
    reference: name,
    search: "street furniture WCC",
    levels: ["Close", "Far"],
    length,
    width,
    centre: 1.2 / length,
    scale: 0.69,
    // The scene measures to the edge page. Inspect the same cut with the
    // sample shelter on the near boundary of that page.
    thresholds(angle) {
      const [near] = streetEdgeLOD.levels;

      return [
        length / Math.min(near.maxMetresPerPixel!, near.maxDistance! * angle),
      ];
    },
    select(pixels, angle) {
      return streetEdgeLOD.select(length / (pixels * angle), angle) === "kerb"
        ? "Close"
        : "Far";
    },
    build(level) {
      const materials = shelterMaterials(studioSky());

      const page = shelterPage(
        [[1, 0, 0, 0, -Math.PI / 2, length, width, style]],
        level === "Close",
        materials
      );

      let triangles = 0;

      for (const mesh of page.group.children)
        if (mesh instanceof Mesh)
          triangles += mesh.geometry.attributes.position.count / 3;

      return {
        triangles,
        draw(wire) {
          materials.frame.wireframe = materials.glass.wireframe = wire;

          return <primitive object={page.group} />;
        },
        dispose() {
          page.dispose();
          materials.frame.dispose();
          materials.glass.dispose();
        },
      };
    },
  };
}

export const shelterPreviews = [
  preview("glass", 3.6, 1.2),
  preview("poster", 4.1, 1.8),
  preview("timber", 3, 2.2),
  preview("concrete", 3.2, 1.6),
  preview("brick", 5.3, 3),
];
