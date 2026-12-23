import { VISIBILITY_PRIORITY } from "../frameOrder";
import { lightsFor } from "../environment";
import { useRenderer } from "../renderer";
import { useEffect, useMemo, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  Box3,
  Frustum,
  Matrix4,
  type Texture,
  Vector3,
  type WebGPURenderer,
} from "three/webgpu";
import {
  kinds,
  packShrubs,
  PooledShrubs,
  reaching,
  type ShrubPatch,
  type ShrubPose,
} from "./shrubBatch";
import { loadPlantAtlas, shrubAtlas } from "../assets/atlas";
import { casterFrustum } from "../landmarks/nearShadow";
import { pixelAngle } from "../landmarks/common";
import { drawnAssets } from "../sceneInfo";
import { PLANT_BYTES } from "../vegetation/cards";
import { loadPlantSheet } from "../vegetation/loadSheet";
import { undergrowthSheet } from "../vegetation/plantSheets";
import { shrubs } from "../vegetation/shrubs";
import type { TileIndex } from "../terrain/manifest";
import { VERTICAL_SCALE } from "../terrain/scale";
import type { RailNetwork } from "../trains/network";
import type { TileCache } from "../terrain/TileCache";
import { wellington } from "../streetPilot";
import { switchedOff } from "../stats";
import { random2 } from "../random";
import { TREES_URL } from "./manifest";
import { treeViewer } from "./material";
import { undergrowth } from "./understorey";

export interface ShrubsQuality {
  /** Every shrub is drawn this close, m; further out, fewer. */
  fullDistance: number;
  /** The same for the clumps on the bush floor, in the open and in shade. */
  bushDistance: { open: number; shaded: number };
  /** None beyond, m. */
  maxDistance: number;
  /** Cast into the near shadow map, this close, m; 0 for none. */
  shadowDistance: number;
  /** Chunks built a frame, at most, and milliseconds spent on them. */
  budget: { chunks: number; ms: number };
}

export const SHRUBS_DESKTOP: ShrubsQuality = {
  fullDistance: 250,
  bushDistance: { open: 340, shaded: 180 },
  maxDistance: 900,
  shadowDistance: 400,
  budget: { chunks: 6, ms: 3 },
};

export const SHRUBS_MOBILE: ShrubsQuality = {
  fullDistance: 100,
  bushDistance: { open: 160, shaded: 100 },
  maxDistance: 350,
  shadowDistance: 0,
  budget: { chunks: 3, ms: 2 },
};

/** Shrubs are scattered in squares this wide, m. */
const CHUNK = 64;

const SPACING = 4;
const CELLS = CHUNK / SPACING;
const PAGE = 1024;

/** Shrubs keep this clear of the kerb, m, and off any building. */
const KERB_CLEARANCE = 1.2;
const MAX_BUILDING = 0.02;

/** Chunks this far past the far limit are let go. */
const KEEP = 1.3;

/** Chunks checked a frame for finer terrain having arrived under them. */
const RECHECK = 24;

/** Must match ROAD_ZERO and ROAD_UNIT in build_tiles.py. */
const ROAD_ZERO = 128;
const ROAD_UNIT = 8;

/**
 * Shrubs standing on the drawn asphalt, as
 * scripts/traffic/wellington/shrubs.py lists them: page in the high bits,
 * cell in the low 20, sorted and stored as differences. The terrain's kerb
 * field can't keep these off: it's cleared under Wellington's surveyed seal
 * and can be off the drawn kerb elsewhere.
 */
export function decodeCleared(buffer: ArrayBuffer) {
  const cells = new Uint32Array(buffer);

  for (let i = 1; i < cells.length; i++) cells[i] += cells[i - 1];

  return cells;
}

/** Empties a page's cells that are in `cleared`. */
export function clearPage(
  page: Uint8Array,
  cleared: Uint32Array,
  x: number,
  z: number
) {
  const first = (x * 16 + z) * page.length;

  for (const cell of cleared) {
    if (cell >= first + page.length) break;

    if (cell >= first) page[cell - first] = 0;
  }

  return page;
}

// A page covers 4 km. Only request those touching the view and bound
// decoded memory as the camera crosses the region.
class Pages {
  private readonly pages = new Map<string, Uint8Array | null>();
  constructor(
    private folder: string,
    private available: Set<string>,
    private prepare = (page: Uint8Array, _x: number, _z: number) => page
  ) {}

  /** Null while it's on its way, undefined if there isn't one. */
  get(x: number, z: number) {
    const key = x + "_" + z;

    if (!this.available.has(key)) return undefined;

    if (!this.pages.has(key)) {
      this.pages.set(key, null);
      loadChannel(`${TREES_URL}/${this.folder}/${key}.png`).then(
        (data) => {
          if (this.pages.has(key))
            this.pages.set(key, this.prepare(data, x, z));
        },
        (e) => {
          console.error(this.folder, e);
          this.pages.delete(key);
          this.available.delete(key);
        }
      );

      if (this.pages.size > 9)
        this.pages.delete(this.pages.keys().next().value!);
    }

    return this.pages.get(key);
  }
}

/** The surveyed shrubs over a page, and the bush floor between its trees. */
interface Planted {
  shrubs?: Uint8Array;
  bush?: Uint8Array;
}

class Cover {
  constructor(
    private shrubs: Pages,
    private bush: Pages | null,
    private half: number,
    readonly atlas: Uint8Array,
    /** A texture of its own, to let go of with `dispose`. */
    readonly clumps?: Texture
  ) {}

  dispose() {
    this.clumps?.dispose();
  }

  /** What's planted about a chunk, or undefined until it has all loaded. */
  page(cx: number, cz: number): Planted | undefined {
    const x = Math.floor((cx * CHUNK + this.half) / (PAGE * SPACING));
    const z = Math.floor((cz * CHUNK + this.half) / (PAGE * SPACING));
    const shrubs = this.shrubs.get(x, z);
    const bush = this.bush?.get(x, z);

    return shrubs === null || bush === null || !(shrubs || bush)
      ? undefined
      : { shrubs, bush };
  }
}

async function loadChannel(url: string) {
  const response = await fetch(url);

  if (!response.ok) throw new Error(`${url}: ${response.status}`);

  // Packed sample positions, growth forms and heights must arrive untouched.
  const bitmap = await createImageBitmap(await response.blob(), {
    colorSpaceConversion: "none",
    premultiplyAlpha: "none",
  });

  const { width, height } = bitmap;

  if (width !== PAGE || height !== PAGE) throw new Error("Invalid shrub page");
  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  const rgba = ctx.getImageData(0, 0, width, height).data;
  const values = new Uint8Array(width * height);

  for (let i = 0; i < values.length; i++) values[i] = rgba[i * 4];

  return values;
}

async function loadCleared() {
  if (!wellington) return new Uint32Array();
  const response = await fetch("/roads/wellington/shrubs.bin");

  if (!response.ok || !response.body)
    throw new Error("shrub clearance: " + response.status);

  return decodeCleared(
    await new Response(
      response.body.pipeThrough(new DecompressionStream("gzip"))
    ).arrayBuffer()
  );
}

async function loadIndex(folder: string) {
  const response = await fetch(`${TREES_URL}/${folder}/index.json`);

  if (!response.ok) throw new Error(`${folder} pages: ${response.status}`);

  return new Set<string>(await response.json());
}

/** Where there's bush, and its plants. */
async function loadBush(renderer: WebGPURenderer) {
  if (switchedOff("understorey")) return null;

  const [index, atlas] = await Promise.all([
    loadIndex("understorey"),
    loadPlantSheet(renderer, undergrowthSheet),
  ]);

  return { pages: new Pages("understorey", index), atlas };
}

async function loadCover(renderer: WebGPURenderer, terrain: TileIndex) {
  const [surveyed, atlas, bush, cleared] = await Promise.all([
    loadIndex("shrubs"),
    loadPlantAtlas(TREES_URL + shrubAtlas, shrubs.length * PLANT_BYTES),
    loadBush(renderer),
    loadCleared(),
  ]);

  return new Cover(
    new Pages("shrubs", surveyed, (page, x, z) =>
      clearPage(page, cleared, x, z)
    ),
    bush?.pages ?? null,
    terrain.manifest.rootSize / 2,
    atlas,
    bush?.atlas
  );
}

// The 64 km terrain is only 1,024 chunks across. A numeric key avoids
// making a string for every candidate in the camera's range every frame.
const chunkKey = (cx: number, cz: number) => cx * 65536 + cz;

interface Chunk {
  key: number;
  cx: number;
  cz: number;
  /** Terrain level its ground came from. */
  level: number;
  minY: number;
  maxY: number;
  /** One for each kind of plant in it. */
  patches: ShrubPatch[];
}

const surface = { building: 0, kerb: 0 };

/** Metres either side the slope under a clump is measured over. */
const FOOTING = 2;

/** Past this a clump would be drawn out down a cliff. */
const STEEPEST = 1.1;

/** Rise of the drawn ground east or south of a point, by the metre. */
function slope(cache: TileCache, x: number, z: number, dx: number, dz: number) {
  const up = cache.heightAt(x + dx, z + dz);
  const down = cache.heightAt(x - dx, z - dz);

  if (up === undefined || down === undefined) return 0;
  const rise = ((up - down) * VERTICAL_SCALE) / (2 * FOOTING);

  return Math.max(-STEEPEST, Math.min(STEEPEST, rise));
}

/** Ground kept clear of shrubs (a pool, say): world x, z and radius, m. */
type Clearing = readonly [number, number, number];

const clearings = new Set<Clearing>();

/** Set when a clearing's made or let go, for the chunks there to rebuild. */
let clearingsChanged = false;

/**
 * Keeps shrubs off a circle of ground, world x and z, `radius` m: the
 * scrub cover's too coarse to know a pool from a planter. Returns a
 * function that lets them back.
 */
export function keepShrubsOff(x: number, z: number, radius: number) {
  const clearing = [x, z, radius] as const;
  clearings.add(clearing);
  clearingsChanged = true;

  return () => {
    clearings.delete(clearing);
    clearingsChanged = true;
  };
}

// Test a chunk once before looking up individual shrubs. The terrain
// kerb field contains streets but misses the ballast beneath a bridge.
let railway: RailNetwork | null = null;

export function keepShrubsOffTracks(network: RailNetwork) {
  railway = network;
  clearingsChanged = true;

  return () => {
    if (railway === network) railway = null;
  };
}

function hasTrack(x: number, z: number) {
  return !!railway?.candidates(x, z, null, CHUNK).length;
}

/** Whether a shrub of `radius` at (x, z) would stand in a clearing. */
function inClearing(
  x: number,
  z: number,
  radius: number,
  areas: Iterable<Clearing> = clearings
) {
  for (const [cx, cz, r] of areas) {
    if ((x - cx) ** 2 + (z - cz) ** 2 < (r + radius) ** 2) return true;
  }

  return false;
}

/** A surveyed shrub, at its measured place and height. */
function surveyed(sample: number, gx: number, gz: number) {
  const height = 0.85 + (sample & 15) * 0.15;

  return {
    kind: (sample >> 4) & 3,
    x: ((sample >> 6) & 1) / 2,
    z: (sample >> 7) / 2,
    height,
    radius: height * (0.53 + random2(gx, gz, 4) * 0.36),
    shaded: false,
  };
}

// Randomise bearing, tone and draw order independently of the camera and
// terrain LOD. On the bush floor a clump stands in for any single shrub.
function scatter(
  page: Planted,
  cache: TileCache,
  cx: number,
  cz: number,
  quality: ShrubsQuality
) {
  const scale = VERTICAL_SCALE;

  const centreX = (cx + 0.5) * CHUNK,
    centreZ = (cz + 0.5) * CHUNK;

  const track = hasTrack(centreX, centreZ) ? railway : null;
  // A chunk's half-diagonal plus the widest possible crown.
  const reach = CHUNK * Math.SQRT1_2 + 4;
  const nearby: Clearing[] = [];

  for (const area of clearings) {
    const [x, z, r] = area;

    if ((centreX - x) ** 2 + (centreZ - z) ** 2 < (reach + r) ** 2)
      nearby.push(area);
  }

  const { open, shaded: under } = quality.bushDistance;
  const found = new Map<number, ShrubPose[]>();
  let minY = Infinity;
  let maxY = -Infinity;

  for (let j = 0; j < CELLS; j++) {
    for (let i = 0; i < CELLS; i++) {
      const gx = cx * CELLS + i;
      const gz = cz * CELLS + j;
      const cell = (gz & (PAGE - 1)) * PAGE + (gx & (PAGE - 1));
      const bush = page.bush?.[cell];
      const sample = page.shrubs?.[cell];

      const plant = bush
        ? undergrowth(bush, gx, gz)
        : sample
          ? surveyed(sample, gx, gz)
          : null;

      if (!plant) continue;
      const { kind, height, radius, shaded } = plant;
      const x = (gx + plant.x) * SPACING;
      const z = (gz + plant.z) * SPACING;
      const ground = cache.heightAt(x, z);

      if (ground === undefined || ground < 0.5) continue;

      if (nearby.length && inClearing(x, z, radius, nearby)) continue;

      if (
        track
          ?.candidates(x, z, null, 2 + radius)
          .some(({ snap }) => Math.abs(snap.y - ground * scale) < 3)
      )
        continue;

      if (cache.surfaceAt(x, z, surface)) {
        const kerb = (surface.kerb * 255 - ROAD_ZERO) / ROAD_UNIT;

        // A clump has leaf out to its radius, where a shrub has a few twigs.
        const wide = radius * (bush ? 0.7 : 0.6);

        if (kerb < KERB_CLEARANCE + wide) continue;

        if (surface.building > MAX_BUILDING) continue;
      }

      const y = ground * scale;
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y + height);
      const species = kinds[kind];
      let alike = found.get(kind);

      if (!alike) found.set(kind, (alike = []));
      alike.push({
        x,
        y,
        z,
        height: height / (species.height - species.root),
        width: radius / species.radius,
        turn: random2(gx, gz, 1) * Math.PI * 2,
        lean: species.leans
          ? [slope(cache, x, z, FOOTING, 0), slope(cache, x, z, 0, FOOTING)]
          : undefined,
        tone: (0.62 + random2(gx, gz, 2) * 0.55) * (shaded ? 0.8 : 1),
        // Thinned with the square of the distance past the full one.
        reach:
          (bush ? (shaded ? under : open) : quality.fullDistance) /
          Math.sqrt(random2(gx, gz, 6)),
      });
    }
  }

  const patches = Array.from(found, ([kind, plants]) =>
    packShrubs(kind, plants)
  );

  return { patches, minY, maxY };
}

const box = new Box3();
const frustum = new Frustum();
const shadowFrustum = new Frustum();
const projScreen = new Matrix4();
const cameraPosition = new Vector3();

function setBox(cx: number, cz: number, minY: number, maxY: number) {
  // Allow for the crown, wind, a clump down a slope and the buried part.
  const margin = 7;
  box.min.set(cx * CHUNK - margin, minY - 5, cz * CHUNK - margin);
  box.max.set((cx + 1) * CHUNK + margin, maxY + 5, (cz + 1) * CHUNK + margin);

  return box;
}

/** Stream observed low plants, regrounding them as finer terrain arrives. */
export function Shrubs({
  terrain,
  cache,
  quality,
}: {
  terrain: TileIndex;
  cache: TileCache;
  quality: ShrubsQuality;
}) {
  const renderer = useRenderer();
  const [cover, setCover] = useState<Cover | null>(null);

  useEffect(() => {
    let live = true;
    let loaded: Cover | undefined;

    loadCover(renderer, terrain).then(
      (cover) => {
        if (live) setCover((loaded = cover));
        else cover.dispose();
      },
      (e) => console.error(`shrubs: ${e}`)
    );

    return () => {
      live = false;
      loaded?.dispose();
    };
  }, [renderer, terrain]);

  return cover && <ShrubChunks cover={cover} cache={cache} quality={quality} />;
}

function ShrubChunks({
  cover,
  cache,
  quality,
}: {
  cover: Cover;
  cache: TileCache;
  quality: ShrubsQuality;
}) {
  const renderer = useRenderer();
  const { nearShadowLight } = lightsFor(renderer);
  const camera = useThree((state) => state.camera);

  const { chunks, draws } = useMemo(
    () => ({
      chunks: new Map<number, Chunk>(),
      draws: new PooledShrubs(
        quality.shadowDistance > 0,
        cover.atlas,
        cover.clumps
      ),
    }),
    [quality, cover, cache]
  );

  useEffect(
    () => () => {
      draws.dispose();
      chunks.clear();
    },
    [draws, chunks]
  );

  const recheck = useMemo(() => ({ cursor: chunks.values() }), [chunks]);

  useFrame(() => {
    // A clearing made: the chunks under it scatter again. (One let go
    // fills back in as its chunks are next built.)
    if (clearingsChanged) {
      clearingsChanged = false;

      for (const chunk of chunks.values()) {
        const x = (chunk.cx + 0.5) * CHUNK;
        const z = (chunk.cz + 0.5) * CHUNK;

        if (inClearing(x, z, CHUNK) || hasTrack(x, z))
          build(chunk.cx, chunk.cz);
      }
    }

    cameraPosition.setFromMatrixPosition(camera.matrixWorld);
    treeViewer.value.copy(cameraPosition);
    projScreen.multiplyMatrices(
      camera.projectionMatrix,
      camera.matrixWorldInverse
    );
    frustum.setFromProjectionMatrix(projScreen, camera.coordinateSystem);
    const shadows = quality.shadowDistance > 0;

    if (shadows) casterFrustum(nearShadowLight, shadowFrustum);

    const reach = quality.maxDistance;

    const ground =
      (cache.heightAt(cameraPosition.x, cameraPosition.z) ?? 0) *
      VERTICAL_SCALE;

    const above = Math.max(cameraPosition.y - ground, 0);

    if (above >= reach) {
      drawnAssets.Shrubs = 0;
      draws.end();

      return;
    }

    const flat = Math.sqrt(reach * reach - above * above);
    const c0 = Math.floor((cameraPosition.x - flat) / CHUNK);
    const c1 = Math.floor((cameraPosition.x + flat) / CHUNK);
    const r0 = Math.floor((cameraPosition.z - flat) / CHUNK);
    const r1 = Math.floor((cameraPosition.z + flat) / CHUNK);
    const wanted: { cx: number; cz: number; distance: number }[] = [];
    let visible = 0;

    for (let cz = r0; cz <= r1; cz++) {
      for (let cx = c0; cx <= c1; cx++) {
        const key = chunkKey(cx, cz);
        const chunk = chunks.get(key);

        const distance = setBox(
          cx,
          cz,
          chunk?.minY ?? ground - 50,
          chunk?.maxY ?? ground + 50
        ).distanceToPoint(cameraPosition);

        if (distance >= reach || !frustum.intersectsBox(box)) continue;

        if (!chunk) {
          if (cover.page(cx, cz)) wanted.push({ cx, cz, distance });
          continue;
        }

        if (!chunk.patches.length) continue;

        const cast =
          shadows &&
          distance < quality.shadowDistance &&
          shadowFrustum.intersectsBox(box);

        for (const patch of chunk.patches) {
          const count = reaching(patch, distance);

          if (!count) continue;
          visible += count;
          draws.draw(
            patch,
            count,
            cameraPosition,
            pixelAngle.value,
            cast,
            distance
          );
        }
      }
    }

    drawnAssets.Shrubs = visible;
    draws.end();

    // New chunks, nearest first, then chunks whose terrain has sharpened.
    wanted.sort((a, b) => a.distance - b.distance);
    const start = performance.now();
    let built = 0;

    const spent = () =>
      built >= quality.budget.chunks ||
      performance.now() - start > quality.budget.ms;

    for (const { cx, cz } of wanted) {
      if (spent()) break;
      build(cx, cz);
      built++;
    }

    // Resume the live iterator instead of copying every loaded chunk.
    for (let n = 0; n < Math.min(RECHECK, chunks.size) && !spent(); n++) {
      let next = recheck.cursor.next();

      if (next.done) {
        recheck.cursor = chunks.values();
        next = recheck.cursor.next();

        if (next.done) break;
      }

      const chunk = next.value;
      const x = (chunk.cx + 0.5) * CHUNK;
      const z = (chunk.cz + 0.5) * CHUNK;

      if (cache.levelAt(x, z) > chunk.level) {
        build(chunk.cx, chunk.cz);
        built++;
      }
    }

    // Let go of chunks well out of reach.
    for (const chunk of chunks.values()) {
      const { cx, cz, minY, maxY } = chunk;

      const distance = setBox(cx, cz, minY, maxY).distanceToPoint(
        cameraPosition
      );

      if (distance > reach * KEEP) {
        chunks.delete(chunk.key);
      }
    }
  }, VISIBILITY_PRIORITY);

  function build(cx: number, cz: number) {
    const key = chunkKey(cx, cz);
    const x = (cx + 0.5) * CHUNK;
    const z = (cz + 0.5) * CHUNK;
    const level = cache.levelAt(x, z);
    const page = cover.page(cx, cz);

    if (!page) return;
    const { patches, minY, maxY } = scatter(page, cache, cx, cz, quality);
    // An empty chunk is boxed at its middle's ground, to be let go in time.
    const middle = (cache.heightAt(x, z) ?? 0) * VERTICAL_SCALE;

    const chunk: Chunk = {
      key,
      cx,
      cz,
      level,
      patches,
      minY: patches.length ? minY : middle,
      maxY: patches.length ? maxY : middle,
    };

    chunks.set(key, chunk);
  }

  return <primitive object={draws.object} name="shrubs" />;
}
