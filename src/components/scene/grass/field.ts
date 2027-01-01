import {
  Box3,
  type Camera,
  Frustum,
  Matrix4,
  Vector3,
  type WebGPURenderer,
} from "three/webgpu";
import { awaiting, computeWithFrame } from "../frame/compute";
import { track } from "../loading";
import { precompileHidden } from "../pipelines";
import { holdStill } from "../still";
import { VERTICAL_SCALE } from "../terrain/scale";
import type { SurfaceMaps } from "../terrain/surface";
import type { TileCache } from "../terrain/TileCache";
import { send } from "../upload";
import { NONE, OPEN } from "./cover";
import { CELLS, readGround, SAMPLES } from "./ground";
import { createTufts, type GrassLevel, PLANTED, tuftsFrom } from "./tufts";
import type { Turf } from "./turf";
import type { WaterCover } from "./water";

/** Chunks whose ground's read in a frame, at most. */
const READ = 6;

/** Chunks looked at a frame for finer ground having come in under them. */
const RECHECK = 12;

const chunkKey = (cx: number, cz: number) => cx * 65536 + cz;

interface Chunk {
  cx: number;
  cz: number;
  /** Its tufts' place on the GPU, or -1 if it has none. */
  slot: number;
  /** Of the tile its ground's from. */
  level: number;
  low: number;
  high: number;
}

const eye = new Vector3();
const box = new Box3();
const frustum = new Frustum();
const viewProjection = new Matrix4();

function boxOf(
  CHUNK: number,
  { cx, cz, low, high }: Omit<Chunk, "slot" | "level">
) {
  box.min.set(cx * CHUNK - 1, low - 1, cz * CHUNK - 1);
  box.max.set((cx + 1) * CHUNK + 1, high + 1, (cz + 1) * CHUNK + 1);

  return box;
}

/** The squares of grass about the camera, and which of their tufts to draw. */
export function createField(
  renderer: WebGPURenderer,
  maps: SurfaceMaps,
  cache: Pick<TileCache, "heightAt" | "surfaceAt" | "levelAt">,
  water: Pick<WaterCover, "covers">,
  coverAt: (x: number, z: number) => number,
  level: GrassLevel,
  turf?: Turf
) {
  const { spacing, slots: SLOTS, tufts: TUFTS } = level;
  const CHUNK = CELLS * spacing;
  // Plant a little ahead and retain a ring behind as the camera moves.
  const REACH = level.far + CHUNK / 2;
  const KEEP = REACH + 1.2 * CHUNK;
  const tufts = createTufts(maps, level);
  const chunks = new Map<number, Chunk>();
  const free = Array.from({ length: SLOTS }, (_, i) => SLOTS - 1 - i);
  const airfield = maps.airfield?.bounds;
  let rechecking = chunks.values();
  let ready = false;

  // Last frame's runs of tufts, to send them again only when they've changed.
  const runs: number[] = [];

  // They're toned as they're planted, so not before the city's lawns are known.
  void Promise.all([
    track(renderer.compileComputeAsync(tufts.plant)),
    maps.yards?.ready,
  ]).then(() => {
    ready = true;
  });

  const coverOf = (cx: number, cz: number) =>
    coverAt((cx + 0.5) * CHUNK, (cz + 0.5) * CHUNK);

  /** On the aerodrome, which has no long grass. */
  const onAirfield = (cx: number, cz: number) =>
    airfield !== undefined &&
    cx * CHUNK + CHUNK > airfield[0] &&
    cz * CHUNK + CHUNK > airfield[1] &&
    cx * CHUNK < airfield[0] + airfield[2] &&
    cz * CHUNK < airfield[1] + airfield[3];

  function plant(wanted: { cx: number; cz: number }[]) {
    let planted = 0;

    for (const { cx, cz } of wanted.slice(0, READ)) {
      if (planted === PLANTED) break;
      const key = chunkKey(cx, cz);
      const was = chunks.get(key)?.slot ?? -1;

      const span = readGround(
        cache,
        water,
        cx,
        cz,
        tufts.ground,
        planted * SAMPLES * SAMPLES,
        spacing,
        turf
      );

      if (!span) continue;

      const cover = coverOf(cx, cz);

      const grows =
        span.free &&
        (span.lawn || cover === OPEN || (span.bank && cover !== NONE));

      if (grows && was < 0 && !free.length) break;
      const slot = grows ? (was < 0 ? free.pop()! : was) : -1;

      if (!grows && was >= 0) free.push(was);
      const middle = [(cx + 0.5) * CHUNK, (cz + 0.5) * CHUNK] as const;
      chunks.set(key, {
        cx,
        cz,
        slot,
        level: cache.levelAt(...middle),
        low: span.low * VERTICAL_SCALE,
        high: span.high * VERTICAL_SCALE,
      });

      if (grows)
        tufts.jobs[planted++].set(cx * CHUNK, cz * CHUNK, slot, span.low);
    }

    if (!planted) return;

    for (let i = planted; i < PLANTED; i++) tufts.jobs[i].z = -1;
    tufts.sendGround();
    computeWithFrame(renderer, tufts.plant);
  }

  /** Has the GPU draw the first `count` of each of `runs`' chunks. */
  function draw(count: number, changed: boolean) {
    tufts.mesh.visible = count > 0;

    if (!changed) return;
    const { array } = tufts.ids;
    let at = 0;

    for (let i = 0; i < runs.length; i += 2)
      for (let n = 0; n < runs[i + 1]; n++) array[at++] = runs[i] * TUFTS + n;
    tufts.geometry.instanceCount = count;
    send(tufts.ids, count);
  }

  function update(camera: Camera) {
    if (!ready) return;
    eye.setFromMatrixPosition(camera.matrixWorld);
    const under = (cache.heightAt(eye.x, eye.z) ?? 0) * VERTICAL_SCALE;

    // How far across the ground is in reach, were it level.
    const above = Math.max(eye.y - under, 0);

    if (above >= REACH) {
      draw(0, false);

      return;
    }

    viewProjection.multiplyMatrices(
      camera.projectionMatrix,
      camera.matrixWorldInverse
    );
    frustum.setFromProjectionMatrix(viewProjection, camera.coordinateSystem);

    const wanted: { cx: number; cz: number; distance: number }[] = [];
    let count = 0;
    let run = 0;
    let changed = false;
    const south = Math.floor((eye.z + REACH) / CHUNK);
    const east = Math.floor((eye.x + REACH) / CHUNK);

    for (let cz = Math.floor((eye.z - REACH) / CHUNK); cz <= south; cz++)
      for (let cx = Math.floor((eye.x - REACH) / CHUNK); cx <= east; cx++) {
        const chunk = chunks.get(chunkKey(cx, cz));

        // A small lawn may be lost in the coarser urban cover map.
        if (
          !chunk &&
          (onAirfield(cx, cz) ||
            (coverOf(cx, cz) === NONE && !turf?.has(cx * CHUNK, cz * CHUNK)))
        )
          continue;

        const distance = boxOf(
          CHUNK,
          chunk ?? { cx, cz, low: under - 20, high: under + 20 }
        ).distanceToPoint(eye);

        if (distance >= REACH) continue;

        // Fill the visible hill first, then the ground behind the camera.
        if (!chunk)
          wanted.push({
            cx,
            cz,
            distance: frustum.intersectsBox(box) ? distance : distance + REACH,
          });

        if (!chunk || chunk.slot < 0 || !frustum.intersectsBox(box)) continue;

        const some = Math.min(
          tuftsFrom(distance, level),
          tufts.ids.count - count
        );

        if (!some) continue;
        changed ||= runs[run] !== chunk.slot || runs[run + 1] !== some;
        runs[run++] = chunk.slot;
        runs[run++] = some;
        count += some;
      }

    changed ||= runs.length !== run;
    runs.length = run;
    draw(count, changed);

    for (const [key, chunk] of chunks) {
      const x = (chunk.cx + 0.5) * CHUNK - eye.x;
      const z = (chunk.cz + 0.5) * CHUNK - eye.z;

      // Across the ground: one far below, down a cliff, would be let go of
      // and wanted again.
      if (x * x + z * z < KEEP * KEEP) continue;
      chunks.delete(key);

      if (chunk.slot >= 0) free.push(chunk.slot);
    }

    // The last lot hasn't gone: its ground's not to be written over.
    if (awaiting(renderer, tufts.plant)) return;

    if (!wanted.length)
      for (let i = 0; i < Math.min(RECHECK, chunks.size); i++) {
        let next = rechecking.next();

        if (next.done) {
          rechecking = chunks.values();
          next = rechecking.next();

          if (next.done) break;
        }

        const { cx, cz, level } = next.value;

        if (cache.levelAt((cx + 0.5) * CHUNK, (cz + 0.5) * CHUNK) > level)
          wanted.push({ cx, cz, distance: 0 });
      }

    plant(wanted.sort((a, b) => a.distance - b.distance));
  }

  precompileHidden(tufts.mesh);
  holdStill(tufts.mesh);

  return { mesh: tufts.mesh, update, dispose: tufts.dispose };
}
