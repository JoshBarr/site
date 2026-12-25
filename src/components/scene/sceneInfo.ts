import { useEffect, useState } from "react";

// Each layer leaves its total here when it updates the camera's draw list.
// Tiles can stay in that list for many frames while the camera is still.
const empty = {
  Trees: 0,
  Buildings: 0,
  Shrubs: 0,
  Gardens: 0,
  Cars: 0,
  Birds: 0,
  Sheep: 0,
};

export const drawnAssets = { ...empty };

export function clearAssetCounts() {
  Object.assign(drawnAssets, empty);
}

interface Reading {
  fps: number;
  frame: number;
  draw: number;
  assets: typeof drawnAssets;
}

/** Only time the draw while the toolbar readout is open. */
export let sampleFrame: ((delta: number, drawMs: number) => void) | null = null;

export function useSceneInfo() {
  const [reading, setReading] = useState<Reading | null>(null);

  useEffect(() => {
    let seconds = 0;
    let frames = 0;
    let draw = 0;

    sampleFrame = (delta, drawMs) => {
      // Skip a gap while the tab was in the background.
      if (delta > 1) return;
      seconds += delta;
      frames++;
      draw += drawMs;

      if (seconds < 0.5) return;
      setReading({
        fps: frames / seconds,
        frame: (seconds * 1000) / frames,
        draw: draw / frames,
        assets: { ...drawnAssets },
      });
      seconds = frames = draw = 0;
    };

    return () => {
      sampleFrame = null;
    };
  }, []);

  return reading;
}
