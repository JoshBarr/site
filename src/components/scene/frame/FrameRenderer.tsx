import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { AO } from "../ao";
import type { CloudQuality } from "../clouds/cloudNode";
import { dropFraction, type RainUniforms } from "../clouds/rain";
import { type CloudWeather, useCloudWeather } from "../clouds/useCloudWeather";
import { FRAME_PRIORITY } from "../frameOrder";
import { setNightGlow } from "../glow";
import { createGovernor } from "../governor";
import { lastDepthFor } from "../lastDepth";
import { useOverClouds } from "../overClouds";
import { usePrecompile } from "../pipelines";
import { useRenderer, useRendererLifetime } from "../renderer";
import { getSceneDepth, setSceneDepth } from "../sceneDepth";
import { glowInAirFor } from "../skyglow";
import { createFrameGraph, type FrameGraph } from "./graph";
import { createFrameRunner, type FrameWeather } from "./runFrame";
import { createViewHistory } from "./viewHistory";

/** Canvas entry point for Wellington and the standalone cloud preview. */
export function SceneFrame({
  quality,
  night = 0,
  ...observations
}: CloudWeather & { quality: CloudQuality; night?: number }) {
  const weather = useCloudWeather(useRenderer(), observations);

  return <FrameRenderer quality={quality} night={night} {...weather} />;
}

interface FrameInputs extends FrameWeather {
  quality: CloudQuality;
  noiseReady: boolean;
  rain: RainUniforms;
  night: number;
}

/** The canvas keeps its governor and depth demand across changes of graph. */
export function FrameRenderer(inputs: FrameInputs) {
  const { quality, rain, noiseReady, night, hidden, precipitation } = inputs;
  const renderer = useRenderer();
  const scene = useThree((state) => state.scene);
  const camera = useThree((state) => state.camera);
  const overlaid = useOverClouds(renderer);
  // Keep the previous five-pass glow available for matched comparisons.
  const dark = night > 0 && new URLSearchParams(location.search).has("bloom");
  const raining = !hidden && precipitation > 0;
  const [graph, setGraph] = useState<FrameGraph | null>(null);

  useRendererLifetime(renderer);

  // Build and publish only on commit, before the first frame. A development
  // remount gets fresh targets rather than reusing ones already disposed.
  useLayoutEffect(() => {
    const next = createFrameGraph({
      renderer,
      scene,
      camera,
      quality,
      rain,
      noiseReady,
      dark,
      raining,
      overlaid,
    });

    const depth = next.scenePass.getTexture("depth");
    setSceneDepth(renderer, depth);
    setGraph(next);

    return () => {
      if (getSceneDepth(renderer) === depth) {
        setSceneDepth(renderer, null);
        glowInAirFor(renderer).value = 0;
      }

      next.dispose();
    };
  }, [
    renderer,
    scene,
    camera,
    quality,
    rain,
    noiseReady,
    dark,
    raining,
    overlaid,
  ]);

  useEffect(() => {
    setNightGlow(renderer, night);
  }, [renderer, night]);

  useEffect(() => (AO ? lastDepthFor(renderer).want() : undefined), [renderer]);

  return graph && <FrameLoop graph={graph} weather={inputs} />;
}

/** One subscription for the lifetime of the canvas, including graph changes. */
function FrameLoop({
  graph,
  weather,
}: {
  graph: FrameGraph;
  weather: FrameInputs;
}) {
  const flatOut = useThree((state) => state.frameloop === "always");
  const governor = useMemo(createGovernor, []);

  // The retained depth outlives a rain or twilight graph replacement.
  const view = useMemo(
    () => createViewHistory(graph.camera),
    [graph.renderer, graph.scenePass.scene, graph.camera]
  );

  const run = useMemo(() => createFrameRunner(graph, view), [graph, view]);
  const { drops } = graph;
  const { quality, precipitation } = weather;

  usePrecompile(graph.scenePass);

  useLayoutEffect(() => {
    if (drops) {
      drops.geometry.instanceCount = Math.round(
        quality.drops * dropFraction(precipitation)
      );
    }
  }, [drops, quality, precipitation]);

  useFrame(
    (_, delta) => run(weather, governor, delta, flatOut),
    FRAME_PRIORITY
  );

  return null;
}
