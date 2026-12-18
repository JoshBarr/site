import { VISIBILITY_PRIORITY } from "../frameOrder";
import { lightsFor } from "../environment";
import { useRenderer } from "../renderer";
import { useEffect, useMemo, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Box3, Frustum, Matrix4, Vector3 } from "three/webgpu";
import { PooledShrubs, type Shrub } from "./shrubBatch";
import { shrubAtlas } from "../assets/atlas";
import { casterFrustum } from "../landmarks/nearShadow";
import { pixelAngle } from "../landmarks/common";
import { drawnAssets } from "../sceneInfo";
import { PLANT_BYTES } from "../vegetation/cards";
import { shrubs } from "../vegetation/shrubs";
import type { TileIndex } from "../terrain/manifest";
import { VERTICAL_SCALE } from "../terrain/scale";
import type { RailNetwork } from "../trains/network";
import type { TileCache } from "../terrain/TileCache";
import { TREES_URL } from "./manifest";

export interface ShrubsQuality {
  /** Every shrub is drawn this close, m; further out, fewer. */
  fullDistance: number;
  /** None beyond, m. */
  maxDistance: number;
  /** Cast into the near shadow map, this close, m; 0 for none. */
  shadowDistance: number;
  /** Chunks built a frame, at most, and milliseconds spent on them. */
  budget: { chunks: number; ms: number };
}

export const SHRUBS_DESKTOP: ShrubsQuality = {
  fullDistance: 250,
  maxDistance: 900,
  shadowDistance: 400,
  budget: { chunks: 6, ms: 3 },
};

export const SHRUBS_MOBILE: ShrubsQuality = {
  fullDistance: 100,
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

// A page covers 4 km. Only request those touching the view and bound
// decoded memory as the camera crosses the region.
class Cover {
  private readonly pages = new Map<string, Uint8Array | null>();
  constructor(
    private available: Set<string>,
    private half: number,
    readonly atlas: Uint8Array
  ) {}

  page(cx: number, cz: number) {
    const x = Math.floor((cx * CHUNK + this.half) / (PAGE * SPACING));
    const z = Math.floor((cz * CHUNK + this.half) / (PAGE * SPACING));
    const key = x + "_" + z;

    if (!this.available.has(key)) return undefined;

    if (!this.pages.has(key)) {
      this.pages.set(key, null);
      loadChannel(TREES_URL + "/shrubs/" + key + ".png").then(
        (data) => {
          if (this.pages.has(key)) this.pages.set(key, data);
        },
        (e) => {
          console.error("shrubs", e);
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

async function loadCover(terrain: TileIndex) {
  const [response, baked] = await Promise.all([
    fetch(TREES_URL + "/shrubs/index.json"),
    fetch(TREES_URL + shrubAtlas),
  ]);

  const atlas = new Uint8Array(await baked.arrayBuffer());

  if (!baked.ok || atlas.length !== shrubs.length * PLANT_BYTES)
    throw new Error("Invalid shrub atlas");

  if (!response.ok) throw new Error("shrub pages: " + response.status);

  return new Cover(
    new Set(await response.json()),
    terrain.manifest.rootSize / 2,
    atlas
  );
}

/** 0..1 from integer coordinates and a salt. */
function hash2(x: number, y: number, salt: number) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263);
  h ^= Math.imul(salt, 144665);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);

  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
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
  count: number;
  minY: number;
  maxY: number;
  plants: Shrub[];
}

const surface = { building: 0, kerb: 0 };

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

// Retain the measured location and height. Randomise bearing, spread,
// tone and draw order independently of the camera and terrain LOD.
function scatter(page: Uint8Array, cache: TileCache, cx: number, cz: number) {
  const scale = VERTICAL_SCALE;

  const centreX = (cx + 0.5) * CHUNK,
    centreZ = (cz + 0.5) * CHUNK;

  const track = hasTrack(centreX, centreZ) ? railway : null;
  // A chunk's half-diagonal plus the widest possible crown (3.1 × 0.89 m).
  const reach = CHUNK * Math.SQRT1_2 + 3;
  const nearby: Clearing[] = [];

  for (const area of clearings) {
    const [x, z, r] = area;

    if ((centreX - x) ** 2 + (centreZ - z) ** 2 < (reach + r) ** 2)
      nearby.push(area);
  }

  const found: (Shrub & { rank: number })[] = [];
  let minY = Infinity;
  let maxY = -Infinity;

  for (let j = 0; j < CELLS; j++) {
    for (let i = 0; i < CELLS; i++) {
      const gx = cx * CELLS + i;
      const gz = cz * CELLS + j;
      const sample = page[(gz & (PAGE - 1)) * PAGE + (gx & (PAGE - 1))];

      if (!sample) continue;
      const kind = (sample >> 4) & 3;
      const x = gx * SPACING + ((sample >> 6) & 1) * 2;
      const z = gz * SPACING + (sample >> 7) * 2;
      const height = 0.85 + (sample & 15) * 0.15;
      const ground = cache.heightAt(x, z);

      if (ground === undefined || ground < 0.5) continue;

      const radius = height * (0.53 + hash2(gx, gz, 4) * 0.36);

      if (nearby.length && inClearing(x, z, radius, nearby)) continue;

      if (
        track
          ?.candidates(x, z, null, 2 + radius)
          .some(({ snap }) => Math.abs(snap.y - ground * scale) < 3)
      )
        continue;

      if (cache.surfaceAt(x, z, surface)) {
        const kerb = (surface.kerb * 255 - ROAD_ZERO) / ROAD_UNIT;

        if (kerb < KERB_CLEARANCE + radius * 0.6) continue;

        if (surface.building > MAX_BUILDING) continue;
      }

      const y = ground * scale;
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y + height);
      const species = shrubs[kind];
      found.push({
        x,
        y,
        z,
        kind,
        height: height / (species.height - species.root),
        width: radius / species.radius,
        turn: hash2(gx, gz, 1) * Math.PI * 2,
        tone: 0.62 + hash2(gx, gz, 2) * 0.55,
        rank: hash2(gx, gz, 6),
      });
    }
  }

  found.sort((a, b) => a.rank - b.rank);

  return { plants: found, minY, maxY };
}

const box = new Box3();
const frustum = new Frustum();
const shadowFrustum = new Frustum();
const projScreen = new Matrix4();
const cameraPosition = new Vector3();

function setBox(cx: number, cz: number, minY: number, maxY: number) {
  // Allow for the crown, wind and the buried part of the stem.
  const margin = 7;
  box.min.set(cx * CHUNK - margin, minY - 2, cz * CHUNK - margin);
  box.max.set((cx + 1) * CHUNK + margin, maxY + 4, (cz + 1) * CHUNK + margin);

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
  const [cover, setCover] = useState<Cover | null>(null);

  useEffect(() => {
    let live = true;
    loadCover(terrain).then(
      (cover) => live && setCover(cover),
      (e) => console.error(`shrubs: ${e}`)
    );

    return () => {
      live = false;
    };
  }, [terrain]);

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
      draws: new PooledShrubs(quality.shadowDistance > 0, cover.atlas),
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

        const share =
          distance >= reach
            ? 0
            : Math.min(1, (quality.fullDistance / Math.max(distance, 1)) ** 2);

        if (!share || !frustum.intersectsBox(box)) continue;

        if (!chunk) {
          if (cover.page(cx, cz)) wanted.push({ cx, cz, distance });
          continue;
        }

        if (!chunk.count) continue;
        const count = Math.ceil(chunk.count * share);
        visible += count;

        draws.draw(
          chunk.plants,
          count,
          cameraPosition,
          pixelAngle.value,
          shadows &&
            distance < quality.shadowDistance &&
            shadowFrustum.intersectsBox(box),
          distance
        );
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
    const { plants, minY, maxY } = scatter(page, cache, cx, cz);
    const count = plants.length;
    // An empty chunk is boxed at its middle's ground, to be let go in time.
    const middle = (cache.heightAt(x, z) ?? 0) * VERTICAL_SCALE;

    const chunk: Chunk = {
      key,
      cx,
      cz,
      level,
      count,
      plants,
      minY: count ? minY : middle,
      maxY: count ? maxY : middle,
    };

    chunks.set(key, chunk);
  }

  return <primitive object={draws.object} name="shrubs" />;
}
