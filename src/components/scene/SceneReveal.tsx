import { useEffect, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { PerspectiveCamera } from "three/webgpu";
import type { FarLandMesh } from "./farland/mesh";
import { loadingCount } from "./loading";
import { createPaint } from "./paint";
import { useRenderer } from "./renderer";
import { getSceneDepth } from "./sceneDepth";
import type { HeightQuery } from "./terrain/Terrain";
import type { TileCache } from "./terrain/TileCache";
import { drawWireframe } from "./terrain/wireframe";

export interface Reveal {
  overlay: RefObject<HTMLCanvasElement | null>;
  ready: boolean;
  onPaint?: () => void;
  finish: () => void;
}

/** Durations in seconds. Each sweep waits for its own tiles and shaders. */
const TERRAIN = 1.6;
const BUILDINGS = 1.15;
const PAINT = 2.05;

interface Drawing {
  farLand?: FarLandMesh[] | null;
  rows?: ReturnType<typeof drawWireframe>;
  row: number;
  terrain: number;
  ink: number;
  paint: number;
  pass?: ReturnType<typeof createPaint>;
}

/** Trace the land while the complete scene warms up underneath it. */
export function SceneReveal({
  reveal,
  cache,
  heightAt,
  farLand,
}: {
  reveal: Reveal;
  cache: Pick<TileCache, "version"> | null;
  farLand: FarLandMesh[] | null;
  heightAt: RefObject<HeightQuery | null>;
}) {
  const renderer = useRenderer();
  const state = useRef<Drawing>({ row: 0, terrain: 0, ink: 0, paint: 0 });

  useEffect(() => {
    const drawing = state.current;

    return () => {
      drawing.pass?.dispose();
      drawing.pass = undefined;
    };
  }, []);

  // After FrameRenderer draws the frame, with its depth still available.
  useFrame(({ camera, scene }, delta) => {
    const canvas = reveal.overlay.current;

    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: false });
    const depth = getSceneDepth(renderer);

    if (
      !ctx ||
      !depth ||
      !heightAt.current ||
      !cache?.version ||
      !(camera instanceof PerspectiveCamera)
    ) {
      if (reveal.ready) reveal.finish();

      return;
    }

    const s = state.current;
    const { width, height } = renderer.domElement;
    const resized = canvas.width !== width || canvas.height !== height;
    // A slow frame during compilation shouldn't skip half the drawing.
    const step = Math.min(delta, 0.09);
    s.terrain = Math.min(1, s.terrain + step / TERRAIN);
    const warm = !s.pass && s.terrain === 1 && !loadingCount("drawing");

    const handover =
      reveal.ready && s.pass && !s.ink && !loadingCount("drawing");

    // Project just the new rows each frame. When handing the drawing to
    // the GPU, refine it once with the final heights and camera.
    if (!s.rows || resized || handover || s.farLand !== farLand) {
      if (resized) {
        canvas.width = width;
        canvas.height = height;
      }

      s.farLand = farLand;
      s.rows = drawWireframe(ctx, camera, heightAt.current, farLand);
      s.row = 0;
    }

    while (s.row < s.terrain ** 0.75) {
      s.row = s.rows.next().value ?? 1;
    }

    // Give both shaders a draw behind the canvas before exposing either.
    if (warm) s.pass = createPaint(canvas, depth);

    if (!s.pass || (!warm && !handover && !s.ink)) return;

    if (warm || resized || handover) {
      s.pass.trace(renderer, scene, camera, depth);
    }

    if (!warm) {
      if (s.ink < 1) s.ink = Math.min(1, s.ink + step / BUILDINGS);
      else if (s.paint || !loadingCount()) {
        // The drawing can sit waiting for trees. Fade the loading text
        // only when the first colour actually sweeps across it.
        if (!s.paint && step > 0) reveal.onPaint?.();
        s.paint = Math.min(1, s.paint + step / PAINT);
      }
    }

    if (s.paint === 1) {
      reveal.finish();

      return;
    }

    const { x, y, z } = camera.position;
    const altitude = y - (heightAt.current(x, z) ?? 0);

    // Where the bottom of the view meets the ground plane, along the view axis.
    const down =
      camera.matrixWorld.elements[9] +
      camera.matrixWorld.elements[5] / camera.projectionMatrix.elements[5];

    const closest = Math.max(1, altitude / Math.max(0.5, down));
    s.pass.draw(renderer, camera, depth, closest, s.ink, s.paint);

    if (handover) canvas.style.opacity = "0";
  }, 2);

  return null;
}
