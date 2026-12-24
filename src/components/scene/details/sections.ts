import type { Box3, Frustum, InstancedMesh, Vector3 } from "three/webgpu";
import { send } from "../upload";

export interface DrawSection {
  bounds: Box3;
  start: number;
  count: number;
  levels: { limit: number; count: number }[];
}

/** Only the visible prefix is uploaded. Section order, LOD cuts and
 * bounds are prepared offline, so no per-frame sorting is needed. */
export function sectionVisibility(
  mesh: InstancedMesh,
  sections: DrawSection[]
) {
  const lamp = mesh.geometry.getAttribute("lamp");

  if ("isInterleavedBufferAttribute" in lamp)
    throw Error("Expected a separate lamp buffer");

  const buffers = [mesh.instanceMatrix, mesh.instanceColor!, lamp].map(
    (attribute) => ({
      attribute,
      source: attribute.array.slice(),
    })
  );

  function update(eye: Vector3, angle: number, view: Frustum) {
    let total = 0,
      retained = 0;

    let changed = false;

    for (const section of sections) {
      const { bounds, levels, start } = section;
      const distance = bounds.distanceToPoint(eye);
      const metres = distance * angle;
      let count = 0;

      // Keep nearby casters off the edge of the screen.
      if (metres < 3 && (distance < 45 || view.intersectsBox(bounds))) {
        for (const level of levels) {
          if (metres >= level.limit) break;
          count += level.count;
        }
      }

      // The common prefix of the first changed section is still in place.
      const skip = changed ? 0 : Math.min(count, section.count);
      retained += skip;

      if (count !== section.count) changed = true;

      if (count > skip) {
        for (const { attribute, source } of buffers) {
          const size = attribute.itemSize;
          attribute.array.set(
            source.subarray((start + skip) * size, (start + count) * size),
            (total + skip) * size
          );
        }
      }

      section.count = count;
      total += count;
    }

    mesh.count = total;
    mesh.visible = total > 0;

    if (changed)
      for (const { attribute } of buffers) send(attribute, total, retained);
  }

  return update;
}
