import { clearRoads } from "../../scripts/trees/clearRoads";
import { readFileSync } from "node:fs";
import { MeshStandardMaterial, Raycaster, Vector3 } from "three/webgpu";
import { describe, expect, it } from "vitest";
import {
  WAITANGI_CROSSINGS,
  WATERFRONT_ORIGIN,
} from "../../src/components/scene/port/wharfPlan";
import { createWaterfront } from "../../src/components/scene/port/waterfrontGeometry";
import { TreeIndex, bandEnd } from "../../src/components/scene/trees/manifest";
import { planting } from "../../scripts/cities/wellington/waitangi/gardens";
import {
  bays,
  parkedCars,
} from "../../scripts/cities/wellington/waitangi/parking";
import { vehicles } from "../../src/components/scene/traffic/vehicles";
import { parkSurface } from "../../scripts/cities/wellington/waitangi/surface";
import { createRecreation } from "../../scripts/cities/wellington/waitangi/recreation";

describe("Waitangi Park", () => {
  it("keeps the grove in the tree bands and clears both bridges and the play net", () => {
    const index = new TreeIndex(
      JSON.parse(readFileSync("public/trees/manifest.json", "utf8"))
    );

    const { origin, bands } = index.manifest;

    const { roadExclusions } = JSON.parse(
      readFileSync("public/trees/manifest.json", "utf8")
    );

    const x0 = WATERFRONT_ORIGIN[0] - origin[0],
      z0 = origin[1] - WATERFRONT_ORIGIN[1];

    let grove = 0;

    for (const tile of index.tiles) {
      const { minX, minZ, size, key } = tile;

      if (
        minX > x0 + 560 ||
        minX + size < x0 + 330 ||
        minZ > z0 + 690 ||
        minZ + size < z0 + 520
      )
        continue;
      let start = 0;

      for (const [i, band] of bands.entries()) {
        const end = bandEnd(tile.count, band);

        if (start === end) continue;
        const data = readFileSync(`public/trees/${i}/${key}.bin`);

        const trees = clearRoads(
          new Uint16Array(
            data.buffer.slice(data.byteOffset, data.byteOffset + data.length)
          ),
          start,
          roadExclusions?.[key]
        );

        for (let j = 0; j < trees.length; j += 4) {
          const x = minX + (trees[j] * size) / 65535 - x0,
            z = minZ + (trees[j + 1] * size) / 65535 - z0;

          if (x < 330 || x > 560 || z < 520 || z > 690) continue;

          // The planted grove beside the seaward end of the wetland.
          if (x > 389 && x < 418 && z > 553 && z < 584) grove++;
          expect(Math.hypot(x - 550, z - 673)).toBeGreaterThan(3.7);

          for (const { from, to, width } of WAITANGI_CROSSINGS) {
            const t = (x - from[0]) / (to[0] - from[0]);

            if (t >= 0 && t <= 1)
              expect(
                Math.abs(z + from[1] + t * (to[1] - from[1]))
              ).toBeGreaterThan(width / 2);
          }
        }

        start = end;
      }
    }

    expect(grove).toBe(15);
  });
  it("keeps walkable decks across the stream with space underneath", () => {
    const meshes = [createWaterfront(new MeshStandardMaterial()).mesh];

    for (const { from, to, height, width } of WAITANGI_CROSSINGS) {
      const x = (from[0] + to[0]) / 2,
        z = -(from[1] + to[1]) / 2;

      const down = new Raycaster(new Vector3(x, 10, z), new Vector3(0, -1, 0));
      expect(down.intersectObjects(meshes)[0].point.y).toBeCloseTo(height, 1);

      const through = new Raycaster(
        new Vector3(x, 2, z - width / 2),
        new Vector3(0, 0, 1),
        0,
        width
      );

      expect(through.intersectObjects(meshes)).toHaveLength(0);
    }
  });
  it("parks within the painted bays on the same slope as the paving", () => {
    const ground = (x: number, z: number) => 2 + x / 100 - z / 150;
    const cars = parkedCars(ground);
    expect(cars.length).toBeGreaterThan(0);
    expect(cars.length).toBeLessThan(bays.length);
    expect(parkedCars(ground)).toEqual(cars);

    for (const { x, z, y, model, grade, heading } of cars) {
      const bay = bays.find((b) => b.x === x && b.z === z)!;
      expect(vehicles[model].width).toBeLessThan(bay.spacing);
      expect(vehicles[model].length).toBeLessThan(5.5);
      expect(Math.sin(heading + bay.angle)).toBeCloseTo(0);
      expect(y).toBeCloseTo(ground(x, z) + 0.065);
      expect(grade).toBeCloseTo(
        Math.sin(heading) / 100 - Math.cos(heading) / 150,
        6
      );
    }
  });

  it("omits blank paving but retains the texture filtering margin", () => {
    const mask = new Uint8ClampedArray(158 * 118 * 4);
    mask[3] = 255;
    mask[mask.length - 1] = 255;
    const mesh = parkSurface(() => 0, mask);
    expect(mesh.index!.count / 3).toBe(4);
    mask[4 * (2 * 158 + 2) + 3] = 255;
    expect(parkSurface(() => 0, mask).index!.count / 3).toBe(10);
  });

  it("joins simplified paving to the full grid without cracks or flipped faces", () => {
    const ground = (x: number, z: number) =>
      Math.max(0, 1 - Math.hypot(x - 390, z - 630) / 11);

    const mesh = parkSurface(ground);
    const p = mesh.getAttribute("position");
    const indices = mesh.index!.array;
    const edges = new Set<number>();
    let area = 0;
    let minArea = Infinity;

    for (let i = 0; i < indices.length; i += 3) {
      const a = indices[i],
        b = indices[i + 1],
        c = indices[i + 2];

      const face =
        ((p.getZ(b) - p.getZ(a)) * (p.getX(c) - p.getX(a)) -
          (p.getZ(c) - p.getZ(a)) * (p.getX(b) - p.getX(a))) /
        2;

      minArea = Math.min(minArea, face);
      area += face;

      for (let j = 0; j < 3; j++) {
        const u = indices[i + j],
          v = indices[i + ((j + 1) % 3)];

        if (!edges.delete(v * p.count + u)) edges.add(u * p.count + v);
      }
    }

    expect(minArea).toBeGreaterThan(0);
    expect(area).toBe(316 * 236);
    // Only the four outer edges, in 4 m steps, may be unpaired.
    expect(edges.size).toBe((2 * (316 + 236)) / 4);
    expect(indices.length / 3).toBeGreaterThan((316 * 236) / 8);
  });

  it("fits the relief grid and keeps the centre of the field clear", () => {
    const ground = (x: number, z: number) => 2 + x / 500 + z / 900;
    const surface = parkSurface(ground);
    expect(surface.index!.count / 3).toBeLessThan(10000);
    const p = surface.getAttribute("position");

    for (let i = 0; i < p.count; i += 53) {
      expect(p.getY(i)).toBeCloseTo(ground(p.getX(i), p.getZ(i)) + 0.065);
    }

    const tufts = planting();
    expect(tufts).toHaveLength(4298);
    expect(
      tufts.filter(([x, z]) => x > 410 && x < 516 && z > 615 && z < 653)
    ).toHaveLength(0);
    const equipment = createRecreation(ground);
    expect(equipment.getAttribute("position").count / 3).toBeLessThan(12000);
    equipment.computeBoundingSphere();
    expect(equipment.boundingSphere!.radius).toBeLessThan(175);
  });
});
