import { outsidePortals } from "../tunnels/portals";
import { useEffect, useMemo, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Frustum, MeshStandardNodeMaterial, Vector3 } from "three/webgpu";
import {
  abs,
  attribute,
  dot,
  float,
  fract,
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
import { nearShadowFrustum } from "../landmarks/nearShadow";
import { GeometryPool, type PoolPiece, viewFrustum } from "../geometryPool";
import { canMultiDraw } from "../multiDraw";
import { useRenderer } from "../renderer";
import { addLoadingSource, track } from "../loading";
import { switchedOff } from "../stats";
import {
  type FenceChunk,
  type FencesManifest,
  loadFencesManifest,
  loadFenceTile,
} from "./file";
import { createChunkGeometry, MAX_REACH } from "./geometry";

// The fences, walls, hedges, retaining walls and guard rails OpenStreetMap
// has (public/details/fences.bin; scripts/details/build_fences.mjs), drawn
// near the camera only: past a few hundred metres a fence is under a pixel
// tall, and a post long before. Each chunk's built as it comes in range and
// let go once well out of it, and the chunks in view are drawn as one object
// a pass (../geometryPool.ts). Each kind sinks into the ground over the last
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

/** Chunks are let go past this many times the farthest range. */
const KEEP = 1.5;

/**
 * Chunks are built a frame until this long's gone, ms (one at least): the
 * busiest take 1.5–2.5 ms on an M1.
 */
const BUILD_BUDGET = 1;

/** The share of chain-link mesh's pixels drawn. */
const MESH_COVER = 0.35;

/** The main camera, for the sinking in every pass (the shadow's too). */
const viewer = uniform(new Vector3());
const rangeScale = uniform(1);

function createMaterial() {
  const material = new MeshStandardNodeMaterial({ roughness: 0.9 });
  const lift = attribute<"float">("lift", "float");
  const tone = attribute<"float">("tone", "float");
  const reach = attribute<"float">("reach", "float").mul(rangeScale);
  const distance = positionLocal.distance(viewer);
  const sunk = smoothstep(reach.mul(SINK_FROM), reach, distance);

  material.positionNode = positionLocal.add(
    vec3(0, lift.mul(float(1).sub(sunk)), 0)
  );
  material.colorNode = vec3(abs(tone));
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

  const layer = useMemo(() => {
    if (!manifest) return null;
    const material = createMaterial();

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
      "fences"
    );

    const tiles = new Map<string, FencesManifest["tiles"][number]>(
      manifest.tiles.map((tile) => [`${tile[0]},${tile[1]}`, tile])
    );

    return {
      material,
      pool,
      tiles,
      /** Tiles asked for, loaded or not. */
      requested: new Set<string>(),
      inFlight: { count: 0 },
      /** Chunks of the tiles loaded, by cell. */
      chunks: new Map<string, FenceChunk>(),
      size: manifest.chunk,
      tileSize: manifest.tile,
      /** Built chunks: their piece, or null for one with nothing to draw. */
      built: new Map<string, PoolPiece | null>(),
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
    const { tiles, requested, inFlight, chunks, tileSize, live } = layer;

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

        if (!tile || requested.has(key)) continue;
        requested.add(key);
        inFlight.count++;

        loadFenceTile(tile, index.manifest.encoding)
          .then(
            (file) => {
              if (!live.value) return;

              for (const chunk of file.chunks) {
                chunks.set(`${chunk.cx},${chunk.cz}`, chunk);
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
      layer?.pool.dispose();
      layer?.material.dispose();
    },
    [layer]
  );

  useFrame(() => {
    if (!layer) return;
    const { pool, chunks, size, built } = layer;
    const range = MAX_REACH * quality.range;

    camera.getWorldPosition(cameraPosition);
    viewer.value.copy(cameraPosition);
    rangeScale.value = quality.range;
    const { x, z } = cameraPosition;

    // Tiles a little ahead of the range, so they're in by the time it's
    // there; from high up, none.
    if (cameraPosition.y < range * 2) request(x, z, range * 1.25);

    // Build what's come into range, nearest first, a few a frame.
    const wanted: [number, string][] = [];

    for (
      let cx = Math.floor((x - range) / size);
      cx <= Math.floor((x + range) / size);
      cx++
    ) {
      for (
        let cz = Math.floor((z - range) / size);
        cz <= Math.floor((z + range) / size);
        cz++
      ) {
        const key = `${cx},${cz}`;

        if (built.has(key) || !chunks.has(key)) continue;
        const dx = Math.max(cx * size - x, 0, x - (cx + 1) * size);
        const dz = Math.max(cz * size - z, 0, z - (cz + 1) * size);
        const flat = Math.hypot(dx, dz);

        if (flat < range) wanted.push([flat, key]);
      }
    }

    wanted.sort((a, b) => a[0] - b[0]);

    const started = performance.now();

    for (const [, key] of wanted) {
      const geometry = createChunkGeometry(chunks.get(key)!, VERTICAL_SCALE);
      built.set(key, geometry ? pool.add(geometry) : null);

      if (performance.now() - started > BUILD_BUDGET) break;
    }

    viewFrustum(camera, frustum);

    if (shadows) nearShadowFrustum(shadowFrustum);
    pool.begin();

    for (const [key, piece] of built) {
      if (!piece) continue;
      const distance = piece.box.distanceToPoint(cameraPosition);

      if (distance > range * KEEP) {
        pool.remove(piece);
        built.delete(key);
        continue;
      }

      if (distance < range && frustum.intersectsBox(piece.box)) {
        pool.draw(piece, 0);
      }

      if (
        shadows &&
        distance < quality.shadowRange &&
        shadowFrustum.intersectsBox(piece.box)
      ) {
        pool.draw(piece, 1);
      }
    }

    pool.end();
  });

  if (!layer) return null;

  return <primitive object={layer.pool.object} name="fences" />;
}
