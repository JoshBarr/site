import { describe, expect, it } from "vitest";
import {
  fleeceGeometry,
  headGeometry,
  legGeometry,
} from "../../src/components/scene/sheep/model";
import { flocks, gait } from "../../src/components/scene/sheep/flocks";
import type { TerrainManifest } from "../../src/components/scene/terrain/manifest";

describe("hill flocks", () => {
  it("fits the planned population without intersecting grazing circuits", () => {
    // SAFETY: nztmToWorld reads only the origin from the terrain manifest.
    const groups = flocks({ origin: [1748000, 5428000] } as TerrainManifest);
    expect(groups.reduce((n, g) => n + g.sheep.length, 0)).toBe(
      1800 + 320 + 420 + 24
    );
    let nearest = Infinity;

    for (const { sheep } of groups) {
      for (const [i, a] of sheep.entries()) {
        for (const b of sheep.slice(i + 1))
          nearest = Math.min(nearest, Math.hypot(a.x - b.x, a.z - b.z));
      }
    }

    expect(nearest).toBeGreaterThanOrEqual(4);
  });

  it.each([-0.1, 0.1])(
    "walks forward, stops to graze and repeats on seek (%s)",
    (speed) => {
      const rest = gait(0, 0, speed);
      const t = Math.PI / 0.8;
      const walking = gait(t, 0, speed);
      const next = gait(t + 0.01, 0, speed);
      expect(rest.dip).toBeGreaterThan(walking.dip);
      expect(rest.stride).toBe(0);
      expect(
        (next.x - walking.x) * Math.cos(walking.yaw) -
          (next.z - walking.z) * Math.sin(walking.yaw)
      ).toBeGreaterThan(0);
      expect(gait(t, 0, speed)).toEqual(walking);
    }
  );
});

describe("sheep model", () => {
  it("keeps a similar silhouette when the wool detail drops away", () => {
    const near = fleeceGeometry(true);
    const far = fleeceGeometry(false);
    near.computeBoundingBox();
    far.computeBoundingBox();
    expect(far.attributes.position.count).toBeLessThan(
      near.attributes.position.count
    );

    for (const end of ["min", "max"] as const) {
      expect(
        near.boundingBox![end].distanceTo(far.boundingBox![end])
      ).toBeLessThan(0.05);
    }
  });

  it("uses neutral greys for the face, upper legs and hooves", () => {
    for (const g of [headGeometry(), legGeometry()]) {
      const { color, position } = g.attributes;
      expect(color.count).toBe(position.count);

      for (let i = 0; i < color.count; i++) {
        expect(color.getX(i)).toBe(color.getY(i));
        expect(color.getY(i)).toBe(color.getZ(i));
      }
    }
  });
});
