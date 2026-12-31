import type { StadiumData } from "../../src/components/scene/events/Stadium";
import type { Boat } from "../../src/components/scene/vessels/Moored";
import type { MarinaGroups } from "../../src/components/scene/vessels/Marinas";
import { readFileSync } from "node:fs";
import { brotliDecompressSync } from "node:zlib";
import { expect, it } from "vitest";
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  InstancedBufferAttribute,
  Matrix4,
  MeshBasicMaterial,
  Vector3,
} from "three/webgpu";
import { encodePack } from "../../scripts/models/pack";
import { detailTiles } from "../../scripts/models/tiles";
import { city } from "../../src/city";
import type { Projection } from "../../src/city/config";
import { boxOf, readPack } from "../../src/components/scene/assets/modelPack";
import { detailLOD } from "../../src/components/scene/details/Details";
import type {
  DetailManifest,
  Detail,
} from "../../src/components/scene/details/types";
import { createWaterfront } from "../../src/components/scene/port/waterfrontGeometry";
import {
  SWT_2_3_82,
  E_44,
} from "../../src/components/scene/landmarks/turbineModels";

const load = <T = null>(file: string) =>
  readPack<T>(
    new Uint8Array(
      brotliDecompressSync(readFileSync("public/scenery/" + file + ".bin"))
    ).buffer
  );

const manifest: DetailManifest = JSON.parse(
  readFileSync("public/scenery/details/manifest.json", "utf8")
);

const triangles = (g: BufferGeometry) =>
  ((g.index?.count ?? g.getAttribute("position").count) / 3) *
  (g.getAttribute("place")?.count ?? 1);

it("round trips geographic positions through the configured projection", () => {
  const projection: Projection = city.projection;

  for (const [lat, lon] of [
    [-41.3, 174.8],
    [-36.85, 174.76],
    [-43.53, 172.64],
  ]) {
    const [y, x] = projection.unproject(...projection.project(lat, lon));
    expect(y).toBeCloseTo(lat, 7);
    expect(x).toBeCloseTo(lon, 7);
  }
});

it("keeps typed model attributes exact and rejects incomplete packets", () => {
  const shape = new BoxGeometry();
  shape.setAttribute(
    "test",
    new InstancedBufferAttribute(new Uint8Array([9, 10]), 1, true)
  );

  const raw = new Uint8Array(brotliDecompressSync(encodePack({ shape }, null)))
    .buffer;

  const decoded = readPack(raw).geometry("shape");
  expect(decoded.index?.array).toEqual(shape.index?.array);
  expect(decoded.getAttribute("test")).toBeInstanceOf(InstancedBufferAttribute);
  expect(decoded.getAttribute("test").normalized).toBe(true);
  expect(decoded.getAttribute("test").array).toEqual(new Uint8Array([9, 10]));
  expect(() => readPack(raw.slice(0, -1))).toThrow(/pack/);
  expect(() => readPack(raw).geometry("absent")).toThrow(/absent/);
});

it("has numbers for the bounds of a model with nothing in it, as V8 needs", () => {
  const nothing = new BufferGeometry();
  nothing.setAttribute("position", new BufferAttribute(new Float32Array(0), 3));

  const raw = new Uint8Array(
    brotliDecompressSync(encodePack({ nothing }, null))
  ).buffer;

  // JSON has no Infinity.
  expect(new TextDecoder().decode(raw)).toContain(
    '"bounds":[[null,null,null],[null,null,null]]'
  );
  const { boundingBox } = readPack(raw).geometry("nothing");
  expect(boundingBox?.isEmpty()).toBe(true);
  expect(boundingBox?.min.toArray()).toEqual([Infinity, Infinity, Infinity]);
});

it("publishes a feature crossing a cell edge once with its full rotated extent", () => {
  const tiles = detailTiles({ origin: [1, 2], rootSize: 2048 }, 2);
  tiles.add(new BoxGeometry(4, 4, 40), {
    name: "bridge",
    id: "test",
    position: [1, 0, 10],
    yaw: Math.PI / 2,
    limit: 1,
    finish: { type: "paint", roughness: 1 },
  });

  const data: DetailManifest = JSON.parse(
    tiles.encode().get("manifest.json")!.toString()
  );

  expect(data.pages).toHaveLength(1);
  expect(data.pages[0].key).toBe("2/2/2");
  expect(
    boxOf(data.pages[0].bounds).containsPoint(new Vector3(-18, 1, 10))
  ).toBe(true);
});

it("ships every wharf instance once, and a cheaper independent mesh for each refinement", () => {
  const waterfront = createWaterfront(new MeshBasicMaterial());
  const ids = new Set<string>();
  const actual: string[] = [];
  const matrix = new Matrix4();

  for (const page of manifest.pages) {
    const base = load<Detail[]>("details/" + page.key);
    const fine = page.refinement && load("details/" + page.key + ".fine");

    for (const item of base.metadata) {
      expect(ids.has(item.id)).toBe(false);
      ids.add(item.id);
      const shape = base.geometry(item.id);

      const bounds = shape
        .boundingBox!.clone()
        .applyMatrix4(
          new Matrix4()
            .makeRotationY(item.yaw ?? 0)
            .setPosition(...item.position)
        );

      expect(boxOf(page.bounds).containsBox(bounds)).toBe(true);
      const lod = detailLOD(item);
      expect(lod.select(item.limit, 1)).toBe("hidden");

      if (item.farFrom) {
        const far = base.geometry(item.id + "-far");
        expect(triangles(far)).toBeLessThan(triangles(shape));
        expect(lod.select(item.farFrom, 1)).toBe("far");
        expect(far.boundingBox).toEqual(shape.boundingBox);
        expect(Object.keys(far.attributes).sort()).toEqual(
          Object.keys(shape.attributes).sort()
        );
      }

      if (item.fineBelow) {
        expect(boxOf(page.refinement!.bounds).containsBox(bounds)).toBe(true);
        expect(lod.select(item.fineBelow, 1)).toBe("base");
        expect(lod.select(item.fineBelow, 0.5)).toBe("fine");
        const close = fine!.geometry(item.id);
        expect(triangles(close)).toBeGreaterThan(triangles(shape));
        expect(Object.keys(close.attributes).sort()).toEqual(
          Object.keys(shape.attributes).sort()
        );
        expect(() => base.geometry(item.id + "-fine")).toThrow();
      }

      if (item.finish.type === "boxes" && item.finish.sections) {
        const transforms = shape.getAttribute("matrix");

        const count = item.finish.sections
          .flatMap((s) => s.levels)
          .reduce((sum, l) => sum + l.count, 0);

        expect(count).toBe(transforms.count);

        for (let i = 0; i < count; i++)
          actual.push(
            matrix.fromArray(transforms.array, 16 * i).elements.join(",")
          );
      }
    }
  }

  const expected = Array.from({ length: waterfront.mesh.count }, (_, i) => {
    waterfront.mesh.getMatrixAt(i, matrix);

    return matrix.elements.join(",");
  });

  expect(actual.sort()).toEqual(expected.sort());

  for (const key of [
    "equipment",
    "rubber",
    "stairs",
    "yard",
    "recreation",
    "crane-0",
    "luffing",
  ])
    expect(ids.has(key)).toBe(true);
});

it("preserves vertex channels for animation at both resolutions", () => {
  const towers = load("towers");

  for (const { name } of [SWT_2_3_82, E_44]) {
    const near = towers.geometry(name);
    const far = towers.geometry(name + "-far");
    expect(triangles(far)).toBeLessThan(triangles(near) / 2);
    const part = far.getAttribute("part");
    expect(
      new Set(Array.from({ length: part.count }, (_, i) => part.getX(i)))
    ).toEqual(new Set([0, 1, 2, 3, 4]));
    expect(far.getAttribute("rotor").count).toBe(part.count);
  }

  const cars = load("cablecar");
  expect(triangles(cars.geometry("distant"))).toBeLessThan(
    triangles(cars.geometry("car"))
  );
  expect(cars.geometry("distant").hasAttribute("glow")).toBe(true);
  const lamps = load("airfield").geometry("lights");

  for (const name of ["a", "b", "c", "d"])
    expect(lamps.getAttribute(name).count).toBe(
      lamps.getAttribute("position").count
    );
});

it("bounds the work per view, counting every container instance and the painted ground", () => {
  const costs = new Map<string, (mpp: number) => number>();

  for (const page of manifest.pages) {
    const base = load<Detail[]>("details/" + page.key);

    for (const item of base.metadata) {
      const select = detailLOD(item);
      costs.set(item.id, (mpp) => {
        const level = select.select(mpp, 1);

        if (level === "hidden") return 0;

        if (level === "fine")
          return triangles(
            load("details/" + page.key + ".fine").geometry(item.id)
          );

        return triangles(
          base.geometry(item.id + (level === "far" ? "-far" : ""))
        );
      });
    }
  }

  const playground = (mpp: number) =>
    costs.get("equipment")!(mpp) + costs.get("rubber")!(mpp);

  expect(playground(0.05)).toBeGreaterThan(24000);
  expect(playground(0.2)).toBeLessThanOrEqual(750);
  expect(playground(0.5)).toBeLessThanOrEqual(128);
  expect(costs.get("equipment")!(2.25)).toBe(0);
  expect(playground(3)).toBe(0);
  const yard = costs.get("yard")!;
  expect(yard(1)).toBeLessThan(yard(0.1) / 2);
  expect(yard(4)).toBeLessThanOrEqual(1024);
});

it("prepares the stadium, floating and fixed marina parts and occupied berths", () => {
  const stadium = load<StadiumData>("stadium");
  expect(stadium.metadata.banks).toHaveLength(36 * 3);
  expect(triangles(stadium.geometry("pitch"))).toBeGreaterThan(0);
  const marinas = load<MarinaGroups>("marinas");

  for (const group of [
    marinas.metadata.pontoons,
    marinas.metadata.breakwaters,
  ]) {
    expect(group.length).toBeGreaterThan(0);

    for (const id of group)
      expect(triangles(marinas.geometry(id))).toBeGreaterThan(0);
  }

  const { metadata: boats } = load<Boat[]>("moorings");
  expect(boats.length).toBeGreaterThan(100);
  expect(
    boats.every(
      ({ x, z }) => Math.max(Math.abs(x), Math.abs(z)) < city.rootSize / 2
    )
  ).toBe(true);
});

it("publishes the park beds and parking alongside the other detail tiles", () => {
  const beds = load("details/7/66/65.fine")
    .geometry("garden-plants")
    .getAttribute("position");

  expect(beds.count).toBeGreaterThan(4000);
  expect(readFileSync("public/scenery/details/parking.bin").length).toBe(
    60 * 13
  );
});

it("loads standing water by surface type and river flow from prepared attributes", () => {
  const lakes = load<string[]>("../lakes/surfaces");
  expect(lakes.metadata.sort()).toEqual(["lakes", "pond"]);

  for (const id of lakes.metadata)
    expect(triangles(lakes.geometry(id))).toBeGreaterThan(0);
  const river = load("../rivers/surfaces").geometry("rivers");
  expect(river.getAttribute("flow").count).toEqual(
    river.getAttribute("position").count
  );
});

it("draws every building modelled by hand simpler with distance", () => {
  const total = { fine: 0, base: 0, far: 0 };

  for (const { key, refinement } of manifest.pages) {
    const base = load<Detail[]>("details/" + key);
    const fine = refinement && load("details/" + key + ".fine");

    for (const { id, limit, finish, fineBelow, farFrom } of base.metadata) {
      // Most glass is as simple as it can be already.
      if (finish.type !== "civic") continue;
      const near = triangles(base.geometry(id));

      // So are a few plain blocks, and a dome of broad faces from far off.
      if (!fineBelow) expect(near, id).toBeLessThan(3500);

      if (limit > 2 && !farFrom) expect(near, id).toBeLessThan(1500);
      total.fine += fineBelow ? triangles(fine!.geometry(id)) : near;
      total.base += near;
      total.far += farFrom ? triangles(base.geometry(id + "-far")) : near;
    }
  }

  // They're all in view from the hills, so the last step is what counts.
  expect(total.base).toBeLessThan(0.6 * total.fine);
  expect(total.far).toBeLessThan(0.3 * total.fine);
});

it("keeps whole buildings in files of their own, so far views fetch little else", () => {
  const far = manifest.pages.filter(({ key }) => key.endsWith("-far"));
  expect(far.length).toBeGreaterThan(1);

  for (const { key, limit } of far) {
    expect(limit).toBeGreaterThan(35);

    for (const { finish } of load<Detail[]>("details/" + key).metadata)
      expect(["civic", "glazing"]).toContain(finish.type);
  }

  const near = manifest.pages.filter(({ key }) => !key.endsWith("-far"));
  expect(Math.max(...near.map(({ limit }) => limit))).toBeLessThan(35);
});
