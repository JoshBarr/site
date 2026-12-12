// Draws the trees' impostor atlas off the main thread (impostor.ts).
// Request: { leafy }, whether it's of the leafy trees (models.ts)
// Response: { levels: Uint8Array[] }, the atlas's mip levels as RGBA.

import { bakeAtlas } from "./impostor";

self.onmessage = ({ data }: MessageEvent<{ leafy: boolean }>) => {
  const levels = bakeAtlas(data.leafy);

  self.postMessage(
    { levels },
    { transfer: levels.map((level) => level.buffer) }
  );
};
