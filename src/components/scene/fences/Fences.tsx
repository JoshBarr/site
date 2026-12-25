import { VISIBILITY_PRIORITY } from "../frameOrder";
import { lightsFor } from "../environment";
import { outsidePortals } from "../tunnels/portals";
import { useEffect, useMemo, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Frustum, MeshStandardNodeMaterial, Vector3 } from "three/webgpu";
import {
  abs,
  attribute,
  dot,
  float,
  floor,
  fract,
  fwidth,
  hash,
  normalLocal,
  positionLocal,
  screenCoordinate,
  select,
  smoothstep,
  uniform,
  vec2,
  vec3,
} from "three/tsl";
import type { TileIndex } from "../terrain/manifest";
import { VERTICAL_SCALE } from "../terrain/scale";
import { NEAR_SHADOW_LAYER } from "../environment";
import { casterFrustum } from "../landmarks/nearShadow";
import { GeometryPool, type PoolPiece, viewFrustum } from "../geometryPool";
import { canMultiDraw } from "../multiDraw";
import { precompileHidden } from "../pipelines";
import { useRenderer } from "../renderer";
import { addLoadingSource, track } from "../loading";
import { switchedOff } from "../stats";
import {
  type FenceChunk,
  type FencesManifest,
  loadFencesManifest,
  isSolid,
  loadFenceTile,
  splitYards,
} from "./file";
import {
  BOARDS,
  createChunkGeometry,
  fenceBounds,
  fenceRanges,
  MAX_REACH,
  WATER,
} from "./geometry";

// The fences, walls, hedges, retaining walls and guard rails OpenStreetMap
// has, and the fences between homes that aerial photos show, with the decks,
// pools and trampolines in their yards (public/details/fences;
// scripts/details/build_fences.mjs), drawn near the camera only: past a few hundred metres a fence is under a pixel
// tall, and a post long before. Each chunk's built as it comes in range and
// let go once well out of it, and the chunks in view are drawn in batches
// (../geometryPool.ts). Each kind sinks into the ground over the last
// quarter of its range (./geometry.ts `reach`), so nothing pops.

export interface FencesQuality {
  /** Each kind's range, times this. */
  range: number;
  /** Cast into the near shadow map within this, m (0 for none). */
  shadowRange: number;
}

export const FENCES_DESKTOP: FencesQuality = { range: 1, shadowRange: 300 };
export const FENCES_MOBILE: FencesQuality = { range: 0.6, shadowRange: 0 };

/** Sinking starts this share of the way through a kind's range. */
const SINK_FROM = 0.75;

type Tile = FencesManifest["tiles"][number];

interface LoadedChunk extends ReturnType<typeof fenceBounds> {
  chunk: FenceChunk;
  pool: GeometryPool;
  distance: number;
  /** Undefined until built, null when there was nothing to draw. */
  piece?: PoolPiece | null;
}

/**
 * Chunks are built a frame until this long's gone, ms (one at least): the
 * busiest take 1.5–2.5 ms on an M1.
 */
const BUILD_BUDGET = 1;

/** The share of chain-link mesh's pixels drawn. */
const MESH_COVER = 0.35;

/** A paling's width, m, and enough of them that none's numbered below 0. */
const BOARD = 0.15;
const BOARD_ZERO = 2 ** 19;

/** The main camera, for the sinking in every pass (the shadow's too). */
const viewer = uniform(new Vector3());
const rangeScale = uniform(1);

/**
 * Chain-link is drawn a share of its pixels, and some fences stand where a
 * tunnel's mouth is cut. Whatever can be left out like that stops the GPU
 * skipping what a fence hides, so `solid` is for the many that never are.
 */
function createMaterial(solid: boolean) {
  const material = new MeshStandardNodeMaterial();
  const lift = attribute<"float">("lift", "float");
  const tone = attribute<"float">("tone", "float");
  const reach = attribute<"float">("reach", "float").mul(rangeScale);
  const distance = positionLocal.distance(viewer);
  const sunk = smoothstep(reach.mul(SINK_FROM), reach, distance);

  material.positionNode = positionLocal.add(
    // Just under it at the last, for the tops of decks and pools.
    vec3(0, lift.mul(float(1).sub(sunk)).sub(sunk.mul(0.1)), 0)
  );
  // Boards, each its own shade with a dark line between, until they're finer
  // than a pixel. There's no telling which way a fence faces but its normal,
  // or a deck's boards lie but how its normal leans.
  const water = tone.greaterThan(WATER);
  const boards = tone.greaterThan(1);
  const facing = normalLocal.xz.div(normalLocal.xz.length().max(1e-6));
  const along = dot(positionLocal.xz, vec2(facing.y.negate(), facing.x));
  const board = along.div(BOARD);
  const across = fract(board).sub(0.5).abs();
  const fine = fwidth(board);
  const seen = float(1).sub(smoothstep(0.3, 0.8, fine));
  const gap = smoothstep(float(0.46).sub(fine), 0.48, across).mul(0.5);
  const shade = hash(floor(board).add(BOARD_ZERO)).sub(0.5).mul(0.3);
  const boarded = tone.sub(BOARDS).mul(float(1).add(shade.sub(gap).mul(seen)));
  material.colorNode = vec3(
    select(water, tone.sub(WATER), select(boards, boarded, abs(tone)))
  );
  material.roughnessNode = select(water, float(0.12), float(0.9));

  if (solid) return material;
  material.maskNode = outsidePortals();

  // Chain-link: a share of its pixels, in an even scatter (interleaved
  // gradient noise), as the mesh lets through what's behind it.
  const scatter = fract(
    fract(dot(screenCoordinate.xy, vec2(0.06711056, 0.00583715))).mul(
      52.9829189
    )
  );

  material.opacityNode = select(
    tone.lessThan(0),
    float(1).sub(smoothstep(MESH_COVER - 0.01, MESH_COVER, scatter)),
    float(1)
  );
  material.alphaTest = 0.5;

  return material;
}

const cameraPosition = new Vector3();
const frustum = new Frustum();
const shadowFrustum = new Frustum();

/** The fences near the camera. */
export function Fences({
  index,
  quality,
}: {
  index: TileIndex;
  quality: FencesQuality;
}) {
  const camera = useThree((state) => state.camera);
  const renderer = useRenderer();
  const { nearShadowLight } = lightsFor(renderer);
  const [manifest, setManifest] = useState<FencesManifest | null>(null);

  useEffect(() => {
    let live = true;

    track(loadFencesManifest()).then(
      (loaded) => live && setManifest(loaded),
      (e) => console.error(e)
    );

    return () => {
      live = false;
    };
  }, []);

  const shadows = quality.shadowRange > 0;

  const ranges = useMemo(
    () => fenceRanges(quality.range, quality.shadowRange),
    [quality.range, quality.shadowRange]
  );

  const layer = useMemo(() => {
    if (!manifest) return null;

    const pools = [false, true].map((solid) => {
      const material = createMaterial(solid);

      const pool = new GeometryPool(
        material,
        { position: 3, normal: 3, lift: 1, tone: 1, reach: 1 },
        [
          { layer: 0, receiveShadow: true },
          ...(shadows
            ? [
                {
                  layer: NEAR_SHADOW_LAYER,
                  castShadow: true,
                  receiveShadow: true,
                },
              ]
            : []),
        ],
        canMultiDraw(renderer) && !switchedOff("fencepool"),
        solid ? "yard fences" : "fences"
      );

      if (pool.object.children.length)
        precompileHidden(pool.object.children[0]);

      return { pool, material };
    });

    const [{ pool: mapped }, { pool: yards }] = pools;

    const tiles = new Map<string, Tile>(
      manifest.tiles.map((tile) => [`${tile[0]},${tile[1]}`, tile])
    );

    return {
      pools,
      poolFor: (chunk: FenceChunk) => (isSolid(chunk) ? yards : mapped),
      tiles,
      /** Empty while loading. Keep the decoded lines only near the viewer. */
      loaded: new Map<Tile, LoadedChunk[]>(),
      inFlight: { count: 0 },
      wanted: new Array<LoadedChunk>(),
      built: new Set<LoadedChunk>(),
      tileSize: manifest.tile,
      live: { value: true },
    };
  }, [manifest, renderer, shadows]);

  // Tiles on their way count as loading, so the first view waits for them.
  useEffect(
    () => (layer ? addLoadingSource(() => layer.inFlight.count) : undefined),
    [layer]
  );

  /** Fetches the tiles within `range` of (x, z) not yet asked for. */
  const request = (x: number, z: number, range: number) => {
    if (!layer) return;
    const { tiles, loaded, inFlight, tileSize, live } = layer;

    for (
      let tx = Math.floor((x - range) / tileSize);
      tx <= Math.floor((x + range) / tileSize);
      tx++
    ) {
      for (
        let tz = Math.floor((z - range) / tileSize);
        tz <= Math.floor((z + range) / tileSize);
        tz++
      ) {
        const key = `${tx},${tz}`;
        const tile = tiles.get(key);

        if (!tile || loaded.has(tile)) continue;
        const chunks: LoadedChunk[] = [];
        loaded.set(tile, chunks);
        inFlight.count++;

        loadFenceTile(tile, index.manifest.encoding)
          .then(
            (file) => {
              if (!live.value || loaded.get(tile) !== chunks) return;

              for (const chunk of file.chunks.flatMap(splitYards)) {
                chunks.push({
                  chunk,
                  pool: layer.poolFor(chunk),
                  ...fenceBounds(chunk, VERTICAL_SCALE),
                  distance: Infinity,
                });
              }
            },
            (e) => console.error(e)
          )
          .finally(() => inFlight.count--);
      }
    }
  };

  useEffect(
    () => () => {
      if (layer) layer.live.value = false;

      for (const { pool, material } of layer?.pools ?? []) {
        pool.dispose();
        material.dispose();
      }
    },
    [layer]
  );

  useFrame(() => {
    if (!layer) return;
    const { pools, loaded, tileSize, wanted, built } = layer;
    const range = MAX_REACH * quality.range;

    cameraPosition.setFromMatrixPosition(camera.matrixWorld);
    viewer.value.copy(cameraPosition);
    rangeScale.value = quality.range;
    const { x, z } = cameraPosition;

    // Tiles a little ahead of the range, so they're in by the time it's
    // there; from high up, none.
    if (cameraPosition.y < range * 2) request(x, z, range * 1.25);

    // Release distant tiles and pooled ranges before allocating new ones.
    // A wider margin for decoded lines avoids re-fetching at tile edges.
    wanted.length = 0;

    for (const [tile, chunks] of loaded) {
      const dx = Math.abs(x - (tile[0] + 0.5) * tileSize);
      const dz = Math.abs(z - (tile[1] + 0.5) * tileSize);
      const evict = Math.max(dx, dz) > tileSize / 2 + range * 2;

      if (evict) loaded.delete(tile);

      for (const entry of chunks) {
        if (entry.longest === undefined) continue;
        const limits = ranges[entry.longest];
        const distance = entry.box.distanceToPoint(cameraPosition);

        if (entry.piece && (evict || distance > limits.keep)) {
          entry.pool.remove(entry.piece);
          built.delete(entry);
          entry.piece = undefined;
        }

        if (!evict && entry.piece === undefined && distance < limits.build) {
          entry.distance = distance;
          wanted.push(entry);
        }
      }
    }

    wanted.sort((a, b) => a.distance - b.distance);
    const started = performance.now();

    for (const entry of wanted) {
      const geometry = createChunkGeometry(entry.chunk, VERTICAL_SCALE);
      entry.piece = geometry ? entry.pool.add(geometry) : null;

      if (entry.piece) built.add(entry);

      if (performance.now() - started > BUILD_BUDGET) break;
    }

    viewFrustum(camera, frustum);

    if (shadows) casterFrustum(nearShadowLight, shadowFrustum);

    for (const { pool } of pools) pool.begin();

    for (const { pool, piece, longest } of built) {
      if (!piece || longest === undefined) continue;
      const { lod, shadow } = ranges[longest];
      const distance = piece.box.distanceToPoint(cameraPosition);

      if (lod.select(distance, 0) === "hidden") continue;

      if (frustum.intersectsBox(piece.box)) {
        pool.draw(piece, 0);
      }

      if (distance < shadow && shadowFrustum.intersectsBox(piece.box)) {
        pool.draw(piece, 1);
      }
    }

    for (const { pool } of pools) pool.end();
  }, VISIBILITY_PRIORITY);

  if (!layer) return null;

  return layer.pools.map(({ pool }) => (
    <primitive key={pool.object.name} object={pool.object} />
  ));
}
