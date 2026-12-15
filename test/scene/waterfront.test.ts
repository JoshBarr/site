import { readFileSync } from "node:fs";
import {
  nztmToWorld,
  TileIndex,
} from "../../src/components/scene/terrain/manifest";
import { sampleHeight } from "../../src/components/scene/terrain/sampleHeight";
import { clearWharves } from "../../src/components/scene/terrain/wharves";
import {
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Raycaster,
  Vector3,
} from "three/webgpu";
import { describe, expect, it } from "vitest";
import {
  createCanopy,
  createWaterfront,
  createTePapaDeck,
  createTePapaStairs,
} from "../../src/components/scene/port/waterfrontGeometry";
import { WATERFRONT_ORIGIN } from "../../src/components/scene/port/wharfPlan";
import { PONTOON_FREEBOARD } from "../../src/components/scene/vessels/marinaGeometry";
import { withHikitia } from "../../src/components/scene/vessels/harbourShips";
import { hullFor } from "../../src/components/scene/vessels/hulls";

describe("the inner waterfront", () => {
  const parts = createWaterfront(new MeshStandardMaterial());
  const meshes = parts.map(({ mesh }) => mesh);

  it("keeps the main structures in the first instances of each batch", () => {
    const matrix = new Matrix4();

    for (const { mesh, near, far } of parts) {
      expect(mesh.count).toBe(near);
      expect(far).toBeGreaterThan(0);
      expect(far).toBeLessThan(near);
      expect(mesh.geometry.getAttribute("lamp").count).toBe(near);
      expect(mesh.instanceColor?.count).toBe(near);
      let minVolume = Infinity;

      for (let i = 0; i < near; i++) {
        mesh.getMatrixAt(i, matrix);
        minVolume = Math.min(matrix.determinant(), minVolume);
      }

      expect(minVolume).toBeGreaterThan(0);
    }
  });

  it("leaves a water passage beneath the two paths over Whairepo", () => {
    const through = new Raycaster(
      new Vector3(40, 1, 259),
      new Vector3(-1, 0, 1).normalize(),
      0,
      28
    );

    expect(through.intersectObjects(meshes)).toHaveLength(0);
    const down = new Raycaster(new Vector3(27, 8, 269), new Vector3(0, -1, 0));
    const inner = down.intersectObjects(meshes)[0].point.y;
    down.ray.origin.set(30, 8, 266);
    const outer = down.intersectObjects(meshes)[0].point.y;
    expect(inner).toBeGreaterThan(outer + 0.7);
    expect(outer).toBeGreaterThan(3);
  });

  it("leaves water visible between the piles beside Te Papa", () => {
    const deck = new Mesh(createTePapaDeck());
    const down = new Raycaster(new Vector3(115, 8, 464), new Vector3(0, -1, 0));
    expect(down.intersectObjects([deck, ...meshes])).toHaveLength(0);
    down.ray.origin.set(113.1, 8, 460.7);
    expect(down.intersectObject(deck)[0].point.y).toBeCloseTo(1.51);
    down.ray.origin.set(105, 8, 461);
    expect(down.intersectObject(deck)[0].point.y).toBeGreaterThan(3);
  });

  it("keeps both openings below low tide even on cached dry terrain", () => {
    const index = new TileIndex(
      JSON.parse(readFileSync("public/terrain/manifest.json", "utf8"))
    );

    const { samples, manifest } = index;
    const { apron, tileCells, encoding } = manifest;
    const [x0, z0] = nztmToWorld(manifest, ...WATERFRONT_ORIGIN);
    const half = manifest.rootSize / 2;

    for (const level of [index.maxLevel, index.maxLevel - 1]) {
      const size = index.tileSize(level);
      const step = size / tileCells;

      const tile = index.get(
        level,
        Math.floor((x0 + 110 + half) / size),
        Math.floor((z0 + 460 + half) / size)
      )!;

      const [west, north] = index.tileOrigin(level, tile.x, tile.y);
      const heights = new Uint8Array(samples * samples * 2);
      const dry = (encoding.offset + 3) * encoding.scale;

      for (let i = 0; i < heights.length; i += 2) {
        heights[i] = dry >> 8;
        heights[i + 1] = dry & 255;
      }

      clearWharves(index, tile, heights);

      const at = (x: number, z: number) =>
        sampleHeight(
          heights,
          samples,
          (x0 + x - west) / step + apron,
          (z0 + z - north) / step + apron
        ) /
          encoding.scale -
        encoding.offset;

      for (const [x, z] of [
        [109, 458],
        [115, 464],
        [123, 471],
        [90, 462],
        [90, 449],
      ]) {
        expect(at(x, z)).toBeLessThan(-0.8);
      }

      expect(at(140, 462)).toBeCloseTo(3);
    }
  });

  it("places both diving ledges over the closed end, clear of the footbridge", () => {
    const down = new Raycaster(
      new Vector3(89.5, 12, 461.4),
      new Vector3(0, -1, 0)
    );

    expect(down.intersectObjects(meshes)[0].point.y).toBeCloseTo(9);
    down.ray.origin.z = 465.4;
    expect(down.intersectObjects(meshes)[0].point.y).toBeCloseTo(6.36);

    down.ray.origin.set(86.8, 12, 442);
    expect(down.intersectObjects(meshes)[0].point.y).toBeLessThan(5);
    down.ray.origin.set(84, 12, 441.81);
    expect(down.intersectObjects(meshes)[0].point.y).toBeGreaterThan(4.7);
  });

  it("closes the landward end of the diving inlet down to low tide", () => {
    for (const x of [87.5, 90, 93.5]) {
      for (const y of [-0.7, 1.8]) {
        const ray = new Raycaster(
          new Vector3(x, y, 459),
          new Vector3(0, 0, 1),
          0,
          10
        );

        const hit = ray.intersectObjects(meshes)[0];
        expect(hit.point.z).toBeGreaterThan(466);
        expect(hit.point.z).toBeLessThan(468);
      }
    }
  });

  it("meets the floating pontoon at both feet of the stairs through the tide", () => {
    const { mesh, setTide } = createTePapaStairs(new MeshStandardMaterial());
    const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0));

    for (const tide of [-0.7, 0, 0.7]) {
      setTide(tide);
      mesh.updateMatrixWorld();

      for (const [x, z] of [
        [114.2, 467.91],
        [123.45, 466.87],
      ]) {
        ray.ray.origin.set(x, 6, z);
        expect(ray.intersectObject(mesh)[0].point.y).toBeCloseTo(
          tide + PONTOON_FREEBOARD
        );
      }
    }
  });

  it("keeps the canopy over the Queens Wharf plaza", () => {
    const roof = createCanopy();
    roof.computeBoundingBox();
    expect(roof.boundingBox!.min.y).toBeGreaterThan(7);
    expect(roof.boundingBox!.max.y).toBeLessThan(14);
    expect(roof.boundingBox!.max.x).toBeLessThan(0);
    expect(roof.boundingBox!.max.z).toBeLessThan(-75);
  });

  it("berths Hikitia clear of the wharf without displacing live vessels", () => {
    const [crane] = withHikitia([]);
    expect(crane.name).toBe("Hikitia");
    const { length, beam } = hullFor(crane);
    const [e, n] = crane.position;
    const angle = (crane.heading! * Math.PI) / 180;
    const towardQuay = new Vector3(-Math.cos(angle), 0, -Math.sin(angle));

    for (const d of [-length * 0.4, 0, length * 0.4]) {
      const at = new Vector3(
        e - WATERFRONT_ORIGIN[0] + d * Math.sin(angle),
        1,
        WATERFRONT_ORIGIN[1] - n - d * Math.cos(angle)
      );

      const ray = new Raycaster(at, towardQuay);
      const gap = ray.intersectObjects(meshes)[0].distance - beam / 2;
      expect(gap).toBeGreaterThan(0);
      expect(gap).toBeLessThan(4);
    }

    const unknown = { ...crane, name: null, mmsi: 512000001 };
    expect(withHikitia([unknown])).toEqual([unknown]);
    const away: typeof unknown = { ...unknown, position: [e + 800, n] };
    expect(withHikitia([away])).toEqual([away, crane]);

    for (const name of ["HIKITIA", "Hikitea", "SS Hikitia"]) {
      const live = { ...away, name };
      expect(withHikitia([live])).toEqual([live]);
    }
  });
});
