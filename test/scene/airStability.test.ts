import {
  BufferGeometry,
  PerspectiveCamera,
  Vector2,
  Vector3,
} from "three/webgpu";
import { expect, it } from "vitest";
import {
  DIRECTIONS,
  LightWalls,
  packShadows,
  wallIndex,
  WORDS,
} from "../../src/components/scene/air/lightOcclusion";
import {
  LightGrid,
  HEAD,
  WINDOW,
} from "../../src/components/scene/air/localLights";
import { createVolumeHistory } from "../../src/components/scene/air/volumeHistory";

const at = (grid: LightGrid, dir: number) =>
  (grid.depth[DIRECTIONS + dir] * 36) / 255;

it("finds the nearest wall across the azimuth seam, in either winding, ignoring an overhead deck", () => {
  const walls = new LightWalls();
  walls.add(-6, -2, -6, 2, 0, 4);
  walls.add(-4, 2, -4, -2, 0, 4);
  walls.add(-1, -2, -1, 2, 3, 6);
  const grid = new LightGrid();
  grid.begin(new Vector3(), true);
  grid.walls.push(walls);
  grid.add(HEAD, 0, 0.7, 0, -1, 0, 0, 1);
  grid.shadows();

  for (const dir of [63, 64, 65]) expect(at(grid, dir)).toBeCloseTo(4, 0);
  expect(at(grid, 0)).toBe(36);
  expect(at(grid, 32)).toBe(36);
});

it("uses indexed and unindexed walls without shadowing the emitting pane itself", () => {
  const grid = new LightGrid();
  grid.begin(new Vector3(), true);
  const position = [3, 0, -1, 3, 4, -1, 3, 0, 1];
  const owner = new BufferGeometry();
  const indexed = wallIndex(owner, () => ({ position, index: [0, 1, 2] }));
  expect(
    wallIndex(owner, () => {
      throw Error("reread");
    })
  ).toBe(indexed);
  grid.walls.push(
    indexed,
    wallIndex(new BufferGeometry(), () => ({
      position: [0, 0, -1, 0, 3, -1, 0, 0, 1],
    }))
  );
  grid.add(WINDOW, 0, 2, 0, 1, 0, 0, 1);
  grid.shadows();
  expect(at(grid, 0)).toBeCloseTo(3, 0);
  expect(at(grid, DIRECTIONS - 1)).toBeCloseTo(3, 0);
});

it("lets a passing vehicle cut a beam on the same road and clears it on the next frame", () => {
  const grid = new LightGrid();

  const render = (y: number) => {
    grid.begin(new Vector3(), true);
    grid.add(HEAD, 0, 0.7, 0, 0, 1, 0.1, 1);
    grid.cars.vehicle(0, y, 10, 0, 1, 2, 2, 1.4, 0.1);
    grid.shadows();

    return at(grid, 32);
  };

  expect(render(1)).toBeCloseTo(8.1, 0);
  expect(render(6)).toBe(36);
});

it("packs every adjoining pair of distances in one exact float including the last and first", () => {
  const depth = Uint8Array.from(
    { length: DIRECTIONS * 3 },
    (_, i) => 255 - ((i * 37) % 256)
  );

  const data = new Float32Array(3 * WORDS + 4);
  packShadows(depth, data, 4, 2);

  for (let id = 1; id <= 2; id++) {
    for (let i = 0; i < DIRECTIONS; i++) {
      const word = data[4 + id * WORDS + (i >> 1)];
      const pair = word >> ((i % 2) * 8);
      expect(pair & 255).toBe(depth[id * DIRECTIONS + i]);
      expect((pair >> 8) & 255).toBe(
        depth[id * DIRECTIONS + ((i + 1) % DIRECTIONS)]
      );
    }
  }
});

it("holds only compatible volume fills and fades out translations before a cut", () => {
  const camera = new PerspectiveCamera();
  const history = createVolumeHistory(camera);
  const density = new Vector2(1, 0);

  const weight = (near = true, moving = true) => {
    history.prepare(near, moving, density);

    return history.weight.value;
  };

  expect(weight()).toBe(0);
  history.accept(true, true, density);
  const full = weight();
  expect(full).toBeGreaterThan(0);
  expect(weight(false)).toBe(0);
  expect(weight(true, false)).toBe(0);
  camera.position.x = 6;
  expect(weight()).toBeCloseTo(full * 0.5);
  camera.position.x = 13;
  expect(weight()).toBe(0);
  camera.position.x = 0;
  density.set(0, 1);
  expect(weight()).toBe(0);
  history.accept(true, true, density);
  expect(weight()).toBe(full);
  density.set(0, 0);
  history.accept(false, false, density);
  expect(weight(false, false)).toBe(0);
  history.accept(true, true, density);
  expect(weight()).toBe(full);
  history.invalidate();
  expect(weight()).toBe(0);
});

it("keeps static rows only while their wall tiles and emitters match", () => {
  const grid = new LightGrid();
  const walls = new LightWalls();
  walls.add(4, -1, 4, 1, 0, 4);

  const render = (x: number, tile: LightWalls) => {
    grid.begin(new Vector3(), true);
    grid.walls.push(tile);
    grid.add(WINDOW, x, 2, 0, 1, 0, 0, 1);
    grid.shadows();

    return at(grid, 0);
  };

  expect(render(0, walls)).toBeCloseTo(4, 0);
  expect(render(0, walls)).toBeCloseTo(4, 0);
  expect(render(2, walls)).toBeCloseTo(2, 0);
  expect(render(2, new LightWalls())).toBe(36);
  expect(render(2, walls)).toBeCloseTo(2, 0);
});
