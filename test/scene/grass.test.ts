// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import {
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  PerspectiveCamera,
  WebGPURenderer,
} from "three/webgpu";
import { describe, expect, it, vi } from "vitest";
import { sendCompute } from "../../src/components/scene/frame/compute";
import { clumpTexture } from "../../src/components/scene/grass/clump";
import {
  BANKS,
  longGrass,
  NONE,
  OPEN,
} from "../../src/components/scene/grass/cover";
import { createField } from "../../src/components/scene/grass/field";
import {
  CELLS,
  readGround,
  SAMPLES,
} from "../../src/components/scene/grass/ground";
import {
  BLADES,
  CARDS,
  tuftsFrom,
} from "../../src/components/scene/grass/tufts";
import { Turf } from "../../src/components/scene/grass/turf";
import {
  createTurfMap,
  TURF_SPAN,
} from "../../src/components/scene/grass/turfMap";
import { WaterCover } from "../../src/components/scene/grass/water";
import {
  GRASS_SKY,
  GRASS_TONE,
  grassDetail,
} from "../../src/components/scene/terrain/grassDetail";
import {
  createLandcoverBounds,
  GRASS_SIZE,
} from "../../src/components/scene/terrain/surface";

/** Ground on a slope, with a street down one side and a house. */
const ground = (slope = 0) => ({
  heightAt: (x: number) => 10 + x * slope,
  levelAt: () => 7,
  surfaceAt(
    x: number,
    _z: number,
    out: { building: number; kerb: number; relief?: number }
  ) {
    out.building = x > 1000 ? 1 : 0;
    // As the tiles have it: 8 to a metre about 128.
    out.kerb = Math.min(Math.max((128 + 8 * (x + 1000)) / 255, 0), 1);
    out.relief = 0.5;

    return true;
  },
});

const dry = { covers: () => false };

describe("the grass from above", () => {
  const size = GRASS_SIZE;
  const data = grassDetail(size);

  it("is the same every time, and about the mean the shader takes it for", () => {
    expect(grassDetail(size)).toEqual(data);

    const mean = [0, 1, 2, 3].map(
      (channel) =>
        data.reduce((sum, v, i) => (i % 4 === channel ? sum + v : sum), 0) /
        255 /
        size ** 2
    );

    expect(mean[0]).toBeCloseTo(GRASS_TONE, 1);
    // No way it leans, or a hill of it would be lit from the wrong side.
    expect(mean[1]).toBeCloseTo(0.5, 1);
    expect(mean[2]).toBeCloseTo(0.5, 1);
    expect(mean[3]).toBeCloseTo(GRASS_SKY, 1);
  });

  it("has no seam where it repeats", () => {
    const step = (a: number, b: number) => {
      let sum = 0;

      for (let i = 0; i < size; i++)
        sum += Math.abs(data[(i * size + a) * 4] - data[(i * size + b) * 4]);

      return sum / size;
    };

    let inside = 0;

    for (let x = 1; x < size; x++) inside += step(x - 1, x) / (size - 1);
    expect(step(size - 1, 0)).toBeLessThan(inside * 1.5);
  });
});

it("fills out the base of a grass card while keeping the tips separate", () => {
  const map = clumpTexture();
  const { data, width, height } = map.image;
  expect([width, height]).toEqual([128, 64]);
  expect(map.generateMipmaps).toBe(true);

  if (!data) throw new Error("Missing grass card pixels");

  const quarter = (width * height) / 4;

  const coverage = (band: number) => {
    let blades = 0;

    for (let i = band * quarter; i < (band + 1) * quarter; i++)
      if (data[i * 4 + 3]) blades++;

    return blades / quarter;
  };

  // The bottom of the card is buried in the slope.
  expect(coverage(1)).toBeGreaterThan(0.4);
  expect(coverage(1)).toBeLessThan(0.6);
  expect(coverage(3)).toBeGreaterThan(0);
  expect(coverage(3)).toBeLessThan(0.1);
  map.dispose();
});

describe("where tufts can stand", () => {
  const turf = new Turf(gunzipSync(readFileSync("public/details/turf.bin")));

  it("finds fields on both sides of the origin and keeps hard courts clear", () => {
    expect(turf.at(-3645, -69)).toBe(1); // Karori
    expect(turf.at(1565, -3959)).toBe(1); // Nairnville
    expect(turf.at(2186, 3127)).toBe(1); // Kilbirnie
    expect(turf.at(2118, 3043)).toBe(-1);
    expect(turf.at(-2609, -1658)).toBe(0); // hillside
  });

  it("includes shared pitches but leaves courts and laid turf clear", () => {
    expect(turf.at(27, 746)).toBe(-1); // Boyd-Wilson's turf, with its lines
    expect(turf.at(2474, 3178)).toBe(-1); // Evans Bay's
    expect(turf.at(1921, 2366)).toBe(1); // Hataitai, softball and rugby
    expect(turf.at(5640, -13207)).toBe(1); // Tawa College
    expect(turf.at(86, 838)).toBe(-1); // School basketball court
    expect(turf.at(781, 4254)).toBe(-1); // Tennis
  });

  it("leaves paved squares clear", () => {
    expect(turf.at(826, 1381)).toBe(-1); // Pukeahu
    expect(turf.at(1307, 418)).toBe(-1); // The waterfront's sign
  });

  it("keeps the terrain aligned with the blades across camera moves", () => {
    const { map, centre, update } = createTurfMap();

    const painted = (x: number, z: number) => {
      const col = Math.floor((x - centre.value.x + TURF_SPAN / 2) / 2);
      const row = Math.floor((z - centre.value.y + TURF_SPAN / 2) / 2);

      return map.image.data?.[row * map.image.width + col];
    };

    const FIELD = [1921, 2366] as const; // Hataitai
    const COURT = [2118, 3043] as const; // Kilbirnie
    update(turf, 2000, 2700);
    expect(painted(...FIELD)).toBe(255);
    expect(painted(...COURT)).toBe(0);
    const version = map.version;
    update(turf, 1994, 2680);
    expect(map.version).toBe(version);
    update(turf, 1840, 2700);
    expect(map.version).toBeGreaterThan(version);
    expect(painted(...FIELD)).toBe(255);
    expect(painted(...COURT)).toBe(0);
    update(turf, -3645, -69);
    expect(painted(-3645, -69)).toBe(255);
    map.dispose();
  });

  it("passes mowing to both levels while keeping obstacles clear", () => {
    const data = new Uint8Array(260);
    data.fill(255, 4, 132);
    // First cell of the next row is a hard court.
    data[8] = 254;
    data[136] = 1;
    const turf = new Turf(data);
    const out = new Float32Array(SAMPLES ** 2 * 4);

    for (const { spacing } of [BLADES, CARDS]) {
      const span = readGround(ground(), dry, 0, 0, out, 0, spacing, turf);
      expect(span?.lawn).toBe(true);
      expect(Array.from(out.slice(0, 4))).toEqual([10, 0.5, 1, 1]);
      const court = 4 * SAMPLES * (2 / spacing);
      expect(out[court + 2]).toBe(0);
      expect(out[court + 3]).toBe(0);

      const lake = readGround(
        ground(),
        { covers: () => true },
        0,
        0,
        out,
        0,
        spacing,
        turf
      );

      expect(lake?.free).toBe(false);
      expect(lake?.lawn).toBe(false);
    }
  });

  it("leaves a path's edge clear of tufts, and the lawn painted up to it", () => {
    const data = new Uint8Array(260);
    data.fill(255, 4, 132);

    // A path over part of the second square of every row.
    for (let row = 0; row < 32; row++) data[132 + row * 4] = 2;

    const turf = new Turf(data);
    const pixels = new Uint8Array(32 * 32);
    turf.paint(0, 0, pixels, 32);
    expect(pixels.every((v) => v === 255)).toBe(true);

    // Free to either side of it, and at neither of its edges.
    expect([1, 2, 3, 4, 5].map((x) => turf.corner(x, 9))).toEqual([
      1, -1, -1, -1, 1,
    ]);
  });

  it("knows water by its triangles, islands and all", () => {
    // A 100 m square with its middle 20 m left out, as two strips and two ends.
    const strip = (x0: number, z0: number, x1: number, z1: number) => [
      x0,
      5,
      z0,
      x1,
      5,
      z0,
      x1,
      5,
      z1,
      x0,
      5,
      z0,
      x1,
      5,
      z1,
      x0,
      5,
      z1,
    ];

    const geometry = new BufferGeometry();
    geometry.setAttribute(
      "position",
      new BufferAttribute(
        new Float32Array([
          ...strip(-50, -50, 50, -10),
          ...strip(-50, 10, 50, 50),
          ...strip(-50, -10, -10, 10),
          ...strip(10, -10, 50, 10),
        ]),
        3
      )
    );

    const water = new WaterCover();
    water.add(geometry);
    expect(water.covers(-49, 49)).toBe(true);
    expect(water.covers(30, 0)).toBe(true);
    expect(water.covers(0, 0)).toBe(false);
    expect(water.covers(51, 0)).toBe(false);
    expect(water.covers(5000, 0)).toBe(false);
  });

  it("rules out bush and town, but not their edges or the town's banks", () => {
    const width = 128;
    const map = new Uint8ClampedArray(width * 64 * 4);

    // Bush, then open country, then town.
    for (let i = 0; i < width * 64; i++) {
      map[i * 4] = i % width < 32 ? 255 : 0;
      map[i * 4 + 2] = i % width >= 80 ? 217 : 0;
      map[i * 4 + 3] = 255;
    }

    const cover = longGrass(map, width);
    const at = (x: number) => cover[32 * width + x];
    expect([at(5), at(28)]).toEqual([NONE, NONE]);
    expect([at(31), at(50), at(79)]).toEqual([OPEN, OPEN, OPEN]);
    // Deep in town nothing's open ground; a park there still has its banks.
    expect(at(120)).toBe(NONE);

    for (let y = 28; y < 36; y++)
      for (let x = 116; x < 124; x++) map[(y * width + x) * 4 + 2] = 0;
    expect(longGrass(map, width)[32 * width + 120]).toBe(BANKS);
  });

  it("keeps slopes in metres per metre on the coarser grid", () => {
    const out = new Float32Array(SAMPLES ** 2 * 4);

    const read = (slope: number) =>
      readGround(ground(slope), dry, 1, 0, out, 0, CARDS.spacing);

    expect(read(0.25)).toEqual({
      low: 14,
      high: 18,
      bank: false,
      free: true,
      lawn: false,
    });
    expect(read(0.5)?.bank).toBe(true);
  });

  it("reads the ground, and what's in the way", () => {
    const out = new Float32Array(SAMPLES ** 2 * 4);

    const read = (cx: number, slope = 0, water = dry) =>
      readGround(ground(slope), water, cx, 0, out, 0);

    expect(read(0)).toEqual({
      low: 10,
      high: 10,
      bank: false,
      free: true,
      lawn: false,
    });
    expect(Array.from(out.slice(0, 4))).toEqual([10, 0.5, 1, 0]);
    expect(read(0, 0.5)).toEqual({
      low: 10,
      high: 14,
      bank: true,
      free: true,
      lawn: false,
    });
    // In a house, in a lake, and from the kerb out.
    expect(read(130)?.free).toBe(false);
    expect(read(0, 0, { covers: () => true })?.free).toBe(false);
    read(-1000 / CELLS);
    expect(out[2]).toBe(0);
    expect(out[4 * 4 + 2]).toBe(1);
    expect(
      readGround({ ...ground(), heightAt: () => undefined }, dry, 0, 0, out, 0)
    ).toBeNull();
  });
});

it.each([BLADES, CARDS])("draws all tufts in reach up to $far m", (level) => {
  const { near, far: FAR, tufts: TUFTS, thinning } = level;
  expect(tuftsFrom(0, level)).toBe(TUFTS);
  expect(tuftsFrom(FAR, level)).toBe(0);

  // As the vertex shader has the nth's reach.
  const reach = (n: number) =>
    FAR + (near - FAR) * ((n + 0.5) / TUFTS) ** (1 / thinning);

  for (let distance = 0; distance < FAR; distance += 1.7) {
    const count = tuftsFrom(distance, level);

    if (count < TUFTS) expect(reach(count)).toBeLessThanOrEqual(distance);

    if (count > 1) expect(reach(count - 2)).toBeGreaterThan(distance);
  }
});

describe("the field about the camera", () => {
  async function field(level = BLADES, coverAt = () => OPEN, turf?: Turf) {
    const compute = vi.fn();

    const renderer = new WebGPURenderer();
    vi.spyOn(renderer, "compute").mockImplementation(compute);
    vi.spyOn(renderer, "compileComputeAsync").mockResolvedValue(undefined);

    const map = new DataTexture(new Uint8Array(4), 1, 1);

    const maps = {
      landcover: map,
      landcoverBounds: createLandcoverBounds(),
      detail: map,
      tone: map,
      sward: map,
    };

    const grass = createField(
      renderer,
      maps,
      ground(),
      dry,
      coverAt,
      level,
      turf
    );

    // For its shader.
    await new Promise((done) => setTimeout(done));
    const camera = new PerspectiveCamera(50, 1.6, 1, 1000);

    /** A few frames at a place, looking north and down. */
    const stand = (x: number, y: number, frames = 120) => {
      camera.position.set(x, y, 0);
      camera.lookAt(x, y - 4, -20);
      camera.updateMatrixWorld();

      for (let i = 0; i < frames; i++) {
        grass.update(camera);
        sendCompute(renderer);
      }

      const { geometry } = grass.mesh;
      const count = "instanceCount" in geometry ? geometry.instanceCount : 0;
      // SAFETY: createTufts makes it of words.
      const ids = geometry.getAttribute("tuft").array as Uint32Array;

      return grass.mesh.visible ? ids.slice(0, Number(count)) : [];
    };

    return { stand, compute, dispose: grass.dispose, mesh: grass.mesh };
  }

  it.each([BLADES, CARDS])(
    "keeps a stable field with $tufts plants per chunk",
    async (level) => {
      const { stand, compute, dispose } = await field(level);
      const drawn = stand(0, 18);
      expect(drawn.length).toBeGreaterThan(2000);
      // Each the once, and in one of the slots there are.
      expect(new Set(drawn).size).toBe(drawn.length);
      expect(Math.max(...drawn)).toBeLessThan(level.slots * level.tufts);

      // With the camera still it plants no more.
      const planted = compute.mock.calls.length;
      expect(planted).toBeGreaterThan(10);
      expect(stand(0, 18, 30)).toEqual(drawn);
      expect(compute).toHaveBeenCalledTimes(planted);
      expect(stand(0, 200, 2)).toEqual([]);
      dispose();
    }
  );

  it.each([NONE, BANKS])(
    "plants a flat park despite coarse town cover %i",
    async (cover) => {
      // A 64 m square to the north, full of lawn.
      const data = new Uint8Array(260);
      data.fill(255, 2, 132);

      const { stand, dispose } = await field(
        BLADES,
        () => cover,
        new Turf(data)
      );

      expect(stand(15, 16).length).toBeGreaterThan(1000);
      dispose();
    }
  );

  it("draws only two-triangle clumps beyond the old cutoff", async () => {
    const blades = await field();
    const cards = await field(CARDS);
    expect(blades.stand(0, 95)).toHaveLength(0);
    expect(cards.stand(0, 95).length).toBeGreaterThan(100);
    expect(cards.mesh.geometry.index?.count).toBe(6);
    expect(cards.mesh.material.alphaToCoverage).toBe(true);
    blades.dispose();
    cards.dispose();
  });

  it.each([BLADES, CARDS])(
    "has room for a long walk at $spacing m spacing",
    async (level) => {
      const { stand, dispose } = await field(level);
      const first = stand(0, 18).length;

      for (let x = 30; x < 900; x += 30) stand(x, 18, 12);
      expect(stand(900, 18).length).toBeGreaterThan(first * 0.9);
      dispose();
    }
  );

  it.each([BLADES, CARDS])(
    "leaves the bush and the town alone at $spacing m spacing",
    async (level) => {
      const { stand, compute, dispose } = await field(level, () => NONE);
      expect(stand(0, 18)).toEqual([]);
      expect(compute).not.toHaveBeenCalled();
      dispose();
    }
  );
});
