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
import { PooledShrubs, reaching, type ShrubPatch } from "./shrubBatch";
import { loadPlantAtlas, shrubAtlas } from "../assets/atlas";
import { casterFrustum } from "../landmarks/nearShadow";
import { pixelAngle } from "../landmarks/common";
import { drawnAssets } from "../sceneInfo";
import { PLANT_BYTES } from "../vegetation/cards";
import { loadPlantSheet } from "../vegetation/loadSheet";
import { undergrowthSheet } from "../vegetation/plantSheets";
import { shrubs } from "../vegetation/shrubs";
import { plantChunk } from "./plantTile";
import { track } from "../loading";
import { VERTICAL_SCALE } from "../terrain/scale";

import type { TileCache } from "../terrain/TileCache";

import { TREES_URL } from "./manifest";
import { treeViewer } from "./material";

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

const CHUNK = 64;
const RECHECK = 24;
const KEEP = 1.3;
const chunkKey = (cx: number, cz: number) => cx * 65536 + cz;

interface Chunk {
  level: number;
  key: number;
  cx: number;
  cz: number;
  minY: number;
  maxY: number;
  patches: ShrubPatch[];
}

const root = TREES_URL + "/understorey/placed/";

interface PlantIndex {
  tiles: string[];
}

async function fetchTile(key: string, signal: AbortSignal) {
  const response = await fetch(root + key + ".bin", { signal });

  if (!response.ok || !response.body)
    throw Error("Plant tile " + key + " " + response.status);

  return response.arrayBuffer();
}

class Cover {
  private tiles: Set<string>;
  private pages = new Map<
    string,
    { request: AbortController; data?: ArrayBuffer }
  >();
  constructor(
    index: PlantIndex,
    readonly atlas: Uint8Array,
    readonly clumps: Texture
  ) {
    this.tiles = new Set(index.tiles);
  }
  dispose() {
    for (const page of this.pages.values()) page.request.abort();
    this.pages.clear();
    this.clumps.dispose();
  }
  page(cx: number, cz: number) {
    const key = Math.floor(cx / 16) + "_" + Math.floor(cz / 16);

    if (!this.tiles.has(key)) return;
    const cached = this.pages.get(key);

    if (cached) return cached.data;

    // A view spans at most three by three tiles. Keep room for a turn.
    if (this.pages.size >= 16) {
      const oldest = this.pages.keys().next().value!;
      this.pages.get(oldest)?.request.abort();
      this.pages.delete(oldest);
    }

    const request = new AbortController();
    this.pages.set(key, { request });
    track(fetchTile(key, request.signal)).then(
      (data) => {
        if (!request.signal.aborted) this.pages.set(key, { request, data });
      },
      (error) => {
        if (request.signal.aborted) return;
        this.tiles.delete(key);
        this.pages.delete(key);
        console.error("[plants]", error);
      }
    );
  }
}

async function loadIndex(): Promise<PlantIndex> {
  const response = await fetch(root + "index.json");

  if (!response.ok) throw Error("Plant index " + response.status);

  return response.json();
}

async function loadCover(renderer: WebGPURenderer) {
  const [index, atlas, clumps] = await Promise.all([
    loadIndex(),
    loadPlantAtlas(TREES_URL + shrubAtlas, shrubs.length * PLANT_BYTES),
    loadPlantSheet(renderer, undergrowthSheet),
  ]);

  return new Cover(index, atlas, clumps);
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

/** Decode prepared planting, nearest chunks first. */
export function Shrubs({
  cache,
  quality,
}: {
  cache: TileCache;
  quality: ShrubsQuality;
}) {
  const renderer = useRenderer();
  const [cover, setCover] = useState<Cover | null>(null);

  useEffect(() => {
    let live = true;
    let loaded: Cover | undefined;

    loadCover(renderer).then(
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
  }, [renderer]);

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

    // Decode the nearest missing chunks within the frame budget.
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
    const page = cover.page(cx, cz);

    if (!page) return;

    const { patches, minY, maxY } = plantChunk(
      page,
      cx,
      cz,
      quality,

      cache
    );

    const middle = patches.length
      ? 0
      : (cache.heightAt((cx + 0.5) * CHUNK, (cz + 0.5) * CHUNK) ?? 0) *
        VERTICAL_SCALE;

    const chunk: Chunk = {
      key,
      level: cache.levelAt((cx + 0.5) * CHUNK, (cz + 0.5) * CHUNK),
      cx,
      cz,

      patches,
      minY: patches.length ? minY : middle,
      maxY: patches.length ? maxY : middle,
    };

    chunks.set(key, chunk);
  }

  return <primitive object={draws.object} name="shrubs" />;
}
