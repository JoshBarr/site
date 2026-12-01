// Works out the clouds' tiling noise (./noiseGen.ts) off the main thread,
// where the baked copy (public/clouds/noise.bin) can't be had.
// Request: { size, weatherSize }
// Response: { shape: Uint8Array (size³ RGBA), weather: Uint8Array (weatherSize² RGBA) }

import { cloudNoiseBytes } from "./noiseGen";

self.onmessage = (
  event: MessageEvent<{ size: number; weatherSize: number }>
) => {
  const { size, weatherSize } = event.data;
  const { shape, weather } = cloudNoiseBytes(size, weatherSize);
  self.postMessage(
    { shape, weather },
    { transfer: [shape.buffer, weather.buffer] }
  );
};
