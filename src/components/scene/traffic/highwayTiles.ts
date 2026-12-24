import type { Box3, BufferGeometry, Frustum, Vector3 } from "three/webgpu";
import { boxOf } from "../assets/modelPack";
import type { GeometryPool, PoolPiece } from "../geometryPool";
import { track } from "../loading";
import type { TerrainHorizon } from "../terrain/horizon";
import { fetchRoadPack } from "./roadPack";
import type { HighwayData } from "./streets";

// A carriageway falls below a couple of pixels beyond this distance.
const RANGE = 9000;
const SEEN = 0;
const NEAR_SHADOW = 1;

interface Chunk {
  page: HighwayData["chunks"][number];
  box: Box3;
  pending?: AbortController;
  retry?: number;
  ready?: { ground?: BufferGeometry; decks?: BufferGeometry };
  ground?: PoolPiece;
  decks?: PoolPiece;
}

export class HighwayTiles {
  private chunks: Chunk[];
  constructor(
    private pool: GeometryPool,
    pages: HighwayData["chunks"],
    private root: string
  ) {
    this.chunks = pages.map((page) => ({ page, box: boxOf(page.bounds) }));
  }

  private async load(chunk: Chunk) {
    const controller = new AbortController();
    chunk.pending = controller;
    const { page } = chunk;
    const { signal } = controller;

    try {
      const pack = await fetchRoadPack(this.root + page.key + ".bin", signal);

      if (signal.aborted) return;
      chunk.ready = {
        ground: page.ground ? pack.geometry("ground") : undefined,
        decks: page.decks ? pack.geometry("decks") : undefined,
      };
    } catch (error) {
      if (!signal.aborted) {
        chunk.retry = performance.now() + 30000;
        console.error(error);
      }
    } finally {
      if (chunk.pending === controller) chunk.pending = undefined;
    }
  }

  private drop(chunk: Chunk) {
    chunk.pending?.abort();
    chunk.pending = undefined;
    chunk.ready = undefined;

    if (chunk.ground) this.pool.remove(chunk.ground);

    if (chunk.decks) this.pool.remove(chunk.decks);
    chunk.ground = chunk.decks = undefined;
  }

  update(
    eye: Vector3,
    view: Frustum,
    shadow: Frustum,
    horizon: TerrainHorizon | null
  ) {
    let request: Chunk | undefined, upload: Chunk | undefined;

    let pending = 0,
      nearest = Infinity,
      closest = Infinity;

    this.pool.begin();

    for (const chunk of this.chunks) {
      const distance = chunk.box.distanceToPoint(eye);
      const { ground, decks } = chunk;

      if (distance >= RANGE) {
        if (distance > RANGE * 2 || chunk.pending || chunk.ready)
          this.drop(chunk);
        continue;
      }

      if (ground || decks) {
        if (
          ground &&
          view.intersectsBox(ground.box) &&
          !horizon?.hidesBox(ground.box, eye)
        )
          this.pool.draw(ground, SEEN);

        if (
          decks &&
          view.intersectsBox(decks.box) &&
          !horizon?.hidesBox(decks.box, eye)
        )
          this.pool.draw(decks, SEEN);

        if (decks && shadow.intersectsBox(decks.box))
          this.pool.draw(decks, NEAR_SHADOW);
        continue;
      }

      if (chunk.pending) {
        pending++;
        continue;
      }

      if (chunk.ready) {
        if (distance < closest) {
          closest = distance;
          upload = chunk;
        }

        continue;
      }

      if (chunk.retry && performance.now() < chunk.retry) continue;

      // Keep nearby turns and shadow casters ready even behind the camera.
      const visible =
        view.intersectsBox(chunk.box) ||
        (chunk.page.decks && shadow.intersectsBox(chunk.box));

      if (!visible && distance > 2000) continue;
      const score = distance + (visible ? 0 : 2000);

      if (score < nearest) {
        nearest = score;
        request = chunk;
      }
    }

    if (request && pending < 3) void track(this.load(request));

    // Bound pool uploads to one page per frame even after a cache hit.
    if (upload?.ready) {
      const { ground, decks } = upload.ready;

      if (ground) upload.ground = this.pool.add(ground);

      if (decks) upload.decks = this.pool.add(decks);
      upload.ready = undefined;
    }

    this.pool.end();
  }

  dispose() {
    for (const chunk of this.chunks) this.drop(chunk);
  }
}
