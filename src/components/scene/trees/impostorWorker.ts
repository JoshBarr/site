// Draws the trees' impostor atlas off the main thread (impostor.ts).
// Request: anything
// Response: { levels: Uint8Array[] }, the atlas's mip levels as RGBA.

import { bakeAtlas } from "./impostor";

self.onmessage = () => {
  const levels = bakeAtlas();

  self.postMessage(
    { levels },
    { transfer: levels.map((level) => level.buffer) }
  );
};
