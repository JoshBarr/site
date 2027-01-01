import { decodeSurvey as decodeTile } from "../../scripts/buildings/prepare";
import { readFileSync } from "node:fs";
import {
  nztmToWorld,
  TileIndex,
} from "../../src/components/scene/terrain/manifest";
import { sampleHeight } from "../../src/components/scene/terrain/sampleHeight";
import { divingPlatform } from "../../scripts/cities/wellington/monuments/divingPlatform";
import { lagoonFootbridge } from "../../scripts/cities/wellington/monuments/lagoonFootbridge";
import type { Monument } from "../../scripts/cities/wellington/monuments/types";
import { orientalWall } from "../../scripts/cities/wellington/monuments/orientalWall";
import { pointJerningham } from "../../scripts/cities/wellington/monuments/pointJerningham";
import { waterWhirler } from "../../scripts/cities/wellington/monuments/waterWhirler";
import { prepareGround } from "../../scripts/cities/wellington/terrain";
import { VERTICAL_SCALE } from "../../src/components/scene/terrain/scale";
import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Frustum,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Raycaster,
  Vector3,
} from "three/webgpu";
import { describe, expect, it } from "vitest";
import type { BuildingsManifest } from "../../src/components/scene/buildings/manifest";
import {
  createLakesGeometry,
  type LakesFile,
} from "../../src/components/scene/lakes/geometry";
import {
  createCanopy,
  createWaterfront,
  createTePapaDeck,
  createTePapaStairs,
} from "../../src/components/scene/port/waterfrontGeometry";
import { WATERFRONT_ORIGIN } from "../../src/components/scene/port/wharfPlan";
import { PONTOON_FREEBOARD } from "../../src/components/scene/vessels/marinaGeometry";
import { withHikitia } from "../../src/city/wellington/harbourShips";
import { hullFor } from "../../src/components/scene/vessels/hulls";

/** A model where it goes, to look for from above. */
function stand({ site: [east, north, height], create }: Monument) {
  const mesh = new Mesh(
    create().solid,
    new MeshStandardMaterial({ side: DoubleSide })
  );

  mesh.position.set(
    east - WATERFRONT_ORIGIN[0],
    height * VERTICAL_SCALE,
    WATERFRONT_ORIGIN[1] - north
  );
  mesh.updateMatrixWorld();

  return mesh;
}

describe("the inner waterfront", () => {
  const waterfront = createWaterfront(new MeshStandardMaterial());
  const meshes = [waterfront.mesh];

  it("keeps the main structures in the first instances of each section", () => {
    const { mesh, sections } = waterfront;
    const matrix = new Matrix4();
    const lamps = mesh.geometry.getAttribute("lamp");
    expect(lamps.count).toBe(mesh.count);
    expect(mesh.instanceColor?.count).toBe(mesh.count);
    let minVolume = Infinity;

    for (const { levels, start, count } of sections) {
      let limit = Infinity,
        i = start;

      for (const level of levels) {
        expect(level.limit).toBeLessThan(limit);
        limit = level.limit;

        for (let j = 0; j < level.count; j++, i++) {
          mesh.getMatrixAt(i, matrix);
          minVolume = Math.min(matrix.determinant(), minVolume);

          if (lamps.getX(i)) expect(limit).toBeGreaterThanOrEqual(0.65);
        }
      }

      expect(i).toBe(start + count);
    }

    expect(minVolume).toBeGreaterThan(0);
  });

  it("culls and restores whole sections without uploading a steady view again", () => {
    const { mesh, update } = createWaterfront(new MeshStandardMaterial());
    const full = mesh.count;

    const attributes = [
      mesh.instanceMatrix,
      mesh.instanceColor!,
      mesh.geometry.getAttribute("lamp"),
    ];

    const before = attributes.map((a) => a.array.slice());
    const view = new Frustum();

    for (const plane of view.planes) plane.constant = 1e5;
    const eye = new Vector3(350, 8, 530);
    update(eye, 0.001, view);
    expect(mesh.count).toBeGreaterThan(0);
    expect(mesh.count).toBeLessThan(full);
    const version = mesh.instanceMatrix.version;
    update(eye, 0.001, view);
    expect(mesh.instanceMatrix.version).toBe(version);
    view.planes[0].constant = -1e5;
    update(new Vector3(0, 500, 0), 0.001, view);
    expect(mesh.visible).toBe(false);
    view.planes[0].constant = 1e5;
    update(eye, 0.00001, view);
    expect(mesh.visible).toBe(true);
    expect(mesh.count).toBe(full);

    for (const [i, attribute] of attributes.entries())
      expect(attribute.array.every((v, k) => v === before[i][k])).toBe(true);
  });

  it("leaves a water passage beneath the two paths over Whairepo", () => {
    const all = [...meshes, stand(lagoonFootbridge)];

    // Across both decks, between the park and the pier in the middle.
    const through = new Raycaster(
      new Vector3(31.8, 1, 253),
      new Vector3(-0.748, 0, 0.6635).normalize(),
      0,
      24
    );

    expect(through.intersectObjects(all)).toHaveLength(0);

    const down = new Raycaster(
      new Vector3(26, 8, 267.4),
      new Vector3(0, -1, 0)
    );

    const inner = down.intersectObjects(all)[0].point.y;
    down.ray.origin.set(29.1, 8, 264.7);
    const outer = down.intersectObjects(all)[0].point.y;
    expect(inner).toBeGreaterThan(outer + 0.7);
    expect(outer).toBeGreaterThan(3);
  });

  it("takes steps down to the Water Whirler's walkway, below its deck", () => {
    const pier = stand(waterWhirler);
    const down = new Raycaster(new Vector3(), new Vector3(0, -1, 0));

    const at = (x: number, z: number) => {
      down.ray.origin.set(x, 20, z);

      return down.intersectObject(pier)[0].point.y / VERTICAL_SCALE;
    };

    const [promenade, walkway, deck] = [
      at(-14.8, 75.2),
      at(-8.2, 78.1),
      at(3.9, 84.9),
    ];

    expect(promenade).toBeCloseTo(2, 1);
    expect(walkway).toBeCloseTo(0.7, 1);
    expect(deck).toBeCloseTo(1.8, 1);
  });

  it("starts Point Jerningham's steps level with the walk, below its walls", () => {
    const walls = pointJerningham.map(stand);
    const down = new Raycaster(new Vector3(), new Vector3(0, -1, 0));

    const at = (e: number, n: number) => {
      down.ray.origin.set(e, 20, -n);

      return down.intersectObjects(walls)[0].point.y;
    };

    // The lidar has the walk at 2.35 m there, and it's drawn up to 0.095 m
    // over that, to clear the ground.
    const walk = 2.35 * VERTICAL_SCALE;

    const [top, second, third, last] = [
      at(2015.2, -62),
      at(2015, -61),
      at(2014.8, -60.1),
      at(2014.7, -59.4),
    ];

    expect(top - walk).toBeGreaterThan(0.09);
    expect(top - walk).toBeLessThan(0.13);
    // A seat down to the next, then a step at a time.
    expect(top - second).toBeGreaterThan(0.4);
    expect(second - third).toBeCloseTo(0.2, 1);
    expect(third - last).toBeCloseTo(0.2, 1);

    // The blocks either side, and the inner wall behind them.
    for (const [e, n] of [
      [2012.5, -62.72],
      [2017.5, -61.6],
      [2011.9, -65.66],
      [2018, -64.5],
    ])
      expect(at(e, n) - walk).toBeGreaterThan(0.45);
  });

  it("stands Oriental Parade's sea wall a seat high, but for the ways down", () => {
    const walls = orientalWall.map(stand);
    const down = new Raycaster(new Vector3(), new Vector3(0, -1, 0));

    const over = (e: number, n: number, promenade: number) => {
      down.ray.origin.set(e, 20, -n);

      return (
        down.intersectObjects(walls)[0].point.y - promenade * VERTICAL_SCALE
      );
    };

    // Along the beach, and its ledge out from that.
    expect(over(1091.64, -616.6, 2.29)).toBeCloseTo(0.5, 1);
    expect(over(1091.9, -616.2, 2.29)).toBeCloseTo(0.24, 1);
    // Past the bay.
    expect(over(1608.18, -347.62, 2.15)).toBeCloseTo(0.5, 1);

    for (const [e, n, promenade] of [
      [1014.2, -570.75, 2.57],
      [1121.9, -628.14, 2.46],
      [1407.1, -582.65, 1.84],
    ])
      expect(Math.abs(over(e, n, promenade))).toBeLessThan(0.05);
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

  it("keeps a clear passage over Te Papa Lagoon under the glazed link", async () => {
    const down = new Raycaster(
      new Vector3(244.6, 14, 459.3),
      new Vector3(0, -1, 0)
    );

    expect(down.intersectObjects(meshes)[0].point.y).toBeCloseTo(10.04);

    const lakes: LakesFile = JSON.parse(
      readFileSync("public/lakes/lakes.json", "utf8")
    );

    const water = new Mesh(createLakesGeometry(lakes, WATERFRONT_ORIGIN));
    expect(down.intersectObject(water)[0].point.y).toBeCloseTo(1.92);

    // Check the shipped museum as well as the waterfront. Dropping
    // the bridge roof to the ground used to seal this passage.
    const through = new Raycaster(
      new Vector3(249, 3.5, 456),
      new Vector3(-0.77, 0, 0.64).normalize(),
      0,
      11
    );

    expect(
      through.intersectObjects([...meshes, new Mesh(createTePapaDeck())])
    ).toHaveLength(0);

    await expectOpen(through);
  });

  it("leaves the former council offices and Wakefield Street link clear at every LOD", async () => {
    for (const [x, z] of [
      [-241, 352],
      [-210, 385],
      [-95, 525.8],
    ]) {
      await expectOpen(
        new Raycaster(new Vector3(x, 60, z), new Vector3(0, -1, 0), 0, 55)
      );
    }
  });

  async function expectOpen(through: Raycaster) {
    const manifest: BuildingsManifest = JSON.parse(
      readFileSync("public/buildings/manifest.json", "utf8")
    );

    const dx = WATERFRONT_ORIGIN[0] - manifest.origin[0];
    const dz = manifest.origin[1] - WATERFRONT_ORIGIN[1];
    through.ray.origin.add(new Vector3(dx, 0, dz));
    const material = new MeshStandardMaterial({ side: DoubleSide });
    const start = through.ray.origin;
    const end = through.ray.at(through.far, new Vector3());
    let checked = 0;

    for (const { level, tiles } of manifest.levels) {
      for (const [x, y, minX, minZ, maxX, maxZ] of tiles) {
        if (
          minX > Math.max(start.x, end.x) ||
          maxX < Math.min(start.x, end.x) ||
          minZ > Math.max(start.z, end.z) ||
          maxZ < Math.min(start.z, end.z)
        )
          continue;
        const file = readFileSync(`public/buildings/${level}/${x}/${y}.bin`);

        const { data } = await decodeTile(new Uint8Array(file).buffer, {
          minX,
          minZ,
          maxX,
          maxZ,
          encoding: manifest.encoding,
        });

        if (!data) continue;
        checked++;
        const geometry = new BufferGeometry();
        geometry.setAttribute(
          "position",
          new BufferAttribute(data.position, 3)
        );
        geometry.setIndex(new BufferAttribute(data.index, 1));
        expect(
          through.intersectObject(new Mesh(geometry, material))
        ).toHaveLength(0);
      }
    }

    expect(checked).toBeGreaterThanOrEqual(manifest.levels.length);
  }

  it("keeps the tidal openings and the higher lagoon clear of terrain", () => {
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

      prepareGround(index, tile, heights);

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
      expect(at(246, 459)).toBeLessThan(1.92);
      expect(at(261, 453)).toBeLessThan(1.92);
      // The coarser tile's filter reaches the drop at the quay's edge from here.
      expect(at(266, 423)).toBeCloseTo(3, 1);
    }
  });

  it("places both diving ledges over the closed end, clear of the footbridge", () => {
    const all = [...meshes, stand(divingPlatform)];

    const down = new Raycaster(
      new Vector3(89.2, 12, 461.5),
      new Vector3(0, -1, 0)
    );

    expect(down.intersectObjects(all)[0].point.y).toBeCloseTo(8.1, 0);
    down.ray.origin.set(89.5, 12, 466.5);
    expect(down.intersectObjects(all)[0].point.y).toBeCloseTo(5.2, 0);

    down.ray.origin.set(86.8, 12, 442);
    expect(down.intersectObjects(all)[0].point.y).toBeLessThan(5);
    down.ray.origin.set(84, 12, 441.81);
    expect(down.intersectObjects(all)[0].point.y).toBeGreaterThan(4.7);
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
